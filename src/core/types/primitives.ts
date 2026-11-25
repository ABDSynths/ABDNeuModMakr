// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Domain primitives
// Mirrors the Neuron MODELmaker data model documented in
// the Hartmann manual and NeuronVS investigation.
// ─────────────────────────────────────────────────────────

/** MIDI note number 0..127 */
export type MidiNote = number;

/** Model slot number 0..511 */
export type ModelSlot = number;

/**
 * A keyboard zone — the fundamental unit of a MODELmaker session.
 * Zones cover the full MIDI range 0..127 without gaps or overlaps.
 */
export interface Zone {
  id: string;
  lowKey: MidiNote;    // inclusive (0..127)
  rootKey: MidiNote;
  highKey: MidiNote;   // inclusive (0..127)
  sampleLow: string | null;   // file path / name — required (Low Vel: 1 .. velSplit-1, or 1..127 if sampleHigh is null)
  sampleHigh: string | null;  // file path / name — optional (High Vel: velSplit .. 127)
  velSplit?: number;   // Velocity split point 2..127 (canonical Hartmann default = 64: Low 1..63, High 64..127)
  detune: number;      // -99 .. +99 cents
  volume: number;      // -32 .. +12 dB
  pan: number;         // -50 .. +50
}

/**
 * Parameter set 0..9 — defines which Scape/Sphere parameter
 * families are available after model generation.
 */
export interface ParameterSetInfo {
  id: number;          // 0..9
  name: string;
  description: string;
  category: string;    // e.g. "Neutral", "Strings", "Piano", "Pads"...
}

/**
 * Output target format profile:
 *   - 'dual': Generates both Legacy Neuron (.scape/.sphere/map.script @ 44.1kHz mono)
 *             and Modern Neural (.neuronikmodel v2.1 Float32 multi-layer) artifacts.
 *   - 'legacy-neuron': Strict Hartmann Neuron Hardware / NeuronVS 1.x format.
 *   - 'modern-neural': Extended high-resolution Float32 multi-layer format for ABDNeural.
 */
export type TargetFormat = 'dual' | 'legacy-neuron' | 'modern-neural';

/**
 * Editing working mode:
 *   - 'classic': Canonical Hartmann MODELmaker v1.2 rules (contiguous 0..127 columns, 2 velocity layers split at 64).
 *   - 'extended': Free 2D Key x Velocity regions (N velocity layers, asymmetric ranges, crossfades, loops, keytrack, ADSR/Filter/LFO).
 * Can be toggled freely at any time; when exporting to classic ('legacy-neuron' or 'dual'), extended regions are adapted automatically.
 */
export type WorkingMode = 'classic' | 'extended';

/**
 * Keyboard / Zone mapping visualization & assignment mode:
 *   - 'chromatic': Melodic / pitch scale (C-2..G8, note numbers & standard note names).
 *   - 'drum': General MIDI Level 1 Drum Map (pieces named e.g. "Acoustic Snare (38 D1)", collision detection & drum selector).
 */
export type KeyMappingMode = 'chromatic' | 'drum';
