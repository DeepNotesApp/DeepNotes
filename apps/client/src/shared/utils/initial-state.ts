// The state a prerendered page was drawn with, which hydrating it starts from.
// It travels as a block of data, not a script: the Content-Security-Policy has
// nothing to allow.
const ID = 'initial-state';

export function initialStateTag(state: unknown): string {
  // `<` can never end the block early, whatever the text holds
  const json = JSON.stringify(state).replaceAll('<', '\\u003c');

  return `<script id="${ID}" type="application/json">${json}</script>`;
}

export function readInitialState(
  document: Pick<Document, 'getElementById'>,
): Record<string, Record<string, unknown>> | undefined {
  const text = document.getElementById(ID)?.textContent;

  return text ? JSON.parse(text) : undefined;
}
