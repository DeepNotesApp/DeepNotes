import { currencyForCountry } from '@deeplib/misc';
import { once } from 'lodash';
import { publicProcedure } from 'src/trpc/helpers';

// The client is a static page: only a request shows where the visitor is.
// Cloudflare puts the country in this header
export const visitorCurrencyProcedure = once(() =>
  publicProcedure.query(({ ctx }) =>
    currencyForCountry(ctx.req.headers['cf-ipcountry']),
  ),
);
