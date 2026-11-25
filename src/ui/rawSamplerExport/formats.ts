// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Raw Sampler Export Modal: catálogo de formatos
// ─────────────────────────────────────────────────────────

import type { RawSamplerFormat } from '../../core/export/rawSamplerTypes.ts';

export const ALL_EXPORTABLE_SAMPLER_FORMATS: Array<{
  id: RawSamplerFormat;
  label: string;
  badge: string;
}> = [
  { id: 'sf2', label: 'SoundFont 2 (.sf2)', badge: 'RIFF sfbk' },
  { id: 'sfz', label: 'SFZ Format (.sfz)', badge: 'Open Text' },
  { id: 'dspreset', label: 'Decent Sampler (.dspreset)', badge: 'XML + UI' },
  { id: 'nki', label: 'Kontakt (.nki XML)', badge: 'NI Multisample' },
  { id: 'mpc_xpm', label: 'Akai MPC Program (.xpm)', badge: 'Keygroup/Drum' },
  { id: 'mpc_xpn', label: 'Akai MPC Expansion (.xpn)', badge: 'MPC Pack' },
  { id: 'akai_akp', label: 'Akai S5000/S6000/Z4/Z8 (.akp)', badge: 'RIFF APRG' },
  { id: 'ableton_adv', label: 'Ableton Sampler (.adv)', badge: 'Live GZIP' },
  { id: 'exs24', label: 'Apple Logic EXS24 (.exs)', badge: 'SOBT Binary' },
  { id: 'vstpreset', label: 'Steinberg HALion (.vstpreset)', badge: 'Steinberg' },
  { id: 'multisample', label: 'Bitwig Studio (.multisample)', badge: 'DAW Package' },
  { id: 'tal_sampler', label: 'TAL-Sampler (.talsmpl)', badge: '4-Layer XML' },
  { id: 'tx16wx', label: 'CWITEC TX16Wx (.txprog)', badge: 'TX 3.0 XML' },
  { id: 'directwave', label: 'FL Studio DirectWave (.dwp)', badge: 'Image-Line' },
  { id: 'reason_nnxt', label: 'Reason NN-XT (.sxt)', badge: 'IFF PTCH' },
  { id: 'renoise', label: 'Renoise Instrument (.xrni)', badge: 'Tracker XML' },
  { id: 'bliss', label: 'discoDSP Bliss (.zbp)', badge: 'ZIP Bank' },
  { id: 'soundbox', label: 'Audiomodern Soundbox (.sbpack)', badge: '4-Layer XML' },
  { id: 'omnisphere', label: 'Spectrasonics Omnisphere (.zmap)', badge: 'ZMAP XML' },
  { id: 'ni_maschine', label: 'NI Maschine (.mxsnd.zip)', badge: 'Sound XML' },
  { id: 'korg_kmp', label: 'Korg Trinity/Triton (.KMP)', badge: 'KMP + KSF' },
  { id: 'korg_modern', label: 'Korg Wavestate/Modwave (.korgmultisample)', badge: 'Korg Modern' },
  { id: 'zencore', label: 'Roland ZEN-Core (.svz.zip)', badge: 'Fantom/Jupiter' },
  { id: 'waldorf_qpat', label: 'Waldorf Quantum/Iridium (.qpat)', badge: 'Waldorf Layer' },
  { id: 'prophet_x', label: 'Sequential Prophet X (.grp.zip)', badge: '8Dio Add-On' },
  { id: 'third_wave', label: 'Groove Synthesis 3rd Wave (.3wv)', badge: 'Wave Program' },
  { id: 'music1010', label: '1010music Blackbox/Tangerine (.xml)', badge: 'BBOX XML' },
  { id: 'deluge', label: 'Synthstrom Deluge (.XML)', badge: 'SOUND Kit' },
  { id: 'polyend_pti', label: 'Polyend Tracker (.pti)', badge: 'Monolithic PTI' },
  { id: 'opxy', label: 'Teenage Engineering OP-XY (.preset)', badge: 'JSON Preset' },
  { id: 'tonverk', label: 'Elektron Tonverk (.tvpst)', badge: 'Multi-Map' },
  { id: 'isla_s2400', label: 'Isla Instruments S2400 (.kit)', badge: 'S2400 Kit' },
  { id: 'disting_ex', label: 'Expert Sleepers Disting EX (.dexpreset)', badge: 'DEXBPRST' },
  { id: 'dls', label: 'MMA Downloadable Sounds (.dls)', badge: 'RIFF DLS2' },
  { id: 'abdbank', label: 'ABD Structured Rompler (.abdbank)', badge: 'MCX0X Native' },
  { id: 'abdsmpl', label: 'ABDSynths Universal Capsule (.abdsmpl.zip)', badge: 'Canonical 2D' },
  { id: 'sample_chain', label: 'Linear Sample Chain (.wav)', badge: 'Cue Markers' },
];
