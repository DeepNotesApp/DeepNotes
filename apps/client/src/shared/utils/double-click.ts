const MAX_DELAY = 250;
const MAX_DISTANCE = 24;

/**
 * Says whether a click is the second of a double click: soon after the previous
 * one and near it. A click that is not starts a new pair, so a click elsewhere
 * right before a double click does not spoil it.
 */
export function createDoubleClickChecker() {
  let last: { x: number; y: number; time: number } | undefined;

  return (event: Pick<MouseEvent, 'clientX' | 'clientY'>) => {
    const click = { x: event.clientX, y: event.clientY, time: Date.now() };

    const isDouble =
      last != null &&
      click.time - last.time <= MAX_DELAY &&
      Math.hypot(click.x - last.x, click.y - last.y) <= MAX_DISTANCE;

    // A third click starts over instead of making another double click
    last = isDouble ? undefined : click;

    return isDouble;
  };
}
