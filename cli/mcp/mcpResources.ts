// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — MCP Server Resources
// ─────────────────────────────────────────────────────────

import type { McpResourceDefinition, McpResourceContent } from './types.ts';
import { COMMAND_REGISTRY } from '../schema/commandRegistry.ts';
import { FORMAT_CATALOG } from '../schema/formatCatalog.ts';

export function buildMcpResourcesList(): McpResourceDefinition[] {
  return [
    {
      uri: 'nmm://schema',
      name: 'ABDNeuModMakr CLI Declarative Schema',
      description: 'Full JSON schema of commands, options, exit codes, and format catalog',
      mimeType: 'application/json',
    },
    {
      uri: 'nmm://formats',
      name: 'ABDNeuModMakr Format Matrix',
      description: 'Catalog of 50+ supported sampler intake and export formats',
      mimeType: 'application/json',
    },
    {
      uri: 'nmm://contract/abdbank',
      name: 'Canonical .abdbank v1.0.0 Contract',
      description: 'Specification and validation rules for Roland MC-303 / JV clean-room banks',
      mimeType: 'text/markdown',
    },
  ];
}

export function handleMcpResourceRead(uri: string): McpResourceContent[] {
  if (uri === 'nmm://schema') {
    const data = JSON.stringify({ commands: COMMAND_REGISTRY, formats: FORMAT_CATALOG }, null, 2);
    return [{ uri, mimeType: 'application/json', text: data }];
  }
  if (uri === 'nmm://formats') {
    return [{ uri, mimeType: 'application/json', text: JSON.stringify(FORMAT_CATALOG, null, 2) }];
  }
  if (uri === 'nmm://contract/abdbank') {
    const md = `# Canonical .abdbank Contract (v1.0.0)

1. Uncompressed ZIP container with method 0 (ZIP_STORED) for zero-CPU streaming.
2. manifest.json MUST be the very first ZIP entry (entries[0]).
3. manifest.json is serialized compact without linebreaks.
4. "id" must be the first key in each wavePool entry.
5. "bankName" must never contain underscores (_).
6. "bankId" must be lower snake_case.
7. Identical sample audio is deduplicated using fast FNV-1a hashing.
`;
    return [{ uri, mimeType: 'text/markdown', text: md }];
  }
  return [];
}
