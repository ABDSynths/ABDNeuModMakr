# ABDNeuModMakr CLI Reference (`nmm`)

The **ABDNeuModMakr CLI** (`nmm` / `abdneumodmakr`) is a high-speed, universal sampler and audio format converter supporting over 50 intake formats, 18+ export targets, DSP audio conditioning (AutoLoop, F0 pitch detection, peak normalization, DC-blocking), and canonical `.abdbank` (v1.0.0 clean-room Roland MC-303 / JV compatibility) creation and validation.

---

## Invocation & Launchers

The CLI can be invoked in multiple convenient ways:

1. **Windows Batch Wrapper** (Fastest local invocation):
   ```cmd
   .\nmm.bat --help
   .\nmm.bat formats
   ```
2. **NPM Executable Script**:
   ```bash
   npm run cli -- --help
   npm run cli -- formats
   ```
3. **Direct Node Launcher** (`bin/nmm.mjs`):
   ```bash
   node ./bin/nmm.mjs --help
   ```

When bundled (`dist-cli/nmm.bundle.mjs`), execution runs directly on V8/Node.js with **sub-50ms cold start times**, without any runtime transpilation overhead.

---

## Compilation & `build.bat` Integration

The CLI bundle is integrated into standard project builds:
- Running `build.bat` compiles both the web client (`dist/`) and the standalone CLI bundle (`dist-cli/nmm.bundle.mjs`):
  ```cmd
  .\build.bat
  ```
- Or run CLI compilation standalone:
  ```bash
  npm run build:cli
  ```

---

## Quick Start

```bash
# Display help and supported commands
nmm --help

# List all 50+ supported formats
nmm formats

# Inspect any sampler patch, soundbank, or audio file
nmm inspect preset.sfz --verbose

# Convert patch to .abdbank with AutoLoop and F0 pitch detection
nmm convert preset.sfz --to abdbank --out ./preset.abdbank --auto-loop --detect-pitch

# Build canonical soundbank from raw WAV samples
nmm bank build ./samples/*.wav --out factory.abdbank --category 7

# Validate .abdbank integrity against standard contract
nmm bank validate factory.abdbank

# Extract samples and manifest from a soundbank
nmm bank extract factory.abdbank --out ./extracted/

# Batch convert a folder of instruments with concurrency
nmm batch "./library/**/*.nki" --to dspreset --out-dir ./converted/
```

---

## Global Options

- `--help, -h`: Show command or program help.
- `--version, -V`: Show CLI version (`1.2.0`).
- `--json, -j`: Output structured JSON for automation and tooling.
- `--schema`: Dump declarative command and format schema as JSON.

---

## Commands

### `nmm inspect`

Deep inspects any sampler container, disk image, soundbank, or audio file.

```bash
nmm inspect <file> [options]
```

Options:
- `-j, --json`: Emit machine-readable JSON.
- `-v, --verbose`: Display detailed region and zone mapping table.
- `-p, --program`: Program index to inspect for multi-program containers.

Examples:
```bash
nmm inspect vintage.iso
nmm inspect piano.sfz --json
nmm inspect factory.abdbank --verbose
```

---

### `nmm convert`

Universal cross-format converter between 50+ formats with DSP conditioning.

```bash
nmm convert <input> --to <format> [options]
```

Options:
- `-t, --to <format>` (required): Target format ID (e.g. `abdbank`, `sfz`, `dspreset`, `sf2`, `nki`, `vstpreset`, `multisample`, `mpc_xpm`, `ableton_adv`, `exs24`, `wav-chain`).
- `-o, --out <path>`: Destination file or output directory.
- `-p, --program <index>`: Program index to extract from multi-program inputs.
- `--auto-loop`: Snap zero-crossing forward loop points.
- `--auto-slice <slices>`: Slice mode grid (e.g. 16) or transient onset markers.
- `--detect-pitch`: YIN / MPM F0 pitch detection and root note retuning.
- `--trim-silence`: Trim silence below -60 dBFS.
- `--dc-block`: 20 Hz HPF DC-blocking filter.
- `--normalize`: Normalize peaks to -0.1 dBFS.
- `--author <name>`: Author metadata for target soundbank.
- `--bank-name <name>`: Clean bank name (underscores replaced with spaces).
- `-q, --quiet`: Suppress progress output.

Examples:
```bash
nmm convert patch.sfz --to abdbank --out ./patch.abdbank
nmm convert vintage.nki --to dspreset --auto-loop --detect-pitch
nmm convert drumloop.wav --to wav-chain --auto-slice 16
```

---

### `nmm bank`

Manage canonical `.abdbank` (`abd_structured_rompler` v1.0.0) packages.

```bash
nmm bank <build|validate|inspect|extract> [options]
```

Subcommands:
- `build <inputs...> --out <file.abdbank>`: Deduplicate and package samples into `.abdbank`.
- `validate <file.abdbank>`: Perform byte-level structural verification against contract.
- `inspect <file.abdbank>`: Display tones, drum kits, categories, and sample pool.
- `extract <file.abdbank> --out <dir>`: Extract all samples and `manifest.json`.

Options:
- `-o, --out <path>`: Output archive or extraction directory.
- `-n, --name <name>`: Soundbank name (must never contain underscores).
- `--id <id>`: Bank ID in lower `snake_case`.
- `--author <author>`: Author identifier (default: `ABDSynths`).
- `--drum-kit`: Format bank as drum kit patch instead of tones.
- `--drum-map <mode>`: Drum map profile (`roland_gs_mc`, `gm_standard`, `yamaha_xg_xs`).
- `-c, --category <id|name>`: Hartmann Neuron category (0..9).
- `-j, --json`: Emit JSON output.

Examples:
```bash
nmm bank build ./samples/*.wav --out synth_leads.abdbank --category 7
nmm bank build ./drums/*.wav --out 909_kit.abdbank --drum-kit --drum-map roland_gs_mc
nmm bank validate factory.abdbank
nmm bank inspect factory.abdbank --json
nmm bank extract factory.abdbank --out ./extracted/
```

---

### `nmm batch`

High-throughput batch conversion with progress tracking and failure isolation.

```bash
nmm batch <pattern> --to <format> --out-dir <dir> [options]
```

Options:
- `-t, --to <format>` (required): Target format.
- `-o, --out-dir <dir>` (required): Output directory.
- `--concurrency <N>`: Worker concurrency (default: CPU cores - 1).
- `--stop-on-error`: Halt batch on first error.
- `--auto-loop`: Apply AutoLoop conditioning.
- `--detect-pitch`: Apply F0 pitch retuning.
- `--normalize`: Normalize audio levels.
- `-j, --json`: Emit final summary report as JSON.

Examples:
```bash
nmm batch "./sfz_library/**/*.sfz" --to abdbank --out-dir ./abdbanks/
nmm batch ./raw_wavs/ --to dspreset --out-dir ./dsp_presets/ --auto-loop
```

---

### `nmm formats`

Lists all supported sampler intake, export, and stream audio formats.

```bash
nmm formats [options]
```

Options:
- `--intake`: List only intake-supported formats.
- `--export`: List only export-supported formats.
- `--family <family>`: Filter by family (`canonical`, `modern_software`, `classic_hardware`, `legacy_disk`, `audio_stream`).
- `-j, --json`: Emit format catalog as JSON.

Examples:
```bash
nmm formats
nmm formats --export
nmm formats --family classic_hardware
```

---

### `nmm ai`

Interacts with the local Companion Bridge (`http://127.0.0.1:7860`) for neural acceleration: HTDemucs stem demixing, Master Wave 24/96k sinc upscaling, harmonic BWE expansion, and local hardware status reporting.

```bash
nmm ai <status|enhance|stems> [file] [options]
```

Subcommands:
- `status`: Check local bridge connection, GPU/CUDA acceleration, Python runtime, VRAM usage, and active models.
- `enhance <input.wav>`: Enhance and remaster audio to 24/96k with harmonic BWE and loop outpainting.
- `stems <input.wav>`: Demix musical audio into stems (`vocals.wav`, `instrumental.wav`) via HTDemucs.

Options:
- `-u, --url <url>`: Companion Bridge endpoint URL (default: `http://127.0.0.1:7860`).
- `--token <token>`: Explicit security token override (reads from `bridge/.bridge_token` by default).
- `-o, --out <path>`: Destination audio file or output folder.
- `--target-sr <rate>`: Target sample rate for enhancement (default: `96000`).
- `-j, --json`: Emit machine-readable JSON output.

Examples:
```bash
# Query local GPU and AI engine status
nmm ai status

# Output status as JSON
nmm ai status --json

# Remaster sample to 24/96 kHz master wave
nmm ai enhance lead_dry.wav --out lead_96k.wav

# Separate stems using HTDemucs
nmm ai stems full_mix.wav --out ./stems_out/
```

> **Note on Local AI:** The Companion Bridge is 100% optional. All sampler format conversions, DSP conditioning (zero-crossing AutoLoop, YIN pitch detection, DC-blocking), and Resynator 1/2 synthesizers execute natively in pure TypeScript on Node.js without requiring Python, PyTorch, or GPU.

---

### `nmm mcp`

Launches the native **Model Context Protocol (MCP)** server over `stdio` using JSON-RPC 2.0 (protocol version `2024-11-05`). Allows external AI agents (Cursor, Claude Desktop, Antigravity, Copilot, VS Code) to directly discover tools and perform sampler conversion, bank validation, and DSP conditioning headlessly without extra toolchains.

```bash
# Launch MCP server mode
nmm mcp
# or using flag:
nmm --mcp
```

#### MCP Tools Exposed:
* `nmm_inspect`: Deep inspect any sampler bank, disc image, or audio file.
* `nmm_convert`: Universal conversion between 50+ formats, `.abdbank`, Resynator 1 (`model`), and Resynator 2 (`capsule`).
* `nmm_bank_build`: Build canonical `.abdbank` from audio files.
* `nmm_bank_validate`: Validate `.abdbank` contract integrity.
* `nmm_batch_convert`: High-throughput concurrent conversion.
* `nmm_list_formats`: List supported formats (intake/export/families).
* `nmm_ai_status`: Query local companion bridge GPU/VRAM/model status.

#### MCP Resources Exposed:
* `nmm://schema`: Declarative JSON schema of all CLI commands and formats.
* `nmm://contract/abdbank`: Full canonical `.abdbank` v1.0.0 specification rules.
* `nmm://formats`: Complete 50+ format matrix with export/intake flags.

#### Example Claude / Cursor Configuration (`mcpServers`):
```json
{
  "mcpServers": {
    "abdneumodmakr": {
      "command": "node",
      "args": ["D:/desarrollos/ABDSynths/ABDNeuModMakr/dist-cli/nmm.bundle.mjs", "--mcp"]
    }
  }
}
```

---

## Resynator 1 & Resynator 2 Conversions

ABDNeuModMakr CLI provides native bidirectional conversion between modern sampler formats, canonical `.abdbank`, and both generations of Hartmann Neuron sound models:

1. **Resynator 1 (`model` / `.model.zip` / `.model`)**:
   - Classic Hartmann Neuron model container containing `MName`, `map.script`, `%06d.scape` (`csAN`), and `%06d.sphere` (`psAN`) 3D binary meshes.
   - Fully compatible with original Hartmann Neuron hardware synthesizers and classic VSTi plugins.
   - Intake and export:
     ```bash
     # Convert any sound or bank to Resynator 1 classic model
     nmm convert vintage.sfz --to model -o vintage.model.zip

     # Inspect classic Hartmann model
     nmm inspect vintage.model.zip --verbose

     # Convert Resynator 1 model to .abdbank
     nmm convert vintage.model.zip --to abdbank -o vintage.abdbank
     ```

2. **Resynator 2 (`capsule` / `.nmpack`)**:
   - Modern Axionik 5-Layer Time Capsule format (`.nmpack`).
   - Contains Float32 neural spectral parameters, 24-Bark auditory formants, DDSP residual frame synthesis, and Unified Spectral Surfaces.
   - Intake and export:
     ```bash
     # Convert classic Hartmann model or WAV into Resynator 2 Time Capsule
     nmm convert vintage.model.zip --to capsule -o vintage.nmpack

     # Convert Resynator 2 Time Capsule to SFZ, DecentSampler, or .abdbank
     nmm convert vintage.nmpack --to sfz -o vintage.sfz.zip
     nmm convert vintage.nmpack --to abdbank -o vintage.abdbank
     ```

---

## Canonical `.abdbank` Contract Rules

1. **Uncompressed ZIP**: Formatted as PKZIP container with method 0 (`ZIP_STORED`) for zero-CPU streaming access in C++ and DSP engines.
2. **First Entry**: `manifest.json` **must** be the very first entry (`entries[0]`).
3. **Compact Serialization**: `manifest.json` is serialized without linebreaks (`JSON.stringify(manifest)`), enabling native C++ literal scanners.
4. **Key Ordering**: `id` must be the first key in each `wavePool` descriptor (`{"id": "w_0000", ...}`).
5. **No Underscores in Bank Name**: `bankName` must never contain underscores (`_`); words must be space-delimited.
6. **Snake Case Bank ID**: `bankId` must be strictly lower alphanumeric `snake_case`.
7. **Deduplication**: Identical sample data is deduplicated using fast FNV-1a hashing so multiple regions share a single wave pool item.

---

## Exit Codes

- `0` (`SUCCESS`): Command executed successfully.
- `1` (`GENERAL_ERROR`): Unhandled exception or batch errors.
- `2` (`INVALID_ARGUMENTS`): Missing required arguments or unknown command.
- `3` (`IO_ERROR`): Input file or directory not found or unreadable.
- `4` (`UNSUPPORTED_FORMAT`): Specified format is unsupported for requested operation.
- `5` (`VALIDATION_FAILED`): Target file violates canonical `.abdbank` contract rules.
- `6` (`SECURITY_ERROR`): Zip-slip or path traversal security violation detected.
