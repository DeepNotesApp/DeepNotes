// Needs a throwaway KeyDB and Postgres: run it with scripts/test-integration.sh
//
// Every field the realtime protocol exposes has its own rule for who may read
// and write it, and this is the main thing that keeps one user's data from
// another. This test asks every rule, for every kind of user, and compares the
// answers with authorization-matrix.txt.
//
// If it fails, someone's access changed. Read the diff in the matrix: it is
// meant to be reviewed. Only update the file for a change that is intended:
//   UPDATE_MATRIX=true bash scripts/test-integration.sh apps/realtime-server
import { randomBytes } from 'crypto';
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const enabled = process.env.INTEGRATION_TESTS === 'true';
const MATRIX_FILE = path.join(__dirname, 'authorization-matrix.txt');

const ACTORS = [
  'anonymous',
  'outsider',
  'viewer',
  'member',
  'moderator',
  'admin',
  'owner',
] as const;
type Actor = (typeof ACTORS)[number];

describe.skipIf(!enabled)('authorization matrix', () => {
  let knex: any;
  let redis: any;
  let dataHashes: any;
  let dataAbstraction: any;

  const newId = () => randomBytes(16).toString('base64url').slice(0, 21);

  const userIds = {} as Record<Exclude<Actor, 'anonymous'>, string>;
  let privateGroupId: string;
  let publicGroupId: string;
  let privatePageId: string;
  let publicPageId: string;

  async function createGroup(isPublic: boolean) {
    const [groupId, pageId] = [newId(), newId()];

    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
      // A group is public when its access keyring is stored in the clear
      access_keyring: isPublic ? Buffer.alloc(1) : null,
    });
    await knex('pages').insert({
      id: pageId,
      group_id: groupId,
      encrypted_relative_title: Buffer.alloc(1),
      encrypted_absolute_title: Buffer.alloc(1),
      encrypted_symmetric_keyring: Buffer.alloc(1),
    });

    return { groupId, pageId };
  }

  async function addMember(groupId: string, userId: string, role: string) {
    await knex('group_members').insert({
      user_id: userId,
      group_id: groupId,
      role,
      encrypted_internal_keyring: Buffer.alloc(1),
    });
  }

  /** The suffixes that make sense for each kind of hash, named for the report */
  function suffixes(prefix: string, actorId: string | undefined) {
    const self = actorId ?? 'nobody-signed-in';
    const other = userIds.owner;

    switch (prefix) {
      case 'group':
        return {
          'private group': privateGroupId,
          'public group': publicGroupId,
        };
      case 'page':
      case 'page-snapshots':
      case 'page-backlinks':
        return {
          'page in private group': privatePageId,
          'page in public group': publicPageId,
        };
      case 'group-member':
      case 'group-join-request':
      case 'group-join-invitation':
        return {
          'private group, about themselves': `${privateGroupId}:${self}`,
          'private group, about the owner': `${privateGroupId}:${other}`,
          'public group, about themselves': `${publicGroupId}:${self}`,
          'public group, about the owner': `${publicGroupId}:${other}`,
        };
      case 'user':
        return { 'their own': self, "the owner's": other };
      case 'user-page':
        return {
          'their own': `${self}:${privatePageId}`,
          "the owner's": `${other}:${privatePageId}`,
        };
      case 'session':
        return { 'any session': newId() };
      case 'email':
        return { 'any address': 'someone@example.com' };
      default:
        return { any: 'x' };
    }
  }

  async function buildMatrix() {
    const lines: string[] = [];

    for (const prefix of Object.keys(dataHashes).sort()) {
      for (const field of Object.keys(dataHashes[prefix].fields).sort()) {
        const info = dataHashes[prefix].fields[field];

        for (const kind of ['userGettable', 'userSettable'] as const) {
          if (info[kind] == null) {
            continue;
          }

          const verb = kind === 'userGettable' ? 'read' : 'write';
          const labels = Object.keys(suffixes(prefix, undefined));

          for (const label of labels) {
            const cells: string[] = [];

            for (const actor of ACTORS) {
              const actorId =
                actor === 'anonymous' ? undefined : userIds[actor];

              const allowed = await info[kind]({
                dataAbstraction,
                userId: actorId,
                suffix: (suffixes(prefix, actorId) as any)[label],
              });

              cells.push(`${actor}=${allowed ? 'yes' : '-'}`);
            }

            lines.push(
              `${prefix} > ${field} | ${verb} | ${label} | ${cells.join(' ')}`,
            );
          }
        }

        if (info.userGettable == null && info.userSettable == null) {
          lines.push(`${prefix} > ${field} | not reachable by users`);
        }
      }
    }

    return lines.join('\n') + '\n';
  }

  beforeAll(async () => {
    Object.assign(process.env, { POSTGRES_SSL: 'false' });

    (await import('../src/data/knex')).initKnex();
    knex = (await import('@deeplib/db')).UserModel.knex();
    redis = (await import('../src/data/redis')).getRedis();
    dataHashes = (await import('@deeplib/data')).dataHashes;
    dataAbstraction = (
      await import('../src/data/data-abstraction')
    ).dataAbstraction();

    for (const actor of ACTORS.filter((actor) => actor !== 'anonymous')) {
      const id = newId();

      userIds[actor as keyof typeof userIds] = id;

      await knex('users').insert({
        id,
        starting_page_id: newId(),
        personal_group_id: newId(),
        public_keyring: Buffer.alloc(1),
        encrypted_private_keyring: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        encrypted_default_arrow: Buffer.alloc(1),
        encrypted_default_note: Buffer.alloc(1),
        encrypted_rehashed_login_hash: Buffer.alloc(1),
        email_hash: randomBytes(32),
        encrypted_email: randomBytes(16),
      });
    }

    ({ groupId: privateGroupId, pageId: privatePageId } =
      await createGroup(false));
    ({ groupId: publicGroupId, pageId: publicPageId } =
      await createGroup(true));

    for (const [actor, role] of [
      ['viewer', 'viewer'],
      ['member', 'member'],
      ['moderator', 'moderator'],
      ['admin', 'admin'],
      ['owner', 'owner'],
    ] as const) {
      await addMember(privateGroupId, userIds[actor], role);
      await addMember(publicGroupId, userIds[actor], role);
    }
  });

  afterAll(async () => {
    await redis?.quit();
    await knex?.destroy();
  });

  it('gives every kind of user the access recorded in the matrix', async () => {
    const matrix = await buildMatrix();

    if (process.env.UPDATE_MATRIX === 'true') {
      writeFileSync(MATRIX_FILE, matrix);
    }

    expect(matrix).toBe(readFileSync(MATRIX_FILE, 'utf8'));
  });

  // The matrix is meant to be reviewed, and updating it is one command, so the
  // guarantees that must never loosen are also stated here on their own.
  describe('guarantees', () => {
    const parse = (matrix: string) =>
      matrix
        .split('\n')
        .filter((line) => line.includes(' | ') && line.includes('='))
        .map((line) => {
          const [name, verb, label, cells] = line.split(' | ');
          const [prefix, field] = name.split(' > ');

          return {
            prefix,
            field,
            verb,
            label,
            access: Object.fromEntries(
              cells.split(' ').map((cell) => cell.split('=')),
            ) as Record<Actor, 'yes' | '-'>,
          };
        });

    it('lets nobody write while signed out', async () => {
      for (const row of parse(await buildMatrix())) {
        if (row.verb === 'write') {
          expect(row.access.anonymous, `${row.prefix} > ${row.field}`).toBe(
            '-',
          );
        }
      }
    });

    it("keeps one user's private data from everyone else", async () => {
      for (const row of parse(await buildMatrix())) {
        if (
          row.prefix === 'user' &&
          row.label === "the owner's" &&
          row.field !== 'public-keyring'
        ) {
          for (const actor of ACTORS.filter((actor) => actor !== 'owner')) {
            expect(
              row.access[actor],
              `${actor} on user > ${row.field} (${row.verb})`,
            ).toBe('-');
          }
        }
      }
    });

    it('lets only people with the right role change a group or its pages', async () => {
      const rows = parse(await buildMatrix());
      const find = (prefix: string, field: string, label: string) =>
        rows.find(
          (row) =>
            row.prefix === prefix &&
            row.field === field &&
            row.label === label &&
            row.verb === 'write',
        )!.access;

      expect(find('group', 'encrypted-name', 'private group')).toMatchObject({
        anonymous: '-',
        outsider: '-',
        viewer: '-',
        member: '-',
        moderator: '-',
        admin: 'yes',
        owner: 'yes',
      });
      expect(
        find('page', 'encrypted-relative-title', 'page in private group'),
      ).toMatchObject({
        anonymous: '-',
        outsider: '-',
        viewer: '-',
        admin: 'yes',
        owner: 'yes',
      });
    });

    it('hides a private group from people outside it', async () => {
      for (const row of parse(await buildMatrix())) {
        if (
          row.prefix === 'group' &&
          row.label === 'private group' &&
          [
            'encrypted-name',
            'encrypted-content-keyring',
            'encrypted-private-keyring',
          ].includes(row.field)
        ) {
          expect(row.access.anonymous, row.field).toBe('-');
          expect(row.access.outsider, row.field).toBe('-');
        }
        if (
          row.prefix === 'page' &&
          row.label === 'page in private group' &&
          row.verb === 'read' &&
          row.field.startsWith('encrypted-')
        ) {
          expect(row.access.anonymous, row.field).toBe('-');
          expect(row.access.outsider, row.field).toBe('-');
        }
      }
    });
  });
});
