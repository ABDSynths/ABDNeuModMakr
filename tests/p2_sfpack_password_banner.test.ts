// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — SFPack password failures must stay visible inline
// The toast disappears; the universal modal keeps the failure in its
// inspection banner until another selection/reset clears it.
// ─────────────────────────────────────────────────────────

import assert from 'node:assert/strict';
import { applySfPackPasswordFailure } from '../src/ui/import/universal/inspectionState.ts';
import { sfPackPasswordFailureMessage } from '../src/core/import/sfpackPasswordFailure.ts';

type Host = Parameters<typeof applySfPackPasswordFailure>[0];

function fakeHost(): { host: Host; renders: () => number } {
  let renders = 0;
  const host = {
    isInspecting: true,
    inspectionError: null as string | null,
    render: () => {
      renders++;
    },
  } as unknown as Host;
  return { host, renders: () => renders };
}

// 1. Cancel: leaves the banner, clears the spinner and repaints the modal.
const cancelled = fakeHost();
applySfPackPasswordFailure(cancelled.host, 'cancelled', false);
assert.equal(cancelled.host.isInspecting, false);
assert.equal(
  cancelled.host.inspectionError,
  sfPackPasswordFailureMessage('cancelled', false)
);
assert.match(cancelled.host.inspectionError ?? '', /cancel/i);
assert.equal(cancelled.renders(), 1, 'the banner is painted immediately');

// 2. Persistence: further renders keep showing the same error.
cancelled.host.render();
cancelled.host.render();
assert.equal(
  cancelled.host.inspectionError,
  sfPackPasswordFailureMessage('cancelled', false)
);
assert.equal(cancelled.renders(), 3);

// 3. Exhausted attempts use their own message, in the active language.
const exhausted = fakeHost();
applySfPackPasswordFailure(exhausted.host, 'attempts-exhausted', true);
assert.equal(exhausted.host.isInspecting, false);
assert.equal(
  exhausted.host.inspectionError,
  sfPackPasswordFailureMessage('attempts-exhausted', true)
);
assert.match(exhausted.host.inspectionError ?? '', /intentos/i);

// 4. A later failure replaces the previous banner instead of stacking.
const retried = fakeHost();
applySfPackPasswordFailure(retried.host, 'cancelled', true);
applySfPackPasswordFailure(retried.host, 'attempts-exhausted', true);
assert.equal(
  retried.host.inspectionError,
  sfPackPasswordFailureMessage('attempts-exhausted', true)
);

// 5. The two reasons and both locales are distinct, user-facing texts.
assert.notEqual(
  sfPackPasswordFailureMessage('cancelled', true),
  sfPackPasswordFailureMessage('cancelled', false)
);
assert.notEqual(
  sfPackPasswordFailureMessage('cancelled', false),
  sfPackPasswordFailureMessage('attempts-exhausted', false)
);

console.log('=== ALL SFPACK PASSWORD BANNER CHECKS PASSED ===');
