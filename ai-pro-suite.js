/* ============================================================================
 * 최가네부동산 실무 자동화 5종 패키지 (ai-pro-suite.js)
 * 1) 국토부 실거래가 통합 브리핑 (상업·토지·공장 + 주거용 12종 · 최대 500건 더보기 · 전국 5자리 코드 목록)
 * 2) 반경 300m~1km 상권 · 공백(저포화) 업종 분석기 (소상공인 API 연동 · 브리핑 ON/OFF 연동)
 * 3) 비주거용·주거용 중개 실무 양식 4종 원클릭 생성팩 (환각 방지 + A4 인쇄)
 * 4) 지역 키워드 30일 블로그 스튜디오 (스마트에디터 ONE 리치복사 + PNG 요약카드 · 자연스러운 현장 말투)
 * 5) 현장 임장·상담 음성 → 매물·고객·브리핑·카톡 4종 동시 정리기
 * + 공공데이터 API 인증키 만료일 알림 (기본 2028-12-07 · 만료 60일 전 연장신청 알림)
 * ============================================================================ */
(function () {
    'use strict';

    const STORAGE_KEY_API = 'choi_data_go_kr_key';
    const STORAGE_KEY_API_EXPIRY = 'choi_data_go_kr_expiry';
    const DEFAULT_API_EXPIRY = '2028-12-07';
    const STORAGE_KEY_BLOG30 = 'choi_blog30_calendar_v2';
    const STORAGE_KEY_FIELD_HIST = 'choi_field_voice_history_v1';

    // -------------------------------------------------------------------------
    // NATIONWIDE 5-DIGIT LAWD_CD DIRECTORY (17 시·도 전체 주요 시·군·구)
    // -------------------------------------------------------------------------
    const KOREA_LAWD_DIRECTORY = {
        '대구': [
            ['27260', '대구 수성구'], ['27110', '대구 중구'], ['27140', '대구 동구'],
            ['27290', '대구 달서구'], ['27230', '대구 북구'], ['27200', '대구 남구'],
            ['27170', '대구 서구'], ['27710', '대구 달성군'], ['27720', '대구 군위군']
        ],
        '경북': [
            ['47290', '경북 경산시'], ['47111', '경북 포항시 남구'], ['47113', '경북 포항시 북구'],
            ['47130', '경북 경주시'], ['47150', '경북 김천시'], ['47170', '경북 안동시'],
            ['47190', '경북 구미시'], ['47210', '경북 영주시'], ['47230', '경북 영천시'],
            ['47250', '경북 상주시'], ['47280', '경북 문경시'], ['47730', '경북 의성군'],
            ['47750', '경북 청송군'], ['47760', '경북 영양군'], ['47770', '경북 영덕군'],
            ['47820', '경북 청도군'], ['47830', '경북 고령군'], ['47840', '경북 성주군'],
            ['47850', '경북 칠곡군'], ['47900', '경북 예천군'], ['47920', '경북 봉화군'],
            ['47930', '경북 울진군'], ['47940', '경북 울릉군']
        ],
        '서울': [
            ['11680', '서울 강남구'], ['11650', '서울 서초구'], ['11710', '서울 송파구'],
            ['11170', '서울 용산구'], ['11200', '서울 성동구'], ['11440', '서울 마포구'],
            ['11560', '서울 영등포구'], ['11110', '서울 종로구'], ['11140', '서울 중구'],
            ['11215', '서울 광진구'], ['11230', '서울 동대문구'], ['11260', '서울 중랑구'],
            ['11290', '서울 성북구'], ['11305', '서울 강북구'], ['11320', '서울 도봉구'],
            ['11350', '서울 노원구'], ['11380', '서울 은평구'], ['11410', '서울 서대문구'],
            ['11470', '서울 양천구'], ['11500', '서울 강서구'], ['11530', '서울 구로구'],
            ['11545', '서울 금천구'], ['11590', '서울 동작구'], ['11620', '서울 관악구'],
            ['11740', '서울 강동구']
        ],
        '부산': [
            ['26350', '부산 해운대구'], ['26500', '부산 수영구'], ['26290', '부산 남구'],
            ['26260', '부산 동래구'], ['26230', '부산 부산진구'], ['26470', '부산 연제구'],
            ['26110', '부산 중구'], ['26140', '부산 서구'], ['26170', '부산 동구'],
            ['26200', '부산 영도구'], ['26320', '부산 북구'], ['26380', '부산 사하구'],
            ['26410', '부산 금정구'], ['26440', '부산 강서구'], ['26530', '부산 사상구'],
            ['26710', '부산 기장군']
        ],
        '경기': [
            ['41135', '경기 성남시 분당구'], ['41131', '경기 성남시 수정구'], ['41133', '경기 성남시 중원구'],
            ['41117', '경기 수원시 영통구'], ['41111', '경기 수원시 장안구'], ['41113', '경기 수원시 권선구'], ['41115', '경기 수원시 팔달구'],
            ['41465', '경기 용인시 수지구'], ['41463', '경기 용인시 기흥구'], ['41461', '경기 용인시 처인구'],
            ['41210', '경기 광명시'], ['41290', '경기 과천시'], ['41450', '경기 하남시'],
            ['41590', '경기 화성시'], ['41220', '경기 평택시'], ['41173', '경기 안양시 동안구'],
            ['41171', '경기 안양시 만안구'], ['41190', '경기 부천시'], ['41285', '경기 고양시 일산동구'],
            ['41287', '경기 고양시 일산서구'], ['41281', '경기 고양시 덕양구'], ['41360', '경기 남양주시'],
            ['41310', '경기 구리시'], ['41570', '경기 김포시'], ['41480', '경기 파주시'],
            ['41150', '경기 의정부시'], ['41390', '경기 시흥시'], ['41271', '경기 안산시 상록구'],
            ['41273', '경기 안산시 단원구'], ['41410', '경기 군포시'], ['41430', '경기 의왕시'],
            ['41370', '경기 오산시'], ['41610', '경기 광주시'], ['41500', '경기 이천시'],
            ['41550', '경기 안성시'], ['41630', '경기 양주시'], ['41650', '경기 포천시'],
            ['41670', '경기 여주시'], ['41830', '경기 양평군'], ['41820', '경기 가평군']
        ],
        '인천': [
            ['28185', '인천 연수구'], ['28260', '인천 서구'], ['28200', '인천 남동구'],
            ['28237', '인천 부평구'], ['28245', '인천 계양구'], ['28177', '인천 미추홀구'],
            ['28110', '인천 중구'], ['28140', '인천 동구'], ['28710', '인천 강화군'], ['28720', '인천 옹진군']
        ],
        '경남': [
            ['48121', '경남 창원시 의창구'], ['48123', '경남 창원시 성산구'], ['48125', '경남 창원시 마산합포구'],
            ['48127', '경남 창원시 마산회원구'], ['48129', '경남 창원시 진해구'], ['48250', '경남 김해시'],
            ['48330', '경남 양산시'], ['48170', '경남 진주시'], ['48310', '경남 거제시'],
            ['48220', '경남 통영시'], ['48240', '경남 사천시'], ['48270', '경남 밀양시'],
            ['48720', '경남 의령군'], ['48730', '경남 함안군'], ['48740', '경남 창녕군'],
            ['48820', '경남 고성군'], ['48840', '경남 남해군'], ['48850', '경남 하동군'],
            ['48860', '경남 산청군'], ['48870', '경남 함양군'], ['48880', '경남 거창군'], ['48890', '경남 합천군']
        ],
        '울산': [
            ['31140', '울산 남구'], ['31110', '울산 중구'], ['31170', '울산 동구'],
            ['31200', '울산 북구'], ['31710', '울산 울주군']
        ],
        '대전·세종': [
            ['30170', '대전 서구'], ['30200', '대전 유성구'], ['30140', '대전 중구'],
            ['30110', '대전 동구'], ['30230', '대전 대덕구'], ['36110', '세종특별자치시']
        ],
        '광주': [
            ['29140', '광주 서구'], ['29155', '광주 남구'], ['29170', '광주 북구'],
            ['29200', '광주 광산구'], ['29110', '광주 동구']
        ],
        '충북·충남': [
            ['43111', '충북 청주시 상당구'], ['43112', '충북 청주시 서원구'], ['43113', '충북 청주시 흥덕구'], ['43114', '충북 청주시 청원구'],
            ['43130', '충북 충주시'], ['43150', '충북 제천시'], ['43750', '충북 진천군'], ['43770', '충북 음성군'],
            ['44131', '충남 천안시 동남구'], ['44133', '충남 천안시 서북구'], ['44200', '충남 아산시'],
            ['44210', '충남 서산시'], ['44270', '충남 당진시'], ['44150', '충남 공주시'],
            ['44180', '충남 보령시'], ['44230', '충남 논산시'], ['44250', '충남 계룡시'], ['44800', '충남 홍성군']
        ],
        '전북·전남': [
            ['52111', '전북 전주시 완산구'], ['52113', '전북 전주시 덕진구'], ['52130', '전북 군산시'],
            ['52140', '전북 익산시'], ['52180', '전북 정읍시'], ['52190', '전북 남원시'], ['52210', '전북 김제시'],
            ['46110', '전남 목포시'], ['46130', '전남 여수시'], ['46150', '전남 순천시'],
            ['46170', '전남 나주시'], ['46230', '전남 광양시'], ['46840', '전남 무안군']
        ],
        '강원·제주': [
            ['51110', '강원 춘천시'], ['51130', '강원 원주시'], ['51150', '강원 강릉시'],
            ['51210', '강원 속초시'], ['51170', '강원 동해시'], ['51230', '강원 삼척시'],
            ['50110', '제주 제주시'], ['50130', '제주 서귀포시']
        ]
    };

    const ALL_LAWD_FLAT = Object.entries(KOREA_LAWD_DIRECTORY).flatMap(([sido, list]) =>
        list.map(([code, name]) => ({ sido, code, name }))
    );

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
                .then(() => toast(msg || '복사되었습니다.'))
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
            toast(msg || '복사되었습니다.');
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
                toast(msg || '스마트에디터 ONE 서식 그대로 복사되었습니다. 글쓰기 창에서 Ctrl+V 해주세요.');
                return;
            }
        } catch (_) {}
        copyText(plain, msg || '텍스트 형식으로 복사되었습니다.');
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

    function getApiExpiryDate() {
        try {
            const saved = (localStorage.getItem(STORAGE_KEY_API_EXPIRY) || '').trim();
            return /^\d{4}-\d{2}-\d{2}$/.test(saved) ? saved : DEFAULT_API_EXPIRY;
        } catch (_) {
            return DEFAULT_API_EXPIRY;
        }
    }

    function setApiExpiryDate(dateStr) {
        try {
            if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
                localStorage.setItem(STORAGE_KEY_API_EXPIRY, dateStr);
            }
        } catch (_) {}
    }

    function getApiExpiryInfo() {
        const expStr = getApiExpiryDate();
        const [y, m, d] = expStr.split('-').map(Number);
        const expTime = new Date(y, m - 1, d, 23, 59, 59).getTime();
        const now = Date.now();
        const daysLeft = Math.ceil((expTime - now) / (1000 * 3600 * 24));
        return {
            dateStr: expStr,
            daysLeft,
            isExpired: daysLeft <= 0,
            isExpiringSoon: daysLeft > 0 && daysLeft <= 60
        };
    }

    // Dashboard-wide reminder banner (activates automatically 60 days before 2028-12-07)
    function mountGlobalExpiryReminderIfNeeded() {
        const info = getApiExpiryInfo();
        if (!info.isExpired && !info.isExpiringSoon) return;
        const dash = document.getElementById('dashboard-view');
        if (!dash || document.getElementById('choi-api-expiry-global-alert')) return;
        const bar = document.createElement('div');
        bar.id = 'choi-api-expiry-global-alert';
        bar.className = `mb-4 p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${info.isExpired ? 'bg-rose-50 border-rose-400 text-rose-900' : 'bg-amber-50 border-amber-400 text-amber-950'}`;
        bar.innerHTML = `
            <div class="text-sm sm:text-base font-extrabold leading-relaxed">
                ${info.isExpired
                    ? `🚨 공공데이터포털 API 인증키 활용기간(${info.dateStr})이 만료되었습니다. 지금 바로 연장신청을 해주세요!`
                    : `⏰ 공공데이터포털 API 인증키 만료(${info.dateStr})까지 <b>${info.daysLeft}일</b> 남았습니다! 만료 전에 연장신청을 해두세요.`}
            </div>
            <a href="https://www.data.go.kr/iim/api/selectAPIAcountView.do" target="_blank" rel="noopener noreferrer" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm shrink-0 text-center">
                🔄 공공데이터포털 연장신청 바로가기 →
            </a>
        `;
        dash.prepend(bar);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', mountGlobalExpiryReminderIfNeeded);
    } else {
        setTimeout(mountGlobalExpiryReminderIfNeeded, 300);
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
        const mDir = text.match(/((?:남동향|남서향|북동향|북서향|남향|동향|서향|북향)(?:\s*\([^)]{2,30}\))?)/);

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
        let hasCoords = false;
        if (Array.isArray(p.coordinates) && p.coordinates.length >= 2 && Number(p.coordinates[0]) && Number(p.coordinates[1])) {
            lat = Number(p.coordinates[0]);
            lng = Number(p.coordinates[1]);
            hasCoords = true;
        } else if (Number(p.lat) && Number(p.lng)) {
            lat = Number(p.lat);
            lng = Number(p.lng);
            hasCoords = true;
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
            hasCoords,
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
        const exp = getApiExpiryInfo();
        const statusBadge = saved
            ? `<span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-black">✅ 브라우저 인증키 연결됨 (실시간)</span>`
            : (_serverDataGoKrConfigured
                ? `<span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs sm:text-sm font-black">✅ Vercel 서버 인증키 연결됨 (PC·폰 자동 실시간)</span>`
                : `<span class="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs sm:text-sm font-black">🧪 체험 모드 · 인증키 설정 시 실시간 전환</span>`);

        const expBadgeCls = exp.isExpired
            ? 'bg-rose-100 text-rose-900 border-rose-300'
            : (exp.isExpiringSoon ? 'bg-amber-100 text-amber-950 border-amber-300' : 'bg-white text-slate-700 border-slate-300');
        const expBadgeText = exp.isExpired
            ? `🚨 키 만료됨 (${exp.dateStr}) — 지금 연장신청 필요`
            : (exp.isExpiringSoon
                ? `⏰ 연장신청 알림: ${exp.dateStr} 만료 (D-${exp.daysLeft})`
                : `📅 인증키 만료일: ${exp.dateStr} (D-${exp.daysLeft} · 만료 60일 전 자동알림)`);

        return `
            <div class="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/90 dark:bg-slate-800/60 p-3.5 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="text-sm sm:text-base font-black text-[#0B2545] dark:text-white">🔑 공공데이터포털(data.go.kr) API 키</span>
                        ${statusBadge}
                        <span class="px-2.5 py-1 rounded-full border text-xs sm:text-sm font-extrabold ${expBadgeCls}">${expBadgeText}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        ${(exp.isExpired || exp.isExpiringSoon) ? `<a href="https://www.data.go.kr/iim/api/selectAPIAcountView.do" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-black">🔄 연장신청 바로가기</a>` : ''}
                        <button type="button" onclick="window._aiProToggleKeyPanel('${prefix}')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs sm:text-sm font-extrabold text-slate-800 cursor-pointer">
                            ⚙️ 인증키 · 만료일 설정
                        </button>
                    </div>
                </div>
                <div id="${prefix}-key-panel" class="hidden pt-3 border-t border-slate-200 space-y-2.5">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input type="text" id="${prefix}-key-input" value="${esc(saved)}" placeholder="data.go.kr 일반 인증키 (Encoding / Decoding 자동 인식)" class="sm:col-span-6 rounded-lg border-slate-300 bg-white text-sm font-mono p-2.5" />
                        <div class="sm:col-span-3 flex items-center gap-1.5 min-w-0">
                            <span class="text-xs font-extrabold text-slate-600 shrink-0">만료일:</span>
                            <input type="date" id="${prefix}-expiry-input" value="${esc(exp.dateStr)}" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-sm font-bold p-2" />
                        </div>
                        <button type="button" onclick="window._aiProSaveKey('${prefix}')" class="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">💾 저장·조회</button>
                        <button type="button" onclick="window._aiProClearKey('${prefix}')" class="sm:col-span-1 px-2.5 py-2.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-sm cursor-pointer">비움</button>
                    </div>
                    <div class="text-xs sm:text-sm text-slate-700 leading-relaxed bg-white p-3 rounded-lg border border-slate-200">
                        <b>안내:</b> 만료일(<b>${esc(exp.dateStr)}</b>) 60일 전부터 관리자 화면 맨 위에 <b>연장신청 알림</b>이 자동으로 뜹니다.
                        <a href="https://www.data.go.kr/iim/api/selectAPIAcountView.do" target="_blank" class="text-[#003891] underline font-bold ml-1">공공데이터포털 마이페이지 열기 ↗</a>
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
        const expInp = document.getElementById(`${prefix}-expiry-input`);
        const val = inp ? inp.value.trim() : '';
        setSavedDataGoKrKey(val);
        if (expInp && expInp.value) setApiExpiryDate(expInp.value);
        ['rt', 'ca'].forEach(p => {
            const other = document.getElementById(`${p}-key-input`);
            if (other) other.value = val;
            const otherExp = document.getElementById(`${p}-expiry-input`);
            if (otherExp && expInp && expInp.value) otherExp.value = expInp.value;
        });
        toast(val ? '✅ 인증키와 만료일이 저장되었습니다. 실시간 데이터를 불러옵니다.' : '만료일이 저장되었습니다.');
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
        toast('브라우저에 저장된 인증키를 비웠습니다.');
        if (typeof window._aiProRefreshKeyBanners === 'function') window._aiProRefreshKeyBanners();
    };
    window._aiProRefreshKeyBanners = function () {
        const rtSlot = document.getElementById('rt-key-banner-slot');
        if (rtSlot) rtSlot.innerHTML = renderApiKeyBannerHtml('rt');
        const caSlot = document.getElementById('ca-key-banner-slot');
        if (caSlot) caSlot.innerHTML = renderApiKeyBannerHtml('ca');
    };

    // -------------------------------------------------------------------------
    // NATIONWIDE 5-DIGIT CODE MODAL
    // -------------------------------------------------------------------------
    let _lawdModalSido = '대구';

    function ensureLawdModalExists() {
        if (document.getElementById('choi-lawd-modal')) return;
        const modal = document.createElement('div');
        modal.id = 'choi-lawd-modal';
        modal.className = 'fixed inset-0 bg-black/60 backdrop-blur-xs z-[9999] hidden flex items-center justify-center p-3 sm:p-5';
        modal.onclick = (e) => { if (e.target === modal) window._rtCloseLawdModal(); };
        modal.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-2xl max-w-4xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
                <div class="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#0B2545] text-white">
                    <div>
                        <h4 class="text-lg sm:text-xl font-black">🗺️ 전국 시·군·구 5자리 법정동코드 목록</h4>
                        <p class="text-xs sm:text-sm text-blue-100 mt-0.5">원하는 지역을 검색하거나 클릭하면 5자리 코드가 바로 입력되어 실거래가가 조회됩니다.</p>
                    </div>
                    <button type="button" onclick="window._rtCloseLawdModal()" class="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-black text-base cursor-pointer">✕ 닫기</button>
                </div>
                <div class="p-4 space-y-3 border-b border-slate-200 bg-slate-50">
                    <input type="text" id="lawd-search-input" oninput="window._rtRenderLawdList()" placeholder="지역명 또는 코드 검색 (예: 강남, 포항, 구미, 해운대, 분당, 27260)" class="w-full rounded-xl border-slate-300 bg-white text-sm sm:text-base font-bold p-3" />
                    <div id="lawd-sido-tabs" class="flex flex-wrap gap-1.5"></div>
                </div>
                <div id="lawd-list-grid" class="p-4 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5 flex-1"></div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    window._rtOpenLawdModal = function () {
        ensureLawdModalExists();
        const modal = document.getElementById('choi-lawd-modal');
        if (modal) modal.classList.remove('hidden');
        const inp = document.getElementById('lawd-search-input');
        if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 60); }
        window._rtRenderLawdList();
    };

    window._rtCloseLawdModal = function () {
        const modal = document.getElementById('choi-lawd-modal');
        if (modal) modal.classList.add('hidden');
    };

    window._rtSelectLawdSido = function (sido) {
        _lawdModalSido = sido;
        const inp = document.getElementById('lawd-search-input');
        if (inp) inp.value = '';
        window._rtRenderLawdList();
    };

    window._rtRenderLawdList = function () {
        const tabsEl = document.getElementById('lawd-sido-tabs');
        const gridEl = document.getElementById('lawd-list-grid');
        if (!tabsEl || !gridEl) return;

        const q = ((document.getElementById('lawd-search-input') || {}).value || '').trim().toLowerCase();
        const sidos = Object.keys(KOREA_LAWD_DIRECTORY);
        tabsEl.innerHTML = sidos.map(s => {
            const active = !q && s === _lawdModalSido;
            return `<button type="button" onclick="window._rtSelectLawdSido('${esc(s)}')" class="px-3 py-1.5 rounded-lg text-sm font-extrabold cursor-pointer transition border ${active ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50'}">${esc(s)}</button>`;
        }).join('');

        const filtered = q
            ? ALL_LAWD_FLAT.filter(it => it.name.toLowerCase().includes(q) || it.code.includes(q) || it.sido.toLowerCase().includes(q))
            : (KOREA_LAWD_DIRECTORY[_lawdModalSido] || []).map(([code, name]) => ({ sido: _lawdModalSido, code, name }));

        if (!filtered.length) {
            gridEl.innerHTML = `<div class="col-span-full text-center py-8 text-sm font-bold text-slate-400">검색된 지역이 없습니다. 시/군/구 이름으로 다시 입력해 보세요.</div>`;
            return;
        }

        gridEl.innerHTML = filtered.map(it => `
            <button type="button" onclick="window._rtPickLawdCode('${esc(it.code)}', '${esc(it.name)}')" class="p-3 rounded-xl border border-slate-200 hover:border-[#003891] hover:bg-blue-50 text-left cursor-pointer transition bg-white">
                <div class="text-sm sm:text-[15px] font-black text-[#0B2545]">${esc(it.name)}</div>
                <div class="text-xs sm:text-sm font-mono font-extrabold text-[#003891] mt-0.5">코드: ${esc(it.code)}</div>
            </button>
        `).join('');
    };

    window._rtPickLawdCode = function (code, name) {
        const regSel = document.getElementById('rt-region');
        const customWrap = document.getElementById('rt-custom-code-wrap');
        const customInp = document.getElementById('rt-custom-code');
        const customNameEl = document.getElementById('rt-custom-region-name');

        const presetOption = regSel && Array.from(regSel.options).find(o => o.value === code);
        if (presetOption) {
            regSel.value = code;
            if (customWrap) customWrap.classList.add('hidden');
            if (customNameEl) customNameEl.value = '';
        } else {
            if (regSel) regSel.value = 'custom';
            if (customWrap) customWrap.classList.remove('hidden');
            if (customInp) customInp.value = code;
            if (customNameEl) customNameEl.value = name;
        }
        window._rtCloseLawdModal();
        toast(`📍 [${name} (${code})] 지역이 선택되었습니다.`);
        window._rtFetchAndRender();
    };

    // =========================================================================
    // FEATURE 1: 국토부 실거래가 통합 브리핑 (12종 · 최대 500건 더보기)
    // =========================================================================
    const RT_CATEGORIES = [
        { id: 'commercial_sale', group: '상업·토지·공장', label: '🏢 상업·업무용 매매' },
        { id: 'land_sale', group: '상업·토지·공장', label: '🌾 토지 매매' },
        { id: 'factory_sale', group: '상업·토지·공장', label: '🏭 공장·창고 매매' },
        { id: 'apt_sale', group: '주거 매매', label: '🏠 아파트 매매' },
        { id: 'apt_sale_dev', group: '주거 매매', label: '🔍 아파트 매매 상세' },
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
        { code: 'custom', label: '🗺️ 전국 5자리 코드 직접입력' }
    ];

    let _rtState = {
        category: 'commercial_sale',
        lastResponse: null,
        visibleCount: 60
    };

    function mountRealTradeTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        const catButtonsHtml = RT_CATEGORIES.map(c => {
            const isActive = c.id === _rtState.category;
            const grpTag = c.group === '상업·토지·공장' ? 'border-indigo-300' : (c.group === '주거 매매' ? 'border-emerald-300' : 'border-amber-300');
            return `<button type="button" data-rt-cat="${c.id}" onclick="window._rtSelectCategory('${c.id}')" class="px-3.5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition border ${isActive ? 'bg-[#0B2545] text-white border-[#0B2545] shadow-xs' : `bg-white text-slate-800 ${grpTag} hover:bg-slate-50`}">${c.label}</button>`;
        }).join('');

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="border-b border-slate-200 pb-3.5">
                    <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                        <span>📊 국토부 실거래가 통합 브리핑 (상업·토지·공장 + 주거용 12종)</span>
                    </h3>
                    <p class="text-sm text-slate-600 mt-1">상업·업무용·토지·공장창고부터 아파트(일반/상세)·오피스텔·연립·단독 매매·전월세까지 최대 500건 조회하고 손님 브리핑에 넣거나 뺄 수 있습니다.</p>
                </div>

                <div id="rt-key-banner-slot">${renderApiKeyBannerHtml('rt')}</div>

                <!-- 1-line Natural Query Bar -->
                <div class="bg-blue-50/70 border border-blue-200 rounded-2xl p-4 space-y-3">
                    <div class="text-sm font-black text-[#003891]">💬 한 줄로 바로 검색 (지역·유형·평형 자동 인식)</div>
                    <div class="flex flex-col sm:flex-row gap-2">
                        <input type="text" id="rt-nl-input" onkeydown="if(event.key==='Enter'){event.preventDefault();window._rtRunNaturalQuery();}" placeholder="예: 수성구 범어동 상업업무용 3개월 / 황금동 아파트 상세 30평대 / 달성군 공장 창고 / 경산 토지 매매" class="flex-1 min-w-0 rounded-xl border-blue-200 bg-white text-sm sm:text-base font-bold p-3" />
                        <button type="button" onclick="if(typeof toggleKoreanVoiceInput==='function'){toggleKoreanVoiceInput('rt-nl-input', this, {replace:true, onDone:(t)=>{if(t) window._rtRunNaturalQuery(t);}});}" class="px-4 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-black text-sm cursor-pointer shrink-0">🎤 말로 조회</button>
                        <button type="button" onclick="window._rtRunNaturalQuery()" class="px-5 py-3 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm sm:text-base cursor-pointer shrink-0">🚀 바로 조회</button>
                    </div>
                    <div class="flex flex-wrap gap-2 text-xs sm:text-sm">
                        <button type="button" onclick="window._rtRunNaturalQuery('수성구 범어동 최근 3개월 상업업무용 매매')" class="px-3 py-1.5 rounded-full bg-white hover:bg-blue-100 text-slate-800 border border-blue-200 font-bold cursor-pointer">🏢 수성구 상업·업무용</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('수성구 아파트 상세 30평대 3개월')" class="px-3 py-1.5 rounded-full bg-white hover:bg-emerald-100 text-slate-800 border border-emerald-200 font-bold cursor-pointer">🔍 수성구 아파트 상세</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('달성군 공장 창고 매매 6개월')" class="px-3 py-1.5 rounded-full bg-white hover:bg-indigo-100 text-slate-800 border border-indigo-200 font-bold cursor-pointer">🏭 달성군 공장·창고</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('경산 토지 매매 6개월')" class="px-3 py-1.5 rounded-full bg-white hover:bg-indigo-100 text-slate-800 border border-indigo-200 font-bold cursor-pointer">🌾 경산 토지 매매</button>
                        <button type="button" onclick="window._rtRunNaturalQuery('동구 신천동 오피스텔 전월세')" class="px-3 py-1.5 rounded-full bg-white hover:bg-amber-100 text-slate-800 border border-amber-200 font-bold cursor-pointer">🏙️ 동구 오피스텔 전월세</button>
                    </div>
                </div>

                <!-- 12 Property Category Chips -->
                <div class="space-y-2">
                    <div class="text-sm font-black text-slate-800">1) 부동산 유형 선택 <span class="text-xs sm:text-sm font-semibold text-slate-500">(총 12종 · 상업·토지·공장 + 주거용 전체)</span></div>
                    <div id="rt-cat-chips" class="flex flex-wrap gap-2">${catButtonsHtml}</div>
                </div>

                <!-- Filter Bar -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <div class="sm:col-span-4">
                        <div class="flex items-center justify-between mb-1">
                            <label class="text-xs sm:text-sm font-extrabold text-slate-700">지역 (대구·경산·전국)</label>
                            <button type="button" onclick="window._rtOpenLawdModal()" class="text-xs sm:text-sm font-black text-[#003891] hover:underline cursor-pointer">🗺️ 전국 5자리 코드 목록 보기</button>
                        </div>
                        <select id="rt-region" onchange="document.getElementById('rt-custom-code-wrap').classList.toggle('hidden', this.value!=='custom')" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                            ${RT_REGIONS.map(r => `<option value="${r.code}">${r.label}</option>`).join('')}
                        </select>
                        <div id="rt-custom-code-wrap" class="hidden mt-2 flex gap-1.5">
                            <input type="text" id="rt-custom-code" maxlength="5" placeholder="5자리 코드 (예: 11680)" class="flex-1 min-w-0 rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                            <input type="hidden" id="rt-custom-region-name" value="" />
                            <button type="button" onclick="window._rtOpenLawdModal()" class="px-3 py-2 rounded-xl bg-blue-100 text-[#003891] text-sm font-black cursor-pointer shrink-0">찾기</button>
                        </div>
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">조회 기간</label>
                        <select id="rt-months" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                            <option value="1">최근 1개월</option>
                            <option value="3" selected>최근 3개월</option>
                            <option value="6">최근 6개월</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">법정동 필터</label>
                        <input type="text" id="rt-dong" onkeydown="if(event.key==='Enter'){event.preventDefault();window._rtFetchAndRender();}" placeholder="예: 범어동, 만촌동" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">평형대</label>
                        <select id="rt-pyeong-band" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                            <option value="">전체 평형</option>
                            <option value="0-15">15평 미만</option>
                            <option value="15-25">15~25평대</option>
                            <option value="25-35">25~35평대</option>
                            <option value="35-55">35~55평대</option>
                            <option value="55-9999">55평 이상</option>
                        </select>
                    </div>

                    <div class="sm:col-span-8">
                        <label class="block text-xs sm:text-sm font-black text-[#003891] mb-1">🏢 단지명 · 건물명 검색 <span class="font-semibold text-slate-500">(아파트명 · 오피스텔명 · 연립·다세대명 · 용도)</span></label>
                        <div class="flex gap-1.5">
                            <input type="text" id="rt-keyword" onkeydown="if(event.key==='Enter'){event.preventDefault();window._rtFetchAndRender();}" placeholder="예: 수성범어W, 힐스테이트, 클래시아, 빌라명 (띄어쓰기 무관)" class="flex-1 min-w-0 rounded-xl border-blue-200 bg-white text-sm font-bold p-2.5" />
                            <button type="button" onclick="window._rtClearKeyword()" class="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 text-xs sm:text-sm font-extrabold cursor-pointer shrink-0">초기화</button>
                        </div>
                    </div>
                    <div class="sm:col-span-4 flex items-end">
                        <button type="button" id="rt-run-btn" onclick="window._rtFetchAndRender()" class="w-full py-2.5 px-4 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-sm sm:text-base cursor-pointer transition shadow-xs">📊 실거래 조회</button>
                    </div>
                </div>

                <!-- Optional My Listing Price Comparison Bar -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end bg-emerald-50/70 border border-emerald-200 rounded-2xl p-4">
                    <div class="sm:col-span-5">
                        <label class="block text-xs sm:text-sm font-black text-emerald-900 mb-1">⚖️ 내 매물과 실거래 평당가 비교 (선택)</label>
                        <select id="rt-compare-post" onchange="window._rtPickComparePost(this.value)" class="w-full rounded-xl border-emerald-300 bg-white text-sm font-bold p-2.5">
                            <option value="">-- 등록 매물 선택 또는 우측 직접 입력 --</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs sm:text-sm font-bold text-slate-700 mb-1">매매가/전세가 (만원)</label>
                        <input type="number" id="rt-my-price" placeholder="예: 85000 (8.5억)" oninput="window._rtRenderComparison()" class="w-full rounded-xl border-emerald-300 bg-white text-sm font-bold p-2.5" />
                    </div>
                    <div class="sm:col-span-2">
                        <label class="block text-xs sm:text-sm font-bold text-slate-700 mb-1">전용 평수 (평)</label>
                        <input type="number" step="0.1" id="rt-my-pyeong" placeholder="예: 32" oninput="window._rtRenderComparison()" class="w-full rounded-xl border-emerald-300 bg-white text-sm font-bold p-2.5" />
                    </div>
                    <div class="sm:col-span-2">
                        <div id="rt-compare-badge" class="text-xs sm:text-sm font-black text-emerald-800 bg-white border border-emerald-300 rounded-xl px-2.5 py-2.5 text-center">비교 대기</div>
                    </div>
                </div>

                <div id="rt-results" class="space-y-4"></div>
            </div>
        `;

        populateRealTradeCompareSelect();
        window._rtFetchAndRender();
    }

    function getRealTradeKeywordPlaceholder(catId) {
        if (/^apt_/.test(catId)) return '아파트명 검색 (예: 수성범어W, 힐스테이트, 래미안, 자이)';
        if (/^offi_/.test(catId)) return '오피스텔명 검색 (예: 힐스테이트 만촌 엘퍼스트, 클래시아)';
        if (/^rh_/.test(catId)) return '연립·다세대(빌라)명 검색 (예: 성암, 파크빌, 스위트홈)';
        if (/^sh_/.test(catId)) return '단독·다가구·지번 일부 검색 (예: 다가구, 단독)';
        if (catId === 'land_sale') return '지목·용도지역 검색 (예: 대, 전, 답, 상업지역)';
        if (catId === 'factory_sale') return '공장·창고·용도지역 검색 (예: 공장, 창고, 공업지역)';
        return '건물용도·구분 검색 (예: 제2종근린생활, 업무, 집합, 일반상업)';
    }

    function getRealTradeFamily(catId) {
        if (/^apt_/.test(catId)) return 'apt';
        if (/^offi_/.test(catId)) return 'offi';
        if (/^rh_/.test(catId)) return 'rh';
        if (/^sh_/.test(catId)) return 'sh';
        return catId;
    }

    window._rtPickComplexName = function (name) {
        const kwEl = document.getElementById('rt-keyword');
        if (kwEl) kwEl.value = name || '';
        window._rtFetchAndRender();
    };

    window._rtClearKeyword = function () {
        const kwEl = document.getElementById('rt-keyword');
        if (kwEl) kwEl.value = '';
        window._rtFetchAndRender();
    };

    async function populateRealTradeCompareSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('rt-compare-post');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 등록 매물 선택 또는 우측 직접 입력 --</option>` + sorted.map(p => {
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
        const isRentCat = /_rent$/.test(_rtState.category || '');
        if (isRentCat && d.rent > 0) {
            if (priceEl) priceEl.value = '';
            if (pyEl) pyEl.value = d.exclusivePyeong || '';
            toast('⚠️ 선택하신 매물은 월세 매물입니다. 전세 보증금 중위값과 직접 비교하면 왜곡되므로, 전세 매물이거나 환산보증금을 직접 입력해 비교해 주세요.');
            window._rtRenderComparison();
            return;
        }
        if (priceEl) priceEl.value = isRentCat ? (d.deposit || '') : (d.salePrice || d.deposit || '');
        if (pyEl) pyEl.value = d.exclusivePyeong || '';
        window._rtRenderComparison();
    };

    window._rtSelectCategory = function (catId) {
        const prevFam = getRealTradeFamily(_rtState.category);
        const nextFam = getRealTradeFamily(catId);
        _rtState.category = catId;
        const kwEl = document.getElementById('rt-keyword');
        if (kwEl) {
            kwEl.placeholder = getRealTradeKeywordPlaceholder(catId);
            if (prevFam !== nextFam) kwEl.value = '';
        }
        document.querySelectorAll('[data-rt-cat]').forEach(btn => {
            const active = btn.getAttribute('data-rt-cat') === catId;
            btn.className = active
                ? 'px-3.5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition border bg-[#0B2545] text-white border-[#0B2545] shadow-xs'
                : 'px-3.5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition border bg-white text-slate-800 border-slate-300 hover:bg-slate-50';
        });
        window._rtFetchAndRender();
    };

    window._rtRunNaturalQuery = function (presetText) {
        const inp = document.getElementById('rt-nl-input');
        if (presetText && inp) inp.value = presetText;
        const q = String((inp && inp.value) || presetText || '').trim();
        if (!q) { window._rtFetchAndRender(); return; }

        const regMap = [
            [/수성구|범어|만촌|황금|두산|지산|범물|신매|시지|수성동/, '27260', '대구 수성구'],
            [/중구|동성로|반월당|삼덕|대봉|남산동/, '27110', '대구 중구'],
            [/동구|동대구|신천|신암|효목|율하|각산|봉무/, '27140', '대구 동구'],
            [/달서구|상인|월성|죽전|감삼|용산|이곡|진천/, '27290', '대구 달서구'],
            [/북구|침산|칠성|복현|칠곡|동천|구암/, '27230', '대구 북구'],
            [/남구|대명|봉덕|이천동/, '27200', '대구 남구'],
            [/서구|내당|평리|비산|중리/, '27170', '대구 서구'],
            [/달성군|다사|화원|유가|현풍|테크노폴리스/, '27710', '대구 달성군'],
            [/군위/, '27720', '대구 군위군'],
            [/경산|중방|정평|옥산|사동|임당|영남대|하양/, '47290', '경북 경산시']
        ];
        const regSel = document.getElementById('rt-region');
        let matchedReg = false;
        for (const [re, code] of regMap) {
            if (re.test(q)) {
                if (regSel) regSel.value = code;
                const cw = document.getElementById('rt-custom-code-wrap');
                if (cw) cw.classList.add('hidden');
                matchedReg = true;
                break;
            }
        }
        // Check nationwide directory if not Daegu
        if (!matchedReg) {
            const natHit = ALL_LAWD_FLAT.find(it => {
                const shortNm = it.name.split(' ').slice(-1)[0].replace(/(구|시|군)$/, '');
                return shortNm.length >= 2 && q.includes(shortNm);
            });
            if (natHit && regSel) {
                regSel.value = 'custom';
                const cw = document.getElementById('rt-custom-code-wrap');
                const ci = document.getElementById('rt-custom-code');
                const cn = document.getElementById('rt-custom-region-name');
                if (cw) cw.classList.remove('hidden');
                if (ci) ci.value = natHit.code;
                if (cn) cn.value = natHit.name;
            }
        }

        const NON_DONG_RE = /^(?:부동산|구동|자동|이동|변동|연동|활동|공동|동일|동시|동향|서면|정면|전면|이면|단면|측면|평면|방면|표면|입면|대면|국면|화면|도면|지면|수면|양면|후면|일면|반면)$/;
        const dongMatches = Array.from(q.matchAll(/(?:^|\s)([가-힣]{2,4}(?:동|읍|면))(?=\s|$|[0-9,·])/g)).map(m => m[1]).filter(d => !NON_DONG_RE.test(d));
        const dongEl = document.getElementById('rt-dong');
        if (dongEl) dongEl.value = dongMatches[0] || '';

        const isRent = /전세|월세|전월세|임대/.test(q);
        let cat = 'commercial_sale';
        if (/공장|창고|물류|지식산업/.test(q)) cat = 'factory_sale';
        else if (/토지|땅|임야|잡종지|농지|전답|나대지/.test(q)) cat = 'land_sale';
        else if (/아파트.*상세|상세.*아파트|등기일/.test(q)) cat = 'apt_sale_dev';
        else if (/아파트|단지|국평|84㎡|59㎡/.test(q)) cat = isRent ? 'apt_rent' : 'apt_sale';
        else if (/오피스텔|아파텔/.test(q)) cat = isRent ? 'offi_rent' : 'offi_sale';
        else if (/빌라|연립|다세대/.test(q)) cat = isRent ? 'rh_rent' : 'rh_sale';
        else if (/단독|다가구|상가주택|원룸건물/.test(q)) cat = isRent ? 'sh_rent' : 'sh_sale';
        else if (/상업|업무|상가|근생|빌딩|사무실|꼬마/.test(q)) cat = 'commercial_sale';

        _rtState.category = cat;
        const kwEl = document.getElementById('rt-keyword');
        if (kwEl) {
            kwEl.placeholder = getRealTradeKeywordPlaceholder(cat);
            kwEl.value = '';
        }
        document.querySelectorAll('[data-rt-cat]').forEach(btn => {
            const active = btn.getAttribute('data-rt-cat') === cat;
            btn.className = active
                ? 'px-3.5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition border bg-[#0B2545] text-white border-[#0B2545] shadow-xs'
                : 'px-3.5 py-2.5 rounded-xl text-sm font-extrabold cursor-pointer transition border bg-white text-slate-800 border-slate-300 hover:bg-slate-50';
        });

        const mSel = document.getElementById('rt-months');
        if (mSel) {
            if (/6개월|반년/.test(q)) mSel.value = '6';
            else if (/1개월|한달|이번달/.test(q)) mSel.value = '1';
            else mSel.value = '3';
        }

        const pySel = document.getElementById('rt-pyeong-band');
        if (pySel) {
            if (/10평|소형/.test(q)) pySel.value = '0-15';
            else if (/20평|59㎡|24평/.test(q)) pySel.value = '15-25';
            else if (/30평|84㎡|국평/.test(q)) pySel.value = '25-35';
            else if (/40평|50평/.test(q)) pySel.value = '35-55';
            else if (/60평|100평|대형/.test(q)) pySel.value = '55-9999';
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
        const matchedLawd = ALL_LAWD_FLAT.find(x => x.code === lawdCd);
        const regionName = regVal === 'custom'
            ? (((document.getElementById('rt-custom-region-name') || {}).value || (matchedLawd && matchedLawd.name) || ''))
            : (matchedLawd ? matchedLawd.name : '');

        const months = Number((document.getElementById('rt-months') || {}).value) || 3;
        const dong = ((document.getElementById('rt-dong') || {}).value || '').trim();
        const keyword = ((document.getElementById('rt-keyword') || {}).value || '').trim();
        const pyBand = ((document.getElementById('rt-pyeong-band') || {}).value || '').trim();
        let minPyeong = 0, maxPyeong = 0;
        if (pyBand.includes('-')) {
            const [lo, hi] = pyBand.split('-').map(Number);
            minPyeong = lo || 0;
            maxPyeong = hi || 0;
        }

        if (btn) { btn.disabled = true; btn.textContent = '조회 중...'; }
        resEl.innerHTML = `<div class="p-8 text-center text-sm sm:text-base font-bold text-slate-600 bg-slate-50 rounded-2xl border border-slate-200">⏳ 국토교통부 실거래가 자료를 불러오는 중입니다...</div>`;

        try {
            const data = await postAdminApi('real-trade', {
                category: _rtState.category,
                lawdCd,
                regionName,
                months,
                dong,
                keyword,
                minPyeong,
                maxPyeong,
                serviceKey: getSavedDataGoKrKey()
            });

            if (!data || !data.ok) {
                resEl.innerHTML = `
                    <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-bold leading-relaxed space-y-3">
                        <div>⚠️ ${esc((data && data.error) || '실거래가 조회 중 오류가 발생했습니다.')}</div>
                        <div class="flex flex-wrap gap-2">
                            <button type="button" onclick="window._rtFetchAndRender()" class="px-4 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">🔄 다시 조회</button>
                        </div>
                    </div>
                `;
                return;
            }
            _rtState.lastResponse = data;
            _rtState.visibleCount = 60;
            renderRealTradeResult(data);
        } catch (err) {
            resEl.innerHTML = `
                <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-bold leading-relaxed space-y-3">
                    <div>⚠️ 네트워크 오류: ${esc(err && err.message)}</div>
                    <button type="button" onclick="window._rtFetchAndRender()" class="px-4 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">🔄 다시 조회</button>
                </div>
            `;
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '📊 실거래 조회'; }
        }
    };

    function buildRealTradeBriefingText(data) {
        const st = data.stats || {};
        const dongTag = ((document.getElementById('rt-dong') || {}).value || '').trim();
        const kwTag = String(data.keyword || ((document.getElementById('rt-keyword') || {}).value || '')).trim();
        const areaStr = `${data.regionName}${dongTag ? ' ' + dongTag : ''}${kwTag ? ' [' + kwTag + ']' : ''}`;
        const ymRange = Array.isArray(data.months) && data.months.length
            ? `${data.months[data.months.length - 1]}~${data.months[0]}`
            : '최근';
        const isLive = data.mode === 'live' && !data.isDemo;
        const modeTag = isLive ? '국토교통부 실거래가 공개시스템 기준' : '⚠️ 체험 샘플 데이터 (고객 발송·브리핑 첨부 불가)';

        const lines = [
            `■ ${areaStr} ${data.categoryLabel} 실거래가 정리 (${modeTag})`,
            `조회기간: ${ymRange} / 총 ${st.count || 0}건`
        ];

        if (st.dealKind === 'sale') {
            lines.push(`• 중위 실거래가: ${fmtManwon(st.medianAmount)} (평균 ${fmtManwon(st.avgAmount)})`);
            lines.push(`• 평당가 중위값: ${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만원/평' : '-'} (평균 ${st.avgPerPyeong ? st.avgPerPyeong.toLocaleString() + '만원/평' : '-'})`);
            lines.push(`• 거래가 범위: ${fmtManwon(st.minAmount)} ~ ${fmtManwon(st.maxAmount)}`);
        } else {
            lines.push(`• 전세 ${st.jeonseCount || 0}건 / 월세 ${st.wolseCount || 0}건`);
            if (st.jeonseCount > 0) lines.push(`• 전세 보증금 중위값: ${fmtManwon(st.medianAmount)} (평균 ${fmtManwon(st.avgAmount)})`);
            if (st.wolseCount > 0) lines.push(`• 월세 중위 조건: 보증금 ${fmtManwon(st.medianDeposit)} / 월세 ${st.medianMonthlyRent}만원`);
        }

        const myPrice = Number((document.getElementById('rt-my-price') || {}).value) || 0;
        const myPy = Number((document.getElementById('rt-my-pyeong') || {}).value) || 0;
        if (myPrice > 0 && myPy > 0 && st.medianPerPyeong > 0) {
            const myPP = Math.round(myPrice / myPy);
            const diffPct = Math.round(((myPP - st.medianPerPyeong) / st.medianPerPyeong) * 1000) / 10;
            const verdict = diffPct <= -3
                ? `인근 평당 중위값보다 약 ${Math.abs(diffPct)}% 낮은 금액대입니다.`
                : (diffPct >= 3 ? `인근 평당 중위값보다 약 ${diffPct}% 높은 편이라 입지·컨디션과 가격 조율 여지를 함께 보시면 좋습니다.` : '인근 실거래 시세와 비슷한 수준입니다.');
            lines.push(`• 검토 매물 비교: 평당 ${myPP.toLocaleString()}만원 — ${verdict}`);
        }

        const top3 = (data.items || []).slice(0, 3);
        if (top3.length) {
            lines.push('', '▶ 최근 실거래 사례');
            top3.forEach((it, idx) => {
                const priceTxt = st.dealKind === 'sale'
                    ? `${fmtManwon(it.dealAmount)}${it.pricePerPyeong ? ` (평당 ${it.pricePerPyeong.toLocaleString()}만)` : ''}`
                    : (it.monthlyRent > 0 ? `보증금 ${fmtManwon(it.deposit)} / 월 ${it.monthlyRent}만` : `전세 ${fmtManwon(it.deposit)}`);
                const locTxt = `${it.dong}${it.jibun ? ' ' + it.jibun : ''}`;
                lines.push(`${idx + 1}) ${it.dealDate} · ${locTxt} ${it.name} (${it.areaPyeong}평, ${it.floor}) — ${priceTxt}`);
            });
        }
        lines.push('', '최가네부동산공인중개사사무소 (010-3548-4000)');
        return lines.join('\n');
    }

    window._rtRenderComparison = function () {
        const badge = document.getElementById('rt-compare-badge');
        if (!badge) return;
        const data = _rtState.lastResponse;
        const myPrice = Number((document.getElementById('rt-my-price') || {}).value) || 0;
        const myPy = Number((document.getElementById('rt-my-pyeong') || {}).value) || 0;
        if (!myPrice || !myPy || !data || !data.stats || !data.stats.medianPerPyeong) {
            badge.className = 'text-xs sm:text-sm font-black text-slate-500 bg-white border border-slate-200 rounded-xl px-2.5 py-2.5 text-center';
            badge.textContent = '가격·평수 입력 시 비교';
            return;
        }
        const myPP = Math.round(myPrice / myPy);
        const medPP = data.stats.medianPerPyeong;
        const diffPct = Math.round(((myPP - medPP) / medPP) * 1000) / 10;
        if (diffPct <= -3) {
            badge.className = 'text-xs sm:text-sm font-black text-emerald-900 bg-emerald-100 border border-emerald-300 rounded-xl px-2.5 py-2.5 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (${diffPct}% 저렴)`;
        } else if (diffPct >= 3) {
            badge.className = 'text-xs sm:text-sm font-black text-amber-950 bg-amber-100 border border-amber-300 rounded-xl px-2.5 py-2.5 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (+${diffPct}% 높음)`;
        } else {
            badge.className = 'text-xs sm:text-sm font-black text-blue-900 bg-blue-100 border border-blue-300 rounded-xl px-2.5 py-2.5 text-center';
            badge.textContent = `평당 ${myPP.toLocaleString()}만 (시세 적정)`;
        }
    };

    function renderRealTradeTableRows(data) {
        const items = data.items || [];
        const isSale = (data.stats || {}).dealKind === 'sale';
        const limit = Math.min(500, Math.min(items.length, _rtState.visibleCount || 60));
        const sliced = items.slice(0, limit);

        const rowsHtml = sliced.map(it => {
            const priceCell = isSale
                ? `<span class="font-black text-[#003891]">${fmtManwon(it.dealAmount)}</span>`
                : (it.monthlyRent > 0
                    ? `<span class="font-black text-amber-800">${fmtManwonShort(it.deposit)} / 월 ${it.monthlyRent}만</span>`
                    : `<span class="font-black text-emerald-700">전세 ${fmtManwon(it.deposit)}</span>`);
            return `
                <tr class="border-b border-slate-100 hover:bg-slate-50 text-sm">
                    <td class="px-3 py-2.5 text-slate-600 whitespace-nowrap font-medium">${esc(it.dealDate)}</td>
                    <td class="px-3 py-2.5 whitespace-nowrap">
                        <div class="font-bold text-slate-800">${esc(it.dong)}</div>
                        ${it.jibun ? `<div class="text-xs font-semibold text-slate-500">${esc(it.jibun)}</div>` : ''}
                    </td>
                    <td class="px-3 py-2.5 font-bold text-slate-900 min-w-[200px]">
                        <div>${esc(it.name)}</div>
                        ${it.subType ? `<div class="text-xs text-slate-500 font-medium">${esc(it.subType)}</div>` : ''}
                        ${it.extraDetail ? `<div class="text-xs text-[#003891] font-semibold mt-0.5">${esc(it.extraDetail)}</div>` : ''}
                    </td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap">${esc(it.floor)}</td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap font-semibold">${it.areaSqm ? `${it.areaSqm}㎡` : '-'} <span class="text-slate-500">(${it.areaPyeong || '-'}평)</span></td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap">${priceCell}</td>
                    <td class="px-3 py-2.5 text-right whitespace-nowrap font-bold text-slate-700">${it.pricePerPyeong ? `${it.pricePerPyeong.toLocaleString()}만` : '-'}</td>
                    <td class="px-3 py-2.5 text-center whitespace-nowrap text-slate-600">${esc(it.buildYear)}</td>
                </tr>
            `;
        }).join('');

        const cardsHtml = sliced.map(it => {
            const priceBadge = isSale
                ? `<span class="text-base font-black text-[#003891] whitespace-nowrap">${fmtManwon(it.dealAmount)}</span>`
                : (it.monthlyRent > 0
                    ? `<span class="text-sm font-black text-amber-800 whitespace-nowrap">${fmtManwonShort(it.deposit)} / 월 ${it.monthlyRent}만</span>`
                    : `<span class="text-base font-black text-emerald-700 whitespace-nowrap">전세 ${fmtManwon(it.deposit)}</span>`);
            const locBadge = `${it.dong || '-'}${it.jibun ? ' ' + it.jibun : ''}`;
            const areaTxt = it.areaSqm ? `${it.areaSqm}㎡ (${it.areaPyeong || '-'}평)` : '-';
            const floorTxt = it.floor && it.floor !== '-' ? it.floor : '';
            const ppTxt = it.pricePerPyeong ? `평당 ${it.pricePerPyeong.toLocaleString()}만` : '';
            const yrTxt = it.buildYear && it.buildYear !== '-' ? `${it.buildYear}년식` : '';
            return `
                <div class="p-4 space-y-2 bg-white">
                    <div class="flex items-start justify-between gap-2.5">
                        <div class="min-w-0 flex-1 space-y-1">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-extrabold whitespace-nowrap">${esc(locBadge)}</span>
                                <span class="text-[15px] font-black text-slate-900 break-keep leading-snug">${esc(it.name)}</span>
                            </div>
                            ${it.subType ? `<div class="text-xs font-medium text-slate-500 leading-snug">${esc(it.subType)}</div>` : ''}
                            ${it.extraDetail ? `<div class="text-xs font-bold text-[#003891] leading-snug">${esc(it.extraDetail)}</div>` : ''}
                        </div>
                        <div class="shrink-0 text-right pt-0.5">
                            ${priceBadge}
                            ${ppTxt ? `<div class="text-xs font-bold text-slate-600 mt-0.5 whitespace-nowrap">${ppTxt}</div>` : ''}
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1.5 border-t border-slate-100 text-xs font-semibold text-slate-600">
                        <span class="whitespace-nowrap">📅 ${esc(it.dealDate)}</span>
                        <span class="whitespace-nowrap">📐 ${esc(areaTxt)}</span>
                        ${floorTxt ? `<span class="whitespace-nowrap">🏢 ${esc(floorTxt)}</span>` : ''}
                        ${yrTxt ? `<span class="whitespace-nowrap">🏗️ ${esc(yrTxt)}</span>` : ''}
                    </div>
                </div>
            `;
        }).join('');

        const tbody = document.getElementById('rt-table-body');
        if (tbody) {
            tbody.innerHTML = rowsHtml || '<tr><td colspan="8" class="p-6 text-center text-slate-500 text-sm">조건에 맞는 거래 내역이 없습니다. 단지명·동·평형 필터를 완화해 보세요.</td></tr>';
        }
        const mobileWrap = document.getElementById('rt-mobile-cards');
        if (mobileWrap) {
            mobileWrap.innerHTML = cardsHtml || '<div class="p-6 text-center text-slate-500 text-sm font-semibold">조건에 맞는 거래 내역이 없습니다. 단지명·동·평형 필터를 완화해 보세요.</div>';
        }
        const statusEl = document.getElementById('rt-table-count-label');
        if (statusEl) {
            statusEl.textContent = `📋 실거래 상세 내역 (현재 ${limit.toLocaleString()}건 표시 / 전체 ${items.length.toLocaleString()}건 · 최대 500건)`;
        }
        const moreWrap = document.getElementById('rt-load-more-wrap');
        if (moreWrap) {
            if (limit < items.length) {
                const remain = items.length - limit;
                const nextStep = Math.min(100, remain);
                moreWrap.innerHTML = `
                    <button type="button" onclick="window._rtLoadMore(100)" class="px-5 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer shadow-xs">
                        📄 ${nextStep}건 더보기 (현재 ${limit} / ${items.length}건)
                    </button>
                    <button type="button" onclick="window._rtLoadMore(500)" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-extrabold text-sm cursor-pointer">
                        전체 보기 (${Math.min(500, items.length)}건)
                    </button>
                `;
                moreWrap.classList.remove('hidden');
            } else {
                moreWrap.classList.add('hidden');
            }
        }
    }

    window._rtLoadMore = function (add) {
        if (!_rtState.lastResponse) return;
        const maxLen = Math.min(500, (_rtState.lastResponse.items || []).length);
        _rtState.visibleCount = Math.min(maxLen, (_rtState.visibleCount || 60) + add);
        renderRealTradeTableRows(_rtState.lastResponse);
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
        const activeKw = String(data.keyword || '').trim();
        const kwBadge = activeKw ? ` · 검색: "${esc(activeKw)}"` : '';

        const bannerHtml = data.mode === 'live'
            ? `<div class="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-extrabold flex flex-wrap items-center justify-between gap-2">
                <span>✅ 국토교통부 공식 실거래가 실시간 조회 완료 · ${esc(data.regionName)} ${esc(data.categoryLabel)}${kwBadge} (${(data.months || []).join(', ')})</span>
                <span class="text-xs opacity-80">${esc(data.datasetName || '')}</span>
               </div>`
            : `<div class="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm font-bold leading-relaxed">
                🧪 <b>체험 데이터 표시 중</b> — ${esc(data.notice || '')}
               </div>`;

        const topNames = Array.isArray(data.topNames) ? data.topNames : [];
        const topNamesHtml = topNames.length ? `
            <div class="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs sm:text-sm font-black text-[#003891]">🏘️ 이 지역 최근 거래 단지·건물 빠른선택 (클릭하면 해당 단지 시세만 집계)</span>
                    ${activeKw ? `<button type="button" onclick="window._rtClearKeyword()" class="text-xs font-black text-rose-700 hover:underline cursor-pointer">✕ 검색 해제 (전체 보기)</button>` : ''}
                </div>
                <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="window._rtPickComplexName('')" class="px-3 py-1.5 rounded-full text-xs sm:text-sm font-extrabold cursor-pointer border ${!activeKw ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-700 border-slate-300 hover:bg-blue-50'}">전체</button>
                    ${topNames.map(tn => {
                        const isSel = activeKw && activeKw.toLowerCase() === String(tn.name || '').toLowerCase();
                        return `<button type="button" data-complex-name="${esc(tn.name)}" onclick="window._rtPickComplexName(this.getAttribute('data-complex-name'))" class="px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold cursor-pointer border ${isSel ? 'bg-[#003891] text-white border-[#003891]' : 'bg-white text-slate-800 border-blue-200 hover:bg-blue-100'}">${esc(tn.name)} <span class="opacity-75">(${tn.count})</span></button>`;
                    }).join('')}
                </div>
            </div>
        ` : '';

        const kpiCards = isSale ? `
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs sm:text-sm font-bold text-slate-600">조회 거래건수</div>
                    <div class="text-2xl font-black text-[#0B2545] mt-1">${(st.count || 0).toLocaleString()}건</div>
                    <div class="text-xs text-slate-500 mt-1">${esc(data.regionName)} · ${esc(activeKw || data.categoryLabel)}</div>
                </div>
                <div class="p-4 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-xs sm:text-sm font-bold text-[#003891]">실거래가 중위값</div>
                    <div class="text-2xl font-black text-[#003891] mt-1">${fmtManwon(st.medianAmount)}</div>
                    <div class="text-xs text-slate-600 mt-1">평균 ${fmtManwon(st.avgAmount)}</div>
                </div>
                <div class="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200">
                    <div class="text-xs sm:text-sm font-bold text-emerald-800">평당 실거래 중위값</div>
                    <div class="text-2xl font-black text-emerald-900 mt-1">${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만' : '-'}</div>
                    <div class="text-xs text-slate-600 mt-1">평균 ${st.avgPerPyeong ? st.avgPerPyeong.toLocaleString() + '만원/평' : '-'}</div>
                </div>
                <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs sm:text-sm font-bold text-slate-600">최저 ~ 최고가</div>
                    <div class="text-base sm:text-lg font-black text-slate-900 mt-1.5">${fmtManwonShort(st.minAmount)} ~ ${fmtManwonShort(st.maxAmount)}</div>
                    <div class="text-xs text-slate-500 mt-1">해제거래 자동 제외</div>
                </div>
            </div>
        ` : `
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs sm:text-sm font-bold text-slate-600">전체 전월세 건수</div>
                    <div class="text-2xl font-black text-[#0B2545] mt-1">${(st.count || 0).toLocaleString()}건</div>
                    <div class="text-xs text-slate-600 mt-1">전세 ${st.jeonseCount || 0}건 · 월세 ${st.wolseCount || 0}건</div>
                </div>
                <div class="p-4 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-xs sm:text-sm font-bold text-[#003891]">전세 보증금 중위값</div>
                    <div class="text-2xl font-black text-[#003891] mt-1">${fmtManwon(st.medianAmount)}</div>
                    <div class="text-xs text-slate-600 mt-1">평균 ${fmtManwon(st.avgAmount)}</div>
                </div>
                <div class="p-4 rounded-xl bg-amber-50/80 border border-amber-200">
                    <div class="text-xs sm:text-sm font-bold text-amber-900">월세 중위 조건</div>
                    <div class="text-xl font-black text-amber-950 mt-1">${st.wolseCount ? `${fmtManwonShort(st.medianDeposit)} / ${st.medianMonthlyRent}만` : '월세 없음'}</div>
                    <div class="text-xs text-slate-600 mt-1">${st.wolseCount ? `평균 월세 ${st.avgMonthlyRent}만원` : '-'}</div>
                </div>
                <div class="p-4 rounded-xl bg-emerald-50/80 border border-emerald-200">
                    <div class="text-xs sm:text-sm font-bold text-emerald-800">전세 평당 중위값</div>
                    <div class="text-2xl font-black text-emerald-900 mt-1">${st.medianPerPyeong ? st.medianPerPyeong.toLocaleString() + '만' : '-'}</div>
                    <div class="text-xs text-slate-600 mt-1">전용면적 기준</div>
                </div>
            </div>
        `;

        const buckets = st.buckets || [];
        const maxCnt = Math.max(1, ...buckets.map(b => b.count || 0));
        const chartHtml = buckets.length ? `
            <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div class="text-sm sm:text-base font-black text-[#0B2545]">📈 가격대별 거래 분포</div>
                <div class="space-y-3">
                    ${buckets.map(b => {
                        const lbl = b.label || `${fmtManwonShort(b.min)} ~ ${fmtManwonShort(b.max)}`;
                        const pct = Math.max(4, Math.round((b.count / maxCnt) * 100));
                        return `
                            <div class="flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2 text-sm">
                                <div class="flex items-center justify-between sm:contents">
                                    <div class="sm:col-span-4 font-bold text-slate-700">${esc(lbl)}</div>
                                    <div class="sm:hidden font-black text-[#0B2545] whitespace-nowrap">${b.count}건</div>
                                </div>
                                <div class="sm:col-span-6 bg-slate-100 rounded-full h-3.5 overflow-hidden">
                                    <div class="bg-[#003891] h-full rounded-full" style="width:${pct}%"></div>
                                </div>
                                <div class="hidden sm:block sm:col-span-2 text-right font-black text-[#0B2545] whitespace-nowrap">${b.count}건</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        resEl.innerHTML = `
            ${bannerHtml}
            ${topNamesHtml}
            ${kpiCards}
            <div class="flex flex-wrap items-center gap-2.5">
                <button type="button" onclick="window._rtCopyBriefing()" class="px-4 py-3 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer shadow-xs">📋 손님 카톡·브리핑 문구 복사</button>
                ${(data.mode === 'live' && !data.isDemo)
                    ? `<button type="button" onclick="window._rtPushToBriefing()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shadow-xs">📌 손님 브리핑에 실거래 섹션 넣기 (ON/OFF 가능)</button>`
                    : `<button type="button" onclick="window._rtPushToBriefing()" class="px-4 py-3 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 font-black text-sm cursor-not-allowed" title="체험 샘플 데이터는 손님 브리핑에 넣을 수 없습니다">🔒 체험 데이터 브리핑 첨부 차단됨 (실시간 API 필요)</button>`}
            </div>
            ${chartHtml}
            <div class="rounded-2xl border border-slate-200 overflow-hidden bg-white">
                <div class="bg-slate-50 px-4 py-3 border-b border-slate-200 space-y-1">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-sm font-black text-slate-800">
                        <span id="rt-table-count-label">📋 실거래 상세 내역</span>
                        <span class="text-xs sm:text-sm font-semibold text-slate-500">면적: 전용/건물/토지면적 기준</span>
                    </div>
                    <div class="text-xs font-medium text-slate-500 leading-relaxed">
                        ℹ️ 국토부 공개 기준: 전용 호수는 12종 전체 비공개이며, 상업·토지·공장·단독은 지번 뒷자리(**)가 가려져 제공됩니다. (아파트·오피스텔·연립다세대는 지번·단지명 공개, 아파트 상세는 등기 완료 시 동·도로명 추가 공개)
                    </div>
                </div>
                <!-- Mobile Card List (avoids narrow vertical table columns on phones) -->
                <div id="rt-mobile-cards" class="md:hidden divide-y divide-slate-200 bg-white"></div>
                <!-- Desktop / Tablet Wide Table -->
                <div class="hidden md:block overflow-x-auto max-h-[540px]">
                    <table class="w-full min-w-[840px] text-left border-collapse">
                        <thead class="bg-white sticky top-0 border-b border-slate-200 text-xs sm:text-sm text-slate-600">
                            <tr>
                                <th class="px-3 py-2.5 whitespace-nowrap">거래일</th>
                                <th class="px-3 py-2.5 whitespace-nowrap">법정동 · 지번</th>
                                <th class="px-3 py-2.5 whitespace-nowrap min-w-[200px]">단지·건물·지목 / 상세정보</th>
                                <th class="px-3 py-2.5 text-center whitespace-nowrap">층</th>
                                <th class="px-3 py-2.5 text-right whitespace-nowrap">면적 (평)</th>
                                <th class="px-3 py-2.5 text-right whitespace-nowrap">${isSale ? '실거래가' : '보증금/월세'}</th>
                                <th class="px-3 py-2.5 text-right whitespace-nowrap">평당가</th>
                                <th class="px-3 py-2.5 text-center whitespace-nowrap">건축년</th>
                            </tr>
                        </thead>
                        <tbody id="rt-table-body"></tbody>
                    </table>
                </div>
                <div id="rt-load-more-wrap" class="p-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-center gap-2.5"></div>
            </div>
        `;
        renderRealTradeTableRows(data);
        window._rtRenderComparison();
    }

    window._rtCopyBriefing = function () {
        if (!_rtState.lastResponse) return;
        const d = _rtState.lastResponse;
        if (d.mode !== 'live' || d.isDemo) {
            toast('⚠️ 체험 샘플 데이터는 고객에게 그대로 보내지 마시고, 공공데이터 API 연결 후 실시간 조회 결과를 복사해 주세요.');
            return;
        }
        copyText(buildRealTradeBriefingText(d), '실거래가 브리핑 문구가 복사되었습니다.');
    };

    window._rtPushToBriefing = function () {
        if (!_rtState.lastResponse) return;
        const d = _rtState.lastResponse;
        if (d.mode !== 'live' || d.isDemo) {
            toast('🔒 체험(샘플) 데이터는 허위 시세 방지를 위해 손님 브리핑에 넣을 수 없습니다. 공공데이터 API 실시간 조회 결과를 사용해 주세요.');
            return;
        }
        const body = buildRealTradeBriefingText(d);
        const kwPart = d.keyword ? ` [${d.keyword}]` : '';
        const title = `${d.regionName}${kwPart} ${d.categoryLabel} 실거래가 시세 참고 (${(d.stats && d.stats.count) || 0}건)`;
        if (typeof window.choiAttachRealTradeToBriefing === 'function') {
            window.choiAttachRealTradeToBriefing({ title, body, regionName: d.regionName, categoryLabel: d.categoryLabel });
        } else {
            copyText(body, '브리핑 문구를 복사했습니다.');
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
    let _caUseAutoGeocode = false;

    function updateCommercialCoordStatus(text, tone) {
        const el = document.getElementById('ca-coord-status');
        if (!el) return;
        const cls = tone === 'live'
            ? 'text-xs font-bold text-emerald-800 mt-1.5'
            : (tone === 'edit' ? 'text-xs font-bold text-[#003891] mt-1.5' : 'text-xs font-semibold text-slate-600 mt-1.5');
        el.className = cls;
        el.textContent = text;
    }

    function mountCommercialAreaTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="border-b border-slate-200 pb-3.5">
                    <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                        <span>🗺️ 반경 300m~1km 상권 · 공백(저포화) 업종 분석기</span>
                    </h3>
                    <p class="text-sm text-slate-600 mt-1">보유 매물(번호/목록)은 물론, <b>매물이 없는 동네도 동명·주소·역명만 입력</b>하면 반경 내 영업 점포와 공백 추천 업종 TOP 3·공백 진료과를 바로 분석합니다.</p>
                </div>

                <div id="ca-key-banner-slot">${renderApiKeyBannerHtml('ca')}</div>

                <div class="space-y-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                    <!-- Row 1: Optional Listing Lookup (by Property Number OR Dropdown) -->
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 pb-3.5 border-b border-slate-200">
                        <div class="lg:col-span-5">
                            <label class="block text-xs sm:text-sm font-black text-[#003891] mb-1">1-A) 매물번호로 바로 찾기 <span class="font-semibold text-slate-500">(선택)</span></label>
                            <div class="flex gap-1.5">
                                <input type="text" id="ca-propno-input" inputmode="numeric" onkeydown="if(event.key==='Enter'){event.preventDefault();window._caFindByPropNo();}" placeholder="매물번호 입력 (예: 1849)" class="flex-1 min-w-0 rounded-xl border-blue-200 bg-white text-sm font-bold p-2.5" />
                                <button type="button" onclick="window._caFindByPropNo()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer shrink-0">🔎 불러오기</button>
                            </div>
                        </div>
                        <div class="lg:col-span-7">
                            <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">1-B) 등록 매물 목록에서 선택 <span class="font-semibold text-slate-500">(선택 안 해도 2번 주소 검색 가능)</span></label>
                            <select id="ca-post-select" onchange="window._caSelectPost(this.value)" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                                <option value="">-- 등록 매물 선택 --</option>
                            </select>
                        </div>
                    </div>

                    <!-- Row 2: Direct Dong / Address / Station Search (Works Without Any Listing!) -->
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
                        <div class="lg:col-span-6">
                            <label class="block text-xs sm:text-sm font-black text-emerald-900 mb-1">2) 동명 · 주소 · 역명 직접 검색 <span class="font-semibold text-slate-500">(미보유 동네·전국 분석 가능)</span></label>
                            <input type="text" id="ca-address" value="대구 수성구 범어네거리" oninput="window._caOnAddressInput()" onkeydown="if(event.key==='Enter'){event.preventDefault();window._caRunAnalysis();}" placeholder="예: 침산동, 달서구 월성동, 수성구 달구벌대로 2500, 경산 사동" class="w-full rounded-xl border-emerald-300 bg-white text-sm font-bold p-2.5" />
                            <div id="ca-coord-status" class="text-xs font-semibold text-slate-600 mt-1.5">📍 현재 기준: 대구 수성구 범어네거리 (동명·주소를 수정하고 분석 버튼을 누르면 해당 동네로 자동 검색됩니다)</div>
                        </div>
                        <div class="lg:col-span-3">
                            <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">3) 분석 반경</label>
                            <select id="ca-radius" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                                <option value="300">반경 300m (도보 4분)</option>
                                <option value="500" selected>반경 500m (도보 7분)</option>
                                <option value="1000">반경 1km (배후상권)</option>
                            </select>
                        </div>
                        <div class="lg:col-span-3 lg:pt-6">
                            <input type="hidden" id="ca-lat" value="35.8588" />
                            <input type="hidden" id="ca-lng" value="128.6285" />
                            <button type="button" id="ca-run-btn" onclick="window._caRunAnalysis()" class="w-full py-3 px-4 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-sm cursor-pointer shadow-xs">🔍 상권·공백업종 분석</button>
                        </div>
                    </div>

                    <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm pt-1">
                        <span class="font-extrabold text-slate-600">대구·경산 핵심 상권 빠른선택:</span>
                        ${DAEGU_HUBS.map((h, i) => `<button type="button" onclick="window._caPickHub(${i})" class="px-3 py-1.5 rounded-full bg-white hover:bg-blue-50 text-slate-800 border border-slate-300 font-bold cursor-pointer">${h.name}</button>`).join('')}
                    </div>
                </div>

                <div id="ca-results" class="space-y-4"></div>
            </div>
        `;

        _caUseAutoGeocode = false;
        populateCommercialPostSelect();
        window._caRunAnalysis();
    }

    async function populateCommercialPostSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('ca-post-select');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 등록 매물 선택 (선택 안 해도 2번에 동명·주소 직접 입력 가능) --</option>` + sorted.map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 42)}</option>`;
        }).join('');
    }

    window._caOnAddressInput = function () {
        _caUseAutoGeocode = true;
        const sel = document.getElementById('ca-post-select');
        if (sel) sel.value = '';
        const noEl = document.getElementById('ca-propno-input');
        if (noEl) noEl.value = '';
        updateCommercialCoordStatus('✏️ 입력하신 동명·주소로 자동 좌표 변환 후 분석합니다 (등록 매물 선택 불필요)', 'edit');
    };

    window._caFindByPropNo = async function () {
        const inp = document.getElementById('ca-propno-input');
        const raw = String((inp && inp.value) || '').replace(/[^0-9]/g, '').trim();
        if (!raw) {
            toast('찾으실 매물번호 숫자를 입력해 주세요. (예: 1849)');
            return;
        }
        if (!_cachedPosts.length) await loadBrokerPosts();
        const hit = _cachedPosts.find(p => {
            const d = extractPostDetails(p);
            const pNo = String((d && d.propNo) || '').replace(/[^0-9]/g, '');
            const idStr = String(p.id || '').replace(/[^0-9]/g, '');
            return pNo === raw || idStr === raw || (raw.length >= 3 && pNo.endsWith(raw));
        });
        if (!hit) {
            toast(`매물번호 #${raw}을(를) 찾지 못했습니다. 번호를 다시 확인해 주세요.`);
            return;
        }
        const sel = document.getElementById('ca-post-select');
        if (sel) sel.value = String(hit.id);
        window._caSelectPost(hit.id);
    };

    window._caSelectPost = function (postId) {
        if (!postId) return;
        const p = _cachedPosts.find(x => String(x.id) === String(postId));
        if (!p) return;
        const d = extractPostDetails(p);
        const addrEl = document.getElementById('ca-address');
        const noEl = document.getElementById('ca-propno-input');
        // Keep #ca-address clean so server geocoding isn't polluted by (#propNo title)
        if (addrEl) addrEl.value = d.address;
        if (noEl) noEl.value = String(d.propNo || '');
        document.getElementById('ca-lat').value = d.lat;
        document.getElementById('ca-lng').value = d.lng;
        if (d.hasCoords) {
            _caUseAutoGeocode = false;
            updateCommercialCoordStatus(`📍 등록 매물 #${d.propNo} (${d.title.slice(0, 22)}) 좌표 연동 완료 · ${d.address}`, 'live');
        } else {
            _caUseAutoGeocode = true;
            updateCommercialCoordStatus(`📍 매물 #${d.propNo} 주소(${d.address})로 좌표를 자동 확인해 분석합니다.`, 'edit');
        }
        window._caRunAnalysis();
    };

    window._caPickHub = function (idx) {
        const h = DAEGU_HUBS[idx];
        if (!h) return;
        const sel = document.getElementById('ca-post-select');
        const noEl = document.getElementById('ca-propno-input');
        if (sel) sel.value = '';
        if (noEl) noEl.value = '';
        const hubPrefix = /경산/.test(h.name) ? '경북 경산시 ' : '대구 ';
        const cleanHubName = `${hubPrefix}${h.name.replace(/\s*\(경산시\)\s*/g, '')}`.trim();
        document.getElementById('ca-address').value = cleanHubName;
        document.getElementById('ca-lat').value = h.lat;
        document.getElementById('ca-lng').value = h.lng;
        _caUseAutoGeocode = false;
        updateCommercialCoordStatus(`📍 빠른선택 위치: ${cleanHubName}`, 'live');
        window._caRunAnalysis();
    };

    window._caRetryWithRadius = function (r) {
        const radEl = document.getElementById('ca-radius');
        if (radEl) radEl.value = String(r);
        window._caRunAnalysis();
    };

    window._caRunAnalysis = async function () {
        const resEl = document.getElementById('ca-results');
        const btn = document.getElementById('ca-run-btn');
        if (!resEl) return;

        const address = ((document.getElementById('ca-address') || {}).value || '').trim();
        if (!address) {
            toast('분석할 동명이나 주소를 입력해 주세요. (예: 침산동, 달서구 월성동)');
            return;
        }
        const radius = Number((document.getElementById('ca-radius') || {}).value) || 500;
        const lat = Number((document.getElementById('ca-lat') || {}).value) || 35.8588;
        const lng = Number((document.getElementById('ca-lng') || {}).value) || 128.6285;

        if (btn) { btn.disabled = true; btn.textContent = '분석 중...'; }
        resEl.innerHTML = `<div class="p-8 text-center text-sm sm:text-base font-bold text-slate-600 bg-slate-50 rounded-2xl border border-slate-200 leading-relaxed">⏳ ${_caUseAutoGeocode ? `"${esc(address)}" 좌표를 확인하고 ` : ''}반경 ${radius}m 안의 영업 업소를 집계하는 중입니다...<div class="text-xs font-medium text-slate-500 mt-1.5">점포가 많은 도심 상권은 공공서버 응답에 5~15초 정도 걸릴 수 있습니다.</div></div>`;

        const renderErrBox = (msg) => `
            <div class="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm font-bold leading-relaxed space-y-3">
                <div>⚠️ ${esc(msg)}</div>
                <div class="flex flex-wrap gap-2">
                    <button type="button" onclick="window._caRunAnalysis()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">🔄 다시 조회하기</button>
                    ${radius > 300 ? `<button type="button" onclick="window._caRetryWithRadius(300)" class="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-extrabold text-sm cursor-pointer">⚡ 반경 300m로 빠르게 조회</button>` : ''}
                </div>
            </div>
        `;

        try {
            const data = await postAdminApi('commercial-area', {
                lat,
                lng,
                radius,
                address,
                autoGeocode: _caUseAutoGeocode,
                serviceKey: getSavedDataGoKrKey()
            });
            if (!data || !data.ok) {
                resEl.innerHTML = renderErrBox((data && data.error) || '상권 분석 오류');
                return;
            }
            if (data.lat && data.lng) {
                document.getElementById('ca-lat').value = data.lat;
                document.getElementById('ca-lng').value = data.lng;
            }
            if (data.resolvedAddress) {
                _caUseAutoGeocode = false;
                updateCommercialCoordStatus(`✅ 확인된 분석 위치: ${data.resolvedAddress} (반경 ${data.radius}m 기준)`, 'live');
            }
            _caLastResponse = data;
            renderCommercialResult(data);
        } catch (err) {
            resEl.innerHTML = renderErrBox(`네트워크 오류: ${err && err.message ? err.message : '서버 연결 지연'}`);
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '🔍 상권·공백업종 분석'; }
        }
    };

    function buildCommercialBriefingText(data) {
        const isLive = data.mode === 'live' && !data.isDemo;
        const modeTag = isLive ? '소상공인시장진흥공단 상권정보 기준' : '⚠️ 체험 샘플 자료 (고객 발송·브리핑 첨부 불가)';
        const locTitle = data.resolvedAddress && !String(data.address || '').includes('#') ? data.resolvedAddress : data.address;
        const lines = [
            `■ ${locTitle} 반경 ${data.radius}m 주변 업종 현황 (${modeTag})`,
            `반경 내 영업 점포 수: 총 ${(data.reportedTotalCount || data.totalStores || 0).toLocaleString()}곳`,
            '',
            '▶ 주변에 비교적 적은 업종 (입점 검토 추천 TOP 3)'
        ];
        (data.opportunities || []).forEach((op, idx) => {
            lines.push(`${idx + 1}) ${op.key} — 현재 ${op.count}곳 (평균 밀집도 대비 ${op.saturationIdx}%)`);
            lines.push(`   ${op.pitch}`);
        });
        if (Array.isArray(data.missingMedical) && data.missingMedical.length) {
            lines.push('', `▶ 반경 ${data.radius}m 내 미입점(0곳) 진료과: ${data.missingMedical.slice(0, 5).join(', ')}`);
        }
        if (Array.isArray(data.saturated) && data.saturated.length) {
            lines.push(`▶ 점포가 많이 몰려 있는 업종: ${data.saturated.map(s => `${s.key}(${s.count}곳)`).join(', ')}`);
        }
        lines.push('', '최가네부동산공인중개사사무소 (010-3548-4000)');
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

        const countSummary = data.partialFallback
            ? `총 ${(data.reportedTotalCount || data.totalStores || 0).toLocaleString()}곳 중 표본 ${(data.totalStores || 0).toLocaleString()}곳 집계`
            : `총 ${(data.reportedTotalCount || data.totalStores || 0).toLocaleString()}곳`;
        const locLabel = data.resolvedAddress && data.resolvedAddress !== data.address
            ? `${data.address} → ${data.resolvedAddress}`
            : data.address;

        const isLive = data.mode === 'live' && !data.isDemo;
        const bannerHtml = isLive
            ? `<div class="px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-extrabold leading-relaxed">✅ 소상공인시장진흥공단 실시간 상권정보 집계 완료 · ${esc(locLabel)} (반경 ${data.radius}m, ${countSummary})</div>`
            : `<div class="px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-sm font-bold leading-relaxed">🧪 <b>체험 분석 표시 중</b>${data.resolvedAddress ? ` (확인 위치: ${esc(data.resolvedAddress)})` : ''} — ${esc(data.notice || '')}</div>`;

        const maxCatCnt = Math.max(1, ...(data.categories || []).map(c => c.count || 0));

        resEl.innerHTML = `
            ${bannerHtml}
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div class="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="text-xs sm:text-sm font-bold text-slate-600">반경 ${data.radius}m 총 업소</div>
                    <div class="text-2xl font-black text-[#0B2545] mt-1">${(data.reportedTotalCount || data.totalStores || 0).toLocaleString()}곳</div>
                    <div class="text-xs text-slate-500 mt-1">${data.partialFallback ? `표본 ${(data.totalStores || 0).toLocaleString()}곳 기준 분석` : '영업 중 점포 기준'}</div>
                </div>
                <div class="p-4 rounded-xl bg-emerald-50/90 border border-emerald-200">
                    <div class="text-xs sm:text-sm font-bold text-emerald-800">1순위 공백(추천) 업종</div>
                    <div class="text-xl font-black text-emerald-900 mt-1">${esc(topOpp.icon || '')} ${esc(topOpp.key)}</div>
                    <div class="text-xs text-emerald-800 font-bold mt-1">밀집도 ${topOpp.saturationIdx}% (경쟁 여유)</div>
                </div>
                <div class="p-4 rounded-xl bg-blue-50/80 border border-blue-200">
                    <div class="text-xs sm:text-sm font-bold text-[#003891]">반경 병의원·약국</div>
                    <div class="text-2xl font-black text-[#003891] mt-1">${medCat.count}곳</div>
                    <div class="text-xs text-slate-600 mt-1">미입점 진료과 ${(data.missingMedical || []).length}개과</div>
                </div>
                <div class="p-4 rounded-xl bg-rose-50/70 border border-rose-200">
                    <div class="text-xs sm:text-sm font-bold text-rose-800">최다 밀집 업종</div>
                    <div class="text-xl font-black text-rose-900 mt-1">${esc(topCat.icon || '')} ${esc(topCat.key)}</div>
                    <div class="text-xs text-slate-600 mt-1">${topCat.count}곳 (${topCat.sharePct}%)</div>
                </div>
            </div>

            <div class="flex flex-wrap gap-2.5">
                <button type="button" onclick="window._caCopyBriefing()" class="px-4 py-3 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer shadow-xs">📋 상권·공백업종 문구 복사</button>
                ${isLive
                    ? `<button type="button" onclick="window._caPushToBriefing()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shadow-xs">📌 손님 브리핑에 상권분석 섹션 넣기 (ON/OFF 가능)</button>`
                    : `<button type="button" onclick="window._caPushToBriefing()" class="px-4 py-3 rounded-xl bg-amber-100 text-amber-900 border border-amber-300 font-black text-sm cursor-not-allowed" title="체험 샘플 데이터는 손님 브리핑에 넣을 수 없습니다">🔒 체험 데이터 브리핑 첨부 차단됨 (실시간 API 필요)</button>`}
            </div>

            <!-- Underserved TOP 3 -->
            <div class="space-y-2.5">
                <div class="text-sm sm:text-base font-black text-[#0B2545]">🏆 주변 공백(저포화) 추천 업종 TOP 3</div>
                <div class="grid grid-cols-1 md:grid-cols-3 gap-3">
                    ${(data.opportunities || []).map((op, i) => `
                        <div class="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                            <div class="flex items-center justify-between">
                                <span class="px-2.5 py-0.5 rounded-full bg-emerald-700 text-white text-xs font-black">추천 ${i + 1}순위</span>
                                <span class="text-xs sm:text-sm font-black text-emerald-900">밀집도 ${op.saturationIdx}%</span>
                            </div>
                            <div class="font-black text-base text-[#0B2545]">${esc(op.icon)} ${esc(op.key)}</div>
                            <div class="text-xs sm:text-sm font-bold text-slate-700">현재 <b>${op.count}곳</b> (평균 ${op.expectedCount}곳 대비 여유)</div>
                            <p class="text-xs sm:text-sm text-slate-800 leading-relaxed bg-white p-3 rounded-xl border border-emerald-100">${esc(op.pitch)}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            <!-- Medical Specialty Gap Chips -->
            <div class="p-4 rounded-2xl bg-blue-50/50 border border-blue-200 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-sm sm:text-base font-black text-[#0B2545]">🏥 반경 ${data.radius}m 진료과별 병의원 분포</span>
                    <span class="text-xs sm:text-sm font-bold text-[#003891]">초록색 = 반경 내 아직 없는 진료과</span>
                </div>
                <div class="flex flex-wrap gap-2">
                    ${(data.medicalBreakdown || []).map(m => {
                        const isGap = m.count === 0;
                        return `<span class="px-3 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold border ${isGap ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white text-slate-800 border-blue-200'}">${esc(m.dept)}: ${isGap ? '0곳 (공백)' : m.count + '곳'}</span>`;
                    }).join('')}
                </div>
            </div>

            <!-- Category Horizontal Bar Chart (mobile stacked, desktop 12-col) -->
            <div class="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
                <div class="text-sm sm:text-base font-black text-[#0B2545]">📊 반경 ${data.radius}m 업종별 점포 분포</div>
                <div class="space-y-3">
                    ${(data.categories || []).map(c => {
                        const pct = Math.max(4, Math.round((c.count / maxCatCnt) * 100));
                        const badgeCls = c.status === '공백(추천)' ? 'bg-emerald-100 text-emerald-900' : (c.status === '과포화' ? 'bg-rose-100 text-rose-900' : 'bg-slate-100 text-slate-700');
                        const barCls = c.status === '공백(추천)' ? 'bg-emerald-600' : (c.status === '과포화' ? 'bg-rose-500' : 'bg-[#003891]');
                        const statsHtml = `
                            <span class="font-black text-slate-900">${c.count}곳</span>
                            <span class="text-xs text-slate-500">(${c.sharePct}%)</span>
                            <span class="ml-1 px-2 py-0.5 rounded text-xs font-black ${badgeCls}">${esc(c.status)}</span>
                        `;
                        return `
                            <div class="flex flex-col sm:grid sm:grid-cols-12 sm:items-center gap-1.5 sm:gap-2 text-sm">
                                <div class="flex items-center justify-between gap-2 sm:contents">
                                    <div class="sm:col-span-3 font-bold text-slate-800 truncate">${esc(c.icon)} ${esc(c.key)}</div>
                                    <div class="sm:hidden text-right whitespace-nowrap shrink-0">${statsHtml}</div>
                                </div>
                                <div class="sm:col-span-5 bg-slate-100 rounded-full h-3.5 overflow-hidden">
                                    <div class="${barCls} h-full rounded-full" style="width:${pct}%"></div>
                                </div>
                                <div class="hidden sm:block sm:col-span-4 text-right whitespace-nowrap">${statsHtml}</div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    }

    window._caCopyBriefing = function () {
        if (!_caLastResponse) return;
        const d = _caLastResponse;
        if (d.mode !== 'live' || d.isDemo) {
            toast('⚠️ 체험 샘플 상권 데이터는 고객에게 바로 보내지 마시고, 공공데이터 API 연결 후 실시간 분석 결과를 복사해 주세요.');
            return;
        }
        copyText(buildCommercialBriefingText(d), '상권·공백업종 문구가 복사되었습니다.');
    };

    window._caPushToBriefing = function () {
        if (!_caLastResponse) return;
        const d = _caLastResponse;
        if (d.mode !== 'live' || d.isDemo) {
            toast('🔒 체험(샘플) 상권 데이터는 손님 브리핑에 넣을 수 없습니다. 소상공인시장진흥공단 실시간 조회 결과를 사용해 주세요.');
            return;
        }
        const body = buildCommercialBriefingText(d);
        const totalCnt = (d.reportedTotalCount || d.totalStores || 0).toLocaleString();
        const title = `${d.address} 반경 ${d.radius}m 상권 · 주변 공백업종 분석 (총 ${totalCnt}곳)`;
        if (typeof window.choiAttachCommercialToBriefing === 'function') {
            window.choiAttachCommercialToBriefing({ title, body, address: d.address, radius: d.radius });
        } else {
            copyText(body, '상권 분석 문구를 복사했습니다.');
        }
    };

    // =========================================================================
    // FEATURE 3: 비주거용·주거용 중개 실무 양식 4종 원클릭 생성팩 (환각 방지)
    // =========================================================================
    let _formsActiveTpl = 'confirm';

    function mountFormsPackTool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
                    <div>
                        <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                            <span>📑 비주거용·주거용 중개 실무 양식 원클릭 생성팩</span>
                        </h3>
                        <p class="text-sm text-slate-600 mt-1">확인·설명서 초안, 가계약 약정서, 권리금 계약서, 고객 임장 체크리스트 A4를 바로 만듭니다. 비어 있는 칸은 임의로 채우지 않고 <b>[현장 확인 필요]</b>로 표시합니다.</p>
                    </div>
                    <span id="fm-audit-badge" class="px-3.5 py-2 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-xs sm:text-sm font-black shrink-0">미기재 항목 자동 점검 중</span>
                </div>

                <!-- Property Sync Row -->
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-blue-50/60 border border-blue-200 rounded-2xl p-4">
                    <div class="sm:col-span-6">
                        <label class="block text-xs sm:text-sm font-black text-[#003891] mb-1">1) 등록 매물에서 소재지·면적·가격 자동 불러오기</label>
                        <select id="fm-post-select" onchange="window._fmLoadFromPost(this.value)" class="w-full rounded-xl border-blue-200 bg-white text-sm font-bold p-2.5">
                            <option value="">-- 매물 선택 시 자동 채움 --</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">부동산 구분 (법정요율 자동)</label>
                        <select id="fm-prop-kind" onchange="window._fmRebuild()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                            <option value="nonres">비주거용 (상가·사무실·빌딩 0.9%)</option>
                            <option value="res">주거용 (아파트·주택 구간요율)</option>
                            <option value="offi">주거용 오피스텔 (85㎡ 이하)</option>
                        </select>
                    </div>
                    <div class="sm:col-span-3">
                        <label class="block text-xs sm:text-sm font-extrabold text-slate-700 mb-1">거래 유형</label>
                        <select id="fm-deal-type" onchange="window._fmRebuild()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                            <option value="rent">임대차 (보증금/월세)</option>
                            <option value="sale">매매</option>
                        </select>
                    </div>
                </div>

                <!-- Editable Core Fields -->
                <details open class="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                    <summary class="text-sm sm:text-base font-black text-[#0B2545] cursor-pointer select-none">✏️ 서식 기본정보 확인·보완 (비워둔 칸은 [현장 확인 필요] 표시)</summary>
                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3.5">
                        <div class="col-span-2">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">소재지 (지번/도로명)</label>
                            <input id="fm-address" oninput="window._fmRebuild()" placeholder="예: 대구 수성구 범어동 123-4" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">층 / 호수</label>
                            <input id="fm-floor" oninput="window._fmRebuild()" placeholder="예: 지상 3층 301호" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">건축물대장 용도</label>
                            <input id="fm-usage" oninput="window._fmRebuild()" placeholder="예: 제1종근린생활시설" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">전용면적 (㎡ / 평)</label>
                            <input id="fm-exclu" oninput="window._fmRebuild()" placeholder="예: 105.6㎡ (약 32평)" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">공급/연면적</label>
                            <input id="fm-supply" oninput="window._fmRebuild()" placeholder="예: 132.2㎡ (약 40평)" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">사용승인일</label>
                            <input id="fm-approval" oninput="window._fmRebuild()" placeholder="예: 2019-06-15" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">주차 / 승강기</label>
                            <input id="fm-parking" oninput="window._fmRebuild()" placeholder="예: 자주식 12대 / 승강기 1대" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">보증금·매매가 (만원)</label>
                            <input type="number" id="fm-deposit" oninput="window._fmRebuild()" placeholder="예: 5000" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">월차임 (만원, VAT별도)</label>
                            <input type="number" id="fm-rent" oninput="window._fmRebuild()" placeholder="예: 220" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">관리비 (만원)</label>
                            <input type="number" id="fm-maint" oninput="window._fmRebuild()" placeholder="예: 20" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">권리금 (만원/무권리)</label>
                            <input id="fm-premium" oninput="window._fmRebuild()" placeholder="예: 무권리 또는 3000" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">가계약금 (만원)</label>
                            <input type="number" id="fm-prepay" oninput="window._fmRebuild()" value="300" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">본계약 예정일</label>
                            <input id="fm-contract-date" oninput="window._fmRebuild()" placeholder="예: 2026년 12월 10일 14시" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">임대인/매도인 성명</label>
                            <input id="fm-owner" oninput="window._fmRebuild()" placeholder="미입력 시 확인표시" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">임차인/매수인 성명</label>
                            <input id="fm-tenant" oninput="window._fmRebuild()" placeholder="미입력 시 확인표시" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">권리금 양도인 (현 임차인)</label>
                            <input id="fm-transferor" oninput="window._fmRebuild()" placeholder="권리금 계약 시 현 세입자 성명" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">위반건축물 여부 (대장 확인)</label>
                            <select id="fm-violation" onchange="window._fmRebuild()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                                <option value="">미확인 (대장 열람 필요)</option>
                                <option value="해당 없음 (건축물대장 확인)">해당 없음 (건축물대장 확인)</option>
                                <option value="위반건축물 등재 (세부 내역 확인)">위반건축물 등재</option>
                            </select>
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">등기부 권리관계 (근저당·신탁)</label>
                            <input id="fm-rights" oninput="window._fmRebuild()" placeholder="예: 근저당 채권최고액 3억 / 신탁 없음" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div>
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">내부 시설·상태 / 입금계좌</label>
                            <input id="fm-facility" oninput="window._fmRebuild()" placeholder="예: 수도·전기 정상 / 은행 계좌 기재" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div class="col-span-2 sm:col-span-4">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">추가 특약 (렌트프리, 인허가 조건부, 원상복구, 제외 집기 등)</label>
                            <input id="fm-special" oninput="window._fmRebuild()" placeholder="예: 렌트프리 1개월 협의, 관할 구청 인허가 불가 시 계약금 전액 반환 조건" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                    </div>
                </details>

                <!-- 4 Template Tabs -->
                <div class="flex flex-wrap items-center justify-between gap-2.5">
                    <div class="flex flex-wrap gap-2">
                        <button type="button" data-fm-tpl="confirm" onclick="window._fmSelectTpl('confirm')" class="px-4 py-2.5 rounded-xl text-sm font-black bg-[#0B2545] text-white cursor-pointer">📋 확인·설명서 초안</button>
                        <button type="button" data-fm-tpl="precontract" onclick="window._fmSelectTpl('precontract')" class="px-4 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer">💳 가계약금 약정서</button>
                        <button type="button" data-fm-tpl="premium" onclick="window._fmSelectTpl('premium')" class="px-4 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer">🤝 권리금 계약서</button>
                        <button type="button" data-fm-tpl="tour" onclick="window._fmSelectTpl('tour')" class="px-4 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer">🚶 고객 임장 체크표 A4</button>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="window._fmCopyText()" class="px-4 py-2.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-black text-sm cursor-pointer">📋 텍스트/카톡 복사</button>
                        <button type="button" onclick="window._fmPrintA4()" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer shadow-xs">🖨️ A4 인쇄 / PDF</button>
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
        toast(`[#${d.propNo}] 매물 정보를 불러왔습니다. 빠진 항목은 [현장 확인 필요]로 표시됩니다.`);
    };

    window._fmSelectTpl = function (tpl) {
        _formsActiveTpl = tpl;
        document.querySelectorAll('[data-fm-tpl]').forEach(btn => {
            const active = btn.getAttribute('data-fm-tpl') === tpl;
            btn.className = active
                ? 'px-4 py-2.5 rounded-xl text-sm font-black bg-[#0B2545] text-white cursor-pointer'
                : 'px-4 py-2.5 rounded-xl text-sm font-bold bg-white text-slate-800 border border-slate-300 cursor-pointer';
        });
        window._fmRebuild();
    };

    function calcBrokerageFee(propKind, dealType, depositOrSaleManwon, rentManwon) {
        let base = Number(depositOrSaleManwon) || 0;
        const rent = Number(rentManwon) || 0;
        if (dealType === 'rent' && rent > 0) {
            let conv = base + rent * 100;
            // 공인중개사법 시행규칙 제20조: 5천만원 미만 ×70 환산은 주택·주거용 오피스텔 임대차에만 적용 (상가·비주거용은 항상 ×100)
            if (propKind !== 'nonres' && conv < 5000) conv = base + rent * 70;
            base = conv;
        }
        if (base <= 0) return { base: 0, ratePct: 0, maxFee: 0, note: '거래금액 입력 시 자동 계산' };

        let rate = 0.9;
        let cap = 0;
        if (propKind === 'nonres') {
            rate = 0.9;
        } else if (propKind === 'offi') {
            rate = dealType === 'sale' ? 0.5 : 0.4;
        } else {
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
            transferor: g('fm-transferor'),
            violation: g('fm-violation'),
            rights: g('fm-rights'),
            facility: g('fm-facility'),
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
            return `<span class="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-950 font-black text-xs border border-amber-300">[현장 확인 필요${label ? ': ' + esc(label) : ''}]</span>`;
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
                <div class="space-y-4 text-sm text-slate-800 leading-relaxed max-w-[820px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-xs font-black text-[#003891]">최가네부동산공인중개사사무소 · 공인중개사법 시행규칙 서식 기반 실무 초안</div>
                            <h4 class="text-xl font-black text-[#0B2545] mt-1">${esc(formKindTitle)}</h4>
                        </div>
                        <div class="text-right text-xs text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 w-36 text-left border-r border-slate-300">소재지</th><td class="p-2.5" colspan="3">${fieldHtml(f.address, '지번/도로명')} ${f.floor ? '(' + esc(f.floor) + ')' : fieldHtml('', '층·호수')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">건축물대장 용도</th><td class="p-2.5 border-r border-slate-300">${fieldHtml(f.usage, '건축물대장 확인')}</td><th class="bg-slate-100 p-2.5 w-32 text-left border-r border-slate-300">사용승인일</th><td class="p-2.5">${fieldHtml(f.approval, '사용승인일')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">전용면적</th><td class="p-2.5 border-r border-slate-300">${fieldHtml(f.exclu, '전용면적')}</td><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">공급/연면적</th><td class="p-2.5">${fieldHtml(f.supply, '공급·연면적')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">주차 / 승강기</th><td class="p-2.5 border-r border-slate-300">${fieldHtml(f.parking, '주차대수·승강기')}</td><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">위반건축물 여부</th><td class="p-2.5">${fieldHtml(f.violation, '건축물대장 변동사항 열람')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">거래예정금액</th><td class="p-2.5" colspan="3">${priceSummaryHtml}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">권리관계 (등기부)</th><td class="p-2.5" colspan="3">소유자: ${fieldHtml(f.owner, '등기부 갑구')} · 근저당/압류/신탁 여부: ${fieldHtml(f.rights, '계약 당일 등기부등본 열람 첨부')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">내부 시설·상태</th><td class="p-2.5" colspan="3">수도·전기·가스·소방·배수·누수·벽면 상태: ${fieldHtml(f.facility, '임대인(매도인) 고지 및 현장 육안 확인')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">법정 중개보수 안내</th><td class="p-2.5" colspan="3"><span class="font-bold text-[#003891]">${esc(fee.note)}</span><div class="text-xs text-slate-500 mt-1">※ 실제 중개보수는 법정 상한요율 범위 안에서 당사자 협의로 결정됩니다.</div></td></tr>
                            <tr><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">특약·전달사항</th><td class="p-2.5" colspan="3">${fieldHtml(f.special, '특약사항 기재')}</td></tr>
                        </tbody>
                    </table>
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        <b>개업공인중개사:</b> 최가네부동산공인중개사사무소 | 대표 최이명 | 등록번호 제27260-2024-00085호 | 대구광역시 수성구 수성동1가 72-3번지 | 010-3548-4000
                    </div>
                </div>
            `;
            plain = `${formKindTitle}\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')}\n2. 용도/승인일: ${fieldPlain(f.usage)} / ${fieldPlain(f.approval)}\n3. 면적: 전용 ${fieldPlain(f.exclu)} / 공급·연면적 ${fieldPlain(f.supply)}\n4. 주차/승강기: ${fieldPlain(f.parking)} / 위반건축물: ${fieldPlain(f.violation, '건축물대장 확인')}\n5. 거래금액: ${priceSummaryPlain}\n6. 권리관계: 소유자 ${fieldPlain(f.owner)} / ${fieldPlain(f.rights, '계약 당일 등기부 열람 첨부')}\n7. 내부 시설·상태: ${fieldPlain(f.facility, '현장 확인')}\n8. 법정 중개보수 상한: ${fee.note}\n9. 특약사항: ${fieldPlain(f.special)}\n\n최가네부동산공인중개사사무소 (제27260-2024-00085호 · 010-3548-4000)`;
        } else if (tpl === 'precontract') {
            html = `
                <div class="space-y-4 text-sm text-slate-800 leading-relaxed max-w-[820px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-xs font-black text-[#003891]">최가네부동산공인중개사사무소 · 분쟁 예방 표준 양식</div>
                            <h4 class="text-xl font-black text-[#0B2545] mt-1">가계약금 입금 안내문 · 가계약 약정서</h4>
                        </div>
                        <div class="text-right text-xs text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 w-36 text-left border-r border-slate-300">목적물 표시</th><td class="p-2.5">${fieldHtml(f.address, '소재지')} ${fieldHtml(f.floor, '층/호수')} (전용 ${fieldHtml(f.exclu, '면적')})</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">거래 조건</th><td class="p-2.5">${priceSummaryHtml} ${f.premium ? ' / 권리금: ' + esc(f.premium) : ''}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">가계약금</th><td class="p-2.5 font-black text-[#003891]">${f.prepay > 0 ? fieldHtml(fmtManwon(f.prepay)) : fieldHtml('', '가계약금')} (본계약 체결 시 계약금의 일부로 충당)</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">입금 계좌</th><td class="p-2.5">소유자(${fieldHtml(f.owner, '소유자 성명')}) 명의 계좌: ${fieldHtml(f.facility, '은행명·계좌번호 확인 기재')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">본계약 일시</th><td class="p-2.5">${fieldHtml(f.contractDate, '본계약 기한·장소')}</td></tr>
                        </tbody>
                    </table>
                    <div class="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                        <div class="font-black text-amber-950">📌 가계약 효력 및 해제·반환 약정 (필수 확인)</div>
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
            plain = `[최가네부동산 가계약금 안내 및 약정 정리]\n\n1. 목적물: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')} (전용 ${fieldPlain(f.exclu)})\n2. 거래조건: ${priceSummaryPlain}${f.premium ? ' / 권리금 ' + f.premium : ''}\n3. 가계약금: ${f.prepay > 0 ? fmtManwon(f.prepay) : '[현장 확인 필요]'} (본계약 시 계약금 일부 충당)\n4. 입금계좌: 소유자(${fieldPlain(f.owner)}) 명의 ${fieldPlain(f.facility, '은행·계좌번호 확인')}\n5. 본계약 예정: ${fieldPlain(f.contractDate)}\n\n[가계약 해제·반환 약정]\n- 단순 변심으로 임차인(매수인) 포기 시 가계약금 미반환\n- 임대인(매도인) 일방 파기 시 배액 배상\n- 등기부 중대 하자·위반건축물·관청 인허가 불가 시 원금 전액 반환${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n위 내용 확인 후 입금 부탁드립니다.\n최가네부동산공인중개사사무소 (010-3548-4000)`;
        } else if (tpl === 'premium') {
            html = `
                <div class="space-y-4 text-sm text-slate-800 leading-relaxed max-w-[820px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-xs font-black text-[#003891]">상가건물 임대차보호법 제10조의3 참고 · 실무 초안</div>
                            <h4 class="text-xl font-black text-[#0B2545] mt-1">권리금 (시설 · 영업 양수도) 계약서 초안</h4>
                        </div>
                        <div class="text-right text-xs text-slate-500">작성일: ${today}</div>
                    </div>
                    <table class="w-full border-collapse border border-slate-300">
                        <tbody>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 w-36 text-left border-r border-slate-300">점포 소재지</th><td class="p-2.5">${fieldHtml(f.address, '소재지')} ${fieldHtml(f.floor, '층/호수')} (전용 ${fieldHtml(f.exclu, '면적')})</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">양도인 / 양수인</th><td class="p-2.5">양도인(현 임차인): ${fieldHtml(f.transferor, '권리금 양도인 성명')} / 양수인(신규 임차인): ${fieldHtml(f.tenant, '양수인 성명')}${f.owner ? ` <span class="text-xs text-slate-500">(건물 임대인: ${esc(f.owner)})</span>` : ''}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">권리금 총액</th><td class="p-2.5 font-black text-[#003891]">${fieldHtml(f.premium, '권리금 금액 기재')} (계약금 10% / 잔금 90% · 임대차 잔금일 동시이행)</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">양도 시설·집기</th><td class="p-2.5">현장 인테리어·냉난방기·설비 일체 현 상태 인계 (제외 집기·리스기기 유무: ${fieldHtml(f.facility, '제외 집기·리스기기 유무 확인')})</td></tr>
                        </tbody>
                    </table>
                    <div class="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-2">
                        <div class="font-black text-[#0B2545]">⚖️ 핵심 안전 특약 (분쟁 방지 필수조항)</div>
                        <p><b>제1조 (임대차계약 성립 조건부):</b> 본 권리금 계약은 양수인과 건물 임대인 간의 신규 임대차계약(${priceSummaryHtml})이 정상 체결되는 것을 조건으로 하며, 양수인의 귀책 없이 임대차계약이 성립되지 않을 경우 본 계약은 무효로 하고 양도인은 수령한 권리금(계약금)을 지체 없이 전액 반환한다.</p>
                        <p><b>제2조 (공과금·세금 정산 및 영업권 승계):</b> 잔금일 전일까지 발생한 전기·수도·가스·관리비·통신비·근로자 임금 및 세금 일체는 양도인이 완납·정산하며, 양도인은 기존 사업자 폐업 및 영업신고 지위승계(또는 신규 인허가)에 적극 협조한다.</p>
                        <p><b>제3조 (원상복구 승계 범위):</b> 기존 시설물 인수에 따른 향후 임대차 종료 시 원상복구 범위는 임대인과의 신규 임대차계약서 특약에 따르며, 계약 전 임대인과 사전 확인한다.</p>
                        ${f.special ? `<p><b>제4조 (추가 특약):</b> ${esc(f.special)}</p>` : ''}
                    </div>
                </div>
            `;
            plain = `[권리금(시설·영업 양수도) 계약서 초안]\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor)}\n2. 양도인(현 임차인) / 양수인(신규 임차인): ${fieldPlain(f.transferor, '양도인 성명')} / ${fieldPlain(f.tenant, '양수인 성명')}\n3. 권리금 총액: ${fieldPlain(f.premium, '권리금 금액')}\n4. 양도 시설·제외집기: ${fieldPlain(f.facility, '제외 집기·리스기기 확인')}\n5. 신규 임대차 조건: ${priceSummaryPlain}\n\n[필수 안전 특약]\n- 본 계약은 임대인과의 신규 임대차계약 체결을 조건으로 하며, 양수인 귀책 없이 미체결 시 권리금 계약금 전액 반환.\n- 잔금일 전 공과금·관리비·세금·리스기기 일체 양도인 정산 및 폐업/지위승계 협조.\n- 향후 원상복구 범위는 임대인과 사전 협의 후 신규 임대차계약서에 명시.${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n최가네부동산공인중개사사무소 (010-3548-4000)`;
        } else {
            const items = [
                ['① 공적장부 · 인허가', ['건축물대장 용도(1종/2종 근생·업무·주택)가 희망 업종과 맞는지', '위반건축물(무단증축·불법용도변경) 등재 여부', '관할 구청·보건소 인허가(장애인편의시설·정화조 용량·소방 완비증명) 가능 여부', '집합건물 관리규약상 동일업종 제한·간판 규격 확인']],
                ['② 현장 설비 · 컨디션', ['전기 용량(승압 필요 여부·삼상 전기) 및 급배수·오수관 위치', '냉난방기(천장형/스탠드) 작동 상태 및 소유권 확인', '화장실 위치(내부/외부 남녀구분)·청결·누수 흔적·냄새·방음 확인', '천장고·기둥 위치·실측 전용면적과 도면 일치 여부']],
                ['③ 접근성 · 주차 · 간판', ['자주식/기계식 주차 대수, 무료주차 시간 및 방문객 주차 동선', '승강기 유무·규격(병의원 베드·화물 이동 가능 여부)', '전면 가시성, 주 출입구 동선, 돌출·전면 간판 부착 위치']],
                ['④ 계약 · 비용 협상 포인트', ['보증금·월세(VAT 별도 여부)·관리비 포함 항목(수도/전기/청소)', '렌트프리(인테리어 기간 무상임대) 및 원상복구 기준 사진 촬영', '등기부등본 근저당 채권최고액·신탁원부·선순위 임차인 보증금 합계 확인']]
            ];
            html = `
                <div class="space-y-4 text-sm text-slate-800 leading-relaxed max-w-[820px] mx-auto">
                    <div class="border-b-2 border-[#0B2545] pb-3 flex items-end justify-between">
                        <div>
                            <div class="text-xs font-black text-[#003891]">최가네부동산공인중개사사무소 · 현장 투어 체크표</div>
                            <h4 class="text-xl font-black text-[#0B2545] mt-1">현장 임장(투어) 필수 확인 체크리스트 (A4)</h4>
                        </div>
                        <div class="text-right text-xs text-slate-500">임장일: ${today}</div>
                    </div>
                    <div class="grid grid-cols-2 gap-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                        <div><b>대상 매물:</b> ${fieldHtml(f.address, '소재지')} ${f.floor ? esc(f.floor) : ''}</div>
                        <div><b>조건:</b> ${priceSummaryHtml}</div>
                        <div><b>전용면적:</b> ${fieldHtml(f.exclu, '면적')}</div>
                        <div><b>주차/승강기:</b> ${fieldHtml(f.parking, '현장확인')}</div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        ${items.map(([grp, list]) => `
                            <div class="border border-slate-300 rounded-xl p-3.5 space-y-2">
                                <div class="font-black text-[#0B2545] border-b border-slate-200 pb-1.5">${esc(grp)}</div>
                                ${list.map(t => `<div class="flex items-start gap-2"><span class="inline-block w-4 h-4 border border-slate-400 rounded-xs shrink-0 mt-0.5"></span><span>${esc(t)}</span></div>`).join('')}
                            </div>
                        `).join('')}
                    </div>
                    <div class="border border-slate-300 rounded-xl p-3.5 min-h-[84px]">
                        <div class="text-xs font-bold text-slate-500">📝 현장 메모 / 임대인 협의 요청사항:</div>
                        ${f.special ? `<div class="mt-1 font-bold text-slate-900">${esc(f.special)}</div>` : ''}
                    </div>
                    <div class="text-xs text-slate-500 text-center">최가네부동산공인중개사사무소 · 010-3548-4000</div>
                </div>
            `;
            plain = `[최가네부동산 고객 현장 임장 체크리스트]\n매물: ${fieldPlain(f.address)} ${fieldPlain(f.floor)}\n조건: ${priceSummaryPlain}\n\n` + items.map(([g, l]) => `${g}\n` + l.map(x => `□ ${x}`).join('\n')).join('\n\n') + `\n\n최가네부동산공인중개사사무소 (010-3548-4000)`;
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
                badge.className = 'px-3.5 py-2 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs sm:text-sm font-black shrink-0';
                badge.textContent = `✅ 모든 항목 입력 완료 (${built.verified}개)`;
            } else {
                badge.className = 'px-3.5 py-2 rounded-full bg-amber-50 text-amber-950 border border-amber-300 text-xs sm:text-sm font-black shrink-0';
                badge.textContent = `🛡️ 미기재 보호 중 · 확인 ${built.verified} / 현장확인 필요 ${built.missing}항목`;
            }
        }
    };

    window._fmCopyText = function () {
        copyText(_fmLastPlain, '서식 내용이 복사되었습니다.');
    };

    window._fmPrintA4 = function () {
        if (!_fmLastHtml) return;
        const win = window.open('', '_blank', 'width=900,height=1100');
        if (!win) { toast('팝업이 차단되었습니다. 브라우저 팝업을 허용해 주세요.'); return; }
        win.document.write(`<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>최가네부동산 실무 서식 A4</title>
            <script src="https://cdn.tailwindcss.com"></script>
            <style>@page { size: A4; margin: 14mm; } body { font-family: 'Malgun Gothic','Apple SD Gothic Neo',sans-serif; background:#fff; color:#111; } @media print { .no-print { display:none !important; } }</style>
            </head><body class="p-6">
            <div class="no-print mb-4 flex justify-end gap-2"><button onclick="window.print()" style="background:#003891;color:#fff;padding:10px 18px;border-radius:10px;font-weight:800;font-size:15px;cursor:pointer;border:none;">🖨️ 지금 인쇄 / PDF 저장</button></div>
            ${_fmLastHtml}
            </body></html>`);
        win.document.close();
    };

    // =========================================================================
    // FEATURE 4: 지역 키워드 30일 블로그 스튜디오 (주제별 맞춤 원고 + Gemini 실시간 집필 + PNG 카드)
    // =========================================================================
    const BLOG_PRESETS = [
        { label: '🏥 수성구 병의원 임대', region: '대구 수성구 범어동', niche: '병의원·한의원 개원 임대', target: '개원 준비 원장님' },
        { label: '🏢 대구 무권리 사무실', region: '대구 수성구·동대구역', niche: '20~50평 무권리 사무실 임대', target: '법인 대표님' },
        { label: '🏛️ 대구 꼬마빌딩 매매', region: '대구 달구벌대로·수성구', niche: '꼬마빌딩·상가주택 매매', target: '건물 매수 검토자' },
        { label: '🏠 수성구 아파트·오피스텔', region: '대구 수성구 황금·만촌동', niche: '아파트·주거형 오피스텔 매매·전월세', target: '실거주 수요자' },
        { label: '🏪 1층 무권리 로드상가', region: '대구 중구·달서구', niche: '1층 코너 무권리 상가 임대', target: '창업 준비 사장님' }
    ];

    let _blog30Data = { region: '대구 수성구 범어동', niche: '병의원·한의원 개원 임대', target: '개원 준비 원장님', items: [], selectedDay: 1 };
    let _blogLastRichHtml = '';
    let _blogLastPlain = '';
    let _blogReqSeq = 0;

    function detectBlogMode(niche) {
        const s = String(niche || '');
        if (/꼬마빌딩|통건물|건물\s*매매|상가주택|수익형\s*빌딩/.test(s)) return 'building';
        if (/아파트|오피스텔|전세|전월세|빌라|연립|다세대|실거주|주거/.test(s) && !/상가|사무실|병의원|한의원/.test(s)) return 'residential';
        return 'commercial';
    }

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
        const mode = detectBlogMode(n);

        let templates;
        if (mode === 'residential') {
            templates = [
                ['r01', '📊 시세·실거래', `${r} ${n}, 최근 3개월 실거래 흐름과 호가 차이`, `${shortR} 아파트 실거래가`],
                ['r02', '💡 실무·계약팁', `전세 계약 전 등기부등본·선순위 채권 확인 순서`, `${shortR} 전세 사기 예방`],
                ['r03', '🏢 입지·매물', `${r} 대단지 아파트 vs 역세권 주거형 오피스텔 비교`, `${shortR} 오피스텔 아파트 비교`],
                ['r04', '❓ 실전 Q&A', `"전세보증보험(HUG) 가입이 거절되는 집은 어떤 집인가요?"`, `전세보증보험 가입 조건`],
                ['r05', '🏢 입지·매물', `${r} 주차 넉넉하고 생활 편의시설 가까운 단지 고르는 법`, `${shortR} 주차 편한 아파트`],
                ['r06', '💡 실무·계약팁', `전세 vs 반전세·월세, 요즘 전월세 전환율로 계산해 보기`, `전세 월세 전환율 계산`],
                ['r07', '📊 시세·실거래', `${r} 20평대·30평대·40평대 평형별 예산 감 잡기`, `${shortR} 30평대 시세`],
                ['r08', '💡 실무·계약팁', `잔금일 전입신고와 확정일자, 대항력은 언제 생기나요?`, `전입신고 확정일자 효력`],
                ['r09', '🏢 입지·매물', `${r} 학군·초품아·학원가 라인별 실거주 분위기 정리`, `${shortR} 학군 아파트`],
                ['r10', '❓ 실전 Q&A', `집 가계약금 보내기 전 문자에 꼭 남겨야 할 3줄`, `부동산 가계약금 문자`],
                ['r11', '💡 실무·계약팁', `임대차 퇴거 시 도배·장판·생활기스 원상복구 기준`, `전월세 원상복구 기준`],
                ['r12', '📊 시세·실거래', `${r} 신축 아파트 vs 올수리 구축, 실거주 총비용 비교`, `${shortR} 신축 구축 비교`],
                ['r13', '🏢 입지·매물', `로열동·로열층·남향·판상형, 실제 매도할 때 가격 차이`, `아파트 로열층 기준`],
                ['r14', '❓ 실전 Q&A', `전용면적·공급면적·발코니 확장 실평수 헷갈리지 않는 법`, `아파트 전용면적 계산`],
                ['r15', '💡 실무·계약팁', `신탁 등기된 집 전월세·매매 시 꼭 확인할 신탁원부`, `신탁 부동산 계약 주의`],
                ['r16', '🏢 입지·매물', `${r} 지하철 도보 5분 역세권 단지별 출퇴근 동선 비교`, `${shortR} 역세권 아파트`],
                ['r17', '📊 시세·실거래', `요즘 ${r} 매도인·임대인 가격 조율 분위기와 급매 체크법`, `${shortR} 급매 확인`],
                ['r18', '💡 실무·계약팁', `주거용 오피스텔 전입신고·주택수 포함·취득세 주의사항`, `주거용 오피스텔 세금`],
                ['r19', '❓ 실전 Q&A', `주택임대차 계약갱신요구권(2+2년)과 5% 상한 쉽게 정리`, `전세 계약갱신요구권`],
                ['r20', '🏢 입지·매물', `신혼부부·3~4인 가족이 ${r}에서 많이 찾는 평면 구조`, `${shortR} 신혼집 추천`],
                ['r21', '💡 실무·계약팁', `매매 계약 시 누수·결로·보일러 하자담보책임 특약 정리`, `아파트 매매 하자 특약`],
                ['r22', '📊 시세·실거래', `${r} 인근 3개 동 실거래가·학군·교통 한눈에 비교`, `${shortR} 동별 시세 비교`],
                ['r23', '🏢 입지·매물', `집 보러 갈 때 낮과 밤, 비 오는 날 챙겨볼 현장 체크리스트`, `집 구할 때 체크리스트`],
                ['r24', '❓ 실전 Q&A', `계약 기간 중 중도 퇴거할 때 중개보수와 위약금 기준`, `전월세 중도해지 기준`],
                ['r25', '💡 실무·계약팁', `수압·배수·샷시·결로, 10분 임장으로 집 상태 파악하기`, `구축 아파트 임장 체크`],
                ['r26', '🏢 입지·매물', `후보 단지 3곳 임장 후 가족과 최종 결정하는 비교표`, `${shortR} 아파트 비교`],
                ['r27', '📊 시세·실거래', `요즘 금리에 ${r} 내 집 마련 매매 vs 전세 유지 계산법`, `매매 전세 비교 계산`],
                ['r28', '💡 실무·계약팁', `잔금일 당일 등기부 재열람·관리비 정산·장기수선충당금 정산`, `아파트 잔금일 체크`],
                ['r29', '❓ 실전 Q&A', `포털에 안 올라온 집주인 비공개 매물이 따로 있는 이유`, `${shortR} 비공개 매물`],
                ['r30', '🏢 입지·매물', `${r} ${n} 이번 달 현장 정리 및 맞춤 매물 브리핑 안내`, `${shortR} 부동산 상담`]
            ];
        } else if (mode === 'building') {
            templates = [
                ['b01', '📊 시세·실거래', `${r} ${n}, 최근 토지·상업용 실거래가와 평당가 흐름`, `${shortR} 꼬마빌딩 실거래가`],
                ['b02', '💡 실무·계약팁', `건물 매수 전 건축물대장·위반건축물·이행강제금 확인법`, `꼬마빌딩 건축물대장`],
                ['b03', '🏢 입지·매물', `${r} 대로변 코너 빌딩 vs 먹자골목 상가주택 수익률 비교`, `${shortR} 상가주택 수익률`],
                ['b04', '❓ 실전 Q&A', `"표면 수익률 5%라는데, 실제 순수익은 어떻게 계산하나요?"`, `꼬마빌딩 수익률 계산`],
                ['b05', '🏢 입지·매물', `주차 대수와 승강기 유무가 건물 임대 경쟁력에 미치는 차이`, `대구 건물 주차 기준`],
                ['b06', '💡 실무·계약팁', `만실 건물 vs 공실 있는 건물, 매수 협상과 리모델링 전략`, `공실 꼬마빌딩 매수`],
                ['b07', '📊 시세·실거래', `${r} 10억대·20억대·30억대 이상 예산별 건물 특징 정리`, `${shortR} 20억대 빌딩`],
                ['b08', '💡 실무·계약팁', `건물 매수 시 임대사업자 대출(RTI)·자기자본 계산 순서`, `상가건물 대출 RTI`],
                ['b09', '🏢 입지·매물', `${r} 반경 500m 배후상권과 임차 업종 구성 분석법`, `${shortR} 상권 분석`],
                ['b10', '❓ 실전 Q&A', `건물 매매 가계약금 송금 전 문자에 꼭 남길 3가지 조건`, `건물 매매 가계약금`],
                ['b11', '💡 실무·계약팁', `기존 임차인 임대차 승계와 보증금 공제·명도 특약 주의점`, `건물 매매 임대차 승계`],
                ['b12', '📊 시세·실거래', `노후 건물 리모델링 vs 신축, 공사비와 임대료 상승 폭 비교`, `꼬마빌딩 리모델링 비용`],
                ['b13', '🏢 입지·매물', `도로 폭(접도 조건)과 코너 각지에 따른 건물 가치 차이`, `코너 빌딩 입지 기준`],
                ['b14', '❓ 실전 Q&A', `토지면적·연면적·용적률·건폐율, 건물 스펙 쉽게 읽는 법`, `건폐율 용적률 계산`],
                ['b15', '💡 실무·계약팁', `등기부등본 근저당 말소·신탁건물 매수 시 안전 잔금 구조`, `신탁 건물 매매 주의`],
                ['b16', '🏢 입지·매물', `${r} 역세권·간선도로변 건물 라인별 임차 수요 차이`, `${shortR} 역세권 빌딩`],
                ['b17', '📊 시세·실거래', `요즘 ${r} 건물 매도 호가와 실제 거래가 조율 분위기`, `${shortR} 건물 매매 시세`],
                ['b18', '💡 실무·계약팁', `상가주택 1층 근생·상층 주거 용도비율과 세금(양도세·취득세)`, `상가주택 세금 주의`],
                ['b19', '❓ 실전 Q&A', `개인 명의 vs 법인 명의 건물 매수, 취득세·운영 차이`, `법인 꼬마빌딩 매수`],
                ['b20', '🏢 입지·매물', `병의원·학원이 입점하기 좋은 중형 빌딩의 필수 스펙`, `대구 병의원 빌딩`],
                ['b21', '💡 실무·계약팁', `포괄양수도 계약으로 건물 부가세 부담 줄이는 실무 절차`, `건물 매매 포괄양수도`],
                ['b22', '📊 시세·실거래', `${r} 인근 3개 핵심 권역 평당 토지가·임대료 비교`, `${shortR} 토지 평당가`],
                ['b23', '🏢 입지·매물', `옥상 방수·외벽 누수·정화조·보일러, 노후 건물 현장 점검표`, `노후 건물 매수 점검`],
                ['b24', '❓ 실전 Q&A', `매수 후 기존 세입자 계약갱신요구권(10년)과 임대료 조정`, `상가 임대차 10년 갱신`],
                ['b25', '💡 실무·계약팁', `건물 엘리베이터·전기용량·소방설비 유지보수 고정비 계산`, `빌딩 관리비 유지비`],
                ['b26', '🏢 입지·매물', `후보 건물 3곳 현장 임장 후 최종 매수 결정 비교 기준`, `${shortR} 빌딩 비교`],
                ['b27', '📊 시세·실거래', `상가주택 직접 거주+월세 수익 vs 순수 근생빌딩 비교`, `상가주택 근생빌딩 비교`],
                ['b28', '💡 실무·계약팁', `건물 잔금일 당일 임대차계약서 인수·공과금 정산·등기 체크`, `건물 매매 잔금일 절차`],
                ['b29', '❓ 실전 Q&A', `임차인 동요 때문에 비공개로만 나오는 알짜 건물 매물`, `${shortR} 비공개 빌딩`],
                ['b30', '🏢 입지·매물', `${r} ${n} 이번 달 현장 정리 및 맞춤 수익률 브리핑 안내`, `${shortR} 건물 매매 상담`]
            ];
        } else {
            templates = [
                ['c01', '📊 시세·실거래', `${r} ${n}, 최근 3개월 실거래·임대료 시세 정리`, `${shortR} ${n} 시세`],
                ['c02', '💡 실무·계약팁', `${t}이 계약 전 꼭 봐야 할 건축물대장 3곳`, `${shortR} 건축물대장 확인`],
                ['c03', '🏢 입지·매물', `${r} 대로변 vs 이면도로, ${n} 조건 비교`, `${shortR} ${n} 입지`],
                ['c04', '❓ 실전 Q&A', `"관리비랑 부가세는 따로 내나요?" ${n} 자주 묻는 질문 5가지`, `${n} 관리비 부가세`],
                ['c05', '🏢 입지·매물', `${r} 주차 편한 ${n} 고를 때 현장 체크사항`, `${shortR} 주차 편한 ${n}`],
                ['c06', '💡 실무·계약팁', `무권리 vs 권리금 자리, ${t} 입장에서 따져볼 계산법`, `${shortR} 무권리 권리금`],
                ['c07', '📊 시세·실거래', `${r} 평형대별(20평·30평·50평) 요즘 예산 감 잡기`, `${shortR} 평당 임대료`],
                ['c08', '💡 실무·계약팁', `인테리어 기간 렌트프리(무상임대), 실제로 협의되는 선`, `상가 렌트프리 협의`],
                ['c09', '🏢 입지·매물', `${r} 반경 500m 상권 분위기 — 주변에 적은 업종 정리`, `${shortR} 상권 현황`],
                ['c10', '❓ 실전 Q&A', `가계약금 보내기 전 문자에 꼭 남겨야 할 3줄`, `가계약금 반환 특약`],
                ['c11', '💡 실무·계약팁', `${n} 원상복구 분쟁 피하려면 입주 날 이 사진부터 찍으세요`, `상가 원상복구 기준`],
                ['c12', '📊 시세·실거래', `${r} 신축 vs 구축 ${n}, 초기 비용과 월 고정비 차이`, `${shortR} 신축 구축 비교`],
                ['c13', '🏢 입지·매물', `${r} 1층·중층 간판 위치와 출입구 동선 확인 팁`, `${shortR} 대로변 상가`],
                ['c14', '❓ 실전 Q&A', `전용면적이랑 공급면적 차이, 실평수 헷갈리지 않는 법`, `전용면적 공급면적 차이`],
                ['c15', '💡 실무·계약팁', `등기부등본 근저당·신탁 물건, 계약 전 확인 순서`, `신탁 부동산 계약 주의`],
                ['c16', '🏢 입지·매물', `${r} 역세권 도보 5분 안쪽 라인별 현장 분위기`, `${shortR} 역세권 매물`],
                ['c17', '📊 시세·실거래', `요즘 ${r} ${n} 공실 분위기와 임대인 조율 현황`, `${shortR} 공실 현황`],
                ['c18', '💡 실무·계약팁', `${t}이 미리 챙겨야 할 구청 인허가·소방·장애인편의시설`, `${n} 인허가 확인`],
                ['c19', '❓ 실전 Q&A', `법인 명의 계약 vs 개인사업자 계약, 준비 서류 차이`, `법인 임대차 계약`],
                ['c20', '🏢 입지·매물', `${r} 승강기·내부 화장실 갖춘 중대형 ${n} 조건`, `${shortR} 중대형 ${n}`],
                ['c21', '💡 실무·계약팁', `권리금 계약서에 '임대차 성립 조건' 한 줄이 빠지면 생기는 일`, `권리금 계약서 특약`],
                ['c22', '📊 시세·실거래', `${r} 인근 3개 동 ${n} 시세·접근성 한눈에 비교`, `${shortR} 동별 시세`],
                ['c23', '🏢 입지·매물', `${t}이 실제로 많이 찾는 층수·채광·주차 조건`, `${shortR} ${n} 추천`],
                ['c24', '❓ 실전 Q&A', `중도 해지·계약 갱신요구권, 상가임대차법 쉽게 정리`, `상가 계약갱신요구권`],
                ['c25', '💡 실무·계약팁', `전기 승압·배관·천장고, 인테리어비 아끼는 현장 확인법`, `상가 인테리어 체크`],
                ['c26', '🏢 입지·매물', `${r} 현장 투어 3곳 보고 결정할 때 비교하는 기준`, `${shortR} 매물 비교`],
                ['c27', '📊 시세·실거래', `요즘 금리에 ${r} 매매 vs 월세, 어떻게 결정할까`, `${shortR} 매매 월세 비교`],
                ['c28', '💡 실무·계약팁', `잔금일 당일 등기부 재열람부터 확정일자·사업자등록까지`, `상가 잔금일 순서`],
                ['c29', '❓ 실전 Q&A', `홈페이지에 안 올라온 현장 비공개 매물은 왜 따로 있나요?`, `${shortR} 비공개 매물`],
                ['c30', '🏢 입지·매물', `${r} ${n} 이번 달 현장 정리 및 맞춤 브리핑 안내`, `${shortR} ${n} 부동산`]
            ];
        }

        return templates.map(([topicKey, pillar, title, kw], idx) => ({
            day: idx + 1,
            topicKey,
            pillar,
            title,
            keyword: kw,
            done: false,
            draft: null
        }));
    }

    // 30 genuinely distinct topic-specific local blueprints (zero copy-paste between days!)
    function buildLocalTopicDraft(topic, region, niche, target, linked) {
        const r = region || '대구 수성구';
        const n = niche || '상가·사무실 임대';
        const t = target || '예비 임차인·매수자';
        const shortR = r.replace(/^대구\s*/, '');
        const day = Number(topic && topic.day) || 1;
        const kw = (topic && topic.keyword) || `${shortR} 부동산`;

        // Helper for concise topic blueprint definition
        const spec = (obj) => Object.assign({ source: 'local', linkedPropNo: linked ? linked.propNo : '' }, obj);

        const blueprints = {
            1: spec({
                intro: [
                    `요즘 ${r}에서 ${n} 자리를 찾으시는 분들과 통화해 보면 가장 먼저 나오는 질문이 "실제 거래가 얼마 선에서 이뤄지느냐"입니다. 포털에 올라온 호가만 보면 편차가 워낙 커서 감을 잡기가 쉽지 않거든요.`,
                    `현장에서 계약서를 써보면 온라인 광고 금액과 실제 성사 조건 사이에는 분명한 간극이 있습니다. ${r} 최근 거래 흐름을 기준으로 시세를 현실적으로 읽는 기준을 정리해 드립니다.`
                ],
                calloutTitle: '호가와 실거래가를 비교할 때 먼저 볼 3가지',
                calloutPoints: [
                    `${shortR} 같은 동네라도 대로변·이면도로·층수에 따라 평당 단가 차이가 큽니다.`,
                    `실거래 신고는 계약일로부터 최대 30일 뒤에 올라오므로 직전 3개월 흐름으로 보셔야 합니다.`,
                    `단순 총액보다 전용면적 기준 '평당 단가'로 환산해야 매물 간 비교가 정확해집니다.`
                ],
                tableTitle: `${shortR} 최근 시세 파악 기준표`,
                tableRows: [
                    ['조회 범위', '최근 3~6개월 실거래'],
                    ['비교 단위', '전용면적 평당 단가'],
                    ['호가 괴리', '임대인 조율 여지 확인'],
                    ['제외 항목', '해제거래·특수관계 거래'],
                    ['추가 반영', '관리비·부가세·렌트프리']
                ],
                sections: [
                    { heading: '1. 온라인 호가만 보고 판단하면 헷갈리는 이유', paragraphs: [
                        `포털 매물은 임대인이나 매도인이 희망하는 금액으로 올라오는 경우가 많아, 실제 계약되는 가격보다 다소 높게 형성되어 있는 편입니다. 특히 ${r}처럼 선호도가 높은 구간은 같은 건물 안에서도 층수·방향·인테리어 상태에 따라 월세나 매매가 차이가 꽤 벌어집니다.`,
                        `그래서 저희 사무실에서는 상담을 시작할 때 광고 금액을 그대로 보지 않고, 국토부 실거래가와 직전 계약 사례를 전용 평당 단가로 먼저 나란히 놓고 비교해 드립니다.`
                    ]},
                    { heading: '2. 최근 3개월 실거래 자료를 읽는 실전 요령', paragraphs: [
                        `실거래 데이터에는 해제된 거래나 직거래, 지분 거래가 섞여 있을 수 있습니다. 중위값과 평균값을 같이 보면서 유독 튀는 가격 1~2건은 빼고 보셔야 ${shortR}의 실제 시세 구간이 잡힙니다.`,
                        `임대차 매물이라면 표면 월세만 비교하지 마시고 공용관리비와 부가세, 그리고 공사 기간 렌트프리(무상임대) 조건까지 1년 총비용으로 환산해 보시는 편이 훨씬 정확합니다.`
                    ]},
                    { heading: '3. 현장에서 가격 조율이 되는 매물의 공통점', paragraphs: [
                        `최근 ${r} 현장에서는 공실 기간이 두 달 이상 길어졌거나, 즉시 입주가 가능한 임차인·매수자가 조건을 명확히 제시할 때 임대인 측도 유연하게 협의에 응하는 편입니다.`,
                        `예산 범위와 입주 시기를 먼저 정리해 두시면 투어 당일에 바로 조건 조율까지 이어갈 수 있어 헛걸음을 크게 줄일 수 있습니다.`
                    ]}
                ],
                faqs: [
                    { q: '실거래가에 나온 금액과 현장 호가가 꽤 차이 나는데 왜 그런가요?', a: '실거래가는 1~3개월 전 계약이 뒤늦게 신고되는 경우가 많고, 현재 호가에는 임대인의 기대치나 신축 프리미엄이 반영되기 때문입니다. 최근 계약 사례와 현재 공실 기간을 함께 확인하면 적정 협의선을 잡을 수 있습니다.' },
                    { q: `${shortR}에서 원하는 조건의 최근 실거래만 따로 받아볼 수 있나요?`, a: '네, 찾으시는 동네와 대략적인 평수만 알려주시면 최근 3~6개월 국토부 실거래 요약표와 비교 매물을 링크 한 장으로 정리해서 보내드립니다.' }
                ],
                closing: `${r} ${n} 시세는 숫자 한 줄보다 현장 컨디션과 같이 보셔야 판단이 서는 편입니다. 검토 중인 자리가 적정가인지 궁금하시면 편하게 물어보세요.`
            }),
            2: spec({
                intro: [
                    `마음에 쏙 드는 자리를 보고 급하게 계약부터 진행하려다가, 뒤늦게 구청 인허가가 안 나서 당황하시는 경우가 현장에서 생각보다 자주 생깁니다. 열에 아홉은 계약 전에 건축물대장을 꼼꼼히 안 보셔서 생기는 일입니다.`,
                    `${t} 입장에서 투어 나가기 전, 그리고 계약서에 도장 찍기 전에 건축물대장에서 딱 세 군데만 먼저 확인하셔도 대부분의 낭패를 막을 수 있습니다.`
                ],
                calloutTitle: '계약 전 건축물대장에서 꼭 확인할 3곳',
                calloutPoints: [
                    '1페이지 우측 상단 [위반건축물] 표기 여부부터 가장 먼저 확인하세요.',
                    '전유부 [용도]가 내가 하려는 업종(1종·2종 근생, 업무시설 등)과 맞는지 대조하세요.',
                    '광고에 적힌 평수가 아니라 전유부분 [전용면적(㎡)] 숫자를 직접 평으로 나눠보세요.'
                ],
                tableTitle: '건축물대장 필수 확인 5항목',
                tableRows: [
                    ['위반건축물', '우측 상단 표기 유무'],
                    ['건축물 용도', '1·2종근생/업무/주거'],
                    ['전용면적', '전유부 ㎡ ÷ 3.3058'],
                    ['주차·승강기', '자주식/기계식 대수 확인'],
                    ['사용승인일', '준공연도·노후도 파악']
                ],
                sections: [
                    { heading: '1. 우측 상단 위반건축물 표기(노란 딱지) 여부', paragraphs: [
                        `건물 외관이 아무리 번듯해도 무단 증축이나 불법 용도변경으로 위반건축물에 등재되어 있으면, 업종에 따라 신규 영업신고나 대출 자체가 막히는 경우가 많습니다.`,
                        `특히 ${r}의 구축 근린상가나 상가주택은 옥탑·베란다 확장 부분이 위반으로 잡혀 있는 사례가 간혹 있어, 현장 방문 전에 대장을 먼저 열람해 두는 것이 안전합니다.`
                    ]},
                    { heading: '2. 업종에 맞는 건축물 용도(1종·2종 근생·업무시설)', paragraphs: [
                        `병의원·한의원, 학원, 일반음식점, 사무실은 각각 요구하는 건축물 용도와 면적 기준이 다릅니다. 예를 들어 제1종 근린생활시설과 제2종 근린생활시설, 업무시설 중 어느 쪽에 해당하는지에 따라 인허가 가능 여부가 갈립니다.`,
                        `용도변경이 필요한 자리라면 임대인이 동의해 주는지, 변경 비용과 주차장법 추가 확보 요건이 걸리지 않는지 계약 전에 구청 건축과 확인을 거쳐야 합니다.`
                    ]},
                    { heading: '3. 전유부 전용면적과 정화조·주차대수', paragraphs: [
                        `집합건물은 분양면적(계약면적)과 실제 쓰는 전용면적이 크게 다릅니다. 건축물대장 전유부에 적힌 전용면적(㎡)을 3.3058로 나눈 값이 실제 내 공간의 실평수입니다.`,
                        `또한 음식점이나 카페, 미용실처럼 물 사용량이 많은 업종은 정화조 용량이 부족해 추가 부담금이 생기기도 하니, 대장 하단의 오수처리시설과 주차 대수도 함께 챙겨보셔야 합니다.`
                    ]}
                ],
                faqs: [
                    { q: '건축물대장은 중개사무소에서 미리 떼어 볼 수 있나요?', a: '네, 주소만 있으면 정부24나 세움터를 통해 즉시 열람 가능합니다. 저희는 현장 안내 전에 건축물대장과 등기부등본을 먼저 확인해 인허가 문제가 없는 매물만 추려서 보여드립니다.' },
                    { q: '같은 건물 다른 층에 비슷한 업종이 있으면 용도 확인을 안 해도 되나요?', a: '같은 건물이라도 층마다, 호실마다 건축물대장 용도가 다르게 기재된 경우가 적지 않습니다. 반드시 내가 들어갈 해당 호실의 전유부 대장을 따로 확인하셔야 합니다.' }
                ],
                closing: `건축물대장은 몇 분만 투자해서 확인하면 수천만 원짜리 인허가 사고를 막아주는 가장 확실한 안전장치입니다. 보시는 자리의 용도가 헷갈리시면 주소만 보내주셔도 바로 확인해 드립니다.`
            }),
            3: spec({
                intro: [
                    `${r}에서 ${n} 자리를 알아볼 때 가장 많이 고민하시는 갈림길이 바로 '대로변이냐, 한 블록 안쪽 이면도로냐'입니다. 월세 차이가 꽤 나다 보니 쉽게 결정하기 어렵거든요.`,
                    `무조건 대로변이 정답인 것도 아니고, 월세만 보고 이면도로에 들어갔다가 홍보비가 더 드는 경우도 있습니다. 업종 특성과 방문객 동선에 따라 어떻게 판단하면 좋을지 현장에서 본 사례 기준으로 정리해 드립니다.`
                ],
                calloutTitle: '대로변 vs 이면도로 선택 기준 3가지',
                calloutPoints: [
                    '지나가다 우연히 들어오는 업종은 대로변 1층·코너 노출이 매출에 직결됩니다.',
                    '네이버 검색·예약 방문 비중이 높은 업종은 이면도로 신축·주차 편한 곳이 실속 있습니다.',
                    '대로변과 이면도로의 월세 차액을 매달 온라인 마케팅·주차 지원비와 비교해 보세요.'
                ],
                tableTitle: `${shortR} 대로변 vs 이면도로 비교`,
                tableRows: [
                    ['임대료 수준', '대로변이 25~45% 높음'],
                    ['간판·가시성', '대로변 전면 노출 우위'],
                    ['주차 편의성', '이면 신축이 진입 수월'],
                    ['추천 업종', '워크인 vs 예약·검색형'],
                    ['고정비 부담', '이면도로가 초기 유리']
                ],
                sections: [
                    { heading: '1. 대로변 자리가 월세 값을 하는 경우', paragraphs: [
                        `편의점, 테이크아웃 카페, 약국, 대형 프랜차이즈처럼 유동인구 시선에 바로 걸려야 하는 업종은 대로변 1층이나 횡단보도 앞 코너가 확실히 유리합니다.`,
                        `${r} 주요 간선도로 라인은 차량 통행량과 버스 정류장 배후가 탄탄해, 별도 광고를 크게 돌리지 않아도 간판 자체가 매일 홍보 역할을 해줍니다.`
                    ]},
                    { heading: '2. 한 블록 안쪽 이면도로가 오히려 알짜인 경우', paragraphs: [
                        `반면 예약제로 운영되는 병의원·한의원, 세무·법무·IT 사무실, 전문 학원, 스튜디오 등은 손님들이 네이버 지도나 지인 소개로 찾아오는 비중이 높습니다.`,
                        `이런 업종은 대로변 대비 월세를 30% 안팎 아끼면서도, 이면도로의 더 넓은 전용면적과 여유로운 자주식 주차를 확보하는 편이 장기 운영에서 훨씬 유리한 경우가 많습니다.`
                    ]},
                    { heading: "3. 같은 이면도로라도 꼭 구분해야 할 '먹히는 골목'", paragraphs: [
                        `이면도로라고 다 같지는 않습니다. 대로변에서 꺾어 들어왔을 때 시야가 트이는지, 1층에 활기 있는 업종들이 이어져 있는지, 밤에 어둡지 않은지가 중요합니다.`,
                        `현장을 보실 때는 낮 시간대 한 번, 퇴근 시간대 한 번 두 번 걸어보시면 손님 입장에서 찾아오기 편한 골목인지 바로 감이 옵니다.`
                    ]}
                ],
                faqs: [
                    { q: '대로변 2~3층과 이면도로 1층 중 어디가 나을까요?', a: '방문객 연령대와 간판 비중을 보셔야 합니다. 유모차·어르신 방문이 많거나 워크인 비중이 높으면 이면 1층이 편하고, 넓은 면적과 대로변 간판 신뢰도가 중요하면 승강기 있는 대로변 2~3층이 유리합니다.' },
                    { q: '이면도로에 들어가면 주차 단속 문제는 없나요?', a: '이면도로는 오히려 불법 주정차 단속 카메라가 촘촘한 구역이 많습니다. 길가 주차를 기대하지 마시고 건물 내 자체 주차 대수와 인근 공영주차장 거리를 꼭 확인하셔야 합니다.' }
                ],
                closing: `결국 내 업종 손님이 '지나가다 들르는지, 검색해서 찾아오는지'를 먼저 나누면 입지 선택이 훨씬 단순해집니다. ${shortR} 대로변·이면도로 비교 매물이 필요하시면 편하게 요청해 주세요.`
            }),
            4: spec({
                intro: [
                    `${n} 계약을 처음 진행하시는 분들이 견적서를 받아보고 가장 많이 되묻는 항목이 바로 관리비와 부가세입니다. "월세 200이면 딱 200만 내는 거 아닌가요?"라고 질문하시는 경우가 정말 많거든요.`,
                    `비주거용 임대차는 주거용과 비용 구조가 달라서, 계약 전에 관리비 내역과 부가세 처리 방식을 정확히 알고 들어가셔야 매달 나가는 고정비를 정확히 잡을 수 있습니다.`
                ],
                calloutTitle: '관리비·부가세 계약 전 체크 3가지',
                calloutPoints: [
                    '일반과세자 임대인 건물이라면 월세·관리비에 10% 부가세가 별도로 붙습니다(세금계산서 발급).',
                    '관리비에 수도·전기·냉난방·청소·승강기 유지비 중 무엇이 포함되는지 항목표를 받으세요.',
                    '간이과세자 임대인이나 면세 업종(병의원·학원)은 부가세 환급 여부가 달라집니다.'
                ],
                tableTitle: '관리비·부가세 자주 묻는 5가지',
                tableRows: [
                    ['월세 부가세', '임대인 일반과세 시 10%'],
                    ['면세 업종', '병의원·학원은 환급 불가'],
                    ['정액 관리비', '공용 청소비 등 고정 부과'],
                    ['실비 관리비', '전기·수도 계량기 별도'],
                    ['계약서 기재', 'VAT 별도·관리비 내역']
                ],
                sections: [
                    { heading: '1. 월세 부가세 10%, 누가 내고 돌려받을 수 있나요?', paragraphs: [
                        `임대인이 일반과세자라면 월세와 관리비에 10% 부가세가 별도로 청구되고, 매달 세금계산서를 발급받게 됩니다. 일반과세자 임차인은 이 부가세를 부가세 신고 때 매입세액으로 돌려받을 수 있습니다.`,
                        `다만 병의원·한의원·학원 같은 면세사업자는 부가세 환급이 되지 않기 때문에, 월세 300만 원(VAT 별도)이라면 실제 체감 지출은 매달 330만 원이라는 점을 예산에 반드시 넣으셔야 합니다.`
                    ]},
                    { heading: '2. 정액 관리비 vs 실비 관리비 차이', paragraphs: [
                        `소형 상가나 근생 건물은 월 10~30만 원 정액으로 공용전기·청소·승강기 유지비를 묶어 받는 경우가 많고, 대형 오피스 빌딩이나 지식산업센터는 평당 관리비에 실사용 전기·수도·냉난방비가 별도로 고지됩니다.`,
                        `월세가 저렴해 보여도 평당 관리비가 높거나 중앙냉난방 추가 요금이 붙으면 체감 고정비가 커질 수 있으니, 직전 임차인의 최근 3개월 관리비 고지서를 확인해 달라고 요청하는 것이 가장 정확합니다.`
                    ]},
                    { heading: '3. 계약서에 반드시 적어둘 문구', paragraphs: [
                        `계약서 특약에 '월 차임 및 관리비 부가가치세 별도(또는 포함)' 여부와 '관리비 포함 항목(공용전기·승강기·청소 등) 및 개별 공과금(전기·수도·가스) 임차인 부담'을 명확히 적어두어야 추후 오해가 생기지 않습니다.`,
                        `임대인이 간이과세자인 경우에는 세금계산서 대신 현금영수증이나 이체 확인증으로 비용 처리를 진행하게 되니, 세무 대리인에게 미리 공유해 두시면 깔끔합니다.`
                    ]}
                ],
                faqs: [
                    { q: '면세사업자인데 임대인이 일반과세자면 부가세를 꼭 내야 하나요?', a: '네, 부가세 과세 여부는 임차인이 아니라 임대인의 사업자 유형에 따라 결정됩니다. 그래서 면세 업종 원장님·대표님께서는 부가세 포함 총 월 지출액 기준으로 매물을 비교하시는 것이 안전합니다.' },
                    { q: '입주 전 공실 기간이나 렌트프리 기간에도 관리비는 내야 하나요?', a: '통상 렌트프리 기간은 월세만 면제되고 실비 관리비와 공과금은 임차인이 부담하는 조건이 많습니다. 공사 기간 관리비 처리도 계약 전에 미리 협의해 특약에 적어두시는 게 좋습니다.' }
                ],
                closing: `월세 숫자만 보지 말고 부가세와 관리비까지 합친 '월 실제 고정비'로 비교하면 매물 판단이 훨씬 또렷해집니다. 궁금한 견적이 있으시면 편하게 계산해 드립니다.`
            }),
            5: spec({
                intro: [
                    `대구는 자차 이동 비중이 워낙 높다 보니, ${r}에서 ${n} 자리를 구할 때 손님들이 끝까지 포기하지 못하는 조건 1순위가 바로 주차입니다.`,
                    `막상 현장에 가보면 "주차 가능"이라고 적혀 있는데도 기계식이라 SUV가 안 들어가거나, 입출구가 좁아 손님이 두 번 다시 안 오게 되는 경우도 적지 않습니다. 주차 편한 자리를 고르는 현장 확인 기준을 정리했습니다.`
                ],
                calloutTitle: '현장에서 꼭 따져볼 주차 체크 3가지',
                calloutPoints: [
                    '자주식 주차인지, 기계식(타워) 주차인지부터 확인하세요(대형 SUV·전기차 입고 제한).',
                    '임차인 무료 등록 대수와 방문객 무료 주차 시간(1시간/2시간) 및 추가 주차권 단가를 확인하세요.',
                    '주차장 진출입로 폭과 회전 반경, 대로변에서 바로 진입 가능한 동선인지 직접 차로 들어가 보세요.'
                ],
                tableTitle: '주차장 현장 점검 5항목',
                tableRows: [
                    ['주차 방식', '자주식 우선, 기계식 제원'],
                    ['무료 등록', '호실당 무료 배정 대수'],
                    ['방문 주차', '무료시간·주차권 단가'],
                    ['진출입로', '경사·폭·우회전 진입성'],
                    ['대체 주차', '도보 2분 공영주차장 유무']
                ],
                sections: [
                    { heading: '1. 자주식과 기계식, 실제 방문객 체감 차이', paragraphs: [
                        `요즘 국산 SUV나 대형 세단, 전기차 비중이 크게 늘면서 구축 기계식 주차장은 아예 입고 자체가 거절되는 일이 잦습니다. 출근 시간대나 점심 시간대에 대기 줄이 길어지면 고객 만족도가 바로 떨어집니다.`,
                        `기계식 건물이라면 관리실에 최대 허용 중량(kg)과 전고(높이) 기준을 물어보시고, 가급적 지상·지하 자주식 주차장 비중이 높은 건물을 우선 보시는 편이 운영에 훨씬 수월합니다.`
                    ]},
                    { heading: '2. 무료 주차 대수와 방문객 주차권 비용', paragraphs: [
                        `건물 전체 주차 대수가 넉넉해 보여도, 내 호실에 배정되는 무료 주차가 1대뿐이거나 방문객 주차권을 매달 수십만 원씩 사서 써야 하는 건물도 있습니다.`,
                        `계약 전에 '호실 기본 무료 대수', '추가 월정기 주차 요금', '방문객 할인 주차권 단가' 세 가지 숫자를 관리사무소에 직접 확인해 두셔야 숨은 고정비를 막을 수 있습니다.`
                    ]},
                    { heading: '3. 투어할 때 직접 차를 몰고 들어가 봐야 아는 것들', paragraphs: [
                        `지하주차장 램프가 너무 가파르거나 기둥 간격이 좁으면 초보 운전자나 어르신 방문객이 진입 자체를 꺼리게 됩니다.`,
                        `또 ${shortR} 대로변 건물 중에는 중앙선 때문에 반대편 차선에서 한참 돌아서 들어와야 하는 자리도 있으니, 현장 투어 시 손님 차가 진입하는 동선대로 한 바퀴 돌아보시는 것을 권해드립니다.`
                    ]}
                ],
                faqs: [
                    { q: '건물 내 주차가 부족하면 인근 공영주차장으로 대체해도 괜찮을까요?', a: '도보 1~2분 이내에 대형 공영주차장이나 제휴 주차장이 있고 주차비 지원 안내가 명확하다면 충분히 보완됩니다. 다만 비 오는 날이나 어르신·환자 방문이 많은 업종은 건물 내 자주식 주차가 훨씬 유리합니다.' },
                    { q: '건축물대장 주차대수와 실제 주차 가능 대수가 다를 수 있나요?', a: '네, 겹주차(이중주차) 포함 숫자이거나 일부 구획을 창고·적치물로 쓰는 경우도 있습니다. 대장 숫자만 보지 마시고 평일 낮 시간대에 실제 빈 자리가 어느 정도 남는지 눈으로 확인하셔야 합니다.' }
                ],
                closing: `주차가 편한 자리는 직원 채용부터 단골 확보까지 운영 전반에서 체감 차이가 큽니다. ${r}에서 자주식 주차가 잘 갖춰진 매물만 추려보고 싶으시면 언제든 편하게 문의해 주세요.`
            }),
            6: spec({
                intro: [
                    `창업이나 이전을 준비하실 때 가장 고민되는 선택 중 하나가 '초기 비용 없는 무권리 공실로 들어갈지, 시설이 갖춰진 권리금 있는 자리를 인수할지'입니다.`,
                    `무권리라고 무조건 저렴한 것도 아니고, 권리금이 있다고 무조건 비싼 것도 아닙니다. ${t} 입장에서 손해 보지 않고 숫자로 비교하는 실전 계산법을 정리해 드립니다.`
                ],
                calloutTitle: '무권리 vs 권리금 비교 계산 핵심 3가지',
                calloutPoints: [
                    '무권리 공실은 [철거 + 신규 인테리어 + 공사기간 임대료] 총액으로 계산해야 정확합니다.',
                    '권리금 자리는 인수 후 [추가 수리비 + 퇴거 시 원상복구 부담]까지 합쳐서 비교하세요.',
                    '권리금 회수 기준은 보통 12~18개월 내 순수익으로 회수 가능한지 따져보는 것이 현실적입니다.'
                ],
                tableTitle: '무권리 vs 권리금 비교표',
                tableRows: [
                    ['초기 목돈', '무권리: 공사비 / 권리: 양수금'],
                    ['오픈 속도', '인수 자리가 1~2개월 빠름'],
                    ['시설 상태', '냉난방·배관 연식 확인'],
                    ['원상복구', '기존 시설 철거 책임 주의'],
                    ['회수 기간', '12~18개월 순이익 기준']
                ],
                sections: [
                    { heading: '1. 무권리 공실의 진짜 비용 계산하기', paragraphs: [
                        `무권리 자리는 권리금 부담이 없어 출발이 가벼워 보이지만, 바닥·천장·전기·배관·냉난방기까지 전부 새로 넣어야 한다면 평당 인테리어 비용이 예상보다 크게 불어납니다.`,
                        `특히 30평 기준 설비와 냉난방기까지 새로 시공하면 수천만 원이 훌쩍 넘어가고, 공사하는 1~2개월 동안 매출 없이 준비해야 하므로 렌트프리 협의가 꼭 따라줘야 합니다.`
                    ]},
                    { heading: '2. 권리금 자리가 오히려 이득이 되는 조건', paragraphs: [
                        `반면 나와 같은 업종이나 유사 업종이 운영하던 깔끔한 자리를 합리적인 시설권리금에 인수하면, 신규 시공비의 절반 이하로 줄이면서도 보름~한 달 안에 바로 문을 열 수 있습니다.`,
                        `단, 영업권리금(매출 프리미엄)이 붙어 있다면 말로만 듣지 말고 최근 1년 부가세 과세표준증명원이나 포스(POS) 매출 내역을 직접 확인해 객관적으로 따져보셔야 합니다.`
                    ]},
                    { heading: '3. 권리금 인수 시 절대 놓치면 안 되는 원상복구 폭탄', paragraphs: [
                        `이전 세입자가 해놓은 인테리어를 권리금을 주고 인수할 때, 임대인과 별도 합의를 안 해두면 나중에 내가 나갈 때 '이전 세입자가 설치한 시설까지 전부 철거'해야 하는 일이 생깁니다.`,
                        `계약 전에 임대인에게 원상복구 기준을 확인하고, 기존 시설 철거 범위를 신규 임대차계약서 특약에 명확히 적어두셔야 안전합니다.`
                    ]}
                ],
                faqs: [
                    { q: '무권리인데 이전 세입자가 놓고 간 냉난방기나 칸막이가 있으면 그냥 써도 되나요?', a: '사용은 가능하지만 소유권과 고장 시 수리 책임, 그리고 퇴거 시 철거 의무를 임대인과 명확히 정리해 두어야 합니다. 대개 현 상태 인수·현 상태 반환으로 합의하면 가장 깔끔합니다.' },
                    { q: '권리금 흥정은 보통 어느 선에서 이뤄지나요?', a: '시설 연식과 사용 가능 비품 목록을 하나씩 적어서 감가상각을 따져보면 자연스럽게 합의점이 나옵니다. 철거비를 아끼려는 양도인 상황까지 감안해 객관적으로 조율해 드립니다.' }
                ],
                closing: `무권리와 권리금은 감으로 고르는 게 아니라 '총 초기 투자금 + 오픈 소요 기간 + 원상복구 범위' 세 줄을 나란히 적어보면 답이 바로 나옵니다.`
            }),
            7: spec({
                intro: [
                    `${r}에서 ${n} 자리를 알아보실 때 "20평대랑 30평대, 50평대가 실제 예산 차이가 어느 정도 나나요?"라는 질문을 거의 매일 받습니다. 면적이 1.5배 넓어지면 비용도 딱 1.5배일 것 같지만, 현장에서는 그렇지가 않거든요.`,
                    `보증금·월세뿐 아니라 인테리어·냉난방기·직원 동선까지 평형대별로 체감 비용 구조가 확 달라집니다. ${shortR} 현장 기준으로 20평·30평·50평대 예산 감을 현실적으로 잡아드립니다.`
                ],
                calloutTitle: '20평·30평·50평 예산 잡을 때 먼저 볼 3가지',
                calloutPoints: [
                    '전용 20평대는 소형·1~3인 운영에 적합해 초기 고정비 부담을 최소화할 수 있습니다.',
                    '전용 30평대는 대기공간·상담실·독립 룸을 나누기 시작하는 가장 수요 많은 표준 평형입니다.',
                    '전용 50평대 이상은 월세보다 인테리어·냉난방·관리비·주차 배정까지 종합 예산으로 보셔야 합니다.'
                ],
                tableTitle: `${shortR} 평형대별 예산·구성 감각 비교`,
                tableRows: [
                    ['전용 20평대', '소형·초기 고정비 최소화'],
                    ['전용 30평대', '룸·대기실 분리 표준형'],
                    ['전용 50평대', '다수 인원·중대형 운영'],
                    ['인테리어비', '면적 비례 + 설비·냉난방'],
                    ['숨은 고정비', '평당 관리비·VAT 10%']
                ],
                sections: [
                    { heading: '1. 전용 20평대 — 실속 출발형 예산 감각', paragraphs: [
                        `전용 20평 안팎은 초기 보증금과 월세 부담이 가장 가볍고, 냉난방기 1~2대와 기본 마감만으로도 깔끔하게 세팅할 수 있어 첫 개업이나 소규모 팀에 가장 무난합니다.`,
                        `${shortR} 기준 대로변 신축보다는 역세권 2~4층이나 이면도로 깔끔한 건물에서 가성비 좋은 20평대 매물이 꾸준히 나오는 편입니다. 다만 대기 공간과 룸을 여러 개 쪼개기에는 빠듯할 수 있으니 꼭 필요한 공간 개수부터 적어보셔야 합니다.`
                    ]},
                    { heading: '2. 전용 30평대 — 가장 선호도가 높은 표준 평형', paragraphs: [
                        `전용 30~38평 구간은 리셉션(대기공간), 상담실·진료실·회의실, 직원 탕비공간을 답답하지 않게 배치할 수 있어 ${r}에서 문의가 가장 몰리는 구간입니다.`,
                        `수요가 많은 만큼 조건 좋은 자리는 빠르게 빠지는 편이며, 20평대 대비 월세와 관리비는 올라가지만 공간 활용도와 방문객 신뢰감 면에서 만족도가 가장 높게 나옵니다.`
                    ]},
                    { heading: '3. 전용 50평대 이상 — 총투자금과 렌트프리가 관건', paragraphs: [
                        `전용 50평을 넘어가면 월세 자체도 커지지만, 실제 부담은 평당 관리비·전기 용량·천장형 냉난방기 대수·공사 기간에서 크게 벌어집니다.`,
                        `반면 중대형 평수는 소형보다 대기 임차인 층이 얇기 때문에, 임대인과 보증금·렌트프리(1~2개월 이상)나 바닥·천장 기본 마감 지원을 협의할 여지가 훨씬 넓습니다. 50평대 이상을 보실 때는 1년 총운영비 기준으로 협상 전략을 짜는 것이 유리합니다.`
                    ]}
                ],
                faqs: [
                    { q: '30평이 필요한데 25평짜리 가성비 자리로 줄여도 괜찮을까요?', a: '기둥 위치와 데드스페이스(복도·화장실 면적)에 따라 실사용감이 크게 다릅니다. 반듯한 직사각형 25평이 기둥 많고 꺾인 32평보다 더 넓게 쓰이는 경우도 많으니 도면과 실측으로 비교해 보시는 게 좋습니다.' },
                    { q: '초기 자금 배분은 보증금과 인테리어 비율을 어떻게 잡는 게 안전한가요?', a: '보증금과 인테리어에 가진 자금을 전부 털어 넣기보다, 최소 3~6개월치 월세·관리비·운영 예비비를 반드시 남겨두셔야 초반에 흔들리지 않습니다.' }
                ],
                closing: `평수는 단순히 크기 문제가 아니라 앞으로 몇 년간 감당할 월 고정비와 운영 동선을 정하는 일입니다. 예상 예산과 인원만 알려주시면 ${shortR}에서 가장 맞는 평형대 매물 3~4곳을 추려 비교해 드리겠습니다.`
            }),
            8: spec({
                intro: [
                    `상가나 사무실, 병의원 임대차 계약을 앞두면 거의 빠짐없이 나오는 이야기가 바로 '렌트프리(공사 기간 무상임대)'입니다. "보통 몇 주나 받을 수 있나요?"라고 많이들 물어보시거든요.`,
                    `무작정 두 달, 세 달을 요구하면 임대인이 협상 테이블을 닫아버리기도 하고, 반대로 말 한마디 못 꺼내서 받을 수 있는 기간을 놓치기도 합니다. 대구 현장에서 실제로 합의되는 현실적인 선을 알려드립니다.`
                ],
                calloutTitle: '렌트프리 협상 시 알아두면 좋은 3가지',
                calloutPoints: [
                    '단순 입주·경미한 수리는 1~2주, 본격 인테리어 공사는 3주~1개월이 가장 흔한 협의선입니다.',
                    '전용 40~50평 이상 중대형이나 공실이 길어진 자리는 1.5~2개월 이상도 협의 여지가 생깁니다.',
                    '렌트프리 기간 중 관리비 부담 여부와 중도해지 시 반환 조건을 특약에 꼭 적어야 합니다.'
                ],
                tableTitle: '현장 렌트프리 현실 협의선',
                tableRows: [
                    ['소형 단순입주', '1~2주 내외 협의'],
                    ['일반 인테리어', '3주 ~ 1개월 표준'],
                    ['중대형·장기공실', '1.5~2개월 이상 가능'],
                    ['관리비 처리', '대개 임차인 실비 부담'],
                    ['주의 특약', '중도해지 시 정산 문구']
                ],
                sections: [
                    { heading: '1. 평수·공사 규모별 실제 협의되는 기간', paragraphs: [
                        `20평 안팎의 깔끔한 사무실이나 기존 시설을 활용하는 자리라면 열쇠를 1~2주 미리 받아 정리하는 수준으로 합의되는 경우가 많습니다.`,
                        `반면 바닥·칸막이·배관·인허가까지 필요한 30평 이상 공실은 공사 일정을 근거로 3주~1개월을 요청하는 것이 자연스럽고, 50평 이상이거나 반년 넘게 비어 있던 매물은 임대인도 월세를 깎는 대신 2개월 안팎의 렌트프리로 맞춰주는 경우가 꽤 있습니다.`
                    ]},
                    { heading: '2. 임대인이 흔쾌히 수락하는 요청 방식', paragraphs: [
                        `임대인 입장에서는 월세 단가를 낮추면 건물 전체 시세가 떨어져 부담스러워하지만, 렌트프리는 계약서상 월세를 유지하면서 임차인을 도와줄 수 있어 훨씬 유연하게 받아들입니다.`,
                        `단순히 "한 달 빼주세요"라고 하기보다 "인테리어 도면·시공 일정이 3주, 보건소·구청 인허가가 1주 걸려 총 4주 무상기간을 주시면 제시하신 월세대로 바로 계약하겠습니다"처럼 구체적인 일정과 맞교환하면 성공률이 확 높아집니다.`
                    ]},
                    { heading: '3. 계약서 특약에 반드시 넣어야 할 두 가지', paragraphs: [
                        `첫째, 렌트프리 기간이 임대차 계약 기간(예: 24개월)에 포함되는지 별도인지, 그리고 그 기간의 관리비와 전기·수도요금은 누가 내는지 명확히 적어야 합니다.`,
                        `둘째, 일부 임대인은 임차인이 1년도 안 돼 중도 해지할 경우 렌트프리 금액을 반환한다는 조건을 넣기도 하니, 특약 문구를 도장 찍기 전에 꼭 읽어보셔야 합니다.`
                    ]}
                ],
                faqs: [
                    { q: '렌트프리 대신 월세를 깎는 것과 어느 쪽이 유리한가요?', a: '단기(1~2년) 운영이거나 초기 공사 자금이 빠듯하다면 렌트프리가 체감 도움이 크고, 3~5년 이상 장기 운영 계획이라면 월세 자체를 조금이라도 낮추는 편이 총비용에서 유리합니다.' },
                    { q: '렌트프리 기간에도 보증금 잔금은 미리 다 넣어야 하나요?', a: '대부분 공사 착수(열쇠 인도) 시점에 잔금을 치르거나, 잔금 일부를 먼저 넣고 오픈일(임대료 개시일)에 나머지를 정산하는 방식으로 협의합니다.' }
                ],
                closing: `렌트프리는 '임대인이 들어줄 만한 명분'과 '계약 타이밍'이 맞을 때 가장 잘 풀립니다. 현장 협상 단계에서 조건 조율이 필요하시면 저희가 중간에서 깔끔하게 맞춰드리겠습니다.`
            }),
            9: spec({
                intro: [
                    `좋은 건물을 골라놓고도 반경 500m 안에 똑같은 업종이 이미 스무 곳씩 몰려 있으면 초반 자리 잡기가 몇 배는 힘들어집니다.`,
                    `${r}처럼 상권이 잘 형성된 동네일수록 '어느 업종이 과포화인지, 반대로 배후 수요 대비 의외로 비어 있는 공백 업종이 무엇인지'를 숫자로 먼저 보고 들어가셔야 시행착오를 줄일 수 있습니다.`
                ],
                calloutTitle: '반경 500m 상권 볼 때 꼭 확인할 3가지',
                calloutPoints: [
                    '소상공인 상권정보 기준으로 반경 300m·500m 내 동종 업소 수를 먼저 확인하세요.',
                    '배후 세대·직장인 규모 대비 점포 비중이 낮은 저포화 업종이 초기 안착에 유리합니다.',
                    '병의원·학원은 경쟁점 수뿐 아니라 미입점 진료과·과목 공백을 같이 봐야 정확합니다.'
                ],
                tableTitle: `${shortR} 반경 500m 상권 분석 기준`,
                tableRows: [
                    ['핵심 반경', '도보 4분(300m)~7분(500m)'],
                    ['과포화 점검', '동종 업소 밀집도 확인'],
                    ['공백 업종', '배후 대비 저포화 업종'],
                    ['병의원 체크', '반경 내 0곳 미입점 과목'],
                    ['현장 검증', '점심·저녁·주말 유동 확인']
                ],
                sections: [
                    { heading: '1. 감으로 보는 상권과 데이터로 보는 상권의 차이', paragraphs: [
                        `거리를 잠깐 걸어보면 눈에 잘 띄는 1층 카페나 식당만 많이 보이지만, 실제로 상층부에 어떤 병의원·학원·사무실이 몇 곳이나 영업 중인지 눈대중으로는 놓치기 쉽습니다.`,
                        `소상공인시장진흥공단 실시간 점포 데이터를 반경 500m로 돌려보면 업종별 점포 수와 비중이 한눈에 정리되어, 이미 경쟁이 치열한 업종과 진입 여력이 남은 업종을 객관적으로 가려낼 수 있습니다.`
                    ]},
                    { heading: "2. 주변에 적은 '공백 업종'과 미입점 진료과 찾기", paragraphs: [
                        `${r} 같은 주거·오피스 혼합 상권에서는 음식점이나 카페는 과밀한 반면, 생활 밀착형 서비스나 특정 전문 진료과(이비인후과·소아청소년과·정신건강의학과 등)가 반경 500m 안에 0곳인 구간이 의외로 자주 나옵니다.`,
                        `저희는 매물을 추천드릴 때 반경 500m 업종 분포표와 미입점 진료과 현황을 브리핑에 같이 넣어드려, 입점 타당성을 한 번 더 검증하실 수 있게 돕고 있습니다.`
                    ]},
                    { heading: '3. 데이터 확인 후 반드시 현장에서 볼 2가지', paragraphs: [
                        `숫자상 공백 업종이라도 왜 그동안 안 들어왔는지 현장 이유를 따져봐야 합니다. 건물 주차가 불편하거나, 배후 세대 연령대가 안 맞거나, 대로변 횡단보도로 상권이 끊기는 경우가 있거든요.`,
                        `데이터로 후보를 2~3곳으로 좁힌 뒤, 평일 점심과 퇴근 시간대에 20분씩만 서서 오가는 손님층을 보시면 성공 가능성이 뚜렷하게 보입니다.`
                    ]}
                ],
                faqs: [
                    { q: '아직 매물을 못 정했는데 특정 동네 반경 500m 업종 분포만 먼저 볼 수 있나요?', a: '네, 궁금하신 동명이나 주소만 알려주시면 소상공인 상권정보 실시간 집계 기준으로 반경 300m·500m 업종 분포와 공백 추천 업종을 정리해서 보내드립니다.' },
                    { q: '경쟁 업체가 아예 0곳이면 무조건 좋은 자리인가요?', a: "꼭 그렇지는 않습니다. 업종에 따라서는 병의원이나 학원처럼 2~3곳이 모여 '집객 상권'을 이루는 곳이 오히려 유리할 때도 있어, 배후 인구와 함께 해석하는 것이 정확합니다." }
                ],
                closing: `좋은 입지는 '사람이 많은 곳'이 아니라 '내 손님이 오기 편하고 경쟁이 덜 치열한 곳'입니다. ${shortR} 인근 반경 상권 자료가 필요하시면 언제든 요청해 주세요.`
            }),
            10: spec({
                intro: [
                    `좋은 매물이 나오면 다른 손님에게 놓칠까 봐 일단 가계약금(계약금 일부)부터 급하게 송금하시는 경우가 많습니다. 그런데 막상 다음 날 서류에 문제가 생기거나 협의가 틀어졌을 때, 문자 한 줄이 없어서 가계약금을 못 돌려받는 분쟁이 정말 잦습니다.`,
                    `본계약 전 가계약금을 보내실 때는 돈을 먼저 누르지 마시고, 임대인(또는 매도인)과 주고받는 문자·카톡에 딱 3줄만 먼저 남겨두고 입금하셔야 안전합니다.`
                ],
                calloutTitle: '가계약금 송금 전 문자에 남길 필수 3줄',
                calloutPoints: [
                    '① 대상 물건(정확한 주소·호실)과 합의된 핵심 금액(보증금·월세 또는 매매가) 및 잔금일',
                    '② 본계약 체결 예정일과 가계약금 입금 계좌(반드시 소유자 본인 명의 계좌)',
                    '③ 등기부 하자·위반건축물·인허가 불가·임대인 귀책 시 가계약금 전액 즉시 반환 조건'
                ],
                tableTitle: '가계약금 안전 송금 5원칙',
                tableRows: [
                    ['입금 계좌', '등기부상 소유자 본인 명의'],
                    ['물건 특정', '주소·층·호실·금액 명시'],
                    ['본계약 기한', '체결 예정 날짜 기재'],
                    ['반환 특약', '하자·인허가 불가 시 환불'],
                    ['답장 확보', '임대인 "확인/동의" 문자']
                ],
                sections: [
                    { heading: '1. 그대로 복사해서 쓰는 가계약 문자 예시', paragraphs: [
                        `"[가계약 확인] ○○동 ○○번지 ○층 ○호(전용 ○평), 보증금 ○천만원 / 월세 ○만원(부가세 별도), 관리비 ○만원, 잔금일 ○월 ○일 조건으로 본계약은 ○월 ○일 체결 예정입니다."`,
                        `"단, 등기부등본상 권리 하자, 위반건축물, 임차인 희망 업종 인허가 불가, 임대인 사정으로 계약 미체결 시 가계약금 ○백만원은 즉시 전액 반환합니다. 위 내용 확인 부탁드립니다." — 이 문자를 보내고 임대인(또는 위임받은 대리인)의 "네 확인했습니다" 답장을 받은 뒤 송금하셔야 합니다.`
                    ]},
                    { heading: '2. 왜 단순 변심이면 못 돌려받는지 알아두세요', paragraphs: [
                        `법원 판례상 주소·금액·잔금일 같은 중요 사항이 합의된 상태에서 보낸 가계약금은 단순 보관금이 아니라 계약금의 일부로 인정되는 경우가 많습니다.`,
                        `따라서 서류나 인허가 문제 없이 임차인 단순 변심으로 취소하면 돌려받기 어렵습니다. 반대로 위 반환 조건을 명시해 두면, 정당한 사유(신탁·압류·인허가 불가 등)가 발견됐을 때 분쟁 없이 깔끔하게 환불받을 수 있습니다.`
                    ]},
                    { heading: '3. 대리인·중개사 계좌로 먼저 보내지 마세요', paragraphs: [
                        `가계약금은 원칙적으로 등기부등본상 소유자 본인 명의 계좌로 입금해야 합니다. 부득이 가족이나 대리인 계좌로 보내야 한다면 소유자의 위임장과 신분증, 통화 녹음·문자로 위임 사실을 먼저 확인하셔야 합니다.`,
                        `바쁜 현장에서 몇 분 아끼려다 몇 백만 원 분쟁으로 이어지는 경우가 많으니, 송금 버튼 누르기 전 3분만 투자해 문자부터 주고받으세요.`
                    ]}
                ],
                faqs: [
                    { q: '가계약금은 보통 얼마 정도 보내는 게 적당한가요?', a: '법으로 정해진 금액은 없지만, 상가·사무실 임대차는 통상 100만~300만 원(또는 계약금의 10~20%), 매매는 500만~1,000만 원 선에서 협의하는 경우가 많습니다.' },
                    { q: '인허가 확인이 2~3일 걸리는데 그사이에 매물이 나갈까 봐 걱정됩니다.', a: '문자 특약에 "○월 ○일까지 관할 구청 인허가 가능 여부 확인 후 본계약 진행, 불가 시 전액 반환"이라고 명시해 두시면 안전하게 물건을 잡아두고 확인하실 수 있습니다.' }
                ],
                closing: `가계약금은 계약의 시작인 만큼 말로만 약속하지 말고 문자로 흔적을 남기는 습관이 가장 중요합니다. 계약 전 문구 정리가 필요하시면 저희가 바로 작성해 드립니다.`
            }),
            11: spec({
                intro: [
                    `임대차 계약을 마치고 몇 년 뒤 퇴거할 때 가장 얼굴 붉히는 일이 바로 '원상복구 범위' 분쟁입니다. 들어올 때부터 바닥이 까져 있었는데 나갈 때 새것처럼 해놓고 나가라는 이야기를 듣는 경우도 있거든요.`,
                    `이런 분쟁을 가장 확실하게 막는 방법은 의외로 간단합니다. 인테리어 망치질 시작하기 전, 입주 첫날 휴대폰으로 10분만 찍어두는 사진과 특약 한 줄이면 됩니다.`
                ],
                calloutTitle: '원상복구 분쟁 막는 입주 첫날 체크 3가지',
                calloutPoints: [
                    '열쇠 받자마자 빈 공간의 바닥·천장·벽면·창호·배관·화장실을 구석구석 사진·영상으로 남기세요.',
                    '찍은 사진은 그날 바로 임대인(또는 중개사) 카톡방에 공유해 날짜 기록을 남겨두세요.',
                    '계약서 특약에 "임차인이 새로 설치한 시설에 한해 원상복구한다"고 범위를 못 박아두세요.'
                ],
                tableTitle: '입주 날 필수 촬영·특약 5항목',
                tableRows: [
                    ['천장·조명', '기존 텍스·노출·냉난방'],
                    ['바닥·벽면', '타일·데코타일 훼손 흔적'],
                    ['배관·화장실', '누수 자국·수전 작동'],
                    ['공유 기록', '임대인 카톡에 당일 전송'],
                    ['특약 문구', '임차인 설치분 한정 복구']
                ],
                sections: [
                    { heading: '1. 이전 세입자 시설을 물려받았을 때가 가장 위험합니다', paragraphs: [
                        `권리금을 주고 들어갔거나 이전 세입자가 남긴 칸막이·바닥·간판을 그대로 쓰는 경우, 특약이 없으면 퇴거 시 임차인이 그 시설까지 전부 철거(올철거)해야 하는 분쟁이 자주 발생합니다.`,
                        `계약 전에 임대인에게 "기존 칸막이와 냉난방기는 현 상태 그대로 인수하고, 퇴거 시에도 내가 추가로 설치한 부분만 철거한다"는 합의를 문서로 남겨두셔야 수백만 원 철거비 폭탄을 피할 수 있습니다.`
                    ]},
                    { heading: "2. 입주 첫날 사진은 '전체 샷 + 하자 클로즈업'으로", paragraphs: [
                        `방 구석에서 대각선 방향으로 전체가 보이게 한 장씩 찍고, 벽지 찢어짐·바닥 얼룩·천장 누수 자국·유리문 경첩 헐거움 같은 기존 흠집은 가까이서 따로 찍어두세요.`,
                        `혼자 앨범에 보관해 두면 나중에 "입주 후에 찍은 거 아니냐"는 말이 나올 수 있으니, 열쇠 인수 당일 임대인이나 중개사 카톡으로 10장 정도 묶어 보내두면 날짜가 확실한 증거가 됩니다.`
                    ]},
                    { heading: '3. 퇴거 전 철거 견적은 최소 2곳 이상 비교하세요', paragraphs: [
                        `나중에 퇴거할 시점이 오면 임대인과 현장에서 만나 "어디까지 철거하면 보증금을 바로 돌려주실지" 항목별로 먼저 확인받은 뒤 철거 업체를 불러야 두 번 일하지 않습니다.`,
                        `특히 간판 철거 후 외벽 실리콘 마감이나 에어컨 배관 구멍 마감처럼 사소한 마무리 때문에 잔금 정산이 미뤄지는 일이 많으니 체크리스트로 하나씩 지워가며 정리하세요.`
                    ]}
                ],
                faqs: [
                    { q: '시간이 지나 자연스럽게 낡은 도배나 바닥 변색도 원상복구 대상인가요?', a: '법원 판례상 통상적인 사용에 따른 자연 마모나 변색은 임차인의 원상복구 의무에 포함되지 않습니다. 다만 상가·사무실은 인테리어 구조물 철거가 핵심이라 입주 전 상태 사진이 결정적입니다.' },
                    { q: '임대인이 퇴거할 때 원상복구 대신 원복비를 현금으로 요구하면 어떻게 하나요?', a: '실제 철거 업체 견적서 2곳 이상을 받아 합리적인 금액인지 비교해 보시고, 합의된 금액으로 정산 시 "추가 원상복구 책임 없음"을 영수증·문자로 남겨두시면 깔끔합니다.' }
                ],
                closing: `원상복구는 나갈 때 싸우는 게 아니라 들어갈 때 10분 투자해서 예방하는 일입니다. 저희는 계약 체결 시 입주 상태 기록과 원상복구 특약까지 꼼꼼히 챙겨드리고 있습니다.`
            }),
            12: spec({
                intro: [
                    `${r}에서 ${n} 매물을 둘러보다 보면 결국 두 갈래로 후보가 좁혀집니다. 번쩍거리는 신축 건물에 들어갈지, 아니면 실평수가 넉넉하고 월세가 착한 구축 건물을 고를지입니다.`,
                    `단순히 "새 건물이 좋겠지"로 결정했다가 월 고정비에 숨이 막히기도 하고, 월세만 보고 구축에 들어갔다가 누수·전기공사비로 초기 예산을 다 쓰는 경우도 있습니다. 신축과 구축의 진짜 비용 차이를 정리했습니다.`
                ],
                calloutTitle: '신축 vs 구축 비교 시 따져볼 3가지',
                calloutPoints: [
                    '신축은 주차·승강기·외관 신뢰도가 높은 대신 평당 임대료와 관리비가 높고 전용률이 낮습니다.',
                    '구축은 같은 예산으로 실평수를 20~30% 넓게 쓸 수 있지만, 설비·전기·냉난방 점검이 필수입니다.',
                    '초기 공사비 + 2년치 월세·관리비를 합쳐 총비용으로 비교하면 내게 맞는 쪽이 바로 보입니다.'
                ],
                tableTitle: `${shortR} 신축 vs 구축 실비용 비교`,
                tableRows: [
                    ['월세·관리비', '신축 높음 / 구축 20~35%↓'],
                    ['전용률', '신축 55~65% / 구축 75%↑'],
                    ['주차·승강기', '신축 자주식·대형 우위'],
                    ['초기 설비비', '구축은 전기·배관 점검'],
                    ['외관·신뢰감', '신축 유리 / 구축 리모델링']
                ],
                sections: [
                    { heading: '1. 신축 건물의 숨은 비용: 전용률과 평당 관리비', paragraphs: [
                        `신축 빌딩은 로비·복도·지하주차장 같은 공용 공간이 넓고 쾌적한 대신, 계약면적 대비 전용률(실평수 비율)이 55~65% 수준인 경우가 많습니다.`,
                        `관리비가 계약면적(분양평수) 기준으로 부과되는 건물이라면, 실제 쓰는 공간 대비 체감 관리비가 생각보다 높게 나올 수 있으니 '전용 평당 총 고정비(월세+관리비)'로 꼭 환산해 보셔야 합니다.`
                    ]},
                    { heading: '2. 구축 건물에서 꼭 확인해야 할 3가지 리스크', paragraphs: [
                        `준공 15~20년 이상 된 구축은 같은 월세로 훨씬 넓은 실평수를 쓸 수 있는 게 큰 매력입니다. 다만 계약 전에 천장 누수 흔적, 전기 용량(승압 필요 여부), 공용 화장실 관리 상태는 반드시 눈으로 확인해야 합니다.`,
                        `최근에는 외관과 승강기, 공용 화장실을 깔끔하게 대수선(리모델링)한 구축 건물들이 가성비 알짜 매물로 인기가 많습니다.`
                    ]},
                    { heading: '3. 업종에 따라 갈리는 선택 기준', paragraphs: [
                        `초진 환자나 신규 고객의 첫인상이 중요한 피부과·치과·한의원·컨설팅 사무실은 신축이나 리모델링 완료 빌딩이 집객에 유리합니다.`,
                        `반면 내부 작업 공간과 창고 면적이 넓어야 하거나, 온라인 주문·단골 비중이 높은 업종은 월 고정비를 아낄 수 있는 구축 실속형 자리가 순수익 면에서 훨씬 유리한 경우가 많습니다.`
                    ]}
                ],
                faqs: [
                    { q: '신축 첫 입주(분양 상가)는 인테리어 비용이 더 적게 드나요?', a: '바닥·천장·냉난방기가 미시공 상태(무옵션 공실)로 나오는 경우가 많아 오히려 초기 공사비가 더 들 수 있습니다. 천장 텍스와 냉난방기 설치 지원 여부를 꼭 확인하세요.' },
                    { q: '구축 건물에서 냉난방기가 노후되면 임대인이 교체해 주나요?', a: '대부분 전 임차인이 쓰던 기기를 그대로 넘겨받는 형태라 임대인이 무상 교체해 주지 않는 경우가 많습니다. 투어할 때 전원을 직접 켜서 냉방·소음·누수를 확인하셔야 합니다.' }
                ],
                closing: `신축과 구축은 장단점이 뚜렷하니 2년 총비용 표를 한 번만 그려보면 훨씬 냉정하게 고를 수 있습니다. ${shortR} 신축·리모델링 구축 비교 투어가 필요하시면 편하게 말씀해 주세요.`
            }),
            13: spec({
                intro: [
                    `같은 ${r} 건물이라도 어떤 호실은 멀리서도 한눈에 띄어 손님이 자연스럽게 들어오고, 어떤 호실은 바로 코앞에 있는데도 "여기가 입구 맞나요?" 하며 헤매게 됩니다.`,
                    `막상 인테리어를 다 끝내고 간판을 달려고 할 때 관리규약이나 구청 규격 때문에 못 달게 되는 일도 적지 않습니다. 계약 전에 간판 위치와 출입구 동선을 확인하는 현장 팁을 정리했습니다.`
                ],
                calloutTitle: '간판·출입구 동선 계약 전 체크 3가지',
                calloutPoints: [
                    '1층은 전면 폭(가로 길이)과 보행자 시야를 가리는 가로수·전봇대·정류장 위치를 확인하세요.',
                    '2층 이상 중층은 외부 돌출·전면 간판 부착 자리와 1층 엘리베이터 로비 안내판 배정을 확인하세요.',
                    '건물 관리규약상 간판 크기·색상 제한과 기존 간판 철거 책임을 미리 확인해야 합니다.'
                ],
                tableTitle: '간판·동선 현장 확인 5항목',
                tableRows: [
                    ['전면 폭', '1층은 가로 노출 폭이 핵심'],
                    ['시야 방해', '가로수·정류장·전봇대'],
                    ['중층 간판', '외벽 부착 자리 배정 유무'],
                    ['승강기 동선', '문 열리면 바로 보이는지'],
                    ['규약·허가', '돌출간판 규격·구청 신고']
                ],
                sections: [
                    { heading: "1. 1층 자리: 면적보다 '전면 가로 폭'을 보세요", paragraphs: [
                        `같은 20평 1층이라도 입구가 좁고 안으로 길쭉한 '토굴형'보다, 도로에 면한 가로 폭이 넓은 자리가 체감 노출 효과가 두 배 이상 큽니다.`,
                        `또 사진으로는 멋져 보여도 현장에 서서 30m 떨어져 바라보면 큰 가로수나 버스 승강장이 간판을 딱 가리고 있는 자리도 많으니, 반드시 건너편 인도에서 한 번 바라보셔야 합니다.`
                    ]},
                    { heading: '2. 2~4층 중층 자리: 1층 로비에서부터 동선을 따라가 보세요', paragraphs: [
                        `중층 매물은 외벽 창문 시트지(선팅)와 돌출 간판이 허락되는지가 핵심입니다. 어떤 신축 빌딩은 건물 미관을 이유로 창문 시트지나 돌출 간판을 아예 금지하는 경우도 있습니다.`,
                        `엘리베이터를 타고 올라가 문이 열렸을 때 바로 출입구가 정면으로 보이는 호실인지, 복도를 꺾어 들어가야 하는지도 방문객 첫인상에 큰 차이를 만듭니다.`
                    ]},
                    { heading: '3. 간판 전기 배선과 철거 비용도 미리 체크', paragraphs: [
                        `외벽 간판까지 전기선이 이미 나와 있는지, 새로 따야 하는지에 따라 시공비가 수십만 원 이상 차이 납니다.`,
                        `이전 임차인의 낡은 간판이 외벽에 그대로 걸려 있다면, 새 간판 달기 전에 누가 철거할지 임대인과 사전에 정리해 두어야 작업 당일 마찰이 없습니다.`
                    ]}
                ],
                faqs: [
                    { q: '간판은 아무 크기로나 달아도 되나요?', a: '아니요, 지자체 옥외광고물 조례에 따라 층별·업소당 개수와 크기 제한이 있고 일정 규격 이상은 구청 허가·신고가 필요합니다. 시공 전에 간판 업체와 관리실 규약을 같이 확인하시는 게 안전합니다.' },
                    { q: '2층 이상인데 외벽 간판 자리가 이미 꽉 차 있으면 어쩌나요?', a: '1층 주 출입구 앞 입간판·스탠드 배너나 엘리베이터 내부 안내판, 건물 측벽 잔여 공간 사용 가능 여부를 계약 조건으로 임대인·관리실과 협의해 두셔야 합니다.' }
                ],
                closing: `간판은 한 번 달아두면 매일 24시간 일하는 영업사원입니다. 계약 도장 찍기 전에 건물 건너편에 서서 시야와 간판 자리부터 꼭 확인해 보세요.`
            }),
            14: spec({
                intro: [
                    `"분명 40평이라고 해서 보러 왔는데, 왜 들어가 보니 20평 남짓밖에 안 돼 보이죠?" 현장에서 손님들이 가장 자주 놀라시는 순간이 바로 공급면적(분양면적)과 전용면적을 헷갈리셨을 때입니다.`,
                    `부동산 광고와 건축물대장, 임대차계약서에 적힌 면적 용어가 제각각이다 보니 처음 보시는 분들은 헷갈릴 수밖에 없습니다. 실평수를 정확히 계산하는 법을 쉽게 풀어드립니다.`
                ],
                calloutTitle: '실평수 헷갈리지 않는 핵심 공식 3가지',
                calloutPoints: [
                    '내가 문을 닫고 실제로 쓰는 바닥 넓이는 오직 [전용면적]입니다.',
                    '제곱미터(㎡) 숫자를 3.3058로 나누면 정확한 평수가 나옵니다(예: 100㎡ ≈ 30.2평).',
                    '지식산업센터·대형 빌딩·오피스텔은 전용률이 50% 안팎이라 분양평수의 절반만 실평수인 경우가 많습니다.'
                ],
                tableTitle: '면적 용어·전용률 한눈에 정리',
                tableRows: [
                    ['전용면적', '내가 실제 쓰는 내부 실평수'],
                    ['공용면적', '복도·계단·로비·주차 지분'],
                    ['계약면적', '전용 + 공용(관리비 기준)'],
                    ['평수 환산', '㎡ ÷ 3.3058 (× 0.3025)'],
                    ['유형별 비율', '근생 70~85% / 빌딩 50~60%']
                ],
                sections: [
                    { heading: '1. 전용면적·공급면적·계약면적, 딱 한 줄 구분', paragraphs: [
                        `전용면적은 출입문 안쪽에서 내가 단독으로 쓰는 순수 내부 공간입니다. 여기에 같은 층 복도와 엘리베이터 홀을 더하면 공급면적, 지하주차장과 기계실 지분까지 모두 합치면 계약면적(분양면적)이 됩니다.`,
                        `관리비는 대개 '계약면적(평당 ○원)'으로 나오고, 인테리어 견적과 실제 가구 배치는 '전용면적' 기준이므로 두 숫자를 반드시 따로 적어두고 비교하셔야 합니다.`
                    ]},
                    { heading: '2. 왜 건물마다 전용률 차이가 이렇게 큰가요?', paragraphs: [
                        `단독·근생 구축 건물은 로비와 지하주차장이 작아 전용률이 75~85%까지 높게 나옵니다. 반면 지하주차장이 넓고 로비가 쾌적한 신축 대형 빌딩이나 오피스텔, 지식산업센터는 공용 지분이 커서 전용률이 48~58% 수준으로 내려갑니다.`,
                        `그래서 "50평짜리 신축 사무실"이라고 해도 실제 전용면적은 26평인 경우가 흔합니다. 전화로 매물을 문의하실 때도 "전용면적이 몇 평인가요?"라고 딱 짚어 물어보시는 것이 정확합니다.`
                    ]},
                    { heading: '3. 실측할 때 꼭 봐야 할 기둥·서비스 면적', paragraphs: [
                        `전용면적이 30평이어도 한가운데 큰 기둥이 두 개 서 있거나 내부 화장실이 전용면적에 포함되어 있으면 체감 공간이 25평처럼 느껴집니다.`,
                        `반대로 베란다·테라스 같은 서비스 면적이 딸려 있는 호실은 전용면적보다 훨씬 넓게 쓸 수 있으니, 투어할 때 줄자나 레이저 거리측정기로 가로·세로 실측치를 한 번 재보시면 감이 확 잡힙니다.`
                    ]}
                ],
                faqs: [
                    { q: '단독 건물이나 통상가(일반건축물)에는 전용면적이 따로 안 적혀 있던데요?', a: '네, 호실 구분이 없는 일반건축물은 대장에 층별 바닥면적(연면적)으로만 표시됩니다. 계단·화장실 같은 공용 부분을 제외하고 실제 사용하는 층 바닥면적을 기준으로 계산합니다.' },
                    { q: '평당 월세나 평당 매매가는 어떤 면적으로 나누는 게 맞나요?', a: '비교 대상이 헷갈리지 않으려면 모든 매물을 동일하게 [전용면적(실평수)]으로 나눠 비교하시는 것이 가장 공정하고 정확합니다.' }
                ],
                closing: `면적은 숫자를 한 번만 제대로 구분해 두면 매물 10곳을 보더라도 눈속임 없이 정확하게 비교할 수 있습니다. 저희 매물 안내표에는 전용면적과 계약면적을 항상 함께 적어드립니다.`
            }),
            15: spec({
                intro: [
                    `계약을 앞두고 등기부등본을 떼어봤는데 '근저당권' 숫자가 크거나, 소유자 이름에 개인이 아니라 '○○자산신탁'이라고 적혀 있으면 덜컥 겁부터 나기 마련입니다.`,
                    `근저당이나 신탁이 걸려 있다고 무조건 위험한 매물은 아니지만, 확인 순서를 건너뛰고 계약했다가는 보증금을 통째로 날릴 수도 있습니다. 계약 전 등기부 안전 점검 순서를 정리해 드립니다.`
                ],
                calloutTitle: '등기부등본 안전 점검 3단계',
                calloutPoints: [
                    '갑구에서 소유자 일치 여부와 압류·가압류·경매개시결정 등 권리 침해가 없는지 먼저 보세요.',
                    '을구 근저당 [채권최고액 + 선순위 보증금 합계]가 건물 시세의 60~70%를 넘지 않는지 따지세요.',
                    '신탁 물건은 반드시 [신탁원부]를 발급받고 신탁사·우선수익자 임대 동의서를 받아야 합니다.'
                ],
                tableTitle: '등기부 안전 확인 5단계',
                tableRows: [
                    ['표제부', '소재지·면적 대장과 일치'],
                    ['갑구(소유)', '소유자 본인·압류·신탁'],
                    ['을구(대출)', '채권최고액(원금 약120%)'],
                    ['선순위 합계', '대출 + 기존 세입자 보증금'],
                    ['신탁 물건', '신탁원부 + 신탁사 동의서']
                ],
                sections: [
                    { heading: '1. 근저당 채권최고액, 어디까지가 안전선인가요?', paragraphs: [
                        `등기부 을구의 채권최고액은 보통 실제 은행 대출 원금의 120%로 설정됩니다. 여기에 같은 건물에 먼저 들어와 있는 다른 세입자들의 보증금 합계를 더했을 때, 건물 추정 매매가의 60~70% 이하라면 비교적 여유가 있다고 봅니다.`,
                        `다가구 주택이나 통건물 임대차는 등기부에 다른 세입자 보증금이 안 나오므로, 확정일자 부여현황과 전입세대열람내역(또는 임대인 확인서)을 통해 선순위 보증금을 반드시 확인하셔야 합니다.`
                    ]},
                    { heading: '2. 신탁 등기된 건물, 왜 일반 계약처럼 쓰면 안 되나요?', paragraphs: [
                        `등기부 갑구 소유자가 '○○신탁'으로 되어 있다면 법적인 소유권은 위탁자(원래 건물주)가 아니라 신탁회사에 있습니다. 신탁회사의 서면 동의 없이 원래 건물주하고만 계약하고 보증금을 넣으면, 나중에 불법 점유자로 취급돼 보증금을 못 돌려받을 수 있습니다.`,
                        `신탁 물건을 계약할 때는 반드시 등기소에서 '신탁원부'를 떼어 임대 권한이 누구에게 있는지 확인하고, 신탁사(및 우선수익자 은행)의 임대차 동의서를 첨부해 지정된 신탁 계좌로 보증금을 입금해야 안전합니다.`
                    ]},
                    { heading: '3. 계약일·중도금일·잔금일 3번 다 떼어보세요', paragraphs: [
                        `계약할 때는 깨끗했던 등기부에 잔금 치르기 전날 압류나 추가 근저당이 들어오는 사고도 드물지 않습니다.`,
                        `번거롭더라도 계약 당일, 잔금 송금 직전, 그리고 대항력 발생 다음 날까지 등기부 변동 여부를 다시 확인하는 습관이 내 보증금을 지키는 가장 확실한 방법입니다.`
                    ]}
                ],
                faqs: [
                    { q: '잔금으로 기존 근저당을 말소하는 조건으로 계약해도 안전한가요?', a: '실무에서 흔히 진행하는 방식이지만, 잔금 당일 은행에 동행해 직접 상환하고 말소 접수증까지 확인하거나 법무사를 통해 동시 이행하도록 특약을 명확히 넣어야 안전합니다.' },
                    { q: '신탁원부는 인터넷등기소에서도 바로 발급되나요?', a: '인터넷등기소에서 신탁원부 번호를 확인한 뒤 관할 등기소 방문 또는 무인발급기를 통해 발급받을 수 있습니다. 계약 전 미리 요청하시면 저희가 확인 절차를 안내해 드립니다.' }
                ],
                closing: `보증금은 내 소중한 사업 자금이자 생활 기반입니다. 등기부에 낯선 단어가 한 줄이라도 보이면 그냥 넘어가지 마시고 계약 전에 꼭 전문가와 함께 짚어보고 진행하세요.`
            }),
            16: spec({
                intro: [
                    `지도 앱에서 보면 똑같이 "역에서 도보 5분"이라고 나오는데, 막상 현장에 나가보면 어떤 출구 쪽은 점심·저녁 내내 사람이 북적이고 어떤 출구 쪽은 오후 6시만 지나면 썰렁해집니다.`,
                    `${r} 역세권 라인을 중심으로 지도 거리만으로는 안 보이는 '출구별·라인별 현장 분위기 차이'를 짚어드립니다.`
                ],
                calloutTitle: '역세권 도보 5분 라인 볼 때 확인할 3가지',
                calloutPoints: [
                    '지하철 출구별로 주거지 방면, 오피스 방면, 학원가 방면의 유동인구 시간대가 완전히 다릅니다.',
                    '큰 사거리 횡단보도를 한 번 건너야 하는지, 출구에서 신호 없이 바로 이어지는지 확인하세요.',
                    '에스컬레이터·엘리베이터가 있는 출구 쪽이 실제 보행자 통행량이 훨씬 많이 몰립니다.'
                ],
                tableTitle: `${shortR} 역세권 라인 점검 5항목`,
                tableRows: [
                    ['출구 방향', '오피스/주거/학원가 구분'],
                    ['횡단보도', '신호 대기 시 유동 단절'],
                    ['승강설비', '에스컬레이터 출구 쏠림'],
                    ['피크 시간', '출근·점심·저녁·주말 차'],
                    ['버스 환승', '정류장 하차 동선 연계']
                ],
                sections: [
                    { heading: '1. 출구 하나 차이로 달라지는 시간대별 손님층', paragraphs: [
                        `오피스 빌딩이 몰린 출구 쪽은 평일 오전 8시~오후 6시까지는 활기가 넘치지만, 주말에는 한산해지는 특성이 있습니다. 반대로 아파트 대단지로 이어지는 출구 쪽은 퇴근 시간대와 주말 가족 단위 유동이 꾸준합니다.`,
                        `내 업종이 직장인 평일 수요 위주인지, 주말·저녁 주거 수요 위주인지에 따라 같은 역이라도 어느 출구 라인을 잡아야 할지가 완전히 달라집니다.`
                    ]},
                    { heading: "2. 100m 거리보다 무서운 '큰 사거리 횡단보도'", paragraphs: [
                        `직선거리로는 150m밖에 안 돼도 8차선 대로변 횡단보도를 한 번 기다려야 하는 자리는, 출구에서 같은 인도 라인으로 250m 걷는 자리보다 심리적 거리가 훨씬 멀게 느껴집니다.`,
                        `특히 비 오는 날이나 한여름·한겨울에는 횡단보도 앞에서 발걸음이 끊기는 현상이 뚜렷하니, 출구에서 매물까지 직접 걸어보며 신호 대기 횟수를 세어보시는 것이 정확합니다.`
                    ]},
                    { heading: '3. 버스 정류장 환승 동선까지 같이 보세요', paragraphs: [
                        `대구는 지하철 못지않게 시내버스 환승 수요가 큽니다. 지하철 출구 바로 앞 버스 정류장에서 내려 아파트나 직장 방향으로 걸어가는 길목에 있는 자리가 체감 노출이 가장 좋습니다.`,
                        `현장 투어를 잡으실 때는 지하철을 타고 나와 실제 손님처럼 출구에서 매물까지 걸어보시면 지도에서는 안 보이던 상권 흐름이 한눈에 들어옵니다.`
                    ]}
                ],
                faqs: [
                    { q: '역 바로 앞 초역세권 1층과 도보 4분 거리 신축 2층 중 어디가 나을까요?', a: '예산 대비 면적 효율을 봐야 합니다. 테이크아웃·편의점·약국이라면 초역세권 1층이 유리하고, 넓은 공간과 주차가 필요한 병의원·사무실·학원은 도보 3~5분 신축 건물이 훨씬 실속 있는 경우가 많습니다.' },
                    { q: '저녁이나 주말 분위기도 미리 체크해 볼 수 있나요?', a: '계약 전 최종 후보 1~2곳으로 좁혀지면 평일 낮과 저녁, 가능하면 토요일 오후에 한 번씩 들러 조명·주차·보행자 흐름을 직접 보고 결정하시는 것을 권해드립니다.' }
                ],
                closing: `역세권은 숫자 거리보다 '사람이 어느 출구로 나와 어느 방향으로 걷느냐'가 전부입니다. ${r} 역세권 라인별 비교 안내가 필요하시면 편하게 문의해 주세요.`
            }),
            17: spec({
                intro: [
                    `요즘 ${r}에서 ${n} 자리를 알아보시는 분들이 가장 궁금해하시는 분위기 중 하나가 "공실이 꽤 있다던데 임대인들이 조건을 좀 맞춰주나요?"입니다.`,
                    `결론부터 말씀드리면 모든 매물이 다 깎이는 것은 아니지만, 확실히 예전 호황기보다 임대인들도 현실적인 조건 조율에 열려 있는 분위기입니다. 요즘 현장에서 실제로 조율이 잘 되는 포인트와 안 되는 포인트를 정리했습니다.`
                ],
                calloutTitle: '요즘 공실 시장에서 조건 조율 잘 되는 3가지',
                calloutPoints: [
                    '공실이 3개월 이상 이어진 매물은 월세 인하보다 렌트프리·시설 지원 협상이 잘 풀립니다.',
                    '신축 첫 입주나 대형 평수는 보증금 조정·냉난방기 지원 등 초기 부담 완화 협의가 가능합니다.',
                    '막연한 가격 흥정보다 [입주 가능일 + 업종 신뢰도]를 먼저 제시할 때 임대인이 움직입니다.'
                ],
                tableTitle: `${shortR} 요즘 공실·협상 분위기`,
                tableRows: [
                    ['핵심 1층', '우량 자리 여전히 빠른 계약'],
                    ['중층·대형', '공실 길수록 조율 폭 확대'],
                    ['월세 vs 무상', '월세보다 렌트프리 선호'],
                    ['시설 지원', '냉난방·바닥 일부 지원'],
                    ['협상 무기', '빠른 입주·안정 업종']
                ],
                sections: [
                    { heading: '1. 양극화가 뚜렷한 요즘 현장 분위기', paragraphs: [
                        `주차 편하고 컨디션 좋은 ${shortR} 핵심 라인의 알짜 자리는 여전히 나오는 대로 금방 계약됩니다. 반면 주차가 불편하거나 면적이 애매한 자리, 고분양가 신축 상가는 공실 기간이 길어지면서 조건 차이가 크게 벌어지고 있습니다.`,
                        `그래서 요즘 같은 시장에서는 겉으로 보이는 공실 숫자에 휩쓸리기보다, 내가 찾는 조건에 맞는 건물 중 '임대인이 실제로 협상 의지가 있는 매물'을 골라내는 것이 중요합니다.`
                    ]},
                    { heading: '2. 임대인이 월세 인하보다 선호하는 절충 카드', paragraphs: [
                        `건물주 입장에서는 월세를 크게 낮추면 추후 건물 매각 가치나 담보 평가에 영향이 가기 때문에 월세 숫자 자체를 내리는 데는 보수적인 편입니다.`,
                        `대신 공사 기간 렌트프리를 1~2개월 넉넉히 주거나, 천장형 냉난방기 설치·바닥 마감 비용을 일부 보태주는 방식은 훨씬 수월하게 합의되는 경우가 많습니다.`
                    ]},
                    { heading: '3. 협상력을 높이는 임차인의 한 수', paragraphs: [
                        `임대인이 가장 좋아하는 임차인은 '월세 밀리지 않고 오래 운영할 믿음직한 업종과 즉시 입주 가능한 조건'입니다.`,
                        `투어 후 마음에 드는 자리가 생기면 대략적인 사업 계획과 입주 희망일을 명확히 정리해서 제안해 보세요. 막연히 "얼마까지 깎아주시나요?"라고 묻는 것보다 훨씬 좋은 조건을 끌어낼 수 있습니다.`
                    ]}
                ],
                faqs: [
                    { q: '공실이 오래된 자리는 상권이 안 좋아서 비어 있는 걸까요?', a: '상권 문제일 수도 있지만, 분양가가 높아서 임대인이 시세보다 높은 월세를 고집하다 비어 있는 경우도 많습니다. 주변 점포 영업 상태와 임대료 수준을 같이 보면 원인이 바로 보입니다.' },
                    { q: '임대료 조율 요청은 투어 끝나고 언제 하는 게 좋나요?', a: '최종 후보 1~2곳으로 압축된 뒤, 계약 의사가 확실할 때 구체적인 조건안(보증금·월세·렌트프리·입주일)을 한 번에 전달하시는 것이 가장 효과적입니다.' }
                ],
                closing: `공실이 있는 시기일수록 발품과 협상 전략에 따라 같은 건물에서도 조건 차이가 크게 납니다. ${r}에서 조율 여지가 좋은 매물을 찾고 계시면 편하게 상담 요청해 주세요.`
            }),
            18: spec({
                intro: [
                    `계약서 쓰고 인테리어 공사까지 절반쯤 진행했는데, 관할 구청이나 보건소 실사에서 "장애인 경사로가 안 됩니다", "소방 완비증명이 필요합니다"라는 통보를 받으면 공사 일정이 통째로 꼬여버립니다.`,
                    `${t}이 계약 도장 찍기 전에 미리 챙겨야 할 구청 인허가·소방·장애인편의시설 핵심 기준을 현장에서 많이 걸리는 항목 위주로 정리했습니다.`
                ],
                calloutTitle: '계약 전 인허가·소방·편의시설 체크 3가지',
                calloutPoints: [
                    '건축물대장 용도와 면적 합계에 따라 보건소·교육청·구청 인허가 요건이 달라집니다.',
                    '다중이용업소(일정 규모 음식점·학원·고시원 등)는 소방시설 완비증명서가 필수입니다.',
                    '1층 출입구 턱·경사로·장애인 화장실 설치 기준(바닥면적 기준)은 반드시 사전 확인하세요.'
                ],
                tableTitle: '인허가·소방 사전 점검 5항목',
                tableRows: [
                    ['의료·한의원', '보건소 시설기준·주차·승강기'],
                    ['학원·교습소', '교육청 면적·유해업소 거리'],
                    ['음식점·카페', '정화조 용량·위생·소방'],
                    ['소방 완비', '비상구·스프링클러·방염'],
                    ['장애인 편의', '출입구 경사로·점자블록']
                ],
                sections: [
                    { heading: '1. 업종별 관할 기관 사전 문의가 가장 빠릅니다', paragraphs: [
                        `병의원·한의원은 관할 보건소 의약팀, 학원은 교육지원청, 음식점·카페는 구청 위생과, 미용실·네일샵은 공중위생 담당자가 최종 허가권을 쥐고 있습니다.`,
                        `법령 해석이 건물 구조마다 미묘하게 다를 수 있으니, 본계약 전에 해당 주소와 층수, 전용면적을 가지고 관할 담당 주무관에게 전화 한 통만 확인해 두셔도 큰 사고를 100% 막을 수 있습니다.`
                    ]},
                    { heading: "2. 최근 현장에서 가장 자주 걸리는 '장애인편의시설'", paragraphs: [
                        `근린생활시설 바닥면적 기준이 강화되면서, 새로 신축·증축·용도변경하는 일정 면적 이상의 상가·의원·음식점은 1층 주 출입구 단차 제거(경사로)나 장애인 이용 가능 화장실 요건이 까다롭게 적용됩니다.`,
                        `임차 공간 내부만 공사해서는 해결이 안 되고 건물 공용부 출입구 턱을 손대야 하는 경우도 있어, 임대인 동의와 설치 가능 여부를 계약 전에 꼭 확인하셔야 합니다.`
                    ]},
                    { heading: '3. 소방 완비증명과 방염 공사 비용 계산', paragraphs: [
                        `지하층이나 2층 이상에서 일정 면적 이상의 음식점·학원 등을 운영하면 관할 소방서의 안전시설 등 완비증명서를 받아야 영업신고가 나옵니다.`,
                        `비상구 추가 설치, 방염 필름·방염 합판 시공, 유도등·경보기 보강 비용이 수백만 원에서 천만 원 넘게 들 수 있으니, 인테리어 업체와 계약 전 현장 실측을 함께 진행하시는 편이 안전합니다.`
                    ]}
                ],
                faqs: [
                    { q: '같은 층에 학원이나 유해업소가 있으면 인허가가 안 나나요?', a: '네, 교육환경보호구역이나 동일 건물 내 유해업소(유흥주점·일부 성인시설 등) 유무에 따라 학원·교습소 등록이 제한될 수 있어 건물 전체 입점 업종을 먼저 확인해야 합니다.' },
                    { q: '계약서에 인허가 관련 안전장치를 넣을 수 있나요?', a: '네, "임차인의 희망 업종(○○업) 인허가가 건물 자체의 하자 또는 법령상 사유로 불가능할 경우 본 계약을 무효로 하고 계약금 전액을 반환한다"는 특약을 넣으시면 안전합니다.' }
                ],
                closing: `인허가는 '설마 되겠지' 하고 넘어갔다가 가장 큰 비용 손실로 돌아오는 부분입니다. 저희는 업종별 법령 확인과 관할 부서 사전 체크 포인트까지 함께 정리해 드립니다.`
            }),
            19: spec({
                intro: [
                    `사무실이나 상가 계약을 앞두고 "법인 명의로 계약할 때랑 개인사업자 명의로 계약할 때 서류가 많이 다른가요?"라는 문의를 자주 받습니다.`,
                    `당일 계약 자리에 서류 하나가 빠져서 도장을 못 찍거나, 법인 계약인데 임대인이 갑자기 대표자 개인 연대보증을 요구해 당황하는 경우도 있거든요. 법인·개인사업자 계약 준비물과 차이점을 깔끔하게 정리했습니다.`
                ],
                calloutTitle: '법인 vs 개인사업자 계약 핵심 차이 3가지',
                calloutPoints: [
                    '법인 계약은 법인등기부등본·법인인감증명서·법인인감(또는 사용인감계)이 반드시 필요합니다.',
                    '신설 법인이나 소규모 법인은 임대인이 대표이사 개인 연대보증을 요청하는 경우가 많습니다.',
                    '상가임대차보호법상 보증금 보호(대항력)와 세금계산서 발행 명의는 사업자 등록 기준으로 맞춰야 합니다.'
                ],
                tableTitle: '법인 vs 개인 계약 서류 비교',
                tableRows: [
                    ['개인사업자', '신분증·도장·사업자등록증'],
                    ['법인(대표참석)', '법인등기·인감증명·법인인감'],
                    ['법인(대리인)', '위임장·사용인감계·재직증명'],
                    ['연대보증', '신설 법인 시 대표 보증 협의'],
                    ['비용 처리', '계약 명의와 사업자 일치']
                ],
                sections: [
                    { heading: '1. 법인 명의 계약 시 당일 챙겨야 할 서류', paragraphs: [
                        `대표이사가 직접 계약 자리에 나오신다면 최근 3개월 이내 발급한 법인등기부등본, 법인인감증명서, 사업자등록증 사본, 법인인감도장, 대표이사 신분증을 준비하시면 됩니다.`,
                        `직원(대리인)이 대신 참석한다면 위 서류에 더해 법인인감이 찍힌 위임장과 사용인감계(사용인감 사용 시), 대리인 신분증을 챙겨오셔야 계약 효력에 문제가 없습니다.`
                    ]},
                    { heading: '2. 법인 설립 전인데 먼저 계약해야 한다면?', paragraphs: [
                        `법인 설립 등기에는 주소지가 필요해서, 임대차계약서를 먼저 써야 하는 경우가 많습니다. 이때는 대표이사 개인 명의로 먼저 계약을 체결하되, 특약에 "법인 설립 완료 후 ○○주식회사로 임차인 명의를 무상 승계(변경)한다"고 적어두시면 됩니다.`,
                        `명의 변경 시 세금계산서 발급 대상과 보증금 반환 주체도 법인으로 깔끔하게 넘어가도록 변경 계약서나 합의서를 남겨두셔야 회계 처리가 꼬이지 않습니다.`
                    ]},
                    { heading: '3. 임대인이 대표자 연대보증을 요구할 때', paragraphs: [
                        `법인 임차인의 경우 폐업 시 보증금 초과 연체나 원상복구 비용 회수가 어려울까 봐 임대인이 대표이사 개인의 연대보증을 요구하는 사례가 꽤 있습니다.`,
                        `무조건 거절하기보다 보증금을 시세대로 충분히 넣거나 보증보험 증권으로 대체하는 방식, 또는 연대보증 한도를 명확히 정하는 방식으로 조율하시면 원만하게 합의되는 편입니다.`
                    ]}
                ],
                faqs: [
                    { q: '법인도 상가건물 임대차보호법의 대항력과 확정일자 보호를 받을 수 있나요?', a: '네, 법인도 사업자등록과 건물 인도, 확정일자를 갖추면 환산보증금 범위 내에서 상가임대차보호법의 보호를 받습니다(10년 갱신요구권·권리금 보호 등은 환산보증금 초과 시에도 적용).' },
                    { q: '공동대표(동업)인 경우 계약서에 어떻게 적나요?', a: '공동 임차인 전원의 성명과 지분 또는 연대 책임을 명시하고 모두 서명·날인해야 추후 동업 종료나 보증금 정산 시 분쟁이 생기지 않습니다.' }
                ],
                closing: `법인 계약은 서류와 명의 승계 특약만 미리 챙겨두면 당일 30분 안에 깔끔하게 마무리됩니다. 설립 전 계약 특약이 필요하시면 미리 양식을 준비해 드리겠습니다.`
            }),
            20: spec({
                intro: [
                    `전용 40~60평 이상 중대형 ${n} 자리를 찾으실 때, 평수와 월세만 보고 투어를 나갔다가 현장에서 바로 탈락시키는 이유가 딱 두 가지 있습니다. 바로 '승강기 규격'과 '화장실 위치'입니다.`,
                    `특히 ${r}에서 고객·환자나 직원 10명 이상이 상주하는 공간을 구하신다면 승강기와 내부 화장실 여부가 운영 만족도를 좌우합니다. 중대형 매물 고를 때 꼭 챙겨야 할 설비 기준을 정리했습니다.`
                ],
                calloutTitle: '중대형 매물 설비 필수 체크 3가지',
                calloutPoints: [
                    '병의원·한의원은 휠체어·베드 이동이 가능한 승강기 규격(15인승 이상 권장)을 확인하세요.',
                    '화장실이 호실 내부에 있는지, 외부 공용이라도 남녀 분리·청소 관리가 잘 되는지 보셔야 합니다.',
                    '중대형은 1개 호실 통임대인지, 2~3개 호실을 터서 쓰는 합병 구조인지도 꼭 확인하세요.'
                ],
                tableTitle: '중대형 매물 핵심 스펙 5가지',
                tableRows: [
                    ['승강기 규격', '15인승 이상·대기시간 확인'],
                    ['화장실 구조', '내부 남녀분리 or 층별 청결'],
                    ['천장·냉난방', '시스템에어컨 구역 분리'],
                    ['호실 구성', '단일 호실 vs 다호실 합병'],
                    ['보안·출입', '층별 단독 사용·카드키']
                ],
                sections: [
                    { heading: "1. 승강기: 단순히 '있음'이 아니라 규격과 대수를 보세요", paragraphs: [
                        `8~9인승 소형 승강기 1대만 있는 건물은 출퇴근·점심 시간대에 대기 줄이 길어지고, 유모차나 휠체어를 탄 방문객이 타기 불편합니다.`,
                        `특히 정형외과·내과·요양 관련 업종이나 짐 이동이 잦은 사무실은 승강기 내부 깊이와 출입문 폭을 직접 확인하셔야 개업 후 민원이 생기지 않습니다.`
                    ]},
                    { heading: '2. 내부 화장실 vs 외부 공용 화장실 장단점', paragraphs: [
                        `호실 안에 전용 화장실이 있으면 보안과 청결 관리가 편하지만, 그만큼 전용면적에서 2~3평이 빠지고 청소와 소모품을 직접 관리해야 합니다.`,
                        `반면 층별 공용 화장실이라도 관리실이 매일 청소해 주고 남녀가 깔끔하게 분리된 신축 빌딩이라면 전용면적을 100% 실공간으로 쓸 수 있어 오히려 만족도가 높습니다. 투어할 때 반드시 화장실 문을 열어 직접 확인하세요.`
                    ]},
                    { heading: '3. 한 층 단독 사용(전층 임대)의 매력', paragraphs: [
                        `전용 50평 이상을 보실 때는 여러 호실이 섞인 대형 빌딩의 일부보다, 중소형 빌딩의 한 층 전체를 단독으로 쓰는 구조가 프라이버시와 간판·동선 면에서 훨씬 유리할 때가 많습니다.`,
                        `엘리베이터에서 내리자마자 바로 우리 공간 로비로 이어지는 동선은 병의원과 법인 사무실 모두에서 선호도가 가장 높습니다.`
                    ]}
                ],
                faqs: [
                    { q: '호실 두 개를 터서 쓰는 경우 원상복구할 때 벽을 다시 세워야 하나요?', a: '네, 임차인이 경계벽을 철거해 합쳤다면 퇴거 시 원상복구 의무가 생길 수 있습니다. 애초에 합쳐진 상태로 인수하는지, 신규 철거인지에 따라 특약을 명확히 남겨야 합니다.' },
                    { q: '내부 화장실을 추가로 신설할 수 있나요?', a: '오수관(PS실) 위치가 멀면 바닥을 높여야 하거나 배수 구배가 안 나와 공사가 불가능할 수 있습니다. 계약 전에 설비 기사와 오수관 위치부터 확인하셔야 합니다.' }
                ],
                closing: `중대형 공간은 한 번 세팅하면 최소 3~5년 이상 쓰시는 만큼, 승강기와 화장실 같은 기본 인프라가 탄탄한 건물을 고르셔야 후회가 없습니다.`
            }),
            21: spec({
                intro: [
                    `기존에 장사하던 가게를 인수하면서 권리금 계약서부터 먼저 작성하는 경우가 현장에서 아주 흔합니다. 그런데 권리금 계약서에 딱 한 줄이 빠져서, 권리금 계약금만 날리고 가게에도 못 들어가는 황당한 사고가 실제로 발생합니다.`,
                    `바로 '임대인과의 신규 임대차계약 체결을 조건으로 한다'는 문구입니다. 권리금(시설·영업 양수도) 계약서 작성 시 반드시 챙겨야 할 안전장치들을 정리했습니다.`
                ],
                calloutTitle: '권리금 계약서 필수 안전 특약 3가지',
                calloutPoints: [
                    '"본 권리금 계약은 임대인과의 신규 임대차계약 체결을 정지조건으로 한다"는 문구를 꼭 넣으세요.',
                    '양수인 귀책 없이 임대차 조건(보증금·월세) 합의가 안 되면 권리금 계약금 전액 반환을 명시하세요.',
                    '양도인의 미납 공과금·관리비·세금·리스기기 승계 여부와 경업금지(인근 동종 재개업 금지)를 적으세요.'
                ],
                tableTitle: '권리금 계약 필수 점검 5항목',
                tableRows: [
                    ['임대차 조건', '신규 임대차 체결 정지조건'],
                    ['계약금 반환', '임대차 불성립 시 전액 환불'],
                    ['시설 목록', '인수 비품·리스기기 별지'],
                    ['미납 정산', '잔금 전 공과금·세금 완납'],
                    ['영업 승계', '폐업신고·지위승계 협조']
                ],
                sections: [
                    { heading: "1. '임대차 성립 조건' 한 줄이 빠지면 생기는 일", paragraphs: [
                        `양도인(기존 세입자)과 권리금 3,000만 원에 합의하고 계약금 300만 원을 먼저 보냈는데, 막상 건물주를 만나보니 "새 세입자한테는 월세를 50만 원 올리겠다"거나 "그 업종은 안 받겠다"고 나오는 경우가 종종 있습니다.`,
                        `이때 권리금 계약서에 '신규 임대차계약이 합의된 조건(예: 보증금 ○천/월세 ○만 이내)으로 체결되지 않으면 권리금 계약은 무효로 하고 계약금 전액을 반환한다'는 조항이 있어야 내 돈을 온전히 돌려받을 수 있습니다.`
                    ]},
                    { heading: '2. 인수 시설 목록표와 리스·렌탈 기기 구분', paragraphs: [
                        `말로만 "가게 안에 있는 거 다 놓고 갈게요"라고 했다가, 잔금 날 가보니 커피머신·냉장고·에어컨이 렌탈이거나 싹 빠져 있는 분쟁도 흔합니다.`,
                        `권리금 계약서 뒷면에 사진과 함께 인수 비품 목록을 적어두고, 정수기·포스기·보안기기·에어컨 중 렌탈이나 할부가 남아 있는 물건은 양도인이 해지할지 양수인이 승계할지 분명히 가려야 합니다.`
                    ]},
                    { heading: '3. 잔금 전 영업신고 지위승계와 행정처분 조회', paragraphs: [
                        `음식점·미용실 등을 지위승계 받으면 기존 업소의 행정처분(영업정지 이력 등)까지 같이 넘어올 수 있습니다. 잔금 전에 관할 구청 위생과에서 행정처분 이력이 깨끗한지 확인하시고, 기존 사업자 폐업신고와 공과금 완납 영수증을 확인한 뒤 권리금 잔금을 치르셔야 안전합니다.`
                    ]}
                ],
                faqs: [
                    { q: '권리금에도 세금(기타소득세·부가세)이 붙나요?', a: '네, 권리금은 양도인의 기타소득(일정 비율 필요경비 인정)에 해당해 원천징수 문제가 생길 수 있고, 시설 양수도 방식에 따라 부가세 처리가 달라집니다. 잔금 전에 세무 대리인과 정산 방식을 맞춰두는 것이 깔끔합니다.' },
                    { q: '양도인이 권리금 받은 뒤 바로 옆 블록에 똑같은 가게를 또 차리면 어쩌나요?', a: '상법상 영업양도인의 경업금지 의무가 있지만, 분쟁을 확실히 막으려면 권리금 계약서 특약에 "양도인은 반경 ○km 이내에서 ○년간 동일 업종을 영위하지 않는다"고 구체적으로 적어두시는 것이 좋습니다.' }
                ],
                closing: `권리금 계약은 임대차 계약과 한 몸처럼 맞물려 돌아가야 안전합니다. 저희 사무실에서는 권리금 계약서와 신규 임대차 계약서를 반드시 조건 연동 특약으로 함께 정리해 드립니다.`
            }),
            22: spec({
                intro: [
                    `${r} 한 동네만 딱 정해서 매물을 찾다 보면 조건에 맞는 자리가 안 나와서 몇 달씩 허비하는 경우가 많습니다. 정작 차로 5분, 지하철 한 정거장만 옆 동네로 눈을 돌려보면 예산은 줄어들고 공간은 훨씬 쾌적한 자리가 숨어 있거든요.`,
                    `${r}과 바로 맞닿은 인근 3개 생활권의 시세·접근성·주차 분위기를 한눈에 비교해 드립니다.`
                ],
                calloutTitle: '인근 3개 동 비교할 때 쓰는 기준 3가지',
                calloutPoints: [
                    '핵심 대표 상권(높은 인지·높은 임대료) vs 인접 생활권(실속 임대료·단골 중심)으로 나누어 보세요.',
                    '지하철 한 정거장 차이로 전용 평당 월세가 20~35%까지 벌어지는 구간을 노려보세요.',
                    '내 고객이 대중교통 위주인지, 자차 방문 위주인지에 따라 유리한 동네가 바뀝니다.'
                ],
                tableTitle: `${shortR} 인접 권역 비교 기준`,
                tableRows: [
                    ['핵심 중심권', '인지도·유동 최고 / 임대료↑'],
                    ['인접 확장권', '도보·1정거장 / 가성비 우수'],
                    ['신규·주거권', '주차 넉넉 / 고정 배후 탄탄'],
                    ['평당가 차이', '권역별 20~35% 편차'],
                    ['선택 전략', '후보 2~3개 동 동시 투어']
                ],
                sections: [
                    { heading: '1. 핵심 중심 상권: 브랜드 인지도와 광역 접근성', paragraphs: [
                        `누구나 이름만 들으면 아는 핵심 상권은 대구 전역에서 찾아오기 쉽고, 광고나 지도 검색에서 '위치 신뢰감'이 가장 높습니다.`,
                        `다만 임대료와 보증금, 주차비 부담이 가장 큰 구간이므로 객단가가 높거나 광역 유입이 꼭 필요한 업종에 가장 잘 어울립니다.`
                    ]},
                    { heading: '2. 한 정거장 옆 인접 생활권: 실속파들이 고르는 구간', paragraphs: [
                        `핵심 상권에서 지하철 한 정거장, 차량 3~5분만 벗어나도 임대료 부담이 눈에 띄게 내려갑니다. 특히 최근 신축 빌딩이나 리모델링 건물이 들어선 인접 동네는 자주식 주차와 넓은 전용면적을 동시에 챙길 수 있어 실속이 큽니다.`,
                        `실제로 ${r}을 목표로 오셨다가 바로 옆 동네의 더 넓고 주차 편한 자리를 보고 만족하며 계약하시는 손님들이 아주 많습니다.`
                    ]},
                    { heading: '3. 투어는 꼭 2~3개 동을 묶어서 한 번에 보세요', paragraphs: [
                        `한 동네 매물만 보면 지금 보고 있는 가격이 싼지 비싼지 비교 기준이 안 생깁니다.`,
                        `같은 예산으로 핵심 동네 1곳, 바로 옆 동네 2곳을 같은 날 연달아 보셔야 "이 돈이면 차라리 여기가 낫겠다"는 확신이 또렷하게 섭니다.`
                    ]}
                ],
                faqs: [
                    { q: '옆 동네로 가면 기존에 생각하던 손님층이 많이 줄어들까요?', a: '대구는 자차 10분 이내를 같은 생활권으로 움직이는 비중이 높습니다. 주차와 접근 도로(달구벌대로·동대구로·신천대로 등)가 연결되어 있다면 한 정거장 차이는 생각보다 장벽이 크지 않습니다.' },
                    { q: '인근 동별 최근 실거래가와 임대료 비교 자료를 받아볼 수 있나요?', a: '네, 비교해 보고 싶으신 2~3개 동네와 희망 평수만 알려주시면 동별 실거래 시세와 현재 진행 가능한 매물을 한 번에 비교 정리해 드립니다.' }
                ],
                closing: `동네 이름에 미리 선을 긋기보다, 같은 예산으로 얻을 수 있는 최선의 공간과 입지를 2~3개 동에서 나란히 비교해 보시는 편이 훨씬 만족스러운 결과로 이어집니다.`
            }),
            23: spec({
                intro: [
                    `현장에서 ${t}들과 수십 차례 투어를 다니다 보면, 결국 최종 계약서에 도장이 찍히는 매물에는 뚜렷한 공통점이 있습니다. 도면 숫자보다 현장에 들어섰을 때의 '층수·채광·주차' 삼박자가 맞는 자리입니다.`,
                    `실제로 요즘 손님들이 가장 많이 찾고 재계약률도 높은 층수·채광·주차 조건을 현장 경험 기준으로 정리했습니다.`
                ],
                calloutTitle: '손님들이 실제로 계약하는 매물 공통점 3가지',
                calloutPoints: [
                    '업종별 황금 층수: 워크인은 1층, 병의원·학원은 2~4층, 사무실은 채광 좋은 중·고층을 선호합니다.',
                    '남향·동향 코너 채광은 공간이 실제 평수보다 넓어 보이고 냉난방비도 아껴줍니다.',
                    '주차는 건물 내 자주식 + 방문객 안내가 단순한 구조일수록 계약 결정이 빠릅니다.'
                ],
                tableTitle: '선호 층수·채광·주차 기준표',
                tableRows: [
                    ['1층 선호', '카페·소매·약국·로드샵'],
                    ['2~4층 선호', '병의원·한의원·학원·뷰티'],
                    ['중·고층 선호', '법인 사무실·세무·IT·스튜디오'],
                    ['채광·방향', '남·동향 코너 양면창 우위'],
                    ['주차 조건', '자주식·무료 1~2시간 지원']
                ],
                sections: [
                    { heading: '1. 업종별로 딱 나뉘는 선호 층수', paragraphs: [
                        `1층은 월세가 가장 높지만 문턱 없이 바로 들어올 수 있어 소매·카페·약국에 필수적입니다. 반면 병의원·한의원·학원은 1층의 높은 임대료를 피하면서도 계단·승강기 접근이 편한 2~4층을 가장 선호합니다.`,
                        `법인 사무실이나 전문직 사무소는 소음이 적고 채광·조망이 트여 있는 5층 이상 중·고층에서 직원 만족도가 훨씬 높게 나옵니다.`
                    ]},
                    { heading: '2. 채광과 창문 방향이 체감 평수를 바꿉니다', paragraphs: [
                        `같은 30평이라도 창문이 한쪽 벽에만 작게 나 있는 자리와, 코너 양면이 통창으로 트여 있는 자리는 들어섰을 때 개방감이 완전히 다릅니다.`,
                        `다만 서향 통창은 여름철 오후 직사광선 때문에 냉방비 부담과 눈부심이 클 수 있으니, 블라인드·열차단 필름 여부와 냉난방기 용량을 같이 보셔야 합니다.`
                    ]},
                    { heading: "3. '조금 덜 화려해도 동선이 편한 자리'가 오래 갑니다", paragraphs: [
                        `화려한 인테리어는 돈으로 바꿀 수 있지만, 층수·채광·승강기·주차 같은 건물 본연의 조건은 들어간 뒤에 바꿀 수가 없습니다.`,
                        `그래서 투어할 때는 벽지나 바닥 상태에 마음을 빼앗기지 마시고, 바꿀 수 없는 건물 기본 조건 3가지부터 점수를 매겨보시는 것이 좋습니다.`
                    ]}
                ],
                faqs: [
                    { q: '지하층이나 반지하 매물은 어떤 업종에 적합할까요?', a: '방음이 필요한 음악·댄스 연습실, 스크린골프, 헬스장, 창고 겸용 작업실처럼 넓은 면적과 낮은 임대료가 중요한 업종에는 지하층이 가성비가 뛰어납니다. 단 습기·환기·소방 비상구는 꼭 확인하셔야 합니다.' },
                    { q: '탑층(최상층) 매물은 주의할 점이 있나요?', a: '층간소음이 없고 뷰가 좋은 장점이 있지만, 구축 건물의 경우 옥상 방수 상태와 여름·겨울 단열(냉난방 효율)을 반드시 점검하셔야 합니다.' }
                ],
                closing: `인테리어는 바꿀 수 있지만 층수·채광·주차는 못 바꿉니다. 현장에서 변하지 않는 기본기부터 탄탄한 자리를 고르시면 운영이 훨씬 편안해집니다.`
            }),
            24: spec({
                intro: [
                    `상가·사무실 임대차 계약을 하고 운영하다 보면 중간에 사정이 생겨 나가야 할 때도 있고, 반대로 장사가 잘돼서 5년, 10년 계속 연장하고 싶을 때도 있습니다.`,
                    `그런데 상가건물 임대차보호법의 갱신요구권 기한과 중도 해지 규칙을 잘못 알고 계셔서, 날짜 하루 차이로 재계약을 놓치거나 불필요한 위약금을 무시는 경우가 적지 않습니다. 꼭 알아두실 핵심만 쉽게 정리했습니다.`
                ],
                calloutTitle: '상가임대차법 꼭 기억할 숫자 3가지',
                calloutPoints: [
                    '임차인의 계약갱신요구권은 최초 임대차 기간을 포함해 총 10년까지 행사할 수 있습니다.',
                    '갱신 요구나 해지 통지는 계약 만료 [6개월 전 ~ 1개월 전] 사이에 반드시 문자로 남기세요.',
                    '계약 갱신 시 임대료·보증금 인상 한도는 환산보증금 범위 내에서 연 5% 이내입니다.'
                ],
                tableTitle: '상가임대차법 핵심 규정 5가지',
                tableRows: [
                    ['갱신요구권', '최초 포함 총 10년 보장'],
                    ['통지 기한', '만료 6개월 전 ~ 1개월 전'],
                    ['증액 상한', '환산보증금 내 연 5% 제한'],
                    ['묵시적 갱신', '자동 연장 / 해지통지 3개월'],
                    ['중도 해지', '원칙적 기간 준수·협의 필요']
                ],
                sections: [
                    { heading: '1. 10년 계약갱신요구권, 날짜를 놓치면 안 됩니다', paragraphs: [
                        `임대료를 3기(3개월분) 이상 연체하거나 무단 전대 같은 중대한 귀책사유가 없다면, 임차인은 최초 계약일로부터 최대 10년까지 계약 갱신을 요구할 수 있습니다.`,
                        `단, 반드시 계약 만료 6개월 전부터 1개월 전 사이에 임대인에게 "계약을 갱신하겠습니다"라는 의사를 문자나 내용증명으로 명확히 전달하셔야 합니다. 이 기간을 그냥 지나치면 묵시적 갱신으로 넘어가거나 조건 분쟁이 생길 수 있습니다.`
                    ]},
                    { heading: '2. 계약 기간 중 중도 해지하고 싶을 때', paragraphs: [
                        `2년 계약을 해놓고 1년 만에 사정이 생겨 나가야 한다면, 계약서에 중도해지 특약이 없는 한 임차인이 일방적으로 해지할 수 없습니다.`,
                        `실무에서는 임대인과 협의해 [다음 임차인을 구해 들어올 때까지 월세·관리비 부담 + 신규 중개보수 부담] 조건으로 원만하게 마무리하는 경우가 일반적입니다. 반대로 묵시적 갱신 상태라면 임차인이 해지 통지를 한 날로부터 3개월 뒤에 효력이 생깁니다.`
                    ]},
                    { heading: '3. 환산보증금 초과 매물도 보호받는 항목이 있습니다', paragraphs: [
                        `대구광역시 기준 환산보증금(보증금 + 월세×100)이 5억 4천만 원을 초과하더라도, 10년 계약갱신요구권·대항력·권리금 회수 기회 보호·3기 연체 해지 규정은 그대로 적용됩니다.`,
                        `다만 환산보증금을 초과하면 5% 증액 상한 제한이 직접 적용되지 않아 주변 시세 기준으로 임대료 협의를 하게 되므로, 계약 전 환산보증금 구간을 미리 계산해 두시는 게 좋습니다.`
                    ]}
                ],
                faqs: [
                    { q: '임대인이 건물 재건축을 이유로 갱신을 거절하면 나가야 하나요?', a: '최초 계약 당시 구체적인 철거·재건축 계획을 사전에 고지했거나, 건물 노후·훼손으로 안전 사고 우려가 있는 등 법이 정한 정당한 사유가 있는 경우에만 거절할 수 있습니다.' },
                    { q: '만료 1개월 전에 깜빡하고 갱신 문자를 못 보냈으면 바로 쫓겨나나요?', a: '임대인도 만료 6개월~1개월 전에 갱신 거절이나 조건 변경 통지를 하지 않았다면, 환산보증금 범위 내에서는 전과 동일한 조건으로 1년간 묵시적 갱신이 이뤄집니다.' }
                ],
                closing: `임대차 법령은 만료일 6개월 전부터 달력에 미리 표시해 두고 문자로 소통하는 것만으로도 대부분의 분쟁을 막을 수 있습니다. 갱신이나 해지 시점이 다가오셨다면 편하게 상담해 주세요.`
            }),
            25: spec({
                intro: [
                    `인테리어 견적을 받아보고 예산보다 수천만 원이 훌쩍 뛰어서 놀라는 경우가 현장에서 정말 많습니다. 자세히 뜯어보면 예쁜 마감재 때문이 아니라 '전기 승압·배관·천장·냉난방' 같은 기반 설비 공사 때문입니다.`,
                    `계약 전에 현장에서 10분만 둘러봐도 불필요한 인테리어 추가 비용을 크게 줄일 수 있는 설비 확인법 3가지를 정리했습니다.`
                ],
                calloutTitle: '인테리어비 아끼는 현장 설비 체크 3가지',
                calloutPoints: [
                    '내 업종 필요 전력(kW)과 현재 호실 분전반 계약 전력을 비교해 승압비 여부를 확인하세요.',
                    '물 쓰는 업종(병의원·카페·미용실·식당)은 급수·배수·오수관 위치와 바닥 타공 가능 여부를 보세요.',
                    '천장 텍스를 한 장 살짝 들어 올려 실제 천장고(층고)와 덕트·스프링클러 높이를 확인하세요.'
                ],
                tableTitle: '인테리어비 절감 설비 점검표',
                tableRows: [
                    ['전기 용량', '분전반 kW·삼상 전기 유무'],
                    ['급배수관', '수도 인입·배수 구배 확인'],
                    ['천장고', '텍스 위 실제 층고·덕트'],
                    ['냉난방기', '기존 기기 용량·작동 상태'],
                    ['철거 범위', '기존 칸막이·바닥 상태']
                ],
                sections: [
                    { heading: '1. 전기 용량과 한전 승압 비용', paragraphs: [
                        `일반 사무실은 기본 5~10kW로도 충분하지만, X-ray·물리치료기·에스프레소 머신·제빙기·대형 냉난방기를 여러 대 돌리는 업종은 15~30kW 이상 삼상 전기가 필요한 경우가 많습니다.`,
                        `건물 전체 여유 전력이 부족하거나 승압 공사를 새로 해야 하면 한전 불입금과 간선 공사비만 수백만 원이 깨지므로, 투어할 때 분전반(두꺼비집)을 열어 메인 차단기 용량부터 확인하셔야 합니다.`
                    ]},
                    { heading: '2. 급배수·오수관 위치와 바닥 레벨', paragraphs: [
                        `진료실 세면대, 싱크대, 샴푸대, 주방을 설치해야 하는데 급배수관이 반대편 벽에 있으면 바닥을 두껍게 띄워 배관을 돌려야 하고 공사비도 크게 늘어납니다.`,
                        `계약 전에 관리실이나 임대인에게 수도 계량기와 배수관(PS실) 위치를 확인하고, 가능하면 인테리어 담당자와 함께 15분만 현장 실측을 다녀오시는 것이 가장 정확합니다.`
                    ]},
                    { heading: '3. 천장 텍스 위를 꼭 한 번 들여다보세요', paragraphs: [
                        `노출 천장으로 깔끔하게 꾸미고 싶어서 계약했는데, 막상 텍스를 뜯어보니 거대한 공조 덕트와 배관이 낮게 지나가서 노출 시공을 포기하는 경우가 흔합니다.`,
                        `또 소방 스프링클러 헤드 위치는 칸막이를 세울 때 소방 법규에 맞춰 증설·이설해야 하므로 천장 구조를 미리 보셔야 예상 외 공사비를 막을 수 있습니다.`
                    ]}
                ],
                faqs: [
                    { q: '전기 승압이나 급배수 인입 비용은 임대인이 내주나요, 임차인이 내나요?', a: '원칙적으로 임차인 업종 특수 설비(증설·배관 이동)는 임차인 부담입니다. 다만 건물 기본 전기 용량이 지나치게 낮거나 공실 기간이 긴 매물은 임대인과 비용 분담을 협의해 볼 수 있습니다.' },
                    { q: '가계약 전에 인테리어 업체를 데려가서 현장을 같이 봐도 되나요?', a: '물론입니다. 오히려 본계약 전에 인테리어 실장님과 함께 20분 정도 현장 실측을 보시고 대략적인 공사비 견적을 확인한 뒤 계약하시는 것이 가장 안전합니다.' }
                ],
                closing: `인테리어 비용은 디자인보다 '건물이 기본 설비를 얼마나 잘 갖추고 있느냐'에서 수천만 원이 갈립니다. 투어 때 설비 체크리스트를 꼭 챙겨가세요.`
            }),
            26: spec({
                intro: [
                    `하루에 ${r} 매물 3~4곳을 연달아 둘러보고 나면, 막상 사무실에 돌아와서는 "아까 두 번째 집이 주차가 편했나, 세 번째 집이 관리비가 쌌나?" 하고 기억이 뒤섞이기 십상입니다.`,
                    `현장 투어를 여러 곳 다니고도 결국 결정을 못 내려 좋은 자리를 놓치지 않도록, 실무에서 가장 효과적인 3곳 비교 정리 기준을 알려드립니다.`
                ],
                calloutTitle: '투어 3곳 보고 깔끔하게 결정하는 3단계',
                calloutPoints: [
                    '투어 나가기 전에 [절대 포기 못 하는 필수 조건 3개]와 [타협 가능한 조건 2개]를 먼저 정하세요.',
                    '매물마다 외관·입구·내부·주차장 4장만 순서대로 찍고 메모 한 줄씩 남겨두세요.',
                    '월세·관리비·초기공사비를 합쳐 [1년 총비용]과 [필수 조건 점수] 두 줄로 비교하세요.'
                ],
                tableTitle: '매물 3곳 현장 비교표 양식',
                tableRows: [
                    ['1년 총비용', '(월세+관리비+VAT)×12+공사'],
                    ['입지·동선', '역·버스·횡단보도·가시성'],
                    ['공간·설비', '실평수·기둥·채광·화장실'],
                    ['주차·승강기', '자주식 여부·방문 주차'],
                    ['협상 여지', '렌트프리·원복·입주일']
                ],
                sections: [
                    { heading: '1. 완벽한 100점 매물을 찾으려 하면 결정이 늦어집니다', paragraphs: [
                        `현장에서 수많은 매물을 안내해 봐도 위치·주차·신축·넓은 평수·저렴한 월세 다섯 가지를 100점 다 갖춘 매물은 사실상 없습니다.`,
                        `입지와 주차가 최고면 월세가 높고, 월세가 착하면 구축이거나 한 블록 안쪽인 법입니다. 그래서 투어 전에 "우리 업종은 주차랑 실평수가 1순위, 신축 여부는 2순위"처럼 우선순위를 먼저 정해두어야 흔들리지 않습니다.`
                    ]},
                    { heading: "2. 사진만 50장 찍지 말고 '구분 컷'을 남기세요", paragraphs: [
                        `여러 곳을 보면 사진첩에서 어느 집 사진인지 헷갈립니다. 매물에 들어가기 직전 건물 외관이나 호실 번호판을 딱 한 장 먼저 찍어두면 사진들이 깔끔하게 구분됩니다.`,
                        `나오자마자 차 안에서 "A매물: 채광 최고, 주차 기계식이라 아쉬움, 월세 조율 가능"처럼 음성 메모나 카톡 나에게 보내기로 3줄만 남겨두시면 밤에 비교할 때 아주 선명합니다.`
                    ]},
                    { heading: '3. 최종 2곳이 남았을 때 결정타를 날리는 법', paragraphs: [
                        `2곳이 막상막하라면 두 곳 모두 임대인에게 내가 원하는 최종 조건(렌트프리·입주일·보증금 등)을 똑같이 타진해 보세요.`,
                        `임대인의 협조적인 태도와 실제 협의 결과를 받아보면 어느 쪽이 앞으로 몇 년간 마음 편하게 운영할 수 있는 건물인지 답이 자연스럽게 나옵니다.`
                    ]}
                ],
                faqs: [
                    { q: '하루에 매물은 몇 곳 정도 보는 게 가장 적당한가요?', a: '하루 3~4곳이 가장 집중력이 좋습니다. 6~7곳 이상 몰아서 보시면 후반에는 피로해서 장단점이 잘 안 보이고 오히려 결정이 더 어려워집니다.' },
                    { q: '투어 다녀온 후보 매물들을 표로 정리해 주실 수도 있나요?', a: '네, 저희는 투어 전후로 후보 매물들의 전용면적·조건·주차·주변 상권 비교를 웹 브리핑 링크 한 장으로 묶어드려 가족·동업자와 편하게 상의하실 수 있게 돕고 있습니다.' }
                ],
                closing: `결정은 발품의 양보다 '기준을 세워 나란히 비교하는 정리력'에서 나옵니다. ${r} 맞춤 비교 투어 일정이 필요하시면 편하게 말씀해 주세요.`
            }),
            27: spec({
                intro: [
                    `한 자리에서 5년 이상 꾸준히 사업이나 진료를 운영하실 계획이라면, 누구나 한 번쯤 "매달 월세로 몇 백만 원씩 내느니 아예 대출 끼고 매수하는 게 낫지 않을까?" 고민하게 됩니다.`,
                    `금리가 예전보다 높아진 요즘에는 무조건 매수가 유리하지도, 무조건 월세가 안전하지도 않습니다. ${r} 기준으로 매매와 월세를 숫자로 비교하는 실전 판단 기준을 정리했습니다.`
                ],
                calloutTitle: '매매 vs 월세 결정 전 따져볼 3가지',
                calloutPoints: [
                    '매수 시 [대출 이자 + 취득세(4.6%) + 보유세] 월 환산액과 현재 월세를 직접 비교해 보세요.',
                    '최소 5년 이상 장기 운영 계획과 사업 안정성이 확보되었을 때 자가 매수 효과가 커집니다.',
                    '초기 사업 확장기에는 현금을 부동산에 묶기보다 임대로 유동성을 지키는 편이 안전할 수 있습니다.'
                ],
                tableTitle: '매매 vs 월세 핵심 비교 5항목',
                tableRows: [
                    ['월 현금흐름', '월세 vs 대출이자+세금'],
                    ['초기 목돈', '임대 보증금 vs 자기자본+취득세'],
                    ['운영 안정성', '자가는 퇴거·인상 걱정無'],
                    ['자금 유동성', '임대는 사업 운영자금 여유'],
                    ['손익 기준', '통상 5~7년 이상 장기 보유']
                ],
                sections: [
                    { heading: "1. 대출 이자만 보지 말고 '취득세 4.6%와 기회비용'까지", paragraphs: [
                        `비주거용 부동산(상가·사무실·빌딩)을 매수하면 취득세와 부대비용으로 매매가의 약 4.6%가 초기에 바로 나갑니다. 10억짜리 매물이라면 4,600만 원이 첫날 비용으로 빠지는 셈입니다.`,
                        `따라서 단기 2~3년만 쓰다가 확장·이전할 가능성이 있다면 취득세와 중개보수 회수 자체가 쉽지 않으므로, 임대차로 가볍게 시작하는 편이 훨씬 합리적입니다.`
                    ]},
                    { heading: '2. 자가 매수가 빛을 발하는 순간', paragraphs: [
                        `반면 병의원·한의원·학원·법인 사옥처럼 한 자리에서 7~10년 이상 장기 운영할 계획이고 인테리어 투자가 크다면, 자가 매수는 임대료 인상이나 계약 만료 퇴거 걱정 없이 안정적으로 운영할 수 있는 큰 장점이 있습니다.`,
                        `특히 대출 이자가 현재 내는 월세와 비슷하거나 조금 높은 수준이고, 입지가 탄탄해 향후 매각·임대 전환이 수월한 자리라면 장기적으로 자산 형성 효과까지 함께 기대할 수 있습니다.`
                    ]},
                    { heading: '3. 중간 대안: 초기 2년 임대로 검증 후 매수 검토', paragraphs: [
                        `처음부터 큰 빚을 내서 매수하기 부담스럽다면, 첫 2년은 임대로 들어가 상권과 매출을 충분히 검증한 뒤 인근 자가 매수를 검토하는 '단계적 전략'을 쓰시는 대표님들이 많습니다.`,
                        `매수 시에는 반드시 "내가 나중에 이 자리를 비워도 다른 임차인에게 월세가 잘 나갈 입지인가"를 최우선 기준으로 보셔야 환금성 리스크를 막을 수 있습니다.`
                    ]}
                ],
                faqs: [
                    { q: '사업자 대출로 매수하면 이자를 경비 처리할 수 있나요?', a: '네, 사업장 취득 목적의 대출 이자와 감가상각비(건물분)는 사업 경비로 인정되어 절세 효과가 생깁니다. 다만 개인·법인 세율 구간에 따라 체감 차이가 크므로 세무사와 사전 시뮬레이션을 권해드립니다.' },
                    { q: '분양 상가 매수와 기존 상가·빌딩 매수 중 어디가 안전한가요?', a: '신축 분양 상가는 분양가가 높고 주변 임대 시세가 검증되기 전인 경우가 많습니다. 이미 임대료와 유동인구가 확인된 기존 상권의 실거래 기반 매물이 리스크를 계산하기 훨씬 명확합니다.' }
                ],
                closing: `매매와 월세는 금리 흐름과 내 사업의 5년 계획을 함께 놓고 계산해 보면 답이 보입니다. ${shortR} 기준 매수·임대 비교 시뮬레이션이 필요하시면 편하게 상담 요청해 주세요.`
            }),
            28: spec({
                intro: [
                    `계약서 쓰고 몇 주를 기다려 드디어 잔금일이 다가왔습니다. 그런데 잔금 날은 이사·인테리어 일정과 겹쳐 정신이 없다 보니, 정작 내 보증금을 지키는 필수 행정 절차를 하루 이틀 미루는 경우가 생깁니다.`,
                    `잔금일 아침부터 오후까지 딱 순서대로만 밟으시면 단 한 가지도 놓치지 않는 실무 체크순서를 정리했습니다.`
                ],
                calloutTitle: '잔금일 당일 반드시 지킬 3단계 순서',
                calloutPoints: [
                    '① 잔금 송금 직전, 당일 발급 등기부등본으로 새 압류·근저당 변동이 없는지 최종 확인하세요.',
                    '② 열쇠·출입카드 인수 + 전기·수도·가스 계량기 사진 촬영 및 직전 관리비 완납 정산서를 받으세요.',
                    '③ 당일 바로 세무서(또는 홈택스)에 임대차계약서 원본을 챙겨 사업자등록과 확정일자를 신청하세요.'
                ],
                tableTitle: '잔금일 당일 체크 순서 5단계',
                tableRows: [
                    ['1단계(송금전)', '당일 등기부등본 변동 확인'],
                    ['2단계(이체)', '소유자 계좌 송금·영수증'],
                    ['3단계(현장)', '열쇠 인수·계량기 촬영'],
                    ['4단계(정산)', '직전 공과금·관리비 완납'],
                    ['5단계(당일)', '사업자등록 + 확정일자']
                ],
                sections: [
                    { heading: '1. 송금 버튼 누르기 전: 당일 등기부 재열람', paragraphs: [
                        `계약일과 잔금일 사이에 임대인의 세금 체납 압류나 추가 대출이 들어와 있는 경우가 드물지만 실제로 존재합니다.`,
                        `잔금을 보내기 바로 직전(보통 당일 오전)에 인터넷등기소로 등기부등본을 한 번 더 발급받아 계약 때와 변동이 없는지 확인한 뒤 이체하셔야 안전합니다.`
                    ]},
                    { heading: '2. 현장 인수인계: 계량기 숫자와 관리비 정산', paragraphs: [
                        `열쇠와 출입카드, 주차 리모컨, 도어락 비밀번호 변경 방법까지 모두 인수받고, 전기·수도·가스 계량기 현재 수치를 휴대폰 사진으로 찍어두세요.`,
                        `이전 임차인이나 공실 기간의 미납 관리비·공과금은 잔금일 기준으로 관리사무소에서 완납 확인을 받아두어야 나중에 엉뚱한 요금을 떠안지 않습니다.`
                    ]},
                    { heading: '3. 잔금 당일 사업자등록과 확정일자까지 한 번에', paragraphs: [
                        `상가 임대차의 대항력(건물 인도 + 사업자등록 신청 다음 날 0시 효력)과 우선변제권(확정일자)은 하루라도 빨리 갖춰두는 것이 유리합니다.`,
                        `잔금 영수증과 임대차계약서 원본, 신분증을 챙겨 잔금 당일 관할 세무서에 방문하시면 사업자등록 신청과 상가 확정일자 부여를 한 자리에서 10분 만에 처리하실 수 있습니다.`
                    ]}
                ],
                faqs: [
                    { q: '인테리어 공사 때문에 아직 오픈 전인데 사업자등록과 확정일자를 미리 받을 수 있나요?', a: '네, 임대차계약서와 잔금 지급(인도)이 완료되었다면 오픈 전 공사 기간에도 사업자등록 신청과 확정일자 부여가 가능합니다. 인허가 업종은 먼저 일반 등록 후 허가증을 보완하거나 확정일자부터 챙겨두세요.' },
                    { q: '잔금 송금 한도가 걸려서 한 번에 안 보내지면 어쩌나요?', a: '잔금일 최소 2~3일 전에 주거래 은행 앱에서 1일·1회 이체 한도와 OTP 유효기간을 미리 확인해 두시면 당일 은행 창구로 뛰어가는 일을 막을 수 있습니다.' }
                ],
                closing: `잔금일 하루만 순서대로 차근차근 챙기시면 입주 후 몇 년을 마음 편히 시작하실 수 있습니다. 저희 사무실에서는 잔금 당일 등기부 재확인부터 정산·확정일자 안내까지 끝까지 동행해 드립니다.`
            }),
            29: spec({
                intro: [
                    `손님들과 상담하다 보면 "홈페이지나 네이버 부동산에 다 올라와 있는 거 아닌가요? 왜 따로 문의해야 하는 비공개 매물이 있나요?"라고 궁금해하시는 분들이 많습니다.`,
                    `실제로 대구 현장에서 계약되는 알짜 매물 중 상당수는 온라인에 공개되지 않은 상태에서 조용히 거래됩니다. 왜 비공개 매물이 생기는지, 그리고 어떻게 안내받으실 수 있는지 솔직하게 말씀드립니다.`
                ],
                calloutTitle: '온라인에 못 올리는 비공개 매물이 생기는 이유 3가지',
                calloutPoints: [
                    '현재 정상 영업 중인 업소는 직원·단골 이탈과 거래처 동요를 막기 위해 비공개를 요청합니다.',
                    '건물주 프라이버시(매각·임대 조건 노출 꺼림)로 검증된 실수요자에게만 안내를 부탁하십니다.',
                    '기존 임차인 퇴거 예정일이 아직 1~2개월 남은 자리는 포털 등록 전에 대기 손님께 먼저 매칭됩니다.'
                ],
                tableTitle: '비공개 매물 유형·안내 방식',
                tableRows: [
                    ['영업 중 양도', '직원·단골 동요 방지 요청'],
                    ['건물주 요청', '시세·조건 노출 최소화'],
                    ['퇴거 예정', '광고 전 대기 손님 우선'],
                    ['안내 방식', '조건 확인 후 1:1 링크 전달'],
                    ['사전 준비', '희망 동네·평수·예산 공유']
                ],
                sections: [
                    { heading: '1. 영업 중인 알짜 가게·병의원은 공개 광고가 어렵습니다', paragraphs: [
                        `장사가 잘되고 있는 자리라도 건강 문제나 확장 이전, 은퇴로 내놓으시는 경우가 많습니다. 그런데 인터넷에 주소와 사진이 올라가면 직원들이 먼저 동요하거나 단골손님이 떨어져 나갈까 봐 반드시 비공개 중개를 요청하십니다.`,
                        `그래서 오히려 상권이 검증된 우량 자리는 포털 검색보다 현장 중개사에게 직접 조건을 맡겨두셨을 때 먼저 받아보시는 경우가 많습니다.`
                    ]},
                    { heading: '2. 건물 매매나 대형 층 임대도 조용히 진행됩니다', paragraphs: [
                        `꼬마빌딩 매매나 한 층 통임대 매물 역시 건물주분이 "건물 내 다른 세입자들이 불안해하지 않게, 실제 예산이 맞는 분께만 자료를 보여달라"고 부탁하시는 사례가 흔합니다.`,
                        `이런 매물들은 광고비가 덜 들더라도 확실한 실수요자에게 연결해 드리는 편이 양쪽 모두에게 만족도가 높습니다.`
                    ]},
                    { heading: '3. 비공개 매물을 제때 받아보시는 가장 좋은 방법', paragraphs: [
                        `단순히 "좋은 거 나오면 연락 주세요"라고만 하시면 조건이 막연해 매칭이 어렵습니다.`,
                        `"${shortR} 인근, 전용 30~40평, 보증금 ○천/월세 ○백 이내, 3개월 내 입주 가능"처럼 네 가지만 문자나 통화로 남겨두시면, 퇴거 예정이나 비공개 물건이 접수되는 즉시 포털에 올라가기 전에 먼저 정리해서 보내드립니다.`
                    ]}
                ],
                faqs: [
                    { q: '비공개 매물은 수수료가 더 비싼가요?', a: '전혀 아닙니다. 일반 공개 매물과 완전히 동일한 법정 중개보수 기준이 적용되며, 추가 비용은 일절 없습니다.' },
                    { q: '조건을 남겨두면 전화가 너무 자주 오지 않을까요?', a: '부담스럽게 자주 전화드리지 않습니다. 정말 조건에 딱 맞는 자리가 나왔을 때만 깔끔한 매물 요약 브리핑 링크로 문자·카톡 안내를 드립니다.' }
                ],
                closing: `좋은 자리는 인터넷에 오래 머물러 있지 않습니다. 원하시는 조건 네 가지만 편하게 남겨두시면 ${r} 현장 비공개·퇴거 예정 매물까지 놓치지 않고 챙겨드리겠습니다.`
            }),
            30: spec({
                intro: [
                    `한 달 동안 ${r} 일대 현장을 매일 돌며 ${n} 매물을 안내해 드리다 보니, 요즘 손님들이 가장 중요하게 보시는 조건과 임대인 분위기가 꽤 뚜렷하게 읽힙니다.`,
                    `이번 달 ${shortR} 현장에서 느낀 실제 흐름을 간단히 정리하고, 시간 낭비 없이 딱 맞는 자리를 찾으실 수 있는 맞춤 브리핑 안내 방식을 말씀드립니다.`
                ],
                calloutTitle: `이번 달 ${shortR} 현장 흐름 요약 3가지`,
                calloutPoints: [
                    '무조건 싼 자리보다 [자주식 주차 + 깔끔한 전용 공간 + 합리적 고정비]를 갖춘 실속 매물이 빠르게 계약됩니다.',
                    '계약 전 실거래가·반경 500m 상권·건축물대장을 한 번에 확인하고 투어하는 분들이 크게 늘었습니다.',
                    '희망 조건 3~4가지만 정리해 주시면 불필요한 헛걸음 없이 핵심 후보 3곳으로 바로 좁혀드릴 수 있습니다.'
                ],
                tableTitle: `${shortR} 맞춤 브리핑 안내 절차`,
                tableRows: [
                    ['1. 조건 접수', '동네·평수·예산·업종 공유'],
                    ['2. 서류 선별', '대장·등기·인허가 사전점검'],
                    ['3. 데이터 비교', '실거래가·반경 500m 상권'],
                    ['4. 링크 전달', '후보 3~4곳 모바일 브리핑'],
                    ['5. 현장 투어', '동행 실측·조건 조율·계약']
                ],
                sections: [
                    { heading: '1. 이번 달 현장에서 가장 문의가 많았던 조건', paragraphs: [
                        `요즘 ${r}에서 ${n} 자리를 찾으시는 ${t}들은 초기 투자금을 무리하게 늘리지 않으면서도, 방문객이 편하게 주차하고 바로 이용할 수 있는 컨디션 좋은 매물을 가장 선호하십니다.`,
                        `특히 무권리 또는 합리적인 시설 인수 조건에 렌트프리 협의가 가능한 자리는 나오는 즉시 투어가 몰리는 흐름이 이어지고 있습니다.`
                    ]},
                    { heading: '2. 헛걸음을 줄이는 최가네부동산 사전 점검 원칙', paragraphs: [
                        `저희 사무실은 사진만 보고 무작정 현장에 모시지 않습니다. 투어 전에 건축물대장 용도·위반건축물·등기부 권리관계를 먼저 확인하고, 주변 실거래 시세와 반경 500m 업종 분포까지 같이 정리해 드립니다.`,
                        `바쁘신 일정 중에 정말 검토할 가치가 있는 3~4곳만 추려 모바일 링크 한 장으로 먼저 보내드리기 때문에, 미리 가족이나 동업자와 충분히 보신 뒤 편하게 투어를 결정하실 수 있습니다.`
                    ]},
                    { heading: '3. 상담 시 이 4가지만 편하게 알려주세요', paragraphs: [
                        `① 희망 지역(동네·라인) ② 필요한 전용 평수 ③ 생각하시는 예산 범위 ④ 예정 업종 및 입주 시기 — 이 네 가지만 문자나 전화로 알려주시면 바로 맞춤 후보 리스트를 준비해 드립니다.`,
                        `아직 구체적인 시기가 멀었더라도 미리 시세와 상권 감을 잡아두고 싶으실 때 편하게 물어보셔도 괜찮습니다.`
                    ]}
                ],
                faqs: [
                    { q: '주말이나 평일 저녁에도 현장 투어가 가능한가요?', a: '사전에 일정만 맞춰주시면 주말이나 퇴근 후 시간대에도 최대한 맞춰서 안내해 드립니다. 영업 중인 매물은 방문 가능 시간을 미리 조율해 두어야 하니 하루 전쯤 연락 주시면 가장 좋습니다.' },
                    { q: '대구 외 경산이나 인근 지역 매물도 같이 알아볼 수 있나요?', a: '네, 대구 전 지역(수성구·중구·동구·달서구·북구·남구·서구·달성군)은 물론 경산시 주요 상권과 주거 단지까지 함께 비교 안내해 드리고 있습니다.' }
                ],
                closing: `자리 하나를 고르는 일이 얼마나 신중한 결정인지 현장에서 늘 함께 체감합니다. ${r}에서 믿고 맡길 수 있는 솔직한 현장 정보로 끝까지 꼼꼼히 도와드리겠습니다.`
            })
        };

        const mode = detectBlogMode(n);
        const topicTitle = (topic && topic.title) || `${r} ${n} 실무 정리`;
        const topicPillar = (topic && topic.pillar) || '실무 가이드';

        let picked;
        if (mode === 'residential') {
            const isTaxOrLoan = /세금|취득세|양도|대출|LTV|DSR|금리|신생아|특례/.test(topicTitle);
            const isRentSafety = /전세|월세|보증|확정일자|전입|깡통|보증보험|갱신|중도/.test(topicTitle);
            picked = spec({
                intro: [
                    `${r}에서 ${n}을(를) 알아보시는 ${t}분들과 상담해 보면 '${topicTitle}' 관련 문의가 가장 많습니다. 인터넷 글마다 기준이 조금씩 달라 계약 전에 핵심만 딱 짚어드리고자 합니다.`,
                    `실제 ${r} 주거 현장 계약에서 자주 나오는 확인 사항과 분쟁 예방 기준을 ${topicPillar} 관점으로 차분히 정리해 드립니다.`
                ],
                calloutTitle: `${shortR} 주거 계약 전 먼저 확인할 3가지`,
                calloutPoints: isRentSafety ? [
                    '등기부등본 근저당 채권최고액 + 선순위 보증금 합계가 시세 대비 안전한지 확인하세요.',
                    '잔금 당일 전입신고·확정일자 접수와 전세보증보험(HUG·HF·SGI) 가입 가능 여부를 점검하세요.',
                    '관리비 세부 항목(장기수선충당금 정산 포함)과 수선·원상복구 기준을 특약에 명시하세요.'
                ] : (isTaxOrLoan ? [
                    '매수 전 보유 주택 수·조정대상 여부·취득세율 구간을 세무 기준에 맞춰 미리 확인하세요.',
                    '은행별 주담대 한도(LTV·DSR)와 중도상환수수료 조건을 가계약 전 사전 심사받으세요.',
                    '잔금일 전후 기존 주택 처분 기한이나 임대차 승계 조건을 계약서에 명확히 적으세요.'
                ] : [
                    `${shortR} 실거래가는 최근 3~6개월 동일 평형·층수 기준으로 비교하는 것이 정확합니다.`,
                    '향·채광·주차 대수·단지 내 동별 위치에 따라 같은 단지라도 체감 가치가 크게 다릅니다.',
                    '누수·결로·샷시·보일러 연식 등 수리 비용을 매매가·보증금에 함께 반영해 비교하세요.'
                ]),
                tableTitle: `${shortR} ${n} 핵심 체크표`,
                tableRows: isRentSafety ? [
                    ['핵심 점검', '등기부 근저당·선순위 보증금'],
                    ['권리 보호', '전입신고 + 확정일자 (익일 0시)'],
                    ['보증 안전', 'HUG·HF 보증보험 가입요건'],
                    ['비용 정산', '관리비·장기수선충당금 정산'],
                    ['특약 필수', '잔금 익일까지 권리변동 금지']
                ] : [
                    ['시세 기준', '최근 3~6개월 동일 평형 실거래'],
                    ['입지 체크', '학군·교통·생활 인프라·주차'],
                    ['상태 확인', '누수·결로·보일러·샷시 연식'],
                    ['권리 점검', '등기부등본·건축물대장(위반여부)'],
                    ['자금 계획', '취득세·중개보수·수리비 포함']
                ],
                sections: [
                    {
                        heading: `1. ${topicTitle}, 현장에서 가장 먼저 보는 기준`,
                        paragraphs: [
                            `${r} 주거 시장은 같은 생활권 안에서도 단지 연식, 학군 배정, 지하철 접근성, 주차 여건에 따라 실거래 흐름이 뚜렷하게 나뉩니다. 호가만 비교하기보다 최근 3개월 실거래 중위값과 매물 컨디션을 나란히 놓고 보시는 것이 안전합니다.`,
                            `특히 ${t} 입장에서는 당장 눈에 보이는 인테리어보다 등기부 권리관계, 관리비 구조, 향후 환금성을 먼저 확인하시는 편이 후회가 적습니다.`
                        ]
                    },
                    {
                        heading: '2. 계약서 작성 전 놓치기 쉬운 실무 체크포인트',
                        paragraphs: [
                            isRentSafety
                                ? `전월세 계약에서는 임대인의 국세·지방세 완납 여부 확인, 잔금 지급 다음 날까지 추가 근저당 설정 금지 특약, 그리고 하자 보수(보일러·누수·배관) 책임 구분이 가장 중요합니다.`
                                : `매매·입주 계약에서는 매도인 잔금 상환(근저당 말소 동시이행) 절차와 누수·하자 담보책임 기간, 그리고 승계되는 임차인 조건(보증금·만기·갱신요구권 사용 여부)을 서류로 확인해야 합니다.`,
                            `중개대상물 확인·설명서에 기재된 전용면적, 사용승인일, 위반건축물 여부를 현장 상태와 직접 대조해 두시면 잔금일 분쟁을 크게 줄일 수 있습니다.`
                        ]
                    },
                    {
                        heading: `3. ${shortR} 현장 투어 시 비교 요령`,
                        paragraphs: [
                            `후보 매물 2~3곳을 같은 날 연달아 보시면서 채광 시간대, 층간·외부 소음, 주차장 진입 동선을 체크표에 바로 메모해 두시면 결정이 훨씬 쉬워집니다.`,
                            `예산 범위와 희망 입주 시기를 미리 정리해 두시면 조건에 맞는 ${shortR} 실매물과 최근 실거래가 자료를 한눈에 비교하실 수 있도록 안내해 드립니다.`
                        ]
                    }
                ],
                faqs: [
                    { q: `${shortR} ${n} 시세는 어디서 가장 정확하게 확인하나요?`, a: '국토교통부 실거래가 공개시스템의 최근 3~6개월 거래 내역을 기준으로 보되, 해제거래와 직거래를 제외하고 동일 평형·유사 층수로 비교하시는 것이 가장 정확합니다.' },
                    { q: '가계약금을 넣기 전에 꼭 확인해야 할 서류는 무엇인가요?', a: '당일 발급된 등기부등본(소유자 일치·근저당·압류·신탁 여부)과 건축물대장(위반건축물 여부)을 먼저 확인하고, 가계약금 반환 조건을 문자로 명확히 남겨두셔야 안전합니다.' }
                ],
                closing: `${r} ${n}은 가족의 생활과 큰 자금이 함께 걸린 결정입니다. 궁금하신 단지 실거래 흐름이나 계약 전 권리 점검이 필요하시면 편하게 문의해 주세요.`
            });
        } else if (mode === 'building') {
            picked = spec({
                intro: [
                    `${r}에서 ${n}을(를) 검토하시는 ${t}분들께서 가장 자주 물어보시는 주제가 바로 '${topicTitle}'입니다. 수익형 건물 매매는 겉으로 보이는 수익률 숫자 하나만 보고 결정했다가 세금·명도·수선비에서 예상 밖의 변수를 만나는 경우가 적지 않습니다.`,
                    `${r} 상가건물·통건물·꼬마빌딩 중개 실무에서 매수 전 반드시 짚고 넘어가는 숫자와 서류 기준을 ${topicPillar} 관점으로 정리해 드립니다.`
                ],
                calloutTitle: `${shortR} 건물·빌딩 매수 전 핵심 체크 3가지`,
                calloutPoints: [
                    '표면 수익률이 아니라 공실률·취득세(4.6%)·재산세·유지보수비를 뺀 실수익률(NOI)로 계산하세요.',
                    '전체 임차인의 임대차계약서·보증금 합계·만기일·갱신요구권 잔여 기간을 1호실씩 대조하세요.',
                    '건축물대장 위반건축물(이행강제금), 부설주차장 현황, 부가세 포괄양수도 요건을 사전 확인하세요.'
                ],
                tableTitle: `${shortR} 빌딩·상가주택 검토 기준표`,
                tableRows: [
                    ['수익성 검증', '실수익률(보증금·취득세·공실 반영)'],
                    ['임대차 승계', '전 호실 계약서·보증금·만기 대조'],
                    ['공적장부', '토지대장·건축물대장·위반건축물'],
                    ['세무 체크', '취득세 4.6% · 건물분 부가세/포괄양수도'],
                    ['시설·입지', '도로 접면·승강기·누수·주차 대수']
                ],
                sections: [
                    {
                        heading: `1. ${topicTitle}, 수익률 계산에서 놓치기 쉬운 항목`,
                        paragraphs: [
                            `건물 매매 광고에서 흔히 보는 수익률은 대부분 만실 기준 월세 합계를 단순 계산한 표면 수익률입니다. 실제 투자 판단을 하실 때는 매매가 외에 취득세·중개보수·등기비용, 그리고 건물 연식에 따른 방수·승강기·냉난방 보수 예비비를 반드시 포함해야 합니다.`,
                            `또한 대출 레버리지를 활용하는 경우 현재 담보대출 금리와 임대소득 대비 이자상환비율(RTI)을 은행 사전 심사로 먼저 확인해야 잔금 일정이 꼬이지 않습니다.`
                        ]
                    },
                    {
                        heading: '2. 임차인 현황과 공적장부(토지·건축물) 정밀 점검',
                        paragraphs: [
                            `상가건물·상가주택은 매수인이 기존 임대차계약을 그대로 승계하는 것이 원칙입니다. 계약 전 모든 호실의 임대차계약서 원본, 실제 월세 입금 내역(연체 여부), 원상복구 특약 및 계약갱신요구권(최대 10년) 잔여 기간을 반드시 확인해야 합니다.`,
                            `건축물대장에 위반건축물이 등재되어 있으면 이행강제금 부담과 대출 한도 축소로 이어질 수 있으므로, 매도인 원상복구 조건이나 매매가 조정을 특약에 분명히 담아야 합니다.`
                        ]
                    },
                    {
                        heading: `3. ${shortR} 입지 가치와 향후 매각(출구) 전략`,
                        paragraphs: [
                            `${r} 일대 건물은 도로 접면 폭, 코너 가시성, 자주식 주차 확보 여부에 따라 향후 임차 수요와 매각 환금성 차이가 크게 벌어집니다.`,
                            `단기 임대수익과 중장기 토지 가치 중 어떤 비중을 더 둘지 목표를 정해두시면 ${shortR} 실거래가와 비교 매물을 훨씬 객관적으로 추려보실 수 있습니다.`
                        ]
                    }
                ],
                faqs: [
                    { q: '상가건물 매매 시 건물분 부가가치세를 꼭 내야 하나요?', a: '일반과세자 간 사업의 동일성을 유지하며 포괄양수도 요건을 충족하는 경우 부가세 과세 대상에서 제외될 수 있습니다. 다만 간이과세자 여부나 용도 변경 계획에 따라 달라지므로 계약 전 세무사 확인이 필수입니다.' },
                    { q: '매수 후 기존 세입자를 내보내고 직접 사옥으로 쓸 수 있나요?', a: '임차인의 계약 만기 및 상가임대차보호법상 10년 계약갱신요구권 잔여 기간을 확인해야 합니다. 명도 조건이 필요한 매물은 매매계약 전 매도인 책임 명도 특약이나 이사비 합의 여부를 먼저 정리하셔야 안전합니다.' }
                ],
                closing: `${r} ${n}은 한 번 매수하면 수년 이상 보유하는 자산인 만큼, 숫자 검증과 현장 실사가 무엇보다 중요합니다. 검토 중인 물건의 수익률·권리 점검이 필요하시면 편하게 연락 주세요.`
            });
        } else {
            picked = blueprints[day] || blueprints[((day - 1) % 30) + 1];
        }

        // If a real registered listing is linked, replace tableRows with verified listing facts!
        const finalTableRows = linked ? [
            ['매물번호', `#${linked.propNo} (현장 확인)`],
            ['소재지', String(linked.address || r).slice(0, 22)],
            ['층 / 전용', `${linked.floor || '확인중'} / 전용 ${linked.exclusivePyeong ? linked.exclusivePyeong + '평' : '확인중'}`],
            ['거래 조건', linked.tradeType === 'sale' ? `매매 ${fmtManwon(linked.salePrice)}` : `보증금 ${fmtManwonShort(linked.deposit)} / 월 ${linked.rent || '협의'}만`],
            ['주차 / 참고', String(linked.parking || linked.premiumText || '문의 시 안내').slice(0, 22)]
        ] : picked.tableRows;

        const cleanTag = (s) => '#' + String(s || '').replace(/[^가-힣a-zA-Z0-9]/g, '');
        const modeTags = mode === 'residential'
            ? ['#대구아파트', '#수성구아파트', '#대구오피스텔', '#대구전월세']
            : (mode === 'building' ? ['#대구꼬마빌딩', '#대구건물매매', '#대구상가주택', '#대구수익형부동산'] : ['#대구상가임대', '#대구사무실임대', '#대구병의원임대', '#무권리상가']);
        const hashtags = [...new Set([
            cleanTag(`${shortR}부동산`),
            cleanTag(kw),
            '#대구부동산',
            '#최가네부동산',
            ...modeTags
        ])].filter(x => x.length > 2).slice(0, 9);

        return Object.assign({}, picked, {
            tableTitle: linked ? `참고 매물 #${linked.propNo} 핵심 정보` : picked.tableTitle,
            tableRows: finalTableRows,
            hashtags
        });
    }

    function mountBlog30Tool(mountId) {
        const root = document.getElementById(mountId);
        if (!root) return;

        if (!loadSavedBlog30()) {
            _blog30Data.items = generate30DayTopics(_blog30Data.region, _blog30Data.niche, _blog30Data.target);
            saveBlog30();
        }

        root.innerHTML = `
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
                    <div>
                        <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                            <span>✍️ 지역 키워드 30일 블로그 스튜디오 + 스마트에디터 ONE 복사 · 요약 PNG</span>
                        </h3>
                        <p class="text-sm text-slate-600 mt-1">30개 주제마다 <b>완전히 다른 내용의 현장 말투 맞춤 원고</b>를 작성합니다. 날짜를 누르면 해당 주제에 맞춘 새 글과 1080×1080 요약 카드가 자동 완성됩니다.</p>
                    </div>
                    <span id="b30-progress-badge" class="px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-900 border border-emerald-200 text-xs sm:text-sm font-black shrink-0">0 / 30편 발행</span>
                </div>

                <!-- Presets & Generator Form -->
                <div class="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3">
                    <div class="flex flex-wrap items-center gap-2 text-xs sm:text-sm">
                        <span class="font-extrabold text-slate-600">빠른 테마:</span>
                        ${BLOG_PRESETS.map((pr, i) => `<button type="button" onclick="window._b30ApplyPreset(${i})" class="px-3 py-1.5 rounded-full bg-white hover:bg-blue-50 text-slate-800 border border-slate-300 font-bold cursor-pointer">${pr.label}</button>`).join('')}
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div class="sm:col-span-3">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">핵심 지역</label>
                            <input id="b30-region" value="${esc(_blog30Data.region)}" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div class="sm:col-span-4">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">전문 분야 / 키워드</label>
                            <input id="b30-niche" value="${esc(_blog30Data.niche)}" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5" />
                        </div>
                        <div class="sm:col-span-3">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">연동할 실제 매물 (선택)</label>
                            <select id="b30-post-select" onchange="window._b30BuildDraft(true)" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
                                <option value="">-- 일반 정보형 (매물 미연동) --</option>
                            </select>
                        </div>
                        <div class="sm:col-span-2 flex items-end">
                            <button type="button" onclick="window._b30Regenerate()" class="w-full py-2.5 px-3 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-sm cursor-pointer">📅 30일 생성</button>
                        </div>
                    </div>
                </div>

                <!-- 2-Column Workspace -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div class="lg:col-span-5 space-y-2.5">
                        <div class="flex items-center justify-between text-sm font-black text-[#0B2545]">
                            <span>📅 30일 발행 캘린더 (클릭 시 주제별 맞춤 원고)</span>
                            <span class="text-xs text-slate-500">체크 시 발행완료 저장</span>
                        </div>
                        <div id="b30-calendar-list" class="space-y-2 max-h-[720px] overflow-y-auto pr-1"></div>
                    </div>

                    <div class="lg:col-span-7 space-y-3.5">
                        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div class="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                                <b>안전 발행 안내:</b> 아래 <b>[스마트에디터 ONE 복사]</b> 후 네이버 블로그 글쓰기 창에 붙여넣기(<code>Ctrl+V</code>)하시면 제목·표·인용구 서식이 그대로 붙습니다.
                            </div>
                            <button type="button" onclick="window._b30CopyRich()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shrink-0 shadow-xs">📋 스마트에디터 ONE 복사</button>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span id="b30-char-count" class="text-sm font-black text-[#003891]">원고 준비 중...</span>
                            <div class="flex flex-wrap gap-2">
                                <button type="button" id="b30-rewrite-btn" onclick="window._b30BuildDraft(true)" class="px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-300 font-black text-xs sm:text-sm cursor-pointer">🔄 이 주제 새로 쓰기</button>
                                <button type="button" onclick="window._b30CopyPlain()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs sm:text-sm cursor-pointer">📄 순수 텍스트 복사</button>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs sm:text-sm cursor-pointer">⬇️ 요약 카드 PNG</button>
                            </div>
                        </div>

                        <div id="b30-draft-preview" class="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 max-h-[520px] overflow-y-auto text-sm sm:text-[15px] leading-relaxed"></div>

                        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                            <div class="flex items-center justify-between gap-2">
                                <span class="text-sm font-black text-[#0B2545]">🖼️ 블로그 첨부용 1080×1080 요약 카드 (자동 생성)</span>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3.5 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs sm:text-sm font-black cursor-pointer shrink-0">PNG 다운로드</button>
                            </div>
                            <div class="flex justify-center">
                                <canvas id="b30-card-canvas" width="1080" height="1080" class="w-full max-w-[360px] aspect-square rounded-xl shadow-sm border border-slate-200 bg-white"></canvas>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        populateBlogPostSelect();
        renderBlog30Calendar();
        window._b30BuildDraft(false);
    }

    async function populateBlogPostSelect() {
        const posts = await loadBrokerPosts();
        const sel = document.getElementById('b30-post-select');
        if (!sel) return;
        const sorted = [...posts].sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
        sel.innerHTML = `<option value="">-- 일반 정보형 (매물 미연동) --</option>` + sorted.map(p => {
            const d = extractPostDetails(p);
            return `<option value="${esc(p.id)}">[#${esc(d.propNo)}] ${esc(d.title).slice(0, 36)}</option>`;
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
        window._b30BuildDraft(false);
        toast(`📅 "${region} · ${niche}" 30일 맞춤 글감이 새로 만들어졌습니다.`);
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
        window._b30BuildDraft(false);
    };

    function renderBlog30Calendar() {
        const listEl = document.getElementById('b30-calendar-list');
        const badge = document.getElementById('b30-progress-badge');
        if (!listEl) return;
        const doneCount = _blog30Data.items.filter(x => x.done).length;
        if (badge) badge.textContent = `✅ ${doneCount} / 30편 발행 완료`;

        listEl.innerHTML = _blog30Data.items.map(it => {
            const active = it.day === _blog30Data.selectedDay;
            const hasAiDraft = it.draft && it.draft.source === 'gemini';
            return `
                <div onclick="window._b30SelectDay(${it.day})" class="p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${active ? 'bg-blue-50 border-[#003891] shadow-2xs' : 'bg-white border-slate-200 hover:bg-slate-50'}">
                    <input type="checkbox" ${it.done ? 'checked' : ''} onclick="window._b30ToggleDone(${it.day}, event)" class="mt-1 w-4 h-4 rounded text-emerald-600 cursor-pointer" title="발행 완료 체크" />
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5 text-xs">
                            <span class="px-2 py-0.5 rounded bg-[#0B2545] text-white font-black">DAY ${it.day}</span>
                            <span class="font-bold text-[#003891]">${esc(it.pillar)}</span>
                            ${hasAiDraft ? '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-black">맞춤작성됨</span>' : ''}
                            <span class="text-slate-500 truncate">#${esc(it.keyword)}</span>
                        </div>
                        <div class="text-sm font-extrabold mt-1 ${it.done ? 'line-through text-slate-400' : 'text-slate-900'}">${esc(it.title)}</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    function renderBlogDraftToPreview(topic, draftObj, statusNote) {
        const r = _blog30Data.region;
        const n = _blog30Data.niche;
        const introArr = Array.isArray(draftObj.intro) ? draftObj.intro : [String(draftObj.intro || '')];
        const calloutPts = Array.isArray(draftObj.calloutPoints) ? draftObj.calloutPoints : [];
        const tableRows = Array.isArray(draftObj.tableRows) ? draftObj.tableRows : [];
        const sections = Array.isArray(draftObj.sections) ? draftObj.sections : [];
        const faqs = Array.isArray(draftObj.faqs) ? draftObj.faqs : [];
        const hashtags = Array.isArray(draftObj.hashtags) ? draftObj.hashtags.join(' ') : String(draftObj.hashtags || '');

        const richHtml = `
            <div style="font-family:'Noto Sans KR','Malgun Gothic',sans-serif; color:#1e293b; line-height:1.9; font-size:15.5px;">
                <h2 style="font-size:21px; font-weight:900; color:#0B2545; border-bottom:3px solid #003891; padding-bottom:10px; margin-bottom:16px;">${esc(topic.title)}</h2>
                <p>안녕하세요, 대구 수성구 <b>최가네부동산공인중개사사무소</b>입니다.</p>
                ${introArr.map(p => `<p style="margin-top:10px;">${esc(p)}</p>`).join('')}

                ${calloutPts.length ? `
                <blockquote style="background:#f0f6ff; border-left:4px solid #003891; padding:14px 16px; margin:18px 0; border-radius:6px; font-weight:700; color:#0B2545;">
                    ${esc(draftObj.calloutTitle || '상담 전 먼저 보시면 좋은 3가지')}<br>
                    ${calloutPts.map((pt, i) => `${i + 1}. ${esc(pt)}`).join('<br>')}
                </blockquote>` : ''}

                ${tableRows.length ? `
                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">${esc(draftObj.tableTitle || `${r} 핵심 정리표`)}</h3>
                <table style="width:100%; border-collapse:collapse; margin:12px 0; font-size:14.5px;">
                    <tbody>
                        ${tableRows.map(row => {
                            const k = Array.isArray(row) ? row[0] : (row && row.label) || '';
                            const v = Array.isArray(row) ? row[1] : (row && row.value) || '';
                            return `<tr><th style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px 12px; text-align:left; width:32%; color:#0B2545;">${esc(k)}</th><td style="border:1px solid #cbd5e1; padding:10px 12px;">${esc(v)}</td></tr>`;
                        }).join('')}
                    </tbody>
                </table>` : ''}

                ${sections.map(sec => `
                    <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">${esc(sec.heading || '')}</h3>
                    ${(Array.isArray(sec.paragraphs) ? sec.paragraphs : [sec.body || '']).filter(Boolean).map(pg => `<p style="margin-bottom:10px;">${esc(pg)}</p>`).join('')}
                `).join('')}

                ${faqs.length ? `
                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">현장에서 자주 묻는 질문</h3>
                ${faqs.map(fq => `<p style="margin-bottom:12px;"><b>Q. ${esc(fq.q || '')}</b><br>A. ${esc(fq.a || '')}</p>`).join('')}
                ` : ''}

                ${draftObj.closing ? `<p style="margin-top:16px; font-weight:600; color:#334155;">${esc(draftObj.closing)}</p>` : ''}

                <div style="background:#0B2545; color:#ffffff; padding:16px 18px; border-radius:10px; margin-top:22px;">
                    <div style="font-weight:900; font-size:16px; color:#facc15;">📞 ${esc(r)} ${esc(n)} 상담 및 현장 안내</div>
                    <div style="margin-top:6px; font-size:14px; line-height:1.75;">
                        최가네부동산공인중개사사무소 | 대표 공인중개사 최이명<br>
                        등록번호: 제27260-2024-00085호 | 대구광역시 수성구 수성동1가 72-3번지<br>
                        직통 연락처: <b>010-3548-4000</b> (안내 중일 때 문자 남겨주시면 확인하는 대로 연락드립니다)
                    </div>
                </div>
                <p style="color:#003891; font-weight:700; margin-top:14px; font-size:14px;">${esc(hashtags)}</p>
            </div>
        `;

        const decodeEntities = (str) => String(str || '')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&#39;/g, "'")
            .replace(/&nbsp;/g, ' ');

        const plainText = decodeEntities(richHtml
            .replace(/<br\s*\/?>/gi, '\n')
            .replace(/<\/(p|h2|h3|tr|div|blockquote)>/gi, '\n\n')
            .replace(/<\/th>/gi, ': ')
            .replace(/<[^>]+>/g, ''))
            .split('\n')
            .map(l => l.replace(/[ \t]+/g, ' ').trim())
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

        _blogLastRichHtml = richHtml;
        _blogLastPlain = plainText;

        const prevEl = document.getElementById('b30-draft-preview');
        if (prevEl) {
            const fbNotice = (draftObj && draftObj.fallbackNotice)
                ? `<div class="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs sm:text-sm font-bold text-amber-950">${esc(draftObj.fallbackNotice)}</div>`
                : '';
            prevEl.innerHTML = fbNotice + richHtml;
        }
        const cntEl = document.getElementById('b30-char-count');
        if (cntEl) {
            const tag = statusNote || (draftObj.source === 'gemini' ? '맞춤 원고 작성 완료' : '주제별 로컬 실무 초안');
            cntEl.textContent = `DAY ${topic.day} · 약 ${plainText.length.toLocaleString()}자 (${tag})`;
        }

        drawBlogSummaryCard(topic, tableRows, draftObj.tableTitle);
    }

    window._b30BuildDraft = async function (forceRewrite) {
        const topic = _blog30Data.items.find(x => x.day === _blog30Data.selectedDay) || _blog30Data.items[0];
        if (!topic) return;

        const postId = (document.getElementById('b30-post-select') || {}).value || '';
        const linkedRaw = postId ? _cachedPosts.find(x => String(x.id) === String(postId)) : null;
        const linked = linkedRaw ? extractPostDetails(linkedRaw) : null;
        const linkedKey = linked ? String(linked.propNo || linked.id) : '';

        // 1) If we already cached a Gemini bespoke draft for this exact day + linked listing and not forced, show immediately!
        if (!forceRewrite && topic.draft && topic.draft.source === 'gemini' && String(topic.draft.linkedPropNo || '') === linkedKey) {
            renderBlogDraftToPreview(topic, topic.draft, '주제 맞춤 원고 저장됨');
            return;
        }

        // 2) Immediately render this day's own unique topic-specific local draft (never identical across days!)
        const localDraft = buildLocalTopicDraft(topic, _blog30Data.region, _blog30Data.niche, _blog30Data.target, linked);
        renderBlogDraftToPreview(topic, localDraft, '⏳ AI 맞춤 상세 원고 다듬는 중...');

        // 3) Upgrade with live Gemini bespoke article in the background
        const reqId = ++_blogReqSeq;
        const rwBtn = document.getElementById('b30-rewrite-btn');
        if (rwBtn) { rwBtn.disabled = true; rwBtn.textContent = '⏳ 작성 중...'; }

        try {
            const linkedPayload = linked ? {
                propNo: linked.propNo,
                title: linked.title,
                address: linked.address,
                floor: linked.floor,
                exclusivePyeong: linked.exclusivePyeong,
                parking: linked.parking,
                premiumText: linked.premiumText,
                priceSummary: linked.tradeType === 'sale'
                    ? `매매 ${fmtManwon(linked.salePrice)}`
                    : `보증금 ${fmtManwon(linked.deposit)} / 월세 ${linked.rent ? linked.rent + '만원' : '협의'}`
            } : null;

            const resp = await postAdminApi('blog-draft', {
                day: topic.day,
                title: topic.title,
                pillar: topic.pillar,
                keyword: topic.keyword,
                region: _blog30Data.region,
                niche: _blog30Data.niche,
                target: _blog30Data.target,
                linkedListing: linkedPayload,
                forceNew: Boolean(forceRewrite)
            });

            if (reqId !== _blogReqSeq) return; // User switched days while waiting

            if (resp && resp.ok && resp.mode === 'gemini' && resp.draft) {
                const aiDraft = Object.assign({}, resp.draft, {
                    source: 'gemini',
                    linkedPropNo: linkedKey
                });
                topic.draft = aiDraft;
                saveBlog30();
                renderBlog30Calendar();
                const mLabel = resp.modelLabel || resp.model || 'Gemini';
                const fbNote = resp.fallbackFrom ? ` (${resp.fallbackFrom} ${resp.primaryAttempts || 3}회 시도 후 전환)` : '';
                renderBlogDraftToPreview(topic, aiDraft, `✅ ${mLabel} 맞춤 원고 완료${fbNote}`);
            } else {
                const reason = (resp && (resp.fallbackReason || resp.error)) || 'AI 응답 지연';
                const fbDraft = Object.assign({}, localDraft, {
                    fallbackNotice: `⚠️ AI 맞춤 집필이 일시 지연되어(${reason}) 주제별 로컬 실무 초안을 표시했습니다. [🔄 이 주제 새로 쓰기] 버튼으로 다시 시도할 수 있습니다.`
                });
                renderBlogDraftToPreview(topic, fbDraft, `⚠️ 로컬 초안 (${reason})`);
            }
        } catch (_) {
            if (reqId === _blogReqSeq) {
                const fbDraft = Object.assign({}, localDraft, {
                    fallbackNotice: '⚠️ 네트워크 지연으로 주제별 로컬 실무 초안을 표시했습니다. [🔄 이 주제 새로 쓰기]로 AI 맞춤 집필을 재시도할 수 있습니다.'
                });
                renderBlogDraftToPreview(topic, fbDraft, '⚠️ 로컬 초안 (네트워크 지연)');
            }
        } finally {
            if (rwBtn && reqId === _blogReqSeq) {
                rwBtn.disabled = false;
                rwBtn.textContent = '🔄 이 주제 새로 쓰기';
            }
        }
    };

    function fitCanvasText(ctx, text, maxW, startSize, minSize, weight, fontFamily) {
        let s = String(text || '').trim();
        let sz = startSize;
        while (sz >= minSize) {
            ctx.font = `${weight} ${sz}px ${fontFamily}`;
            if (ctx.measureText(s).width <= maxW) {
                return { text: s, font: ctx.font };
            }
            sz -= 1;
        }
        ctx.font = `${weight} ${minSize}px ${fontFamily}`;
        while (s.length > 2 && ctx.measureText(s + '…').width > maxW) {
            s = s.slice(0, -1).trim();
        }
        return { text: s + '…', font: ctx.font };
    }

    function drawBlogSummaryCard(topic, specRows, cardTableTitle) {
        const canvas = document.getElementById('b30-card-canvas');
        if (!canvas || !canvas.getContext) return;
        const ctx = canvas.getContext('2d');
        const W = 1080, H = 1080;

        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#0B2545');
        grad.addColorStop(0.55, '#0F3670');
        grad.addColorStop(1, '#081B33');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        ctx.fillStyle = '#FACC15';
        ctx.fillRect(72, 68, 140, 10);

        const kFont = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

        ctx.font = `800 28px ${kFont}`;
        ctx.fillStyle = '#FACC15';
        ctx.fillText(`최가네부동산 현장 정리 · DAY ${topic.day}`, 72, 126);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 48px ${kFont}`;
        const titleLines = wrapCanvasText(ctx, topic.title, W - 144, 3);
        let y = 198;
        titleLines.forEach(line => {
            ctx.fillText(line, 72, y);
            y += 66;
        });

        const boxY = Math.max(380, y + 18);
        const boxH = 510;
        roundRect(ctx, 72, boxY, W - 144, boxH, 28, '#FFFFFF');

        const headFit = fitCanvasText(ctx, cardTableTitle || '핵심 내용 요약', W - 224, 30, 22, 900, kFont);
        ctx.fillStyle = '#003891';
        ctx.font = headFit.font;
        ctx.fillText(headFit.text, 110, boxY + 62);

        let ry = boxY + 124;
        (specRows || []).slice(0, 5).forEach(row => {
            const k = Array.isArray(row) ? row[0] : (row && row.label) || '';
            const v = Array.isArray(row) ? row[1] : (row && row.value) || '';
            roundRect(ctx, 104, ry - 38, W - 208, 66, 14, '#F1F5F9');

            const kFit = fitCanvasText(ctx, k, 210, 24, 18, 800, kFont);
            ctx.fillStyle = '#003891';
            ctx.font = kFit.font;
            ctx.fillText(kFit.text, 126, ry + 4);

            const vFit = fitCanvasText(ctx, v, W - 104 - 360 - 20, 24, 18, 700, kFont);
            ctx.fillStyle = '#0F172A';
            ctx.font = vFit.font;
            ctx.fillText(vFit.text, 356, ry + 4);
            ry += 78;
        });

        ctx.fillStyle = '#94A3B8';
        ctx.font = `700 25px ${kFont}`;
        ctx.fillText('대구 병의원 · 사무실 · 상가 · 빌딩 · 주거 중개', 72, 982);
        ctx.fillStyle = '#FACC15';
        ctx.font = `900 33px ${kFont}`;
        ctx.fillText('최가네부동산공인중개사사무소  |  010-3548-4000', 72, 1030);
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
        copyRichHtml(_blogLastRichHtml, _blogLastPlain, '✅ 네이버 스마트에디터 ONE 서식 그대로 복사되었습니다. 글쓰기 창에서 Ctrl+V 해주세요.');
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
        toast('🖼️ 1080×1080 블로그 요약 카드 PNG가 저장되었습니다.');
    };

    // =========================================================================
    // FEATURE 5: 현장 임장·상담 음성 → 4종 동시 정리기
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
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
                    <div>
                        <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                            <span>🚗 현장 임장·상담 음성 → 4종 동시 정리기</span>
                        </h3>
                        <p class="text-sm text-slate-600 mt-1">차 안에서 말로만 남겨 놓으면 <b>① 매물 스펙 초안 ② 고객 니즈 요약 ③ 브리핑 현장 코멘트 ④ 손님 카톡 답장</b> 4가지를 자연스러운 말투로 한 번에 정리합니다.</p>
                    </div>
                    <button type="button" onclick="if(typeof switchBrokerSuiteSubTab==='function') switchBrokerSuiteSubTab('voice')" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm cursor-pointer shrink-0">🎙️ 기존 통화녹취 매칭기 →</button>
                </div>

                <!-- Mobile-Friendly Thumb Record Controls -->
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button type="button" id="fv-ai-mic-btn" onclick="window._fvToggleAiRec()" class="py-4 px-4 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-black text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer transition">
                        <span>🔴 현장 정밀 녹음 시작</span>
                    </button>
                    <button type="button" id="fv-quick-mic-btn" onclick="window._fvToggleQuickRec()" class="py-4 px-4 rounded-2xl bg-blue-50 hover:bg-blue-100 text-[#003891] border-2 border-blue-200 font-black text-base flex items-center justify-center gap-2 cursor-pointer transition">
                        <span>🎤 실시간 받아쓰기</span>
                    </button>
                    <label class="py-4 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-black text-base flex items-center justify-center gap-2 cursor-pointer transition">
                        <span>📎 녹음·자막파일 업로드 (4MB 이하)</span>
                        <input type="file" accept=".m4a,.mp3,.wav,.webm,.ogg,.txt,.srt,.vtt,audio/*,text/plain" class="hidden" onchange="window._fvUploadAudio(this)" />
                    </label>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="font-extrabold text-slate-600">샘플 체험:</span>
                        <button type="button" onclick="window._fvLoadSample('imjang')" class="px-3 py-1.5 rounded-full bg-blue-50 hover:bg-blue-100 text-[#003891] border border-blue-200 font-bold cursor-pointer">🏢 범어동 임장 매물 메모</button>
                        <button type="button" onclick="window._fvLoadSample('meeting')" class="px-3 py-1.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold cursor-pointer">👤 상인동 카페 손님 미팅</button>
                        <button type="button" onclick="window._fvLoadSample('residential')" class="px-3 py-1.5 rounded-full bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold cursor-pointer">🏠 황금동 아파트 매매 상담</button>
                    </div>
                    <span id="fv-status" class="font-bold text-slate-600">말씀하신 뒤 아래 [4종 한 번에 정리] 버튼을 눌러주세요.</span>
                </div>

                <textarea id="fv-transcript" rows="5" placeholder="현장 임장 내용이나 손님 미팅 내용을 녹음하거나 적어주세요.&#10;예: 방금 수성구 범어동 3층 38평 무권리 사무실 보고 나왔음. 보증금 5천 월세 280 관리비 25, 자주식 주차 15대, 내일 김원장님께 투어 안내 예정." class="w-full rounded-2xl border-slate-300 bg-slate-50 focus:bg-white text-sm sm:text-base leading-relaxed font-medium p-4"></textarea>

                <div class="flex flex-wrap items-center justify-end gap-2.5">
                    <button type="button" onclick="document.getElementById('fv-transcript').value='';document.getElementById('fv-output').innerHTML='';" class="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm cursor-pointer">비우기</button>
                    <button type="button" id="fv-run-btn" onclick="window._fvProcessAll4()" class="px-6 py-3 rounded-xl bg-[#0B2545] hover:bg-[#003891] text-white font-black text-sm sm:text-base cursor-pointer shadow-sm">⚡ 4종 실무 자료 한 번에 정리</button>
                </div>

                <div id="fv-output" class="space-y-4"></div>

                <div class="border-t border-slate-200 pt-3.5 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-sm font-black text-slate-800">📂 최근 현장 음성 메모 기록</span>
                        <button type="button" onclick="window._fvClearHistory()" class="text-xs sm:text-sm font-bold text-slate-500 hover:text-rose-600 cursor-pointer">기록 비우기</button>
                    </div>
                    <div id="fv-history" class="flex flex-wrap gap-2"></div>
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
            toast('정밀 녹음 기능을 찾을 수 없습니다. 실시간 받아쓰기를 이용해 주세요.');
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
        if (/\.(txt|srt|vtt)$/i.test(file.name)) {
            let txt = await file.text();
            if (/\.(srt|vtt)$/i.test(file.name)) {
                txt = txt
                    .replace(/^WEBVTT.*$/gm, '')
                    .replace(/^\d+\s*$/gm, '')
                    .replace(/\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}[^\n]*/g, '')
                    .replace(/\n{2,}/g, '\n')
                    .trim();
            }
            if (ta) ta.value = txt;
            if (st) st.textContent = `✅ 텍스트/자막 파일(${file.name})을 불러왔습니다.`;
            input.value = '';
            return;
        }
        const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
        if (file.size > MAX_AUDIO_BYTES) {
            const mb = (file.size / (1024 * 1024)).toFixed(1);
            if (st) st.textContent = `⚠️ 음성 파일이 너무 큽니다 (${mb}MB). 4MB 이하 파일(약 3~4분)이나 .txt/.srt 텍스트로 올려주세요.`;
            toast(`음성 파일은 4MB 이하만 업로드할 수 있습니다 (현재 ${mb}MB).`);
            input.value = '';
            return;
        }
        if (st) st.textContent = `⏳ 녹음 파일(${file.name})을 글로 옮기는 중입니다...`;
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
                if (st) st.textContent = `✅ 받아쓰기 완료! 이제 [4종 실무 자료 한 번에 정리]를 눌러주세요.`;
            } else {
                if (st) st.textContent = `⚠️ ${(resp && resp.error) || '받아쓰기에 실패했습니다.'}`;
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
        const regionM = txt.match(/(?:대구\s*|경북\s*)?(수성구|중구|동구|서구|남구|북구|달서구|달성군|군위군|경산시?)/);
        const dongM = txt.match(/([가-힣]{2,4}(?:동|읍|면|네거리|역))/);
        const regionPrefix = regionM
            ? (/^경산/.test(regionM[1]) ? `경북 ${regionM[1] === '경산' ? '경산시' : regionM[1]}` : `대구 ${regionM[1]}`)
            : '대구광역시';
        const address = [regionPrefix, dongM ? dongM[1] : ''].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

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
        if (/무권리/.test(txt)) highlights.push('무권리');
        if (/냉난방/.test(txt)) highlights.push('냉난방기 설치');
        if (/내부\s*화장실/.test(txt)) highlights.push('내부 화장실');
        if (/주차/.test(txt)) highlights.push(parkM ? parkM[1] : '주차 양호');
        if (/렌트프리/.test(txt)) highlights.push('렌트프리 협의');
        if (/신축|올수리/.test(txt)) highlights.push(/올수리/.test(txt) ? '올수리 상태' : '신축 건물');
        if (/역세권|도보\s*\d+분|코너/.test(txt)) highlights.push('역세권·접근성 양호');

        const areaPyeong = areaM ? parseFloat(areaM[1]) : 0;
        const title = `${address.replace(/^대구광역시\s*/, '')} ${areaPyeong ? areaPyeong + '평 ' : ''}${premiumText === '무권리' ? '무권리 ' : ''}${bizUnique.split('·')[0]} ${isSale ? '매매' : '임대'}`.replace(/\s+/g, ' ').trim();
        const budgetText = isSale
            ? (salePrice ? `매매 ${fmtManwon(salePrice)}` : '예산 협의')
            : `${deposit ? '보증금 ' + fmtManwon(deposit) : ''}${rent ? ' / 월세 ' + rent + '만원' : ''}`.trim() || '예산 협의';

        // Natural, grounded broker tone
        const briefingComment = [
            `현장 직접 다녀와서 확인한 ${address} 매물입니다.`,
            `${floorM ? floorM[1] + ', ' : ''}${areaPyeong ? '전용 약 ' + areaPyeong + '평 규모이고 ' : ''}${bizUnique} 자리로 쓰기 좋습니다.`,
            highlights.length ? `${highlights.slice(0, 3).join(', ')} 조건이 괜찮은 편이고, 세부 금액이나 입주 일정은 임대인분과 조율해 보겠습니다.` : '세부 조건은 현장 보시면서 함께 맞춰보시면 됩니다.'
        ].join(' ');

        const cName = clientM ? clientM[1] : '고객님';
        const kakaoFollowup = [
            `${cName}, 안녕하세요. 최가네부동산입니다.`,
            `방금 말씀 나누신 내용 잊지 않게 정리해서 보내드립니다.`,
            ``,
            `- 지역/업종: ${address} (${bizUnique})`,
            `- 조건: ${areaRangeM ? areaRangeM[1] : (areaPyeong ? '전용 약 ' + areaPyeong + '평' : '협의')} / ${budgetText}${premiumText ? ' / ' + premiumText : ''}`,
            highlights.length ? `- 참고사항: ${highlights.slice(0, 4).join(', ')}` : '',
            schedM ? `- 다음 일정: ${schedM[0]}` : `- 다음 안내: 조건 맞는 자리 추려서 브리핑 링크로 곧 보내드리겠습니다.`,
            ``,
            `혹시 바뀌거나 추가하실 조건 있으시면 편하게 답장 주세요.`,
            `최가네부동산공인중개사사무소 (010-3548-4000)`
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
        const btn = document.getElementById('fv-run-btn');
        if (!txt || txt.length < 4) { toast('현장 메모를 먼저 녹음하거나 입력해 주세요.'); return; }

        if (btn) { btn.disabled = true; btn.textContent = '⏳ 4종 정리 중...'; }
        let structured = null;
        let engineLabel = '규칙 기반 로컬 정리';
        let isFallback = true;
        let fallbackReason = '';

        try {
            const resp = await postAdminApi('ai-field-note', { transcript: txt });
            if (resp && resp.ok && resp.mode === 'gemini' && resp.data) {
                structured = resp.data;
                const mLabel = resp.modelLabel || resp.model || 'Gemini';
                const fbNote = resp.fallbackFrom ? ` (${resp.fallbackFrom} ${resp.primaryAttempts || 3}회 시도 후 전환)` : '';
                engineLabel = `${mLabel} 정밀 문맥 정리 완료${fbNote}`;
                isFallback = false;
            } else if (resp && resp.fallbackReason) {
                fallbackReason = resp.fallbackReason;
            }
        } catch (err) {
            fallbackReason = (err && err.message) || '네트워크 지연';
        }

        if (!structured) {
            structured = parseFieldNoteLocally(txt);
            engineLabel = `로컬 빠른 정리 (${fallbackReason || 'AI 응답 지연'})`;
        }

        _fvLastResult = structured;
        saveFieldVoiceHistory(txt, structured);
        renderFieldVoiceOutput(structured, engineLabel, isFallback);
        renderFieldVoiceHistory();
        if (btn) { btn.disabled = false; btn.textContent = '⚡ 4종 실무 자료 한 번에 정리'; }
    };

    function syncEditableFieldVoiceCards() {
        if (!_fvLastResult) return;
        const g = (id) => {
            const el = document.getElementById(id);
            return el ? String(el.value || '').trim() : null;
        };
        const pd = _fvLastResult.propertyDraft || (_fvLastResult.propertyDraft = {});
        const cn = _fvLastResult.clientNeeds || (_fvLastResult.clientNeeds = {});
        if (g('fv-pd-title') !== null) pd.title = g('fv-pd-title');
        if (g('fv-pd-address') !== null) pd.address = g('fv-pd-address');
        if (g('fv-pd-floor') !== null) pd.floor = g('fv-pd-floor');
        if (g('fv-pd-area') !== null) pd.areaPyeong = parseFloat(g('fv-pd-area')) || 0;
        if (g('fv-pd-price1') !== null) {
            const n = parseFloat(g('fv-pd-price1')) || 0;
            if (pd.tradeType === 'sale') pd.salePrice = n;
            else pd.deposit = n;
        }
        if (g('fv-pd-rent') !== null) pd.rent = parseFloat(g('fv-pd-rent')) || 0;
        if (g('fv-pd-premium') !== null) pd.premiumText = g('fv-pd-premium');
        if (g('fv-pd-parking') !== null) pd.parking = g('fv-pd-parking');

        if (g('fv-cn-name') !== null) cn.clientName = g('fv-cn-name');
        if (g('fv-cn-region') !== null) cn.region = g('fv-cn-region');
        if (g('fv-cn-biz') !== null) cn.businessType = g('fv-cn-biz');
        if (g('fv-cn-area') !== null) cn.areaWanted = g('fv-cn-area');
        if (g('fv-cn-budget') !== null) cn.budget = g('fv-cn-budget');
        if (g('fv-cn-next') !== null) cn.nextAction = g('fv-cn-next');
    }

    function renderFieldVoiceOutput(d, engineLabel, isFallback) {
        const outEl = document.getElementById('fv-output');
        if (!outEl) return;
        const pd = d.propertyDraft || {};
        const cn = d.clientNeeds || {};

        const bannerCls = isFallback
            ? 'px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-sm font-black flex flex-wrap items-center justify-between gap-2'
            : 'px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#003891] text-sm font-black flex flex-wrap items-center justify-between gap-2';

        outEl.innerHTML = `
            <div class="${bannerCls}">
                <span>${isFallback ? '⚡' : '✅'} 4종 실무 자료 정리 완료 (${esc(engineLabel)})</span>
                <span class="text-xs sm:text-sm font-bold">1~4번 카드 모두 직접 수정 후 복사·브리핑 연동 가능</span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-base text-[#0B2545]">1️⃣ 매물 스펙 초안 카드 (수정 가능)</span>
                        <span class="px-2.5 py-0.5 rounded bg-[#003891] text-white text-xs font-black">${pd.tradeType === 'sale' ? '매매' : '임대'}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3.5 border border-blue-100 text-xs sm:text-sm space-y-2">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div class="sm:col-span-2"><label class="text-[11px] font-bold text-slate-500">제목</label><input id="fv-pd-title" value="${esc(pd.title || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">소재지</label><input id="fv-pd-address" value="${esc(pd.address || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">층수</label><input id="fv-pd-floor" value="${esc(pd.floor || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">전용평수 (평)</label><input id="fv-pd-area" type="number" step="0.1" value="${esc(pd.areaPyeong || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">${pd.tradeType === 'sale' ? '매매가 (만원)' : '보증금 (만원)'}</label><input id="fv-pd-price1" type="number" value="${esc(pd.tradeType === 'sale' ? (pd.salePrice || '') : (pd.deposit || ''))}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            ${pd.tradeType !== 'sale' ? `<div><label class="text-[11px] font-bold text-slate-500">월세 (만원)</label><input id="fv-pd-rent" type="number" value="${esc(pd.rent || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>` : ''}
                            <div><label class="text-[11px] font-bold text-slate-500">권리금</label><input id="fv-pd-premium" value="${esc(pd.premiumText || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">주차</label><input id="fv-pd-parking" value="${esc(pd.parking || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                        </div>
                        <div class="flex flex-wrap gap-1.5 pt-1">${(pd.highlights || []).map(h => `<span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003891] text-xs font-extrabold">#${esc(h)}</span>`).join('')}</div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="window._fvAddToBriefingCard()" class="px-3.5 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">📌 손님 브리핑 카드로 추가</button>
                        <button type="button" onclick="window._fvCopyCard(1)" class="px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-[#003891] font-bold text-sm cursor-pointer">📋 스펙 복사</button>
                    </div>
                </div>

                <div class="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-base text-[#0B2545]">2️⃣ 고객 상담 니즈 요약 (수정 가능)</span>
                        <span class="px-2.5 py-0.5 rounded bg-emerald-700 text-white text-xs font-black">${esc(cn.clientName || '고객')}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3.5 border border-emerald-100 text-xs sm:text-sm space-y-2">
                        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div><label class="text-[11px] font-bold text-slate-500">고객명</label><input id="fv-cn-name" value="${esc(cn.clientName || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">희망 지역</label><input id="fv-cn-region" value="${esc(cn.region || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">희망 업종/용도</label><input id="fv-cn-biz" value="${esc(cn.businessType || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div><label class="text-[11px] font-bold text-slate-500">희망 면적</label><input id="fv-cn-area" value="${esc(cn.areaWanted || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div class="sm:col-span-2"><label class="text-[11px] font-bold text-slate-500">예산</label><input id="fv-cn-budget" value="${esc(cn.budget || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-bold p-1.5 mt-0.5" /></div>
                            <div class="sm:col-span-2"><label class="text-[11px] font-bold text-slate-500">다음 할 일</label><input id="fv-cn-next" value="${esc(cn.nextAction || '')}" class="w-full rounded-lg border-slate-200 text-xs sm:text-sm font-extrabold text-emerald-800 p-1.5 mt-0.5" /></div>
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="window._fvSearchInMatcher()" class="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer">🔍 자연어 매물 매칭기 검색</button>
                        <button type="button" onclick="window._fvCopyCard(2)" class="px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 font-bold text-sm cursor-pointer">📋 상담일지 복사</button>
                    </div>
                </div>

                <div class="p-4 rounded-2xl border-2 border-slate-200 bg-slate-50/70 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-black text-base text-[#0B2545]">3️⃣ 브리핑 현장 소장 코멘트</span>
                        <div class="flex gap-1.5">
                            <button type="button" onclick="window._fvPushCommentToBriefing()" class="px-3 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs sm:text-sm font-black cursor-pointer">📌 브리핑 반영</button>
                            <button type="button" onclick="window._fvCopyCard(3)" class="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs sm:text-sm font-bold cursor-pointer">📋 복사</button>
                        </div>
                    </div>
                    <textarea id="fv-edit-comment" rows="4" class="w-full rounded-xl border-slate-300 bg-white text-sm sm:text-[15px] leading-relaxed p-3.5 font-medium">${esc(d.briefingComment || '')}</textarea>
                </div>

                <div class="p-4 rounded-2xl border-2 border-amber-200 bg-amber-50/40 space-y-2.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="font-black text-base text-[#0B2545]">4️⃣ 고객 발송용 카톡 후속 답장</span>
                        <button type="button" onclick="window._fvCopyCard(4)" class="px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-500 text-slate-900 text-xs sm:text-sm font-black cursor-pointer">💬 카톡 복사</button>
                    </div>
                    <textarea id="fv-edit-kakao" rows="6" class="w-full rounded-xl border-amber-200 bg-white text-sm sm:text-[15px] leading-relaxed p-3.5 font-medium">${esc(d.kakaoFollowup || '')}</textarea>
                </div>
            </div>
        `;
    }

    window._fvCopyCard = function (num) {
        if (!_fvLastResult) return;
        syncEditableFieldVoiceCards();
        const pd = _fvLastResult.propertyDraft || {};
        const cn = _fvLastResult.clientNeeds || {};
        if (num === 1) {
            copyText(`[현장 매물 스펙]\n제목: ${pd.title}\n소재지: ${pd.address} ${pd.floor}\n면적: 전용 약 ${pd.areaPyeong || '-'}평\n금액: ${pd.tradeType === 'sale' ? fmtManwon(pd.salePrice) : fmtManwon(pd.deposit) + ' / 월 ' + (pd.rent || '-') + '만'}\n권리금/주차: ${pd.premiumText || '-'} / ${pd.parking || '-'}`, '매물 스펙이 복사되었습니다.');
        } else if (num === 2) {
            copyText(`[고객 상담 일지]\n고객: ${cn.clientName}\n지역: ${cn.region}\n업종: ${cn.businessType}\n면적/예산: ${cn.areaWanted} / ${cn.budget}\n입주: ${cn.moveIn}\n다음 할 일: ${cn.nextAction}`, '고객 상담 일지가 복사되었습니다.');
        } else if (num === 3) {
            copyText((document.getElementById('fv-edit-comment') || {}).value || _fvLastResult.briefingComment, '브리핑 코멘트가 복사되었습니다.');
        } else if (num === 4) {
            copyText((document.getElementById('fv-edit-kakao') || {}).value || _fvLastResult.kakaoFollowup, '카톡 후속 답장이 복사되었습니다.');
        }
    };

    window._fvAddToBriefingCard = function () {
        if (!_fvLastResult || !_fvLastResult.propertyDraft) return;
        syncEditableFieldVoiceCards();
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
        syncEditableFieldVoiceCards();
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
            el.innerHTML = `<span class="text-xs sm:text-sm text-slate-500">저장된 현장 메모 기록이 아직 없습니다.</span>`;
            return;
        }
        el.innerHTML = list.map((it, idx) => `
            <button type="button" onclick="window._fvLoadHistoryItem(${idx})" class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-blue-50 text-slate-800 hover:text-[#003891] border border-slate-200 text-xs sm:text-sm font-bold cursor-pointer">
                🕒 ${esc(it.date)} · ${esc(String(it.title || '').slice(0, 24))}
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
                renderFieldVoiceOutput(it.result, '저장된 기록 불러옴');
            }
        } catch (_) {}
    };

    window._fvClearHistory = function () {
        try { localStorage.removeItem(STORAGE_KEY_FIELD_HIST); } catch (_) {}
        renderFieldVoiceHistory();
        toast('현장 메모 기록을 비웠습니다.');
    };

    // -------------------------------------------------------------------------
    // PUBLIC MOUNT EXPORTS
    // -------------------------------------------------------------------------
    window.mountRealTradeTool = mountRealTradeTool;
    window.mountCommercialAreaTool = mountCommercialAreaTool;
    window.mountFormsPackTool = mountFormsPackTool;
    window.mountBlog30Tool = mountBlog30Tool;
    window.mountFieldVoiceTool = mountFieldVoiceTool;
    window.openKoreaLawdCodeModal = window._rtOpenLawdModal;
})();
