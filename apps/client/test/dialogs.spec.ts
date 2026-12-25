import { describe, expect, it, vi } from 'vitest';

import { createDialogs } from '../src/shared/ui/dialog/stack';

const component = {};

describe('dialog stack', () => {
  it('tells the answer once, and that it is gone once it has closed', () => {
    const dialogs = createDialogs();
    const onOk = vi.fn();
    const onCancel = vi.fn();
    const onDismiss = vi.fn();

    dialogs.open(component).onOk(onOk).onCancel(onCancel).onDismiss(onDismiss);

    const { controller } = dialogs.entries[0];

    controller.ok('answer');
    // A second click while it closes, or Escape
    controller.ok('again');
    controller.cancel();

    expect(onOk).toHaveBeenCalledTimes(1);
    expect(onOk).toHaveBeenCalledWith('answer');
    expect(onCancel).not.toHaveBeenCalled();

    // Its closing animation still shows it
    expect(controller.open.value).toBe(false);
    expect(dialogs.entries).toHaveLength(1);
    expect(onDismiss).not.toHaveBeenCalled();

    controller.closed();
    controller.closed();

    expect(dialogs.entries).toHaveLength(0);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('cancels every open dialog, and none that was answered', () => {
    const dialogs = createDialogs();
    const cancelled: string[] = [];

    for (const name of ['first', 'second', 'third']) {
      dialogs.open(component).onCancel(() => cancelled.push(name));
    }

    dialogs.entries[1].controller.ok();
    dialogs.cancelAll();

    expect(cancelled).toEqual(['first', 'third']);
  });

  it('keeps the others when one in the middle closes', () => {
    const dialogs = createDialogs();

    for (const name of ['first', 'second', 'third']) {
      dialogs.open(component, { name });
    }

    dialogs.entries[1].controller.closed();

    expect(dialogs.entries.map((entry) => entry.props.name)).toEqual([
      'first',
      'third',
    ]);
  });
});
