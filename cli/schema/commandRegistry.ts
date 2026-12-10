// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Command Registry & Declarative Metadata
// ─────────────────────────────────────────────────────────

export interface CommandOptionSpec {
  name: string;
  alias?: string;
  type: 'string' | 'boolean' | 'number';
  description: string;
  defaultValue?: string | boolean | number;
  required?: boolean;
}

export interface CommandSpec {
  name: string;
  summary: string;
  usage: string;
  options: CommandOptionSpec[];
  subcommands?: string[];
  examples: string[];
}

export const COMMAND_REGISTRY: readonly CommandSpec[] = [
  {
    name: 'inspect',
    summary: 'Deep inspect any sampler patch, disk image, container, or audio file',
    usage: 'nmm inspect <file> [options]',
    options: [
      { name: 'json', alias: 'j', type: 'boolean', description: 'Emit machine-readable JSON output' },
      { name: 'verbose', alias: 'v', type: 'boolean', description: 'Display extensive region and sample tables' },
      { name: 'program', alias: 'p', type: 'number', description: 'Program index to inspect (multi-program containers)' },
      { name: 'password', type: 'string', description: 'Password for an encrypted .sfpack archive' },
      { name: 'password-file', type: 'string', description: 'Read the .sfpack password from a UTF-8 file' },
    ],
    examples: [
      'nmm inspect vintage.iso',
      'nmm inspect piano.sfz --json',
      'nmm inspect factory.abdbank --verbose',
    ],
  },
  {
    name: 'convert',
    summary: 'Convert sampler patches and audio between 50+ formats with DSP conditioning',
    usage: 'nmm convert <input> --to <format> [options]',
    options: [
      { name: 'to', alias: 't', type: 'string', required: true, description: 'Target format (e.g. abdbank, sfz, dspreset, sf2, wav-chain)' },
      { name: 'out', alias: 'o', type: 'string', description: 'Output destination file or directory' },
      { name: 'program', alias: 'p', type: 'number', description: 'Program index to extract from multi-program inputs' },
      { name: 'password', type: 'string', description: 'Password for an encrypted .sfpack archive' },
      { name: 'password-file', type: 'string', description: 'Read the .sfpack password from a UTF-8 file' },
      { name: 'auto-loop', type: 'boolean', description: 'Perform intelligent zero-crossing forward loop detection' },
      { name: 'auto-slice', type: 'string', description: 'Slice mode: grid (e.g. 16) or transient onset detection' },
      { name: 'detect-pitch', type: 'boolean', description: 'YIN/F0 fundamental frequency detection and root key retuning' },
      { name: 'trim-silence', type: 'boolean', description: 'Trim leading and trailing silence' },
      { name: 'dc-block', type: 'boolean', description: 'Apply 20 Hz HPF DC-blocking filter' },
      { name: 'normalize', type: 'boolean', description: 'Normalize peaks to -0.1 dBFS' },
      { name: 'author', type: 'string', description: 'Author metadata for target preset or bank' },
      { name: 'bank-name', type: 'string', description: 'Clean soundbank name (no underscores)' },
      { name: 'quiet', alias: 'q', type: 'boolean', description: 'Suppress non-essential progress output' },
    ],
    examples: [
      'nmm convert patch.sfz --to abdbank --out ./patch.abdbank',
      'nmm convert vintage.nki --to dspreset --auto-loop --detect-pitch',
      'nmm convert drumloop.wav --to wav-chain --auto-slice 16',
    ],
  },
  {
    name: 'bank',
    summary: 'Manage canonical .abdbank (ABD Structured Rompler v1.0.0) packages',
    usage: 'nmm bank <build|validate|inspect|extract> <file> [options]',
    subcommands: ['build', 'validate', 'inspect', 'extract'],
    options: [
      { name: 'out', alias: 'o', type: 'string', description: 'Output archive path for build, or destination dir for extract' },
      { name: 'name', alias: 'n', type: 'string', description: 'Soundbank name (no underscores)' },
      { name: 'id', type: 'string', description: 'Bank ID (lower snake_case alphanumeric)' },
      { name: 'author', type: 'string', description: 'Author identifier (default: ABDSynths)' },
      { name: 'drum-kit', type: 'boolean', description: 'Format bank as drum kit patch instead of tone patches' },
      { name: 'drum-map', type: 'string', description: 'Drum mapping profile (roland_gs_mc, gm_standard, yamaha_xg_xs)' },
      { name: 'category', alias: 'c', type: 'string', description: 'Hartmann Neuron category (0..9 or category name)' },
      { name: 'json', alias: 'j', type: 'boolean', description: 'Emit JSON output' },
    ],
    examples: [
      'nmm bank build ./samples/*.wav --out synth_leads.abdbank --category 7',
      'nmm bank build ./drums/*.wav --out 909_kit.abdbank --drum-kit --drum-map roland_gs_mc',
      'nmm bank validate factory.abdbank',
      'nmm bank inspect factory.abdbank --json',
      'nmm bank extract factory.abdbank --out ./extracted/',
    ],
  },
  {
    name: 'batch',
    summary: 'High-throughput batch conversion with progress tracking and failure isolation',
    usage: 'nmm batch <glob-or-dir> --to <format> --out-dir <dir> [options]',
    options: [
      { name: 'to', alias: 't', type: 'string', required: true, description: 'Target format' },
      { name: 'out-dir', alias: 'o', type: 'string', required: true, description: 'Output destination directory' },
      { name: 'concurrency', type: 'number', description: 'Max parallel conversions (default: CPU cores - 1)' },
      { name: 'stop-on-error', type: 'boolean', description: 'Halt batch on first failure (default: continue)' },
      { name: 'auto-loop', type: 'boolean', description: 'Apply AutoLoop DSP conditioning' },
      { name: 'detect-pitch', type: 'boolean', description: 'Apply F0 pitch detection' },
      { name: 'normalize', type: 'boolean', description: 'Normalize peak levels' },
      { name: 'json', alias: 'j', type: 'boolean', description: 'Emit final report as JSON' },
    ],
    examples: [
      'nmm batch "./sfz_library/**/*.sfz" --to abdbank --out-dir ./abdbanks/',
      'nmm batch ./raw_wavs/ --to dspreset --out-dir ./dsp_presets/ --auto-loop',
    ],
  },
  {
    name: 'formats',
    summary: 'List all supported sampler intake, export and stream audio formats',
    usage: 'nmm formats [filter] [options]',
    options: [
      { name: 'intake', type: 'boolean', description: 'List only formats supported for intake' },
      { name: 'export', type: 'boolean', description: 'List only formats supported for export' },
      { name: 'family', type: 'string', description: 'Filter by family: canonical, modern_software, classic_hardware, legacy_disk, audio_stream' },
      { name: 'json', alias: 'j', type: 'boolean', description: 'Emit catalog as JSON' },
    ],
    examples: [
      'nmm formats',
      'nmm formats --export',
      'nmm formats --family classic_hardware',
    ],
  },
  {
    name: 'ai',
    summary: 'Interact with local Companion Bridge neural accelerators (HTDemucs, DeepFilterNet3, Master Wave)',
    usage: 'nmm ai <status|enhance|stems> [file] [options]',
    subcommands: ['status', 'enhance', 'stems'],
    options: [
      { name: 'url', alias: 'u', type: 'string', description: 'Companion Bridge endpoint (default: http://127.0.0.1:7860)' },
      { name: 'token', type: 'string', description: 'Authentication token override' },
      { name: 'out', alias: 'o', type: 'string', description: 'Destination file or output directory' },
      { name: 'target-sr', type: 'number', description: 'Target sample rate for enhance (e.g. 96000 or 48000)' },
      { name: 'json', alias: 'j', type: 'boolean', description: 'Emit machine-readable JSON output' },
    ],
    examples: [
      'nmm ai status',
      'nmm ai enhance vocal_dry.wav --out vocal_96k.wav',
      'nmm ai stems full_mix.wav --out ./stems/',
    ],
  },
  {
    name: 'mcp',
    summary: 'Launch native Model Context Protocol (MCP) server over stdio for AI agents',
    usage: 'nmm mcp [options] or nmm --mcp',
    options: [],
    examples: [
      'nmm mcp',
      'nmm --mcp',
    ],
  },
] as const;

export function findCommandSpec(name: string): CommandSpec | undefined {
  return COMMAND_REGISTRY.find((c) => c.name === name.toLowerCase());
}
