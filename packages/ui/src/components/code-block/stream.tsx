'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

import {
  FileStream,
  type FileStreamOptions,
} from '#system/code-engine/components/FileStream';
import { useStableCallback } from '#system/code-engine/react/utils/useStableCallback';
import { areOptionsEqual } from '#system/code-engine/utils/areOptionsEqual';
import { cn } from '#system/utils';

import { getCodeBlockStyle } from './code-block-theme';
import type { CodeBlockPresentationProps } from './code-block-types';
import { codeBlockSurfaceClassName } from './code-block-styles';

export interface CodeStreamProps extends CodeBlockPresentationProps {
  source: ReadableStream<string> | (() => ReadableStream<string>);
  options?: FileStreamOptions;
  className?: string;
  style?: CSSProperties;
  onError?: (error: unknown) => void;
}

export function CodeStream({
  source,
  options,
  appearance = 'zeron',
  themeMode = 'inherit',
  className,
  style,
  onError,
}: CodeStreamProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const [stableOptions, setStableOptions] = useState(options);
  if (!areOptionsEqual(stableOptions, options)) setStableOptions(options);
  const emitError = useStableCallback((error: unknown) => onError?.(error));
  const resolvedOptions = useMemo<FileStreamOptions>(
    () => ({
      ...stableOptions,
      containerClassName: cn(
        stableOptions?.containerClassName,
        appearance === 'zeron' && 'zeron-code-block'
      ),
    }),
    [appearance, stableOptions]
  );

  useEffect(() => {
    const container = containerRef.current;
    if (container == null) return;

    let active = true;
    let instance: FileStream | undefined;
    const reportSetupError = (error: unknown) => {
      if (active) emitError(error);
    };

    // A StrictMode setup immediately followed by cleanup must never take
    // ownership of a single-use source or start a second producer.
    queueMicrotask(() => {
      if (!active) return;
      try {
        const stream = typeof source === 'function' ? source() : source;
        instance = new FileStream({
          ...resolvedOptions,
          onStreamError(error) {
            if (!active) return;
            resolvedOptions.onStreamError?.(error);
            emitError(error);
          },
        });
        void instance.setup(stream, container).catch(reportSetupError);
      } catch (error) {
        reportSetupError(error);
      }
    });
    return () => {
      active = false;
      instance?.cleanUp();
      container.replaceChildren();
    };
  }, [emitError, resolvedOptions, source]);

  return (
    <div
      ref={containerRef}
      className={cn(
        'overflow-hidden',
        codeBlockSurfaceClassName,
        className
      )}
      style={getCodeBlockStyle(themeMode, style)}
    />
  );
}

export type { FileStreamOptions as CodeStreamOptions };
export type { RecallToken } from '#system/code-engine/shiki-stream/types';
