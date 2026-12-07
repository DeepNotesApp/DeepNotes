import { useMeta as _useMeta } from 'quasar';
import type { MetaOptions } from 'quasar/dist/types/meta';
import { useRoute } from 'vue-router';

import type { SocialMetaInput } from './social-meta';
import { withSocialMeta } from './social-meta';

export function useMeta(
  options: MetaOptions | (() => MetaOptions),
  social: Omit<SocialMetaInput, 'path'> = {},
) {
  const optionsFunc = typeof options === 'function' ? options : () => options;

  const route = useRoute();

  _useMeta(() =>
    withSocialMeta(optionsFunc(), { path: route.path, ...social }),
  );
}
