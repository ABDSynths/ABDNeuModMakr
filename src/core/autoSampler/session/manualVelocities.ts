// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — AutoSampler Manual Velocity Table Validation & Resizing
// ─────────────────────────────────────────────────────────

import type { ManualVelocityValidationResult } from './configTypes.ts';

export function validateManualVelocities(velocities: number[]): ManualVelocityValidationResult {
  const errors: string[] = [];
  const duplicateIndices: number[] = [];
  const outOfRangeIndices: number[] = [];
  const seen = new Map<number, number>();
  let unsorted = false;

  for (let i = 0; i < velocities.length; i++) {
    const raw = velocities[i];
    const v = Math.round(raw);
    if (!Number.isFinite(raw) || v < 1 || v > 127) {
      outOfRangeIndices.push(i);
    } else {
      if (seen.has(v)) {
        const firstIdx = seen.get(v)!;
        if (!duplicateIndices.includes(firstIdx)) duplicateIndices.push(firstIdx);
        duplicateIndices.push(i);
      } else {
        seen.set(v, i);
      }
    }
    if (i > 0 && v < Math.round(velocities[i - 1])) {
      unsorted = true;
    }
  }

  if (outOfRangeIndices.length > 0) {
    errors.push(
      `Valor fuera de rango MIDI (1..127) en capa(s) ${outOfRangeIndices.map((idx) => `L${idx + 1}`).join(', ')}. Nota: velocidad 0 en MIDI equivale a NoteOff.`
    );
  }
  if (duplicateIndices.length > 0) {
    errors.push(
      `Velocidades repetidas en capa(s) ${duplicateIndices.map((idx) => `L${idx + 1}`).join(', ')}. Cada capa debe tener una velocidad única.`
    );
  }

  const targetLen = Math.max(1, Math.min(8, velocities.length || 1));
  const used = new Set<number>();
  const sanitized: number[] = [];
  for (const raw of velocities) {
    let candidate = Math.max(1, Math.min(127, Math.round(Number.isFinite(raw) ? raw : 100)));
    while (used.has(candidate) && candidate < 127) candidate += 1;
    while (used.has(candidate) && candidate > 1) candidate -= 1;
    if (!used.has(candidate)) {
      used.add(candidate);
      sanitized.push(candidate);
    }
  }
  while (sanitized.length < targetLen) {
    let candidate = Math.min(127, Math.round(((sanitized.length + 1) / targetLen) * 120) + 7);
    while (used.has(candidate) && candidate > 1) candidate -= 1;
    while (used.has(candidate) && candidate < 127) candidate += 1;
    used.add(candidate);
    sanitized.push(candidate);
  }
  sanitized.sort((a, b) => a - b);

  return {
    valid: errors.length === 0,
    errors,
    ...(errors.length > 0 ? { errorMessage: errors.join(' · ') } : {}),
    duplicateIndices,
    outOfRangeIndices,
    unsorted,
    sanitized,
    sanitizedVelocities: sanitized,
  };
}

export function resizeManualVelocityList(current: number[], targetCount: number): number[] {
  const count = Math.max(1, Math.min(8, Math.round(targetCount)));
  if (count === current.length) return [...current];
  if (count < current.length) {
    return current.slice(0, count);
  }
  const next = [...current];
  const used = new Set(next.map((v) => Math.max(1, Math.min(127, Math.round(v)))));
  while (next.length < count) {
    const last = next.length > 0 ? next[next.length - 1] : 40;
    let candidate = Math.min(
      127,
      last + Math.max(8, Math.round((127 - last) / (count - next.length + 1)))
    );
    if (used.has(candidate)) {
      for (let step = 1; step <= 127; step++) {
        if (candidate + step <= 127 && !used.has(candidate + step)) {
          candidate = candidate + step;
          break;
        }
        if (candidate - step >= 1 && !used.has(candidate - step)) {
          candidate = candidate - step;
          break;
        }
      }
    }
    used.add(candidate);
    next.push(candidate);
  }
  return next;
}
