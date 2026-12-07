import { createSmartMock } from './smart-mock';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a mock stands in for anything
export function createInlineMock(fn: (mock: unknown) => any) {
  const smartMock = createSmartMock();

  fn(smartMock);

  return smartMock;
}
