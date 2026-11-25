// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Exit Codes
// ─────────────────────────────────────────────────────────

export const EXIT_CODES = {
  SUCCESS: 0,
  GENERAL_ERROR: 1,
  INVALID_ARGUMENTS: 2,
  IO_ERROR: 3,
  UNSUPPORTED_FORMAT: 4,
  VALIDATION_FAILED: 5,
  SECURITY_ERROR: 6,
  OPERATION_FAILED: 7,
} as const;

export type ExitCodeName = keyof typeof EXIT_CODES;
export type ExitCodeValue = (typeof EXIT_CODES)[ExitCodeName];
