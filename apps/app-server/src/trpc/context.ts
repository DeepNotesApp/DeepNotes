import type { CreateFastifyContextOptions } from '@trpc/server/adapters/fastify';
import { dataAbstraction } from 'src/data/data-abstraction';
import { getRateLimits } from 'src/data/rate-limits';
import { usingLocks } from 'src/data/redlock';

import { buildContext } from './build-context';

export type { Context } from './build-context';

export function createContext({ req, res }: CreateFastifyContextOptions) {
  return buildContext({
    req: req as any,
    res,

    services: {
      rateLimits: getRateLimits(),
      dataAbstraction: dataAbstraction(),
      usingLocks,
    },
  });
}
