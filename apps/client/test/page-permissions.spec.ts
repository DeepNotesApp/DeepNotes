import { describe, expect, it } from 'vitest';

import type { PageReadOnlyInput } from '../src/features/canvas/page-permissions';
import { isPageReadOnly } from '../src/features/canvas/page-permissions';

const editable: PageReadOnlyInput = {
  userId: 'u1',
  pageDeleted: false,
  groupDeleted: false,
  userPlan: 'pro',
  pageIsFree: false,
  role: 'owner',
};

describe('isPageReadOnly', () => {
  it('lets an owner on the pro plan edit', () => {
    expect(isPageReadOnly(editable)).toBe(false);
  });

  it('is read-only for nobody signed in', () => {
    expect(isPageReadOnly({ ...editable, userId: null })).toBe(true);
    expect(isPageReadOnly({ ...editable, userId: undefined })).toBe(true);
  });

  it('is read-only while the page or its group is being deleted', () => {
    expect(isPageReadOnly({ ...editable, pageDeleted: true })).toBe(true);
    expect(isPageReadOnly({ ...editable, groupDeleted: true })).toBe(true);
  });

  it('is read-only without a role in the group', () => {
    expect(isPageReadOnly({ ...editable, role: undefined })).toBe(true);
  });

  it('is read-only for a role that cannot edit group pages', () => {
    expect(isPageReadOnly({ ...editable, role: 'viewer' as any })).toBe(true);
  });

  it('needs the pro plan unless the page is free', () => {
    expect(isPageReadOnly({ ...editable, userPlan: 'free' })).toBe(true);
    expect(
      isPageReadOnly({ ...editable, userPlan: 'free', pageIsFree: true }),
    ).toBe(false);
  });
});
