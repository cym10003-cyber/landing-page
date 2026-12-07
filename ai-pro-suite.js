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
    const STORAGE_KEY_BLOG30 = 'choi_blog30_calendar_v1';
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
            <a href="https://www.data.go.kr/iim/api/selectAPIAcountView.do" target="_blank" class="px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm shrink-0 text-center">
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
        const mDir = text.match(/(남향|동향|서향|북향|남동향|남서향|북동향|북서향)/);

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
                        ${(exp.isExpired || exp.isExpiringSoon) ? `<a href="https://www.data.go.kr/iim/api/selectAPIAcountView.do" target="_blank" class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-black">🔄 연장신청 바로가기</a>` : ''}
                        <button type="button" onclick="window._aiProToggleKeyPanel('${prefix}')" class="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-xs sm:text-sm font-extrabold text-slate-800 cursor-pointer">
                            ⚙️ 인증키 · 만료일 설정
                        </button>
                    </div>
                </div>
                <div id="${prefix}-key-panel" class="hidden pt-3 border-t border-slate-200 space-y-2.5">
                    <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                        <input type="text" id="${prefix}-key-input" value="${esc(saved)}" placeholder="data.go.kr 일반 인증키 (Encoding / Decoding 자동 인식)" class="sm:col-span-6 rounded-lg border-slate-300 bg-white text-sm font-mono p-2.5" />
                        <div class="sm:col-span-3 flex items-center gap-1.5">
                            <span class="text-xs font-extrabold text-slate-600 shrink-0">만료일:</span>
                            <input type="date" id="${prefix}-expiry-input" value="${esc(exp.dateStr)}" class="flex-1 rounded-lg border-slate-300 bg-white text-sm font-bold p-2" />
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
        if (priceEl) priceEl.value = d.salePrice || d.deposit || '';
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

        const dongMatch = q.match(/([가-힣]{2,4}(?:동|읍|면))/);
        const dongEl = document.getElementById('rt-dong');
        if (dongEl) dongEl.value = (dongMatch && !/부동산|구동/.test(dongMatch[1])) ? dongMatch[1] : '';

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
        const modeTag = data.mode === 'live' ? '국토교통부 실거래가 공개시스템 기준' : '대구 기준 참고용 시세 자료';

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
                <button type="button" onclick="window._rtPushToBriefing()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shadow-xs">📌 손님 브리핑에 실거래 섹션 넣기 (ON/OFF 가능)</button>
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
        copyText(buildRealTradeBriefingText(_rtState.lastResponse), '실거래가 브리핑 문구가 복사되었습니다.');
    };

    window._rtPushToBriefing = function () {
        if (!_rtState.lastResponse) return;
        const d = _rtState.lastResponse;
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
                        <span class="font-extrabold text-slate-600">대구 핵심 상권 빠른선택:</span>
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
        if (addrEl) addrEl.value = `${d.address} (#${d.propNo} ${d.title.slice(0, 20)})`;
        if (noEl) noEl.value = String(d.propNo || '');
        document.getElementById('ca-lat').value = d.lat;
        document.getElementById('ca-lng').value = d.lng;
        if (d.hasCoords) {
            _caUseAutoGeocode = false;
            updateCommercialCoordStatus(`📍 등록 매물 #${d.propNo} 좌표 연동 완료 (${d.address})`, 'live');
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
        document.getElementById('ca-address').value = `대구 ${h.name}`;
        document.getElementById('ca-lat').value = h.lat;
        document.getElementById('ca-lng').value = h.lng;
        _caUseAutoGeocode = false;
        updateCommercialCoordStatus(`📍 빠른선택 위치: 대구 ${h.name}`, 'live');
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
        const modeTag = data.mode === 'live' ? '소상공인시장진흥공단 상권정보 기준' : '대구 상권 기준 참고 자료';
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

        const bannerHtml = data.mode === 'live'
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
                <button type="button" onclick="window._caPushToBriefing()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shadow-xs">📌 손님 브리핑에 상권분석 섹션 넣기 (ON/OFF 가능)</button>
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
        copyText(buildCommercialBriefingText(_caLastResponse), '상권·공백업종 문구가 복사되었습니다.');
    };

    window._caPushToBriefing = function () {
        if (!_caLastResponse) return;
        const d = _caLastResponse;
        const body = buildCommercialBriefingText(d);
        const title = `${d.address} 반경 ${d.radius}m 상권 · 주변 공백업종 분석 (총 ${d.totalStores}곳)`;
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
                        <div class="col-span-2 sm:col-span-4">
                            <label class="block text-xs font-extrabold text-slate-600 mb-1">추가 특약 (렌트프리, 인허가 조건부, 원상복구 등)</label>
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
            if (conv < 5000) conv = base + rent * 70;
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
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">주차 / 승강기</th><td class="p-2.5 border-r border-slate-300">${fieldHtml(f.parking, '주차대수·승강기')}</td><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">위반건축물 여부</th><td class="p-2.5">${fieldHtml('', '건축물대장 변동사항 열람')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">거래예정금액</th><td class="p-2.5" colspan="3">${priceSummaryHtml}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">권리관계 (등기부)</th><td class="p-2.5" colspan="3">소유자: ${fieldHtml(f.owner, '등기부 갑구')} · 근저당/압류/신탁 여부: ${fieldHtml('', '계약 당일 등기부등본 열람 첨부')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">내부 시설·상태</th><td class="p-2.5" colspan="3">수도·전기·가스·소방·배수·누수·벽면 상태: ${fieldHtml('', '임대인(매도인) 고지 및 현장 육안 확인')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">법정 중개보수 안내</th><td class="p-2.5" colspan="3"><span class="font-bold text-[#003891]">${esc(fee.note)}</span><div class="text-xs text-slate-500 mt-1">※ 실제 중개보수는 법정 상한요율 범위 안에서 당사자 협의로 결정됩니다.</div></td></tr>
                            <tr><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">특약·전달사항</th><td class="p-2.5" colspan="3">${fieldHtml(f.special, '특약사항 기재')}</td></tr>
                        </tbody>
                    </table>
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                        <b>개업공인중개사:</b> 최가네부동산공인중개사사무소 | 대표 최이명 | 등록번호 제27260-2023-00018호 | 대구 수성구 달구벌대로 2342, 1층 | 010-3548-4000
                    </div>
                </div>
            `;
            plain = `${formKindTitle}\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')}\n2. 용도/승인일: ${fieldPlain(f.usage)} / ${fieldPlain(f.approval)}\n3. 면적: 전용 ${fieldPlain(f.exclu)} / 공급·연면적 ${fieldPlain(f.supply)}\n4. 주차/승강기: ${fieldPlain(f.parking)}\n5. 거래금액: ${priceSummaryPlain}\n6. 권리관계: 소유자 ${fieldPlain(f.owner)} / 근저당·신탁 [계약 당일 등기부 열람 첨부]\n7. 법정 중개보수 상한: ${fee.note}\n8. 특약사항: ${fieldPlain(f.special)}\n\n최가네부동산공인중개사사무소 (010-3548-4000)`;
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
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">입금 계좌</th><td class="p-2.5">소유자(${fieldHtml(f.owner, '소유자 성명')}) 명의 계좌: ${fieldHtml('', '은행명·계좌번호 확인 기재')}</td></tr>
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
            plain = `[최가네부동산 가계약금 안내 및 약정 정리]\n\n1. 목적물: ${fieldPlain(f.address)} ${fieldPlain(f.floor, '층/호수')} (전용 ${fieldPlain(f.exclu)})\n2. 거래조건: ${priceSummaryPlain}${f.premium ? ' / 권리금 ' + f.premium : ''}\n3. 가계약금: ${f.prepay > 0 ? fmtManwon(f.prepay) : '[현장 확인 필요]'} (본계약 시 계약금 일부 충당)\n4. 입금계좌: 소유자(${fieldPlain(f.owner)}) 명의 [은행·계좌번호 확인]\n5. 본계약 예정: ${fieldPlain(f.contractDate)}\n\n[가계약 해제·반환 약정]\n- 단순 변심으로 임차인(매수인) 포기 시 가계약금 미반환\n- 임대인(매도인) 일방 파기 시 배액 배상\n- 등기부 중대 하자·위반건축물·관청 인허가 불가 시 원금 전액 반환${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n위 내용 확인 후 입금 부탁드립니다.\n최가네부동산공인중개사사무소 (010-3548-4000)`;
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
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">양도인 / 양수인</th><td class="p-2.5">양도인(현 임차인): ${fieldHtml(f.owner, '양도인 성명')} / 양수인(신규 임차인): ${fieldHtml(f.tenant, '양수인 성명')}</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">권리금 총액</th><td class="p-2.5 font-black text-[#003891]">${fieldHtml(f.premium, '권리금 금액 기재')} (계약금 10% / 잔금 90% · 임대차 잔금일 동시이행)</td></tr>
                            <tr class="border-b border-slate-300"><th class="bg-slate-100 p-2.5 text-left border-r border-slate-300">양도 시설·집기</th><td class="p-2.5">현장 인테리어·냉난방기·설비 일체 현 상태 인계 (세부 비품 목록은 현장 사진 및 별지 첨부: ${fieldHtml('', '제외 집기·리스기기 유무 확인')})</td></tr>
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
            plain = `[권리금(시설·영업 양수도) 계약서 초안]\n작성일: ${today}\n\n1. 소재지: ${fieldPlain(f.address)} ${fieldPlain(f.floor)}\n2. 양도인 / 양수인: ${fieldPlain(f.owner)} / ${fieldPlain(f.tenant)}\n3. 권리금 총액: ${fieldPlain(f.premium, '권리금 금액')}\n4. 신규 임대차 조건: ${priceSummaryPlain}\n\n[필수 안전 특약]\n- 본 계약은 임대인과의 신규 임대차계약 체결을 조건으로 하며, 양수인 귀책 없이 미체결 시 권리금 계약금 전액 반환.\n- 잔금일 전 공과금·관리비·세금·리스기기 일체 양도인 정산 및 폐업/지위승계 협조.\n- 향후 원상복구 범위는 임대인과 사전 협의 후 신규 임대차계약서에 명시.${f.special ? '\n- 추가 특약: ' + f.special : ''}\n\n최가네부동산공인중개사사무소 (010-3548-4000)`;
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
    // FEATURE 4: 지역 키워드 30일 블로그 스튜디오 (자연스러운 현장 말투 + PNG 카드)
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
            ['📊 시세·실거래', `${r} ${n}, 최근 3개월 실거래·임대료 시세 정리`, `${shortR} ${n} 시세`],
            ['💡 실무·계약팁', `${t}이 계약 전 꼭 봐야 할 건축물대장 3곳`, `${shortR} 건축물대장 확인`],
            ['🏢 입지·매물', `${r} 대로변 vs 이면도로, ${n} 조건 비교`, `${shortR} ${n} 입지`],
            ['❓ 실전 Q&A', `"관리비랑 부가세는 따로 내나요?" ${n} 자주 묻는 질문 5가지`, `${n} 관리비 부가세`],
            ['🏢 입지·매물', `${r} 주차 편한 ${n} 고를 때 현장 체크사항`, `${shortR} 주차 편한 ${n}`],
            ['💡 실무·계약팁', `무권리 vs 권리금 자리, ${t} 입장에서 따져볼 계산법`, `${shortR} 무권리 권리금`],
            ['📊 시세·실거래', `${r} 평형대별(20평·30평·50평) 요즘 예산 감 잡기`, `${shortR} 평당 임대료`],
            ['💡 실무·계약팁', `인테리어 기간 렌트프리(무상임대), 실제로 협의되는 선`, `상가 렌트프리 협의`],
            ['🏢 입지·매물', `${r} 반경 500m 상권 분위기 — 주변에 적은 업종 정리`, `${shortR} 상권 현황`],
            ['❓ 실전 Q&A', `가계약금 보내기 전 문자에 꼭 남겨야 할 3줄`, `가계약금 반환 특약`],
            ['💡 실무·계약팁', `${n} 원상복구 분쟁 피하려면 입주 날 이 사진부터 찍으세요`, `상가 원상복구 기준`],
            ['📊 시세·실거래', `${r} 신축 vs 구축 ${n}, 초기 비용과 월 고정비 차이`, `${shortR} 신축 구축 비교`],
            ['🏢 입지·매물', `${r} 1층·중층 간판 위치와 출입구 동선 확인 팁`, `${shortR} 대로변 상가`],
            ['❓ 실전 Q&A', `전용면적이랑 공급면적 차이, 실평수 헷갈리지 않는 법`, `전용면적 공급면적 차이`],
            ['💡 실무·계약팁', `등기부등본 근저당·신탁 물건, 계약 전 확인 순서`, `신탁 부동산 계약 주의`],
            ['🏢 입지·매물', `${r} 역세권 도보 5분 안쪽 라인별 현장 분위기`, `${shortR} 역세권 매물`],
            ['📊 시세·실거래', `요즘 ${r} ${n} 공실 분위기와 임대인 조율 현황`, `${shortR} 공실 현황`],
            ['💡 실무·계약팁', `${t}이 미리 챙겨야 할 구청 인허가·소방·장애인편의시설`, `${n} 인허가 확인`],
            ['❓ 실전 Q&A', `법인 명의 계약 vs 개인사업자 계약, 준비 서류 차이`, `법인 임대차 계약`],
            ['🏢 입지·매물', `${r} 승강기·내부 화장실 갖춘 중대형 ${n} 조건`, `${shortR} 중대형 ${n}`],
            ['💡 실무·계약팁', `권리금 계약서에 '임대차 성립 조건' 한 줄이 빠지면 생기는 일`, `권리금 계약서 특약`],
            ['📊 시세·실거래', `${r} 인근 3개 동 ${n} 시세·접근성 한눈에 비교`, `${shortR} 동별 시세`],
            ['🏢 입지·매물', `${t}이 실제로 많이 찾는 층수·채광·주차 조건`, `${shortR} ${n} 추천`],
            ['❓ 실전 Q&A', `중도 해지·계약 갱신요구권, 상가임대차법 쉽게 정리`, `상가 계약갱신요구권`],
            ['💡 실무·계약팁', `전기 승압·배관·천장고, 인테리어비 아끼는 현장 확인법`, `상가 인테리어 체크`],
            ['🏢 입지·매물', `${r} 현장 투어 3곳 보고 결정할 때 비교하는 기준`, `${shortR} 매물 비교`],
            ['📊 시세·실거래', `요즘 금리에 ${r} 매매 vs 월세, 어떻게 결정할까`, `${shortR} 매매 월세 비교`],
            ['💡 실무·계약팁', `잔금일 당일 등기부 재열람부터 확정일자·사업자등록까지`, `상가 잔금일 순서`],
            ['❓ 실전 Q&A', `홈페이지에 안 올라온 현장 비공개 매물은 왜 따로 있나요?`, `${shortR} 비공개 매물`],
            ['🏢 입지·매물', `${r} ${n} 이번 달 현장 정리 및 맞춤 브리핑 안내`, `${shortR} ${n} 부동산`]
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
            <div class="bg-white dark:bg-slate-900 p-4 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3.5">
                    <div>
                        <h3 class="font-black text-lg sm:text-xl text-[#0B2545] dark:text-white flex items-center gap-2">
                            <span>✍️ 지역 키워드 30일 블로그 스튜디오 + 스마트에디터 ONE 복사 · 요약 PNG</span>
                        </h3>
                        <p class="text-sm text-slate-600 mt-1">AI 티 나지 않는 담백한 현장 말투로 30일치 글감과 원고를 만들고, 서식 유지 복사 + 1080×1080 대표 이미지까지 한 번에 뽑습니다.</p>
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
                            <select id="b30-post-select" onchange="window._b30BuildDraft()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold p-2.5">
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
                            <span>📅 30일 발행 캘린더 (클릭 시 원고 생성)</span>
                            <span class="text-xs text-slate-500">체크 시 발행완료 저장</span>
                        </div>
                        <div id="b30-calendar-list" class="space-y-2 max-h-[720px] overflow-y-auto pr-1"></div>
                    </div>

                    <div class="lg:col-span-7 space-y-3.5">
                        <div class="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                            <div class="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                                <b>안전 발행 안내:</b> 자동 로그인 프로그램은 네이버 저품질·차단 위험이 큽니다. 아래 <b>[스마트에디터 ONE 리치 복사]</b> 후 네이버 글쓰기에 <code>Ctrl+V</code>하시면 제목·표·인용구 서식이 그대로 붙습니다.
                            </div>
                            <button type="button" onclick="window._b30CopyRich()" class="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm cursor-pointer shrink-0 shadow-xs">📋 스마트에디터 ONE 복사</button>
                        </div>

                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <span id="b30-char-count" class="text-sm font-black text-[#003891]">원고 길이: 0자</span>
                            <div class="flex gap-2">
                                <button type="button" onclick="window._b30CopyPlain()" class="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-sm cursor-pointer">📄 순수 텍스트 복사</button>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">⬇️ 요약 카드 PNG</button>
                            </div>
                        </div>

                        <div id="b30-draft-preview" class="rounded-2xl border border-slate-200 bg-white p-5 max-h-[460px] overflow-y-auto text-sm sm:text-[15px] leading-relaxed"></div>

                        <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                            <div class="flex items-center justify-between">
                                <span class="text-sm font-black text-[#0B2545]">🖼️ 블로그 첨부용 1080×1080 요약 카드 (자동 생성)</span>
                                <button type="button" onclick="window._b30DownloadCardPng()" class="px-3.5 py-1.5 rounded-xl bg-[#0B2545] text-white text-xs sm:text-sm font-black cursor-pointer">PNG 다운로드</button>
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
        toast(`📅 "${region} · ${niche}" 30일 글감이 새로 만들어졌습니다.`);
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
                <div onclick="window._b30SelectDay(${it.day})" class="p-3 rounded-xl border cursor-pointer transition flex items-start gap-2.5 ${active ? 'bg-blue-50 border-[#003891] shadow-2xs' : 'bg-white border-slate-200 hover:bg-slate-50'}">
                    <input type="checkbox" ${it.done ? 'checked' : ''} onclick="window._b30ToggleDone(${it.day}, event)" class="mt-1 w-4 h-4 rounded text-emerald-600 cursor-pointer" title="발행 완료 체크" />
                    <div class="min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-1.5 text-xs">
                            <span class="px-2 py-0.5 rounded bg-[#0B2545] text-white font-black">DAY ${it.day}</span>
                            <span class="font-bold text-[#003891]">${esc(it.pillar)}</span>
                            <span class="text-slate-500 truncate">#${esc(it.keyword)}</span>
                        </div>
                        <div class="text-sm font-extrabold mt-1 ${it.done ? 'line-through text-slate-400' : 'text-slate-900'}">${esc(it.title)}</div>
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
            ['매물번호', `#${linked.propNo} (현장 직접 확인)`],
            ['소재지', linked.address],
            ['층수 / 전용면적', `${linked.floor || '현장 확인'} / 전용 ${linked.exclusivePyeong ? linked.exclusivePyeong + '평' : '현장 확인'}`],
            ['거래 조건', linked.tradeType === 'sale' ? `매매 ${fmtManwon(linked.salePrice)}` : `보증금 ${fmtManwon(linked.deposit)} / 월세 ${linked.rent ? linked.rent + '만원' : '협의'}`],
            ['주차 / 참고', `${linked.parking || '문의 시 안내'} ${linked.premiumText ? '· ' + linked.premiumText : ''}`]
        ] : [
            ['대상 지역', r],
            ['검토 분야', n],
            ['핵심 키워드', kw],
            ['사전 확인 1', '건축물대장 용도 · 실전용면적 · 위반건축물 여부'],
            ['사전 확인 2', '인근 실거래 시세 비교 · 주차 · 렌트프리 협의']
        ];

        const hashtags = [
            `#${shortR.replace(/\s+/g, '')}부동산`, `#대구부동산`, `#최가네부동산`,
            `#${kw.replace(/\s+/g, '')}`, `#대구상가임대`, `#대구사무실임대`,
            `#수성구부동산`, `#대구병의원임대`, `#대구건물매매`, `#대구실거래가`, `#무권리상가`, `#대구중개`
        ].join(' ');

        // Natural, human Daegu broker tone — zero AI clichés
        const richHtml = `
            <div style="font-family:'Noto Sans KR','Malgun Gothic',sans-serif; color:#1e293b; line-height:1.9; font-size:15.5px;">
                <h2 style="font-size:21px; font-weight:900; color:#0B2545; border-bottom:3px solid #003891; padding-bottom:10px; margin-bottom:16px;">${esc(topic.title)}</h2>
                <p>안녕하세요, 대구 수성구 <b>최가네부동산공인중개사사무소</b>입니다.</p>
                <p>요즘 <b>${esc(r)}</b> 쪽에서 <b>${esc(n)}</b> 자리를 알아보시는 분들과 통화하다 보면 거의 비슷한 부분을 제일 먼저 물어보십니다.<br>시세가 적당한지, 그리고 계약하고 나서 나중에 걸릴 만한 문제(용도·관리비·원상복구)는 없는지입니다.</p>

                <blockquote style="background:#f0f6ff; border-left:4px solid #003891; padding:14px 16px; margin:18px 0; border-radius:6px; font-weight:700; color:#0B2545;">
                    현장 상담 전 먼저 보시면 좋은 3가지<br>
                    1. ${esc(r)} 최근 실거래가와 지금 보시는 조건을 숫자로 먼저 비교해 보세요.<br>
                    2. 광고 평수만 보지 마시고 건축물대장 용도와 전용면적을 서류로 먼저 확인하셔야 합니다.<br>
                    3. 월세만 보지 말고 관리비·부가세·렌트프리까지 합쳐서 1년 비용으로 따져보시는 게 정확합니다.
                </blockquote>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">1. ${esc(r)} ${esc(n)} 기본 정리표</h3>
                <table style="width:100%; border-collapse:collapse; margin:12px 0; font-size:14.5px;">
                    <tbody>
                        ${specRows.map(([k, v]) => `<tr><th style="background:#f8fafc; border:1px solid #cbd5e1; padding:10px 12px; text-align:left; width:34%; color:#0B2545;">${esc(k)}</th><td style="border:1px solid #cbd5e1; padding:10px 12px;">${esc(v)}</td></tr>`).join('')}
                    </tbody>
                </table>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">2. 현장에서 자주 놓치는 부분 3가지</h3>
                <p><b>① 건축물대장 용도와 실제 전용면적</b><br>사진만 보고 현장에 나가보면 생각보다 실평수가 좁거나, 하시려는 업종에 필요한 건축물 용도(제1종·제2종 근린생활시설, 업무시설 등)가 안 맞아서 인허가가 막히는 경우가 종종 있습니다. 저희는 투어 잡기 전에 등기부랑 건축물대장부터 먼저 떼서 헛걸음 안 하시게 정리해 드립니다.</p>
                <p><b>② 같은 동네라도 횡단보도·주차 동선 차이</b><br>같은 ${esc(shortR)} 안에서도 대로변 코너인지, 주차장 들어가기 편한지, 주변에 겹치는 업종이 얼마나 몰려 있는지에 따라 체감 분위기가 꽤 다릅니다. 지도로 반경 500m 안에 어떤 가게들이 들어와 있는지 같이 보고 들어가셔야 덜 고생합니다.</p>
                <p><b>③ 월세보다 관리비·원상복구 조건</b><br>월세가 조금 싸 보여도 공용관리비나 냉난방·주차비가 따로 크면 결국 부담이 비슷해집니다. 반대로 월세는 시세대로 가더라도 렌트프리(공사 기간 무상임대)를 한 달 이상 받거나 원상복구 범위를 미리 깔끔하게 적어두면 초기 자금을 꽤 아낄 수 있습니다.</p>

                <h3 style="font-size:17px; font-weight:800; color:#003891; margin-top:22px; margin-bottom:10px;">3. 손님들이 자주 물어보시는 질문</h3>
                <p><b>Q. 마음에 드는 자리가 나오면 가계약금부터 바로 넣어야 하나요?</b><br>A. 급하게 넣기 전에 등기부 근저당·신탁 여부, 위반건축물 유무, 관할 구청 인허가 가능 여부부터 확인하는 게 먼저입니다. 가계약금을 보내실 때도 본계약 날짜와 인허가 불가 시 반환 조건을 문자로 남겨두셔야 마음이 놓입니다.</p>
                <p><b>Q. 홈페이지에 안 올라와 있는 자리도 같이 볼 수 있나요?</b><br>A. 네, 건물주분이나 기존 세입자 요청으로 온라인에 못 올리는 현장 매물이 꽤 있습니다. 원하시는 동네와 평수, 대략적인 예산만 알려주시면 비교하시기 편하게 링크 한 장으로 정리해서 보내드립니다.</p>

                <div style="background:#0B2545; color:#ffffff; padding:16px 18px; border-radius:10px; margin-top:22px;">
                    <div style="font-weight:900; font-size:16px; color:#facc15;">📞 ${esc(r)} ${esc(n)} 상담 및 현장 안내</div>
                    <div style="margin-top:6px; font-size:14px; line-height:1.75;">
                        최가네부동산공인중개사사무소 | 대표 공인중개사 최이명<br>
                        등록번호: 제27260-2023-00018호 | 대구광역시 수성구 달구벌대로 2342, 1층<br>
                        직통 연락처: <b>010-3548-4000</b> (안내 중일 때 문자 남겨주시면 확인하는 대로 연락드립니다)
                    </div>
                </div>
                <p style="color:#003891; font-weight:700; margin-top:14px; font-size:14px;">${esc(hashtags)}</p>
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
        if (cntEl) cntEl.textContent = `DAY ${topic.day} · 약 ${plainText.length.toLocaleString()}자 (현장 말투 정리 완료)`;

        drawBlogSummaryCard(topic, specRows);
    };

    function drawBlogSummaryCard(topic, specRows) {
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
        ctx.fillRect(72, 74, 140, 10);

        const kFont = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';

        // Top badge — natural broker title (NO "AI 리포트"!)
        ctx.font = `800 30px ${kFont}`;
        ctx.fillStyle = '#FACC15';
        ctx.fillText(`최가네부동산 현장 정리 · DAY ${topic.day}`, 72, 134);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `900 52px ${kFont}`;
        const titleLines = wrapCanvasText(ctx, topic.title, W - 144, 3);
        let y = 216;
        titleLines.forEach(line => {
            ctx.fillText(line, 72, y);
            y += 70;
        });

        const boxY = Math.max(410, y + 24);
        const boxH = 470;
        roundRect(ctx, 72, boxY, W - 144, boxH, 28, '#FFFFFF');

        ctx.fillStyle = '#003891';
        ctx.font = `900 32px ${kFont}`;
        ctx.fillText('핵심 내용 요약', 112, boxY + 64);

        let ry = boxY + 122;
        (specRows || []).slice(0, 5).forEach(([k, v]) => {
            roundRect(ctx, 108, ry - 36, W - 216, 62, 14, '#F1F5F9');
            ctx.fillStyle = '#003891';
            ctx.font = `800 25px ${kFont}`;
            ctx.fillText(String(k).slice(0, 10), 130, ry + 4);
            ctx.fillStyle = '#0F172A';
            ctx.font = `700 25px ${kFont}`;
            ctx.fillText(String(v).slice(0, 26), 340, ry + 4);
            ry += 74;
        });

        ctx.fillStyle = '#94A3B8';
        ctx.font = `700 26px ${kFont}`;
        ctx.fillText('대구 병의원 · 사무실 · 상가 · 빌딩 · 주거 중개', 72, 980);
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
                        <span>📎 녹음파일 업로드</span>
                        <input type="file" accept=".m4a,.mp3,.wav,.webm,.ogg,.txt,audio/*,text/plain" class="hidden" onchange="window._fvUploadAudio(this)" />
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
        if (/\.txt$/i.test(file.name)) {
            const txt = await file.text();
            if (ta) ta.value = txt;
            if (st) st.textContent = `✅ 텍스트 파일(${file.name})을 불러왔습니다.`;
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
        let engineLabel = '즉시 정리 완료';

        try {
            const resp = await postAdminApi('ai-field-note', { transcript: txt });
            if (resp && resp.ok && resp.mode === 'gemini' && resp.data) {
                structured = resp.data;
                engineLabel = '정밀 문맥 정리 완료';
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
            <div class="px-4 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[#003891] text-sm font-black flex flex-wrap items-center justify-between gap-2">
                <span>✅ 4종 실무 자료 정리 완료 (${esc(engineLabel)})</span>
                <span class="text-xs sm:text-sm font-bold">각 카드는 수정·복사·브리핑 연동 가능</span>
            </div>

            <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div class="p-4 rounded-2xl border-2 border-blue-200 bg-blue-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-base text-[#0B2545]">1️⃣ 매물 스펙 초안 카드</span>
                        <span class="px-2.5 py-0.5 rounded bg-[#003891] text-white text-xs font-black">${pd.tradeType === 'sale' ? '매매' : '임대'}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3.5 border border-blue-100 text-sm space-y-1.5">
                        <div><b>제목:</b> ${esc(pd.title || '-')}</div>
                        <div><b>소재지:</b> ${esc(pd.address || '-')} ${pd.floor ? '(' + esc(pd.floor) + ')' : ''}</div>
                        <div><b>전용면적:</b> ${pd.areaPyeong ? `약 ${pd.areaPyeong}평 (${Math.round(pd.areaPyeong * 3.3058)}㎡)` : '현장 확인 필요'}</div>
                        <div><b>금액:</b> ${pd.tradeType === 'sale' ? `매매 ${fmtManwon(pd.salePrice)}` : `보증금 ${fmtManwon(pd.deposit)} / 월세 ${pd.rent ? pd.rent + '만원' : '협의'}${pd.managementFee ? ' / 관리비 ' + pd.managementFee + '만원' : ''}`}</div>
                        <div><b>권리금/주차:</b> ${esc(pd.premiumText || '-')} · ${esc(pd.parking || '확인 필요')}</div>
                        <div class="flex flex-wrap gap-1.5 pt-1">${(pd.highlights || []).map(h => `<span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#003891] text-xs font-extrabold">#${esc(h)}</span>`).join('')}</div>
                    </div>
                    <div class="flex flex-wrap gap-2">
                        <button type="button" onclick="window._fvAddToBriefingCard()" class="px-3.5 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-sm cursor-pointer">📌 손님 브리핑 카드로 추가</button>
                        <button type="button" onclick="window._fvCopyCard(1)" class="px-3.5 py-2.5 rounded-xl bg-white border border-blue-200 text-[#003891] font-bold text-sm cursor-pointer">📋 스펙 복사</button>
                    </div>
                </div>

                <div class="p-4 rounded-2xl border-2 border-emerald-200 bg-emerald-50/30 space-y-3">
                    <div class="flex items-center justify-between">
                        <span class="font-black text-base text-[#0B2545]">2️⃣ 고객 상담 니즈 요약</span>
                        <span class="px-2.5 py-0.5 rounded bg-emerald-700 text-white text-xs font-black">${esc(cn.clientName || '고객')}</span>
                    </div>
                    <div class="bg-white rounded-xl p-3.5 border border-emerald-100 text-sm space-y-1.5">
                        <div><b>희망 지역:</b> ${esc(cn.region || '-')}</div>
                        <div><b>희망 업종/용도:</b> ${esc(cn.businessType || '-')}</div>
                        <div><b>희망 면적 / 예산:</b> ${esc(cn.areaWanted || '-')} / ${esc(cn.budget || '-')}</div>
                        <div><b>입주 시기:</b> ${esc(cn.moveIn || '협의')}</div>
                        <div><b>다음 할 일:</b> <span class="font-extrabold text-emerald-800">${esc(cn.nextAction || '-')}</span></div>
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
