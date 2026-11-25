// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — MCP Dispatcher (JSON-RPC 2.0)
// ─────────────────────────────────────────────────────────

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import type { JsonRpcRequest, JsonRpcResponse } from './types.ts';
import { buildMcpToolsList } from './mcpTools.ts';
import { buildMcpResourcesList, handleMcpResourceRead } from './mcpResources.ts';
import { loadSamplerInput } from '../intake/loadInput.ts';
import { exportPresetToTarget } from '../export/writeTargets.ts';
import { readFileToExactBuffer, resolveInputFiles, writeOutputFile } from '../intake/fsUtils.ts';
import { validateAbdbankBytes } from '../../src/core/abdbank/validator.ts';
import { buildCanonicalAbdbank } from '../../src/core/abdbank/builder.ts';
import { readAbdbankManifest } from '../../src/core/abdbank/reader.ts';
import {
  checkBridgeStatus,
  enhanceAudioViaBridge,
  separateStemsViaBridge,
  DEFAULT_BRIDGE_URL,
} from '../ai/bridgeConnector.ts';
import { FORMAT_CATALOG } from '../schema/formatCatalog.ts';
import { decodeWav, encodeWavPcm16 } from '../../src/core/dsp/WavDecoder.ts';

export async function dispatchMcpJsonRpc(req: JsonRpcRequest): Promise<JsonRpcResponse | null> {
  const reqId = req.id !== undefined ? req.id : null;
  const method = req.method;

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id: reqId,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'abdneumodmakr-mcp', version: '1.2.0' },
      },
    };
  }
  if (method === 'ping') return { jsonrpc: '2.0', id: reqId, result: {} };
  if (method === 'tools/list') return { jsonrpc: '2.0', id: reqId, result: { tools: buildMcpToolsList() } };
  if (method === 'resources/list') return { jsonrpc: '2.0', id: reqId, result: { resources: buildMcpResourcesList() } };

  if (method === 'resources/read') {
    const uri = String((req.params || {}).uri || '');
    const contents = handleMcpResourceRead(uri);
    if (contents.length === 0) {
      return { jsonrpc: '2.0', id: reqId, error: { code: -32602, message: `Resource not found: ${uri}` } };
    }
    return { jsonrpc: '2.0', id: reqId, result: { contents } };
  }

  if (method === 'tools/call') {
    const params = req.params || {};
    const name = String(params.name || '');
    const args = (params.arguments || {}) as Record<string, unknown>;
    const res = await handleToolCall(name, args);
    return { jsonrpc: '2.0', id: reqId, result: res };
  }

  return { jsonrpc: '2.0', id: reqId, error: { code: -32601, message: `Method not found: ${method}` } };
}

async function handleToolCall(name: string, a: Record<string, unknown>): Promise<{ content: Array<{ type: string; text: string }>; isError: boolean; structuredContent?: unknown }> {
  try {
    if (name === 'nmm_inspect') {
      const p = await loadSamplerInput(String(a.file || ''), typeof a.program === 'number' ? a.program : 0);
      const summary = { presetName: p.presetName, format: p.format, formatLabel: p.formatLabel, regionsCount: p.regions.length, audioBuffersCount: p.audioBuffers.size, category: p.detectedCategory, regions: a.verbose ? p.regions : undefined };
      return { content: [{ type: 'text', text: JSON.stringify(summary, null, 2) }], isError: false, structuredContent: summary };
    }
    if (name === 'nmm_convert') {
      const p = await loadSamplerInput(String(a.input || ''), 0, { autoLoop: Boolean(a.autoLoop), detectPitch: Boolean(a.detectPitch), normalize: Boolean(a.normalize), dcBlock: Boolean(a.dcBlock), trimSilence: Boolean(a.trimSilence) });
      const exp = await exportPresetToTarget(p, String(a.to || ''), { bankName: p.presetName });
      const out = String(a.out || exp.filename);
      writeOutputFile(out, exp.data);
      const res = { ok: true, outPath: out, format: exp.format, bytesWritten: exp.data.byteLength };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_bank_validate') {
      const rep = await validateAbdbankBytes(new Uint8Array(readFileToExactBuffer(String(a.file || ''))));
      return { content: [{ type: 'text', text: JSON.stringify(rep, null, 2) }], isError: !rep.ok, structuredContent: rep };
    }
    if (name === 'nmm_bank_build') {
      const paths = Array.isArray(a.samples) ? (a.samples as string[]) : [];
      const samples = paths.map((p) => {
        const dec = decodeWav(readFileToExactBuffer(p));
        return { name: basename(p).replace(/\.[^/.]+$/, ''), data: new Uint8Array(encodeWavPcm16(dec.channels, dec.sampleRate)), channels: dec.channels.length, sampleRate: dec.sampleRate };
      });
      const b = buildCanonicalAbdbank(samples, { bankName: String(a.name || 'Bank'), isDrumKit: Boolean(a.drumKit), category: a.category ? String(a.category) : undefined });
      const out = String(a.out || `${b.bankId}.abdbank`);
      writeOutputFile(out, b.zipBytes);
      const res = { ok: true, out, bankId: b.bankId, wavePoolCount: b.manifest.wavePool.length, bytes: b.zipBytes.byteLength };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_bank_extract') {
      const outDir = String(a.outDir || './extracted');
      const { manifest, entries } = await readAbdbankManifest(new Uint8Array(readFileToExactBuffer(String(a.file || ''))));
      if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
      for (const e of entries) writeOutputFile(join(outDir, e.path), e.data);
      const res = { ok: true, outDir, bankName: manifest.bankName, extractedEntries: entries.length };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_batch_convert') {
      const pattern = String(a.pattern || '');
      const to = String(a.to || '');
      const outDir = String(a.outDir || './converted');
      const files = resolveInputFiles(pattern);
      if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
      let converted = 0;
      for (const f of files) {
        try {
          const p = await loadSamplerInput(f, 0, { autoLoop: Boolean(a.autoLoop), detectPitch: Boolean(a.detectPitch) });
          const exp = await exportPresetToTarget(p, to, { bankName: p.presetName });
          writeOutputFile(join(outDir, exp.filename), exp.data);
          converted++;
        } catch {
          // Skip on individual file failure in batch
        }
      }
      const res = { ok: true, matchedFiles: files.length, convertedFiles: converted, outDir };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_list_formats') {
      let list = [...FORMAT_CATALOG];
      if (a.family) list = list.filter((f) => f.family === a.family);
      if (a.exportOnly) list = list.filter((f) => f.exportSupported);
      if (a.intakeOnly) list = list.filter((f) => f.intakeSupported);
      const res = { ok: true, count: list.length, formats: list };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_ai_status') {
      const rep = await checkBridgeStatus(String(a.url || DEFAULT_BRIDGE_URL));
      return { content: [{ type: 'text', text: JSON.stringify(rep, null, 2) }], isError: false, structuredContent: rep };
    }
    if (name === 'nmm_ai_enhance') {
      const file = String(a.inputWav || '');
      const outBytes = await enhanceAudioViaBridge(new Uint8Array(readFileSync(file)), String(a.url || DEFAULT_BRIDGE_URL), undefined, typeof a.targetSr === 'number' ? a.targetSr : 96000);
      const outPath = String(a.outWav || join(dirname(file), `${basename(file, '.wav')}_96k.wav`));
      writeFileSync(outPath, outBytes);
      const res = { ok: true, outPath, bytesWritten: outBytes.byteLength };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    if (name === 'nmm_ai_stems') {
      const file = String(a.inputWav || '');
      const outDir = String(a.outDir || join(dirname(file), `${basename(file, '.wav')}_stems`));
      const stems = await separateStemsViaBridge(new Uint8Array(readFileSync(file)), String(a.url || DEFAULT_BRIDGE_URL));
      if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
      for (const [stemName, bytes] of Object.entries(stems)) writeFileSync(join(outDir, `${stemName}.wav`), bytes);
      const res = { ok: true, outDir, stems: Object.keys(stems) };
      return { content: [{ type: 'text', text: JSON.stringify(res, null, 2) }], isError: false, structuredContent: res };
    }
    return { content: [{ type: 'text', text: `Unknown MCP tool: ${name}` }], isError: true };
  } catch (err) {
    return { content: [{ type: 'text', text: `Tool error: ${(err as Error).message || String(err)}` }], isError: true };
  }
}
