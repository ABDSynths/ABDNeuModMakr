// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Application & Hartmann Neuron Manual Knowledge Base
// Comprehensive manual covering all menus, workflows, tools, formats & DSP
// Optimized for human search (natural query terms) and LLM grounding (BM25)
//
// Fachada: los artículos viven en ./manualKb/ (oleada 2U) y esta entrada
// fija la API pública, que sigue siendo la misma.
// ─────────────────────────────────────────────────────────

export {
  CANONICAL_UI_TARGETS,
  buildNeuronSystemPrompt,
  getNeuronKnowledgeBase,
} from './manualKb/index.ts';
