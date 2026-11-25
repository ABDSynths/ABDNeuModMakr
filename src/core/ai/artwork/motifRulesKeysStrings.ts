// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Acoustic Motif Rules: Bowed Strings & Keyboards
// ─────────────────────────────────────────────────────────

import type { AcousticMotifRule } from './types.ts';

export const MOTIF_RULES_KEYS_STRINGS: readonly AcousticMotifRule[] = [
  // Bowed Strings
  {
    patterns: [/\bviol[ií]n\b/i, /\bfiddle\b/i, /\bstradivarius\b/i, /\bguarneri\b/i],
    instrument: 'Violin',
    category: 'Bowed Strings',
    visualCue:
      'harmoniously featuring an artistic stylized silhouette and elegant acoustic wooden curves of a violin integrated into the composition',
  },
  {
    patterns: [/\bviola\b/i],
    instrument: 'Viola',
    category: 'Bowed Strings',
    visualCue:
      'harmoniously featuring the warm acoustic silhouette and wooden f-hole contours of a viola integrated into the composition',
  },
  {
    patterns: [/\bcello\b/i, /\bvioloncello\b/i],
    instrument: 'Cello',
    category: 'Bowed Strings',
    visualCue:
      'harmoniously featuring the graceful, resonant wooden silhouette of a cello integrated into the composition',
  },
  {
    patterns: [/\bcontrabass\b/i, /\bdouble\s*bass\b/i, /\bupright\s*bass\b/i, /\bcontrabajo\b/i],
    instrument: 'Upright Double Bass',
    category: 'Bowed Strings',
    visualCue:
      'harmoniously featuring the deep, majestic silhouette of an acoustic upright double bass integrated into the composition',
  },
  {
    patterns: [/\bstrings\b/i, /\borchestral\s*strings\b/i, /\bcuerdas\b/i, /\bpizzicato\b/i],
    instrument: 'Orchestral Strings',
    category: 'Bowed Strings',
    visualCue:
      'harmoniously featuring flowing orchestral string body curves and resonant wooden instrument contours',
  },

  // Pianos & Keyboards
  {
    patterns: [
      /\bgrand\s*piano\b/i,
      /\bpiano\s*de\s*cola\b/i,
      /\bsteinway\b/i,
      /\bbosendorfer\b/i,
      /\bconcert\s*grand\b/i,
    ],
    instrument: 'Concert Grand Piano',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the sweeping concert grand piano lid silhouette and ivory acoustic key geometry',
  },
  {
    patterns: [/\bupright\s*piano\b/i, /\bpiano\s*vertical\b/i, /\bacoustic\s*piano\b/i, /\bpiano\b/i],
    instrument: 'Acoustic Piano',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the warm acoustic upright piano cabinet and felt hammer geometry',
  },
  {
    patterns: [
      /\brhodes\b/i,
      /\bfender\s*rhodes\b/i,
      /\belectric\s*piano\b/i,
      /\bepiano\b/i,
      /\be-piano\b/i,
    ],
    instrument: 'Rhodes Electric Piano',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the iconic electric piano silhouette, vintage tine resonance bars and warm 70s keyboard styling',
  },
  {
    patterns: [/\bwurlitzer\b/i, /\bwurly\b/i],
    instrument: 'Wurlitzer Electric Piano',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the classic Wurlitzer reed piano silhouette and vintage analog vibrato aesthetic',
  },
  {
    patterns: [/\bclavinet\b/i, /\bclav\b/i],
    instrument: 'Clavinet',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the funk clavinet keyboard profile and rocker switch geometry',
  },
  {
    patterns: [/\bhammond\b/i, /\btonewheel\b/i, /\bb3\b/i, /\bleslie\b/i],
    instrument: 'Hammond Organ',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the dual-manual organ drawbar console and revolving Leslie horn aesthetic',
  },
  {
    patterns: [/\bpipe\s*organ\b/i, /\bchurch\s*organ\b/i, /\b[oó]rgano\b/i],
    instrument: 'Cathedral Pipe Organ',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring majestic cathedral organ pipes and polished acoustic flutes',
  },
  {
    patterns: [/\baccordion\b/i, /\bacorde[oó]n\b/i],
    instrument: 'Accordion',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring folding acoustic accordion bellows and pearloid treble grill contours',
  },
  {
    patterns: [/\bharpsichord\b/i, /\bclavecin\b/i, /\bclavicordio\b/i],
    instrument: 'Harpsichord',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring delicate baroque harpsichord plucking jacks and ornate acoustic soundboard inlay',
  },
  {
    patterns: [/\bcelesta\b/i],
    instrument: 'Celesta',
    category: 'Keyboard',
    visualCue:
      'harmoniously featuring the delicate bell-piano silhouette and steel tone plate mechanism',
  },
];
