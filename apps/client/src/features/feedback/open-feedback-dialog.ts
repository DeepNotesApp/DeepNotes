import FeedbackDialog from 'src/features/feedback/FeedbackDialog.vue';
import { $quasar } from 'src/shared/utils/helpers';

export function openFeedbackDialog() {
  $quasar().dialog({ component: FeedbackDialog });
}
