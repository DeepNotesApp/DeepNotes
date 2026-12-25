// Needs Postgres: run it with scripts/test-integration.sh
import {
  createKeyring,
  createPrivateKeyring,
  createSymmetricKeyring,
  DataLayer,
} from '@stdlib/crypto';
import { randomBytes } from 'crypto';
import type { Knex } from 'knex';
import sodium from 'libsodium-wrappers-sumo';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { sealReadablePageKeyrings } from '../src/seal-page-keyrings';

const enabled = process.env.INTEGRATION_TESTS === 'true';

describe.skipIf(!enabled)('sealing readable page keyrings', () => {
  let knex: Knex;

  const id = () => randomBytes(16).toString('base64url').slice(0, 21);
  const bytes = Buffer.alloc(1);

  beforeAll(async () => {
    await sodium.ready;

    const { getKnexConfig } = await import('../src/postgres');
    const make = (await import('knex')).default as any;

    knex = make(getKnexConfig());
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  beforeEach(async () => {
    await knex('pages').delete();
    await knex('groups').delete();
  });

  async function newPage({
    locked = false,
    isPublic = false,
    publicKeyring,
  }: {
    locked?: boolean;
    isPublic?: boolean;
    publicKeyring?: Buffer;
  } = {}) {
    const pair = sodium.crypto_box_keypair();
    const keyring = createSymmetricKeyring();
    const stored = locked
      ? keyring.wrapSymmetric(createSymmetricKeyring())
      : keyring;
    const pageId = id();
    const groupId = id();

    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      encrypted_name: bytes,
      access_keyring: isPublic ? bytes : null,
      public_keyring:
        publicKeyring ??
        Buffer.from(createKeyring(pair.publicKey).wrappedValue),
      encrypted_private_keyring: bytes,
      encrypted_content_keyring: bytes,
    });
    await knex('pages').insert({
      id: pageId,
      group_id: groupId,
      encrypted_symmetric_keyring: Buffer.from(stored.wrappedValue),
      encrypted_relative_title: bytes,
      encrypted_absolute_title: bytes,
    });

    return {
      pageId,
      groupId,
      keyring,
      privateKeyring: createPrivateKeyring(pair.privateKey),
    };
  }

  const read = async (pageId: string) =>
    createSymmetricKeyring(
      new Uint8Array(
        (
          await knex('pages').where('id', pageId).first()
        ).encrypted_symmetric_keyring,
      ),
    );

  it('seals only what is readable, and finds nothing the second time', async () => {
    const pages = [await newPage(), await newPage(), await newPage()];
    const locked = await newPage({ locked: true });
    const open = await newPage({ isPublic: true });
    const before = await read(locked.pageId);

    // Pages are read in parts: none may be skipped between two of them
    const report = await sealReadablePageKeyrings({
      knex,
      apply: true,
      batchSize: 2,
    });

    expect(report).toEqual({
      pages: 5,
      readable: 4,
      inPublicGroups: 1,
      sealed: 3,
      changed: 0,
      failed: [],
    });

    for (const { pageId, privateKeyring, keyring } of pages) {
      const sealed = await read(pageId);

      expect(sealed.topLayer).toBe(DataLayer.Asymmetric);
      expect(sealed.unwrapAsymmetric(privateKeyring).content).toEqual(
        keyring.content,
      );
    }

    expect((await read(locked.pageId)).wrappedValue).toEqual(
      before.wrappedValue,
    );
    expect((await read(open.pageId)).topLayer).toBe(DataLayer.Raw);

    expect(await sealReadablePageKeyrings({ knex, apply: true })).toMatchObject(
      { readable: 1, sealed: 0 },
    );
  });

  it('changes nothing unless told to', async () => {
    const { pageId } = await newPage();

    expect(
      await sealReadablePageKeyrings({ knex, apply: false }),
    ).toMatchObject({ readable: 1, sealed: 1 });
    expect((await read(pageId)).topLayer).toBe(DataLayer.Raw);
  });

  it('can be tried on one page, or on a few', async () => {
    const pages = [await newPage(), await newPage(), await newPage()];
    const layers = async () =>
      (await Promise.all(pages.map(({ pageId }) => read(pageId)))).map(
        ({ topLayer }) => topLayer,
      );

    await sealReadablePageKeyrings({
      knex,
      apply: true,
      pageId: pages[1].pageId,
    });
    expect(await layers()).toEqual([
      DataLayer.Raw,
      DataLayer.Asymmetric,
      DataLayer.Raw,
    ]);

    expect(
      await sealReadablePageKeyrings({ knex, apply: true, limit: 1 }),
    ).toMatchObject({ sealed: 1 });
    expect(
      (await layers()).filter((layer) => layer === DataLayer.Raw),
    ).toHaveLength(1);
  });

  it('leaves a page alone when its group has no usable public key', async () => {
    const broken = await newPage({ publicKeyring: Buffer.from([0, 1, 2]) });
    const fine = await newPage();

    const report = await sealReadablePageKeyrings({ knex, apply: true });

    expect(report.sealed).toBe(1);
    expect(report.failed).toEqual([
      { pageId: broken.pageId, reason: 'The public key has the wrong size.' },
    ]);
    expect((await read(broken.pageId)).topLayer).toBe(DataLayer.Raw);
    expect((await read(fine.pageId)).topLayer).toBe(DataLayer.Asymmetric);
  });

  it.each(['the page', 'the group'])(
    'does not overwrite what a browser wrote meanwhile: the keys of %s',
    async (what) => {
      const { pageId, groupId } = await newPage();
      const written = Buffer.from(
        createSymmetricKeyring().wrapSymmetric(createSymmetricKeyring())
          .wrappedValue,
      );

      // As a rotation does: the change is made, but not committed yet
      const trx = await knex.transaction();

      if (what === 'the group') {
        await trx('groups')
          .where('id', groupId)
          .update({ public_keyring: Buffer.from([0, 9]) });
      }
      await trx('pages')
        .where('id', pageId)
        .update({ encrypted_symmetric_keyring: written });

      const sealing = sealReadablePageKeyrings({ knex, apply: true });

      // Until the update waits for the rotation's lock
      for (;;) {
        const { rows } = await knex.raw(
          `select 1 from pg_stat_activity
           where datname = current_database() and wait_event_type = 'Lock'`,
        );

        if (rows.length > 0) {
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 20));
      }

      await trx.commit();

      expect(await sealing).toMatchObject({ sealed: 0, changed: 1 });
      expect(Buffer.from((await read(pageId)).wrappedValue)).toEqual(written);
    },
  );
});
