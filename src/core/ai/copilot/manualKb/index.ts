// ─────────────────────────────────────────────────────────
// Neuron Manual KB — composición de la base de conocimiento
// Texto movido tal cual desde neuronManualKb.ts (oleada 2U).
// ─────────────────────────────────────────────────────────

import type { KbArticle } from '@abdsynths/shared/ai/kbSearch.ts';
import { basicArticles } from './articlesBasics.ts';
import { libraryArticles } from './articlesLibrary.ts';
import { synthesisArticles } from './articlesSynthesis.ts';
import { toolArticles } from './articlesTools.ts';
import { exportArticles } from './articlesExport.ts';
import { supportArticles } from './articlesSupport.ts';

export * from './targets.ts';
export * from './systemPrompt.ts';
export * from './articlesBasics.ts';
export * from './articlesLibrary.ts';
export * from './articlesSynthesis.ts';
export * from './articlesTools.ts';
export * from './articlesExport.ts';
export * from './articlesSupport.ts';

export function getNeuronKnowledgeBase(locale: 'es' | 'en' = 'es'): KbArticle[] {
  const isEs = locale === 'es';
  return [
    ...basicArticles(isEs),
    ...libraryArticles(isEs),
    ...synthesisArticles(isEs),
    ...toolArticles(isEs),
    ...exportArticles(isEs),
    ...supportArticles(isEs),
  ];
}
