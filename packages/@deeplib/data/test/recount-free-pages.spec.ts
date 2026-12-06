// Needs Postgres: run it with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { readFileSync } from 'fs';
import type { Knex } from 'knex';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { runMigrations } from '../src/migrate';

const enabled = process.env.INTEGRATION_TESTS === 'true';
const DAY = 24 * 60 * 60 * 1000;

describe.skipIf(!enabled)('the free page recount migration', () => {
  let admin: Knex;
  let knex: Knex;
  let database: string;

  beforeAll(async () => {
    const { getKnexConfig } = await import('../src/postgres');
    const make = (await import('knex')).default as any;

    admin = make(getKnexConfig());
    database = `recount_test_${randomBytes(6).toString('hex')}`;
    await admin.raw(`CREATE DATABASE ${database}`);

    const config = getKnexConfig();

    knex = make({
      ...config,
      connection: { ...(config.connection as object), database },
    });

    await runMigrations(knex);
  });

  afterAll(async () => {
    await knex?.destroy();
    await admin?.raw(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
    await admin?.destroy();
  });

  const id = () => randomBytes(16).toString('base64url').slice(0, 21);
  const bytes = Buffer.alloc(1);

  async function user(counter: number, pages: (Date | null | 'main')[]) {
    const userId = id();
    const groupId = id();
    const mainId = id();

    await knex('groups').insert({
      id: groupId,
      main_page_id: mainId,
      encrypted_name: bytes,
      public_keyring: bytes,
      encrypted_private_keyring: bytes,
      encrypted_content_keyring: bytes,
    });
    await knex('users').insert({
      id: userId,
      starting_page_id: mainId,
      personal_group_id: groupId,
      public_keyring: bytes,
      encrypted_private_keyring: bytes,
      encrypted_symmetric_keyring: bytes,
      encrypted_default_arrow: bytes,
      encrypted_default_note: bytes,
      encrypted_email: randomBytes(8),
      email_hash: randomBytes(8),
      encrypted_rehashed_login_hash: bytes,
      num_free_pages: counter,
    });
    await knex('groups').where('id', groupId).update({ user_id: userId });

    for (const deleted of ['main', ...pages] as const) {
      await knex('pages').insert({
        id: deleted === 'main' ? mainId : id(),
        group_id: groupId,
        encrypted_relative_title: bytes,
        encrypted_absolute_title: bytes,
        encrypted_symmetric_keyring: bytes,
        free: true,
        permanent_deletion_date: deleted === 'main' ? null : deleted,
      });
    }

    return userId;
  }

  it('counts what is held, and never raises a counter', async () => {
    const past = new Date(Date.now() - DAY);
    const future = new Date(Date.now() + DAY);

    // 2 held (one of them in the trash), 1 deleted for good, main page ignored
    const inflated = await user(9, [null, future, past]);
    const exact = await user(2, [null, future]);
    const behind = await user(1, [null, future]);

    const sql = readFileSync(
      new URL(
        '../migrations/20261206000000_recount_free_pages.sql',
        import.meta.url,
      ),
      'utf8',
    );
    await knex.raw(sql);

    const counter = async (userId: string) =>
      (await knex('users').where('id', userId).first()).num_free_pages;

    expect(await counter(inflated)).toBe(2);
    expect(await counter(exact)).toBe(2);
    expect(await counter(behind)).toBe(1);
  });
});
