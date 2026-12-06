import { trpcClient } from 'src/core/trpc';
export async function sendFeedback(input: {
  message: string;
  replyEmail?: string;
  pagePath?: string;
  anonymous?: boolean;
  turnstileToken?: string;
}) {
  await trpcClient.feedback.send.mutate(input);
}
