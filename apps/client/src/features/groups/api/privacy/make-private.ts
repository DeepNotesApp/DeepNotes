import type {
  StepInput,
  StepOutput,
} from '@deepnotes/app-server/src/utils/websocket-endpoints';
import type {
  makePrivateStep1,
  makePrivateStep1Input,
  makePrivateStep2,
  makePrivateStep2Input,
} from '@deepnotes/app-server/src/websocket/groups/privacy/make-private';
import { createWebsocketRequest } from 'src/shared/utils/websocket-requests';

import { processGroupKeyRotationValues } from '../key-rotation';

export async function makeGroupPrivate(input: { groupId: string }) {
  const { promise } = createWebsocketRequest({
    url: `${process.env.APP_SERVER_URL.replaceAll(
      'http',
      'ws',
    )}/groups.privacy.makePrivate`,

    steps: [step1, step2, step3],
  });

  async function step1(): Promise<StepInput<typeof makePrivateStep1Input>> {
    return {
      groupId: input.groupId,
    };
  }

  async function step2(
    input_: StepOutput<typeof makePrivateStep1>,
  ): Promise<StepInput<typeof makePrivateStep2Input>> {
    return await processGroupKeyRotationValues({
      ...input_,

      groupId: input.groupId,

      groupIsPublic: false,
    });
  }

  async function step3(_input: StepOutput<typeof makePrivateStep2>) {
    //
  }

  return promise;
}
