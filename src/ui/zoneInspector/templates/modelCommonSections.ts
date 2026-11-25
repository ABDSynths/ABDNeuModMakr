// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model Common & Global Sections Orchestrator HTML
// ─────────────────────────────────────────────────────────

import { DEFAULT_MASTER_WAVE_CONFIG } from '../../../core/dsp/MasterWaveEnhancer.ts';
import { createDefaultCommonPlayback } from '../../../core/extendedAdapter.ts';
import type { ExtendedRegion, Zone } from '../../../core/types.ts';
import { ICONS } from '../../icons.ts';
import {
  renderCommonPlaybackPaneHtml,
  renderModelArticulationPaneHtml,
} from './modelCommonPlaybackAndArt.ts';
import {
  type ModelTimeCapsuleLayerItem,
  renderModelMasterWavePaneHtml,
  renderModelTimeCapsulePaneHtml,
} from './modelMasterAndCapsule.ts';
import { renderModelMetadataPaneHtml } from './modelMetadataPane.ts';
import type { ModelCommonTemplateDeps } from './types.ts';

export function renderModelCommonSectionsHtml(
  z: Zone,
  extRegions: ExtendedRegion[],
  deps: ModelCommonTemplateDeps
): string {
  const subTab = deps.activeModelSubTab;
  const commonPb = deps.getCommonPlayback?.() ?? createDefaultCommonPlayback();
  const pbOverrideCount = extRegions.filter((r) => r.hasPlaybackOverride).length;
  const artOverrideCount = extRegions.filter((r) => r.hasArticulationOverride).length;

  const art = deps.getArticulation?.();
  const mwCfg = deps.getMasterWaveConfig?.() ?? DEFAULT_MASTER_WAVE_CONFIG;
  const fmtInfo = deps.getZoneSampleFormatInfo?.(z.id) ?? null;
  const chBadge =
    fmtInfo?.numChannels === 4
      ? '4.0 Quad Surround'
      : fmtInfo?.numChannels === 2
        ? '2.0 Stereo'
        : fmtInfo?.numChannels === 1
          ? '1.0 Mono'
          : 'Unassigned';
  const fmtBadge = fmtInfo
    ? `${(fmtInfo.sampleRate / 1000).toFixed(1)} kHz / ${fmtInfo.bitsPerSample}-bit • ${chBadge} • ${fmtInfo.durationSec.toFixed(2)}s`
    : 'No Sample Loaded';

  const prov = deps.getModelProvenance?.() ?? null;
  const diag = deps.getAssetStoreDiagnostics?.() ?? null;
  const primaryLabel =
    prov?.primarySourceLayer === '02_legacy_original'
      ? '02_legacy_original (.scape/.sphere)'
      : '01_raw_source (Lossless WAV)';
  const activeLabel = prov?.activeAnalysisSourceLayer ?? '01_raw_source';
  const reprocessCnt = prov?.reprocessCount ?? 0;
  const storeKb = diag ? Math.round(diag.totalBytes / 1024) : 0;
  const storeBadge = diag
    ? `${diag.backend === 'indexeddb' ? 'IndexedDB' : 'Memory'} • ${storeKb} KB (${prov?.presentLayers.length ?? 0}/5 layers)`
    : '5-Layer Container';
  const layerList: ModelTimeCapsuleLayerItem[] = [
    { id: '01_raw_source', label: '01 Raw Source' },
    { id: '02_legacy_original', label: '02 Legacy Orig' },
    { id: '03_enhanced_audio', label: '03 Master 24/96' },
    { id: '04_classic_enhanced', label: '04 Classic Enh' },
    { id: '05_extended_model', label: '05 Extended Mod' },
  ];

  const extMeta = deps.getExtendedMetadata?.() ?? {};
  const metaHasContent = Boolean(
    extMeta.author?.trim() ||
    extMeta.version?.trim() ||
    extMeta.license?.trim() ||
    extMeta.sourceUrl?.trim() ||
    extMeta.description?.trim() ||
    (extMeta.customAttributes && extMeta.customAttributes.length > 0)
  );

  return `
      <!-- Sub-navigation pills inside Model Common & Global Tab -->
      <div class="drawer-subtab-bar" role="tablist" aria-label="Model Common &amp; Global Subsections">
        <button
          type="button"
          role="tab"
          aria-selected="${subTab === 'common-playback'}"
          class="drawer-subtab-pill ${subTab === 'common-playback' ? 'is-active' : ''}"
          data-model-subtab="common-playback"
          title="Common Playback Defaults replicated across all regions unless a region enables Custom Exception"
        >
          ${ICONS.layers} <span>Common Playback</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${subTab === 'articulation'}"
          class="drawer-subtab-pill ${subTab === 'articulation' ? 'is-active' : ''}"
          data-model-subtab="articulation"
          title="Global Instrument Synth Articulation (ADSR Envelope, Silver Filter &amp; Isolated LFO)"
        >
          ${ICONS.sliders} <span>Instrument Articulation</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${subTab === 'master'}"
          class="drawer-subtab-pill ${subTab === 'master' ? 'is-active' : ''}"
          data-model-subtab="master"
          title="Model-Wide Master Wave 24-bit / 96 kHz Promotion Standard, Loop Expansion &amp; Quad Surround"
        >
          ${ICONS.wave} <span>Master 24/96 Standard</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${subTab === 'capsule'}"
          class="drawer-subtab-pill ${subTab === 'capsule' ? 'is-active' : ''}"
          data-model-subtab="capsule"
          title="5-Layer Time Capsule Container &amp; Zero Generation-Loss Lineage"
        >
          ${ICONS.database} <span>Time Capsule</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="${subTab === 'metadata'}"
          class="drawer-subtab-pill ${subTab === 'metadata' ? 'is-active' : ''}"
          data-model-subtab="metadata"
          title="Extended Model Metadata, Licensing, Provenance &amp; Custom Tags for ABDAxionikVS"
        >
          ${ICONS.database} <span>Metadata &amp; Tags</span>
          ${metaHasContent ? '<span class="cell-ovr-badge">TAGS</span>' : ''}
        </button>
      </div>

      ${renderCommonPlaybackPaneHtml(subTab, commonPb, extRegions.length, pbOverrideCount)}

      ${renderModelArticulationPaneHtml(subTab, art, extRegions.length, artOverrideCount)}

      ${renderModelMasterWavePaneHtml({ subTab, fmtBadge, mwCfg })}

      ${renderModelTimeCapsulePaneHtml({
        subTab,
        storeBadge,
        primaryLabel,
        activeLabel,
        reprocessCnt,
        layerList,
        prov,
      })}

      <!-- MODEL SUB-PANE 5: Metadata & Provenance (Extended Mode / ABDAxionikVS) -->
      <div class="drawer-subtab-pane ${subTab === 'metadata' ? 'is-active' : 'is-hidden'}" data-model-subpane="metadata">
        ${renderModelMetadataPaneHtml(deps.extendedMetadata)}
      </div>
    `;
}
