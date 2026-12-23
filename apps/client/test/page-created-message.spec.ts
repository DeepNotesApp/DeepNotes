import { expect, it } from 'vitest';

import { pageCreatedMessage } from '../src/features/pages/created-message';

// The server counts the new page before it answers
it('says how many free pages are used, the new one included', () => {
  expect(pageCreatedMessage(1)).toBe('Page created successfully. (1/50)');
  expect(pageCreatedMessage(50)).toBe('Page created successfully. (50/50)');
});

it('gives no count to Pro users', () => {
  expect(pageCreatedMessage(undefined)).toBe('Page created successfully.');
});
