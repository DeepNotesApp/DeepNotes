#!/usr/bin/env node
// PreToolUse hook for Bash: the local Docker database (container `postgres`,
// data in ./postgres_data) holds a copy of production data, so refuse the
// commands that wipe it. Throwaway databases (deepnotes-test-postgres, the
// `deepnotes-e2e` compose project) are not affected. To reset the local
// database on purpose, the user runs the command themselves (`! <command>`).
import fs from 'node:fs';

const command = JSON.parse(fs.readFileSync(0, 'utf8'))?.tool_input?.command ?? '';

const rules = [
  [
    /\bdocker[\s-]+compose\b(?![^\n;&|]*deepnotes-e2e)[^\n;&|]*\bdown\b[^\n;&|]*(\s-\w*v\w*|--volumes)\b/,
    'docker compose down -v',
  ],
  [/\brm\b[^\n;&|]*\bpostgres_data\b/, 'deleting postgres_data'],
  [/\bdocker\s+(container\s+)?(rm|remove)\b[^\n;&|]*(?<=\s)postgres(?![-\w])/, 'removing the postgres container'],
  [/\bdocker\s+volume\s+(rm|remove|prune)\b/, 'removing Docker volumes'],
  [/\bdocker\s+system\s+prune\b[^\n;&|]*--volumes/, 'pruning Docker volumes'],
  [
    /\b(docker\s+exec|psql|dropdb|pg_restore)\b[^\n]*(\bdrop\s+(database|schema|table)\b|\btruncate\b|\bdelete\s+from\b|\bdropdb\b|--clean|\bpg_restore\b)/i,
    'dropping, truncating or deleting data in the local database',
  ],
];

for (const [pattern, what] of rules) {
  if (pattern.test(command)) {
    console.error(
      `Blocked: ${what}. The local database is a copy of production that must not be reset or overwritten (see AGENTS.md). Ask the user; they can run it themselves with "! <command>".`,
    );
    process.exit(2);
  }
}
