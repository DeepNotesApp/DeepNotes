import { initTRPC, TRPCError } from '@trpc/server';
import { fetchRequestHandler } from '@trpc/server/adapters/fetch';
import { describe, expect, it } from 'vitest';

import { publicErrorMessage } from '../src/utils/errors';
import { trpcOptions } from '../src/trpc/server';

const SQL =
  'select * from "users" where "email_hash" = $1 - connection refused';

describe('what a client is told about an error', () => {
  it('is what was written for it', () => {
    expect(
      publicErrorMessage(
        new TRPCError({
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        }),
      ),
    ).toBe('Insufficient permissions');
  });

  it.each([new Error(SQL), SQL, undefined])(
    'is nothing about anything else: %s',
    (error) => {
      expect(publicErrorMessage(error)).not.toContain('users');
    },
  );

  async function call(thrown: unknown) {
    const trpc = initTRPC.create(trpcOptions);
    const router = trpc.router({
      fail: trpc.procedure.query(() => {
        throw thrown;
      }),
    });
    const response = await fetchRequestHandler({
      endpoint: '/trpc',
      req: new Request('http://localhost/trpc/fail'),
      router,
      createContext: () => ({}),
    });

    return await response.text();
  }

  it('does not carry a database error or a stack over tRPC', async () => {
    const body = await call(new Error(SQL));

    expect(body).not.toContain('email_hash');
    expect(body).not.toContain('stack');
  });

  it('still carries a refusal over tRPC', async () => {
    const body = await call(
      new TRPCError({ code: 'BAD_REQUEST', message: 'Incorrect password.' }),
    );

    expect(body).toContain('Incorrect password.');
  });
});
