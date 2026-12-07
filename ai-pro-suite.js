/* ============================================================================
 * 최가네부동산 AI Pro 실무 자동화 5종 패키지 (ai-pro-suite.js)
 * 1) 국토부 실거래가 통합 브리핑 (상업·업무용 + 주거용 전 유형 9종)
 * 2) 반경 300m~1km 상권 · 공백(저포화) 업종 분석기 (소상공인 API 연동)
 * 3) 비주거용·주거용 중개 실무 양식 4종 원클릭 생성팩 (환각 방지 + A4 인쇄)
 * 4) 지역 키워드 30일 블로그 스튜디오 (스마트에디터 ONE 리치복사 + PNG 요약카드)
 * 5) 현장 임장·상담 음성 → 매물·고객·브리핑·카톡 4종 동시 정리기
 * ============================================================================ */
(function () {
    'use strict';

    const STORAGE_KEY_API = 'choi_data_go_kr_key';
    const STORAGE_KEY_BLOG30 = 'choi_blog30_calendar_v1';
    const STORAGE_KEY_FIELD_HIST = 'choi_field_voice_history_v1';

    // -------------------------------------------------------------------------
    // SHARED HELPERS
    // -------------------------------------------------------------------------
    function esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function toast(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
        else alert(msg);
    }

    function fmtManwon(val) {
        const n = Math.round(Number(val) || 0);
        if (n <= 0) return '-';
        if (n >= 10000) {
            const eok = Math.floor(n / 10000);
            const rem = n % 10000;
            return rem > 0 ? `${eok}억 ${rem.toLocaleString()}만원` : `${eok}억원`;
        }
        return `${n.toLocaleString()}만원`;
    }

    function fmtManwonShort(val) {
        const n = Math.round(Number(val) || 0);
        if (n <= 0) return '-';
        if (n >= 10000) {
            const eok = (n / 10000).toFixed(n % 10000 === 0 ? 0 : 1);
            return `${eok}억`;
        }
        return `${n.toLocaleString()}만`;
    }

    function copyText(text, msg) {
        const str = String(text || '').trim();
        if (!str) { toast('복사할 내용이 없습니다.'); return; }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(str)
                .then(() => toast(msg || '클립보드에 복사되었습니다!'))
                .catch(() => fallbackCopy(str, msg));
        } else {
            fallbackCopy(str, msg);
        }
    }

    function fallbackCopy(str, msg) {
        try {
            const ta = document.createElement('textarea');
            ta.value = str;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.focus();
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
            toast(msg || '클립보드에 복사되었습니다!');
        } catch (e) {
            toast('복사에 실패했습니다. 직접 선택해 복사해 주세요.');
        }
    }

    async function copyRichHtml(htmlStr, plainText, msg) {
        const plain = String(plainText || '').trim();
        const html = String(htmlStr || '').trim();
        if (!plain && !html) { toast('복사할 원고가 없습니다.'); return; }
        try {
            if (navigator.clipboard && typeof window.ClipboardItem === 'function' && navigator.clipboard.write) {
                const item = new window.ClipboardItem({
                    'text/html': new Blob([html], { type: 'text/html' }),
                    'text/plain': new Blob([plain], { type: 'text/plain' })
                });
                await navigator.clipboard.write([item]);
                toast(msg || '네이버 스마트에디터 ONE 서식 그대로 복사되었습니다! (Ctrl+V 붙여넣기)');
                return;
            }
        } catch (_) {}
        copyText(plain, msg || '텍스트 형식으로 복사되었습니다! (Ctrl+V 붙여넣기)');
    }

    function getSavedDataGoKrKey() {
        try { return (localStorage.getItem(STORAGE_KEY_API) || '').trim(); } catch (_) { return ''; }
    }

    function setSavedDataGoKrKey(val) {
        try {
            const v = String(val || '').trim();
            if (v) localStorage.setItem(STORAGE_KEY_API, v);
            else localStorage.removeItem(STORAGE_KEY_API);
        } catch (_) {}
    }

    async function postAdminApi(action, payload) {
        const headers = Object.assign(
            { 'Content-Type': 'application/json' },
            typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {}
        );
        const body = Object.assign({ action }, payload || {});
        const res = await fetch(`/api/config?action=${encodeURIComponent(action)}`, {
            method: 'POST',
            headers,
            body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
        return data;
    }

    let _cachedPosts = [];
    async function loadBrokerPosts() {
        try {
            const raw = typeof window.getPosts === 'function' ? await window.getPosts() : [];
            _cachedPosts = (Array.isArray(raw) ? raw : []).filter(p => p && p.category !== '부동산 소식' && p.category !== '공지사항');
        } catch (_) {
            _cachedPosts = [];
        }
        return _cachedPosts;
    }

    function extractPostDetails(p) {
        if (!p) return null;
        const propNo = typeof window.getPropertyDisplayNumber === 'function'
            ? window.getPropertyDisplayNumber(p)
            : (p.propNumber || String(p.id || '').slice(-4));
        const text = `${p.title || ''}\n${p.summary || ''}\n${String(p.content || '').replace(/<[^>]+>/g, ' ')}`;
        const isSale = /매매|통매매|통건물|빌딩\s*매매|상가주택/.test(`${p.category || ''} ${p.title || ''}`) && !/임대|월세/.test(p.category || '');

        let exclusivePyeong = 0;
        let exclusiveSqm = 0;
        const mSqm = text.match(/전용(?:면적)?\s*[:：]?\s*([0-9,.]+)\s*(?:㎡|m2|제곱미터)/i);
        const mPyeong = text.match(/(?:전용|실평수|실면적)?\s*약?\s*([0-9,.]+)\s*평/);
        if (mSqm) {
            exclusiveSqm = parseFloat(mSqm[1].replace(/,/g, '')) || 0;
            exclusivePyeong = exclusiveSqm > 0 ? Math.round((exclusiveSqm / 3.305785) * 10) / 10 : 0;
        }
        if (mPyeong && !exclusivePyeong) {
            exclusivePyeong = parseFloat(mPyeong[1].replace(/,/g, '')) || 0;
            exclusiveSqm = exclusivePyeong > 0 ? Math.round(exclusivePyeong * 3.305785 * 10) / 10 : 0;
        }
        const mLand = text.match(/대지(?:면적)?\s*[:：]?\s*([0-9,.]+)\s*(?:㎡|평)/i);
        const mGross = text.match(/연면적\s*[:：]?\s*([0-9,.]+)\s*(?:㎡|평)/i);
        const mFloor = text.match(/(지하\s*\d+층|지상\s*\d+층|\d+층\s*\/\s*\d+층|\d+층)/);
        const mPark = text.match(/주차\s*[:：]?\s*([^\n,·]{2,25})/);
        const mAppr = text.match(/사용승인(?:일)?\s*[:：]?\s*([0-9.\-\/년월일\s]{4,16})/);
        const mDir = text.match(/(남향|동향|서향|북향|남동향|남서향|북동향|북서향)/);

        // Parse price numbers
        let deposit = Number(p.deposit) || 0;
        let rent = Number(p.rent) || 0;
        let salePrice = Number(p.salePrice) || 0;
        let maint = Number(p.managementFee) || 0;
        const mDepRent = text.match(/보증금\s*[:：]?\s*([0-9,억천만\s]+?)(?:\/|\s+월세\s*[:：]?\s*)([0-9,]+)\s*만?/);
        if (!deposit && mDepRent) {
            deposit = parseKoreanMoneyToManwon(mDepRent[1]);
            rent = parseInt(String(mDepRent[2]).replace(/,/g, ''), 10) || 0;
        }
        if (!salePrice && isSale) {
            const mSale = text.match(/매매(?:가|금액)?\s*[:：]?\s*([0-9.,]+\s*억(?:\s*[0-9,]+\s*만?)?|[0-9,]+\s*만원)/);
            if (mSale) salePrice = parseKoreanMoneyToManwon(mSale[1]);
        }
        const mMaint = text.match(/관리비\s*[:：]?\s*([0-9,]+)\s*만/);
        if (!maint && mMaint) maint = parseInt(mMaint[1].replace(/,/g, ''), 10) || 0;
        const isNoPremium = /무권리|권리금\s*없음|권리금\s*0/.test(text);

        let lat = 35.8581, lng = 128.6285;
        if (Array.isArray(p.coordinates) && p.coordinates.length >= 2) {
            lat = Number(p.coordinates[0]) || lat;
            lng = Number(p.coordinates[1]) || lng;
        } else if (p.lat && p.lng) {
            lat = Number(p.lat) || lat;
            lng = Number(p.lng) || lng;
        }

        const addr = p.location || p.address || extractDaeguAddressFromText(text) || '대구광역시 수성구';
        return {
            id: p.id,
            propNo,
            title: p.title || '',
            category: p.category || '',
            tradeType: isSale ? 'sale' : 'rent',
            address: addr,
            lat,
            lng,
            exclusivePyeong,
            exclusiveSqm,
            landArea: mLand ? mLand[0] : '',
            grossFloorArea: mGross ? mGross[0] : '',
            floor: mFloor ? mFloor[1] : '',
            parking: mPark ? mPark[1].trim() : '',
            approvalDate: mAppr ? mAppr[1].trim() : '',
            direction: mDir ? mDir[1] : '',
            deposit,
            rent,
            salePrice,
            managementFee: maint,
            premiumText: isNoPremium ? '무권리' : ''
        };
    }

    function parseKoreanMoneyToManwon(str) {
        const s = String(str || '').replace(/,/g, '').trim();
        if (!s) return 0;
        let total = 0;
        const mEok = s.match(/([0-9.]+)\s*억/);
        if (mEok) total += Math.round(parseFloat(mEok[1]) * 10000);
        const afterEok = mEok ? s.slice(s.indexOf('억') + 1) : s;
        const mCheon = afterEok.match(/([0-9.]+)\s*천/);
        if (mCheon) total += Math.round(parseFloat(mCheon[1]) * 1000);
        const mMan = afterEok.match(/([0-9]+)\s*만/);
        if (mMan && !mCheon) total += parseInt(mMan[1], 10);
        if (!mEok && !mCheon && !mMan) {
            const plain = parseFloat(s.replace(/[^0-9.]/g, ''));
            if (Number.isFinite(plain)) total = Math.round(plain);
        }
        return total;
    }

    function extractDaeguAddressFromText(txt) {
        const m = String(txt || '').match(/(?:대구(?:광역시)?|경북\s*경산시?)\s*(?:수성구|중구|동구|서구|남구|북구|달서구|달성군|군위군)?\s*[가-힣0-9]+(?:동|읍|면|로|가)/);
        return m ? m[0].trim() : '';
    }

    let _serverDataGoKrConfigured = false;

    function renderApiKeyBannerHtml(prefix) {
        const saved = getSavedDataGoKrKey();
        const statusBadge = saved
            ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">✅ 무료 인증키 저장됨 (실시간 API 연결)</span>`
            : (_serverDataGoKrConfigured
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-black">✅ Vercel 서버 인증키 연결됨 (PC·모바일 자동 실시간)</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-black">🧪 체험 모드 · 공공데이터포털 무료 키 입력 시 실시간 전환</span>`);

        return `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/60 p-3 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-xs font-black text-[#0B2545] dark:text-white">🔑 공공데이터포털(data.go.kr) 무료 API 키</span>
                        ${statusBadge}
                    </div>
                    <button type="button" onclick="window._aiProToggleKeyPanel('${prefix}')" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-[11px] font-extrabold text-slate-700 cursor-pointer">
                        ⚙️ 인증키 설정 / 1분 발급안내
                    </button>
                </div>
                <div id="${prefix}-key-panel" class="hidden pt-2 border-t border-slate-200 space-y-2">
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="text" id="${prefix}-key-input" value="${esc(saved)}" placeholder="data.go.kr 마이페이지 → 일반 인증키 (Encoding 또는 Decoding 모두 자동 인식)" class="flex-1 rounded-lg border-slate-300 bg-white text-xs font-mono p-2" />
                        <button type="button" onclick="window._aiProSaveKey('${prefix}')" class="px-3.5 py-2 rounded-lg bg-[#003891] hover:bg-blue-800 text-white font-extrabold text-xs cursor-pointer shrink-0">💾 저장 & 바로 조회</button>
                        <button type="button" onclick="window._aiProClearKey('${prefix}')" class="px-3 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs cursor-pointer shrink-0">초기화</button>
                    </div>
                    <div class="text-[11px] text-slate-600 leading-relaxed bg-white p-2.5 rounded-lg border border-slate-200">
                        <b class="text-[#0B2545]">1분 무료 발급 방법:</b>
                        ① <a href="https://www.data.go.kr" target="_blank" class="text-[#003891] underline font-bold">공공데이터포털(data.go.kr)</a> 로그인 →
                        ② 검색창에서 <b>[국토교통부 실거래가]</b>(상업업무용·아파트·오피스텔·연립·단독) 및 <b>[소상공인시장진흥공단 상가(상권)정보 API]</b> <b>활용신청(즉시 자동승인)</b> →
                        ③ 마이페이지의 <b>일반 인증키</b>를 복사해 위 칸에 붙여넣으시면 끝! (실거래가·상권분석 탭 공통으로 자동 저장됩니다)
                    </div>
                </div>
            </div>
        `;
    }

    window._aiProToggleKeyPanel = function (prefix) {
        const el = document.getElementById(`${prefix}-key-panel`);
        if (el) el.classList.toggle('hidden');
    };
    window._aiProSaveKey = function (prefix) {
        const inp = document.getElementById(`${prefix}-key-input`);
        const val = inp ? inp.value.trim() : '';
        setSavedDataGoKrKey(val);
        // Sync across both banners if mounted
        ['rt', 'ca'].forEach(p => {
            const other = document.getElementById(`${p}-key-input`);
            if (other) other.value = val;
        });
        toast(val ? '✅ 공공데이터 무료 인증키가 저장되었습니다! 실시간 데이터를 바로 불러옵니다.' : '인증키가 비워졌습니다.');
        if (typeof window._aiProRefreshKeyBanners === 'function') window._aiProRefreshKeyBanners();
        if (prefix === 'rt' && typeof window._rtFetchAndRender === 'function') window._rtFetchAndRender();
        if (prefix === 'ca' && typeof window._caRunAnalysis === 'function') window._caRunAnalysis();
    };
    window._aiProClearKey = function (prefix) {
        setSavedDataGoKrKey('');
        ['rt', 'ca'].forEach(p => {
            const other = document.getElementById(`${p}-key-input`);
            if (other) other.value = '';
        });
        toast('인증키를 초기화했습니다 (체험 모드).');
        if (typeof window._aiProRefreshKeyBanners === 'function') window._aiProRefreshKeyBanners();
    };
    window._aiProRefreshKeyBanners = function () {
        const rtSlot = document.getElementById('rt-key-banner-slot');
        if (rtSlot) rtSlot.innerHTML = renderApiKeyBannerHtml('rt');
        const caSlot = document.getElementById('ca-key-banner-slot');
        if (caSlot) caSlot.innerHTML = renderApiKeyBannerHtml('ca');
    };

    // =========================================================================
    // FEATURE 1: 국토부 실거래가 통합 브리핑 (상업·업무용 + 주거용 9종)
    // =========================================================================
    const RT_CATEGORIES = [
        { id: 'commercial_sale', group: '상업·업무', label: '🏢 상업·업무용 매매' },
        { id: 'apt_sale', group: '주거 매매', label: '🏠 아파트 매매' },
        { id: 'offi_sale', group: '주거 매매', label: '🏙️ 오피스텔 매매' },
        { id: 'rh_sale', group: '주거 매매', label: '🏘️ 연립·다세대 매매' },
        { id: 'sh_sale', group: '주거 매매', label: '🏡 단독·다가구 매매' },
        { id: 'apt_rent', group: '주거 전월세', label: '🔑 아파트 전월세' },
        { id: 'offi_rent', group: '주거 전월세', label: '🔑 오피스텔 전월세' },
        { id: 'rh_rent', group: '주거 전월세', label: '🔑 연립·다세대 전월세' },
        { id: 'sh_rent', group: '주거 전월세', label: '🔑 단독·다가구 전월세' }
    ];

    const RT_REGIONS = [
        { code: '27260', label: '대구 수성구 (27260)' },
        { code: '27110', label: '대구 중구 (27110)' },
        { code: '27140', label: '대구 동구 (27140)' },
        { code: '27290', label: '대구 달서구 (27290)' },
        { code: '27230', label: '대구 북구 (27230)' },
        { code: '27200', label: '대구 남구 (27200)' },
        { code: '27170', label: '대구 서구 (27170)' },
        { code: '27710', label: '대구 달성군 (27710)' },
        { code: '27720', label: '대구 군위군 (27720)' },
        { code: '47290', label: '경북 경산시 (47290)' },
        { code: 'custom', label: '✏️ 전국 5자리 코드 직접입력' }
    ];

    let _rtState = {
        category: 'commercial_sale',
        lastResponse: null
    };

    function mountRealTradeTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        const catButtonsHtml = RT_CATEGORIES.map(c => {
            const isActive = c.id === _rtState.category;
            const grpTag = c.group === '상업·업무' ? 'border-indigo-300' : (c.group === '주거 매매' ? 'border-emerald-200' : 'border-amber-200');
            return `<button type="button" data-rt-cat="${c.id}" onclick="window._rtSelectCategory('${c.id}')" class="px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition border ${isActive ? 'bg-[#0B2545] text-white border-[#0B2545] shadow-xs' : `bg-white text-slate-700 ${grpTag} hover:bg-slate-50`}">${c.label}</button>`;
        }).join('');

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>📊 국토부 실거래가 통합 브리핑 (상업·업무용 + 주거용 전 유형)</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">상업·업무용 빌딩/상가는 물론 아파트·오피스텔·연립·단독 매매·전월세 실거래 중위값·평당가를 5초 만에 뽑아 손님 브리핑에 바로 붙입니다.</p>
                    </div>
                </div>

                <div id="rt-key-banner-slot">${renderApiKeyBannerHtml('rt')}</div>

                <!-- 1-line Natural Query Bar -->
                <div class="bg-blue-50/70 border border-blue-200 rounded-xl p-3 space-y-2">
                    <div class="text-[11px] font-black text-[#003891]">💬 한 줄 자연어 질의로 바로 조회 (상업·주거 자동 분류)</div>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="text" id="rt-nl-input" onkeydown="if(event.key==='Enter'){event.preventDefault();window._rtRunNaturalQuery();}" placeholder="예: 수성구 범어동 최근 3개월 상업업무용 실거래 / 황금동 아파트 매매 30평대 / 동구 신천동 오피스텔 전월세" class="flex-1 rounded-xl border-blue-200 bg-white text-xs sm:text-sm font-bold p-2.5" />
                        <button type="button" onclick="if(typeof toggleKoreanVoiceInput==='function'){toggleKoreanVoiceInput('rt-nl-input', this, {replace:true, onDone:(t)=>{if(t) window._rtRunNaturalQuery(t);}});}" class="px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-black text-xs cursor-pointer shrink-0">🎤 말로 조회</button>
                        <button type="button" onclick="window._rtRunNaturalQuery()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs sm:text-sm cursor-pointer shrink-0">🚀 즉시 분석</button>
                    </div>
                    <div class="flex flex-wrap gap-1.5 text-[11px]">
                        <button type="button" onclick="window._rtRunNaturalQuery('수성구 범어동 최근 3개월 상업업무용 매매')" class="px-2.5 py-1 rounded-full bg-white hover:bg-blue-100 text-slate-700 border border-blue-200 font-bold cursor-pointer">🏢 수성구 범어동 상업·업무용</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('수성구 아파트 매매 30평대 3개월')" class="px-2.5 py-1 rounded-full bg-white hover:bg-emerald-100 text-slate-700 border border-emerald-200 font-bold cursor-pointer">🏠 수성구 아파트 30평대 매매</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('수성구 황금동 아파트 전월세')" class="px-2.5 py-1 rounded-full bg-white hover:bg-amber-100 text-slate-700 border border-amber-200 font-bold cursor-pointer">🔑 황금동 아파트 전월세</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('동구 신천동 오피스텔 전월세')" class="px-2.5 py-1 rounded-full bg-white hover:bg-amber-100 text-slate-700 border border-amber-200 font-bold cursor-pointer">🏙️ 동구 신천동 오피스텔 전월세</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('달서구 단독 다가구 매매 6개월')" class="px-2.5 py-1 rounded-full bg-white hover:bg-emerald-100 text-slate-700 border border-emerald-200 font-bold cursor-pointer">🏡 달서구 단독·다가구 매매</button>
                    </div>
                </div>

                <!-- 9 Property Category Chips (Commercial + Residential) -->
                <div class="space-y-1.5">
                    <div class="text-xs font-extrabold text-slate-700">1) 부동산 유형 선택 <span class="text-[11px] font-semibold text-slate-400">(상업·업무용 + 주거용 매매·전월세 전체 지원)</span></div>
                    <div id="rt-cat-chips" class="flex flex-wrap gap-1.5">${catButtonsHtml}</div>
                </div>

                <!-- Filter Bar -->
                <div class="grid grid-cols-2 sm:grid-cols-6 gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                    <div class="col-span-2">
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">지역 (대구 구·군 / 경산 / 전국)</label>
                        <select id="rt-region" onchange="document.getElementById('rt-custom-code-wrap').classList.toggle('hidden', this.value!=='custom')" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            ${RT_REGIONS.map(r => `<option value="${r.code}">${r.label}</option>`).join('')}
                        </select>
                        <div id="rt-custom-code-wrap" class="hidden mt-1.5">
                            <input type="text" id="rt-custom-code" maxlength="5" placeholder="법정동 5자리 (예: 11680 강남구)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-1.5" />
                        </div>
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">조회 기간</label>
                        <select id="rt-months" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="1">최근 1개월</option>
                            <option value="3" selected>최근 3개월</option>
                            <option value="6">최근 6개월</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">법정동 필터 (선택)</label>
                        <input type="text" id="rt-dong" placeholder="예: 범어동" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                    </div>
                    <div>
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">평형대 (선택)</label>
                        <select id="rt-pyeong-band" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="">전체 평형</option>
                            <option value="0-15">15평 미만</option>
                            <option value="15-25">15~25평대</option>
                            <option value="25-35">25~35평대 (국평 84㎡)</option>
                            <option value="35-55">35~55평대</option>
                            <option value="55-999">55평 이상 대형</option>
                        </select>
                    </div>
                    <div class="flex items-end">
                        <button type="button" id="rt-run-btn" onclick="window._rtFetchAndRender()" class="w-full py-2 px-3 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs cursor-pointer transition">📊 실거래가 조회</button>
                    </div>
                </div>

                <!-- Optional My Listing Price Comparison Bar -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-emerald-50/60 border border-emerald-200 rounded-xl p-3">
                    <div class="sm:col-span-5">
                        <label class="block text-[11px] font-black text-emerald-800 mb-1">⚖️ 내 매물과 실거래 평당가 비교 (선택)</label>
                        <select id="rt-compare-post" onchange="window._rtPickComparePost(this.value)" class="w-full rounded-lg border-emerald-200 bg-white text-xs font-bold p-2">
                            <option value="">-- 등록 매물 선택 또는 우측 직접 입력 --</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">매매가/전세가 (만원)</label>
                        <input type="number" id="rt-my-price" placeholder="예: 85000 (8.5억)" oninput="window._rtRenderComparison()" class="w-full rounded-lg border-emerald-200 bg-white text-xs font-bold p-2" />
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block text-[11px] font-bold text-slate-600 mb-1">전용 평수 (평)</label>
                        <input type="number" step="0.1" id="rt-my-pyeong" placeholder="예: 32" oninput="window._rtRenderComparison()" class="w-full rounded-lg border-emerald-200 bg-white text-xs font-bold p-2" />
                    </div>
                    <div class="sm:col-span-2 text-right">
                        <div id="rt-compare-badge" class="text-[11px] font-black text-emerald-700 bg-white border border-emerald-200 rounded-lg px-2 py-2 text-center">비교 대기</div>
                    </div>
                </div>

                <!-- Results Mount -->
                <div id="rt-results" class="space-y-4"></div>
            </div>
        `;

        populateRealTradeCompareSelect();
        window._rtFetchAndRender();
    }

    async function populateRealTradeCompareSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('rt-compare-post');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 등록 매물 선택 또는 우측 직접 입력 --</option>` + sorted.slice(0, 150).map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 42)}</option>`;
        }).join('');
    }

    window._rtPickComparePost = function (postId) {
        const p = _cachedPosts.find(x => String(x.id) === String(postId));
        if (!p) return;
        const d = extractPostDetails(p);
        const priceEl = document.getElementById('rt-my-price');
        const pyEl = document.getElementById('rt-my-pyeong');
        if (priceEl) priceEl.value = d.salePrice || d.deposit || '';
        if (pyEl) pyEl.value = d.exclusivePyeong || '';
        window._rtRenderComparison();
    };

    window._rtSelectCategory = function (catId) {
        _rtState.category = catId;
        document.querySelectorAll('[data-rt-cat]').forEach(btn => {
            const active = btn.getAttribute('data-rt-cat') === catId;
            btn.className = active
                ? 'px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition border bg-[#0B2545] text-white border-[#0B2545] shadow-xs'
                : 'px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition border bg-white text-slate-700 border-slate-200 hover:bg-slate-50';
        });
        window._rtFetchAndRender();
    };

    window._rtRunNaturalQuery = function (presetText) {
        const inp = document.getElementById('rt-nl-input');
        if (presetText && inp) inp.value = presetText;
        const q = String((inp && inp.value) || presetText || '').trim();
        if (!q) { window._rtFetchAndRender(); return; }

        // Detect region
        const regMap = [
            [/수성구|범어|만촌|황금|두산|지산|범물|신매|시지|수성동/, '27260'],
            [/중구|동성로|반월당|삼덕|대봉|남산동/, '27110'],
            [/동구|동대구|신천|신암|효목|율하|각산|봉무/, '27140'],
            [/달서구|상인|월성|죽전|감삼|용산|이곡|진천/, '27290'],
            [/북구|침산|칠성|복현|칠곡|동천|구암/, '27230'],
            [/남구|대명|봉덕|이천동/, '27200'],
            [/서구|내당|평리|비산|중리/, '27170'],
            [/달성군|다사|화원|유가|현풍|테크노폴리스/, '27710'],
            [/군위/, '27720'],
            [/경산|중방|정평|옥산|사동|임당|영남대|하양/, '47290']
        ];
        const regSel = document.getElementById('rt-region');
        for (const [re, code] of regMap) {
            if (re.test(q)) { if (regSel) regSel.value = code; break; }
        }

        // Detect dong
        const dongMatch = q.match(/([가-힣]{2,4}(?:동|읍|면))/);
        const dongEl = document.getElementById('rt-dong');
        if (dongEl) dongEl.value = (dongMatch && !/부동산|구동/.test(dongMatch[1])) ? dongMatch[1] : '';

        // Detect category (commercial + residential)
        const isRent = /전세|월세|전월세|임대/.test(q);
        let cat = 'commercial_sale';
        if (/아파트|단지|국평|84㎡|59㎡/.test(q)) cat = isRent ? 'apt_rent' : 'apt_sale';
        else if (/오피스텔|아파텔/.test(q)) cat = isRent ? 'offi_rent' : 'offi_sale';
        else if (/빌라|연립|다세대/.test(q)) cat = isRent ? 'rh_rent' : 'rh_sale';
        else if (/단독|다가구|상가주택|원룸건물/.test(q)) cat = isRent ? 'sh_rent' : 'sh_sale';
        else if (/상업|업무|상가|근생|빌딩|사무실|꼬마/.test(q)) cat = 'commercial_sale';
        _rtState.category = cat;
        document.querySelectorAll('[data-rt-cat]').forEach(btn => {
            const active = btn.getAttribute('data-rt-cat') === cat;
            btn.className = active
                ? 'px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition border bg-[#0B2545] text-white border-[#0B2545] shadow-xs'
                : 'px-2.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer transition border bg-white text-slate-700 border-slate-200 hover:bg-slate-50';
        });

        // Detect months
        const mSel = document.getElementById('rt-months');
        if (mSel) {
            if (/6개월|반년/.test(q)) mSel.value = '6';
            else if (/1개월|한달|이번달/.test(q)) mSel.value = '1';
            else mSel.value = '3';
        }

        // Detect pyeong band
        const pySel = document.getElementById('rt-pyeong-band');
        if (pySel) {
            if (/10평|소형/.test(q)) pySel.value = '0-15';
            else if (/20평|59㎡|24평/.test(q)) pySel.value = '15-25';
            else if (/30평|84㎡|국평/.test(q)) pySel.value = '25-35';
            else if (/40평|50평/.test(q)) pySel.value = '35-55';
            else if (/60평|100평|대형/.test(q)) pySel.value = '55-999';
            else pySel.value = '';
        }

        window._rtFetchAndRender();
    };

    window._rtFetchAndRender = async function () {
        const resEl = document.getElementById('rt-results');
        const btn = document.getElementById('rt-run-btn');
        if (!resEl) return;

        const regVal = (document.getElementById('rt-region') || {}).value || '27260';
        const lawdCd = regVal === 'custom'
            ? ((document.getElementById('rt-custom-code') || {}).value || '27260').replace(/[^0-9]/g, '').slice(0, 5) || '27260'
            : regVal;
        const months = Number((document.getElementById('rt-months') || {}).value) || 3;
        const dong = ((document.getElementById('rt-dong') || {}).value || '').trim();
        const pyBand = ((document.getElementById('rt-pyeong-band') || {}).value || '').trim();
        let minPyeong = 0, maxPyeong = 0;
        if (pyBand.includes('-')) {
            const [lo, hi] = pyBand.split('-').map(Number);
            minPyeong = lo || 0;
            maxPyeong = hi || 0;
        }

        if (btn) { btn.disabled = true; btn.textContent = '조회 중...'; }
        resEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-xl border border-slate-200">⏳ 국토교통부 실거래가 데이터를 집계하고 있습니다...</div>`;

        try {
            const data = await postAdminApi('real-trade', {
                category: _rtState.category,
                lawdCd,
                months,
                dong,
                minPyeong,
                maxPyeong,
                serviceKey: getSavedDataGoKrKey()
            });

            if (!data || !data.ok) {
                resEl.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold leading-relaxed">⚠️ ${esc((data && data.error) || '실거래가 조회 중 오류가 발생했습니다.')}</div>`;
                return;
            }
            _rtState.lastResponse = data;
            renderRealTradeResult(data);
        } catch (err) {
            resEl.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">⚠️ 네트워크 오류: ${esc(err && err.message)}</div>`;
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '📊 실거래가 조회'; }
        }
    };

    function buildRealTradeBriefingText(data) {
        const st = data.stats || {};
        const dongTag = ((document.getElementById('rt-dong') || {}).value || '').trim();
        const areaStr = `${data.regionName}${dongTag ? ' ' + dongTag : ''}`;
        const ymRange = Array.isArray(data.months) && data.months.length
            ? `${data.months[data.months.length - 1]}~${data.months[0]}`
            : '최근';
        const modeTag = data.mode === 'live' ? '[국토교통부 실거래가 공개시스템 기준]' : '[대구 시세 체험데이터 기준 · 참고용]';

        const lines = [
            `📊 ${areaStr} ${data.categoryLabel} 실거래가 브리핑`,
            `${modeTag} 조회기간: ${ymRange} (총 ${st.count || 0}건)`
        ];

        if (st.dealKind === 'sale') {
            lines.push(`• 중위 실거래가: ${fmtManwon(st.medianAmount)} (평균 ${fmtManwon(st.avgAmount)})`);
            lines.push(`• 평당가 중위값: ${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만원/평' : '-'} (평균 ${st.avgPerPyeong ? st.avgPerPyeong.toLocaleString() + '만원/평' : '-'})`);
            lines.push(`• 거래가 범위: 최저 ${fmtManwon(st.minAmount)} ~ 최고 ${fmtManwon(st.maxAmount)}`);
        } else {
            lines.push(`• 전세 ${st.jeonseCount || 0}건 / 월세 ${st.wolseCount || 0}건`);
            if (st.jeonseCount > 0) lines.push(`• 전세 보증금 중위값: ${fmtManwon(st.medianAmount)} (평균 ${fmtManwon(st.avgAmount)})`);
            if (st.wolseCount > 0) lines.push(`• 월세 중위 조건: 보증금 ${fmtManwon(st.medianDeposit)} / 월세 ${st.medianMonthlyRent}만원`);
        }

        // Add comparison if filled
        const myPrice = Number((document.getElementById('rt-my-price') || {}).value) || 0;
        const myPy = Number((document.getElementById('rt-my-pyeong') || {}).value) || 0;
        if (myPrice > 0 && myPy > 0 && st.medianPerPyeong > 0) {
            const myPP = Math.round(myPrice / myPy);
            const diffPct = Math.round(((myPP - st.medianPerPyeong) / st.medianPerPyeong) * 1000) / 10;
            const verdict = diffPct <= -3 ? `인근 실거래 평당 중위값 대비 ${Math.abs(diffPct)}% 저렴한 가격 경쟁력` : (diffPct >= 3 ? `인근 중위값 대비 +${diffPct}% (입지·컨디션 고려 협의 포인트)` : '인근 실거래 시세와 거의 부합하는 적정 수준');
            lines.push(`• 검토 매물 비교: 평당 ${myPP.toLocaleString()}만원 → ${verdict}`);
        }

        const top3 = (data.items || []).slice(0, 3);
        if (top3.length) {
            lines.push('', '▶ 최근 대표 실거래 사례');
            top3.forEach((it, idx) => {
                const priceTxt = st.dealKind === 'sale'
                    ? `${fmtManwon(it.dealAmount)}${it.pricePerPyeong ? ` (평당 ${it.pricePerPyeong.toLocaleString()}만)` : ''}`
                    : (it.monthlyRent > 0 ? `보증금 ${fmtManwon(it.deposit)} / 월 ${it.monthlyRent}만` : `전세 ${fmtManwon(it.deposit)}`);
                lines.push(`${idx + 1}. [${it.dealDate}] ${it.dong} ${it.name} (${it.areaPyeong}평, ${it.floor}) — ${priceTxt}`);
            });
        }
        lines.push('', '— 최가네부동산공인중개사사무소 실거래 브리핑 (010-3548-4000)');
        return lines.join('\n');
    }

    window._rtRenderComparison = function () {
        const badge = document.getElementById('rt-compare-badge');
        if (!badge) return;
        const data = _rtState.lastResponse;
        const myPrice = Number((document.getElementById('rt-my-price') || {}).value) || 0;
        const myPy = Number((document.getElementById('rt-my-pyeong') || {}).value) || 0;
        if (!myPrice || !myPy || !data || !data.stats || !data.stats.medianPerPyeong) {
            badge.className = 'text-[11px] font-black text-slate-500 bg-white border border-slate-200 rounded-lg px-2 py-2 text-center';
            badge.textContent = '가격·평수 입력 시 비교';
            return;
        }
        const myPP = Math.round(myPrice / myPy);
        const medPP = data.stats.medianPerPyeong;
        const diffPct = Math.round(((myPP - medPP) / medPP) * 1000) / 10;
        if (diffPct <= -3) {
            badge.className = 'text-[11px] font-black text-emerald-800 bg-emerald-100 border border-emerald-300 rounded-lg px-2 py-2 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (${diffPct}% 저렴!)`;
        } else if (diffPct >= 3) {
            badge.className = 'text-[11px] font-black text-amber-900 bg-amber-100 border border-amber-300 rounded-lg px-2 py-2 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (+${diffPct}% 높음)`;
        } else {
            badge.className = 'text-[11px] font-black text-blue-900 bg-blue-100 border border-blue-300 rounded-lg px-2 py-2 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (시세 적정)`;
        }
    };

    function renderRealTradeResult(data) {
        const resEl = document.getElementById('rt-results');
        if (!resEl) return;
        if (data && data.mode === 'live' && !getSavedDataGoKrKey() && !_serverDataGoKrConfigured) {
            _serverDataGoKrConfigured = true;
            if (typeof window._aiProRefreshKeyBanners === 'function') window._aiProRefreshKeyBanners();
        }
        const st = data.stats || {};
        const isSale = st.dealKind === 'sale';

        const bannerHtml = data.mode === 'live'
            ? `<div class="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2">
                <span>✅ 국토교통부 공식 실거래가 실시간 조회 완료 · ${esc(data.regionName)} ${esc(data.categoryLabel)} (${(data.months || []).join(', ')})</span>
                <span class="text-[11px] opacity-80">${esc(data.datasetName || '')}</span>
               </div>`
            : `<div class="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold leading-relaxed">
                🧪 <b>체험 데이터 표시 중</b> — ${esc(data.notice || '')}
               </div>`;

        const kpiCards = isSale ? `
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-bold text-slate-500">조회 거래건수</div>
                    <div class="text-xl font-black text-[#0B2545] mt-0.5">${(st.count || 0).toLocaleString()}건</div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${esc(data.regionName)} · ${esc(data.categoryLabel)}</div>
                </div>
                <div class="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-[11px] font-bold text-[#003891]">실거래가 중위값</div>
                    <div class="text-xl font-black text-[#003891] mt-0.5">${fmtManwon(st.medianAmount)}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">평균 ${fmtManwon(st.avgAmount)}</div>
                </div>
                <div class="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                    <div class="text-[11px] font-bold text-emerald-700">평당 실거래 중위값</div>
                    <div class="text-xl font-black text-emerald-800 mt-0.5">${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만' : '-'}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">평균 ${st.avgPerPyeong ? st.avgPerPyeong.toLocaleString() + '만원/평' : '-'}</div>
                </div>
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-bold text-slate-500">최저 ~ 최고가</div>
                    <div class="text-sm font-black text-slate-800 mt-1">${fmtManwonShort(st.minAmount)} ~ ${fmtManwonShort(st.maxAmount)}</div>
                    <div class="text-[10px] text-slate-400 mt-1">해제거래 자동 제외</div>
                </div>
            </div>
        ` : `
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-bold text-slate-500">전체 전월세 건수</div>
                    <div class="text-xl font-black text-[#0B2545] mt-0.5">${(st.count || 0).toLocaleString()}건</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">전세 ${st.jeonseCount || 0}건 · 월세 ${st.wolseCount || 0}건</div>
                </div>
                <div class="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-[11px] font-bold text-[#003891]">전세 보증금 중위값</div>
                    <div class="text-xl font-black text-[#003891] mt-0.5">${fmtManwon(st.medianAmount)}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">평균 ${fmtManwon(st.avgAmount)}</div>
                </div>
                <div class="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200">
                    <div class="text-[11px] font-bold text-amber-800">월세 중위 조건</div>
                    <div class="text-lg font-black text-amber-900 mt-0.5">${st.wolseCount ? `${fmtManwonShort(st.medianDeposit)} / ${st.medianMonthlyRent}만` : '월세 거래 없음'}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">${st.wolseCount ? `평균 월세 ${st.avgMonthlyRent}만원` : '-'}</div>
                </div>
                <div class="p-3.5 rounded-xl bg-emerald-50/80 border border-emerald-200">
                    <div class="text-[11px] font-bold text-emerald-700">전세 평당 중위값</div>
                    <div class="text-xl font-black text-emerald-800 mt-0.5">${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만' : '-'}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">전용면적 기준</div>
                </div>
            </div>
        `;

        // Histogram bars
        const buckets = st.buckets || [];
        const maxCnt = Math.max(1, ...buckets.map(b => b.count || 0));
        const chartHtml = buckets.length ? `
            <div class="p-4 rounded-xl bg-white border border-slate-200 space-y-2">
                <div class="text-xs font-black text-[#0B2545]">📈 가격대별 거래 분포</div>
                <div class="space-y-2">
                    ${buckets.map(b => {
                        const lbl = b.label || `${fmtManwonShort(b.min)} ~ ${fmtManwonShort(b.max)}`;
                        const pct = Math.max(4, Math.round((b.count / maxCnt) * 100));
                        return `
                            <div class="grid grid-cols-12 items-center gap-2 text-xs">
                                <div class="col-span-4 sm:col-span-3 font-bold text-slate-600 truncate">${esc(lbl)}</div>
                                <div class="col-span-6 sm:col-span-7 bg-slate-100 rounded-full h-3 overflow-hidden">
                                    <div class="bg-[#003891] h-full rounded-full" style="width:${pct}%"></div>
                                </div>
                                <div class="col-span-2 text-right font-black text-[#0B2545]">${b.count}건</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        // Table rows
        const rowsHtml = (data.items || []).slice(0, 60).map(it => {
            const priceCell = isSale
                ? `<span class="font-black text-[#003891]">${fmtManwon(it.dealAmount)}</span>`
                : (it.monthlyRent > 0
                    ? `<span class="font-black text-amber-800">${fmtManwonShort(it.deposit)} / 월 ${it.monthlyRent}만</span>`
                    : `<span class="font-black text-emerald-700">전세 ${fmtManwon(it.deposit)}</span>`);
            return `
                <tr class="border-b border-slate-100 hover:bg-slate-50 text-xs">
                    <td class="px-2.5 py-2 text-slate-500 whitespace-nowrap">${esc(it.dealDate)}</td>
                    <td class="px-2.5 py-2 font-bold text-slate-700 whitespace-nowrap">${esc(it.dong)}</td>
                    <td class="px-2.5 py-2 font-bold text-slate-900">
                        <div>${esc(it.name)}</div>
                        ${it.subType ? `<div class="text-[10px] text-slate-400">${esc(it.subType)}</div>` : ''}
                    </td>
                    <td class="px-2.5 py-2 text-center whitespace-nowrap">${esc(it.floor)}</td>
                    <td class="px-2.5 py-2 text-right whitespace-nowrap font-semibold">${it.areaSqm ? `${it.areaSqm}㎡` : '-'} <span class="text-slate-400">(${it.areaPyeong || '-'}평)</span></td>
                    <td class="px-2.5 py-2 text-right whitespace-nowrap">${priceCell}</td>
                    <td class="px-2.5 py-2 text-right whitespace-nowrap font-bold text-slate-600">${it.pricePerPyeong ? `${it.pricePerPyeong.toLocaleString()}만` : '-'}</td>
                    <td class="px-2.5 py-2 text-center text-slate-500">${esc(it.buildYear)}</td>
                </tr>
            `;
        }).join('');

        resEl.innerHTML = `
            ${bannerHtml}
            ${kpiCards}
            <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="window._rtCopyBriefing()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer shadow-xs">📋 손님 카톡·브리핑 문구 복사</button>
                <button type="button" onclick="window._rtPushToBriefing()" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-xs">📌 현재 손님 브리핑 코멘트에 바로 추가</button>
            </div>
            ${chartHtml}
            <div class="rounded-xl border border-slate-200 overflow-hidden">
                <div class="bg-slate-50 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between text-xs font-black text-slate-700">
                    <span>📋 실거래 상세 내역 (최신순 최대 60건 표시)</span>
                    <span class="text-[11px] font-semibold text-slate-500">면적: 전용/건물면적 기준</span>
                </div>
                <div class="overflow-x-auto max-h-[380px]">
                    <table class="w-full text-left border-collapse">
                        <thead class="bg-white sticky top-0 border-b border-slate-200 text-[11px] text-slate-500">
                            <tr>
                                <th class="px-2.5 py-2">거래일</th>
                                <th class="px-2.5 py-2">법정동</th>
                                <th class="px-2.5 py-2">단지/건물 용도</th>
                                <th class="px-2.5 py-2 text-center">층</th>
                                <th class="px-2.5 py-2 text-right">면적 (평)</th>
                                <th class="px-2.5 py-2 text-right">${isSale ? '실거래가' : '보증금/월세'}</th>
                                <th class="px-2.5 py-2 text-right">평당가</th>
                                <th class="px-2.5 py-2 text-center">건축년</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${rowsHtml || '<tr><td colspan="8" class="p-6 text-center text-slate-400 text-xs">조건에 맞는 거래 내역이 없습니다. 동/평형 필터를 완화해 보세요.</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
        window._rtRenderComparison();
    }

    window._rtCopyBriefing = function () {
        if (!_rtState.lastResponse) return;
        copyText(buildRealTradeBriefingText(_rtState.lastResponse), '실거래가 고객 브리핑 문구가 복사되었습니다!');
    };

    window._rtPushToBriefing = function () {
        if (!_rtState.lastResponse) return;
        const txt = buildRealTradeBriefingText(_rtState.lastResponse);
        if (typeof window.choiAppendToActiveBriefingComment === 'function') {
            window.choiAppendToActiveBriefingComment(txt, '실거래가 브리핑');
        } else {
            copyText(txt, '편집 중인 브리핑이 없어 클립보드에 복사했습니다.');
        }
    };

    // =========================================================================
    // FEATURE 2: 반경 300m~1km 상권 · 공백(저포화) 업종 분석기
    // =========================================================================
    const DAEGU_HUBS = [
        { name: '범어네거리 (수성구)', lat: 35.8588, lng: 128.6285 },
        { name: '만촌네거리 (수성구)', lat: 35.8584, lng: 128.6416 },
        { name: '황금네거리 (수성구)', lat: 35.8445, lng: 128.6258 },
        { name: '동대구역·신천동 (동구)', lat: 35.8778, lng: 128.6286 },
        { name: '반월당·동성로 (중구)', lat: 35.8655, lng: 128.5934 },
        { name: '상인네거리 (달서구)', lat: 35.8190, lng: 128.5376 },
        { name: '칠곡3지구 (북구)', lat: 35.9426, lng: 128.5621 },
        { name: '영남대역 (경산시)', lat: 35.8364, lng: 128.7536 }
    ];

    let _caLastResponse = null;

    function mountCommercialAreaTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-4">
                <div class="border-b border-slate-100 pb-3">
                    <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                        <span>🗺️ 반경 300m~1km 상권 · 공백(저포화) 업종 분석기</span>
                    </h3>
                    <p class="text-xs text-slate-500 mt-0.5">매물 위치 반경 내 실제 영업 업종 분포와 경쟁 포화도를 분석해 "주변에 부족한 틈새 추천 업종 TOP 3"와 "병의원 공백 진료과"를 뽑아드립니다.</p>
                </div>

                <div id="ca-key-banner-slot">${renderApiKeyBannerHtml('ca')}</div>

                <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    <div class="lg:col-span-5">
                        <label class="block text-[11px] font-black text-[#003891] mb-1">1) 등록 매물로 바로 불러오기 (좌표 자동입력)</label>
                        <select id="ca-post-select" onchange="window._caSelectPost(this.value)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="">-- 등록 매물 선택 --</option>
                        </select>
                    </div>
                    <div class="lg:col-span-4">
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">2) 위치명 / 주소</label>
                        <input type="text" id="ca-address" value="대구 수성구 범어네거리" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                    </div>
                    <div class="lg:col-span-3">
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">3) 분석 반경</label>
                        <select id="ca-radius" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="300">반경 300m (초근접 도보 4분)</option>
                            <option value="500" selected>반경 500m (핵심 상권 도보 7분)</option>
                            <option value="1000">반경 1km (광역 배후상권)</option>
                        </select>
                    </div>

                    <div class="lg:col-span-9 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="font-extrabold text-slate-500">대구 핵심 상권 빠른선택:</span>
                        ${DAEGU_HUBS.map((h, i) => `<button type="button" onclick="window._caPickHub(${i})" class="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 border border-slate-300 font-bold cursor-pointer">${h.name}</button>`).join('')}
                    </div>
                    <div class="lg:col-span-3 flex items-center gap-2">
                        <input type="hidden" id="ca-lat" value="35.8588" />
                        <input type="hidden" id="ca-lng" value="128.6285" />
                        <button type="button" id="ca-run-btn" onclick="window._caRunAnalysis()" class="w-full py-2.5 px-4 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs cursor-pointer shadow-xs">🔍 상권·공백업종 분석</button>
                    </div>
                </div>

                <div id="ca-results" class="space-y-4"></div>
            </div>
        `;

        populateCommercialPostSelect();
        window._caRunAnalysis();
    }

    async function populateCommercialPostSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('ca-post-select');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 등록 매물 선택 (좌표 자동연동) --</option>` + sorted.slice(0, 150).map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 40)}</option>`;
        }).join('');
    }

    window._caSelectPost = function (postId) {
        const p = _cachedPosts.find(x => String(x.id) === String(postId));
        if (!p) return;
        const d = extractPostDetails(p);
        document.getElementById('ca-address').value = `${d.address} (#${d.propNo} ${d.title.slice(0, 20)})`;
        document.getElementById('ca-lat').value = d.lat;
        document.getElementById('ca-lng').value = d.lng;
        window._caRunAnalysis();
    };

    window._caPickHub = function (idx) {
        const h = DAEGU_HUBS[idx];
        if (!h) return;
        document.getElementById('ca-address').value = `대구 ${h.name}`;
        document.getElementById('ca-lat').value = h.lat;
        document.getElementById('ca-lng').value = h.lng;
        window._caRunAnalysis();
    };

    window._caRunAnalysis = async function () {
        const resEl = document.getElementById('ca-results');
        const btn = document.getElementById('ca-run-btn');
        if (!resEl) return;

        const address = ((document.getElementById('ca-address') || {}).value || '대구 수성구 범어네거리').trim();
        const radius = Number((document.getElementById('ca-radius') || {}).value) || 500;
        const lat = Number((document.getElementById('ca-lat') || {}).value) || 35.8588;
        const lng = Number((document.getElementById('ca-lng') || {}).value) || 128.6285;

        if (btn) { btn.disabled = true; btn.textContent = '분석 중...'; }
        resEl.innerHTML = `<div class="p-8 text-center text-xs font-bold text-slate-500 bg-slate-50 rounded-xl border border-slate-200">⏳ 반경 ${radius}m 내 영업 업소 및 공백 업종을 분석 중입니다...</div>`;

        try {
            const data = await postAdminApi('commercial-area', {
                lat, lng, radius, address,
                serviceKey: getSavedDataGoKrKey()
            });
            if (!data || !data.ok) {
                resEl.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold leading-relaxed">⚠️ ${esc((data && data.error) || '상권 분석 오류')}</div>`;
                return;
            }
            _caLastResponse = data;
            renderCommercialResult(data);
        } catch (err) {
            resEl.innerHTML = `<div class="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold">⚠️ 네트워크 오류: ${esc(err && err.message)}</div>`;
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '🔍 상권·공백업종 분석'; }
        }
    };

    function buildCommercialBriefingText(data) {
        const modeTag = data.mode === 'live' ? '[소상공인시장진흥공단 상권정보 실시간 기준]' : '[대구 상권 체험 분석 모델 기준 · 참고용]';
        const lines = [
            `🗺️ ${data.address} 반경 ${data.radius}m 상권·공백업종 분석`,
            `${modeTag} 반경 내 집계 업소: 총 ${(data.totalStores || 0).toLocaleString()}개`,
            '',
            '🏆 반경 내 공백(저포화) 유망 추천 업종 TOP 3'
        ];
        (data.opportunities || []).forEach((op, idx) => {
            lines.push(`${idx + 1}. ${op.key} — 현재 ${op.count}곳 (표준 밀집도 대비 ${op.saturationIdx}%)`);
            lines.push(`   ↳ ${op.pitch}`);
        });
        if (Array.isArray(data.missingMedical) && data.missingMedical.length) {
            lines.push('', `🏥 반경 ${data.radius}m 내 공백(0곳) 진료과: ${data.missingMedical.slice(0, 5).join(', ')}`);
        }
        if (Array.isArray(data.saturated) && data.saturated.length) {
            lines.push(`⚠️ 경쟁 치열(과포화) 구간: ${data.saturated.map(s => `${s.key}(${s.count}곳, ${s.saturationIdx}%)`).join(', ')}`);
        }
        lines.push('', '— 최가네부동산공인중개사사무소 입지·상권 분석 (010-3548-4000)');
        return lines.join('\n');
    }

    function renderCommercialResult(data) {
        const resEl = document.getElementById('ca-results');
        if (!resEl) return;
        if (data && data.mode === 'live' && !getSavedDataGoKrKey() && !_serverDataGoKrConfigured) {
            _serverDataGoKrConfigured = true;
            if (typeof window._aiProRefreshKeyBanners === 'function') window._aiProRefreshKeyBanners();
        }

        const topCat = (data.categories || [])[0] || { key: '-', count: 0 };
        const topOpp = (data.opportunities || [])[0] || { key: '-', saturationIdx: 0 };
        const medCat = (data.categories || []).find(c => c.key === '병의원·약국') || { count: 0 };

        const bannerHtml = data.mode === 'live'
            ? `<div class="px-3.5 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold">✅ 소상공인시장진흥공단 실시간 상권정보 집계 완료 · ${esc(data.address)} (반경 ${data.radius}m, 총 ${(data.reportedTotalCount || data.totalStores || 0).toLocaleString()}개 업소)</div>`
            : `<div class="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold leading-relaxed">🧪 <b>체험 분석 모델 표시 중</b> — ${esc(data.notice || '')}</div>`;

        const maxCatCnt = Math.max(1, ...(data.categories || []).map(c => c.count || 0));

        resEl.innerHTML = `
            ${bannerHtml}
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-[11px] font-bold text-slate-500">반경 ${data.radius}m 총 업소</div>
                    <div class="text-xl font-black text-[#0B2545] mt-0.5">${(data.totalStores || 0).toLocaleString()}곳</div>
                    <div class="text-[10px] text-slate-400 mt-0.5">영업 중 점포 기준</div>
                </div>
                <div class="p-3.5 rounded-xl bg-emerald-50/90 border border-emerald-200">
                    <div class="text-[11px] font-bold text-emerald-700">1순위 공백(추천) 업종</div>
                    <div class="text-lg font-black text-emerald-800 mt-0.5">${esc(topOpp.icon || '')} ${esc(topOpp.key)}</div>
                    <div class="text-[10px] text-emerald-700 font-bold mt-0.5">포화도 ${topOpp.saturationIdx}% (저경쟁 기회)</div>
                </div>
                <div class="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-[11px] font-bold text-[#003891]">반경 병의원·약국</div>
                    <div class="text-xl font-black text-[#003891] mt-0.5">${medCat.count}곳</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">공백 진료과 ${(data.missingMedical || []).length}개과</div>
                </div>
                <div class="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                    <div class="text-[11px] font-bold text-rose-700">최다 밀집 업종</div>
                    <div class="text-lg font-black text-rose-800 mt-0.5">${esc(topCat.icon || '')} ${esc(topCat.key)}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">${topCat.count}곳 (${topCat.sharePct}%)</div>
                </div>
            </div>

            <div class="flex flex-wrap gap-2">
                <button type="button" onclick="window._caCopyBriefing()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer shadow-xs">📋 상권·공백업종 브리핑 복사</button>
                <button type="button" onclick="window._caPushToBriefing()" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shadow-xs">📌 현재 손님 브리핑 코멘트에 추가</button>
            </div>

            <!-- Underserved TOP 3 -->
            <div class="space-y-2">
                <div class="text-xs font-black text-[#0B2545]">🏆 주변 공백(저포화) 추천 업종 TOP 3 — 임차인·임대인 설득 포인트</div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    ${(data.opportunities || []).map((op, i) => `
                        <div class="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
                            <div class="flex items-center justify-between">
                                <span class="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[10px] font-black">추천 ${i + 1}순위</span>
                                <span class="text-[11px] font-black text-emerald-800">포화도 ${op.saturationIdx}%</span>
                            </div>
                            <div class="font-black text-sm text-[#0B2545]">${esc(op.icon)} ${esc(op.key)}</div>
                            <div class="text-[11px] font-bold text-slate-600">현재 <b>${op.count}곳</b> (상권규모 표준 ${op.expectedCount}곳 대비 여유)</div>
                            <p class="text-[11px] text-slate-700 leading-relaxed bg-white p-2 rounded-lg border border-emerald-100">${esc(op.pitch)}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- Medical Specialty Gap Chips -->
            <div class="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-black text-[#0B2545]">🏥 최가네 특화: 반경 ${data.radius}m 진료과별 병의원 분포 & 공백 진료과</span>
                    <span class="text-[11px] font-bold text-[#003891]">초록 배지 = 반경 내 미입점(공백 개원 기회)</span>
                </div>
                <div class="flex flex-wrap gap-1.5">
                    ${(data.medicalBreakdown || []).map(m => {
                        const isGap = m.count === 0;
                        return `<span class="px-2.5 py-1 rounded-lg text-[11px] font-extrabold border ${isGap ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-slate-700 border-blue-200'}">${esc(m.dept)}: ${isGap ? '0곳 (공백!)' : m.count + '곳'}</span>`;
                    }).join('')}
                </div>
            </div>

            <!-- Category Horizontal Bar Chart -->
            <div class="p-4 rounded-xl bg-white border border-slate-200 space-y-2.5">
                <div class="text-xs font-black text-[#0B2545]">📊 반경 ${data.radius}m 업종별 점포 분포 & 포화도</div>
                <div class="space-y-2">
                    ${(data.categories || []).map(c => {
                        const pct = Math.max(4, Math.round((c.count / maxCatCnt) * 100));
                        const badgeCls = c.status === '공백(추천)' ? 'bg-emerald-100 text-emerald-800' : (c.status === '과포화' ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700');
                        const barCls = c.status === '공백(추천)' ? 'bg-emerald-600' : (c.status === '과포화' ? 'bg-rose-500' : 'bg-[#003891]');
                        return `
                            <div class="grid grid-cols-12 items-center gap-2 text-xs">
                                <div class="col-span-4 sm:col-span-3 font-bold text-slate-700 truncate">${esc(c.icon)} ${esc(c.key)}</div>
                                <div class="col-span-4 sm:col-span-5 bg-slate-100 rounded-full h-3 overflow-hidden">
                                    <div class="${barCls} h-full rounded-full" style="width:${pct}%"></div>
                                </div>
                                <div class="col-span-4 text-right whitespace-nowrap">
                                    <span class="font-black text-slate-900">${c.count}곳</span>
                                    <span class="text-[10px] text-slate-400">(${c.sharePct}%)</span>
                                    <span class="ml-1 px-1.5 py-0.5 rounded text-[10px] font-black ${badgeCls}">${esc(c.status)}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    window._caCopyBriefing = function () {
        if (!_caLastResponse) return;
        copyText(buildCommercialBriefingText(_caLastResponse), '상권·공백업종 분석 브리핑이 복사되었습니다!');
    };

    window._caPushToBriefing = function () {
        if (!_caLastResponse) return;
        const txt = buildCommercialBriefingText(_caLastResponse);
        if (typeof window.choiAppendToActiveBriefingComment === 'function') {
            window.choiAppendToActiveBriefingComment(txt, '상권·공백업종 분석');
        } else {
            copyText(txt, '편집 중인 브리핑이 없어 클립보드에 복사했습니다.');
        }
    };

    // =========================================================================
    // FEATURE 3: 비주거용·주거용 중개 실무 양식 4종 원클릭 생성팩 (환각 방지)
    // =========================================================================
    let _formsActiveTpl = 'confirm'; // 'confirm' | 'precontract' | 'premium' | 'tour'

    function mountFormsPackTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>📑 비주거용·주거용 중개 실무 양식 원클릭 생성팩</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">확인·설명서 초안, 가계약 약정서, 권리금 계약서, 고객 임장 체크리스트 A4를 1클릭 생성합니다. 미기재 항목은 절대 지어내지 않고 <b>[현장 확인 필요]</b>로 안전 표시합니다.</p>
                    </div>
                    <span id="fm-audit-badge" class="px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-black shrink-0">환각 방지 검사 준비됨</span>
                </div>

                <!-- Property Sync Row -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 bg-blue-50/60 border border-blue-200 rounded-xl p-3">
                    <div class="sm:col-span-6">
                        <label class="block text-[11px] font-black text-[#003891] mb-1">1) 등록 매물에서 공적장부·가격 자동 불러오기</label>
                        <select id="fm-post-select" onchange="window._fmLoadFromPost(this.value)" class="w-full rounded-lg border-blue-200 bg-white text-xs font-bold p-2">
                            <option value="">-- 매물 선택 시 소재지·면적·가격 자동 채움 --</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">부동산 구분 (법정요율 자동)</label>
                        <select id="fm-prop-kind" onchange="window._fmRebuild()" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="nonres">비주거용 (상가·사무실·빌딩 · 0.9%)</option>
                            <option value="res">주거용 (아파트·빌라·주택 · 구간요율)</option>
                            <option value="offi">주거용 오피스텔 (85㎡ 이하 · 0.4~0.5%)</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-[11px] font-extrabold text-slate-600 mb-1">거래 유형</label>
                        <select id="fm-deal-type" onchange="window._fmRebuild()" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                            <option value="rent">임대차 (보증금/월세)</option>
                            <option value="sale">매매</option>
                        </select>
                    </div>
                </div>

                <!-- Editable Core Fields -->
                <details open class="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <summary class="text-xs font-black text-[#0B2545] cursor-pointer select-none">✏️ 서식 기본정보 확인·보완 (비워둔 칸은 자동 [현장 확인 필요] 표시)</summary>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-3">
                        <div class="col-span-2">
                            <label class="block text-[10px] font-bold text-slate-500">소재지 (지번/도로명)</label>
                            <input id="fm-address" oninput="window._fmRebuild()" placeholder="예: 대구 수성구 범어동 123-4" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">층 / 호수</label>
                            <input id="fm-floor" oninput="window._fmRebuild()" placeholder="예: 지상 3층 301호" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">건축물대장 용도</label>
                            <input id="fm-usage" oninput="window._fmRebuild()" placeholder="예: 제1종근린생활시설" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">전용면적 (㎡ / 평)</label>
                            <input id="fm-exclu" oninput="window._fmRebuild()" placeholder="예: 105.6㎡ (약 32평)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">공급/연면적</label>
                            <input id="fm-supply" oninput="window._fmRebuild()" placeholder="예: 132.2㎡ (약 40평)" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">사용승인일</label>
                            <input id="fm-approval" oninput="window._fmRebuild()" placeholder="예: 2019-06-15" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">주차 / 승강기</label>
                            <input id="fm-parking" oninput="window._fmRebuild()" placeholder="예: 자주식 12대 / 승강기 1대" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">보증금 또는 매매가 (만원)</label>
                            <input type="number" id="fm-deposit" oninput="window._fmRebuild()" placeholder="예: 5000" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">월차임 (만원, VAT별도)</label>
                            <input type="number" id="fm-rent" oninput="window._fmRebuild()" placeholder="예: 220" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">관리비 (만원)</label>
                            <input type="number" id="fm-maint" oninput="window._fmRebuild()" placeholder="예: 20" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">권리금 (만원 / 무권리)</label>
                            <input id="fm-premium" oninput="window._fmRebuild()" placeholder="예: 무권리 또는 3000" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">가계약금 (만원)</label>
                            <input type="number" id="fm-prepay" oninput="window._fmRebuild()" value="300" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">본계약 예정일</label>
                            <input id="fm-contract-date" oninput="window._fmRebuild()" placeholder="예: 2026년 12월 10일 14시" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">임대인/매도인 성명</label>
                            <input id="fm-owner" oninput="window._fmRebuild()" placeholder="미입력 시 확인표시" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div>
                            <label class="block text-[10px] font-bold text-slate-500">임차인/매수인 성명</label>
                            <input id="fm-tenant" oninput="window._fmRebuild()" placeholder="미입력 시 확인표시" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div class="col-span-2 sm:col-span-4">
                            <label class="block text-[10px] font-bold text-slate-500">추가 특약 (렌트프리, 인허가 조건부, 원상복구 등)</label>
                            <input id="fm-special" oninput="window._fmRebuild()" placeholder="예: 렌트프리 1개월 협의, 관할 구청 인허가 불가 시 계약금 전액 반환 조건" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                    </div>
                </details>

                <!-- 4 Template Tabs -->
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" data-fm-tpl="confirm" onclick="window._fmSelectTpl('confirm')" class="px-3 py-2 rounded-xl text-xs font-black bg-[#0B2545] text-white cursor-pointer">📋 확인·설명서 초안</button>
                        <button type="button" data-fm-tpl="precontract" onclick="window._fmSelectTpl('precontract')" class="px-3 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 cursor-pointer">💳 가계약금 안내·약정서</button>
                        <button type="button" data-fm-tpl="premium" onclick="window._fmSelectTpl('premium')" class="px-3 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 cursor-pointer">🤝 권리금 계약서 초안</button>
                        <button type="button" data-fm-tpl="tour" onclick="window._fmSelectTpl('tour')" class="px-3 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 cursor-pointer">🚶 고객 임장 체크리스트 A4</button>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window._fmCopyText()" class="px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-black text-xs cursor-pointer">📋 텍스트/카톡 복사</button>
                        <button type="button" onclick="window._fmPrintA4()" class="px-4 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer shadow-xs">🖨️ A4 인쇄 / PDF 저장</button>
                    </div>
                </div>

                <!-- Live A4 Preview -->
                <div id="fm-preview" class="rounded-2xl border-2 border-slate-200 bg-white p-5 sm:p-7 shadow-inner overflow-x-auto"></div>
            </div>
        `;

        populateFormsPostSelect();
        window._fmRebuild();
    }

    async function populateFormsPostSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('fm-post-select');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 등록 매물 선택 시 소재지·면적·가격 자동 채움 --</option>` + sorted.slice(0, 150).map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 44)}</option>`;
        }).join('');
    }

    window._fmLoadFromPost = function (postId) {
        const p = _cachedPosts.find(x => String(x.id) === String(postId));
        if (!p) return;
        const d = extractPostDetails(p);
        const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v || ''; };
        setV('fm-address', d.address);
        setV('fm-floor', d.floor);
        setV('fm-usage', /아파트|빌라|주택/.test(d.category + d.title) ? '공동주택/주택' : (/오피스텔/.test(d.title) ? '업무시설(오피스텔)' : '근린생활시설/업무시설'));
        setV('fm-exclu', d.exclusiveSqm ? `${d.exclusiveSqm}㎡ (약 ${d.exclusivePyeong}평)` : (d.exclusivePyeong ? `약 ${d.exclusivePyeong}평` : ''));
        setV('fm-supply', d.grossFloorArea || '');
        setV('fm-approval', d.approvalDate);
        setV('fm-parking', d.parking);
        setV('fm-deposit', d.tradeType === 'sale' ? d.salePrice : d.deposit);
        setV('fm-rent', d.tradeType === 'sale' ? '' : d.rent);
        setV('fm-maint', d.managementFee);
        setV('fm-premium', d.premiumText);
        const dealEl = document.getElementById('fm-deal-type');
        if (dealEl) dealEl.value = d.tradeType;
        const kindEl = document.getElementById('fm-prop-kind');
        if (kindEl) {
            if (/아파트|빌라|다세대|단독|주택/.test(d.category + d.title)) kindEl.value = 'res';
            else if (/오피스텔/.test(d.title)) kindEl.value = 'offi';
            else kindEl.value = 'nonres';
        }
        window._fmRebuild();
        toast(`[#${d.propNo}] 매물 정보를 서식에 자동 반영했습니다! 미기재 항목은 [현장 확인 필요]로 표시됩니다.`);
    };

    window._fmSelectTpl = function (tpl) {
        _formsActiveTpl = tpl;
        document.querySelectorAll('[data-fm-tpl]').forEach(btn => {
            const active = btn.getAttribute('data-fm-tpl') === tpl;
            btn.className = active
                ? 'px-3 py-2 rounded-xl text-xs font-black bg-[#0B2545] text-white cursor-pointer'
                : 'px-3 py-2 rounded-xl text-xs font-bold bg-white text-slate-700 border border-slate-200 cursor-pointer';
        });
        window._fmRebuild();
    };

    function calcBrokerageFee(propKind, dealType, depositOrSaleManwon, rentManwon) {
        let base = Number(depositOrSaleManwon) || 0;
        const rent = Number(rentManwon) || 0;
        if (dealType === 'rent' && rent > 0) {
            let conv = base + rent * 100;
            if (conv < 5000) conv = base + rent * 70;
            base = conv;
        }
        if (base <= 0) return { base: 0, ratePct: 0, maxFee: 0, note: '거래금액 입력 시 자동 산출' };

        let rate = 0.9;
        let cap = 0;
        if (propKind === 'nonres') {
            rate = 0.9;
        } else if (propKind === 'offi') {
            rate = dealType === 'sale' ? 0.5 : 0.4;
        } else {
            // Residential official table (만원 단위)
            if (dealType === 'sale') {
                if (base < 5000) { rate = 0.6; cap = 25; }
                else if (base < 20000) { rate = 0.5; cap = 80; }
                else if (base < 90000) { rate = 0.4; }
                else if (base < 120000) { rate = 0.5; }
                else if (base < 150000) { rate = 0.6; }
                else { rate = 0.7; }
            } else {
                if (base < 5000) { rate = 0.5; cap = 20; }
                else if (base < 10000) { rate = 0.4; cap = 30; }
                else if (base < 60000) { rate = 0.3; }
                else if (base < 120000) { rate = 0.4; }
                else if (base < 150000) { rate = 0.5; }
                else { rate = 0.6; }
            }
        }
        let maxFee = Math.round(base * (rate / 100) * 10) / 10;
        if (cap > 0 && maxFee > cap) maxFee = cap;
        return {
            base,
            ratePct: rate,
            maxFee,
            note: `환산거래가 ${fmtManwon(base)} × 상한요율 ${rate}% 이내${cap ? ` (한도 ${cap}만원)` : ''} = 최대 약 ${maxFee.toLocaleString()}만원 (부가세 별도)`
        };
    }

    function readFormValues() {
        const g = id => ((document.getElementById(id) || {}).value || '').trim();
        return {
            propKind: g('fm-prop-kind') || 'nonres',
            dealType: g('fm-deal-type') || 'rent',
            address: g('fm-address'),
            floor: g('fm-floor'),
            usage: g('fm-usage'),
            exclu: g('fm-exclu'),
            supply: g('fm-supply'),
            approval: g('fm-approval'),
            parking: g('fm-parking'),
            deposit: Number(g('fm-deposit')) || 0,
            rent: Number(g('fm-rent')) || 0,
            maint: Number(g('fm-maint')) || 0,
            premium: g('fm-premium'),
            prepay: Number(g('fm-prepay')) || 0,
            contractDate: g('fm-contract-date'),
            owner: g('fm-owner'),
            tenant: g('fm-tenant'),
            special: g('fm-special')
        };
    }

    function buildFormDoc(f, tpl) {
        let verified = 0;
        let missing = 0;
        const fieldHtml = (val, label) => {
            const s = String(val || '').trim();
            if (s) { verified++; return `<span class="font-bold text-slate-900">${esc(s)}</span>`; }
            missing++;
            return `<span class="inline-block px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-black text-[11px] border border-amber-300">[현장 확인 필요${label ? ': ' + esc(label) : ''}]</span>`;
        };
        const fieldPlain = (val, label) => {
            const s = String(val || '').trim();
            return s || `[현장 확인 필요${label ? ': ' + label : ''}]`;
        };

        const today = new Date().toISOString().slice(0, 10);
        const priceSummaryHtml = f.dealType === 'sale'
            ? `매매대금 ${f.deposit > 0 ? fieldHtml(fmtManwon(f.deposit)) : fieldHtml('', '매매가')}`
            : `보증금 ${f.deposit > 0 ? fieldHtml(fmtManwon(f.deposit)) : fieldHtml('', '보증금')} / 월차임 ${f.rent > 0 ? fieldHtml(f.rent.toLocaleString() + '만원 (VAT별도)') : fieldHtml('', '월세')} / 관리비 ${f.maint > 0 ? fieldHtml(f.maint.toLocaleString() + '만원') : fieldHtml('', '관리비')}`;
        const priceSummaryPlain = f.dealType === 'sale'
            ? `매매대금 ${f.deposit > 0 ? fmtManwon(f.deposit) : '[현장 확인 필요]'}`
            : `보증금 ${f.deposit > 0 ? fmtManwon(f.deposit) : '[현장 확인 필요]'} / 월차임 ${f.rent > 0 ? f.rent.toLocaleString() + '만원 (VAT별도)' : '[현장 확인 필요]'} / 관리비 ${f.maint > 0 ? f.maint.toLocaleString() + '만원' : '[현장 확인 필요]'}`;

        const fee = calcBrokerageFee(f.propKind, f.dealType, f.deposit, f.rent);
        const formKindTitle = f.propKind === 'nonres' ? '중개대상물 확인·설명서 [Ⅱ 비주거용 건축물] (실무 초안)' : (f.propKind === 'offi' ? '중개대상물 확인·설명서 [오피스텔] (실무 초안)' : '중개대상물 확인·설명서 [Ⅰ 주거용 건축물] (실무 초안)');

        let html = '';
        let plain = '';

        if (tpl === 'confirm') {
            html = `
                <div class="space-y-4 text-xs text-slate-800 leading-relaxed max-w-[780px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-[10px] font-black text-[#003891] tracking-wider">최가네부동산공인중개사사무소 · 공인중개사법 시행규칙 서식 기반 실무 초안</div>
                            <h4 class="text-lg font-black text-[#0B2545] mt-0.5">${esc(formKindTitle)}</h4>
                        </div>
                        <div class="text-right text-[11px] text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 w-32 text-left border-r border-slate-300">소재지</th><td class="p-2" colspan="3">${fieldHtml(f.address, '지번/도로명')} ${f.floor ? '(' + esc(f.floor) + ')' : fieldHtml('', '층·호수')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">건축물대장 용도</th><td class="p-2 border-r border-slate-300">${fieldHtml(f.usage, '건축물대장 확인')}</td><th class="bg-slate-100 p-2 w-28 text-left border-r border-slate-300">사용승인일</th><td class="p-2">${fieldHtml(f.approval, '사용승인일')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">전용면적</th><td class="p-2 border-r border-slate-300">${fieldHtml(f.exclu, '전용면적')}</td><th class="bg-slate-100 p-2 text-left border-r border-slate-300">공급/연면적</th><td class="p-2">${fieldHtml(f.supply, '공급·연면적')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">주차 / 승강기</th><td class="p-2 border-r border-slate-300">${fieldHtml(f.parking, '주차대수·승강기')}</td><th class="bg-slate-100 p-2 text-left border-r border-slate-300">위반건축물 여부</th><td class="p-2">${fieldHtml('', '건축물대장 변동사항 열람')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">거래예정금액</th><td class="p-2" colspan="3">${priceSummaryHtml}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">권리관계 (등기부)</th><td class="p-2" colspan="3">소유자: ${fieldHtml(f.owner, '등기부 갑구')} · 근저당/압류/신탁 여부: ${fieldHtml('', '계약 당일 등기사항증명서 열람 첨부')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">내부 시설·상태</th><td class="p-2" colspan="3">수도·전기·가스·소방·배수·누수·벽면·도배 상태: ${fieldHtml('', '임대인(매도인) 고지 및 현장 육안 확인')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">법정 중개보수 안내</th><td class="p-2" colspan="3"><span class="font-bold text-[#003891]">${esc(fee.note)}</span><div class="text-[10px] text-slate-500 mt-0.5">※ 실제 중개보수는 법정 상한요율 범위 내에서 당사자와 협의 결정됩니다.</div></td></tr>
                            <tr><th class="bg-slate-100 p-2 text-left border-r border-slate-300">특약·전달사항</th><td class="p-2" colspan="3">${fieldHtml(f.special, '특약사항 기재')}</td></tr>
                        </tbody>
                    </table>
                    <div class="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                        <b>개업공인중개사:</b> 최가네부동산공인중개사사무소 | 대표 최이명 | 등록번호 제27260-2023-00018호 | 대구 수성구 달구벌대로 2342, 1층 | 010-3548-4000
                    </div>
                </div>
            `;
            plain = `${formKindTitle}\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')}\n2. 용도/승인일: ${fieldPlain(f.usage)} / ${fieldPlain(f.approval)}\n3. 면적: 전용 ${fieldPlain(f.exclu)} / 공급·연면적 ${fieldPlain(f.supply)}\n4. 주차/승강기: ${fieldPlain(f.parking)}\n5. 거래금액: ${priceSummaryPlain}\n6. 권리관계: 소유자 ${fieldPlain(f.owner)} / 근저당·신탁 [계약 당일 등기부 열람 첨부]\n7. 법정 중개보수 상한: ${fee.note}\n8. 특약사항: ${fieldPlain(f.special)}\n\n최가네부동산공인중개사사무소 (010-3548-4000)`;
        } else if (tpl === 'precontract') {
            html = `
                <div class="space-y-4 text-xs text-slate-800 leading-relaxed max-w-[780px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-[10px] font-black text-[#003891]">최가네부동산공인중개사사무소 · 분쟁 예방 표준 양식</div>
                            <h4 class="text-lg font-black text-[#0B2545] mt-0.5">가계약금 입금 안내문 · 가계약 약정서</h4>
                        </div>
                        <div class="text-right text-[11px] text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 w-32 text-left border-r border-slate-300">목적물 표시</th><td class="p-2">${fieldHtml(f.address, '소재지')} ${fieldHtml(f.floor, '층/호수')} (전용 ${fieldHtml(f.exclu, '면적')})</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">거래 조건</th><td class="p-2">${priceSummaryHtml} ${f.premium ? ' / 권리금: ' + esc(f.premium) : ''}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">가계약금</th><td class="p-2 font-black text-[#003891]">${f.prepay > 0 ? fieldHtml(fmtManwon(f.prepay)) : fieldHtml('', '가계약금')} (본계약 체결 시 계약금의 일부로 충당)</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">입금 계좌</th><td class="p-2">소유자(${fieldHtml(f.owner, '소유자 성명')}) 명의 계좌: ${fieldHtml('', '은행명·계좌번호 확인 기재')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">본계약 일시</th><td class="p-2">${fieldHtml(f.contractDate, '본계약 기한·장소')}</td></tr>
                        </tbody>
                    </table>
                    <div class="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                        <div class="font-black text-amber-900">📌 가계약 효력 및 해제·반환 약정 (필수 확인)</div>
                        <p>1. 본 가계약금은 매물 확보 및 계약 조건 확정을 위한 계약금의 일부이며, 본계약 체결 기한까지 정당한 사유 없이 <b>매수인(임차인) 단순 변심</b>으로 계약을 포기할 경우 가계약금은 반환되지 않습니다.</p>
                        <p>2. <b>매도인(임대인) 측 사유</b>로 본계약 체결을 거절하거나 조건을 일방 변경할 경우 수령한 가계약금의 배액을 배상하기로 합니다. (단, 별도 반환 합의가 있는 경우 그에 따릅니다.)</p>
                        <p>3. 계약 전 확인된 <b>등기부상 미고지 권리제한(압류·신탁 등), 위반건축물, 관할관청 업종 인허가 불가</b> 등 중대한 하자가 발견된 경우 가계약금은 전액 원금 반환합니다.</p>
                        ${f.special ? `<p>4. <b>추가 특약:</b> ${esc(f.special)}</p>` : ''}
                    </div>
                    <div class="grid grid-cols-2 gap-4 pt-3 text-center">
                        <div class="p-3 border border-slate-300 rounded-lg">매도인(임대인): ${fieldHtml(f.owner, '성명')} (인/서명)</div>
                        <div class="p-3 border border-slate-300 rounded-lg">매수인(임차인): ${fieldHtml(f.tenant, '성명')} (인/서명)</div>
                    </div>
                </div>
            `;
            plain = `[최가네부동산 가계약금 안내 및 약정 정리]\n\n1. 목적물: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')} (전용 ${fieldPlain(f.exclu)})\n2. 거래조건: ${priceSummaryPlain}${f.premium ? ' / 권리금 ' + f.premium : ''}\n3. 가계약금: ${f.prepay > 0 ? fmtManwon(f.prepay) : '[현장 확인 필요]'} (본계약 시 계약금 일부 충당)\n4. 입금계좌: 소유자(${fieldPlain(f.owner)}) 명의 [은행·계좌번호 확인]\n5. 본계약 예정: ${fieldPlain(f.contractDate)}\n\n[가계약 해제·반환 약정]\n- 단순 변심으로 임차인(매수인) 포기 시 가계약금 미반환\n- 임대인(매도인) 일방 파기 시 배액 배상\n- 등기부 중대 하자·위반건축물·관청 인허가 불가 시 원금 전액 반환${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n위 내용 확인 후 입금 부탁드립니다.\n— 최가네부동산공인중개사사무소 (010-3548-4000)`;
        } else if (tpl === 'premium') {
            html = `
                <div class="space-y-4 text-xs text-slate-800 leading-relaxed max-w-[780px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-[10px] font-black text-[#003891]">상가건물 임대차보호법 제10조의3 참고 · 실무 초안</div>
                            <h4 class="text-lg font-black text-[#0B2545] mt-0.5">권리금 (시설 · 영업 양수도) 계약서 초안</h4>
                        </div>
                        <div class="text-right text-[11px] text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 w-32 text-left border-r border-slate-300">점포 소재지</th><td class="p-2">${fieldHtml(f.address, '소재지')} ${fieldHtml(f.floor, '층/호수')} (전용 ${fieldHtml(f.exclu, '면적')})</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">양도인 / 양수인</th><td class="p-2">양도인(현 임차인): ${fieldHtml(f.owner, '양도인 성명')} / 양수인(신규 임차인): ${fieldHtml(f.tenant, '양수인 성명')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">권리금 총액</th><td class="p-2 font-black text-[#003891]">${fieldHtml(f.premium, '권리금 금액 기재')} (계약금 10% / 잔금 90% · 임대차 잔금일 동시이행)</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2 text-left border-r border-slate-300">양도 시설·집기</th><td class="p-2">현장 인테리어·냉난방기·설비 일체 현 시설 상태 그대로 인계 (세부 비품 목록은 현장 사진 및 별지 첨부: ${fieldHtml('', '제외 집기·리스기기 유무 확인')})</td></tr>
                        </tbody>
                    </table>
                    <div class="p-3.5 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                        <div class="font-black text-[#0B2545]">⚖️ 핵심 안전 특약 (분쟁 방지 필수조항)</div>
                        <p><b>제1조 (임대차계약 성립 조건부):</b> 본 권리금 계약은 양수인과 건물 임대인 간의 신규 임대차계약(${priceSummaryHtml})이 정상 체결되는 것을 정지조건으로 하며, 양수인의 귀책 없이 임대차계약이 성립되지 않을 경우 본 계약은 무효로 하고 양도인은 수령한 권리금(계약금)을 지체 없이 전액 반환한다.</p>
                        <p><b>제2조 (공과금·세금 정산 및 영업권 승계):</b> 잔금일 전일까지 발생한 전기·수도·가스·관리비·통신비·근로자 임금 및 세금 일체는 양도인이 완납·정산하며, 양도인은 기존 사업자 폐업 및 영업신고 지위승계(또는 신규 인허가)에 적극 협조한다.</p>
                        <p><b>제3조 (원상복구 승계 범위):</b> 기존 시설물 인수에 따른 향후 임대차 종료 시 원상복구 범위는 임대인과의 신규 임대차계약서 특약에 따르며, 계약 전 임대인과 사전 확인한다.</p>
                        ${f.special ? `<p><b>제4조 (추가 특약):</b> ${esc(f.special)}</p>` : ''}
                    </div>
                </div>
            `;
            plain = `[권리금(시설·영업 양수도) 계약서 초안]\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor)}\n2. 양도인 / 양수인: ${fieldPlain(f.owner)} / ${fieldPlain(f.tenant)}\n3. 권리금 총액: ${fieldPlain(f.premium, '권리금 금액')}\n4. 신규 임대차 조건: ${priceSummaryPlain}\n\n[필수 안전 특약]\n- 본 계약은 임대인과의 신규 임대차계약 체결을 조건으로 하며, 양수인 귀책 없이 미체결 시 권리금 계약금 전액 반환.\n- 잔금일 전 공과금·관리비·세금·리스기기 일체 양도인 정산 및 폐업/지위승계 협조.\n- 향후 원상복구 범위는 임대인과 사전 협의 후 신규 임대차계약서에 명시.${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n— 최가네부동산공인중개사사무소 (010-3548-4000)`;
        } else {
            const items = [
                ['① 공적장부 · 인허가', ['건축물대장 용도(1종/2종 근생·업무·주택)가 희망 업종과 일치하는지', '위반건축물(무단증축·불법용도변경) 등재 여부', '관할 구청·보건소 인허가(장애인편의시설·정화조 용량·소방 완비증명) 가능 여부', '집합건물 관리규약상 동일업종 제한·간판 규격 확인']],
                ['② 현장 설비 · 컨디션', ['전기 용량(승압 필요 여부·삼상 전기) 및 급배수·오수관 위치', '냉난방기(천장형 시스템/스탠드) 작동 및 소유권(임대인 vs 원상복구)', '화장실 위치(내부/외부 남녀구분)·청결·누수 흔적·냄새·방음 확인', '천장고(층고)·기둥 위치·실측 전용면적과 도면 일치 여부']],
                ['③ 접근성 · 주차 · 간판', ['자주식/기계식 주차 대수, 무료주차 시간 및 방문객 주차 동선', '승강기 유무·규격(병의원/베드·화물 이동 가능 여부)', '전면 가시성, 주 출입구 동선, 돌출·전면 간판 부착 위치']],
                ['④ 계약 · 비용 협상 포인트', ['보증금·월세(VAT 별도 여부)·관리비 포함 항목(수도/전기/청소)', '렌트프리(인테리어 기간 무상임대) 및 원상복구 기준 사진 촬영', '등기부등본 근저당 채권최고액·신탁원부·선순위 임차인 보증금 합계 확인']]
            ];
            html = `
                <div class="space-y-4 text-xs text-slate-800 leading-relaxed max-w-[780px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-[10px] font-black text-[#003891]">최가네부동산공인중개사사무소 · 고객 맞춤 현장 투어 시트</div>
                            <h4 class="text-lg font-black text-[#0B2545] mt-0.5">현장 임장(투어) 필수 확인 체크리스트 (A4)</h4>
                        </div>
                        <div class="text-right text-[11px] text-slate-500">임장일: ${today}</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-lg border border-slate-200">
                        <div><b>대상 매물:</b> ${fieldHtml(f.address, '소재지')} ${f.floor ? esc(f.floor) : ''}</div>
                        <div><b>조건:</b> ${priceSummaryHtml}</div>
                        <div><b>전용면적:</b> ${fieldHtml(f.exclu, '면적')}</div>
                        <div><b>주차/승강기:</b> ${fieldHtml(f.parking, '현장확인')}</div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${items.map(([grp, list]) => `
                            <div class="border border-slate-300 rounded-xl p-3 space-y-1.5">
                                <div class="font-black text-[#0B2545] border-b border-slate-200 pb-1">${esc(grp)}</div>
                                ${list.map(t => `<div class="flex items-start gap-1.5"><span class="inline-block w-3.5 h-3.5 border border-slate-400 rounded-xs shrink-0 mt-0.5"></span><span>${esc(t)}</span></div>`).join('')}
                            </div>
                        `).join('')}
                    </div>
                    <div class="border border-slate-300 rounded-xl p-3 h-20">
                        <div class="text-[11px] font-bold text-slate-500">📝 현장 메모 / 임대인 협의 요청사항:</div>
                        ${f.special ? `<div class="mt-1 font-bold text-slate-800">${esc(f.special)}</div>` : ''}
                    </div>
                    <div class="text-[11px] text-slate-500 text-center">최가네부동산공인중개사사무소 · 대구 병의원·사무실·상가·빌딩·주거 전문 · 010-3548-4000</div>
                </div>
            `;
            plain = `[최가네부동산 고객 현장 임장 체크리스트]\n매물: ${fieldPlain(f.address)} ${fieldPlain(f.floor)}\n조건: ${priceSummaryPlain}\n\n` + items.map(([g, l]) => `${g}\n` + l.map(x => `□ ${x}`).join('\n')).join('\n\n') + `\n\n— 최가네부동산공인중개사사무소 (010-3548-4000)`;
        }

        return { html, plain, verified, missing };
    }

    let _fmLastPlain = '';
    let _fmLastHtml = '';

    window._fmRebuild = function () {
        const f = readFormValues();
        const built = buildFormDoc(f, _formsActiveTpl);
        _fmLastPlain = built.plain;
        _fmLastHtml = built.html;
        const prev = document.getElementById('fm-preview');
        if (prev) prev.innerHTML = built.html;
        const badge = document.getElementById('fm-audit-badge');
        if (badge) {
            if (built.missing === 0) {
                badge.className = 'px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black shrink-0';
                badge.textContent = `✅ 환각 방지 통과 · 확인완료 ${built.verified}항목`;
            } else {
                badge.className = 'px-3 py-1.5 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-xs font-black shrink-0';
                badge.textContent = `🛡️ 환각 방지 작동 중 · 확인 ${built.verified} / 현장확인 필요 ${built.missing}항목`;
            }
        }
    };

    window._fmCopyText = function () {
        copyText(_fmLastPlain, '서식 텍스트가 복사되었습니다! 카톡이나 문서에 바로 붙여넣으세요.');
    };

    window._fmPrintA4 = function () {
        if (!_fmLastHtml) return;
        const win = window.open('', '_blank', 'width=900,height=1100');
        if (!win) { toast('팝업이 차단되었습니다. 브라우저 팝업을 허용해 주세요.'); return; }
        win.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>최가네부동산 실무 서식 A4</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>@page { size: A4; margin: 14mm; } body { font-family: 'Malgun Gothic','Apple SD Gothic Neo',sans-serif; background:#fff; color:#111; } @media print { .no-print { display:none !important; } }</style>
            </head><body class="p-6">
            <div class="no-print mb-4 flex justify-end gap-2"><button onclick="window.print()" style="background:#003891;color:#fff;padding:8px 16px;border-radius:8px;font-weight:800;cursor:pointer;border:none;">🖨️ 지금 인쇄 / PDF 저장</button></div>
            ${_fmLastHtml}
            </body></html>`);
        win.document.close();
    };

    // =========================================================================
    // FEATURE 4: 지역 키워드 30일 블로그 스튜디오 + 스마트에디터 ONE 리치 복사 + PNG 카드
    // =========================================================================
    const BLOG_PRESETS = [
        { label: '🏥 수성구 병의원 임대', region: '대구 수성구 범어동', niche: '병의원·한의원 개원 임대', target: '개원 예정 원장님' },
        { label: '🏢 대구 무권리 사무실', region: '대구 수성구·동대구역', niche: '20~50평 무권리 사무실 임대', target: '법인 대표·스타트업' },
        { label: '🏛️ 대구 꼬마빌딩 매매', region: '대구 달구벌대로·수성구', niche: '꼬마빌딩·상가주택 통매매', target: '건물 매수·자산가' },
        { label: '🏠 수성구 아파트·오피스텔', region: '대구 수성구 황금·만촌동', niche: '아파트·주거형 오피스텔 매매·전월세', target: '실거주 학군 수요자' },
        { label: '🏪 1층 무권리 로드상가', region: '대구 중구·달서구', niche: '1층 코너 무권리 상가 임대', target: '프랜차이즈·자영업 창업자' }
    ];

    let _blog30Data = { region: '대구 수성구 범어동', niche: '병의원·한의원 개원 임대', target: '개원 예정 원장님', items: [], selectedDay: 1 };
    let _blogLastRichHtml = '';
    let _blogLastPlain = '';

    function loadSavedBlog30() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY_BLOG30);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && Array.isArray(parsed.items) && parsed.items.length === 30) {
                    _blog30Data = parsed;
                    return true;
                }
            }
        } catch (_) {}
        return false;
    }

    function saveBlog30() {
        try { localStorage.setItem(STORAGE_KEY_BLOG30, JSON.stringify(_blog30Data)); } catch (_) {}
    }

    function generate30DayTopics(region, niche, target) {
        const r = region || '대구 수성구';
        const n = niche || '상가·사무실 임대';
        const t = target || '예비 임차인·매수자';
        const shortR = r.replace(/^대구\s*/, '');

        const templates = [
            // Week 1
            ['📊 시세·실거래', `${r} ${n} 최근 3개월 실거래·임대료 시세 총정리`, `${shortR} ${n} 시세`],
            ['💡 실무·계약팁', `${t}이 계약 전 반드시 확인해야 할 건축물대장 3가지`, `${shortR} 건축물대장 확인`],
            ['🏢 입지·매물분석', `${r} 역세권 vs 이면도로, ${n} 가성비 비교 분석`, `${shortR} ${n} 입지`],
            ['❓ 실전 Q&A', `"관리비와 부가세는 어떻게 계산하나요?" ${n} 현장 질문 TOP 5`, `${n} 관리비 부가세`],
            ['🏢 입지·매물분석', `${r} 주차 편한 ${n} 고르는 현실 체크포인트`, `${shortR} 주차 편한 ${n}`],
            ['💡 실무·계약팁', `무권리 vs 권리금 상가, ${t} 입장에서 손해 안 보는 계산법`, `${shortR} 무권리 권리금`],
            ['📊 시세·실거래', `${r} 평형대별(20평·30평·50평) 적정 임대료·예산 가이드`, `${shortR} 평당 임대료`],
            // Week 2
            ['💡 실무·계약팁', `렌트프리(무상임대) 1개월 이상 이끌어내는 협상 실무 노하우`, `상가 렌트프리 협상`],
            ['🏢 입지·매물분석', `${r} 반경 500m 상권·공백업종 분석 — 지금 들어가면 유리한 자리`, `${shortR} 상권 분석`],
            ['❓ 실전 Q&A', `가계약금 넣기 전 꼭 문자에 남겨야 할 반환 특약 3줄`, `부동산 가계약금 특약`],
            ['💡 실무·계약팁', `${n} 원상복구 분쟁 막는 입주 전 사진 기록 & 특약 작성법`, `상가 원상복구 특약`],
            ['📊 시세·실거래', `${r} 신축 vs 구축 ${n}, 초기 투자비·월 고정비 비교표`, `${shortR} 신축 구축 비교`],
            ['🏢 입지·매물분석', `${r} 대로변 가시성·간판 위치가 매출·방문율을 바꾸는 이유`, `${shortR} 대로변 상가`],
            ['❓ 실전 Q&A', `전용면적과 공급(계약)면적 차이, 실평수 착시 피하는 법`, `전용면적 공급면적 차이`],
            // Week 3
            ['💡 실무·계약팁', `등기부등본 근저당·신탁 부동산, 안전하게 계약하는 검증 순서`, `신탁 부동산 임대차 주의`],
            ['🏢 입지·매물분석', `${r} 핵심 상권 도보 5분 라인별 유동인구·배후세대 특징`, `${shortR} 핵심상권 추천`],
            ['📊 시세·실거래', `요즘 ${r} ${n} 공실 추이와 임대인 협상 분위기 현장 리포트`, `${shortR} 공실률 현황`],
            ['💡 실무·계약팁', `${t}을 위한 인허가·소방·장애인편의시설 사전 체크리스트`, `${n} 인허가 기준`],
            ['❓ 실전 Q&A', `법인 명의 계약 vs 개인사업자 계약, 세금계산서·보증금 차이`, `법인 임대차 계약 서류`],
            ['🏢 입지·매물분석', `${r} 엘리베이터·화장실 내부 완비된 중대형 ${n} 선택 기준`, `${shortR} 중대형 ${n}`],
            ['💡 실무·계약팁', `권리금 계약서 작성 시 '임대차 성립 조건부' 특약이 생명인 이유`, `권리금 계약서 주의사항`],
            // Week 4 + 2 bonus
            ['📊 시세·실거래', `${r} 인근 3개 동 ${n} 시세·접근성 한눈에 비교하기`, `${shortR} 동별 시세 비교`],
            ['🏢 입지·매물분석', `${t}이 가장 선호하는 ${r} 추천 층수·향·채광 조건 정리`, `${shortR} ${n} 추천`],
            ['❓ 실전 Q&A', `중도 해지·계약 갱신요구권(환산보증금), 2026년 기준 쉽게 정리`, `상가 계약갱신요구권`],
            ['💡 실무·계약팁', `전기 승압·급배수·천장고, 인테리어 견적 2천만 원 아끼는 임장 팁`, `상가 인테리어 체크`],
            ['🏢 입지·매물분석', `${r} 현장 투어 3곳 비교할 때 쓰는 '최가네 4축 평가표' 공개`, `${shortR} 매물 비교`],
            ['📊 시세·실거래', `금리 변동기 ${r} 매매 vs 월세, ${t}의 합리적 의사결정 기준`, `${shortR} 매매 월세 비교`],
            ['💡 실무·계약팁', `잔금일 당일 등기부 재열람부터 확정일자·사업자등록까지 원스톱 체크`, `상가 잔금일 체크리스트`],
            ['❓ 실전 Q&A', `현장 미공개(비공개) 급매·알짜 매물은 왜 홈페이지에 안 올라올까?`, `${shortR} 비공개 매물`],
            ['🏢 입지·매물분석', `${r} ${n} 이번 달 핵심 요약 & 맞춤 무료 브리핑 신청 안내`, `${shortR} ${n} 전문 부동산`]
        ];

        return templates.map(([pillar, title, kw], idx) => ({
            day: idx + 1,
            pillar,
            title,
            keyword: kw,
            done: false
        }));
    }

    function mountBlog30Tool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        if (!loadSavedBlog30()) {
            _blog30Data.items = generate30DayTopics(_blog30Data.region, _blog30Data.niche, _blog30Data.target);
            saveBlog30();
        }

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>✍️ 지역 키워드 30일 블로그 스튜디오 + 스마트에디터 ONE 리치복사 · 요약 PNG</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">30일치 지역 SEO 글감을 자동 설계하고, 클릭 1번으로 2,000자 모바일 최적화 원고 + 네이버 스마트에디터 ONE 서식 복사 + 1080×1080 요약 이미지 카드까지 만듭니다.</p>
                    </div>
                    <span id="b30-progress-badge" class="px-3 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black shrink-0">0 / 30편 발행</span>
                </div>

                <!-- Presets & Generator Form -->
                <div class="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-2.5">
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="font-extrabold text-slate-500">빠른 테마:</span>
                        ${BLOG_PRESETS.map((pr, i) => `<button type="button" onclick="window._b30ApplyPreset(${i})" class="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-slate-700 border border-slate-300 font-bold cursor-pointer">${pr.label}</button>`).join('')}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <div class="sm:col-span-3">
                            <label class="block text-[10px] font-bold text-slate-500">핵심 지역</label>
                            <input id="b30-region" value="${esc(_blog30Data.region)}" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div class="sm:col-span-4">
                            <label class="block text-[10px] font-bold text-slate-500">전문 분야 / 키워드</label>
                            <input id="b30-niche" value="${esc(_blog30Data.niche)}" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2" />
                        </div>
                        <div class="sm:col-span-3">
                            <label class="block text-[10px] font-bold text-slate-500">연동할 실제 매물 (선택)</label>
                            <select id="b30-post-select" onchange="window._b30BuildDraft()" class="w-full rounded-lg border-slate-300 bg-white text-xs font-bold p-2">
                                <option value="">-- 일반 정보형 (매물 미연동) --</option>
                            </select>
                        </div>
                        <div class="sm:col-span-2 flex items-end">
                            <button type="button" onclick="window._b30Regenerate()" class="w-full py-2 px-3 rounded-lg bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs cursor-pointer">📅 30일 글감 생성</button>
                        </div>
                    </div>
                </div>

                <!-- 2-Column Workspace: Left 30-Day Calendar / Right 1-Min Draft + Canvas PNG -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    <div class="lg:col-span-5 space-y-2">
                        <div class="flex items-center justify-between text-xs font-black text-[#0B2545]">
                            <span>📅 30일 발행 캘린더 (클릭 시 원고 즉시 생성)</span>
                            <span class="text-[10px] text-slate-400">체크 시 발행완료 저장</span>
                        </div>
                        <div id="b30-calendar-list" class="space-y-1.5 max-h-[680px] overflow-y-auto pr-1"></div>
                    </div>

                    <div class="lg:col-span-7 space-y-3">
                        <div class="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div class="text-[11px] text-emerald-900 leading-snug">
                                <b>🛡️ 안전 발행 워크플로우:</b> 자동 로그인 매크로(봇)는 네이버 캡차·저품질 위험이 있습니다. <b>[스마트에디터 ONE 리치 복사]</b> 후 네이버 글쓰기에서 <code>Ctrl+V</code>하시면 제목·인용구·표 서식이 그대로 들어가 10초 만에 안전하게 발행됩니다!
                            </div>
                            <button type="button" onclick="window._b30CopyRich()" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer shrink-0 shadow-xs">📋 스마트에디터 ONE 리치 복사</button>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span id="b30-char-count" class="text-xs font-black text-[#003891]">원고 길이: 0자</span>
                            <div class="flex gap-1.5">
                                <button type="button" onclick="window._b30CopyPlain()" class="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer">📄 순수 텍스트 복사</button>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer">⬇️ 요약 카드 PNG 저장</button>
                            </div>
                        </div>

                        <!-- Draft Preview -->
                        <div id="b30-draft-preview" class="rounded-xl border border-slate-200 bg-white p-4 max-h-[420px] overflow-y-auto text-xs leading-relaxed"></div>

                        <!-- Auto-generated 1080x1080 Summary Infographic Card -->
                        <div class="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="text-xs font-black text-[#0B2545]">🖼️ 블로그 첨부용 1080×1080 요약 인포그래픽 카드 (자동 생성)</span>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3 py-1 rounded-lg bg-[#0B2545] text-white text-[11px] font-black cursor-pointer">PNG 다운로드</button>
                            </div>
                            <div class="flex justify-center">
                                <canvas id="b30-card-canvas" width="1080" height="1080" class="w-full max-w-[340px] aspect-square rounded-xl shadow-sm border border-slate-200 bg-white"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        populateBlogPostSelect();
        renderBlog30Calendar();
        window._b30BuildDraft();
    }

    async function populateBlogPostSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('b30-post-select');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 일반 정보형 (매물 미연동) --</option>` + sorted.slice(0, 120).map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 34)}</option>`;
        }).join('');
    }

    window._b30ApplyPreset = function (idx) {
        const pr = BLOG_PRESETS[idx];
        if (!pr) return;
        document.getElementById('b30-region').value = pr.region;
        document.getElementById('b30-niche').value = pr.niche;
        _blog30Data.target = pr.target;
        window._b30Regenerate();
    };

    window._b30Regenerate = function () {
        const region = ((document.getElementById('b30-region') || {}).value || '대구 수성구').trim();
        const niche = ((document.getElementById('b30-niche') || {}).value || '상가·사무실 임대').trim();
        _blog30Data = {
            region,
            niche,
            target: _blog30Data.target || '예비 임차인·매수자',
            items: generate30DayTopics(region, niche, _blog30Data.target),
            selectedDay: 1
        };
        saveBlog30();
        renderBlog30Calendar();
        window._b30BuildDraft();
        toast(`📅 "${region} · ${niche}" 30일 블로그 글감이 생성되었습니다!`);
    };

    window._b30ToggleDone = function (day, ev) {
        if (ev) ev.stopPropagation();
        const it = _blog30Data.items.find(x => x.day === day);
        if (it) {
            it.done = !it.done;
            saveBlog30();
            renderBlog30Calendar();
        }
    };

    window._b30SelectDay = function (day) {
        _blog30Data.selectedDay = day;
        saveBlog30();
        renderBlog30Calendar();
        window._b30BuildDraft();
    };

    function renderBlog30Calendar() {
        const listEl = document.getElementById('b30-calendar-list');
        const badge = document.getElementById('b30-progress-badge');
        if (!listEl) return;
        const doneCount = _blog30Data.items.filter(x => x.done).length;
        if (badge) badge.textContent = `✅ ${doneCount} / 30편 발행 완료`;

        listEl.innerHTML = _blog30Data.items.map(it => {
            const active = it.day === _blog30Data.selectedDay;
            return `
                <div onclick="window._b30SelectDay(${it.day})" class="p-2.5 rounded-xl border cursor-pointer transition flex items-start gap-2 ${active ? 'bg-blue-50 border-[#003891] shadow-2xs' : 'bg-white border-slate-200 hover:bg-slate-50'}">
                    <input type="checkbox" ${it.done ? 'checked' : ''} onclick="window._b30ToggleDone(${it.day}, event)" class="mt-1 rounded text-emerald-600 cursor-pointer" title="발행 완료 체크" />
                    <div class="min-w-0 flex-1">
                        <div class="flex items-center gap-1.5 text-[10px]">
                            <span class="px-1.5 py-0.5 rounded bg-[#0B2545] text-white font-black">DAY ${it.day}</span>
                            <span class="font-bold text-[#003891]">${esc(it.pillar)}</span>
                            <span class="text-slate-400 truncate">#${esc(it.keyword)}</span>
                        </div>
                        <div class="text-xs font-extrabold mt-0.5 ${it.done ? 'line-through text-slate-400' : 'text-slate-900'}">${esc(it.title)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    window._b30BuildDraft = function () {
        const topic = _blog30Data.items.find(x => x.day === _blog30Data.selectedDay) || _blog30Data.items[0];
        if (!topic) return;
        const postId = (document.getElementById('b30-post-select') || {}).value || '';
        const linkedRaw = postId ? _cachedPosts.find(x => String(x.id) === String(postId)) : null;
        const linked = linkedRaw ? extractPostDetails(linkedRaw) : null;

        const r = _blog30Data.region;
        const n = _blog30Data.niche;
        const shortR = r.replace(/^대구\s*/, '');
        const kw = topic.keyword;

        const specRows = linked ? [
            ['매물번호', `#${linked.propNo} (최가네부동산 실확인)`],
            ['소재지', linked.address],
            ['해당층 / 면적', `${linked.floor || '현장 확인'} / 전용 ${linked.exclusivePyeong ? linked.exclusivePyeong + '평' : '현장 확인'}`],
            ['거래 조건', linked.tradeType === 'sale' ? `매매 ${fmtManwon(linked.salePrice)}` : `보증금 ${fmtManwon(linked.deposit)} / 월세 ${linked.rent ? linked.rent + '만원' : '협의'}`],
            ['주차 / 특징', `${linked.parking || '문의 시 상세 안내'} ${linked.premiumText ? '· ' + linked.premiumText : ''}`]
        ] : [
            ['분석 지역', r],
            ['핵심 대상', n],
            ['타깃 키워드', kw],
            ['핵심 점검 1', '건축물대장 용도 · 전용면적 · 위반건축물 여부'],
            ['핵심 점검 2', '실거래 중위값 비교 · 주차 · 렌트프리 협상 여력']
        ];

        const hashtags = [
            `#${shortR.replace(/\s+/g, '')}부동산`, `#대구부동산`, `#최가네부동산`,
            `#${kw.replace(/\s+/g, '')}`, `#대구상가임대`, `#대구사무실임대`,
            `#수성구부동산`, `#대구병의원임대`, `#대구건물매매`, `#대구실거래가`, `#무권리상가`, `#대구중개`
        ].join(' ');

        const richHtml = `
            <div style="font-family:'Noto Sans KR','Malgun Gothic',sans-serif; color:#1e293b; line-height:1.85; font-size:15px;">
                <h2 style="font-size:21px; font-weight:900; color:#0B2545; border-bottom:3px solid #003891; padding-bottom:10px; margin-bottom:16px;">${esc(topic.title)}</h2>
                <p>안녕하세요.<br>대구 현장에서 발로 뛰며 실거래·공적장부 기반으로 정직하게 브리핑하는 <b>최가네부동산공인중개사사무소</b>입니다.</p>
                <p>요즘 <b>${esc(r)}</b> 일대에서 <b>${esc(n)}</b> 조건을 찾으시는 분들과 상담을 나누다 보면, 가장 많이 고민하시는 지점이 명확합니다.<br>바로 <b>"지금 보는 조건이 시세 대비 적정한지, 계약 후에 숨은 변수(인허가·관리비·원상복구)는 없는지"</b>입니다.</p>

                <blockquote style="background:#f0f6ff; border-left:4px solid #003891; padding:14px 16px; margin:18px 0; border-radius:6px; font-weight:700; color:#0B2545;">
                    💡 오늘의 핵심 요약 (30초 미리보기)<br>
                    1. ${esc(r)} 기준 최근 실거래·임대 시세와 내 조건을 먼저 비교하세요.<br>
                    2. 등기부등본·건축물대장 용도와 전용면적을 계약 전 서류로 확정하세요.<br>
                    3. 주차·간판·렌트프리 조건까지 숫자로 정리해 협상해야 초기 비용을 줄입니다.
                </blockquote>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">1. ${esc(r)} ${esc(n)} 한눈에 보는 핵심 정리표</h3>
                <table style="width:100%; border-collapse:collapse; margin:12px 0; font-size:14px;">
                    <tbody>
                        ${specRows.map(([k, v]) => `<tr><th style="background:#f8fafc; border:1px solid #cbd5e1; padding:9px 12px; text-align:left; width:34%; color:#0B2545;">${esc(k)}</th><td style="border:1px solid #cbd5e1; padding:9px 12px;">${esc(v)}</td></tr>`).join('')}
                    </tbody>
                </table>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">2. 현장에서 실제로 가장 많이 놓치는 3가지 체크포인트</h3>
                <p><b>① 서류상 용도와 실제 면적(전용면적) 확인</b><br>사진이나 광고 문구만 보고 방문하시면 실제 전용면적이 기대보다 작거나, 희망 업종에 필요한 건축물대장 용도(예: 제1종·제2종 근린생활시설, 업무시설)가 달라 인허가 단계에서 막히는 경우가 적지 않습니다. 최가네부동산은 현장 투어 전 건축물대장과 등기부등본을 먼저 대조해 헛걸음을 줄여드립니다.</p>
                <p><b>② 주변 공백 업종과 배후 동선 분석</b><br>같은 ${esc(shortR)} 안에서도 횡단보도 하나, 대로변 코너 여부, 주차 진출입 동선에 따라 체감 유동인구와 방문 편의성이 크게 달라집니다. 반경 500m 내 경쟁 업종 밀집도와 공백 수요를 함께 살펴야 안정적으로 자리를 잡을 수 있습니다.</p>
                <p><b>③ 임대료보다 중요한 총 고정비·협상 조건</b><br>단순 월세 숫자만 비교하기보다 관리비 포함 내역, 부가세, 렌트프리(인테리어 무상기간), 원상복구 범위까지 합산해 1년 총비용으로 비교하시는 것이 훨씬 정확합니다.</p>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">3. 자주 묻는 실전 질문 (Q&A)</h3>
                <p><b>Q. 마음에 드는 매물을 찾으면 바로 계약해야 하나요?</b><br>A. 아니요. 가계약금을 보내시기 전 반드시 등기부상 선순위 권리관계, 위반건축물 여부, 업종 인허가 가능성을 확인하고, 본계약 기한과 반환 조건을 문자로 명확히 남기셔야 안전합니다.</p>
                <p><b>Q. 홈페이지에 안 올라온 비공개 매물도 비교해 볼 수 있나요?</b><br>A. 네, 임대인 요청으로 온라인에 공개하지 못하는 알짜 현장 매물도 다수 보유하고 있습니다. 희망 지역·평수·예산만 편하게 말씀해 주시면 맞춤 비교 브리핑 보드(링크)로 한눈에 정리해 보내드립니다.</p>

                <div style="background:#0B2545; color:#ffffff; padding:16px 18px; border-radius:10px; margin-top:22px;">
                    <div style="font-weight:900; font-size:15px; color:#facc15;">📞 ${esc(r)} ${esc(n)} 1:1 맞춤 브리핑 문의</div>
                    <div style="margin-top:6px; font-size:13px; line-height:1.7;">
                        최가네부동산공인중개사사무소 | 대표 공인중개사 최이명<br>
                        등록번호: 제27260-2023-00018호 | 소재지: 대구광역시 수성구 달구벌대로 2342, 1층<br>
                        직통 상담: <b>010-3548-4000</b> (현장 안내 중일 경우 문자 남겨주시면 바로 회신드립니다)
                    </div>
                </div>
                <p style="color:#003891; font-weight:700; margin-top:14px; font-size:13px;">${esc(hashtags)}</p>
            </div>
        `;

        const plainText = richHtml
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|h2|h3|tr|div|blockquote)>/gi, '\n\n')
            .replace(/<\/th>/gi, ': ')
            .replace(/<[^>]+>/g, '')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

        _blogLastRichHtml = richHtml;
        _blogLastPlain = plainText;

        const prevEl = document.getElementById('b30-draft-preview');
        if (prevEl) prevEl.innerHTML = richHtml;
        const cntEl = document.getElementById('b30-char-count');
        if (cntEl) cntEl.textContent = `DAY ${topic.day} · 원고 약 ${plainText.length.toLocaleString()}자 (모바일 최적화 완료)`;

        drawBlogSummaryCard(topic, specRows);
    };

    function drawBlogSummaryCard(topic, specRows) {
        const canvas = document.getElementById('b30-card-canvas');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const W = 1080, H = 1080;

        // Background gradient
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#0B2545');
        grad.addColorStop(0.55, '#0F3670');
        grad.addColorStop(1, '#081B33');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // Decorative subtle gold accent bar
        ctx.fillStyle = '#FACC15';
        ctx.fillRect(72, 74, 140, 10);

        const kFont = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

        // Top badge
        ctx.font = `800 30px ${kFont}`;
        ctx.fillStyle = '#FACC15';
        ctx.fillText(`최가네부동산 AI 리포트 · DAY ${topic.day}`, 72, 134);

        // Title wrap
        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 52px ${kFont}`;
        const titleLines = wrapCanvasText(ctx, topic.title, W - 144, 3);
        let y = 216;
        titleLines.forEach(line => {
            ctx.fillText(line, 72, y);
            y += 70;
        });

        // White rounded card for summary rows
        const boxY = Math.max(410, y + 24);
        const boxH = 470;
        roundRect(ctx, 72, boxY, W - 144, boxH, 28, '#FFFFFF');

        ctx.fillStyle = '#003891';
        ctx.font = `900 32px ${kFont}`;
        ctx.fillText('핵심 브리핑 요약', 112, boxY + 64);

        let ry = boxY + 122;
        (specRows || []).slice(0, 5).forEach(([k, v]) => {
            ctx.fillStyle = '#EFF6FF';
            roundRect(ctx, 108, ry - 36, W - 216, 62, 14, '#F1F5F9');
            ctx.fillStyle = '#003891';
            ctx.font = `800 25px ${kFont}`;
            ctx.fillText(String(k).slice(0, 10), 130, ry + 4);
            ctx.fillStyle = '#0F172A';
            ctx.font = `700 25px ${kFont}`;
            ctx.fillText(String(v).slice(0, 26), 340, ry + 4);
            ry += 74;
        });

        // Bottom CTA footer
        ctx.fillStyle = '#94A3B8';
        ctx.font = `700 26px ${kFont}`;
        ctx.fillText('대구 병의원 · 사무실 · 상가 · 빌딩 · 주거 전문 중개', 72, 980);
        ctx.fillStyle = '#FACC15';
        ctx.font = `900 34px ${kFont}`;
        ctx.fillText('최가네부동산공인중개사사무소  |  010-3548-4000', 72, 1028);
    }

    function wrapCanvasText(ctx, text, maxW, maxLines) {
        const words = String(text || '').split(/\s+/);
        const lines = [];
        let cur = '';
        for (const w of words) {
            const test = cur ? `${cur} ${w}` : w;
            if (ctx.measureText(test).width > maxW && cur) {
                lines.push(cur);
                cur = w;
                if (lines.length >= maxLines - 1) break;
            } else {
                cur = test;
            }
        }
        if (cur && lines.length < maxLines) lines.push(cur);
        return lines;
    }

    function roundRect(ctx, x, y, w, h, r, fill) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
    }

    window._b30CopyRich = function () {
        copyRichHtml(_blogLastRichHtml, _blogLastPlain, '✅ 네이버 스마트에디터 ONE 서식 그대로 복사되었습니다! 글쓰기 창에서 Ctrl+V 하세요.');
    };
    window._b30CopyPlain = function () {
        copyText(_blogLastPlain, '순수 텍스트 원고가 복사되었습니다.');
    };
    window._b30DownloadCardPng = function () {
        const canvas = document.getElementById('b30-card-canvas');
        if (!canvas) return;
        const a = document.createElement('a');
        a.href = canvas.toDataURL('image/png');
        a.download = `choi_blog_day${_blog30Data.selectedDay || 1}_card.png`;
        a.click();
        toast('🖼️ 1080×1080 블로그 요약 카드 PNG가 저장되었습니다!');
    };

    // =========================================================================
    // FEATURE 5: 현장 임장·상담 음성 → 매물·고객·브리핑·카톡 4종 동시 정리기
    // =========================================================================
    const FIELD_SAMPLES = {
        imjang: '방금 수성구 범어동 범어네거리 도보 3분 신축 빌딩 3층 현장 보고 나왔습니다. 전용 38평이고 보증금 5천에 월세 280만원, 관리비 25만원, 무권리입니다. 천장형 냉난방기 3대 설치되어 있고 내부 화장실 깔끔하고 자주식 주차 15대 가능합니다. 내과나 한의원, 세무사 사무실로 딱 좋고 임대인분께 렌트프리 한 달 협의 가능하다고 들었습니다. 김원장님께 내일 오전 11시 현장 투어 안내드릴 예정입니다.',
        meeting: '방금 달서구 상인동 카페 찾으시는 박대표님 미팅 끝냈습니다. 1층 전용 20평에서 25평 사이, 보증금 3천에 월세 180 이하, 권리금은 2천 이내나 무권리 원하시고 다음 달 말까지 입주 희망하십니다. 주차가 편해야 하고 코너 자리 선호하십니다. 내일 오후 2시까지 후보 3곳 추려서 브리핑 링크 보내드리기로 했습니다.',
        residential: '수성구 황금동 아파트 34평형 매매 손님 상담했습니다. 예산 9억 5천 이하로 학군 좋은 남향 중층 이상 찾으시고 올수리된 집 선호하십니다. 전세 끼고 매수도 가능하고 실거주는 내년 2월 입주 희망. 오늘 오후에 황금동 30평대 실거래가랑 추천 매물 2건 카톡으로 먼저 정리해서 보내드리기로 했습니다.'
    };

    let _fvLastResult = null;

    function mountFieldVoiceTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-4">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                        <h3 class="font-black text-base sm:text-lg text-[#0B2545] dark:text-white flex items-center gap-1.5">
                            <span>🚗 현장 임장·상담 음성 → 4종 동시 자동 정리기</span>
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">차 안에서·임장 직후 말로만 툭 던져 놓으면 <b>① 매물 스펙 초안 ② 고객 니즈 요약 ③ 브리핑 현장 코멘트 ④ 고객 발송 카톡</b> 4가지를 한 번에 정리합니다.</p>
                    </div>
                    <button type="button" onclick="if(typeof switchBrokerSuiteSubTab==='function') switchBrokerSuiteSubTab('voice')" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer shrink-0">🎙️ 기존 통화녹취 매칭기 열기 →</button>
                </div>

                <!-- Mobile-Friendly Thumb Record Controls -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button type="button" id="fv-ai-mic-btn" onclick="window._fvToggleAiRec()" class="py-3.5 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-sm flex items-center justify-center gap-2 shadow-sm cursor-pointer transition">
                        <span>🔴 현장 AI 녹음 시작 (정밀)</span>
                    </button>
                    <button type="button" id="fv-quick-mic-btn" onclick="window._fvToggleQuickRec()" class="py-3.5 px-4 rounded-2xl bg-blue-50 hover:bg-blue-100 text-[#003891] border-2 border-blue-200 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition">
                        <span>🎤 실시간 받아쓰기</span>
                    </button>
                    <label class="py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition">
                        <span>📎 녹음파일 업로드 (.m4a/.mp3)</span>
                        <input type="file" accept=".m4a,.mp3,.wav,.webm,.ogg,.txt,audio/*,text/plain" class="hidden" onchange="window._fvUploadAudio(this)" />
                    </label>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="font-extrabold text-slate-500">샘플 체험:</span>
                        <button type="button" onclick="window._fvLoadSample('imjang')" class="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-bold cursor-pointer">🏢 범어동 임장 매물 메모</button>
                        <button type="button" onclick="window._fvLoadSample('meeting')" class="px-2.5 py-1 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer">👤 상인동 카페 손님 미팅</button>
                        <button type="button" onclick="window._fvLoadSample('residential')" class="px-2.5 py-1 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold cursor-pointer">🏠 황금동 아파트 매매 상담</button>
                    </div>
                    <span id="fv-status" class="font-bold text-slate-500">차 안에서 말씀하신 뒤 아래 [4종 동시 정리] 버튼을 누르세요.</span>
                </div>

                <textarea id="fv-transcript" rows="5" placeholder="현장 임장 내용이나 손님 미팅 내용을 녹음하거나 자유롭게 적어주세요.&#10;예: 방금 수성구 범어동 3층 38평 무권리 사무실 보고 나왔음. 보증금 5천 월세 280 관리비 25, 자주식 주차 15대, 내일 김원장님께 투어 안내 예정." class="w-full rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-sm font-medium p-3.5"></textarea>

                <div class="flex flex-wrap items-center justify-end gap-2">
                    <button type="button" onclick="document.getElementById('fv-transcript').value='';document.getElementById('fv-output').innerHTML='';" class="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer">비우기</button>
                    <button type="button" id="fv-run-btn" onclick="window._fvProcessAll4()" class="px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-xs sm:text-sm cursor-pointer shadow-sm">⚡ 4종 실무 자료 한 번에 정리</button>
                </div>

                <!-- 4-in-1 Structured Output -->
                <div id="fv-output" class="space-y-4"></div>

                <!-- Saved History -->
                <div class="border-t border-slate-200 pt-3 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-black text-slate-700">📂 최근 현장 음성 메모 기록 (브라우저 자동 저장)</span>
                        <button type="button" onclick="window._fvClearHistory()" class="text-[11px] font-bold text-slate-400 hover:text-rose-600 cursor-pointer">기록 비우기</button>
                    </div>
                    <div id="fv-history" class="flex flex-wrap gap-1.5"></div>
                </div>
            </div>
        `;

        renderFieldVoiceHistory();
    }

    window._fvToggleAiRec = function () {
        const btn = document.getElementById('fv-ai-mic-btn');
        if (typeof window.toggleAiVoiceRecorder === 'function') {
            window.toggleAiVoiceRecorder('fv-transcript', btn, { newline: true, statusId: 'fv-status' });
        } else {
            toast('AI 음성 녹음 엔진을 찾을 수 없습니다. 실시간 받아쓰기를 이용해 주세요.');
        }
    };

    window._fvToggleQuickRec = function () {
        const btn = document.getElementById('fv-quick-mic-btn');
        if (typeof window.toggleKoreanVoiceInput === 'function') {
            window.toggleKoreanVoiceInput('fv-transcript', btn, { continuous: true, newline: true, statusId: 'fv-status' });
        } else {
            toast('이 브라우저에서는 음성 받아쓰기를 지원하지 않습니다.');
        }
    };

    window._fvUploadAudio = async function (input) {
        const file = input && input.files && input.files[0];
        if (!file) return;
        const st = document.getElementById('fv-status');
        const ta = document.getElementById('fv-transcript');
        if (/\.txt$/i.test(file.name)) {
            const txt = await file.text();
            if (ta) ta.value = txt;
            if (st) st.textContent = `✅ 텍스트 파일(${file.name})을 불러왔습니다.`;
            return;
        }
        if (st) st.textContent = `⏳ 음성 파일(${file.name})을 AI 전사 중입니다...`;
        try {
            const buf = await file.arrayBuffer();
            const bytes = new Uint8Array(buf);
            let bin = '';
            for (let i = 0; i < bytes.length; i += 0x8000) {
                bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
            }
            const audioBase64 = btoa(bin);
            const resp = await postAdminApi('transcribe-audio', {
                audioBase64,
                mimeType: file.type || 'audio/mp4',
                fileName: file.name
            });
            if (resp && resp.ok && resp.transcript) {
                if (ta) ta.value = resp.transcript;
                if (st) st.textContent = `✅ 음성 전사 완료! 이제 [4종 실무 자료 한 번에 정리]를 눌러주세요.`;
            } else {
                if (st) st.textContent = `⚠️ ${(resp && resp.error) || '전사에 실패했습니다.'}`;
            }
        } catch (err) {
            if (st) st.textContent = `⚠️ 파일 처리 오류: ${err && err.message}`;
        } finally {
            input.value = '';
        }
    };

    window._fvLoadSample = function (key) {
        const ta = document.getElementById('fv-transcript');
        if (ta && FIELD_SAMPLES[key]) {
            ta.value = FIELD_SAMPLES[key];
            window._fvProcessAll4();
        }
    };

    function parseFieldNoteLocally(raw) {
        const txt = String(raw || '').trim();
        const regionM = txt.match(/(?:대구\s*)?(수성구|중구|동구|서구|남구|북구|달서구|달성군|군위군|경산시?)/);
        const dongM = txt.match(/([가-힣]{2,4}(?:동|읍|면|네거리|역))/);
        const address = [regionM ? '대구 ' + regionM[1] : '대구광역시', dongM ? dongM[1] : ''].filter(Boolean).join(' ').replace('대구 대구', '대구');

        const isSale = /매매|통매매|빌딩\s*매매|억\s*(?:이하|대|짜리)?/.test(txt) && !/월세\s*[0-9]+/.test(txt);
        const floorM = txt.match(/(지하\s*\d+층|지상\s*\d+층|\d+층)/);
        const areaM = txt.match(/(?:전용|실평수)?\s*([0-9]+(?:\.[0-9]+)?)\s*평/);
        const areaRangeM = txt.match(/([0-9]+평(?:에서|~|-)[0-9]+평|[0-9]+평대)/);

        let deposit = 0, rent = 0, salePrice = 0, maint = 0;
        const mDep = txt.match(/보증금\s*([0-9,.]+\s*억(?:\s*[0-9,]+\s*(?:천|만)?)?|[0-9,]+\s*(?:천|만)?)/);
        if (mDep) deposit = parseKoreanMoneyToManwon(mDep[1]);
        const mRent = txt.match(/월세\s*([0-9,]+)\s*(?:만|원)?/);
        if (mRent) rent = parseInt(mRent[1].replace(/,/g, ''), 10) || 0;
        const mMaint = txt.match(/관리비\s*([0-9,]+)\s*(?:만|원)?/);
        if (mMaint) maint = parseInt(mMaint[1].replace(/,/g, ''), 10) || 0;
        if (isSale) {
            const mSale = txt.match(/(?:매매가?|예산)\s*([0-9.]+\s*억(?:\s*[0-9,]+\s*(?:천|만)?)?)/) || txt.match(/([0-9.]+\s*억(?:\s*[0-9,]+\s*(?:천|만)?)?)/);
            if (mSale) salePrice = parseKoreanMoneyToManwon(mSale[1]);
        }

        let premiumText = '';
        if (/무권리|권리금\s*없/.test(txt)) premiumText = '무권리';
        else {
            const mPr = txt.match(/권리금\s*([0-9,]+\s*(?:천|만)?(?:원)?)/);
            if (mPr) premiumText = `권리금 ${mPr[1]}`;
        }

        const parkM = txt.match(/(자주식\s*주차\s*[0-9]*대?|기계식\s*주차\s*[0-9]*대?|주차\s*편함|주차\s*[0-9]+대|주차\s*가능)/);
        const bizM = txt.match(/(병의원|내과|한의원|치과|정형외과|피부과|약국|카페|식당|음식점|사무실|세무사|학원|아파트|오피스텔|빌딩|상가)/g);
        const bizUnique = bizM ? Array.from(new Set(bizM)).join('·') : '상가·사무실';
        const clientM = txt.match(/([가-힣]{1,3}(?:원장님|대표님|사장님|선생님|고객님|손님))/);
        const schedM = txt.match(/(오늘|내일|모레|이번\s*주|다음\s*주|월요일|화요일|수요일|목요일|금요일|토요일)[^.,\n]{0,22}(?:오전|오후|\d+시|미팅|투어|안내|발송|예정)/);
        const moveM = txt.match(/(즉시\s*입주|다음\s*달[^.,\n]{0,10}|내년\s*\d+월[^.,\n]{0,10}|\d+월\s*입주)/);

        const highlights = [];
        if (/무권리/.test(txt)) highlights.push('무권리 조건');
        if (/냉난방/.test(txt)) highlights.push('냉난방기 완비');
        if (/내부\s*화장실/.test(txt)) highlights.push('내부 화장실');
        if (/주차/.test(txt)) highlights.push(parkM ? parkM[1] : '주차 양호');
        if (/렌트프리/.test(txt)) highlights.push('렌트프리 협의 가능');
        if (/신축|올수리/.test(txt)) highlights.push(/올수리/.test(txt) ? '올수리 컨디션' : '신축급 컨디션');
        if (/역세권|도보\s*\d+분|코너/.test(txt)) highlights.push('접근성 우수');

        const areaPyeong = areaM ? parseFloat(areaM[1]) : 0;
        const title = `${address.replace(/^대구광역시\s*/, '')} ${areaPyeong ? areaPyeong + '평 ' : ''}${premiumText === '무권리' ? '무권리 ' : ''}${bizUnique.split('·')[0]} ${isSale ? '매매' : '임대'}`.replace(/\s+/g, ' ').trim();
        const budgetText = isSale
            ? (salePrice ? `매매 ${fmtManwon(salePrice)}` : '예산 확인 필요')
            : `${deposit ? '보증금 ' + fmtManwon(deposit) : ''}${rent ? ' / 월세 ' + rent + '만원' : ''}`.trim() || '예산 확인 필요';

        const briefingComment = [
            `${address} 현장을 직접 확인한 매물입니다.`,
            `${floorM ? floorM[1] + ', ' : ''}${areaPyeong ? '전용 약 ' + areaPyeong + '평 규모로 ' : ''}${bizUnique} 용도로 활용도가 높습니다.`,
            highlights.length ? `특히 ${highlights.slice(0, 3).join(' · ')} 점이 돋보이며, 세부 임대차/계약 조건은 최가네부동산에서 적극 조율해 드리겠습니다.` : '세부 조건과 일정은 현장 투어 시 꼼꼼히 확인해 드리겠습니다.'
        ].join(' ');

        const cName = clientM ? clientM[1] : '고객님';
        const kakaoFollowup = [
            `안녕하세요 ${cName}, 최가네부동산입니다 😊`,
            `말씀 나누신 내용 바로 정리해 드립니다.`,
            ``,
            `■ 검토 지역/업종: ${address} · ${bizUnique}`,
            `■ 핵심 조건: ${areaRangeM ? areaRangeM[1] : (areaPyeong ? '전용 약 ' + areaPyeong + '평' : '협의')} / ${budgetText}${premiumText ? ' / ' + premiumText : ''}`,
            highlights.length ? `■ 체크 포인트: ${highlights.slice(0, 4).join(', ')}` : '',
            schedM ? `■ 다음 안내 일정: ${schedM[0]}` : `■ 다음 안내: 적합 후보 매물 추려 맞춤 브리핑 링크로 곧 보내드리겠습니다.`,
            ``,
            `추가로 원하시는 조건 있으시면 편하게 답장 주세요!`,
            `— 최가네부동산공인중개사사무소 (010-3548-4000)`
        ].filter(Boolean).join('\n');

        return {
            propertyDraft: {
                title,
                address,
                tradeType: isSale ? 'sale' : 'rent',
                floor: floorM ? floorM[1] : '',
                areaPyeong,
                deposit,
                rent,
                salePrice,
                managementFee: maint,
                premiumText: premiumText || (isSale ? '' : '확인 필요'),
                parking: parkM ? parkM[1] : '',
                highlights: highlights.length ? highlights : ['현장 확인 매물']
            },
            clientNeeds: {
                clientName: cName,
                region: address,
                businessType: bizUnique,
                areaWanted: areaRangeM ? areaRangeM[1] : (areaPyeong ? `약 ${areaPyeong}평` : '협의'),
                budget: budgetText,
                moveIn: moveM ? moveM[1] : '협의',
                mustHaves: highlights.slice(0, 3),
                nextAction: schedM ? schedM[0] : '후보 매물 추려서 브리핑 링크 발송'
            },
            briefingComment,
            kakaoFollowup
        };
    }

    window._fvProcessAll4 = async function () {
        const txt = ((document.getElementById('fv-transcript') || {}).value || '').trim();
        const outEl = document.getElementById('fv-output');
        const btn = document.getElementById('fv-run-btn');
        if (!txt || txt.length < 4) { toast('현장 메모를 먼저 녹음하거나 입력해 주세요!'); return; }

        if (btn) { btn.disabled = true; btn.textContent = '⏳ 4종 동시 정리 중...'; }
        let structured = null;
        let engineLabel = '초고속 로컬 부동산 파서 (0원)';

        try {
            const resp = await postAdminApi('ai-field-note', { transcript: txt });
            if (resp && resp.ok && resp.mode === 'gemini' && resp.data) {
                structured = resp.data;
                engineLabel = `Gemini AI (${resp.model || 'Pro'}) 정밀 구조화`;
            }
        } catch (_) {}

        if (!structured) {
            structured = parseFieldNoteLocally(txt);
        }

        _fvLastResult = structured;
        saveFieldVoiceHistory(txt, structured);
        renderFieldVoiceOutput(structured, engineLabel);
        renderFieldVoiceHistory();
        if (btn) { btn.disabled = false; btn.textContent = '⚡ 4종 실무 자료 한 번에 정리'; }
    };

    function renderFieldVoiceOutput(d, engineLabel) {
        const outEl = document.getElementById('fv-output');
        if (!outEl) return;
        const pd = d.propertyDraft || {};
        const cn = d.clientNeeds || {};

        outEl.innerHTML = `
            <div class="px-3 py-1.5 rounded-lg bg-blue-50 border border-blue-200 text-[#003891] text-[11px] font-black flex items-center justify-between">
                <span>✅ 4종 실무 자료 정리 완료 (${esc(engineLabel)})</span>
                <span>각 카드는 바로 수정·복사·브리핑 연동 가능</span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <!-- Card 1: Property Draft -->
                <div class="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/30 space-y-2.5">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-sm text-[#0B2545]">1️⃣ 매물 스펙 초안 카드</span>
                        <span class="px-2 py-0.5 rounded bg-[#003891] text-white text-[10px] font-black">${pd.tradeType === 'sale' ? '매매' : '임대'}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3 border border-blue-100 text-xs space-y-1">
                        <div><b>제목:</b> ${esc(pd.title || '-')}</div>
                        <div><b>소재지:</b> ${esc(pd.address || '-')} ${pd.floor ? '(' + esc(pd.floor) + ')' : ''}</div>
                        <div><b>전용면적:</b> ${pd.areaPyeong ? `약 ${pd.areaPyeong}평 (${Math.round(pd.areaPyeong * 3.3058)}㎡)` : '현장 확인 필요'}</div>
                        <div><b>금액:</b> ${pd.tradeType === 'sale' ? `매매 ${fmtManwon(pd.salePrice)}` : `보증금 ${fmtManwon(pd.deposit)} / 월세 ${pd.rent ? pd.rent + '만원' : '협의'}${pd.managementFee ? ' / 관리비 ' + pd.managementFee + '만원' : ''}`}</div>
                        <div><b>권리금/주차:</b> ${esc(pd.premiumText || '-')} · ${esc(pd.parking || '확인 필요')}</div>
                        <div class="flex flex-wrap gap-1 pt-1">${(pd.highlights || []).map(h => `<span class="px-2 py-0.5 rounded-full bg-blue-50 text-[#003891] text-[10px] font-extrabold">#${esc(h)}</span>`).join('')}</div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window._fvAddToBriefingCard()" class="px-3 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs cursor-pointer">📌 손님 브리핑 매물 카드로 추가</button>
                        <button type="button" onclick="window._fvCopyCard(1)" class="px-3 py-2 rounded-xl bg-white border border-blue-200 text-[#003891] font-bold text-xs cursor-pointer">📋 스펙 복사</button>
                    </div>
                </div>

                <!-- Card 2: Client Needs -->
                <div class="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/30 space-y-2.5">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-sm text-[#0B2545]">2️⃣ 고객 상담 니즈 요약</span>
                        <span class="px-2 py-0.5 rounded bg-emerald-700 text-white text-[10px] font-black">${esc(cn.clientName || '고객')}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3 border border-emerald-100 text-xs space-y-1">
                        <div><b>희망 지역:</b> ${esc(cn.region || '-')}</div>
                        <div><b>희망 업종/용도:</b> ${esc(cn.businessType || '-')}</div>
                        <div><b>희망 면적 / 예산:</b> ${esc(cn.areaWanted || '-')} / ${esc(cn.budget || '-')}</div>
                        <div><b>입주 시기:</b> ${esc(cn.moveIn || '협의')}</div>
                        <div><b>다음 할 일:</b> <span class="font-extrabold text-emerald-800">${esc(cn.nextAction || '-')}</span></div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        <button type="button" onclick="window._fvSearchInMatcher()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs cursor-pointer">🔍 자연어 매물 매칭기로 바로 찾기</button>
                        <button type="button" onclick="window._fvCopyCard(2)" class="px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold text-xs cursor-pointer">📋 상담일지 복사</button>
                    </div>
                </div>

                <!-- Card 3: Briefing Comment -->
                <div class="p-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-sm text-[#0B2545]">3️⃣ 브리핑 현장 소장 코멘트</span>
                        <div class="flex gap-1.5">
                            <button type="button" onclick="window._fvPushCommentToBriefing()" class="px-2.5 py-1 rounded-lg bg-[#0B2545] text-white text-[11px] font-black cursor-pointer">📌 브리핑 반영</button>
                            <button type="button" onclick="window._fvCopyCard(3)" class="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-700 text-[11px] font-bold cursor-pointer">📋 복사</button>
                        </div>
                    </div>
                    <textarea id="fv-edit-comment" rows="4" class="w-full rounded-xl border-slate-300 bg-white text-xs leading-relaxed p-3 font-medium">${esc(d.briefingComment || '')}</textarea>
                </div>

                <!-- Card 4: Kakao Follow-up -->
                <div class="p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/40 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-sm text-[#0B2545]">4️⃣ 고객 발송용 카톡 후속 답장</span>
                        <button type="button" onclick="window._fvCopyCard(4)" class="px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-500 text-slate-900 text-[11px] font-black cursor-pointer">💬 카톡 바로 복사</button>
                    </div>
                    <textarea id="fv-edit-kakao" rows="6" class="w-full rounded-xl border-amber-200 bg-white text-xs leading-relaxed p-3 font-medium">${esc(d.kakaoFollowup || '')}</textarea>
                </div>
            </div>
        `;
    }

    window._fvCopyCard = function (num) {
        if (!_fvLastResult) return;
        const pd = _fvLastResult.propertyDraft || {};
        const cn = _fvLastResult.clientNeeds || {};
        if (num === 1) {
            copyText(`[현장 매물 스펙]\n제목: ${pd.title}\n소재지: ${pd.address} ${pd.floor}\n면적: 전용 약 ${pd.areaPyeong || '-'}평\n금액: ${pd.tradeType === 'sale' ? fmtManwon(pd.salePrice) : fmtManwon(pd.deposit) + ' / 월 ' + (pd.rent || '-') + '만'}\n권리금/주차: ${pd.premiumText || '-'} / ${pd.parking || '-'}`, '매물 스펙이 복사되었습니다!');
        } else if (num === 2) {
            copyText(`[고객 상담 일지]\n고객: ${cn.clientName}\n지역: ${cn.region}\n업종: ${cn.businessType}\n면적/예산: ${cn.areaWanted} / ${cn.budget}\n입주: ${cn.moveIn}\n다음 할 일: ${cn.nextAction}`, '고객 상담 일지가 복사되었습니다!');
        } else if (num === 3) {
            copyText((document.getElementById('fv-edit-comment') || {}).value || _fvLastResult.briefingComment, '브리핑 코멘트가 복사되었습니다!');
        } else if (num === 4) {
            copyText((document.getElementById('fv-edit-kakao') || {}).value || _fvLastResult.kakaoFollowup, '카톡 후속 답장이 복사되었습니다! 바로 붙여넣으세요.');
        }
    };

    window._fvAddToBriefingCard = function () {
        if (!_fvLastResult || !_fvLastResult.propertyDraft) return;
        const pd = _fvLastResult.propertyDraft;
        const comment = ((document.getElementById('fv-edit-comment') || {}).value || _fvLastResult.briefingComment || '').trim();
        if (typeof window.choiAddParsedItemToBriefing === 'function') {
            window.choiAddParsedItemToBriefing(Object.assign({}, pd, { agentComment: comment }));
        } else {
            window._fvCopyCard(1);
        }
    };

    window._fvPushCommentToBriefing = function () {
        const txt = ((document.getElementById('fv-edit-comment') || {}).value || '').trim();
        if (!txt) return;
        if (typeof window.choiAppendToActiveBriefingComment === 'function') {
            window.choiAppendToActiveBriefingComment(txt, '현장 음성 코멘트');
        } else {
            copyText(txt, '코멘트가 복사되었습니다.');
        }
    };

    window._fvSearchInMatcher = function () {
        if (!_fvLastResult || !_fvLastResult.clientNeeds) return;
        const cn = _fvLastResult.clientNeeds;
        const q = `${cn.region || ''} ${cn.areaWanted || ''} ${cn.businessType || ''} ${cn.budget || ''}`.replace(/\s+/g, ' ').trim();
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('matcher');
        if (typeof window.runNaturalPropertyMatcher === 'function') window.runNaturalPropertyMatcher(q);
    };

    function saveFieldVoiceHistory(transcript, result) {
        try {
            const list = JSON.parse(localStorage.getItem(STORAGE_KEY_FIELD_HIST) || '[]');
            list.unshift({
                id: Date.now(),
                date: new Date().toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
                title: (result && result.propertyDraft && result.propertyDraft.title) || transcript.slice(0, 24),
                transcript,
                result
            });
            localStorage.setItem(STORAGE_KEY_FIELD_HIST, JSON.stringify(list.slice(0, 12)));
        } catch (_) {}
    }

    function renderFieldVoiceHistory() {
        const el = document.getElementById('fv-history');
        if (!el) return;
        let list = [];
        try { list = JSON.parse(localStorage.getItem(STORAGE_KEY_FIELD_HIST) || '[]'); } catch (_) {}
        if (!list.length) {
            el.innerHTML = `<span class="text-[11px] text-slate-400">저장된 현장 음성 메모가 아직 없습니다.</span>`;
            return;
        }
        el.innerHTML = list.map((it, idx) => `
            <button type="button" onclick="window._fvLoadHistoryItem(${idx})" class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-[#003891] border border-slate-200 text-[11px] font-bold cursor-pointer">
                🕒 ${esc(it.date)} · ${esc(String(it.title || '').slice(0, 22))}
            </button>
        `).join('');
    }

    window._fvLoadHistoryItem = function (idx) {
        try {
            const list = JSON.parse(localStorage.getItem(STORAGE_KEY_FIELD_HIST) || '[]');
            const it = list[idx];
            if (!it) return;
            const ta = document.getElementById('fv-transcript');
            if (ta) ta.value = it.transcript || '';
            if (it.result) {
                _fvLastResult = it.result;
                renderFieldVoiceOutput(it.result, '저장된 현장 기록 불러옴');
            }
        } catch (_) {}
    };

    window._fvClearHistory = function () {
        try { localStorage.removeItem(STORAGE_KEY_FIELD_HIST); } catch (_) {}
        renderFieldVoiceHistory();
        toast('현장 음성 메모 기록을 비웠습니다.');
    };

    // -------------------------------------------------------------------------
    // PUBLIC MOUNT EXPORTS (hooked from broker-suite.js switchBrokerSuiteSubTab)
    // -------------------------------------------------------------------------
    window.mountRealTradeTool = mountRealTradeTool;
    window.mountCommercialAreaTool = mountCommercialAreaTool;
    window.mountFormsPackTool = mountFormsPackTool;
    window.mountBlog30Tool = mountBlog30Tool;
    window.mountFieldVoiceTool = mountFieldVoiceTool;
})();
