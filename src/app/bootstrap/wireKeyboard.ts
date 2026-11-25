// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — KeyboardStrip Note Press / Release Polyphonic Wiring
// ─────────────────────────────────────────────────────────

import {
  buildPolyNoteAttackOptions,
  buildPolyNoteReleaseOptions,
} from '../../core/audio/polyNoteDispatch';
import {
  resolveClassicNoteTargets,
  resolveExtendedNoteTargets,
} from '../../core/noteMapping';
import { KeyboardStrip } from '../../ui/KeyboardStrip';
import { toast } from '../../ui/notify';
import type { AppContext } from './appContext';

export function createKeyboardStrip(ctx: AppContext, mount: HTMLElement): KeyboardStrip {
  const keyboard = new KeyboardStrip(mount, {
    onNotePress: (note, velocity) => {
      if (!ctx.session) return;
      ctx.inspector.clearPlayingRow();
      const isExtended = ctx.session.processConfig.workingMode === 'extended';
      const targets = isExtended
        ? resolveExtendedNoteTargets(
            ctx.core.getExtendedRegions(),
            note,
            velocity,
            'attack',
            ctx.articulationEngine
          )
        : resolveClassicNoteTargets(ctx.session.zones, note, velocity);
      const found = ctx.session.zones.find((z) => note >= z.lowKey && note <= z.highKey);
      ctx.inspector.highlightNote(note, {
        zoneId: targets.zoneId ?? found?.id,
        layer: targets.layer,
        regionIds: targets.regionIds,
      });
      if (found && found.id !== ctx.selectedZoneId) {
        ctx.selectedZoneId = found.id;
        ctx.ribbon.setActiveZone(found.id);
        ctx.inspector.setZone(
          found,
          ctx.getActiveZoneIndex(),
          ctx.session.zones.length,
          ctx.session.zones,
          ctx.session.processConfig.workingMode,
          ctx.session.processConfig.keyMappingMode
        );
        keyboard.setActiveZone(found);
        ctx.updateSpectralView(found);
      }
      const kbMode = ctx.spectralView.getKeyboardMode();
      const globalArt = ctx.session.articulation ?? ctx.core.getArticulation();
      if (kbMode === 'original' && ctx.core.playPolyNoteOn) {
        const plays = buildPolyNoteAttackOptions({
          isExtended,
          targets,
          zone: found,
          articulation: globalArt,
          note,
          velocity,
        });
        for (const playOpts of plays) {
          void ctx.core.playPolyNoteOn(playOpts);
        }
        if (plays.length > 0) {
          ctx.spectralView.notifyPlaybackStarted();
        }
      } else {
        const targetZone =
          found ??
          (isExtended && targets.sampleName
            ? (ctx.getActiveZone() ?? ctx.session.zones[0])
            : undefined);
        if (targetZone) {
          const override =
            targets.sampleName !== undefined
              ? { sampleName: targets.sampleName, rootKey: targets.rootKey ?? targetZone.rootKey }
              : undefined;
          void ctx.core.auditionZoneComparison(targetZone.id, kbMode, note, override).catch((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            ctx.telemetryDrawer.addLog(`Audition error: ${msg}`);
            toast(msg, 'error');
          });
          ctx.spectralView.notifyPlaybackStarted();
        }
      }
    },
    onNoteRelease: (note) => {
      ctx.inspector.releaseNote(note);
      const holdDurationSec = ctx.core.releasePolyNote?.(note) ?? 0;
      if (ctx.session && ctx.session.processConfig.workingMode === 'extended') {
        const releaseTargets = resolveExtendedNoteTargets(
          ctx.core.getExtendedRegions(),
          note,
          80,
          'release',
          ctx.articulationEngine
        );
        const globalArt = ctx.session.articulation ?? ctx.core.getArticulation();
        const releasePlays = buildPolyNoteReleaseOptions({
          releaseTargets,
          articulation: globalArt,
          note,
          velocity: 80,
          holdDurationSec,
        });
        if (ctx.core.playPolyNoteOn) {
          for (const playOpts of releasePlays) {
            void ctx.core.playPolyNoteOn(playOpts);
          }
        } else if (releaseTargets.sampleName) {
          const targetZone =
            ctx.session.zones.find((z) => note >= z.lowKey && note <= z.highKey) ??
            ctx.session.zones[0];
          if (targetZone) {
            const override = {
              sampleName: releaseTargets.sampleName,
              rootKey: releaseTargets.rootKey ?? targetZone.rootKey,
            };
            void ctx.core.auditionZoneComparison(targetZone.id, 'original', note, override);
          }
        }
      }
    },
  });
  keyboard.setZones(ctx.session!.zones, ctx.selectedZoneId);
  return keyboard;
}
