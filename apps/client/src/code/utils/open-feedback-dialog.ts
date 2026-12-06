import { $quasar } from 'src/code/helpers';
import FeedbackDialog from 'src/components/FeedbackDialog.vue';

export function openFeedbackDialog() {
  $quasar().dialog({ component: FeedbackDialog });
}
