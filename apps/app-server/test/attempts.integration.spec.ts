// Needs a throwaway Postgres: run it with scripts/test-integration.sh
import { TRPCError } from '@trpc/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { limitWrongPasswords } from '../src/utils/attempts';
import { withMailCooldown } from '../src/utils/email-cooldown';
import { newId, stubSecrets } from './support/world';

const enabled = process.env.INTEGRATION_TESTS === 'true';

if (enabled) {
  stubSecrets();
}

describe.skipIf(!enabled)('limits on what can be tried or sent', () => {
  let knex: any;
  let limits: any;

  beforeAll(async () => {
    const [support, data] = await Promise.all([
      import('../../../packages/@deeplib/data/test/support/data'),
      import('@deeplib/data'),
    ]);

    knex = support.getKnex();
    limits = new data.PostgresRateLimitStore(data.modelSqlRunner);
  });

  afterAll(async () => {
    await knex?.destroy();
  });

  const wrong = async () => {
    throw new TRPCError({ code: 'BAD_REQUEST', message: 'Wrong.' });
  };
  const code = (promise: Promise<unknown>) =>
    promise.then(
      () => 'passed',
      (error) => error.code,
    );

  it('stops trying passwords after ten wrong ones, right ones not counting', async () => {
    const key = `password-failures:${newId()}`;

    for (let i = 0; i < 20; i++) {
      await limitWrongPasswords(limits, key, async () => {});
    }

    for (let i = 0; i < 10; i++) {
      expect(await code(limitWrongPasswords(limits, key, wrong))).toBe(
        'BAD_REQUEST',
      );
    }

    expect(await code(limitWrongPasswords(limits, key, async () => {}))).toBe(
      'TOO_MANY_REQUESTS',
    );
  });

  it('sends one mail a minute, and ten a day', async () => {
    const subject = newId();
    const send = vi.fn(async () => {});

    await withMailCooldown(limits, subject, send);
    expect(await code(withMailCooldown(limits, subject, send))).toBe(
      'TOO_MANY_REQUESTS',
    );

    for (let i = 0; i < 12; i++) {
      await limits.clear(`mail-cooldown:${subject}`);
      await code(withMailCooldown(limits, subject, send));
    }

    expect(send).toHaveBeenCalledTimes(10);
  });
});
