import { describe, expect, it } from 'vitest';

import { errorMessage } from '../src/shared/utils/error-message';

describe('errorMessage', () => {
  it.each([
    ['a string', 'Plain words', 'Plain words'],
    ['an error', new Error('It broke'), 'It broke'],
    [
      'the first error the server listed',
      { response: { data: { errors: [{ message: 'Listed' }] } }, message: 'x' },
      'Listed',
    ],
    [
      'the message the server sent',
      { response: { data: { message: 'Sent' } }, message: 'x' },
      'Sent',
    ],
    ['something without a message', { code: 1 }, 'An error has occurred.'],
    ['a number', 5, 'An error has occurred.'],
  ])('reads %s', (_, error, expected) => {
    expect(errorMessage(error)).toBe(expected);
  });
});
