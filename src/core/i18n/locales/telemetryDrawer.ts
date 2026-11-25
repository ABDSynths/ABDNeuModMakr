// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — i18n: telemetría y auditoría MIDI
// Flujo de eventos, minimapa de cobertura y auto-reparación.
// ─────────────────────────────────────────────────────────

import type { LocaleDict } from '../types.ts';

export const TELEMETRY_DRAWER_EN: LocaleDict = {
  headerTitle: 'TELEMETRY & MIDI COVERAGE AUDIT',
  btnCloseTitle: 'Close Drawer',
  sectionEventStream: 'ENGINE EVENT STREAM',
  initLog: 'ABDNeuModMakr session engine initialized.',
  statusIssues: 'COVERAGE ISSUES DETECTED',
  statusVerified: 'CONTINUOUS COVERAGE 0..127 VERIFIED',
  minimapHeader: '128-NOTE MIDI COVERAGE MAP (0..127):',
  minimapTitle: '128-NOTE MIDI COVERAGE MAP (0..127)',
  statZones: 'ZONES',
  statSamples: 'SAMPLES ASSIGNED',
  statMidiNotes: 'MIDI NOTES',
  errorsHeading: 'Errors requiring attention:',
  btnAutoRepair: 'Auto-Repair MIDI 0..127 Coverage',
  btnAutoRepairTitle: 'Automatically sort zones, close gaps/overlaps across 0..127, and clamp root keys',
  okNotice:
    'All 128 MIDI note slots are partitioned continuously with no gaps or overlaps. Session is ready for Model Maker processing.',
};

export const TELEMETRY_DRAWER_ES: LocaleDict = {
  headerTitle: 'TELEMETRÍA Y AUDITORÍA DE COBERTURA MIDI',
  btnCloseTitle: 'Cerrar Cajón',
  sectionEventStream: 'FLUJO DE EVENTOS DEL MOTOR',
  initLog: 'Motor de sesión ABDNeuModMakr inicializado.',
  statusIssues: 'PROBLEMAS DE COBERTURA DETECTADOS',
  statusVerified: 'COBERTURA CONTINUA 0..127 VERIFICADA',
  minimapHeader: 'MAPA DE COBERTURA MIDI DE 128 NOTAS (0..127):',
  minimapTitle: 'MAPA DE COBERTURA MIDI DE 128 NOTAS (0..127)',
  statZones: 'ZONAS',
  statSamples: 'MUESTRAS ASIGNADAS',
  statMidiNotes: 'NOTAS MIDI',
  errorsHeading: 'Errores que requieren atención:',
  btnAutoRepair: 'Auto-Reparar Cobertura MIDI 0..127',
  btnAutoRepairTitle: 'Ordenar zonas automáticamente, cerrar huecos/solapamientos en 0..127 y ajustar teclas raíz',
  okNotice:
    'Las 128 notas MIDI están particionadas de forma continua sin huecos ni solapamientos. La sesión está lista para procesar en Model Maker.',
};
