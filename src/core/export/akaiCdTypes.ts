// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Akai S1000/S2000 CD image writer: inputs
// ─────────────────────────────────────────────────────────
// El formato de disco Akai está descrito en fuentes MIT (akai-disk-tools y
// AKAI-CD-ISO-MAKER, resumidas en DOCS/AKAI_CD_WRITER.md). Este módulo solo
// declara lo que el writer acepta; no conoce el lector.

export type AkaiCdTarget = 's1000' | 's2000' | 's3000';

/** Loop en palabras (muestras mono de 16 bits), fin inclusive. */
export interface AkaiCdLoop {
  /** Última palabra del loop. */
  end: number;
  /** Longitud del loop en palabras. */
  length: number;
}

export interface AkaiCdSampleInput {
  name: string;
  /** PCM mono 16 bits little-endian. */
  pcm16: Int16Array;
  /** 22050 o 44100 (única tasa base del S1000); 44100 por defecto. */
  sampleRate?: 22050 | 44100;
  rootNote?: number;
  loop?: AkaiCdLoop;
  /** 0 loop in release, 1 hasta release, 2 sin loop, 3 play-to-end. */
  loopMode?: number;
  /** Índice de la muestra pareja; 0xFFFF (por defecto) = sin pareja. */
  stereoPartner?: number;
  /** Desplazamiento de pitch en 1/256 de semitono (campo `0x14`). */
  pitchOffset256?: number;
}

export interface AkaiCdEnvelope {
  attack: number;
  decay: number;
  sustain: number;
  release: number;
}

export interface AkaiCdZoneInput {
  sample: string;
  lowVelocity?: number;
  highVelocity?: number;
  tuneCents?: number;
  tuneSemitones?: number;
  loudness?: number;
  filter?: number;
  pan?: number;
  /** 0 como la muestra, 1 hasta release, 2 sin loop, 3 play-to-end. */
  playback?: number;
  crossfade?: number;
}

export interface AkaiCdKeygroupInput {
  lowKey?: number;
  highKey?: number;
  tuneCents?: number;
  tuneSemitones?: number;
  filter?: number;
  ampEnvelope?: Partial<AkaiCdEnvelope>;
  filterEnvelope?: Partial<AkaiCdEnvelope>;
  /** 1..4 zonas de velocidad; el resto de las cuatro se rellena vacía. */
  zones: readonly AkaiCdZoneInput[];
}

export interface AkaiCdProgramInput {
  name: string;
  midiProgram?: number;
  polyphony?: number;
  lowKey?: number;
  highKey?: number;
  /** Loudness 0..99 (`0x19`). */
  volume?: number;
  bendToPitch?: number;
  keygroups: readonly AkaiCdKeygroupInput[];
}

export interface AkaiCdImageOptions {
  volumeName: string;
  programs: readonly AkaiCdProgramInput[];
  samples: readonly AkaiCdSampleInput[];
  /**
   * Clusters de la partición única. Por defecto 0x1E00 (60 MB, el CD Akai
   * completo); solo baja en tests o imágenes parciales.
   */
  partitionBlocks?: number;
  target?: AkaiCdTarget;
  /**
   * El modo S3000 sale de notas públicas, sin disco de referencia: exige
   * pedirlo explícitamente y no está validado en hardware.
   */
  experimentalS3000?: boolean;
  /** Tag por disco escrito en cada entrada de directorio. */
  discTag?: number;
}
