// Rows for the scheduler's integration tests (empty encrypted fields: nothing
// here reads them)
import { randomBytes } from 'crypto';

const DAY = 24 * 60 * 60 * 1000;

export const newId = () => randomBytes(16).toString('base64url').slice(0, 21);

export function groupFixture(knex: any) {
  const ago = (days: number) => new Date(Date.now() - days * DAY);

  /** A group with one page. `groupDue`/`pageDue` set the deletion dates. */
  return async function createGroup(options: {
    groupDeletedDaysAgo?: number;
    pageDeletedDaysAgo?: number;
    extraPages?: number;
    /** Makes it the personal group of a new user holding this many slots. */
    ownerSlots?: number;
    free?: boolean;
  }) {
    const groupId = newId();
    const pageId = newId();
    const dates = (days?: number) =>
      days == null ? {} : { permanent_deletion_date: ago(days) };

    await knex('groups').insert({
      id: groupId,
      main_page_id: pageId,
      encrypted_name: Buffer.alloc(1),
      public_keyring: Buffer.alloc(1),
      encrypted_private_keyring: Buffer.alloc(1),
      encrypted_content_keyring: Buffer.alloc(1),
      ...dates(options.groupDeletedDaysAgo),
    });

    const pageIds = [pageId];
    let userId: string | undefined;

    if (options.ownerSlots != null) {
      userId = newId();

      await knex('users').insert({
        id: userId,
        starting_page_id: pageId,
        personal_group_id: groupId,
        public_keyring: Buffer.alloc(1),
        encrypted_private_keyring: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        encrypted_default_arrow: Buffer.alloc(1),
        encrypted_default_note: Buffer.alloc(1),
        encrypted_email: randomBytes(8),
        email_hash: randomBytes(8),
        encrypted_rehashed_login_hash: Buffer.alloc(1),
        num_free_pages: options.ownerSlots,
      });

      await knex('groups').where('id', groupId).update({ user_id: userId });
    }

    for (let i = 0; i < (options.extraPages ?? 0); i++) {
      pageIds.push(newId());
    }

    for (const [index, id] of pageIds.entries()) {
      await knex('pages').insert({
        id,
        group_id: groupId,
        encrypted_relative_title: Buffer.alloc(1),
        encrypted_absolute_title: Buffer.alloc(1),
        encrypted_symmetric_keyring: Buffer.alloc(1),
        free: options.free ?? null,
        ...(index === 0 ? dates(options.pageDeletedDaysAgo) : {}),
      });
    }

    return { groupId, pageId, pageIds, userId };
  };
}
