#!/usr/bin/env node
// =========================================================================
// Google AI Studio 무료(Free Tier) 최상위 Gemini 모델 자동 감지 및 갱신 스크립트
// 출처: https://aistudio.google.com/docs/pricing.md (공식 Google AI Studio 문서)
// - primary: 무료(Free Tier) 최상위 일반 텍스트 모델 (현재 gemini-4-hydrogen,
//            더 높은 무료 버전 출시 시 자동 승격)
// - secondary: primary 다회 재시도 실패 시 즉시 전환할 2순위 안정 GA 모델 (현재 gemini-3.8-flash)
// - fallback: 경량 고속 백업 모델 (현재 gemini-3.5-flash-lite)
// - ranked: 전체 무료 모델 상위→하위 우선순위 체인
// api/config.js 내 AUTO_GEMINI_MODELS 블록과 config/gemini-models.json 동시 갱신
// =========================================================================
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const API_CONFIG_FILE = path.resolve(__dirname, '../api/config.js');
const SNAPSHOT_FILE = path.resolve(__dirname, '../config/gemini-models.json');
export const PRICING_URL = 'https://aistudio.google.com/docs/pricing.md';

const START_MARKER = '// <AUTO_GEMINI_MODELS_START>';
const END_MARKER = '// <AUTO_GEMINI_MODELS_END>';

const NON_TEXT_RE = /(live|tts|image|transcribe|audio|embedding|robotics|decision|nano|omni|lyria|genie|veo|imagen|gemma|computer-use|deep-research)/i;
const IMAGE_MODEL_RE = /(?:^gemini-.*(?:image|nano-banana)|^imagen-\d)/i;
const DEPRECATED_RE = /\b(is \[?deprecated|no longer available to select|Shut down|will be shut\s+down|has been replaced)\b/i;

export function parseVersion(code) {
  const m = String(code || '').match(/^gemini-(\d+)(?:\.(\d+))?/i);
  if (!m) return { major: 0, minor: 0 };
  return { major: Number(m[1]) || 0, minor: Number(m[2]) || 0 };
}

export function parseImageGenerationScore(code, paidPrice) {
  const clean = String(code || '').toLowerCase();
  let gen = 0;
  const nb = clean.match(/nano-banana-(\d+)(?:\.(\d+))?/);
  if (nb) {
    // Nano Banana 2 == Gemini 3.1 Flash Image, Nano Banana 2.1 == 3.21, Nano Banana 3 == 4.0 family
    const maj = Number(nb[1]) || 0;
    const min = Number(nb[2]) || 0;
    gen = (maj + 1) + (min > 0 ? (0.1 + min * 0.05) : 0);
  } else {
    const gm = clean.match(/^(?:gemini|imagen)-(\d+)(?:\.(\d+))?/);
    if (gm) {
      const maj = Number(gm[1]) || 0;
      const min = Number(gm[2]) || 0;
      gen = maj + min * 0.1;
    }
  }
  const isGA = /preview|exp/i.test(clean) ? 0 : 1;
  const isNonLite = /lite/i.test(clean) ? 0 : 1;
  const tierBonus = /\bultra\b/i.test(clean) ? 160 : (/\bpro\b/i.test(clean) ? 80 : 0);
  const priceScore = Math.min(1500, Math.round((Number(paidPrice) || 0) * 100));
  return Math.round(gen * 1_000_000) + isGA * 5_000 + isNonLite * 2_000 + priceScore + tierBonus;
}

export function parsePaidPrice(paidStr) {
  const m = String(paidStr || '').match(/\$([0-9]+(?:\.[0-9]+)?)/);
  return m ? Number(m[1]) : 0;
}

export function tierScore(code, paidPrice) {
  const { major, minor } = parseVersion(code);
  const isGA = /preview|exp/i.test(code) ? 0 : 1;
  const isNonLite = /lite/i.test(code) ? 0 : 1;
  const tierBonus = /\bultra\b/i.test(code) ? 120 : (/\bpro\b/i.test(code) ? 60 : 0);
  const priceScore = Math.min(1500, Math.round((Number(paidPrice) || 0) * 100));
  return major * 1_000_000 + minor * 10_000 + isGA * 5_000 + isNonLite * 2_000 + priceScore + tierBonus;
}

export function parseFreeTierModelsFromMarkdown(md) {
  const sections = String(md || '').split(/\n(?=## )/);
  const byId = new Map();

  for (const sec of sections) {
    const headMatch = sec.match(/^## ([^\{]+)/);
    const codeMatch = sec.match(/`([a-z0-9][a-z0-9.\-]+)`/);
    if (!headMatch || !codeMatch) continue;
    const label = headMatch[1].replace(/[🍌✨🚀]/g, '').trim();
    const code = codeMatch[1].trim();
    if (!/^gemini-\d/i.test(code)) continue;
    if (NON_TEXT_RE.test(code)) continue;
    if (DEPRECATED_RE.test(sec)) continue;

    const standardTab = (sec.split('{% tab title="Standard" %}')[1] || sec).split('{% /tab %}')[0];
    const inputRow =
      standardTab.match(/\* Input price[^\n]*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i) ||
      standardTab.match(/\|\s*Input price[^|]*\|\s*([^|]+)\|\s*([^|]+)\|/i);
    const freeVal = inputRow ? inputRow[1].trim() : '';
    const paidVal = inputRow ? inputRow[2].trim() : '';
    if (!/free of charge/i.test(freeVal)) continue;

    const { major, minor } = parseVersion(code);
    const paidInputPrice = parsePaidPrice(paidVal);
    const entry = {
      id: code,
      label,
      major,
      minor,
      paidInputPrice,
      isLite: /lite/i.test(code),
      isPreview: /preview|exp/i.test(code),
      score: tierScore(code, paidInputPrice)
    };
    const prev = byId.get(code);
    if (!prev || entry.score > prev.score) {
      byId.set(code, entry);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.score - a.score);
}

export function parseImageModelsFromMarkdown(md) {
  const sections = String(md || '').split(/\n(?=## )/);
  const byId = new Map();

  for (const sec of sections) {
    const headMatch = sec.match(/^## ([^\{]+)/);
    const codeMatch = sec.match(/`([a-z0-9][a-z0-9.\-]+)`/);
    if (!headMatch || !codeMatch) continue;
    const label = headMatch[1].replace(/[🍌✨🚀]/g, '').trim();
    const code = codeMatch[1].trim();
    if (!IMAGE_MODEL_RE.test(code)) continue;
    if (DEPRECATED_RE.test(sec)) continue;

    const standardTab = (sec.split('{% tab title="Standard" %}')[1] || sec).split('{% /tab %}')[0];
    const inputRow =
      standardTab.match(/\* Input price[^\n]*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i) ||
      standardTab.match(/\|\s*Input price[^|]*\|\s*([^|]+)\|\s*([^|]+)\|/i);
    const outputRow =
      standardTab.match(/\* Output price[^\n]*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i) ||
      standardTab.match(/\|\s*Output price[^|]*\|\s*([^|]+)\|\s*([^|]+)\|/i);
    const freeIn = inputRow ? inputRow[1].trim() : '';
    const freeOut = outputRow ? outputRow[1].trim() : '';
    const paidVal = (inputRow && inputRow[2]) || (outputRow && outputRow[2]) || '';
    const isFreeTier = /free of charge/i.test(freeIn) || /free of charge/i.test(freeOut);
    const paidPrice = parsePaidPrice(paidVal);

    const entry = {
      id: code,
      label,
      isFreeTier,
      isLite: /lite/i.test(code),
      isPreview: /preview|exp/i.test(code),
      protocol: /nano-banana/i.test(code) ? 'interactions' : 'generateContent',
      paidPrice,
      score: parseImageGenerationScore(code, paidPrice)
    };
    const prev = byId.get(code);
    if (!prev || entry.score > prev.score) {
      byId.set(code, entry);
    }
  }

  return Array.from(byId.values()).sort((a, b) => b.score - a.score);
}

export async function fetchPricingMarkdown() {
  const res = await fetch(PRICING_URL, {
    headers: { 'User-Agent': 'choi114-gemini-model-updater/2.1' }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${PRICING_URL}: HTTP ${res.status}`);
  }
  return await res.text();
}

export async function fetchFreeTierModels() {
  const md = await fetchPricingMarkdown();
  return parseFreeTierModelsFromMarkdown(md);
}

export function selectBestImageModelConfig(imageModels, textConfig) {
  const sorted = [...(imageModels || [])].sort((a, b) => b.score - a.score);
  const freeList = sorted.filter(m => m.isFreeTier);
  const allList = sorted;

  const freePrimary = freeList[0]
    ? { id: freeList[0].id, label: freeList[0].label, protocol: freeList[0].protocol }
    : null;
  const paidPrimary = allList[0]
    ? { id: allList[0].id, label: allList[0].label, protocol: allList[0].protocol }
    : { id: 'gemini-nano-banana-3', label: 'Gemini Nano Banana 3', protocol: 'interactions' };

  const labels = {};
  for (const m of allList) labels[m.id] = m.label;

  return {
    mode: freePrimary ? 'native_free' : 'free_svg_editorial',
    freePrimary,
    freeRanked: freeList.slice(0, 5).map(m => m.id),
    paidPrimary,
    paidRanked: allList.slice(0, 6).map(m => m.id),
    svgFallbackPrimary: (textConfig && textConfig.primary && textConfig.primary.id) || 'gemini-4-hydrogen',
    svgFallbackLabel: (textConfig && textConfig.primary && textConfig.primary.label) || 'Gemini 4 Hydrogen',
    labels
  };
}

export function selectBestFreeTierConfig(models, existingConfig = null, todayStr = new Date().toISOString().slice(0, 10), imageModels = []) {
  const sorted = [...(models || [])].sort((a, b) => b.score - a.score);
  if (sorted.length === 0) {
    throw new Error('No Free-Tier Gemini text models available for selection');
  }

  // Prefer v3+ models whenever available so legacy 2.x never overrides modern tiers
  const modern = sorted.filter(m => m.major >= 3);
  const eligible = modern.length > 0 ? modern : sorted;

  const gaModels = eligible.filter(m => !m.isPreview);
  const gaNonLite = gaModels.filter(m => !m.isLite);
  const topGa = gaModels[0] || null;
  const maxGaMajor = topGa ? topGa.major : 0;
  const maxGaMinor = topGa ? topGa.minor : 0;

  // Allow a Preview model to auto-promote to primary ONLY if it is non-lite AND strictly newer major/minor than current top GA
  const primaryPool = eligible.filter(m => {
    if (!m.isPreview) return true;
    if (m.isLite) return false;
    return m.major > maxGaMajor || (m.major === maxGaMajor && m.minor > maxGaMinor);
  });
  let primary = primaryPool[0] || eligible[0];

  // Non-downgrade safeguard: if the existing primary is still actively Free-Tier and outscores candidate, keep it
  const existingPrimaryId = existingConfig && existingConfig.primary && existingConfig.primary.id;
  if (existingPrimaryId) {
    const stillActive = eligible.find(m => m.id === existingPrimaryId);
    if (stillActive && stillActive.score > primary.score) {
      primary = stillActive;
    }
  }

  // Secondary: highest-scoring GA non-lite backup (currently gemini-3.8-flash; auto-becomes gemini-4-hydrogen once 4.5/5 arrives)
  const secondary =
    gaNonLite.find(m => m.id !== primary.id) ||
    gaModels.find(m => m.id !== primary.id) ||
    eligible.find(m => m.id !== primary.id) ||
    primary;

  // Fallback: highest-scoring fast lite GA model (currently gemini-3.5-flash-lite)
  const liteGa = gaModels.filter(m => m.isLite && m.id !== primary.id && m.id !== secondary.id);
  const fallback =
    liteGa[0] ||
    eligible.find(m => m.id !== primary.id && m.id !== secondary.id) ||
    secondary;

  const ranked = [];
  const pushId = (id) => {
    if (id && !ranked.includes(id)) ranked.push(id);
  };
  pushId(primary.id);
  pushId(secondary.id);
  for (const m of gaNonLite) pushId(m.id);
  pushId(fallback.id);
  for (const m of gaModels) pushId(m.id);
  for (const m of eligible) pushId(m.id);

  const labels = {};
  for (const m of eligible) labels[m.id] = m.label;

  const textCfg = {
    updatedAt: todayStr,
    source: PRICING_URL,
    primary: {
      id: primary.id,
      label: primary.label,
      thinking: primary.isLite ? null : 'LOW',
      timeout: 18000,
      maxAttempts: 3
    },
    secondary: {
      id: secondary.id,
      label: secondary.label,
      thinking: secondary.isLite ? null : 'LOW',
      timeout: 18000,
      maxAttempts: 2
    },
    fallback: {
      id: fallback.id,
      label: fallback.label,
      thinking: null,
      timeout: 14000,
      maxAttempts: 1
    },
    ranked: ranked.slice(0, 6),
    labels
  };
  textCfg.imageModels = selectBestImageModelConfig(imageModels, textCfg);
  return textCfg;
}

function readExistingConfig(apiSource) {
  try {
    const sIdx = apiSource.indexOf(START_MARKER);
    const eIdx = apiSource.indexOf(END_MARKER);
    if (sIdx < 0 || eIdx < 0) return null;
    const block = apiSource.slice(sIdx + START_MARKER.length, eIdx);
    const jsonMatch = block.match(/=\s*(\{[\s\S]*\})\s*;/);
    if (!jsonMatch) return null;
    return JSON.parse(jsonMatch[1]);
  } catch (_) {
    return null;
  }
}

function isSameEffectiveConfig(prev, next) {
  if (!prev || !next) return false;
  return (
    (prev.primary && prev.primary.id) === (next.primary && next.primary.id) &&
    (prev.primary && prev.primary.maxAttempts) === (next.primary && next.primary.maxAttempts) &&
    (prev.secondary && prev.secondary.id) === (next.secondary && next.secondary.id) &&
    (prev.fallback && prev.fallback.id) === (next.fallback && next.fallback.id) &&
    JSON.stringify(prev.ranked || []) === JSON.stringify(next.ranked || []) &&
    JSON.stringify(prev.labels || {}) === JSON.stringify(next.labels || {}) &&
    JSON.stringify(prev.imageModels || null) === JSON.stringify(next.imageModels || null)
  );
}

async function main() {
  const forceWrite = process.argv.includes('--init') || process.argv.includes('--force');
  const dryRun = process.argv.includes('--dry-run');
  const md = await fetchPricingMarkdown();
  const models = parseFreeTierModelsFromMarkdown(md);
  const imageModels = parseImageModelsFromMarkdown(md);
  if (models.length === 0) {
    console.error('[refresh-gemini-models] No Free-Tier Gemini text models parsed; aborting safely.');
    process.exit(1);
  }

  const apiSource = fs.readFileSync(API_CONFIG_FILE, 'utf8');
  const sIdx = apiSource.indexOf(START_MARKER);
  const eIdx = apiSource.indexOf(END_MARKER);
  if (sIdx < 0 || eIdx < 0) {
    throw new Error(`Missing ${START_MARKER} / ${END_MARKER} markers in api/config.js`);
  }

  const existing = readExistingConfig(apiSource);
  const configObj = selectBestFreeTierConfig(models, existing, new Date().toISOString().slice(0, 10), imageModels);
  const changed = !isSameEffectiveConfig(existing, configObj);

  console.log('[refresh-gemini-models] Discovered Free-Tier text models (top 6):');
  models.slice(0, 6).forEach((m, i) => {
    console.log(`  ${i + 1}. ${m.id} (${m.label}) — paidRef=$${m.paidInputPrice}, preview=${m.isPreview}, score=${m.score}`);
  });
  console.log('[refresh-gemini-models] Discovered Gemini image models:');
  imageModels.slice(0, 6).forEach((m, i) => {
    console.log(`  ${i + 1}. ${m.id} (${m.label}) — freeTier=${m.isFreeTier}, protocol=${m.protocol}, score=${m.score}`);
  });
  console.log(
    `[refresh-gemini-models] Selected text primary=${configObj.primary.id} (x${configObj.primary.maxAttempts}), secondary=${configObj.secondary.id} | ` +
    `image mode=${configObj.imageModels.mode}, freePrimary=${(configObj.imageModels.freePrimary && configObj.imageModels.freePrimary.id) || 'none'}, paidPrimary=${configObj.imageModels.paidPrimary.id}`
  );

  if (dryRun) {
    console.log('[refresh-gemini-models] Dry-run mode — no files written.');
    console.log(JSON.stringify(configObj, null, 2));
    return;
  }

  if (!changed && !forceWrite) {
    console.log('[refresh-gemini-models] No newer Free-Tier text or image model found. Config is already up to date.');
    return;
  }

  const replacementBlock = `${START_MARKER}\nconst GEMINI_MODEL_CONFIG = ${JSON.stringify(configObj, null, 2)};\n${END_MARKER}`;
  const updatedApi = apiSource.slice(0, sIdx) + replacementBlock + apiSource.slice(eIdx + END_MARKER.length);
  fs.writeFileSync(API_CONFIG_FILE, updatedApi, 'utf8');

  fs.mkdirSync(path.dirname(SNAPSHOT_FILE), { recursive: true });
  fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(configObj, null, 2) + '\n', 'utf8');
  console.log(`[refresh-gemini-models] Updated api/config.js and config/gemini-models.json (primary=${configObj.primary.id}, imageFree=${(configObj.imageModels.freePrimary && configObj.imageModels.freePrimary.id) || 'auto-svg:' + configObj.primary.id})`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch(err => {
    console.error('[refresh-gemini-models] Error:', err);
    process.exit(1);
  });
}
