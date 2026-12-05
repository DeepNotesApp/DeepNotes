import { initTRPC } from '@trpc/server';
import superjson from 'superjson';

import type { Context } from './build-context';

export const trpc = initTRPC.context<Context>().create({
  transformer: superjson,
});
