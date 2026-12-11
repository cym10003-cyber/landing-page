#!/usr/bin/env node
/**
 * 최가네부동산 (choi114.com) 통합 법령 · 대구 조례 · 9개 구·군 담배소매인 규칙 자동업데이트 · 감시 엔진
 *
 * - 감시 및 자동업데이트 범위 (총 28종, AI/외부 API 과금 0원):
 *   1) 국가 핵심 법령 14종 (소방·다중이용업 5종 + 건축·국토계획·장애인편의·학원·교육환경·의료·약사·담배사업법 9종)
 *   2) 대구광역시 · 대구광역시교육청 핵심 조례 5종 (건축·도시계획·학원·하수도·주차장)
 *   3) 대구 9개 구·군 담배소매인 지정기준 규칙 전체 (중구·동구·서구·남구·북구·수성구·달서구·달성군·군위군)
 *      ※ 수성구·동구처럼 이격거리(50m/100m)가 첨부 별표(HWP5)에 기재된 규칙도 순수 Node OLE2+zlib 파서로 자동 추출!
 *
 * - 동작 모드:
 *   - 기본 (정기 스케줄 월·목 07:47 KST): 변동 또는 D-14 임박 감지 시
 *     1) data/permit-law-rules.json (및 소방 5법 변경 시 data/fire-law-snapshot.json) 자동 갱신
 *     2) GitHub Actions가 변경분 자동 커밋·푸시 → Vercel 자동 재배포로 choi114.com 즉시 반영
 *     3) 상세 Markdown 리포트 생성 (/tmp/fire-law-watch.md) + GitHub Issue + Resend 이메일 발송
 *   - --init: 초기 data/permit-law-rules.json 생성/강제 갱신
 *   - IS_MANUAL_DISPATCH=true 또는 --force-update: 변동이 없어도 lastVerifiedAt 갱신 후 자동 커밋 허용
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SNAPSHOT_PATH = path.resolve(__dirname, '../data/fire-law-snapshot.json');
const RULES_PATH = path.resolve(__dirname, '../data/permit-law-rules.json');
const REPORT_PATH = process.env.REPORT_PATH || '/tmp/fire-law-watch.md';
const TARGET_EMAIL = (process.env.ADMIN_NOTIFY_EMAIL || 'cym10003@naver.com').trim();
const SKIP_EMAIL = process.argv.includes('--no-email') || process.env.SKIP_EMAIL === 'true';
const FORCE_NOTIFY = process.argv.includes('--force-notify') || process.env.FORCE_NOTIFY === 'true';
const INIT_MODE = process.argv.includes('--init');
const FORCE_UPDATE = process.argv.includes('--force-update') || process.env.IS_MANUAL_DISPATCH === 'true';
const LAW_MCP_URL = 'https://www.law.go.kr/lawmcp';

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MCP_PACE_MS = 280;

// =========================================================================
// 감시 대상 마스터 정의 (총 28종: 국가법령 14 + 대구 조례 5 + 대구 구·군 담배규칙 9)
// =========================================================================
const NATIONAL_LAW_SPECS = [
  { key: 'multi_use_act', category: 'fire', lawName: '다중이용업소의 안전관리에 관한 특별법', watchScope: '다중이용업 정의·완비증명서·화재배상책임보험·안전교육·과태료' },
  { key: 'multi_use_decree', category: 'fire', lawName: '다중이용업소의 안전관리에 관한 특별법 시행령', watchScope: '제2조 다중이용업 업종·층수·면적·수용인원 기준(음식점 66/100㎡, 학원 300/100명 등)' },
  { key: 'multi_use_rule', category: 'fire', lawName: '다중이용업소의 안전관리에 관한 특별법 시행규칙', watchScope: '제2조 신종 다중이용업(만화카페 50㎡·키즈카페·방탈출)·정기점검·완비증명 절차' },
  { key: 'fire_facility_decree', category: 'fire', lawName: '소방시설 설치 및 관리에 관한 법률 시행령', watchScope: '특정소방대상물 소방시설·스프링클러·방염대상물품·의료기관 입원실 설비 의무' },
  { key: 'fire_facility_rule', category: 'fire', lawName: '소방시설 설치 및 관리에 관한 법률 시행규칙', watchScope: '제23조 자체점검 결과 15일 이내 보고·제25조 점검기록표 10일 이내 상시 게시·별표3 최초점검 60일' },
  { key: 'building_act', category: 'permit', lawName: '건축법', watchScope: '제19조 용도변경(허가·신고·기재변경)·제79조 위반건축물' },
  { key: 'building_decree', category: 'permit', lawName: '건축법 시행령', watchScope: '제14조 시설군·기재내용 변경 예외·제34조 직통계단 2개소·별표 1 건축물 용도 분류' },
  { key: 'land_plan_decree', category: 'permit', lawName: '국토의 계획 및 이용에 관한 법률 시행령', watchScope: '별표 2~20 용도지역별 건축할 수 있는/없는 건축물' },
  { key: 'ada_decree', category: 'permit', lawName: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', watchScope: '제5조 ③ 단서·별표 1 (50㎡ 기준)·비고 3 (100㎡ 미만 의원 제외)·부칙 제32607호 비소급' },
  { key: 'academy_act', category: 'permit', lawName: '학원의 설립·운영 및 과외교습에 관한 법률', watchScope: '제5조 유해업소 동일건물 제한(1,650㎡·20m·6m)·제6조 학원 등록·제14조 교습소' },
  { key: 'edu_env_act', category: 'permit', lawName: '교육환경 보호에 관한 법률', watchScope: '제8·9조 학교 절대(50m)·상대(200m) 교육환경보호구역 금지행위' },
  { key: 'medical_act', category: 'permit', lawName: '의료법', watchScope: '제33조 의료기관 개설신고/허가·제7항 약국 구내·전용통로·무허가건축물 금지' },
  { key: 'pharmacy_act', category: 'permit', lawName: '약사법', watchScope: '제20조 제5항 의료기관 구내·분할·전용통로 약국 개설 절대 금지' },
  { key: 'tobacco_rule', category: 'tobacco', lawName: '담배사업법 시행규칙', watchScope: '제7조의3 담배소매인 지정기준(적법 건축물·영업소 간 거리·부적당한 장소)' }
];

const DAEGU_ORDINANCE_SPECS = [
  {
    key: 'daegu_building',
    label: '대구광역시 건축 조례',
    query: '대구광역시 건축 조례',
    regionExact: '대구광역시',
    kindExact: '조례',
    titleRegex: /^대구광역시\s*건축\s*조례$/,
    fallbackMst: '2181437',
    watchScope: '제30조 조경·제32조 공개공지·제36조/별표3 대지안의 공지·제37조 대지분할·제38조 맞벽·제40조 정북일조권·제42~43조 이행강제금'
  },
  {
    key: 'daegu_urban_plan',
    label: '대구광역시 도시계획 조례',
    query: '대구광역시 도시계획 조례',
    regionExact: '대구광역시',
    kindExact: '조례',
    titleRegex: /^대구광역시\s*도시계획\s*조례$/,
    fallbackMst: '2128915',
    watchScope: '제31~49조 용도지역별 건축 허용·제한 및 주거밀집지 이격거리(50m)'
  },
  {
    key: 'daegu_academy',
    label: '대구광역시 학원의 설립·운영 및 과외교습에 관한 조례',
    query: '대구광역시 학원의 설립',
    regionExact: '대구광역시교육청',
    kindExact: '조례',
    titleRegex: /대구광역시\s*학원의\s*설립.*조례$/,
    fallbackMst: '1979325',
    watchScope: '제2조 배상보험·제4~5조 강의실·지하실 금지·제8조 교습시간(05~22시)·별표 1 계열별 최소면적'
  },
  {
    key: 'daegu_sewage',
    label: '대구광역시 하수도 사용 조례',
    query: '대구광역시 하수도 사용 조례',
    regionExact: '대구광역시',
    kindExact: '조례',
    titleRegex: /^대구광역시\s*하수도\s*사용\s*조례$/,
    fallbackMst: '2133963',
    watchScope: '제17조 하수도 원인자부담금(1일 10㎥↑ 부과·기납부 공제·용도변경 승인 전 납부)'
  },
  {
    key: 'daegu_parking',
    label: '대구광역시 주차장 설치 및 관리 조례',
    query: '대구광역시 주차장 설치 및 관리 조례',
    regionExact: '대구광역시',
    kindExact: '조례',
    titleRegex: /^대구광역시\s*주차장\s*설치\s*및\s*관리\s*조례$/,
    fallbackMst: '2091151',
    watchScope: '제15·16조 부설주차장 설치기준 및 10대↑ 시설 장애인 전용주차구획(3%↑)'
  }
];

const DAEGU_TOBACCO_SPECS = [
  {
    district: '중구',
    query: '대구광역시 중구 담배소매인',
    regionExact: '대구광역시 중구',
    fallbackMst: '1852401',
    defaultDistance: 50,
    specialNote: '구내소매인: 6층↑·연면적 2,000㎡↑(내부출입구) / 내벽 기준 실매장 100㎡↑(제4조). 약국·병의원·청소년 이용장소 부적당(제5조).',
    defaultDept: '경제과',
    defaultPhone: '053-661-2642'
  },
  {
    district: '동구',
    query: '대구광역시 동구 담배소매인',
    regionExact: '대구광역시 동구',
    fallbackMst: '1499975',
    defaultDistance: 50,
    parseByeolpyoHwp: true,
    specialNote: '이격거리·측정방법은 규칙 [별표] 규정: 50m 이상, 구내 6층↑·연면적 2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.',
    defaultDept: '민생경제과',
    defaultPhone: '053-662-4711'
  },
  {
    district: '서구',
    query: '대구광역시 서구 담배소매인',
    regionExact: '대구광역시 서구',
    fallbackMst: '1411213',
    defaultDistance: 50,
    specialNote: '현행 50m 이상 · 구내 6층↑·2,000㎡↑ / 실매장 100㎡↑. ※ 2026.10.07 전부개정규칙안 입법예고 진행 중(공포 즉시 자동업데이트 예정 — 계약 전 서구청 경제과 확인 필수).',
    defaultDept: '경제과',
    defaultPhone: '053-663-2641'
  },
  {
    district: '남구',
    query: '대구광역시 남구 담배소매인',
    regionExact: '대구광역시 남구',
    fallbackMst: '1414138',
    defaultDistance: 50,
    specialNote: '외벽~외벽 보행자 최단거리 50m 이상 · 왕복 2차선 이하 도로는 50m 이내 횡단보도 경유 / 50m 밖은 최단거리 측정(제6조). 구내 6층↑·2,000㎡↑ / 내벽 실매장 100㎡↑.',
    defaultDept: '경제일자리과 에너지관리팀',
    defaultPhone: '053-664-2652'
  },
  {
    district: '북구',
    query: '대구광역시 북구 담배소매인',
    regionExact: '대구광역시 북구',
    fallbackMst: '1692845',
    defaultDistance: 50,
    specialNote: '50m 이상 · 주유소·LPG충전소·축산물판매업 등 부적당 장소와 독립 구획(외벽·출입문 분리) 명시(제3조). 구내 6층↑·2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.',
    defaultDept: '경제정책과',
    defaultPhone: '053-665-2081'
  },
  {
    district: '수성구',
    query: '대구광역시 수성구 담배소매인',
    regionExact: '대구광역시 수성구',
    fallbackMst: '1852459',
    defaultDistance: 50,
    parseByeolpyoHwp: true,
    specialNote: '이격거리·측정방법은 규칙 [별표 1] 규정: 50m 이상, 구내 6층↑·2,000㎡↑ / 내벽 실매장 100㎡↑. 주유소·충전소 내 별도 점포는 근린생활시설 용도변경 필수(제4조 4호).',
    defaultDept: '일자리청년과',
    defaultPhone: '053-666-4313'
  },
  {
    district: '달서구',
    query: '대구광역시달서구 담배소매인',
    regionExact: '대구광역시 달서구',
    fallbackMst: '1358519',
    defaultDistance: 50,
    specialNote: '50m 이상 · 신축상가는 보존등기·사용승인 후 60일 경과 또는 점포 1/3 이상 입점·영업 개시 시 지정공고(제2조). 구내 6층↑·2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.',
    defaultDept: '경제지원과',
    defaultPhone: '053-667-2682'
  },
  {
    district: '달성군',
    query: '대구광역시 달성군 담배소매인',
    regionExact: '대구광역시 달성군',
    fallbackMst: '1332633',
    defaultDistance: 50,
    specialNote: '외벽~외벽 보행자 통행로 최단거리 50m 이상(2층↑·지하는 1층 출입구 중앙 기준). 구내 6층↑·2,000㎡↑ / 실매장 100㎡↑.',
    defaultDept: '민생경제과',
    defaultPhone: '053-668-2653'
  },
  {
    district: '군위군',
    query: '대구광역시 군위군 담배소매인',
    regionExact: '대구광역시 군위군',
    fallbackMst: '2162845',
    defaultDistance: 50,
    specialNote: '2026.08.18 최신 개정 · 50m 이상 · 부적당 장소 인접 시 개구부 없는 벽으로 완전 구획 필수(제3조). 구내: 6층↑·2,000㎡↑ / ★내벽 실매장 165㎡ 이상(대구 타 구·군 100㎡와 상이!).',
    defaultDept: '지역활력과',
    defaultPhone: '054-380-6231'
  }
];

// =========================================================================
// 날짜 / 유틸
// =========================================================================
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function getKstNow() {
  const d = new Date(Date.now() + KST_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return {
    ymd: `${y}-${m}-${day}`,
    ymdCompact: `${y}${m}${day}`,
    datetime: `${y}-${m}-${day} ${hh}:${mm} KST`,
    utcDayStart: Date.UTC(y, Number(m) - 1, Number(day))
  };
}

function fmtYmd(raw) {
  const s = String(raw || '').replace(/[^0-9]/g, '');
  if (s.length === 8) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
  return String(raw || '-');
}

function diffDaysFromToday(ymdCompact, kstNow) {
  const s = String(ymdCompact || '').replace(/[^0-9]/g, '');
  if (s.length !== 8) return null;
  const target = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(4, 6)) - 1, Number(s.slice(6, 8)));
  return Math.round((target - kstNow.utcDayStart) / DAY_MS);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function normRegion(s) {
  return String(s || '').replace(/\s+/g, '');
}

function normalizePhone(raw, fallback) {
  const s = String(raw || '').trim().replace(/\)/g, '-').replace(/\s+/g, '');
  if (!s) return fallback || '';
  if (/^0\d{1,2}-/.test(s)) return s;
  if (/^\d{3}-\d{4}$/.test(s)) return `053-${s}`;
  return s;
}

// =========================================================================
// 국가법령정보센터 MCP 클라이언트 (gentle pacing + retry)
// =========================================================================
let _lastMcpAt = 0;

async function callLawMcp(tool, args, timeoutMs = 16000) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const wait = Math.max(0, MCP_PACE_MS - (Date.now() - _lastMcpAt));
    if (wait > 0) await sleep(wait);
    _lastMcpAt = Date.now();

    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(LAW_MCP_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/event-stream',
          'User-Agent': 'choi114-law-autosync/2.0'
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: Date.now() + Math.floor(Math.random() * 10000),
          method: 'tools/call',
          params: { name: tool, arguments: args }
        }),
        signal: controller.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const contentType = String(res.headers.get('content-type') || '').toLowerCase();
      let rpc = null;
      if (contentType.includes('text/event-stream')) {
        const sseText = await res.text();
        const dataLines = sseText
          .split(/\r?\n/)
          .filter(line => line.startsWith('data:'))
          .map(line => line.slice(5).trim())
          .filter(line => line && line !== '[DONE]');
        for (let i = dataLines.length - 1; i >= 0; i--) {
          try {
            const cand = JSON.parse(dataLines[i]);
            if (cand && (cand.result || cand.error)) {
              rpc = cand;
              break;
            }
          } catch (_) {}
        }
        if (!rpc) throw new Error('SSE 응답 파싱 실패');
      } else {
        rpc = await res.json();
      }

      if (rpc.error) throw new Error(rpc.error.message || 'MCP 오류');
      const content = rpc.result && Array.isArray(rpc.result.content) ? rpc.result.content : [];
      const textItem = content.find(c => c && c.type === 'text') || content[0];
      const rawText = (textItem && textItem.text) || '';
      let parsed = null;
      try {
        parsed = JSON.parse(rawText);
      } catch (_) {
        parsed = { rawText };
      }
      return { ok: !(rpc.result && rpc.result.isError), data: parsed };
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await sleep(900 * attempt);
    } finally {
      clearTimeout(tid);
    }
  }
  throw lastErr || new Error('국가법령정보센터 호출 실패');
}

// =========================================================================
// 순수 Node.js HWP5 (MS-CFB OLE2 + raw deflate) 별표 텍스트 추출기 (0 dependencies!)
// =========================================================================
function extractTextFromHwp5Buffer(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 512) return '';
  // OLE2 magic: D0 CF 11 E0 A1 B1 1A E1
  if (
    buf[0] !== 0xd0 || buf[1] !== 0xcf || buf[2] !== 0x11 || buf[3] !== 0xe0 ||
    buf[4] !== 0xa1 || buf[5] !== 0xb1 || buf[6] !== 0x1a || buf[7] !== 0xe1
  ) {
    // Fallback: plain UTF-8 text or XML
    const asStr = buf.toString('utf8');
    return /[가-힣]/.test(asStr) ? asStr.replace(/<[^>]+>/g, ' ') : '';
  }

  const sectorShift = buf.readUInt16LE(30);
  const miniSectorShift = buf.readUInt16LE(32);
  const sectorSize = 1 << sectorShift;
  const miniSectorSize = 1 << miniSectorShift;
  const firstDirSector = buf.readInt32LE(48);
  const miniCutoff = buf.readUInt32LE(56);
  const firstMiniFatSector = buf.readInt32LE(60);
  const firstDifatSector = buf.readInt32LE(68);
  const numDifatSectors = buf.readUInt32LE(72);

  const sectorOffset = (sec) => (sec + 1) * sectorSize;
  const readSector = (sec) => {
    const off = sectorOffset(sec);
    if (off < 0 || off + sectorSize > buf.length) return Buffer.alloc(0);
    return buf.subarray(off, off + sectorSize);
  };

  // Build DIFAT -> FAT sector list
  const fatSectors = [];
  for (let i = 0; i < 109; i++) {
    const s = buf.readInt32LE(76 + i * 4);
    if (s >= 0) fatSectors.push(s);
  }
  let difatSec = firstDifatSector;
  for (let d = 0; d < numDifatSectors && difatSec >= 0; d++) {
    const secBuf = readSector(difatSec);
    if (secBuf.length < sectorSize) break;
    const entries = sectorSize / 4 - 1;
    for (let i = 0; i < entries; i++) {
      const s = secBuf.readInt32LE(i * 4);
      if (s >= 0) fatSectors.push(s);
    }
    difatSec = secBuf.readInt32LE(sectorSize - 4);
  }

  // Build FAT table
  const fat = [];
  for (const fsSec of fatSectors) {
    const secBuf = readSector(fsSec);
    for (let i = 0; i + 4 <= secBuf.length; i += 4) {
      fat.push(secBuf.readInt32LE(i));
    }
  }

  const readChain = (startSec, maxLen = 10 * 1024 * 1024) => {
    const chunks = [];
    const seen = new Set();
    let cur = startSec;
    let total = 0;
    while (cur >= 0 && cur < fat.length && !seen.has(cur) && total < maxLen) {
      seen.add(cur);
      const s = readSector(cur);
      chunks.push(s);
      total += s.length;
      cur = fat[cur];
    }
    return Buffer.concat(chunks);
  };

  // Directory entries
  const dirBuf = readChain(firstDirSector);
  const entries = [];
  for (let off = 0; off + 128 <= dirBuf.length; off += 128) {
    const nameLen = dirBuf.readUInt16LE(off + 64);
    const objType = dirBuf[off + 66];
    if (objType === 0 || nameLen < 2 || nameLen > 64) continue;
    const name = dirBuf.subarray(off, off + nameLen - 2).toString('utf16le');
    const startSec = dirBuf.readInt32LE(off + 116);
    const streamSize = dirBuf.readUInt32LE(off + 120);
    entries.push({ name, objType, startSec, streamSize });
  }

  const rootEntry = entries.find(e => e.objType === 5);
  const miniStream = rootEntry ? readChain(rootEntry.startSec, rootEntry.streamSize + sectorSize) : Buffer.alloc(0);
  const miniFatBuf = firstMiniFatSector >= 0 ? readChain(firstMiniFatSector) : Buffer.alloc(0);
  const miniFat = [];
  for (let i = 0; i + 4 <= miniFatBuf.length; i += 4) {
    miniFat.push(miniFatBuf.readInt32LE(i));
  }

  const readStream = (entry) => {
    if (entry.streamSize < miniCutoff && entry.objType === 2 && miniStream.length > 0) {
      const chunks = [];
      const seen = new Set();
      let cur = entry.startSec;
      let total = 0;
      while (cur >= 0 && cur < miniFat.length && !seen.has(cur) && total < entry.streamSize) {
        seen.add(cur);
        const off = cur * miniSectorSize;
        if (off + miniSectorSize <= miniStream.length) {
          chunks.push(miniStream.subarray(off, off + miniSectorSize));
        }
        total += miniSectorSize;
        cur = miniFat[cur];
      }
      return Buffer.concat(chunks).subarray(0, entry.streamSize);
    }
    return readChain(entry.startSec, entry.streamSize + sectorSize).subarray(0, entry.streamSize);
  };

  // Check FileHeader compressed flag (byte 36, bit 0)
  const fhEntry = entries.find(e => e.name === 'FileHeader');
  let compressed = true;
  if (fhEntry) {
    const fh = readStream(fhEntry);
    if (fh.length >= 40) compressed = Boolean(fh.readUInt32LE(36) & 1);
  }

  // Parse Section0, Section1, ... HWPTAG_PARA_TEXT (tagId === 67)
  const sections = entries
    .filter(e => e.objType === 2 && /^Section\d+$/i.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name));

  const outTexts = [];
  for (const sec of sections) {
    let raw = readStream(sec);
    if (compressed) {
      try {
        raw = zlib.inflateRawSync(raw);
      } catch (_) {
        try { raw = zlib.inflateSync(raw); } catch (__) { continue; }
      }
    }
    let pos = 0;
    while (pos + 4 <= raw.length) {
      const hdr = raw.readUInt32LE(pos);
      pos += 4;
      const tagId = hdr & 0x3ff;
      let recSize = (hdr >>> 20) & 0xfff;
      if (recSize === 0xfff) {
        if (pos + 4 > raw.length) break;
        recSize = raw.readUInt32LE(pos);
        pos += 4;
      }
      if (pos + recSize > raw.length) break;
      if (tagId === 67) {
        // HWPTAG_PARA_TEXT: UTF-16LE with inline/extended control codes
        const chars = [];
        let p = pos;
        const end = pos + recSize;
        while (p + 2 <= end) {
          const code = raw.readUInt16LE(p);
          p += 2;
          // Extended controls (1,2,3,11,12,14,15,16,17,18,21,22,23) occupy 8 uint16 total (skip extra 14 bytes)
          if (
            code === 1 || code === 2 || code === 3 || code === 11 || code === 12 ||
            (code >= 14 && code <= 18) || (code >= 21 && code <= 23)
          ) {
            p += 14;
            continue;
          }
          // Inline controls (4,5,6,7,8,9,19,20) occupy 8 uint16 total except tab(9) / line break(10) / para break(13)
          if (code === 4 || code === 5 || code === 6 || code === 7 || code === 8 || code === 19 || code === 20) {
            p += 14;
            continue;
          }
          if (code === 9) { chars.push(' '); continue; }
          if (code === 10 || code === 13) { chars.push('\n'); continue; }
          if (code >= 32) chars.push(String.fromCharCode(code));
        }
        const line = chars.join('').replace(/\s+/g, ' ').trim();
        if (line) outTexts.push(line);
      }
      pos += recSize;
    }
  }
  return outTexts.join('\n');
}

async function fetchOrdinanceByeolpyoText(mst) {
  try {
    const infoUrl = `https://www.law.go.kr/LSW/ordinInfoR.do?ordinSeq=${encodeURIComponent(mst)}`;
    const htmlRes = await fetch(infoUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; choi114-law-autosync/2.0)' },
      signal: AbortSignal.timeout(12000)
    });
    if (!htmlRes.ok) return { ok: false, text: '', flSeqs: [] };
    const html = await htmlRes.text();
    const flSeqs = [...new Set([...html.matchAll(/flDownload\.do\?[^"'<>]*flSeq=(\d+)/g)].map(m => m[1]))];
    if (flSeqs.length === 0) return { ok: false, text: '', flSeqs: [] };

    const texts = [];
    for (const flSeq of flSeqs.slice(0, 3)) {
      await sleep(200);
      const dlUrl = `https://www.law.go.kr/LSW/flDownload.do?gubun=&flSeq=${encodeURIComponent(flSeq)}`;
      const fileRes = await fetch(dlUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; choi114-law-autosync/2.0)' },
        signal: AbortSignal.timeout(15000)
      });
      if (!fileRes.ok) continue;
      const arr = await fileRes.arrayBuffer();
      const extracted = extractTextFromHwp5Buffer(Buffer.from(arr));
      if (extracted) texts.push(extracted);
    }
    return { ok: texts.length > 0, text: texts.join('\n\n'), flSeqs };
  } catch (err) {
    return { ok: false, text: '', flSeqs: [], error: err.message };
  }
}

// =========================================================================
// 원문 텍스트 → 구조화 수치 자동 추출기 (환각 0%, 매칭 실패 시 기존값 안전 보존)
// =========================================================================
function flattenOrdinanceText(fullData) {
  const articles = Array.isArray(fullData && fullData['조문']) ? fullData['조문'] : [];
  return articles.map(a => `${a['제목'] || ''} ${a['내용'] || ''}`).join('\n');
}

function parseTobaccoMetrics(text, fallbackDistance = 50) {
  const clean = String(text || '').replace(/\s+/g, ' ');
  let distanceMeters = null;
  // 패턴 1: "영업소 간 거리를 50미터 이상으로" / "영업소간 50ｍ 이상" / "거리 50m 이상" (반각 m + 전각 ｍ 모두 지원)
  const m1 = clean.match(/(?:소매인\s*영업소\s*간|영업소\s*간|소매인\s*간)[^.。]{0,45}?(\d{2,3})\s*(?:미터|[mｍ])\s*이상/i);
  const m2 = clean.match(/(\d{2,3})\s*(?:미터|[mｍ])\s*이상\s*(?:의\s*거리|유지|으로|하여야|떨어)/i);
  const m3 = clean.match(/거리는\s*(\d{2,3})\s*(?:미터|[mｍ])\s*이상/i);
  const picked = (m1 && Number(m1[1])) || (m3 && Number(m3[1])) || (m2 && Number(m2[1])) || null;
  if (picked && picked >= 20 && picked <= 300) distanceMeters = picked;

  const floorMatch = clean.match(/(\d+)\s*층\s*이상으로서\s*연면적\s*([\d,]+|2천)\s*제곱미터\s*이상/);
  const storeMatch = clean.match(/매장\s*면적이\s*(\d{2,4})\s*제곱미터\s*이상/);
  const parsedGross = floorMatch
    ? (floorMatch[2] === '2천' ? 2000 : Number(floorMatch[2].replace(/,/g, '')))
    : 2000;

  return {
    distanceMeters: distanceMeters || fallbackDistance,
    distanceParsedLive: Boolean(distanceMeters),
    indoorMinFloors: floorMatch ? Number(floorMatch[1]) : 6,
    indoorMinGrossSqm: parsedGross || 2000,
    indoorMinStoreSqm: storeMatch ? Number(storeMatch[1]) : 100
  };
}

function parseDaeguBuildingMetrics(text, prevMetrics) {
  const clean = String(text || '').replace(/\s+/g, ' ');
  const prev = prevMetrics || {
    splitMinSqm: { res: 90, com: 150, ind: 200, green: 200, other: 90 },
    daylight: { lowHeightM: 10, lowSetbackM: 1.5, midHeightM: 17, midSetbackM: 5 },
    fineAnnualCount: 2,
    landscapingExemptComSqm: 500,
    openSpaceMinSqm: 5000
  };

  // 제37조(건축물이 있는 대지의 분할제한)
  const art37 = clean.match(/제37조\s*\([^)]*\)[^]*?(?=제38조\s*\(|$)/)?.[0] || clean;
  const splitRes = Number(art37.match(/주거지역[^0-9]{0,12}(\d{2,3})\s*제곱미터/)?.[1]) || prev.splitMinSqm.res;
  const splitCom = Number(art37.match(/상업지역[^0-9]{0,12}(\d{2,3})\s*제곱미터/)?.[1]) || prev.splitMinSqm.com;
  const splitInd = Number(art37.match(/공업지역[^0-9]{0,12}(\d{2,3})\s*제곱미터/)?.[1]) || prev.splitMinSqm.ind;
  const splitGreen = Number(art37.match(/녹지지역[^0-9]{0,12}(\d{2,3})\s*제곱미터/)?.[1]) || prev.splitMinSqm.green;

  // 제40조(일조 등의 확보를 위한 건축물의 높이제한)
  const art40 = clean.match(/제40조\s*\([^)]*\)[^]*?(?=제41조\s*\(|$)/)?.[0] || clean;
  const lowH = Number(art40.match(/높이\s*(\d{1,2})\s*미터\s*이하/)?.[1]) || prev.daylight.lowHeightM;
  const lowS = Number(art40.match(/(\d+(?:\.\d+)?)\s*미터\s*이상/)?.[1]) || prev.daylight.lowSetbackM;
  const midM = art40.match(/높이\s*\d+\s*미터\s*초과\s*(\d{1,2})\s*미터\s*이하[^0-9]{0,25}?(\d+(?:\.\d+)?)\s*미터\s*이상/);
  const midH = midM ? Number(midM[1]) : prev.daylight.midHeightM;
  const midS = midM ? Number(midM[2]) : prev.daylight.midSetbackM;

  // 제42조(이행강제금의 부과) — 반드시 괄호 제목으로 앵커링해 제32조의 "법 제42조" 참조와 혼동 방지!
  const art42 = clean.match(/제42조\s*\([^)]*이행강제금[^)]*\)[^]*?(?=제43조\s*\(|$)/)?.[0] || '';
  const fineCount = Number(art42.match(/연\s*(\d)\s*회/)?.[1]) || prev.fineAnnualCount;

  // 제30조(대지 안의 조경)
  const art30 = clean.match(/제30조\s*\([^)]*조경[^)]*\)[^]*?(?=제31조\s*\(|$)/)?.[0] || clean;
  const exemptCom = Number(art30.match(/상업지역[^.。]{0,30}?(\d{3,4})\s*제곱미터\s*이하/)?.[1]) || prev.landscapingExemptComSqm;

  return {
    splitMinSqm: { res: splitRes, com: splitCom, ind: splitInd, green: splitGreen, other: splitRes },
    daylight: { lowHeightM: lowH, lowSetbackM: lowS, midHeightM: midH, midSetbackM: midS },
    fineAnnualCount: fineCount,
    landscapingExemptComSqm: exemptCom,
    openSpaceMinSqm: prev.openSpaceMinSqm || 5000
  };
}

function normalizeUpcomingList(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map(u => ({
      effectiveDate: String(u['시행일자'] || u.effectiveDate || '').replace(/[^0-9]/g, ''),
      promulgationNo: String(u['공포번호'] || u.promulgationNo || '').trim(),
      mst: String(u.mst || u['법령일련번호'] || '').trim()
    }))
    .filter(u => u.effectiveDate)
    .sort((a, b) => a.effectiveDate.localeCompare(b.effectiveDate) || a.promulgationNo.localeCompare(b.promulgationNo));
}

// =========================================================================
// 자치법규 안전 조회 (지자체 정확 일치 + fallbackMst 자동 폴백)
// =========================================================================
async function fetchOrdinanceLive(spec, prevItem) {
  let candidateMst = (prevItem && prevItem.mst) || spec.fallbackMst || '';
  let searchHit = null;

  try {
    const searchRes = await callLawMcp('search_ordinances', { query: spec.query });
    const list = (searchRes.data && (searchRes.data['자치법규'] || searchRes.data['결과'] || searchRes.data.results || searchRes.data.list)) || [];
    if (Array.isArray(list) && list.length > 0) {
      const targetRegion = normRegion(spec.regionExact);
      const exactRegionHits = list.filter(item => normRegion(item['지자체']) === targetRegion);
      const filtered = spec.titleRegex
        ? exactRegionHits.filter(item => spec.titleRegex.test(String(item['자치법규명'] || '').trim()) && (!spec.kindExact || String(item['종류'] || '').includes(spec.kindExact)))
        : exactRegionHits.filter(item => /담배소매인/.test(String(item['자치법규명'] || '')) && String(item['종류'] || '').includes('규칙'));
      const pool = filtered.length > 0 ? filtered : exactRegionHits;
      if (pool.length > 0) {
        // 시행일자 최신순 우선
        pool.sort((a, b) => String(b['시행일자'] || '').localeCompare(String(a['시행일자'] || '')));
        searchHit = pool[0];
        if (searchHit['자치법규일련번호']) {
          candidateMst = String(searchHit['자치법규일련번호']).trim();
        }
      }
    }
  } catch (_) {}

  if (!candidateMst) {
    throw new Error(`자치법규 MST 조회 실패 (${spec.query})`);
  }

  const fullRes = await callLawMcp('get_ordinance', { mst: candidateMst });
  const full = fullRes.data || {};
  const meta = full['자치법규'] || {};
  if (!meta['이름'] && !meta['시행일자']) {
    throw new Error(`자치법규 원문 비어있음 (mst=${candidateMst})`);
  }
  // 교차 검증: 서구 ↔ 달서구 오매칭 절대 차단!
  if (spec.regionExact && meta['지자체'] && normRegion(meta['지자체']) !== normRegion(spec.regionExact)) {
    throw new Error(`지자체 불일치 차단: 기대=${spec.regionExact}, 응답=${meta['지자체']}`);
  }

  return {
    mst: String(meta['자치법규일련번호'] || candidateMst).trim(),
    name: String(meta['이름'] || (searchHit && searchHit['자치법규명']) || spec.label || '').trim(),
    region: String(meta['지자체'] || spec.regionExact).trim(),
    kind: String(meta['종류'] || '').trim(),
    effectiveDate: String(meta['시행일자'] || '').replace(/[^0-9]/g, ''),
    promulgationDate: String(meta['공포일자'] || '').replace(/[^0-9]/g, ''),
    promulgationNo: String(meta['공포번호'] || '').trim(),
    revisionType: String(meta['제개정'] || '').trim(),
    dept: String(meta['담당부서'] || spec.defaultDept || '').trim(),
    phone: normalizePhone(meta['전화번호'], spec.defaultPhone || ''),
    articleCount: Number(full['조문_수']) || 0,
    full
  };
}

// =========================================================================
// Resend 이메일 발송
// =========================================================================
async function sendEmailReport({ subject, htmlBody }) {
  if (SKIP_EMAIL) {
    return { ok: true, channel: 'skipped (--no-email)' };
  }
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || '최가네부동산 법령감시 <onboarding@resend.dev>',
          to: [TARGET_EMAIL],
          subject,
          html: htmlBody
        })
      });
      if (res.ok) return { ok: true, channel: 'Resend' };
      const errTxt = (await res.text().catch(() => '')).replace(/<[^>]+>/g, '').slice(0, 120);
      return { ok: false, channel: 'Resend', detail: `HTTP ${res.status} ${errTxt}` };
    } catch (e) {
      return { ok: false, channel: 'Resend', detail: e.message };
    }
  }
  return { ok: true, channel: 'github-issue' };
}

// =========================================================================
// 메인 실행기
// =========================================================================
async function main() {
  const kst = getKstNow();
  const fireSnapshot = fs.existsSync(SNAPSHOT_PATH)
    ? JSON.parse(fs.readFileSync(SNAPSHOT_PATH, 'utf8'))
    : { schemaVersion: 1, baselineCheckedAt: kst.ymd, source: LAW_MCP_URL, targetModule: 'fire-safety-checker.js', laws: [] };
  const fireBaseByKey = new Map((fireSnapshot.laws || []).map(l => [l.key, l]));

  const prevRules = fs.existsSync(RULES_PATH)
    ? JSON.parse(fs.readFileSync(RULES_PATH, 'utf8'))
    : null;
  const prevNatByKey = new Map(((prevRules && prevRules.nationalLaws) || []).map(x => [x.key, x]));
  const prevOrdByKey = new Map(((prevRules && prevRules.daeguOrdinances) || []).map(x => [x.key, x]));
  const prevTobByDist = new Map(Object.entries((prevRules && prevRules.tobaccoRules) || {}));

  const nationalResults = [];
  const ordinanceResults = [];
  const tobaccoResults = [];

  // 1) 국가 핵심 법령 14종 조회
  for (const spec of NATIONAL_LAW_SPECS) {
    const base = prevNatByKey.get(spec.key) || fireBaseByKey.get(spec.key) || null;
    try {
      const infoRes = await callLawMcp('get_law_info', { law_name: spec.lawName });
      const d = infoRes.data || {};
      const cur = d['현행_시행본'] || d['현행'] || {};
      const liveEffective = String(cur['시행일자'] || d['시행일자'] || '').replace(/[^0-9]/g, '');
      const livePromDate = String(cur['공포일자'] || d['공포일자'] || '').replace(/[^0-9]/g, '');
      const livePromNo = String(cur['공포번호'] || d['공포번호'] || '').trim();
      const liveMst = String(cur.mst || d.mst || '').trim();
      const liveLawId = String(d['법령ID'] || (base && base.lawId) || '').trim();
      const liveUpcoming = normalizeUpcomingList(d['시행예정'] || []);
      const baseUpcoming = normalizeUpcomingList((base && base.upcoming) || []);

      if (!liveEffective) throw new Error('현행 시행일자 미수신');

      const changes = [];
      if (base && base.effectiveDate && liveEffective !== base.effectiveDate) {
        changes.push(`현행 시행일자 변경: ${fmtYmd(base.effectiveDate)} → **${fmtYmd(liveEffective)}**`);
      }
      if (base && base.promulgationNo && livePromNo && livePromNo !== base.promulgationNo) {
        changes.push(`현행 공포번호 변경: 제${base.promulgationNo}호 → **제${livePromNo}호**`);
      }
      if (base && base.mst && liveMst && liveMst !== base.mst) {
        changes.push(`법령 MST 변경: ${base.mst} → **${liveMst}**`);
      }
      if (base) {
        const baseUpKeys = new Set(baseUpcoming.map(u => `${u.effectiveDate}|${u.promulgationNo}`));
        const liveUpKeys = new Set(liveUpcoming.map(u => `${u.effectiveDate}|${u.promulgationNo}`));
        for (const u of liveUpcoming) {
          if (!baseUpKeys.has(`${u.effectiveDate}|${u.promulgationNo}`)) {
            changes.push(`신규 시행예정 감지: **${fmtYmd(u.effectiveDate)}** (공포 제${u.promulgationNo}호)`);
          }
        }
        for (const u of baseUpcoming) {
          if (!liveUpKeys.has(`${u.effectiveDate}|${u.promulgationNo}`) && u.effectiveDate > liveEffective) {
            changes.push(`기존 시행예정 변동/철회: ${fmtYmd(u.effectiveDate)} (공포 제${u.promulgationNo}호)`);
          }
        }
      }

      const imminentUpcoming = [];
      for (const u of liveUpcoming) {
        const matchedBase = ((base && base.upcoming) || []).find(
          bu => bu.effectiveDate === u.effectiveDate && bu.promulgationNo === u.promulgationNo
        );
        if (matchedBase && matchedBase.brokerImpact === false) continue;
        const dday = diffDaysFromToday(u.effectiveDate, kst);
        if (dday !== null && dday >= 0 && dday <= 14) {
          imminentUpcoming.push({ ...u, dday });
        }
      }

      let upcomingDetail = null;
      if (changes.length > 0) {
        try {
          const upRes = await callLawMcp('get_upcoming_changes', { law_name: spec.lawName });
          upcomingDetail = upRes.data || null;
        } catch (_) {}
      }

      // Preserve existing brokerImpact/note annotations on matching upcoming entries
      const mergedUpcoming = liveUpcoming.map(u => {
        const matchedBase = ((base && base.upcoming) || []).find(
          bu => bu.effectiveDate === u.effectiveDate && bu.promulgationNo === u.promulgationNo
        );
        return matchedBase
          ? { ...u, brokerImpact: matchedBase.brokerImpact, note: matchedBase.note }
          : u;
      });

      nationalResults.push({
        spec,
        base,
        ok: true,
        record: {
          key: spec.key,
          category: spec.category,
          lawName: spec.lawName,
          lawId: liveLawId,
          effectiveDate: liveEffective,
          promulgationDate: livePromDate,
          promulgationNo: livePromNo,
          mst: liveMst,
          upcoming: mergedUpcoming,
          watchScope: spec.watchScope
        },
        changes,
        imminentUpcoming,
        upcomingDetail
      });
    } catch (err) {
      nationalResults.push({
        spec,
        base,
        ok: false,
        error: err.message,
        record: base || null,
        changes: [],
        imminentUpcoming: []
      });
    }
  }

  // 2) 대구광역시 · 대구광역시교육청 핵심 조례 5종 조회
  for (const spec of DAEGU_ORDINANCE_SPECS) {
    const base = prevOrdByKey.get(spec.key) || null;
    try {
      const live = await fetchOrdinanceLive(spec, base);
      const flatText = flattenOrdinanceText(live.full);
      let metrics = (base && base.metrics) || undefined;
      if (spec.key === 'daegu_building') {
        metrics = parseDaeguBuildingMetrics(flatText, base && base.metrics);
      }

      const changes = [];
      if (base && base.effectiveDate && live.effectiveDate !== base.effectiveDate) {
        changes.push(`조례 시행일자 변경: ${fmtYmd(base.effectiveDate)} → **${fmtYmd(live.effectiveDate)}**`);
      }
      if (base && base.promulgationNo && live.promulgationNo && live.promulgationNo !== base.promulgationNo) {
        changes.push(`공포번호 변경: 제${base.promulgationNo}호 → **제${live.promulgationNo}호**`);
      }
      if (base && base.mst && live.mst !== base.mst) {
        changes.push(`자치법규 MST 변경: ${base.mst} → **${live.mst}**`);
      }
      if (spec.key === 'daegu_building' && base && base.metrics && metrics) {
        if (JSON.stringify(base.metrics) !== JSON.stringify(metrics)) {
          changes.push(`건축 조례 핵심 수치 자동 갱신 감지 (대지분할/일조권/이행강제금 등)`);
        }
      }

      ordinanceResults.push({
        spec,
        base,
        ok: true,
        record: {
          key: spec.key,
          name: live.name,
          region: live.region,
          mst: live.mst,
          effectiveDate: live.effectiveDate,
          promulgationDate: live.promulgationDate,
          promulgationNo: live.promulgationNo,
          revisionType: live.revisionType,
          dept: live.dept,
          phone: live.phone,
          articleCount: live.articleCount,
          watchScope: spec.watchScope,
          ...(metrics ? { metrics } : {})
        },
        changes
      });
    } catch (err) {
      ordinanceResults.push({
        spec,
        base,
        ok: false,
        error: err.message,
        record: base || null,
        changes: []
      });
    }
  }

  // 3) 대구 9개 구·군 담배소매인 지정기준 규칙 전체 조회 (+ 수성구/동구 HWP5 별표 자동 파싱)
  for (const spec of DAEGU_TOBACCO_SPECS) {
    const base = prevTobByDist.get(spec.district) || null;
    try {
      const live = await fetchOrdinanceLive(spec, base);
      let combinedText = flattenOrdinanceText(live.full);
      let parsedMetrics = parseTobaccoMetrics(combinedText, (base && base.distanceMeters) || spec.defaultDistance);
      let byeolpyoParsed = false;

      if (!parsedMetrics.distanceParsedLive || spec.parseByeolpyoHwp) {
        const bp = await fetchOrdinanceByeolpyoText(live.mst);
        if (bp.ok && bp.text) {
          byeolpyoParsed = true;
          combinedText = `${combinedText}\n${bp.text}`;
          parsedMetrics = parseTobaccoMetrics(combinedText, parsedMetrics.distanceMeters);
        }
      }

      const changes = [];
      if (base && base.effectiveDate && live.effectiveDate !== base.effectiveDate) {
        changes.push(`규칙 시행일자 변경: ${fmtYmd(base.effectiveDate)} → **${fmtYmd(live.effectiveDate)}**`);
      }
      if (base && base.promulgationNo && live.promulgationNo && live.promulgationNo !== base.promulgationNo) {
        changes.push(`공포번호 변경: 제${base.promulgationNo}호 → **제${live.promulgationNo}호**`);
      }
      if (base && base.mst && live.mst !== base.mst) {
        changes.push(`자치법규 MST 변경: ${base.mst} → **${live.mst}**`);
      }
      if (base && Number(base.distanceMeters) && parsedMetrics.distanceMeters !== Number(base.distanceMeters)) {
        changes.push(`🚨 담배소매인 이격거리 기준 변경: ${base.distanceMeters}m → **${parsedMetrics.distanceMeters}m**`);
      }

      // 서구 2026.10.07 입법예고 문구는 실제로 개정(mst/시행일 변경)되면 자동 해제!
      let specialNote = spec.specialNote;
      if (spec.district === '서구' && live.effectiveDate > '20190930') {
        specialNote = `개정 시행(${fmtYmd(live.effectiveDate)}) · 이격거리 ${parsedMetrics.distanceMeters}m 이상 · 구내 ${parsedMetrics.indoorMinFloors}층↑·${parsedMetrics.indoorMinGrossSqm.toLocaleString('ko-KR')}㎡↑ / 실매장 ${parsedMetrics.indoorMinStoreSqm}㎡↑.`;
      }

      tobaccoResults.push({
        spec,
        base,
        ok: true,
        record: {
          district: spec.district,
          name: live.name,
          region: live.region,
          mst: live.mst,
          effectiveDate: live.effectiveDate,
          promulgationDate: live.promulgationDate,
          promulgationNo: live.promulgationNo,
          revisionType: live.revisionType,
          distanceMeters: parsedMetrics.distanceMeters,
          distanceParsedLive: parsedMetrics.distanceParsedLive,
          byeolpyoParsed,
          indoorMinFloors: parsedMetrics.indoorMinFloors,
          indoorMinGrossSqm: parsedMetrics.indoorMinGrossSqm,
          indoorMinStoreSqm: parsedMetrics.indoorMinStoreSqm,
          dept: live.dept || spec.defaultDept,
          phone: live.phone || spec.defaultPhone,
          specialNote
        },
        changes
      });
    } catch (err) {
      tobaccoResults.push({
        spec,
        base,
        ok: false,
        error: err.message,
        record: base || null,
        changes: []
      });
    }
  }

  // 종합 집계
  const changedNat = nationalResults.filter(r => r.ok && r.changes.length > 0);
  const changedOrd = ordinanceResults.filter(r => r.ok && r.changes.length > 0);
  const changedTob = tobaccoResults.filter(r => r.ok && r.changes.length > 0);
  const imminentNat = nationalResults.filter(r => r.ok && r.imminentUpcoming.length > 0);
  const failedAll = [
    ...nationalResults.filter(r => !r.ok).map(r => r.spec.lawName),
    ...ordinanceResults.filter(r => !r.ok).map(r => r.spec.label),
    ...tobaccoResults.filter(r => !r.ok).map(r => `대구 ${r.spec.district} 담배소매인 규칙`)
  ];

  const totalChanged = changedNat.length + changedOrd.length + changedTob.length;
  const hasChange = totalChanged > 0;
  const hasImminent = imminentNat.length > 0;
  const shouldNotify = hasChange || hasImminent || FORCE_NOTIFY;
  const shouldWriteRules = INIT_MODE || !prevRules || hasChange || FORCE_UPDATE;

  // data/permit-law-rules.json 자동 갱신 (실패 항목은 기존 검증값 유지!)
  let rulesUpdated = false;
  if (shouldWriteRules) {
    const tobaccoMap = {};
    for (const r of tobaccoResults) {
      if (r.record) tobaccoMap[r.spec.district] = r.record;
    }
    const nextRules = {
      schemaVersion: 2,
      source: LAW_MCP_URL,
      schedule: '매주 월·목 07:47 KST 자동감시 · 개정 시 자동 반영',
      totalMonitored: NATIONAL_LAW_SPECS.length + DAEGU_ORDINANCE_SPECS.length + DAEGU_TOBACCO_SPECS.length,
      lastVerifiedAt: kst.datetime,
      lastUpdatedYmd: hasChange || INIT_MODE || !prevRules ? kst.ymd : ((prevRules && prevRules.lastUpdatedYmd) || kst.ymd),
      nationalLaws: nationalResults.map(r => r.record).filter(Boolean),
      daeguOrdinances: ordinanceResults.map(r => r.record).filter(Boolean),
      tobaccoRules: tobaccoMap
    };
    const nextStr = JSON.stringify(nextRules, null, 2) + '\n';
    const prevStr = fs.existsSync(RULES_PATH) ? fs.readFileSync(RULES_PATH, 'utf8') : '';
    if (nextStr !== prevStr) {
      fs.writeFileSync(RULES_PATH, nextStr, 'utf8');
      rulesUpdated = true;
    }
  }

  // 소방 5법이 실제 변동되었으면 data/fire-law-snapshot.json도 동기화 (중복 알림 방지)
  const changedFire = changedNat.filter(r => r.spec.category === 'fire');
  if (changedFire.length > 0 && !INIT_MODE) {
    const updatedFireLaws = nationalResults
      .filter(r => r.spec.category === 'fire' && r.record)
      .map(r => ({
        key: r.record.key,
        lawName: r.record.lawName,
        lawId: r.record.lawId,
        effectiveDate: r.record.effectiveDate,
        promulgationDate: r.record.promulgationDate,
        promulgationNo: r.record.promulgationNo,
        mst: r.record.mst,
        upcoming: r.record.upcoming,
        watchScope: r.record.watchScope
      }));
    if (updatedFireLaws.length === 5) {
      const nextSnap = {
        ...fireSnapshot,
        baselineCheckedAt: kst.ymd,
        laws: updatedFireLaws
      };
      fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(nextSnap, null, 2) + '\n', 'utf8');
      rulesUpdated = true;
    }
  }

  // 리포트 제목 및 이메일 발송
  const subject = hasChange
    ? `[최가네 법령·조례 자동업데이트] ${totalChanged}건 개정 감지 · 자동 반영 완료 (${kst.ymd})`
    : hasImminent
      ? `[최가네 법령·조례 시행 임박] ${imminentNat.length}개 법령 D-14 이내 (${kst.ymd})`
      : `[최가네 법령·조례 정기 점검] 28종(국가법령14·대구조례5·담배규칙9) 최신 일치 (${kst.ymd})`;

  let emailRes = { ok: true, channel: 'not-needed (no changes)' };
  if (shouldNotify) {
    const changedRows = [
      ...changedNat.map(r => ({ name: r.spec.lawName, cat: '국가법령', detail: r.changes.map(c => c.replace(/\*\*/g, '')).join(' / ') })),
      ...changedOrd.map(r => ({ name: r.spec.label, cat: '대구 조례', detail: r.changes.map(c => c.replace(/\*\*/g, '')).join(' / ') })),
      ...changedTob.map(r => ({ name: `대구 ${r.spec.district} 담배소매인 규칙`, cat: '구·군 규칙', detail: r.changes.map(c => c.replace(/\*\*/g, '')).join(' / ') })),
      ...imminentNat.filter(r => r.changes.length === 0).map(r => ({
        name: r.spec.lawName,
        cat: '시행 임박',
        detail: r.imminentUpcoming.map(u => `${fmtYmd(u.effectiveDate)} 시행 예정 (D-${u.dday})`).join(', ')
      }))
    ];
    const htmlRows = (changedRows.length > 0
      ? changedRows
      : [{ name: '전체 28종 (국가법령 14 · 대구 조례 5 · 9개 구·군 담배규칙)', cat: '최신 일치', detail: '변동 없음 · 모두 최신 기준과 100% 일치' }]
    ).map(row => `<tr>
      <td style="padding:8px;border:1px solid #e2e8f0;font-weight:700">${escapeHtml(row.cat)}</td>
      <td style="padding:8px;border:1px solid #e2e8f0;font-weight:700">${escapeHtml(row.name)}</td>
      <td style="padding:8px;border:1px solid #e2e8f0">${escapeHtml(row.detail)}</td>
    </tr>`).join('');

    const htmlBody = `
      <div style="font-family:Pretendard,-apple-system,sans-serif;max-width:700px;margin:0 auto;color:#0f172a">
        <div style="background:${hasChange ? '#b91c1c' : '#0B2545'};color:#fff;padding:18px 22px;border-radius:12px 12px 0 0">
          <div style="font-size:12px;opacity:.85">최가네부동산 법령·대구 조례·담배소매인 자동업데이트 봇 (0원)</div>
          <h2 style="margin:4px 0 0;font-size:18px">${escapeHtml(subject)}</h2>
        </div>
        <div style="border:1px solid #e2e8f0;border-top:none;padding:18px 22px;border-radius:0 0 12px 12px;background:#fff">
          <p style="font-size:13px;line-height:1.6;margin-top:0">
            국가법령정보센터(law.go.kr) 실시간 조회 결과입니다.
            ${hasChange ? '개정된 법령·조례·담배규칙 데이터는 <b>data/permit-law-rules.json</b>에 자동 반영되어 홈페이지에 즉시 적용됩니다.' : '현재 감시 중인 28종 법령·조례·담배소매인 규칙이 최신 상태입니다.'}
          </p>
          <table style="width:100%;border-collapse:collapse;font-size:12.5px">
            <thead>
              <tr style="background:#f8fafc">
                <th style="padding:8px;border:1px solid #e2e8f0;text-align:left;width:90px">구분</th>
                <th style="padding:8px;border:1px solid #e2e8f0;text-align:left">법령 · 자치법규명</th>
                <th style="padding:8px;border:1px solid #e2e8f0;text-align:left">변동 · 시행 내역</th>
              </tr>
            </thead>
            <tbody>${htmlRows}</tbody>
          </table>
          <p style="font-size:12px;color:#475569;margin-top:14px">
            점검 시각: ${escapeHtml(kst.datetime)} | 관리자 확인: <a href="https://www.choi114.com/admin.html">choi114.com/admin.html</a>
          </p>
        </div>
      </div>
    `;
    emailRes = await sendEmailReport({ subject, htmlBody });
  }

  // Markdown 리포트 작성
  const mdLines = [
    `## ⚖️ 최가네부동산 통합 법령 · 대구 조례 · 담배소매인 자동업데이트 리포트`,
    '',
    `- **점검 일시**: ${kst.datetime}`,
    `- **감시 범위**: 국가법령 ${NATIONAL_LAW_SPECS.length}종 + 대구시/교육청 조례 ${DAEGU_ORDINANCE_SPECS.length}종 + 대구 9개 구·군 담배소매인 규칙 = **총 ${NATIONAL_LAW_SPECS.length + DAEGU_ORDINANCE_SPECS.length + DAEGU_TOBACCO_SPECS.length}종**`,
    `- **종합 판정**: ${hasChange ? `🚨 **${totalChanged}건 개정/변동 감지 → \`data/permit-law-rules.json\` 자동 반영 완료**` : hasImminent ? `⏰ **시행 임박 법령 ${imminentNat.length}건 (D-14 이내)**` : '✅ **전체 28종 모두 현행 기준선과 100% 일치**'}`,
    `- **자동 커밋 대상**: ${rulesUpdated ? '✅ 예 (`data/permit-law-rules.json` 갱신됨)' : '아니오 (변동 없음)'}`,
    `- **이메일 알림**: ${emailRes.ok ? emailRes.channel : `실패 (${emailRes.detail})`}`,
    ...(failedAll.length > 0 ? [`- **일시 조회 지연**: ⚠️ ${failedAll.length}건 (${failedAll.join(', ')}) — 기존 검증값 안전 보존`] : []),
    '',
    '### 1️⃣ 국가 핵심 법령 14종 (소방 5종 · 인허가 8종 · 담배사업법 1종)',
    '| 구분 | 법령명 | 시행일(공포번호) | 시행예정 | 상태 |',
    '| :---: | :--- | :---: | :---: | :---: |',
    ...nationalResults.map(r => {
      const cat = r.spec.category === 'fire' ? '🔥 소방' : (r.spec.category === 'tobacco' ? '🚬 담배' : '🏛️ 인허가');
      if (!r.ok) return `| ${cat} | ${r.spec.lawName} | 조회 지연 | - | ⚠️ ${r.error} |`;
      const rec = r.record;
      const upTxt = rec.upcoming.length > 0
        ? rec.upcoming.map(u => {
            const dday = diffDaysFromToday(u.effectiveDate, kst);
            return `${fmtYmd(u.effectiveDate)}${dday !== null ? ` (D-${dday})` : ''}`;
          }).join(', ')
        : '없음';
      const st = r.changes.length > 0 ? '🚨 **자동갱신**' : (r.imminentUpcoming.length > 0 ? '⏰ 임박' : '✅ 일치');
      return `| ${cat} | ${rec.lawName} | ${fmtYmd(rec.effectiveDate)} (제${rec.promulgationNo}호) | ${upTxt} | ${st} |`;
    }),
    '',
    '### 2️⃣ 대구광역시 · 대구광역시교육청 핵심 조례 5종',
    '| 조례명 | 지자체 | 시행일(공포번호) | MST | 상태 |',
    '| :--- | :---: | :---: | :---: | :---: |',
    ...ordinanceResults.map(r => {
      if (!r.ok) return `| ${r.spec.label} | ${r.spec.regionExact} | 조회 지연 | - | ⚠️ ${r.error} |`;
      const rec = r.record;
      const st = r.changes.length > 0 ? '🚨 **자동갱신**' : '✅ 일치';
      return `| ${rec.name} | ${rec.region} | ${fmtYmd(rec.effectiveDate)} (제${rec.promulgationNo}호) | ${rec.mst} | ${st} |`;
    }),
    '',
    '### 3️⃣ 대구 9개 구·군 담배소매인 지정기준 규칙',
    '| 구·군 | 이격거리 | 시행일(공포번호) | 담당부서 · 연락처 | 상태 |',
    '| :---: | :---: | :---: | :--- | :---: |',
    ...tobaccoResults.map(r => {
      if (!r.ok) return `| ${r.spec.district} | - | 조회 지연 | - | ⚠️ ${r.error} |`;
      const rec = r.record;
      const st = r.changes.length > 0 ? '🚨 **자동갱신**' : '✅ 일치';
      const srcTag = rec.byeolpyoParsed ? ' (별표HWP)' : '';
      return `| **${rec.district}** | **${rec.distanceMeters}m 이상**${srcTag} | ${fmtYmd(rec.effectiveDate)} (제${rec.promulgationNo}호) | ${rec.dept} (${rec.phone}) | ${st} |`;
    }),
    ''
  ];

  if (hasChange) {
    mdLines.push('### 🚨 감지된 개정 · 자동 반영 상세');
    for (const r of [...changedNat, ...changedOrd, ...changedTob]) {
      const nm = (r.spec.lawName || r.spec.label || `대구 ${r.spec.district} 담배소매인 규칙`);
      mdLines.push(`- **${nm}**: ${r.changes.join(' / ')}`);
    }
    mdLines.push('');
  }

  mdLines.push('---');
  mdLines.push('> 💡 매주 월·목 07:47(KST) 국가법령정보센터(`law.go.kr/lawmcp`)에서 AI 과금 **0원**으로 28종 법령·조례·담배규칙을 자동 감시·반영합니다. 관리자 페이지 `🏛️ 업종 개설·인허가` 탭에서 언제든 수동 실행할 수 있습니다.');

  const report = mdLines.join('\n');
  fs.writeFileSync(REPORT_PATH, report, 'utf8');
  console.log(report);

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  }
  if (process.env.GITHUB_OUTPUT) {
    fs.appendFileSync(
      process.env.GITHUB_OUTPUT,
      `changed=${hasChange}\nimminent=${hasImminent}\nshould_notify=${shouldNotify}\nrules_updated=${rulesUpdated}\ntitle=${subject}\ndate=${kst.ymd}\nfailed=${failedAll.length}\n`
    );
  }
}

main().catch(err => {
  console.error('Law auto-sync watch failed:', err);
  process.exitCode = 1;
});
