// ─────────────────────────────────────────────────────────
// ABDNeuModMakr — Acoustic Motif Extraction & Artwork Prompt Builders
// ─────────────────────────────────────────────────────────

import { cloudByokClient } from '../CloudByokClient.ts';
import { MOTIF_RULES_KEYS_STRINGS } from './motifRulesKeysStrings.ts';
import { MOTIF_RULES_PERC_SYNTH } from './motifRulesPercSynth.ts';
import { MOTIF_RULES_WINDS_PLUCKED } from './motifRulesWindsPlucked.ts';
import {
  ARTWORK_STYLES,
  type AcousticMotifRule,
  type ArtworkStylePreset,
  type DetectedAcousticMotif,
} from './types.ts';

const ALL_MOTIF_RULES: readonly AcousticMotifRule[] = [
  ...MOTIF_RULES_KEYS_STRINGS,
  ...MOTIF_RULES_WINDS_PLUCKED,
  ...MOTIF_RULES_PERC_SYNTH,
];

export function extractAcousticInstrumentMotif(
  sources: (string | undefined | null)[]
): DetectedAcousticMotif | null {
  const combined = sources
    .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    .join(' ')
    .toLowerCase()
    .replace(/[_\-\.]+/g, ' ');

  if (!combined.trim()) return null;

  for (const rule of ALL_MOTIF_RULES) {
    if (rule.patterns.some((pat) => pat.test(combined))) {
      return {
        instrument: rule.instrument,
        category: rule.category,
        visualCue: rule.visualCue,
      };
    }
  }

  return null;
}

export function buildAcousticArtworkPrompt(params: {
  modelName: string;
  expandedName?: string;
  parameterSet?: number;
  parameterSetName?: string;
  category?: string;
  sampleNames?: string[];
  style: ArtworkStylePreset;
  customPrompt?: string;
}): string {
  const styleInfo = ARTWORK_STYLES.find((s) => s.id === params.style) || ARTWORK_STYLES[0];
  const title = params.expandedName?.trim() || params.modelName || 'Neural Sound Model';
  const paramSetName = params.parameterSetName || `Parameter Set #${params.parameterSet ?? 0}`;
  const categoryStr = params.category ? `for ${params.category}` : '';

  let prompt = `Square album cover art for an electronic music synthesizer instrument named "${title}" ${categoryStr}. `;
  prompt += `Acoustic timbre identity: ${paramSetName}. `;
  prompt += `${styleInfo.keywords}. `;

  const sampleText = (params.sampleNames || []).join(' ');
  const motif = extractAcousticInstrumentMotif([
    params.expandedName,
    params.modelName,
    params.category,
    sampleText,
  ]);
  if (motif) {
    prompt += `${motif.visualCue}. `;
  }

  if (params.customPrompt?.trim()) {
    prompt += `${params.customPrompt.trim()}. `;
  }

  prompt += `Square composition 1:1 aspect ratio, centered framing, high resolution, award-winning sound album design, no watermark, no text distortion.`;
  return prompt.trim();
}

export async function enhancePromptWithByokLlm(
  basePrompt: string,
  modelName: string,
  category: string,
  parameterSetName: string
): Promise<string> {
  const provider = cloudByokClient.getFirstAvailableTextProvider();
  if (!provider) return basePrompt;

  const systemPrompt =
    'You are a visual artist and synthesizer sound curator. Enrich the input sound prompt into a vivid, single-paragraph image generation prompt for an album cover. Focus on lighting, physical materials, acoustic waves, and futuristic aesthetic. Do not output markdown, preambles or greetings, only the prompt.';

  const prompt = `Synthesizer patch: "${modelName}" (${category}), set: "${parameterSetName}". Base concept: "${basePrompt}". Expand into a rich visual prompt:`;

  try {
    const res = await cloudByokClient.generateText(prompt, {
      provider,
      maxTokens: 120,
      temperature: 0.7,
      systemPrompt,
    });
    return res.text ? `${basePrompt}, ${res.text}` : basePrompt;
  } catch {
    return basePrompt;
  }
}
