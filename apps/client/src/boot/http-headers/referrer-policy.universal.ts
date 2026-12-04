import { defineBoot } from '#q-app/wrappers';

export default defineBoot(async ({ ssrContext }) => {
  ssrContext?.res.setHeader('Referrer-Policy', 'no-referrer');
});
