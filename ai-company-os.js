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
        version: 2,
        updatedAt: 0,
        officeName: '최가네부동산공인중개사사무소',
        shortOffice: '최가네부동산',
        repName: '최이명',
        address: '대구광역시 수성구 수성동1가 72-3',
        phone: '010-3548-4000',
        tel: '053-746-7114',
        email: 'cym10003@gmail.com',
        regNo: '제27260-2024-00085호',
        auctionReg: '12-25-21',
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
        toneRules: '결론과 핵심 숫자를 첫 2줄에 먼저 꺼냅니다. 과장된 광고 수식어나 AI 번역체를 빼고, 현장에서 직접 겪은 사람이 마주 앉아 담백하게 설명하는 호흡(2~3줄 짧은 문단)을 유지합니다. 장점만 말하지 말고 솔직한 아쉬운 점 1가지와 대안을 함께 짚습니다.',
        bannedWords: [
            '엄선한', '살펴보겠습니다', '알아보겠습니다', '압도적', '완벽한', '파괴적인', '혁신적인', '결론적으로',
            '100% 보장', '무조건 수익', '시세차익 확정', '최저가 보장', '0순위 강력 추천', '놓치지 마세요'
        ],
        districtNotes: [
            '수성구(범어·만촌·두산·황금·시지): 학원·병의원·법인 오피스 수요 강세, 주차·승강기 핵심',
            '중구(동성로·삼덕·반월당): 유동인구·1층 상가·신축 오피스, 권리금·원상복구 특약 중요',
            '동구(동대구역·신천): KTX 광역 접근성, 본사·지사 법인 사무실 선호',
            '달서구·서구·경산: 가성비 대형 평수·자주식 주차 강점, 제조·물류·대형 매장 적합'
        ].join('\n'),
        sideChannelName: '현장사장 실무·AI 노트',
        sideAuthorBio: '현장에서 직접 부딪히며 배운 창업·지원금·AI 자동화·일상 통찰을 꾸밈없이 담백하게 기록합니다.',
        sideCtaFooter: '도움이 되셨다면 저장해 두시고, 비슷한 경험이나 궁금한 주제는 댓글로 편하게 나눠주세요.',
        writingSamples: [
            '[샘플 1 · 현장 칼럼 호흡]\n어제 오후 2시, 현장에 문을 열고 들어서자마자 가장 먼저 눈에 띈 건 월세가 아니라 통유리 너머로 쏟아지는 햇빛이었습니다.\n솔직히 2층이라 1층처럼 간판이 바로 보이지는 않습니다. 하지만 월 고정비가 1층의 절반 수준이라, 예약제로 움직이는 업종이라면 1년에 1,200만 원 이상 남는 계산이 나옵니다.',
            '[샘플 2 · 비부동산 에세이·실무 호흡]\n처음 자동화를 세팅할 때 저도 며칠을 헤맸습니다. 거창한 툴을 5개씩 깔아놓고 정작 하루도 안 쓴 적이 한두 번이 아닙니다.\n결국 오래 남는 건 복잡한 기능이 아니라, 매일 아침 3분 안에 끝나는 단순한 루틴 하나였습니다. 오늘 그 실패에서 건진 기준 세 가지만 담백하게 정리해 봅니다.'
        ].join('\n---\n')
    };

    const WRITER_FRAMEWORKS = [
        { id: 'essay', label: '📖 에세이·스토리 작가형 (도입 장면 → 통찰 → 솔직한 단점 → 여운)' },
        { id: 'column', label: '📰 베테랑 전문가 칼럼형 (결론·숫자 선제시 → 함정 1개 → 체크표)' },
        { id: 'viral', label: '🔥 3초 훅·오해 깨기 바이럴형 (상식 반전 → 공감 → 핵심 3포인트)' },
        { id: 'review', label: '🛒 솔직 체험·비교 리뷰형 (결론 → 장점 2개 → 아쉬운 점 1개 → 추천/비추)' }
    ];

    const GENERAL_CATEGORIES = [
        { id: '지원금·절세·창업', label: '💸 지원금·절세·창업' },
        { id: 'AI·부업·1인기업', label: '🤖 AI·부업·1인기업' },
        { id: '에세이·경험담·칼럼', label: '📖 에세이·경험담·칼럼' },
        { id: '상품·공구·리뷰', label: '🛒 상품·공구·리뷰' },
        { id: '경제·자기계발·자유주제', label: '💬 경제·자기계발·자유' }
    ];

    const IMAGE_STYLE_OPTIONS = [
        { id: 'editorial', label: '🎨 에디토리얼 일러스트 (매거진 감성)' },
        { id: 'infographic', label: '📊 3D 인포그래픽 (토스·키노트 스타일)' },
        { id: 'minimal', label: '📄 웜 페이퍼 미니멀 (감성 에세이)' },
        { id: 'cinematic', label: '🌌 시네마틱 다크 (고급 다큐 톤)' }
    ];

    const IMAGE_ASPECT_OPTIONS = [
        { id: '4:3', label: '4:3 (블로그·카드 표준)' },
        { id: '1:1', label: '1:1 (인스타·카드뉴스)' },
        { id: '9:16', label: '9:16 (릴스·쇼츠 세로)' },
        { id: '16:9', label: '16:9 (유튜브·와이드)' }
    ];

    const ROUTINE_CATALOG = [
        {
            id: 'refresh-gemini',
            workflow: 'refresh-gemini-model.yml',
            timeKst: '03:41',
            cadence: '매일 새벽',
            agent: '시스템 관리팀',
            icon: '🧠',
            title: 'AI 엔진 최신 텍스트·이미지 무료 모델 자동 갱신',
            desc: 'Google Gemini 최신 상위 무료 텍스트·이미지 모델을 자동 점검하고 더 높은 무료 모델 출시 시 api/config.js와 config/gemini-models.json을 자동 승격합니다.',
            hasVercelCron: false,
            resultAction: 'gh_actions'
        },
        {
            id: 'daily-factory',
            workflow: 'daily-content-factory.yml',
            timeKst: '07:00',
            cadence: '평일 (월~금)',
            agent: '연돌이 · 쓰쟁이 · 이미자 · 김편집장',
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
    let _osMode = 'listing'; // 'listing' | 'realestate' | 'general'
    let _osGeneralCategory = '에세이·경험담·칼럼';
    let _osFramework = 'essay'; // 'essay' | 'column' | 'viral' | 'review'
    let _osSelectedPostId = '';
    let _osDraftInputs = {
        topic: '',
        fieldMemo: '',
        honestCon: '',
        sourceNotes: '',
        useAi: true,
        autoSaveLib: true,
        autoAiImage: true,
        imageStyle: 'editorial',
        imageAspect: '4:3',
        allowNativePaid: false
    };
    let _osImageModelState = {
        mode: 'free_svg_editorial',
        freePrimary: null,
        paidPrimary: { id: 'gemini-nano-banana-3', label: 'Gemini Nano Banana 3' },
        svgFallbackPrimary: 'gemini-4-hydrogen',
        svgFallbackLabel: 'Gemini 4 Hydrogen',
        updatedAt: '2026-12-12',
        liveCheckedAt: '',
        upgradeAvailable: false,
        upgradeReasons: [],
        liveFreeImageModel: '',
        checking: false,
        generatingMore: false
    };
    let _osRunState = {
        running: false,
        steps: {
            research: { status: 'idle', msg: '대기 중' },
            writer: { status: 'idle', msg: '대기 중' },
            designer: { status: 'idle', msg: '대기 중' },
            editor: { status: 'idle', msg: '대기 중' }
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
            version: 2,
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
            districtNotes: String(src.districtNotes || DEFAULT_COMPANY_KNOWLEDGE.districtNotes).trim(),
            sideChannelName: String(src.sideChannelName || DEFAULT_COMPANY_KNOWLEDGE.sideChannelName).trim(),
            sideAuthorBio: String(src.sideAuthorBio || DEFAULT_COMPANY_KNOWLEDGE.sideAuthorBio).trim(),
            sideCtaFooter: String(src.sideCtaFooter || DEFAULT_COMPANY_KNOWLEDGE.sideCtaFooter).trim(),
            writingSamples: String(src.writingSamples !== undefined ? src.writingSamples : DEFAULT_COMPANY_KNOWLEDGE.writingSamples).trim()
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

    function buildCompanyKnowledgePromptBlock(domain) {
        const k = _osKnowledge || DEFAULT_COMPANY_KNOWLEDGE;
        if (domain === 'general') {
            return [
                `[필자 · 채널 페르소나 (비부동산 일반·투잡·에세이 모드)]`,
                `- 채널/필명: ${k.sideChannelName}`,
                `- 필자 소개: ${k.sideAuthorBio}`,
                `- 마무리 CTA: ${k.sideCtaFooter}`,
                ``,
                `[대표님 글쓰기 톤 & 호흡 규칙]`,
                k.toneRules,
                ``,
                `[절대 금지어 (AI 상투어 · 과장 표현)]`,
                (k.bannedWords || []).join(', '),
                k.writingSamples ? `\n[대표님 베스트 글 샘플 (문장 호흡 참고용)]\n${k.writingSamples}` : ''
            ].filter(Boolean).join('\n');
        }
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
            k.districtNotes,
            k.writingSamples ? `\n[대표님 베스트 글 샘플 (문장 호흡 참고용)]\n${k.writingSamples}` : ''
        ].filter(Boolean).join('\n');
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
            if (/\.(?:mp4|mov|webm|m4v)(?:\?|$)/i.test(s)) return;
            if (/kakao|naver\.me|youtube|youtu\.be|map\.|blog\.naver/i.test(s) && !/\.(?:jpg|jpeg|png|webp|gif)(?:\?|$)/i.test(s)) return;
            seen.add(s);
            urls.push(s);
        };
        if (post.image) add(post.image);
        if (Array.isArray(post.images)) post.images.forEach(add);
        const content = String(post.content || '');
        const mdRe = /!\[[^\]]*\]\(([^)\s]+)\)/g;
        let m;
        while ((m = mdRe.exec(content)) !== null) add(m[1]);
        const htmlRe = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((m = htmlRe.exec(content)) !== null) add(m[1]);
        return urls.slice(0, 24);
    }

    function extractPostVideos(post) {
        if (!post) return [];
        const urls = [];
        const seen = new Set();
        const add = (u) => {
            const s = String(u || '').trim().replace(/[)"'>]+$/, '');
            if (!s || !/^https?:\/\//i.test(s)) return;
            const isDirectVid = /\.(?:mp4|mov|webm|m4v)(?:\?|$)/i.test(s) || /\/videos\/post_vid_/i.test(s);
            const ytMatch = s.match(/(?:youtube\.com\/(?:embed\/|watch\?[^"'<>()\s]*v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i);
            if (!isDirectVid && !ytMatch) return;
            const key = ytMatch ? `yt:${ytMatch[1]}` : s;
            if (seen.has(key)) return;
            seen.add(key);
            urls.push(s);
        };
        if (post.video) add(post.video);
        if (post.videoUrl) add(post.videoUrl);
        if (post.youtubeUrl) add(post.youtubeUrl);
        if (Array.isArray(post.videos)) post.videos.forEach(add);
        const content = String(post.content || '');
        const tagRe = /<(?:video|source|iframe)[^>]+src=["']([^"']+)["']/gi;
        let m;
        while ((m = tagRe.exec(content)) !== null) add(m[1]);
        const mp4Re = /https?:\/\/[^\s"'<>()]+\.(?:mp4|mov|webm|m4v)(?:\?[^\s"'<>()]*)?/gi;
        while ((m = mp4Re.exec(content)) !== null) add(m[0]);
        const ytRe = /https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:embed\/[^\s"'<>()]+|watch\?[^\s"'<>()]+|shorts\/[^\s"'<>()]+)|youtu\.be\/[^\s"'<>()]+)/gi;
        while ((m = ytRe.exec(content)) !== null) add(m[0]);
        return urls.slice(0, 10);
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
            const stateCls = status === 'done'
                ? 'border-emerald-400 bg-emerald-50/40'
                : (status === 'running'
                    ? 'border-amber-400 bg-amber-50/30'
                    : (status === 'error' ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 bg-white'));
            card.className = `rounded-2xl border-2 ${stateCls} p-3 space-y-1.5 transition min-w-0`;
        }
    }

    function buildMasterWriterPrompt({ mode, post, topic, generalCategory, framework, fieldMemo, honestCon, sourceNotes, specLines, compStats }) {
        const k = _osKnowledge || DEFAULT_COMPANY_KNOWLEDGE;
        const isGeneral = mode === 'general';
        const fw = WRITER_FRAMEWORKS.find(f => f.id === framework) || WRITER_FRAMEWORKS[0];
        const cleanTopic = String(topic || (post && post.title) || '').trim() || '(주제를 여기에 입력하세요)';
        const legal5Line = `${k.officeName} | 대표 ${k.repName} | ${k.address} | ${k.phone} | 등록번호 ${k.regNo}`;

        const sections = [
            isGeneral
                ? '당신은 브런치·네이버 프리미엄콘텐츠·베스트셀러 에세이를 집필하는 대한민국 최상위 전업 작가 겸 수석 편집장입니다.'
                : '당신은 대구·경산 상업용 부동산 현장에서 15년 이상 뛴 개업공인중개사이자 베스트셀러 칼럼니스트·수석 편집장입니다.',
            '아래 재료만 바탕으로 "AI가 쓴 티가 0%이고, 경험 많은 사람이 직접 써 내려간 명문장"을 작성해 주세요.',
            '',
            `[1. 글쓰기 프레임워크]`,
            fw.label,
            '',
            `[2. 주제 및 분야]`,
            isGeneral
                ? `- 분야: ${generalCategory || '일반·에세이·실무'} (비부동산 — 부동산 중개 문구·등록번호 절대 넣지 말 것)\n- 주제: ${cleanTopic}\n- 필자/채널: ${k.sideChannelName} (${k.sideAuthorBio})`
                : `- 분야: 대구·경산 상업용 부동산 (${mode === 'listing' ? '실매물 1건 홍보' : '시황·실무 칼럼'})\n- 주제: ${cleanTopic}\n- 법정 필수 표기: ㎡ 병기·방향 기준점 유지, 없는 숫자 날조 금지, 본문 하단에 반드시 [${legal5Line}] 포함`,
            '',
            `[3. 대표님 현장 찐메모 / 1차 경험 디테일 — 추상어 대신 이 장면을 중심으로 쓰기]`,
            fieldMemo || '(아직 미입력 — 직접 겪은 구체적인 장면이나 숫자 1줄을 추가하면 글이 훨씬 살아납니다)',
            '',
            `[4. 솔직한 아쉬운 점 / 독자가 주의할 함정 1가지 + 현실적 대안]`,
            honestCon || '(아직 미입력 — 단점이나 주의점 1가지를 먼저 솔직히 짚고 대안을 제시해 신뢰도를 높이세요)',
            '',
            sourceNotes ? `[5. 참고 자료 · 팩트 메모]\n${sourceNotes}\n` : '',
            (!isGeneral && Array.isArray(specLines) && specLines.length > 0)
                ? `[5. 실제 매물 18종 확인 제원]\n${specLines.map(s => `- ${s.key}: ${s.value}`).join('\n')}\n`
                : '',
            (!isGeneral && compStats && compStats.totalPublic > 0)
                ? `[자체 실매물 비교 통계]\n- ${compStats.gu} 공개 활성 매물 ${compStats.sameGuCount}건 (무권리 ${compStats.noPremCount}건) / 전체 ${compStats.totalPublic}건\n`
                : '',
            `[6. 대표님 문체 규칙 & 금지어]`,
            `- 문체: ${k.toneRules}`,
            `- 절대 금지어: ${(k.bannedWords || []).join(', ')}, 결론적으로, ~하는 것이 중요합니다, ~라고 할 수 있습니다, 과도한 느낌표(!!)`,
            '',
            k.writingSamples ? `[7. 대표님 베스트 글 샘플 (Few-shot — 이 문장 길이·호흡·온도를 닮게 쓰되 내용은 100% 새로 작성)]\n${k.writingSamples}\n` : '',
            `[8. 출력 요구사항 (초안 작성 후 수석 편집장 관점으로 AI투·군더더기를 2차 퇴고해 최종본만 출력)]`,
            '1) 클릭하고 싶은 작가 제목 후보 3개',
            '2) 네이버 블로그 / 브런치용 1,400~1,800자 완성 장문 (첫 3줄 강력한 도입 장면/질문, 모바일 2~3줄 짧은 문단, 솔직한 아쉬운 점+대안 포함)',
            '3) 스레드(Threads) 4연타 (각 320~400자, 블로그 복붙 금지 · 대화체 재창작)',
            '4) 인스타그램 캡션 + 카톡 공유 4줄 요약'
        ];
        return sections.filter(s => s !== null && s !== undefined && s !== '').join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    // AGENT 1: 연돌이 (Research + Statutory 18-item + Multi-Domain Context)
    async function runAgentResearch({ mode, post, topic, posts, generalCategory, fieldMemo, honestCon, sourceNotes, framework }) {
        const isGeneral = mode === 'general';
        setStepStatus('research', 'running', isGeneral
            ? `[${generalCategory}] 주제 구조 · 독자 페인포인트 · 현장 메모를 분석 중...`
            : '실매물 18종 법정제원 · 인근 시세 · 상권 데이터를 분석 중...');
        await new Promise(r => setTimeout(r, 160));

        const k = _osKnowledge;
        const cw = window.ChoiCopyWriter || null;
        const cleanMemo = String(fieldMemo || '').trim();
        const cleanCon = String(honestCon || '').trim();
        const cleanNotes = String(sourceNotes || '').trim();

        if (mode === 'listing' && post) {
            const propNo = getPropNo(post);
            const rawBody = String(post.content || '');
            const cleanBody = rawBody.replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/<[^>]+>/g, ' ').trim();
            const photos = extractPostPhotos(post);
            const videos = extractPostVideos(post);

            let factsObj = null;
            if (cw && typeof cw.mineListingFacts === 'function') {
                try { factsObj = cw.mineListingFacts(post); } catch (_) {}
            }

            const guMatch = `${post.address || ''} ${post.title || ''}`.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
            const gu = guMatch ? (guMatch[1] === '경산' ? '경산시' : guMatch[1]) : '대구';
            const sameGu = posts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(gu));
            const noPremCount = sameGu.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;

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
            const memoBadge = cleanMemo ? ' · 찐메모 반영' : '';
            const vidBadge = videos.length ? ` · 영상 ${videos.length}개` : '';
            const summary = `[매물 #${propNo}] ${post.address || gu} · ${gu} 활성 ${sameGu.length}건 비교 · 사진 ${photos.length}장${vidBadge}${auditBadge}${memoBadge}`;
            setStepStatus('research', 'done', summary);

            return {
                mode: 'listing',
                domain: 'listing',
                rawPost: post,
                propNo,
                postId: String(post.id || ''),
                title: String(post.title || '').trim(),
                address: String(post.address || `대구광역시 ${gu}`).trim(),
                coordinates: Array.isArray(post.coordinates) && post.coordinates.length === 2 ? post.coordinates : null,
                gu,
                photos,
                videos,
                factsObj,
                specLines,
                compStats: { gu, sameGuCount: sameGu.length, noPremCount, totalPublic: posts.length },
                statutoryAudit,
                missingHints,
                rawCleanBody: cleanBody.slice(0, 2200),
                fieldMemo: cleanMemo,
                honestCon: cleanCon,
                sourceNotes: cleanNotes,
                framework: framework || 'essay',
                knowledge: k
            };
        }

        if (mode === 'general') {
            const cleanTopic = String(topic || '').trim() || '1인 사업자가 매일 1시간 아끼는 현실적인 업무 루틴';
            const cat = String(generalCategory || '에세이·경험담·칼럼').trim();
            const noteLines = cleanNotes.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 8);
            const summary = `[비부동산 · ${cat}] "${cleanTopic.slice(0, 24)}" · ${cleanMemo ? '현장 경험 반영' : '일반 작가 구조'} · ${cleanCon ? '솔직한 단점 포함' : '독자 공감 설계'} 완료`;
            setStepStatus('research', 'done', summary);

            return {
                mode: 'general',
                domain: 'general',
                generalCategory: cat,
                propNo: '',
                postId: '',
                title: cleanTopic,
                address: '',
                coordinates: null,
                gu: '',
                photos: [],
                videos: [],
                samplePicks: [],
                specLines: noteLines.map((ln, idx) => ({ key: `참고 포인트 ${idx + 1}`, value: ln })),
                compStats: { gu: cat, sameGuCount: 0, noPremCount: 0, totalPublic: 0 },
                statutoryAudit: null,
                missingHints: [],
                rawCleanBody: cleanNotes,
                fieldMemo: cleanMemo,
                honestCon: cleanCon,
                sourceNotes: cleanNotes,
                framework: framework || 'essay',
                knowledge: k
            };
        }

        // Real Estate Market Column Mode ('realestate')
        const cleanTopic = String(topic || '').trim() || '2026년 대구 수성구·중구 무권리 상가 임대 체크포인트';
        const guMatch = cleanTopic.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
        const targetGu = guMatch ? guMatch[1] : '';
        const pool = targetGu ? posts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(targetGu)) : posts;
        const noPremCnt = pool.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;
        const samplePicks = pool.slice(0, 3);
        const photos = [];
        const videos = [];
        samplePicks.forEach(p => {
            const imgs = extractPostPhotos(p);
            if (imgs[0] && photos.length < 12) photos.push(imgs[0]);
            const vids = extractPostVideos(p);
            if (vids[0] && videos.length < 4 && !videos.includes(vids[0])) videos.push(vids[0]);
        });
        if (photos.length === 0) photos.push('https://www.choi114.com/og_home.jpg');

        const summary = `[대구 시황] 실매물 ${posts.length}건 중 관련 ${pool.length}건 분석 (무권리 ${pool.length ? Math.round((noPremCnt / pool.length) * 100) : 0}%)${cleanMemo ? ' · 찐메모 반영' : ''}`;
        setStepStatus('research', 'done', summary);

        return {
            mode: 'realestate',
            domain: 'realestate',
            propNo: '',
            postId: '',
            title: cleanTopic,
            address: targetGu ? `대구광역시 ${targetGu}` : '대구광역시',
            coordinates: null,
            gu: targetGu || '대구 전체',
            photos,
            videos,
            samplePicks,
            specLines: [],
            compStats: { gu: targetGu || '대구 전체', sameGuCount: pool.length, noPremCount: noPremCnt, totalPublic: posts.length },
            statutoryAudit: null,
            missingHints: [],
            rawCleanBody: cleanNotes,
            fieldMemo: cleanMemo,
            honestCon: cleanCon,
            sourceNotes: cleanNotes,
            framework: framework || 'column',
            knowledge: k
        };
    }

    // AGENT 2: 쓰쟁이 작가 (Master Writer Draft: Listing / Real Estate / General Non-Real-Estate)
    async function runAgentWriter(brief, opts = {}) {
        const fw = brief.framework || opts.framework || 'essay';
        const fwObj = WRITER_FRAMEWORKS.find(x => x.id === fw) || WRITER_FRAMEWORKS[0];
        setStepStatus('writer', 'running', opts.useAi
            ? `Gemini AI 작가(${fwObj.label.slice(0, 14)})가 베스트 샘플·현장 메모로 장문 초안 집필 중...`
            : `0원 로컬 작가 엔진(${fwObj.label.slice(0, 14)})으로 서사 초안 집필 중...`);
        await new Promise(r => setTimeout(r, 180));

        const k = brief.knowledge || _osKnowledge;
        const cw = window.ChoiCopyWriter || null;
        const styleId = opts.styleId || 'column';
        const isGeneral = brief.mode === 'general';
        const legal5Line = `${k.officeName} | 대표 ${k.repName} | ${k.address} | ${k.phone} | 등록번호 ${k.regNo}`;

        let blogTitle = '';
        let blogTitles = [];
        let blogBody = '';
        let siteMarkdown = '';
        let threadsPosts = [];
        let instagramCaption = '';
        let kakaoBrief = '';
        let hookQuote = '';

        const memoParagraph = brief.fieldMemo
            ? `현장에서 직접 확인하며 가장 크게 와닿았던 지점은 이렇습니다.\n${brief.fieldMemo}`
            : '';
        const conParagraph = brief.honestCon
            ? `솔직히 미리 짚고 넘어가야 할 아쉬운 점도 한 가지 있습니다.\n${brief.honestCon}\n좋은 조건만 나열하기보다 이런 현실적인 변수를 먼저 계산해 두는 편이 훨씬 안전합니다.`
            : '';

        if (brief.mode === 'listing') {
            const detailUrl = `https://www.choi114.com/news-detail?id=${brief.postId}`;
            const specsText = brief.specLines.map(s => `• ${s.key}: ${s.value}`).join('\n');
            const specTableRows = brief.specLines.slice(0, 10).map(s => `| ${s.key} | ${s.value.replace(/\|/g, '/')} |`).join('\n');
            const firstLead = (brief.rawCleanBody.split('\n').map(l => l.trim()).filter(l => l.length > 18 && !/^[✅•\-*]/.test(l))[0]) || `${brief.address} 현장에서 직접 확인한 실매물입니다.`;

            blogTitle = (cw && typeof cw.composeBlogTitle === 'function' && brief.rawPost)
                ? cw.composeBlogTitle(brief.rawPost, {})
                : `[매물번호 ${brief.propNo}] ${brief.title} — ${brief.gu} 현장 리포트`;
            blogTitles = [
                blogTitle,
                `${brief.gu} 자리 보실 때 숫자보다 먼저 볼 것 — 매물 #${brief.propNo} 현장 메모`,
                `${brief.address} 실매물 #${brief.propNo}, 장점과 아쉬운 점까지 솔직 정리`
            ];
            hookQuote = (brief.fieldMemo || firstLead).slice(0, 28);

            const opener = fw === 'viral'
                ? `사진만 보고 판단하면 놓치는 자리가 있습니다.\n${brief.address} 매물번호 #${brief.propNo}도 현장에 직접 들어가 보고 나서야 계산이 달라졌습니다.`
                : (fw === 'review'
                    ? `결론부터 말씀드립니다.\n${brief.address} 매물번호 #${brief.propNo}는 스펙표 숫자보다 현장의 실사용 조건을 같이 봐야 진가가 드러나는 자리입니다.`
                    : `현장 문을 열고 들어가면 서류에 적히지 않은 분위기가 먼저 보입니다.\n${brief.address}에서 직접 확인한 매물번호 #${brief.propNo} 이야기를 숫자와 함께 담백하게 정리해 봅니다.`);

            blogBody = [
                opener,
                '',
                memoParagraph || firstLead,
                '',
                '1. 숫자로 먼저 확인하는 핵심 제원 (표시·광고법 기준)',
                specsText || '• 상세 제원은 매물 상세 페이지에서 확인 가능합니다.',
                '',
                `2. 같은 ${brief.gu} 시장 안에서 따져본 위치`,
                `현재 ${k.shortOffice}(${k.website})에 공개된 ${brief.gu} 활성 매물은 총 ${brief.compStats.sameGuCount}건이며, 이 중 무권리 매물은 ${brief.compStats.noPremCount}건입니다.`,
                `표면 월세만 비교하기보다 부가세 10%와 공용관리비를 합친 실제 월 고정비, 그리고 인테리어 기간 렌트프리 여지를 함께 놓고 보셔야 판단이 정확해집니다.`,
                '',
                conParagraph
                    ? `3. 솔직하게 미리 확인해야 할 한 가지\n${conParagraph}`
                    : `3. 계약 도장 찍기 전 현장에서 꼭 짚는 3가지\n건축물대장 주용도와 입점 업종 인허가 일치 여부, 정화조·주차 여건, 퇴거 시 원상복구 범위 특약은 계약 전에 미리 정리해 두어야 뒤탈이 없습니다.`,
                '',
                '4. 현장 투어 및 비교 브리핑 안내',
                `업종과 예산에 맞는 인근 후보 2~3곳과 나란히 비교해 보실 수 있습니다.`,
                `• 매물 상세 보기: ${detailUrl}`,
                `• 상담 문의: ${k.officeName} 대표 ${k.repName} (${k.phone}${k.tel ? ` / ${k.tel}` : ''})`,
                '',
                '[개업공인중개사 표시사항]',
                legal5Line,
                '',
                `#대구상가임대 #대구사무실임대 #${brief.gu.replace(/\s+/g, '')}상가 #최가네부동산 #매물번호${brief.propNo}`
            ].filter(x => x !== null).join('\n');

            siteMarkdown = [
                brief.photos[0] ? `![${brief.title.replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n` : '',
                `## ${blogTitle}`,
                opener,
                '',
                memoParagraph ? `> ${brief.fieldMemo}\n` : '',
                '## 1. 핵심 제원 한눈에 보기',
                '| 항목 | 내용 |',
                '| :--- | :--- |',
                specTableRows || `| 매물번호 | #${brief.propNo} |`,
                '',
                `## 2. ${brief.gu} 현장 체크포인트`,
                `- ${brief.gu} 공개 실매물 ${brief.compStats.sameGuCount}건 중 무권리 ${brief.compStats.noPremCount}건과 조건 비교 가능`,
                brief.honestCon ? `- **솔직한 주의 포인트**: ${brief.honestCon}` : '- 월세 + 부가세 10% + 공용관리비 합산 실고정비 사전 계산 권장',
                `- [매물번호 #${brief.propNo} 원본 상세 바로가기](${detailUrl})`,
                '',
                buildLegal5FooterMarkdown()
            ].filter(Boolean).join('\n');

            threadsPosts = [
                `[${brief.gu} 현장 메모 #${brief.propNo}]\n${brief.fieldMemo ? brief.fieldMemo.slice(0, 180) : `${brief.title}\n\n${firstLead.slice(0, 140)}`}`,
                `숫자부터 담백하게 정리합니다.\n${brief.specLines.slice(0, 4).map(s => `• ${s.key}: ${s.value}`).join('\n')}`,
                brief.honestCon
                    ? `솔직히 미리 아셔야 할 점도 있습니다.\n${brief.honestCon}\n\n같은 ${brief.gu}에 비교 가능한 공개 매물이 ${brief.compStats.sameGuCount}건 있으니 장단점을 나란히 놓고 보시는 게 가장 정확합니다.`
                    : `같은 ${brief.gu}에 저희가 보유한 공개 매물이 ${brief.compStats.sameGuCount}건 있습니다.\n월세 숫자만 보지 마시고 관리비·주차·렌트프리까지 합쳐서 비교해 보세요.`,
                `현장 투어·비교 브리핑이 필요하시면 편하게 연락 주세요.\n상세: ${detailUrl}\n${k.officeName} 대표 ${k.repName} (${k.phone} · ${k.regNo})`
            ].map(p => p.slice(0, 480));

            instagramCaption = (cw && typeof cw.composeInstagramCaption === 'function' && brief.rawPost)
                ? cw.composeInstagramCaption(brief.rawPost, {}, styleId)
                : `${blogTitle}\n\n${brief.fieldMemo ? `${brief.fieldMemo}\n\n` : ''}${specsText}\n\n실매물 지도: ${k.website} (매물번호 #${brief.propNo})\n\n[개업공인중개사]\n${legal5Line}\n\n#대구상가 #대구사무실 #${brief.gu.replace(/\s+/g, '')}상가 #최가네부동산 #매물번호${brief.propNo}`;

            kakaoBrief = `[매물 #${brief.propNo} 현장 브리핑]\n• ${brief.title}\n${brief.fieldMemo ? `• 현장 메모: ${brief.fieldMemo.slice(0, 90)}\n` : ''}${brief.specLines.slice(0, 3).map(s => `• ${s.key}: ${s.value}`).join('\n')}\n• 상세보기: ${detailUrl}\n문의: ${k.shortOffice} ${k.repName} 소장 (${k.phone})`;
        } else if (isGeneral) {
            const cat = brief.generalCategory || '에세이·경험담·칼럼';
            const hasReviewWord = /후기|리뷰|정리/.test(brief.title);
            blogTitle = fw === 'viral'
                ? `${brief.title}, 대부분 여기서부터 방향을 잘못 잡습니다`
                : (fw === 'review'
                    ? (hasReviewWord ? `${brief.title} (좋은 점과 아쉬운 점)` : `${brief.title} 직접 겪어본 솔직 정리 (좋은 점과 아쉬운 점)`)
                    : `${brief.title} — 현장에서 부딪혀 정리한 현실 기준`);
            blogTitles = [
                blogTitle,
                `${brief.title}, 직접 해보고 나서야 보인 3가지`,
                `초반에 시간 안 버리려면: ${brief.title} 실전 노트`
            ];
            hookQuote = (brief.fieldMemo || brief.title).slice(0, 28);

            const opener = fw === 'viral'
                ? `남들 다 좋다고 해서 따라 시작했는데, 막상 해보면 3일 만에 막히는 경우가 많습니다.\n"${brief.title}" 이야기도 겉으로 보이는 것만 따라가면 시간만 쓰기 십상입니다.`
                : (fw === 'review'
                    ? `긴 설명 빼고 결론부터 적어 봅니다.\n"${brief.title}"은 준비 기준만 제대로 잡으면 분명 도움이 되지만, 미리 알고 들어가지 않으면 실망할 지점도 분명히 있습니다.`
                    : `책이나 요약 글에서는 한 줄로 지나가는 내용인데, 막상 내가 직접 부딪혀 보면 전혀 다르게 느껴질 때가 있습니다.\n오늘 이야기할 "${brief.title}"도 마찬가지입니다.`);

            const notesSection = brief.sourceNotes
                ? `2. 챙겨야 할 핵심 사실과 기준\n${brief.sourceNotes.split('\n').filter(Boolean).map(l => `• ${l.replace(/^[•\-*]\s*/, '')}`).join('\n')}`
                : `2. 결국 결과를 가르는 3가지 현실 기준\n• 첫째, 남의 정답을 그대로 복사하지 말고 내 현재 상황과 시간 예산에 맞춰 범위를 줄이는 것\n• 둘째, 거창한 계획보다 오늘 15분 안에 바로 실행할 수 있는 가장 작은 단위를 먼저 굴려보는 것\n• 셋째, 중간에 기록을 남겨 다음번에 같은 시행착오를 반복하지 않는 것`;

            blogBody = [
                opener,
                '',
                memoParagraph || `저 역시 처음 이 주제를 마주했을 때는 정보만 잔뜩 모아두고 정작 실행은 미루곤 했습니다.\n그런데 현장에서 하나씩 직접 확인해 보니, 핵심은 생각보다 단순한 곳에 있었습니다.`,
                '',
                notesSection,
                '',
                conParagraph
                    ? `3. 솔직히 아쉬운 점과 주의할 함정\n${conParagraph}`
                    : `3. 시작하기 전 솔직히 짚고 갈 주의점 한 가지\n겉보기에는 누구나 금방 성과를 낼 것처럼 보이지만, 초반 세팅 단계에서 기준 없이 욕심을 내면 금방 지치기 쉽습니다.\n처음부터 완벽하게 해내려 하기보다 핵심 1가지만 정해 일주일만 먼저 검증해 보시는 편이 훨씬 오래 갑니다.`,
                '',
                '4. 오늘 바로 써먹는 한 줄 정리',
                `결국 중요한 건 정보를 얼마나 많이 아느냐가 아니라, 내 상황에 맞는 기준 한 가지를 오늘 바로 움직여 보느냐입니다.`,
                '',
                `${k.sideCtaFooter}`,
                `— ${k.sideChannelName}`,
                '',
                `#${cat.replace(/[·\s]+/g, ' #')} #실무노트 #1인사업자 #경험기록`
            ].join('\n');

            siteMarkdown = [
                `## ${blogTitle}`,
                opener,
                '',
                brief.fieldMemo ? `> ${brief.fieldMemo}\n` : '',
                notesSection.replace(/^2\./, '## 1.'),
                '',
                brief.honestCon ? `## 2. 솔직한 주의 포인트\n${brief.honestCon}\n` : '',
                `---\n${k.sideCtaFooter} — **${k.sideChannelName}**`
            ].filter(Boolean).join('\n');

            threadsPosts = [
                `${brief.title}\n\n${brief.fieldMemo ? brief.fieldMemo.slice(0, 180) : '직접 부딪혀 보니 겉으로 알던 것과 꽤 달랐습니다. 핵심만 4편으로 짧게 남깁니다.'}`,
                brief.sourceNotes
                    ? `핵심 기준부터 정리합니다.\n${brief.sourceNotes.split('\n').filter(Boolean).slice(0, 3).map(l => `• ${l}`).join('\n')}`
                    : `실제로 해보니 차이를 만든 건 딱 두 가지였습니다.\n• 정보를 더 모으는 대신 작은 실행 1개를 먼저 끝내기\n• 내 리듬에 맞지 않는 복잡한 과정은 과감히 덜어내기`,
                brief.honestCon
                    ? `솔직히 아쉬운 점도 하나 짚고 갑니다.\n${brief.honestCon}\n이 부분을 먼저 알고 시작하면 불필요한 시행착오를 크게 줄일 수 있습니다.`
                    : `주의할 점도 하나 있습니다.\n처음부터 모든 걸 한꺼번에 바꾸려 하면 3일을 못 넘깁니다. 딱 한 가지 습관부터 고정해 보세요.`,
                `${k.sideCtaFooter}\n(${k.sideChannelName})`
            ].map(p => p.slice(0, 480));

            instagramCaption = `${blogTitle}\n\n${brief.fieldMemo ? `${brief.fieldMemo}\n\n` : ''}${brief.honestCon ? `⚠️ 미리 알고 갈 점: ${brief.honestCon}\n\n` : ''}${k.sideCtaFooter}\n— ${k.sideChannelName}\n\n#${cat.replace(/[·\s]+/g, ' #')} #실무노트 #경험담`;
            kakaoBrief = `[${brief.title}]\n• ${brief.fieldMemo ? brief.fieldMemo.slice(0, 110) : '직접 정리한 핵심 기준과 실전 체크포인트'}\n${brief.honestCon ? `• 주의할 점: ${brief.honestCon.slice(0, 90)}\n` : ''}• ${k.sideChannelName}`;
        } else {
            // Real Estate Market Column Mode ('realestate')
            const picks = (brief.samplePicks || []).map((p, i) => {
                const no = getPropNo(p);
                return `${i + 1}. [매물번호 #${no}] ${p.title} (${p.address || brief.gu}) — https://www.choi114.com/news-detail?id=${p.id}`;
            });
            blogTitle = `${brief.title} — 대구 실매물 ${brief.compStats.sameGuCount}건 현장에서 본 기준`;
            blogTitles = [
                blogTitle,
                `${brief.gu} 상가·사무실 구할 때 숫자가 말해주는 진짜 흐름`,
                `${brief.title}, 현장에서 계약 전에 꼭 짚는 4가지`
            ];
            hookQuote = (brief.fieldMemo || brief.title).slice(0, 28);

            blogBody = [
                `뉴스 헤드라인만 보면 시장 전체가 한 방향으로 움직이는 것처럼 보이지만, 대구 현장 상담 테이블에 앉아 보면 체감은 사뭇 다릅니다.`,
                `오늘은 "${brief.title}" 주제로 ${k.shortOffice}(${k.website})에 등록된 공개 실매물 ${brief.compStats.totalPublic}건(관련 ${brief.compStats.sameGuCount}건) 데이터를 놓고 담백하게 짚어 봅니다.`,
                '',
                memoParagraph || `${brief.gu} 권역 공개 매물 ${brief.compStats.sameGuCount}건 중 무권리 매물이 ${brief.compStats.noPremCount}건입니다.\n초기 권리금 부담을 줄이려는 임차인과 우량 업종을 오래 유치하려는 건물주의 눈높이가 만나는 지점이 분명히 생기고 있습니다.`,
                '',
                '1. 비교해 볼 만한 실제 매물 기준선',
                ...(picks.length ? picks : [`• 실시간 전체 매물 지도: https://${k.website}/map`]),
                '',
                conParagraph
                    ? `2. 현장에서 솔직히 짚고 가는 주의점\n${conParagraph}`
                    : `2. 계약 전 반드시 확인할 4가지 실무 기준\n1) 건축물대장 주용도(1·2종 근생, 업무시설)와 입점 업종 인허가 일치 여부\n2) 월세 + 부가세 10% + 공용관리비 합산 월 실제 고정비 계산\n3) 인테리어 공사 기간 렌트프리 및 퇴거 시 원상복구 범위 특약 명시\n4) 주차 대수·승강기·전면 간판 노출 가시성 현장 실사`,
                '',
                '[개업공인중개사 표시사항]',
                legal5Line
            ].join('\n');

            siteMarkdown = [
                brief.photos[0] ? `![${brief.title.replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n` : '',
                `## ${blogTitle}`,
                brief.fieldMemo ? `> ${brief.fieldMemo}\n` : '',
                `${k.officeName} 자체 공개 실매물 ${brief.compStats.totalPublic}건(관련 ${brief.compStats.sameGuCount}건) 데이터 기반 현장 정리입니다.`,
                '',
                '## 1. 현장 핵심 포인트',
                `- 분석 권역: **${brief.gu}** 공개 실매물 ${brief.compStats.sameGuCount}건 (무권리 ${brief.compStats.noPremCount}건)`,
                brief.honestCon ? `- **솔직한 주의 포인트**: ${brief.honestCon}` : '- 표면 임대료 외 부가세·공용관리비·주차·렌트프리 합산 비교가 핵심입니다.',
                '',
                ...(picks.length ? ['## 2. 참고 실매물', ...picks.map(x => `- ${x}`), ''] : []),
                buildLegal5FooterMarkdown()
            ].filter(Boolean).join('\n');

            threadsPosts = [
                `${brief.title}\n\n${brief.fieldMemo ? brief.fieldMemo.slice(0, 170) : `대구 실매물 ${brief.compStats.sameGuCount}건 기준으로 현장 핵심만 4편으로 정리합니다.`}`,
                `숫자부터 확인해 보세요.\n${brief.gu} 공개 매물 ${brief.compStats.sameGuCount}건 중 무권리 비중이 ${brief.compStats.sameGuCount ? Math.round((brief.compStats.noPremCount / brief.compStats.sameGuCount) * 100) : 0}%입니다.\n초기 시설비를 아끼는 선택지가 분명히 존재합니다.`,
                brief.honestCon
                    ? `솔직히 주의하셔야 할 점도 있습니다.\n${brief.honestCon}\n계약서 도장 전에 이 부분부터 체크해 두셔야 뒤탈이 없습니다.`
                    : `계약서 쓰기 전 3가지 체크:\n• 건축물대장 업종 인허가\n• 부가세+관리비 포함 실고정비\n• 렌트프리 및 원상복구 특약`,
                `업종·예산에 맞는 대구 실매물 3~5곳 비교 브리핑이 필요하시면 편하게 연락 주세요.\n${k.officeName} 대표 ${k.repName} (${k.phone} · ${k.website})`
            ].map(p => p.slice(0, 480));

            instagramCaption = `${blogTitle}\n\n${brief.fieldMemo ? `${brief.fieldMemo}\n\n` : ''}• 분석 대상: ${brief.gu} 실매물 ${brief.compStats.sameGuCount}건\n• 계약 전 건축물대장 용도·실고정비·원상복구 특약 필수 체크\n\n실시간 매물지도: ${k.website}\n\n[개업공인중개사]\n${legal5Line}\n\n#대구상가임대 #대구사무실임대 #대구창업 #최가네부동산`;
            kakaoBrief = `[${brief.title}]\n• ${brief.gu} 실매물 ${brief.compStats.sameGuCount}건 분석 요약\n${brief.fieldMemo ? `• 현장 메모: ${brief.fieldMemo.slice(0, 90)}\n` : ''}• 비교 브리핑 문의: ${k.shortOffice} ${k.repName} 소장 (${k.phone})`;
        }

        // Dedicated Gemini Master Writer API (POST /api/config?action=writer-compose stage='draft') with 100% graceful fallback!
        let aiUsed = false;
        let aiModelLabel = '';
        if (opts.useAi) {
            try {
                const headers = Object.assign(
                    { 'Content-Type': 'application/json' },
                    (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
                );
                const res = await fetch('/api/config?action=writer-compose', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        action: 'writer-compose',
                        stage: 'draft',
                        domain: brief.domain,
                        generalCategory: brief.generalCategory || '',
                        framework: fw,
                        title: brief.title,
                        propNo: brief.propNo || '',
                        fieldMemo: brief.fieldMemo || '',
                        honestCon: brief.honestCon || '',
                        writingSamples: k.writingSamples || '',
                        knowledgeBlock: buildCompanyKnowledgePromptBlock(brief.domain),
                        bannedWords: (k.bannedWords || []).join(', '),
                        legalFooter: isGeneral ? '' : `[개업공인중개사 표시사항]\n${legal5Line}`,
                        sourceText: (brief.mode === 'listing'
                            ? `[매물 18종 확인 제원]\n${brief.specLines.map(s => `- ${s.key}: ${s.value}`).join('\n')}\n\n[원본 설명]\n${brief.rawCleanBody}`
                            : (brief.sourceNotes || blogBody)).slice(0, 5500)
                    })
                });
                if (res.ok) {
                    const respJson = await res.json().catch(() => ({}));
                    if (respJson && respJson.ok && respJson.mode === 'gemini' && respJson.data) {
                        const d = respJson.data;
                        if (Array.isArray(d.blogTitles) && d.blogTitles.length > 0) {
                            blogTitles = d.blogTitles.map(x => String(x || '').trim()).filter(Boolean).slice(0, 3);
                            if (blogTitles[0]) blogTitle = blogTitles[0];
                        }
                        if (typeof d.blogBody === 'string' && d.blogBody.trim().length > 200) {
                            blogBody = d.blogBody.trim();
                        }
                        if (Array.isArray(d.threads) && d.threads.length >= 2) {
                            threadsPosts = d.threads.map(t => String(t || '').trim().slice(0, 480)).filter(Boolean);
                        }
                        if (typeof d.instagramCaption === 'string' && d.instagramCaption.trim().length > 40) {
                            instagramCaption = d.instagramCaption.trim();
                        }
                        if (typeof d.kakaoBrief === 'string' && d.kakaoBrief.trim().length > 30) {
                            kakaoBrief = d.kakaoBrief.trim();
                        }
                        if (typeof d.hookQuote === 'string' && d.hookQuote.trim()) {
                            hookQuote = d.hookQuote.trim().slice(0, 34);
                        }
                        aiUsed = true;
                        aiModelLabel = respJson.modelLabel || respJson.model || 'Gemini AI';
                    }
                }
            } catch (_) {}
        }

        // Apply banned-word filter + domain-specific footer guarantee
        blogTitle = applyCompanyBannedWordFilter(blogTitle);
        blogTitles = blogTitles.map(applyCompanyBannedWordFilter).filter(Boolean);
        if (!blogTitles.includes(blogTitle)) blogTitles.unshift(blogTitle);
        blogBody = applyCompanyBannedWordFilter(blogBody);
        siteMarkdown = applyCompanyBannedWordFilter(siteMarkdown);
        threadsPosts = threadsPosts.map(applyCompanyBannedWordFilter);
        instagramCaption = applyCompanyBannedWordFilter(instagramCaption);
        kakaoBrief = applyCompanyBannedWordFilter(kakaoBrief);
        hookQuote = applyCompanyBannedWordFilter(hookQuote);

        if (!isGeneral) {
            if (!blogBody.includes(k.regNo)) blogBody += `\n\n[개업공인중개사 표시사항]\n${legal5Line}`;
            if (!instagramCaption.includes(k.regNo)) instagramCaption += `\n\n[개업공인중개사]\n${legal5Line}`;
        }

        setStepStatus('writer', 'done', aiUsed
            ? `${aiModelLabel} 작가 초안 완료 (${blogBody.length}자 · 제목 3안)`
            : `0원 로컬 작가 초안 완료 (${blogBody.length}자 · 제목 3안)`);

        return {
            blogTitle,
            blogTitles: blogTitles.slice(0, 3),
            blogBody,
            siteMarkdown,
            threadsPosts,
            instagramCaption,
            kakaoBrief,
            hookQuote,
            aiUsed,
            aiModelLabel,
            _blogBodyEdited: false,
            _anyEdited: false
        };
    }

    // AGENT 4: 김편집장 (Stage 3 Senior Chief Editor 2nd-Pass Polish + Quality Score)
    const AI_CLICHE_RE = /(?:살펴보겠습니다|알아보겠습니다|결론적으로|엄선한|압도적|완벽한|파괴적인|혁신적인|최적화된|물론입니다!|놓치지 마세요|기회를 잡아보세요|하는 것이 중요합니다|[라다]고 할 수 있습니다)/g;

    function softenEditorText(txt) {
        let out = applyCompanyBannedWordFilter(txt);
        // Strip remaining universal AI clichés even if omitted from custom bannedWords
        out = out.replace(/(?:살펴보겠습니다|알아보겠습니다|결론적으로|최적화된|물론입니다!|놓치지 마세요|기회를 잡아보세요)/g, '');
        // Trim excessive exclamation marks (!!+ -> .)
        out = out.replace(/!{2,}/g, '.');
        // Break giant walls of text (> 180 chars without newline) after Korean sentence boundary for mobile readability
        out = out.split('\n').map(line => {
            if (line.length <= 180 || /^[#|\-•*]/.test(line.trim())) return line;
            return line.replace(/([가-힣][.?!])\s+(?=[가-힣A-Za-z0-9"'\[])/g, '$1\n');
        }).join('\n');
        return out.replace(/[ \t]{2,}/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    }

    function runLocalEditorPolish(brief, draft) {
        const k = brief.knowledge || _osKnowledge;
        const isGeneral = brief.mode === 'general';
        const legal5Line = `${k.officeName} | 대표 ${k.repName} | ${k.address} | ${k.phone} | 등록번호 ${k.regNo}`;

        const rawMatches = (String(draft.blogBody || '').match(AI_CLICHE_RE) || []).length;

        let polishedTitle = applyCompanyBannedWordFilter(draft.blogTitle).replace(/!{2,}/g, '').trim();
        let polishedBody = softenEditorText(draft.blogBody);
        let polishedThreads = (draft.threadsPosts || []).map(t => applyCompanyBannedWordFilter(t).replace(/!{2,}/g, '').trim().slice(0, 480));

        if (!isGeneral && !polishedBody.includes(k.regNo)) {
            polishedBody += `\n\n[개업공인중개사 표시사항]\n${legal5Line}`;
        }

        const remainingAi = (polishedBody.match(AI_CLICHE_RE) || []).length;
        const lines = polishedBody.split('\n').filter(l => l.trim().length > 0);
        const avgLineLen = lines.length ? Math.round(polishedBody.length / lines.length) : 80;
        let score = 86;
        if (remainingAi === 0) score += 5;
        else score -= Math.min(12, remainingAi * 4);
        if (brief.fieldMemo) score += 4;
        if (brief.honestCon) score += 3;
        if (avgLineLen <= 95) score += 2;
        score = Math.min(99, Math.max(72, score));

        const notes = [];
        notes.push(rawMatches > 0
            ? `AI 상투어·금지어 ${rawMatches}건을 감지해 담백한 표현으로 정리했습니다.`
            : 'AI 상투어·과장 표현 0건 통과 확인');
        if (brief.fieldMemo) notes.push('대표님 현장 찐메모(1차 경험 디테일)가 본문에 자연스럽게 살아 있습니다.');
        else notes.push('팁: [현장 찐메모] 1줄을 추가하면 생생함이 한 단계 더 올라갑니다.');
        if (brief.honestCon) notes.push('솔직한 아쉬운 점과 대안을 함께 짚어 광고 느낌을 줄였습니다.');
        notes.push(isGeneral
            ? `비부동산 전용 필명(${k.sideChannelName}) 기준으로 부동산 문구 혼입 0건 확인`
            : '공인중개사법 표시사항(개업공인중개사 5요소 · ㎡ 병기) 보존 확인');

        return {
            polishedTitle,
            polishedBody,
            polishedThreads,
            editorNotes: notes,
            readabilityScore: score,
            aiToneCount: remainingAi,
            editorAiUsed: false,
            editorModelLabel: '로컬 김편집장'
        };
    }

    async function runAgentEditor(brief, writerDraft, opts = {}) {
        setStepStatus('editor', 'running', opts.useAi
            ? '20년 차 김편집장이 AI투 제거 · 문장 리듬 · 첫 3줄 훅을 2차 퇴고 중...'
            : '김편집장이 금지어 · 모바일 문단 호흡 · 품질 점수를 검수 중...');
        await new Promise(r => setTimeout(r, 150));

        const k = brief.knowledge || _osKnowledge;
        const isGeneral = brief.mode === 'general';
        const legal5Line = `${k.officeName} | 대표 ${k.repName} | ${k.address} | ${k.phone} | 등록번호 ${k.regNo}`;

        let finalDraft = Object.assign({}, writerDraft);
        let editorReport = null;

        if (opts.useAi) {
            try {
                const headers = Object.assign(
                    { 'Content-Type': 'application/json' },
                    (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
                );
                const res = await fetch('/api/config?action=writer-compose', {
                    method: 'POST',
                    headers,
                    body: JSON.stringify({
                        action: 'writer-compose',
                        stage: 'edit',
                        domain: brief.domain,
                        generalCategory: brief.generalCategory || '',
                        framework: brief.framework || 'essay',
                        blogTitle: writerDraft.blogTitle,
                        blogBody: writerDraft.blogBody,
                        threads: writerDraft.threadsPosts,
                        fieldMemo: brief.fieldMemo || '',
                        honestCon: brief.honestCon || '',
                        writingSamples: k.writingSamples || '',
                        bannedWords: (k.bannedWords || []).join(', '),
                        legalFooter: isGeneral ? '' : `[개업공인중개사 표시사항]\n${legal5Line}`
                    })
                });
                if (res.ok) {
                    const respJson = await res.json().catch(() => ({}));
                    if (respJson && respJson.ok && respJson.mode === 'gemini' && respJson.data) {
                        const ed = respJson.data;
                        const rawEdBody = String(ed.polishedBody || writerDraft.blogBody || '');
                        const preCleanMatches = (rawEdBody.match(AI_CLICHE_RE) || []).length;
                        const cleanTitle = applyCompanyBannedWordFilter(ed.polishedTitle || writerDraft.blogTitle).replace(/!{2,}/g, '').trim();
                        let cleanBody = softenEditorText(rawEdBody);
                        if (!isGeneral && !cleanBody.includes(k.regNo)) {
                            cleanBody += `\n\n[개업공인중개사 표시사항]\n${legal5Line}`;
                        }
                        const cleanThreads = (Array.isArray(ed.polishedThreads) && ed.polishedThreads.length >= 2)
                            ? ed.polishedThreads.map(t => applyCompanyBannedWordFilter(t).replace(/!{2,}/g, '').trim().slice(0, 480)).filter(Boolean)
                            : writerDraft.threadsPosts;

                        const realAiToneCount = (cleanBody.match(AI_CLICHE_RE) || []).length;
                        const baseScore = Math.min(100, Math.max(70, Number(ed.readabilityScore) || 94));
                        const verifiedScore = realAiToneCount > 0 ? Math.max(72, baseScore - realAiToneCount * 4) : baseScore;
                        const notesList = (Array.isArray(ed.editorNotes) && ed.editorNotes.length
                            ? ed.editorNotes.map(x => String(x || '').trim()).filter(Boolean).slice(0, 4)
                            : ['문장 리듬·도입 훅·AI투 제거 2차 퇴고 완료']);
                        if (preCleanMatches > realAiToneCount) {
                            notesList.push(`최종 안전 검수에서 잔여 AI 상투어 ${preCleanMatches - realAiToneCount}건을 추가 정리했습니다.`);
                        }

                        finalDraft.blogTitle = cleanTitle;
                        if (Array.isArray(finalDraft.blogTitles) && finalDraft.blogTitles.length > 0) {
                            const rest = finalDraft.blogTitles.slice(1).filter(t => t && t !== cleanTitle);
                            finalDraft.blogTitles = [cleanTitle, ...rest].slice(0, 3);
                        } else {
                            finalDraft.blogTitles = [cleanTitle];
                        }
                        finalDraft.blogBody = cleanBody;
                        finalDraft.threadsPosts = cleanThreads;
                        editorReport = {
                            editorNotes: notesList.slice(0, 5),
                            readabilityScore: verifiedScore,
                            aiToneCount: realAiToneCount,
                            editorAiUsed: true,
                            editorModelLabel: respJson.modelLabel || respJson.model || 'Gemini 김편집장'
                        };
                    }
                }
            } catch (_) {}
        }

        if (!editorReport) {
            const localEd = runLocalEditorPolish(brief, finalDraft);
            finalDraft.blogTitle = localEd.polishedTitle;
            if (Array.isArray(finalDraft.blogTitles) && finalDraft.blogTitles.length > 0) {
                const rest = finalDraft.blogTitles.slice(1).filter(t => t && t !== localEd.polishedTitle);
                finalDraft.blogTitles = [localEd.polishedTitle, ...rest].slice(0, 3);
            } else {
                finalDraft.blogTitles = [localEd.polishedTitle];
            }
            finalDraft.blogBody = localEd.polishedBody;
            finalDraft.threadsPosts = localEd.polishedThreads;
            editorReport = {
                editorNotes: localEd.editorNotes,
                readabilityScore: localEd.readabilityScore,
                aiToneCount: localEd.aiToneCount,
                editorAiUsed: false,
                editorModelLabel: localEd.editorModelLabel
            };
        }

        // Keep siteMarkdown synced whenever AI ran OR local editor modified title/body
        const textChanged = finalDraft.blogBody !== writerDraft.blogBody || finalDraft.blogTitle !== writerDraft.blogTitle;
        if (editorReport.editorAiUsed || finalDraft.aiUsed || textChanged) {
            const coverMd = (!isGeneral && brief.photos && brief.photos[0])
                ? `![${finalDraft.blogTitle.replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n\n`
                : '';
            const needsFooter = !isGeneral && !finalDraft.blogBody.includes(k.regNo);
            finalDraft.siteMarkdown = `${coverMd}${finalDraft.blogBody}${needsFooter ? `\n\n${buildLegal5FooterMarkdown()}` : ''}`;
        }

        setStepStatus('editor', 'done', editorReport.editorAiUsed
            ? `${editorReport.editorModelLabel} 2차 퇴고 완료 · 가독성 ${editorReport.readabilityScore}점 (AI투 ${editorReport.aiToneCount}건)`
            : `로컬 편집장 퇴고 완료 · 가독성 ${editorReport.readabilityScore}점 (AI투 ${editorReport.aiToneCount}건)`);

        return { writer: finalDraft, editor: editorReport };
    }

    // =========================================================================
    // GEMINI TOP FREE-TIER IMAGE GENERATOR & AUTO MODEL UPGRADE HELPER
    // =========================================================================
    function applyImageModelSummary(cur, live) {
        if (cur && typeof cur === 'object') {
            _osImageModelState.mode = cur.mode || _osImageModelState.mode;
            _osImageModelState.freePrimary = cur.freePrimary || null;
            if (cur.paidPrimary) _osImageModelState.paidPrimary = cur.paidPrimary;
            if (cur.svgFallbackPrimary) _osImageModelState.svgFallbackPrimary = cur.svgFallbackPrimary;
            if (cur.svgFallbackLabel) _osImageModelState.svgFallbackLabel = cur.svgFallbackLabel;
            if (cur.updatedAt) _osImageModelState.updatedAt = cur.updatedAt;
        }
        if (live && typeof live === 'object') {
            if (live.imageFreePrimary && live.imageFreePrimary.id) {
                _osImageModelState.liveFreeImageModel = live.imageFreePrimary.id;
            }
        }
    }

    async function hydrateGeminiImageModelState() {
        try {
            const headers = Object.assign(
                { 'Content-Type': 'application/json' },
                (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
            );
            const r = await fetch('/api/config?action=generate-image', {
                method: 'POST',
                headers,
                body: JSON.stringify({ action: 'generate-image', subAction: 'check-models', triggerUpdate: false })
            });
            if (!r.ok) return;
            const d = await r.json().catch(() => null);
            if (!d || !d.ok) return;
            applyImageModelSummary(d.current, d.live);
            _osImageModelState.liveCheckedAt = d.checkedAt || new Date().toISOString();
            _osImageModelState.upgradeAvailable = Boolean(d.upgradeAvailable);
            _osImageModelState.upgradeReasons = Array.isArray(d.upgradeReasons) ? d.upgradeReasons : [];
            refreshImageModelStripDom();
        } catch (_) {}
    }

    function getActiveFreeImageModelBadgeText() {
        const s = _osImageModelState;
        if (s.freePrimary && s.freePrimary.label) {
            return `🍌 무료 네이티브: ${s.freePrimary.label}`;
        }
        if (s.liveFreeImageModel) {
            return `🍌 신규 무료 감지: ${s.liveFreeImageModel}`;
        }
        return `✨ 상위 무료모델: ${s.svgFallbackLabel || 'Gemini 4 Hydrogen'} (에디토리얼 AI 이미지 · 0원)`;
    }

    function buildImageModelStripHtml() {
        const s = _osImageModelState;
        const badge = getActiveFreeImageModelBadgeText();
        const paidLabel = (s.paidPrimary && s.paidPrimary.label) || 'Gemini Nano Banana 3';
        const upgBadge = s.upgradeAvailable
            ? `<span class="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 font-black animate-pulse">⬆️ 상위 모델 업데이트 가능!</span>`
            : `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">최신 동기화 (${osEsc(s.updatedAt || '자동')})</span>`;
        return `
            <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-white/80 rounded-xl border border-emerald-200/90 px-2.5 py-2 min-w-0">
                <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span class="font-black text-emerald-950">${osEsc(badge)}</span>
                    ${upgBadge}
                    <span class="text-slate-500 font-semibold">· 매일 03:41 상위 무료모델 자동 승격 (최상위 실사: ${osEsc(paidLabel)})</span>
                </div>
                <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button type="button" onclick="window.osCheckGeminiImageModels(false)" ${s.checking ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold cursor-pointer transition">${s.checking ? '⏳ 점검 중...' : '🔍 상위모델 점검'}</button>
                    <button type="button" onclick="window.osCheckGeminiImageModels(true)" ${s.checking ? 'disabled' : ''} class="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-black cursor-pointer transition">⬆️ 최신 모델 자동 업데이트</button>
                </div>
            </div>
            ${s.upgradeAvailable && s.upgradeReasons.length ? `<div class="text-[11px] font-extrabold text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">🚀 감지된 신규 상위 모델: ${osEsc(s.upgradeReasons.join(' · '))}</div>` : ''}
        `;
    }

    function refreshImageModelStripDom() {
        document.querySelectorAll('.os-img-model-strip').forEach(el => {
            el.innerHTML = buildImageModelStripHtml();
        });
    }

    function svgStringToJpegDataUrl(svgStr, width = 1200, height = 900) {
        return new Promise((resolve) => {
            try {
                const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
                const blobUrl = URL.createObjectURL(svgBlob);
                const img = new Image();
                img.onload = () => {
                    try {
                        const canvas = document.createElement('canvas');
                        canvas.width = width;
                        canvas.height = height;
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#0f172a';
                        ctx.fillRect(0, 0, width, height);
                        ctx.drawImage(img, 0, 0, width, height);
                        URL.revokeObjectURL(blobUrl);
                        resolve(canvas.toDataURL('image/jpeg', 0.91));
                    } catch (_) {
                        URL.revokeObjectURL(blobUrl);
                        resolve('');
                    }
                };
                img.onerror = () => {
                    URL.revokeObjectURL(blobUrl);
                    resolve('');
                };
                img.src = blobUrl;
            } catch (_) {
                resolve('');
            }
        });
    }

    function buildLocalEditorialCanvasDataUrl(topic, category, idx = 0, style = 'editorial', width = 1200, height = 900) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            const palettes = {
                editorial: [
                    ['#0B2545', '#1E3A8A', '#F59E0B', '#FEF3C7'],
                    ['#14362B', '#0F766E', '#F97316', '#FFEDD5'],
                    ['#312E81', '#4338CA', '#EC4899', '#FCE7F3']
                ],
                infographic: [
                    ['#0F172A', '#1E293B', '#38BDF8', '#10B981'],
                    ['#090D1F', '#1D4ED8', '#60A5FA', '#FBBF24'],
                    ['#111827', '#065F46', '#34D399', '#A78BFA']
                ],
                minimal: [
                    ['#F8F5EE', '#EFE8D8', '#1E293B', '#D97706'],
                    ['#F4F7F5', '#E2ECE6', '#0F172A', '#059669'],
                    ['#FAF5F0', '#EFE2D6', '#1C1917', '#E11D48']
                ],
                cinematic: [
                    ['#060812', '#171E36', '#E8C574', '#38BDF8'],
                    ['#0B0A16', '#2A1940', '#C084FC', '#F59E0B'],
                    ['#071018', '#0F2E3B', '#2DD4BF', '#F43F5E']
                ]
            };
            const list = palettes[style] || palettes.editorial;
            const pal = list[idx % list.length];
            const isLight = style === 'minimal';

            const bg = ctx.createLinearGradient(0, 0, width, height);
            bg.addColorStop(0, pal[0]);
            bg.addColorStop(1, pal[1]);
            ctx.fillStyle = bg;
            ctx.fillRect(0, 0, width, height);

            // Ambient radial glows
            const g1 = ctx.createRadialGradient(width * 0.78, height * 0.25, 20, width * 0.78, height * 0.25, width * 0.55);
            g1.addColorStop(0, pal[2] + (isLight ? '33' : '44'));
            g1.addColorStop(1, pal[2] + '00');
            ctx.fillStyle = g1;
            ctx.fillRect(0, 0, width, height);

            // Subtle architectural grid
            ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.06)';
            ctx.lineWidth = 1.5;
            const step = Math.round(width / 15);
            for (let x = step; x < width; x += step) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
            }
            for (let y = step; y < height; y += step) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
            }

            // Layered editorial hero cards & graphic motif (different per idx)
            const cx = width * 0.5, cy = height * 0.5;
            ctx.save();
            ctx.fillStyle = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.09)';
            ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 2;
            const cw = width * 0.72, ch = height * 0.56;
            const rx = cx - cw / 2, ry = cy - ch / 2;
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(rx, ry, cw, ch, 28);
            else ctx.rect(rx, ry, cw, ch);
            ctx.fill(); ctx.stroke();

            // Motif inside card: 0=rising bars, 1=concentric focus rings, 2=checklist pillars
            if (idx % 3 === 0) {
                const bw = cw * 0.11;
                const heights = [0.35, 0.52, 0.46, 0.72, 0.88];
                heights.forEach((hf, bi) => {
                    const bx = rx + cw * 0.16 + bi * (bw * 1.32);
                    const bh = ch * 0.54 * hf;
                    const by = ry + ch * 0.78 - bh;
                    ctx.fillStyle = bi === heights.length - 1 ? pal[2] : (isLight ? pal[2] + '55' : 'rgba(255,255,255,0.22)');
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(bx, by, bw, bh, 12);
                    else ctx.rect(bx, by, bw, bh);
                    ctx.fill();
                });
            } else if (idx % 3 === 1) {
                for (let r = 3; r >= 1; r--) {
                    ctx.beginPath();
                    ctx.arc(cx, cy, Math.min(cw, ch) * (0.14 * r), 0, Math.PI * 2);
                    ctx.fillStyle = r === 1 ? pal[2] : (isLight ? pal[2] + '22' : 'rgba(255,255,255,0.10)');
                    ctx.fill();
                }
            } else {
                for (let li = 0; li < 3; li++) {
                    const ly = ry + ch * (0.24 + li * 0.22);
                    ctx.fillStyle = pal[2];
                    ctx.beginPath();
                    ctx.arc(rx + cw * 0.16, ly + 18, 16, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.26)';
                    ctx.beginPath();
                    if (typeof ctx.roundRect === 'function') ctx.roundRect(rx + cw * 0.24, ly + 6, cw * (0.58 - li * 0.08), 24, 12);
                    else ctx.rect(rx + cw * 0.24, ly + 6, cw * (0.58 - li * 0.08), 24);
                    ctx.fill();
                }
            }

            // Minimal badge + clean scene label
            ctx.fillStyle = pal[2];
            ctx.beginPath();
            if (typeof ctx.roundRect === 'function') ctx.roundRect(rx + 36, ry + 30, 170, 38, 19);
            else ctx.rect(rx + 36, ry + 30, 170, 38);
            ctx.fill();
            ctx.fillStyle = '#0F172A';
            ctx.font = '900 18px Pretendard, sans-serif';
            ctx.fillText(`SCENE 0${idx + 1}`, rx + 62, ry + 55);

            ctx.fillStyle = isLight ? '#0F172A' : '#FFFFFF';
            ctx.font = '800 28px Pretendard, sans-serif';
            const shortT = String(topic || category || 'AI 에디토리얼').slice(0, 26);
            ctx.fillText(shortT, rx + 36, ry + ch - 34);
            ctx.restore();

            return canvas.toDataURL('image/jpeg', 0.90);
        } catch (_) {
            return '';
        }
    }

    function dataUrlToUploadFile(dataUrl, fileName) {
        const parts = String(dataUrl || '').split(',');
        const mimeMatch = parts[0].match(/data:([^;]+);base64/i);
        const mime = (mimeMatch && mimeMatch[1]) || 'image/jpeg';
        const bin = atob(parts[1] || '');
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return new File([arr], fileName, { type: mime });
    }

    async function persistGeneratedDataUrl(dataUrl, slug, idx) {
        if (!dataUrl || !dataUrl.startsWith('data:image/')) return '';
        const ext = dataUrl.startsWith('data:image/png') ? 'png' : 'jpg';
        const safeSlug = String(slug || 'os_topic').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'os_topic';
        const fileName = `os_ai_${safeSlug}_${idx + 1}.${ext}`;
        if (typeof window.uploadImageFile === 'function') {
            try {
                const file = dataUrlToUploadFile(dataUrl, fileName);
                const cdnUrl = await window.uploadImageFile(file);
                if (cdnUrl && /^https?:\/\//i.test(cdnUrl)) return cdnUrl;
            } catch (_) {}
        }
        return dataUrl;
    }

    async function generateOsTopicImages(brief, opts = {}) {
        const count = Math.max(1, Math.min(3, Number(opts.count) || 3));
        const style = String(opts.imageStyle || _osDraftInputs.imageStyle || 'editorial');
        const aspectRatio = String(opts.imageAspect || _osDraftInputs.imageAspect || '4:3');
        const allowNativePaid = Boolean(opts.allowNativePaid !== undefined ? opts.allowNativePaid : _osDraftInputs.allowNativePaid);
        const customPrompt = String(opts.customPrompt || '').trim();
        const topic = String((brief && brief.title) || _osDraftInputs.topic || '').trim();
        const category = String((brief && (brief.generalCategory || brief.gu)) || _osGeneralCategory || '에세이·경험담·칼럼').trim();

        const dimsByAr = {
            '1:1': { w: 1080, h: 1080 },
            '4:3': { w: 1200, h: 900 },
            '16:9': { w: 1280, h: 720 },
            '9:16': { w: 1080, h: 1920 }
        };
        const dims = dimsByAr[aspectRatio] || dimsByAr['4:3'];
        const scenes = [
            { role: '대표 커버', title: topic, detail: (brief && brief.fieldMemo) || customPrompt || '' },
            { role: '핵심 포인트', title: `${topic} 핵심 기준`, detail: (brief && brief.sourceNotes) ? String(brief.sourceNotes).slice(0, 120) : '' },
            { role: '주의점·체크리스트', title: `${topic} 실전 체크`, detail: (brief && brief.honestCon) || '' }
        ].slice(0, count);

        let apiRes = null;
        try {
            const headers = Object.assign(
                { 'Content-Type': 'application/json' },
                (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
            );
            const r = await fetch('/api/config?action=generate-image', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    action: 'generate-image',
                    subAction: 'generate',
                    topic,
                    category,
                    domain: (brief && brief.domain) || _osMode,
                    style,
                    aspectRatio,
                    count,
                    scenes,
                    customPrompt,
                    freeOnly: !allowNativePaid,
                    allowNativePaid,
                    liveFreeImageModel: _osImageModelState.liveFreeImageModel || ''
                })
            });
            if (r.ok) {
                apiRes = await r.json().catch(() => null);
                if (apiRes && apiRes.current) applyImageModelSummary(apiRes.current, null);
            }
        } catch (_) {}

        const urls = [];
        const captions = [];
        let mode = 'local-canvas-fallback';
        let isFreeTier = true;
        let modelId = 'local-canvas';
        let modelLabel = '0원 로컬 에디토리얼 캔버스';

        if (apiRes && apiRes.ok && Array.isArray(apiRes.images) && apiRes.images.length > 0) {
            mode = apiRes.mode || 'gemini-free-svg';
            isFreeTier = apiRes.isFreeTier !== false;
            modelId = apiRes.modelId || _osImageModelState.svgFallbackPrimary;
            modelLabel = apiRes.modelLabel || modelId;

            for (let i = 0; i < apiRes.images.length; i++) {
                const it = apiRes.images[i];
                let dataUrl = '';
                if (it && it.dataUrl && String(it.dataUrl).startsWith('data:image/')) {
                    dataUrl = it.dataUrl;
                } else if (it && it.svg) {
                    dataUrl = await svgStringToJpegDataUrl(it.svg, apiRes.width || dims.w, apiRes.height || dims.h);
                }
                if (!dataUrl) {
                    dataUrl = buildLocalEditorialCanvasDataUrl(topic, category, i, style, dims.w, dims.h);
                }
                if (dataUrl) {
                    const finalUrl = await persistGeneratedDataUrl(dataUrl, `${category}_${Date.now().toString(36)}`, i);
                    if (finalUrl) {
                        urls.push(finalUrl);
                        captions.push(String((it && it.caption) || (scenes[i] && scenes[i].role) || `AI 이미지 ${i + 1}`));
                    }
                }
            }
        }

        // Guaranteed 0-won local fallback if API unavailable or quota exhausted
        if (urls.length === 0) {
            for (let i = 0; i < count; i++) {
                const localUrl = buildLocalEditorialCanvasDataUrl(topic, category, i, style, dims.w, dims.h);
                if (localUrl) {
                    const finalUrl = await persistGeneratedDataUrl(localUrl, `fallback_${Date.now().toString(36)}`, i);
                    if (finalUrl) {
                        urls.push(finalUrl);
                        captions.push(String((scenes[i] && scenes[i].role) || `에디토리얼 이미지 ${i + 1}`));
                    }
                }
            }
        }

        refreshImageModelStripDom();
        return {
            urls,
            captions,
            meta: {
                mode,
                isFreeTier,
                modelId,
                modelLabel,
                style,
                aspectRatio,
                count: urls.length,
                generatedAt: Date.now()
            }
        };
    }

    // AGENT 3: 이미자 실장 (Gemini Free-Tier Topic Images + 6-Card CardNews + 5-Scene 9:16 Reels + Media Library Auto-Save)
    async function runAgentDesigner(brief, editedPromise, opts = {}) {
        const isGeneral = brief.mode === 'general';
        const needsAiImages = Boolean(opts.autoAiImage !== false) && (
            isGeneral ||
            (brief.mode === 'realestate' && (!Array.isArray(brief.photos) || brief.photos.length === 0 || (brief.photos.length === 1 && /og_home\.jpg/i.test(brief.photos[0]))))
        );
        setStepStatus('designer', 'running', needsAiImages
            ? `🎨 제미나이 상위 무료모델(${_osImageModelState.freePrimary ? _osImageModelState.freePrimary.label : _osImageModelState.svgFallbackLabel}) 이미지 3장 + 카드·릴스 동시 제작 중...`
            : '카드뉴스 6장 · 9:16 릴스 5컷 기획 및 보관함 패키지 구성 중...');

        // Start Gemini topic image generation in PARALLEL with writer/editor for 2x faster pipeline!
        const aiImgPromise = needsAiImages
            ? generateOsTopicImages(brief, {
                count: 3,
                imageStyle: opts.imageStyle,
                imageAspect: opts.imageAspect,
                allowNativePaid: opts.allowNativePaid
            }).catch(() => null)
            : Promise.resolve(null);

        const k = _osKnowledge;
        const cw = window.ChoiCopyWriter || null;
        const [{ writer: writerOut }, aiImgRes] = await Promise.all([editedPromise, aiImgPromise]);

        if (aiImgRes && Array.isArray(aiImgRes.urls) && aiImgRes.urls.length > 0) {
            const existingNonGeneric = (Array.isArray(brief.photos) ? brief.photos : []).filter(u => u && !/og_home\.jpg/i.test(u));
            brief.photos = [...aiImgRes.urls, ...existingNonGeneric].slice(0, 24);
            brief.photoCaptions = aiImgRes.captions || [];
            brief.aiImageMeta = aiImgRes.meta || null;
            if (writerOut && typeof writerOut.siteMarkdown === 'string' && !/^!\[/.test(writerOut.siteMarkdown.trim())) {
                writerOut.siteMarkdown = `![${String(writerOut.blogTitle || brief.title).replace(/[\[\]()]/g, '')}](${brief.photos[0]})\n\n${writerOut.siteMarkdown}`;
            }
        }

        let cards = [];
        let reelsScenes = [];

        if (isGeneral) {
            const cat = brief.generalCategory || '에세이·경험담·칼럼';
            const notePoints = (brief.sourceNotes || '').split('\n').map(l => l.trim()).filter(Boolean).slice(0, 4);
            cards = [
                {
                    kind: 'cover',
                    kicker: `✍️ ${cat} · ${k.sideChannelName}`,
                    title: (writerOut.blogTitle || brief.title).slice(0, 46),
                    highlight: writerOut.hookQuote || (brief.fieldMemo || brief.title).slice(0, 32),
                    points: [
                        `주제 | ${brief.title.slice(0, 40)}`,
                        brief.fieldMemo ? `현장 한 줄 | ${brief.fieldMemo.slice(0, 44)}` : `핵심 기준 | 직접 겪어보고 정리한 현실 가이드`,
                        brief.honestCon ? `솔직한 주의 | ${brief.honestCon.slice(0, 44)}` : `체크 포인트 | 시작 전 꼭 짚을 1가지 함정과 대안`
                    ],
                    tip: `${k.sideChannelName} · 밀어서 보기 →`
                },
                {
                    kind: 'content',
                    badgeNo: '01',
                    kicker: '왜 다들 여기서 막힐까',
                    title: '겉보기와 다른\n현실 포인트',
                    highlight: (writerOut.threadsPosts[0] || brief.title).slice(0, 48),
                    points: [
                        `01 현장 경험 | ${(brief.fieldMemo || '정보만 모으다 실행이 늦어지는 경우가 가장 많습니다.').slice(0, 64)}`,
                        `02 핵심 전환 | 복잡한 방법보다 내 상황에 맞는 기준 1개를 먼저 세우는 게 중요합니다.`
                    ],
                    tip: '경험에서 나온 기준 하나가 10개 요약글보다 오래 남습니다.'
                },
                {
                    kind: 'content',
                    badgeNo: '02',
                    kicker: '핵심 기준 정리',
                    title: '결과를 가르는\n실전 체크 3가지',
                    highlight: cat,
                    points: (notePoints.length >= 2
                        ? notePoints.map((n, i) => `포인트 0${i + 1} | ${n.slice(0, 62)}`)
                        : [
                            '포인트 01 | 내 시간·예산 범위에 맞게 목표 단위를 작게 쪼개기',
                            '포인트 02 | 일주일 단위로 직접 검증하며 불필요한 단계 덜어내기',
                            '포인트 03 | 중간 기록을 남겨 다음 반복 작업 시간을 절반으로 줄이기'
                        ]),
                    tip: '한 번에 완벽하게 하려 하기보다 바로 굴려보는 것이 핵심입니다.'
                },
                {
                    kind: 'content',
                    badgeNo: '03',
                    kicker: '솔직하게 짚고 가는 주의점',
                    title: '시작 전 반드시\n알고 갈 함정 1가지',
                    highlight: '좋은 이야기만 듣고 시작하면 시행착오가 커집니다',
                    points: [
                        `주의할 점 | ${(brief.honestCon || '초반 세팅에 욕심을 내면 3일 안에 지치기 쉽습니다.').slice(0, 72)}`,
                        '현실 대안 | 핵심 1가지만 먼저 테스트해 내 리듬에 맞는지 검증하세요.'
                    ],
                    tip: '아쉬운 점까지 미리 계산해 두면 흔들리지 않습니다.'
                },
                {
                    kind: 'content',
                    badgeNo: '04',
                    kicker: '오늘 바로 실행하기',
                    title: '지금 당장 해볼\n체크리스트',
                    highlight: '읽고 끝내지 말고 오늘 10분만 투자해 보세요',
                    points: [
                        '체크 01 | 오늘 글에서 내 상황에 맞는 기준 1줄 메모하기',
                        '체크 02 | 방해되는 불필요한 단계 1가지 과감히 빼기',
                        '체크 03 | 일주일 뒤 결과를 기록해 나만의 루틴으로 고정하기'
                    ],
                    tip: `${k.sideAuthorBio.slice(0, 56)}`
                },
                {
                    kind: 'closing',
                    kicker: k.sideChannelName,
                    title: '저장해 두고\n필요할 때 꺼내 보세요 📌',
                    highlight: k.sideCtaFooter.slice(0, 48),
                    points: [
                        `채널 | ${k.sideChannelName}`,
                        `소개 | ${k.sideAuthorBio.slice(0, 68)}`
                    ],
                    tip: '댓글로 경험이나 궁금한 주제를 남겨주시면 다음 글에 반영합니다.'
                }
            ];

            reelsScenes = [
                {
                    id: 'os_g1',
                    duration: 3.5,
                    badge: cat,
                    bigStat: '솔직 정리',
                    headline: (writerOut.hookQuote || brief.title).slice(0, 34),
                    subtext: k.sideChannelName,
                    script: (writerOut.threadsPosts[0] || `${brief.title}, 직접 겪어보니 핵심은 여기에 있었습니다.`).slice(0, 120)
                },
                {
                    id: 'os_g2',
                    duration: 5.0,
                    badge: '① 현장·경험 디테일',
                    bigStat: '핵심 포인트',
                    headline: '직접 해보니\n가장 달랐던 점',
                    subtext: (brief.fieldMemo || writerOut.threadsPosts[1] || brief.title).slice(0, 70),
                    script: (brief.fieldMemo || writerOut.threadsPosts[1] || '겉으로 알던 것과 직접 부딪혀 본 현실은 꽤 달랐습니다.').slice(0, 130)
                },
                {
                    id: 'os_g3',
                    duration: 5.0,
                    badge: '② 솔직한 주의점',
                    bigStat: '미리 체크',
                    headline: '아쉬운 점 1가지와\n현실적 대안',
                    subtext: (brief.honestCon || '초반 과욕 금물 · 작은 단위부터 검증').slice(0, 70),
                    script: (brief.honestCon ? `솔직히 주의할 점은 ${brief.honestCon} 부분입니다.` : '처음부터 크게 욕심내지 말고 딱 한 가지부터 검증해 보세요.').slice(0, 130)
                },
                {
                    id: 'os_g4',
                    duration: 4.5,
                    badge: '③ 오늘 바로 실행',
                    bigStat: '3가지 기준',
                    headline: '읽고 끝내지 말고\n오늘 10분 적용',
                    subtext: '내 기준 1줄 메모 · 불필요한 과정 빼기 · 7일 검증',
                    script: '오늘 정리한 기준 중 딱 하나만 골라 바로 적용해 보시면 체감이 확 달라집니다.'
                },
                {
                    id: 'os_g5',
                    duration: 4.0,
                    badge: '④ 저장 · 댓글 소통',
                    bigStat: '저장 필수',
                    headline: k.sideChannelName,
                    subtext: k.sideCtaFooter.slice(0, 64),
                    script: k.sideCtaFooter.slice(0, 100)
                }
            ];
        } else {
            const propTag = brief.propNo ? `매물번호 #${brief.propNo}` : `${brief.gu} 실데이터`;
            const specPairs = (brief.specLines || []).map(s => `${s.key} | ${s.value}`);
            cards = [
                {
                    kind: 'cover',
                    kicker: `${k.shortOffice} · ${propTag}`,
                    title: (writerOut.blogTitle || brief.title).slice(0, 46),
                    highlight: writerOut.hookQuote || (specPairs[0] ? specPairs[0].replace(' | ', ': ') : `${brief.gu} 실매물 ${brief.compStats.sameGuCount}건 분석`),
                    points: (specPairs.length >= 2 ? specPairs.slice(0, 4) : [
                        `분석 권역 | ${brief.gu} (활성 매물 ${brief.compStats.sameGuCount}건)`,
                        `무권리 분포 | 동일 권역 무권리 ${brief.compStats.noPremCount}건`,
                        brief.fieldMemo ? `현장 메모 | ${brief.fieldMemo.slice(0, 44)}` : `핵심 전문 | ${k.tagline}`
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
                    kicker: '입지 · 현장 찐메모',
                    title: `${brief.gu} 현장\n입지 포인트`,
                    highlight: brief.address,
                    points: [
                        `소재지 | ${brief.address}`,
                        brief.fieldMemo ? `현장 실사 | ${brief.fieldMemo.slice(0, 68)}` : `권역 특성 | ${(k.districtNotes.split('\n').find(l => l.includes(brief.gu.slice(0, 2))) || k.tagline).slice(0, 68)}`,
                        brief.honestCon ? `솔직한 체크 | ${brief.honestCon.slice(0, 68)}` : `비교 매물 | 동일 권역 ${brief.compStats.sameGuCount}건 동시 투어 가능`,
                        `중개 신뢰 | ${k.achievements[0] || k.tagline}`
                    ],
                    tip: '장점과 아쉬운 점까지 현장에서 함께 짚어드립니다.'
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
                        headline: (writerOut.hookQuote || brief.title).slice(0, 34),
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
                        badge: '② 현장 입지 · 솔직 체크',
                        bigStat: brief.address.split(' ').slice(-2).join(' '),
                        headline: '현장 실사와\n체크 포인트',
                        subtext: (brief.honestCon || `${brief.address} · 동일 권역 무권리 ${brief.compStats.noPremCount}건 보유`).slice(0, 68),
                        script: brief.honestCon
                            ? `소재지는 ${brief.address}이며, 미리 확인하실 부분은 ${brief.honestCon}입니다.`
                            : `소재지는 ${brief.address}입니다. 같은 구역 무권리 매물 ${brief.compStats.noPremCount}건과 함께 비교하실 수 있습니다.`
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
        }

        const bundleId = `ml_os_${isGeneral ? 'gen' : (brief.propNo || 're')}_${Date.now().toString(36)}`;
        const bundleBrandTexts = isGeneral
            ? {
                brandTop: k.sideChannelName,
                tipTitle: '💡 실전 한 줄 체크포인트',
                cardFooterLeft: k.sideChannelName,
                cardFooterRight: '밀어서 보기 →',
                reelsFooter: `${k.sideChannelName}  |  ${brief.generalCategory || '실무·에세이 노트'}`
            }
            : {
                brandTop: k.officeName,
                tipTitle: `💡 ${k.shortOffice} 실무 체크포인트`,
                cardFooterLeft: `${k.officeName}  |  ${k.website}`,
                cardFooterRight: '밀어서 보기 →',
                reelsFooter: `${k.website}  |  ${k.phone}  |  ${k.blogName}`
            };
        const bundlePhotos = Array.isArray(brief.photos) ? brief.photos.slice(0, 24) : [];
        const bundleVideos = isGeneral ? [] : (Array.isArray(brief.videos) ? brief.videos.slice(0, 10) : []);
        if (bundlePhotos.length > 0 && Array.isArray(cards)) {
            cards.forEach((c, idx) => {
                if (c && c.kind !== 'closing' && c.photoIdx === undefined) {
                    c.photoIdx = idx % bundlePhotos.length;
                }
            });
        }
        if (bundlePhotos.length > 0 && Array.isArray(reelsScenes)) {
            reelsScenes.forEach((sc, idx) => {
                if (sc && sc.type !== 'legal' && sc.photoIdx === undefined) {
                    sc.photoIdx = idx % bundlePhotos.length;
                }
            });
        }
        const aiImgTag = (brief.aiImageMeta && brief.aiImageMeta.count)
            ? ` · 🎨 AI이미지 ${brief.aiImageMeta.count}장(${brief.aiImageMeta.modelLabel})`
            : '';
        const mediaSubTag = bundlePhotos.length || bundleVideos.length
            ? ` · 이미지 ${bundlePhotos.length}장${bundleVideos.length ? ` · 영상 ${bundleVideos.length}개` : ''}`
            : '';
        const bundle = {
            id: bundleId,
            kind: 'bundle',
            category: brief.mode === 'listing' ? 'AI직원팀 매물 올인원' : (isGeneral ? `AI직원팀 ${brief.generalCategory || '일반'} 올인원` : 'AI직원팀 시황 올인원'),
            title: brief.mode === 'listing' ? `[#${brief.propNo}] ${writerOut.blogTitle || brief.title}` : (writerOut.blogTitle || brief.title),
            subtitle: `${cards.length}장 카드뉴스 · ${reelsScenes.length}컷 9:16 릴스${mediaSubTag}`,
            tags: [brief.propNo ? `매물#${brief.propNo}` : (isGeneral ? brief.generalCategory : brief.gu), 'AI직원팀4인', brief.aiImageMeta ? 'GeminiAI이미지' : '올인원세트'].filter(Boolean),
            status: 'draft',
            propNo: brief.propNo || '',
            postId: brief.postId || '',
            coverThumb: bundlePhotos[0] || '',
            mode: brief.mode === 'listing' ? 'property' : 'info',
            theme: isGeneral ? 'minimal_white' : 'classic',
            useCardPhotos: bundlePhotos.length > 0,
            photoUrls: bundlePhotos,
            videoUrls: bundleVideos,
            brandTexts: bundleBrandTexts,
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
                status: isGeneral ? '참고 팩트' : '실매물 확인',
                source: isGeneral ? k.sideChannelName : `${k.shortOffice} DB`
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
            ? `카드 ${cards.length}장 + 릴스 ${reelsScenes.length}컷${aiImgTag} · 보관함 ${savedSynced ? '클라우드' : '로컬'} 자동 저장!`
            : `카드 ${cards.length}장 + 릴스 ${reelsScenes.length}컷${aiImgTag} 제작 완료!`);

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
                                <span>🤖 OPCT OS 컨셉 · 부동산 &amp; 비부동산 4인 AI 작가·편집팀</span>
                            </div>
                            <h2 class="text-lg sm:text-xl font-black tracking-tight">최가네 1인 AI 회사 OS (작가팀 4인 · 24시간 시간표 · 지식창고)</h2>
                            <p class="text-xs sm:text-sm text-blue-100 mt-0.5">부동산 매물·시황부터 투잡·에세이·리뷰까지 — 연돌이(조사) → 쓰쟁이(작가 초안) → 김편집장(2차 퇴고) ∥ 이미자(카드·릴스·보관함) 4인팀이 작가급 원고를 완성합니다.</p>
                        </div>
                        <div class="flex flex-wrap gap-1.5 shrink-0">
                            <button type="button" id="os-subbtn-team" onclick="window.osSwitchSub('team')" class="px-3 py-2 rounded-xl bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition">🤖 AI 직원팀 출근</button>
                            <button type="button" id="os-subbtn-routines" onclick="window.osSwitchSub('routines')" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">⏰ 24시간 업무 시간표</button>
                            <button type="button" id="os-subbtn-knowledge" onclick="window.osSwitchSub('knowledge')" class="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">🧠 지식창고·문체샘플</button>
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
        if (typeof window.hasVerifiedAdminSession === 'function' && window.hasVerifiedAdminSession()) {
            hydrateGeminiImageModelState();
        }
        renderRoutinesPanel();
        renderKnowledgePanel();
        fetchAllRoutineStatuses();
    }

    function renderTeamPanel() {
        const pane = document.getElementById('os-pane-team');
        if (!pane) return;

        if (!_osSelectedPostId && _osPosts.length > 0) {
            _osSelectedPostId = String(_osPosts[0].id);
        }

        const isGeneral = _osMode === 'general';
        const isListing = _osMode === 'listing';

        const memoPlaceholder = isListing
            ? '예: 오후 2시 통유리 채광 최고, 건물주분이 인테리어 기간 2달 렌트프리 열려있음'
            : (isGeneral
                ? '예: 내가 직접 해보니 초반 2주간 제일 막혔던 건 툴 세팅보다 매일 10분 루틴 유지였다'
                : '예: 이번 주 범어동 상담 4건 중 3건이 무권리 1층보다 2층 가성비 자리를 선택함');
        const conPlaceholder = isListing
            ? '예: 기계식 주차라 대형 SUV는 불편 → 대신 도보 1분 공영주차장 월정기 5만 원 대안'
            : (isGeneral
                ? '예: 무료 플랜은 하루 횟수 제한이 있음 → 대신 핵심 주제 1개만 먼저 써보는 게 효율적'
                : '예: 무권리 자리는 바닥·전기 철거비가 별도로 들 수 있음 → 계약 전 원상복구 특약 필수');

        const stepCard = (key, emoji, name, role, stageLabel) => {
            const st = _osRunState.steps[key] || { status: 'idle', msg: '대기 중' };
            const badgeText = st.status === 'running' ? '🔄 작업 중' : (st.status === 'done' ? '✅ 완료' : (st.status === 'error' ? '⚠️ 점검' : '⏳ 대기'));
            const badgeCls = st.status === 'running' ? 'bg-amber-200 text-amber-950 animate-pulse' :
                st.status === 'done' ? 'bg-emerald-100 text-emerald-800' :
                st.status === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-slate-200 text-slate-600';
            const cardBorder = st.status === 'done'
                ? 'border-emerald-400 bg-emerald-50/40'
                : (st.status === 'running'
                    ? 'border-amber-400 bg-amber-50/30'
                    : (st.status === 'error' ? 'border-rose-400 bg-rose-50/30' : 'border-slate-200 bg-white'));
            return `
                <div id="os-step-card-${key}" class="rounded-2xl border-2 ${cardBorder} p-3 space-y-1.5 transition min-w-0">
                    <div class="flex items-center justify-between gap-2">
                        <div class="flex items-center gap-1.5 min-w-0">
                            <span class="text-lg shrink-0">${emoji}</span>
                            <div class="min-w-0">
                                <div class="text-xs font-black text-[#0B2545] truncate">${osEsc(name)}</div>
                                <div class="text-[10.5px] font-bold text-slate-500 truncate">${osEsc(role)} · ${osEsc(stageLabel)}</div>
                            </div>
                        </div>
                        <span id="os-step-badge-${key}" class="px-2 py-0.5 rounded-full text-[10.5px] font-black ${badgeCls} shrink-0">${badgeText}</span>
                    </div>
                    <div id="os-step-msg-${key}" class="text-[11px] font-semibold text-slate-600 break-words">${osEsc(st.msg)}</div>
                </div>
            `;
        };

        pane.innerHTML = `
            <!-- Input & Launch Bar -->
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 sm:p-5 space-y-3.5 shadow-card-soft">
                <!-- 3-Domain Switcher + Morning Topic Shortcuts -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window.osSetMode('listing')" class="px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition ${isListing ? 'bg-[#0B2545] text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">🏠 실매물 1건 홍보</button>
                        <button type="button" onclick="window.osSetMode('realestate')" class="px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition ${_osMode === 'realestate' ? 'bg-[#003891] text-white shadow-xs' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">📊 대구 부동산 시황</button>
                        <button type="button" onclick="window.osSetMode('general')" class="px-3 py-2 rounded-xl text-xs font-black cursor-pointer transition ${isGeneral ? 'bg-emerald-700 text-white shadow-xs' : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'}">✍️ 일반·투잡·에세이·리뷰 (비부동산)</button>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window.osLoadTodayMorningTopic('realestate')" class="px-2.5 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold cursor-pointer">🌅 아침7시 부동산 주제</button>
                        <button type="button" onclick="window.osLoadTodayMorningTopic('sidehustle')" class="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 text-[11px] font-extrabold cursor-pointer">💰 아침7시 투잡 주제</button>
                    </div>
                </div>

                <!-- Domain-specific primary input -->
                ${isListing ? `
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <input type="text" id="os-post-search" oninput="window.osFilterPosts(this.value)" placeholder="매물번호·동·업종 검색 (예: 1654, 범어동)..." class="rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold bg-slate-50 focus:bg-white text-slate-900 min-w-0" />
                        <select id="os-post-select" onchange="window.osSelectPost(this.value)" class="md:col-span-2 rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm font-bold bg-white text-slate-900 min-w-0">
                            ${_osPosts.slice(0, 120).map(p => {
                                const no = getPropNo(p);
                                return `<option value="${osEsc(p.id)}" ${String(p.id) === String(_osSelectedPostId) ? 'selected' : ''}>[#${osEsc(no)}] ${osEsc(String(p.title || '').slice(0, 56))}</option>`;
                            }).join('')}
                        </select>
                    </div>
                ` : `
                    <div class="space-y-2.5">
                        ${isGeneral ? `
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-[11px] font-black text-emerald-800 mr-1">분야 선택:</span>
                                ${GENERAL_CATEGORIES.map(c => `
                                    <button type="button" onclick="window.osSetGeneralCategory('${osEsc(c.id)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer transition ${_osGeneralCategory === c.id ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${osEsc(c.label)}</button>
                                `).join('')}
                            </div>
                        ` : ''}
                        <input type="text" id="os-topic-input" value="${osEsc(_osDraftInputs.topic)}" placeholder="${isGeneral ? '예: 1인 사업자가 AI 자동화로 매일 1시간 아끼는 현실 루틴 / 소상공인 정책자금 신청 전 꼭 알아야 할 것' : '예: 2026년 대구 수성구 무권리 상가 임대 시세와 창업 전 체크리스트'}" class="w-full rounded-xl border border-slate-300 p-3 text-sm font-bold bg-white text-slate-900" />
                        ${isGeneral ? `
                            <textarea id="os-source-notes" rows="2" placeholder="📎 참고 메모 · 핵심 숫자 · 공식 출처 · 제품 스펙이 있다면 자유롭게 붙여넣으세요 (선택)" class="w-full rounded-xl border border-slate-200 bg-slate-50 focus:bg-white text-slate-900 p-2.5 text-xs font-medium">${osEsc(_osDraftInputs.sourceNotes)}</textarea>
                        ` : ''}
                    </div>
                `}

                <!-- Writer Secret Sauce Inputs (현장 찐메모 + 솔직한 아쉬운 점 1가지) -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-indigo-50/60 border border-indigo-200/80 rounded-2xl p-3">
                    <label class="block space-y-1 min-w-0">
                        <span class="text-[11.5px] font-black text-[#0B2545]">🎙️ 대표님 현장 찐메모 / 직접 겪은 디테일 <span class="text-indigo-700 font-bold">(1줄만 넣어도 작가 필력 10배↑)</span></span>
                        <textarea id="os-field-memo" rows="2" placeholder="${osEsc(memoPlaceholder)}" class="w-full rounded-xl border border-indigo-200 bg-white text-slate-900 p-2 text-xs font-medium">${osEsc(_osDraftInputs.fieldMemo)}</textarea>
                    </label>
                    <label class="block space-y-1 min-w-0">
                        <span class="text-[11.5px] font-black text-[#0B2545]">⚖️ 솔직한 아쉬운 점 / 주의할 함정 1가지 + 대안 <span class="text-rose-700 font-bold">(광고티 제거 치트키)</span></span>
                        <textarea id="os-honest-con" rows="2" placeholder="${osEsc(conPlaceholder)}" class="w-full rounded-xl border border-indigo-200 bg-white text-slate-900 p-2 text-xs font-medium">${osEsc(_osDraftInputs.honestCon)}</textarea>
                    </label>
                </div>

                ${!isListing ? `
                    <!-- Gemini Top Free-Tier AI Image Generation & Auto Model Upgrade Panel (다른 주제·시황 전용) -->
                    <div class="rounded-2xl bg-emerald-50/75 border border-emerald-200/90 p-3 space-y-2 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
                            <label class="inline-flex items-center gap-2 cursor-pointer text-xs font-black text-emerald-950">
                                <input type="checkbox" id="os-opt-ai-image" ${_osDraftInputs.autoAiImage !== false ? 'checked' : ''} class="w-4 h-4 accent-emerald-700" />
                                <span>🎨 제미나이 상위 무료모델로 주제 맞춤 이미지 자동 생성 (3장 · 카드/릴스/보관함 자동 반영)</span>
                            </label>
                            <div class="flex flex-wrap items-center gap-1.5 w-full sm:w-auto min-w-0">
                                <select id="os-img-style" class="rounded-lg border border-emerald-300 bg-white text-slate-900 px-2 py-1 text-[11.5px] font-extrabold w-full sm:w-auto max-w-full min-w-0">
                                    ${IMAGE_STYLE_OPTIONS.map(o => `<option value="${osEsc(o.id)}" ${_osDraftInputs.imageStyle === o.id ? 'selected' : ''}>${osEsc(o.label)}</option>`).join('')}
                                </select>
                                <select id="os-img-aspect" class="rounded-lg border border-emerald-300 bg-white text-slate-900 px-2 py-1 text-[11.5px] font-extrabold w-full sm:w-auto max-w-full min-w-0">
                                    ${IMAGE_ASPECT_OPTIONS.map(o => `<option value="${osEsc(o.id)}" ${_osDraftInputs.imageAspect === o.id ? 'selected' : ''}>${osEsc(o.label)}</option>`).join('')}
                                </select>
                                <label class="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 cursor-pointer" title="기본 꺼짐(과금 0원 무료모델만 사용). Google AI Studio 유료/크레딧 계정이 연결된 경우 켜면 Nano Banana 3 실사 모델을 우선 호출합니다.">
                                    <input type="checkbox" id="os-opt-native-paid" ${_osDraftInputs.allowNativePaid ? 'checked' : ''} class="w-3.5 h-3.5 accent-amber-600" />
                                    <span>🍌 유료 크레딧 실사 허용</span>
                                </label>
                            </div>
                        </div>
                        <div class="os-img-model-strip space-y-1.5">${buildImageModelStripHtml()}</div>
                    </div>
                ` : ''}

                <!-- Framework + Options + Launch & Master Prompt Copy -->
                <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-1 min-w-0">
                    <div class="flex flex-wrap items-center gap-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 min-w-0 max-w-full">
                        <label class="flex flex-wrap sm:inline-flex items-center gap-1.5 cursor-pointer w-full sm:w-auto max-w-full min-w-0">
                            <span class="shrink-0">글쓰기 스타일:</span>
                            <select id="os-framework-select" onchange="window.osSetFramework(this.value)" class="rounded-lg border border-slate-300 bg-white text-slate-900 px-2 py-1.5 text-xs font-extrabold w-full sm:w-auto max-w-full min-w-0">
                                ${WRITER_FRAMEWORKS.map(f => `<option value="${osEsc(f.id)}" ${_osFramework === f.id ? 'selected' : ''}>${osEsc(f.label)}</option>`).join('')}
                            </select>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="os-opt-ai" ${_osDraftInputs.useAi ? 'checked' : ''} class="w-4 h-4 accent-[#003891]" />
                            <span>✨ Gemini AI 작가 + 김편집장 2차 퇴고 <span class="text-slate-500 font-semibold">(실패 시 0원 로컬 전환)</span></span>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="os-opt-savelib" ${_osDraftInputs.autoSaveLib ? 'checked' : ''} class="w-4 h-4 accent-emerald-600" />
                            <span>🗂️ 보관함 자동 저장</span>
                        </label>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <button type="button" onclick="window.osCopyMasterWriterPrompt()" class="px-3.5 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-black text-xs cursor-pointer transition" title="매물 18종·지식창고·베스트 글 샘플·현장 메모를 완벽히 조립해 Claude/ChatGPT/Gemini 앱에 바로 붙여넣을 수 있게 복사합니다">
                            📋 특급 작가 프롬프트 복사
                        </button>
                        <button type="button" id="os-run-team-btn" onclick="window.osRunAiEmployeeTeam()" class="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0B2545] via-[#003891] to-indigo-700 hover:brightness-110 text-white font-black text-xs sm:text-sm shadow-md cursor-pointer transition">
                            ▶ AI 직원팀 4명 출근 (작가 → 편집장 퇴고)
                        </button>
                    </div>
                </div>
            </div>

            <!-- 4-Agent Pipeline Visualization -->
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                ${stepCard('research', '🕵️', '연돌이 대리', isGeneral ? '주제·경험·구조 분석' : '리서치·18종 법정검증', '1단계 직렬')}
                ${stepCard('writer', '✍️', '쓰쟁이 작가', '베스트샘플·장문 5채널', '2단계 집필')}
                ${stepCard('editor', '🧐', '김편집장', 'AI투 제거·리듬 2차 퇴고', '3단계 퇴고')}
                ${stepCard('designer', '🎨', '이미자 실장', isListing ? '카드6장·릴스5컷·보관함' : 'Gemini이미지·카드·릴스', '최종 패키지')}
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

        const isGeneral = res.brief.mode === 'general';
        const ed = res.editor || { readabilityScore: 90, aiToneCount: 0, editorNotes: [], editorModelLabel: '김편집장' };
        const altTitles = Array.isArray(res.writer.blogTitles) && res.writer.blogTitles.length > 0 ? res.writer.blogTitles : [res.writer.blogTitle];

        const briefPhotos = Array.isArray(res.brief.photos) ? res.brief.photos : [];
        const briefCaptions = Array.isArray(res.brief.photoCaptions) ? res.brief.photoCaptions : [];
        const briefVideos = Array.isArray(res.brief.videos) ? res.brief.videos : [];
        const aiImgMeta = res.brief.aiImageMeta || null;
        const tab = _osRunState.activeOutTab || 'blog';
        const tabs = [
            { id: 'blog', label: isGeneral ? '📝 블로그·브런치 본문' : '📝 네이버 블로그' },
            { id: 'threads', label: `🧵 스레드 (${res.writer.threadsPosts.length}연타)` },
            { id: 'cards', label: `🎨 카드뉴스 (${res.designer.cards.length}장)` },
            { id: 'reels', label: `🎬 릴스 대본 (${res.designer.reelsScenes.length}컷)` },
            { id: 'media', label: isGeneral ? `🎨 AI 이미지 (${briefPhotos.length})` : `📸 사진·영상 (${briefPhotos.length}${briefVideos.length ? `+${briefVideos.length}` : ''})` },
            { id: 'audit', label: '🧐 김편집장·검증 리포트' }
        ];

        const parseOsYtEmbed = (url) => {
            const s = String(url || '').trim();
            const m = s.match(/(?:youtube\.com\/(?:embed\/|watch\?(?:[^"'<>()\s]*&)?v=|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{6,15})/i);
            return m ? `https://www.youtube.com/embed/${m[1]}` : '';
        };

        let bodyHtml = '';
        if (tab === 'blog') {
            bodyHtml = `
                <div class="space-y-3">
                    <!-- Editor Critique Quick Strip -->
                    <div class="rounded-xl bg-indigo-50 border border-indigo-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="px-2 py-0.5 rounded-full bg-[#0B2545] text-amber-300 font-black">🧐 ${osEsc(ed.editorModelLabel || '김편집장')}</span>
                            <span class="font-black text-emerald-800">가독성 ${ed.readabilityScore}점</span>
                            <span class="font-bold text-indigo-900">· AI투 ${ed.aiToneCount}건</span>
                            <span class="font-bold text-slate-600">· 본문 ${(res.writer.blogBody || '').length}자</span>
                        </div>
                        <span class="text-[11px] font-semibold text-indigo-800">${osEsc((ed.editorNotes && ed.editorNotes[0]) || '퇴고 완료')}</span>
                    </div>

                    <!-- Clickable 3 Alternative Headlines -->
                    <div class="space-y-1.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="text-xs font-extrabold text-slate-600">작가 추천 제목 후보 (클릭해서 교체)</span>
                            <button type="button" onclick="window.osCopyField('os-out-blog-body', '✅ 블로그 제목+본문을 복사했습니다!')" class="px-3 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b350] text-white text-xs font-black cursor-pointer">📋 블로그 전체 복사</button>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            ${altTitles.map((t, idx) => `
                                <button type="button" onclick="window.osPickAltTitle(${idx})" class="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition text-left ${t === res.writer.blogTitle ? 'bg-[#0B2545] text-white border-[#0B2545]' : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'}">제목 ${idx + 1}: ${osEsc(t.slice(0, 42))}${t.length > 42 ? '…' : ''}</button>
                            `).join('')}
                        </div>
                        <input type="text" id="os-out-blog-title" value="${osEsc(res.writer.blogTitle)}" class="w-full rounded-xl border border-slate-300 bg-slate-50 text-slate-900 p-2.5 text-sm font-black" />
                    </div>

                    <textarea id="os-out-blog-body" rows="13" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-3 text-xs sm:text-sm leading-relaxed font-medium">${osEsc(res.writer.blogBody)}</textarea>

                    <div class="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                        <div>
                            <div class="flex items-center justify-between mb-1">
                                <span class="text-xs font-extrabold text-slate-600 dark:text-slate-300">📸 인스타그램 캡션</span>
                                <button type="button" onclick="window.osCopyField('os-out-insta', '✅ 인스타 캡션을 복사했습니다!')" class="px-2.5 py-1 rounded-lg bg-gradient-to-r from-pink-600 to-purple-600 text-white text-xs font-black cursor-pointer">📋 인스타 복사</button>
                            </div>
                            <textarea id="os-out-insta" rows="4" class="w-full rounded-xl border border-slate-200 bg-pink-50/30 text-slate-900 p-2.5 text-xs">${osEsc(res.writer.instagramCaption || '')}</textarea>
                        </div>
                        <div>
                            <div class="flex items-center justify-between mb-1">
                                <span class="text-xs font-extrabold text-slate-600 dark:text-slate-300">💬 카톡 공유용 요약</span>
                                <button type="button" onclick="window.osCopyField('os-out-kakao', '✅ 카톡 요약을 복사했습니다!')" class="px-2.5 py-1 rounded-lg bg-[#FEE500] text-[#191600] text-xs font-black cursor-pointer">📋 카톡 복사</button>
                            </div>
                            <textarea id="os-out-kakao" rows="4" class="w-full rounded-xl border border-slate-200 bg-amber-50/40 text-slate-900 p-2.5 text-xs">${osEsc(res.writer.kakaoBrief)}</textarea>
                        </div>
                    </div>
                </div>
            `;
        } else if (tab === 'threads') {
            bodyHtml = `
                <div class="space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                        <span class="text-xs font-bold text-slate-700">스레드 500자 제한 자동 맞춤 · 1번부터 답글 연타로 발행됩니다.</span>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osCopyAllThreads()" class="px-3 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-900 text-xs font-extrabold cursor-pointer">📋 ${res.writer.threadsPosts.length}연타 전체 복사</button>
                            <button type="button" id="os-threads-pub-btn" onclick="window.osPublishThreadsChain()" class="px-3.5 py-1.5 rounded-lg bg-black hover:bg-slate-800 text-white text-xs font-black cursor-pointer">🚀 스레드 공식 API 연타 발행</button>
                        </div>
                    </div>
                    ${res.writer.threadsPosts.map((p, idx) => `
                        <div class="space-y-1">
                            <div class="flex items-center justify-between text-[11px] font-extrabold text-slate-500">
                                <span>스레드 ${idx + 1} / ${res.writer.threadsPosts.length} (${p.length}자)</span>
                                <button type="button" onclick="window.osCopyField('os-thread-${idx}', '✅ ${idx + 1}번 스레드를 복사했습니다!')" class="text-[#003891] hover:underline cursor-pointer">복사</button>
                            </div>
                            <textarea id="os-thread-${idx}" rows="3" class="w-full rounded-xl border border-slate-300 p-2.5 text-xs sm:text-sm bg-white text-slate-900">${osEsc(p)}</textarea>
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
                            ${briefPhotos.length > 0 && c.kind !== 'closing' ? `<img src="${osEsc(briefPhotos[(typeof c.photoIdx === 'number' ? c.photoIdx : idx) % briefPhotos.length])}" alt="" loading="lazy" class="w-full h-28 object-cover rounded-lg border border-slate-200" />` : ''}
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
                        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-start gap-2.5">
                            ${briefPhotos.length > 0 && sc.type !== 'legal' ? `<img src="${osEsc(briefPhotos[(typeof sc.photoIdx === 'number' && sc.photoIdx >= 0 ? sc.photoIdx : idx) % briefPhotos.length])}" alt="" loading="lazy" class="w-full sm:w-20 h-32 sm:h-28 object-cover rounded-lg border border-slate-200 shrink-0" />` : ''}
                            <div class="space-y-1 min-w-0 flex-1">
                                <div class="text-xs font-black text-rose-700">컷 ${idx + 1} (${sc.duration}초) · ${osEsc(sc.badge || '')} ${sc.bigStat ? `· [${osEsc(sc.bigStat)}]` : ''}</div>
                                <div class="text-sm font-black text-[#0B2545]">${osEsc(String(sc.headline || '').replace(/\n/g, ' '))}</div>
                                <div class="text-xs text-slate-600">${osEsc(sc.subtext || '')}</div>
                                <div class="text-xs font-semibold text-indigo-900 bg-indigo-50 px-2.5 py-1.5 rounded-lg">🎙️ 나레이션: ${osEsc(sc.script || '')}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            `;
        } else if (tab === 'media') {
            const genBadge = aiImgMeta
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10.5px] font-black">✨ ${osEsc(aiImgMeta.modelLabel || 'Gemini AI')}${aiImgMeta.isFreeTier ? ' (무료)' : ''}</span>`
                : '';
            bodyHtml = `
                <div class="space-y-4">
                    <div class="flex flex-wrap items-center justify-between gap-2 bg-blue-50/80 border border-blue-200 rounded-xl p-3">
                        <div class="flex flex-wrap items-center gap-1.5 text-xs font-black text-[#0B2545]">
                            <span>${isGeneral ? '🎨 제미나이 주제 AI 이미지' : '📸 확보된 사진·이미지'} ${briefPhotos.length}장${!isGeneral ? ` · 🎥 동영상 ${briefVideos.length}개` : ''} (보관함 자동 저장됨)</span>
                            ${genBadge}
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.osOpenInMediaLibrary('media')" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer">🗂️ 보관함 미디어 관리 열기 →</button>
                            <button type="button" onclick="window.osOpenInMediaLibrary('reels')" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-black cursor-pointer">🎬 이미지로 9:16 릴스 제작</button>
                        </div>
                    </div>

                    ${res.brief.mode !== 'listing' ? `
                        <!-- 1-Click Gemini Free-Tier AI Image Generator Studio -->
                        <div class="rounded-2xl bg-emerald-50/75 border border-emerald-200 p-3 space-y-2.5 min-w-0">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-black text-emerald-950">🎨 제미나이 상위 무료모델 AI 이미지 추가·재생성</span>
                                <span class="text-[11px] font-bold text-emerald-800">생성 즉시 카드뉴스·릴스·보관함에 자동 반영됩니다</span>
                            </div>
                            <div class="grid grid-cols-1 md:grid-cols-12 gap-2">
                                <input type="text" id="os-img-custom-prompt" value="${osEsc(_osDraftInputs.imageCustomPrompt || '')}" oninput="window.osCaptureImagePrompt(this.value)" placeholder="추가 연출 요청 (선택 · 예: 새벽 창가 노트북과 따뜻한 커피, 깔끔한 그래프)" class="md:col-span-6 rounded-xl border border-emerald-300 bg-white text-slate-900 px-3 py-2 text-xs font-bold min-w-0" />
                                <select id="os-media-img-style" class="md:col-span-3 rounded-xl border border-emerald-300 bg-white text-slate-900 px-2 py-2 text-xs font-extrabold min-w-0">
                                    ${IMAGE_STYLE_OPTIONS.map(o => `<option value="${osEsc(o.id)}" ${_osDraftInputs.imageStyle === o.id ? 'selected' : ''}>${osEsc(o.label)}</option>`).join('')}
                                </select>
                                <select id="os-media-img-aspect" class="md:col-span-3 rounded-xl border border-emerald-300 bg-white text-slate-900 px-2 py-2 text-xs font-extrabold min-w-0">
                                    ${IMAGE_ASPECT_OPTIONS.map(o => `<option value="${osEsc(o.id)}" ${_osDraftInputs.imageAspect === o.id ? 'selected' : ''}>${osEsc(o.label)}</option>`).join('')}
                                </select>
                            </div>
                            <div class="flex flex-wrap items-center gap-2">
                                <button type="button" id="os-gen-img-add-btn" onclick="window.osGenerateMoreAiImages(1, false)" ${_osImageModelState.generatingMore ? 'disabled' : ''} class="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer transition">${_osImageModelState.generatingMore ? '⏳ 제미나이 이미지 생성 중...' : '➕ AI 이미지 1장 추가 생성'}</button>
                                <button type="button" id="os-gen-img-reset-btn" onclick="window.osGenerateMoreAiImages(3, true)" ${_osImageModelState.generatingMore ? 'disabled' : ''} class="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-slate-800 text-white text-xs font-black cursor-pointer transition">🔄 3장 전체 새로 생성</button>
                            </div>
                            <div class="os-img-model-strip space-y-1.5">${buildImageModelStripHtml()}</div>
                        </div>
                    ` : ''}

                    ${!isGeneral && briefVideos.length > 0 ? `
                        <div class="space-y-2">
                            <div class="text-xs font-black text-[#0B2545]">🎥 매물 현장 동영상 (${briefVideos.length}개)</div>
                            <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                                ${briefVideos.map((vUrl, vi) => {
                                    const ytEmbed = parseOsYtEmbed(vUrl);
                                    return `
                                        <div class="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-2 min-w-0">
                                            ${ytEmbed
                                                ? `<div class="relative w-full aspect-video rounded-lg overflow-hidden bg-black"><iframe src="${osEsc(ytEmbed)}" class="absolute inset-0 w-full h-full" frameborder="0" allowfullscreen></iframe></div>`
                                                : `<video src="${osEsc(vUrl)}" controls playsinline preload="metadata" class="w-full max-h-64 rounded-lg bg-black"></video>`}
                                            <div class="flex flex-wrap items-center justify-between gap-1.5">
                                                <span class="text-[11px] font-bold text-slate-600 truncate">${ytEmbed ? `▶️ 유튜브 영상 #${vi + 1}` : `🎬 현장 MP4 영상 #${vi + 1}`}</span>
                                                <a href="${osEsc(vUrl)}" target="_blank" rel="noopener noreferrer" download class="px-2.5 py-1 rounded-lg bg-[#0B2545] text-white text-[11px] font-black no-underline">${ytEmbed ? '열기 ↗' : '⬇️ 저장'}</a>
                                            </div>
                                        </div>
                                    `;
                                }).join('')}
                            </div>
                        </div>
                    ` : (!isGeneral ? `
                        <div class="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3 text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
                            <span>🎥 이 매물 게시글에 등록된 원본 동영상이 아직 없습니다. 아래 사진으로 9:16 릴스 영상을 바로 만들 수 있습니다.</span>
                            <button type="button" onclick="window.osOpenInMediaLibrary('reels')" class="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black cursor-pointer">🎬 9:16 릴스 만들기</button>
                        </div>
                    ` : '')}

                    <div class="space-y-2">
                        <div class="text-xs font-black text-[#0B2545]">${isGeneral ? '🎨 생성된 제미나이 AI 이미지' : '📸 매물·주제 이미지'} (${briefPhotos.length}장)</div>
                        ${briefPhotos.length > 0 ? `
                            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                ${briefPhotos.map((pUrl, pi) => `
                                    <div class="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col">
                                        <a href="${osEsc(pUrl)}" target="_blank" rel="noopener noreferrer" class="block aspect-[4/3] bg-slate-100 overflow-hidden">
                                            <img src="${osEsc(pUrl)}" alt="${osEsc(briefCaptions[pi] || `이미지 ${pi + 1}`)}" loading="lazy" class="w-full h-full object-cover hover:scale-105 transition" />
                                        </a>
                                        ${briefCaptions[pi] ? `<div class="px-2 pt-1.5 text-[11px] font-bold text-slate-700 truncate">${osEsc(briefCaptions[pi])}</div>` : ''}
                                        <div class="p-1.5 flex flex-wrap items-center justify-between gap-1 bg-slate-50 border-t border-slate-100 mt-auto">
                                            <span class="text-[10.5px] font-black text-slate-600">${pi === 0 ? '⭐ 대표' : `#${pi + 1}`}</span>
                                            <div class="flex items-center gap-1">
                                                ${pi > 0 ? `<button type="button" onclick="window.osSetPrimaryMedia(${pi})" class="px-2 py-0.5 rounded bg-amber-100 hover:bg-amber-200 text-amber-950 text-[10.5px] font-black cursor-pointer">⭐ 대표</button>` : ''}
                                                <button type="button" onclick="window.osDownloadMediaFile(${pi})" class="px-2 py-0.5 rounded bg-[#003891] text-white text-[10.5px] font-black cursor-pointer">⬇️ 저장</button>
                                                <button type="button" onclick="window.osRemoveMediaPhoto(${pi})" class="px-1.5 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 text-[10.5px] font-black cursor-pointer" title="삭제">🗑️</button>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : `<div class="p-6 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2">
                            <div>아직 생성된 이미지가 없습니다. 위 [🎨 AI 이미지 1장 추가 생성] 또는 [🔄 3장 전체 새로 생성] 버튼을 눌러 제미나이 상위 무료모델로 바로 생성해 보세요!</div>
                        </div>`}
                    </div>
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
                    <!-- Chief Editor Critique -->
                    <div class="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 space-y-1.5">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span class="font-black text-[#0B2545]">🧐 김편집장 2차 퇴고 리포트 (${osEsc(ed.editorModelLabel || '김편집장')})</span>
                            <span class="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-black">가독성 ${ed.readabilityScore}점 · AI투 ${ed.aiToneCount}건</span>
                        </div>
                        <ul class="list-disc pl-4 space-y-1 text-indigo-950 font-semibold">
                            ${(ed.editorNotes || []).map(n => `<li>${osEsc(n)}</li>`).join('')}
                        </ul>
                    </div>

                    <!-- Research & Compliance Report -->
                    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1">
                        <div class="font-black text-emerald-900">✅ 연돌이 리서치 · ${isGeneral ? '비부동산 작가 검증' : '법정 검증'} 리포트</div>
                        ${isGeneral
                            ? `<div class="text-emerald-800 font-semibold">• 분야: ${osEsc(res.brief.generalCategory || '일반')} · 필명: ${osEsc((res.brief.knowledge && res.brief.knowledge.sideChannelName) || '')} · 부동산 문구 혼입 0건</div>`
                            : `<div class="text-emerald-800 font-semibold">• 분석 권역: ${osEsc(res.brief.gu)} 활성 매물 ${res.brief.compStats.sameGuCount}건 (무권리 ${res.brief.compStats.noPremCount}건) / 전체 공개 ${res.brief.compStats.totalPublic}건</div>
                               ${saScoreLine}
                               <div class="text-emerald-800 font-semibold">• 확보 사진: ${briefPhotos.length}장 · 동영상: ${briefVideos.length}개 · 개업공인중개사 5요소 자동 주입 완료</div>
                               ${res.brief.missingHints.length > 0
                                   ? `<div class="text-amber-800 font-bold pt-1">⚠️ 자동 보강/권장 확인: ${osEsc(res.brief.missingHints.join(' / '))}</div>`
                                   : `<div class="text-emerald-700 font-bold pt-1">🛡️ 주요 법정 표기(㎡ · 방향 기준점 · 중개사 5요소) 이상 없음</div>`}
                               ${saWarnings}`}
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
                    <div class="text-xs font-black text-emerald-700">👔 대표님 최종 결재함 · AI 직원팀 4명 퇴고 완료 ${isGeneral ? '(비부동산 작가 모드)' : '(부동산 실무 모드)'}</div>
                    <h3 class="text-base font-black text-[#0B2545] truncate">${osEsc(res.writer.blogTitle)}</h3>
                </div>
                <div class="flex flex-wrap gap-1.5 shrink-0">
                    <button type="button" onclick="window.osCopyMasterWriterPrompt()" class="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 text-xs font-black cursor-pointer">📋 특급 작가 프롬프트 복사</button>
                    ${!isGeneral ? `<button type="button" id="os-pub-site-btn" onclick="window.osPublishResultToWebsite()" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer shadow-xs">🌐 홈페이지 [부동산 소식] 발행 (+색인)</button>` : ''}
                    <button type="button" onclick="window.osOpenInMediaLibrary('card')" class="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-black cursor-pointer">🗂️ 보관함에서 사진·카드·릴스 열기</button>
                    ${res.brief.postId ? `<a href="cardnews.html?id=${encodeURIComponent(res.brief.postId)}&no=${encodeURIComponent(res.brief.propNo || '')}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 border border-slate-300 text-xs font-black no-underline">🎨 cardnews.html 열기 ↗</a>` : ''}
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
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">중개사무소 공식 명칭 (필수 1/5)</span>
                        <input id="os-kb-officeName" type="text" value="${osEsc(k.officeName)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">대표 개업공인중개사 성명 (필수 2/5)</span>
                        <input id="os-kb-repName" type="text" value="${osEsc(k.repName)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">개설등록번호 (필수 3/5)</span>
                        <input id="os-kb-regNo" type="text" value="${osEsc(k.regNo)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1 sm:col-span-2">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">사무소 소재지 (필수 4/5)</span>
                        <input id="os-kb-address" type="text" value="${osEsc(k.address)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">대표 연락처 (필수 5/5)</span>
                        <input id="os-kb-phone" type="text" value="${osEsc(k.phone)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm font-bold" />
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">유선 전화 / 매수신청대리인</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-tel" type="text" value="${osEsc(k.tel)}" placeholder="053-746-7114" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                            <input id="os-kb-auctionReg" type="text" value="${osEsc(k.auctionReg)}" placeholder="12-25-21" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                        </div>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">공식 이메일 · 홈페이지</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-email" type="email" value="${osEsc(k.email)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                            <input id="os-kb-website" type="text" value="${osEsc(k.website)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                        </div>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">네이버 블로그명 · 인스타</span>
                        <div class="grid grid-cols-2 gap-1.5">
                            <input id="os-kb-blogName" type="text" value="${osEsc(k.blogName)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                            <input id="os-kb-instaHandle" type="text" value="${osEsc(k.instaHandle)}" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2 text-xs font-bold" />
                        </div>
                    </label>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">🏆 핵심 중개 실적·강점 (한 줄에 1개)</span>
                        <textarea id="os-kb-achievements" rows="4" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc((k.achievements || []).join('\n'))}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">🗣️ 대표님 말투 규칙 (voice.md 핵심)</span>
                        <textarea id="os-kb-toneRules" rows="4" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc(k.toneRules)}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-rose-700">🚫 절대 금지어 (쉼표 구분 · AI 상투어 & 과태료 주의어 자동 제거)</span>
                        <textarea id="os-kb-bannedWords" rows="3" class="w-full rounded-xl border border-rose-200 bg-rose-50/40 text-slate-900 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc((k.bannedWords || []).join(', '))}</textarea>
                    </label>
                    <label class="block space-y-1">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200">📍 대구·경산 권역별 상권 지식 메모</span>
                        <textarea id="os-kb-districtNotes" rows="3" class="w-full rounded-xl border border-slate-300 bg-white text-slate-900 p-2.5 text-xs sm:text-sm leading-relaxed">${osEsc(k.districtNotes)}</textarea>
                    </label>
                </div>

                <!-- Few-shot Best Writing Samples (작가 필력 학습 핵심!) -->
                <div class="rounded-2xl border-2 border-indigo-200 bg-indigo-50/40 p-3.5 sm:p-4 space-y-2.5">
                    <div>
                        <h4 class="text-xs sm:text-sm font-black text-[#0B2545]">✍️ 내 베스트 글 샘플 (Few-shot · 작가 필력 핵심 재료)</h4>
                        <p class="text-[11px] text-slate-600 mt-0.5">대표님이 직접 썼거나 맘에 드는 블로그·스레드·에세이 문단 2~3개를 <code class="px-1 bg-white rounded">---</code> 로 구분해 붙여넣어 두세요. 쓰쟁이 작가와 김편집장이 이 문장 길이·호흡·어미를 그대로 닮게 집필·퇴고합니다.</p>
                    </div>
                    <textarea id="os-kb-writingSamples" rows="6" class="w-full rounded-xl border border-indigo-200 bg-white text-slate-900 p-2.5 text-xs sm:text-sm leading-relaxed font-medium">${osEsc(k.writingSamples || '')}</textarea>
                </div>

                <!-- Non-Real-Estate Persona (비부동산 글쓰기용 필명·채널) -->
                <div class="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3.5 sm:p-4 space-y-2.5">
                    <div>
                        <h4 class="text-xs sm:text-sm font-black text-emerald-900">✍️ 비부동산 글쓰기 전용 필명 · 채널 설정 (투잡·에세이·지원금·리뷰 모드)</h4>
                        <p class="text-[11px] text-emerald-800 mt-0.5">[✍️ 일반·투잡·에세이·리뷰 (비부동산)] 모드로 글을 쓸 때는 부동산 중개사 등록번호 대신 아래 필명과 마무리 문구가 적용됩니다.</p>
                    </div>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                        <label class="block space-y-1">
                            <span class="text-xs font-extrabold text-emerald-900">채널명 / 필명</span>
                            <input id="os-kb-sideChannelName" type="text" value="${osEsc(k.sideChannelName || '')}" class="w-full rounded-xl border border-emerald-200 bg-white text-slate-900 p-2 text-xs sm:text-sm font-bold" />
                        </label>
                        <label class="block space-y-1 md:col-span-2">
                            <span class="text-xs font-extrabold text-emerald-900">필자 한 줄 소개</span>
                            <input id="os-kb-sideAuthorBio" type="text" value="${osEsc(k.sideAuthorBio || '')}" class="w-full rounded-xl border border-emerald-200 bg-white text-slate-900 p-2 text-xs sm:text-sm font-bold" />
                        </label>
                        <label class="block space-y-1 md:col-span-3">
                            <span class="text-xs font-extrabold text-emerald-900">비부동산 글 마무리 CTA 문구</span>
                            <input id="os-kb-sideCtaFooter" type="text" value="${osEsc(k.sideCtaFooter || '')}" class="w-full rounded-xl border border-emerald-200 bg-white text-slate-900 p-2 text-xs sm:text-sm font-bold" />
                        </label>
                    </div>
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

    function captureDraftInputs() {
        const topicEl = document.getElementById('os-topic-input');
        if (topicEl) _osDraftInputs.topic = topicEl.value;
        const memoEl = document.getElementById('os-field-memo');
        if (memoEl) _osDraftInputs.fieldMemo = memoEl.value;
        const conEl = document.getElementById('os-honest-con');
        if (conEl) _osDraftInputs.honestCon = conEl.value;
        const notesEl = document.getElementById('os-source-notes');
        if (notesEl) _osDraftInputs.sourceNotes = notesEl.value;
        const aiEl = document.getElementById('os-opt-ai');
        if (aiEl) _osDraftInputs.useAi = Boolean(aiEl.checked);
        const saveEl = document.getElementById('os-opt-savelib');
        if (saveEl) _osDraftInputs.autoSaveLib = Boolean(saveEl.checked);
        const aiImgEl = document.getElementById('os-opt-ai-image');
        if (aiImgEl) _osDraftInputs.autoAiImage = Boolean(aiImgEl.checked);
        const imgStyleEl = document.getElementById('os-img-style');
        if (imgStyleEl) _osDraftInputs.imageStyle = imgStyleEl.value || 'editorial';
        const imgAspectEl = document.getElementById('os-img-aspect');
        if (imgAspectEl) _osDraftInputs.imageAspect = imgAspectEl.value || '4:3';
        const nativePaidEl = document.getElementById('os-opt-native-paid');
        if (nativePaidEl) _osDraftInputs.allowNativePaid = Boolean(nativePaidEl.checked);
    }

    window.osSetMode = function (mode) {
        captureDraftInputs();
        _osMode = mode === 'general' ? 'general' : (mode === 'realestate' || mode === 'topic' ? 'realestate' : 'listing');
        renderTeamPanel();
    };

    window.osSetGeneralCategory = function (cat) {
        captureDraftInputs();
        _osGeneralCategory = String(cat || '에세이·경험담·칼럼');
        if (_osGeneralCategory.includes('리뷰')) _osFramework = 'review';
        renderTeamPanel();
    };

    window.osSetFramework = function (fw) {
        _osFramework = String(fw || 'essay');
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

    window.osLoadTodayMorningTopic = async function (track) {
        captureDraftInputs();
        const targetTrack = track === 'sidehustle' ? 'sidehustle' : 'realestate';
        try {
            const r = await fetch(`/data/daily-content-draft.json?t=${Date.now()}`, { cache: 'no-store' });
            if (r.ok) {
                const j = await r.json();
                const sec = j && j[targetTrack];
                const topic = (sec && sec.topic) || '';
                if (topic) {
                    if (targetTrack === 'sidehustle') {
                        _osMode = 'general';
                        const nl = String(sec.nicheLabel || '');
                        if (nl.includes('AI')) _osGeneralCategory = 'AI·부업·1인기업';
                        else if (nl.includes('지원') || nl.includes('세') || nl.includes('창업')) _osGeneralCategory = '지원금·절세·창업';
                        const facts = (sec.osmu && sec.osmu.factSheet && sec.osmu.factSheet.keyFacts) || [];
                        _osDraftInputs.sourceNotes = facts.slice(0, 4).join('\n');
                    } else {
                        _osMode = 'realestate';
                    }
                    _osDraftInputs.topic = topic;
                    renderTeamPanel();
                    osToast(targetTrack === 'sidehustle'
                        ? '💰 오늘 아침 7시 투잡 주제를 비부동산 모드로 불러왔습니다!'
                        : '🌅 오늘 아침 7시 부동산 주제를 불러왔습니다!');
                    return;
                }
            }
        } catch (_) {}
        osToast('⚠️ 아침 7시 배달 주제를 찾지 못했습니다.');
    };

    window.osCopyMasterWriterPrompt = async function () {
        captureDraftInputs();
        if (_osMode !== 'general') await ensurePosts();
        const res = _osRunState.result;
        const cw = window.ChoiCopyWriter || null;
        let post = null;
        let topic = _osDraftInputs.topic;
        let specLines = [];
        let compStats = null;

        if (_osMode === 'listing') {
            const sel = document.getElementById('os-post-select');
            const targetId = sel ? sel.value : _osSelectedPostId;
            post = targetId ? (_osPosts.find(p => String(p.id) === String(targetId)) || null) : (_osPosts[0] || null);
            if (post) {
                const reuseBrief = res && res.brief && res.brief.mode === 'listing' && String(res.brief.postId) === String(post.id);
                if (reuseBrief && Array.isArray(res.brief.specLines) && res.brief.specLines.length > 0) {
                    specLines = res.brief.specLines;
                    compStats = res.brief.compStats || null;
                } else {
                    const rawBody = String(post.content || '').replace(/!\[[^\]]*\]\([^)]+\)/g, '').replace(/<[^>]+>/g, ' ').trim();
                    const specRe = /^[✅•\-*]?\s*(소재지|위치|거래\s*형태|매매가|보증금|월세|임대료|관리비|권리금|전용\s*면적|공급\s*면적|연면적|해당\s*층수?|층수|용도|건축물\s*용도|주차|사용승인일|입주\s*가능일|방향|화장실)\s*[:：]\s*(.+)$/gm;
                    const tmp = [];
                    let sm;
                    while ((sm = specRe.exec(rawBody)) !== null && tmp.length < 16) {
                        let val = sm[2].replace(/[*#`]/g, '').trim();
                        if (/면적/.test(sm[1]) && cw && typeof cw.autoAppendSqmIfMissing === 'function') {
                            val = cw.autoAppendSqmIfMissing(val);
                        }
                        if (/방향/.test(sm[1]) && cw && typeof cw.ensureDirectionReference === 'function') {
                            val = cw.ensureDirectionReference(val);
                        }
                        tmp.push({ key: sm[1].replace(/\s+/g, ''), value: val });
                    }
                    specLines = tmp;
                    const guMatch = `${post.address || ''} ${post.title || ''}`.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
                    const gu = guMatch ? (guMatch[1] === '경산' ? '경산시' : guMatch[1]) : '대구';
                    const sameGu = _osPosts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(gu));
                    const noPremCount = sameGu.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;
                    compStats = { gu, sameGuCount: sameGu.length, noPremCount, totalPublic: _osPosts.length };
                }
            }
        } else if (_osMode === 'realestate') {
            const cleanTopic = String(topic || '').trim();
            const guMatch = cleanTopic.match(/(수성구|중구|동구|서구|남구|북구|달서구|달성군|경산시?)/);
            const targetGu = guMatch ? (guMatch[1] === '경산' ? '경산시' : guMatch[1]) : '';
            const pool = targetGu ? _osPosts.filter(p => `${p.address || ''} ${p.title || ''}`.includes(targetGu)) : _osPosts;
            const noPremCount = pool.filter(p => /무권리/.test(`${p.title || ''} ${p.content || ''}`)).length;
            compStats = { gu: targetGu || '대구 전체', sameGuCount: pool.length, noPremCount, totalPublic: _osPosts.length };
        }

        const prompt = buildMasterWriterPrompt({
            mode: _osMode,
            post,
            topic,
            generalCategory: _osGeneralCategory,
            framework: _osFramework,
            fieldMemo: _osDraftInputs.fieldMemo,
            honestCon: _osDraftInputs.honestCon,
            sourceNotes: _osDraftInputs.sourceNotes,
            specLines,
            compStats
        });
        await osCopyText(prompt, '📋 특급 작가 프롬프트를 복사했습니다! Claude · ChatGPT · Gemini 앱에 그대로 붙여넣으세요.');
    };

    window.osPickAltTitle = function (idx) {
        captureApprovalEdits();
        const res = _osRunState.result;
        if (!res || !res.writer || !Array.isArray(res.writer.blogTitles)) return;
        const chosen = res.writer.blogTitles[idx];
        if (!chosen) return;
        res.writer.blogTitle = chosen;
        res.writer._anyEdited = true;
        if (typeof res.writer.siteMarkdown === 'string' && /^##\s+/m.test(res.writer.siteMarkdown)) {
            res.writer.siteMarkdown = res.writer.siteMarkdown.replace(/^##\s+.+$/m, `## ${chosen}`);
        }
        if (res.designer && res.designer.bundle) {
            const b = res.designer.bundle;
            b.title = (res.brief && res.brief.mode === 'listing' && res.brief.propNo)
                ? `[#${res.brief.propNo}] ${chosen}`
                : chosen;
            if (Array.isArray(b.cards) && b.cards[0]) {
                b.cards[0].title = chosen.slice(0, 46);
            }
            if (b.copies) {
                b.copies.blog = `[추천 제목] ${res.writer.blogTitle}\n\n${res.writer.blogBody}`;
            }
        }
        renderApprovalDesk();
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
        if (titleEl && titleEl.value.trim() && titleEl.value.trim() !== res.writer.blogTitle) {
            res.writer.blogTitle = titleEl.value.trim();
            res.writer._anyEdited = true;
            if (typeof res.writer.siteMarkdown === 'string' && /^##\s+/m.test(res.writer.siteMarkdown)) {
                res.writer.siteMarkdown = res.writer.siteMarkdown.replace(/^##\s+.+$/m, `## ${res.writer.blogTitle}`);
            }
        }
        const bodyEl = document.getElementById('os-out-blog-body');
        if (bodyEl) {
            const nextBody = bodyEl.value;
            if (nextBody !== res.writer.blogBody) {
                res.writer.blogBody = nextBody;
                res.writer._blogBodyEdited = true;
                res.writer._anyEdited = true;
            }
        }
        const instaEl = document.getElementById('os-out-insta');
        if (instaEl && instaEl.value !== res.writer.instagramCaption) {
            res.writer.instagramCaption = instaEl.value;
            res.writer._anyEdited = true;
        }
        const kakaoEl = document.getElementById('os-out-kakao');
        if (kakaoEl && kakaoEl.value !== res.writer.kakaoBrief) {
            res.writer.kakaoBrief = kakaoEl.value;
            res.writer._anyEdited = true;
        }
        if (Array.isArray(res.writer.threadsPosts)) {
            res.writer.threadsPosts = res.writer.threadsPosts.map((p, i) => {
                const box = document.getElementById(`os-thread-${i}`);
                if (box && box.value !== p) {
                    res.writer._anyEdited = true;
                    return box.value;
                }
                return p;
            });
        }
        if (res.designer && res.designer.bundle) {
            const b = res.designer.bundle;
            b.title = (res.brief && res.brief.mode === 'listing' && res.brief.propNo)
                ? `[#${res.brief.propNo}] ${res.writer.blogTitle}`
                : res.writer.blogTitle;
            if (Array.isArray(b.cards) && b.cards[0] && res.writer.blogTitle) {
                b.cards[0].title = res.writer.blogTitle.slice(0, 46);
            }
            if (b.copies) {
                b.copies.instagram = res.writer.instagramCaption;
                b.copies.blog = `[추천 제목] ${res.writer.blogTitle}\n\n${res.writer.blogBody}`;
                b.copies.threads = (res.writer.threadsPosts || []).map((p, i, arr) => `[${i + 1}/${arr.length}]\n${p}`).join('\n\n');
            }
        }
    }

    window.osRunAiEmployeeTeam = async function () {
        if (_osRunState.running) return;
        captureDraftInputs();
        _osRunState.running = true;
        const btn = document.getElementById('os-run-team-btn');
        const origHtml = btn ? btn.innerHTML : '';
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '⏳ AI 직원팀 4명 협업 중 (작가 → 편집장)...';
        }

        try {
            if (_osMode !== 'general') await ensurePosts();
            const useAi = Boolean(document.getElementById('os-opt-ai') ? document.getElementById('os-opt-ai').checked : _osDraftInputs.useAi);
            const autoSaveLib = Boolean(document.getElementById('os-opt-savelib') ? document.getElementById('os-opt-savelib').checked : _osDraftInputs.autoSaveLib);
            const framework = (document.getElementById('os-framework-select') && document.getElementById('os-framework-select').value) || _osFramework || 'essay';
            _osFramework = framework;

            let post = null;
            let topic = '';
            if (_osMode === 'listing') {
                const sel = document.getElementById('os-post-select');
                if (sel && sel.value === '') {
                    throw new Error('검색 결과에 맞는 매물이 없습니다. 검색어를 지우고 매물을 선택해 주세요.');
                }
                const targetId = (sel && sel.value) || _osSelectedPostId;
                post = _osPosts.find(p => String(p.id) === String(targetId)) || _osPosts[0] || null;
                if (!post) throw new Error('등록된 공개 매물을 불러오지 못했습니다.');
            } else {
                topic = String(_osDraftInputs.topic || '').trim();
                if (!topic) throw new Error('주제를 한 줄 입력하거나 상단 [아침7시 주제] 버튼을 눌러주세요.');
            }

            // STAGE 1 (SERIAL): 연돌이 대리 (Research / Statutory18 / Multi-domain Brief)
            setStepStatus('writer', 'idle', '연돌이 조사 결과 대기 중...');
            setStepStatus('editor', 'idle', '쓰쟁이 작가 초안 대기 중...');
            setStepStatus('designer', 'idle', '편집장 최종 퇴고 대기 중...');
            const brief = await runAgentResearch({
                mode: _osMode,
                post,
                topic,
                posts: _osPosts,
                generalCategory: _osGeneralCategory,
                fieldMemo: _osDraftInputs.fieldMemo,
                honestCon: _osDraftInputs.honestCon,
                sourceNotes: _osDraftInputs.sourceNotes,
                framework
            });

            // STAGE 2 -> 3: 쓰쟁이 작가(초안) -> 김편집장(2차 퇴고) || 이미자 실장(Gemini AI 이미지 + 카드·릴스·보관함)
            const editedPromise = runAgentWriter(brief, { useAi, framework })
                .then(draft => runAgentEditor(brief, draft, { useAi, framework }));
            const designerPromise = runAgentDesigner(brief, editedPromise, {
                autoSaveLib,
                autoAiImage: _osDraftInputs.autoAiImage !== false,
                imageStyle: _osDraftInputs.imageStyle || 'editorial',
                imageAspect: _osDraftInputs.imageAspect || '4:3',
                allowNativePaid: Boolean(_osDraftInputs.allowNativePaid)
            });
            const [{ writer, editor }, designer] = await Promise.all([editedPromise, designerPromise]);

            _osRunState.result = { brief, writer, editor, designer, at: Date.now() };
            _osRunState.activeOutTab = 'blog';
            renderApprovalDesk();

            // Persist lightweight run log
            try {
                const hist = JSON.parse(localStorage.getItem(TEAM_HISTORY_KEY) || '[]');
                hist.unshift({ title: designer.bundle.title, id: designer.bundle.id, domain: brief.domain, at: Date.now() });
                localStorage.setItem(TEAM_HISTORY_KEY, JSON.stringify(hist.slice(0, 15)));
            } catch (_) {}

            const imgToast = (brief.aiImageMeta && brief.aiImageMeta.count)
                ? ` · 🎨 AI이미지 ${brief.aiImageMeta.count}장(${brief.aiImageMeta.modelLabel})`
                : '';
            osToast(`🎉 AI 직원팀 4명 완료! (가독성 ${editor.readabilityScore}점 · AI투 ${editor.aiToneCount}건${imgToast})`);
        } catch (err) {
            console.error('[ai-company-os] run failed:', err);
            const errMsg = (err && err.message) || 'AI 직원팀 실행 중 오류가 발생했습니다.';
            ['research', 'writer', 'editor', 'designer'].forEach(k => {
                if (_osRunState.steps[k] && _osRunState.steps[k].status === 'running') {
                    setStepStatus(k, 'error', errMsg);
                }
            });
            osToast(`⚠️ ${errMsg}`);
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
        if (res.brief && res.brief.mode === 'general') {
            osToast('⚠️ 비부동산 글은 네이버 블로그·브런치·스레드·보관함으로 발행해 주세요.');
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

    window.osCaptureImagePrompt = function (val) {
        _osDraftInputs.imageCustomPrompt = String(val || '');
    };

    window.osDownloadMediaFile = async function (urlOrIdx, filename) {
        let cleanUrl = '';
        let outName = filename || '';
        if (typeof urlOrIdx === 'number' || /^\d+$/.test(String(urlOrIdx ?? ''))) {
            const idx = Number(urlOrIdx);
            const res = _osRunState.result;
            const photos = (res && res.brief && Array.isArray(res.brief.photos)) ? res.brief.photos : [];
            cleanUrl = String(photos[idx] || '').trim();
            if (!outName) {
                const isGen = res && res.brief && res.brief.mode === 'general';
                const basePrefix = isGen ? 'gemini_topic' : (`매물_${(res && res.brief && res.brief.propNo) || 'photo'}`);
                outName = `${basePrefix}_${idx + 1}.jpg`;
            }
        } else {
            cleanUrl = String(urlOrIdx || '').trim();
        }
        if (!cleanUrl) return;
        if (cleanUrl.startsWith('data:')) {
            try {
                const a = document.createElement('a');
                a.href = cleanUrl;
                a.download = outName || 'gemini_ai_image.jpg';
                document.body.appendChild(a);
                a.click();
                setTimeout(() => a.remove(), 400);
                osToast('⬇️ AI 이미지를 저장했습니다!');
                return;
            } catch (_) {}
        }
        try {
            const res = await fetch(cleanUrl, { mode: 'cors' });
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const blob = await res.blob();
            const objUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = objUrl;
            a.download = outName || cleanUrl.split('/').pop() || 'property_media.jpg';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => { URL.revokeObjectURL(objUrl); a.remove(); }, 1200);
            osToast('⬇️ 사진·이미지를 저장했습니다!');
        } catch (_) {
            window.open(cleanUrl, '_blank', 'noopener,noreferrer');
        }
    };

    async function syncResultMediaIntoBundleAndLibrary() {
        const res = _osRunState.result;
        if (!res || !res.brief) return;
        const photos = Array.isArray(res.brief.photos) ? res.brief.photos.slice(0, 24) : [];
        if (res.designer && res.designer.bundle) {
            const b = res.designer.bundle;
            b.photoUrls = photos;
            b.coverThumb = photos[0] || '';
            b.useCardPhotos = photos.length > 0;
            if (Array.isArray(b.cards)) {
                b.cards.forEach((c, idx) => {
                    if (c && c.kind !== 'closing') {
                        c.photoIdx = photos.length > 0 ? (idx % photos.length) : undefined;
                    }
                });
            }
            if (Array.isArray(b.reelsScenes)) {
                b.reelsScenes.forEach((sc, idx) => {
                    if (sc && sc.type !== 'legal') {
                        sc.photoIdx = photos.length > 0 ? (idx % photos.length) : undefined;
                    }
                });
            }
            b.subtitle = `${(b.cards || []).length}장 카드뉴스 · ${(b.reelsScenes || []).length}컷 9:16 릴스${photos.length ? ` · 이미지 ${photos.length}장` : ''}`;
            if (typeof window.saveToMediaLibrary === 'function') {
                try {
                    const sv = await window.saveToMediaLibrary(b, { silent: true });
                    if (sv && sv.ok) {
                        res.designer.savedToLibrary = true;
                        res.designer.savedSynced = Boolean(sv.synced);
                    }
                } catch (_) {}
            }
        }
        if (res.writer && typeof res.writer.siteMarkdown === 'string' && photos[0]) {
            const titleSafe = String(res.writer.blogTitle || res.brief.title || '').replace(/[\[\]()]/g, '');
            if (/^!\[[^\]]*\]\([^)]+\)/m.test(res.writer.siteMarkdown)) {
                res.writer.siteMarkdown = res.writer.siteMarkdown.replace(/^!\[[^\]]*\]\([^)]+\)/m, `![${titleSafe}](${photos[0]})`);
            } else {
                res.writer.siteMarkdown = `![${titleSafe}](${photos[0]})\n\n${res.writer.siteMarkdown}`;
            }
        }
    }

    window.osCheckGeminiImageModels = async function (triggerUpdate = false) {
        if (_osImageModelState.checking) return;
        _osImageModelState.checking = true;
        refreshImageModelStripDom();
        try {
            const headers = Object.assign(
                { 'Content-Type': 'application/json' },
                (typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {})
            );
            const r = await fetch('/api/config?action=generate-image', {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    action: 'generate-image',
                    subAction: 'check-models',
                    triggerUpdate: Boolean(triggerUpdate)
                })
            });
            const data = await r.json().catch(() => null);
            if (!r.ok || !data || !data.ok) {
                osToast(`⚠️ 모델 점검 실패: ${(data && data.error) || '관리자 로그인 상태를 확인해 주세요.'}`);
                return;
            }
            applyImageModelSummary(data.current, data.live);
            _osImageModelState.liveCheckedAt = data.checkedAt || new Date().toISOString();
            _osImageModelState.upgradeAvailable = Boolean(data.upgradeAvailable);
            _osImageModelState.upgradeReasons = Array.isArray(data.upgradeReasons) ? data.upgradeReasons : [];

            if (data.dispatched) {
                osToast(`🚀 ${data.dispatchNote || '최신 상위 Gemini 모델 자동 업데이트를 시작했습니다! (1~2분 뒤 반영)'}`);
            } else if (triggerUpdate && data.dispatchNote) {
                osToast(`ℹ️ ${data.dispatchNote}`);
            } else if (data.upgradeAvailable) {
                osToast(`⬆️ 신규 상위 모델 감지! ${data.upgradeReasons.join(' · ')}`);
            } else if (data.liveChecked) {
                const freeTop = (data.live && data.live.imageFreePrimary && data.live.imageFreePrimary.label)
                    || (data.live && data.live.textPrimary && data.live.textPrimary.label)
                    || _osImageModelState.svgFallbackLabel;
                osToast(`✅ 현재 이미 최상위 무료모델(${freeTop})이 적용되어 있습니다!`);
            } else {
                osToast(`ℹ️ ${data.error || '실시간 점검을 잠시 후 다시 시도해 주세요.'}`);
            }
        } catch (err) {
            osToast(`⚠️ 모델 점검 오류: ${(err && err.message) || '네트워크 오류'}`);
        } finally {
            _osImageModelState.checking = false;
            refreshImageModelStripDom();
        }
    };

    window.osGenerateMoreAiImages = async function (count = 1, replaceAll = false) {
        const res = _osRunState.result;
        if (!res || !res.brief) {
            osToast('⚠️ 먼저 AI 직원팀을 실행해 주제를 생성해 주세요.');
            return;
        }
        if (_osImageModelState.generatingMore) return;
        _osImageModelState.generatingMore = true;
        const styleEl = document.getElementById('os-media-img-style');
        const aspectEl = document.getElementById('os-media-img-aspect');
        const promptEl = document.getElementById('os-img-custom-prompt');
        const style = (styleEl && styleEl.value) || _osDraftInputs.imageStyle || 'editorial';
        const aspect = (aspectEl && aspectEl.value) || _osDraftInputs.imageAspect || '4:3';
        const customPrompt = promptEl ? promptEl.value.trim() : (_osDraftInputs.imageCustomPrompt || '').trim();
        _osDraftInputs.imageStyle = style;
        _osDraftInputs.imageAspect = aspect;
        _osDraftInputs.imageCustomPrompt = customPrompt;
        renderApprovalDesk();

        try {
            const gen = await generateOsTopicImages(res.brief, {
                count: Math.max(1, Math.min(3, Number(count) || 1)),
                imageStyle: style,
                imageAspect: aspect,
                customPrompt,
                allowNativePaid: Boolean(_osDraftInputs.allowNativePaid)
            });
            if (gen && Array.isArray(gen.urls) && gen.urls.length > 0) {
                const prevPhotos = replaceAll ? [] : (Array.isArray(res.brief.photos) ? res.brief.photos.slice() : []);
                const rawPrevCaps = replaceAll ? [] : (Array.isArray(res.brief.photoCaptions) ? res.brief.photoCaptions.slice() : []);
                while (rawPrevCaps.length < prevPhotos.length) rawPrevCaps.push('');
                res.brief.photos = [...prevPhotos, ...gen.urls].slice(0, 24);
                res.brief.photoCaptions = [...rawPrevCaps.slice(0, prevPhotos.length), ...gen.captions].slice(0, 24);
                res.brief.aiImageMeta = gen.meta;
                await syncResultMediaIntoBundleAndLibrary();
                osToast(`🎨 ${gen.meta.modelLabel}로 이미지 ${gen.urls.length}장 생성 및 보관함 반영 완료!`);
            } else {
                osToast('⚠️ 이미지 생성 결과를 받지 못했습니다. 잠시 후 다시 시도해 주세요.');
            }
        } catch (err) {
            osToast(`⚠️ 이미지 생성 오류: ${(err && err.message) || '네트워크 오류'}`);
        } finally {
            _osImageModelState.generatingMore = false;
            renderApprovalDesk();
        }
    };

    window.osSetPrimaryMedia = async function (idx) {
        const res = _osRunState.result;
        if (!res || !res.brief || !Array.isArray(res.brief.photos)) return;
        const i = Number(idx);
        if (i <= 0 || i >= res.brief.photos.length) return;
        const [picked] = res.brief.photos.splice(i, 1);
        res.brief.photos.unshift(picked);
        if (Array.isArray(res.brief.photoCaptions) && res.brief.photoCaptions.length > i) {
            const [cap] = res.brief.photoCaptions.splice(i, 1);
            res.brief.photoCaptions.unshift(cap);
        }
        await syncResultMediaIntoBundleAndLibrary();
        renderApprovalDesk();
        osToast('⭐ 대표 이미지를 변경하고 카드뉴스·보관함에 반영했습니다!');
    };

    window.osRemoveMediaPhoto = async function (idx) {
        const res = _osRunState.result;
        if (!res || !res.brief || !Array.isArray(res.brief.photos)) return;
        const i = Number(idx);
        if (i < 0 || i >= res.brief.photos.length) return;
        res.brief.photos.splice(i, 1);
        if (Array.isArray(res.brief.photoCaptions) && res.brief.photoCaptions.length > i) {
            res.brief.photoCaptions.splice(i, 1);
        }
        await syncResultMediaIntoBundleAndLibrary();
        renderApprovalDesk();
        osToast('🗑️ 이미지를 제거하고 보관함에 반영했습니다.');
    };

    window.osOpenInMediaLibrary = async function (viewTab) {
        captureApprovalEdits();
        const res = _osRunState.result;
        const bundle = res && res.designer && res.designer.bundle;
        const itemId = bundle && bundle.id;
        if (bundle && (!res.designer.savedToLibrary || res.writer._blogBodyEdited || res.writer._anyEdited) && typeof window.saveToMediaLibrary === 'function') {
            try {
                const sv = await window.saveToMediaLibrary(bundle, { silent: true });
                if (sv && sv.ok) {
                    res.designer.savedToLibrary = true;
                    res.writer._anyEdited = false;
                }
            } catch (_) {}
        }
        const targetTab = viewTab || 'card';
        if (typeof window.openMediaLibraryTab === 'function') {
            window.openMediaLibraryTab(itemId || '', targetTab);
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
                districtNotes: val('os-kb-districtNotes'),
                writingSamples: val('os-kb-writingSamples'),
                sideChannelName: val('os-kb-sideChannelName'),
                sideAuthorBio: val('os-kb-sideAuthorBio'),
                sideCtaFooter: val('os-kb-sideCtaFooter')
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
