/**
 * 최가네부동산 0원 나노 바나나 3 (Google Nano Banana 3) 사진 보정 · 가상 시안 · 브랜드 스타일 프롬프트 도우미
 * - 유료 API 과금 0원: 무료 Gemini 웹/앱(gemini.google.com/images)과 1클릭 연동
 * - admin.html / reels-studio.js / cardnews.html / news-write.html 공용 독립 모듈
 * - 자체 스코프 CSS 내장 (Tailwind 미포함 페이지에서도 동일 UI 유지 · 390px 모바일 오버플로 0)
 */
(function () {
    'use strict';

    const GEMINI_IMAGES_URL = 'https://gemini.google.com/images';
    const GEMINI_APP_URL = 'https://gemini.google.com/app';

    const NB_INDUSTRIES = [
        { id: 'cafe', label: '☕ 모던 카페', interior: '따뜻한 우드·화이트 톤의 감성 모던 카페 (에스프레소 바, 간접조명, 깔끔한 테이블 배치)', sign: '모던 카페' },
        { id: 'clinic', label: '🏥 한의원·병의원', interior: '신뢰감 있는 화이트·우드 톤의 깔끔한 한의원/의원 대기실 및 인포데스크 (따뜻한 조명, 고급 마감)', sign: '한의원' },
        { id: 'office', label: '🏢 법인 사무실', interior: '모던한 글라스 파티션 회의실과 화이트 데스크·우드 포인트가 어우러진 프리미엄 법인 오피스', sign: '오피스' },
        { id: 'restaurant', label: '🍽️ 프리미엄 식당', interior: '세련된 조명의 깔끔한 다이닝 홀과 오픈 주방이 돋보이는 프리미엄 외식 매장', sign: '다이닝' },
        { id: 'beauty', label: '💅 뷰티·스튜디오', interior: '화사한 아이보리·베이지 톤의 미니멀 뷰티샵/네일/피부관리 스튜디오 인테리어', sign: '뷰티 스튜디오' },
        { id: 'commerce', label: '🛍️ 공구·상품 컷', interior: '자연광이 들어오는 깔끔한 스튜디오 테이블 위 프리미엄 제품 연출컷', sign: '브랜드 상품' }
    ];

    let _nbState = {
        propNo: '',
        title: '',
        location: '대구광역시',
        area: '',
        trade: '',
        industryId: 'cafe',
        shopName: 'OO한의원',
        customThumbTitle: '',
        sourceHint: ''
    };

    function nbEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function ensureStyleInjected() {
        if (document.getElementById('nb-helper-style')) return;
        const style = document.createElement('style');
        style.id = 'nb-helper-style';
        style.textContent = `
            .nb-backdrop {
                position: fixed; inset: 0; z-index: 99990;
                background: rgba(2, 6, 23, 0.72);
                backdrop-filter: blur(4px);
                display: flex; align-items: center; justify-content: center;
                padding: 12px; box-sizing: border-box;
                font-family: 'Pretendard Variable', 'Pretendard', -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif;
            }
            .nb-backdrop.is-hidden { display: none !important; }
            .nb-modal {
                width: 100%; max-width: 860px; max-height: 92vh;
                background: #FFFFFF; color: #0F172A;
                border-radius: 20px; border: 1px solid #CBD5E1;
                box-shadow: 0 24px 60px rgba(2, 6, 23, 0.45);
                display: flex; flex-direction: column; overflow: hidden;
                box-sizing: border-box;
            }
            .nb-head {
                background: linear-gradient(135deg, #0B2545 0%, #003891 100%);
                color: #FFFFFF; padding: 16px 20px;
                display: flex; align-items: flex-start; justify-content: space-between; gap: 12px;
                flex-shrink: 0;
            }
            .nb-head-title { font-size: 17px; font-weight: 900; line-height: 1.35; margin: 0; }
            .nb-head-sub { font-size: 12px; color: #BFDBFE; margin-top: 4px; line-height: 1.45; }
            .nb-close {
                width: 34px; height: 34px; border-radius: 10px;
                background: rgba(255,255,255,0.14); color: #FFFFFF;
                border: 1px solid rgba(255,255,255,0.22);
                font-size: 20px; font-weight: 800; line-height: 1;
                cursor: pointer; flex-shrink: 0;
                display: inline-flex; align-items: center; justify-content: center;
            }
            .nb-close:hover { background: rgba(255,255,255,0.26); }
            .nb-body {
                padding: 16px 20px 20px; overflow-y: auto; overflow-x: hidden;
                display: flex; flex-direction: column; gap: 14px;
                box-sizing: border-box;
            }
            .nb-top-bar {
                display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px;
                background: #FEFCE8; border: 1px solid #FDE047; border-radius: 14px; padding: 12px 14px;
            }
            .nb-top-bar-text { font-size: 12.5px; color: #713F12; font-weight: 700; line-height: 1.5; flex: 1 1 220px; min-width: 0; }
            .nb-launch-group { display: flex; flex-wrap: wrap; gap: 6px; }
            .nb-btn {
                display: inline-flex; align-items: center; justify-content: center; gap: 5px;
                border-radius: 10px; font-size: 12.5px; font-weight: 800;
                padding: 8px 12px; cursor: pointer; text-decoration: none;
                border: 1px solid transparent; transition: all 0.15s ease;
                white-space: nowrap; box-sizing: border-box;
            }
            .nb-btn-primary { background: #003891; color: #FFFFFF; }
            .nb-btn-primary:hover { background: #002661; }
            .nb-btn-gold { background: #F59E0B; color: #0F172A; }
            .nb-btn-gold:hover { background: #D97706; color: #FFFFFF; }
            .nb-btn-ghost { background: #F8FAFC; color: #1E293B; border-color: #CBD5E1; }
            .nb-btn-ghost:hover { background: #E2E8F0; }
            .nb-controls {
                background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 14px;
                padding: 12px 14px; display: flex; flex-direction: column; gap: 10px;
            }
            .nb-ctrl-grid {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px;
            }
            .nb-field { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
            .nb-field label { font-size: 11px; font-weight: 800; color: #475569; }
            .nb-field input {
                width: 100%; box-sizing: border-box;
                border: 1px solid #CBD5E1; border-radius: 9px;
                padding: 7px 10px; font-size: 12.5px; font-weight: 700; color: #0F172A;
                background: #FFFFFF;
            }
            .nb-field input:focus { outline: none; border-color: #003891; box-shadow: 0 0 0 2px rgba(0,56,145,0.14); }
            .nb-chips { display: flex; flex-wrap: wrap; gap: 6px; }
            .nb-chip {
                padding: 6px 10px; border-radius: 999px; font-size: 12px; font-weight: 800;
                background: #FFFFFF; color: #334155; border: 1px solid #CBD5E1; cursor: pointer;
                transition: all 0.14s ease;
            }
            .nb-chip.is-active { background: #0B2545; color: #FFFFFF; border-color: #0B2545; }
            .nb-cards {
                display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 12px;
            }
            .nb-card {
                border: 1px solid #E2E8F0; border-radius: 14px; background: #FFFFFF;
                padding: 13px 14px; display: flex; flex-direction: column; gap: 8px;
                box-shadow: 0 2px 8px rgba(15,23,42,0.04); min-width: 0;
            }
            .nb-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; }
            .nb-card-title { font-size: 13.5px; font-weight: 900; color: #0B2545; line-height: 1.35; }
            .nb-tool-pill {
                font-size: 10.5px; font-weight: 900; padding: 3px 8px; border-radius: 999px;
                background: #EFF6FF; color: #1D4ED8; border: 1px solid #BFDBFE;
                white-space: nowrap; flex-shrink: 0;
            }
            .nb-tool-pill.warn { background: #FEF3C7; color: #92400E; border-color: #FCD34D; }
            .nb-card-desc { font-size: 11.5px; color: #475569; line-height: 1.45; }
            .nb-prompt-box {
                width: 100%; box-sizing: border-box;
                min-height: 92px; max-height: 150px; resize: vertical;
                border: 1px solid #CBD5E1; border-radius: 10px;
                padding: 8px 10px; font-size: 11.5px; line-height: 1.5;
                color: #1E293B; background: #F8FAFC; font-family: inherit;
            }
            .nb-card-actions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: auto; }
            .nb-card-actions .nb-btn { flex: 1 1 115px; font-size: 12px; padding: 7px 10px; }
            .nb-legal-box {
                background: #ECFDF5; border: 1px solid #6EE7B7; border-radius: 12px;
                padding: 11px 14px; font-size: 12px; color: #065F46; line-height: 1.55;
            }
            .nb-toast {
                position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%);
                z-index: 99999; background: #0B2545; color: #FFFFFF;
                padding: 10px 18px; border-radius: 999px; font-size: 13px; font-weight: 800;
                box-shadow: 0 10px 30px rgba(2,6,23,0.35);
                opacity: 0; pointer-events: none; transition: opacity 0.2s ease;
                max-width: calc(100vw - 32px); text-align: center;
            }
            .nb-toast.is-show { opacity: 1; }
            @media (max-width: 520px) {
                .nb-backdrop { padding: 6px; }
                .nb-head { padding: 13px 14px; }
                .nb-body { padding: 12px 14px 16px; }
                .nb-cards { grid-template-columns: 1fr; }
                .nb-head-title { font-size: 15.5px; }
            }
        `;
        document.head.appendChild(style);
    }

    let _nbToastTimer = null;
    function showNbToast(msg) {
        let el = document.getElementById('nb-helper-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'nb-helper-toast';
            el.className = 'nb-toast';
            document.body.appendChild(el);
        }
        el.textContent = msg;
        el.classList.add('is-show');
        clearTimeout(_nbToastTimer);
        _nbToastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
    }

    async function copyNbText(text) {
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (_) {}
        try {
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            return true;
        } catch (_) {
            return false;
        }
    }

    function buildPromptPresets() {
        const ind = NB_INDUSTRIES.find(x => x.id === _nbState.industryId) || NB_INDUSTRIES[0];
        const loc = (_nbState.location || '대구광역시').trim();
        const area = (_nbState.area || '').trim();
        const propNo = (_nbState.propNo || '').trim();
        const title = (_nbState.title || '').trim();
        const shopName = (_nbState.shopName || ind.sign || 'OO매장').trim();
        const thumbTitle = (_nbState.customThumbTitle || title || `${loc} 핵심 상가·사무실 시세 정리`).trim();
        const spaceHint = [loc, area ? `약 ${area}` : '', title ? `(${title.slice(0, 32)})` : ''].filter(Boolean).join(' ');

        return [
            {
                id: 'cleanup',
                title: '1. 🧹 현장 사진 클린업 (번호판·잡짐 제거 + 채광)',
                tool: 'Erase + Restyle',
                needsAiBadge: false,
                desc: '차량 번호판·행인·전단지·기존 짐만 지우고 맑은 자연 채광으로 보정합니다. 구조 왜곡 금지 지시 포함.',
                prompt: [
                    `이 상업용 부동산 현장 사진(${spaceHint || '대구 상가/사무실'})을 깔끔하게 보정해 줘.`,
                    `1) [Erase] 사진 속 주차된 차량 번호판, 지나가는 사람, 바닥 쓰레기·전단지, 기존 세입자의 지저분한 잡동사니와 전선만 자연스럽게 지워 줘.`,
                    `2) [Restyle] 흐리거나 어두운 조명을 맑은 낮의 깨끗하고 자연스러운 부동산 촬영 채광으로 보정해 줘.`,
                    `3) [중요 원칙] 건물의 실제 구조, 창문 위치, 기둥, 천장 높이, 면적 비율, 주변 도로 형태는 절대 과장하거나 새로 만들지 말고 원본 그대로 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'resize_916',
                title: '2. 📱 가로 매물 사진 → 9:16 릴스·쇼츠 세로 확장',
                tool: 'Resize (9:16)',
                needsAiBadge: false,
                desc: '가로로 찍은 사진을 잘림 없이 9:16 세로 비율로 자연스럽게 확장해 릴스 스튜디오에 바로 올립니다.',
                prompt: [
                    `이 가로 방향 매물 사진을 인스타그램 릴스·유튜브 쇼츠용 9:16 세로 비율(고화질 2K)로 자연스럽게 Resize 확장해 줘.`,
                    `- 원본 사진의 핵심 공간(내부 전경 또는 건물 외관)은 중앙에 그대로 유지하고, 위쪽(천장/맑은 하늘)과 아래쪽(바닥/진입로)만 이질감 없이 이어지게 자연 확장해 줘.`,
                    `- 상단 18%와 하단 32%에는 릴스 자막이 올라갈 예정이니, 너무 복잡한 패턴 대신 깔끔하게 정리된 톤으로 확장해 줘.`,
                    `- 원본 건물의 구조나 간판, 창문 개수는 왜곡하지 마.`
                ].join('\n')
            },
            {
                id: 'virtual_staging',
                title: `3. 🛋️ 공실 → ${ind.label} 가상 인테리어 시안`,
                tool: 'Restyle · 배지 권장',
                needsAiBadge: true,
                desc: '휑한 공실 사진에 추천 업종 인테리어를 입혀 임차인 브리핑 설득력을 높입니다. (업로드 시 AI 배지 ON!)',
                prompt: [
                    `이 공실 상가·사무실 사진(${spaceHint || '대구 상가'})의 실제 벽체, 창문 위치, 기둥, 바닥 면적, 천장고 구조는 100% 그대로 유지한 상태에서,`,
                    `[Restyle] ${ind.interior} 컨셉으로 입점했을 때의 사실적인 가상 인테리어 시안(아키텍처 포토 스타일)을 만들어 줘.`,
                    `- 과장된 합성 티 없이 실제 대구 상권에 바로 시공 가능한 현실적인 자재와 조명 비율로 표현해 줘.`,
                    `- 카메라 앵글과 원근감은 원본 사진과 완전히 동일하게 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'signboard',
                title: `4. 🪧 건물 외관 가상 간판 시안 (${shopName})`,
                tool: 'Select · 배지 권장',
                needsAiBadge: true,
                desc: '건물 외관 사진의 기존 간판 자리에 예비 임차인 상호를 자연스럽게 얹어 계약 결정을 앞당깁니다.',
                prompt: [
                    `이 건물 외관 사진에서 [Select] 기존 간판(또는 빈 간판 자리) 영역만 선택해서 교체해 줘.`,
                    `- 새 간판 상호명(정확한 한글 표기): "${shopName}"`,
                    `- 스타일: 깔끔하고 가독성 높은 현대식 입체 채널 간판(고급 네이비·화이트 또는 골드 포인트), 건물 외벽 재질과 원근감·그림자에 자연스럽게 맞추어 줘.`,
                    `- 간판을 제외한 건물 외벽, 창문, 도로, 주변 상가는 원본 그대로 유지해 줘.`
                ].join('\n')
            },
            {
                id: 'brand_style',
                title: '5. 🎨 최가네 @choi114 브랜드 스타일 저장 + 썸네일',
                tool: 'Style Saving (@choi114)',
                needsAiBadge: false,
                desc: '영상 핵심 기능! 브랜드 컬러(#003891)와 한글 폰트를 1번 저장해 블로그·유튜브 썸네일을 통일합니다.',
                prompt: [
                    `[최가네부동산 브랜드 스타일 가이드 — Gemini에서 @choi114 스타일로 저장 후 재사용]`,
                    `- 브랜드 메인 컬러: 딥 네이비(#0B2545), 최가네 블루(#003891), 골드 포인트(#E8C574), 깨끗한 화이트(#FFFFFF)`,
                    `- 타이포그래피: 깔끔하고 굵은 고딕 한글 폰트 (Noto Sans KR / Pretendard 스타일), 오타 없는 선명한 한글`,
                    `- 구도: 상업용 부동산 전문 매거진·에디토리얼 스타일, 여백이 정돈되고 신뢰감 있는 고급 레이아웃 (16:9 유튜브/블로그 썸네일)`,
                    `- 메인 한글 카피: "${thumbTitle}"`,
                    `- 하단 작은 서명: "최가네부동산 · choi114.com${propNo ? ' · NO.' + propNo : ''}"`,
                    `- 과한 네온·저렴한 전단지 느낌은 제외하고 깔끔한 프리미엄 금융/부동산 리포트 톤으로 제작해 줘.`
                ].join('\n')
            },
            {
                id: 'commerce_cut',
                title: '6. 🛍️ 투잡·공구 대충 찍은 상품 → 스튜디오 컷 & 한글화',
                tool: 'Erase + Restyle',
                needsAiBadge: false,
                desc: '책상에서 폰으로 찍은 제품 사진의 잡배경·외국어 라벨을 정리하고 쇼핑몰 상세 컷으로 바꿉니다.',
                prompt: [
                    `책상에서 촬영한 이 제품 사진을 프리미엄 스마트스토어·인스타 공구용 스튜디오 제품 사진으로 바꿔 줘.`,
                    `1) [Erase] 제품 외 지저분한 배경과 불필요한 외국어 문구만 깔끔하게 정리해 줘.`,
                    `2) [Restyle] 밝은 대리석/우드 테이블 위 자연광이 은은하게 들어오는 고해상도 상업 스튜디오 촬영 톤으로 변환해 줘.`,
                    `3) 제품 본체의 형태와 실제 색상·비율은 그대로 유지하고, 상단 여백에 카드뉴스/릴스 자막을 올릴 수 있게 정돈해 줘.`
                ].join('\n')
            }
        ];
    }

    function renderNbModalContent() {
        const host = document.getElementById('nb-helper-backdrop');
        if (!host) return;
        const presets = buildPromptPresets();
        const indChips = NB_INDUSTRIES.map(ind => `
            <button type="button" class="nb-chip${ind.id === _nbState.industryId ? ' is-active' : ''}" data-nb-ind="${nbEsc(ind.id)}">${nbEsc(ind.label)}</button>
        `).join('');

        const cardsHtml = presets.map(p => `
            <div class="nb-card">
                <div class="nb-card-head">
                    <div class="nb-card-title">${nbEsc(p.title)}</div>
                    <span class="nb-tool-pill${p.needsAiBadge ? ' warn' : ''}">${nbEsc(p.tool)}</span>
                </div>
                <div class="nb-card-desc">${nbEsc(p.desc)}</div>
                <textarea class="nb-prompt-box" data-nb-prompt-id="${nbEsc(p.id)}" spellcheck="false">${nbEsc(p.prompt)}</textarea>
                <div class="nb-card-actions">
                    <button type="button" class="nb-btn nb-btn-ghost" data-nb-copy="${nbEsc(p.id)}">📋 프롬프트 복사</button>
                    <button type="button" class="nb-btn nb-btn-primary" data-nb-go="${nbEsc(p.id)}">🍌 복사 + Gemini 열기</button>
                </div>
            </div>
        `).join('');

        host.innerHTML = `
            <div class="nb-modal" role="dialog" aria-modal="true" aria-labelledby="nb-modal-heading">
                <div class="nb-head">
                    <div style="min-width:0;">
                        <h2 id="nb-modal-heading" class="nb-head-title">🍌 구글 나노 바나나 3 (0원) 사진 보정 · 가상 시안 도우미</h2>
                        <div class="nb-head-sub">유료 API 과금 없이 무료 Gemini 이미지 편집기에서 바로 쓰는 최가네 전용 6종 원클릭 프롬프트${_nbState.propNo ? ` · 매물 #${nbEsc(_nbState.propNo)}` : ''}</div>
                    </div>
                    <button type="button" class="nb-close" id="nb-close-btn" aria-label="닫기">×</button>
                </div>
                <div class="nb-body">
                    <div class="nb-top-bar">
                        <div class="nb-top-bar-text">
                            <strong>사용 순서 (30초 완성):</strong> ① 아래 카드에서 <b>[🍌 복사 + Gemini 열기]</b> 클릭 → ② Gemini에 현장 사진 업로드 후 <b>Ctrl+V 붙여넣기</b> → ③ 완성된 이미지를 저장해 카드뉴스·릴스·매물 사진으로 업로드!
                        </div>
                        <div class="nb-launch-group">
                            <a href="${GEMINI_IMAGES_URL}" target="_blank" rel="noopener noreferrer" class="nb-btn nb-btn-gold">🍌 Gemini 이미지 편집기</a>
                            <a href="${GEMINI_APP_URL}" target="_blank" rel="noopener noreferrer" class="nb-btn nb-btn-ghost">✨ Gemini 앱</a>
                        </div>
                    </div>

                    <div class="nb-controls">
                        <div class="nb-ctrl-grid">
                            <div class="nb-field">
                                <label for="nb-in-loc">위치 / 상권</label>
                                <input id="nb-in-loc" type="text" value="${nbEsc(_nbState.location)}" placeholder="예: 대구 수성구 범어동" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-area">면적 (선택)</label>
                                <input id="nb-in-area" type="text" value="${nbEsc(_nbState.area)}" placeholder="예: 45평 / 148㎡" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-shop">가상 간판 상호명 (간판 시안용)</label>
                                <input id="nb-in-shop" type="text" value="${nbEsc(_nbState.shopName)}" placeholder="예: 수성 바른한의원" />
                            </div>
                            <div class="nb-field">
                                <label for="nb-in-thumb">썸네일 제목 (@choi114 스타일용)</label>
                                <input id="nb-in-thumb" type="text" value="${nbEsc(_nbState.customThumbTitle)}" placeholder="예: 수성구 무권리 1층 45평" />
                            </div>
                        </div>
                        <div>
                            <div style="font-size:11px;font-weight:800;color:#475569;margin-bottom:6px;">가상 인테리어 · 간판 추천 업종 선택</div>
                            <div class="nb-chips">${indChips}</div>
                        </div>
                    </div>

                    <div class="nb-cards">${cardsHtml}</div>

                    <div class="nb-legal-box">
                        <strong>🛡️ 공인중개사법 표시·광고 안전 가이드:</strong>
                        번호판·행인·쓰레기 제거 및 채광 보정(1·2번)은 일반 매물 사진으로 사용 가능합니다.
                        <strong>공실 가상 인테리어·가상 간판 시안(3·4번)</strong>을 카드뉴스나 릴스에 올릴 때는 반드시 편집기의
                        <b>「🛡️ AI 가상 연출 (실제 공실) 배지」</b>를 켜서 실제 현황과 구분해 주세요!
                    </div>
                </div>
            </div>
        `;

        const closeBtn = host.querySelector('#nb-close-btn');
        if (closeBtn) closeBtn.addEventListener('click', closeNanoBananaHelper);

        const bindInput = (id, key) => {
            const el = host.querySelector('#' + id);
            if (!el) return;
            el.addEventListener('input', () => {
                _nbState[key] = el.value;
                refreshPromptTextareas(host);
            });
        };
        bindInput('nb-in-loc', 'location');
        bindInput('nb-in-area', 'area');
        bindInput('nb-in-shop', 'shopName');
        bindInput('nb-in-thumb', 'customThumbTitle');

        host.querySelectorAll('[data-nb-ind]').forEach(btn => {
            btn.addEventListener('click', () => {
                _nbState.industryId = btn.dataset.nbInd;
                const found = NB_INDUSTRIES.find(x => x.id === _nbState.industryId);
                if (found && (!(_nbState.shopName || '').trim() || /^OO/.test(_nbState.shopName))) {
                    _nbState.shopName = 'OO' + found.sign.replace(/\s+/g, '');
                }
                renderNbModalContent();
            });
        });

        host.querySelectorAll('[data-nb-copy]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ta = host.querySelector(`textarea[data-nb-prompt-id="${btn.dataset.nbCopy}"]`);
                const txt = ta ? ta.value : '';
                const ok = await copyNbText(txt);
                showNbToast(ok ? '📋 프롬프트를 복사했습니다! Gemini에 붙여넣기 하세요.' : '⚠️ 복사에 실패했습니다. 텍스트를 직접 선택해 복사해 주세요.');
            });
        });

        host.querySelectorAll('[data-nb-go]').forEach(btn => {
            btn.addEventListener('click', async () => {
                const ta = host.querySelector(`textarea[data-nb-prompt-id="${btn.dataset.nbGo}"]`);
                const txt = ta ? ta.value : '';
                await copyNbText(txt);
                showNbToast('🍌 프롬프트 복사 완료! 새 창 Gemini에 사진 올리고 Ctrl+V 하세요.');
                window.open(GEMINI_IMAGES_URL, '_blank', 'noopener,noreferrer');
            });
        });
    }

    function refreshPromptTextareas(host) {
        const presets = buildPromptPresets();
        presets.forEach(p => {
            const ta = host.querySelector(`textarea[data-nb-prompt-id="${p.id}"]`);
            if (ta) ta.value = p.prompt;
        });
    }

    function closeNanoBananaHelper() {
        const host = document.getElementById('nb-helper-backdrop');
        if (host) host.classList.add('is-hidden');
    }

    function openNanoBananaHelper(context = {}) {
        ensureStyleInjected();
        const ctx = context && typeof context === 'object' ? context : {};
        _nbState.propNo = String(ctx.propNo || '').trim();
        _nbState.title = String(ctx.title || '').trim();
        _nbState.location = String(ctx.location || _nbState.location || '대구광역시').trim();
        _nbState.area = String(ctx.area || '').trim();
        _nbState.trade = String(ctx.trade || '').trim();
        _nbState.sourceHint = String(ctx.source || '').trim();
        _nbState.customThumbTitle = String(ctx.thumbTitle || ctx.title || '').trim();

        const titleAll = `${_nbState.title} ${_nbState.location}`;
        if (/한의원|병원|의원|치과|약국/.test(titleAll)) _nbState.industryId = 'clinic';
        else if (/사무실|오피스|사옥/.test(titleAll)) _nbState.industryId = 'office';
        else if (/식당|음식점|고기|호프|주점/.test(titleAll)) _nbState.industryId = 'restaurant';
        else if (/네일|미용|뷰티|피부|스튜디오/.test(titleAll)) _nbState.industryId = 'beauty';
        else if (ctx.mode === 'commerce') _nbState.industryId = 'commerce';
        else if (/카페|커피|베이커리/.test(titleAll)) _nbState.industryId = 'cafe';

        let host = document.getElementById('nb-helper-backdrop');
        if (!host) {
            host = document.createElement('div');
            host.id = 'nb-helper-backdrop';
            host.className = 'nb-backdrop is-hidden';
            host.addEventListener('click', (e) => {
                if (e.target === host) closeNanoBananaHelper();
            });
            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape' && !host.classList.contains('is-hidden')) {
                    closeNanoBananaHelper();
                }
            });
            document.body.appendChild(host);
        }

        renderNbModalContent();
        host.classList.remove('is-hidden');
    }

    window.openNanoBananaHelper = openNanoBananaHelper;
    window.closeNanoBananaHelper = closeNanoBananaHelper;
})();
