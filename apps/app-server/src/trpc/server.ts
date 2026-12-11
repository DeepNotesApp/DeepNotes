import { initTRPC } from '@trpc/server';
import { publicErrorMessage } from 'src/utils/errors';
import superjson from 'superjson';

import type { Context } from './build-context';

export const trpcOptions = {
  transformer: superjson,

  errorFormatter: <Shape extends { message: string; data: object }>({
    shape,
    error,
  }: {
    shape: Shape;
    error: unknown;
  }) => {
    // tRPC adds stacks unless `NODE_ENV` says production, which in the Workers
    // it does not. The server log has them
    const { stack: _, ...data } = shape.data as Shape['data'] & {
      stack?: string;
    };

    return { ...shape, message: publicErrorMessage(error), data };
  },
};

export const trpc = initTRPC.context<Context>().create(trpcOptions);
