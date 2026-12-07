<template>
  <q-page>
    <ResponsiveContainer>
      <Gap style="height: 96px" />

      <h1 class="display-title">Help</h1>

      <Gap style="height: 40px" />

      <ul class="question-list">
        <li
          v-for="question of questions"
          :key="question.id"
        >
          <router-link :to="{ name: 'help', hash: `#${question.id}` }">
            {{ question.title }}
          </router-link>
        </li>
      </ul>

      <Gap style="height: 64px" />

      <div class="prose answers">
        <section id="what-is-deepnotes">
          <h2>{{ titleOf('what-is-deepnotes') }}</h2>

          <p>
            DeepNotes is a note-taking tool being developed since 2022 to bring
            more <b>simplicity</b>, <b>freedom</b>, and <b>privacy</b> to the
            note-taking game.
          </p>

          <p>
            It was born out of the frustration with popular note-taking tools.
          </p>

          <div>
            These are some of the bad things they do and how DeepNotes solves
            them:
          </div>
          <ol>
            <li>
              <b>Most note-taking apps lock you in a single wall of text:</b>
              DeepNotes solves this by using floating notes in infinite
              canvases. This lets you create many separate walls of text in the
              same page.
            </li>

            <li>
              <b>
                Many lock you in a tree-like page hierarchy, which gets harder
                to maintain over time:
              </b>
              DeepNotes uses a detached page system, that is, it doesn't lock
              you into any page hierarchy. You create your own page navigation
              structure by linking your pages with each other.
            </li>

            <li>
              <b>
                They add numerous complex features that clutter the app and feel
                out of place:
              </b>
              DeepNotes focuses on the core note-taking experience. It's just
              notes and arrows inside pages. That's it.
            </li>

            <li>
              <b>They don't care about the privacy of your data:</b> DeepNotes
              uses end-to-end encryption to keep your notes extremely well
              protected. Only you have access to your data.
            </li>
          </ol>

          DeepNotes is being developed by
          <a
            href="https://gustavotoyota.dev"
            target="_blank"
            >Gustavo Toyota</a
          >, a brazilian software developer passionate for learning and concept
          visualization.
        </section>

        <section id="forgot-password">
          <h2>{{ titleOf('forgot-password') }}</h2>

          <p>
            DeepNotes uses <b>end-to-end encryption</b> to ensure the highest
            level of security for your data. Due to the nature of this
            encryption, we do not have access to your password or any means to
            reset it.
          </p>

          <p>
            If you've forgotten your password, we regret to inform you that
            there is no recovery option available. Your only recourse would be
            to create a new account.
          </p>

          <p>
            If you wish to delete your old account and subscription, please
            don't hesitate to contact our support team, and we'll be glad to
            assist you with the process.
          </p>
        </section>

        <section id="offline-usage">
          <h2>{{ titleOf('offline-usage') }}</h2>

          <p>As of now, DeepNotes does not support offline usage.</p>

          <p>
            This is due to the complexities in performing data synchronization
            after the user goes back online.
          </p>

          <p>
            It could be made possible in the future, but implementing it would
            require significant engineering efforts.
          </p>
        </section>

        <section id="multi-page-text-search">
          <h2>{{ titleOf('multi-page-text-search') }}</h2>

          <p>
            No, DeepNotes does not support searching text across multiple pages.
          </p>

          <p>
            We have decided to prioritize extreme privacy with end-to-end
            encryption, and as a trade-off, we had to let go of the ability to
            search text across multiple pages.
          </p>

          <p>
            Each page's content is encrypted separately, and the system does not
            retain access to decrypted content or maintain any searchable
            indexes, thus making high-performance text search across multiple
            pages impossible.
          </p>

          <p>
            While we acknowledge that searching across multiple pages may be
            very important for some users, we firmly believe that the trade-off
            was necessary to uphold the integrity of our application.
          </p>
        </section>

        <section id="creating-group">
          <h2>{{ titleOf('creating-group') }}</h2>

          <p>
            You can create private and public groups if you're
            <b>subscribed to the pro plan</b>.
          </p>

          <p>In order to create a group you have to:</p>

          <ol class="steps">
            <li>
              <b>Open the New page dialog</b> by clicking on
              <b>Create new page</b> or <b>Create with options</b> on the
              expanded right sidebar.

              <div class="shots">
                <ExpandableImage
                  src="/help/creating-group/create-new-page.webp"
                  alt="The Create new page button, shown in the tooltip of the right sidebar"
                  :width="247"
                  :height="143"
                />
                <ExpandableImage
                  src="/help/creating-group/create-with-options.webp"
                  alt="The Note properties panel with the Create with options entry of the Create new page menu"
                  :width="300"
                  :height="292"
                />
              </div>
            </li>

            <li>
              Select <b>(New group)</b> as the target group of the new page.

              <div class="shots">
                <ExpandableImage
                  src="/help/creating-group/new-page-dialog.webp"
                  alt="The Create new page dialog, with a page title and a destination group"
                  :width="280"
                  :height="299"
                />
                <ExpandableImage
                  src="/help/creating-group/new-page-dialog-group.webp"
                  alt="The destination group list of the Create new page dialog, with (New group) at the top"
                  :width="280"
                  :height="387"
                />
              </div>
            </li>

            <li>
              Fill the group creation fields and click Ok.

              <div class="shots">
                <ExpandableImage
                  src="/help/creating-group/new-group.webp"
                  alt="The Create new page dialog with the new group fields: group name, public for viewing, password protected and your in-group name"
                  :width="544"
                  :height="418"
                />
              </div>
            </li>
          </ol>
        </section>

        <section id="inviting-users">
          <h2>{{ titleOf('inviting-users') }}</h2>

          <ol class="steps">
            <li>
              Go to a page of the group you want to add members to. Make sure
              there's nothing selected on the page.
            </li>

            <li>
              On the right sidebar, click on <b>Group settings</b>.

              <div class="shots">
                <ExpandableImage
                  src="/help/inviting-users/group-settings-button.webp"
                  alt="The Group settings button on the right sidebar"
                  :width="319"
                  :height="364"
                />
              </div>
            </li>

            <li>
              Go to the <b>Join invitations</b> tab and click on
              <b>Invite new member</b>.

              <div class="shots">
                <ExpandableImage
                  src="/help/inviting-users/group-settings-tabs.webp"
                  alt="The tabs of Group Settings: General, Pages, Members, Join invitations and Join requests"
                  :width="245"
                  :height="328"
                />
                <ExpandableImage
                  src="/help/inviting-users/invite-new-member-button.webp"
                  alt="The Invite new member button of the Join invitations tab"
                  :width="283"
                  :height="123"
                />
              </div>
            </li>

            <li>
              Fill the form fields and click <b>Ok</b> to invite the user.

              <div class="shots">
                <ExpandableImage
                  src="/help/inviting-users/invite-user-dialog.webp"
                  alt="The Invite user dialog, asking for a user ID or email, a display name and a role"
                  :width="276"
                  :height="314"
                />
              </div>
            </li>

            <li>
              Now the user decides if they want to <b>accept</b> or
              <b>reject</b> the invitation.

              <div class="shots">
                <ExpandableImage
                  src="/help/inviting-users/accept-reject-invitation.webp"
                  alt="The invitation screen, with the Accept invitation and Reject invitation buttons"
                  :width="306"
                  :height="229"
                />
              </div>
            </li>
          </ol>
        </section>

        <section id="joining-group">
          <h2>{{ titleOf('joining-group') }}</h2>

          <p>To send a request to join a group, a user has to:</p>

          <ol class="steps">
            <li>
              Go to a page of the group they want to join and click on
              <b>Request access</b>.

              <div class="shots">
                <ExpandableImage
                  src="/help/joining-group/request-access-screen.webp"
                  alt="A page that says you do not have permission to access it, with a Request access button"
                  :width="399"
                  :height="170"
                />
              </div>
            </li>

            <li>
              Choose a name to use within the group and click <b>Ok</b>.

              <div class="shots">
                <ExpandableImage
                  src="/help/joining-group/request-access-dialog.webp"
                  alt="The dialog where you choose the name to use within the group"
                  :width="268"
                  :height="232"
                />
              </div>
            </li>

            <li>
              Now wait for the admins to <b>accept</b> or <b>reject</b> the
              request.
            </li>
          </ol>
        </section>

        <section id="refund-policy">
          <h2>{{ titleOf('refund-policy') }}</h2>

          <p>
            We offer a <b>100% refund</b> within 7 days of your purchase. No
            questions asked.
          </p>

          <p>
            If you are not satisfied with DeepNotes, please reach out at
            <a href="mailto:contact@deepnotes.app?subject=Refund Request"
              >contact@deepnotes.app</a
            >.
          </p>
        </section>

        <section id="subscription-expiration">
          <h2>{{ titleOf('subscription-expiration') }}</h2>

          <p>
            When your subscription expires, all pages created during your
            subscription becomes read-only. You will not be able to edit them,
            but you will still be able to view them.
          </p>
        </section>
      </div>

      <Gap style="height: 80px" />

      <div class="prose centered">
        Have other questions? Feel free to reach out on our socials.<br />
        We are most active on
        <a href="https://discord.gg/UaF2gPTUPh"><b>Discord</b></a
        >.
      </div>

      <Gap style="height: 160px" />
    </ResponsiveContainer>
  </q-page>
</template>

<script setup lang="ts">
import ExpandableImage from 'src/shared/components/ExpandableImage.vue';
import Gap from 'src/shared/components/Gap.vue';
import ResponsiveContainer from 'src/shared/components/ResponsiveContainer.vue';
import { useMeta } from 'src/shared/utils/use-meta';

useMeta(() => ({
  title: 'Help - DeepNotes',
}));

// Each id is also the section's anchor, and the last part of the address the
// help pages had before they were merged (see the redirect in the router)
const questions = [
  { id: 'what-is-deepnotes', title: 'What is DeepNotes? Also, why?' },
  {
    id: 'forgot-password',
    title: "I've forgotten my password. What can I do?",
  },
  { id: 'offline-usage', title: 'Can I use DeepNotes while offline?' },
  {
    id: 'multi-page-text-search',
    title: 'Can I search text across multiple pages?',
  },
  { id: 'creating-group', title: 'How to create a group?' },
  { id: 'inviting-users', title: 'How to invite users to a group?' },
  { id: 'joining-group', title: 'How to join a group?' },
  {
    id: 'refund-policy',
    title: 'What is the refund policy on DeepNotes?',
  },
  {
    id: 'subscription-expiration',
    title: 'What happens when my subscription expires?',
  },
];

function titleOf(id: string) {
  return questions.find((question) => question.id === id)?.title;
}
</script>

<style scoped lang="scss">
.question-list {
  max-width: 640px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--border);

  > li {
    margin: 0;
    border-bottom: 1px solid var(--border);
  }

  a {
    display: block;
    padding: 14px 4px;
    color: var(--foreground);
    font-weight: 500;
  }
  a:hover {
    color: var(--link);
  }
}

.answers {
  margin: 0 auto;

  > section {
    // Keeps the heading clear of the top bar when a link scrolls to it
    scroll-margin-top: 80px;
    margin-bottom: 56px;
  }

  h2 {
    margin-top: 0;
  }
}

ol.steps > li {
  margin-bottom: 24px;
}

.shots {
  display: flex;
  flex-wrap: wrap;
  // Each picture keeps its own proportions (a flex row would stretch them)
  align-items: flex-start;
  gap: 24px;
  margin-top: 12px;
}
</style>
