// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Model Configuration & Properties Modal
// Dedicated multi-tab dialog for configuring all model-level
// settings (General & Engine, Articulation & Playback,
// Extended Metadata & Tags, and Cover Artwork).
//
// The dialog shell lives here; each tab's markup and event
// wiring lives in ./modelConfig/* (one module per tab).
// ─────────────────────────────────────────────────────────

import { getAppLocale, onAppLocaleChange } from '../core/i18n';
import { ICONS } from './icons';
import { createModalFocusTrap, type FocusTrap } from './modalFocusTrap';
import { toast } from './notify';
import {
  bindArticulationEvents,
  bindArtworkEvents,
  bindGeneralEvents,
  bindMetadataEvents,
} from './modelConfig/events';
import { renderArticulationTab } from './modelConfig/tabArticulation';
import { renderArtworkTab } from './modelConfig/tabArtwork';
import { renderGeneralTab } from './modelConfig/tabGeneral';
import { renderMetadataTab } from './modelConfig/tabMetadata';
import type {
  ModelConfigEventContext,
  ModelConfigModalHandlers,
  ModelConfigPreviewState,
  ModelConfigTab,
  ModelConfigTabContext,
  ModelConfigTagEditorState,
} from './modelConfig/types';
import type { UnifiedSurfaceUiConfig } from '../core/types';

export type { ModelConfigModalHandlers, ModelConfigTab } from './modelConfig/types';

export class ModelConfigModal {
  private backdropEl: HTMLElement | null = null;
  private focusTrap: FocusTrap | null = null;
  private activeTab: ModelConfigTab = 'general';
  private handlers: ModelConfigModalHandlers;
  /** Tag editor state, shared by reference with the metadata tab. */
  private readonly tags: ModelConfigTagEditorState = { selectedKey: 'custom', customKey: '' };
  /** Resinator v2 audition parameters, shared by reference with the articulation tab. */
  private readonly preview: ModelConfigPreviewState = { midiNote: 60, velocity: 100, hostBpm: 120 };

  constructor(handlers: ModelConfigModalHandlers) {
    this.handlers = handlers;
    onAppLocaleChange(() => {
      if (this.backdropEl) {
        this.render();
      }
    });
  }

  public open(tab: ModelConfigTab = 'general'): void {
    this.activeTab = tab;
    this.render();
  }

  public close(): void {
    this.stopResynatorV2Preview();
    if (this.focusTrap) {
      this.focusTrap.deactivate();
      this.focusTrap = null;
    }
    if (this.backdropEl) {
      this.backdropEl.remove();
      this.backdropEl = null;
    }
  }

  public isOpen(): boolean {
    return Boolean(this.backdropEl);
  }

  public updateConfig(): void {
    if (this.backdropEl) {
      this.render();
    }
  }

  private tabContext(): ModelConfigTabContext {
    return { handlers: this.handlers, preview: this.preview, tags: this.tags };
  }

  private eventContext(): ModelConfigEventContext {
    return {
      ...this.tabContext(),
      element: this.backdropEl as HTMLElement,
      rerender: () => this.render(),
      audition: (surf: UnifiedSurfaceUiConfig, neutralCompare: boolean) => {
        void this.auditionResynatorV2Lab(surf, neutralCompare);
      },
      stopPreview: () => this.stopResynatorV2Preview(),
    };
  }

  private render(): void {
    const isEs = getAppLocale() === 'es';
    const config = this.handlers.getConfig();
    const isExtended = (config.workingMode ?? 'classic') === 'extended';

    if (!this.backdropEl) {
      this.backdropEl = document.createElement('div');
      this.backdropEl.className = 'nmm-modal-backdrop model-config-backdrop';
      document.body.appendChild(this.backdropEl);

      this.backdropEl.addEventListener('click', (e) => {
        if (e.target === this.backdropEl) this.close();
      });
    }

    let tabBodyHtml = '';
    if (this.activeTab === 'general') {
      tabBodyHtml = renderGeneralTab(this.tabContext(), config);
    } else if (this.activeTab === 'articulation') {
      tabBodyHtml = renderArticulationTab(this.tabContext(), config);
    } else if (this.activeTab === 'metadata') {
      tabBodyHtml = renderMetadataTab(this.tabContext(), config);
    } else if (this.activeTab === 'artwork') {
      tabBodyHtml = renderArtworkTab(config);
    }

    const tagCount = config.extendedMetadata?.customAttributes?.length ?? 0;

    this.backdropEl.innerHTML = `
      <div class="nmm-modal-window model-config-window" role="dialog" aria-modal="true" aria-labelledby="model-config-title">
        <header class="nmm-modal-header">
          <div class="nmm-modal-header-title">
            <span class="nmm-modal-header-icon">${ICONS.sliders}</span>
            <h2 id="model-config-title">${isEs ? 'Configuración del Modelo' : 'Model Configuration'}</h2>
            <span class="panel-badge ${isExtended ? 'badge-ai-on' : 'badge-muted'}">
              ${isExtended ? (isEs ? 'MODO EXTENDED (HD)' : 'EXTENDED MODE (HD)') : (isEs ? 'HARDWARE CLÁSICO 1:1' : 'CLASSIC 1:1 HARDWARE')}
            </span>
          </div>
          <button type="button" class="nmm-modal-close" aria-label="${isEs ? 'Cerrar' : 'Close'}" id="btn-model-config-close">
            ${ICONS.close}
          </button>
        </header>

        <!-- Navigation Tabs -->
        <nav class="model-config-tabs-nav" aria-label="${isEs ? 'Secciones de Configuración del Modelo' : 'Model Configuration Sections'}">
          <button type="button" class="model-tab-btn ${this.activeTab === 'general' ? 'is-active' : ''}" data-tab="general">
            <span class="tab-icon">${ICONS.cpu}</span>
            <div class="tab-label">
              <span class="tab-title">${isEs ? 'Modo y Motor' : 'Mode &amp; Engine'}</span>
              <span class="tab-sub">${isEs ? 'Neuron 2002 / HD Multicapa' : 'Neuron 2002 / HD Multi-Layer'}</span>
            </div>
          </button>
          <button type="button" class="model-tab-btn ${this.activeTab === 'articulation' ? 'is-active' : ''} ${!isExtended ? 'is-mode-conditioned' : ''}" data-tab="articulation" title="${!isExtended ? (isEs ? 'Opciones exclusivas del Modo Extended (HD)' : 'Exclusive options for Extended Mode (HD)') : (isEs ? 'Reproducción, Articulación y Laboratorio Resinator' : 'Playback, Articulation & Resinator Lab')}">
            <span class="tab-icon">${ICONS.piano}</span>
            <div class="tab-label">
              <span class="tab-title">${isEs ? 'Reproducción y Articulación' : 'Playback &amp; Articulation'} ${!isExtended ? '<span class="cond-reason-badge is-extended-only">EXTENDED</span>' : ''}</span>
              <span class="tab-sub">${isEs ? 'Glide, Bend y Estándar 24/96' : 'Glide, Bend &amp; Standard 24/96'}</span>
            </div>
          </button>
          <button type="button" class="model-tab-btn ${this.activeTab === 'metadata' ? 'is-active' : ''} ${!isExtended ? 'is-mode-conditioned' : ''}" data-tab="metadata" title="${!isExtended ? (isEs ? 'Opciones exclusivas del Modo Extended (HD)' : 'Exclusive options for Extended Mode (HD)') : (isEs ? 'Metadatos y Etiquetas de Procedencia' : 'Metadata & Provenance Tags')}">
            <span class="tab-icon">${ICONS.database}</span>
            <div class="tab-label">
              <span class="tab-title">${isEs ? 'Metadatos y Etiquetas' : 'Metadata &amp; Tags'} ${!isExtended ? '<span class="cond-reason-badge is-extended-only">EXTENDED</span>' : ''}</span>
              <span class="tab-sub">${tagCount > 0 ? (isEs ? `${tagCount} Etiquetas Definidas` : `${tagCount} Tags Defined`) : (isEs ? 'SoundFont y Procedencia' : 'SoundFont &amp; Provenance')}</span>
            </div>
          </button>
          <button type="button" class="model-tab-btn ${this.activeTab === 'artwork' ? 'is-active' : ''} ${!isExtended ? 'is-mode-conditioned' : ''}" data-tab="artwork" title="${!isExtended ? (isEs ? 'Opciones exclusivas del Modo Extended (HD)' : 'Exclusive options for Extended Mode (HD)') : (isEs ? 'Portada WebP 512×512' : '512×512 WebP Cover Artwork')}">
            <span class="tab-icon">${ICONS.palette}</span>
            <div class="tab-label">
              <span class="tab-title">${isEs ? 'Portada' : 'Cover Artwork'} ${!isExtended ? '<span class="cond-reason-badge is-extended-only">EXTENDED</span>' : ''}</span>
              <span class="tab-sub">${config.coverArtwork ? (isEs ? 'WebP 512×512 Adjunta' : '512×512 WebP Attached') : (isEs ? 'Sin Imagen de Portada' : 'No Cover Image')}</span>
            </div>
          </button>
        </nav>

        <div class="nmm-modal-body nmm-modal-body-fill">
          ${tabBodyHtml}
        </div>
      </div>
    `;

    if (!this.focusTrap && this.backdropEl) {
      this.focusTrap = createModalFocusTrap(this.backdropEl, {
        onEscape: () => this.close(),
        initialFocusSelector: '#btn-model-config-close',
      });
      this.focusTrap.activate();
    }

    this.bindEvents();
  }

  private bindEvents(): void {
    if (!this.backdropEl) return;
    const ctx = this.eventContext();

    this.backdropEl
      .querySelector('#btn-model-config-close')
      ?.addEventListener('click', () => this.close());

    this.backdropEl.querySelectorAll<HTMLButtonElement>('.model-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-tab') as ModelConfigTab;
        if (tab && tab !== this.activeTab) {
          this.activeTab = tab;
          this.render();
        }
      });
    });

    if (this.activeTab === 'general') {
      bindGeneralEvents(ctx);
    } else if (this.activeTab === 'articulation') {
      bindArticulationEvents(ctx);
    } else if (this.activeTab === 'metadata') {
      bindMetadataEvents(ctx);
    } else if (this.activeTab === 'artwork') {
      bindArtworkEvents(ctx);
    }
  }

  private stopResynatorV2Preview(): void {
    this.handlers.onStopAudition?.();
  }

  /** Reproduce un par estéreo en el contexto de preescucha compartido. */
  private playStereoBuffer(left: Float32Array, right: Float32Array, sampleRate: number): void {
    void this.handlers.onAuditionStereoPcm?.(left, right, sampleRate);
  }

  private async auditionResynatorV2Lab(
    surfCfg: UnifiedSurfaceUiConfig,
    isNeutralCompare: boolean
  ): Promise<void> {
    if (typeof window === 'undefined' || !this.handlers.onAuditionStereoPcm) return;
    this.stopResynatorV2Preview();

    const sampleRate = this.handlers.getAudioSampleRate?.() ?? 44100;

    try {
      // Sesión real: el documento se construye de la zona inspeccionada y lo
      // renderiza el MOTOR (WASM). Lo que suena es el motor, sin espejos.
      if (!isNeutralCompare && this.handlers.getSessionResynatorV2Stereo) {
        const realStereo = await this.handlers.getSessionResynatorV2Stereo(
          this.preview.midiNote,
          this.preview.velocity,
          this.preview.hostBpm
        );
        if (realStereo && realStereo.left.length > 0) {
          this.playStereoBuffer(realStereo.left, realStereo.right, realStereo.sampleRate);
          toast(
            `Resinator v2 (Motor): Nota ${this.preview.midiNote} · Vel ${this.preview.velocity} · B=${((surfCfg.inharmonicityB ?? 0) * 1000).toFixed(1)}‰ · Paridad=${Math.round((surfCfg.parity ?? 0) * 100)}%`,
            'info'
          );
          return;
        }
      }

      if (!this.handlers.synthesizeNeutralLabResynatorV2) {
        throw new Error('CoreService synthesizeNeutralLabResynatorV2 boundary not wired');
      }
      const out = await this.handlers.synthesizeNeutralLabResynatorV2(surfCfg, {
        midiNote: this.preview.midiNote,
        velocity: this.preview.velocity,
        hostBpm: this.preview.hostBpm,
        sampleRate,
      });
      this.playStereoBuffer(out.left, out.right, out.sampleRate);
      const hz = out.f0Hz.toFixed(1);
      toast(
        isNeutralCompare
          ? `Preescucha Neutral (Motor): Nota ${this.preview.midiNote} (${hz} Hz) · Vel ${this.preview.velocity}`
          : `Resinator v2 (Motor): Nota ${this.preview.midiNote} (${hz} Hz) · B=${((surfCfg.inharmonicityB ?? 0) * 1000).toFixed(1)}‰ · Paridad=${Math.round((surfCfg.parity ?? 0) * 100)}%`,
        'info'
      );
    } catch (err) {
      // Sin espejo al que caer: si el motor no está disponible, se dice en voz alta.
      toast(
        `Motor Resynator v2 no disponible: ${err instanceof Error ? err.message : String(err)}`,
        'error'
      );
    }
  }
}
