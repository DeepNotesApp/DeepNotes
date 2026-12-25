import FeedbackDialog from 'src/features/feedback/FeedbackDialog.vue';
import { openDialog } from 'src/shared/ui/dialog';

export function openFeedbackDialog() {
  openDialog(FeedbackDialog);
}
