import { useEventListener } from '@vueuse/core';
import { mainLogger } from 'src/boot/logger.client';

export function useTouchscreenPointerCaptureRelease() {
  useEventListener(
    'pointerdown',
    (event) => {
      mainLogger
        .sub('useTouchscreenPointerCaptureRelease')
        .info('Release pointer capture');

      (event.target as Element).releasePointerCapture(event.pointerId);
    },
    { capture: true },
  );
}
