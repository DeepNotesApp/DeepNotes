import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async ({ ssrContext }) => {
  ssrContext?.res.setHeader('Cache-Control', 'no-store');
});
