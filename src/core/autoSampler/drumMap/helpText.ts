// ─────────────────────────────────────────────────────────
// Drum map parser — pieza extraída de drumMapParser.ts (oleada 2W)
// ─────────────────────────────────────────────────────────

export function getDrumMapFormatSpecificationHelpText(): string {
  return [
    '# 1) FORMATO .TXT / .CSV (Línea por golpe)',
    '36, Kick Sub 808',
    '38, Snare Crisp',
    '42, Closed Hi-Hat, 1',
    '46, Open Hi-Hat, 1',
    '',
    '# 2) FORMATO .JSON',
    JSON.stringify(
      {
        kitName: 'Custom Drum Kit',
        defaultVelocities: [90, 127],
        hits: [
          { note: 36, name: 'Kick Sub' },
          { note: 38, name: 'Snare Analog' },
          { note: 42, name: 'Closed Hi-Hat', muteGroup: 1 },
          { note: 46, name: 'Open Hi-Hat', muteGroup: 1 },
        ],
      },
      null,
      2
    ),
    '',
    '# 3) FORMATO .YAML',
    'kitName: Custom Drum Kit',
    'hits:',
    '  - note: 36',
    '    name: Kick Sub',
    '  - note: 42',
    '    name: Closed Hi-Hat',
    '    muteGroup: 1',
  ].join('\n');
}

