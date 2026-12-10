// =========================================================================
// 대구광역시 · 경산시 건축물대장 사용승인일 → 건물 주소 역검색 엔진 (building-finder.js)
// 데이터 출처: 국토교통부 건축HUB (https://www.hub.go.kr/) 건축물대장 표제부 · 총괄표제부
// 공용 모듈: admin.html (AI 중개 실무 센터) 및 building-finder.html (독립 실행 페이지) 공용
// =========================================================================
(function () {
    'use strict';

    const DEFAULT_MIRRORS = [
        'https://cdn.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main/data/building-ledger',
        'https://fastly.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main/data/building-ledger',
        'https://raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main/data/building-ledger'
    ];

    const REGION_ORDER = [
        '27260', // 대구 수성구
        '27110', // 대구 중구
        '27140', // 대구 동구
        '27230', // 대구 북구
        '27290', // 대구 달서구
        '27200', // 대구 남구
        '27170', // 대구 서구
        '27710', // 대구 달성군
        '27720', // 대구 군위군
        '47290'  // 경북 경산시
    ];

    const PURPOSE_GROUPS = [
        { id: '', label: '전체 주용도' },
        { id: '근린', label: '근린생활시설 (상가·1종/2종)' },
        { id: '단독', label: '단독·다가구·상가주택' },
        { id: '공동', label: '공동주택 (아파트·다세대·연립)' },
        { id: '업무', label: '업무시설 (오피스텔·사무소)' },
        { id: '공장창고', label: '공장 · 창고시설' },
        { id: '숙박의료교육', label: '숙박 · 의료 · 교육연구' },
        { id: '기타', label: '기타 용도' }
    ];

    const FLAG_META = {
        0: { label: '일반', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
        1: { label: '집합', cls: 'bg-blue-50 text-[#003891] border-blue-200' },
        2: { label: '일반·부속', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
        3: { label: '집합·부속', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
        4: { label: '총괄(일반)', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
        5: { label: '총괄(집합)', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' }
    };

    const PAGE_SIZE = 50;
    const FONT_SCALE_STORAGE_KEY = 'choi_suite_font_scale_v1';

    let _meta = null;
    let _metaPromise = null;
    const _shardCache = new Map();
    const _shardInFlight = new Map();

    // Active mounted state per container prefix
    const _instances = new Map();

    // Shared font-scale bridge: delegate cleanly to global ui-scale.js when present (no conflicting CSS overrides or duplicate toolbars)
    function ensureSuiteFontScaleCss() {
        if (window.__uiScaleLoaded) return;
        if (document.getElementById('choi-suite-font-scale-css')) return;
        const st = document.createElement('style');
        st.id = 'choi-suite-font-scale-css';
        st.textContent = `
            .choi-scalable.scale-md .text-xs { font-size: 13.5px !important; line-height: 1.55 !important; }
            .choi-scalable.scale-md .text-sm { font-size: 15px !important; line-height: 1.6 !important; }
            .choi-scalable.scale-lg .text-xs { font-size: 15px !important; line-height: 1.65 !important; }
            .choi-scalable.scale-lg .text-sm { font-size: 16.5px !important; line-height: 1.7 !important; }
            .choi-scalable.scale-xl .text-xs { font-size: 17px !important; line-height: 1.7 !important; }
            .choi-scalable.scale-xl .text-sm { font-size: 19px !important; line-height: 1.75 !important; }
        `;
        document.head.appendChild(st);
    }

    function getSavedFontScale() {
        if (typeof window.getUiFontLevel === 'function') return window.getUiFontLevel();
        try {
            const v = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
            if (v === 'md' || v === 'lg' || v === 'xl') return v;
        } catch (_) {}
        return 'lg';
    }

    function applyGlobalSuiteFontScale(scale) {
        const clean = (scale === 'sm' || scale === 'md' || scale === 'lg' || scale === 'xl') ? scale : 'md';
        if (typeof window.setUiFontLevel === 'function') {
            window.setUiFontLevel(clean);
            return;
        }
        try { localStorage.setItem(FONT_SCALE_STORAGE_KEY, clean); } catch (_) {}
        document.querySelectorAll('.choi-scalable').forEach(el => {
            el.classList.remove('scale-md', 'scale-lg', 'scale-xl');
            el.classList.add(`scale-${clean}`);
        });
    }
    if (typeof window.applyGlobalSuiteFontScale !== 'function') {
        window.applyGlobalSuiteFontScale = applyGlobalSuiteFontScale;
    }

    function renderFontScaleToolbar() {
        // Unified global "가 글자 크기" control from ui-scale.js handles all pages without duplicate controls
        if (window.__uiScaleLoaded) return '';
        const cur = getSavedFontScale();
        const mk = (sc, lbl) => {
            const cls = sc === cur
                ? 'choi-font-scale-btn px-2.5 py-1 rounded-lg bg-[#0B2545] text-white font-black text-xs whitespace-nowrap cursor-pointer transition'
                : 'choi-font-scale-btn px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs whitespace-nowrap cursor-pointer transition';
            return `<button type="button" data-scale="${sc}" onclick="window.applyGlobalSuiteFontScale('${sc}')" class="${cls}">${lbl}</button>`;
        };
        return `
            <div class="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 shrink-0" role="group" aria-label="글자 크기 조절">
                <span class="px-1.5 text-[11px] font-extrabold text-slate-500 whitespace-nowrap">글자크기</span>
                ${mk('md', '보통')}
                ${mk('lg', '크게')}
                ${mk('xl', '아주 크게')}
            </div>`;
    }

    function getMirrors() {
        const list = [];
        if (typeof window.BUILDING_LEDGER_BASE_URL === 'string' && window.BUILDING_LEDGER_BASE_URL.trim()) {
            list.push(window.BUILDING_LEDGER_BASE_URL.trim().replace(/\/+$/, ''));
        }
        DEFAULT_MIRRORS.forEach(u => list.push(u));
        return list;
    }

    async function fetchJsonWithMirrors(relPath, preferFresh) {
        const mirrors = getMirrors();
        // When preferFresh is true (for tiny meta.json), try raw.githubusercontent.com first so bi-monthly updates reflect immediately
        const ordered = preferFresh
            ? [...mirrors.filter(u => u.includes('raw.githubusercontent.com')), ...mirrors.filter(u => !u.includes('raw.githubusercontent.com'))]
            : mirrors;
        let lastErr = null;
        for (const base of ordered) {
            const url = `${base}/${relPath}`;
            try {
                const res = await fetch(url, { cache: preferFresh ? 'no-cache' : 'default' });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return await res.json();
            } catch (e) {
                lastErr = e;
            }
        }
        throw lastErr || new Error(`데이터 로드 실패: ${relPath}`);
    }

    async function loadMeta() {
        if (_meta) return _meta;
        if (!_metaPromise) {
            const hourKey = Math.floor(Date.now() / 3600000);
            _metaPromise = fetchJsonWithMirrors(`meta.json?t=${hourKey}`, true)
                .then(data => { _meta = data; return data; })
                .catch(err => { _metaPromise = null; throw err; });
        }
        return _metaPromise;
    }

    async function loadShard(shardKey) {
        if (_shardCache.has(shardKey)) return _shardCache.get(shardKey);
        if (_shardInFlight.has(shardKey)) return _shardInFlight.get(shardKey);
        const meta = await loadMeta();
        const info = meta && meta.shards && meta.shards[shardKey];
        if (!info) return null;
        const verTag = meta.dataMonth ? `?m=${encodeURIComponent(meta.dataMonth)}` : '';
        const p = fetchJsonWithMirrors(`${info.file}${verTag}`, false)
            .then(data => {
                _shardCache.set(shardKey, data);
                _shardInFlight.delete(shardKey);
                return data;
            })
            .catch(err => {
                _shardInFlight.delete(shardKey);
                throw err;
            });
        _shardInFlight.set(shardKey, p);
        return p;
    }

    function escHtml(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function notify(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
            return;
        }
        let el = document.getElementById('bf-floating-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'bf-floating-toast';
            el.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);z-index:99999;background:#0B2545;color:#fff;padding:11px 20px;border-radius:12px;font-size:13px;font-weight:700;box-shadow:0 10px 30px rgba(11,37,69,0.28);transition:opacity 0.25s;pointer-events:none;max-width:92vw;text-align:center;';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.style.opacity = '1';
        clearTimeout(el._timer);
        el._timer = setTimeout(() => { el.style.opacity = '0'; }, 2400);
    }

    function copyText(text, msg) {
        if (!text) return;
        const okMsg = msg || '복사되었습니다!';
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(() => notify(okMsg)).catch(() => fallbackCopy(text, okMsg));
        } else {
            fallbackCopy(text, okMsg);
        }
    }

    function fallbackCopy(text, msg) {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (_) {}
        document.body.removeChild(ta);
        notify(msg);
    }

    /**
     * Parse flexible Korean/numeric approval date strings:
     *   "2018-05-23", "2018.05.23", "2018. 5. 23.", "2018/5/23",
     *   "20180523", "180523", "2018년 5월 23일",
     *   "2018-05", "201805", "2018년 5월", "2018"
     * Returns { kind: 'day'|'month'|'year', y, m, d, ymd, display } or null.
     */
    function parseFlexibleDate(raw) {
        const s = String(raw || '').trim();
        if (!s) return null;

        // 1) Compact digits: YYYYMMDD (8), YYMMDD (6 -> check valid), YYYYMM (6), YYYY (4)
        const digitsOnly = s.replace(/\s+/g, '');
        if (/^\d{8}$/.test(digitsOnly)) {
            const y = +digitsOnly.slice(0, 4), m = +digitsOnly.slice(4, 6), d = +digitsOnly.slice(6, 8);
            if (isValidYMD(y, m, d)) return makeDay(y, m, d);
            return null;
        }
        if (/^\d{6}$/.test(digitsOnly)) {
            const head4 = +digitsOnly.slice(0, 4);
            const tail2 = +digitsOnly.slice(4, 6);
            // Compact YYYYMM for realistic modern years (1950~2029); keeps 19MMDD (e.g. 190512 -> 2019-05-12) as YYMMDD
            if (head4 >= 1950 && head4 <= 2029 && tail2 >= 1 && tail2 <= 12) {
                return makeMonth(head4, tail2);
            }
            // Otherwise treat as YYMMDD
            const yy = +digitsOnly.slice(0, 2);
            const mm = +digitsOnly.slice(2, 4);
            const dd = +digitsOnly.slice(4, 6);
            const fullY = yy <= 29 ? 2000 + yy : 1900 + yy;
            if (isValidYMD(fullY, mm, dd)) return makeDay(fullY, mm, dd);
            return null;
        }
        if (/^\d{4}$/.test(digitsOnly)) {
            const y = +digitsOnly;
            if (y >= 1900 && y <= 2029) return makeYear(y);
            return null;
        }

        // 2) Separated formats: 2018-5-23, 2018. 05. 23., 2018년 5월 23일, 18.05.23
        const nums = s.match(/\d+/g);
        if (!nums) return null;
        if (nums.length >= 3) {
            let y = +nums[0];
            if (nums[0].length === 2) y = y <= 29 ? 2000 + y : 1900 + y;
            const m = +nums[1], d = +nums[2];
            if (isValidYMD(y, m, d)) return makeDay(y, m, d);
            return null;
        }
        if (nums.length === 2) {
            let y = +nums[0];
            if (nums[0].length === 2) y = y <= 29 ? 2000 + y : 1900 + y;
            const m = +nums[1];
            if (y >= 1900 && y <= 2029 && m >= 1 && m <= 12) return makeMonth(y, m);
            return null;
        }
        if (nums.length === 1 && nums[0].length === 4) {
            const y = +nums[0];
            if (y >= 1900 && y <= 2029) return makeYear(y);
        }
        return null;
    }

    function isValidYMD(y, m, d) {
        if (y < 1900 || y > 2029 || m < 1 || m > 12 || d < 1 || d > 31) return false;
        const dt = new Date(Date.UTC(y, m - 1, d));
        return dt.getUTCFullYear() === y && (dt.getUTCMonth() + 1) === m && dt.getUTCDate() === d;
    }

    function pad2(n) { return String(n).padStart(2, '0'); }

    function makeDay(y, m, d) {
        const ymd = `${y}${pad2(m)}${pad2(d)}`;
        return {
            kind: 'day', y, m, d, ymd,
            iso: `${y}-${pad2(m)}-${pad2(d)}`,
            display: `${y}년 ${m}월 ${d}일`
        };
    }

    function makeMonth(y, m) {
        return {
            kind: 'month', y, m, d: 0,
            ymd: `${y}${pad2(m)}`,
            iso: '',
            display: `${y}년 ${m}월 (전체)`
        };
    }

    function makeYear(y) {
        return {
            kind: 'year', y, m: 0, d: 0,
            ymd: `${y}`,
            iso: '',
            display: `${y}년 (전체)`
        };
    }

    function formatYmdDot(ymd) {
        if (!ymd) return '-';
        if (ymd.length === 8) return `${ymd.slice(0, 4)}.${ymd.slice(4, 6)}.${ymd.slice(6, 8)}`;
        if (ymd.length === 6) return `${ymd.slice(0, 4)}.${ymd.slice(4, 6)} (일 미기재)`;
        if (ymd.length === 4) return `${ymd}년 (월일 미기재)`;
        return ymd;
    }

    function ymdToUtcMs(ymd) {
        if (!ymd || ymd.length !== 8) return NaN;
        return Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8));
    }

    function addDaysYmd(y, m, d, delta) {
        const dt = new Date(Date.UTC(y, m - 1, d + delta));
        return `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}`;
    }

    function getDateListBetween(startYmd, endYmd) {
        const out = [];
        const sMs = ymdToUtcMs(startYmd);
        const eMs = ymdToUtcMs(endYmd);
        if (isNaN(sMs) || isNaN(eMs) || sMs > eMs) return out;
        // Safety cap: 366 days max for range query
        const maxDays = 366;
        let cur = sMs;
        let cnt = 0;
        while (cur <= eMs && cnt < maxDays) {
            const dt = new Date(cur);
            out.push(`${dt.getUTCFullYear()}${pad2(dt.getUTCMonth() + 1)}${pad2(dt.getUTCDate())}`);
            cur += 86400000;
            cnt++;
        }
        return out;
    }

    function unpackRecord(shard, fullDate, tuple) {
        const meta = _meta;
        const dk = shard.d[tuple[0]] || '|';
        const sepIdx = dk.indexOf('|');
        const sgg = sepIdx >= 0 ? dk.slice(0, sepIdx) : '';
        const dong = sepIdx >= 0 ? dk.slice(sepIdx + 1) : '';
        const regInfo = (meta && meta.regions && meta.regions[sgg]) || { name: '', short: sgg };

        const jb = tuple[1] || '';
        const rdTail = tuple[2] || '';
        const jibunAddr = `${regInfo.name} ${dong}${jb ? ' ' + jb : ''}`.trim();
        const roadAddr = rdTail ? `${regInfo.name} ${rdTail}`.trim() : '';
        const purp = shard.u[tuple[5]] || '기타';
        const etcPurp = tuple[6] || '';
        const platArea = Number(tuple[7]) || 0;
        const totArea = Number(tuple[8]) || 0;
        const grndFlr = Number(tuple[9]) || 0;
        const ugrndFlr = Number(tuple[10]) || 0;
        const units = tuple[11] || '';
        const pkng = Number(tuple[12]) || 0;
        const elvt = Number(tuple[13]) || 0;
        const flag = Number(tuple[14]) || 0;

        return {
            useAprDay: fullDate,
            sgg,
            sggName: regInfo.name,
            sggShort: regInfo.short,
            dong,
            jibunTail: jb,
            jibunAddr,
            roadAddr,
            bldNm: tuple[3] || '',
            dongNm: tuple[4] || '',
            purp,
            etcPurp,
            platArea,
            totArea,
            platPyeong: platArea > 0 ? Math.round((platArea / 3.3058) * 10) / 10 : 0,
            totPyeong: totArea > 0 ? Math.round((totArea / 3.3058) * 10) / 10 : 0,
            grndFlr,
            ugrndFlr,
            units,
            pkng,
            elvt,
            flag,
            parcelKey: `${sgg}|${dong}|${jb}|${fullDate}`
        };
    }

    function matchesPurposeGroup(rec, groupId) {
        if (!groupId) return true;
        const text = `${rec.purp} ${rec.etcPurp}`;
        switch (groupId) {
            case '근린': return /근린생활|판매시설|위락/.test(text);
            case '단독': return /단독주택|다가구|다중주택|상가주택/.test(text);
            case '공동': return /공동주택|아파트|다세대|연립|도시형생활/.test(text);
            case '업무': return /업무시설|오피스텔|사무소/.test(text);
            case '공장창고': return /공장|창고|위험물|자동차관련/.test(text);
            case '숙박의료교육': return /숙박|의료|교육연구|노유자|수련|종교|문화및집회|운동시설/.test(text);
            case '기타':
                return !/근린생활|판매시설|위락|단독주택|다가구|다중주택|상가주택|공동주택|아파트|다세대|연립|업무시설|오피스텔|사무소|공장|창고|숙박|의료|교육연구/.test(text);
            default: return true;
        }
    }

    function parseNumRange(str) {
        const s = String(str || '').trim().replace(/,/g, '');
        if (!s) return null;
        const mRange = s.match(/^(\d+(?:\.\d+)?)\s*[~\-]\s*(\d+(?:\.\d+)?)$/);
        if (mRange) {
            const a = parseFloat(mRange[1]), b = parseFloat(mRange[2]);
            return { min: Math.min(a, b), max: Math.max(a, b) };
        }
        const mMin = s.match(/^(\d+(?:\.\d+)?)\s*(?:이상|\+|~)$/);
        if (mMin) return { min: parseFloat(mMin[1]), max: Infinity };
        const mMax = s.match(/^(?:~|이하)\s*(\d+(?:\.\d+)?)$/) || s.match(/^(\d+(?:\.\d+)?)\s*이하$/);
        if (mMax) return { min: 0, max: parseFloat(mMax[1]) };
        const mExact = s.match(/^(\d+(?:\.\d+)?)$/);
        if (mExact) {
            const v = parseFloat(mExact[1]);
            return { min: v, max: v };
        }
        return null;
    }

    function groupByParcel(records) {
        const map = new Map();
        for (const r of records) {
            let grp = map.get(r.parcelKey);
            if (!grp) {
                grp = {
                    primary: r,
                    items: [r],
                    totalTotArea: r.totArea,
                    maxGrndFlr: r.grndFlr,
                    maxUgrndFlr: r.ugrndFlr,
                    totalPkng: r.pkng,
                    totalElvt: r.elvt
                };
                map.set(r.parcelKey, grp);
            } else {
                grp.items.push(r);
                grp.totalTotArea = Math.round((grp.totalTotArea + r.totArea) * 10) / 10;
                if (r.grndFlr > grp.maxGrndFlr) grp.maxGrndFlr = r.grndFlr;
                if (r.ugrndFlr > grp.maxUgrndFlr) grp.maxUgrndFlr = r.ugrndFlr;
                if (r.pkng > grp.totalPkng) grp.totalPkng = r.pkng;
                if (r.elvt > grp.totalElvt) grp.totalElvt = r.elvt;
                // Prefer a record with bldNm, roadAddr, or largest totArea as primary
                const pScore = (x) => (x.bldNm ? 4 : 0) + (x.roadAddr ? 2 : 0) + (x.flag < 2 ? 2 : 0) + (x.totArea > 0 ? 1 : 0);
                if (pScore(r) > pScore(grp.primary) || (pScore(r) === pScore(grp.primary) && r.totArea > grp.primary.totArea)) {
                    grp.primary = r;
                }
            }
        }
        return Array.from(map.values());
    }

    // =========================================================================
    // UI RENDERER & CONTROLLER
    // =========================================================================
    function buildMarkup(prefix, opts) {
        const isEmbedded = Boolean(opts && opts.embedded);
        const regionOpts = REGION_ORDER.map(code => {
            const labelMap = {
                '27260': '대구 수성구', '27110': '대구 중구', '27140': '대구 동구',
                '27230': '대구 북구', '27290': '대구 달서구', '27200': '대구 남구',
                '27170': '대구 서구', '27710': '대구 달성군', '27720': '대구 군위군',
                '47290': '경북 경산시'
            };
            return `<option value="${code}">${labelMap[code]}</option>`;
        }).join('');

        const purpOpts = PURPOSE_GROUPS.map(g => `<option value="${g.id}">${escHtml(g.label)}</option>`).join('');

        return `
        <div class="bf-root choi-scalable scale-${getSavedFontScale()} space-y-4" data-bf-prefix="${prefix}">
            <!-- Header Bar -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-700">
                <div>
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[#003891] text-[22px]">domain_add</span>
                            <span>사용승인일로 건물 주소 찾기</span>
                        </h3>
                        <span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#003891] border border-blue-200 text-[11px] font-extrabold">대구광역시 · 경산시</span>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">매월 자동 갱신</span>
                    </div>
                    <p id="${prefix}-meta-subtitle" class="text-xs text-slate-500 mt-1">
                        국토교통부 건축HUB(hub.go.kr) 건축물대장 표제부·총괄표제부 공식 데이터를 불러오는 중...
                    </p>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    ${renderFontScaleToolbar()}
                    ${isEmbedded ? `
                    <a href="/building-finder" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 transition">
                        <span class="material-symbols-outlined text-[15px]">open_in_new</span>
                        <span>새 창으로 크게 보기</span>
                    </a>` : ''}
                    <a href="https://www.hub.go.kr/portal/opn/tyb/idx-bdrg-ttlldr.do" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 text-slate-600 border border-slate-200 font-bold text-xs flex items-center gap-1 transition">
                        <span class="material-symbols-outlined text-[15px]">public</span>
                        <span>건축HUB 원본</span>
                    </a>
                </div>
            </div>

            <!-- Primary Search Panel -->
            <div class="bg-slate-50/90 dark:bg-slate-800/60 p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-3.5">
                <!-- Row 1: Approval Date Input + Date Picker + Search CTA -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
                    <div class="lg:col-span-5">
                        <label for="${prefix}-date-text" class="block text-xs font-extrabold text-[#0B2545] dark:text-slate-200 mb-1">
                            사용승인일 입력 <span class="font-medium text-slate-400">(YYYY-MM-DD, YYYYMMDD, YYYY.MM.DD, YYYY-MM 등)</span>
                        </label>
                        <div class="relative flex items-center">
                            <span class="material-symbols-outlined absolute left-3 text-[#003891] text-[20px] pointer-events-none">calendar_month</span>
                            <input type="text" id="${prefix}-date-text" inputmode="numeric" autocomplete="off"
                                placeholder="예: 2023-07-14 또는 20230714 또는 2023.7.14"
                                class="w-full pl-10 pr-12 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white focus:ring-2 focus:ring-[#003891] focus:border-[#003891] transition" />
                            <input type="date" id="${prefix}-date-picker" tabindex="-1" aria-hidden="true"
                                class="sr-only" />
                            <button type="button" id="${prefix}-date-picker-btn" aria-label="달력으로 사용승인일 선택" title="달력에서 날짜 선택"
                                class="absolute right-2 w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-[#003891] flex items-center justify-center cursor-pointer transition">
                                <span class="material-symbols-outlined text-[20px]">event</span>
                            </button>
                        </div>
                    </div>

                    <div class="lg:col-span-3">
                        <label for="${prefix}-region" class="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">지역 (대구 · 경산)</label>
                        <select id="${prefix}-region" class="w-full py-3 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-[#003891]">
                            <option value="">전체 (대구광역시 + 경산시)</option>
                            <option value="DAEGU">대구광역시 전체 (9개 구·군)</option>
                            <option value="47290">경상북도 경산시 전체</option>
                            <optgroup label="── 구·군별 선택 ──">
                                ${regionOpts}
                            </optgroup>
                        </select>
                    </div>

                    <div class="lg:col-span-2">
                        <label for="${prefix}-dong" class="block text-xs font-extrabold text-slate-700 dark:text-slate-300 mb-1">동 · 읍 · 면 (선택)</label>
                        <input type="text" id="${prefix}-dong" list="${prefix}-dong-datalist" placeholder="예: 범어동, 옥산동"
                            class="w-full py-3 px-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-sm font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-[#003891]" />
                        <datalist id="${prefix}-dong-datalist"></datalist>
                    </div>

                    <div class="lg:col-span-2">
                        <button type="button" id="${prefix}-search-btn"
                            class="w-full py-3 px-4 rounded-xl bg-[#003891] hover:bg-[#0B2545] active:scale-[0.99] text-white font-black text-sm flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition min-h-[46px]">
                            <span class="material-symbols-outlined text-[19px]">search</span>
                            <span>주소 찾기</span>
                        </button>
                    </div>
                </div>

                <!-- Row 2: Tolerance Range Pills + Recognized Date Status -->
                <div class="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div class="flex flex-wrap items-center gap-1.5" role="group" aria-label="날짜 검색 범위">
                        <span class="text-[11px] font-extrabold text-slate-500 mr-0.5">검색 범위:</span>
                        <button type="button" data-bf-mode="exact" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#0B2545] text-white cursor-pointer transition">정확히 일치</button>
                        <button type="button" data-bf-mode="pm1" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition">±1일</button>
                        <button type="button" data-bf-mode="pm3" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition">±3일</button>
                        <button type="button" data-bf-mode="pm7" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition">±7일</button>
                        <button type="button" data-bf-mode="month" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition">해당 월 전체</button>
                        <button type="button" data-bf-mode="range" class="bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition">기간 지정</button>
                    </div>
                    <div id="${prefix}-parsed-badge" class="text-xs font-bold text-[#003891] empty:hidden"></div>
                </div>

                <!-- Optional Custom Range Row -->
                <div id="${prefix}-range-row" class="hidden grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-white dark:bg-slate-900 p-3 rounded-xl border border-blue-200">
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">시작 사용승인일</label>
                        <input type="date" id="${prefix}-range-start" class="w-full rounded-lg border-slate-300 text-xs font-bold py-2 px-2.5" />
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">종료 사용승인일 (최대 1년)</label>
                        <input type="date" id="${prefix}-range-end" class="w-full rounded-lg border-slate-300 text-xs font-bold py-2 px-2.5" />
                    </div>
                </div>

                <!-- Row 3: Secondary Narrow-Down Filters (Usage, Floors, Area, Keyword) -->
                <div class="pt-2.5 border-t border-slate-200/80 dark:border-slate-700 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2">
                    <div class="col-span-2 sm:col-span-2 lg:col-span-3">
                        <label class="block text-[11px] font-bold text-slate-500 mb-0.5">주용도 좁히기</label>
                        <select id="${prefix}-purpose" class="w-full py-2 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold">
                            ${purpOpts}
                        </select>
                    </div>
                    <div class="col-span-1 sm:col-span-1 lg:col-span-2">
                        <label class="block text-[11px] font-bold text-slate-500 mb-0.5">지상층수 <span class="text-slate-400">(예: 4 또는 4~6)</span></label>
                        <input type="text" id="${prefix}-floors" placeholder="예: 4 또는 3~5"
                            class="w-full py-2 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold" />
                    </div>
                    <div class="col-span-1 sm:col-span-1 lg:col-span-3">
                        <label class="block text-[11px] font-bold text-slate-500 mb-0.5">연면적 범위 <span class="text-slate-400">(예: 100~200)</span></label>
                        <div class="flex gap-1">
                            <input type="text" id="${prefix}-area" placeholder="예: 100~200"
                                class="w-full py-2 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold min-w-0" />
                            <select id="${prefix}-area-unit" class="w-20 py-2 pl-2.5 pr-6 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-extrabold shrink-0">
                                <option value="pyeong">평</option>
                                <option value="sqm">㎡</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-span-2 sm:col-span-4 lg:col-span-4">
                        <label class="block text-[11px] font-bold text-slate-500 mb-0.5">추가 키워드 (건물명 · 도로명 · 지번 · 기타용도)</label>
                        <div class="flex gap-1.5">
                            <input type="text" id="${prefix}-keyword" placeholder="예: 센트럴, 달구벌대로, 680"
                                class="flex-1 py-2 px-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-bold min-w-0" />
                            <button type="button" id="${prefix}-reset-btn" title="조건 초기화"
                                class="px-2.5 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-xs font-bold cursor-pointer shrink-0">초기화</button>
                        </div>
                    </div>
                </div>

                <!-- Quick Sample Buttons -->
                <div class="flex flex-wrap items-center gap-1.5 text-[11px] pt-0.5">
                    <span class="font-extrabold text-slate-500">빠른 테스트:</span>
                    <button type="button" data-bf-sample="2023-07-14|27110|" class="bf-sample-btn px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">2023-07-14 대구 중구</button>
                    <button type="button" data-bf-sample="2024-03-29|27260|" class="bf-sample-btn px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">2024-03-29 수성구</button>
                    <button type="button" data-bf-sample="2023-04-25|47290|" class="bf-sample-btn px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">2023-04-25 경산시</button>
                    <button type="button" data-bf-sample="2018-05-23||" class="bf-sample-btn px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">2018-05-23 대구·경산 전체</button>
                </div>
            </div>

            <!-- Partial-Date Notice Banner (hidden unless relevant) -->
            <div id="${prefix}-partial-banner" class="hidden px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
                <span id="${prefix}-partial-text" class="font-bold"></span>
                <button type="button" id="${prefix}-partial-toggle" class="px-3 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-[11px] cursor-pointer">함께 보기</button>
            </div>

            <!-- Results Toolbar -->
            <div id="${prefix}-toolbar" class="hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                <div id="${prefix}-summary" class="text-xs sm:text-sm font-extrabold text-[#0B2545] dark:text-white"></div>
                <div class="flex flex-wrap items-center gap-2">
                    <label class="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                        <input type="checkbox" id="${prefix}-group-parcel" checked class="rounded text-[#003891] cursor-pointer" />
                        <span>같은 지번(동) 묶어보기</span>
                    </label>
                    <select id="${prefix}-sort" class="py-1.5 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-700">
                        <option value="date">날짜 가까운 순</option>
                        <option value="area_desc">연면적 큰 순</option>
                        <option value="floor_desc">층수 높은 순</option>
                        <option value="addr">주소 가나다 순</option>
                    </select>
                    <button type="button" id="${prefix}-export-csv" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-1 cursor-pointer transition">
                        <span class="material-symbols-outlined text-[15px]">download</span>
                        <span>엑셀(CSV)</span>
                    </button>
                </div>
            </div>

            <!-- Results Container -->
            <div id="${prefix}-results" class="space-y-2.5">
                <div class="text-center py-12 px-4 text-slate-400 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                    <span class="material-symbols-outlined text-4xl text-slate-300">manage_search</span>
                    <div class="text-sm font-extrabold text-slate-600 dark:text-slate-300">사용승인일을 입력하면 대구광역시 · 경산시 해당 건물의 지번·도로명 주소를 즉시 찾아드립니다.</div>
                    <div class="text-xs text-slate-400">네이버 부동산 등에서 확인한 사용승인일(예: 2018.05.23)을 입력하고, 동·층수·면적으로 좁혀보세요.</div>
                </div>
            </div>

            <!-- Load More Button -->
            <div id="${prefix}-more-wrap" class="hidden text-center pt-2">
                <button type="button" id="${prefix}-more-btn" class="px-6 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 font-extrabold text-xs sm:text-sm cursor-pointer transition">
                    더 보기
                </button>
            </div>
        </div>`;
    }

    function mountBuildingFinder(containerId, opts = {}) {
        const container = document.getElementById(containerId);
        if (!container) return null;
        ensureSuiteFontScaleCss();

        const prefix = opts.prefix || `bf_${containerId.replace(/[^a-zA-Z0-9]/g, '_')}`;
        container.innerHTML = buildMarkup(prefix, opts);

        const state = {
            prefix,
            embedded: Boolean(opts.embedded),
            mode: 'exact', // exact | pm1 | pm3 | pm7 | month | range
            includePartial: false,
            rawMatches: [],
            partialMatches: [],
            filteredRecords: [],
            renderedRows: [],
            visibleCount: PAGE_SIZE,
            anchorYmd: '',
            lastQueryLabel: ''
        };
        _instances.set(prefix, state);

        const $ = (suffix) => document.getElementById(`${prefix}-${suffix}`);

        // Update datalist of dongs based on region select
        function refreshDongDatalist() {
            const dl = $('dong-datalist');
            if (!dl || !_meta || !_meta.dongs) return;
            const reg = $('region').value;
            let list = [];
            if (reg && reg !== 'DAEGU' && _meta.dongs[reg]) {
                list = _meta.dongs[reg];
            } else {
                const s = new Set();
                Object.entries(_meta.dongs).forEach(([code, arr]) => {
                    if (reg === 'DAEGU' && !code.startsWith('27')) return;
                    arr.forEach(d => s.add(d));
                });
                list = Array.from(s).sort();
            }
            dl.innerHTML = list.map(d => `<option value="${escHtml(d)}"></option>`).join('');
        }

        function updateParsedHint() {
            const badge = $('parsed-badge');
            const textEl = $('date-text');
            const pickerEl = $('date-picker');
            if (!badge || !textEl) return;
            if (state.mode === 'range') {
                const s = $('range-start').value;
                const e = $('range-end').value;
                badge.textContent = (s && e) ? `기간: ${s} ~ ${e}` : '시작일과 종료일을 선택해 주세요';
                return;
            }
            const parsed = parseFlexibleDate(textEl.value);
            if (!textEl.value.trim()) {
                badge.textContent = '';
                return;
            }
            if (!parsed) {
                badge.innerHTML = `<span class="text-rose-600">날짜 형식을 확인해 주세요 (예: 2023-07-14, 20230714)</span>`;
                return;
            }
            if (parsed.iso && pickerEl && pickerEl.value !== parsed.iso) {
                pickerEl.value = parsed.iso;
            }
            const modeLabels = { exact: '', pm1: ' (±1일)', pm3: ' (±3일)', pm7: ' (±7일)', month: ' (해당 월 전체)' };
            const extra = parsed.kind === 'day' ? (modeLabels[state.mode] || '') : '';
            badge.textContent = `인식됨: ${parsed.display}${extra}`;
        }

        function setMode(newMode) {
            state.mode = newMode;
            container.querySelectorAll('.bf-mode-btn').forEach(btn => {
                const active = btn.dataset.bfMode === newMode;
                btn.className = active
                    ? 'bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-extrabold bg-[#0B2545] text-white cursor-pointer transition'
                    : 'bf-mode-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-100 cursor-pointer transition';
            });
            $('range-row').classList.toggle('hidden', newMode !== 'range');
            if (newMode === 'range') {
                const parsed = parseFlexibleDate($('date-text').value);
                if (parsed && parsed.iso && !$('range-start').value) {
                    $('range-start').value = parsed.iso;
                    $('range-end').value = parsed.iso;
                }
            }
            updateParsedHint();
            if (state.rawMatches.length > 0 || $('date-text').value.trim() || (newMode === 'range' && $('range-start').value && $('range-end').value)) {
                runSearch();
            }
        }

        async function runSearch() {
            const resultsEl = $('results');
            const toolbarEl = $('toolbar');
            const partialBanner = $('partial-banner');
            const moreWrap = $('more-wrap');

            state.includePartial = false;
            state.visibleCount = PAGE_SIZE;

            let targetDates = [];       // exact YYYYMMDD list
            let targetMonths = new Set(); // YYYYMM for month-mode or partial check
            let targetYears = new Set();  // YYYY for year-mode or partial check
            let searchWholeMonth = false;
            let searchWholeYear = false;
            let queryLabel = '';
            let anchorYmd = '';

            if (state.mode === 'range') {
                const sVal = $('range-start').value;
                const eVal = $('range-end').value;
                if (!sVal || !eVal) {
                    notify('시작일과 종료일을 모두 선택해 주세요.');
                    return;
                }
                const sYmd = sVal.replace(/-/g, '');
                const eYmd = eVal.replace(/-/g, '');
                if (sYmd > eYmd) {
                    notify('시작일이 종료일보다 늦습니다.');
                    return;
                }
                targetDates = getDateListBetween(sYmd, eYmd);
                if (targetDates.length === 0) return;
                anchorYmd = sYmd;
                queryLabel = `${sVal} ~ ${eVal}`;
                targetDates.forEach(d => { targetYears.add(d.slice(0, 4)); targetMonths.add(d.slice(0, 6)); });
            } else {
                const parsed = parseFlexibleDate($('date-text').value);
                if (!parsed) {
                    notify('사용승인일을 입력해 주세요. (예: 2023-07-14 또는 20230714)');
                    $('date-text').focus();
                    return;
                }
                if (parsed.kind === 'year') {
                    searchWholeYear = true;
                    targetYears.add(String(parsed.y));
                    anchorYmd = `${parsed.y}0101`;
                    queryLabel = `${parsed.y}년 전체`;
                } else if (parsed.kind === 'month' || state.mode === 'month') {
                    searchWholeMonth = true;
                    const ym = `${parsed.y}${pad2(parsed.m)}`;
                    targetMonths.add(ym);
                    targetYears.add(String(parsed.y));
                    anchorYmd = `${ym}01`;
                    queryLabel = `${parsed.y}년 ${parsed.m}월 전체`;
                } else {
                    const deltaMap = { exact: 0, pm1: 1, pm3: 3, pm7: 7 };
                    const delta = deltaMap[state.mode] || 0;
                    anchorYmd = parsed.ymd;
                    for (let i = -delta; i <= delta; i++) {
                        const d = addDaysYmd(parsed.y, parsed.m, parsed.d, i);
                        targetDates.push(d);
                        targetYears.add(d.slice(0, 4));
                        targetMonths.add(d.slice(0, 6));
                    }
                    queryLabel = delta === 0 ? parsed.display : `${parsed.display} (±${delta}일)`;
                }
            }

            state.anchorYmd = anchorYmd;
            state.lastQueryLabel = queryLabel;

            resultsEl.innerHTML = `
                <div class="text-center py-12 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 space-y-2">
                    <div class="inline-block w-7 h-7 border-3 border-[#003891] border-t-transparent rounded-full animate-spin"></div>
                    <div class="text-sm font-extrabold text-[#0B2545]">대구·경산 건축물대장 인덱스 조회 중...</div>
                    <div class="text-xs text-slate-400">${escHtml(queryLabel)}</div>
                </div>`;
            toolbarEl.classList.add('hidden');
            partialBanner.classList.add('hidden');
            moreWrap.classList.add('hidden');

            try {
                const meta = await loadMeta();
                const shardKeys = new Set();
                targetYears.forEach(yr => {
                    const sk = meta.yearToShard && meta.yearToShard[yr];
                    if (sk) shardKeys.add(sk);
                });

                if (shardKeys.size === 0) {
                    state.rawMatches = [];
                    state.partialMatches = [];
                    applyFiltersAndRender();
                    return;
                }

                const loadedShards = await Promise.all(Array.from(shardKeys).map(sk => loadShard(sk)));
                const dateSet = new Set(targetDates);
                const matches = [];
                const partials = [];

                for (const shard of loadedShards) {
                    if (!shard || !shard.m) continue;
                    const isSingleYear = shard.m1 === 1;
                    const shardYear = isSingleYear ? shard.s : '';

                    if (searchWholeYear) {
                        for (const [mkey, arr] of Object.entries(shard.m)) {
                            const fullDt = isSingleYear ? `${shardYear}${mkey}` : mkey;
                            if (!targetYears.has(fullDt.slice(0, 4))) continue;
                            for (const tup of arr) matches.push(unpackRecord(shard, fullDt, tup));
                        }
                    } else if (searchWholeMonth) {
                        for (const [mkey, arr] of Object.entries(shard.m)) {
                            const fullDt = isSingleYear ? `${shardYear}${mkey}` : mkey;
                            if (fullDt.length >= 6 && targetMonths.has(fullDt.slice(0, 6))) {
                                for (const tup of arr) matches.push(unpackRecord(shard, fullDt, tup));
                            } else if (fullDt.length === 4 && targetYears.has(fullDt)) {
                                for (const tup of arr) partials.push(unpackRecord(shard, fullDt, tup));
                            }
                        }
                    } else {
                        // Exact / ±N / custom range
                        if (isSingleYear) {
                            for (const d of dateSet) {
                                if (d.slice(0, 4) !== shardYear) continue;
                                const arr = shard.m[d.slice(4)];
                                if (arr) {
                                    for (const tup of arr) matches.push(unpackRecord(shard, d, tup));
                                }
                            }
                            // Check month-only & year-only partial dates in this shard
                            targetMonths.forEach(ym => {
                                if (ym.slice(0, 4) !== shardYear) return;
                                const arr = shard.m[ym.slice(4)];
                                if (arr) for (const tup of arr) partials.push(unpackRecord(shard, ym, tup));
                            });
                            if (shard.m[''] && targetYears.has(shardYear)) {
                                for (const tup of shard.m['']) partials.push(unpackRecord(shard, shardYear, tup));
                            }
                        } else {
                            for (const d of dateSet) {
                                const arr = shard.m[d];
                                if (arr) for (const tup of arr) matches.push(unpackRecord(shard, d, tup));
                            }
                            targetMonths.forEach(ym => {
                                const arr = shard.m[ym];
                                if (arr) for (const tup of arr) partials.push(unpackRecord(shard, ym, tup));
                            });
                            targetYears.forEach(yr => {
                                const arr = shard.m[yr];
                                if (arr) for (const tup of arr) partials.push(unpackRecord(shard, yr, tup));
                            });
                        }
                    }
                }

                state.rawMatches = matches;
                state.partialMatches = partials;
                applyFiltersAndRender();
            } catch (err) {
                console.error('[building-finder] search error:', err);
                resultsEl.innerHTML = `
                    <div class="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-2">
                        <div class="text-sm font-black text-rose-700">건축물대장 데이터를 불러오는 중 오류가 발생했습니다.</div>
                        <div class="text-xs text-rose-600">${escHtml(err && err.message ? err.message : String(err))}</div>
                        <button type="button" onclick="window.__bfRetry && window.__bfRetry('${prefix}')" class="px-4 py-2 rounded-lg bg-rose-600 text-white text-xs font-extrabold cursor-pointer">다시 시도</button>
                    </div>`;
            }
        }

        function filterRecords(list) {
            const reg = $('region').value;
            const dongQ = $('dong').value.trim().toLowerCase();
            const purpQ = $('purpose').value;
            const flrRange = parseNumRange($('floors').value);
            const areaRange = parseNumRange($('area').value);
            const areaUnit = $('area-unit').value;
            const kw = $('keyword').value.trim().toLowerCase();

            return list.filter(r => {
                if (reg === 'DAEGU' && !r.sgg.startsWith('27')) return false;
                if (reg && reg !== 'DAEGU' && r.sgg !== reg) return false;
                if (dongQ && !r.dong.toLowerCase().includes(dongQ)) return false;
                if (purpQ && !matchesPurposeGroup(r, purpQ)) return false;
                if (flrRange && (r.grndFlr < flrRange.min || r.grndFlr > flrRange.max)) return false;
                if (areaRange) {
                    const val = areaUnit === 'pyeong' ? r.totPyeong : r.totArea;
                    if (val < areaRange.min || val > areaRange.max) return false;
                }
                if (kw) {
                    const hay = `${r.jibunAddr} ${r.roadAddr} ${r.bldNm} ${r.dongNm} ${r.purp} ${r.etcPurp}`.toLowerCase();
                    if (!hay.includes(kw)) return false;
                }
                return true;
            });
        }

        function applyFiltersAndRender() {
            const baseList = state.includePartial
                ? state.rawMatches.concat(state.partialMatches)
                : state.rawMatches;

            const filtered = filterRecords(baseList);
            const filteredPartials = filterRecords(state.partialMatches);
            state.filteredRecords = filtered;

            // Partial banner
            const partialBanner = $('partial-banner');
            const partialText = $('partial-text');
            const partialToggle = $('partial-toggle');
            if (!state.includePartial && filteredPartials.length > 0 && state.mode !== 'range') {
                partialBanner.classList.remove('hidden');
                partialText.textContent = `참고: 해당 연도·월에 일자(DD)가 기재되지 않은 구건물 ${filteredPartials.length.toLocaleString()}건이 있습니다.`;
                partialToggle.textContent = `구건물 ${filteredPartials.length.toLocaleString()}건 함께 보기`;
            } else if (state.includePartial && filteredPartials.length > 0) {
                partialBanner.classList.remove('hidden');
                partialText.textContent = `일자 미기재 구건물 ${filteredPartials.length.toLocaleString()}건이 결과에 포함되어 있습니다.`;
                partialToggle.textContent = '구건물 제외하기';
            } else {
                partialBanner.classList.add('hidden');
            }

            const isGrouped = $('group-parcel').checked;
            const sortBy = $('sort').value;
            const anchorMs = ymdToUtcMs(state.anchorYmd);

            let displayItems = isGrouped
                ? groupByParcel(filtered)
                : filtered.map(r => ({
                    primary: r,
                    items: [r],
                    totalTotArea: r.totArea,
                    maxGrndFlr: r.grndFlr,
                    maxUgrndFlr: r.ugrndFlr,
                    totalPkng: r.pkng,
                    totalElvt: r.elvt
                }));

            displayItems.sort((a, b) => {
                const pa = a.primary, pb = b.primary;
                if (sortBy === 'area_desc') {
                    return (b.totalTotArea - a.totalTotArea) || pa.jibunAddr.localeCompare(pb.jibunAddr, 'ko');
                }
                if (sortBy === 'floor_desc') {
                    return (b.maxGrndFlr - a.maxGrndFlr) || (b.totalTotArea - a.totalTotArea);
                }
                if (sortBy === 'addr') {
                    return pa.jibunAddr.localeCompare(pb.jibunAddr, 'ko');
                }
                // Default: closest date first, then full 8-digit before partial, then larger area
                const da = pa.useAprDay.length === 8 ? Math.abs(ymdToUtcMs(pa.useAprDay) - anchorMs) : 1e15;
                const db = pb.useAprDay.length === 8 ? Math.abs(ymdToUtcMs(pb.useAprDay) - anchorMs) : 1e15;
                if (da !== db) return da - db;
                if (pb.useAprDay !== pa.useAprDay) return pb.useAprDay.localeCompare(pa.useAprDay);
                return pa.jibunAddr.localeCompare(pb.jibunAddr, 'ko');
            });

            state.renderedRows = displayItems;
            renderPage();
        }

        function renderPage() {
            const resultsEl = $('results');
            const toolbarEl = $('toolbar');
            const summaryEl = $('summary');
            const moreWrap = $('more-wrap');
            const moreBtn = $('more-btn');

            const totalGroups = state.renderedRows.length;
            const totalDongs = state.filteredRecords.length;
            const isGrouped = $('group-parcel').checked;

            toolbarEl.classList.remove('hidden');
            if (isGrouped && totalGroups !== totalDongs) {
                summaryEl.innerHTML = `<span class="text-[#003891]">${escHtml(state.lastQueryLabel)}</span> 검색 결과: <span class="text-[#003891] font-black">${totalGroups.toLocaleString()}개 필지(주소)</span> <span class="text-slate-500 font-semibold text-xs">(총 ${totalDongs.toLocaleString()}동)</span>`;
            } else {
                summaryEl.innerHTML = `<span class="text-[#003891]">${escHtml(state.lastQueryLabel)}</span> 검색 결과: <span class="text-[#003891] font-black">${totalDongs.toLocaleString()}건</span>`;
            }

            if (totalGroups === 0) {
                moreWrap.classList.add('hidden');
                resultsEl.innerHTML = `
                    <div class="text-center py-12 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 space-y-2.5">
                        <span class="material-symbols-outlined text-4xl text-slate-300">search_off</span>
                        <div class="text-sm font-extrabold text-slate-700 dark:text-slate-200">일치하는 건축물대장 주소가 없습니다.</div>
                        <div class="text-xs text-slate-500 leading-relaxed">
                            • 사용승인일이 실제 대장과 1~3일 차이가 나는 경우가 있습니다. 위의 <b>[±3일]</b> 또는 <b>[해당 월 전체]</b> 버튼을 눌러 확인해 보세요.<br/>
                            • 지역·동·층수·면적 필터가 걸려 있다면 <b>[초기화]</b> 후 다시 조회해 보세요.
                        </div>
                    </div>`;
                return;
            }

            const slice = state.renderedRows.slice(0, state.visibleCount);
            const anchorMs = ymdToUtcMs(state.anchorYmd);

            resultsEl.innerHTML = slice.map((grp, idx) => renderCard(grp, idx, anchorMs)).join('');

            if (totalGroups > state.visibleCount) {
                moreWrap.classList.remove('hidden');
                moreBtn.textContent = `결과 더 보기 (${state.visibleCount.toLocaleString()} / ${totalGroups.toLocaleString()}건 표시 중)`;
            } else {
                moreWrap.classList.add('hidden');
            }
        }

        function renderCard(grp, idx, anchorMs) {
            const r = grp.primary;
            const extraDongs = grp.items.length - 1;
            const flagInfo = FLAG_META[r.flag] || FLAG_META[0];

            let diffBadge = '';
            if (state.mode !== 'exact' && state.mode !== 'range' && r.useAprDay.length === 8 && !isNaN(anchorMs)) {
                const diffDays = Math.round((ymdToUtcMs(r.useAprDay) - anchorMs) / 86400000);
                if (diffDays === 0) {
                    diffBadge = `<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black">정확히 일치</span>`;
                } else {
                    const sign = diffDays > 0 ? `+${diffDays}` : `${diffDays}`;
                    diffBadge = `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-bold">${sign}일</span>`;
                }
            }

            const floorParts = [];
            if (grp.maxUgrndFlr > 0) floorParts.push(`지하 ${grp.maxUgrndFlr}층`);
            if (grp.maxGrndFlr > 0) floorParts.push(`지상 ${grp.maxGrndFlr}층`);
            const floorStr = floorParts.length > 0 ? floorParts.join(' / ') : '';

            const displayArea = extraDongs > 0 ? grp.totalTotArea : r.totArea;
            const displayAreaPyeong = displayArea > 0 ? Math.round((displayArea / 3.3058) * 10) / 10 : 0;

            const formatUnits = (u) => String(u || '')
                .replace(/(\d+)세(?=$|\/)/g, '$1세대')
                .replace(/(\d+)가(?=$|\/)/g, '$1가구');

            const specs = [];
            if (floorStr) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold">🏢 ${escHtml(floorStr)}</span>`);
            if (displayArea > 0) specs.push(`<span class="px-2 py-0.5 rounded-md bg-blue-50/80 dark:bg-slate-800 text-[#0B2545] dark:text-blue-200 font-bold">📐 ${extraDongs > 0 ? '합산연면적' : '연면적'} ${displayArea.toLocaleString()}㎡ (${displayAreaPyeong.toLocaleString()}평)</span>`);
            if (r.platArea > 0) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">대지 ${r.platArea.toLocaleString()}㎡ (${r.platPyeong.toLocaleString()}평)</span>`);
            if (r.units && extraDongs === 0) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">🏠 ${escHtml(formatUnits(r.units))}</span>`);
            if (grp.totalPkng > 0) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">🚗 주차 ${grp.totalPkng.toLocaleString()}대</span>`);
            if (grp.totalElvt > 0) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">🛗 승강기 ${grp.totalElvt}대</span>`);
            if (r.etcPurp) specs.push(`<span class="px-2 py-0.5 rounded-md bg-slate-50 text-slate-500 border border-slate-200 font-medium">${escHtml(r.etcPurp)}</span>`);

            const naverMapUrl = `https://map.naver.com/p/search/${encodeURIComponent(r.jibunAddr)}`;
            const kakaoMapUrl = `https://map.kakao.com/?q=${encodeURIComponent(r.jibunAddr)}`;
            const detailId = `${state.prefix}-detail-${idx}`;
            const dongPreview = `${grp.items.slice(0, 4).map(it => escHtml(it.dongNm || it.purp)).join(', ')}${grp.items.length > 4 ? ' 외' : ''}`;

            const multiDongAccordion = extraDongs > 0 ? `
                <div class="mt-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                    <button type="button" onclick="window.__bfToggleDetail('${detailId}', this)"
                        data-open-label="같은 지번 총 ${grp.items.length}개동 상세 접기"
                        data-closed-label="같은 지번 총 ${grp.items.length}개동 상세 펼치기 (${dongPreview})"
                        class="text-xs font-extrabold text-[#003891] hover:underline flex items-center gap-1 cursor-pointer">
                        <span class="material-symbols-outlined text-[15px] bf-chevron">expand_more</span>
                        <span class="bf-toggle-label">같은 지번 총 ${grp.items.length}개동 상세 펼치기 (${dongPreview})</span>
                    </button>
                    <div id="${detailId}" class="hidden mt-2 overflow-x-auto">
                        <table class="w-full text-left text-[11px] border-collapse bg-slate-50 dark:bg-slate-800/70 rounded-lg overflow-hidden">
                            <thead>
                                <tr class="border-b border-slate-200 text-slate-500">
                                    <th class="py-1.5 px-2 font-bold">동명칭</th>
                                    <th class="py-1.5 px-2 font-bold">주용도</th>
                                    <th class="py-1.5 px-2 font-bold">층수</th>
                                    <th class="py-1.5 px-2 font-bold">연면적</th>
                                    <th class="py-1.5 px-2 font-bold">세대/가구/호</th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-slate-200/70">
                                ${grp.items.map(it => `
                                    <tr>
                                        <td class="py-1.5 px-2 font-bold text-slate-800">${escHtml(it.dongNm || it.bldNm || '-')}</td>
                                        <td class="py-1.5 px-2 text-slate-600">${escHtml(it.purp)}${it.etcPurp ? ` (${escHtml(it.etcPurp)})` : ''}</td>
                                        <td class="py-1.5 px-2 text-slate-600">${it.ugrndFlr > 0 ? `B${it.ugrndFlr}/` : ''}${it.grndFlr > 0 ? `${it.grndFlr}F` : '-'}</td>
                                        <td class="py-1.5 px-2 text-slate-700 font-semibold">${it.totArea > 0 ? `${it.totArea.toLocaleString()}㎡ (${it.totPyeong}평)` : '-'}</td>
                                        <td class="py-1.5 px-2 text-slate-600">${escHtml(formatUnits(it.units) || '-')}</td>
                                    </tr>`).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>` : '';

            return `
            <article class="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:border-[#003891]/50 shadow-xs transition">
                <div class="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div class="space-y-1.5 min-w-0 flex-1">
                        <!-- Badges -->
                        <div class="flex flex-wrap items-center gap-1.5">
                            <span class="px-2 py-0.5 rounded-md bg-[#0B2545] text-white text-[11px] font-black tracking-tight">${escHtml(formatYmdDot(r.useAprDay))}</span>
                            ${diffBadge}
                            <span class="px-2 py-0.5 rounded-md border text-[11px] font-extrabold ${flagInfo.cls}">${flagInfo.label}</span>
                            <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-extrabold">${escHtml(r.purp)}</span>
                            ${r.bldNm ? `<span class="text-xs sm:text-sm font-black text-[#003891] dark:text-blue-300">${escHtml(r.bldNm)}</span>` : ''}
                            ${(extraDongs === 0 && r.dongNm) ? `<span class="text-xs font-bold text-slate-500">${escHtml(r.dongNm)}</span>` : ''}
                            ${extraDongs > 0 ? `<span class="px-2 py-0.5 rounded-full bg-blue-100 text-[#003891] text-[10px] font-black">총 ${grp.items.length}개동</span>` : ''}
                        </div>

                        <!-- Addresses -->
                        <div class="space-y-1 pt-0.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700 text-[10px] font-black shrink-0">지번</span>
                                <span class="text-sm sm:text-base font-black text-slate-900 dark:text-white break-all">${escHtml(r.jibunAddr)}</span>
                                <button type="button" onclick="window.__bfCopyAddr('${state.prefix}', ${idx}, 'jibun')"
                                    class="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-[#003891] text-[11px] font-bold cursor-pointer transition shrink-0">복사</button>
                            </div>
                            ${r.roadAddr ? `
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-1.5 py-0.5 rounded bg-blue-100/80 text-[#003891] text-[10px] font-black shrink-0">도로명</span>
                                <span class="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-300 break-all">${escHtml(r.roadAddr)}</span>
                                <button type="button" onclick="window.__bfCopyAddr('${state.prefix}', ${idx}, 'road')"
                                    class="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-blue-100 text-slate-600 hover:text-[#003891] text-[11px] font-bold cursor-pointer transition shrink-0">복사</button>
                            </div>` : ''}
                        </div>

                        <!-- Spec Pills -->
                        ${specs.length > 0 ? `<div class="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">${specs.join('')}</div>` : ''}
                    </div>

                    <!-- Quick Broker Action Buttons -->
                    <div class="flex flex-wrap lg:flex-col items-stretch gap-1.5 shrink-0 lg:w-36 pt-1 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                        <div class="flex gap-1.5 flex-1 lg:flex-none">
                            <a href="${naverMapUrl}" target="_blank" rel="noopener noreferrer"
                                class="flex-1 py-1.5 px-2.5 rounded-lg bg-[#03C75A] hover:bg-[#02b150] text-white font-extrabold text-[11px] text-center transition whitespace-nowrap">네이버지도</a>
                            <a href="${kakaoMapUrl}" target="_blank" rel="noopener noreferrer"
                                class="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FEE500] hover:bg-[#f5dc00] text-[#191919] font-extrabold text-[11px] text-center transition whitespace-nowrap">카카오맵</a>
                        </div>
                        <button type="button" onclick="window.__bfOpenRoadview('${state.prefix}', ${idx}, this)"
                            class="py-1.5 px-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-extrabold text-[11px] cursor-pointer transition whitespace-nowrap flex items-center justify-center gap-1 shadow-xs"
                            title="해당 건물의 카카오맵 360° 거리 로드뷰로 바로 이동합니다">
                            <span class="material-symbols-outlined text-[14px]">streetview</span>
                            <span>로드뷰 보기</span>
                        </button>
                        <button type="button" onclick="window.__bfCopyAddr('${state.prefix}', ${idx}, 'summary')"
                            class="py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-[11px] cursor-pointer transition whitespace-nowrap">📋 제원 요약 복사</button>
                        ${state.embedded ? `
                        <button type="button" onclick="window.__bfSendToContract('${state.prefix}', ${idx})"
                            class="py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-extrabold text-[11px] cursor-pointer transition whitespace-nowrap">📝 계약서 주소 넣기</button>` : ''}
                    </div>
                </div>
                ${multiDongAccordion}
            </article>`;
        }

        function exportCsv() {
            const rows = state.filteredRecords;
            if (!rows || rows.length === 0) {
                notify('다운로드할 검색 결과가 없습니다.');
                return;
            }
            const headers = ['사용승인일', '구분', '시군구', '법정동', '지번주소', '도로명주소', '건물명', '동명칭', '주용도', '기타용도', '지상층수', '지하층수', '대지면적(㎡)', '연면적(㎡)', '연면적(평)', '세대/가구/호', '주차대수', '승강기'];
            const csvCell = (v) => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
            const lines = [headers.map(csvCell).join(',')];
            for (const r of rows) {
                const fl = (FLAG_META[r.flag] || FLAG_META[0]).label;
                lines.push([
                    formatYmdDot(r.useAprDay), fl, r.sggName, r.dong, r.jibunAddr, r.roadAddr,
                    r.bldNm, r.dongNm, r.purp, r.etcPurp, r.grndFlr, r.ugrndFlr,
                    r.platArea, r.totArea, r.totPyeong, r.units, r.pkng, r.elvt
                ].map(csvCell).join(','));
            }
            const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `건축물대장_사용승인일_${(state.anchorYmd || '검색결과')}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            notify(`엑셀(CSV) 파일 ${rows.length.toLocaleString()}건이 다운로드되었습니다.`);
        }

        // Event wiring
        $('search-btn').addEventListener('click', runSearch);
        $('date-text').addEventListener('input', updateParsedHint);
        $('date-text').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') { e.preventDefault(); runSearch(); }
        });
        $('date-picker').addEventListener('change', (e) => {
            if (e.target.value) {
                $('date-text').value = e.target.value;
                updateParsedHint();
                runSearch();
            }
        });
        const pickerBtn = $('date-picker-btn');
        if (pickerBtn) {
            pickerBtn.addEventListener('click', () => {
                const picker = $('date-picker');
                if (!picker) return;
                if (typeof picker.showPicker === 'function') {
                    try { picker.showPicker(); return; } catch (_) {}
                }
                picker.focus();
                picker.click();
            });
        }
        $('range-start').addEventListener('change', updateParsedHint);
        $('range-end').addEventListener('change', updateParsedHint);

        container.querySelectorAll('.bf-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => setMode(btn.dataset.bfMode));
        });

        container.querySelectorAll('.bf-sample-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const [dt, reg, dong] = (btn.dataset.bfSample || '').split('|');
                if (state.mode === 'range') setMode('exact');
                $('date-text').value = dt || '';
                $('region').value = reg || '';
                $('dong').value = dong || '';
                $('purpose').value = '';
                $('floors').value = '';
                $('area').value = '';
                $('keyword').value = '';
                refreshDongDatalist();
                updateParsedHint();
                runSearch();
            });
        });

        // Instant client-side re-filtering when secondary filters change
        const liveRefilter = () => {
            if (state.rawMatches.length > 0 || state.partialMatches.length > 0) {
                state.visibleCount = PAGE_SIZE;
                applyFiltersAndRender();
            }
        };
        $('region').addEventListener('change', () => { refreshDongDatalist(); liveRefilter(); });
        $('dong').addEventListener('input', liveRefilter);
        $('purpose').addEventListener('change', liveRefilter);
        $('floors').addEventListener('input', liveRefilter);
        $('area').addEventListener('input', liveRefilter);
        $('area-unit').addEventListener('change', liveRefilter);
        $('keyword').addEventListener('input', liveRefilter);
        $('group-parcel').addEventListener('change', () => { state.visibleCount = PAGE_SIZE; applyFiltersAndRender(); });
        $('sort').addEventListener('change', () => { state.visibleCount = PAGE_SIZE; applyFiltersAndRender(); });
        $('export-csv').addEventListener('click', exportCsv);

        $('partial-toggle').addEventListener('click', () => {
            state.includePartial = !state.includePartial;
            state.visibleCount = PAGE_SIZE;
            applyFiltersAndRender();
        });

        $('more-btn').addEventListener('click', () => {
            state.visibleCount += PAGE_SIZE;
            renderPage();
        });

        $('reset-btn').addEventListener('click', () => {
            $('region').value = '';
            $('dong').value = '';
            $('purpose').value = '';
            $('floors').value = '';
            $('area').value = '';
            $('keyword').value = '';
            refreshDongDatalist();
            liveRefilter();
        });

        // Load metadata asynchronously on mount
        loadMeta().then(meta => {
            const sub = $('meta-subtitle');
            if (sub && meta) {
                const dgTotal = Object.entries(meta.regions || {})
                    .filter(([k]) => k.startsWith('27'))
                    .reduce((s, [, v]) => s + (v.count || 0), 0);
                const gsTotal = (meta.regions && meta.regions['47290'] && meta.regions['47290'].count) || 0;
                sub.innerHTML = `국토교통부 건축HUB 공식 데이터 기준 <b>${escHtml(meta.dataMonth || '')}</b> · 대구광역시 <b>${dgTotal.toLocaleString()}건</b> + 경산시 <b>${gsTotal.toLocaleString()}건</b> (총 <b>${(meta.totalRecords || 0).toLocaleString()}건</b>)`;
            }
            refreshDongDatalist();

            // Support URL query params on standalone page (e.g., ?date=2023-07-14&region=27260&dong=범어동)
            if (!opts.embedded) {
                const usp = new URLSearchParams(window.location.search);
                const qDate = usp.get('date');
                const qReg = usp.get('region');
                const qDong = usp.get('dong');
                if (qReg) $('region').value = qReg;
                if (qDong) $('dong').value = qDong;
                if (qDate) {
                    $('date-text').value = qDate;
                    updateParsedHint();
                    runSearch();
                }
            }
        }).catch(err => {
            const sub = $('meta-subtitle');
            if (sub) sub.innerHTML = `<span class="text-rose-600 font-bold">메타데이터 로드 지연 (${escHtml(err.message)}) — 조회 시 자동 재시도합니다.</span>`;
        });

        state.runSearch = runSearch;
        return state;
    }

    // Global action bridges for inline card buttons
    window.__bfToggleDetail = function (detailId, btnEl) {
        const el = document.getElementById(detailId);
        if (!el) return;
        const willOpen = el.classList.contains('hidden');
        el.classList.toggle('hidden', !willOpen);
        if (btnEl) {
            const chev = btnEl.querySelector('.bf-chevron');
            const lbl = btnEl.querySelector('.bf-toggle-label');
            if (chev) chev.textContent = willOpen ? 'expand_less' : 'expand_more';
            if (lbl) lbl.textContent = willOpen ? (btnEl.dataset.openLabel || '상세 접기') : (btnEl.dataset.closedLabel || '상세 펼치기');
        }
    };

    window.__bfRetry = function (prefix) {
        const st = _instances.get(prefix);
        if (st && st.runSearch) st.runSearch();
    };

    window.__bfCopyAddr = function (prefix, idx, mode) {
        const st = _instances.get(prefix);
        if (!st || !st.renderedRows[idx]) return;
        const grp = st.renderedRows[idx];
        const r = grp.primary;
        if (mode === 'jibun') {
            copyText(r.jibunAddr, `지번주소 복사됨: ${r.jibunAddr}`);
        } else if (mode === 'road') {
            copyText(r.roadAddr, `도로명주소 복사됨: ${r.roadAddr}`);
        } else {
            const flStr = `${r.ugrndFlr > 0 ? `지하${r.ugrndFlr}층/` : ''}지상${r.grndFlr}층`;
            const area = grp.items.length > 1 ? grp.totalTotArea : r.totArea;
            const py = area > 0 ? Math.round((area / 3.3058) * 10) / 10 : 0;
            const lines = [
                `[건축물대장 조회 결과]`,
                `• 지번주소: ${r.jibunAddr}`,
                r.roadAddr ? `• 도로명주소: ${r.roadAddr}` : null,
                r.bldNm ? `• 건물명: ${r.bldNm}${grp.items.length > 1 ? ` (총 ${grp.items.length}개동)` : (r.dongNm ? ` ${r.dongNm}` : '')}` : null,
                `• 사용승인일: ${formatYmdDot(r.useAprDay)}`,
                `• 주용도: ${r.purp}${r.etcPurp ? ` (${r.etcPurp})` : ''}`,
                r.grndFlr > 0 ? `• 층수: ${flStr}` : null,
                area > 0 ? `• 연면적: ${area.toLocaleString()}㎡ (${py.toLocaleString()}평)` : null,
                r.platArea > 0 ? `• 대지면적: ${r.platArea.toLocaleString()}㎡ (${r.platPyeong.toLocaleString()}평)` : null,
                grp.totalPkng > 0 ? `• 주차대수: ${grp.totalPkng}대` : null
            ].filter(Boolean);
            copyText(lines.join('\n'), '건물 주소·제원 요약이 복사되었습니다!');
        }
    };

    window.__bfSendToContract = function (prefix, idx) {
        const st = _instances.get(prefix);
        if (!st || !st.renderedRows[idx]) return;
        const r = st.renderedRows[idx].primary;
        const addrEl = document.getElementById('bs-ct-address');
        const usageEl = document.getElementById('bs-ct-usage');
        const floorEl = document.getElementById('bs-ct-floor');
        if (addrEl) addrEl.value = r.jibunAddr;
        if (usageEl && r.purp) usageEl.value = r.purp;
        if (floorEl && r.grndFlr > 0) floorEl.value = `총 지상 ${r.grndFlr}층${r.ugrndFlr > 0 ? ` / 지하 ${r.ugrndFlr}층` : ''}`;
        if (typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('contract');
        }
        notify(`계약서 소재지에 "${r.jibunAddr}" 입력 완료!`);
    };

    const _roadviewCoordCache = new Map();

    async function fetchArcGisExactCoords(query) {
        const q = String(query || '').trim();
        if (!q) return null;
        try {
            const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(q)}&countryCode=KOR&outFields=Addr_type,Match_addr&maxLocations=3`;
            const res = await fetch(url);
            if (!res.ok) return null;
            const data = await res.json();
            const candidates = Array.isArray(data && data.candidates) ? data.candidates : [];
            const exactTypes = new Set(['PointAddress', 'StreetAddress', 'Subaddress', 'StreetAddressExt', 'StreetInt', 'POI']);
            for (const cand of candidates) {
                if (!cand || !cand.location || cand.score < 80) continue;
                const addrType = cand.attributes && cand.attributes.Addr_type ? String(cand.attributes.Addr_type) : '';
                if (!exactTypes.has(addrType)) continue;
                const lat = Number(cand.location.y);
                const lng = Number(cand.location.x);
                if (lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132) return [lat, lng];
            }
            const top = candidates[0];
            if (top && top.location && top.score >= 78) {
                const lat = Number(top.location.y);
                const lng = Number(top.location.x);
                if (lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132) return [lat, lng];
            }
        } catch (_) {}
        return null;
    }

    async function fetchNominatimCoords(query) {
        const q = String(query || '').trim();
        if (!q) return null;
        try {
            const url = `https://nominatim.openstreetmap.org/search?format=json&accept-language=ko&countrycodes=kr&limit=1&q=${encodeURIComponent(q)}`;
            const res = await fetch(url);
            if (!res.ok) return null;
            const arr = await res.json();
            if (Array.isArray(arr) && arr[0]) {
                const lat = Number(arr[0].lat);
                const lng = Number(arr[0].lon);
                if (lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132) return [lat, lng];
            }
        } catch (_) {}
        return null;
    }

    async function resolveAddressCoordsForRoadview(roadAddr, jibunAddr) {
        const cacheKey = `${roadAddr || ''}|${jibunAddr || ''}`;
        if (_roadviewCoordCache.has(cacheKey)) {
            return _roadviewCoordCache.get(cacheKey);
        }
        // Prefer road address first (building entrance directly faces the street for clearest Roadview!)
        const queries = [String(roadAddr || '').trim(), String(jibunAddr || '').trim()].filter(Boolean);
        for (const q of queries) {
            if (typeof window.geocodeKoreanAddressToCoords === 'function') {
                try {
                    const hit = await window.geocodeKoreanAddressToCoords(q, '', { exactOnly: true });
                    if (Array.isArray(hit) && hit.length === 2 && hit[0] >= 33 && hit[0] <= 39 && hit[1] >= 124 && hit[1] <= 132) {
                        _roadviewCoordCache.set(cacheKey, hit);
                        return hit;
                    }
                } catch (_) {}
            }
            const arcHit = await fetchArcGisExactCoords(q);
            if (arcHit) {
                _roadviewCoordCache.set(cacheKey, arcHit);
                return arcHit;
            }
        }
        for (const q of queries) {
            const nomHit = await fetchNominatimCoords(q);
            if (nomHit) {
                _roadviewCoordCache.set(cacheKey, nomHit);
                return nomHit;
            }
        }
        return null;
    }

    const _roadviewUrlCache = new Map();

    async function resolveBuildingFacingRoadviewUrl(roadAddr, jibunAddr) {
        const cacheKey = `${roadAddr || ''}|${jibunAddr || ''}`;
        if (_roadviewUrlCache.has(cacheKey)) {
            return _roadviewUrlCache.get(cacheKey);
        }

        // 1. Primary: call authenticated /api/config action=roadview (exact Kakao parcel coords + camera->building bearing pan/rvPan)
        try {
            const headers = Object.assign(
                { 'Content-Type': 'application/json' },
                (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
            );
            const res = await fetch('/api/config?action=roadview', {
                method: 'POST',
                headers,
                body: JSON.stringify({ action: 'roadview', roadAddr, jibunAddr })
            });
            if (res.ok) {
                const data = await res.json();
                if (data && data.ok && data.url) {
                    _roadviewUrlCache.set(cacheKey, data.url);
                    return data.url;
                }
            }
        } catch (_) {}

        // 2. Fallback: client-side geocoder -> Kakao Roadview link
        const coords = await resolveAddressCoordsForRoadview(roadAddr, jibunAddr);
        if (coords) {
            const fallbackRv = `https://map.kakao.com/link/roadview/${coords[0].toFixed(6)},${coords[1].toFixed(6)}`;
            _roadviewUrlCache.set(cacheKey, fallbackRv);
            return fallbackRv;
        }
        return '';
    }

    window.__bfOpenRoadview = async function (prefix, idx, btnEl) {
        const st = _instances.get(prefix);
        if (!st || !st.renderedRows[idx]) return;
        const r = st.renderedRows[idx].primary;
        const roadAddr = String(r.roadAddr || '').trim();
        const jibunAddr = String(r.jibunAddr || '').trim();
        const displayAddr = roadAddr || jibunAddr;
        if (!displayAddr) return;

        const cacheKey = `${roadAddr}|${jibunAddr}`;
        if (_roadviewUrlCache.has(cacheKey)) {
            window.open(_roadviewUrlCache.get(cacheKey), '_blank', 'noopener,noreferrer');
            return;
        }

        // Open new tab synchronously inside user gesture to avoid mobile/desktop popup blockers
        let rvWin = null;
        try {
            rvWin = window.open('about:blank', '_blank');
            if (rvWin && rvWin.document) {
                rvWin.document.open();
                rvWin.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>카카오 로드뷰 이동 중...</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0f172a;color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,sans-serif;text-align:center;padding:24px}.box{background:#1e293b;border:1px solid #334155;border-radius:18px;padding:28px 24px;max-width:420px;box-shadow:0 20px 50px rgba(0,0,0,.4)}.t{font-size:18px;font-weight:900;margin-bottom:8px}.a{font-size:14px;color:#93c5fd;font-weight:700;word-break:keep-all}</style></head><body><div class="box"><div class="t">📷 건물 정면 로드뷰로 이동 중...</div><div class="a">${escHtml(displayAddr)}</div></div></body></html>`);
                rvWin.document.close();
            }
        } catch (_) {
            rvWin = null;
        }

        const origHtml = btnEl ? btnEl.innerHTML : '';
        if (btnEl) {
            btnEl.disabled = true;
            btnEl.innerHTML = '<span>⏳</span><span>방향 맞추는 중...</span>';
        }

        try {
            const directUrl = await resolveBuildingFacingRoadviewUrl(roadAddr, jibunAddr);
            const targetUrl = directUrl || `https://map.kakao.com/?q=${encodeURIComponent(displayAddr)}`;

            if (!directUrl) {
                notify('정확한 좌표를 찾지 못해 카카오맵 검색 화면으로 연결했습니다.');
            }
            if (rvWin && !rvWin.closed) {
                try { rvWin.opener = null; } catch (_) {}
                rvWin.location.replace(targetUrl);
            } else {
                window.open(targetUrl, '_blank', 'noopener,noreferrer');
            }
        } catch (_) {
            const fallbackUrl = `https://map.kakao.com/?q=${encodeURIComponent(displayAddr)}`;
            if (rvWin && !rvWin.closed) {
                try { rvWin.opener = null; } catch (_) {}
                rvWin.location.replace(fallbackUrl);
            } else {
                window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
            }
        } finally {
            if (btnEl) {
                btnEl.disabled = false;
                btnEl.innerHTML = origHtml;
            }
        }
    };

    window.mountBuildingFinder = mountBuildingFinder;
    window.parseFlexibleApprovalDate = parseFlexibleDate;
})();
