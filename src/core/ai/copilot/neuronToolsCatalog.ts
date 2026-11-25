// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — neuronToolsCatalog
// 10 typed copilot tools wired through CoreService + Undo
// ─────────────────────────────────────────────────────────

import type { CoreService } from '../../CoreService.ts';
import { clamp } from '../../dsp/DspMath.ts';
import { computeBatchAutoLoopForZones, type BatchAutoLoopItemInput } from '../../dsp/LoopEditorTools.ts';
import { DEFAULT_AI_ASSISTANCE_CONFIG, type ProcessConfig, type Zone } from '../../types.ts';
import { copilotUndoStack } from './copilotUndoStack.ts';

import type { CopilotToolSpec } from '@abdsynths/shared/ai';
export type { CopilotToolSpec };

export interface NeuronToolsUiCallbacks {
  refreshUI?: () => void;
  openModal?: (target: string) => void;
  toggleSpectral?: (visible: boolean) => void;
  auditionZone?: (mode: string) => void;
  openPreflight?: () => void;
  autoLoopAllZones?: () => Promise<number | void> | number | void;
  getActiveZoneId?: () => string | null | undefined;
  selectZone?: (zoneId: string, zoneIndex: number) => void;
}

export function createNeuronToolsCatalog(
  core: CoreService,
  uiCallbacks: NeuronToolsUiCallbacks = {}
): CopilotToolSpec[] {
  const snapshotSession = (): string => {
    try {
      const s = core.getSession();
      return s ? JSON.stringify(s) : '';
    } catch {
      return '';
    }
  };

  return [
    {
      name: 'setModelConfig',
      description: 'Configura propiedades globales del modelo (nombre, Parameter Set 0..9, complejidad 1..10, modo classic/extended o algoritmo dsp).',
      params: {
        modelName: { type: 'string', description: 'Classic 8.3/11-char hardware model name', maxLength: 11 },
        expandedName: { type: 'string', description: 'Extended full model display name', maxLength: 48 },
        parameterSet: { type: 'number', description: 'Target Hartmann Parameter Set index (0..9)', min: 0, max: 9 },
        complexity: { type: 'number', description: 'Spectral complexity / frame budget (1..10)', min: 1, max: 10 },
        workingMode: { type: 'string', description: 'Session mode (classic or extended)', enumValues: ['classic', 'extended'] },
        dspAlgorithm: { type: 'string', description: 'Synthesis engine algorithm', enumValues: ['legacy', 'enhanced'] },
      },
      execute: async (args) => {
        const session = core.getSession();
        if (!session) return { ok: false, summary: 'No hay sesion activa' };

        const changes: Partial<ProcessConfig> = {};
        if (typeof args.modelName === 'string') {
          const trimmed = args.modelName.trim().slice(0, 11);
          if (trimmed.length > 0) changes.modelName = trimmed;
        }
        if (typeof args.expandedName === 'string') {
          const trimmed = args.expandedName.trim().slice(0, 48);
          if (trimmed.length > 0) changes.expandedName = trimmed;
        }
        if (typeof args.parameterSet === 'number' && Number.isFinite(args.parameterSet)) {
          changes.parameterSet = clamp(Math.round(args.parameterSet), 0, 9);
        }
        if (typeof args.complexity === 'number' && Number.isFinite(args.complexity)) {
          changes.complexity = clamp(Math.round(args.complexity), 1, 10);
        }
        if (args.workingMode === 'classic' || args.workingMode === 'extended') {
          changes.workingMode = args.workingMode;
        }
        if (args.dspAlgorithm === 'legacy' || args.dspAlgorithm === 'enhanced') {
          changes.dspAlgorithm = args.dspAlgorithm;
        }

        if (Object.keys(changes).length === 0) {
          return { ok: false, summary: 'No se proporcionaron cambios validos para la configuracion.' };
        }

        copilotUndoStack.pushBeforeAction('Modificar configuracion del modelo', snapshotSession());
        core.updateProcessConfig(changes);
        uiCallbacks.refreshUI?.();
        return { ok: true, summary: 'Configuracion global del modelo actualizada correctamente.' };
      },
    },
    {
      name: 'repairMidiCoverage',
      description: 'Ejecuta autoRepairCoverage para interpolar limites de zonas y eliminar huecos en el teclado 0..127.',
      params: {},
      execute: async () => {
        if (!core.getSession()) return { ok: false, summary: 'No hay sesion activa' };
        copilotUndoStack.pushBeforeAction('Reparar cobertura MIDI', snapshotSession());
        if (typeof core.autoRepairCoverage === 'function') {
          core.autoRepairCoverage();
        }
        uiCallbacks.refreshUI?.();
        return { ok: true, summary: 'Cobertura del teclado MIDI reparada sin huecos.' };
      },
    },
    {
      name: 'autoLoopAllZones',
      description: 'Calcula y aplica puntos de sostenido auto-loop deterministas a todas las zonas que tengan muestra.',
      params: {},
      execute: async () => {
        const session = core.getSession();
        if (!session) return { ok: false, summary: 'No hay sesion activa' };

        if (uiCallbacks.autoLoopAllZones) {
          copilotUndoStack.pushBeforeAction('Auto-Loop en todas las zonas', snapshotSession());
          const count = await uiCallbacks.autoLoopAllZones();
          return {
            ok: true,
            summary:
              typeof count === 'number'
                ? `Auto-Loop (zc-snap) aplicado a ${count} zona(s)/region(es).`
                : 'Auto-Loop (zc-snap) aplicado a todas las zonas con audio.',
          };
        }

        const regions = core.getExtendedRegions();
        const inputs: BatchAutoLoopItemInput[] = [];
        for (const reg of regions) {
          const loopData = core.getZoneLoopEditorData(undefined, reg.id);
          if (!loopData || loopData.monoPcm.length < 64) continue;
          inputs.push({
            id: reg.id,
            sampleName: loopData.sampleName,
            monoPcm: loopData.monoPcm,
            sampleRate: loopData.sampleRate,
            existingLoopStart: reg.loopEnd > reg.loopStart ? reg.loopStart : undefined,
            existingLoopEnd: reg.loopEnd > reg.loopStart ? reg.loopEnd : undefined,
          });
        }
        const computed = computeBatchAutoLoopForZones(inputs);
        if (computed.length === 0) {
          return { ok: false, summary: 'No hay regiones con audio suficiente para calcular puntos de bucle.' };
        }
        copilotUndoStack.pushBeforeAction('Auto-Loop en todas las zonas', snapshotSession());
        core.updateExtendedRegionsBatch(
          computed.map((item) => ({
            regionId: item.id,
            changes: {
              loopMode: item.loopMode,
              loopStart: item.loopStart,
              loopEnd: item.loopEnd,
              hasPlaybackOverride: true,
            },
          })),
          `AutoLoop All Zones (${computed.length})`
        );
        uiCallbacks.refreshUI?.();
        return {
          ok: true,
          summary: `Auto-Loop (zc-snap) aplicado a ${computed.length} zona(s)/region(es).`,
        };
      },
    },
    {
      name: 'updateActiveZone',
      description: 'Modifica las notas y ajustes de ganancia/afinacion de la zona activa.',
      params: {
        lowKey: { type: 'number', description: 'Lowest mapped MIDI note (0..127)', min: 0, max: 127 },
        rootKey: { type: 'number', description: 'Root MIDI pitch key (0..127)', min: 0, max: 127 },
        highKey: { type: 'number', description: 'Highest mapped MIDI note (0..127)', min: 0, max: 127 },
        detuneCents: { type: 'number', description: 'Fine tuning offset in cents (-99..99)', min: -99, max: 99 },
        volumeDb: { type: 'number', description: 'Zone gain in decibels (-32..12)', min: -32, max: 12 },
        pan: { type: 'number', description: 'Stereo balance (-50..50)', min: -50, max: 50 },
      },
      execute: async (args) => {
        const session = core.getSession();
        if (!session || !session.zones || session.zones.length === 0) {
          return { ok: false, summary: 'No hay ninguna zona activa seleccionada.' };
        }
        const activeId = uiCallbacks.getActiveZoneId?.();
        const targetZone =
          (activeId ? session.zones.find((item) => item.id === activeId) : undefined) ??
          session.zones[0];

        const changes: Partial<Zone> = {};
        const hasLow = typeof args.lowKey === 'number' && Number.isFinite(args.lowKey);
        const hasHigh = typeof args.highKey === 'number' && Number.isFinite(args.highKey);
        if (hasLow && hasHigh) {
          let lo = clamp(Math.round(args.lowKey as number), 0, 127);
          let hi = clamp(Math.round(args.highKey as number), 0, 127);
          if (lo > hi) {
            const tmp = lo;
            lo = hi;
            hi = tmp;
          }
          changes.lowKey = lo;
          changes.highKey = hi;
        } else if (hasLow) {
          changes.lowKey = clamp(Math.round(args.lowKey as number), 0, 127);
        } else if (hasHigh) {
          changes.highKey = clamp(Math.round(args.highKey as number), 0, 127);
        }
        if (typeof args.rootKey === 'number' && Number.isFinite(args.rootKey)) {
          changes.rootKey = clamp(Math.round(args.rootKey), 0, 127);
        }
        if (typeof args.detuneCents === 'number' && Number.isFinite(args.detuneCents)) {
          changes.detune = clamp(args.detuneCents, -99, 99);
        }
        if (typeof args.volumeDb === 'number' && Number.isFinite(args.volumeDb)) {
          changes.volume = clamp(args.volumeDb, -32, 12);
        }
        if (typeof args.pan === 'number' && Number.isFinite(args.pan)) {
          changes.pan = clamp(args.pan, -50, 50);
        }

        if (Object.keys(changes).length === 0) {
          return { ok: false, summary: 'No se proporcionaron parametros validos para la zona.' };
        }

        copilotUndoStack.pushBeforeAction('Modificar zona', snapshotSession());
        const updated = await core.updateZone(targetZone.id, changes);
        uiCallbacks.refreshUI?.();
        return {
          ok: true,
          summary: `Zona actualizada [${updated.lowKey}..${updated.highKey}, root=${updated.rootKey}].`,
        };
      },
    },
    {
      name: 'selectZone',
      description: 'Selecciona la zona indicada por su indice numerico.',
      readOnlyNavigation: true,
      params: {
        zoneIndex: { type: 'number', required: true, description: 'Zero-based zone index (0..127)', min: 0, max: 127 },
      },
      execute: async (args) => {
        const idx = Math.trunc(Number(args.zoneIndex));
        const session = core.getSession();
        if (!Number.isFinite(idx) || idx < 0 || !session || !session.zones || idx >= session.zones.length) {
          return { ok: false, summary: `El indice de zona ${args.zoneIndex} no existe.` };
        }
        const zone = session.zones[idx];
        if (uiCallbacks.selectZone) {
          uiCallbacks.selectZone(zone.id, idx);
        } else {
          uiCallbacks.refreshUI?.();
        }
        return { ok: true, summary: `Zona ${idx} (${zone.id}) seleccionada.` };
      },
    },
    {
      name: 'setAiStageMode',
      description: 'Configura los proveedores de acondicionamiento de audio y portadas en aiConfig.',
      params: {
        masterWave: { type: 'string', description: 'Master wave conditioning engine', enumValues: ['dsp', 'ai'] },
        loopExpansion: { type: 'string', description: 'Loop sustain expansion engine', enumValues: ['dsp', 'ai'] },
        separation: { type: 'string', description: 'Stem separation stage mode', enumValues: ['bypass', 'htdemucs'] },
        coverArtwork: { type: 'string', description: 'Cover artwork generator mode', enumValues: ['procedural', 'cloud-ai'] },
      },
      execute: async (args) => {
        const session = core.getSession();
        if (!session) return { ok: false, summary: 'No hay sesion activa' };
        const baseAi = session.processConfig.aiConfig ?? DEFAULT_AI_ASSISTANCE_CONFIG;
        const nextAi = { ...baseAi };
        let hasUpdate = false;
        if (args.masterWave === 'ai' || args.masterWave === 'dsp') {
          nextAi.masterWave = args.masterWave;
          hasUpdate = true;
        }
        if (args.loopExpansion === 'ai' || args.loopExpansion === 'dsp') {
          nextAi.loopExpansion = args.loopExpansion;
          hasUpdate = true;
        }
        if (args.separation === 'htdemucs') {
          nextAi.separation = 'ai';
          hasUpdate = true;
        } else if (args.separation === 'bypass') {
          nextAi.separation = 'bypass';
          hasUpdate = true;
        }
        if (args.coverArtwork === 'cloud-ai' || args.coverArtwork === 'procedural') {
          nextAi.coverArtwork = args.coverArtwork;
          hasUpdate = true;
        }
        if (!hasUpdate) {
          return { ok: false, summary: 'No se proporcionaron etapas de IA validas.' };
        }

        copilotUndoStack.pushBeforeAction('Configurar etapas IA', snapshotSession());
        core.updateProcessConfig({ aiConfig: nextAi });
        uiCallbacks.refreshUI?.();
        return { ok: true, summary: 'Etapas de IA/DSP configuradas.' };
      },
    },
    {
      name: 'openWorkspaceTool',
      description: 'Abre un cuadro de dialogo o modal especifico de la aplicacion.',
      readOnlyNavigation: true,
      params: {
        target: {
          type: 'string',
          required: true,
          description: 'Workspace tool or modal identifier',
          enumValues: [
            'musician-wizard', 'loop-editor', 'audio-chopper', 'audio-recorder',
            'batch-processor', 'model-config', 'export-destination', 'bank-drawer', 'settings-ai',
          ],
        },
      },
      execute: async (args) => {
        const t = String(args.target);
        uiCallbacks.openModal?.(t);
        return { ok: true, summary: `Abriendo herramienta: ${t}` };
      },
    },
    {
      name: 'toggleSpectralView',
      description: 'Muestra u oculta el analizador espectral interactivo.',
      readOnlyNavigation: true,
      params: {
        visible: { type: 'boolean', required: true, description: 'Whether the spectral view should be shown' },
      },
      execute: async (args) => {
        uiCallbacks.toggleSpectral?.(Boolean(args.visible));
        return { ok: true, summary: `Visor espectral ${args.visible ? 'activado' : 'oculto'}.` };
      },
    },
    {
      name: 'auditionActiveZone',
      description: 'Reproduce o detiene la preescucha de la zona seleccionada (original o resintesis).',
      readOnlyNavigation: true,
      params: {
        mode: {
          type: 'string',
          required: true,
          description: 'Audition target mode (original, resynthesis, or stop)',
          enumValues: ['original', 'resynthesis', 'stop'],
        },
      },
      execute: async (args) => {
        const mode = String(args.mode);
        if (mode === 'stop') {
          if (uiCallbacks.auditionZone) uiCallbacks.auditionZone('stop');
          else core.stopAudition();
          return { ok: true, summary: 'Preescucha detenida.' };
        }
        if (uiCallbacks.auditionZone) {
          uiCallbacks.auditionZone(mode);
        } else {
          const session = core.getSession();
          const activeId = uiCallbacks.getActiveZoneId?.();
          const z =
            (activeId ? session?.zones.find((item) => item.id === activeId) : undefined) ??
            session?.zones[0];
          if (!z) return { ok: false, summary: 'No hay ninguna zona activa seleccionada.' };
          await core.auditionZoneComparison(
            z.id,
            mode === 'resynthesis' ? 'resynthesis' : 'original',
            z.rootKey
          );
        }
        return { ok: true, summary: `Preescucha: ${mode}` };
      },
    },
    {
      name: 'openCompilePreflight',
      description: 'Abre la ventana de compilacion de modelo en modo Preflight para revision previa.',
      readOnlyNavigation: true,
      params: {},
      execute: async () => {
        uiCallbacks.openPreflight?.();
        return { ok: true, summary: 'Ventana de compilacion Preflight abierta.' };
      },
    },
  ];
}
