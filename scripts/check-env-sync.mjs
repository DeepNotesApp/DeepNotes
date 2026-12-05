// Checks that .env.prod (git-ignored, local) has the same variables as
// template.env, in the same order, with the same comments. Prints names only,
// never values:  node scripts/check-env-sync.mjs [env-file]
//
// In the env file, an inline comment (`KEY=value # note`) must be its own line
// above the variable: the Workers scripts read the whole line as the value.
// A value that contains `#` must be wrapped in double quotes: dotenv (the
// maintainer CLI) cuts an unquoted one at the `#`, so it would silently use a
// shortened secret. The Workers scripts strip the quotes.
import fs from 'node:fs';

// Names whose value dotenv would cut (see above), found while reading the file
const unquoted = [];

const shape = (file, moveInlineComments) => {
  const lines = [];

  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);

    if (match == null) {
      lines.push(line);
      continue;
    }

    const inline = /\s#\s(.*)$/.exec(match[2]);

    if (
      !moveInlineComments &&
      match[2].includes('#') &&
      !/^".*"$/.test(match[2])
    ) {
      unquoted.push(match[1]);
    }

    if (inline != null && moveInlineComments) lines.push(`# ${inline[1]}`);
    else if (inline != null) lines.push(`!inline comment on ${match[1]}`);

    lines.push(match[1]);
  }

  while (lines.at(-1) === '') lines.pop();

  return lines;
};

const target = process.argv[2] ?? '.env.prod';
const expected = shape('template.env', true);
const actual = shape(target, false);

let problems = 0;

for (let i = 0; i < Math.max(expected.length, actual.length); i++) {
  if (expected[i] !== actual[i]) {
    console.error(
      `line ${i + 1}: template.env has "${
        expected[i] ?? '(end)'
      }", ${target} has "${actual[i] ?? '(end)'}"`,
    );

    if (++problems >= 10) break;
  }
}

if (unquoted.length > 0) {
  console.error(
    `Wrap these values in double quotes (they contain #): ${unquoted.join(
      ', ',
    )}`,
  );
  problems++;
}

if (problems > 0) process.exit(1);
console.log(`${target} matches template.env (${expected.length} lines)`);
