// The ordering and naming rules run everywhere. The rest needs Postgres: run it
// with scripts/test-integration.sh
import { randomBytes } from 'crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs';
import type { Knex } from 'knex';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  adoptMigration,
  getAppliedMigrations,
  getMigrationStatus,
  listMigrationFiles,
  MIGRATIONS_DIRECTORY,
  MigrationError,
  runMigrations,
} from '../src/migrate';

const enabled = process.env.INTEGRATION_TESTS === 'true';

function migrationsDirectory(files: Record<string, string>) {
  const directory = mkdtempSync(join(tmpdir(), 'migrations-'));

  for (const [name, sql] of Object.entries(files)) {
    writeFileSync(join(directory, name), sql);
  }

  return directory;
}

describe('migration files', () => {
  it('every file in the repository is correctly named, in order', () => {
    const names = listMigrationFiles();

    expect(names.length).toBeGreaterThan(0);
    expect(names[0]).toBe('20231201000000_baseline.sql');
    expect(names).toEqual([...names].sort());
  });

  it('refuses names that would be skipped or misordered', () => {
    for (const name of [
      '1_add_x.sql',
      '20261204_add_x.sql',
      '20261204123000-add-x.sql',
      '20261204123000_Add_X.sql',
      '20261204123000_add_x.SQL',
      '20261204123000.sql',
    ]) {
      const directory = migrationsDirectory({ [name]: 'select 1' });

      expect(() => listMigrationFiles(directory), name).toThrow(MigrationError);

      rmSync(directory, { recursive: true });
    }
  });

  it('refuses two migrations with the same timestamp', () => {
    const directory = migrationsDirectory({
      '20261204123000_a.sql': 'select 1',
      '20261204123000_b.sql': 'select 1',
    });

    expect(() => listMigrationFiles(directory)).toThrow(/share the timestamp/);

    rmSync(directory, { recursive: true });
  });
});

describe.skipIf(!enabled)('migrations on Postgres', () => {
  let admin: Knex;
  let make: (config: object) => Knex;
  const databases: string[] = [];
  const open: Knex[] = [];
  const directories: string[] = [];

  async function newDatabase() {
    const name = `migrate_test_${randomBytes(6).toString('hex')}`;

    await admin.raw(`CREATE DATABASE ${name}`);
    databases.push(name);

    const { getKnexConfig } = await import('../src/postgres');
    const config = getKnexConfig();
    const knex = make({
      ...config,
      connection: { ...(config.connection as object), database: name },
    });

    open.push(knex);

    return knex;
  }

  const directoryOf = (files: Record<string, string>) => {
    const directory = migrationsDirectory(files);

    directories.push(directory);

    return directory;
  };

  const tables = async (knex: Knex) =>
    (
      await knex.raw(
        `select tablename from pg_tables where schemaname = 'public' order by 1`,
      )
    ).rows.map((row: { tablename: string }) => row.tablename);

  beforeAll(async () => {
    const { getKnexConfig } = await import('../src/postgres');

    make = (await import('knex')).default as any;
    admin = make(getKnexConfig());
  });

  afterAll(async () => {
    for (const knex of open) await knex.destroy();

    for (const name of databases) {
      await admin.raw(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    }

    await admin?.destroy();

    for (const directory of directories) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('builds the whole schema on an empty database, once', async () => {
    const knex = await newDatabase();

    expect(await runMigrations(knex)).toEqual(listMigrationFiles());
    expect(await runMigrations(knex)).toEqual([]);

    const names = await tables(knex);

    for (const table of ['users', 'pages', 'page_updates', 'sessions']) {
      expect(names).toContain(table);
    }

    for (const table of ['locks', 'rate_limits', 'pubsub_messages']) {
      expect(names).toContain(table);
    }

    // The functions the schema depends on work
    const { rows } = await knex.raw('select length(public.nanoid()) as n');

    expect(rows[0].n).toBe(21);

    // The dump's session settings must not stay on the connection
    const path = await knex.raw('show search_path');

    expect(path.rows[0].search_path).toContain('public');
  });

  it('does not record a concurrent index that failed to build', async () => {
    const knex = await newDatabase();
    const create = (name: string) =>
      `-- migrate:no-transaction\nCREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS ${name} ON public.t (a);\n`;

    await knex.raw('create table public.t (a int)');
    await knex.raw('insert into public.t values (1), (1)');

    const directory = migrationsDirectory({
      '20990101000000_unique_a.sql': create('t_a_idx'),
    });

    await expect(runMigrations(knex, directory)).rejects.toThrow(/could not create unique index/);
    // Run again, the statement does nothing: the index is still unusable
    await expect(runMigrations(knex, directory)).rejects.toThrow(
      /Invalid index.*t_a_idx/,
    );

    await knex.raw('delete from public.t');
    await knex.raw('drop index public.t_a_idx');

    expect(await runMigrations(knex, directory)).toHaveLength(1);
  });

  it('does not touch a database when only asked for the status', async () => {
    const knex = await newDatabase();

    const status = await getMigrationStatus(knex);

    expect(status.applied).toEqual([]);
    expect(status.pending).toEqual(listMigrationFiles());
    expect(await tables(knex)).toEqual([]);
  });

  it('refuses to run the baseline over an existing schema, and adopts it', async () => {
    const knex = await newDatabase();
    const [baseline, ...later] = listMigrationFiles();

    // A database made by the baseline alone, as the ones before the runner
    const directory = directoryOf({
      [baseline]: readFileSync(join(MIGRATIONS_DIRECTORY, baseline), 'utf8'),
    });

    await runMigrations(knex, directory);
    await knex.raw('drop table knex_migrations, knex_migrations_lock');

    await expect(runMigrations(knex)).rejects.toThrow(/--adopt/);
    await expect(adoptMigration(knex, 'not_the_first.sql')).rejects.toThrow(
      /oldest pending/,
    );

    await adoptMigration(knex, baseline);

    expect(await getAppliedMigrations(knex)).toEqual([baseline]);
    // Whatever came after the baseline still runs on top of it
    expect(await runMigrations(knex)).toEqual(later);
  });

  it('runs a new migration after an adopted baseline, and only that one', async () => {
    const knex = await newDatabase();
    const baseline = '20231201000000_baseline.sql';
    const directory = directoryOf({
      [baseline]: 'create table users (id int)',
    });

    // The database has users, the "baseline" would fail on it
    await knex.raw('create table users (id int)');
    await adoptMigration(knex, baseline, directory);

    writeFileSync(
      join(directory, '20261204123000_add_nickname.sql'),
      'alter table users add column nickname text',
    );

    expect(await runMigrations(knex, directory)).toEqual([
      '20261204123000_add_nickname.sql',
    ]);

    const columns = await knex.raw(
      `select column_name from information_schema.columns where table_name = 'users'`,
    );

    expect(columns.rows.map((r: any) => r.column_name).sort()).toEqual([
      'id',
      'nickname',
    ]);
  });

  it('is all or nothing: one failing migration undoes the whole batch', async () => {
    const knex = await newDatabase();
    const directory = directoryOf({
      '20261204000001_ok.sql': 'create table first_one (id int)',
      '20261204000002_broken.sql':
        'create table half_done (id int); select 1 / 0;',
      '20261204000003_never.sql': 'create table never_made (id int)',
    });

    await expect(runMigrations(knex, directory)).rejects.toThrow();

    // Knex runs the pending migrations in one transaction
    expect(await getAppliedMigrations(knex)).toEqual([]);
    expect(await tables(knex)).not.toContain('first_one');
    expect(await tables(knex)).not.toContain('half_done');

    // Fixing the file lets everything run
    writeFileSync(
      join(directory, '20261204000002_broken.sql'),
      'create table half_done (id int)',
    );

    expect(await runMigrations(knex, directory)).toHaveLength(3);
  });

  it('keeps a "?" in the SQL, and runs several statements', async () => {
    const knex = await newDatabase();
    const directory = directoryOf({
      '20261204000001_json.sql': `
        create table docs (data jsonb);
        insert into docs values ('{"a": 1}');
        create view has_a as select * from docs where data ? 'a';
      `,
    });

    await runMigrations(knex, directory);

    expect((await knex('has_a').count('* as n'))[0].n).toBe('1');
  });

  it('lets a migration opt out of the transaction', async () => {
    const knex = await newDatabase();
    const directory = directoryOf({
      '20261204000001_table.sql': 'create table big (id int)',
      '20261204000002_index.sql':
        '-- migrate:no-transaction\ncreate index concurrently big_id on big (id)',
    });

    expect(await runMigrations(knex, directory)).toHaveLength(2);

    const index = await knex.raw(
      `select 1 from pg_indexes where indexname = 'big_id'`,
    );

    expect(index.rows).toHaveLength(1);

    // Without the line, Postgres itself refuses
    const other = await newDatabase();
    const strict = directoryOf({
      '20261204000001_table.sql': 'create table big (id int)',
      '20261204000002_index.sql':
        'create index concurrently big_id on big (id)',
    });

    await expect(runMigrations(other, strict)).rejects.toThrow(
      /transaction block/,
    );
  });

  it('refuses a database that is ahead of the code', async () => {
    const knex = await newDatabase();

    await runMigrations(
      knex,
      directoryOf({ '20261204000001_a.sql': 'select 1' }),
    );

    await expect(
      runMigrations(knex, directoryOf({ '20261204000002_b.sql': 'select 1' })),
    ).rejects.toThrow(/does not know/);
  });

  it('the migrations directory itself builds the schema the code expects', async () => {
    const knex = await newDatabase();

    await runMigrations(knex, MIGRATIONS_DIRECTORY);

    // The columns the code reads, one that production once had and the dump lacked
    const { rows } = await knex.raw(
      `select 1 from information_schema.columns where table_name = 'users' and column_name = 'favorite_page_ids'`,
    );

    expect(rows).toHaveLength(1);
  });

  it('feedback is deleted with the account that sent it, and only that', async () => {
    const knex = await newDatabase();

    await runMigrations(knex, MIGRATIONS_DIRECTORY);

    const ref = 'x'.repeat(21);
    const bytes = Buffer.from([0]);

    await knex.raw(
      `insert into public.users (id, starting_page_id, personal_group_id,
         public_keyring, encrypted_private_keyring, encrypted_symmetric_keyring,
         encrypted_default_arrow, encrypted_default_note, encrypted_email,
         email_hash, encrypted_rehashed_login_hash)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ref, ref, ref, ...Array(8).fill(bytes)],
    );
    await knex.raw(
      `insert into public.feedback (user_id, message)
       values (?, 'mine'), (null, 'visitor')`,
      [ref],
    );

    // The statement account deletion runs (see deleteUser)
    await knex.raw('DELETE FROM public.feedback WHERE user_id = ?', [ref]);

    const { rows } = await knex.raw('select message from public.feedback');

    expect(rows).toEqual([{ message: 'visitor' }]);
  });
});
