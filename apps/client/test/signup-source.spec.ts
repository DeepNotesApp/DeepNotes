import { HEARD_FROM_OPTIONS } from '@deeplib/misc';
import { describe, expect, it } from 'vitest';

import {
  captureSignupRef,
  forgetSignupRef,
  HEARD_FROM_CHOICES,
  storedSignupRef,
} from '../src/features/auth/signup-source';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));

  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe('captureSignupRef', () => {
  it('keeps the tag of the link', () => {
    const storage = fakeStorage();

    captureSignupRef({ search: '?ref=hn-show&utm=x', storage });

    expect(storedSignupRef(storage)).toBe('hn-show');
  });

  it('keeps the first tag: a later link does not replace it', () => {
    const storage = fakeStorage();

    captureSignupRef({ search: '?ref=hn-show', storage });
    captureSignupRef({ search: '?ref=reddit-post', storage });

    expect(storedSignupRef(storage)).toBe('hn-show');
  });

  it('takes the first of several tags in one link', () => {
    const storage = fakeStorage();

    captureSignupRef({ search: '?ref=a&ref=b', storage });

    expect(storedSignupRef(storage)).toBe('a');
  });

  it('keeps nothing for a link without a valid tag', () => {
    for (const search of [
      '',
      '?',
      '?ref=',
      '?ref=HN',
      '?ref=a%20b',
      '?ref=a%40b.com',
      `?ref=${'x'.repeat(33)}`,
      '?reference=hn',
    ]) {
      const storage = fakeStorage();

      captureSignupRef({ search, storage });

      expect(storage.data.size).toBe(0);
    }
  });

  it('replaces a stored value that is not a tag, since storage can be edited', () => {
    const storage = fakeStorage({ signupRef: 'Not A Tag' });

    expect(storedSignupRef(storage)).toBeNull();

    captureSignupRef({ search: '?ref=hn', storage });

    expect(storedSignupRef(storage)).toBe('hn');
  });

  it('forgets the tag once the person registered', () => {
    const storage = fakeStorage();

    captureSignupRef({ search: '?ref=hn', storage });
    forgetSignupRef(storage);

    expect(storedSignupRef(storage)).toBeNull();
  });

  it('never throws when the storage does', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    expect(() =>
      captureSignupRef({ search: '?ref=hn', storage: broken }),
    ).not.toThrow();
    expect(storedSignupRef(broken)).toBeNull();
    expect(() => forgetSignupRef(broken)).not.toThrow();
  });
});

describe('the question', () => {
  it('has a label for every option the server accepts, in the same order', () => {
    expect(HEARD_FROM_CHOICES.map((choice) => choice.value)).toEqual([
      ...HEARD_FROM_OPTIONS,
    ]);
    expect(HEARD_FROM_CHOICES.every((choice) => choice.label.length > 0)).toBe(
      true,
    );
  });
});
