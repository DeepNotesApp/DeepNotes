<template>
  <q-page>
    <ResponsiveContainer>
      <div class="flex flex-wrap">
        <div class="w-1/4 max-lg:hidden">
          <div
            class="sticky overflow-y-auto"
            style="height: min-content"
            :style="{
              top: `${uiStore().headerHeight}px`,
              'max-height': `calc(100vh - ${uiStore().headerHeight}px)`,
            }"
          >
            <nav
              role="navigation"
              aria-label="Contents"
              class="px-0 py-20"
            >
              <WhitepaperItems />
            </nav>
          </div>
        </div>

        <div class="w-full lg:w-3/4 lg:pl-8">
          <Gap class="h-32.5" />

          <h1 class="display-title">Whitepaper</h1>

          <Gap class="h-17.5" />

          <div
            v-html="html"
            class="prose full"
            @click="onProseClick"
            @keydown.enter="onProseClick"
          ></div>

          <!-- The figures come from v-html, so they cannot be components -->
          <Teleport
            v-if="mounted"
            to="body"
          >
            <Transition name="lightbox-fade">
              <ImageLightboxContent
                v-if="viewing"
                :src="viewing.src"
                :alt="viewing.alt"
                :width="viewing.width"
                :height="viewing.height"
                @close="closeViewer()"
              />
            </Transition>
          </Teleport>

          <Gap class="h-35" />
        </div>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { useMounted } from '@vueuse/core';
import { marked } from 'marked';
import { gfmHeadingId } from 'marked-gfm-heading-id';
import { uiStore } from 'src/core/stores';
import Gap from 'src/shared/components/Gap.vue';
import ImageLightboxContent from 'src/shared/components/ImageLightboxContent.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';
import { ref } from 'vue';

import WhitepaperItems from './WhitepaperItems.vue';

// The prerendered HTML has no teleports, and hydrating one that the server
// rendered would not match: it appears once the page is mounted
const mounted = useMounted();

const viewing = ref<{
  src: string;
  alt: string;
  width: number;
  height: number;
}>();
let opener: HTMLElement | undefined;

function onProseClick(event: Event) {
  const img = (event.target as HTMLElement).closest?.('img');

  // Not loaded yet: there is nothing to enlarge
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    return;
  }

  opener = img;
  viewing.value = {
    src: img.currentSrc || img.src,
    alt: img.alt,
    width: img.naturalWidth,
    height: img.naturalHeight,
  };
}

function closeViewer() {
  viewing.value = undefined;
  opener?.focus({ preventScroll: true });
}

useMeta(() => ({
  title: 'Whitepaper - DeepNotes',
  meta: {
    description: {
      name: 'description',
      content:
        'How DeepNotes encrypts your notes: the keys, the algorithms, how groups share them, and how they are rotated.',
    },
  },
}));

marked.use(gfmHeadingId());

const html = marked(`
  DeepNotes' [source code](https://github.com/DeepNotesApp/DeepNotes) is available on GitHub.

  <br/>

  # Overview

  ## Encryption practices

  ### Encryption libraries

  DeepNotes uses the [Sodium](https://libsodium.gitbook.io/) library for most cryptographic operations.
  We also use the library [argon2-browser](https://www.npmjs.com/package/argon2-browser) on the client side for key derivations.
  The blind indexes that the server creates (HMAC-SHA-256) are made with Sodium too.

  ### Encryption algorithms

  Symmetric encryption is done through XChaCha20-Poly1305, and asymmetric encryption is done through X25519-XSalsa20-Poly1305.

  Password hashing and key derivations are done using Argon2id.

  ### Padding variable-length data

  We apply 8-byte block padding to variable-length data such as group names, page titles and user aliases using the ISO/IEC 7816-4 padding algorithm.
  This means that the length of the padded plaintext is always a multiple of 8 bytes.
  This is done to reduce the risk of leaking information about the plaintext through the ciphertext length.
  Padding is applied before encryption and removed after decryption.

  ### Peppering

  We add an extra layer of security on the server-side by encrypting user data with keys stored only in environment variables.
  This is done so that an attacker who gains access to the database doesn't have direct access to valuable data.
  We do this to the following user data: email, password hash, two factor authentication secret, and recovery codes.

  In order to keep emails searchable in the database, we create a blind index of the emails using HMAC-SHA256,
  again keeping the secret stored only in an environment variable.

  ### Key rotation

  We rotate group encryption keys on every group member removal.
  Page encryption keys are rotated on the first user interaction with the page after 7 days have passed since the last page key rotation.

  We use keyrings in order to facilitate realtime key rotation.
  A keyring is a list of keys, where the first key is the current key, and the rest are previous keys.
  On a key rotation, we generate a new key that is added to the beginning of the keyring.
  A rotated key must remain in the keyring for at least 24 hours to allow for a smooth transition to the new key.

  <br/>

  ## Encryption key hierarchy

  <figure>
    <img src="/whitepaper/key-hierarchy.webp" alt="Encryption key hierarchy in DeepNotes" class="expandable-image" role="button" tabindex="0"/>
    <figcaption>
      Encryption key hierarchy in DeepNotes
    </figcaption>
  </figure>

  Encryption in DeepNotes starts with the user's master key, which is derived from the user's password, using their email as salt.
  This master key encrypts the user's private key and symmetric key, which are stored encrypted in DeepNotes.

  Each group member receives a group key and an internal key, which are encrypted asymmetrically using the users' public and private keys.
  The group key is public in public groups, and private in private groups, while the internal key is private in both public and private groups.
  The internal key exists to keep the group's private key and group member names secret, even in public groups.

  Each group has a content key, which is encrypted symmetrically using the group key.
  This key is used to encrypt all page-related data in the group.
  In password-protected groups this key is wrapped with a key derived from the given password.

  Lastly, each page and page snapshot have their own encryption keys.

  <br/>
  <br/>

  ## Realtime collaboration

  DeepNotes uses [Yjs](https://docs.yjs.dev/) for realtime collaboration.

  Each page is represented by a Yjs document.
  Document updates are encrypted using the page's encryption key before being sent to the server.
  Each page update is encrypted with a new random nonce.
  The server then broadcasts the encrypted updates to all connected group members and saves them in the database.

  <br/>

  ## Password protected groups

  As mentioned in the encryption key hierarchy, group password protection is done by wrapping the
  group content key with another key derived from the group password.
  We call this wrapper key the group password key.

  In order to derive the group password key, we use a process similar to login authentication.
  We use the Argon2id key derivation algorithm using the group ID as salt, with the following settings:
  8 iterations, 32 MB memory, 1 thread, and 96 bytes output length.
  The output is broken into two parts, where the first 32 bytes are used as the group password key,
  and the remaining 64 bytes are used as the password hash.
  The password hash is sent to the server to verify that the password is correct.

  <br/>

  ## Public groups

  A group is made public by exposing the group key publicly.
  This reveals the group name and content to the public, but not the group members' identities.
  When a public group is made private, all group keys are immediately rotated, and
  all page keys are set for rotation in the next page activity.

  <br/>

  # Operations

  ## Registering a user

  <figure>
    <img src="/whitepaper/registration.webp" alt="Registration process in DeepNotes" class="expandable-image" role="button" tabindex="0"/>
    <figcaption>
      Registration process in DeepNotes
    </figcaption>
  </figure>

  In order to register a user, we first derive the master key and login hash from the password, using the email as salt.
  We then generate a new key pair and a symmetric key, and encrypt the private key and symmetric key with the master key.
  The login hash, public key and encrypted keys are then sent to the server.

  On the server, we execute 2 iterations of Argon2id on the login hash, using a random salt, to derive a server key and a rehashed login hash.
  The server key is used to reencrypt the encrypted keys received from the client.
  The email, salt, rehashed login hash, and reencrypted keys are then stored in the database.

  <br/>

  ## Authenticating a user

  <figure>
    <img src="/whitepaper/authentication.webp" alt="Authentication process in DeepNotes" class="expandable-image" role="button" tabindex="0"/>
    <figcaption>
      Authentication process in DeepNotes
    </figcaption>
  </figure>

  For user authentication we repeat the same process as in user registration, but instead of storing
  those values, we use them to verify the user's identity and decrypt the user's private key and symmetric key.

  Having verified the user, we then perform a session start operation, in which we
  generate a session ID, a session key and a refresh code. We store the user's private key
  and symmetric key encrypted with the session key in local storage.
  We also generate an access token and a refresh token, and store them in secure cookies.

  <br/>

  ## Refreshing a session

  <figure>
    <img src="/whitepaper/session-refresh.webp" alt="Session refreshing in DeepNotes" class="expandable-image" role="button" tabindex="0"/>
    <figcaption>
      Session refreshing in DeepNotes
    </figcaption>
  </figure>

  To refresh a session, we extract the refresh code from the refresh token,
  and use it to find the session in the database. If the session isn't found
  through the refresh code, we invalidate the session by using the session ID
  stored in the refresh token. This is how DeepNotes prevents refresh token reuse.

  If the session is found, we generate new session values and tokens for the user and reencrypt the user's keys.

  <br/>

  ## Adding a group member

  We add a group member by encrypting the group key and internal key asymmetrically using the new member's public key.
  We then send the encrypted keys to the server, which stores them in the database.

  <br/>

  ## Removing a group member

  We remove a group member by deleting their encrypted keys from the database.
  Then we rotate the group keys and set the page keys for rotation in the next page activity.
`);
</script>

<style scoped lang="scss">
.prose :deep(.expandable-image) {
  cursor: zoom-in;
}

[data-slot='list-item'] {
  height: 40px;
}

.q-page :deep() {
  figcaption {
    margin-top: 8px;
    margin-bottom: 40px;

    text-align: center;
    font-size: 0.9em;
    color: var(--muted-foreground);
  }
}
</style>
