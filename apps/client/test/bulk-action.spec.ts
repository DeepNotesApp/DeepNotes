import { describe, expect, it, vi } from 'vitest';

import {
  bulkResultMessage,
  runBulkAction,
} from '../src/shared/utils/bulk-action';

const labels = { noun: 'page', verb: 'move', past: 'moved' };

describe('bulkResultMessage', () => {
  it('is one positive line when everything worked', () => {
    expect(bulkResultMessage(labels, 1, 0)).toEqual({
      message: 'Page moved successfully.',
      color: 'positive',
    });
    expect(bulkResultMessage(labels, 3, 0).message).toBe(
      'Pages moved successfully.',
    );
  });

  it('counts both sides when something failed', () => {
    expect(bulkResultMessage(labels, 2, 1)).toEqual({
      message: '2 pages were moved successfully.<br/>Failed to move 1 page.',
      color: 'negative',
      html: true,
    });
    expect(bulkResultMessage(labels, 1, 2).message).toBe(
      '1 page was moved successfully.<br/>Failed to move 2 pages.',
    );
    expect(bulkResultMessage(labels, 0, 1).message).toBe(
      'No pages were moved successfully.<br/>Failed to move 1 page.',
    );
  });

  it('works for nouns of more than one word', () => {
    expect(
      bulkResultMessage(
        { noun: 'join request', verb: 'reject', past: 'rejected' },
        0,
        2,
      ).message,
    ).toBe(
      'No join requests were rejected successfully.<br/>Failed to reject 2 join requests.',
    );
  });
});

describe('runBulkAction', () => {
  it('goes through every item, shows the progress and the result', async () => {
    const updates: any[] = [];
    const notify = vi.fn(() => (update: any) => updates.push(update));

    const result = await runBulkAction(
      ['a', 'b', 'c'],
      async (item) => {
        if (item === 'b') {
          throw new Error('nope');
        }
      },
      { ...labels, progress: 'Moving pages...' },
      notify as any,
    );

    expect(result).toEqual({ numSuccess: 2, numFailed: 1 });
    expect(notify).toHaveBeenCalledWith({
      group: false,
      timeout: 0,
      message: 'Moving pages...',
    });
    expect(updates.slice(0, 3)).toEqual([
      { caption: '0 of 3' },
      { caption: '1 of 3' },
      { caption: '2 of 3' },
    ]);
    expect(updates[3]).toMatchObject({
      color: 'negative',
      timeout: undefined,
      caption: undefined,
    });
  });
});
