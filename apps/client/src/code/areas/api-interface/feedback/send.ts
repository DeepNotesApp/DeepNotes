export async function sendFeedback(input: { message: string }) {
  await trpcClient.feedback.send.mutate(input);
}
