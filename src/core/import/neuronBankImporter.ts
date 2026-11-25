// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Hartmann Neuron / Neuronik Bank Importer (Fase 35.1)
//
// Treats Hartmann Neuron `.model` / `NeuronDB` archives, `.neuronikmodel`,
// `.nmmodel`, `.scape` (`csAN`), `.sphere` (`psAN`), `MName`, `map.script`,
// and 5-Layer Time Capsules as a first-class multisample bank container
// inside Universal Smart Import (`UniversalImportModal`):
//   1. Signature & extension detection (`isNeuronBankOrModelInput`)
//   2. Multi-model bank container listing (`listNeuronBankModels`) so
//      multi-model `NeuronDB` ZIPs open `MultiInstrumentModal` just like `.sf2`
//   3. Container-to-preset extraction (`parseNeuronBankOrModelToPreset`):
//      extracts model -> zones -> regions + lossless or resynthesized WAV buffers
//      so it passes through the unified Preflight Gate (Fase 35.3).
//
// Fachada: el trabajo vive en `./neuronBank/` (oleada 2T) y esta entrada solo
// fija la API pública, que sigue siendo la misma.
// ─────────────────────────────────────────────────────────

export {
  isNeuronBankOrModelInput,
  listNeuronBankModels,
  parseNeuronBankOrModelToPreset,
  type NeuronBankModelSummary,
} from './neuronBank/index.ts';
