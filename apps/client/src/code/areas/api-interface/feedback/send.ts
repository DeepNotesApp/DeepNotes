import { trpcClient } from 'src/code/trpc';
export async function sendFeedback(input: {
  message: string;
  replyEmail?: string;
  pagePath?: string;
  anonymous?: boolean;
}) {
  await trpcClient.feedback.send.mutate(input);
}
