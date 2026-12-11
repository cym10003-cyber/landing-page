// ============================================================================
// AI CONTENT FACTORY & SIDE-HUSTLE STUDIO (content-studio.js)
// Features:
//  1) Trend -> Fact Sheet -> 4-Channel OSMU (Naver, Tistory/AdSense, Threads, Insta/Kakao)
//  2) Monetization Mode (AdSense high-CPC structure + Affiliate links & FTC disclosure)
//  3) Multi-Brand (B2B Agency Clients) + voice.md Tone Profiles Manager
//  4) Printable A4 PDF E-Book & Kmong Sales Copy Generator
//  5) Meta Threads Official API Auto-Publish + Web Intent + 07:00 AM Routine Inbox
// ============================================================================
(function () {
    'use strict';

    const LS_VOICES_KEY = 'choi_cs_voice_profiles_v1';
    const LS_ACTIVE_VOICE_KEY = 'choi_cs_active_voice_id_v1';
    const LS_AFFILIATES_KEY = 'choi_cs_affiliate_links_v1';
    const LS_THREADS_CREDS_KEY = 'choi_cs_threads_creds_v1';

    const DEFAULT_VOICE_PROFILES = [
        {
            id: 'voice_choi_main',
            role: '본업',
            name: '🏠 최가네부동산 (본업 · 담백 실무체)',
            brandName: '최가네부동산공인중개사사무소',
            industry: '대구 상가·사무실·병의원·빌딩 중개',
            region: '대구광역시 수성구·중구·달서구',
            phone: '010-3548-4000',
            website: 'www.choi114.com',
            monthlyFeeMan: 0,
            toneRules: '대구 현장 공인중개사가 대표님·원장님께 직접 설명하듯 담백하고 자연스러운 합니다/습니다 체. 숫자·입지·실무 체크포인트 중심으로 쓰고, 과장이나 느낌표 남발을 피합니다.',
            forbiddenWords: '엄선한, 살펴보겠습니다, 압도적, 완벽한, 최적화되어 있습니다, 물론입니다!, 늘 든든한, 책임 협상, 원스톱으로',
            ctaFooter: '최가네부동산공인중개사사무소 | 대표 최이명 | 대구광역시 수성구 수성동1가 72-3번지 | 등록번호 제27260-2024-00085호 | 010-3548-4000 | www.choi114.com'
        },
        {
            id: 'voice_side_grant',
            role: '투잡',
            name: '💰 투잡 · 지원금/창업 수익형 (친근한 선배체)',
            brandName: '대구 자영업·창업 실무노트',
            industry: '소상공인 지원금·창업·절세 정보',
            region: '전국 (대구·경북 포함)',
            phone: '',
            website: '',
            monthlyFeeMan: 0,
            toneRules: '현장을 잘 아는 선배 사업자가 핵심만 깔끔하게 짚어주는 톤. 신청 자격·마감일·준비서류·실수하기 쉬운 점을 표와 번호로 정리하고, 독자가 바로 행동하게 유도합니다.',
            forbiddenWords: '엄선한, 살펴보겠습니다, 혁신적인, 압도적, 대박, 100% 보장, 놀라운',
            ctaFooter: '도움이 되셨다면 저장해 두시고, 궁금한 지원금·창업 주제는 댓글로 남겨주세요.'
        },
        {
            id: 'voice_side_threads',
            role: '투잡',
            name: '🤖 AI·1인기업 스레드 부계정 (짧고 임팩트체)',
            brandName: '현장사장 AI 자동화 노트',
            industry: 'AI 도구·1인 기업·부업 자동화',
            region: '전국',
            phone: '',
            website: '',
            monthlyFeeMan: 0,
            toneRules: '첫 줄에서 바로 핵심 결론을 꺼내는 짧은 호흡. 한 문단 2줄 이내, 과한 이모지 금지, 실제로 써본 사람만 아는 디테일과 시간·비용 절감 수치를 넣습니다.',
            forbiddenWords: '살펴보겠습니다, 놀랍습니다, 압도적, 완벽한, 무조건, 대박',
            ctaFooter: '더 자세한 체크리스트와 무료 가이드는 프로필 링크에 정리해 두었습니다.'
        },
        {
            id: 'voice_agency_sample',
            role: '대행고객',
            isSample: true,
            name: '🤝 [샘플] 수성구 바른한의원 (고객사 예시)',
            brandName: '수성 바른한의원',
            industry: '척추·관절·교통사고·다이어트 한의원',
            region: '대구 수성구 범어동',
            phone: '053-000-0000',
            website: '네이버 예약 / 블로그',
            monthlyFeeMan: 35,
            toneRules: '환자가 이해하기 쉬운 따뜻하고 신뢰감 있는 존댓말. 의료법 위반 과장(최고·완치·100%)은 절대 피하고, 생활 관리법과 진료 안내를 차분하게 전달합니다.',
            forbiddenWords: '완치, 100% 효과, 최고, 유일한, 기적, 살펴보겠습니다, 엄선한',
            ctaFooter: '진료 시간 및 예약 문의는 네이버 플레이스 [수성 바른한의원]에서 확인하실 수 있습니다.'
        }
    ];

    const EBOOK_TEMPLATES = [
        {
            id: 'eb_lease',
            label: '🏪 상가 계약 19가지 함정 & 원상복구 특약 실무서',
            niche: 'realestate',
            topic: '대구 자영업자·초보 창업자를 위한 상가 임대차 계약 전 19가지 함정과 원상복구·권리금 특약 실무서',
            notes: '건축물대장 용도(1종/2종 근린), 정화조 용량(하수도원인자부담금), 환산보증금, 10년 갱신요구권, 권리금 회수기회 보호, 렌트프리 특약, 원상복구 범위 사진 기록 포함.'
        },
        {
            id: 'eb_landlord',
            label: '🏢 초보 건물주 공실 줄이는 렌트프리·임대차 운영서',
            niche: 'realestate',
            topic: '꼬마빌딩·상가 초보 건물주를 위한 공실 탈출 렌트프리·업종 믹스·임대수익 관리 실무 가이드',
            notes: '표면 수익률 vs 실수익률, 렌트프리 1~2개월과 월세 인하 비교, 우량 임차인(병의원·법인·학원) 유치 조건, 명도·부가세 포괄양수도 체크포인트 포함.'
        },
        {
            id: 'eb_grant',
            label: '💸 소상공인 정부지원금·정책자금 신청 체크리스트',
            niche: 'grant',
            topic: '소상공인·1인 자영업자가 놓치기 쉬운 정부지원금·정책자금·세액공제 신청 실전 가이드',
            notes: '소상공인시장진흥공단 정책자금, 지자체 이차보전, 배달비·전기료·임대료 지원, 고용지원금, 신청 전 국세·지방세 완납증명과 사업계획서 작성 핵심 체크.'
        },
        {
            id: 'eb_ai',
            label: '🤖 1인 사업자 AI 마케팅·블로그·스레드 자동화 매뉴얼',
            niche: 'ai',
            topic: '개발 몰라도 바로 쓰는 1인 사업자·자영업자 AI 블로그·카드뉴스·스레드 마케팅 자동화 실전 매뉴얼',
            notes: 'AI 말투 없애는 voice.md 작성법, 주제 1개로 네이버·티스토리·스레드·인스타 4채널 동시 발행 루틴, 아침 7시 트렌드 자동화, 크몽·애드센스 수익화 구조 포함.'
        }
    ];

    let _mounted = false;
    let _activeSubTab = 'factory';
    let _activeOutputTab = 'naver';
    let _selectedNiche = 'realestate';
    let _trendsCache = [];
    let _lastOsmu = null;
    let _lastEbook = null;
    let _dailyDraftCache = null;
    let _threadsEnvStatus = null;

    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function csToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    async function csCopy(text, okMsg) {
        const val = String(text || '');
        if (!val.trim()) {
            csToast('복사할 내용이 없습니다.');
            return;
        }
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(val);
            } else {
                const ta = document.createElement('textarea');
                ta.value = val;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
            }
            csToast(okMsg || '✅ 복사했습니다.');
        } catch (e) {
            csToast('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
        }
    }

    function loadVoices() {
        try {
            const raw = localStorage.getItem(LS_VOICES_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            }
        } catch (_) {}
        return DEFAULT_VOICE_PROFILES.map(v => ({ ...v }));
    }

    function saveVoices(list) {
        try { localStorage.setItem(LS_VOICES_KEY, JSON.stringify(list)); } catch (_) {}
    }

    function getActiveVoiceId() {
        const list = loadVoices();
        let id = '';
        try { id = localStorage.getItem(LS_ACTIVE_VOICE_KEY) || ''; } catch (_) {}
        if (list.some(v => v.id === id)) return id;
        return list[0].id;
    }

    function setActiveVoiceId(id) {
        try { localStorage.setItem(LS_ACTIVE_VOICE_KEY, id); } catch (_) {}
    }

    function getActiveVoice() {
        const list = loadVoices();
        const id = getActiveVoiceId();
        const base = list.find(v => v.id === id) || list[0];
        if (base && base.id === 'voice_choi_main' && typeof window.getChoiCompanyKnowledge === 'function') {
            try {
                const ck = window.getChoiCompanyKnowledge();
                if (ck && ck.officeName) {
                    const ckUpdated = Number(ck.updatedAt || 0);
                    const voiceUpdated = Number(base.updatedAt || 0);
                    if (ckUpdated > 0 && ckUpdated >= voiceUpdated) {
                        const bannedStr = Array.isArray(ck.bannedWords) ? ck.bannedWords.join(', ') : String(ck.bannedWords || '');
                        const footerParts = [
                            ck.officeName,
                            ck.repName ? `대표 ${ck.repName}` : '',
                            ck.address || '',
                            ck.regNo ? `등록번호 ${ck.regNo}` : '',
                            ck.phone || '',
                            ck.website || ''
                        ].filter(Boolean);
                        return {
                            ...base,
                            brandName: ck.officeName || base.brandName,
                            phone: ck.phone || base.phone,
                            website: ck.website || base.website,
                            toneRules: ck.toneRules || base.toneRules,
                            forbiddenWords: bannedStr || base.forbiddenWords,
                            ctaFooter: footerParts.length ? footerParts.join(' | ') : base.ctaFooter
                        };
                    }
                }
            } catch (_) {}
        }
        return base;
    }

    function loadAffiliates() {
        try {
            const raw = localStorage.getItem(LS_AFFILIATES_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    return parsed.filter(a => a && a.url && !/https?:\/\/example\.com\/pos-partner/i.test(a.url));
                }
            }
        } catch (_) {}
        return [];
    }

    function saveAffiliates(list) {
        try { localStorage.setItem(LS_AFFILIATES_KEY, JSON.stringify(list)); } catch (_) {}
    }

    function loadManualThreadsCreds() {
        try {
            const raw = localStorage.getItem(LS_THREADS_CREDS_KEY);
            if (raw) return JSON.parse(raw) || {};
        } catch (_) {}
        return {};
    }

    function saveManualThreadsCreds(obj) {
        try { localStorage.setItem(LS_THREADS_CREDS_KEY, JSON.stringify(obj || {})); } catch (_) {}
    }

    function markdownToSimpleHtml(md) {
        const lines = String(md || '').split('\n');
        const out = [];
        let inUl = false;
        let tableRows = [];
        const closeUl = () => { if (inUl) { out.push('</ul>'); inUl = false; } };
        const fmtInline = (t) => esc(t)
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
        const flushTable = () => {
            if (!tableRows.length) return;
            const parsed = tableRows.map(r => r.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
            const isSep = (cells) => cells.length > 0 && cells.every(c => /^:?-{2,}:?$/.test(c));
            const hasHeader = parsed.length >= 2 && isSep(parsed[1]);
            const parts = ['<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">'];
            if (hasHeader) {
                parts.push('<thead><tr>' + parsed[0].map(c => `<th style="border:1px solid #cbd5e1;padding:8px 10px;background:#f8fafc;text-align:left;font-weight:700;">${fmtInline(c)}</th>`).join('') + '</tr></thead>');
                const bodyRows = parsed.slice(2);
                if (bodyRows.length) {
                    parts.push('<tbody>' + bodyRows.map(r => '<tr>' + r.map(c => `<td style="border:1px solid #cbd5e1;padding:8px 10px;">${fmtInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>');
                }
            } else {
                parts.push('<tbody>' + parsed.filter(r => !isSep(r)).map(r => '<tr>' + r.map(c => `<td style="border:1px solid #cbd5e1;padding:8px 10px;">${fmtInline(c)}</td>`).join('') + '</tr>').join('') + '</tbody>');
            }
            parts.push('</table>');
            out.push(parts.join('\n'));
            tableRows = [];
        };

        for (const raw of lines) {
            const line = raw.trim();
            if (/^\|.+\|$/.test(line)) {
                closeUl();
                tableRows.push(line);
                continue;
            }
            flushTable();
            if (!line) {
                closeUl();
                continue;
            }
            if (line.includes('ADSENSE_SLOT')) {
                closeUl();
                out.push('<!-- 구글 애드센스 본문 광고 코드 삽입 위치 -->');
                continue;
            }
            if (line.startsWith('### ')) {
                closeUl();
                out.push(`<h3>${fmtInline(line.slice(4))}</h3>`);
            } else if (line.startsWith('## ')) {
                closeUl();
                out.push(`<h2>${fmtInline(line.slice(3))}</h2>`);
            } else if (line.startsWith('# ')) {
                closeUl();
                out.push(`<h1>${fmtInline(line.slice(2))}</h1>`);
            } else if (/^[-*•]\s+/.test(line)) {
                if (!inUl) { out.push('<ul>'); inUl = true; }
                out.push(`<li>${fmtInline(line.replace(/^[-*•]\s+/, ''))}</li>`);
            } else {
                closeUl();
                out.push(`<p>${fmtInline(line)}</p>`);
            }
        }
        flushTable();
        closeUl();
        return out.join('\n');
    }

    // ------------------------------------------------------------------------
    // MAIN MOUNT
    // ------------------------------------------------------------------------
    function initContentStudioTab() {
        const root = document.getElementById('cs-studio-root');
        if (!root) return;
        if (!_mounted) {
            _mounted = true;
            renderShell(root);
            renderVoiceSelectors();
            renderAffiliatesList();
            renderVoicesTab();
            fetchDailyMorningDraft();
            checkThreadsStatus();
        } else {
            renderVoiceSelectors();
        }
    }
    window.initContentStudioTab = initContentStudioTab;

    function renderShell(root) {
        root.innerHTML = `
            <!-- Header Banner -->
            <div class="bg-gradient-to-r from-[#0B2545] via-[#003891] to-emerald-800 text-white p-4 sm:p-5 rounded-2xl shadow-md">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-amber-300 text-[11px] font-black mb-1">
                            <span>⚡ 24시간 무인 콘텐츠·투잡 공장</span>
                        </div>
                        <h2 class="text-lg sm:text-xl font-black tracking-tight">부동산 본업 유입 + 투잡 수익화 (블로그·애드센스·스레드·PDF·대행)</h2>
                        <p class="text-xs text-blue-100 mt-0.5">주제·트렌드 1개로 팩트시트와 4개 채널 글을 내 말투(voice.md)로 동시 생산하고, PDF 전자책·대행·스레드 자동발행까지 한 곳에서 돌립니다.</p>
                    </div>
                    <div class="flex items-center gap-2 w-full sm:w-auto min-w-0 shrink-0">
                        <select id="cs-global-voice-select" onchange="csOnGlobalVoiceChange(this.value)" class="w-full sm:w-auto max-w-full sm:max-w-[230px] rounded-xl bg-white text-slate-900 font-extrabold text-xs px-3 py-2.5 border-0 shadow-sm" title="현재 글을 쓸 브랜드와 말투(voice.md) 프로필 선택"></select>
                    </div>
                </div>
            </div>

            <!-- 4 Sub-tabs -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-700">
                <button type="button" id="cs-subbtn-factory" onclick="csSwitchSubTab('factory')" class="px-2.5 py-2.5 rounded-xl bg-[#0B2545] text-white font-black text-xs sm:text-sm cursor-pointer transition">🏭 4채널 원고 공장</button>
                <button type="button" id="cs-subbtn-voices" onclick="csSwitchSubTab('voices')" class="px-2.5 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold text-xs sm:text-sm cursor-pointer transition">🗣️ 말투·🤝 대행업체</button>
                <button type="button" id="cs-subbtn-ebook" onclick="csSwitchSubTab('ebook')" class="px-2.5 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold text-xs sm:text-sm cursor-pointer transition">📘 PDF 전자책·크몽</button>
                <button type="button" id="cs-subbtn-automation" onclick="csSwitchSubTab('automation')" class="px-2.5 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold text-xs sm:text-sm cursor-pointer transition">🧵 스레드·⏰ 아침7시</button>
            </div>

            <!-- SUB-TAB 1: 4-CHANNEL FACTORY -->
            <div id="cs-view-factory" class="space-y-4">
                <!-- 07:00 AM Auto-Delivered Draft Banner -->
                <div id="cs-morning-banner" class="hidden bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-2xl p-3.5 sm:p-4 space-y-2.5">
                    <div class="flex flex-col gap-2.5">
                        <div class="min-w-0">
                            <div class="text-xs font-black text-amber-900 dark:text-amber-200" id="cs-morning-title">🌅 아침 7시 무인 콘텐츠 공장 배달함</div>
                            <div class="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 break-words" id="cs-morning-desc"></div>
                        </div>
                        <div class="flex flex-wrap gap-1.5 min-w-0">
                            <button type="button" onclick="csLoadMorningDraft('realestate')" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white font-extrabold text-xs cursor-pointer">📥 부동산 원고 열기</button>
                            <button type="button" onclick="csLoadMorningDraft('sidehustle')" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer">📥 투잡 수익형 열기</button>
                            <button type="button" id="cs-publish-morning-btn" onclick="csPublishMorningDraftToSite('realestate')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-black text-xs cursor-pointer shadow-sm" title="오늘 아침 7시 부동산 원고를 홈페이지 [부동산 소식]에 바로 발행하고 IndexNow 색인을 요청합니다">🚀 홈페이지 [부동산 소식] 1클릭 발행</button>
                            <button type="button" id="cs-expand-re-btn" onclick="csExpandMorningDraftWithAi('realestate')" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold text-xs cursor-pointer" title="오늘의 실데이터 원고를 Vercel Gemini AI로 심화 확장합니다">✨ AI 심화 확장(본업)</button>
                            <button type="button" id="cs-expand-sh-btn" onclick="csExpandMorningDraftWithAi('sidehustle')" class="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold text-xs cursor-pointer" title="오늘의 투잡 가이드를 Vercel Gemini AI로 심화 확장합니다">✨ AI 심화 확장(투잡)</button>
                        </div>
                    </div>
                    <div id="cs-publish-result-bar" class="hidden pt-2 border-t border-amber-200/80 dark:border-amber-800/70 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2"></div>
                </div>

                <!-- Step 1: Trend Discovery -->
                <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3 shadow-card-soft">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">1. 오늘의 돈 되는 트렌드 불러오기 (본업 · 투잡)</h3>
                        <span id="cs-trend-status" class="text-[11px] font-bold text-slate-500">분야 버튼을 누르면 최신 검색 트렌드(주제 힌트)를 가져옵니다.</span>
                    </div>
                    <div class="flex flex-wrap gap-1.5" id="cs-niche-pills">
                        <button type="button" data-niche="realestate" onclick="csFetchTrends('realestate')" class="px-3 py-1.5 rounded-full bg-[#003891] text-white font-extrabold text-xs cursor-pointer">🏠 대구 부동산·상권</button>
                        <button type="button" data-niche="grant" onclick="csFetchTrends('grant')" class="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-extrabold text-xs cursor-pointer">💸 소상공인 지원금 (고CPC)</button>
                        <button type="button" data-niche="startup" onclick="csFetchTrends('startup')" class="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-extrabold text-xs cursor-pointer">🏪 자영업·창업</button>
                        <button type="button" data-niche="tax" onclick="csFetchTrends('tax')" class="px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-extrabold text-xs cursor-pointer">📊 사업자 세금·절세</button>
                        <button type="button" data-niche="ai" onclick="csFetchTrends('ai')" class="px-3 py-1.5 rounded-full bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-extrabold text-xs cursor-pointer">🤖 AI 부업·1인기업</button>
                    </div>
                    <div class="flex gap-2 min-w-0">
                        <input type="text" id="cs-trend-query" placeholder="직접 트렌드 검색어 입력 (예: 대구 무권리 창업, 소상공인 지원금)" class="flex-1 min-w-0 rounded-xl border-slate-300 text-xs sm:text-sm p-2.5 bg-slate-50 focus:bg-white" />
                        <button type="button" onclick="csFetchTrends('custom')" class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs cursor-pointer shrink-0">🔍 검색</button>
                    </div>
                    <div id="cs-trends-list" class="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-[260px] overflow-y-auto pr-1"></div>
                </div>

                <!-- Step 2: Topic + Monetization + Generate -->
                <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3.5 shadow-card-soft">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">2. 주제 입력 & 수익화 옵션 설정</h3>
                        <button type="button" onclick="csToggleVoiceForSource(this)" class="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold cursor-pointer">🎙️ 말로 글감 입력</button>
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-extrabold text-slate-700 mb-1">글 주제 / 키워드 <span class="text-rose-500">*</span></label>
                            <input type="text" id="cs-topic-input" placeholder="예: 2026 소상공인 정책자금 신청 조건과 탈락 피하는 법" class="w-full rounded-xl border-slate-300 text-sm font-bold p-2.5 bg-white" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-700 mb-1">참고 공식 링크·유튜브 URL (선택 · 🛡️ 언론사 본문 미복제)</label>
                            <input type="url" id="cs-source-url" placeholder="정부(.go.kr)·공공기관(.or.kr)·유튜브 링크만 메타 조회 (언론 기사 본문은 복제 안 함)" class="w-full rounded-xl border-slate-300 text-xs sm:text-sm p-2.5 bg-white" />
                        </div>
                    </div>

                    <div>
                        <label class="block text-xs font-extrabold text-slate-700 mb-1">내 현장 경험·메모·핵심 수치 (선택 — 넣을수록 AI 티가 0% 됩니다 · 저작권 보호를 위해 타사 기사 원문 통복사는 피하세요)</label>
                        <textarea id="cs-source-text" rows="3" placeholder="예: 오늘 범어동 상담 손님도 원상복구 특약 때문에 걱정하심. 계약 전에 사진 20장 찍어두라고 안내함." class="w-full rounded-xl border-slate-300 text-xs sm:text-sm p-3 bg-slate-50 focus:bg-white resize-y"></textarea>
                    </div>

                    <!-- Monetization / Affiliate Controls -->
                    <div class="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 p-3 space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="flex flex-wrap items-center gap-4 text-xs font-extrabold text-emerald-900 dark:text-emerald-200">
                                <label class="inline-flex items-center gap-1.5 cursor-pointer">
                                    <input type="checkbox" id="cs-opt-adsense" checked class="rounded text-emerald-600" />
                                    <span>💰 애드센스 고단가 SEO 구조(표·FAQ·광고위치)</span>
                                </label>
                                <label class="inline-flex items-center gap-1.5 cursor-pointer">
                                    <input type="checkbox" id="cs-opt-affiliate" class="rounded text-emerald-600" />
                                    <span>🔗 저장된 제휴 링크 + 공정위 문구 자동 삽입</span>
                                </label>
                            </div>
                            <button type="button" onclick="csToggleAffiliateEditor()" class="text-[11px] font-extrabold text-emerald-800 hover:underline cursor-pointer">⚙️ 제휴 링크 관리</button>
                        </div>

                        <div id="cs-affiliate-drawer" class="hidden pt-2 border-t border-emerald-200 space-y-2">
                            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                <input type="text" id="cs-aff-label" placeholder="상품/서비스명 (예: 쿠팡 창업 필수템)" class="rounded-lg border-slate-300 text-xs p-2 bg-white" />
                                <input type="url" id="cs-aff-url" placeholder="https://link.coupang.com/..." class="rounded-lg border-slate-300 text-xs p-2 bg-white" />
                                <button type="button" onclick="csAddAffiliateLink()" class="px-3 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs cursor-pointer">+ 제휴 링크 추가</button>
                            </div>
                            <div id="cs-affiliates-list" class="space-y-1"></div>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span id="cs-gen-status" class="text-xs font-bold text-slate-500">현재 적용 말투: <strong id="cs-active-voice-badge" class="text-[#003891]">-</strong></span>
                        <button type="button" id="cs-generate-btn" onclick="csGenerateOsmuPack()" class="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#0B2545] to-[#003891] hover:from-[#003891] hover:to-blue-700 text-white font-black text-sm shadow-md cursor-pointer transition">
                            🚀 팩트시트 + 4채널 원고 한 번에 생성
                        </button>
                    </div>
                </div>

                <!-- Step 3: Output Tabs -->
                <div id="cs-osmu-output-wrap" class="hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                            <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">3. 생성 완료 — 플랫폼별 맞춤 원고</h3>
                            <p id="cs-osmu-meta" class="text-[11px] font-bold text-emerald-700 mt-0.5"></p>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="csHumanizeAllOsmu()" class="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-extrabold cursor-pointer">🧹 전체 AI 말투 빼기</button>
                            <button type="button" onclick="csSaveCurrentToMemoWarehouse()" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer">💾 메모창고 저장</button>
                            <select id="cs-publish-category" class="rounded-lg border border-slate-300 bg-white text-xs font-extrabold text-slate-800 py-1.5 px-2 cursor-pointer" title="홈페이지 부동산 소식 카테고리">
                                <option value="상업용 매물 가이드">📘 상업용 매물 가이드</option>
                                <option value="부동산 뉴스">📰 부동산 뉴스</option>
                                <option value="수성구 소식">📍 수성구 소식</option>
                                <option value="정부 정책">🏛️ 정부 정책</option>
                                <option value="부동산 상식">💡 부동산 상식</option>
                            </select>
                            <button type="button" id="cs-publish-current-btn" onclick="csPublishCurrentOsmuToSite()" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer shadow-sm" title="현재 편집된 원고를 홈페이지 [부동산 소식] 게시판에 발행하고 IndexNow 색인을 요청합니다">🌐 홈페이지 발행 (+색인)</button>
                        </div>
                    </div>

                    <!-- Fallback & Copyright Quality Banners -->
                    <div id="cs-osmu-fallback-banner" class="hidden p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950"></div>
                    <div id="cs-osmu-quality-banner" class="hidden p-3 rounded-xl border text-xs"></div>

                    <div class="flex flex-wrap gap-1.5" id="cs-output-tabs">
                        <button type="button" data-out="fact" onclick="csSwitchOutputTab('fact')" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer">📋 팩트시트</button>
                        <button type="button" data-out="naver" onclick="csSwitchOutputTab('naver')" class="px-3 py-2 rounded-xl bg-[#03c75a] text-white font-black text-xs cursor-pointer">📝 네이버 블로그</button>
                        <button type="button" data-out="tistory" onclick="csSwitchOutputTab('tistory')" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer">💰 티스토리·애드센스</button>
                        <button type="button" data-out="threads" onclick="csSwitchOutputTab('threads')" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer">🧵 스레드 (4연타)</button>
                        <button type="button" data-out="insta" onclick="csSwitchOutputTab('insta')" class="px-3 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold text-xs cursor-pointer">📸 인스타·💬 카톡</button>
                    </div>

                    <!-- Output Panel: Fact Sheet -->
                    <div id="cs-out-fact" class="hidden space-y-3"></div>

                    <!-- Output Panel: Naver Blog -->
                    <div id="cs-out-naver" class="space-y-2.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <label class="text-xs font-extrabold text-slate-700">네이버 블로그 제목</label>
                            <button type="button" onclick="csCopyField('cs-naver-title', '✅ 네이버 블로그 제목을 복사했습니다.')" class="text-xs font-extrabold text-[#03c75a] hover:underline cursor-pointer">📋 제목 복사</button>
                        </div>
                        <input type="text" id="cs-naver-title" class="w-full rounded-xl border-slate-300 text-sm font-black p-2.5 bg-slate-50" />
                        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                            <label class="text-xs font-extrabold text-slate-700">네이버 블로그 본문 (자유 수정 가능)</label>
                            <button type="button" onclick="csCopyNaverFull()" class="px-3 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b350] text-white text-xs font-black cursor-pointer">📋 본문+태그 전체 복사</button>
                        </div>
                        <textarea id="cs-naver-body" rows="13" class="w-full rounded-xl border-slate-300 text-xs sm:text-sm leading-relaxed p-3 bg-white font-medium"></textarea>
                        <input type="text" id="cs-naver-tags" class="w-full rounded-xl border-slate-200 text-xs font-bold text-emerald-800 p-2.5 bg-emerald-50/50" />
                    </div>

                    <!-- Output Panel: Tistory / AdSense -->
                    <div id="cs-out-tistory" class="hidden space-y-2.5">
                        <div id="cs-tistory-tip" class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900"></div>
                        <input type="text" id="cs-tistory-title" class="w-full rounded-xl border-slate-300 text-sm font-black p-2.5 bg-slate-50" />
                        <input type="text" id="cs-tistory-meta" class="w-full rounded-xl border-slate-200 text-xs p-2 bg-slate-50 text-slate-600" placeholder="SEO 메타 설명" />
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="csCopyTistoryHtml()" class="px-3.5 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-black cursor-pointer">📋 티스토리·워드프레스 HTML 복사</button>
                            <button type="button" onclick="csCopyField('cs-tistory-md', '✅ 마크다운 원문을 복사했습니다.')" class="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold cursor-pointer">📋 마크다운 복사</button>
                        </div>
                        <textarea id="cs-tistory-md" rows="13" class="w-full rounded-xl border-slate-300 text-xs sm:text-sm leading-relaxed p-3 bg-white font-mono"></textarea>
                    </div>

                    <!-- Output Panel: Threads -->
                    <div id="cs-out-threads" class="hidden space-y-3">
                        <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                            <div class="text-xs font-bold text-slate-700">각 글은 스레드 500자 제한에 맞춰 작성됩니다. 1번부터 연달아 답글(타래)로 발행할 수 있습니다.</div>
                            <div class="flex flex-wrap gap-1.5">
                                <button type="button" onclick="csCopyAllThreads()" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-extrabold cursor-pointer">📋 전체 복사</button>
                                <button type="button" id="cs-threads-publish-chain-btn" onclick="csPublishThreadsFromFactory()" class="px-3.5 py-1.5 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-black cursor-pointer">🚀 스레드 공식 API 연타 발행</button>
                            </div>
                        </div>
                        <div id="cs-threads-boxes" class="space-y-2.5"></div>
                    </div>

                    <!-- Output Panel: Instagram + Kakao -->
                    <div id="cs-out-insta" class="hidden space-y-3">
                        <div id="cs-insta-slides" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2"></div>
                        <div class="flex items-center justify-between">
                            <label class="text-xs font-extrabold text-slate-700">인스타그램 캡션 + 해시태그</label>
                            <button type="button" onclick="csCopyField('cs-insta-caption', '✅ 인스타 캡션을 복사했습니다.')" class="px-3 py-1.5 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-xs font-black cursor-pointer">📋 인스타 캡션 복사</button>
                        </div>
                        <textarea id="cs-insta-caption" rows="7" class="w-full rounded-xl border-slate-300 text-xs sm:text-sm p-3 bg-white"></textarea>
                        <div class="flex items-center justify-between pt-2 border-t border-slate-100">
                            <label class="text-xs font-extrabold text-slate-700">💬 단골 손님·지인 카톡 공유용 요약</label>
                            <button type="button" onclick="csCopyField('cs-kakao-brief', '✅ 카톡 요약문을 복사했습니다.')" class="px-3 py-1.5 rounded-lg bg-[#fee500] hover:bg-[#fdd835] text-[#191600] text-xs font-black cursor-pointer">📋 카톡 문구 복사</button>
                        </div>
                        <textarea id="cs-kakao-brief" rows="5" class="w-full rounded-xl border-slate-300 text-xs sm:text-sm p-3 bg-amber-50/40"></textarea>
                    </div>
                </div>
            </div>

            <!-- SUB-TAB 2: VOICE.MD & B2B AGENCY PROFILES -->
            <div id="cs-view-voices" class="hidden space-y-4">
                <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">🗣️ 나만의 말투 사전 (voice.md) & 🤝 대행 고객사 관리</h3>
                            <p class="text-xs text-slate-500 mt-0.5">본업·투잡·단골 사장님(식당/병원/학원/타 중개사) 대행 업체별로 말투와 상호를 저장해 두고 1초 만에 전환하세요.</p>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="csExportActiveVoiceMd()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">⬇️ voice.md 내보내기</button>
                            <button type="button" onclick="csStartNewVoiceProfile()" class="px-3.5 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer">+ 새 브랜드·고객사 추가</button>
                        </div>
                    </div>

                    <!-- Agency Revenue Summary -->
                    <div id="cs-agency-kpi" class="grid grid-cols-1 sm:grid-cols-3 gap-2.5"></div>

                    <!-- Profile Cards -->
                    <div id="cs-voices-list" class="grid grid-cols-1 md:grid-cols-2 gap-3"></div>

                    <!-- Profile Editor -->
                    <div class="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-3">
                        <div class="flex items-center justify-between">
                            <h4 class="font-black text-xs sm:text-sm text-slate-900 dark:text-white" id="cs-vf-heading">선택된 프로필 편집</h4>
                            <button type="button" onclick="csDeleteVoiceProfile()" id="cs-vf-delete-btn" class="text-xs font-bold text-rose-600 hover:underline cursor-pointer">삭제</button>
                        </div>
                        <input type="hidden" id="cs-vf-id" />
                        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">프로필 표시명 *</label>
                                <input type="text" id="cs-vf-name" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">구분</label>
                                <select id="cs-vf-role" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white">
                                    <option value="본업">🏠 본업 (부동산)</option>
                                    <option value="투잡">💰 투잡 (수익형 채널)</option>
                                    <option value="대행고객">🤝 대행 고객사 (B2B 월구독)</option>
                                </select>
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">월 대행료 (만원 · 대행 시)</label>
                                <input type="number" id="cs-vf-fee" min="0" step="5" placeholder="예: 30" class="w-full rounded-lg border-slate-300 text-xs font-bold p-2 bg-white" />
                            </div>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">상호 / 채널명 *</label>
                                <input type="text" id="cs-vf-brand" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">업종 / 전문분야</label>
                                <input type="text" id="cs-vf-industry" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">지역</label>
                                <input type="text" id="cs-vf-region" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">연락처</label>
                                <input type="text" id="cs-vf-phone" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">웹사이트 / 플레이스</label>
                                <input type="text" id="cs-vf-website" placeholder="예: www.choi114.com" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                        </div>
                        <div>
                            <label class="block text-[11px] font-extrabold text-slate-600 mb-1">내 말투 규칙 (voice.md 지침)</label>
                            <textarea id="cs-vf-rules" rows="3" class="w-full rounded-lg border-slate-300 text-xs p-2.5 bg-white"></textarea>
                        </div>
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">절대 금지어 (쉼표 구분)</label>
                                <input type="text" id="cs-vf-forbidden" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                            <div>
                                <label class="block text-[11px] font-extrabold text-slate-600 mb-1">하단 고정 CTA / 서명</label>
                                <input type="text" id="cs-vf-cta" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            </div>
                        </div>
                        <div class="flex flex-wrap justify-end gap-2">
                            <button type="button" onclick="csSaveVoiceProfileForm()" class="px-4 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer">💾 프로필 저장 및 적용</button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- SUB-TAB 3: PDF EBOOK & KMONG GENERATOR -->
            <div id="cs-view-ebook" class="hidden space-y-4">
                <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                    <div>
                        <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">📘 판매용 PDF 전자책 · 실무 체크리스트 자동 제작기 (크몽·탈잉·스토어)</h3>
                        <p class="text-xs text-slate-500 mt-0.5">주제나 쌓아둔 메모를 넣으면 표지·목차·6개 챕터·실전 체크표·FAQ로 조판된 A4 PDF 전자책과 크몽 판매 상세페이지, 스레드 홍보글 3종까지 한 번에 만듭니다.</p>
                    </div>

                    <div class="flex flex-wrap gap-1.5">
                        ${EBOOK_TEMPLATES.map(t => `<button type="button" onclick="csApplyEbookTemplate('${t.id}')" class="px-3 py-1.5 rounded-full bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-xs font-extrabold cursor-pointer">${esc(t.label)}</button>`).join('')}
                    </div>

                    <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <div class="md:col-span-2">
                            <label class="block text-xs font-extrabold text-slate-700 mb-1">전자책 주제 / 제목 아이디어 *</label>
                            <input type="text" id="cs-eb-topic" placeholder="예: 대구 자영업자 상가 임대차 계약 전 19가지 함정 & 원상복구 특약 실무서" class="w-full rounded-xl border-slate-300 text-sm font-bold p-2.5 bg-white" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-700 mb-1">저자 표기명</label>
                            <input type="text" id="cs-eb-author" value="최가네부동산 최이명 소장" oninput="this.dataset.userEdited='1'" class="w-full rounded-xl border-slate-300 text-sm font-bold p-2.5 bg-white" />
                        </div>
                    </div>

                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="text-xs font-extrabold text-slate-700">반드시 넣을 내 현장 노하우·특약·메모 (선택)</label>
                            <button type="button" onclick="csImportMemosIntoEbook()" class="text-[11px] font-extrabold text-[#003891] hover:underline cursor-pointer">📥 내 메모창고 내용 불러오기</button>
                        </div>
                        <textarea id="cs-eb-notes" rows="3" placeholder="포함하고 싶은 실무 팁, 사례, 특약 문구 등을 적어주세요." class="w-full rounded-xl border-slate-300 text-xs sm:text-sm p-3 bg-slate-50 focus:bg-white"></textarea>
                    </div>

                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span id="cs-eb-status" class="text-xs font-bold text-slate-500">생성 시간은 약 10~20초 걸립니다.</span>
                        <button type="button" id="cs-eb-gen-btn" onclick="csGenerateEbook()" class="w-full sm:w-auto px-6 py-3 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-black text-sm shadow-md cursor-pointer transition">
                            📘 PDF 전자책 + 크몽 판매카피 생성
                        </button>
                    </div>
                </div>

                <!-- E-Book Result -->
                <div id="cs-eb-result" class="hidden bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                        <div>
                            <h4 class="font-black text-base text-slate-900" id="cs-eb-res-title"></h4>
                            <p class="text-xs text-slate-600 mt-0.5" id="cs-eb-res-sub"></p>
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="csOpenPrintableEbookPdf()" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-black text-xs sm:text-sm cursor-pointer shadow-sm">🖨️ 출판용 A4 PDF 저장 / 인쇄</button>
                            <button type="button" onclick="csCopyEbookMarkdown()" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs cursor-pointer">📋 전자책 전문 복사</button>
                        </div>
                    </div>
                    <div id="cs-eb-fallback-banner" class="hidden p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-950"></div>
                    <div id="cs-eb-quality-banner" class="hidden p-3 rounded-xl border text-xs"></div>

                    <div id="cs-eb-chapters-preview" class="space-y-2.5 max-h-[380px] overflow-y-auto pr-1"></div>

                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
                        <div class="space-y-1.5">
                            <div class="flex items-center justify-between">
                                <label class="text-xs font-black text-slate-800">🛒 크몽 · 스토어 판매 상세페이지 카피</label>
                                <button type="button" onclick="csCopyField('cs-eb-kmong', '✅ 크몽 판매 카피를 복사했습니다.')" class="text-xs font-extrabold text-indigo-700 hover:underline cursor-pointer">📋 복사</button>
                            </div>
                            <textarea id="cs-eb-kmong" rows="8" class="w-full rounded-xl border-slate-300 text-xs p-3 bg-indigo-50/30"></textarea>
                        </div>
                        <div class="space-y-1.5">
                            <div class="flex items-center justify-between">
                                <label class="text-xs font-black text-slate-800">🧵 스레드 전자책 홍보글 3종</label>
                                <button type="button" onclick="csCopyField('cs-eb-threads', '✅ 홍보 스레드 3종을 복사했습니다.')" class="text-xs font-extrabold text-slate-900 hover:underline cursor-pointer">📋 복사</button>
                            </div>
                            <textarea id="cs-eb-threads" rows="8" class="w-full rounded-xl border-slate-300 text-xs p-3 bg-slate-50"></textarea>
                        </div>
                    </div>
                </div>
            </div>

            <!-- SUB-TAB 4: THREADS OFFICIAL API & 7 AM AUTOMATION -->
            <div id="cs-view-automation" class="hidden space-y-4">
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <!-- Threads API Card -->
                    <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3 shadow-card-soft">
                        <div class="flex items-center justify-between">
                            <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">🧵 Meta 스레드(Threads) 공식 API 연동</h3>
                            <span id="cs-threads-status-badge" class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">확인 중...</span>
                        </div>
                        <p class="text-xs text-slate-600 leading-relaxed">
                            네이버 블로그와 달리 <strong>Meta 스레드</strong>는 무료 공식 API를 제공하므로 합법·안전하게 자동 발행할 수 있습니다.
                            API 연결 전에도 각 글 옆의 <strong>[🔗 스레드 앱 열기]</strong> 버튼은 지금 당장 1클릭으로 작동합니다.
                        </p>

                        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                            <div class="text-xs font-extrabold text-slate-800">직접 테스트 / 임시 토큰 저장 (이 기기 브라우저에만 저장)</div>
                            <input type="text" id="cs-th-userid" placeholder="Threads User ID (숫자, 예: 12345678901234567)" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            <input type="password" id="cs-th-token" placeholder="Threads Long-Lived Access Token (THAA...)" class="w-full rounded-lg border-slate-300 text-xs p-2 bg-white" />
                            <div class="flex flex-wrap gap-2">
                                <button type="button" onclick="csSaveManualThreadsCreds()" class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer">💾 이 브라우저에 저장</button>
                                <button type="button" onclick="csClearManualThreadsCreds()" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold cursor-pointer">초기화</button>
                            </div>
                        </div>

                        <div class="p-3 rounded-xl bg-blue-50/70 border border-blue-200 text-xs text-slate-700 space-y-1">
                            <div class="font-black text-[#003891]">📌 5분 무료 발급 가이드 (완전 무인 발행용)</div>
                            <div>1. <strong>developers.facebook.com</strong> → [앱 만들기] → <strong>Threads API 접근</strong> 선택</div>
                            <div>2. 권한 추가: <code>threads_basic</code>, <code>threads_content_publish</code></div>
                            <div>3. 사용자 토큰 생성기에서 <strong>User ID</strong>와 <strong>장기 토큰(60일)</strong> 복사</div>
                            <div>4. Vercel 환경변수 &amp; GitHub Secrets에 <code>THREADS_USER_ID</code>, <code>THREADS_ACCESS_TOKEN</code> 등록 → 완료!</div>
                        </div>
                    </div>

                    <!-- 7 AM Unattended Automation Card -->
                    <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3 shadow-card-soft">
                        <div class="flex items-center justify-between">
                            <h3 class="font-black text-sm sm:text-base text-slate-900 dark:text-white">⏰ 평일 아침 7시 무인 콘텐츠 공장</h3>
                            <span class="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">GitHub Actions · 무료</span>
                        </div>
                        <p class="text-xs text-slate-600 leading-relaxed">
                            평일 매일 아침 <strong>07:00(한국시간)</strong>에 AI 한도를 쓰지 않고 GitHub 서버가 자동으로
                            <strong>① 대구 부동산 본업 원고(4채널) + ② 투잡 수익형 원고(4채널)</strong>를 작성해 이 화면 배달함과 대표님 메일(GitHub Issue)로 보내드립니다.
                        </p>
                        <div id="cs-morning-detail-box" class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-1">
                            <div class="font-extrabold">최근 자동 배달 상태 확인 중...</div>
                        </div>
                        <div class="flex flex-wrap gap-2 pt-1">
                            <a href="https://github.com/cym10003-cyber/landing-page/actions/workflows/daily-content-factory.yml" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-extrabold text-xs">⚙️ GitHub Actions 수동 실행</a>
                            <a href="https://github.com/cym10003-cyber/landing-page/issues?q=is%3Aissue+label%3Adaily-content" target="_blank" rel="noopener noreferrer" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs border border-slate-300">📬 배달된 원고 보관함</a>
                            <button type="button" onclick="csRefreshMorningDraft()" class="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-extrabold text-xs border border-emerald-200 cursor-pointer">🔄 최신 배달 새로고침</button>
                        </div>
                        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 leading-relaxed">
                            💡 <strong>팁</strong>: GitHub 저장소 <code>Settings → Secrets → Actions</code>에 <code>GEMINI_API_KEY</code>를 넣어두시면 매일 아침 AI 완성 원고가 생성되며, <code>THREADS_AUTO_PUBLISH=true</code>까지 추가하면 아침 7시에 스레드 자동 발행까지 무인으로 돌아갑니다.
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // ------------------------------------------------------------------------
    // SUB-TAB SWITCHING
    // ------------------------------------------------------------------------
    window.csSwitchSubTab = function (tab) {
        _activeSubTab = tab;
        const tabs = ['factory', 'voices', 'ebook', 'automation'];
        tabs.forEach(t => {
            const btn = document.getElementById(`cs-subbtn-${t}`);
            const view = document.getElementById(`cs-view-${t}`);
            const active = t === tab;
            if (btn) {
                btn.className = active
                    ? 'px-3 py-2.5 rounded-xl bg-[#0B2545] text-white font-black text-xs sm:text-sm cursor-pointer transition'
                    : 'px-3 py-2.5 rounded-xl bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 font-bold text-xs sm:text-sm cursor-pointer transition';
            }
            if (view) view.classList.toggle('hidden', !active);
        });
        if (tab === 'voices') renderVoicesTab();
        if (tab === 'automation') {
            checkThreadsStatus();
            populateManualThreadsInputs();
        }
    };

    window.csSwitchOutputTab = function (outKey) {
        _activeOutputTab = outKey;
        const keys = ['fact', 'naver', 'tistory', 'threads', 'insta'];
        keys.forEach(k => {
            const el = document.getElementById(`cs-out-${k}`);
            if (el) el.classList.toggle('hidden', k !== outKey);
        });
        document.querySelectorAll('#cs-output-tabs button[data-out]').forEach(btn => {
            const k = btn.getAttribute('data-out');
            const active = k === outKey;
            btn.className = active
                ? (k === 'naver'
                    ? 'px-3 py-2 rounded-xl bg-[#03c75a] text-white font-black text-xs cursor-pointer'
                    : 'px-3 py-2 rounded-xl bg-[#0B2545] text-white font-black text-xs cursor-pointer')
                : 'px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer';
        });
    };

    // ------------------------------------------------------------------------
    // VOICE PROFILES & B2B AGENCY MANAGER
    // ------------------------------------------------------------------------
    function renderVoiceSelectors() {
        const list = loadVoices();
        const activeId = getActiveVoiceId();
        const sel = document.getElementById('cs-global-voice-select');
        if (sel) {
            sel.innerHTML = list.map(v => `<option value="${esc(v.id)}" ${v.id === activeId ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
        }
        const active = getActiveVoice();
        const badge = document.getElementById('cs-active-voice-badge');
        if (badge && active) badge.textContent = active.name;
        const ebAuthor = document.getElementById('cs-eb-author');
        if (ebAuthor && active && !ebAuthor.dataset.userEdited) {
            ebAuthor.value = active.brandName;
        }
    }

    window.csOnGlobalVoiceChange = function (id) {
        setActiveVoiceId(id);
        renderVoiceSelectors();
        const active = getActiveVoice();
        if (active) csToast(`🗣️ [${active.name}] 말투·브랜드로 전환했습니다.`);
    };

    function renderVoicesTab() {
        const list = loadVoices();
        const activeId = getActiveVoiceId();
        const isSampleProfile = (v) => Boolean(v && (v.isSample || v.id === 'voice_agency_sample' && /샘플/.test(v.name || '')));
        const realAgencyList = list.filter(v => v.role === '대행고객' && !isSampleProfile(v));
        const sampleAgencyCount = list.filter(v => v.role === '대행고객' && isSampleProfile(v)).length;
        const totalFee = realAgencyList.reduce((sum, v) => sum + (Number(v.monthlyFeeMan) || 0), 0);

        const kpiEl = document.getElementById('cs-agency-kpi');
        if (kpiEl) {
            kpiEl.innerHTML = `
                <div class="p-3 rounded-xl bg-blue-50 border border-blue-200">
                    <div class="text-[11px] font-bold text-blue-700">등록된 브랜드·말투 프로필</div>
                    <div class="text-lg font-black text-[#003891]">${list.length}개</div>
                </div>
                <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div class="text-[11px] font-bold text-emerald-700">🤝 실제 대행 고객사 (B2B)</div>
                    <div class="text-lg font-black text-emerald-800">${realAgencyList.length}곳 ${sampleAgencyCount > 0 ? `<span class="text-[10px] font-bold text-slate-500">(샘플 ${sampleAgencyCount}건 제외)</span>` : ''}</div>
                </div>
                <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <div class="text-[11px] font-bold text-amber-800">실제 월 대행 고정 수익</div>
                    <div class="text-lg font-black text-amber-900">${totalFee.toLocaleString()}만 원 / 월</div>
                </div>
            `;
        }

        const listEl = document.getElementById('cs-voices-list');
        if (listEl) {
            listEl.innerHTML = list.map(v => {
                const isAct = v.id === activeId;
                const sample = isSampleProfile(v);
                const roleBadge = v.role === '대행고객'
                    ? (sample
                        ? `<span class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black">샘플 예시 · 매출 미집계</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">대행 · 월 ${Number(v.monthlyFeeMan) || 0}만</span>`)
                    : (v.role === '투잡'
                        ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black">투잡 채널</span>`
                        : `<span class="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-black">본업</span>`);
                return `
                    <div class="p-3.5 rounded-xl border ${isAct ? 'border-[#003891] bg-blue-50/40 ring-1 ring-[#003891]/30' : 'border-slate-200 bg-white'} space-y-2">
                        <div class="flex items-start justify-between gap-2">
                            <div>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <span class="font-black text-xs sm:text-sm text-slate-900">${esc(v.name)}</span>
                                    ${roleBadge}
                                </div>
                                <div class="text-[11px] text-slate-500 mt-0.5">${esc(v.brandName)} · ${esc(v.industry)} (${esc(v.region)})${v.website ? ` · ${esc(v.website)}` : ''}</div>
                            </div>
                        </div>
                        <p class="text-[11px] text-slate-700 line-clamp-2">${esc(v.toneRules)}</p>
                        <div class="flex flex-wrap gap-1.5 pt-1">
                            <button type="button" onclick="csEditVoiceProfile('${esc(v.id)}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-extrabold cursor-pointer">✏️ 편집</button>
                            <button type="button" onclick="csUseVoiceInFactory('${esc(v.id)}')" class="px-2.5 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-extrabold cursor-pointer">🏭 이 프로필로 글 쓰기</button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        fillVoiceForm(getActiveVoice());
    }

    function fillVoiceForm(v) {
        if (!v) return;
        const set = (id, val) => { const el = document.getElementById(id); if (el) el.value = val == null ? '' : String(val); };
        set('cs-vf-id', v.id);
        set('cs-vf-name', v.name);
        set('cs-vf-role', v.role || '본업');
        set('cs-vf-fee', v.monthlyFeeMan || 0);
        set('cs-vf-brand', v.brandName);
        set('cs-vf-industry', v.industry);
        set('cs-vf-region', v.region);
        set('cs-vf-phone', v.phone);
        set('cs-vf-website', v.website || '');
        set('cs-vf-rules', v.toneRules);
        set('cs-vf-forbidden', v.forbiddenWords);
        set('cs-vf-cta', v.ctaFooter);
        const h = document.getElementById('cs-vf-heading');
        if (h) h.textContent = `프로필 편집: ${v.name}`;
    }

    window.csEditVoiceProfile = function (id) {
        const found = loadVoices().find(v => v.id === id);
        if (found) fillVoiceForm(found);
    };

    window.csUseVoiceInFactory = function (id) {
        setActiveVoiceId(id);
        renderVoiceSelectors();
        window.csSwitchSubTab('factory');
        const v = getActiveVoice();
        if (v) csToast(`🏭 [${v.brandName}] 프로필로 전환했습니다. 바로 원고를 생성하세요.`);
    };

    window.csStartNewVoiceProfile = function () {
        fillVoiceForm({
            id: 'voice_' + Date.now().toString(36),
            role: '대행고객',
            isSample: false,
            name: '🤝 새 고객사 / 채널명',
            brandName: '',
            industry: '',
            region: '대구광역시',
            phone: '',
            website: '',
            monthlyFeeMan: 30,
            toneRules: '고객이 읽기 편하고 신뢰감 있는 담백한 합니다/습니다 체. 과장 금지, 실제 장점과 이용 정보 중심으로 작성.',
            forbiddenWords: '엄선한, 살펴보겠습니다, 압도적, 완벽한, 100% 보장, 최고',
            ctaFooter: '문의 및 예약은 네이버 플레이스 또는 전화로 연락 주세요.'
        });
        const h = document.getElementById('cs-vf-heading');
        if (h) h.textContent = '✨ 새 브랜드 · 대행 고객사 추가';
    };

    window.csSaveVoiceProfileForm = function () {
        const get = (id) => (document.getElementById(id)?.value || '').trim();
        const id = get('cs-vf-id') || ('voice_' + Date.now().toString(36));
        const name = get('cs-vf-name');
        const brandName = get('cs-vf-brand');
        if (!name || !brandName) {
            csToast('프로필 표시명과 상호/채널명을 입력해 주세요.');
            return;
        }
        const list = loadVoices();
        const idx = list.findIndex(v => v.id === id);
        const prev = idx >= 0 ? list[idx] : null;
        const entry = {
            id,
            role: get('cs-vf-role') || '본업',
            isSample: /\[샘플\]/.test(name) && id === 'voice_agency_sample',
            name,
            brandName,
            industry: get('cs-vf-industry'),
            region: get('cs-vf-region'),
            phone: get('cs-vf-phone'),
            website: get('cs-vf-website') || (prev ? (prev.website || '') : ''),
            monthlyFeeMan: Number(get('cs-vf-fee')) || 0,
            toneRules: get('cs-vf-rules'),
            forbiddenWords: get('cs-vf-forbidden'),
            ctaFooter: get('cs-vf-cta'),
            updatedAt: Date.now()
        };
        if (idx >= 0) list[idx] = entry;
        else list.push(entry);
        saveVoices(list);
        setActiveVoiceId(id);
        renderVoiceSelectors();
        renderVoicesTab();
        csToast(`✅ [${name}] 말투·브랜드 프로필을 저장하고 적용했습니다.`);
    };

    window.csDeleteVoiceProfile = function () {
        const id = (document.getElementById('cs-vf-id')?.value || '').trim();
        const list = loadVoices();
        if (list.length <= 1) {
            csToast('최소 1개의 말투 프로필은 남겨두어야 합니다.');
            return;
        }
        if (!confirm('이 말투·브랜드 프로필을 삭제하시겠습니까?')) return;
        const next = list.filter(v => v.id !== id);
        saveVoices(next);
        setActiveVoiceId(next[0].id);
        renderVoiceSelectors();
        renderVoicesTab();
        csToast('프로필을 삭제했습니다.');
    };

    window.csExportActiveVoiceMd = function () {
        const v = getActiveVoice();
        if (!v) return;
        const md = [
            `# voice.md — ${v.brandName}`,
            '',
            `- **프로필**: ${v.name} (${v.role})`,
            `- **업종/분야**: ${v.industry}`,
            `- **지역**: ${v.region}`,
            `- **연락처**: ${v.phone}`,
            ...(v.website ? [`- **웹사이트**: ${v.website}`] : []),
            '',
            '## 말투 규칙',
            v.toneRules,
            '',
            '## 절대 금지 표현',
            v.forbiddenWords,
            '',
            '## 고정 마무리 CTA',
            v.ctaFooter
        ].join('\n');
        const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `voice-${v.id}.md`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        csToast('⬇️ voice.md 파일을 다운로드했습니다.');
    };

    // ------------------------------------------------------------------------
    // AFFILIATE LINKS MANAGER
    // ------------------------------------------------------------------------
    window.csToggleAffiliateEditor = function () {
        const el = document.getElementById('cs-affiliate-drawer');
        if (el) el.classList.toggle('hidden');
    };

    function renderAffiliatesList() {
        const el = document.getElementById('cs-affiliates-list');
        if (!el) return;
        const list = loadAffiliates();
        if (list.length === 0) {
            el.innerHTML = '<div class="text-[11px] text-slate-500">저장된 제휴 링크가 없습니다. 쿠팡파트너스·크몽·창업제휴 링크를 추가해 보세요.</div>';
            return;
        }
        el.innerHTML = list.map(a => `
            <div class="flex items-center justify-between gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200 text-xs">
                <div class="truncate"><strong class="text-slate-800">${esc(a.label)}</strong> <span class="text-slate-400">(${esc(a.url)})</span></div>
                <button type="button" onclick="csRemoveAffiliateLink('${esc(a.id)}')" class="text-rose-600 font-bold text-[11px] shrink-0 cursor-pointer">삭제</button>
            </div>
        `).join('');
    }

    window.csAddAffiliateLink = function () {
        const label = (document.getElementById('cs-aff-label')?.value || '').trim();
        const url = (document.getElementById('cs-aff-url')?.value || '').trim();
        if (!label || !url) {
            csToast('상품/서비스명과 제휴 URL을 모두 입력해 주세요.');
            return;
        }
        if (!/^https?:\/\/.+/i.test(url)) {
            csToast('제휴 URL은 https:// 또는 http:// 로 시작하는 전체 주소를 입력해 주세요.');
            return;
        }
        const list = loadAffiliates();
        list.push({ id: 'aff_' + Date.now().toString(36), label, url, note: '' });
        saveAffiliates(list);
        const lEl = document.getElementById('cs-aff-label');
        const uEl = document.getElementById('cs-aff-url');
        if (lEl) lEl.value = '';
        if (uEl) uEl.value = '';
        const ck = document.getElementById('cs-opt-affiliate');
        if (ck) ck.checked = true;
        renderAffiliatesList();
        csToast('✅ 제휴 링크를 저장했습니다.');
    };

    window.csRemoveAffiliateLink = function (id) {
        const next = loadAffiliates().filter(a => a.id !== id);
        saveAffiliates(next);
        renderAffiliatesList();
    };

    // ------------------------------------------------------------------------
    // TRENDS FETCHER (Step 1)
    // ------------------------------------------------------------------------
    window.csFetchTrends = async function (niche) {
        _selectedNiche = niche || 'realestate';
        const q = (document.getElementById('cs-trend-query')?.value || '').trim();
        const st = document.getElementById('cs-trend-status');
        const listEl = document.getElementById('cs-trends-list');

        document.querySelectorAll('#cs-niche-pills button[data-niche]').forEach(b => {
            const k = b.getAttribute('data-niche');
            b.classList.toggle('ring-2', k === _selectedNiche);
            b.classList.toggle('ring-slate-900', k === _selectedNiche);
        });

        if (st) st.textContent = '🔄 실시간 최신 트렌드(주제 힌트)를 수집하고 있습니다...';
        if (listEl) listEl.innerHTML = '<div class="col-span-full text-xs text-slate-400 p-3">불러오는 중...</div>';

        try {
            const url = `/api/daily-news?mode=trends&niche=${encodeURIComponent(_selectedNiche)}${niche === 'custom' && q ? '&q=' + encodeURIComponent(q) : ''}`;
            const res = await fetch(url);
            const data = await res.json();
            _trendsCache = Array.isArray(data.items) ? data.items : [];
            if (st) st.textContent = `✅ [${data.label || _selectedNiche}] ${_trendsCache.length}건 수집 — 클릭 시 저작권 안전 주제 힌트로 채워집니다.`;
            if (listEl) {
                if (_trendsCache.length === 0) {
                    listEl.innerHTML = '<div class="col-span-full text-xs text-slate-500 p-3">검색 결과가 없습니다. 다른 검색어로 시도해 보세요.</div>';
                } else {
                    listEl.innerHTML = _trendsCache.map((it, idx) => `
                        <button type="button" onclick="csPickTrendItem(${idx})" class="text-left p-2.5 rounded-xl border border-slate-200 hover:border-[#003891] hover:bg-blue-50/40 bg-slate-50/60 transition cursor-pointer">
                            <div class="text-xs font-extrabold text-slate-900 line-clamp-2">${esc(it.title)}</div>
                            <div class="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                                <span>${esc(it.publisher)} · ${esc(it.dateStr)}</span>
                                <span class="text-[#003891] font-bold">주제 힌트 채우기 →</span>
                            </div>
                        </button>
                    `).join('');
                }
            }
        } catch (err) {
            if (st) st.textContent = '⚠️ 트렌드 수집 중 오류가 발생했습니다.';
        }
    };

    window.csPickTrendItem = function (idx) {
        const it = _trendsCache[idx];
        if (!it) return;
        const topicEl = document.getElementById('cs-topic-input');
        const urlEl = document.getElementById('cs-source-url');
        const textEl = document.getElementById('cs-source-text');
        const hintTopic = it.topicHint || it.title;
        if (topicEl) topicEl.value = hintTopic;
        // Commercial news URLs are NOT scraped to protect copyright; keep source-url for official .go.kr/.or.kr/YouTube only
        const isAllowedMetaUrl = it.link && /^https?:\/\/[^/]*(?:\.go\.kr|\.or\.kr|youtube\.com|youtu\.be|choi114\.com)/i.test(it.link);
        if (urlEl) urlEl.value = isAllowedMetaUrl ? it.link : '';
        if (textEl) {
            textEl.value = `[트렌드 주제 힌트 · 저작권 보호 모드] 참고 이슈: ${it.title} (${it.publisher}, ${it.dateStr})\n※ 외부 기사 본문은 복제하지 않으며, 자체 현장 경험과 실무 체크포인트 중심으로 오리지널 원고를 작성합니다.\n추천 작성 관점: ${it.suggestedAngle || ''}`;
        }
        csToast('🛡️ 저작권 안전 주제 힌트로 채웠습니다. 현장 메모를 한두 줄 보태면 더 좋습니다.');
    };

    window.csToggleVoiceForSource = function (btnEl) {
        if (typeof window.toggleAiVoiceRecorder === 'function') {
            window.toggleAiVoiceRecorder('cs-source-text', btnEl, { newline: true });
        } else if (typeof window.toggleKoreanVoiceInput === 'function') {
            window.toggleKoreanVoiceInput('cs-source-text', btnEl, { newline: true });
        } else {
            csToast('음성 입력 엔진이 로드되지 않았습니다.');
        }
    };

    function renderQualityAndFallbackBanners(prefix, opts = {}) {
        const fbEl = document.getElementById(`cs-${prefix}-fallback-banner`);
        const qaEl = document.getElementById(`cs-${prefix}-quality-banner`);
        if (fbEl) {
            if (opts.fallback) {
                const reasonText = opts.fallbackNotice || `⚠️ AI 생성이 일시 실패하여(${opts.fallbackReason || '연결 지연'}) 기본 실무 템플릿으로 먼저 구성했습니다. 잠시 후 다시 생성해 주세요.`;
                fbEl.textContent = reasonText;
                fbEl.classList.remove('hidden');
            } else {
                fbEl.classList.add('hidden');
                fbEl.textContent = '';
            }
        }
        if (qaEl) {
            const qr = opts.qualityReport;
            const note = opts.urlPolicyNote || '';
            if (!qr && !note) {
                qaEl.classList.add('hidden');
                qaEl.innerHTML = '';
                return;
            }
            const safe = !qr || qr.copyrightSafe !== false;
            const score = qr && typeof qr.originalityScore === 'number' ? qr.originalityScore : null;
            const warns = (qr && Array.isArray(qr.warnings)) ? qr.warnings : [];
            const hasWarn = !safe || warns.length > 0;
            qaEl.className = hasWarn
                ? 'p-3 rounded-xl border border-amber-300 bg-amber-50/80 text-xs text-amber-950 space-y-1'
                : 'p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs text-emerald-950 space-y-1';
            const headerBadge = safe
                ? `🛡️ 저작권·품질 검증 통과${score !== null ? ` (${score}점 / 100점)` : ''} — 외부 기사 복제 0% · 오리지널 실무 원고`
                : `⚠️ 저작권·품질 검토 필요${score !== null ? ` (${score}점 / 100점)` : ''} — 아래 경고 항목을 수정 후 발행하세요`;
            qaEl.innerHTML = `
                <div class="font-black">${esc(headerBadge)}</div>
                ${warns.length ? `<ul class="list-disc pl-4 text-[11px] font-bold text-amber-900 space-y-0.5">${warns.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''}
                ${note ? `<div class="text-[11px] font-bold text-slate-700">ℹ️ ${esc(note)}</div>` : ''}
            `;
            qaEl.classList.remove('hidden');
        }
    }

    // ------------------------------------------------------------------------
    // GENERATE 4-CHANNEL OSMU PACK
    // ------------------------------------------------------------------------
    window.csGenerateOsmuPack = async function () {
        const topic = (document.getElementById('cs-topic-input')?.value || '').trim();
        const sourceUrl = (document.getElementById('cs-source-url')?.value || '').trim();
        const sourceText = (document.getElementById('cs-source-text')?.value || '').trim();
        if (!topic && !sourceText && !sourceUrl) {
            csToast('먼저 트렌드 기사를 클릭하거나 글 주제를 입력해 주세요.');
            return;
        }

        const btn = document.getElementById('cs-generate-btn');
        const st = document.getElementById('cs-gen-status');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '⏳ 팩트시트 조사 + 4채널 동시 작성 중... (약 8~18초)';
        }
        if (st) st.textContent = '🔎 최신 동향 확인 및 저작권 안전 오리지널 4채널 원고를 작성하고 있습니다...';

        try {
            const voice = getActiveVoice();
            const includeAffiliate = Boolean(document.getElementById('cs-opt-affiliate')?.checked);
            const adsenseFocus = Boolean(document.getElementById('cs-opt-adsense')?.checked);
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};

            const res = await fetch('/api/config?action=content-factory', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                    action: 'content-factory',
                    mode: 'osmu',
                    topic,
                    niche: _selectedNiche,
                    sourceUrl,
                    sourceText,
                    voiceProfile: voice,
                    affiliateLinks: includeAffiliate ? loadAffiliates() : [],
                    includeAffiliate,
                    adsenseFocus
                })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok || !json.data) {
                csToast(json.error || 'AI 원고 생성에 실패했습니다.');
                if (st) st.textContent = `⚠️ ${json.error || '생성 실패'}`;
                return;
            }

            _lastOsmu = json.data;
            const isFb = Boolean(json.fallback);
            const activeModelLabel = json.modelLabel || json.model || 'Gemini';
            const modelMetaNote = json.fallbackFrom
                ? `${activeModelLabel} (${json.fallbackFrom} ${json.primaryAttempts || 3}회 시도 후 자동 전환)`
                : activeModelLabel;
            renderOsmuOutput(json.data, {
                meta: `${isFb ? '⚠️ 기본 실무 템플릿(AI 폴백)' : `✅ 모델: ${modelMetaNote}`} · 참고 이슈 ${json.researchCount || 0}건 · 브랜드: ${voice.brandName} · ${json.generatedAt || ''}`,
                fallback: isFb,
                fallbackNotice: json.fallbackNotice,
                fallbackReason: json.fallbackReason,
                qualityReport: json.qualityReport,
                urlPolicyNote: json.urlPolicyNote
            });
            if (st) {
                st.innerHTML = isFb
                    ? `<span class="text-amber-700 font-extrabold">⚠️ AI 일시 폴백(${esc(json.fallbackReason || '지연')}) — 기본 실무 템플릿으로 표시됨</span>`
                    : `✅ 완료! 모델: <strong class="text-emerald-700">${esc(modelMetaNote)}</strong> · 적용 말투: <strong class="text-[#003891]">${esc(voice.name)}</strong>`;
            }
            csToast(isFb ? '⚠️ AI 응답 지연으로 기본 실무 템플릿을 불러왔습니다. 잠시 후 다시 시도할 수 있습니다.' : '✅ 팩트시트 + 4채널 오리지널 원고가 완성되었습니다.');
        } catch (err) {
            csToast('네트워크 오류로 생성에 실패했습니다.');
            if (st) st.textContent = '⚠️ 네트워크 오류';
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    };

    function renderOsmuOutput(data, opts = {}) {
        const wrap = document.getElementById('cs-osmu-output-wrap');
        if (!wrap || !data) return;
        wrap.classList.remove('hidden');

        const metaEl = document.getElementById('cs-osmu-meta');
        if (metaEl) {
            metaEl.textContent = opts.meta || '';
            metaEl.className = opts.fallback
                ? 'text-[11px] font-extrabold text-amber-700 mt-0.5'
                : 'text-[11px] font-bold text-emerald-700 mt-0.5';
        }
        renderQualityAndFallbackBanners('osmu', opts);

        // 1) Fact Sheet
        const fs = data.factSheet || {};
        const factEl = document.getElementById('cs-out-fact');
        if (factEl) {
            const facts = Array.isArray(fs.keyFacts) ? fs.keyFacts : [];
            const checks = Array.isArray(fs.checklists) ? fs.checklists : [];
            factEl.innerHTML = `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                    <div class="text-xs sm:text-sm font-bold text-slate-900">${esc(fs.summary || '')}</div>
                    ${facts.length ? `<div><div class="text-xs font-black text-[#003891] mb-1">📌 확인된 핵심 사실</div><ul class="list-disc pl-5 text-xs text-slate-700 space-y-1">${facts.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
                    ${checks.length ? `<div><div class="text-xs font-black text-emerald-700 mb-1">✅ 실전 체크리스트</div><ul class="list-disc pl-5 text-xs text-slate-700 space-y-1">${checks.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
                    ${fs.caution ? `<div class="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">⚠️ ${esc(fs.caution)}</div>` : ''}
                </div>
            `;
        }

        // 2) Naver Blog
        const nb = data.naverBlog || {};
        const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setVal('cs-naver-title', nb.title || '');
        setVal('cs-naver-body', nb.body || '');
        const nbTags = Array.isArray(nb.tags) ? nb.tags.map(t => t.startsWith('#') ? t : '#' + t).join(' ') : '';
        setVal('cs-naver-tags', nbTags);

        // 3) Tistory / AdSense
        const ts = data.tistoryAdsense || {};
        const tipEl = document.getElementById('cs-tistory-tip');
        if (tipEl) tipEl.textContent = ts.adPlacementTip ? `💡 수익화 배치 팁: ${ts.adPlacementTip}` : '💡 <!-- ADSENSE_SLOT --> 위치에 애드센스 광고 코드를 넣으시면 클릭률이 높습니다.';
        setVal('cs-tistory-title', ts.title || nb.title || '');
        setVal('cs-tistory-meta', ts.seoMeta || '');
        setVal('cs-tistory-md', ts.bodyMarkdown || '');

        // 4) Threads (multi-part boxes)
        const thPosts = (data.threads && Array.isArray(data.threads.posts)) ? data.threads.posts : [];
        const thBox = document.getElementById('cs-threads-boxes');
        if (thBox) {
            thBox.innerHTML = thPosts.map((txt, idx) => `
                <div class="p-3 rounded-xl border border-slate-200 bg-white space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-black text-slate-900">🧵 스레드 ${idx + 1}번 글</span>
                        <div class="flex items-center gap-2">
                            <span id="cs-th-cnt-${idx}" class="text-[11px] font-bold ${txt.length > 500 ? 'text-rose-600' : 'text-emerald-700'}">${txt.length} / 500자</span>
                            <button type="button" onclick="csCopyField('cs-th-post-${idx}', '✅ 스레드 ${idx + 1}번 글을 복사했습니다.')" class="text-[11px] font-extrabold text-slate-700 hover:underline cursor-pointer">📋 복사</button>
                            <button type="button" onclick="csOpenThreadsWebIntent(${idx})" class="px-2.5 py-1 rounded-lg bg-black hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer">🔗 스레드 앱 열기</button>
                        </div>
                    </div>
                    <textarea id="cs-th-post-${idx}" rows="4" oninput="csUpdateThreadCounter(${idx})" class="w-full rounded-lg border-slate-300 text-xs sm:text-sm p-2.5 bg-slate-50 focus:bg-white">${esc(txt)}</textarea>
                </div>
            `).join('');
        }

        // 5) Instagram + Kakao
        const ig = data.instagram || {};
        const slides = Array.isArray(ig.slides) ? ig.slides : [];
        const slEl = document.getElementById('cs-insta-slides');
        if (slEl) {
            slEl.innerHTML = slides.map(s => `
                <div class="p-3 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/40 border border-slate-200">
                    <div class="text-[10px] font-black text-[#003891]">SLIDE ${esc(s.slideNo)}</div>
                    <div class="text-xs font-black text-slate-900 mt-0.5">${esc(s.headline)}</div>
                    <div class="text-[11px] text-slate-600 mt-1 whitespace-pre-line">${esc(s.body)}</div>
                </div>
            `).join('');
        }
        const igTags = Array.isArray(ig.hashtags) ? ig.hashtags.map(t => t.startsWith('#') ? t : '#' + t).join(' ') : '';
        setVal('cs-insta-caption', [ig.caption || '', igTags].filter(Boolean).join('\n\n'));
        setVal('cs-kakao-brief', data.kakaoBrief || '');

        window.csSwitchOutputTab(_activeOutputTab || 'naver');
    }

    window.csUpdateThreadCounter = function (idx) {
        const ta = document.getElementById(`cs-th-post-${idx}`);
        const badge = document.getElementById(`cs-th-cnt-${idx}`);
        if (!ta || !badge) return;
        const len = (ta.value || '').length;
        badge.textContent = `${len} / 500자`;
        badge.className = `text-[11px] font-bold ${len > 500 ? 'text-rose-600' : 'text-emerald-700'}`;
    };

    window.csCopyField = function (elId, msg) {
        const el = document.getElementById(elId);
        if (el) csCopy(el.value || el.textContent || '', msg);
    };

    window.csCopyNaverFull = function () {
        const title = (document.getElementById('cs-naver-title')?.value || '').trim();
        const body = (document.getElementById('cs-naver-body')?.value || '').trim();
        const tags = (document.getElementById('cs-naver-tags')?.value || '').trim();
        csCopy(`${title}\n\n${body}\n\n${tags}`, '✅ 네이버 블로그 제목+본문+태그를 복사했습니다.');
    };

    window.csCopyTistoryHtml = function () {
        const title = (document.getElementById('cs-tistory-title')?.value || '').trim();
        const md = (document.getElementById('cs-tistory-md')?.value || '').trim();
        const html = `<h1>${esc(title)}</h1>\n${markdownToSimpleHtml(md)}`;
        csCopy(html, '✅ 티스토리·워드프레스 HTML 코드를 복사했습니다. HTML 모드에 바로 붙여넣으세요.');
    };

    function collectEditedThreadsPosts() {
        const out = [];
        for (let i = 0; i < 6; i++) {
            const el = document.getElementById(`cs-th-post-${i}`);
            if (!el) break;
            const v = (el.value || '').trim();
            if (v) out.push(v);
        }
        return out;
    }

    window.csCopyAllThreads = function () {
        const posts = collectEditedThreadsPosts();
        if (!posts.length) return csToast('복사할 스레드 글이 없습니다.');
        csCopy(posts.map((p, i) => `[${i + 1}/${posts.length}]\n${p}`).join('\n\n---\n\n'), '✅ 스레드 전체 글을 복사했습니다.');
    };

    window.csOpenThreadsWebIntent = function (idx) {
        const el = document.getElementById(`cs-th-post-${idx}`);
        const txt = (el ? el.value : '').trim();
        if (!txt) return csToast('열 글 내용이 비어 있습니다.');
        const url = `https://www.threads.net/intent/post?text=${encodeURIComponent(txt.slice(0, 500))}`;
        window.open(url, '_blank', 'noopener,noreferrer');
    };

    window.csHumanizeAllOsmu = function () {
        const fn = typeof window.humanizeBrokerText === 'function' ? window.humanizeBrokerText : (x => x);
        ['cs-naver-title', 'cs-naver-body', 'cs-tistory-title', 'cs-tistory-md', 'cs-insta-caption', 'cs-kakao-brief'].forEach(id => {
            const el = document.getElementById(id);
            if (el && el.value) el.value = fn(el.value);
        });
        for (let i = 0; i < 6; i++) {
            const el = document.getElementById(`cs-th-post-${i}`);
            if (el && el.value) {
                el.value = fn(el.value);
                window.csUpdateThreadCounter(i);
            }
        }
        csToast('🧹 생성된 4채널 원고 전체에서 AI 말투를 정리했습니다.');
    };

    window.csSaveCurrentToMemoWarehouse = async function () {
        const title = (document.getElementById('cs-naver-title')?.value || document.getElementById('cs-topic-input')?.value || 'AI 콘텐츠 공장 원고').trim();
        const naver = (document.getElementById('cs-naver-body')?.value || '').trim();
        const threads = collectEditedThreadsPosts().join('\n\n---\n\n');
        const combined = `[네이버 블로그]\n${title}\n\n${naver}\n\n[스레드]\n${threads}`;
        if (!naver && !threads) return csToast('저장할 생성 원고가 없습니다.');

        try {
            if (typeof window.getBriefingData === 'function' && typeof window.saveBriefingData === 'function') {
                const store = await window.getBriefingData();
                if (!Array.isArray(store.memos)) store.memos = [];
                store.memos.unshift({
                    id: 'memo_cs_' + Date.now(),
                    category: '인사말/기타',
                    title: `🏭 [콘텐츠공장] ${title.slice(0, 42)}`,
                    content: esc(combined).replace(/\n/g, '<br>'),
                    plainText: combined,
                    isPinned: false,
                    updatedAt: Date.now()
                });
                await window.saveBriefingData(store);
                csToast('💾 메모창고에 카드로 저장했습니다.');
                return;
            }
        } catch (_) {}
        await csCopy(combined, '메모창고 연동 대신 전체 내용을 클립보드에 복사했습니다.');
    };

    // ------------------------------------------------------------------------
    // THREADS OFFICIAL API PUBLISH
    // ------------------------------------------------------------------------
    async function checkThreadsStatus() {
        const badge = document.getElementById('cs-threads-status-badge');
        try {
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const res = await fetch('/api/config?action=threads-publish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({ action: 'threads-publish', subAction: 'status' })
            });
            const data = await res.json().catch(() => ({}));
            _threadsEnvStatus = data;
            const manual = loadManualThreadsCreds();
            const ready = Boolean(data.configured || (manual.userId && manual.accessToken));
            if (badge) {
                badge.textContent = data.configured
                    ? '✅ 서버 공식 API 연결됨'
                    : (manual.userId && manual.accessToken ? '✅ 브라우저 토큰 연결됨' : '⚙️ 토큰 미등록 (웹 1클릭 가능)');
                badge.className = ready
                    ? 'text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800'
                    : 'text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800';
            }
        } catch (_) {
            if (badge) badge.textContent = '상태 확인 실패';
        }
    }

    function populateManualThreadsInputs() {
        const c = loadManualThreadsCreds();
        const u = document.getElementById('cs-th-userid');
        const t = document.getElementById('cs-th-token');
        if (u && c.userId) u.value = c.userId;
        if (t && c.accessToken) t.value = c.accessToken;
    }

    window.csSaveManualThreadsCreds = function () {
        const userId = (document.getElementById('cs-th-userid')?.value || '').trim();
        const accessToken = (document.getElementById('cs-th-token')?.value || '').trim();
        if (!userId || !accessToken) return csToast('Threads User ID와 Access Token을 모두 입력해 주세요.');
        saveManualThreadsCreds({ userId, accessToken });
        checkThreadsStatus();
        csToast('✅ 이 브라우저에 Threads API 토큰을 저장했습니다.');
    };

    window.csClearManualThreadsCreds = function () {
        saveManualThreadsCreds({});
        const u = document.getElementById('cs-th-userid');
        const t = document.getElementById('cs-th-token');
        if (u) u.value = '';
        if (t) t.value = '';
        checkThreadsStatus();
        csToast('저장된 브라우저 토큰을 지웠습니다.');
    };

    window.csPublishThreadsFromFactory = async function () {
        const posts = collectEditedThreadsPosts();
        if (posts.length === 0) return csToast('발행할 스레드 글이 없습니다.');
        if (!confirm(`스레드 ${posts.length}연타 글을 공식 API로 지금 바로 발행할까요?`)) return;

        const btn = document.getElementById('cs-threads-publish-chain-btn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 스레드 발행 중...'; }
        try {
            const manual = loadManualThreadsCreds();
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const res = await fetch('/api/config?action=threads-publish', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                    action: 'threads-publish',
                    subAction: 'publish-chain',
                    posts,
                    userId: manual.userId || undefined,
                    accessToken: manual.accessToken || undefined
                })
            });
            const data = await res.json().catch(() => ({}));
            if (data.ok) {
                csToast(`🎉 ${data.message || '스레드 발행 완료!'}`);
            } else {
                csToast(data.error || '스레드 발행에 실패했습니다.');
                if (data.needsThreadsConfig) {
                    window.csSwitchSubTab('automation');
                }
            }
        } catch (_) {
            csToast('스레드 발행 요청 중 네트워크 오류가 발생했습니다.');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    // ------------------------------------------------------------------------
    // PDF E-BOOK & KMONG GENERATOR
    // ------------------------------------------------------------------------
    window.csApplyEbookTemplate = function (tplId) {
        const tpl = EBOOK_TEMPLATES.find(t => t.id === tplId);
        if (!tpl) return;
        const topicEl = document.getElementById('cs-eb-topic');
        const notesEl = document.getElementById('cs-eb-notes');
        if (topicEl) topicEl.value = tpl.topic;
        if (notesEl) notesEl.value = tpl.notes;
        csToast(`📘 [${tpl.label}] 템플릿을 채웠습니다.`);
    };

    window.csImportMemosIntoEbook = async function () {
        const notesEl = document.getElementById('cs-eb-notes');
        if (!notesEl) return;
        try {
            if (typeof window.getBriefingData === 'function') {
                const store = await window.getBriefingData();
                const memos = Array.isArray(store.memos) ? store.memos.slice(0, 4) : [];
                if (!memos.length) return csToast('메모창고에 저장된 메모가 없습니다.');
                const merged = memos.map(m => `[${m.title}]\n${(m.plainText || '').slice(0, 400)}`).join('\n\n');
                notesEl.value = (notesEl.value ? notesEl.value + '\n\n' : '') + merged;
                csToast(`📥 메모창고 최신 글 ${memos.length}건을 참고자료로 가져왔습니다.`);
            }
        } catch (_) {
            csToast('메모창고를 불러오지 못했습니다.');
        }
    };

    window.csGenerateEbook = async function () {
        const topic = (document.getElementById('cs-eb-topic')?.value || '').trim();
        const author = (document.getElementById('cs-eb-author')?.value || '최가네부동산 최이명 소장').trim();
        const notes = (document.getElementById('cs-eb-notes')?.value || '').trim();
        if (!topic) return csToast('전자책 주제를 입력하거나 위 추천 템플릿을 눌러주세요.');

        const btn = document.getElementById('cs-eb-gen-btn');
        const st = document.getElementById('cs-eb-status');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 6개 챕터 전자책 + 크몽 판매카피 조판 중... (15~25초)'; }
        if (st) st.textContent = '📚 실무 챕터, 체크리스트, FAQ, 크몽 상세페이지를 작성하고 있습니다...';

        try {
            const voice = { ...getActiveVoice(), brandName: author };
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const res = await fetch('/api/config?action=content-factory', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                    action: 'content-factory',
                    mode: 'ebook',
                    topic,
                    niche: _selectedNiche,
                    sourceText: notes,
                    voiceProfile: voice
                })
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.ok || !json.data) {
                csToast(json.error || '전자책 생성에 실패했습니다.');
                if (st) st.textContent = `⚠️ ${json.error || '생성 실패'}`;
                return;
            }
            _lastEbook = { ...json.data, author: json.data.author || author };
            const isFb = Boolean(json.fallback);
            renderEbookResult(_lastEbook, {
                fallback: isFb,
                fallbackNotice: json.fallbackNotice,
                fallbackReason: json.fallbackReason,
                qualityReport: json.qualityReport
            });
            if (st) {
                const activeModelLabel = json.modelLabel || json.model || 'Gemini';
                const modelMetaNote = json.fallbackFrom
                    ? `${activeModelLabel} (${json.fallbackFrom} ${json.primaryAttempts || 3}회 시도 후 자동 전환)`
                    : activeModelLabel;
                st.innerHTML = isFb
                    ? `<span class="text-amber-700 font-extrabold">⚠️ AI 일시 폴백(${esc(json.fallbackReason || '지연')}) — 기본 실무 뼈대로 구성됨. 잠시 후 다시 생성해 보세요.</span>`
                    : `✅ 완성 (${esc(modelMetaNote)}) — [🖨️ 출판용 A4 PDF 저장] 버튼으로 바로 PDF 파일을 만드세요!`;
            }
            csToast(isFb ? '⚠️ AI 지연으로 기본 실무 뼈대를 먼저 생성했습니다.' : '📘 PDF 전자책과 크몽 판매 카피가 완성되었습니다!');
        } catch (_) {
            csToast('전자책 생성 중 네트워크 오류가 발생했습니다.');
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    function renderEbookResult(eb, opts = {}) {
        const box = document.getElementById('cs-eb-result');
        if (!box || !eb) return;
        box.classList.remove('hidden');
        const tEl = document.getElementById('cs-eb-res-title');
        const sEl = document.getElementById('cs-eb-res-sub');
        if (tEl) tEl.textContent = eb.title || '실무 가이드북';
        if (sEl) sEl.textContent = `${eb.subtitle || ''} · 저자: ${eb.author || ''} · ${eb.priceGuide || ''}`;
        renderQualityAndFallbackBanners('eb', opts);

        const chEl = document.getElementById('cs-eb-chapters-preview');
        const chapters = Array.isArray(eb.chapters) ? eb.chapters : [];
        if (chEl) {
            chEl.innerHTML = chapters.map(ch => `
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs font-black text-indigo-900">Chapter ${esc(ch.number)}. ${esc(ch.title)}</div>
                    <div class="text-[11px] text-slate-600 mt-0.5">${esc(ch.lead || '')}</div>
                    ${Array.isArray(ch.sections) ? `<div class="mt-1.5 flex flex-wrap gap-1">${ch.sections.map(s => `<span class="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-bold text-slate-700">${esc(s.heading)}</span>`).join('')}</div>` : ''}
                </div>
            `).join('');
        }

        const km = eb.kmongSalesCopy || {};
        const kmText = [
            `[판매 제목]\n${km.hookTitle || eb.title || ''}`,
            km.targetPoints && km.targetPoints.length ? `\n[이런 분께 꼭 필요합니다]\n${km.targetPoints.map(p => '✔ ' + p).join('\n')}` : '',
            km.description ? `\n[상세 설명]\n${km.description}` : '',
            eb.tableOfContents && eb.tableOfContents.length ? `\n[목차 안내]\n${eb.tableOfContents.join('\n')}` : '',
            eb.priceGuide ? `\n[권장 가격]\n${eb.priceGuide}` : ''
        ].filter(Boolean).join('\n');
        const kmEl = document.getElementById('cs-eb-kmong');
        if (kmEl) kmEl.value = kmText;

        const promos = Array.isArray(eb.threadsPromos) ? eb.threadsPromos : [];
        const prEl = document.getElementById('cs-eb-threads');
        if (prEl) prEl.value = promos.map((p, i) => `[홍보 스레드 ${i + 1}]\n${p}`).join('\n\n---\n\n');
    }

    window.csCopyEbookMarkdown = function () {
        if (!_lastEbook) return csToast('먼저 전자책을 생성해 주세요.');
        const eb = _lastEbook;
        const lines = [`# ${eb.title}`, `> ${eb.subtitle || ''}`, `저자: ${eb.author || ''}`, ''];
        (eb.chapters || []).forEach(ch => {
            lines.push(`## Chapter ${ch.number}. ${ch.title}`, ch.lead || '', '');
            (ch.sections || []).forEach(sec => {
                lines.push(`### ${sec.heading}`, sec.body || '');
                if (Array.isArray(sec.checklist) && sec.checklist.length) {
                    sec.checklist.forEach(c => lines.push(`- [ ] ${c}`));
                }
                lines.push('');
            });
            if (ch.tipBox) lines.push(`> 실무 팁: ${ch.tipBox}`, '');
        });
        if (Array.isArray(eb.finalChecklist) && eb.finalChecklist.length) {
            lines.push('## 최종 점검 체크리스트');
            eb.finalChecklist.forEach(c => lines.push(`- [ ] ${c}`));
        }
        csCopy(lines.join('\n'), '✅ 전자책 전체 마크다운을 복사했습니다.');
    };

    window.csOpenPrintableEbookPdf = function () {
        if (!_lastEbook) return csToast('먼저 전자책을 생성해 주세요.');
        const eb = _lastEbook;
        const chapters = Array.isArray(eb.chapters) ? eb.chapters : [];
        const toc = Array.isArray(eb.tableOfContents) ? eb.tableOfContents : chapters.map(c => `${c.number}장. ${c.title}`);
        const finalCk = Array.isArray(eb.finalChecklist) ? eb.finalChecklist : [];
        const faqs = Array.isArray(eb.faq) ? eb.faq : [];

        const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8" />
<title>${esc(eb.title || '실무 전자책')}</title>
<style>
  @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/static/pretendard.css');
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body { font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, sans-serif; color: #0f172a; line-height: 1.72; margin: 0; background: #fff; }
  .toolbar { position: sticky; top: 0; background: #0B2545; color: #fff; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; z-index: 10; }
  .toolbar button { background: #f59e0b; color: #111827; border: none; padding: 9px 18px; border-radius: 8px; font-weight: 800; cursor: pointer; font-size: 14px; }
  .page { max-width: 780px; margin: 0 auto; padding: 36px 28px; }
  .cover { min-height: 92vh; background: linear-gradient(155deg, #0B2545 0%, #003891 65%, #1e3a8a 100%); color: #fff; padding: 72px 54px; display: flex; flex-direction: column; justify-content: space-between; page-break-after: always; }
  .cover-badge { display: inline-block; border: 1px solid rgba(255,255,255,.35); padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; color: #fde68a; letter-spacing: 0.04em; }
  .cover h1 { font-size: 36px; line-height: 1.3; margin: 24px 0 16px; font-weight: 900; word-break: keep-all; }
  .cover .sub { font-size: 17px; color: #dbeafe; line-height: 1.6; max-width: 580px; }
  .cover-foot { border-top: 1px solid rgba(255,255,255,.25); padding-top: 20px; display: flex; justify-content: space-between; font-size: 14px; color: #e2e8f0; }
  .toc { page-break-after: always; }
  .toc h2 { font-size: 24px; border-bottom: 3px solid #003891; padding-bottom: 8px; margin-bottom: 20px; }
  .toc li { padding: 10px 4px; border-bottom: 1px dashed #cbd5e1; font-size: 15px; font-weight: 700; list-style: none; }
  .chapter { page-break-before: always; }
  .ch-num { color: #003891; font-weight: 900; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; }
  .ch-title { font-size: 24px; font-weight: 900; margin: 4px 0 10px; color: #0B2545; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; }
  .ch-lead { background: #f8fafc; border-left: 4px solid #003891; padding: 12px 16px; font-size: 14px; color: #334155; margin-bottom: 20px; }
  .sec h3 { font-size: 17px; font-weight: 800; color: #1e293b; margin: 22px 0 8px; }
  .sec p { font-size: 14px; color: #1e293b; margin: 0 0 10px; white-space: pre-line; }
  .ck { background: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 12px 16px; margin: 12px 0; }
  .ck li { list-style: none; font-size: 13px; margin: 5px 0; }
  .tip { background: #fffbeb; border: 1px solid #fde68a; border-left: 4px solid #d97706; border-radius: 8px; padding: 12px 16px; margin-top: 18px; font-size: 13.5px; color: #78350f; }
  .faq-item { margin-bottom: 14px; padding: 12px 16px; border: 1px solid #e2e8f0; border-radius: 10px; }
  .faq-q { font-weight: 800; color: #003891; font-size: 14px; margin-bottom: 4px; }
  .faq-a { font-size: 13.5px; color: #334155; }
  @media print { .toolbar { display: none !important; } .page { padding: 0; max-width: none; } }
</style>
</head>
<body>
<div class="toolbar">
  <span>📘 PDF 전자책 미리보기 — 인쇄 창에서 <strong>[PDF로 저장]</strong>을 선택하세요.</span>
  <button onclick="window.print()">🖨️ PDF 저장 / 인쇄하기</button>
</div>
<div class="cover">
  <div>
    <span class="cover-badge">PRACTICAL FIELD GUIDEBOOK</span>
    <h1>${esc(eb.title || '')}</h1>
    <p class="sub">${esc(eb.subtitle || '')}</p>
    ${eb.targetReader ? `<p style="margin-top:24px;font-size:14px;color:#fef3c7;">추천 독자: ${esc(eb.targetReader)}</p>` : ''}
  </div>
  <div class="cover-foot">
    <div><strong>저자</strong> · ${esc(eb.author || '')}</div>
    <div>${new Date().toLocaleDateString('ko-KR', { year: 'numeric', month: 'long' })} 발행</div>
  </div>
</div>
<div class="page toc">
  <h2>목차 (Table of Contents)</h2>
  <ul style="padding:0;margin:0;">${toc.map(item => `<li>${esc(item)}</li>`).join('')}</ul>
</div>
${chapters.map(ch => `
<div class="page chapter">
  <div class="ch-num">Chapter ${esc(ch.number)}</div>
  <h2 class="ch-title">${esc(ch.title)}</h2>
  ${ch.lead ? `<div class="ch-lead">${esc(ch.lead)}</div>` : ''}
  ${(ch.sections || []).map(sec => `
    <div class="sec">
      <h3>${esc(sec.heading)}</h3>
      <p>${esc(sec.body)}</p>
      ${Array.isArray(sec.checklist) && sec.checklist.length ? `<ul class="ck">${sec.checklist.map(c => `<li>☐ ${esc(c)}</li>`).join('')}</ul>` : ''}
    </div>
  `).join('')}
  ${ch.tipBox ? `<div class="tip"><strong>💡 현장 실무 팁</strong><br>${esc(ch.tipBox)}</div>` : ''}
</div>`).join('')}
<div class="page chapter">
  <div class="ch-num">Appendix</div>
  <h2 class="ch-title">실전 최종 점검 체크리스트 &amp; FAQ</h2>
  ${finalCk.length ? `<ul class="ck">${finalCk.map(c => `<li>☐ ${esc(c)}</li>`).join('')}</ul>` : ''}
  <h3 style="margin-top:26px;font-size:18px;font-weight:900;">자주 묻는 질문 (FAQ)</h3>
  ${faqs.map(f => `<div class="faq-item"><div class="faq-q">Q. ${esc(f.q)}</div><div class="faq-a">A. ${esc(f.a)}</div></div>`).join('')}
  <div style="margin-top:32px;padding-top:16px;border-top:2px solid #0B2545;font-size:12.5px;color:#475569;">
    <strong>${esc(eb.author || '')}</strong> · 본 자료는 실무 참고용 가이드이며, 개별 계약·세무·지원금 신청 시 관할 기관의 최신 기준을 반드시 확인하시기 바랍니다.
  </div>
</div>
</body>
</html>`;
        const w = window.open('', '_blank');
        if (!w) {
            csToast('팝업이 차단되었습니다. 브라우저 팝업 허용 후 다시 눌러주세요.');
            return;
        }
        w.document.open();
        w.document.write(html);
        w.document.close();
    };

    // ------------------------------------------------------------------------
    // MORNING 7 AM GITHUB ACTIONS DRAFT INBOX
    // ------------------------------------------------------------------------
    async function fetchDailyMorningDraft() {
        const urls = [
            `https://raw.githubusercontent.com/cym10003-cyber/landing-page/main/data/daily-content-draft.json?t=${Date.now()}`,
            `/data/daily-content-draft.json?t=${Date.now()}`
        ];
        for (const u of urls) {
            try {
                const r = await fetch(u, { cache: 'no-store' });
                if (!r.ok) continue;
                const json = await r.json();
                if (json && (json.realestate || json.sidehustle)) {
                    _dailyDraftCache = json;
                    renderMorningDraftBanner(json);
                    return;
                }
            } catch (_) {}
        }
        const detail = document.getElementById('cs-morning-detail-box');
        if (detail) {
            detail.innerHTML = '<div class="font-bold">아직 첫 아침 7시 배달 전입니다. 위 [⚙️ GitHub Actions 수동 실행]을 누르시면 지금 바로 첫 원고가 생성됩니다.</div>';
        }
    }

    function renderMorningDraftBanner(draft) {
        const banner = document.getElementById('cs-morning-banner');
        const titleEl = document.getElementById('cs-morning-title');
        const descEl = document.getElementById('cs-morning-desc');
        const detail = document.getElementById('cs-morning-detail-box');

        const dateLabel = draft.dateKst || draft.generatedAt || '';
        const reTopic = draft.realestate && draft.realestate.topic ? draft.realestate.topic : '부동산 본업 원고';
        const shTopic = draft.sidehustle && draft.sidehustle.topic ? draft.sidehustle.topic : '투잡 수익형 원고';
        const reScore = draft.realestate && draft.realestate.qualityAudit ? draft.realestate.qualityAudit.originalityScore : null;
        const shScore = draft.sidehustle && draft.sidehustle.qualityAudit ? draft.sidehustle.qualityAudit.originalityScore : null;

        if (banner) banner.classList.remove('hidden');
        if (titleEl) {
            titleEl.textContent = `🌅 아침 7시 무인 배달 도착 (${dateLabel})${reScore !== null ? ` · 🛡️ 저작권 안전 ${reScore}점` : ''}`;
        }
        if (descEl) descEl.textContent = `🏠 본업: ${reTopic}  |  💰 투잡: ${shTopic}`;
        if (detail) {
            detail.innerHTML = `
                <div class="font-black text-emerald-800">✅ 최근 자동 실행: ${esc(draft.generatedAt || dateLabel)} (${esc(draft.engine || 'GitHub Actions')})</div>
                ${draft.copyrightPolicy ? `<div class="text-[11px] font-bold text-emerald-900">🛡️ ${esc(draft.copyrightPolicy)}</div>` : ''}
                <div>• 🏠 부동산 본업: ${esc(reTopic)}${reScore !== null ? ` (${reScore}점)` : ''}</div>
                <div>• 💰 투잡 수익형: ${esc(shTopic)}${shScore !== null ? ` (${shScore}점)` : ''}</div>
                ${draft.threadsPublished ? `<div class="text-emerald-700 font-bold">🧵 스레드 자동 발행 완료</div>` : ''}
            `;
        }
    }

    window.csRefreshMorningDraft = async function () {
        await fetchDailyMorningDraft();
        csToast('🔄 최신 아침 7시 배달함을 새로고침했습니다.');
    };

    window.csLoadMorningDraft = function (track) {
        if (!_dailyDraftCache || !_dailyDraftCache[track]) {
            csToast('불러올 아침 배달 원고가 없습니다.');
            return;
        }
        const pack = _dailyDraftCache[track];
        const topicEl = document.getElementById('cs-topic-input');
        const textEl = document.getElementById('cs-source-text');
        if (topicEl && pack.topic) topicEl.value = pack.topic;
        if (textEl && pack.osmu && pack.osmu.factSheet) {
            const fs = pack.osmu.factSheet;
            const summaryLines = [
                fs.summary || '',
                ...(Array.isArray(fs.keyFacts) ? fs.keyFacts.map(x => `• ${x}`) : []),
                ...(Array.isArray(fs.checklists) ? ['[실무 체크리스트]', ...fs.checklists.map(x => `- ${x}`)] : [])
            ].filter(Boolean).join('\n');
            textEl.value = summaryLines;
        }
        if (pack.osmu) {
            _lastOsmu = pack.osmu;
            renderOsmuOutput(pack.osmu, {
                meta: `🌅 아침 7시 자체 실데이터 원고 (${_dailyDraftCache.generatedAt || ''}) · ${track === 'realestate' ? '부동산 본업' : '투잡 수익형'}`,
                fallback: false,
                qualityReport: pack.qualityAudit || { copyrightSafe: true, originalityScore: 100, warnings: [] }
            });
            const catSel = document.getElementById('cs-publish-category');
            if (catSel) catSel.value = inferSiteNewsCategory(pack.topic, pack.niche || track);
            csToast(`📥 아침 7시 [${track === 'realestate' ? '부동산 본업' : '투잡 수익형'}] 실데이터 4채널 원고를 불러왔습니다.`);
        }
    };

    window.csExpandMorningDraftWithAi = async function (track) {
        if (!_dailyDraftCache || !_dailyDraftCache[track]) {
            csToast('확장할 아침 배달 원고가 없습니다. 먼저 배달함을 새로고침해 주세요.');
            return;
        }
        const pack = _dailyDraftCache[track];
        window.csLoadMorningDraft(track);
        _selectedNiche = pack.niche || (track === 'realestate' ? 'realestate' : 'grant');
        const urlEl = document.getElementById('cs-source-url');
        if (urlEl) urlEl.value = '';
        const textEl = document.getElementById('cs-source-text');
        if (textEl && pack.osmu) {
            const nbBody = pack.osmu.naverBlog && pack.osmu.naverBlog.body ? pack.osmu.naverBlog.body.slice(0, 1800) : '';
            const fs = pack.osmu.factSheet || {};
            textEl.value = [
                `[최가네부동산 자체 실데이터 원고 기반 AI 심화 확장 요청]`,
                fs.dataSource ? `출처: ${fs.dataSource}` : '',
                ...(Array.isArray(fs.keyFacts) ? fs.keyFacts.map(x => `• ${x}`) : []),
                nbBody ? `\n[기본 집계 초안]\n${nbBody}` : ''
            ].filter(Boolean).join('\n');
        }
        csToast('✨ 아침 7시 실데이터를 바탕으로 Vercel Gemini AI 심화 확장을 시작합니다...');
        await window.csGenerateOsmuPack();
    };

    // ------------------------------------------------------------------------
    // 1-CLICK WEBSITE PUBLISH (홈페이지 부동산 소식 발행 + IndexNow 자동 색인)
    // ------------------------------------------------------------------------
    function inferSiteNewsCategory(topic, niche) {
        const t = String(topic || '');
        const n = String(niche || '');
        if (/수성구|범어|만촌|수성동|두산동|황금동|지산동|시지/.test(t)) return '수성구 소식';
        if (n === 'grant' || n === 'tax' || /정책|지원금|대출|세금|절세|보조금|규제|법령/.test(t)) return '정부 정책';
        if (n === 'realestate' || /상가|사무실|빌딩|임대|매매|권리금|상권|창업|시세/.test(t)) return '상업용 매물 가이드';
        if (/상식|체크리스트|주의사항|가이드|비교/.test(t)) return '부동산 상식';
        return '부동산 뉴스';
    }

    function pickRepresentativeCoverImage(textBody, postsList) {
        const fallbackCover = 'https://www.choi114.com/og_home.jpg';
        if (!Array.isArray(postsList) || postsList.length === 0) return fallbackCover;
        const text = String(textBody || '');
        const candidateIds = [];
        const candidateNos = [];
        const idRe = /news-detail\?id=(\d+)/g;
        let m;
        while ((m = idRe.exec(text)) !== null) candidateIds.push(m[1]);
        const noRe = /(?:#|매물번호\s*#?)(\d{3,5})/g;
        while ((m = noRe.exec(text)) !== null) candidateNos.push(m[1]);

        const extractFirstCleanPhoto = (post) => {
            if (!post) return '';
            const c = String(post.content || '');
            const mdImg = c.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/);
            if (mdImg && mdImg[1]) return mdImg[1];
            const htmlImg = c.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
            if (htmlImg && htmlImg[1]) return htmlImg[1];
            if (post.image && /^https?:\/\//i.test(post.image)) return post.image;
            return '';
        };

        for (const id of candidateIds) {
            const p = postsList.find(x => String(x.id) === String(id));
            const u = extractFirstCleanPhoto(p);
            if (u) return u;
        }
        for (const no of candidateNos) {
            const p = postsList.find(x => {
                if (typeof window.getPropertyDisplayNumber === 'function') {
                    try { if (String(window.getPropertyDisplayNumber(x)) === String(no)) return true; } catch (_) {}
                }
                return new RegExp(`매물\\s*번호\\s*[:：]?\\s*${no}(?!\\d)`).test(`${x.title || ''} ${x.content || ''}`);
            });
            const u = extractFirstCleanPhoto(p);
            if (u) return u;
        }
        return fallbackCover;
    }

    function buildSitePostMarkdown({ title, rawMarkdown, fallbackBody, factSheet, coverUrl, tags }) {
        let body = String(rawMarkdown || '').trim();
        if (body) {
            body = body
                .replace(/<!--\s*ADSENSE_SLOT\s*-->/gi, '')
                .replace(/\n{3,}/g, '\n\n')
                .trim();
        } else {
            body = String(fallbackBody || '').trim();
        }

        const safeTitleForAlt = String(title || '최가네부동산 리포트').replace(/[\[\]()]/g, '').trim();
        const coverLine = coverUrl && !body.includes(coverUrl)
            ? `![${safeTitleForAlt}](${coverUrl})\n\n`
            : '';

        const cautionBlock = (factSheet && factSheet.caution && !body.includes(factSheet.caution.slice(0, 18)))
            ? `\n\n> **안내**: ${String(factSheet.caution).trim()}`
            : '';

        const tagStr = Array.isArray(tags) && tags.length > 0
            ? `\n\n${tags.map(t => (String(t).startsWith('#') ? t : `#${String(t).replace(/^#+/, '')}`)).join(' ')}`
            : '';

        const hasLegalFooter = /제27260-2024-00085호/.test(body) && /수성동1가\s*72-3/.test(body);
        const legalFooter = hasLegalFooter ? '' : [
            '',
            '---',
            '### 🏢 상담 및 개업공인중개사 안내',
            '- **중개사무소 명칭**: 최가네부동산공인중개사사무소',
            '- **대표자**: 최이명 (대표 공인중개사)',
            '- **소재지**: 대구광역시 수성구 수성동1가 72-3',
            '- **연락처**: 010-3548-4000 / 053-768-4000',
            '- **등록번호**: 제27260-2024-00085호 (매수신청대리인 등록 제12-25-18호)',
            '- **실매물 지도**: [www.choi114.com/map](https://www.choi114.com/map)'
        ].join('\n');

        return `${coverLine}${body}${cautionBlock}${tagStr}${legalFooter}`.trim();
    }

    function renderPublishResultBar(post, category, isUpdate) {
        const bar = document.getElementById('cs-publish-result-bar');
        const banner = document.getElementById('cs-morning-banner');
        if (banner) banner.classList.remove('hidden');
        if (!bar || !post) return;
        const postUrl = `/news-detail?id=${encodeURIComponent(String(post.id))}`;
        const listUrl = `/property-news?category=${encodeURIComponent(String(category || '상업용 매물 가이드'))}`;
        bar.innerHTML = `
            <span class="min-w-0 break-words">✅ <strong>${esc(category)}</strong>에 ${isUpdate ? '업데이트' : '신규 발행'} 완료 · 📡 네이버·Bing(IndexNow) 색인 자동 요청됨!</span>
            <span class="flex flex-wrap gap-1.5 shrink-0">
                <a href="${esc(postUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black no-underline">📄 발행 글 보기 ↗</a>
                <a href="${esc(listUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 text-[11px] font-extrabold no-underline">📰 부동산 소식 목록 ↗</a>
            </span>
        `;
        bar.classList.remove('hidden');
    }

    async function publishArticleToWebsite({ title, category, rawMarkdown, fallbackBody, factSheet, tags, triggerBtn }) {
        if (typeof window.savePost !== 'function') {
            csToast('⚠️ 게시글 저장 모듈(db.js)을 찾을 수 없습니다. 페이지를 새로고침해 주세요.');
            return null;
        }
        const cleanTitle = String(title || '').trim();
        if (!cleanTitle) {
            csToast('⚠️ 발행할 글 제목이 비어 있습니다.');
            return null;
        }
        const safeCategory = String(category || '상업용 매물 가이드').trim();

        const origLabel = triggerBtn ? triggerBtn.innerHTML : '';
        if (triggerBtn) {
            triggerBtn.disabled = true;
            triggerBtn.innerHTML = '⏳ 발행 · 색인 요청 중...';
        }

        try {
            let existingPosts = [];
            try {
                if (typeof window.getPosts === 'function') {
                    const loaded = await window.getPosts();
                    if (Array.isArray(loaded)) existingPosts = loaded;
                }
            } catch (_) {}

            const normTitle = cleanTitle.replace(/\s+/g, '').toLowerCase();
            const existing = existingPosts.find(p =>
                p && p.category !== '매물리스트' && String(p.title || '').replace(/\s+/g, '').toLowerCase() === normTitle
            );
            let targetId = '';
            if (existing) {
                const okUpdate = window.confirm(`이미 같은 제목의 글이 홈페이지 [${existing.category || '부동산 소식'}]에 등록되어 있습니다.\n기존 글을 최신 내용으로 업데이트할까요?`);
                if (!okUpdate) return null;
                targetId = String(existing.id);
            } else {
                const okCreate = window.confirm(`아래 글을 홈페이지 [${safeCategory}] 게시판에 공개 발행하고 IndexNow 검색 색인을 요청할까요?\n\n제목: ${cleanTitle}`);
                if (!okCreate) return null;
            }

            const coverUrl = pickRepresentativeCoverImage(`${rawMarkdown || ''}\n${fallbackBody || ''}`, existingPosts);
            const markdownContent = buildSitePostMarkdown({
                title: cleanTitle,
                rawMarkdown,
                fallbackBody,
                factSheet,
                coverUrl,
                tags
            });

            const saved = await window.savePost({
                id: targetId || undefined,
                title: cleanTitle,
                category: safeCategory,
                content: markdownContent,
                address: '대구광역시 수성구 수성동1가 72-3',
                coordinates: [35.8581, 128.6172],
                isPrivate: false
            });

            let savedPost = (saved && saved.id) ? saved : null;
            if (!savedPost) {
                try {
                    const latestRaw = localStorage.getItem('latest_saved_post');
                    if (latestRaw) savedPost = JSON.parse(latestRaw);
                } catch (_) {}
            }
            if (savedPost && savedPost.id) {
                renderPublishResultBar(savedPost, safeCategory, Boolean(targetId));
            }
            if (typeof window.loadDashboardList === 'function') {
                try { window.loadDashboardList(); } catch (_) {}
            }
            csToast(`🚀 홈페이지 [${safeCategory}] ${targetId ? '업데이트' : '발행'} + IndexNow 색인 요청 완료!`);
            return savedPost;
        } catch (err) {
            console.error('[content-studio] publish to website failed:', err);
            csToast(`❌ 홈페이지 발행 실패: ${(err && err.message) || 'GitHub 동기화 설정을 확인해 주세요.'}`);
            return null;
        } finally {
            if (triggerBtn) {
                triggerBtn.disabled = false;
                triggerBtn.innerHTML = origLabel;
            }
        }
    }

    window.csPublishMorningDraftToSite = async function (track = 'realestate') {
        if (!_dailyDraftCache || !_dailyDraftCache[track]) {
            await fetchDailyMorningDraft();
        }
        if (!_dailyDraftCache || !_dailyDraftCache[track]) {
            csToast('발행할 아침 7시 배달 원고가 없습니다. 먼저 배달함을 새로고침해 주세요.');
            return;
        }
        const pack = _dailyDraftCache[track];
        const osmu = pack.osmu || {};
        const ti = osmu.tistoryAdsense || {};
        const nb = osmu.naverBlog || {};
        const title = String(ti.title || nb.title || pack.topic || '').trim();
        const category = inferSiteNewsCategory(title, pack.niche || track);
        const btn = document.getElementById('cs-publish-morning-btn');
        await publishArticleToWebsite({
            title,
            category,
            rawMarkdown: ti.bodyMarkdown || '',
            fallbackBody: nb.body || '',
            factSheet: osmu.factSheet || null,
            tags: ti.tags || nb.tags || [],
            triggerBtn: btn
        });
    };

    window.csPublishCurrentOsmuToSite = async function () {
        const tiTitleEl = document.getElementById('cs-tistory-title');
        const tiMdEl = document.getElementById('cs-tistory-md');
        const nbTitleEl = document.getElementById('cs-naver-title');
        const nbBodyEl = document.getElementById('cs-naver-body');
        const nbTagsEl = document.getElementById('cs-naver-tags');
        const catSel = document.getElementById('cs-publish-category');
        const topicEl = document.getElementById('cs-topic-input');

        const title = String(
            (tiTitleEl && tiTitleEl.value.trim()) ||
            (nbTitleEl && nbTitleEl.value.trim()) ||
            (topicEl && topicEl.value.trim()) ||
            ''
        ).trim();
        const rawMarkdown = String((tiMdEl && tiMdEl.value) || '').trim();
        const fallbackBody = String((nbBodyEl && nbBodyEl.value) || '').trim();
        if (!title || (!rawMarkdown && !fallbackBody)) {
            csToast('⚠️ 먼저 4채널 원고를 생성하거나 아침 7시 원고를 열어주세요.');
            return;
        }
        const tags = String((nbTagsEl && nbTagsEl.value) || '')
            .split(/[\s,]+/)
            .map(s => s.trim())
            .filter(Boolean);
        const category = (catSel && catSel.value) || inferSiteNewsCategory(title, _selectedNiche);
        const btn = document.getElementById('cs-publish-current-btn');

        await publishArticleToWebsite({
            title,
            category,
            rawMarkdown,
            fallbackBody,
            factSheet: (_lastOsmu && _lastOsmu.factSheet) || null,
            tags,
            triggerBtn: btn
        });
    };
})();
