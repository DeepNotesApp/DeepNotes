export async function sendFeedback(input: {
  message: string;
  replyEmail?: string;
  pagePath?: string;
}) {
  await trpcClient.feedback.send.mutate(input);
}
