// Needs a throwaway Postgres: run it with scripts/test-integration.sh
//
// Every procedure that takes an id is called by someone who has nothing to do
// with what the id points at, and must refuse. A procedure that is not listed
// here fails the test: decide what an outsider gets from it, and add it.
import { randomBytes } from 'crypto';
import { readdirSync } from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import type { User } from './support/world';
import { createUser, newId, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

const modules = import.meta.glob('../src/websocket/**/*.ts');

// Importing the procedures loads modules that read their secrets right away
if (enabled) {
  stubSecrets();
}

const bytes = () => new Uint8Array([1]);

interface World {
  victim: User;
  outsider: User;
}

/** A call with someone else's id, and how it must be turned away */
interface Refusal {
  input: (world: World) => unknown;
  /** The tRPC code of the refusal; `quiet` when it answers and does nothing */
  with?: 'NOT_FOUND' | 'BAD_REQUEST' | 'FORBIDDEN' | 'quiet' | 'any';
}

/** Why there is nobody else's id to try */
type NoForeignId = string;

const OWN = 'acts on the signed-in account only';
const SESSION = 'signing in and out: no id of anything';

const groupInput =
  (extra: Record<string, unknown> = {}) =>
  ({ victim }: World) => ({ groupId: victim.groupId, ...extra });
const pageInput =
  (extra: Record<string, unknown> = {}) =>
  ({ victim }: World) => ({ pageId: victim.pageId, ...extra });
/** The outsider's own page, named together with the victim's snapshot */
const mixedSnapshot = ({ victim, outsider }: World) => ({
  pageId: outsider.pageId,
  snapshotId: victim.snapshotId,
});

const groupCreation = () => ({
  groupEncryptedName: bytes(),
  groupIsPublic: true,
  groupAccessKeyring: bytes(),
  groupEncryptedInternalKeyring: bytes(),
  groupEncryptedContentKeyring: bytes(),
  groupPublicKeyring: bytes(),
  groupEncryptedPrivateKeyring: bytes(),
  groupOwnerEncryptedName: bytes(),
});

const newPage = () => ({
  pageEncryptedSymmetricKeyring: bytes(),
  pageEncryptedRelativeTitle: bytes(),
  pageEncryptedAbsoluteTitle: bytes(),
});

const HTTP: Record<string, Refusal[] | NoForeignId> = {
  'users.account.register': [
    {
      // Ids chosen by the browser must be new ones
      input: ({ victim }) => ({
        email: 'someone@example.test',
        loginHash: bytes(),
        userId: newId(),
        groupId: victim.groupId,
        pageId: victim.pageId,
        userPublicKeyring: bytes(),
        userEncryptedPrivateKeyring: bytes(),
        userEncryptedSymmetricKeyring: bytes(),
        userEncryptedName: bytes(),
        userEncryptedDefaultNote: bytes(),
        userEncryptedDefaultArrow: bytes(),
        groupCreation: groupCreation(),
        pageCreation: newPage(),
      }),
      with: 'any',
    },
  ],
  'users.account.resendVerificationEmail':
    'takes an email address: the mail goes to its owner',
  'users.account.verifyEmail': 'takes the secret code of the mail',
  'users.account.deletionByMail.request':
    'takes an email address: the mail goes to its owner',
  'users.account.deletionByMail.confirm': 'takes the secret code of the mail',
  'users.account.deletionByMail.cancel': 'takes the secret code of the mail',
  'users.account.emailChange.request': OWN,
  'users.account.delete': OWN,
  'users.account.stripe.createCheckoutSession': OWN,
  'users.account.stripe.createPortalSession': OWN,
  'users.account.stripe.visitorCurrency': 'public: only reads the request’s country',
  'users.account.twoFactorAuth.enable.request': OWN,
  'users.account.twoFactorAuth.enable.finish': OWN,
  'users.account.twoFactorAuth.disable': OWN,
  'users.account.twoFactorAuth.forgetTrustedDevices': OWN,
  'users.account.twoFactorAuth.generateRecoveryCodes': OWN,
  'users.account.twoFactorAuth.load': OWN,

  'users.pages.addFavoritePages': 'a list of ids of the user’s own',
  'users.pages.removeFavoritePages': 'a list of ids of the user’s own',
  'users.pages.removeRecentPages': 'a list of ids of the user’s own',
  'users.pages.clearFavoritePages': OWN,
  'users.pages.clearRecentPages': OWN,
  'users.pages.getCurrentPath':
    'answers from the pages the user has been on, and remembers only that',
  'users.pages.getGroupIds': OWN,
  'users.pages.getStartingPageId': OWN,
  'users.pages.setEncryptedDefaultArrow': OWN,
  'users.pages.setEncryptedDefaultNote': OWN,
  'users.pages.notifications.load': OWN,
  'users.pages.notifications.markAsRead': OWN,

  'sessions.login': SESSION,
  'sessions.logout': SESSION,
  'sessions.refresh': SESSION,

  'feedback.send': 'no id of anything',

  // Public by design, as the realtime protocol's `group.main-page-id` is
  'groups.getMainPageId': 'every group says which page is its main one',
  'groups.getPages': [{ input: groupInput() }],
  'groups.getUserIds': [{ input: groupInput() }],
  'groups.deletion.delete': [{ input: groupInput() }],
  'groups.deletion.restore': [{ input: groupInput() }],
  'groups.deletion.deletePermanently': [{ input: groupInput() }],
  'groups.privacy.makePublic': [
    { input: groupInput({ accessKeyring: bytes() }) },
  ],
  'groups.privacy.setJoinRequestsAllowed': [
    { input: groupInput({ areJoinRequestsAllowed: true }) },
  ],
  'groups.password.enable': [
    {
      input: groupInput({
        groupPasswordHash: bytes(),
        groupEncryptedContentKeyring: bytes(),
      }),
    },
  ],
  'groups.password.change': [
    {
      input: groupInput({
        groupCurrentPasswordHash: bytes(),
        groupNewPasswordHash: bytes(),
        groupEncryptedContentKeyring: bytes(),
      }),
    },
  ],
  'groups.password.disable': [
    {
      input: groupInput({
        groupPasswordHash: bytes(),
        groupEncryptedContentKeyring: bytes(),
      }),
    },
  ],

  'pages.bump': [
    {
      input: ({ victim, outsider }) => ({
        pageId: victim.pageId,
        parentPageId: outsider.pageId,
      }),
      with: 'quiet',
    },
    {
      input: ({ victim, outsider }) => ({
        pageId: outsider.pageId,
        parentPageId: victim.pageId,
      }),
      // The parent is not one the outsider ever came from
      with: 'BAD_REQUEST',
    },
  ],
  'pages.create': [
    {
      input: ({ victim }) => ({
        parentPageId: victim.pageId,
        groupId: victim.groupId,
        pageId: newId(),
        ...newPage(),
      }),
    },
    {
      // "Creating" a group that exists must not take it over
      input: ({ victim, outsider }) => ({
        parentPageId: outsider.pageId,
        groupId: victim.groupId,
        pageId: newId(),
        ...newPage(),
        groupCreation: groupCreation(),
      }),
      with: 'any',
    },
    {
      input: ({ victim, outsider }) => ({
        parentPageId: outsider.pageId,
        groupId: outsider.groupId,
        pageId: victim.pageId,
        ...newPage(),
      }),
      with: 'any',
    },
  ],
  'pages.backlinks.create': [
    {
      input: ({ victim, outsider }) => ({
        sourcePageId: outsider.pageId,
        targetPageId: victim.pageId,
      }),
    },
    {
      input: ({ victim, outsider }) => ({
        sourcePageId: victim.pageId,
        targetPageId: outsider.pageId,
      }),
    },
  ],
  'pages.backlinks.delete': [
    {
      input: ({ victim, outsider }) => ({
        sourcePageId: outsider.pageId,
        targetPageId: victim.pageId,
      }),
    },
  ],
  'pages.deletion.delete': [{ input: pageInput() }],
  'pages.deletion.restore': [{ input: pageInput() }],
  'pages.deletion.deletePermanently': [{ input: pageInput() }],
  'pages.snapshots.save': [
    {
      input: pageInput({
        encryptedSymmetricKey: bytes(),
        encryptedData: bytes(),
      }),
    },
  ],
  'pages.snapshots.load': [
    {
      input: ({ victim }) => ({
        pageId: victim.pageId,
        snapshotId: victim.snapshotId,
      }),
    },
    { input: mixedSnapshot, with: 'NOT_FOUND' },
  ],
  'pages.snapshots.delete': [
    {
      input: ({ victim }) => ({
        pageId: victim.pageId,
        snapshotId: victim.snapshotId,
      }),
    },
    { input: mixedSnapshot, with: 'quiet' },
  ],
};

const patient = ({ victim }: World) => ({
  groupId: victim.groupId,
  patientId: victim.id,
});
const self = ({ victim, outsider }: World) => ({
  groupId: victim.groupId,
  patientId: outsider.id,
});
const keyrings = () => ({
  encryptedAccessKeyring: bytes(),
  encryptedInternalKeyring: bytes(),
});

/**
 * The multi-step endpoints, by file under src/websocket: only the first step
 * can be reached without passing the ones before it.
 */
const WEBSOCKET: Record<string, [step: string, Refusal[]] | NoForeignId> = {
  'groups/change-user-role': [
    'changeUserRoleStep1',
    [{ input: (w) => ({ ...patient(w), requestedRole: 'viewer' }) }],
  ],
  'groups/remove-user': [
    'removeUserStep1',
    [{ input: patient }, { input: self }],
  ],
  'groups/rotate-keys': ['rotateKeysStep1', [{ input: groupInput() }]],
  'groups/privacy/make-private': [
    'makePrivateStep1',
    [{ input: groupInput() }],
  ],
  'groups/join-invitations/send': [
    'sendStep1',
    [
      {
        input: (w) => ({
          ...self(w),
          invitationRole: 'owner',
          ...keyrings(),
          userEncryptedName: bytes(),
          userEncryptedNameForUser: bytes(),
        }),
      },
    ],
  ],
  'groups/join-invitations/accept': [
    'acceptStep1',
    [{ input: groupInput({ userEncryptedName: bytes() }) }],
  ],
  'groups/join-invitations/reject': [
    'rejectStep1',
    [{ input: groupInput(), with: 'BAD_REQUEST' }],
  ],
  'groups/join-invitations/cancel': ['cancelStep1', [{ input: patient }]],
  'groups/join-requests/send': [
    'sendStep1',
    [
      {
        // The group does not take join requests
        input: groupInput({
          encryptedUserName: bytes(),
          encryptedUserNameForUser: bytes(),
        }),
      },
    ],
  ],
  'groups/join-requests/accept': [
    'acceptStep1',
    [{ input: (w) => ({ ...self(w), targetRole: 'owner', ...keyrings() }) }],
  ],
  'groups/join-requests/reject': ['rejectStep1', [{ input: self }]],
  'groups/join-requests/cancel': [
    'cancelStep1',
    [{ input: groupInput(), with: 'BAD_REQUEST' }],
  ],
  'pages/move': [
    'moveStep1',
    [
      {
        input: ({ victim, outsider }) => ({
          pageId: victim.pageId,
          destGroupId: outsider.groupId,
          setAsMainPage: false,
        }),
      },
      {
        input: ({ victim, outsider }) => ({
          pageId: outsider.pageId,
          destGroupId: victim.groupId,
          setAsMainPage: false,
        }),
      },
    ],
  ],
  'users/account/change-password': OWN,
  'users/account/email-change/finish': OWN,
  'users/account/rotate-keys': OWN,
};

describe.skipIf(!enabled)('an outsider with someone else’s ids', () => {
  let knex: any;
  let world: World;
  let appRouter: typeof import('../src/trpc/router').appRouter;
  let context: () => any;

  /** Every row that is about the victim */
  async function victimRows() {
    const { id, groupId, pageId } = world.victim;

    const tables: [string, string, string][] = [
      ['users', 'id', id],
      ['users_pages', 'user_id', id],
      ['users_notifications', 'user_id', id],
      ['groups', 'id', groupId],
      ['group_members', 'group_id', groupId],
      ['group_join_invitations', 'group_id', groupId],
      ['group_join_requests', 'group_id', groupId],
      ['pages', 'group_id', groupId],
      ['page_snapshots', 'page_id', pageId],
      ['page_links', 'target_page_id', pageId],
    ];

    return await Promise.all(
      tables.map(async ([table, column, value]) => [
        table,
        await knex(table).where(column, value),
      ]),
    );
  }

  /** What every check ends with: the refusal, and the victim's rows as before */
  async function expectRefused(refusal: Refusal, call: () => Promise<unknown>) {
    const before = await victimRows();
    const expected = refusal.with ?? 'FORBIDDEN';

    if (expected === 'quiet') {
      await call();
    } else if (expected === 'any') {
      await expect(call()).rejects.toThrow();
    } else {
      await expect(call()).rejects.toMatchObject({ code: expected });
    }

    expect(await victimRows()).toEqual(before);
  }

  beforeAll(async () => {
    const support = await import(
      '../../../packages/@deeplib/data/test/support/data'
    );
    const [
      { PostgresRateLimitStore },
      { knexRunner },
      locks,
      { buildContext },
      { generateTokens },
      router,
      { default: sodium },
    ] = await Promise.all([
      import('@deeplib/data'),
      import('@stdlib/db'),
      import('@stdlib/locks'),
      import('../src/trpc/build-context'),
      import('../src/utils/jwt'),
      import('../src/trpc/router'),
      import('libsodium-wrappers-sumo'),
    ]);

    await sodium.ready;

    knex = support.getKnex();
    appRouter = router.appRouter;

    world = {
      victim: await createUser(knex),
      outsider: await createUser(knex),
    };

    const sessionId = newId();
    const deviceId = newId();

    await knex('devices').insert({
      id: deviceId,
      user_id: world.outsider.id,
      hash: randomBytes(8),
    });
    await knex('sessions').insert({
      id: sessionId,
      user_id: world.outsider.id,
      device_id: deviceId,
      encryption_key: Buffer.alloc(1),
      refresh_code: newId(),
      expiration_date: new Date(Date.now() + 60_000),
      invalidated: false,
    });

    const locker = new locks.PostgresLocker(knexRunner(knex));
    const { accessToken } = generateTokens({
      userId: world.outsider.id,
      sessionId,
      refreshCode: newId(),
      rememberSession: false,
    });

    context = () =>
      buildContext({
        req: {
          headers: {},
          cookies: { loggedIn: 'true', accessToken },
          socket: { remoteAddress: '203.0.113.1' },
        },
        res: { setCookie: () => {}, clearCookie: () => {} },
        services: {
          rateLimits: new PostgresRateLimitStore(knexRunner(knex)),
          dataAbstraction: support.dataAbstraction(),
          usingLocks: (resources, routine, signals) =>
            locks.usingLocks(locker, resources, routine, signals),
        },
      });
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  it('knows every procedure', () => {
    expect(Object.keys(appRouter._def.procedures).sort()).toEqual(
      Object.keys(HTTP).sort(),
    );
  });

  it('knows every multi-step endpoint', () => {
    const root = path.join(__dirname, '../src/websocket');
    const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts'))
      .map((file) => file.replace(/\.ts$/, ''));

    expect(files.sort()).toEqual(Object.keys(WEBSOCKET).sort());
  });

  const http = Object.entries(HTTP).flatMap(([name, refusals]) =>
    typeof refusals === 'string'
      ? []
      : refusals.map((refusal, index) => ({ name, index, refusal })),
  );

  it.each(http)('$name refuses (case $index)', async ({ name, refusal }) => {
    const caller = appRouter.createCaller(context()) as any;
    const procedure = name.split('.').reduce((node, key) => node[key], caller);

    await expectRefused(refusal, () => procedure(refusal.input(world)));
  });

  const websocket = Object.entries(WEBSOCKET).flatMap(([file, entry]) =>
    typeof entry === 'string'
      ? []
      : entry[1].map((refusal, index) => ({
          file,
          step: entry[0],
          index,
          refusal,
        })),
  );

  it.each(websocket)(
    '$file refuses (case $index)',
    async ({ file, step, refusal }) => {
      const module = (await modules[`../src/websocket/${file}.ts`]()) as any;
      const ctx = { ...context(), userId: world.outsider.id };
      const input = refusal.input(world) as Record<string, any>;

      // What the endpoint makes when it takes its locks
      const state: Record<string, unknown> = { ...input };

      if (file === 'pages/move') {
        state.sourceGroupId = await ctx.dataAbstraction.hget(
          'page',
          input.pageId,
          'group-id',
        );
      }

      await expectRefused(refusal, () => module[step]({ ctx, input, state }));
    },
  );
});
