// ── phase47Copilot / part04 — sanitización XSS del markdown del copilot ──

import { strict as assert } from 'node:assert';
import { renderSafeCopilotMarkdown } from '../../../vendor/@abdsynths/shared/Components/CopilotShell/copilotMarkdown.js';
import { test } from './kit.ts';

export async function runPart04(): Promise<void> {
  await test('Test 4 — Safe Copilot Markdown XSS Sanitization & Spot Chips', () => {
    // 1. Injection attempts must be inert (escaped)
    const dangerousInput = `
      # Title
      <script>evil()</script>
      <img src=x onerror=alert(1)>
      [Click here](javascript:alert(1))
      Plain text
    `;
    const renderedSafe = renderSafeCopilotMarkdown(dangerousInput);

    assert.ok(!renderedSafe.includes('<script>'), 'Must not contain raw script tag');
    assert.ok(!renderedSafe.includes('<img'), 'Must not allow raw img tag');
    assert.ok(!renderedSafe.includes('href="javascript:'), 'Must not allow javascript: URIs');
    assert.ok(renderedSafe.includes('&lt;img src=x onerror=alert(1)&gt;'), 'HTML tags must be escaped inertly');

    // 2. Spot chips [[target:id|Label]] must produce safe button chips
    const chipInput = 'Revisa el [[target:process-param-set|Parameter Set]] antes de continuar.';
    const renderedChip = renderSafeCopilotMarkdown(chipInput);

    assert.ok(
      renderedChip.includes('data-spot-target="process-param-set"'),
      'Must contain data-spot-target="process-param-set"'
    );
    assert.ok(
      renderedChip.includes('Parameter Set'),
      'Must contain label text Parameter Set'
    );
    assert.ok(
      renderedChip.includes('abd-copilot-spot-chip'),
      'Must have class abd-copilot-spot-chip'
    );
  });
}
