import { useHead, type UseHeadInput } from '@unhead/vue';
import { useRoute } from 'vue-router';

import type { PageHead, SocialMetaInput } from './social-meta';
import { withSocialMeta } from './social-meta';

/**
 * The page's title and tags, for as long as the component lives. The page's own
 * win over the ones of App.vue.
 */
export function useMeta(
  options: PageHead | (() => PageHead),
  social: Omit<SocialMetaInput, 'path'> = {},
) {
  const route = useRoute();

  useHead(() => {
    const { title, meta, link, script } = withSocialMeta(
      typeof options === 'function' ? options() : options,
      { path: route.path, ...social },
    );

    const head = {
      title,
      meta: Object.values(meta ?? {}),
      link: Object.values(link ?? {}),
      script: Object.entries(script ?? {}).map(([key, tag]) => ({
        key,
        ...tag,
      })),
    };

    // Its type names every known tag; ours are built from the route's data
    return head as Extract<UseHeadInput, { title?: unknown }>;
  });
}
