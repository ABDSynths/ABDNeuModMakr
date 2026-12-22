// ─────────────────────────────────────────────────────────
// ABDNeuModMakr CLI — Universal Sampler & Audio Format Catalog
// ─────────────────────────────────────────────────────────

export interface SamplerFormatEntry {
  id: string;
  name: string;
  family: 'canonical' | 'modern_software' | 'classic_hardware' | 'legacy_disk' | 'audio_stream' | 'container';
  extensions: string[];
  intakeSupported: boolean;
  exportSupported: boolean;
  notes: string;
}

export const FORMAT_CATALOG: readonly SamplerFormatEntry[] = [
  // Canonical & Native
  { id: 'abdbank', name: 'ABD Structured Rompler', family: 'canonical', extensions: ['.abdbank'], intakeSupported: true, exportSupported: true, notes: 'Target: Roland MC-303 / JV Clean-Room' },
  { id: 'capsule', name: 'Neuron 5-Layer Time Capsule', family: 'container', extensions: ['.nmpack', '.zip'], intakeSupported: true, exportSupported: true, notes: 'Lossless multi-layer archival format' },
  { id: 'model', name: 'Hartmann Neuron Classic Model', family: 'canonical', extensions: ['.bin', '.sphere', '.scape'], intakeSupported: true, exportSupported: true, notes: 'Sphere / Scape neural models' },

  // Modern Software Samplers
  { id: 'sfz', name: 'SFZ Format 2.0', family: 'modern_software', extensions: ['.sfz'], intakeSupported: true, exportSupported: true, notes: 'Open standard text specification' },
  { id: 'dspreset', name: 'Decent Sampler', family: 'modern_software', extensions: ['.dspreset'], intakeSupported: true, exportSupported: true, notes: 'Decent Samples open XML specification' },
  { id: 'sf2', name: 'SoundFont 2.04', family: 'modern_software', extensions: ['.sf2', '.sfark'], intakeSupported: true, exportSupported: true, notes: 'E-mu / Creative standard soundfont' },
  { id: 'sfark', name: 'sfArk Compressed SoundFont', family: 'modern_software', extensions: ['.sfark'], intakeSupported: true, exportSupported: false, notes: 'sfArk compressed SoundFont v2' },
  { id: 'sfpack', name: 'SFPack Compressed SoundFont', family: 'modern_software', extensions: ['.sfpack'], intakeSupported: true, exportSupported: false, notes: 'Megota SFPack, native TypeScript decoder' },
  { id: 'nki', name: 'NI Kontakt Monolith / Program', family: 'modern_software', extensions: ['.nki', '.nkm'], intakeSupported: true, exportSupported: true, notes: 'Kontakt unencrypted & structured' },
  { id: 'vstpreset', name: 'Steinberg HALion Preset', family: 'modern_software', extensions: ['.vstpreset'], intakeSupported: true, exportSupported: true, notes: 'VST3 chunk container' },
  { id: 'multisample', name: 'Bitwig Studio Multisample', family: 'modern_software', extensions: ['.multisample'], intakeSupported: true, exportSupported: true, notes: 'Bitwig multisample XML package' },
  { id: 'ableton_adv', name: 'Ableton Sampler / Simpler', family: 'modern_software', extensions: ['.adv', '.adg'], intakeSupported: true, exportSupported: true, notes: 'Ableton Live preset' },
  { id: 'exs24', name: 'Apple Logic EXS24 / Sampler', family: 'modern_software', extensions: ['.exs'], intakeSupported: true, exportSupported: true, notes: 'Logic Pro binary instrument' },
  { id: 'tal_sampler', name: 'TAL-Sampler', family: 'modern_software', extensions: ['.talsmpl'], intakeSupported: true, exportSupported: true, notes: 'Togu Audio Line sampler program' },
  { id: 'tx16wx', name: 'CWITEC TX16Wx', family: 'modern_software', extensions: ['.txprog'], intakeSupported: true, exportSupported: true, notes: 'TX16Wx XML program' },
  { id: 'directwave', name: 'Image-Line DirectWave', family: 'modern_software', extensions: ['.dwp'], intakeSupported: true, exportSupported: true, notes: 'FL Studio DirectWave format' },
  { id: 'reason_nnxt', name: 'Reason NN-XT Advanced Sampler', family: 'modern_software', extensions: ['.sxt'], intakeSupported: true, exportSupported: true, notes: 'Reason patch specification' },
  { id: 'omnisphere', name: 'Spectrasonics Omnisphere', family: 'modern_software', extensions: ['.omnisphere'], intakeSupported: true, exportSupported: true, notes: 'User audio import format' },

  // Hardware Sampler Workstations & Drum Machines
  { id: 'mpc_xpm', name: 'Akai MPC Modern Program', family: 'classic_hardware', extensions: ['.xpm'], intakeSupported: true, exportSupported: true, notes: 'MPC Live/One/X XML program' },
  { id: 'mpc_xpn', name: 'Akai MPC Expansion', family: 'classic_hardware', extensions: ['.xpn'], intakeSupported: true, exportSupported: true, notes: 'MPC Expansion bundle' },
  { id: 'korg_kmp', name: 'Korg Trinity / Triton / M3 / Pa', family: 'classic_hardware', extensions: ['.kmp', '.ksf', '.ksc'], intakeSupported: true, exportSupported: true, notes: 'Korg multisample structure' },
  { id: 'dls', name: 'Downloadable Sounds Level 1/2', family: 'classic_hardware', extensions: ['.dls'], intakeSupported: true, exportSupported: true, notes: 'MIDI Manufacturers Association RIFF DLS' },
  { id: 'opxy', name: 'Teenage Engineering OP-XY', family: 'classic_hardware', extensions: ['.opxy'], intakeSupported: true, exportSupported: true, notes: 'Multi-sample drum/synth format' },
  { id: 'tonverk', name: 'Elektron Tonverk', family: 'classic_hardware', extensions: ['.tonverk'], intakeSupported: true, exportSupported: true, notes: 'Multi-layer machine bundle' },
  { id: 'isla_s2400', name: 'Isla Instruments S2400', family: 'classic_hardware', extensions: ['.s2400'], intakeSupported: true, exportSupported: true, notes: 'Classic 12-bit / SP engine mappings' },
  { id: 'third_wave', name: 'Groove Synthesis 3rd Wave', family: 'classic_hardware', extensions: ['.3wave'], intakeSupported: true, exportSupported: true, notes: 'Multi-sample wavetable user waves' },
  { id: 'zencore', name: 'Roland ZEN-Core / Fantom', family: 'classic_hardware', extensions: ['.svz'], intakeSupported: true, exportSupported: true, notes: 'Multi-partial rompler format' },

  // Classic Disk Images & Vintage Rippers
  { id: 'akai_disk', name: 'Akai S1000 / S3000 Disk Image', family: 'legacy_disk', extensions: ['.iso', '.img', '.bin'], intakeSupported: true, exportSupported: false, notes: 'Proprietary Akai disk image' },
  { id: 'akai_cd', name: 'Akai S1000/S2000 CD Image', family: 'legacy_disk', extensions: ['.img'], intakeSupported: false, exportSupported: true, notes: 'Akai CD writer (S1000/S2000)' },
  { id: 'emu_disk', name: 'E-mu EIII / EIV / EOS Disk Image & Bank', family: 'legacy_disk', extensions: ['.iso', '.img', '.exb', '.e4b', '.esi'], intakeSupported: true, exportSupported: false, notes: 'Proprietary E-mu disk image and Emulator X bank' },
  { id: 'emulator1_disk', name: 'E-mu Emulator I Floppy Image (HFE FM)', family: 'legacy_disk', extensions: ['.hfe'], intakeSupported: true, exportSupported: false, notes: 'Clean-room Emulator I 35-track Shugart FM HFE intake (8-bit DAC-76 companded Lower/Upper banks).' },
  { id: 'emax2_disk', name: 'E-mu Emax / Emax II Bank & Disk Image', family: 'legacy_disk', extensions: ['.em1', '.em2', '.eb2', '.emx', '.img', '.hfe', '.ez2'], intakeSupported: true, exportSupported: false, notes: 'Emax II 16-bit PCM intake. .EMX is the operating system (not a musical bank); .HFE is an HxC floppy-disk image; .EZ2 is an EMX2 hard-disk/CD-ROM image; playable banks with samples are .EM1/.EM2/.EB2. No export.' },
  { id: 'roland_disk', name: 'Roland S-7xx / S-5xx Disk Image', family: 'legacy_disk', extensions: ['.out', '.img'], intakeSupported: true, exportSupported: false, notes: 'Roland vintage sampler image' },
  { id: 'ensoniq_disk', name: 'Ensoniq EPS / ASR-10 Disk Image', family: 'legacy_disk', extensions: ['.ede', '.eda', '.gfe'], intakeSupported: true, exportSupported: false, notes: 'Ensoniq sector format' },
  { id: 'yamaha_disk', name: 'Yamaha A3000 / A4000 / A5000', family: 'legacy_disk', extensions: ['.iso', '.img'], intakeSupported: true, exportSupported: false, notes: 'Yamaha hardware sampler volume' },
  { id: 'fairlight_cmi', name: 'Fairlight CMI Series IIx / III', family: 'legacy_disk', extensions: ['.cmi', '.vc'], intakeSupported: true, exportSupported: false, notes: 'Historic CMI disk / voice format' },
  { id: 'synclavier', name: 'NED Synclavier II', family: 'legacy_disk', extensions: ['.syn'], intakeSupported: true, exportSupported: false, notes: 'Synclavier timbre file' },
  { id: 'casio_fz', name: 'Casio FZ-1 / FZ-10M / FZ-20M', family: 'legacy_disk', extensions: ['.fzf', '.fzv'], intakeSupported: true, exportSupported: false, notes: 'Casio floppy dump' },

  // Audio Streams & Sample Chains
  { id: 'wav', name: 'Linear PCM WAV (RIFF)', family: 'audio_stream', extensions: ['.wav'], intakeSupported: true, exportSupported: true, notes: '16/24/32-bit PCM & Float' },
  { id: 'aiff', name: 'Audio Interchange File (AIFF)', family: 'audio_stream', extensions: ['.aif', '.aiff'], intakeSupported: true, exportSupported: true, notes: 'Canonical 44.1 kHz / 16-bit' },
  { id: 'flac', name: 'Free Lossless Audio Codec', family: 'audio_stream', extensions: ['.flac'], intakeSupported: true, exportSupported: false, notes: 'Lossless audio compression' },
  { id: 'caf', name: 'Core Audio Format (Apple CAF)', family: 'audio_stream', extensions: ['.caf'], intakeSupported: true, exportSupported: false, notes: 'Apple LPCM & IMA4' },
  { id: 'ogg', name: 'Ogg Vorbis Audio', family: 'audio_stream', extensions: ['.ogg'], intakeSupported: true, exportSupported: false, notes: 'Compressed stream' },
  { id: 'mp3', name: 'MPEG Audio Layer III', family: 'audio_stream', extensions: ['.mp3'], intakeSupported: true, exportSupported: false, notes: 'MPEG-1 Audio' },
  { id: 'wav-chain', name: 'Linear Sample Chain (Cue/Grid)', family: 'audio_stream', extensions: ['.wav'], intakeSupported: true, exportSupported: true, notes: 'Octatrack / SP-404 / OP-1 markers' },
] as const;

export function findFormatEntry(idOrExt: string): SamplerFormatEntry | undefined {
  const norm = idOrExt.toLowerCase().trim();
  return FORMAT_CATALOG.find((f) =>
    f.id.toLowerCase() === norm ||
    f.extensions.some((ext) => ext.toLowerCase() === norm || ext.toLowerCase() === `.${norm}`)
  );
}
