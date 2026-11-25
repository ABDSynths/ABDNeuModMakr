// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Acoustic Motif Rules: Plucked, Woodwinds & Brass
// ─────────────────────────────────────────────────────────

import type { AcousticMotifRule } from './types.ts';

export const MOTIF_RULES_WINDS_PLUCKED: readonly AcousticMotifRule[] = [
  // Plucked Strings & Guitars
  {
    patterns: [/\bharp\b/i, /\barpa\b/i],
    instrument: 'Concert Harp',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the sweeping golden pillar, pedal box and ascending string array of a concert pedal harp',
  },
  {
    patterns: [/\bsitar\b/i],
    instrument: 'Sitar',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the resonant gourd silhouette, curved frets and sympathetic strings of an acoustic sitar',
  },
  {
    patterns: [/\bkoto\b/i, /\bshamisen\b/i],
    instrument: 'Koto',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the elongated paulownia wood soundboard and movable bridge array of a Japanese koto',
  },
  {
    patterns: [/\bbanjo\b/i],
    instrument: 'Banjo',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the circular parchment head, wooden rim and five-string tailpiece of an acoustic banjo',
  },
  {
    patterns: [/\bmandolin\b/i, /\bmandolina\b/i],
    instrument: 'Mandolin',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the arched teardrop scroll, f-holes and dual brass strings of an acoustic mandolin',
  },
  {
    patterns: [/\bukulele\b/i, /\bukelele\b/i],
    instrument: 'Ukulele',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the compact wooden acoustic ukulele body and nylon string silhouette',
  },
  {
    patterns: [
      /\bacoustic\s*guitar\b/i,
      /\bnylon\s*guitar\b/i,
      /\bclassical\s*guitar\b/i,
      /\bguitarra\s*ac[uú]stica\b/i,
    ],
    instrument: 'Acoustic Guitar',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the warm curves of a wooden acoustic guitar body, rosette soundhole and fretboard geometry',
  },
  {
    patterns: [
      /\belectric\s*guitar\b/i,
      /\bstratocaster\b/i,
      /\btelecaster\b/i,
      /\bles\s*paul\b/i,
      /\bguitar\b/i,
      /\bguitarra\b/i,
    ],
    instrument: 'Electric Guitar',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the iconic sculpted contours of an electric guitar body and magnetic pickup pole pieces',
  },
  {
    patterns: [
      /\belectric\s*bass\b/i,
      /\bbass\s*guitar\b/i,
      /\bjazz\s*bass\b/i,
      /\bprecision\s*bass\b/i,
    ],
    instrument: 'Bass Guitar',
    category: 'Plucked Strings',
    visualCue:
      'harmoniously featuring the solid-body electric bass outline and heavy nickel-wound string contours',
  },

  // Woodwinds
  {
    patterns: [/\bflute\b/i, /\bpiccolo\b/i, /\bflauta\b/i],
    instrument: 'Flute',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the sleek silver acoustic flute silhouette and circular embouchure key mechanism',
  },
  {
    patterns: [/\bclarinet\b/i, /\bclarinete\b/i],
    instrument: 'Clarinet',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the black African blackwood clarinet body, silver key ring cluster and flared bell',
  },
  {
    patterns: [/\boboe\b/i],
    instrument: 'Oboe',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the slender conical oboe body, double reed cane contour and silver keywork',
  },
  {
    patterns: [/\bbassoon\b/i, /\bfagot\b/i],
    instrument: 'Bassoon',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the curved maple wood bassoon wing joint, bocal crook and dual reed mechanism',
  },
  {
    patterns: [/\bsaxophone\b/i, /\bsax\b/i, /\bsaxo\b/i],
    instrument: 'Saxophone',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the gleaming brass curves, pearloid key buttons and flared bell of an acoustic saxophone',
  },
  {
    patterns: [/\bduduk\b/i],
    instrument: 'Duduk',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the ancient Armenian apricot wood duduk body and broad cane reed silhouette',
  },
  {
    patterns: [/\bshakuhachi\b/i],
    instrument: 'Shakuhachi',
    category: 'Woodwinds',
    visualCue:
      'harmoniously featuring the root-end bamboo shakuhachi flute silhouette and angled blowing edge',
  },

  // Brass
  {
    patterns: [/\btrumpet\b/i, /\btrompeta\b/i, /\bcornet\b/i, /\bflugelhorn\b/i],
    instrument: 'Trumpet',
    category: 'Brass',
    visualCue:
      'harmoniously featuring the brilliant brass trumpet bell, piston valve casing and spiral tubing silhouette',
  },
  {
    patterns: [/\bfrench\s*horn\b/i, /\bcorno\b/i, /\btrompa\b/i],
    instrument: 'French Horn',
    category: 'Brass',
    visualCue:
      'harmoniously featuring the majestic circular brass french horn tubing loop and wide acoustic bell flair',
  },
  {
    patterns: [/\btrombone\b/i, /\btromb[oó]n\b/i],
    instrument: 'Trombone',
    category: 'Brass',
    visualCue:
      'harmoniously featuring the cylindrical brass slide, counterweight and resonant trombone bell silhouette',
  },
  {
    patterns: [/\btuba\b/i, /\bsousaphone\b/i],
    instrument: 'Tuba',
    category: 'Brass',
    visualCue:
      'harmoniously featuring the massive low-brass tuba bell and gleaming acoustic brass coil silhouette',
  },
  {
    patterns: [/\bbrass\b/i, /\bmetales\b/i, /\bhorn\s*section\b/i],
    instrument: 'Brass Section',
    category: 'Brass',
    visualCue:
      'harmoniously featuring gleaming horn flares and sculptural acoustic brass contours',
  },
];
