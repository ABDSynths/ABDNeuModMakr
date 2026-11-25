// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Acoustic Motif Rules: Percussion, Synths & Choir
// ─────────────────────────────────────────────────────────

import type { AcousticMotifRule } from './types.ts';

export const MOTIF_RULES_PERC_SYNTH: readonly AcousticMotifRule[] = [
  // Mallets & Percussion
  {
    patterns: [/\bmarimba\b/i],
    instrument: 'Marimba',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring stepped wooden acoustic rosewood tone bars and descending acoustic resonators',
  },
  {
    patterns: [/\bvibraphone\b/i, /\bvibes\b/i],
    instrument: 'Vibraphone',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring polished metallic vibraphone bars and spinning damper flutter discs',
  },
  {
    patterns: [/\bxylophone\b/i, /\bxil[oó]fono\b/i],
    instrument: 'Xylophone',
    category: 'Percussion',
    visualCue: 'harmoniously featuring bright acoustic wooden mallet bars and struck tone geometry',
  },
  {
    patterns: [/\bglockenspiel\b/i, /\bchimes\b/i, /\bcarillon\b/i],
    instrument: 'Glockenspiel',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring bright tuned steel bells and crystalline mallet percussion geometry',
  },
  {
    patterns: [/\bkalimba\b/i, /\bmbira\b/i, /\bthumb\s*piano\b/i],
    instrument: 'Kalimba',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring mounted steel spring tines and hardwood soundboard cavity of an acoustic kalimba',
  },
  {
    patterns: [/\btimpani\b/i, /\bkettledrum\b/i],
    instrument: 'Timpani',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring gleaming copper hemispherical timpani bowls and tension tuning rods',
  },
  {
    patterns: [/\b808\b/i, /\bsub\s*bass\b/i],
    instrument: '808 Sub Bass',
    category: 'Electronic Percussion',
    visualCue:
      'harmoniously featuring low-frequency acoustic sine pressure waves and analog drum machine waveform iconography',
  },
  {
    patterns: [/\bsnare\b/i, /\bredoblante\b/i],
    instrument: 'Snare Drum',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring circular acoustic drum tension hoops, wooden snare shell and metallic rim silhouette',
  },
  {
    patterns: [/\bkick\s*drum\b/i, /\bbombo\b/i],
    instrument: 'Kick Drum',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring massive low-end circular acoustic drum head geometry and beater impact waves',
  },
  {
    patterns: [/\bconga\b/i, /\bbongo\b/i, /\bdjembe\b/i],
    instrument: 'Hand Percussion',
    category: 'Percussion',
    visualCue:
      'harmoniously featuring the hand-carved hardwood shell and stretched rawhide skin of acoustic percussion',
  },

  // Synthesizers & Electronic Hardware
  {
    patterns: [/\bmoog\b/i, /\bminimoog\b/i],
    instrument: 'Moog Synthesizer',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring the iconic angled wooden synthesis panel, ladder filter knobs and heavy rotary switch silhouette',
  },
  {
    patterns: [/\btb-?303\b/i, /\bacid\b/i],
    instrument: 'TB-303 Bassline',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring the silver acid bassline box silhouette, stepped pattern matrix and resonance knob styling',
  },
  {
    patterns: [/\bjupiter\b/i, /\bjuno\b/i],
    instrument: 'Analog Poly Synth',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring the vintage analog synth slider array, bender lever and rainbow chassis graphics',
  },
  {
    patterns: [/\bprophet\b/i, /\bsequential\b/i],
    instrument: 'Sequential Prophet',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring walnut synth side cheeks, matrix LED buttons and analog potentiometer knobs',
  },
  {
    patterns: [/\bmodular\b/i, /\beurorack\b/i],
    instrument: 'Modular Synthesizer',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring modular patch cables, knurled 3.5mm jacks and precision CV attenuator dials',
  },
  {
    patterns: [/\bfm\s*synth\b/i, /\bdx7\b/i, /\boperator\b/i],
    instrument: 'FM Synthesizer',
    category: 'Synthesizer',
    visualCue:
      'harmoniously featuring algorithmic operator algorithms, crisp LCD grid matrices and complex wavetable topological surfaces',
  },

  // Vocal & Choral
  {
    patterns: [
      /\bchoir\b/i,
      /\bchoral\b/i,
      /\bvocal\b/i,
      /\bsoprano\b/i,
      /\btenor\b/i,
      /\bcoro\b/i,
      /\bvoice\b/i,
      /\bvox\b/i,
    ],
    instrument: 'Vocal Choir',
    category: 'Voice',
    visualCue:
      'harmoniously featuring expressive ethereal human vocal formants, acoustic singing profile and glowing choral resonance waves',
  },
];
