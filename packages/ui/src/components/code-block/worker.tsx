'use client';

import { useMemo, useState, type ReactNode } from 'react';

import {
  WorkerPoolContextProvider,
  type WorkerInitializationRenderOptions,
  type WorkerPoolOptions,
} from '#system/code-engine/react/WorkerPoolContext';
import {
  defaultCodeWorkerFactory,
  type CodeWorkerFactory,
} from '#system/code-engine/worker/worker-factory';

export interface CodeWorkerProviderProps {
  children: ReactNode;
  workerFactory?: CodeWorkerFactory;
  poolSize?: number;
  workerInitializationTimeout?: number;
  totalASTLRUCacheSize?: number;
  highlighterOptions?: WorkerInitializationRenderOptions;
}

function sameHighlighterOptions(
  a: WorkerInitializationRenderOptions,
  b: WorkerInitializationRenderOptions
): boolean {
  if (a === b) return true;
  const sameTheme = typeof a.theme === 'object' && typeof b.theme === 'object'
    ? a.theme.dark === b.theme.dark && a.theme.light === b.theme.light
    : a.theme === b.theme;
  return sameTheme &&
    a.preferredHighlighter === b.preferredHighlighter &&
    a.useTokenTransformer === b.useTokenTransformer &&
    a.lineDiffType === b.lineDiffType &&
    a.maxLineDiffLength === b.maxLineDiffLength &&
    a.tokenizeMaxLineLength === b.tokenizeMaxLineLength &&
    a.langs?.length === b.langs?.length &&
    (a.langs?.every((lang, index) => lang === b.langs?.[index]) ?? true);
}

export function CodeWorkerProvider({
  children,
  workerFactory = defaultCodeWorkerFactory,
  poolSize,
  workerInitializationTimeout,
  totalASTLRUCacheSize,
  highlighterOptions = {},
}: CodeWorkerProviderProps): React.JSX.Element {
  const poolOptions = useMemo<WorkerPoolOptions>(
    () => ({
      workerFactory,
      poolSize,
      workerInitializationTimeout,
      totalASTLRUCacheSize,
    }),
    [
      poolSize,
      totalASTLRUCacheSize,
      workerFactory,
      workerInitializationTimeout,
    ]
  );
  const [resolvedHighlighterOptions, setHighlighterOptions] = useState(highlighterOptions);
  if (!sameHighlighterOptions(resolvedHighlighterOptions, highlighterOptions)) {
    setHighlighterOptions(highlighterOptions);
  }

  return (
    <WorkerPoolContextProvider
      poolOptions={poolOptions}
      highlighterOptions={resolvedHighlighterOptions}
    >
      {children}
    </WorkerPoolContextProvider>
  );
}

export {
  createCodeWorker,
  defaultCodeWorkerFactory,
} from '#system/code-engine/worker/worker-factory';
export type {
  CodeWorkerFactory,
  WorkerInitializationRenderOptions,
  WorkerPoolOptions,
};
