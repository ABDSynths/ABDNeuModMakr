// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — MCP Full Tool Suite Definitions
// ─────────────────────────────────────────────────────────

import type { McpToolDefinition } from './types.ts';

export function buildMcpToolsList(): McpToolDefinition[] {
  return [
    {
      name: 'nmm_inspect',
      description: 'Deep inspect any sampler patch, soundbank, disc image (.iso/.bin), or audio file',
      inputSchema: {
        type: 'object',
        properties: {
          file: { type: 'string', description: 'File path to inspect' },
          program: { type: 'number', description: 'Program index to inspect (multi-program containers)' },
          verbose: { type: 'boolean', description: 'Include detailed region zone map' },
        },
        required: ['file'],
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    {
      name: 'nmm_convert',
      description: 'Convert sampler patches and audio between 50+ formats, .abdbank, Resynator 1 (.model), and Resynator 2 (.nmpack)',
      inputSchema: {
        type: 'object',
        properties: {
          input: { type: 'string', description: 'Source file path' },
          to: { type: 'string', description: 'Target format ID (e.g. abdbank, sfz, dspreset, sf2, model, capsule)' },
          out: { type: 'string', description: 'Destination output file path' },
          autoLoop: { type: 'boolean', description: 'Snap zero-crossing forward loop points' },
          detectPitch: { type: 'boolean', description: 'YIN/F0 fundamental frequency detection and root key retuning' },
          normalize: { type: 'boolean', description: 'Normalize peak levels to -0.1 dBFS' },
          dcBlock: { type: 'boolean', description: 'Apply 20 Hz HPF DC-blocking filter' },
          trimSilence: { type: 'boolean', description: 'Trim leading and trailing silence' },
        },
        required: ['input', 'to'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    {
      name: 'nmm_bank_build',
      description: 'Build canonical .abdbank (Structured Rompler v1.0.0 clean-room Roland MC-303/JV compatible) from sample files',
      inputSchema: {
        type: 'object',
        properties: {
          samples: { type: 'array', items: { type: 'string' }, description: 'List of audio file paths' },
          out: { type: 'string', description: 'Destination .abdbank file path' },
          name: { type: 'string', description: 'Soundbank name (no underscores)' },
          category: { type: 'string', description: 'Category (0..9 or category name)' },
          drumKit: { type: 'boolean', description: 'Build as drum kit instead of tone patches' },
        },
        required: ['samples', 'out'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    {
      name: 'nmm_bank_validate',
      description: 'Validate .abdbank integrity and conformity against canonical v1.0.0 contract rules',
      inputSchema: {
        type: 'object',
        properties: {
          file: { type: 'string', description: 'Soundbank file path to validate' },
        },
        required: ['file'],
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    {
      name: 'nmm_bank_extract',
      description: 'Extract samples and manifest.json from a canonical .abdbank into a target folder',
      inputSchema: {
        type: 'object',
        properties: {
          file: { type: 'string', description: '.abdbank file path to extract' },
          outDir: { type: 'string', description: 'Target destination directory' },
        },
        required: ['file', 'outDir'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    {
      name: 'nmm_batch_convert',
      description: 'Execute high-throughput batch conversion of audio or presets with concurrency',
      inputSchema: {
        type: 'object',
        properties: {
          pattern: { type: 'string', description: 'Glob pattern or folder path of input files' },
          to: { type: 'string', description: 'Target format' },
          outDir: { type: 'string', description: 'Destination directory' },
          autoLoop: { type: 'boolean', description: 'Apply AutoLoop DSP conditioning' },
          detectPitch: { type: 'boolean', description: 'Apply F0 pitch detection' },
        },
        required: ['pattern', 'to', 'outDir'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    {
      name: 'nmm_list_formats',
      description: 'List supported intake, export, and audio stream formats',
      inputSchema: {
        type: 'object',
        properties: {
          family: { type: 'string', description: 'Filter by family: canonical, modern_software, classic_hardware, legacy_disk, audio_stream' },
          exportOnly: { type: 'boolean', description: 'List only export-supported formats' },
          intakeOnly: { type: 'boolean', description: 'List only intake-supported formats' },
        },
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    {
      name: 'nmm_ai_status',
      description: 'Query status of local Companion Bridge (127.0.0.1:7860), GPU/CUDA acceleration, and installed models',
      inputSchema: {
        type: 'object',
        properties: {
          url: { type: 'string', description: 'Companion Bridge endpoint URL' },
        },
      },
      annotations: { readOnlyHint: true, destructiveHint: false },
    },
    {
      name: 'nmm_ai_enhance',
      description: 'Remaster audio to 24/96k with harmonic BWE via local neural Companion Bridge',
      inputSchema: {
        type: 'object',
        properties: {
          inputWav: { type: 'string', description: 'Input WAV file path' },
          outWav: { type: 'string', description: 'Output WAV destination path' },
          targetSr: { type: 'number', description: 'Target sample rate (e.g. 96000)' },
          url: { type: 'string', description: 'Companion Bridge endpoint URL' },
        },
        required: ['inputWav'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    {
      name: 'nmm_ai_stems',
      description: 'Demix audio file into musical stems (vocals, instrumental) via HTDemucs on local GPU',
      inputSchema: {
        type: 'object',
        properties: {
          inputWav: { type: 'string', description: 'Input WAV file path' },
          outDir: { type: 'string', description: 'Destination directory for stems' },
          url: { type: 'string', description: 'Companion Bridge endpoint URL' },
        },
        required: ['inputWav'],
      },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
  ];
}
