import { trpc } from 'src/trpc/server';

import { sendFeedbackProcedure } from './send';

export const feedbackRouter = trpc.router({
  send: sendFeedbackProcedure(),
});
