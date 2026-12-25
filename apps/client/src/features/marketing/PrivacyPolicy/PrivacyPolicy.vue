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
              <PrivacyPolicyItems />
            </nav>
          </div>
        </div>

        <div class="w-full lg:w-3/4 lg:pl-8">
          <Gap class="h-24" />

          <h1 class="display-title">Privacy Policy</h1>

          <Gap class="h-14" />

          <div
            v-html="html"
            class="prose full"
          ></div>

          <Gap class="h-35" />
        </div>
      </div>
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import { marked } from 'marked';
import { gfmHeadingId } from 'marked-gfm-heading-id';
import { uiStore } from 'src/core/stores';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';

import PrivacyPolicyItems from './PrivacyPolicyItems.vue';

useMeta(() => ({
  title: 'Privacy Policy - DeepNotes',
}));

marked.use(gfmHeadingId());

const html = marked(`
  ## Data collection

  We collect four types of information from our users: email, end-to-end encrypted data, metadata, and usage data.
  Your email is used for identification and communication purposes.
  End-to-end encrypted data refers to the data you store in DeepNotes, such as notes and arrows.
  Metadata refers to information about your data, such as creation date.
  Usage data helps us measure and improve the app.

  ## Data protection

  DeepNotes uses end-to-end encryption to protect your information.
  Only you have the key to your information, making it inaccessible to anyone else, including DeepNotes.
  
  Your email is the only piece of information, along with metadata, that is not end-to-end encrypted.
  This is because we need to know your email in order to identify and communicate with you.
  In order to keep your email as protected as possible, we keep your email pepper-encrypted in our database.

  For more details on how we protect your data, please refer to our [security whitepaper](https://deepnotes.app/whitepaper).

  ## Data storage

  DeepNotes stores all of its data in the United States.
  While already being end-to-end encrypted, the data is also encrypted at rest.

  A change you make to a page that has not reached our server yet is kept in your browser, encrypted, until it does, for at most 30 days.

  ## Data processing

  DeepNotes shares your email with [Stripe](https://stripe.com/) for payment processing.
  We also process usage data in order to helps us understand how people use DeepNotes and how to make the app better.
  Usage data is anonymous and can't be linked back to you.
  When the app fails, your browser sends us the kind of error and where in our code it happened.
  These reports hold nothing you wrote, no page addresses and no account details.
  
  ## Where you heard about us

  If a link that brought you here carries a short tag (such as \`?ref=hn-show\`), your browser remembers the tag in its local storage, and sends it when you create your account, then forgets it.
  The registration form also asks, optionally, how you heard about DeepNotes; you pick one of a short list, or leave it empty.
  We store the tag and your pick with your account, as plain text, and only count them (for example, how many people came from each tag).
  They are deleted with your account.

  ## Feedback

  When you send feedback, we store your message, the page you were on and your browser type, along with your account if you were signed in.
  If you are not signed in and give an email address, we store it too.
  Signed-in users can choose to send feedback anonymously, in which case it is not linked to their account and their browser type is not stored.
  Feedback is not end-to-end encrypted: it is sent to us as plain text, and we read it by email.
  Once we have read your feedback, we may email you once to say so or to answer, at the address you gave or, if you sent it while signed in and not anonymously, at your account address.
  When you delete your account, the feedback linked to it is deleted too.

  Visitors who are not signed in pass a check by [Cloudflare Turnstile](https://www.cloudflare.com/products/turnstile/) before creating an account or sending feedback, to keep out bots.
  Cloudflare receives information about your browser to do this, and handles it under [its own privacy policy](https://www.cloudflare.com/privacypolicy/).

  ## Cookies

  We use [Stripe](https://stripe.com/) for payment processing.
  Stripe introduces some cookies in order to fulfill their task.
  Apart from those cookies, DeepNotes only uses cookies for user authentication and session management.

  ## User rights

  You can delete your groups and pages at any time.

  You also have the option to delete your DeepNotes account at any time. When you delete your account, all your data will be permanently deleted from our database.
  If you can't log in, you can [ask for it by email](/delete-account): we keep the account for 7 days after you confirm, in case you change your mind.

  ## Contact

  If you have any questions or concerns about your privacy while using DeepNotes, please feel free to reach out to us at contact@deepnotes.app.
  We are always here to help and will get back to you as soon as we can.
`);
</script>
