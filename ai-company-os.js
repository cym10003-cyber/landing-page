/**
 * 최가네부동산 1인 AI 회사 OS (ai-company-os.js · OPCT OS 컨셉 0원 완전 구현)
 * 1) 🤖 AI 직원팀 1클릭 파이프라인: 연돌이(리서치·법정18종) → 쓰쟁이(5채널 원고) ∥ 이미자(카드8장·릴스6컷·보관함 자동저장) → 대표님 결재함
 * 2) ⏰ 24시간 무인 업무 시간표 관제판: GitHub Actions 5종 + Vercel Cron 실시간 상태·즉시 실행·결과 열람
 * 3) 🧠 최가네 회사 지식창고(Knowledge): 개업공인중개사 5요소·실적·말투·금지어·상권 메모 중앙 저장 및 전체 모듈 공유
 */
(function () {
    'use strict';

    const CK_LOCAL_KEY = 'choi_company_knowledge_v1';
    const CK_GH_PATH = 'data/company-knowledge.json';
    const TEAM_HISTORY_KEY = 'choi_ai_company_runs_v1';

    const DEFAULT_COMPANY_KNOWLEDGE = {
        version: 1,
        updatedAt: 0,
        officeName: '최가네부동산공인중개사사무소',
        shortOffice: '최가네부동산',
        repName: '최이명',
        address: '대구광역시 수성구 수성동1가 72-3',
        phone: '010-3548-4000',
        tel: '053-768-4000',
        email: 'cym10003@gmail.com',
        regNo: '제27260-2024-00085호',
        auctionReg: '제12-25-21호',
        website: 'www.choi114.com',
        blogName: '최가네부동산로그',
        instaHandle: '@choigane_realty',
        tagline: '대구 전 지역 상가·사무실·사옥·병의원·대형법인 중개 전문',
        achievements: [
            '대구지방고용노동청 중개 실적 보유',
            '대형 법인 사옥·오피스·프랜차이즈 다수 중개',
            '병의원·한의원·대형 학원 특화 컨설팅',
            '대구·경산 277+건 100% 자체 실매물 DB 실시간 운영'
        ],
        toneRules: '결론과 핵심 숫자(보증금·월세·전용㎡/평·주차·렌트프리)를 첫 문단에 먼저 제시합니다. 과장된 광고성 미사여구를 빼고, 현장을 직접 본 개업공인중개사의 담백하고 신뢰감 있는 말투를 유지합니다.',
        bannedWords: [
            '엄선한', '살펴보겠습니다', '압도적', '완벽한', '파괴적인',
            '100% 보장', '무조건 수익', '시세차익 확정', '최저가 보장', '0순위 강력 추천'
        ],
        districtNotes: [
            '수성구(범어·만촌·두산·황금·시지): 학원·병의원·법인 오피스 수요 강세, 주차·승강기 핵심',
            '중구(동성로·삼덕·반월당): 유동인구·1층 상가·신축 오피스, 권리금·원상복구 특약 중요',
            '동구(동대구역·신천): KTX 광역 접근성, 본사·지사 법인 사무실 선호',
            '달서구·서구·경산: 가성비 대형 평수·자주식 주차 강점, 제조·물류·대형 매장 적합'
        ].join('\n')
    };

    const ROUTINE_CATALOG = [
        {
            id: 'refresh-gemini',
            workflow: 'refresh-gemini-model.yml',
            timeKst: '03:41',
            cadence: '매일 새벽',
            agent: '시스템 관리팀',
            icon: '🧠',
            title: 'AI 엔진 최신 모델 자동 갱신',
            desc: 'Google Gemini 최신 안정·고성능 무료 티어 모델을 자동 점검하고 config/gemini-models.json을 최신화합니다.',
            hasVercelCron: false,
            resultAction: 'gh_actions'
        },
        {
            id: 'daily-factory',
            workflow: 'daily-content-factory.yml',
            timeKst: '07:00',
            cadence: '평일 (월~금)',
            agent: '연돌이 · 쓰쟁이 · 이미자',
            icon: '🌅',
            title: '아침 7시 무인 콘텐츠·카드·릴스 공장',
            desc: '자체 실매물 DB 분석 → 블로그·스레드·카톡 원고 + 카드뉴스·9:16 릴스 보관함 자동 배달 + Resend 이메일 발송 (04:17 / 06:23 / Vercel Cron 이중 보장)',
            hasVercelCron: true,
            resultAction: 'open_medialib'
        },
        {
            id: 'daily-briefing',
            workflow: 'daily-briefing-report.yml',
            timeKst: '08:30',
            cadence: '매일 아침',
            agent: '경영 브리핑팀',
            icon: '📊',
            title: '아침 8시 30분 일일 경영·매물 브리핑',
            desc: '방문자·검색어·인기 매물·비공개/임대조건 점검 리포트를 집계해 이슈 및 Resend 이메일로 자동 보고합니다. (06:13 / 07:37 / Vercel Cron 이중 보장)',
            hasVercelCron: true,
            resultAction: 'open_issues_briefing'
        },
        {
            id: 'seo-audit',
            workflow: 'seo-weekly-audit.yml',
            timeKst: '07:19',
            cadence: '매주 일요일',
            agent: 'SEO 점검팀',
            icon: '🔍',
            title: '주간 SEO·AEO·GEO 자동 건강검진',
            desc: '사이트맵·RSS·구조화 데이터(JSON-LD)·IndexNow 색인 상태를 자동 점검해 주간 보고서를 발행합니다.',
            hasVercelCron: false,
            resultAction: 'open_issues_seo'
        },
        {
            id: 'listing-patrol',
            workflow: 'weekly-listing-patrol.yml',
            timeKst: '07:23',
            cadence: '매주 월요일',
            agent: '표시광고법 감사팀',
            icon: '🚨',
            title: '주간 매물 법정표기·누락 자동 순찰',
            desc: '277+건 공개 매물의 ㎡ 병기·방향 기준점·좌표·사진·중복 매물번호 누락 여부를 자동 순찰합니다.',
            hasVercelCron: false,
            resultAction: 'open_monitor'
        }
    ];

    let _osMounted = false;
    let _osActiveSub = 'team'; // 'team' | 'routines' | 'knowledge'
    let _osKnowledge = loadKnowledgeLocal();
    let _osPosts = [];
    let _osMode = 'listing'; // 'listing' | 'topic'
    let _osSelectedPostId = '';
    let _osRunState = {
        running: false,
        steps: {
            research: { status: 'idle', msg: '대기 중' },
            writer: { status: 'idle', msg: '대기 중' },
            designer: { status: 'idle', msg: '대기 중' }
        },
        result: null,
        activeOutTab: 'blog'
    };
    let _osRoutineRuns = {}; // workflow -> latest run info

    function osEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function osToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
            return;
        }
        let el = document.getElementById('os-toast-fallback');
        if (!el) {
            el = document.createElement('div');
            el.id = 'os-toast-fallback';
            el.className = 'fixed bottom-5 right-5 z-[10050] bg-[#0B2545] text-white text-xs sm:text-sm font-extrabold px-4 py-3 rounded-xl shadow-2xl transition-opacity duration-300';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.style.opacity = '1';
        clearTimeout(el._t);
        el._t = setTimeout(() => { el.style.opacity = '0'; }, 3200);
    }

    function utf8ToBase64(str) {
        const bytes = new TextEncoder().encode(str);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
    }

    function base64ToUtf8(b64) {
        const bin = atob(String(b64 || '').replace(/\s/g, ''));
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        return new TextDecoder('utf-8').decode(bytes);
    }

    // =========================================================================
    // FEATURE 4: COMPANY KNOWLEDGE BASE (지식창고 중앙 관리)
    // =========================================================================
    function normalizeKnowledge(raw) {
        const src = (raw && typeof raw === 'object') ? raw : {};
        const normArr = (v, fallback) => {
            if (Array.isArray(v)) return v.map(x => String(x || '').trim()).filter(Boolean);
            if (typeof v === 'string') return v.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
            return fallback.slice();
        };
        return {
            version: 1,
            updatedAt: Number(src.updatedAt) || 0,
            officeName: String(src.officeName || DEFAULT_COMPANY_KNOWLEDGE.officeName).trim(),
            shortOffice: String(src.shortOffice || DEFAULT_COMPANY_KNOWLEDGE.shortOffice).trim(),
            repName: String(src.repName || DEFAULT_COMPANY_KNOWLEDGE.repName).trim(),
            address: String(src.address || DEFAULT_COMPANY_KNOWLEDGE.address).trim(),
            phone: String(src.phone || DEFAULT_COMPANY_KNOWLEDGE.phone).trim(),
            tel: String(src.tel || DEFAULT_COMPANY_KNOWLEDGE.tel).trim(),
            email: String(src.email || DEFAULT_COMPANY_KNOWLEDGE.email).trim(),
            regNo: String(src.regNo || DEFAULT_COMPANY_KNOWLEDGE.regNo).trim(),
            auctionReg: String(src.auctionReg || DEFAULT_COMPANY_KNOWLEDGE.auctionReg).trim(),
            website: String(src.website || DEFAULT_COMPANY_KNOWLEDGE.website).trim(),
            blogName: String(src.blogName || DEFAULT_COMPANY_KNOWLEDGE.blogName).trim(),
            instaHandle: String(src.instaHandle || DEFAULT_COMPANY_KNOWLEDGE.instaHandle).trim(),
            tagline: String(src.tagline || DEFAULT_COMPANY_KNOWLEDGE.tagline).trim(),
            achievements: normArr(src.achievements, DEFAULT_COMPANY_KNOWLEDGE.achievements),
            toneRules: String(src.toneRules || DEFAULT_COMPANY_KNOWLEDGE.toneRules).trim(),
            bannedWords: normArr(src.bannedWords, DEFAULT_COMPANY_KNOWLEDGE.bannedWords),
            districtNotes: String(src.districtNotes || DEFAULT_COMPANY_KNOWLEDGE.districtNotes).trim()
        };
    }

    function loadKnowledgeLocal() {
        try {
            const raw = localStorage.getItem(CK_LOCAL_KEY);
            if (raw) return normalizeKnowledge(JSON.parse(raw));
        } catch (_) {}
        return normalizeKnowledge(DEFAULT_COMPANY_KNOWLEDGE);
    }

    async function syncKnowledgeFromCloud() {
        let cfg = null;
        try { if (typeof window.loadConfig === 'function') cfg = await window.loadConfig(); } catch (_) {}
        const owner = (cfg && cfg.github_owner) || 'cym10003-cyber';
        const repo = (cfg && cfg.github_repo) || 'landing-page-assets';
        try {
            const headers = { 'Accept': 'application/vnd.github.v3+json' };
            if (cfg && cfg.github_token) headers['Authorization'] = `token ${cfg.github_token}`;
            const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${CK_GH_PATH}?t=${Date.now()}`, { headers, cache: 'no-store' });
            if (res.ok) {
                const json = await res.json();
                if (json && json.content) {
                    const remote = normalizeKnowledge(JSON.parse(base64ToUtf8(json.content)));
                    if (remote.updatedAt >= (_osKnowledge.updatedAt || 0)) {
                        _osKnowledge = remote;
                        try { localStorage.setItem(CK_LOCAL_KEY, JSON.stringify(_osKnowledge)); } catch (_) {}
                    }
                    return _osKnowledge;
                }
            }
        } catch (_) {}
        return _osKnowledge;
    }

    async function saveCompanyKnowledge(nextObj, silent = false) {
        _osKnowledge = normalizeKnowledge(Object.assign({}, _osKnowledge, nextObj, { updatedAt: Date.now() }));
        try { localStorage.setItem(CK_LOCAL_KEY, JSON.stringify(_osKnowledge)); } catch (_) {}

        let synced = false;
        try {
            const cfg = typeof window.loadConfig === 'function' ? await window.loadConfig() : null;
            if (cfg && cfg.github_token && cfg.github_owner && cfg.github_repo) {
                const apiUrl = `https://api.github.com/repos/${cfg.github_owner}/${cfg.github_repo}/contents/${CK_GH_PATH}`;
                for (let attempt = 0; attempt < 2; attempt++) {
                    let sha = null;
                    const gRes = await fetch(`${apiUrl}?t=${Date.now()}`, {
                        headers: { 'Accept': 'application/vnd.github.v3+json', 'Authorization': `token ${cfg.github_token}` },
                        cache: 'no-store'
                    });
                    if (gRes.ok) {
                        const ex = await gRes.json();
                        sha = ex.sha || null;
                    }
                    const body = {
                        message: 'chore(knowledge): update company-knowledge.json [skip ci] [skip vercel]',
                        content: utf8ToBase64(JSON.stringify(_osKnowledge, null, 2) + '\n')
                    };
                    if (sha) body.sha = sha;
                    const pRes = await fetch(apiUrl, {
                        method: 'PUT',
                        headers: {
                            'Accept': 'application/vnd.github.v3+json',
                            'Authorization': `token ${cfg.github_token}`,
                            'Content-Type': 'application/json'
                        },
                        body: JSON.stringify(body)
                    });
                    if (pRes.ok) { synced = true; break; }
                    if (pRes.status !== 409) break;
                }
            }
        } catch (err) {
            console.warn('[ai-company-os] knowledge cloud sync failed (saved locally):', err);
        }
        if (!silent) {
            osToast(synced
                ? '🧠 회사 지식창고 클라우드 저장 완료! (PC·모바일 및 모든 AI 직원팀에 즉시 반영)'
                : '🧠 회사 지식창고 브라우저 저장 완료!');
        }
        return { ok: true, synced, knowledge: _osKnowledge };
    }

    function buildCompanyKnowledgePromptBlock() {
        const k = _osKnowledge || DEFAULT_COMPANY_KNOWLEDGE;
        return [
            `[회사 기본 정보 · 개업공인중개사 5요소]`,
            `- 중개사무소: ${k.officeName} (대표 ${k.repName})`,
            `- 소재지: ${k.address}`,
            `- 연락처: ${k.phone}${k.tel ? ` / ${k.tel}` : ''} | 이메일: ${k.email}`,
            `- 등록번호: ${k.regNo}${k.auctionReg ? ` (매수신청대리인 ${k.auctionReg})` : ''}`,
            `- 채널: ${k.website} | 네이버 블로그: ${k.blogName} | 인스타: ${k.instaHandle}`,
            ``,
            `[핵심 중개 실적 및 강점]`,
            ...(k.achievements || []).map(a => `- ${a}`),
            ``,
            `[대표님 말투 규칙]`,
            k.toneRules,
            ``,
            `[절대 금지어 (AI 상투어 · 과태료 유발 표현)]`,
            (k.bannedWords || []).join(', '),
            ``,
            `[대구·경산 상권 지식 메모]`,
            k.districtNotes
        ].join('\n');
    }

    function applyCompanyBannedWordFilter(text) {
        let out = String(text || '');
        if (window.ChoiCopyWriter && typeof window.ChoiCopyWriter.stripAiTone === 'function') {
            out = window.ChoiCopyWriter.stripAiTone(out);
        }
        const banned = (_osKnowledge && Array.isArray(_osKnowledge.bannedWords)) ? _osKnowledge.bannedWords : [];
        banned.forEach(w => {
            const clean = String(w || '').trim();
            if (!clean || clean.length < 2) return;
            const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            out = out.replace(new RegExp(escaped, 'gi'), '');
        });
        return out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    }

    function buildLegal5FooterMarkdown() {
        const k = _osKnowledge || DEFAULT_COMPANY_KNOWLEDGE;
        return [
            '---',
            '### 🏢 상담 및 개업공인중개사 안내',
            `- **중개사무소 명칭**: ${k.officeName}`,
            `- **대표자**: ${k.repName} (대표 공인중개사)`,
            `- **소재지**: ${k.address}`,
            `- **연락처**: ${k.phone}${k.tel ? ` / ${k.tel}` : ''}`,
            `- **등록번호**: ${k.regNo}${k.auctionReg ? ` (매수신청대리인 ${k.auctionReg})` : ''}`,
            `- **실매물 지도**: [${k.website}](https://${k.website.replace(/^https?:\/\//, '')})`
        ].join('\n');
    }

    // Expose Knowledge API globally so content-studio, osmu-studio, cardnews, reels can read it anytime!
    window.getChoiCompanyKnowledge = function () { return Object.assign({}, _osKnowledge); };
    window.saveChoiCompanyKnowledge = saveCompanyKnowledge;
    window.buildCompanyKnowledgePromptBlock = buildCompanyKnowledgePromptBlock;

    // Sync knowledge in background only after admin login verification
    setTimeout(() => {
        if (typeof window.hasVerifiedAdminSession === 'function' && window.hasVerifiedAdminSession()) {
            syncKnowledgeFromCloud().catch(() => {});
        }
    }, 1200);

    // =========================================================================
    // FEATURE 1: AI EMPLOYEE TEAM 1-CLICK ORCHESTRATOR (연돌이 -> 쓰쟁이 || 이미자)
    // =========================================================================
    function extractPostPhotos(post) {
        if (!post) return [];
        const urls = [];
        const seen = new Set();
        const add = (u) => {
            const s = String(u || '').trim();
            if (!s || seen.has(s) || !/^https?:\/\//i.test(s)) return;
            if (/kakao|naver\.me|youtube|youtu\.be|map\.|blog\.naver/i.test(s) && !/\.(?:jpg|jpeg|png|webp|gif)(?:\?|$)/i.test(s)) return;
            seen.add(s);
            urls.push(s);
        };
        if (post.image) add(post.image);
        const content = String(post.content || '');
        const mdRe = /!\[[^\]]*\]\(([^)\s]+)\)/g;
        let m;
        while ((m = mdRe.exec(content)) !== null) add(m[1]);
        const htmlRe = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((m = htmlRe.exec(content)) !== null) add(m[1]);
        return urls.slice(0, 8);
    }

    function getPropNo(post) {
        if (!post) return '';
        if (typeof window.getPropertyDisplayNumber === 'function') {
            try { return String(window.getPropertyDisplayNumber(post) || ''); } catch (_) {}
        }
        const m = `${post.title || ''} ${post.content || ''}`.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/);
        return (m && m[1]) || String(post.id || '').slice(-4);
    }

    async function ensurePosts() {
        if (_osPosts.length > 0) return _osPosts;
        try {
            if (typeof window.getPosts === 'function') {
                const raw = await window.getPosts();
                if (Array.isArray(raw)) {
                    _osPosts = raw.filter(p => p && !p.isPrivate && (p.category === '매물리스트' || p.category === '매물' || p.address));
                }
            }
        } catch (_) {}
        return _osPosts;
    }

    function setStepStatus(key, status, msg) {
        _osRunState.steps[key] = { status, msg };
        const badge = document.getElementById(`os-step-badge-${key}`);
        const text = document.getElementById(`os-step-msg-${key}`);
        const card = document.getElementById(`os-step-card-${key}`);
        if (badge) {
            badge.textContent = status === 'running' ? '🔄 작업 중' : (status === 'done' ? '✅ 완료' : (status === 'error' ? '⚠️ 점검' : '⏳ 대기'));
            badge.className = 'px-2 py-0.5 rounded-full text-[11px] font-black ' + (
                status === 'running' ? 'bg-amber-200 text-amber-950 animate-pulse' :
                status === 'done' ? 'bg-emerald-100 text-emerald-800' :
                status === 'error' ? 'bg-rose-100 text-rose-700' :
                'bg-slate-200 text-slate-600'
            );
        }
        if (text) text.textContent = msg;
        if (card) {
            card.classList.toggle('border-emerald-400', status === 'done');
            card.classList.toggle('border-amber-400', status === 'running');
            card.classList.toggle('bg-emerald-50/40', status === 'done');
        }
    }

    // AGENT 1: 연돌이 (Research + Statutory 18-item + Local Comps)
    async function runAgentResearch({ mode, post, topic, posts }) {
        setStepStatus('research', 'running', '실매물 18종 법정제원 · 인근 시세 · 상권 데이터를 분석 중...');
        await new Promise(r => setTimeout(r, 180));

        const k = _osKnowledge;
        const cw = window.ChoiCopyWriter || null;

        if (mode === 'listing' && post) {
            const propNo = getPropNo(post);
            const rawBody = String(post.content || '');
            const cleanBody = rawBody.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/<[^>]+>/g, ' ').trim();
            const photos = extractPostPhotos(post);

            // Extract facts via ChoiCopyWriter if available
            let factsObj = null;
            if (cw && typeof cw.mineListingFacts === 'function') {
                try { factsObj = cw.mineListingFacts(post); } catch (_) {}
            }

            // Compute nearby active listing comps in same Gu
            const guMatch = `${post.address || ''} ${post.title || ''}`.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
            const gu = guMatch ? (guMatch[1] === '경산' ? '경산시' : guMatch[1]) : '대구';
            const sameGu = posts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(gu));
            const noPremCount = sameGu.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;

            // Extract key spec lines first so statutory 18-item audit receives normalized specs
            const specLines = [];
            const specRe = /^[✅•\-*]?\s*(소재지|위치|거래\s*형태|매매가|보증금|월세|임대료|관리비|권리금|전용\s*면적|공급\s*면적|연면적|해당\s*층수?|층수|용도|건축물\s*용도|주차|사용승인일|입주\s*가능일|방향|화장실)\s*[:：]\s*(.+)$/gm;
            let sm;
            while ((sm = specRe.exec(cleanBody)) !== null && specLines.length < 16) {
                let val = sm[2].replace(/[*#`]/g, '').trim();
                if (/면적/.test(sm[1]) && cw && typeof cw.autoAppendSqmIfMissing === 'function') {
                    val = cw.autoAppendSqmIfMissing(val);
                }
                if (/방향/.test(sm[1]) && cw && typeof cw.ensureDirectionReference === 'function') {
                    val = cw.ensureDirectionReference(val);
                }
                specLines.push({ key: sm[1].replace(/\s+/g, ''), value: val });
            }

            // Statutory 18-item compliance check (exact ChoiCopyWriter.auditStatutory18 signature)
            const hasSqm = /\d+(?:\.\d+)?\s*(?:㎡|m2|m²)/i.test(cleanBody);
            const hasDirRef = /(?:출입구|주출입구|전면|거실|창문)\s*기준/.test(cleanBody) || /방향\s*[:：][^\n]*기준/.test(cleanBody);
            let statutoryAudit = null;
            if (cw && typeof cw.auditStatutory18 === 'function') {
                try {
                    statutoryAudit = cw.auditStatutory18({
                        specs: specLines,
                        legalText: cleanBody,
                        hasLegalScene: true,
                        broker: {
                            office: k.officeName,
                            rep: k.repName,
                            addr: k.address,
                            reg: k.regNo,
                            phone: k.phone
                        },
                        allText: cleanBody
                    });
                } catch (_) {}
            }
            const missingHints = [];
            if (!hasSqm) missingHints.push('면적 ㎡ 병기 자동 보강');
            if (!hasDirRef) missingHints.push('방향 기준점(주출입구 기준) 자동 보강');
            if (statutoryAudit && Array.isArray(statutoryAudit.missingItems)) {
                statutoryAudit.missingItems.slice(0, 4).forEach(it => missingHints.push(`${it.label || it.id} 확인 권장`));
            }

            const auditBadge = statutoryAudit ? ` · 법정표기 ${statutoryAudit.passedCount}/${statutoryAudit.totalCount}` : '';
            const summary = `[매물 #${propNo}] ${post.address || gu} · 동일 ${gu} 활성 매물 ${sameGu.length}건(무권리 ${noPremCount}건) 비교 · 사진 ${photos.length}장 확보${auditBadge}`;
            setStepStatus('research', 'done', summary);

            return {
                mode: 'listing',
                rawPost: post,
                propNo,
                postId: String(post.id || ''),
                title: String(post.title || '').trim(),
                address: String(post.address || `대구광역시 ${gu}`).trim(),
                coordinates: Array.isArray(post.coordinates) && post.coordinates.length === 2 ? post.coordinates : null,
                gu,
                photos,
                factsObj,
                specLines,
                compStats: { gu, sameGuCount: sameGu.length, noPremCount, totalPublic: posts.length },
                statutoryAudit,
                missingHints,
                rawCleanBody: cleanBody.slice(0, 1800),
                knowledge: k
            };
        }

        // Topic / Market Mode
        const cleanTopic = String(topic || '').trim() || '2026년 대구 수성구·중구 무권리 상가 임대 체크포인트';
        const guMatch = cleanTopic.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
        const targetGu = guMatch ? guMatch[1] : '';
        const pool = targetGu ? posts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(targetGu)) : posts;
        const noPremCnt = pool.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;
        const samplePicks = pool.slice(0, 3);
        const photos = [];
        samplePicks.forEach(p => {
            const imgs = extractPostPhotos(p);
            if (imgs[0] && photos.length < 6) photos.push(imgs[0]);
        });
        if (photos.length === 0) photos.push('https://www.choi114.com/og_home.jpg');

        const summary = `자체 실매물 ${posts.length}건 중 관련 ${pool.length}건 분석 (무권리 ${pool.length ? Math.round((noPremCnt / pool.length) * 100) : 0}%) · 회사 지식창고 연동 완료`;
        setStepStatus('research', 'done', summary);

        return {
            mode: 'topic',
            propNo: '',
            postId: '',
            title: cleanTopic,
            address: targetGu ? `대구광역시 ${targetGu}` : '대구광역시',
            gu: targetGu || '대구 전체',
            photos,
            samplePicks,
            specLines: [],
            compStats: { gu: targetGu || '대구 전체', sameGuCount: pool.length, noPremCount: noPremCnt, totalPublic: posts.length },
            missingHints: [],
            knowledge: k
        };
    }

    // AGENT 2: 쓰쟁이 대리 (Blog + Threads 4-post + Instagram + Kakao + Site Markdown)
    async function runAgentWriter(brief, opts = {}) {
        setStepStatus('writer', 'running', opts.useAi ? 'Gemini AI + 대표님 말투로 5채널 원고 집필 중...' : '대표님 말투·회사 지식 기반으로 5채널 원고 집필 중...');
        await new Promise(r => setTimeout(r, 220));

        const k = brief.knowledge || _osKnowledge;
        const cw = window.ChoiCopyWriter || null;
        const styleId = opts.styleId || 'column';
        const legal5Line = `${k.officeName} | 대표 ${k.repName} | ${k.address} | ${k.phone} | 등록번호 ${k.regNo}`;

        // Local 0-cost writer draft (guaranteed crisp, compliant, zero AI clichés)
        let blogTitle = '';
        let blogBody = '';
        let siteMarkdown = '';
        let threadsPosts = [];
        let instagramCaption = '';
        let kakaoBrief = '';

        if (brief.mode === 'listing') {
            const detailUrl = `https://www.choi114.com/news-detail?id=${brief.postId}`;
            const specsText = brief.specLines.map(s => `• ${s.key}: ${s.value}`).join('\n');
            const specTableRows = brief.specLines.slice(0, 10).map(s => `| ${s.key} | ${s.value.replace(/\|/g, '/')} |`).join('\n');
            const firstLead = (brief.rawCleanBody.split('\n').map(l => l.trim()).filter(l => l.length > 18 && !/^[✅•\-*]/.test(l))[0]) || `${brief.address} 핵심 입지의 실매물입니다.`;

            blogTitle = (cw && typeof cw.composeBlogTitle === 'function' && brief.rawPost)
                ? cw.composeBlogTitle(brief.rawPost, {})
                : `[매물번호 ${brief.propNo}] ${brief.title} — ${brief.gu} 실조건 정리`;

            blogBody = [
                `안녕하세요. ${k.officeName} 대표소장 ${k.repName}입니다.`,
                '',
                `${brief.address} 현장에서 직접 확인한 매물번호 #${brief.propNo} 실조건을 정리해 드립니다.`,
                firstLead,
                '',
                '1. 중개대상물 핵심 제원 (표시·광고법 기준)',
                specsText || '• 상세 제원은 홈페이지 매물 상세 페이지에서 확인 가능합니다.',
                '',
                `2. ${brief.gu} 동일 권역 실매물 비교 기준`,
                `• 현재 ${k.shortOffice}(${k.website})에 공개된 ${brief.gu} 활성 매물은 총 ${brief.compStats.sameGuCount}건이며, 이 중 무권리 매물은 ${brief.compStats.noPremCount}건입니다.`,
                `• 계약 전 건축물대장 용도 일치 여부, 부가세·공용관리비 포함 총 월 고정비, 렌트프리 및 원상복구 특약을 함께 검토하시는 것이 안전합니다.`,
                '',
                '3. 현장 투어 및 비교 브리핑 안내',
                `• ${k.achievements[0] || k.tagline}`,
                `• 실시간 매물 상세 보기: ${detailUrl}`,
                `• 문의: ${k.officeName} 대표 ${k.repName} (${k.phone}${k.tel ? ` / ${k.tel}` : ''})`,
                '',
                '[개업공인중개사 표시사항]',
                legal5Line,
                '',
                `#대구상가임대 #대구사무실임대 #${brief.gu.replace(/\s+/g, '')}상가 #최가네부동산 #매물번호${brief.propNo}`
            ].join('\n');

            siteMarkdown = [
                brief.photos[0] ? `![${brief.title.replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n` : '',
                `## ${blogTitle}`,
                firstLead,
                '',
                '## 1. 핵심 제원 한눈에 보기',
                '| 항목 | 내용 |',
                '| :--- | :--- |',
                specTableRows || `| 매물번호 | #${brief.propNo} |`,
                '',
                `## 2. ${brief.gu} 현장 체크포인트`,
                `- ${brief.gu} 공개 실매물 ${brief.compStats.sameGuCount}건 중 무권리 ${brief.compStats.noPremCount}건과 조건 비교 가능`,
                '- 월세 + 부가세 10% + 공용관리비 합산 실고정비 사전 계산 권장',
                '- 건축물대장 주용도 및 입점 업종 인허가·정화조·주차대수 현장 확인 필수',
                `- [매물번호 #${brief.propNo} 원본 상세 바로가기](${detailUrl})`,
                '',
                buildLegal5FooterMarkdown()
            ].filter(Boolean).join('\n');

            threadsPosts = [
                `[${brief.gu} 실매물 #${brief.propNo}] ${brief.title}\n\n${firstLead.slice(0, 140)}`,
                `핵심 조건만 숫자 먼저 정리합니다.\n${brief.specLines.slice(0, 4).map(s => `• ${s.key}: ${s.value}`).join('\n')}`,
                `같은 ${brief.gu}에 저희가 보유한 공개 매물이 ${brief.compStats.sameGuCount}건 있습니다.\n임대료만 보지 마시고 관리비·주차·렌트프리까지 한 번에 비교해 보세요.`,
                `현장 투어·비교 브리핑이 필요하시면 편하게 연락 주세요.\n상세: ${detailUrl}\n${k.officeName} 대표 ${k.repName} (${k.phone} · ${k.regNo})`
            ].map(p => p.slice(0, 480));

            instagramCaption = (cw && typeof cw.composeInstagramCaption === 'function' && brief.rawPost)
                ? cw.composeInstagramCaption(brief.rawPost, {}, styleId)
                : `${blogTitle}\n\n${specsText}\n\n실매물 지도: ${k.website} (매물번호 #${brief.propNo})\n\n[개업공인중개사]\n${legal5Line}\n\n#대구상가 #대구사무실 #${brief.gu.replace(/\s+/g, '')}상가 #최가네부동산 #매물번호${brief.propNo}`;

            kakaoBrief = `[매물 #${brief.propNo} 현장 브리핑]\n• ${brief.title}\n${brief.specLines.slice(0, 4).map(s => `• ${s.key}: ${s.value}`).join('\n')}\n• 상세보기: ${detailUrl}\n문의: ${k.shortOffice} ${k.repName} 소장 (${k.phone})`;
        } else {
            const picks = (brief.samplePicks || []).map((p, i) => {
                const no = getPropNo(p);
                return `${i + 1}. [매물번호 #${no}] ${p.title} (${p.address || brief.gu}) — https://www.choi114.com/news-detail?id=${p.id}`;
            });
            blogTitle = `${brief.title} — 대구 실매물 ${brief.compStats.sameGuCount}건 기준 현장 정리`;
            blogBody = [
                `안녕하세요. ${k.officeName} 대표소장 ${k.repName}입니다.`,
                '',
                `오늘은 "${brief.title}" 주제로 ${k.shortOffice}(${k.website})에 등록된 공개 실매물 ${brief.compStats.totalPublic}건(관련 ${brief.compStats.sameGuCount}건) 데이터를 기준으로 핵심만 정리해 드립니다.`,
                '',
                '1. 대구 현장 데이터 핵심 요약',
                `• 분석 대상: ${brief.gu} 공개 실매물 ${brief.compStats.sameGuCount}건 (무권리 ${brief.compStats.noPremCount}건)`,
                `• 핵심 강점: ${k.achievements.slice(0, 2).join(' · ')}`,
                '',
                '2. 비교해 볼 만한 대표 실매물',
                ...(picks.length ? picks : [`• 실시간 전체 매물: https://${k.website}/map`]),
                '',
                '3. 계약 전 반드시 확인할 4가지',
                '1) 건축물대장 용도(1·2종 근생, 업무시설)와 입점 업종 인허가 일치 여부',
                '2) 월세 + 부가세 10% + 공용관리비 합산 월 실제 고정비 계산',
                '3) 인테리어 공사 기간 렌트프리 및 퇴거 시 원상복구 범위 특약 명시',
                '4) 주차 대수·승강기·전면 간판 노출 가시성 현장 실사',
                '',
                '[개업공인중개사 표시사항]',
                legal5Line
            ].join('\n');

            siteMarkdown = [
                brief.photos[0] ? `![${brief.title.replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n` : '',
                `## ${brief.title}`,
                `${k.officeName} 자체 공개 실매물 ${brief.compStats.totalPublic}건(관련 ${brief.compStats.sameGuCount}건) 데이터 기반 실무 정리입니다.`,
                '',
                '## 1. 현장 핵심 포인트',
                `- 분석 권역: **${brief.gu}** 공개 실매물 ${brief.compStats.sameGuCount}건 (무권리 ${brief.compStats.noPremCount}건)`,
                '- 표면 임대료 외 부가세·공용관리비·주차·렌트프리 합산 비교가 핵심입니다.',
                '- 계약 전 건축물대장 주용도 및 원상복구 범위 특약을 반드시 사전 점검하세요.',
                '',
                ...(picks.length ? ['## 2. 참고 실매물', ...picks.map(x => `- ${x}`), ''] : []),
                buildLegal5FooterMarkdown()
            ].filter(Boolean).join('\n');

            threadsPosts = [
                `${brief.title}\n\n대구 실매물 ${brief.compStats.sameGuCount}건 기준으로 현장 핵심만 4편으로 정리합니다.`,
                `1) 숫자부터 확인하세요.\n${brief.gu} 공개 매물 ${brief.compStats.sameGuCount}건 중 무권리 비중이 ${brief.compStats.sameGuCount ? Math.round((brief.compStats.noPremCount / brief.compStats.sameGuCount) * 100) : 0}%입니다.\n초기 시설비를 아끼는 매물이 분명히 존재합니다.`,
                `2) 계약서 쓰기 전 3가지 체크:\n• 건축물대장 업종 인허가\n• 부가세+관리비 포함 실고정비\n• 렌트프리 및 원상복구 특약`,
                `업종·예산에 맞는 대구 실매물 3~5곳 비교 브리핑이 필요하시면 편하게 연락 주세요.\n${k.officeName} 대표 ${k.repName} (${k.phone} · ${k.website})`
            ].map(p => p.slice(0, 480));

            instagramCaption = `${blogTitle}\n\n• 분석 대상: ${brief.gu} 실매물 ${brief.compStats.sameGuCount}건\n• 계약 전 건축물대장 용도·실고정비·원상복구 특약 필수 체크\n\n실시간 매물지도: ${k.website}\n\n[개업공인중개사]\n${legal5Line}\n\n#대구상가임대 #대구사무실임대 #대구창업 #최가네부동산`;
            kakaoBrief = `[${brief.title}]\n• ${brief.gu} 실매물 ${brief.compStats.sameGuCount}건 분석 요약\n• 계약 전 용도·실고정비·원상복구 특약 필수 확인\n• 비교 브리핑 문의: ${k.shortOffice} ${k.repName} 소장 (${k.phone})`;
        }

        // Optional Vercel Gemini AI polish with 100% graceful fallback to local draft!
        let aiUsed = false;
        let aiModelLabel = '';
        if (opts.useAi) {
            try {
                const headers = Object.assign(
                    { 'Content-Type': 'application/json' },
                    (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
                );
                const mappedTone = styleId === 'story' ? 'friendly' : (styleId === 'viral' || styleId === 'hook' ? 'viral' : 'trust');
                const detailUrl = brief.postId ? `https://www.choi114.com/news-detail?id=${brief.postId}` : `https://${k.website}/map`;
                const res = await fetch('/api/config?action=osmu-generate', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        action: 'osmu-generate',
                        mode: brief.mode === 'listing' ? 'realestate' : 'blog',
                        tone: mappedTone,
                        title: brief.title,
                        propNo: brief.propNo,
                        listingUrl: detailUrl,
                        highlight: `${brief.gu} 활성 매물 ${brief.compStats.sameGuCount}건(무권리 ${brief.compStats.noPremCount}건) 비교`,
                        sourceText: `${buildCompanyKnowledgePromptBlock()}\n\n[원본 정보]\n${blogBody.slice(0, 3500)}`
                    })
                });
                if (res.ok) {
                    const respJson = await res.json();
                    const pack = (respJson && respJson.ok && (respJson.data || respJson.channels || respJson.result || respJson.osmu)) || null;
                    if (pack && typeof pack === 'object') {
                        if (pack.blog && typeof pack.blog === 'object') {
                            if (Array.isArray(pack.blog.titles) && pack.blog.titles[0]) {
                                blogTitle = String(pack.blog.titles[0]).trim();
                            }
                            if (typeof pack.blog.body === 'string' && pack.blog.body.length > 180) {
                                const tagsLine = Array.isArray(pack.blog.hashtags) && pack.blog.hashtags.length
                                    ? `\n\n${pack.blog.hashtags.join(' ')}`
                                    : '';
                                blogBody = `${pack.blog.body.trim()}${tagsLine}`;
                            }
                        } else if (typeof pack.blog === 'string' && pack.blog.length > 180) {
                            blogBody = pack.blog;
                        }
                        if (Array.isArray(pack.threads) && pack.threads.length >= 2) {
                            threadsPosts = pack.threads.map(t => String(t || '').trim().slice(0, 480)).filter(Boolean);
                        }
                        if (pack.reels && typeof pack.reels.caption === 'string' && pack.reels.caption.length > 60) {
                            const rTags = Array.isArray(pack.reels.hashtags) && pack.reels.hashtags.length ? `\n\n${pack.reels.hashtags.join(' ')}` : '';
                            instagramCaption = `${pack.reels.caption.trim()}${rTags}`;
                        } else if (typeof pack.instagram === 'string' && pack.instagram.length > 60) {
                            instagramCaption = pack.instagram;
                        }
                        if (typeof pack.shortPost === 'string' && pack.shortPost.length > 40) {
                            kakaoBrief = pack.shortPost.trim();
                        }
                        aiUsed = true;
                        aiModelLabel = respJson.modelLabel || respJson.model || 'Gemini AI';
                    }
                }
            } catch (_) {}
        }

        // Apply Company Knowledge banned-word & anti-AI sanitizer!
        blogTitle = applyCompanyBannedWordFilter(blogTitle);
        blogBody = applyCompanyBannedWordFilter(blogBody);
        siteMarkdown = applyCompanyBannedWordFilter(siteMarkdown);
        threadsPosts = threadsPosts.map(applyCompanyBannedWordFilter);
        instagramCaption = applyCompanyBannedWordFilter(instagramCaption);
        kakaoBrief = applyCompanyBannedWordFilter(kakaoBrief);

        // Guarantee legal 5 elements never got stripped
        if (!blogBody.includes(k.regNo)) {
            blogBody += `\n\n[개업공인중개사]\n${legal5Line}`;
        }
        if (!instagramCaption.includes(k.regNo)) {
            instagramCaption += `\n\n[개업공인중개사]\n${legal5Line}`;
        }

        setStepStatus('writer', 'done', aiUsed ? `${aiModelLabel} 심화 + 금지어 정화 완료 (5채널)` : '0원 로컬 전문가 엔진 + 금지어 정화 완료 (5채널)');
        return { blogTitle, blogBody, siteMarkdown, threadsPosts, instagramCaption, kakaoBrief, aiUsed, aiModelLabel, _blogBodyEdited: false };
    }

    // AGENT 3: 이미자 실장 (8-Card CardNews + 6-Scene 9:16 Reels + Auto-Save to Media Library)
    async function runAgentDesigner(brief, writerResultPromise, opts = {}) {
        setStepStatus('designer', 'running', '카드뉴스 8장 · 9:16 릴스 6컷 기획 및 보관함 패키지 구성 중...');
        await new Promise(r => setTimeout(r, 240));

        const k = _osKnowledge;
        const cw = window.ChoiCopyWriter || null;
        const propTag = brief.propNo ? `매물번호 #${brief.propNo}` : `${brief.gu} 실데이터`;

        const specPairs = (brief.specLines || []).map(s => `${s.key} | ${s.value}`);
        const cards = [
            {
                kind: 'cover',
                kicker: `${k.shortOffice} · ${propTag}`,
                title: brief.title.slice(0, 46),
                highlight: specPairs[0] ? specPairs[0].replace(' | ', ': ') : `${brief.gu} 실매물 ${brief.compStats.sameGuCount}건 현장 분석`,
                points: (specPairs.length >= 2 ? specPairs.slice(0, 4) : [
                    `분석 권역 | ${brief.gu} (활성 매물 ${brief.compStats.sameGuCount}건)`,
                    `무권리 분포 | 동일 권역 무권리 ${brief.compStats.noPremCount}건`,
                    `핵심 전문 | ${k.tagline}`
                ]),
                tip: `${k.shortOffice} · ${k.website} · 밀어서 보기 →`
            },
            {
                kind: 'content',
                badgeNo: '01',
                kicker: '핵심 조건 요약',
                title: '숫자로 먼저 보는\n핵심 스펙',
                highlight: propTag,
                points: (specPairs.length > 0 ? specPairs.slice(0, 4) : [
                    `권역 | ${brief.gu}`,
                    `보유 매물 | 총 ${brief.compStats.totalPublic}건 중 ${brief.compStats.sameGuCount}건`,
                    `무권리 매물 | ${brief.compStats.noPremCount}건 확보`,
                    `현장 안내 | 조건 맞춤 3~5곳 비교 브리핑`
                ]),
                tip: '부가세·공용관리비 포함 실고정비 기준으로 비교해 드립니다.'
            },
            {
                kind: 'content',
                badgeNo: '02',
                kicker: '입지 · 상권 체크',
                title: `${brief.gu} 현장\n입지 포인트`,
                highlight: brief.address,
                points: [
                    `소재지 | ${brief.address}`,
                    `권역 특성 | ${(k.districtNotes.split('\n').find(l => l.includes(brief.gu.slice(0, 2))) || k.tagline).slice(0, 68)}`,
                    `비교 매물 | 동일 권역 ${brief.compStats.sameGuCount}건 동시 투어 가능`,
                    `중개 신뢰 | ${k.achievements[0] || k.tagline}`
                ],
                tip: '같은 구역이라도 층수·전면폭·주차 여건에 따라 효율이 크게 다릅니다.'
            },
            {
                kind: 'content',
                badgeNo: '03',
                kicker: '계약 전 필수 체크',
                title: '손해 막는 실무\n체크리스트 4가지',
                highlight: '계약서 도장 찍기 전 반드시 확인!',
                points: [
                    '01 용도 확인 | 건축물대장 1·2종 근생·업무시설 업종 인허가 일치 여부',
                    '02 월 고정비 | 월세 + 부가세 10% + 공용관리비 합산 예산 계산',
                    '03 특약 사항 | 인테리어 렌트프리 및 퇴거 시 원상복구 범위 명시',
                    '04 현장 설비 | 주차 대수 · 승강기 · 정화조 용량 · 간판 위치 실사'
                ],
                tip: '최가네부동산은 계약 전 건축물대장·등기부·특약 18종을 함께 검토합니다.'
            },
            {
                kind: 'content',
                badgeNo: '04',
                kicker: '공인중개사법 표시·광고 의무 기재사항',
                title: brief.mode === 'listing' ? `매물번호 ${brief.propNo} 상세 정보` : `${propTag} 상세 제원`,
                highlight: `${k.officeName} | 대표 ${k.repName} | ${k.phone}`,
                points: (specPairs.length > 4 ? specPairs.slice(4, 12) : (specPairs.length > 0 ? specPairs : [
                    `소재지 | ${brief.address}`,
                    `중개대상물 확인 | 건축물대장·등기부 현장 확인 완료`,
                    `실시간 매물조회 | ${k.website}`
                ])),
                tip: `${k.address} | 등록번호 ${k.regNo}`
            },
            {
                kind: 'closing',
                kicker: k.tagline,
                title: '현장 투어 ·\n맞춤 비교 브리핑',
                highlight: `${k.shortOffice} 대표 ${k.repName} · ${k.phone}`,
                points: [
                    `중개사무소 | ${k.officeName}`,
                    `대표 공인중개사 | ${k.repName}`,
                    `소재지 | ${k.address}`,
                    `등록번호 | ${k.regNo}${k.auctionReg ? ` (매수대리 ${k.auctionReg})` : ''}`,
                    `상담·지도 | ${k.phone} · ${k.website} · ${k.blogName}`
                ],
                tip: `${k.achievements.slice(0, 2).join(' · ')}`
            }
        ];

        let reelsScenes = [];
        if (brief.mode === 'listing' && cw && typeof cw.composeReelsScenes === 'function' && brief.rawPost) {
            try {
                const statLines = (brief.specLines || []).map(s => `${s.key}: ${s.value}`);
                const composed = cw.composeReelsScenes(brief.rawPost, {}, opts.styleId || 'column', statLines);
                if (Array.isArray(composed) && composed.length >= 4) {
                    reelsScenes = composed.map((sc, i) => ({
                        id: `os_s${i + 1}`,
                        type: sc.type || (i === composed.length - 1 ? 'legal' : 'photo'),
                        photoIdx: typeof sc.photoIdx === 'number' ? sc.photoIdx : i,
                        duration: Number(sc.duration) || 4.5,
                        badge: sc.badge || `SCENE ${i + 1}`,
                        bigStat: sc.bigStat || sc.kpi || '',
                        headline: applyCompanyBannedWordFilter(sc.headline || ''),
                        subtext: applyCompanyBannedWordFilter(sc.subtext || ''),
                        script: applyCompanyBannedWordFilter(sc.script || sc.narration || '')
                    }));
                }
            } catch (_) {}
        }
        if (reelsScenes.length === 0) {
            reelsScenes = [
                {
                    id: 'os_r1',
                    duration: 3.5,
                    badge: propTag,
                    bigStat: brief.gu,
                    headline: brief.title.slice(0, 34),
                    subtext: `${k.shortOffice} 현장 실매물 리포트`,
                    script: `${brief.gu}에서 자리 찾으시는 대표님, ${brief.title} 핵심 조건 25초 만에 정리해 드립니다.`
                },
                {
                    id: 'os_r2',
                    duration: 5.0,
                    badge: '① 핵심 조건',
                    bigStat: (brief.specLines[0] && brief.specLines[0].value.slice(0, 18)) || `${brief.compStats.sameGuCount}건 비교`,
                    headline: '숫자부터 먼저\n확인하세요',
                    subtext: brief.specLines.slice(0, 2).map(s => `${s.key}: ${s.value}`).join(' · ') || `${brief.gu} 실매물 ${brief.compStats.sameGuCount}건 분석`,
                    script: `먼저 가장 중요한 조건입니다. ${brief.specLines.slice(0, 2).map(s => `${s.key}는 ${s.value}`).join(', ') || `${brief.gu} 공개 실매물 ${brief.compStats.sameGuCount}건 기준으로 비교 가능합니다`}.`
                },
                {
                    id: 'os_r3',
                    duration: 4.5,
                    badge: '② 현장 입지',
                    bigStat: brief.address.split(' ').slice(-2).join(' '),
                    headline: '주차·접근성·간판\n현장 실사 완료',
                    subtext: `${brief.address} · 동일 권역 무권리 ${brief.compStats.noPremCount}건 보유`,
                    script: `소재지는 ${brief.address}입니다. 같은 구역의 무권리 매물 ${brief.compStats.noPremCount}건과 함께 비교 투어하실 수 있습니다.`
                },
                {
                    id: 'os_r4',
                    duration: 5.0,
                    badge: '③ 계약 전 필수 체크',
                    bigStat: '3가지 체크',
                    headline: '용도 · 실고정비 ·\n원상복구 특약',
                    subtext: '건축물대장 업종 인허가 · 부가세/관리비 합산 · 렌트프리 협의',
                    script: `계약 전 건축물대장 업종 인허가와 부가세·관리비를 합한 실제 월 고정비, 원상복구 특약을 꼭 먼저 체크하세요.`
                },
                {
                    id: 'os_r5',
                    duration: 4.5,
                    badge: '④ 현장 문의 · 법정 안내',
                    bigStat: k.phone,
                    headline: `${k.shortOffice}\n${k.repName} 대표소장`,
                    subtext: `${k.officeName} | ${k.address} | ${k.regNo}`,
                    script: `현장 투어와 비교 브리핑은 ${k.officeName} ${k.repName} 소장에게 편하게 문의하세요.`
                }
            ];
        }

        // Wait for writer copies so the Media Library bundle is 100% unified (cards + reels + copies!)
        const writerOut = await writerResultPromise;
        const bundleId = `ml_os_${brief.propNo || 'topic'}_${Date.now().toString(36)}`;
        const bundle = {
            id: bundleId,
            kind: 'bundle',
            category: brief.mode === 'listing' ? 'AI직원팀 매물 올인원' : 'AI직원팀 시황 올인원',
            title: brief.mode === 'listing' ? `[#${brief.propNo}] ${brief.title}` : brief.title,
            subtitle: `${cards.length}장 카드뉴스 · ${reelsScenes.length}컷 9:16 릴스 · 5채널 원고 (AI 직원팀 생성)`,
            tags: [brief.propNo ? `매물#${brief.propNo}` : brief.gu, 'AI직원팀', '올인원세트'].filter(Boolean),
            status: 'draft',
            propNo: brief.propNo || '',
            postId: brief.postId || '',
            coverThumb: brief.photos[0] || '',
            mode: brief.mode === 'listing' ? 'property' : 'info',
            theme: 'classic',
            photoUrls: brief.photos.slice(0, 8),
            cards,
            reelsScenes,
            copies: {
                instagram: writerOut.instagramCaption,
                threads: writerOut.threadsPosts.map((p, i) => `[${i + 1}/${writerOut.threadsPosts.length}]\n${p}`).join('\n\n'),
                blog: `[추천 제목] ${writerOut.blogTitle}\n\n${writerOut.blogBody}`
            },
            facts: (brief.specLines || []).map(s => ({
                category: s.key,
                summary: s.value,
                status: '실매물 확인',
                source: `${k.shortOffice} DB`
            }))
        };

        let savedToLibrary = false;
        let savedSynced = false;
        if (opts.autoSaveLib !== false && typeof window.saveToMediaLibrary === 'function') {
            try {
                const saveRes = await window.saveToMediaLibrary(bundle, { silent: true });
                savedToLibrary = Boolean(saveRes && saveRes.ok);
                savedSynced = Boolean(saveRes && saveRes.synced);
            } catch (_) {}
        }

        setStepStatus('designer', 'done', savedToLibrary
            ? `카드 ${cards.length}장 + 릴스 ${reelsScenes.length}컷 완료 · 보관함 ${savedSynced ? '클라우드' : '로컬'} 자동 저장!`
            : `카드 ${cards.length}장 + 릴스 ${reelsScenes.length}컷 제작 완료!`);

        return { cards, reelsScenes, bundle, savedToLibrary, savedSynced };
    }

    // =========================================================================
    // FEATURE 3: 24-HOUR AUTONOMOUS ROUTINE CONTROL TOWER
    // =========================================================================
    async function fetchAllRoutineStatuses() {
        let cfg = null;
        try { if (typeof window.loadConfig === 'function') cfg = await window.loadConfig(); } catch (_) {}
        const headers = { 'Accept': 'application/vnd.github+json' };
        if (cfg && cfg.github_token) headers['Authorization'] = `Bearer ${cfg.github_token}`;

        await Promise.all(ROUTINE_CATALOG.map(async (rt) => {
            try {
                const res = await fetch(`https://api.github.com/repos/cym10003-cyber/landing-page/actions/workflows/${encodeURIComponent(rt.workflow)}/runs?per_page=1&t=${Date.now()}`, { headers, cache: 'no-store' });
                if (!res.ok) return;
                const data = await res.json();
                const run = Array.isArray(data && data.workflow_runs) ? data.workflow_runs[0] : null;
                if (run) {
                    _osRoutineRuns[rt.workflow] = {
                        id: run.id,
                        status: run.status,
                        conclusion: run.conclusion,
                        createdAt: run.created_at,
                        updatedAt: run.updated_at,
                        event: run.event,
                        htmlUrl: run.html_url
                    };
                }
            } catch (_) {}
        }));
        if (_osActiveSub === 'routines') renderRoutinesPanel();
    }

    function fmtKstRelative(iso) {
        if (!iso) return '기록 확인 중';
        const d = new Date(iso);
        if (isNaN(d.getTime())) return String(iso);
        const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
        const mm = String(kst.getUTCMonth() + 1).padStart(2, '0');
        const dd = String(kst.getUTCDate()).padStart(2, '0');
        const hh = String(kst.getUTCHours()).padStart(2, '0');
        const mi = String(kst.getUTCMinutes()).padStart(2, '0');
        const diffMin = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
        const rel = diffMin < 60 ? `${diffMin}분 전` : (diffMin < 1440 ? `${Math.floor(diffMin / 60)}시간 전` : `${Math.floor(diffMin / 1440)}일 전`);
        return `${mm}.${dd} ${hh}:${mi} KST (${rel})`;
    }

    // =========================================================================
    // UI RENDERING
    // =========================================================================
    function mountAiCompanyOsTool(mountId) {
        const host = document.getElementById(mountId || 'bs-companyos-mount');
        if (!host) return;
        _osMounted = true;

        host.innerHTML = `
            <div class="space-y-4 min-w-0">
                <!-- Header Banner -->
                <div class="rounded-2xl bg-gradient-to-r from-[#0B2545] via-[#003891] to-indigo-800 text-white p-4 sm:p-5 shadow-md">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="min-w-0">
                            <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-black mb-1.5">
                                <span>🤖 OPCT OS 컨셉 · 0원 1인 AI 중개회사 운영체제</span>
                            </div>
                            <h2 class="text-lg sm:text-xl font-black tracking-tight">최가네 1인 AI 회사 OS (직원팀 · 24시간 시간표 · 지식창고)</h2>
                            <p class="text-xs sm:text-sm text-blue-100 mt-0.5">매물 1개만 넣으면 연돌이(리서치) → 쓰쟁이(5채널 원고) ∥ 이미자(카드·릴스·보관함) 3인 AI 직원팀이 한 번에 완성합니다.</p>
                        </div>
                        <div class="flex flex-wrap gap-1.5 shrink-0">
                            <button type="button" id="os-subbtn-team" onclick="window.osSwitchSub('team')" class="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition">🤖 AI 직원팀 출근</button>
                            <button type="button" id="os-subbtn-routines" onclick="window.osSwitchSub('routines')" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">⏰ 24시간 업무 시간표</button>
                            <button type="button" id="os-subbtn-knowledge" onclick="window.osSwitchSub('knowledge')" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">🧠 회사 지식창고</button>
                        </div>
                    </div>
                </div>

                <!-- Sub-view 1: AI Employee Team -->
                <div id="os-pane-team" class="space-y-4"></div>

                <!-- Sub-view 2: 24-Hour Routine Control Tower -->
                <div id="os-pane-routines" class="hidden space-y-4"></div>

                <!-- Sub-view 3: Company Knowledge Base -->
                <div id="os-pane-knowledge" class="hidden space-y-4"></div>
            </div>
        `;

        ensurePosts().then(() => {
            renderTeamPanel();
        });
        syncKnowledgeFromCloud().then(() => {
            if (_osActiveSub === 'knowledge') renderKnowledgePanel();
        });
        renderRoutinesPanel();
        renderKnowledgePanel();
        fetchAllRoutineStatuses();
    }

    function renderTeamPanel() {
        const pane = document.getElementById('os-pane-team');
        if (!pane) return;

        const styles = (window.ChoiCopyWriter && Array.isArray(window.ChoiCopyWriter.WRITER_STYLES))
            ? window.ChoiCopyWriter.WRITER_STYLES
            : [
                { id: 'column', label: '📰 현장 칼럼형 (담백·전문가)' },
                { id: 'story', label: '🗣️ 현장 스토리형 (친근)' },
                { id: 'data', label: '📊 숫자·수익률 비교형' }
            ];

        if (!_osSelectedPostId && _osPosts.length > 0) {
            _osSelectedPostId = String(_osPosts[0].id);
        }

        const stepCard = (key, emoji, name, role, stageLabel) => {
            const st = _osRunState.steps[key] || { status: 'idle', msg: '대기 중' };
            return `
                <div id="os-step-card-${key}" class="rounded-2xl border-2 border-slate-200 bg-white p-3.5 space-y-1.5 transition min-w-0">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="text-xl shrink-0">${emoji}</span>
                            <div class="min-w-0">
                                <div class="text-xs font-black text-[#0B2545] truncate">${osEsc(name)}</div>
                                <div class="text-[11px] font-bold text-slate-500 truncate">${osEsc(role)} · ${osEsc(stageLabel)}</div>
                            </div>
                        </div>
                        <span id="os-step-badge-${key}" class="px-2 py-0.5 rounded-full text-[11px] font-black bg-slate-200 text-slate-600 shrink-0">⏳ 대기</span>
                    </div>
                    <div id="os-step-msg-${key}" class="text-[11.5px] font-semibold text-slate-600 break-words">${osEsc(st.msg)}</div>
                </div>
            `;
        };

        pane.innerHTML = `
            <!-- Input & Launch Bar -->
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3.5 shadow-card-soft">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window.osSetMode('listing')" class="px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition ${_osMode === 'listing' ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">🏠 실매물 1건 홍보</button>
                        <button type="button" onclick="window.osSetMode('topic')" class="px-3.5 py-2 rounded-xl text-xs font-black cursor-pointer transition ${_osMode === 'topic' ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">📰 자유 주제 · 시황 칼럼</button>
                    </div>
                    <button type="button" onclick="window.osLoadTodayMorningTopic()" class="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-xs font-extrabold cursor-pointer">🌅 오늘 아침 7시 주제 불러오기</button>
                </div>

                ${_osMode === 'listing' ? `
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <input type="text" id="os-post-search" oninput="window.osFilterPosts(this.value)" placeholder="매물번호·동·업종 검색 (예: 1654, 범어동)..." class="rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold bg-slate-50 focus:bg-white min-w-0" />
                        <select id="os-post-select" onchange="window.osSelectPost(this.value)" class="md:col-span-2 rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold bg-white min-w-0">
                            ${_osPosts.slice(0, 120).map(p => {
                                const no = getPropNo(p);
                                return `<option value="${osEsc(p.id)}" ${String(p.id) === String(_osSelectedPostId) ? 'selected' : ''}>[#${osEsc(no)}] ${osEsc(String(p.title || '').slice(0, 56))}</option>`;
                            }).join('')}
                        </select>
                    </div>
                ` : `
                    <div>
                        <input type="text" id="os-topic-input" placeholder="예: 2026년 대구 수성구 무권리 상가 임대 시세와 창업 전 체크리스트" class="w-full rounded-xl border border-slate-300 p-3 text-sm font-bold bg-white" />
                    </div>
                `}

                <div class="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                    <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <span>말투:</span>
                            <select id="os-style-select" class="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-extrabold">
                                ${styles.map(s => `<option value="${osEsc(s.id)}">${osEsc(s.label || s.name || s.id)}</option>`).join('')}
                            </select>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="os-opt-ai" class="w-4 h-4 accent-[#003891]" />
                            <span>✨ Gemini AI 문장 심화 (실패 시 0원 로컬 전환)</span>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="os-opt-savelib" checked class="w-4 h-4 accent-emerald-600" />
                            <span>🗂️ 카드·릴스 보관함 자동 저장</span>
                        </label>
                    </div>
                    <button type="button" id="os-run-team-btn" onclick="window.osRunAiEmployeeTeam()" class="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#0B2545] via-[#003891] to-indigo-700 hover:brightness-110 text-white font-black text-sm shadow-md cursor-pointer transition">
                        ▶ AI 직원팀 3명 동시 출근 (1클릭 전체 제작)
                    </button>
                </div>
            </div>

            <!-- Serial -> Parallel Pipeline Visualization -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                ${stepCard('research', '🕵️', '연돌이 대리', '리서치 · 18종 법정검증', '1단계 직렬')}
                ${stepCard('writer', '✍️', '쓰쟁이 대리', '블로그·스레드·인스타·카톡', '2단계 병렬 A')}
                ${stepCard('designer', '🎨', '이미자 실장', '카드뉴스·9:16 릴스·보관함', '2단계 병렬 B')}
            </div>

            <!-- Executive Approval Desk (결재함) -->
            <div id="os-approval-desk" class="${_osRunState.result ? '' : 'hidden'} bg-white dark:bg-slate-900 rounded-2xl border-2 border-[#003891]/30 p-4 sm:p-5 space-y-4 shadow-md"></div>
        `;

        if (_osRunState.result) renderApprovalDesk();
    }

    function renderApprovalDesk() {
        const desk = document.getElementById('os-approval-desk');
        const res = _osRunState.result;
        if (!desk || !res) return;
        desk.classList.remove('hidden');

        const tab = _osRunState.activeOutTab || 'blog';
        const tabs = [
            { id: 'blog', label: '📝 네이버 블로그' },
            { id: 'threads', label: `🧵 스레드 (${res.writer.threadsPosts.length}연타)` },
            { id: 'cards', label: `🎨 카드뉴스 (${res.designer.cards.length}장)` },
            { id: 'reels', label: `🎬 릴스 대본 (${res.designer.reelsScenes.length}컷)` },
            { id: 'audit', label: '🕵️ 리서치·법정검증' }
        ];

        let bodyHtml = '';
        if (tab === 'blog') {
            bodyHtml = `
                <div class="space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="text-xs font-extrabold text-slate-600">추천 블로그 제목</span>
                        <button type="button" onclick="window.osCopyField('os-out-blog-body', '✅ 블로그 제목+본문을 복사했습니다!')" class="px-3 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b350] text-white text-xs font-black cursor-pointer">📋 블로그 전체 복사</button>
                    </div>
                    <input type="text" id="os-out-blog-title" value="${osEsc(res.writer.blogTitle)}" class="w-full rounded-xl border border-slate-300 bg-slate-50 p-2.5 text-sm font-black" />
                    <textarea id="os-out-blog-body" rows="12" class="w-full rounded-xl border border-slate-300 bg-white p-3 text-xs sm:text-sm leading-relaxed font-medium">${osEsc(res.writer.blogBody)}</textarea>
                    <div class="pt-1">
                        <div class="flex items-center justify-between mb-1">
                            <span class="text-xs font-extrabold text-slate-600">💬 단골 고객 카톡 공유용 요약</span>
                            <button type="button" onclick="window.osCopyField('os-out-kakao', '✅ 카톡 요약을 복사했습니다!')" class="px-2.5 py-1 rounded-lg bg-[#FEE500] text-[#191600] text-xs font-black cursor-pointer">📋 카톡 복사</button>
                        </div>
                        <textarea id="os-out-kakao" rows="4" class="w-full rounded-xl border border-slate-200 bg-amber-50/40 p-2.5 text-xs">${osEsc(res.writer.kakaoBrief)}</textarea>
                    </div>
                </div>
            `;
        } else if (tab === 'threads') {
            bodyHtml = `
                <div class="space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <span class="text-xs font-bold text-slate-700">스레드 500자 제한 자동 맞춤 · 1번부터 답글 연타로 발행됩니다.</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osCopyAllThreads()" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-extrabold cursor-pointer">📋 4연타 전체 복사</button>
                            <button type="button" id="os-threads-pub-btn" onclick="window.osPublishThreadsChain()" class="px-3.5 py-1.5 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-black cursor-pointer">🚀 스레드 공식 API 연타 발행</button>
                        </div>
                    </div>
                    ${res.writer.threadsPosts.map((p, idx) => `
                        <div class="space-y-1">
                            <div class="flex items-center justify-between text-[11px] font-extrabold text-slate-500">
                                <span>스레드 ${idx + 1} / ${res.writer.threadsPosts.length} (${p.length}자)</span>
                                <button type="button" onclick="window.osCopyField('os-thread-${idx}', '✅ ${idx + 1}번 스레드를 복사했습니다!')" class="text-[#003891] hover:underline cursor-pointer">복사</button>
                            </div>
                            <textarea id="os-thread-${idx}" rows="3" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm bg-white">${osEsc(p)}</textarea>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (tab === 'cards') {
            bodyHtml = `
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    ${res.designer.cards.map((c, idx) => `
                        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
                            <div class="flex items-center justify-between text-[11px] font-black text-[#003891]">
                                <span>카드 ${idx + 1} · ${osEsc(c.kicker || c.badgeNo || '')}</span>
                                <span class="px-1.5 py-0.5 rounded bg-blue-100 text-[#003891]">${osEsc(c.kind || 'content')}</span>
                            </div>
                            <div class="text-sm font-black text-[#0B2545] whitespace-pre-line">${osEsc(c.title || '')}</div>
                            ${c.highlight ? `<div class="text-[11.5px] font-extrabold text-amber-900 bg-amber-100/80 px-2 py-1 rounded-lg">${osEsc(c.highlight)}</div>` : ''}
                            <ul class="text-[11px] text-slate-700 space-y-0.5 list-disc pl-4">
                                ${(c.points || []).slice(0, 4).map(pt => `<li>${osEsc(pt)}</li>`).join('')}
                            </ul>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (tab === 'reels') {
            bodyHtml = `
                <div class="space-y-2.5">
                    ${res.designer.reelsScenes.map((sc, idx) => `
                        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                            <div class="space-y-1 min-w-0">
                                <div class="text-xs font-black text-rose-700">컷 ${idx + 1} (${sc.duration}초) · ${osEsc(sc.badge || '')} ${sc.bigStat ? `· [${osEsc(sc.bigStat)}]` : ''}</div>
                                <div class="text-sm font-black text-[#0B2545]">${osEsc(String(sc.headline || '').replace(/\n/g, ' '))}</div>
                                <div class="text-xs text-slate-600">${osEsc(sc.subtext || '')}</div>
                                <div class="text-xs font-semibold text-indigo-900 bg-indigo-50 px-2.5 py-1.5 rounded-lg">🎙️ 나레이션: ${osEsc(sc.script || '')}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        } else {
            const sa = res.brief.statutoryAudit;
            const saScoreLine = sa
                ? `<div class="text-emerald-800 font-semibold">• 공인중개사법 18종 정밀검증: <b>${sa.passedCount} / ${sa.totalCount}항목 충족</b> (${sa.brokerOk ? '개업공인중개사 5요소 통과' : '중개사 5요소 보완 필요'})</div>`
                : '';
            const saWarnings = (sa && Array.isArray(sa.warnings) && sa.warnings.length > 0)
                ? `<div class="text-amber-800 font-bold pt-1">📋 상세 점검: ${osEsc(sa.warnings.slice(0, 3).join(' · '))}</div>`
                : '';
            bodyHtml = `
                <div class="space-y-3 text-xs">
                    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                        <div class="font-black text-emerald-900">✅ 연돌이 리서치 · 법정 검증 리포트</div>
                        <div class="text-emerald-800 font-semibold">• 분석 권역: ${osEsc(res.brief.gu)} 활성 매물 ${res.brief.compStats.sameGuCount}건 (무권리 ${res.brief.compStats.noPremCount}건) / 전체 공개 ${res.brief.compStats.totalPublic}건</div>
                        ${saScoreLine}
                        <div class="text-emerald-800 font-semibold">• 확보 사진: ${res.brief.photos.length}장 · 개업공인중개사 5요소 자동 주입 완료 · 금지어 필터 적용 완료</div>
                        ${res.brief.missingHints.length > 0
                            ? `<div class="text-amber-800 font-bold pt-1">⚠️ 자동 보강/권장 확인: ${osEsc(res.brief.missingHints.join(' / '))}</div>`
                            : `<div class="text-emerald-700 font-bold pt-1">🛡️ 주요 법정 표기(㎡ · 방향 기준점 · 중개사 5요소) 이상 없음</div>`}
                        ${saWarnings}
                    </div>
                    ${res.brief.specLines.length > 0 ? `
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                            ${res.brief.specLines.map(s => `<div class="p-2 rounded-lg bg-slate-50 border border-slate-200"><b>${osEsc(s.key)}:</b> ${osEsc(s.value)}</div>`).join('')}
                        </div>
                    ` : ''}
                </div>
            `;
        }

        desk.innerHTML = `
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div class="min-w-0">
                    <div class="text-xs font-black text-emerald-700">👔 대표님 최종 결재함 · AI 직원팀 3명 작업 완료</div>
                    <h3 class="text-base font-black text-[#0B2545] truncate">${osEsc(res.designer.bundle.title)}</h3>
                </div>
                <div class="flex flex-wrap gap-1.5 shrink-0">
                    <button type="button" id="os-pub-site-btn" onclick="window.osPublishResultToWebsite()" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer shadow-xs">🌐 홈페이지 [부동산 소식] 발행 (+색인)</button>
                    <button type="button" onclick="window.osOpenInMediaLibrary()" class="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-black cursor-pointer">🗂️ 보관함에서 PNG·릴스 열기</button>
                    ${res.brief.postId ? `<a href="cardnews.html?id=${encodeURIComponent(res.brief.postId)}&no=${encodeURIComponent(res.brief.propNo || '')}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-black no-underline">🎨 cardnews.html 열기 ↗</a>` : ''}
                </div>
            </div>
            <div id="os-site-pub-result" class="hidden p-2.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-900 flex flex-wrap items-center justify-between gap-2"></div>
            <div class="flex flex-wrap gap-1.5">
                ${tabs.map(t => `
                    <button type="button" onclick="window.osSwitchOutTab('${t.id}')" class="px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition ${tab === t.id ? 'bg-[#0B2545] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${osEsc(t.label)}</button>
                `).join('')}
            </div>
            <div>${bodyHtml}</div>
        `;
    }

    function renderRoutinesPanel() {
        const pane = document.getElementById('os-pane-routines');
        if (!pane) return;

        pane.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 class="text-base font-black text-[#0B2545] dark:text-white">⏰ 최가네 24시간 무인 업무 시간표 (OPCT Routines 관제판)</h3>
                        <p class="text-xs text-slate-500 mt-0.5">대표님이 주무시는 동안에도 5개 무인 루틴이 매일·매주 정해진 시간에 자동 출근합니다. (0원 · GitHub Actions + Vercel Cron 이중 보장)</p>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window.osRefreshRoutines()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">🔄 실행 상태 새로고침</button>
                        <a href="https://github.com/cym10003-cyber/landing-page/actions" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white text-xs font-extrabold no-underline">⚙️ GitHub Actions 전체 보기 ↗</a>
                    </div>
                </div>

                <div class="space-y-2.5">
                    ${ROUTINE_CATALOG.map(rt => {
                        const run = _osRoutineRuns[rt.workflow] || null;
                        let statusPill = '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">상태 조회 중</span>';
                        if (run) {
                            if (run.status === 'in_progress' || run.status === 'queued') {
                                statusPill = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-black animate-pulse">🟡 실행 중</span>';
                            } else if (run.conclusion === 'success') {
                                statusPill = '<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">🟢 정상 완료</span>';
                            } else {
                                statusPill = `<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-black">🔴 ${osEsc(run.conclusion || '점검 필요')}</span>`;
                            }
                        }
                        return `
                            <div class="rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition">
                                <div class="flex items-start gap-3 min-w-0">
                                    <div class="w-16 shrink-0 rounded-xl bg-[#0B2545] text-white text-center py-2 px-1">
                                        <div class="text-sm font-black leading-none">${osEsc(rt.timeKst)}</div>
                                        <div class="text-[10px] text-amber-300 font-bold mt-1">${osEsc(rt.cadence)}</div>
                                    </div>
                                    <div class="min-w-0 space-y-1">
                                        <div class="flex flex-wrap items-center gap-1.5">
                                            <span class="text-sm font-black text-[#0B2545]">${rt.icon} ${osEsc(rt.title)}</span>
                                            ${statusPill}
                                            <span class="px-2 py-0.5 rounded-md bg-blue-50 text-[#003891] text-[10.5px] font-extrabold">${osEsc(rt.agent)}</span>
                                        </div>
                                        <p class="text-xs text-slate-600 leading-relaxed">${osEsc(rt.desc)}</p>
                                        <div class="text-[11px] font-bold text-slate-500">
                                            마지막 실행: ${run ? osEsc(fmtKstRelative(run.updatedAt || run.createdAt)) : '확인 중...'}
                                            ${run && run.htmlUrl ? ` · <a href="${osEsc(run.htmlUrl)}" target="_blank" rel="noopener noreferrer" class="text-[#003891] underline">로그 보기 ↗</a>` : ''}
                                        </div>
                                    </div>
                                </div>
                                <div class="flex flex-wrap gap-1.5 shrink-0">
                                    <button type="button" onclick="window.osTriggerRoutine('${osEsc(rt.workflow)}', ${rt.hasVercelCron}, this)" class="px-3 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer transition">▶ 지금 즉시 실행</button>
                                    <button type="button" onclick="window.osOpenRoutineResult('${osEsc(rt.resultAction)}')" class="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-extrabold cursor-pointer transition">📂 결과 보기</button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    function renderKnowledgePanel() {
        const pane = document.getElementById('os-pane-knowledge');
        if (!pane) return;
        const k = _osKnowledge || DEFAULT_COMPANY_KNOWLEDGE;

        pane.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-4 shadow-card-soft">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 class="text-base font-black text-[#0B2545] dark:text-white">🧠 최가네 회사 지식창고 (Company Knowledge · 중앙 관리)</h3>
                        <p class="text-xs text-slate-500 mt-0.5">여기에 저장한 개업공인중개사 5요소·실적·말투·금지어·상권 메모가 AI 직원팀과 콘텐츠 생성기 전체에 자동 반영됩니다.</p>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window.osExportKnowledgeMd()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold cursor-pointer">📋 knowledge.md 복사</button>
                        <button type="button" onclick="window.osResetKnowledgeDefault()" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-xs font-bold cursor-pointer">↺ 기본값 복원</button>
                        <button type="button" id="os-save-kb-btn" onclick="window.osSaveKnowledgeForm()" class="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs">☁️ 클라우드 저장 (전체 반영)</button>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">중개사무소 공식 명칭 (필수 1/5)</span>
                        <input id="os-kb-officeName" type="text" value="${osEsc(k.officeName)}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">대표 개업공인중개사 성명 (필수 2/5)</span>
                        <input id="os-kb-repName" type="text" value="${osEsc(k.repName)}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">개설등록번호 (필수 3/5)</span>
                        <input id="os-kb-regNo" type="text" value="${osEsc(k.regNo)}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1 sm:col-span-2">
                        <span class="text-xs font-extrabold text-slate-700">사무소 소재지 (필수 4/5)</span>
                        <input id="os-kb-address" type="text" value="${osEsc(k.address)}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">대표 연락처 (필수 5/5)</span>
                        <input id="os-kb-phone" type="text" value="${osEsc(k.phone)}" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">유선 전화 / 매수신청대리인</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-tel" type="text" value="${osEsc(k.tel)}" placeholder="053-768-4000" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                            <input id="os-kb-auctionReg" type="text" value="${osEsc(k.auctionReg)}" placeholder="제12-25-21호" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                        </div>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">공식 이메일 · 홈페이지</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-email" type="email" value="${osEsc(k.email)}" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                            <input id="os-kb-website" type="text" value="${osEsc(k.website)}" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                        </div>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">네이버 블로그명 · 인스타</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-blogName" type="text" value="${osEsc(k.blogName)}" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                            <input id="os-kb-instaHandle" type="text" value="${osEsc(k.instaHandle)}" class="w-full rounded-xl border border-slate-300 p-2 text-xs font-bold" />
                        </div>
                    </label>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">🏆 핵심 중개 실적·강점 (한 줄에 1개)</span>
                        <textarea id="os-kb-achievements" rows="4" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc((k.achievements || []).join('\n'))}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">🗣️ 대표님 말투 규칙 (voice.md 핵심)</span>
                        <textarea id="os-kb-toneRules" rows="4" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc(k.toneRules)}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-rose-700">🚫 절대 금지어 (쉼표 구분 · AI 상투어 & 과태료 주의어 자동 제거)</span>
                        <textarea id="os-kb-bannedWords" rows="3" class="w-full rounded-xl border border-rose-200 bg-rose-50/40 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc((k.bannedWords || []).join(', '))}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700">📍 대구·경산 권역별 상권 지식 메모</span>
                        <textarea id="os-kb-districtNotes" rows="3" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc(k.districtNotes)}</textarea>
                    </label>
                </div>
            </div>
        `;
    }

    // =========================================================================
    // WINDOW INTERACTION HANDLERS
    // =========================================================================
    window.osSwitchSub = function (sub) {
        _osActiveSub = sub;
        ['team', 'routines', 'knowledge'].forEach(k => {
            const pane = document.getElementById(`os-pane-${k}`);
            const btn = document.getElementById(`os-subbtn-${k}`);
            if (pane) pane.classList.toggle('hidden', k !== sub);
            if (btn) {
                btn.className = (k === sub)
                    ? 'px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition'
                    : 'px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition';
            }
        });
        if (sub === 'routines') fetchAllRoutineStatuses();
        if (sub === 'knowledge') renderKnowledgePanel();
    };

    window.osSetMode = function (mode) {
        _osMode = mode === 'topic' ? 'topic' : 'listing';
        renderTeamPanel();
    };

    window.osFilterPosts = function (q) {
        const sel = document.getElementById('os-post-select');
        if (!sel) return;
        const kw = String(q || '').trim().toLowerCase();
        const list = _osPosts.filter(p => !kw || `${getPropNo(p)} ${p.title || ''} ${p.address || ''}`.toLowerCase().includes(kw)).slice(0, 120);
        if (list.length === 0) {
            sel.innerHTML = '<option value="">검색 결과 없음 — 다른 매물번호·동 이름을 입력하세요</option>';
            _osSelectedPostId = '';
            return;
        }
        sel.innerHTML = list.map(p => `<option value="${osEsc(p.id)}" ${String(p.id) === String(_osSelectedPostId) ? 'selected' : ''}>[#${osEsc(getPropNo(p))}] ${osEsc(String(p.title || '').slice(0, 56))}</option>`).join('');
        if (!list.some(p => String(p.id) === String(_osSelectedPostId))) {
            _osSelectedPostId = String(list[0].id);
        }
    };

    window.osSelectPost = function (id) {
        _osSelectedPostId = String(id || '');
    };

    window.osLoadTodayMorningTopic = async function () {
        try {
            const r = await fetch(`/data/daily-content-draft.json?t=${Date.now()}`, { cache: 'no-store' });
            if (r.ok) {
                const j = await r.json();
                const topic = (j && j.realestate && j.realestate.topic) || '';
                if (topic) {
                    _osMode = 'topic';
                    renderTeamPanel();
                    const inp = document.getElementById('os-topic-input');
                    if (inp) inp.value = topic;
                    osToast('🌅 오늘 아침 7시 배달 주제를 불러왔습니다! [▶ AI 직원팀 출근]을 눌러보세요.');
                    return;
                }
            }
        } catch (_) {}
        osToast('⚠️ 아침 7시 배달 주제를 찾지 못했습니다.');
    };

    async function osCopyText(text, okMsg) {
        const val = String(text || '');
        if (!val.trim()) {
            osToast('복사할 내용이 없습니다.');
            return false;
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
            osToast(okMsg || '📋 복사했습니다.');
            return true;
        } catch (_) {
            try {
                const ta = document.createElement('textarea');
                ta.value = val;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                document.execCommand('copy');
                document.body.removeChild(ta);
                osToast(okMsg || '📋 복사했습니다.');
                return true;
            } catch (_2) {
                osToast('복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
                return false;
            }
        }
    }

    function captureApprovalEdits() {
        const res = _osRunState.result;
        if (!res || !res.writer) return;
        const titleEl = document.getElementById('os-out-blog-title');
        if (titleEl && titleEl.value.trim()) {
            res.writer.blogTitle = titleEl.value.trim();
        }
        const bodyEl = document.getElementById('os-out-blog-body');
        if (bodyEl) {
            const nextBody = bodyEl.value;
            if (nextBody !== res.writer.blogBody) {
                res.writer.blogBody = nextBody;
                res.writer._blogBodyEdited = true;
            }
        }
        const kakaoEl = document.getElementById('os-out-kakao');
        if (kakaoEl) {
            res.writer.kakaoBrief = kakaoEl.value;
        }
        if (Array.isArray(res.writer.threadsPosts)) {
            res.writer.threadsPosts = res.writer.threadsPosts.map((p, i) => {
                const box = document.getElementById(`os-thread-${i}`);
                return box ? box.value : p;
            });
        }
        if (res.designer && res.designer.bundle && res.designer.bundle.copies) {
            res.designer.bundle.copies.blog = `[추천 제목] ${res.writer.blogTitle}\n\n${res.writer.blogBody}`;
            res.designer.bundle.copies.threads = (res.writer.threadsPosts || []).map((p, i, arr) => `[${i + 1}/${arr.length}]\n${p}`).join('\n\n');
        }
    }

    window.osRunAiEmployeeTeam = async function () {
        if (_osRunState.running) return;
        _osRunState.running = true;
        const btn = document.getElementById('os-run-team-btn');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '⏳ AI 직원팀 3명 협업 중...';
        }

        try {
            await ensurePosts();
            const useAi = Boolean(document.getElementById('os-opt-ai') && document.getElementById('os-opt-ai').checked);
            const autoSaveLib = !document.getElementById('os-opt-savelib') || document.getElementById('os-opt-savelib').checked;
            const styleId = (document.getElementById('os-style-select') && document.getElementById('os-style-select').value) || 'column';

            let post = null;
            let topic = '';
            if (_osMode === 'listing') {
                const sel = document.getElementById('os-post-select');
                const targetId = (sel && sel.value) || _osSelectedPostId;
                post = _osPosts.find(p => String(p.id) === String(targetId)) || _osPosts[0] || null;
                if (!post) throw new Error('등록된 공개 매물을 불러오지 못했습니다.');
            } else {
                const inp = document.getElementById('os-topic-input');
                topic = String((inp && inp.value) || '').trim();
                if (!topic) throw new Error('주제를 한 줄 입력하거나 [오늘 아침 7시 주제 불러오기]를 눌러주세요.');
            }

            // STAGE 1 (SERIAL): 연돌이 (Research + Legal Audit)
            setStepStatus('writer', 'idle', '연돌이 조사 결과 대기 중...');
            setStepStatus('designer', 'idle', '연돌이 조사 결과 대기 중...');
            const brief = await runAgentResearch({ mode: _osMode, post, topic, posts: _osPosts });

            // STAGE 2 (PARALLEL): 쓰쟁이 대리 || 이미자 실장
            const writerPromise = runAgentWriter(brief, { useAi, styleId });
            const designerPromise = runAgentDesigner(brief, writerPromise, { styleId, autoSaveLib });
            const [writer, designer] = await Promise.all([writerPromise, designerPromise]);

            _osRunState.result = { brief, writer, designer, at: Date.now() };
            _osRunState.activeOutTab = 'blog';
            renderApprovalDesk();

            // Persist lightweight run log
            try {
                const hist = JSON.parse(localStorage.getItem(TEAM_HISTORY_KEY) || '[]');
                hist.unshift({ title: designer.bundle.title, id: designer.bundle.id, at: Date.now() });
                localStorage.setItem(TEAM_HISTORY_KEY, JSON.stringify(hist.slice(0, 15)));
            } catch (_) {}

            osToast('🎉 AI 직원팀 3명 작업 완료! 결재함에서 발행·복사·보관함 열기를 바로 진행하세요.');
        } catch (err) {
            console.error('[ai-company-os] run failed:', err);
            osToast(`⚠️ ${(err && err.message) || 'AI 직원팀 실행 중 오류가 발생했습니다.'}`);
        } finally {
            _osRunState.running = false;
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = origHtml;
            }
        }
    };

    window.osSwitchOutTab = function (tab) {
        captureApprovalEdits();
        _osRunState.activeOutTab = tab;
        renderApprovalDesk();
    };

    window.osCopyField = async function (elId, msg) {
        captureApprovalEdits();
        const el = document.getElementById(elId);
        if (!el) return;
        const val = elId === 'os-out-blog-body'
            ? `${(document.getElementById('os-out-blog-title') || {}).value || ''}\n\n${el.value || ''}`.trim()
            : String(el.value || '');
        await osCopyText(val, msg || '📋 복사했습니다.');
    };

    window.osCopyAllThreads = async function () {
        captureApprovalEdits();
        const res = _osRunState.result;
        if (!res) return;
        const text = (res.writer.threadsPosts || []).map((p, i, arr) => `[${i + 1}/${arr.length}]\n${p}`).join('\n\n---\n\n');
        await osCopyText(text, `🧵 스레드 ${(res.writer.threadsPosts || []).length}연타 전체를 복사했습니다!`);
    };

    window.osPublishThreadsChain = async function () {
        captureApprovalEdits();
        const res = _osRunState.result;
        if (!res) return;
        const posts = (res.writer.threadsPosts || []).map(p => String(p || '').trim()).filter(Boolean);
        if (posts.length === 0) {
            osToast('⚠️ 발행할 스레드 본문이 비어 있습니다.');
            return;
        }
        if (!window.confirm(`스레드 공식 API로 총 ${posts.length}개 글을 연타(타래)로 발행할까요?`)) return;
        const btn = document.getElementById('os-threads-pub-btn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 스레드 발행 중...'; }
        try {
            let savedCreds = {};
            try { savedCreds = JSON.parse(localStorage.getItem('choi_cs_threads_creds_v1') || '{}') || {}; } catch (_) {}
            const headers = Object.assign(
                { 'Content-Type': 'application/json' },
                (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
            );
            const payload = { action: 'threads-publish', subAction: 'publish', posts };
            if (savedCreds.userId) payload.userId = String(savedCreds.userId).trim();
            if (savedCreds.accessToken) payload.accessToken = String(savedCreds.accessToken).trim();
            const r = await fetch('/api/config?action=threads-publish', {
                method: 'POST',
                headers,
                body: JSON.stringify(payload)
            });
            const data = await r.json().catch(() => ({}));
            if (r.ok && data && data.ok && Array.isArray(data.publishedIds) && data.publishedIds.length > 0) {
                osToast(`🧵 스레드 ${data.publishedIds.length}연타 공식 API 발행 완료!`);
            } else if (data && data.needsThreadsConfig) {
                const openIntent = window.confirm(`${data.error || 'Threads API 토큰이 미설정 상태입니다.'}\n\n지금 스레드 웹 앱(1번 글 자동 입력)을 바로 열어 수동 발행할까요?`);
                if (openIntent) {
                    window.open(`https://www.threads.net/intent/post?text=${encodeURIComponent(posts[0])}`, '_blank', 'noopener,noreferrer');
                }
            } else {
                osToast(`⚠️ 스레드 발행 실패: ${(data && data.error) || 'Threads API 토큰 설정을 확인해 주세요.'}`);
            }
        } catch (err) {
            osToast(`⚠️ 스레드 발행 오류: ${(err && err.message) || '네트워크 오류'}`);
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    window.osPublishResultToWebsite = async function () {
        captureApprovalEdits();
        const res = _osRunState.result;
        if (!res || typeof window.savePost !== 'function') {
            osToast('⚠️ 먼저 AI 직원팀을 실행해 주세요.');
            return;
        }
        const title = String(res.writer.blogTitle || '').trim();
        if (!title) {
            osToast('⚠️ 발행할 글 제목을 입력해 주세요.');
            return;
        }
        const category = /수성구|범어|만촌|수성동|두산동|황금동|지산동|시지/.test(title) ? '수성구 소식' : '상업용 매물 가이드';
        if (!window.confirm(`아래 글을 홈페이지 [${category}] 게시판에 공개 발행하고 IndexNow 색인을 요청할까요?\n\n제목: ${title}`)) return;

        // Respect manual edits in blog body while keeping cover image + legal 5-element footer
        let publishContent = res.writer.siteMarkdown;
        if (res.writer._blogBodyEdited && res.writer.blogBody) {
            const coverMd = (res.brief.photos && res.brief.photos[0])
                ? `![${title.replace(/[\[\]()]/g, '')}](${res.brief.photos[0]})\n\n`
                : '';
            const editedText = String(res.writer.blogBody).trim();
            const needsFooter = !editedText.includes(_osKnowledge.regNo);
            publishContent = `${coverMd}${editedText}${needsFooter ? `\n\n${buildLegal5FooterMarkdown()}` : ''}`;
        }

        const publishAddress = (res.brief.mode === 'listing' && res.brief.address)
            ? res.brief.address
            : (_osKnowledge.address || '대구광역시 수성구 수성동1가 72-3');
        const publishCoords = (res.brief.mode === 'listing' && Array.isArray(res.brief.coordinates) && res.brief.coordinates.length === 2)
            ? res.brief.coordinates
            : [35.8581, 128.6172];

        const btn = document.getElementById('os-pub-site-btn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 발행 · 색인 중...'; }
        try {
            const saved = await window.savePost({
                title,
                category,
                content: publishContent,
                address: publishAddress,
                coordinates: publishCoords,
                isPrivate: false
            });
            let postObj = (saved && saved.id) ? saved : null;
            if (!postObj) {
                try { postObj = JSON.parse(localStorage.getItem('latest_saved_post') || 'null'); } catch (_) {}
            }
            const bar = document.getElementById('os-site-pub-result');
            if (bar && postObj && postObj.id) {
                const postUrl = `/news-detail?id=${encodeURIComponent(String(postObj.id))}`;
                bar.innerHTML = `<span>✅ 홈페이지 [${osEsc(category)}] 발행 + IndexNow 자동 색인 요청 완료!</span><a href="${osEsc(postUrl)}" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1 rounded-lg bg-[#003891] text-white text-[11px] font-black no-underline">📄 발행 글 보기 ↗</a>`;
                bar.classList.remove('hidden');
            }
            if (typeof window.loadDashboardList === 'function') window.loadDashboardList();
            osToast(`🚀 홈페이지 [${category}] 발행 + IndexNow 색인 요청 완료!`);
        } catch (err) {
            osToast(`❌ 발행 실패: ${(err && err.message) || '설정을 확인해 주세요.'}`);
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    window.osOpenInMediaLibrary = async function () {
        captureApprovalEdits();
        const res = _osRunState.result;
        const bundle = res && res.designer && res.designer.bundle;
        const itemId = bundle && bundle.id;
        if (bundle && (!res.designer.savedToLibrary || res.writer._blogBodyEdited) && typeof window.saveToMediaLibrary === 'function') {
            try {
                const sv = await window.saveToMediaLibrary(bundle, { silent: true });
                if (sv && sv.ok) res.designer.savedToLibrary = true;
            } catch (_) {}
        }
        if (typeof window.openMediaLibraryTab === 'function') {
            window.openMediaLibraryTab(itemId || '', 'card');
            return;
        }
        if (typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('medialib');
        }
    };

    window.osRefreshRoutines = async function () {
        osToast('🔄 GitHub Actions 5개 무인 루틴 최신 상태를 불러오는 중...');
        await fetchAllRoutineStatuses();
        osToast('✅ 24시간 업무 시간표 상태를 최신화했습니다.');
    };

    window.osTriggerRoutine = async function (workflow, hasVercelCron, btnEl) {
        if (!window.confirm(`"${workflow}" 무인 루틴을 지금 즉시 수동 실행할까요?`)) return;
        const orig = btnEl ? btnEl.innerHTML : '';
        if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = '⏳ 실행 요청 중...'; }
        try {
            // 1. Server-side admin-authenticated dispatch (uses Vercel GITHUB_TOKEN securely for all 5 routines!)
            const headers = (typeof window.getAdminAuthHeaders === 'function') ? window.getAdminAuthHeaders() : {};
            if (headers && Object.keys(headers).length > 0) {
                const r = await fetch(`/api/config?action=cron-dispatch&wf=${encodeURIComponent(workflow)}`, { headers });
                if (r.ok) {
                    osToast(`🚀 "${workflow}" 즉시 실행 요청 완료! (약 1~2분 뒤 결과 반영)`);
                    setTimeout(fetchAllRoutineStatuses, 4000);
                    return;
                }
            }
            // 2. Direct GitHub Actions workflow_dispatch with admin github_token
            const cfg = typeof window.loadConfig === 'function' ? await window.loadConfig() : null;
            if (cfg && cfg.github_token) {
                const gh = await fetch(`https://api.github.com/repos/cym10003-cyber/landing-page/actions/workflows/${encodeURIComponent(workflow)}/dispatches`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${cfg.github_token}`,
                        'Accept': 'application/vnd.github+json',
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ ref: 'main' })
                });
                if (gh.status === 204 || gh.ok) {
                    osToast(`🚀 "${workflow}" GitHub Actions 실행 시작!`);
                    setTimeout(fetchAllRoutineStatuses, 4000);
                    return;
                }
            }
            window.open(`https://github.com/cym10003-cyber/landing-page/actions/workflows/${encodeURIComponent(workflow)}`, '_blank', 'noopener,noreferrer');
            osToast('⚙️ GitHub Actions 페이지에서 [Run workflow] 버튼을 눌러 실행해 주세요.');
        } catch (_) {
            window.open(`https://github.com/cym10003-cyber/landing-page/actions/workflows/${encodeURIComponent(workflow)}`, '_blank', 'noopener,noreferrer');
        } finally {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = orig; }
        }
    };

    window.osOpenRoutineResult = function (action) {
        if (action === 'open_medialib' && typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('medialib');
            return;
        }
        if (action === 'open_monitor' && typeof window.switchBrokerSuiteSubTab === 'function') {
            window.switchBrokerSuiteSubTab('monitor');
            return;
        }
        if (action === 'open_issues_briefing') {
            window.open('https://github.com/cym10003-cyber/landing-page/issues?q=label%3Adaily-briefing', '_blank', 'noopener,noreferrer');
            return;
        }
        if (action === 'open_issues_seo') {
            window.open('https://github.com/cym10003-cyber/landing-page/issues?q=label%3Aseo-audit', '_blank', 'noopener,noreferrer');
            return;
        }
        window.open('https://github.com/cym10003-cyber/landing-page/actions', '_blank', 'noopener,noreferrer');
    };

    window.osSaveKnowledgeForm = async function () {
        const val = (id) => {
            const el = document.getElementById(id);
            return el ? el.value : '';
        };
        const btn = document.getElementById('os-save-kb-btn');
        const orig = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '⏳ 저장 중...'; }
        try {
            await saveCompanyKnowledge({
                officeName: val('os-kb-officeName'),
                repName: val('os-kb-repName'),
                regNo: val('os-kb-regNo'),
                address: val('os-kb-address'),
                phone: val('os-kb-phone'),
                tel: val('os-kb-tel'),
                auctionReg: val('os-kb-auctionReg'),
                email: val('os-kb-email'),
                website: val('os-kb-website'),
                blogName: val('os-kb-blogName'),
                instaHandle: val('os-kb-instaHandle'),
                achievements: val('os-kb-achievements').split('\n').map(s => s.trim()).filter(Boolean),
                toneRules: val('os-kb-toneRules'),
                bannedWords: val('os-kb-bannedWords').split(',').map(s => s.trim()).filter(Boolean),
                districtNotes: val('os-kb-districtNotes')
            }, false);
        } finally {
            if (btn) { btn.disabled = false; btn.innerHTML = orig; }
        }
    };

    window.osResetKnowledgeDefault = async function () {
        if (!window.confirm('회사 지식창고를 최가네부동산 공식 기본값으로 복원할까요?')) return;
        _osKnowledge = normalizeKnowledge(DEFAULT_COMPANY_KNOWLEDGE);
        renderKnowledgePanel();
        osToast('↺ 기본값으로 불러왔습니다. [☁️ 클라우드 저장]을 누르면 반영됩니다.');
    };

    window.osExportKnowledgeMd = async function () {
        const md = buildCompanyKnowledgePromptBlock();
        await osCopyText(md, '📋 company-knowledge.md 전문을 클립보드에 복사했습니다! (Gemini·ChatGPT에 붙여넣기 가능)');
    };

    window.mountAiCompanyOsTool = mountAiCompanyOsTool;
})();
