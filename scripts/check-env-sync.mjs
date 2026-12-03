// Checks that .env.prod (git-ignored, local) has the same variables as
// template.env, in the same order, with the same comments. Prints names only,
// never values:  node scripts/check-env-sync.mjs [env-file]
//
// In the env file, an inline comment (`KEY=value # note`) must be its own line
// above the variable: the Workers scripts read the whole line as the value.
import fs from 'node:fs';

const shape = (file, moveInlineComments) => {
  const lines = [];

  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line);

    if (match == null) {
      lines.push(line);
      continue;
    }

    const inline = /\s#\s(.*)$/.exec(match[2]);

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
      `line ${i + 1}: template.env has "${expected[i] ?? '(end)'}", ${target} has "${actual[i] ?? '(end)'}"`,
    );

    if (++problems >= 10) break;
  }
}

if (problems > 0) process.exit(1);
console.log(`${target} matches template.env (${expected.length} lines)`);
