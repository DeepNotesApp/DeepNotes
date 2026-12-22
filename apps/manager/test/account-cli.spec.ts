// What the account CLI (apps/manager/account) refuses before it reaches a
// database, and that its keys are derived as the site derives them
import sodium from 'libsodium-wrappers-sumo';
import { describe, expect, it } from 'vitest';

import { parseCommand } from '../account/args';
import { browserUserValues } from '../account/browser';
import { isReservedEmail, targetProblem } from '../account/target';

describe('the command line', () => {
  const parse = (line: string) => parseCommand(line.split(' ').filter(Boolean));

  it('needs the environment said, and reads no password from it', () => {
    expect(parse('list').kind).toBe('error');
    expect(parse('list --env staging').kind).toBe('error');
    expect(parse('check a@b.test --env local').kind).toBe('error');
    expect(parse('create --env local --yes').kind).toBe('error');
    expect(parse('create --env local --password hunter2').kind).toBe('error');
    // Not repeated back, as it may be a password typed by mistake
    expect(JSON.stringify(parse('show a@b.test hunter2'))).not.toContain(
      'hunter2',
    );
  });

  it('opens the menu without a command, and takes no confirmation for it', () => {
    expect(parse('')).toMatchObject({ kind: 'menu', target: undefined });
    expect(parse('--env production')).toMatchObject({
      kind: 'menu',
      target: 'production',
    });
    expect(parse('--yes').kind).toBe('error');
  });

  it('keeps each confirmation to its command', () => {
    expect(parse('delete a@b.test --env local --yes').kind).toBe('error');
    expect(parse('delete A@b.test --env local')).toMatchObject({
      command: { email: 'a@b.test', confirm: undefined, yes: false },
    });
  });
});

describe('the target', () => {
  it('refuses an env file that is not of the environment chosen', () => {
    const remote = { POSTGRES_HOST: 'db.example.com' };
    const local = { POSTGRES_HOST: 'localhost' };

    expect(targetProblem('local', local)).toBeNull();
    expect(targetProblem('production', remote)).toBeNull();
    expect(targetProblem('local', remote)).not.toBeNull();
    expect(targetProblem('production', local)).not.toBeNull();
    expect(
      targetProblem('production', { ...remote, POSTGRES_SSL: 'false' }),
    ).not.toBeNull();
    // The URL is what the services use when it is set
    expect(
      targetProblem('local', {
        ...local,
        POSTGRES_URL: 'postgres://u:p@db.example.com/x',
      }),
    ).not.toBeNull();
    expect(
      targetProblem('local', {
        POSTGRES_URL: 'postgres://u:p@localhost/x?host=db.example.com',
      }),
    ).not.toBeNull();
    expect(targetProblem('local', {})).not.toBeNull();
  });

  it('takes only addresses that no mail can reach', () => {
    for (const email of [
      'a@deepnotes.invalid',
      'a@x.test',
      'a@example.com',
      'A@Example.ORG',
    ]) {
      expect(isReservedEmail(email), email).toBe(true);
    }

    for (const email of [
      'a@gmail.com',
      'a@notexample.com',
      'a@example.com.br',
      'a@deepnotes.app',
      'invalid@gmail.com',
    ]) {
      expect(isReservedEmail(email), email).toBe(false);
    }
  });
});

describe('the keys of a password', () => {
  // The Argon2 script of the page, loaded outside one: the same result as
  // another implementation of what core/crypto.ts asks of it
  it('are what the site derives from the lowercase address', async () => {
    await sodium.ready;

    const derived = await browserUserValues(
      'Someone@Example.com',
      'correct horse battery',
    );

    const expected = sodium.crypto_pwhash(
      32 + 64,
      'correct horse battery',
      sodium.crypto_generichash(16, 'someone@example.com'),
      8,
      32 * 1048576,
      sodium.crypto_pwhash_ALG_ARGON2ID13,
    );

    expect(derived.loginHash).toEqual(expected.slice(32));
    expect(derived.loginHash).toBeInstanceOf(Uint8Array);
  });
});
