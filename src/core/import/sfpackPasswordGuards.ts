// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack password error guards
// UI modules must not import the vendor parser module directly;
// this re-export keeps the two stable errors behind the core boundary.
// ─────────────────────────────────────────────────────────

export {
  isSfPackPasswordRequired,
  isSfPackWrongPassword,
} from './rawSamplerParsers.ts';
