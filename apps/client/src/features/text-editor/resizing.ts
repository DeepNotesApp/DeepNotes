import { reactive } from 'vue';

// True while the user drags a resize handle: the page must not treat the
// click that ends the drag as a navigation.
export const imageResizing = reactive({ active: false });
export const youtubeResizing = reactive({ active: false });
