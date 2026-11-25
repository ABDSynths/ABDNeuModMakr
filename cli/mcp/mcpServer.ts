// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Native MCP Server Loop (stdio)
// ─────────────────────────────────────────────────────────

import { createInterface } from 'node:readline';
import { dispatchMcpJsonRpc } from './mcpDispatcher.ts';
import type { JsonRpcRequest } from './types.ts';

export async function runMcpStdioLoop(): Promise<number> {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let req: JsonRpcRequest;
    try {
      req = JSON.parse(trimmed) as JsonRpcRequest;
    } catch (err) {
      const errResp = {
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: `Parse error: ${(err as Error).message || String(err)}` },
      };
      process.stdout.write(JSON.stringify(errResp) + '\n');
      continue;
    }

    // JSON-RPC 2.0 notifications (without id) do not expect a response
    if (req.id === undefined) {
      continue;
    }

    try {
      const resp = await dispatchMcpJsonRpc(req);
      if (resp) {
        process.stdout.write(JSON.stringify(resp) + '\n');
      }
    } catch (dispatchErr) {
      const errResp = {
        jsonrpc: '2.0',
        id: req.id,
        error: { code: -32603, message: `Internal error: ${(dispatchErr as Error).message || String(dispatchErr)}` },
      };
      process.stdout.write(JSON.stringify(errResp) + '\n');
    }
  }

  return 0;
}
