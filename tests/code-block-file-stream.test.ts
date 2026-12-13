// @vitest-environment jsdom

import { describe, expect, test, vi } from 'vitest';

const highlighter = vi.hoisted(() => {
  let resolve: ((value: unknown) => void) | undefined;
  return {
    getSharedHighlighter: vi.fn(
      () =>
        new Promise((nextResolve) => {
          resolve = nextResolve;
        })
    ),
    resolve(value: unknown) {
      resolve?.(value);
    },
  };
});

vi.mock(
  '../packages/ui/src/system/code-engine/highlighter/shared_highlighter',
  () => ({ getSharedHighlighter: highlighter.getSharedHighlighter })
);

import { FileStream } from '../packages/ui/src/system/code-engine/components/FileStream';

describe('FileStream', () => {
  test('cancels only the displaced source and the last pending source exactly once', async () => {
    const first = vi.fn();
    const second = vi.fn();
    const wrapper = document.createElement('div');
    const stream = new FileStream({ lang: 'typescript' });
    const pending = stream.setup(new ReadableStream({ cancel: first }), wrapper);
    await stream.setup(new ReadableStream({ cancel: second }), wrapper);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
    stream.cleanUp();
    stream.cleanUp();
    highlighter.resolve({});
    await pending;
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(wrapper.childElementCount).toBe(0);
  });

  test('cancels a pending source when initialization fails', async () => {
    const error = new Error('highlighter failed');
    highlighter.getSharedHighlighter.mockRejectedValueOnce(error);
    const cancel = vi.fn();
    const stream = new FileStream({ lang: 'typescript' });
    await expect(stream.setup(new ReadableStream({ cancel }), document.createElement('div'))).rejects.toBe(error);
    stream.cleanUp();
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  test('does not attach or consume a stream after cleanup during setup', async () => {
    const source = new ReadableStream<string>();
    const wrapper = document.createElement('div');
    const instance = new FileStream({ lang: 'typescript' });

    const setup = instance.setup(source, wrapper);
    instance.cleanUp();
    highlighter.resolve({});
    await setup;

    expect(wrapper.childElementCount).toBe(0);
    expect(source.locked).toBe(false);
  });
});
