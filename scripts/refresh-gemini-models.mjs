#!/usr/bin/env node
// =========================================================================
// Google AI Studio 무료(Free Tier) 최상위 Gemini 모델 자동 감지 및 갱신 스크립트
// 출처: https://aistudio.google.com/docs/pricing.md (공식 Google AI Studio 문서)
// =========================================================================
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_FILE = path.resolve(__dirname, '../config/gemini-models.mjs');
const PRICING_URL = 'https://aistudio.google.com/docs/pricing.md';

const NON_TEXT_RE = /(live|tts|image|transcribe|audio|embedding|robotics|decision|nano|omni|lyria|genie|veo|imagen|gemma)/i;
const DEPRECATED_RE = /\b(is deprecated|no longer available to select|Shut down|has been replaced)\b/i;

function parseVersion(code) {
  const m = code.match(/^gemini-(\d+)(?:\.(\d+))?/i);
  if (!m) return { major: 0, minor: 0 };
  return { major: Number(m[1]) || 0, minor: Number(m[2] || 0) };
}

function parsePaidPrice(paidStr) {
  const m = String(paidStr || '').match(/\$([0-9]+(?:\.[0-9]+)?)/);
  return m ? Number(m[1]) : 0;
}

function tierScore(code, paidPrice) {
  const { major, minor } = parseVersion(code);
  const isPreview = /preview|exp/i.test(code) ? 0 : 1;
  const isLite = /lite/i.test(code) ? 0 : 1;
  // Prefer newer generation, GA over preview, non-lite over lite, higher paid-tier price (proxy for intelligence tier)
  return major * 1_000_000 + minor * 10_000 + isPreview * 5_000 + isLite * 1_000 + Math.round(paidPrice * 100);
}

async function fetchFreeTierModels() {
  const res = await fetch(PRICING_URL, {
    headers: { 'User-Agent': 'choi114-gemini-model-updater/1.0' }
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch ${PRICING_URL}: HTTP ${res.status}`);
  }
  const md = await res.text();
  const sections = md.split(/\n(?=## )/);
  const discovered = [];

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
    const inputRow = standardTab.match(/\* Input price\s*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i);
    const freeVal = inputRow ? inputRow[1].trim() : '';
    const paidVal = inputRow ? inputRow[2].trim() : '';
    const isFree = /free of charge/i.test(freeVal);
    if (!isFree) continue;

    const paidInputPrice = parsePaidPrice(paidVal);
    discovered.push({
      id: code,
      label,
      paidInputPrice,
      isLite: /lite/i.test(code),
      isPreview: /preview|exp/i.test(code),
      score: tierScore(code, paidInputPrice)
    });
  }

  return discovered.sort((a, b) => b.score - a.score);
}

async function readExistingIds() {
  try {
    const mod = await import(`file://${OUT_FILE}?t=${Date.now()}`);
    const cfg = mod.GEMINI_MODEL_CONFIG || {};
    return {
      primaryId: cfg.primary && cfg.primary.id,
      fallbackId: cfg.fallback && cfg.fallback.id
    };
  } catch (_) {
    return { primaryId: '', fallbackId: '' };
  }
}

async function main() {
  const forceWrite = process.argv.includes('--init') || process.argv.includes('--force');
  const models = await fetchFreeTierModels();
  if (models.length === 0) {
    console.error('[refresh-gemini-models] No Free-Tier Gemini text models parsed; aborting without modifying config.');
    process.exit(1);
  }

  // Primary: highest-ranked GA Free-Tier model (fallback to preview only if no GA exists)
  const gaModels = models.filter(m => !m.isPreview);
  const pool = gaModels.length > 0 ? gaModels : models;
  const primary = pool[0];

  // Fallback: fastest/newest GA Free-Tier flash-lite model (different from primary)
  const litePool = pool.filter(m => m.isLite && m.id !== primary.id);
  const fallback = litePool[0] || pool.find(m => m.id !== primary.id) || primary;

  const existing = await readExistingIds();
  const changed = existing.primaryId !== primary.id || existing.fallbackId !== fallback.id;

  console.log('[refresh-gemini-models] Discovered Free-Tier models (top 6):');
  models.slice(0, 6).forEach((m, i) => {
    console.log(`  ${i + 1}. ${m.id} (${m.label}) — paidRef=$${m.paidInputPrice}, score=${m.score}`);
  });
  console.log(`[refresh-gemini-models] Selected primary=${primary.id}, fallback=${fallback.id} (prev=${existing.primaryId || 'none'} / ${existing.fallbackId || 'none'})`);

  if (!changed && !forceWrite) {
    console.log('[refresh-gemini-models] No newer Free-Tier model found. Config is already up to date.');
    return;
  }

  const labels = {};
  for (const m of models) {
    labels[m.id] = m.label;
  }

  const today = new Date().toISOString().slice(0, 10);
  const configObj = {
    updatedAt: today,
    source: PRICING_URL,
    primary: {
      id: primary.id,
      label: primary.label,
      thinking: primary.isLite ? null : 'LOW',
      timeout: 25000
    },
    fallback: {
      id: fallback.id,
      label: fallback.label,
      thinking: null,
      timeout: 12000
    },
    labels
  };

  const fileBody = `// Auto-generated by scripts/refresh-gemini-models.mjs (Google AI Studio Free Tier tracker)
// Updated: ${today}
export const GEMINI_MODEL_CONFIG = ${JSON.stringify(configObj, null, 2)};
`;

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, fileBody, 'utf8');
  console.log(`[refresh-gemini-models] Wrote updated ${OUT_FILE}`);
}

main().catch(err => {
  console.error('[refresh-gemini-models] Error:', err);
  process.exit(1);
});
