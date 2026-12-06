import { $quasar } from 'src/core/helpers';
import FeedbackDialog from 'src/features/feedback/FeedbackDialog.vue';

export function openFeedbackDialog() {
  $quasar().dialog({ component: FeedbackDialog });
}
