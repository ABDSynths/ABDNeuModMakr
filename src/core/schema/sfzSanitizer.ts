import { clamp, clampInt } from '../dsp/DspMath.ts';
import type { SfzIntrospectionReport } from '../types.ts';
import { asFiniteNumber, finiteClamped, isRecord } from './constantsAndGuards.ts';

export function sanitizeSfzIntrospection(raw: unknown): SfzIntrospectionReport | undefined {
  if (!isRecord(raw)) return undefined;
  const cleanStrList = (val: unknown): string[] =>
    Array.isArray(val)
      ? val
          .slice(0, 256)
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim().slice(0, 256))
          .filter((s) => s.length > 0)
      : [];

  const keyswitches = Array.isArray(raw['keyswitches'])
    ? raw['keyswitches']
        .slice(0, 256)
        .filter((k): k is Record<string, unknown> => isRecord(k) && asFiniteNumber(k['note']) !== null)
        .map((k) => ({
          note: clampInt(k['note'] as number, 0, 127),
          label: typeof k['label'] === 'string' ? k['label'].trim().slice(0, 128) : '',
        }))
    : [];

  const ccMacros = Array.isArray(raw['ccMacros'])
    ? raw['ccMacros']
        .slice(0, 256)
        .filter((m): m is Record<string, unknown> => isRecord(m) && asFiniteNumber(m['cc']) !== null)
        .map((m) => {
          const initVal = asFiniteNumber(m['initialValue']);
          const label = typeof m['label'] === 'string' ? m['label'].trim().slice(0, 128) : '';
          return {
            cc: clampInt(m['cc'] as number, 0, 127),
            ...(label ? { label } : {}),
            ...(initVal !== null ? { initialValue: clamp(initVal, 0, 127) } : {}),
          };
        })
    : [];

  let swRange: SfzIntrospectionReport['swRange'];
  if (isRecord(raw['swRange'])) {
    const lo = asFiniteNumber(raw['swRange']['lokey']);
    const hi = asFiniteNumber(raw['swRange']['hikey']);
    const last = asFiniteNumber(raw['swRange']['last']);
    if (lo !== null && hi !== null) {
      swRange = {
        lokey: clampInt(lo, 0, 127),
        hikey: clampInt(hi, 0, 127),
        ...(last !== null ? { last: clampInt(last, 0, 127) } : {}),
      };
    }
  }

  const curves = Array.isArray(raw['curves'])
    ? raw['curves']
        .slice(0, 256)
        .filter((c): c is Record<string, unknown> => isRecord(c) && asFiniteNumber(c['index']) !== null && Array.isArray(c['points']))
        .map((c) => ({
          index: Math.max(0, Math.round(c['index'] as number)),
          points: (c['points'] as unknown[]).slice(0, 256).map((p) => finiteClamped(p, 0, -1, 1)),
        }))
    : undefined;

  const imagePath = typeof raw['imagePath'] === 'string' && raw['imagePath'].trim() ? raw['imagePath'].trim().slice(0, 256) : undefined;
  const imageControlsPath = typeof raw['imageControlsPath'] === 'string' && raw['imageControlsPath'].trim() ? raw['imageControlsPath'].trim().slice(0, 256) : undefined;

  return {
    includedFiles: cleanStrList(raw['includedFiles']),
    missingIncludes: cleanStrList(raw['missingIncludes']),
    keyswitches,
    ...(swRange ? { swRange } : {}),
    ccMacros,
    ...(imagePath ? { imagePath } : {}),
    ...(imageControlsPath ? { imageControlsPath } : {}),
    unknownOpcodes: cleanStrList(raw['unknownOpcodes']),
    inlineSampleCount: Math.max(0, Math.round(asFiniteNumber(raw['inlineSampleCount']) ?? 0)),
    ...(curves && curves.length > 0 ? { curves } : {}),
  };
}
