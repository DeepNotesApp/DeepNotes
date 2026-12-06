import { pageAbsoluteTitles } from './computed/graph';
import { pageRelativeTitles } from './computed/graph';

export function getPageTitle(
  pageId: string,
  params: { prefer: 'relative' | 'absolute' },
) {
  const pageRelativeTitle = pageRelativeTitles()(pageId).get();
  const pageAbsoluteTitle = pageAbsoluteTitles()(pageId).get();

  if (params.prefer === 'relative') {
    if (pageRelativeTitle.status === 'success' && pageRelativeTitle.text) {
      return pageRelativeTitle;
    }

    return pageAbsoluteTitle;
  } else {
    if (pageAbsoluteTitle.status === 'success' && pageAbsoluteTitle.text) {
      return pageAbsoluteTitle;
    }

    return pageRelativeTitle;
  }
}
