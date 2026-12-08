// =========================================================================
// 국가법령정보센터(law.go.kr) AI 실무 정리 + 실시간 법조문·과태료·판례·조례 검색기 (law-finder.js)
// 백엔드 프록시: /api/config?action=law-brief | law-search (관리자 인증 필수)
// =========================================================================
(function () {
    'use strict';

    const FONT_SCALE_STORAGE_KEY = 'choi_suite_font_scale_v1';

    const LAW_CATEGORIES = [
        {
            id: 'trade',
            label: '🏠 매매·중개·등기·세금 (10)',
            laws: [
                '공인중개사법',
                '부동산 거래신고 등에 관한 법률',
                '민법',
                '부동산등기법',
                '부동산 실권리자명의 등기에 관한 법률',
                '지방세법',
                '소득세법',
                '종합부동산세법',
                '감정평가 및 감정평가사에 관한 법률',
                '전자문서 및 전자거래 기본법'
            ]
        },
        {
            id: 'lease',
            label: '🔑 임대차·주택·집합건물 (9)',
            laws: [
                '상가건물 임대차보호법',
                '주택임대차보호법',
                '집합건물의 소유 및 관리에 관한 법률',
                '민간임대주택에 관한 특별법',
                '주택법',
                '공동주택관리법',
                '도시 및 주거환경정비법',
                '빈집 및 소규모주택 정비에 관한 특례법',
                '전세사기피해자 지원 및 주거안정에 관한 특별법'
            ]
        },
        {
            id: 'building',
            label: '🏗️ 건축·토지·농지·주차 (11)',
            laws: [
                '건축법',
                '국토의 계획 및 이용에 관한 법률',
                '주차장법',
                '장애인·노인·임산부 등의 편의증진 보장에 관한 법률',
                '농지법',
                '산지관리법',
                '개발제한구역의 지정 및 관리에 관한 특별조치법',
                '도시개발법',
                '도로법',
                '하수도법',
                '공간정보의 구축 및 관리 등에 관한 법률'
            ]
        },
        {
            id: 'license',
            label: '🏪 업종별 인허가·소방·위생 (16)',
            laws: [
                '의료법',
                '약사법',
                '식품위생법',
                '공중위생관리법',
                '학원의 설립·운영 및 과외교습에 관한 법률',
                '체육시설의 설치·이용에 관한 법률',
                '다중이용업소의 안전관리에 관한 특별법',
                '소방시설 설치 및 관리에 관한 법률',
                '영유아보육법',
                '노인복지법',
                '관광진흥법',
                '게임산업진흥에 관한 법률',
                '음악산업진흥에 관한 법률',
                '수의사법',
                '동물보호법',
                '교육환경 보호에 관한 법률'
            ]
        }
    ];

    const ALL_CORE_LAWS = LAW_CATEGORIES.flatMap(c => c.laws);

    const SITUATION_PRESETS = [
        { label: '🏥 한의원·의원 개설 (용도·편의시설)', query: '한의원 개설 방법 근린생활시설 장애인편의시설' },
        { label: '💊 약국 개설 (담합·전용통로)', query: '약국 개설 요건 약사법 전용통로 근린생활시설' },
        { label: '🍽️ 음식점·카페 개설 (50㎡ 기준)', query: '음식점 카페 개설 용도 장애인편의시설 50제곱미터' },
        { label: '🏫 학원·교습소·스터디카페', query: '학원 교습소 개설 용도 500제곱미터 유해업소' },
        { label: '🐾 동물병원·애견미용·호텔', query: '동물병원 애견미용실 애견호텔 개설 요건 용도' },
        { label: '✂️ 미용실·네일·숙박업', query: '미용실 피부관리 네일샵 숙박업 개설 공중위생관리법' },
        { label: '🏗️ 용도변경·부설주차장·이행강제금', query: '건축물 용도변경 부설주차장 위반건축물 이행강제금' },
        { label: '🌾 농지취득(농취증)·개발행위', query: '농지취득자격증명 농지전용 토지 개발행위허가' },
        { label: '💰 상가 권리금 회수 방해', query: '상가 권리금 회수 기회 방해 손해배상' },
        { label: '🏠 주택 묵시적 갱신·대항력', query: '주택 임대차 묵시적 갱신 해지 통보' },
        { label: '📢 중개대상물 표시·광고·보수', query: '중개대상물 표시 광고 필수 명시사항' },
        { label: '📝 계약금·가계약 해제·누수하자', query: '계약금 해약금 해제 배액 상환' }
    ];

    const PENALTY_PRESETS = [
        { label: '공인중개사법 표시·광고 (18조의2)', law: '공인중개사법', no: '18의2' },
        { label: '중개대상물 확인·설명 (25조)', law: '공인중개사법', no: '25' },
        { label: '중개보수 초과·금지행위 (33조)', law: '공인중개사법', no: '33' },
        { label: '부동산 거래신고 위반 (3조)', law: '부동산 거래신고 등에 관한 법률', no: '3' },
        { label: '주택 임대차 신고 위반 (6조의2)', law: '부동산 거래신고 등에 관한 법률', no: '6의2' },
        { label: '건축법 위반 이행강제금 (80조)', law: '건축법', no: '80' }
    ];

    const PRECEDENT_PRESETS = [
        '권리금 회수 방해',
        '임대차 원상복구 범위',
        '중개보수 손해배상',
        '계약금 해약금 해제',
        '묵시적 갱신 해지',
        '누수 하자담보책임',
        '약국 개설 구내 분할',
        '집합건물 관리비 승계'
    ];

    const ORDINANCE_PRESETS = [
        '대구광역시 주택 중개보수',
        '대구광역시 건축 조례',
        '대구광역시 주차장 설치',
        '대구광역시 도시계획 조례',
        '경산시 건축 조례',
        '경산시 도시계획 조례',
        '경상북도 주택 중개보수'
    ];

    const _rpcCache = new Map();
    const _instances = new Map();

    // Shared font-scale stylesheet & state (synced with building-finder.js)
    function ensureSuiteFontScaleCss() {
        if (document.getElementById('choi-suite-font-scale-css')) return;
        const st = document.createElement('style');
        st.id = 'choi-suite-font-scale-css';
        st.textContent = `
            /* 보통 (기본보다 읽기 편하게 13~15px 기준) */
            .choi-scalable.scale-md .text-\\[10px\\] { font-size: 11.5px !important; line-height: 1.4 !important; }
            .choi-scalable.scale-md .text-\\[11px\\] { font-size: 12.5px !important; line-height: 1.45 !important; }
            .choi-scalable.scale-md .text-xs { font-size: 13.5px !important; line-height: 1.55 !important; }
            .choi-scalable.scale-md .text-\\[13px\\] { font-size: 14.5px !important; line-height: 1.6 !important; }
            .choi-scalable.scale-md .text-sm { font-size: 15px !important; line-height: 1.6 !important; }
            .choi-scalable.scale-md .text-base { font-size: 16.5px !important; line-height: 1.5 !important; }
            .choi-scalable.scale-md pre { font-size: 12.5px !important; }

            /* 크게 (기본값 — 데스크톱/모바일에서 또렷하게 읽기 좋음) */
            .choi-scalable.scale-lg .text-\\[10px\\] { font-size: 12.5px !important; line-height: 1.45 !important; }
            .choi-scalable.scale-lg .text-\\[11px\\] { font-size: 14px !important; line-height: 1.5 !important; }
            .choi-scalable.scale-lg .text-xs { font-size: 15px !important; line-height: 1.65 !important; }
            .choi-scalable.scale-lg .text-\\[13px\\] { font-size: 16px !important; line-height: 1.7 !important; }
            .choi-scalable.scale-lg .text-sm { font-size: 16.5px !important; line-height: 1.7 !important; }
            .choi-scalable.scale-lg .text-base { font-size: 18.5px !important; line-height: 1.55 !important; }
            .choi-scalable.scale-lg .text-lg { font-size: 20px !important; line-height: 1.45 !important; }
            .choi-scalable.scale-lg input, .choi-scalable.scale-lg select { font-size: 16px !important; }
            .choi-scalable.scale-lg pre { font-size: 13.5px !important; line-height: 1.5 !important; }

            /* 아주 크게 (큰 글씨 모드) */
            .choi-scalable.scale-xl .text-\\[10px\\] { font-size: 14px !important; line-height: 1.45 !important; }
            .choi-scalable.scale-xl .text-\\[11px\\] { font-size: 15.5px !important; line-height: 1.55 !important; }
            .choi-scalable.scale-xl .text-xs { font-size: 17px !important; line-height: 1.7 !important; }
            .choi-scalable.scale-xl .text-\\[13px\\] { font-size: 18px !important; line-height: 1.75 !important; }
            .choi-scalable.scale-xl .text-sm { font-size: 19px !important; line-height: 1.75 !important; }
            .choi-scalable.scale-xl .text-base { font-size: 21px !important; line-height: 1.55 !important; }
            .choi-scalable.scale-xl .text-lg { font-size: 23px !important; line-height: 1.45 !important; }
            .choi-scalable.scale-xl input, .choi-scalable.scale-xl select { font-size: 18px !important; }
            .choi-scalable.scale-xl pre { font-size: 15px !important; line-height: 1.55 !important; }
        `;
        document.head.appendChild(st);
    }

    function getSavedFontScale() {
        try {
            const v = localStorage.getItem(FONT_SCALE_STORAGE_KEY);
            if (v === 'md' || v === 'lg' || v === 'xl') return v;
        } catch (_) {}
        return 'lg'; // Default to 크게 for comfortable legibility
    }

    function applyGlobalSuiteFontScale(scale) {
        const clean = (scale === 'md' || scale === 'lg' || scale === 'xl') ? scale : 'lg';
        try { localStorage.setItem(FONT_SCALE_STORAGE_KEY, clean); } catch (_) {}
        document.querySelectorAll('.choi-scalable').forEach(el => {
            el.classList.remove('scale-md', 'scale-lg', 'scale-xl');
            el.classList.add(`scale-${clean}`);
        });
        document.querySelectorAll('.choi-font-scale-btn').forEach(btn => {
            const active = btn.dataset.scale === clean;
            btn.className = active
                ? 'choi-font-scale-btn px-2.5 py-1 rounded-lg bg-[#0B2545] text-white font-black text-xs whitespace-nowrap cursor-pointer transition'
                : 'choi-font-scale-btn px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-bold text-xs whitespace-nowrap cursor-pointer transition';
        });
    }
    window.applyGlobalSuiteFontScale = applyGlobalSuiteFontScale;

    function renderFontScaleToolbar() {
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

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    // Safely encode a JS string literal embedded inside a double-quoted HTML attribute (e.g., onclick="fn('...')")
    function jsAttrArg(s) {
        return esc(String(s == null ? '' : s)
            .replace(/\\/g, '\\\\')
            .replace(/'/g, "\\'")
            .replace(/\r/g, '\\r')
            .replace(/\n/g, '\\n'));
    }

    function fmtDate(d) {
        const s = String(d || '').trim();
        if (/^\d{8}$/.test(s)) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
        return s || '';
    }

    function notify(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
            return;
        }
        alert(msg);
    }

    function copyText(text, msg) {
        if (!text || !text.trim()) return;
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

    function parseArticleNo(raw) {
        const s = String(raw || '').trim().replace(/^제/, '').replace(/조$/, '').trim();
        if (!s) return null;
        const m = s.match(/^(\d+)\s*(?:조)?\s*(?:의|-)\s*(\d+)$/);
        if (m) return { no: parseInt(m[1], 10), branch: m[2], rawNo: `${parseInt(m[1], 10)}의${m[2]}` };
        const m2 = s.match(/^(\d+)$/);
        if (m2) return { no: parseInt(m2[1], 10), branch: '', rawNo: `${parseInt(m2[1], 10)}` };
        return null;
    }

    function parseDirectCitation(q) {
        const s = String(q || '').trim();
        const m = s.match(/^(.+?)\s+제?\s*(\d+)\s*조(?:\s*의\s*(\d+))?$/);
        if (!m) return null;
        let lawName = m[1].trim();
        const alias = {
            '상가임대차법': '상가건물 임대차보호법',
            '상임법': '상가건물 임대차보호법',
            '주임법': '주택임대차보호법',
            '주택임대차법': '주택임대차보호법',
            '집합건물법': '집합건물의 소유 및 관리에 관한 법률',
            '부동산거래신고법': '부동산 거래신고 등에 관한 법률',
            '국토계획법': '국토의 계획 및 이용에 관한 법률',
            '국계법': '국토의 계획 및 이용에 관한 법률',
            '장애인등편의법': '장애인·노인·임산부 등의 편의증진 보장에 관한 법률'
        };
        if (alias[lawName]) lawName = alias[lawName];
        return { lawName, no: parseInt(m[2], 10), branch: m[3] || '' };
    }

    async function callLawEndpoint(action, bodyObj, bypassCache = false) {
        const cacheKey = `${action}::${JSON.stringify(bodyObj || {})}`;
        if (!bypassCache && _rpcCache.has(cacheKey)) return _rpcCache.get(cacheKey);

        const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
        const endpoint = (typeof window.LAW_SEARCH_API_URL === 'string' && window.LAW_SEARCH_API_URL.trim())
            ? window.LAW_SEARCH_API_URL.trim()
            : `/api/config?action=${encodeURIComponent(action)}`;

        const res = await fetch(endpoint, {
            method: 'POST',
            headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
            body: JSON.stringify(Object.assign({ action }, bodyObj || {})),
            cache: 'no-store'
        });

        const payload = await res.json().catch(() => ({}));
        if (!res.ok || !payload.ok) {
            const msg = payload.error || (payload.data && (payload.data.오류 || payload.data.error || payload.data.안내)) || `법령 조회 실패 (HTTP ${res.status})`;
            throw new Error(msg);
        }
        _rpcCache.set(cacheKey, payload);
        return payload;
    }

    async function callLawApi(tool, args) {
        const payload = await callLawEndpoint('law-search', { tool, args: args || {} });
        return payload.data;
    }

    async function callLawBrief(query, bypassCache = false, model = '') {
        const body = { query };
        if (model) body.model = model;
        return await callLawEndpoint('law-brief', body, bypassCache);
    }

    function articleDataToPlainText(d) {
        if (!d) return '';
        const lines = [];
        lines.push(`「${d['법령명'] || ''}」 ${d['조문'] || ''}${d['제목'] ? `(${d['제목']})` : ''}`.trim());
        if (d['법령_시행일자'] || d['시행일자']) lines.push(`[시행 ${fmtDate(d['법령_시행일자'] || d['시행일자'])}]`);
        lines.push('━━━━━━━━━━━━━━━━━━');
        if (d['본문'] && (!Array.isArray(d['항']) || d['항'].length === 0)) {
            lines.push(d['본문']);
        } else if (Array.isArray(d['항']) && d['항'].length > 0) {
            if (d['본문'] && d['본문'].trim() !== `${d['조문']}(${d['제목']})`) lines.push(d['본문']);
            for (const h of d['항']) {
                if (h['내용']) lines.push(h['내용']);
                if (Array.isArray(h['호'])) {
                    for (const ho of h['호']) {
                        if (ho['내용']) lines.push(`  ${ho['내용']}`);
                        if (Array.isArray(ho['목'])) {
                            for (const mok of ho['목']) {
                                if (mok['내용']) lines.push(`    ${mok['내용']}`);
                            }
                        }
                    }
                }
            }
        }
        lines.push('━━━━━━━━━━━━━━━━━━');
        lines.push(`출처: 국가법령정보센터${d['출처'] ? ` (${d['출처']})` : ' (https://www.law.go.kr)'}`);
        return lines.join('\n');
    }

    function summaryToPlainText(summary) {
        if (!summary) return '';
        const lines = [`[${summary.title || 'AI 심층 실무 정리'}]`, summary.headline || '', '━━━━━━━━━━━━━━━━━━'];
        (summary.points || []).forEach(p => {
            lines.push(`■ ${p.label || ''}`);
            lines.push(p.text || '');
            lines.push('');
        });
        if (Array.isArray(summary.checklist) && summary.checklist.length > 0) {
            lines.push('[계약 전 현장 · 관공서 체크리스트]');
            summary.checklist.forEach(c => lines.push(`☑ ${c}`));
            lines.push('');
        }
        if (summary.specialClause) {
            lines.push('[추천 계약서 특약 문구]');
            lines.push(summary.specialClause);
            lines.push('');
        }
        if (summary.caution) lines.push(summary.caution);
        lines.push('출처: 국가법령정보센터(law.go.kr) 실시간 법령 기준 · 최가네부동산');
        return lines.join('\n').trim();
    }

    function renderSummaryCardHtml(summary, prefix) {
        if (!summary) return '';
        const modelTag = summary.modelLabel || (summary.model ? summary.model : 'Gemini AI');
        const badgeLabel = summary.engine === 'gemini-ai'
            ? `🤖 ${esc(modelTag)} 실시간 심층 실무 분석`
            : (summary.engine === 'broker-curated' ? '🤖 AI 부동산 실무 핵심 정리 · 법령 직연동' : '🤖 AI 조회 결과 핵심 요약');

        const fallbackNote = summary.fallbackFrom ? `
            <div class="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span class="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-lg">
                    ⚡ ${esc(summary.fallbackFrom)} ${summary.primaryAttempts ? `${summary.primaryAttempts}회 시도 후 ` : ''}일시 혼잡으로 ${esc(modelTag)} 자동 전환됨
                </span>
                <button type="button" onclick="window.__lfRetryPrimary('${prefix}')"
                    class="px-2.5 py-0.5 rounded-lg bg-white hover:bg-blue-50 text-[#003891] border border-[#003891]/30 font-extrabold text-[11px] cursor-pointer transition">
                    🔄 ${esc(summary.fallbackFrom)}로 다시 분석
                </button>
            </div>` : '';

        return `
        <section class="bg-gradient-to-br from-[#f0f6ff] via-white to-[#f8fafc] dark:from-slate-800 dark:to-slate-900 rounded-2xl border-2 border-[#003891]/30 p-4 sm:p-5 shadow-xs space-y-3.5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-blue-200/70">
                <div class="space-y-1">
                    <span class="inline-block px-2.5 py-0.5 rounded-full bg-[#003891] text-white text-[11px] font-black">${badgeLabel}</span>
                    ${fallbackNote}
                    <h4 class="text-base font-black text-[#0B2545] dark:text-white">${esc(summary.title || '실무 심층 정리')}</h4>
                </div>
                <button type="button" onclick="window.__lfCopySummary('${prefix}')"
                    class="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-extrabold text-xs cursor-pointer shrink-0 transition self-start sm:self-auto">
                    📋 전체 정리 복사
                </button>
            </div>

            <div class="p-3.5 rounded-xl bg-white dark:bg-slate-800 border-l-4 border-[#003891] text-sm font-extrabold text-[#0B2545] dark:text-slate-100 leading-relaxed shadow-2xs whitespace-pre-line">
                ${esc(summary.headline || '')}
            </div>

            ${Array.isArray(summary.points) && summary.points.length > 0 ? `
            <div class="grid grid-cols-1 gap-2.5">
                ${summary.points.map(pt => `
                    <div class="p-4 rounded-xl bg-white/95 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-1.5">
                        <div class="text-sm font-black text-[#003891] dark:text-blue-300">${esc(pt.label || '')}</div>
                        <div class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">${esc(pt.text || '')}</div>
                    </div>`).join('')}
            </div>` : ''}

            ${Array.isArray(summary.checklist) && summary.checklist.length > 0 ? `
            <div class="p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div class="text-sm font-black text-emerald-900 dark:text-emerald-300">✅ 계약 전 현장 · 관공서 필수 체크리스트</div>
                <ul class="space-y-1.5 text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed">
                    ${summary.checklist.map(c => `<li class="flex items-start gap-2"><span class="text-emerald-700 font-black shrink-0">✓</span><span>${esc(c)}</span></li>`).join('')}
                </ul>
            </div>` : ''}

            ${summary.specialClause ? `
            <div class="p-4 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-800 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="text-sm font-black text-indigo-950 dark:text-indigo-200">📝 추천 계약서 특약 문구</div>
                    <button type="button" onclick="window.__lfCopyClause('${prefix}')"
                        class="px-3 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold text-xs cursor-pointer transition">
                        📋 특약만 복사
                    </button>
                </div>
                <div class="p-3 rounded-lg bg-white/90 dark:bg-slate-900 border border-indigo-200/80 text-xs sm:text-sm text-slate-800 dark:text-slate-100 font-semibold leading-relaxed whitespace-pre-line">
                    ${esc(summary.specialClause)}
                </div>
            </div>` : ''}

            ${summary.caution ? `
            <div class="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm text-amber-950 font-semibold leading-relaxed whitespace-pre-line">
                ${esc(summary.caution)}
            </div>` : ''}
        </section>`;
    }

    function renderArticleHtml(d, prefix) {
        const lawName = d['법령명'] || '';
        const artLabel = d['조문'] || '';
        const artTitle = d['제목'] || '';
        const efDate = fmtDate(d['법령_시행일자'] || d['시행일자']);
        const srcUrl = d['출처'] || 'https://www.law.go.kr/';
        const rawNo = d['가지번호'] ? `${d['조문번호']}의${d['가지번호']}` : String(d['조문번호'] || '');

        let bodyHtml = '';
        if (Array.isArray(d['항']) && d['항'].length > 0) {
            const lead = (d['본문'] && d['본문'].trim() !== `${artLabel}(${artTitle})`)
                ? `<div class="text-sm font-bold text-slate-800 dark:text-slate-100 mb-2 leading-relaxed">${esc(d['본문'])}</div>`
                : '';
            const hangsHtml = d['항'].map(h => {
                const hosHtml = Array.isArray(h['호']) && h['호'].length > 0
                    ? `<div class="mt-2 pl-4 space-y-1.5 border-l-2 border-slate-200 dark:border-slate-700">${h['호'].map(ho => {
                        const moksHtml = Array.isArray(ho['목']) && ho['목'].length > 0
                            ? `<div class="mt-1 pl-3 space-y-1 text-xs text-slate-600 dark:text-slate-300">${ho['목'].map(m => `<div>${esc(m['내용'] || '')}</div>`).join('')}</div>`
                            : '';
                        return `<div class="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">${esc(ho['내용'] || '')}${moksHtml}</div>`;
                    }).join('')}</div>`
                    : '';
                return `<div class="py-2 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">${esc(h['내용'] || '')}${hosHtml}</div>`;
            }).join('');
            bodyHtml = lead + `<div class="divide-y divide-slate-100 dark:divide-slate-800">${hangsHtml}</div>`;
        } else {
            bodyHtml = `<div class="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">${esc(d['본문'] || d['rawText'] || '조문 본문이 없습니다.')}</div>`;
        }

        const isStatute = lawName && !/시행령|시행규칙/.test(lawName);

        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-[#003891]/30 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-[#0B2545] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="space-y-0.5 min-w-0">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded bg-white/15 text-blue-100 text-[11px] font-extrabold">${esc(lawName)}</span>
                        ${efDate ? `<span class="px-2 py-0.5 rounded bg-emerald-500/25 text-emerald-200 text-[11px] font-bold">시행 ${esc(efDate)}</span>` : ''}
                    </div>
                    <h4 class="text-base font-black text-white">${esc(artLabel)}${artTitle ? ` (${esc(artTitle)})` : ''}</h4>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                        class="px-3 py-1.5 rounded-lg bg-white text-[#0B2545] hover:bg-blue-50 font-extrabold text-xs cursor-pointer transition">📋 원문 인용 복사</button>
                    <a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs transition">법령 원문 ↗</a>
                </div>
            </div>
            <div class="p-4 sm:p-5 bg-slate-50/40 dark:bg-slate-900">
                <blockquote class="bg-white dark:bg-slate-800/60 border-l-4 border-[#003891] rounded-r-xl p-4 shadow-2xs">
                    ${bodyHtml}
                </blockquote>
                ${isStatute && rawNo ? `
                <div class="mt-3 pt-3 border-t border-slate-200/80 dark:border-slate-700 flex flex-wrap items-center gap-2">
                    <button type="button" onclick="window.__lfOpenThreeTier('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', '${jsAttrArg(rawNo)}')"
                        class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-extrabold text-xs cursor-pointer transition">⚖️ 시행령·시행규칙 3단 비교</button>
                    <button type="button" onclick="window.__lfOpenPenalties('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', '${jsAttrArg(rawNo)}')"
                        class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-extrabold text-xs cursor-pointer transition">🚨 이 조문 위반 시 과태료·벌칙</button>
                    <button type="button" onclick="window.__lfOpenArticleList('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}')"
                        class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer transition">📑 「${esc(lawName)}」 전체 목차</button>
                </div>` : ''}
            </div>
        </article>`;
    }

    function renderAttachedFormHtml(d, prefix) {
        const forms = Array.isArray(d['별표']) ? d['별표'] : [];
        const b = forms[0] || {};
        const lawName = d['법령명'] || '';
        const efDate = fmtDate(d['시행일자']);
        const srcUrl = b['별표주소'] || d['출처'] || 'https://www.law.go.kr/';

        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-blue-200 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-[#003891] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div class="space-y-0.5">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded bg-white/20 text-[11px] font-extrabold">${esc(lawName)} ${esc(b['별표'] || '')}</span>
                        ${efDate ? `<span class="text-[11px] text-blue-100 font-bold">시행 ${esc(efDate)}</span>` : ''}
                    </div>
                    <h4 class="text-base font-black">${esc(b['제목'] || '법령 별표 전문')}</h4>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                        class="px-3 py-1.5 rounded-lg bg-white text-[#003891] font-extrabold text-xs cursor-pointer">📋 별표 본문 복사</button>
                    ${b['원문PDF'] ? `<a href="${esc(b['원문PDF'])}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-extrabold text-xs">PDF 다운로드</a>` : ''}
                    <a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs">원문 ↗</a>
                </div>
            </div>
            <div class="p-4 sm:p-5 bg-slate-50/70">
                <pre class="overflow-x-auto whitespace-pre-wrap text-xs sm:text-sm font-sans leading-relaxed bg-white p-4 rounded-xl border border-slate-200 text-slate-800 max-h-[620px] overflow-y-auto">${esc(b['본문'] || '별표 본문이 없습니다.')}</pre>
            </div>
        </article>`;
    }

    function renderThreeTierHtml(d, prefix) {
        const lawObj = d['법률_조문'] || {};
        const decs = Array.isArray(d['시행령_조문']) ? d['시행령_조문'] : [];
        const rules = Array.isArray(d['시행규칙_조문']) ? d['시행규칙_조문'] : [];
        const srcUrl = (typeof d['출처'] === 'string' ? d['출처'] : '') || 'https://www.law.go.kr/';

        const renderSubCol = (title, badgeCls, items) => {
            if (!items.length) {
                return `<div class="bg-slate-50 rounded-xl p-4 border border-slate-200 text-xs text-slate-400">
                    <div class="font-black text-slate-600 mb-1">${title}</div>
                    위임된 하위 조문이 없습니다.
                </div>`;
            }
            return `<div class="bg-white rounded-xl p-4 border border-slate-200 space-y-3">
                <div class="inline-block px-2 py-0.5 rounded text-[11px] font-black ${badgeCls}">${title} (${items.length}건)</div>
                ${items.map(it => `
                    <div class="pt-2 border-t border-slate-100 first:border-t-0 first:pt-0 space-y-1">
                        <div class="text-sm font-black text-[#0B2545]">${esc(it['법령'] || '')} ${esc(it['조'] || '')}</div>
                        <div class="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">${esc(it['내용'] || '')}</div>
                    </div>`).join('')}
            </div>`;
        };

        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-[#003891] text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="text-[11px] text-blue-100 font-bold">법제처 3단 비교 (법률 · 시행령 · 시행규칙)</div>
                    <h4 class="text-base font-black">${esc(d['법률'] || '')} ${esc(lawObj['조문'] || '')}</h4>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                        class="px-3 py-1.5 rounded-lg bg-white text-[#003891] font-extrabold text-xs cursor-pointer">📋 3단 내용 복사</button>
                    <a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs">원문 ↗</a>
                </div>
            </div>
            <div class="p-4 grid grid-cols-1 lg:grid-cols-3 gap-3 bg-slate-50/70">
                <div class="bg-white rounded-xl p-4 border border-blue-200 space-y-1.5">
                    <div class="inline-block px-2 py-0.5 rounded bg-[#0B2545] text-white text-[11px] font-black">1. 법률</div>
                    <div class="text-sm font-black text-[#0B2545]">${esc(lawObj['조문'] || '')}</div>
                    <div class="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">${esc(lawObj['내용'] || '조문 내용 없음')}</div>
                </div>
                ${renderSubCol('2. 시행령 (대통령령)', 'bg-blue-100 text-[#003891]', decs)}
                ${renderSubCol('3. 시행규칙 (부령)', 'bg-emerald-100 text-emerald-800', rules)}
            </div>
        </article>`;
    }

    function renderPenaltiesHtml(d, prefix) {
        const lawInfo = d['법령'] || {};
        const lawName = lawInfo['이름'] || '';
        const efDate = fmtDate(lawInfo['시행본'] && lawInfo['시행본']['시행일자']);
        const penalties = Array.isArray(d['벌칙조문']) ? d['벌칙조문'] : [];
        const duty = d['의무조문'];
        const scheduleWrap = d['부과기준_별표'] || {};
        const schedules = Array.isArray(scheduleWrap['별표']) ? scheduleWrap['별표'] : [];

        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-rose-200 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-rose-700 text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="flex items-center gap-1.5">
                        <span class="px-2 py-0.5 rounded bg-white/20 text-[11px] font-extrabold">과태료 · 벌칙 · 행정처분 기준</span>
                        ${efDate ? `<span class="text-[11px] text-rose-100 font-bold">시행 ${esc(efDate)}</span>` : ''}
                    </div>
                    <h4 class="text-base font-black mt-0.5">${esc(lawName)}${duty && duty['조문'] ? ` — ${esc(duty['조문'])}` : ''}</h4>
                </div>
                <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                    class="px-3 py-1.5 rounded-lg bg-white text-rose-700 hover:bg-rose-50 font-extrabold text-xs cursor-pointer">📋 제재 기준 복사</button>
            </div>
            <div class="p-4 sm:p-5 space-y-4">
                ${penalties.length > 0 ? `
                <div class="space-y-2.5">
                    <div class="text-sm font-black text-rose-700 flex items-center gap-1">🚨 적용 벌칙 · 과태료 조문 (${penalties.length}건)</div>
                    ${penalties.map(p => `
                        <div class="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/80 space-y-1.5">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-sm font-black text-rose-900">${esc(p['조문'] || '')}</span>
                                ${Array.isArray(p['발췌_위치']) ? p['발췌_위치'].map(loc => `<span class="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-extrabold">${esc(loc)}</span>`).join('') : ''}
                            </div>
                            <div class="text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">${esc(p['원문'] || '')}</div>
                        </div>`).join('')}
                </div>` : `<div class="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500">해당 조건으로 바로 연결된 벌칙·과태료 조문이 확인되지 않았습니다.</div>`}

                ${duty && duty['원문'] ? `
                <div class="space-y-1.5">
                    <div class="text-sm font-black text-[#0B2545]">📘 관련 의무 조문 (${esc(duty['조문'] || '')})</div>
                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">${esc(duty['원문'])}</div>
                </div>` : ''}

                ${schedules.length > 0 ? `
                <div class="space-y-2.5">
                    <div class="text-sm font-black text-[#003891]">📊 하위법령 과태료 부과기준 별표</div>
                    ${schedules.map(sc => `
                        <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="text-sm font-black text-slate-900">${esc(sc['법령'] || '')} ${esc(sc['별표'] || '')} — ${esc(sc['제목'] || '')}</div>
                                <div class="flex items-center gap-1.5">
                                    ${sc['PDF'] ? `<a href="${esc(sc['PDF'])}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded bg-rose-600 text-white text-xs font-bold">PDF 다운로드</a>` : ''}
                                    ${sc['HWP'] ? `<a href="${esc(sc['HWP'])}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded bg-[#003891] text-white text-xs font-bold">HWP 다운로드</a>` : ''}
                                </div>
                            </div>
                            ${Array.isArray(sc['해당_행']) ? sc['해당_행'].map(row => `
                                <div class="space-y-1">
                                    ${row['소제목'] ? `<div class="text-xs font-bold text-slate-600">${esc(row['소제목'])}</div>` : ''}
                                    <pre class="overflow-x-auto text-xs font-mono leading-snug bg-white p-3 rounded-lg border border-slate-200 text-slate-800">${esc(row['내용'] || '')}</pre>
                                </div>`).join('') : ''}
                        </div>`).join('')}
                </div>` : ''}
            </div>
        </article>`;
    }

    function renderPrecedentDetailHtml(d, prefix) {
        const srcUrl = d['출처'] || 'https://www.law.go.kr/';
        const fullTextId = `${prefix}-prec-full`;
        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-[#0B2545] text-white flex flex-wrap items-center justify-between gap-2">
                <div class="space-y-0.5">
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-black">${esc(d['법원명'] || '법원')}</span>
                        <span class="px-2 py-0.5 rounded bg-white/15 font-bold">${esc(d['사건번호'] || '')}</span>
                        ${d['선고일자'] ? `<span class="text-blue-100 font-semibold">${esc(fmtDate(d['선고일자']))} 선고</span>` : ''}
                    </div>
                    <h4 class="text-base font-black">${esc(d['사건명'] || '판례 상세')}</h4>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                        class="px-3 py-1.5 rounded-lg bg-white text-[#0B2545] font-extrabold text-xs cursor-pointer">📋 판결요지 복사</button>
                    <a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs">원문 ↗</a>
                </div>
            </div>
            <div class="p-4 sm:p-5 space-y-4">
                ${d['판시사항'] ? `
                <div class="space-y-1">
                    <div class="text-sm font-black text-[#003891]">📌 판시사항 (핵심 쟁점)</div>
                    <div class="p-3.5 rounded-xl bg-blue-50/50 border border-blue-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">${esc(d['판시사항'])}</div>
                </div>` : ''}
                ${d['판결요지'] ? `
                <div class="space-y-1">
                    <div class="text-sm font-black text-[#0B2545]">⚖️ 판결요지</div>
                    <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-800 leading-relaxed whitespace-pre-line">${esc(d['판결요지'])}</div>
                </div>` : ''}
                ${d['참조조문'] ? `
                <div class="space-y-1">
                    <div class="text-xs font-black text-slate-600">📘 참조조문</div>
                    <div class="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 leading-relaxed">${esc(d['참조조문'])}</div>
                </div>` : ''}
                ${d['판례내용'] ? `
                <div class="pt-1">
                    <button type="button" onclick="document.getElementById('${fullTextId}').classList.toggle('hidden')"
                        class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs cursor-pointer">📄 판결문 전문 펼치기 / 접기</button>
                    <div id="${fullTextId}" class="hidden mt-2 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line max-h-[520px] overflow-y-auto">${esc(d['판례내용'])}</div>
                </div>` : ''}
            </div>
        </article>`;
    }

    function renderOrdinanceDetailHtml(d, prefix) {
        const meta = d['자치법규'] || {};
        const arts = Array.isArray(d['조문']) ? d['조문'] : [];
        const forms = Array.isArray(d['별표']) ? d['별표'] : [];
        const srcUrl = d['출처'] || 'https://www.law.go.kr/';

        return `
        <article class="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 shadow-xs overflow-hidden">
            <div class="px-4 sm:px-5 py-3.5 bg-emerald-800 text-white flex flex-wrap items-center justify-between gap-2">
                <div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="px-2 py-0.5 rounded bg-white/20 font-extrabold">${esc(meta['지자체'] || '')} ${esc(meta['종류'] || '조례')}</span>
                        ${meta['시행일자'] ? `<span class="text-emerald-100 font-bold">시행 ${esc(fmtDate(meta['시행일자']))}</span>` : ''}
                        ${meta['공포번호'] ? `<span class="text-emerald-100">제${esc(meta['공포번호'])}호</span>` : ''}
                    </div>
                    <h4 class="text-base font-black mt-0.5">${esc(meta['이름'] || '')}</h4>
                </div>
                <div class="flex items-center gap-1.5">
                    <button type="button" onclick="window.__lfCopyDetail('${prefix}')"
                        class="px-3 py-1.5 rounded-lg bg-white text-emerald-800 font-extrabold text-xs cursor-pointer">📋 조례 전문 복사</button>
                    <a href="${esc(srcUrl)}" target="_blank" rel="noopener noreferrer"
                        class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs">원문 ↗</a>
                </div>
            </div>
            <div class="p-4 sm:p-5 space-y-3">
                ${forms.length > 0 ? `
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                    <b>📎 수록 별표·서식:</b> ${forms.map(f => esc(f['제목'] || '')).join(' · ')}
                    <span class="text-emerald-700 ml-1">(요율표 등 별표 원문은 우측 상단 [원문 ↗]에서 확인)</span>
                </div>` : ''}
                <div class="divide-y divide-slate-200 max-h-[600px] overflow-y-auto pr-1">
                    ${arts.map(a => `
                        <div class="py-3 space-y-1">
                            <div class="text-sm font-black text-[#0B2545]">${esc(a['조'] || '')}${a['제목'] ? ` (${esc(a['제목'])})` : ''}</div>
                            <div class="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">${esc(a['내용'] || '')}</div>
                        </div>`).join('')}
                </div>
            </div>
        </article>`;
    }

    function buildMarkup(prefix) {
        const scale = getSavedFontScale();
        return `
        <div class="choi-scalable scale-${scale} space-y-4" data-lf-prefix="${prefix}">
            <!-- Header + Font Scale Control -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-700">
                <div>
                    <div class="flex flex-wrap items-center gap-2">
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span class="material-symbols-outlined text-[#003891] text-[22px]">gavel</span>
                            <span>AI 법조문 정리 · 과태료 · 판례 · 조례 검색기</span>
                        </h3>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-extrabold">국가법령정보센터 실시간 최신 연동</span>
                    </div>
                    <p class="text-xs text-slate-500 mt-1">AI 핵심 정리를 먼저 보여드리고, 아래에 법제처 공식 원문(법률·시행령·별표·판례·조례) 목록을 실시간으로 띄워드립니다.</p>
                </div>
                <div class="flex flex-wrap items-center gap-2 shrink-0">
                    ${renderFontScaleToolbar()}
                    <a href="https://www.law.go.kr/" target="_blank" rel="noopener noreferrer"
                        class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1 transition">
                        <span class="material-symbols-outlined text-[15px]">open_in_new</span>
                        <span>법령센터</span>
                    </a>
                </div>
            </div>

            <!-- 5 Mode Switcher -->
            <div class="flex flex-wrap gap-1.5" role="tablist">
                <button type="button" data-lf-mode="situation" class="lf-mode-btn px-3.5 py-2 rounded-xl bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer transition">🤖 AI 실무 정리 · 상황 검색</button>
                <button type="button" data-lf-mode="article" class="lf-mode-btn px-3.5 py-2 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold text-xs cursor-pointer transition">📘 법령·조문 직접조회</button>
                <button type="button" data-lf-mode="penalty" class="lf-mode-btn px-3.5 py-2 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold text-xs cursor-pointer transition">🚨 과태료·벌칙 기준</button>
                <button type="button" data-lf-mode="precedent" class="lf-mode-btn px-3.5 py-2 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold text-xs cursor-pointer transition">⚖️ 판례 검색</button>
                <button type="button" data-lf-mode="ordinance" class="lf-mode-btn px-3.5 py-2 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold text-xs cursor-pointer transition">🏛️ 대구·경산 조례</button>
            </div>

            <!-- MODE 1: AI 실무 정리 · 상황 검색 -->
            <div id="${prefix}-panel-situation" class="bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="${prefix}-sit-input"
                        placeholder="예: 한의원 개설 방법 / 음식점 50㎡ 편의시설 / 상가 권리금 방해 / 공인중개사법 32조"
                        class="flex-1 rounded-xl border-slate-300 bg-white text-sm font-bold py-3 px-3.5 focus:ring-2 focus:ring-[#003891]" />
                    <button type="button" id="${prefix}-sit-btn"
                        class="px-5 py-3 rounded-xl bg-[#003891] hover:bg-[#0B2545] text-white font-black text-sm shrink-0 cursor-pointer transition">🤖 AI 정리 + 법조문 찾기</button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="font-extrabold text-slate-500">실무 자주 찾는 질문:</span>
                    ${SITUATION_PRESETS.map(p => `<button type="button" data-lf-sit="${esc(p.query)}" class="lf-sit-preset px-2.5 py-1.5 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">${esc(p.label)}</button>`).join('')}
                </div>
            </div>

            <!-- MODE 2: 법령·조문 직접조회 (46개 부동산·임대차·매매·업종별 인허가 법령 디렉토리 + 대한민국 전체 법령 실시간 연동) -->
            <div id="${prefix}-panel-article" class="hidden bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div class="px-3 py-2 rounded-xl bg-blue-50/90 border border-blue-200/80 text-xs text-[#0B2545] leading-relaxed">
                    <span class="font-black text-[#003891]">📌 대한민국 현행 전체 법령(5,400여 개) 실시간 직연동</span> — 아래 <b>${ALL_CORE_LAWS.length}개 부동산·매매·임대차·인허가 핵심 법령</b>을 눌러 전체 목차를 바로 열거나, 목록에 없는 법령도 아래 입력창에 직접 입력해 조회할 수 있습니다.
                </div>
                <div class="space-y-2">
                    <div class="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="핵심 법령 분야">
                        <button type="button" data-lf-lawcat="all" class="lf-lawcat-btn px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white font-black text-xs cursor-pointer transition">📚 전체 (${ALL_CORE_LAWS.length})</button>
                        ${LAW_CATEGORIES.map(c => `<button type="button" data-lf-lawcat="${esc(c.id)}" class="lf-lawcat-btn px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs cursor-pointer transition">${esc(c.label)}</button>`).join('')}
                    </div>
                    <div id="${prefix}-law-chip-box" class="flex flex-wrap items-center gap-1.5 text-[11px] max-h-[180px] overflow-y-auto p-2.5 rounded-xl bg-white border border-slate-200/90">
                        ${LAW_CATEGORIES.flatMap(c => c.laws.map(l => `<button type="button" data-lf-law="${esc(l)}" data-lf-cat="${esc(c.id)}" class="lf-law-chip px-2.5 py-1 rounded-full bg-slate-50 hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">${esc(l)}</button>`)).join('')}
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div class="sm:col-span-5">
                        <label class="block text-xs font-extrabold text-slate-600 mb-1">법령명 (모든 대한민국 현행 법령 입력 가능)</label>
                        <input type="text" id="${prefix}-art-law" value="공인중개사법" placeholder="예: 상가건물 임대차보호법, 약사법, 농지법"
                            class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3" />
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs font-extrabold text-slate-600 mb-1">조문번호 <span class="text-slate-400">(예: 32, 10의4)</span></label>
                        <input type="text" id="${prefix}-art-no" placeholder="예: 18의2 또는 32"
                            class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3" />
                    </div>
                    <div class="sm:col-span-4 flex gap-1.5">
                        <button type="button" id="${prefix}-art-btn" class="flex-1 py-2.5 px-3 rounded-xl bg-[#003891] hover:bg-[#0B2545] text-white font-black text-sm cursor-pointer transition">📖 조문 조회</button>
                        <button type="button" id="${prefix}-art-list-btn" class="py-2.5 px-3 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-extrabold text-xs cursor-pointer transition shrink-0">📑 전체 목차</button>
                    </div>
                </div>
                <div class="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200/80">
                    <input type="text" id="${prefix}-art-kw" placeholder="위 법령 안에서 키워드로 조문 찾기 (예: 권리금, 광고, 보수, 용도변경)"
                        class="flex-1 rounded-xl border-slate-300 bg-white text-sm font-bold py-2 px-3" />
                    <button type="button" id="${prefix}-art-kw-btn" class="px-4 py-2 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-extrabold text-xs cursor-pointer shrink-0">법령 내 키워드 검색</button>
                    <button type="button" id="${prefix}-law-find-btn" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs cursor-pointer shrink-0">전체 법령명 검색</button>
                </div>
            </div>

            <!-- MODE 3: 과태료·벌칙 기준 -->
            <div id="${prefix}-panel-penalty" class="hidden bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                    <div class="sm:col-span-5">
                        <label class="block text-xs font-extrabold text-slate-600 mb-1">법률명</label>
                        <input type="text" id="${prefix}-pen-law" value="공인중개사법" placeholder="예: 공인중개사법"
                            class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3" />
                    </div>
                    <div class="sm:col-span-4">
                        <label class="block text-xs font-extrabold text-slate-600 mb-1">의무 조문번호 또는 행위 (선택)</label>
                        <input type="text" id="${prefix}-pen-no" placeholder="예: 18의2, 25, 33"
                            class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3" />
                    </div>
                    <div class="sm:col-span-3">
                        <button type="button" id="${prefix}-pen-btn" class="w-full py-2.5 px-4 rounded-xl bg-rose-700 hover:bg-rose-800 text-white font-black text-sm cursor-pointer transition">🚨 과태료·벌칙 조회</button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="font-extrabold text-slate-500">빠른 조회:</span>
                    ${PENALTY_PRESETS.map(p => `<button type="button" data-lf-pen-law="${esc(p.law)}" data-lf-pen-no="${esc(p.no)}" class="lf-pen-preset px-2.5 py-1 rounded-full bg-white hover:bg-rose-50 text-slate-700 hover:text-rose-700 border border-slate-200 font-bold cursor-pointer transition">${esc(p.label)}</button>`).join('')}
                </div>
            </div>

            <!-- MODE 4: 판례 검색 (전체 판례 페이지네이션 + 본문/사건명/참조법령 + 법원·기간 필터) -->
            <div id="${prefix}-panel-precedent" class="hidden bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="${prefix}-prec-input" placeholder="쟁점 키워드, 참조법령 또는 사건번호 (예: 권리금 회수 방해, 공인중개사법, 민법 제565조, 2026다201337)"
                        class="flex-1 rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3.5" />
                    <button type="button" id="${prefix}-prec-btn" class="px-5 py-2.5 rounded-xl bg-[#003891] hover:bg-[#0B2545] text-white font-black text-sm shrink-0 cursor-pointer transition">⚖️ 전체 판례 검색</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select id="${prefix}-prec-scope" class="rounded-xl border-slate-300 bg-white text-xs font-bold py-2 px-3">
                        <option value="full_text">판결문 본문 포함 검색 (추천)</option>
                        <option value="title">사건명에서만 검색</option>
                        <option value="ref_law">참조법령으로 판례 찾기 (예: 민법 제565조)</option>
                    </select>
                    <select id="${prefix}-prec-court" class="rounded-xl border-slate-300 bg-white text-xs font-bold py-2 px-3">
                        <option value="">전체 법원</option>
                        <option value="대법원">대법원만</option>
                        <option value="대구고등법원">대구고등법원</option>
                        <option value="대구지방법원">대구지방법원</option>
                        <option value="서울고등법원">서울고등법원</option>
                    </select>
                    <select id="${prefix}-prec-period" class="rounded-xl border-slate-300 bg-white text-xs font-bold py-2 px-3">
                        <option value="">전체 선고기간</option>
                        <option value="3">최근 3년 판례</option>
                        <option value="5">최근 5년 판례</option>
                        <option value="10">최근 10년 판례</option>
                    </select>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="font-extrabold text-slate-500">자주 찾는 쟁점:</span>
                    ${PRECEDENT_PRESETS.map(p => `<button type="button" data-lf-prec="${esc(p)}" class="lf-prec-preset px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 font-bold cursor-pointer transition">${esc(p)}</button>`).join('')}
                </div>
            </div>

            <!-- MODE 5: 대구·경산 조례 -->
            <div id="${prefix}-panel-ordinance" class="hidden bg-slate-50/90 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-200 space-y-3">
                <div class="flex flex-col sm:flex-row gap-2">
                    <input type="text" id="${prefix}-ord-input" placeholder="지자체명 + 키워드 (예: 대구광역시 주차장, 경산시 건축 조례)"
                        class="flex-1 rounded-xl border-slate-300 bg-white text-sm font-bold py-2.5 px-3.5" />
                    <button type="button" id="${prefix}-ord-btn" class="px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm shrink-0 cursor-pointer transition">🏛️ 조례 검색</button>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span class="font-extrabold text-slate-500">대구 · 경산 핵심 조례:</span>
                    ${ORDINANCE_PRESETS.map(p => `<button type="button" data-lf-ord="${esc(p)}" class="lf-ord-preset px-2.5 py-1 rounded-full bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border border-slate-200 font-bold cursor-pointer transition">${esc(p)}</button>`).join('')}
                </div>
            </div>

            <!-- Detail Drawer (Separate from #results so Back NEVER loses the search list!) -->
            <div id="${prefix}-detail-wrap" class="hidden space-y-2.5">
                <div class="flex items-center justify-between">
                    <button type="button" id="${prefix}-detail-back" class="px-3.5 py-2 rounded-xl bg-slate-200/80 hover:bg-slate-300/80 text-slate-800 font-black text-xs flex items-center gap-1.5 cursor-pointer transition">
                        <span class="material-symbols-outlined text-[16px]">arrow_back</span>
                        <span>검색 목록 · AI 정리로 돌아가기</span>
                    </button>
                </div>
                <div id="${prefix}-detail-body"></div>
            </div>

            <!-- List & AI Summary Output Area (Preserved untouched while viewing details!) -->
            <div id="${prefix}-results" class="space-y-3">
                <div class="text-center py-10 px-4 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 space-y-2">
                    <span class="material-symbols-outlined text-4xl text-slate-300">balance</span>
                    <div class="text-sm font-extrabold text-slate-700 dark:text-slate-200">실무 질문을 입력하면 AI가 먼저 핵심을 정리해 드리고, 아래에 관련 법조문·별표 원문 목록을 띄워드립니다.</div>
                    <div class="text-xs text-slate-500">예: "한의원 개설 방법" · "음식점 50㎡ 편의시설" · "상가 권리금 회수 방해" · "공인중개사법 32조"</div>
                </div>
            </div>
        </div>`;
    }

    function mountLawFinder(containerId, opts = {}) {
        const container = document.getElementById(containerId);
        if (!container) return null;
        ensureSuiteFontScaleCss();

        const prefix = opts.prefix || `lf_${containerId.replace(/[^a-zA-Z0-9]/g, '_')}`;
        container.innerHTML = buildMarkup(prefix);

        const state = {
            prefix,
            mode: 'situation',
            lastCopyText: '',
            lastSummaryText: '',
            hasList: false
        };
        _instances.set(prefix, state);

        const $ = (s) => document.getElementById(`${prefix}-${s}`);

        // For list searches (replaces #results)
        function showListLoading(msg) {
            $('detail-wrap').classList.add('hidden');
            $('results').classList.remove('hidden');
            $('results').innerHTML = `
                <div class="text-center py-10 bg-white rounded-2xl border border-slate-200 space-y-2">
                    <div class="inline-block w-7 h-7 border-3 border-[#003891] border-t-transparent rounded-full animate-spin"></div>
                    <div class="text-sm font-extrabold text-[#0B2545]">${esc(msg || '국가법령정보센터 실시간 조회 및 핵심 정리 중...')}</div>
                </div>`;
        }

        // For opening detail views — NEVER overwrites #results so Back works instantaneously!
        function showDetailLoading(msg, keepBackBtn) {
            $('results').classList.add('hidden');
            $('detail-wrap').classList.remove('hidden');
            $('detail-back').classList.toggle('hidden', !keepBackBtn || !state.hasList);
            $('detail-body').innerHTML = `
                <div class="text-center py-10 bg-white rounded-2xl border border-slate-200 space-y-2">
                    <div class="inline-block w-7 h-7 border-3 border-[#003891] border-t-transparent rounded-full animate-spin"></div>
                    <div class="text-sm font-extrabold text-[#0B2545]">${esc(msg || '공식 법령 원문 불러오는 중...')}</div>
                </div>`;
        }

        function showListError(err) {
            $('detail-wrap').classList.add('hidden');
            $('results').classList.remove('hidden');
            $('results').innerHTML = `
                <div class="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1.5">
                    <div class="text-sm font-black text-rose-700">조회 중 오류가 발생했습니다.</div>
                    <div class="text-xs text-rose-600">${esc(err && err.message ? err.message : String(err))}</div>
                </div>`;
        }

        function showDetailError(err, keepBackBtn) {
            $('results').classList.add('hidden');
            $('detail-wrap').classList.remove('hidden');
            $('detail-back').classList.toggle('hidden', !keepBackBtn || !state.hasList);
            $('detail-body').innerHTML = `
                <div class="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-center space-y-1.5">
                    <div class="text-sm font-black text-rose-700">상세 원문 조회 중 오류가 발생했습니다.</div>
                    <div class="text-xs text-rose-600">${esc(err && err.message ? err.message : String(err))}</div>
                </div>`;
        }

        function showDetail(html, copyStr, keepBackBtn) {
            state.lastCopyText = copyStr || '';
            $('detail-body').innerHTML = html;
            $('detail-back').classList.toggle('hidden', !keepBackBtn || !state.hasList);
            $('detail-wrap').classList.remove('hidden');
            $('results').classList.add('hidden');
        }

        function setMode(mode) {
            state.mode = mode;
            const modes = ['situation', 'article', 'penalty', 'precedent', 'ordinance'];
            container.querySelectorAll('.lf-mode-btn').forEach(btn => {
                const active = btn.dataset.lfMode === mode;
                btn.className = active
                    ? 'lf-mode-btn px-3.5 py-2 rounded-xl bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer transition'
                    : 'lf-mode-btn px-3.5 py-2 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-100 font-bold text-xs cursor-pointer transition';
            });
            modes.forEach(m => {
                const p = $(`panel-${m}`);
                if (p) p.classList.toggle('hidden', m !== mode);
            });
        }

        async function openArticle(lawName, no, branch, mst, fromList = true) {
            showDetailLoading(`「${lawName}」 제${no}조${branch ? `의${branch}` : ''} 원문 불러오는 중...`, fromList);
            try {
                const args = { no: Number(no) };
                if (mst) args.mst = String(mst);
                else args.law_name = lawName;
                if (branch) args.branch = String(branch);
                const d = await callLawApi('get_article', args);
                showDetail(renderArticleHtml(d, prefix), articleDataToPlainText(d), fromList);
            } catch (e) {
                showDetailError(e, fromList);
            }
        }

        async function openAttachedForm(lawName, formNo, fromList = true) {
            showDetailLoading(`「${lawName}」 별표 ${formNo} 전문 불러오는 중...`, fromList);
            try {
                const d = await callLawApi('get_attached_form', { law_name: lawName, no: String(formNo) });
                const b = (d['별표'] && d['별표'][0]) || {};
                const copyStr = `[${d['법령명'] || lawName} ${b['별표'] || `별표 ${formNo}`}] ${b['제목'] || ''}\n\n${b['본문'] || ''}\n\n출처: 국가법령정보센터 (${b['별표주소'] || d['출처'] || 'https://www.law.go.kr'})`;
                showDetail(renderAttachedFormHtml(d, prefix), copyStr, fromList);
            } catch (e) {
                showDetailError(e, fromList);
            }
        }

        async function openThreeTier(lawName, rawNo, fromList = true) {
            showDetailLoading(`「${lawName}」 제${rawNo}조 3단 비교 불러오는 중...`, fromList);
            try {
                const d = await callLawApi('get_three_tier_comparison', { law_name: lawName, no: rawNo });
                const parts = [`[3단 비교] ${d['법률'] || lawName} ${(d['법률_조문'] && d['법률_조문']['조문']) || ''}`];
                if (d['법률_조문'] && d['법률_조문']['내용']) parts.push('\n[법률]\n' + d['법률_조문']['내용']);
                (d['시행령_조문'] || []).forEach(it => parts.push(`\n[${it['법령']} ${it['조']}]\n${it['내용']}`));
                (d['시행규칙_조문'] || []).forEach(it => parts.push(`\n[${it['법령']} ${it['조']}]\n${it['내용']}`));
                showDetail(renderThreeTierHtml(d, prefix), parts.join('\n'), fromList);
            } catch (e) {
                showDetailError(e, fromList);
            }
        }

        async function openPenalties(lawName, rawNo, fromList = true) {
            showDetailLoading(`「${lawName}」 과태료·벌칙 기준 조회 중...`, fromList);
            try {
                const args = { law_name: lawName };
                if (rawNo) {
                    const parsed = parseArticleNo(rawNo);
                    if (parsed) args.no = parsed.rawNo;
                    else args.duty = rawNo;
                }
                const d = await callLawApi('get_penalties', args);
                const lines = [`[과태료·벌칙 기준] ${(d['법령'] && d['법령']['이름']) || lawName}`];
                (d['벌칙조문'] || []).forEach(p => lines.push(`\n${p['원문'] || ''}`));
                if (d['의무조문'] && d['의무조문']['원문']) lines.push(`\n[관련 의무조문]\n${d['의무조문']['원문']}`);
                showDetail(renderPenaltiesHtml(d, prefix), lines.join('\n'), fromList);
            } catch (e) {
                showDetailError(e, fromList);
            }
        }

        async function openArticleList(lawName) {
            showListLoading(`「${lawName}」 전체 조문 목차 조회 중...`);
            try {
                const d = await callLawApi('get_article_list', { law_name: lawName });
                const list = Array.isArray(d['조문목록']) ? d['조문목록'] : [];
                state.hasList = true;
                $('detail-wrap').classList.add('hidden');
                $('results').classList.remove('hidden');
                $('results').innerHTML = `
                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <div>
                                <div class="text-base font-black text-[#0B2545]">📑 ${esc(d['법령명'] || lawName)} <span class="text-xs font-bold text-[#003891]">(총 ${list.length}개 조문)</span></div>
                                <div class="text-xs text-slate-500">시행일 ${esc(fmtDate(d['시행일자']))} · ${esc(d['소관부처'] || '')} · 클릭하면 원문이 열립니다.</div>
                            </div>
                            ${d['출처'] ? `<a href="${esc(d['출처'])}" target="_blank" rel="noopener noreferrer" class="text-xs font-bold text-[#003891] hover:underline">법령 원문 ↗</a>` : ''}
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[540px] overflow-y-auto pr-1">
                            ${list.map(it => {
                                const parsed = parseArticleNo(it['조문']);
                                const onclick = parsed
                                    ? `window.__lfOpenArticle('${jsAttrArg(prefix)}', '${jsAttrArg(d['법령명'] || lawName)}', ${parsed.no}, '${jsAttrArg(parsed.branch)}', '')`
                                    : '';
                                return `<button type="button" ${onclick ? `onclick="${onclick}"` : ''}
                                    class="text-left px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200/80 hover:border-[#003891]/40 text-xs cursor-pointer transition">
                                    <span class="font-black text-[#003891]">${esc(it['조문'] || '')}</span>
                                    <span class="text-slate-700 font-semibold ml-1">${esc(it['제목'] || '')}</span>
                                </button>`;
                            }).join('')}
                        </div>
                    </div>`;
            } catch (e) {
                showListError(e);
            }
        }

        async function runSituationSearch(bypassCache = false, forceModel = '') {
            const q = ($('sit-input').value || '').trim();
            if (!q) { notify('검색할 실무 상황이나 법령·조문을 입력해 주세요.'); return; }

            const direct = parseDirectCitation(q);
            if (direct) {
                state.hasList = false;
                await openArticle(direct.lawName, direct.no, direct.branch, '', false);
                return;
            }

            showListLoading(`"${q}" 최상위 무료 Gemini AI 심층 실무 분석 및 공식 법령 조회 중... (약 10~20초 소요)`);
            try {
                const payload = await callLawBrief(q, bypassCache, forceModel);
                const summary = payload.summary || null;
                const list = Array.isArray(payload.items) ? payload.items : [];
                state.lastSummaryText = summary ? summaryToPlainText(summary) : '';
                state.lastClauseText = (summary && summary.specialClause) ? summary.specialClause : '';
                state.lastFallbackFromId = (summary && summary.fallbackFromId) ? summary.fallbackFromId : '';
                state.hasList = list.length > 0 || Boolean(summary);

                if (!summary && list.length === 0) {
                    const warnBanner = payload.lawServerWarning
                        ? `<div class="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold text-left">⚠️ 국가법령정보센터 연동 안내: ${esc(payload.lawServerWarning)}</div>`
                        : '';
                    $('results').innerHTML = `${warnBanner}<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">관련 법조문이 검색되지 않았습니다. 단어를 조금 바꾸거나 [법령·조문 직접조회] 탭을 이용해 보세요.</div>`;
                    return;
                }

                const serverWarnHtml = payload.lawServerWarning
                    ? `<div class="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold leading-relaxed">⚠️ <strong>국가법령정보센터 실시간 원문 연동 경고:</strong> ${esc(payload.lawServerWarning)} (아래 요약의 조문 원문은 [법령·조문 직접조회]에서 다시 확인해 주세요.)</div>`
                    : '';
                const summaryHtml = renderSummaryCardHtml(summary, prefix);
                const listHtml = list.length > 0 ? `
                    <div class="space-y-2.5 pt-1">
                        <div class="flex items-center justify-between px-1">
                            <div class="text-sm font-black text-[#0B2545]">📘 근거 법령 · 별표 원문 목록 <span class="text-[#003891]">(${list.length}건)</span></div>
                            <span class="text-xs text-slate-500">항목을 클릭하면 공식 원문이 열립니다</span>
                        </div>
                        ${list.slice(0, 20).map(it => {
                            const lawName = it['법령명'] || '';
                            const isForm = it.kind === 'form';
                            const no = it['조문번호'] || '';
                            const br = it['가지번호'] || '';
                            const rawNo = br ? `${no}의${br}` : String(no);
                            const mst = it['mst'] || '';
                            const isCurated = Boolean(it.curated);
                            return `
                            <div class="bg-white dark:bg-slate-900 p-4 rounded-2xl border ${isCurated ? 'border-[#003891]/35' : 'border-slate-200'} hover:border-[#003891]/60 shadow-2xs space-y-2 transition">
                                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div class="flex flex-wrap items-center gap-1.5">
                                        ${isCurated ? `<span class="px-2 py-0.5 rounded bg-blue-100 text-[#003891] text-[10px] font-black">핵심 근거</span>` : ''}
                                        <span class="px-2 py-0.5 rounded bg-[#0B2545] text-white text-[11px] font-black">${esc(lawName)}</span>
                                        <span class="text-sm font-black text-[#003891]">${esc(it['조문'] || '')}</span>
                                        <span class="text-sm font-extrabold text-slate-800">${esc(it['조문제목'] || '')}</span>
                                        ${it['시행일자'] ? `<span class="text-[11px] text-slate-400 font-semibold">시행 ${esc(fmtDate(it['시행일자']))}</span>` : ''}
                                    </div>
                                    <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                                        ${isForm ? `
                                        <button type="button" onclick="window.__lfOpenForm('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', '${jsAttrArg(it['별표번호'] || '1')}')"
                                            class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer">📋 별표 전문 보기</button>
                                        ${it['원문PDF'] ? `<a href="${esc(it['원문PDF'])}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs">PDF</a>` : ''}`
                                        : `
                                        <button type="button" onclick="window.__lfOpenArticle('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', ${Number(no) || 1}, '${jsAttrArg(br)}', '${jsAttrArg(mst)}')"
                                            class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-[#0B2545] text-white font-extrabold text-xs cursor-pointer">📖 전문 보기</button>
                                        ${rawNo && !/시행령|시행규칙/.test(lawName) ? `
                                        <button type="button" onclick="window.__lfOpenThreeTier('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', '${jsAttrArg(rawNo)}')"
                                            class="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] font-bold text-xs cursor-pointer">3단 비교</button>
                                        <button type="button" onclick="window.__lfOpenPenalties('${jsAttrArg(prefix)}', '${jsAttrArg(lawName)}', '${jsAttrArg(rawNo)}')"
                                            class="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs cursor-pointer">과태료·벌칙</button>` : ''}`}
                                    </div>
                                </div>
                                ${it['발췌'] ? `<p class="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">${esc(it['발췌'])}</p>` : ''}
                            </div>`;
                        }).join('')}
                    </div>` : '';

                $('results').innerHTML = serverWarnHtml + summaryHtml + listHtml;
            } catch (e) {
                showListError(e);
            }
        }

        async function runArticleDirect() {
            const law = ($('art-law').value || '').trim();
            const noStr = ($('art-no').value || '').trim();
            if (!law) { notify('법령명을 입력해 주세요.'); return; }
            if (!noStr) {
                await openArticleList(law);
                return;
            }
            const parsed = parseArticleNo(noStr);
            if (!parsed) {
                notify('조문번호를 숫자 형식으로 입력해 주세요. (예: 32 또는 10의4)');
                return;
            }
            state.hasList = false;
            await openArticle(law, parsed.no, parsed.branch, '', false);
        }

        async function runArticleKeywordSearch() {
            const law = ($('art-law').value || '').trim();
            const kw = ($('art-kw').value || '').trim();
            if (!law || !kw) { notify('법령명과 검색 키워드를 모두 입력해 주세요.'); return; }
            showListLoading(`「${law}」 안에서 "${kw}" 검색 중...`);
            try {
                const d = await callLawApi('search_articles_in_law', { law_name: law, query: kw, limit: 30 });
                const list = Array.isArray(d['결과']) ? d['결과'] : [];
                state.hasList = list.length > 0;
                if (list.length === 0) {
                    $('results').innerHTML = `<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">「${esc(law)}」 안에 "${esc(kw)}" 포함 조문이 없습니다. 특수기호(·) 없이 짧은 핵심 단어로 검색해 보세요. (예: "광고")</div>`;
                    return;
                }
                $('results').innerHTML = `
                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                        <div class="text-sm font-extrabold text-[#0B2545]">「${esc(d['법령명'] || law)}」 내 "${esc(kw)}" 포함 조문 <span class="text-[#003891]">${list.length}건</span></div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            ${list.map(it => {
                                const parsed = parseArticleNo(it['조문']);
                                const onclick = parsed
                                    ? `window.__lfOpenArticle('${jsAttrArg(prefix)}', '${jsAttrArg(d['법령명'] || law)}', ${parsed.no}, '${jsAttrArg(parsed.branch)}', '')`
                                    : '';
                                return `<button type="button" ${onclick ? `onclick="${onclick}"` : ''}
                                    class="text-left p-3 rounded-xl bg-slate-50 hover:bg-blue-50 border border-slate-200 hover:border-[#003891]/50 cursor-pointer transition flex items-center justify-between gap-2">
                                    <div>
                                        <span class="text-sm font-black text-[#003891]">${esc(it['조문'] || '')}</span>
                                        <span class="text-sm font-bold text-slate-800 ml-1">${esc(it['제목'] || '')}</span>
                                    </div>
                                    <span class="text-xs font-bold text-slate-400">보기 →</span>
                                </button>`;
                            }).join('')}
                        </div>
                    </div>`;
            } catch (e) {
                showListError(e);
            }
        }

        async function runLawNameSearch() {
            const q = ($('art-law').value || '').trim();
            if (!q) { notify('찾을 법령명 키워드를 입력해 주세요.'); return; }
            showListLoading(`"${q}" 법령명 검색 중...`);
            try {
                const d = await callLawApi('search_law_name', { query: q, display: 20 });
                const list = Array.isArray(d['결과']) ? d['결과'] : [];
                state.hasList = list.length > 0;
                if (list.length === 0) {
                    $('results').innerHTML = `<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">일치하는 현행 법령이 없습니다.</div>`;
                    return;
                }
                $('results').innerHTML = `
                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                        <div class="text-sm font-extrabold text-[#0B2545]">"${esc(q)}" 검색된 현행 법령 <span class="text-[#003891]">${list.length}건</span></div>
                        <div class="divide-y divide-slate-100">
                            ${list.map(it => `
                                <div class="py-2.5 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px] font-bold mr-1">${esc(it['법령구분'] || '')}</span>
                                        <span class="text-sm font-black text-slate-900">${esc(it['법령명'] || '')}</span>
                                        <span class="text-xs text-slate-400 ml-1.5">시행 ${esc(fmtDate(it['시행일자']))} · ${esc(it['소관부처'] || '')}</span>
                                    </div>
                                    <button type="button" onclick="window.__lfSelectLaw('${jsAttrArg(prefix)}', '${jsAttrArg(it['법령명'] || '')}')"
                                        class="px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] font-extrabold text-xs cursor-pointer">목차 보기</button>
                                </div>`).join('')}
                        </div>
                    </div>`;
            } catch (e) {
                showListError(e);
            }
        }

        const PREC_PAGE_SIZE = 50;
        const ORD_PAGE_SIZE = 50;

        function computeDateFromYmd(yearsBack) {
            const y = Number(yearsBack);
            if (!y || y <= 0) return '';
            const now = new Date();
            now.setFullYear(now.getFullYear() - y);
            const yyyy = String(now.getFullYear());
            const mm = String(now.getMonth() + 1).padStart(2, '0');
            const dd = String(now.getDate()).padStart(2, '0');
            return `${yyyy}${mm}${dd}`;
        }

        function renderPrecedentCardsHtml(pState) {
            const filterKw = (pState.filterText || '').trim().toLowerCase();
            const items = filterKw
                ? pState.items.filter(it => `${it['법원명'] || ''} ${it['사건번호'] || ''} ${it['사건명'] || ''} ${it['사건종류'] || ''} ${it['선고일자'] || ''}`.toLowerCase().includes(filterKw))
                : pState.items;
            if (items.length === 0) {
                return {
                    filteredCount: 0,
                    html: `<div class="p-6 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">불러온 ${pState.items.length}건 중 "${esc(pState.filterText)}"에 일치하는 판례가 없습니다. 아래에서 다음 페이지를 더 불러와 보세요.</div>`
                };
            }
            return {
                filteredCount: items.length,
                html: items.map((it, idx) => `
                    <div class="bg-white p-4 rounded-xl border border-slate-200 hover:border-[#003891]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition">
                        <div class="space-y-1 min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 text-xs">
                                <span class="text-slate-400 font-bold">#${((pState.pageOffset || 0) + idx + 1).toLocaleString()}</span>
                                <span class="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-black">${esc(it['법원명'] || '')}</span>
                                <span class="font-extrabold text-[#003891]">${esc(it['사건번호'] || '')}</span>
                                <span class="text-slate-400 font-semibold">${esc(fmtDate(it['선고일자']))} 선고</span>
                                ${it['사건종류'] ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-bold">${esc(it['사건종류'])}</span>` : ''}
                            </div>
                            <div class="text-sm font-black text-slate-900">${esc(it['사건명'] || '')}</div>
                        </div>
                        <button type="button" onclick="window.__lfOpenPrecedent('${jsAttrArg(prefix)}', '${jsAttrArg(it['prec_id'] || '')}')"
                            class="px-3.5 py-2 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white font-extrabold text-xs cursor-pointer shrink-0">판결요지 보기</button>
                    </div>`).join('')
            };
        }

        function updatePrecedentFilteredListOnly() {
            const pState = state.prec;
            if (!pState) return;
            const cardsEl = $('prec-cards');
            const filterStatEl = $('prec-filter-stat');
            if (!cardsEl) { renderPrecedentListView(); return; }
            const { filteredCount, html } = renderPrecedentCardsHtml(pState);
            cardsEl.innerHTML = html;
            if (filterStatEl) {
                const kw = (pState.filterText || '').trim();
                filterStatEl.innerHTML = kw ? `<span class="text-emerald-700 ml-1">(필터 일치 ${filteredCount.toLocaleString()}건)</span>` : '';
            }
        }

        function renderPrecedentListView() {
            const pState = state.prec;
            if (!pState) return;
            const filterKw = (pState.filterText || '').trim();
            const total = pState.total || pState.items.length;
            const totalPages = Math.max(1, Math.ceil(total / PREC_PAGE_SIZE));
            const endCursor = (pState.pageOffset || 0) + pState.items.length;
            const remaining = Math.max(0, total - endCursor);
            const hasMore = pState.loadedPages < totalPages && remaining > 0;
            const { filteredCount, html: cardsHtml } = renderPrecedentCardsHtml(pState);

            // Build compact page-jump bar around current page
            const curP = pState.currentPage || 1;
            const pageNums = [];
            const startP = Math.max(1, curP - 2);
            const endP = Math.min(totalPages, curP + 2);
            if (startP > 1) pageNums.push(1);
            if (startP > 2) pageNums.push('…');
            for (let p = startP; p <= endP; p++) pageNums.push(p);
            if (endP < totalPages - 1) pageNums.push('…');
            if (endP < totalPages) pageNums.push(totalPages);

            const pageBarHtml = totalPages > 1 ? `
                <div class="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                    <button type="button" ${curP <= 1 ? 'disabled' : ''} onclick="window.__lfPrecGotoPage('${jsAttrArg(prefix)}', ${curP - 1})"
                        class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold cursor-pointer">◀ 이전</button>
                    ${pageNums.map(pn => pn === '…'
                        ? `<span class="px-1 text-xs text-slate-400">…</span>`
                        : `<button type="button" onclick="window.__lfPrecGotoPage('${jsAttrArg(prefix)}', ${pn})"
                            class="px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer ${pn === curP ? 'bg-[#0B2545] text-white' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300'}">${pn}</button>`).join('')}
                    <button type="button" ${curP >= totalPages ? 'disabled' : ''} onclick="window.__lfPrecGotoPage('${jsAttrArg(prefix)}', ${curP + 1})"
                        class="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-bold cursor-pointer">다음 ▶</button>
                    <span class="text-xs text-slate-500 font-semibold ml-1">(${curP} / ${totalPages.toLocaleString()} 페이지)</span>
                </div>` : '';

            $('results').innerHTML = `
                <div class="bg-white p-3.5 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div class="text-sm font-extrabold text-slate-700">
                        총 <span class="text-[#003891]">${total.toLocaleString()}건</span> 중
                        <span class="text-[#0B2545]">${((pState.pageOffset || 0) + 1).toLocaleString()}~${endCursor.toLocaleString()}번</span> (${pState.items.length.toLocaleString()}건)
                        <span id="${prefix}-prec-filter-stat">${filterKw ? `<span class="text-emerald-700 ml-1">(필터 일치 ${filteredCount.toLocaleString()}건)</span>` : ''}</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <input type="text" id="${prefix}-prec-filter" value="${esc(pState.filterText || '')}"
                            placeholder="불러온 판례 내 결과 재검색 (사건명·법원·연도)"
                            class="w-full sm:w-64 rounded-lg border-slate-300 bg-slate-50 focus:bg-white text-xs font-bold py-1.5 px-2.5" />
                    </div>
                </div>
                <div id="${prefix}-prec-cards" class="space-y-2.5">${cardsHtml}</div>
                <div class="space-y-2.5 pt-2">
                    ${hasMore ? `
                    <div class="text-center">
                        <button type="button" id="${prefix}-prec-load-more" onclick="window.__lfPrecLoadMore('${jsAttrArg(prefix)}')"
                            class="px-6 py-2.5 rounded-xl bg-[#003891] hover:bg-[#0B2545] text-white font-black text-sm shadow-xs cursor-pointer transition">
                            ➕ 다음 ${Math.min(PREC_PAGE_SIZE, remaining)}건 더 불러오기 (${endCursor.toLocaleString()} / 전체 ${total.toLocaleString()}건)
                        </button>
                    </div>` : ''}
                    ${pageBarHtml}
                </div>`;

            const filterInput = $(`prec-filter`);
            if (filterInput) {
                filterInput.addEventListener('input', (e) => {
                    state.prec.filterText = e.target.value || '';
                    updatePrecedentFilteredListOnly();
                });
            }
        }

        function buildPrecedentQueryArgs(page) {
            const q = ($('prec-input').value || '').trim();
            const scope = ($('prec-scope') && $('prec-scope').value) || 'full_text';
            const court = ($('prec-court') && $('prec-court').value) || '';
            const period = ($('prec-period') && $('prec-period').value) || '';
            const args = { display: PREC_PAGE_SIZE, page };
            if (scope === 'ref_law') {
                args.ref_law = q;
            } else {
                args.query = q;
                args.full_text = (scope !== 'title');
            }
            if (court) args.court = court;
            if (period) {
                const df = computeDateFromYmd(period);
                if (df) args.date_from = df;
            }
            return args;
        }

        async function runPrecedentSearch(targetPage = 1, appendMode = false) {
            const q = ($('prec-input').value || '').trim();
            if (!q) { notify('판례 쟁점 키워드, 참조법령 또는 사건번호를 입력해 주세요.'); return; }
            if (!appendMode && targetPage === 1 && /^\d{4}[가-힣]{1,3}\d+$/.test(q)) {
                state.hasList = false;
                showDetailLoading(`사건번호 ${q} 판례 조회 중...`, false);
                try {
                    const d = await callLawApi('get_precedent', { case_no: q });
                    const copyStr = `[판례] ${d['법원명'] || ''} ${fmtDate(d['선고일자'])} 선고 ${d['사건번호'] || ''} (${d['사건명'] || ''})\n\n[판시사항]\n${d['판시사항'] || ''}\n\n[판결요지]\n${d['판결요지'] || ''}\n\n출처: 국가법령정보센터 (${d['출처'] || 'https://www.law.go.kr'})`;
                    showDetail(renderPrecedentDetailHtml(d, prefix), copyStr, false);
                } catch (e) {
                    showDetailError(e, false);
                }
                return;
            }

            if (appendMode) {
                const btn = $('prec-load-more');
                if (btn) { btn.disabled = true; btn.textContent = '다음 판례 불러오는 중...'; }
            } else {
                showListLoading(`"${q}" 판례 ${targetPage > 1 ? `${targetPage}페이지 ` : ''}검색 중...`);
            }

            try {
                const args = buildPrecedentQueryArgs(targetPage);
                const d = await callLawApi('search_precedent', args);
                const list = Array.isArray(d['결과']) ? d['결과'] : [];
                const total = Number(d['총건수'] || list.length);
                state.hasList = total > 0 || list.length > 0;

                if (!appendMode && list.length === 0) {
                    $('results').innerHTML = `<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">일치하는 판례가 없습니다. 핵심 키워드를 1~2단어로 줄이거나 [전체 법원 / 전체 기간]으로 넓혀 검색해 보세요.</div>`;
                    return;
                }

                if (appendMode && state.prec) {
                    const seen = new Set(state.prec.items.map(x => String(x['prec_id'] || x['사건번호'])));
                    for (const it of list) {
                        const k = String(it['prec_id'] || it['사건번호']);
                        if (!seen.has(k)) {
                            seen.add(k);
                            state.prec.items.push(it);
                        }
                    }
                    state.prec.total = total;
                    state.prec.currentPage = targetPage;
                    state.prec.loadedPages = Math.max(state.prec.loadedPages, targetPage);
                } else {
                    state.prec = {
                        total,
                        currentPage: targetPage,
                        loadedPages: targetPage,
                        pageOffset: (targetPage - 1) * PREC_PAGE_SIZE,
                        items: list,
                        filterText: ''
                    };
                }
                renderPrecedentListView();
            } catch (e) {
                if (appendMode) {
                    notify(`추가 판례 불러오기 오류: ${e.message || e}`);
                    renderPrecedentListView();
                } else {
                    showListError(e);
                }
            }
        }

        async function openPrecedent(precId) {
            showDetailLoading('판례 판시사항·판결요지 불러오는 중...', true);
            try {
                const d = await callLawApi('get_precedent', { prec_id: String(precId) });
                const copyStr = `[판례] ${d['법원명'] || ''} ${fmtDate(d['선고일자'])} 선고 ${d['사건번호'] || ''} (${d['사건명'] || ''})\n\n[판시사항]\n${d['판시사항'] || ''}\n\n[판결요지]\n${d['판결요지'] || ''}\n\n출처: 국가법령정보센터 (${d['출처'] || 'https://www.law.go.kr'})`;
                showDetail(renderPrecedentDetailHtml(d, prefix), copyStr, true);
            } catch (e) {
                showDetailError(e, true);
            }
        }

        function renderOrdinanceListView() {
            const oState = state.ord;
            if (!oState) return;
            const total = oState.total || oState.items.length;
            const hasMore = oState.items.length < total;
            $('results').innerHTML = `
                <div class="text-sm font-extrabold text-slate-600 px-1">총 <span class="text-emerald-700">${total.toLocaleString()}건</span> 중 ${oState.items.length.toLocaleString()}건 표시</div>
                ${oState.items.map(it => `
                    <div class="bg-white p-4 rounded-xl border border-slate-200 hover:border-emerald-500/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition">
                        <div class="space-y-1 min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5 text-xs">
                                <span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 font-black">${esc(it['지자체'] || '')}</span>
                                <span class="text-slate-400 font-semibold">${esc(it['종류'] || '')} · 시행 ${esc(fmtDate(it['시행일자']))}</span>
                            </div>
                            <div class="text-sm font-black text-slate-900">${esc(it['자치법규명'] || '')}</div>
                        </div>
                        <button type="button" onclick="window.__lfOpenOrdinance('${jsAttrArg(prefix)}', '${jsAttrArg(it['자치법규일련번호'] || '')}')"
                            class="px-3.5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs cursor-pointer shrink-0">조례 전문 보기</button>
                    </div>`).join('')}
                ${hasMore ? `
                <div class="text-center pt-2">
                    <button type="button" id="${prefix}-ord-load-more" onclick="window.__lfOrdLoadMore('${jsAttrArg(prefix)}')"
                        class="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-sm cursor-pointer transition">
                        ➕ 다음 ${Math.min(ORD_PAGE_SIZE, total - oState.items.length)}건 더 불러오기 (${oState.items.length.toLocaleString()} / ${total.toLocaleString()}건)
                    </button>
                </div>` : ''}`;
        }

        async function runOrdinanceSearch(targetPage = 1, appendMode = false) {
            const q = ($('ord-input').value || '').trim();
            if (!q) { notify('조회할 지자체와 조례 키워드를 입력해 주세요.'); return; }
            if (appendMode) {
                const btn = $('ord-load-more');
                if (btn) { btn.disabled = true; btn.textContent = '추가 조례 불러오는 중...'; }
            } else {
                showListLoading(`"${q}" 자치법규(조례) 검색 중...`);
            }
            try {
                const d = await callLawApi('search_ordinances', { query: q, display: ORD_PAGE_SIZE, page: targetPage });
                const list = Array.isArray(d['자치법규']) ? d['자치법규'] : [];
                const total = Number(d['전체건수'] || list.length);
                state.hasList = total > 0 || list.length > 0;
                if (!appendMode && list.length === 0) {
                    $('results').innerHTML = `<div class="p-8 rounded-2xl bg-white border border-dashed border-slate-300 text-center text-sm text-slate-500">일치하는 조례가 없습니다. (예: "대구광역시 주차장", "경산시 건축")</div>`;
                    return;
                }
                if (!appendMode && list.length === 1 && list[0]['자치법규일련번호']) {
                    state.hasList = false;
                    await openOrdinance(list[0]['자치법규일련번호'], false);
                    return;
                }
                if (appendMode && state.ord) {
                    const seen = new Set(state.ord.items.map(x => String(x['자치법규일련번호'] || x['자치법규명'])));
                    for (const it of list) {
                        const k = String(it['자치법규일련번호'] || it['자치법규명']);
                        if (!seen.has(k)) { seen.add(k); state.ord.items.push(it); }
                    }
                    state.ord.total = total;
                    state.ord.page = targetPage;
                } else {
                    state.ord = { total, page: targetPage, items: list };
                }
                renderOrdinanceListView();
            } catch (e) {
                if (appendMode) {
                    notify(`추가 조례 불러오기 오류: ${e.message || e}`);
                    renderOrdinanceListView();
                } else {
                    showListError(e);
                }
            }
        }

        async function openOrdinance(mst, fromList = true) {
            showDetailLoading('조례 전문 불러오는 중...', fromList);
            try {
                const d = await callLawApi('get_ordinance', { mst: String(mst) });
                const meta = d['자치법규'] || {};
                const lines = [`[${meta['지자체'] || ''} ${meta['이름'] || ''}] (시행 ${fmtDate(meta['시행일자'])})`];
                (d['조문'] || []).forEach(a => lines.push(`\n${a['내용'] || ''}`));
                lines.push(`\n출처: 국가법령정보센터 (${d['출처'] || 'https://www.law.go.kr'})`);
                showDetail(renderOrdinanceDetailHtml(d, prefix), lines.join('\n'), fromList);
            } catch (e) {
                showDetailError(e, fromList);
            }
        }

        // Event bindings
        container.querySelectorAll('.lf-mode-btn').forEach(btn => {
            btn.addEventListener('click', () => setMode(btn.dataset.lfMode));
        });
        $('detail-back').addEventListener('click', () => {
            $('detail-wrap').classList.add('hidden');
            $('results').classList.remove('hidden');
        });

        $('sit-btn').addEventListener('click', () => runSituationSearch(false));
        $('sit-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runSituationSearch(false); } });
        container.querySelectorAll('.lf-sit-preset').forEach(b => b.addEventListener('click', () => {
            $('sit-input').value = b.dataset.lfSit || '';
            runSituationSearch(false);
        }));

        // 46-law category switcher
        container.querySelectorAll('.lf-lawcat-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const cat = btn.dataset.lfLawcat || 'all';
                container.querySelectorAll('.lf-lawcat-btn').forEach(b => {
                    const active = b.dataset.lfLawcat === cat;
                    b.className = active
                        ? 'lf-lawcat-btn px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white font-black text-xs cursor-pointer transition'
                        : 'lf-lawcat-btn px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 font-bold text-xs cursor-pointer transition';
                });
                container.querySelectorAll('.lf-law-chip').forEach(chip => {
                    chip.classList.toggle('hidden', cat !== 'all' && chip.dataset.lfCat !== cat);
                });
            });
        });

        container.querySelectorAll('.lf-law-chip').forEach(b => b.addEventListener('click', () => {
            $('art-law').value = b.dataset.lfLaw || '';
            $('art-no').value = '';
            openArticleList($('art-law').value);
        }));
        $('art-btn').addEventListener('click', runArticleDirect);
        $('art-no').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runArticleDirect(); } });
        $('art-law').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runArticleDirect(); } });
        $('art-list-btn').addEventListener('click', () => openArticleList(($('art-law').value || '').trim()));
        $('art-kw-btn').addEventListener('click', runArticleKeywordSearch);
        $('art-kw').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runArticleKeywordSearch(); } });
        $('law-find-btn').addEventListener('click', runLawNameSearch);

        $('pen-btn').addEventListener('click', () => {
            const law = ($('pen-law').value || '').trim();
            const no = ($('pen-no').value || '').trim();
            if (!law) { notify('법률명을 입력해 주세요.'); return; }
            state.hasList = false;
            openPenalties(law, no, false);
        });
        $('pen-no').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('pen-btn').click(); } });
        container.querySelectorAll('.lf-pen-preset').forEach(b => b.addEventListener('click', () => {
            $('pen-law').value = b.dataset.lfPenLaw || '';
            $('pen-no').value = b.dataset.lfPenNo || '';
            state.hasList = false;
            openPenalties($('pen-law').value, $('pen-no').value, false);
        }));

        $('prec-btn').addEventListener('click', () => runPrecedentSearch(1, false));
        $('prec-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runPrecedentSearch(1, false); } });
        container.querySelectorAll('.lf-prec-preset').forEach(b => b.addEventListener('click', () => {
            $('prec-input').value = b.dataset.lfPrec || '';
            if ($('prec-scope')) $('prec-scope').value = 'full_text';
            runPrecedentSearch(1, false);
        }));

        $('ord-btn').addEventListener('click', () => runOrdinanceSearch(1, false));
        $('ord-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); runOrdinanceSearch(1, false); } });
        container.querySelectorAll('.lf-ord-preset').forEach(b => b.addEventListener('click', () => {
            $('ord-input').value = b.dataset.lfOrd || '';
            runOrdinanceSearch(1, false);
        }));

        state.openArticle = (law, no, br, mst) => openArticle(law, no, br, mst, true);
        state.openForm = (law, no) => openAttachedForm(law, no, true);
        state.openThreeTier = (law, rawNo) => openThreeTier(law, rawNo, true);
        state.openPenalties = (law, rawNo) => openPenalties(law, rawNo, true);
        state.openArticleList = openArticleList;
        state.openPrecedent = openPrecedent;
        state.precLoadMore = () => { if (state.prec) runPrecedentSearch((state.prec.loadedPages || 1) + 1, true); };
        state.precGotoPage = (p) => { if (p >= 1) runPrecedentSearch(p, false); };
        state.ordLoadMore = () => { if (state.ord) runOrdinanceSearch((state.ord.page || 1) + 1, true); };
        state.openOrdinance = (mst) => openOrdinance(mst, true);
        state.retryPrimary = () => runSituationSearch(true, state.lastFallbackFromId || '');
        state.selectLaw = (lawName) => {
            setMode('article');
            $('art-law').value = lawName;
            $('art-no').value = '';
            openArticleList(lawName);
        };

        return state;
    }

    window.__lfOpenArticle = (p, law, no, br, mst) => { const s = _instances.get(p); if (s) s.openArticle(law, no, br, mst); };
    window.__lfOpenForm = (p, law, no) => { const s = _instances.get(p); if (s) s.openForm(law, no); };
    window.__lfOpenThreeTier = (p, law, rawNo) => { const s = _instances.get(p); if (s) s.openThreeTier(law, rawNo); };
    window.__lfOpenPenalties = (p, law, rawNo) => { const s = _instances.get(p); if (s) s.openPenalties(law, rawNo); };
    window.__lfOpenArticleList = (p, law) => { const s = _instances.get(p); if (s) s.openArticleList(law); };
    window.__lfOpenPrecedent = (p, id) => { const s = _instances.get(p); if (s) s.openPrecedent(id); };
    window.__lfPrecLoadMore = (p) => { const s = _instances.get(p); if (s) s.precLoadMore(); };
    window.__lfPrecGotoPage = (p, page) => { const s = _instances.get(p); if (s) s.precGotoPage(page); };
    window.__lfOrdLoadMore = (p) => { const s = _instances.get(p); if (s) s.ordLoadMore(); };
    window.__lfOpenOrdinance = (p, mst) => { const s = _instances.get(p); if (s) s.openOrdinance(mst); };
    window.__lfRetryPrimary = (p) => { const s = _instances.get(p); if (s) s.retryPrimary(); };
    window.__lfSelectLaw = (p, law) => { const s = _instances.get(p); if (s) s.selectLaw(law); };
    window.__lfCopyDetail = (p) => { const s = _instances.get(p); if (s && s.lastCopyText) copyText(s.lastCopyText, '법령 원문/요약이 복사되었습니다!'); };
    window.__lfCopySummary = (p) => { const s = _instances.get(p); if (s && s.lastSummaryText) copyText(s.lastSummaryText, 'AI 심층 실무 정리가 복사되었습니다!'); };
    window.__lfCopyClause = (p) => { const s = _instances.get(p); if (s && s.lastClauseText) copyText(s.lastClauseText, '추천 계약서 특약 문구가 복사되었습니다!'); };

    window.mountLawFinder = mountLawFinder;
    window.parseDirectLawCitation = parseDirectCitation;
})();
