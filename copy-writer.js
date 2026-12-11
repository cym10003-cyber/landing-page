/**
 * copy-writer.js — 최가네부동산 정교한 에디토리얼 글쓰기 엔진 (AI 말투 제거 · 카드뉴스 & 릴스 공통)
 * -----------------------------------------------------------------------------
 * - 100% 클라이언트 0원 즉시 작동 (API 키·과금 불필요) + 선택형 Gemini 정교 다듬기(Graceful Fallback)
 * - 매물 원문에서 실제 숫자(평당 월세·연면적 평당가·월 총 고정비·층별 면적), 현장 디테일(유리샤시·자동문·
 *   냉난방기 대수·화장실·주차 조건·인테리어/철거·업종 제한)을 정밀 추출해 사람 작가가 꼼꼼히 쓴 문장으로 구성
 * - AI 특유 상투어("자리 잡은", "압도적", "초가성비", "최적화", "완벽한", "선점", "0순위", "~는 물론",
 *   "놓치지 마세요", "100% 무권리" 등) 전면 차단 + 한국어 조사(은/는, 이/가, 을/를, 과/와, 으로/로) 자동 보정
 * - 공인중개사법 표시·광고법 18~19종(㎡, 방향 기준점, 개업공인중개사 5요소, 금지어 차단) 100% 보존
 */
(function (root) {
    'use strict';

    const STYLE_STORAGE_KEY = 'choi_copy_writer_style_v1';

    const WRITER_STYLES = [
        {
            id: 'column',
            label: '✍️ 담백한 칼럼형',
            short: '담백한 칼럼형',
            desc: '군더더기 없이 핵심 팩트와 숫자만 차분하게 짚는 전문가 칼럼 톤 (기본 추천)'
        },
        {
            id: 'numbers',
            label: '📊 숫자·조건 브리핑형',
            short: '숫자·브리핑형',
            desc: '평당 단가·월 총 고정비·권리금 절감·층별 면적 배분부터 또렷하게 정리하는 실속 톤'
        },
        {
            id: 'story',
            label: '🏡 현장 답사 스토리형',
            short: '현장 스토리형',
            desc: '건물 앞에 섰을 때 보이는 외관·동선·주차·입점 그림을 현장 메모처럼 들려주는 톤'
        }
    ];

    const FORBIDDEN_AD_RE = /(무조건\s*대박|100%\s*(?:보장|수익|만족|완벽)|확정\s*수익|투자\s*성공\s*보장|절대\s*손해\s*없|수익\s*보장|무조건\s*성공)/gi;

    // 대구·경산 실제 역명 화이트리스트 (비역명 단어 오탐 방지)
    const DAEGU_STATIONS = [
        '고산역', '신매역', '사월역', '정평역', '임당역', '영남대역', '대공원역', '연호역', '담티역',
        '만촌역', '수성구청역', '범어역', '대구은행역', '경대병원역', '반월당역', '청라언덕역', '반고개역',
        '내당역', '두류역', '감삼역', '죽전역', '용산역', '이곡역', '성서산업단지역', '계명대역', '강창역',
        '대실역', '다사역', '문양역', '동대구역', '대구역', '중앙로역', '명덕역', '교대역', '영대병원역',
        '현충로역', '안지랑역', '대명역', '서부정류장역', '송현역', '월촌역', '상인역', '월배역', '진천역',
        '대곡역', '화원역', '설화명곡역', '칠성시장역', '신천역', '동구청역', '아양교역', '동촌역', '해안역',
        '방촌역', '용계역', '율하역', '신기역', '반야월역', '각산역', '안심역', '수성못역', '황금역',
        '어린이세상역', '수성구민운동장역', '수성시장역', '대봉교역', '건들바위역', '남산역', '서문시장역',
        '달성공원역', '북구청역', '원대역', '팔달시장역', '만평역', '공단역', '팔달역', '매천시장역',
        '매천역', '태전역', '구암역', '칠곡운암역', '동천역', '팔거역', '학정역', '칠곡경대병원역',
        '지산역', '범물역', '용지역', '서대구역'
    ];

    const KNOWN_BUILDINGS = [
        '수성엠비션타워', '진주빌딩', '수성S큐브', '만촌역태왕디아너스', '태왕디아너스',
        '범어353타워', '아우름타워', '제이제이타워', '메타타워V', '디센터1976', '황금메딕스타워',
        '성원넥서스', '동양생명빌딩', '송림빌딩', 'KT대구타워', 'JM타워', '반월타워',
        '수성범어W스퀘어', '범어네거리클래시아', '두류센트레빌더시티', '수협G타워', '범어엔타워',
        '센텀스퀘어', '삼성생명빌딩', '대구스테이션센터', '반고개역푸르지오', '푸르지오아파트',
        '신세계백화점', '대구스타디움', '범어롯데캐슬', '두산위브더제니스', '수성SK리더스뷰',
        '그랜드호텔', '대구법원', '수성구청', '동대구복합환승센터', '경북대학교병원', '계명대동산병원'
    ];

    const KNOWN_LANDMARKS = [
        '신세계백화점', '대구스타디움', '수성알파시티', '신천시장', '웨딩골목', '웨딩거리', '새길시장', '서문시장',
        '수성못', '김광석거리', '동성로', '반월당', '범어네거리', '만촌네거리', '황금네거리',
        '두류네거리', '죽전네거리', '본리네거리', '성당못', '수성IC', '동대구IC', '북대구IC',
        '들안길', '시지광장', '펜타힐즈', '목련시장', '효성병원'
    ];

    // =========================================================================
    // 1. 한국어 조사(받침) · 숫자 포맷 · AI 말투 제거 엔진
    // =========================================================================
    function hasBatchim(word) {
        const clean = String(word || '').replace(/[\s"'()\[\]{}.,!?·~-]+$/g, '');
        if (!clean) return false;
        const ch = clean[clean.length - 1];
        const code = ch.charCodeAt(0);
        if (code >= 0xAC00 && code <= 0xD7A3) {
            return (code - 0xAC00) % 28 !== 0;
        }
        if (/[0-9]/.test(ch)) {
            return ['0', '1', '3', '6', '7', '8'].includes(ch);
        }
        if (/[a-zA-Z]/.test(ch)) {
            return ['l', 'm', 'n', 'r'].includes(ch.toLowerCase());
        }
        return false;
    }

    function hasRieulBatchim(word) {
        const clean = String(word || '').replace(/[\s"'()\[\]{}.,!?·~-]+$/g, '');
        if (!clean) return false;
        const ch = clean[clean.length - 1];
        const code = ch.charCodeAt(0);
        if (code >= 0xAC00 && code <= 0xD7A3) {
            return (code - 0xAC00) % 28 === 8;
        }
        return ch === '1' || ch === '7' || ch === '8';
    }

    function josa(word, pair) {
        const w = String(word || '').trim();
        if (!w) return '';
        const b = hasBatchim(w);
        if (pair === '은/는') return w + (b ? '은' : '는');
        if (pair === '이/가') return w + (b ? '이' : '가');
        if (pair === '을/를') return w + (b ? '을' : '를');
        if (pair === '과/와') return w + (b ? '과' : '와');
        if (pair === '으로/로') return w + (b && !hasRieulBatchim(w) ? '으로' : '로');
        if (pair === '이라/라') return w + (b ? '이라' : '라');
        if (pair === '이나/나') return w + (b ? '이나' : '나');
        return w;
    }

    /**
     * AI 특유 상투어·과장어·어색한 복붙 문형을 담백한 한국어 현장 문체로 정밀 정제
     * - 숫자, ㎡, 방향 기준점, URL, 중개사무소 법정 표기는 절대 훼손하지 않음
     */
    function stripAiTone(input) {
        let s = String(input || '');
        if (!s.trim()) return '';

        const rules = [
            // 법정 금지·과장 표현 안전 정제
            [FORBIDDEN_AD_RE, '현장 확인 완료'],
            [/100%\s*(무권리|명도|실매물|단독)/g, '$1'],
            [/0순위\s*(?:강력\s*)?(?:추천|플래그십|매물)/g, '우선 검토할 만한 매물'],
            [/강력\s*추천(?:합니다|드립니다)?/g, '권해 드립니다'],
            [/적극\s*추천(?:합니다|드립니다)?/g, '잘 맞습니다'],

            // 대표적인 AI 상투어·번역투 제거
            [/에\s*자리\s*잡은/g, '에 위치한'],
            [/자리\s*잡은/g, '위치한'],
            [/을\s*선점할\s*수\s*있는/g, '에 들어가기 좋은'],
            [/를\s*선점할\s*수\s*있는/g, '에 들어가기 좋은'],
            [/선점할\s*수\s*있는/g, '들어가기 좋은'],
            [/압도적인?\s*(광고\s*효과|가시성|노출\s*효과)/g, '눈에 잘 띄는 $1'],
            [/압도적인?\s*(인프라|규모|크기|개방감|주차)/g, '여유 있는 $1'],
            [/압도적인?\s*(가성비|조건|경쟁력)/g, '실속 있는 $1'],
            [/압도적인?\s*/g, '눈에 띄는 '],
            [/매머드급\s*/g, '대형 '],
            [/초가성비\s*/g, '부담을 낮춘 '],
            [/초신축\s*/g, '신축 '],
            [/노른자위(?:인)?\s*/g, '중심 구간 '],
            [/희소\s*매물/g, '흔치 않은 조건의 매물'],
            [/알짜\s*매물/g, '실속 매물'],
            [/파격적인?\s*/g, '유리한 '],
            [/최상의\s*(조건|컨디션|상태|입지)/g, '실속 있는 $1'],
            [/최적화된\s*/g, '잘 맞는 '],
            [/최적의\s*/g, '잘 맞는 '],
            [/완벽하게\s*/g, '깔끔하게 '],
            [/완벽한\s*/g, '탄탄한 '],
            [/완벽\s*설치/g, '설치 완료'],
            [/극대화(?:할|하는|한|된)?/g, '높이'],
            [/단연\s*/g, ''],
            [/탁월하며/g, '좋고'],
            [/탁월한/g, '좋은'],
            [/탁월합니다/g, '좋습니다'],
            [/혁신적인?\s*/g, '실용적인 '],
            [/효율적\s*설비\s*인프라/g, '기본 설비'],
            [/브랜드\s*독립성\s*높이/g, '전 층 단독 사용 가능'],
            [/브랜드\s*독립성/g, '단독 사용'],
            [/완비는\s*물론/g, '갖춰져 있고'],
            [/투자(?:는)?\s*물론/g, '임대뿐 아니라'],
            [/은\s*물론(?:이고)?/g, '에 더해'],
            [/는\s*물론(?:이고)?/g, '에 더해'],
            [/을\s*자랑하는/g, '을 갖춘'],
            [/를\s*자랑하는/g, '를 갖춘'],
            [/을\s*자랑합니다/g, '을 갖췄습니다'],
            [/를\s*자랑합니다/g, '를 갖췄습니다'],
            [/이\s*돋보이는/g, '이 눈에 띄는'],
            [/가\s*돋보이는/g, '가 눈에 띄는'],
            [/살펴보실\s*수\s*있습니다/g, '확인하실 수 있습니다'],
            [/느끼실\s*수\s*있습니다/g, '확인하실 수 있습니다'],
            [/경험하실\s*수\s*있습니다/g, '활용하실 수 있습니다'],
            [/제공합니다/g, '갖췄습니다'],
            [/놓치지\s*마세요[!！]*/g, '현장에서 직접 확인해 보세요.'],
            [/기회를\s*잡아보세요[!！]*/g, '조건을 직접 비교해 보세요.'],
            [/엄선한\s*/g, '추려 본 '],
            [/핵심\s*포인트는\s*다음과\s*같습니다[:：]?\s*/g, ''],
            [/첫\s*번째\s*강점은\s*/g, ''],
            [/AI가\s*분석한\s*/gi, ''],
            [/스스로\s*증명하는\s*/g, ''],

            // 어설픈 문장 조각 붙이기 오류 교정
            [/있음입니다/g, '있습니다'],
            [/있음까지/g, '있는 점까지'],
            [/가능함입니다/g, '가능합니다'],
            [/완료함입니다/g, '완료돼 있습니다'],
            [/설치함입니다/g, '설치돼 있습니다'],
            [/추천합니다입니다/g, '추천합니다'],
            [/하여까지/g, '했고'],
            [/!{2,}/g, '.'],
            [/~{2,}/g, '~']
        ];

        for (const [re, rep] of rules) {
            s = s.replace(re, rep);
        }

        // 줄바꿈은 보존하면서 연속 공백 정리
        s = s
            .split('\n')
            .map(line => line.replace(/[ \t]{2,}/g, ' ').trim())
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim();

        return s;
    }

    function parseKoreanMoneyToManwon(raw) {
        if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
        let str = String(raw || '').replace(/,/g, '');
        if (!str || /없음|무권리|미고지|비공개|문의|협의|실비|별도/.test(str.split('(')[0])) {
            const headOnly = str.split('(')[0];
            if (!/\d/.test(headOnly)) return 0;
        }
        // 괄호 안 부연설명(예: "약 704.8만원 (현재 공급평당 1.2만원)") 제거 후 주 금액만 파싱
        str = str.replace(/\([^)]*\)/g, ' ').replace(/부가세\s*별도/gi, '').trim();

        let total = 0;
        const eokM = str.match(/([\d.]+)\s*억/);
        if (eokM) total += parseFloat(eokM[1]) * 10000;

        const afterEok = eokM ? str.slice(eokM.index + eokM[0].length) : str;
        const cheonM = afterEok.match(/([\d.]+)\s*천\s*(?:만)?/);
        if (cheonM) {
            total += parseFloat(cheonM[1]) * 1000;
            const afterCheon = afterEok.slice(cheonM.index + cheonM[0].length);
            const baekM = afterCheon.match(/([\d.]+)\s*백/);
            if (baekM) total += parseFloat(baekM[1]) * 100;
        } else {
            const manM = afterEok.match(/([\d.]+)\s*만/);
            if (manM) {
                total += parseFloat(manM[1]);
            } else if (!eokM) {
                const wonM = afterEok.match(/([\d.]+)\s*원/);
                if (wonM) {
                    const v = parseFloat(wonM[1]);
                    total += v >= 10000 ? v / 10000 : v;
                }
            }
        }
        return Number.isFinite(total) ? Math.round(total * 10) / 10 : 0;
    }

    function fmtManwon(val, compact) {
        const n = Number(val) || 0;
        if (n <= 0) return '';
        const eok = Math.floor(n / 10000);
        const rem = Math.round((n - eok * 10000) * 10) / 10;
        let remStr = '';
        if (rem > 0) {
            if (Number.isInteger(rem)) {
                remStr = rem.toLocaleString('ko-KR');
            } else {
                const whole = Math.floor(rem);
                const dec = String(rem.toFixed(1)).split('.')[1];
                remStr = `${whole.toLocaleString('ko-KR')}.${dec}`;
            }
        }
        if (eok > 0 && rem > 0) {
            if (compact && rem % 1000 === 0) return `${eok}억 ${rem / 1000}천만`;
            return compact ? `${eok}억 ${remStr}만` : `${eok}억 ${remStr}만 원`;
        }
        if (eok > 0) return compact ? `${eok}억` : `${eok}억 원`;
        return compact ? `${remStr}만` : `${remStr}만 원`;
    }

    function fmtPerPyeong(val, spoken) {
        const n = Number(val) || 0;
        if (n <= 0) return '';
        const rounded = Math.round(n * 10) / 10;
        if (spoken && rounded < 10 && !Number.isInteger(rounded)) {
            const man = Math.floor(rounded);
            const cheon = Math.round((rounded - man) * 10);
            if (man === 0) return `평당 ${cheon}천 원`;
            return `평당 ${man}만 ${cheon}천 원`;
        }
        if (rounded >= 100) {
            return `평당 ${Math.round(rounded).toLocaleString('ko-KR')}만 원`;
        }
        return `평당 ${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}만 원`;
    }

    function fmtPyeong(val) {
        const n = Number(val) || 0;
        if (n <= 0) return '';
        const r = Math.round(n * 10) / 10;
        return Number.isInteger(r) ? `${r}평` : `${r.toFixed(1)}평`;
    }

    function stripParens(str) {
        return String(str || '').replace(/\([^)]*\)/g, '').replace(/\([^)]*$/, '').replace(/\s{2,}/g, ' ').trim();
    }

    function findFirstInList(sources, list, exclude) {
        for (const src of sources) {
            const text = String(src || '');
            if (!text) continue;
            let best = '';
            let bestIdx = Infinity;
            for (const item of list) {
                if (exclude && item === exclude) continue;
                const idx = text.indexOf(item);
                if (idx >= 0 && (idx < bestIdx || (idx === bestIdx && item.length > best.length))) {
                    best = item;
                    bestIdx = idx;
                }
            }
            if (best) return best;
        }
        return '';
    }

    function trimClean(text, maxLen) {
        const s = stripAiTone(text).replace(/\s+/g, ' ').trim();
        if (!s || s.length <= maxLen) return s;
        // 마침표 단위 우선
        const sent = s.split(/(?<=[.!?])\s+/)[0];
        if (sent && sent.length <= maxLen && sent.length >= Math.floor(maxLen * 0.45)) return sent;
        const words = s.split(' ');
        let out = '';
        for (const w of words) {
            const cand = out ? `${out} ${w}` : w;
            if (cand.length > maxLen) break;
            out = cand;
        }
        return (out || s.slice(0, maxLen)).replace(/[\s,·/:-]+$/, '').trim();
    }

    // =========================================================================
    // 2. 심층 매물 팩트 추출기 (Fact Miner — 거짓·지어냄 0%)
    // =========================================================================
    function stripBoilerplate(rawContent) {
        let s = String(rawContent || '').normalize('NFC');
        s = s.replace(/!\[[^\]]*\]\([^)]+\)/g, '');
        // 상단 헤더 홍보줄 제거
        s = s.replace(/📢\s*달구벌대로변\s*50~300평대[^\n]*/g, '');
        // 하단 중개이력 · 전문가 인사이트(과거 타매물 사례 인용) · 타 호실 안내 구간 완전 차단!
        const cutMarkers = [
            /🏬\s*주요\s*중개\s*이력/,
            /주요\s*중개\s*이력/,
            /🏆\s*최가네부동산/,
            /\[개업공인중개사/,
            /💼\s*본\s*건물\s*(?:내\s*)?(?:다른|추가|임대|매매)/,
            /본\s*건물\s*(?:내\s*)?다른\s*(?:호실|매물|층)/,
            /(?:최가네부동산의|최소장의)\s*전문가\s*인사이트/
        ];
        let endIdx = s.length;
        for (const re of cutMarkers) {
            const m = s.match(re);
            if (m && m.index > 40 && m.index < endIdx) endIdx = m.index;
        }
        return s.slice(0, endIdx).trim();
    }

    function extractFloorBreakdown(text, targetFloors) {
        const floors = [];
        const seen = new Set();

        // 패턴 A: "1층 약 44.64평 (147.6㎡)" / "1층 41.25평 화장실 2개" / "지하1층 다방 약 26.13평 (86.395㎡)"
        const reFloor = /(지하\s*\d+\s*층|\d+\s*층)\s*(?:([가-힣a-zA-Z·/]{2,10})\s*)?(?:면적\s*)?(?:약\s*)?([\d,.]+)\s*평(?:\s*\(([\d,.]+)\s*㎡\))?(?:\s*[,·(]?\s*(화장실\s*\d+\s*개))?/g;
        let m;
        while ((m = reFloor.exec(text)) !== null) {
            const fl = m[1].replace(/\s+/g, '');
            const py = parseFloat(m[3].replace(/,/g, ''));
            if (!py || py < 2 || py > 3000) continue;
            const key = fl;
            if (seen.has(key)) continue;
            seen.add(key);
            floors.push({
                floor: fl,
                label: fl.replace(/^지하(\d+)층$/, 'B$1').replace(/^(\d+)층$/, '$1F'),
                use: (m[2] && !/약|면적|전용|공급|임대/.test(m[2])) ? m[2].trim() : '',
                py,
                sqm: m[4] ? parseFloat(m[4].replace(/,/g, '')) : Math.round(py * 3.3058 * 10) / 10,
                bath: m[5] ? m[5].replace(/\s+/g, ' ').trim() : ''
            });
        }
        if (floors.length >= 2) return floors;

        // 패턴 B: "각층 면적 약 57.74평 (190.9㎡)" + 1~3층
        const eachM = text.match(/각\s*층\s*(?:의\s*)?(?:면적\s*(?:이\s*)?)?(?:약\s*)?([\d,.]+)\s*평(?:\s*\(([\d,.]+)\s*㎡\))?/);
        if (eachM) {
            const py = parseFloat(eachM[1].replace(/,/g, ''));
            const sqm = eachM[2] ? parseFloat(eachM[2].replace(/,/g, '')) : Math.round(py * 3.3058 * 10) / 10;
            const rangeM = String(targetFloors || text).match(/(\d+)\s*[~～-]\s*(\d+)\s*층/);
            const sF = rangeM ? Number(rangeM[1]) : 1;
            const eF = rangeM ? Number(rangeM[2]) : 3;
            const out = [];
            for (let f = sF; f <= Math.min(eF, sF + 4); f++) {
                out.push({ floor: `${f}층`, label: `${f}F`, use: '', py, sqm, bath: '' });
            }
            if (out.length >= 2) return out;
        }
        return [];
    }

    function mineListingFacts(rawPost, hint) {
        const post = (rawPost && rawPost.post) ? rawPost.post : (rawPost || {});
        const h = hint || {};
        const title = String(post.title || h.title || '').normalize('NFC');
        const rawContent = String(post.content || '').normalize('NFC');
        const body = stripBoilerplate(rawContent);

        // 스펙 파싱
        const specs = {};
        const specRe = /✅\s*([^:\n]{1,24}?)\s*[:：]\s*([^\n]+)/g;
        let sm;
        while ((sm = specRe.exec(body)) !== null) {
            const nk = sm[1].replace(/\s+/g, '');
            if (!specs[nk]) specs[nk] = sm[2].trim();
        }
        const getSpec = (...keys) => {
            for (const k of keys) {
                const nk = k.replace(/\s+/g, '');
                if (specs[nk]) return specs[nk];
            }
            return '';
        };

        const featLines = [...body.matchAll(/🔎\s*([^\n]+)/g)]
            .map(m => m[1].trim())
            .filter(l => l && !/^편하게\s*연락주시면/.test(l) && !/^추천\s*업종\s*[:：]/.test(l));
        const featText = featLines.join('\n');
        const fullSearchText = `${title}\n${body}`;

        const propNo = String(
            h.listingNo || h.propNo ||
            (title.match(/매물번호\s*[:：]?\s*(\d+)/) || body.match(/매물번호\s*[:：]?\s*(\d+)/) || [])[1] ||
            String(post.id || '').slice(-4)
        ).trim();

        const locationFull = getSpec('위치', '소재지', '위치(소재지)') || h.locationFull || post.address || '대구광역시';
        const locationShort = locationFull
            .replace(/^(대구광역시|경상북도|경상남도)\s*/, '')
            .trim() || '대구';
        const locParts = locationShort.split(/\s+/).filter(Boolean);
        const guName = locParts.find(t => /(구|군|시)$/.test(t)) || locParts[0] || '대구';
        const dongName = locParts.find(t => /(동|읍|면|가|로)\d*$/.test(t) && t !== guName) || locParts[1] || guName;
        const districtShort = [guName, dongName].filter((v, i, a) => v && a.indexOf(v) === i).join(' ');

        const tradeType = getSpec('거래형태');
        const salePriceRaw = getSpec('매매가', '매매금액');
        const isSale = Boolean(h.isSale) || /매매/.test(tradeType) || Boolean(salePriceRaw);

        const depositRaw = getSpec('보증금');
        const rentRaw = getSpec('월세', '임대료');
        const maintRaw = getSpec('공용관리비', '관리비');
        const premRaw = getSpec('권리금(시설비)', '권리금', '시설비');
        const directionRaw = getSpec('방향');
        const usageRaw = getSpec('중개대상물종류', '건축물용도');
        const usageShort = usageRaw.replace(/,?\s*\((?:건축물|중개대상물)[^)]*\)/g, '').trim().replace(/,$/, '');
        const approvalRaw = getSpec('사용승인일');
        const approvalYear = Number((approvalRaw.match(/(19|20)\d{2}/) || [])[0]) || 0;
        const moveInRaw = getSpec('입주가능일');
        const parkingRaw = getSpec('주차', '주차대수');
        const elevatorRaw = getSpec('엘리베이터', '승강기');
        const targetFloorsRaw = getSpec('해당층수', '해당층');
        const totalFloorsRaw = getSpec('총층수', '총층');
        const bathRaw = getSpec('욕실수', '화장실');

        const exclusiveRaw = getSpec('전용면적');
        const supplyRaw = getSpec('공급면적', '계약면적');
        const landRaw = getSpec('대지면적');
        const grossRaw = getSpec('연면적');
        const areaRaw = exclusiveRaw || getSpec('면적') || grossRaw || landRaw || supplyRaw || '';

        const parsePy = (str) => {
            const m = String(str || '').match(/약?\s*([\d,.]+)\s*평/);
            return m ? parseFloat(m[1].replace(/,/g, '')) : 0;
        };
        const parseSqm = (str) => {
            const m = String(str || '').match(/([\d,.]+)\s*㎡/);
            return m ? parseFloat(m[1].replace(/,/g, '')) : 0;
        };

        const pyeong = parsePy(areaRaw) || Number(h.primaryPyeong) || 0;
        const sqm = parseSqm(areaRaw) || (pyeong > 0 ? Math.round(pyeong * 3.3058 * 10) / 10 : 0);
        const landPy = parsePy(landRaw);
        const grossPy = parsePy(grossRaw);
        const supplyPy = parsePy(supplyRaw);

        const depositMan = parseKoreanMoneyToManwon(depositRaw) || Number(h.deposit) || 0;
        const rentMan = parseKoreanMoneyToManwon(rentRaw) || Number(h.rent) || 0;
        const maintMan = parseKoreanMoneyToManwon(maintRaw);
        const salePriceMan = parseKoreanMoneyToManwon(salePriceRaw) || Number(h.salePrice) || 0;

        const isZeroMaint = /^없음$|^0원?$/.test(maintRaw.replace(/\s+/g, ''));
        const isNoPremium = /무권리|^없음$|^0원?$/.test(premRaw.replace(/\s+/g, ''));
        const isSmallPremium = !isNoPremium && /소액|시설비|적극\s*협의/.test(premRaw);
        const rentHasVat = !isSale && !/부가세\s*포함|VAT\s*포함|부가세\s*없음/i.test(rentRaw);

        // 정확한 단가 계산 (추측 0%)
        const rentPerPyeong = (!isSale && rentMan > 0 && pyeong >= 5)
            ? Math.round((rentMan / pyeong) * 10) / 10
            : 0;
        const totalMonthlyMan = (!isSale && rentMan > 0)
            ? Math.round((rentMan + (maintMan > 0 ? maintMan : 0)) * 10) / 10
            : 0;
        const salePerGrossPy = (isSale && salePriceMan > 0 && (grossPy || pyeong) >= 10)
            ? Math.round(salePriceMan / (grossPy || pyeong))
            : 0;
        const salePerLandPy = (isSale && salePriceMan > 0 && landPy >= 10)
            ? Math.round(salePriceMan / landPy)
            : 0;

        // 층수 & 통건물 판별
        let floorShort = '';
        if (/1\s*[~～-]\s*3\s*층/.test(`${areaRaw} ${targetFloorsRaw}`)) floorShort = '1~3층';
        else if (/1\s*[~～-]\s*2\s*층/.test(`${areaRaw} ${targetFloorsRaw}`)) floorShort = '1~2층';
        else if (targetFloorsRaw) floorShort = targetFloorsRaw.replace(/지상\s*/g, '').replace(/\s+/g, '').trim();

        const isSingleFloor = Boolean(targetFloorsRaw) && !/[~～-]/.test(targetFloorsRaw) && !/전\s*층|통건물/.test(targetFloorsRaw) && /\d+\s*층/.test(targetFloorsRaw);
        const isWhole = !isSingleFloor && (
            /통건물|통임대|상가건물\s*매매|빌딩\s*매매|꼬마빌딩|단독\s*(?:건물|사옥|빌딩)|전\s*층\s*(?:단독|임대|매매)/.test(`${title}\n${featText}`) ||
            (isSale && landPy > 0 && grossPy > 0 && !exclusiveRaw)
        );
        const isDuplex = /복층/.test(`${title}\n${areaRaw}\n${featText}`);

        // 지리 앵커 — 제목 → 🔎 매물특징 → 본문 초반 순으로 가장 먼저 등장하는 실제 거점 선택 (타 매물 이력 오탐 0%)
        const bodyLeadOnly = body.slice(0, 1200);
        const anchorSources = [title, featText, bodyLeadOnly];
        const stationName = findFirstInList(anchorSources, DAEGU_STATIONS);
        const isUltraStation = Boolean(stationName) && new RegExp(`${stationName}[^\\n]{0,12}(?:초역세권|바로\\s*앞|도보\\s*[1-3]분)`).test(`${title}\n${featText}\n${bodyLeadOnly}`);
        const stationTag = stationName ? (isUltraStation ? `${stationName} 초역세권` : `${stationName} 인근`) : '';

        const dynamicBldgMatch = title.match(/([가-힣A-Za-z0-9]{2,16}(?:타워[A-Za-z0-9]*|빌딩|스퀘어|메디타워|센트레빌|디센터\d*|디아너스|파크드림[A-Za-z]?|프라자|플라자|S큐브))/);
        const rawDynBldg = dynamicBldgMatch ? dynamicBldgMatch[1] : '';
        const dynBldgName = /^(?:주차장빌딩|꼬마빌딩|상가빌딩|메디컬빌딩|오피스빌딩|신축빌딩|대형빌딩|근생빌딩|수익형빌딩|전용빌딩|병원빌딩|학원빌딩)$/.test(rawDynBldg) ? '' : rawDynBldg;
        const buildingName = findFirstInList(anchorSources, KNOWN_BUILDINGS) || dynBldgName;
        const landmarkName = findFirstInList(anchorSources, KNOWN_LANDMARKS, buildingName);
        const roadM = `${title}\n${featText}\n${bodyLeadOnly}`.match(/(달구벌대로|동대구로|수성로|태평로|국채보상로|중앙대로|신천대로|신천동로|청수로|명덕로|앞산순환로|범안로|화랑로|공평로|달서대로)/);
        const roadName = roadM ? roadM[1] : '';
        const isCorner = /코너\s*건물|사거리\s*코너|네거리\s*코너|코너\s*자리|대로변\s*코너/.test(fullSearchText);
        const isMainRoad = Boolean(roadName) || /대로변|왕복\s*[4-9]차선|왕복\s*\d{2}차선/.test(fullSearchText);
        const isHighway = /고속도로(?:에서도|에서)\s*(?:건물이\s*)?보여|고속도로\s*노출/.test(fullSearchText);

        // 층별 면적 분해 (단일 층 매물은 절대 타 층 면적을 끌어오지 않음!)
        const floorBreakdown = isSingleFloor ? [] : extractFloorBreakdown(`${featText}\n${body}`, targetFloorsRaw);

        // 현장 구체 디테일 추출
        const hasNewSash = /유리\s*샤시\s*새로|샤시(?:도|를)?\s*(?:모두\s*)?(?:교체|신설|새로)/.test(fullSearchText);
        const hasAutoDoor = /자동문/.test(fullSearchText);
        const isAllRemodeled = /올\s*리모델링|내부\s*(?:올)?리모델링\s*완료|최신\s*인테리어\s*(?:새로\s*)?완비/.test(fullSearchText);
        const isDemolished = /철거\s*완료|올\s*철거|무권리\s*공실|깨끗한\s*공실|첫\s*입주/.test(`${title}\n${featText}`);
        const hasDemolitionFlex = /철거\s*(?:가능|지원)/.test(fullSearchText);
        const hasInteriorDone = isAllRemodeled || (!isDemolished && /인테리어\s*(?:완비|최상급|최상|새로|되어|깔끔)/.test(`${title}\n${featText}`));
        const isEvictedReady = /명도\s*(?:완료|가능)/.test(fullSearchText);
        const hasExposedCeiling = /노출\s*천장/.test(fullSearchText);
        const hasTerrace = /옥상\s*테라스|테라스\s*공간/.test(fullSearchText);
        const isAllCommercial = /전\s*층(?:이)?\s*['"]?근린생활시설|전\s*층\s*근생/.test(fullSearchText);

        const partitionM = fullSearchText.match(/칸막이\s*(?:공간|룸)?\s*(\d+)\s*개/);
        const partitionCount = partitionM ? Number(partitionM[1]) : 0;

        const acM = fullSearchText.match(/(?:천장형\s*)?냉난방기\s*(\d+)\s*대/);
        const acCount = acM ? Number(acM[1]) : 0;
        const acPerFloorM = fullSearchText.match(/각\s*층(?:에)?\s*(\d+)\s*대/);
        const acPerFloor = acPerFloorM ? Number(acPerFloorM[1]) : 0;
        const hasCentralHvac = /중앙\s*집중식[^\n]{0,12}냉난방|냉난방[^\n]{0,12}중앙\s*집중/.test(fullSearchText);

        const multiUnitsM = fullSearchText.match(/(대로변\s*)?전면부?\s*(\d+)\s*개\s*호실\s*\+\s*후면부?\s*(\d+)\s*개\s*호실/);
        const multiUnitsText = multiUnitsM ? `전면 ${multiUnitsM[2]}개 · 후면 ${multiUnitsM[3]}개 호실 통합` : '';
        const multiUnitsSpoken = multiUnitsM ? `대로변 전면 ${multiUnitsM[2]}개 호실과 후면 ${multiUnitsM[3]}개 호실을 하나로 묶어` : '';

        const expandM = body.match(/(\d+\s*[~·-]\s*\d+\s*층)[^\n]{0,10}?(?:약\s*)?([\d,.]+)\s*평/);
        const expandPy = expandM ? parseFloat(expandM[2].replace(/,/g, '')) : 0;
        const expandText = (expandM && expandPy > Math.max(pyeong * 1.2, 10))
            ? `${expandM[1].replace(/\s+/g, '')} 합계약 시 약 ${expandM[2]}평 확장 가능`
            : '';

        const alsoRentM = featText.match(/통임대도\s*가능[^(]*\(([^)]+)\)/);
        const alsoRentText = (() => {
            if (!alsoRentM) return '';
            const raw = alsoRentM[1].trim();
            const flM = raw.match(/지상?\s*(\d+)층\s*[~-]\s*지상?\s*(\d+)층/);
            const depM = raw.match(/보(?:증금)?\s*([\d,.억천만원]+)/);
            const rntM = raw.match(/월(?:세)?\s*([\d,.억천만원]+)/);
            if (depM && rntM) {
                const fl = flM ? `${flM[1]}~${flM[2]}층 ` : '';
                const dMan = parseKoreanMoneyToManwon(depM[1]);
                const rMan = parseKoreanMoneyToManwon(rntM[1]);
                if (dMan > 0 && rMan > 0) return `${fl}보증금 ${fmtManwon(dMan, true)}·월 ${fmtManwon(rMan, true)}`;
            }
            return raw;
        })();

        // 주차 디테일
        const regParkNum = Number((parkingRaw.match(/(\d+)\s*대/) || [])[1]) || 0;
        const actualParkM = `${parkingRaw}\n${featText}\n${body}`.match(/현황(?:상)?\s*(?:주차\s*)?(?:약\s*)?(\d+)\s*대/);
        const actualParkNum = actualParkM ? Number(actualParkM[1]) : 0;
        const selfParkM = `${featText}\n${body}`.match(/상가\s*전용\s*주차장\s*(\d+)\s*대|자주식\s*(?:주차\s*)?(\d+)\s*대/);
        const selfParkNum = selfParkM ? Number(selfParkM[1] || selfParkM[2]) : 0;
        const fixedParkM = `${featText}\n${body}`.match(/고정\s*주차\s*(\d+)\s*대/);
        const fixedParkNum = fixedParkM ? Number(fixedParkM[1]) : 0;
        const hasBackParking = /건물\s*뒤(?:편|에)?\s*주차장/.test(fullSearchText);
        const hasDedicatedLot = /부설\s*주차장|전용\s*주차장/.test(fullSearchText);
        const hasNearbyPark = /인근에?\s*주차할\s*곳\s*매우\s*많|주차[^\n]{0,10}널널/.test(fullSearchText);
        const hasParkingAttendant = /주차\s*관리인/.test(fullSearchText);
        const hasFreeCustomerPark = /고객\s*주차(?:는)?\s*무료|무료\s*고객\s*주차/.test(fullSearchText);
        const custParkFeeM = fullSearchText.match(/고객\s*주차\s*(\d+분\s*[\d,]+원)/);
        const customerParkFee = custParkFeeM ? custParkFeeM[1] : '';
        const parkNone = (!parkingRaw || /^(?:없음|x|0대?|-)$/i.test(parkingRaw.split('(')[0].trim())) && !actualParkNum && !hasBackParking && !hasDedicatedLot;

        // 엘리베이터 & 화장실
        const elevActual = /현황(?:상)?\s*엘리베이터(?:가)?\s*있/.test(`${elevatorRaw} ${featText}`);
        const elevCount = Number((elevatorRaw.match(/(\d+)\s*대/) || [])[1]) || 0;
        const hasElevator = elevActual || elevCount > 0 || (Boolean(elevatorRaw) && !/^(?:없음|x|0대?|-)$/i.test(elevatorRaw.trim()));

        const hotelBath = /호텔식\s*화장실/.test(fullSearchText);
        const disabledBath = /장애인\s*화장실/.test(fullSearchText);
        const bathNum = Number((bathRaw.match(/(\d+)\s*개/) || [])[1]) || 0;
        const bathInside = /내부\s*화장실|내부에\s*있/.test(`${bathRaw} ${featText}`);
        const bathOutside = /외부\s*화장실/.test(`${bathRaw} ${featText}`);
        const bathSolo = /단독\s*사용\s*화장실/.test(`${bathRaw} ${featText}`);

        // 솔직한 업종 제한/조건 (글의 신뢰도를 수직 상승시키는 실무 포인트!)
        let restrictionNote = '';
        const restM = featText.match(/음식점\s*가능(?:하며|하고|하나)\s*([^\n]+?)\s*불가/)
            || featText.match(/([가-힣·,\s]{2,22})\s*(?:업종은?\s*)?불가/);
        if (restM) {
            if (/음식점\s*가능/.test(restM[0])) {
                const blocked = restM[1].replace(/\s*등은?|\s*등$/g, '').replace(/\s*,\s*/g, '·').trim();
                restrictionNote = `일반 음식점·카페는 가능하나 ${blocked} 업종은 제한`;
            } else if (restM[1] && !/주차|대출/.test(restM[1])) {
                const blocked = restM[1].replace(/\s*등은?|\s*등$/g, '').replace(/\s*,\s*/g, '·').trim();
                restrictionNote = `${blocked} 업종은 제한`;
            }
        }

        // 추천 업종 & 카테고리 (건축물대장 용도 1순위 준수 — 교육연구시설(학원)·업무시설(사무실)을 병의원으로 오분류 원천 차단!)
        let recBizRaw = '';
        const recM = body.match(/🔎\s*추천\s*업종\s*[:：]\s*([^\n]+)/);
        if (recM) recBizRaw = recM[1].trim();

        const titleNoHospitalLandmark = title.replace(
            /(?:효성|경북대학교|경북대|영대|계명대동산|동산|파티마|칠곡경대|칠곡경북대|대구한의대학교|대구한의대|삼덕|가톨릭|대구가톨릭|보훈|근로복지|곽|드림)병원(?:역|네거리|사거리|인근|앞)?/g,
            ''
        );
        const isMedicalUsage = /(?:^|[^가-힣])(?:의원|의료시설|한의원|치과의원|치과|한방병원|병원)/.test(usageRaw);
        const isAcademyUsage = /교육연구시설|교육연구|\(학원\)|학원|교습소|독서실/.test(usageRaw);
        const isOfficeUsage = /업무시설|\(사무소\)|\(사무실\)|\(영업소\)/.test(usageRaw);
        const isFoodRetailUsage = /일반음식점|휴게음식점|대중음식점|소매점|판매시설|제과점/.test(usageRaw);
        const isIndustrialUsage = /공장|창고|지식산업/.test(usageRaw);

        const recFirst = recBizRaw.split(/[,·/]/)[0].trim();
        const titleHasMedical = /병의원|메디컬|한의원|치과|내과|피부과|성형외과|정형외과|클리닉|(?:^|[^가-힣])의원(?![가-힣])|병원\s*(?:임대|매매|자리|추천|우대|의원)/.test(titleNoHospitalLandmark);
        const titleHasAcademy = /학원|교습소|독서실|스터디/.test(titleNoHospitalLandmark);
        const recFirstMedical = /병의원|의원|한의원|치과|클리닉|병원/.test(recFirst);
        const recFirstAcademy = /학원|교습소|독서실|스터디/.test(recFirst);
        const isFirstFloor = /(?:^|[^\d])1층(?:\b|$|\s)/.test(floorShort) && !/[~～-]/.test(floorShort);

        let category = 'office';
        if (isSale && isWhole) category = 'sale_building';
        else if (isSale) category = 'sale';
        else if (isWhole) category = 'whole';
        else if (isAcademyUsage) category = 'academy';
        else if (isMedicalUsage) category = 'medical';
        else if (isOfficeUsage || isIndustrialUsage) category = 'office';
        else if (isFoodRetailUsage) {
            category = /뷰티|미용|피부|필라테스|스튜디오/.test(`${titleNoHospitalLandmark} ${recFirst}`) ? 'beauty' : 'retail';
        } else if ((titleHasMedical || recFirstMedical) && !(titleHasAcademy && !titleHasMedical)) {
            category = 'medical';
        } else if (titleHasAcademy || recFirstAcademy) {
            category = 'academy';
        } else if (/뷰티|미용|피부|필라테스|스튜디오/.test(`${titleNoHospitalLandmark} ${recFirst}`)) {
            category = 'beauty';
        } else if (/상가|식당|카페|음식점|매장|소매|점포|베이커리/.test(`${titleNoHospitalLandmark} ${recBizRaw}`) && (!/사무실/.test(titleNoHospitalLandmark) || isFirstFloor)) {
            category = 'retail';
        }
        const isMedical = category === 'medical';

        const moveInImmediate = /즉시/.test(moveInRaw);
        const moveInShort = moveInImmediate ? '즉시 입주 가능' : (moveInRaw ? moveInRaw.split('(')[0].trim() : '입주 일정 협의');

        // 입지 핵심 한 줄 요약 (Anchor Phrase — 동일 단어 중복 원천 차단)
        const geoAnchor = (() => {
            let out = '';
            if (stationName && buildingName && buildingName !== stationName) {
                out = buildingName.includes(stationName) ? `${buildingName} 인근` : `${stationName} 앞 ${buildingName}`;
            } else if (stationName && landmarkName && landmarkName !== roadName && landmarkName !== stationName) {
                out = landmarkName.includes(stationName) ? landmarkName : `${stationName} · ${landmarkName}`;
            } else if (stationName && roadName && stationName !== roadName) {
                out = `${stationName} ${roadName}`;
            } else if (landmarkName && roadName && landmarkName !== roadName && !landmarkName.includes(roadName) && !roadName.includes(landmarkName)) {
                out = `${landmarkName} ${roadName}`;
            } else if (stationTag) {
                out = stationTag;
            } else if (buildingName) {
                out = buildingName.includes(dongName) ? buildingName : `${dongName} ${buildingName}`;
            } else if (landmarkName) {
                out = landmarkName.includes(dongName) ? landmarkName : `${dongName} ${landmarkName}`;
            } else if (roadName) {
                out = roadName.includes(dongName) ? roadName : `${dongName} ${roadName}`;
            } else {
                out = districtShort;
            }
            return out.replace(/\s+/g, ' ').replace(/(\S+)\s+\1(?=\s|$)/g, '$1').trim();
        })();

        // 매물 유형 명사 (자연스러운 한국어 호칭 — 건축물용도 100% 일치)
        const spaceNoun = (() => {
            if (isSale && isWhole) return '통건물';
            if (isSale) return '상업용 매물';
            if (isWhole) return isDuplex ? '복층 통건물' : '단독 통건물';
            if (category === 'medical') return pyeong >= 80 ? '대형 병의원 자리' : '병의원 자리';
            if (category === 'academy') return pyeong >= 80 ? '대형 학원 자리' : '학원 자리';
            if (category === 'beauty') return '스튜디오·뷰티 공간';
            if (category === 'retail') return isCorner ? '코너 상가' : '매장 자리';
            return pyeong >= 80 ? '대형 오피스' : '사무실';
        })();

        return {
            propNo,
            title,
            locationFull,
            locationShort,
            guName,
            dongName,
            districtShort,
            geoAnchor,
            spaceNoun,
            category,
            isSale,
            isWhole,
            isDuplex,
            isMedical,
            isMedicalUsage,
            isAcademyUsage,
            isAllCommercial,
            pyeong,
            sqm,
            landPy,
            grossPy,
            supplyPy,
            floorShort,
            targetFloorsRaw,
            totalFloorsRaw,
            floorBreakdown,
            depositRaw,
            rentRaw,
            maintRaw,
            premRaw,
            salePriceRaw,
            depositMan,
            rentMan,
            maintMan,
            salePriceMan,
            rentHasVat,
            isZeroMaint,
            isNoPremium,
            isSmallPremium,
            rentPerPyeong,
            totalMonthlyMan,
            salePerGrossPy,
            salePerLandPy,
            directionRaw,
            usageRaw,
            usageShort,
            approvalRaw,
            approvalYear,
            moveInRaw,
            moveInImmediate,
            moveInShort,
            stationName,
            isUltraStation,
            stationTag,
            buildingName,
            landmarkName,
            roadName,
            isCorner,
            isMainRoad,
            isHighway,
            hasNewSash,
            hasAutoDoor,
            isAllRemodeled,
            isDemolished,
            hasDemolitionFlex,
            hasInteriorDone,
            isEvictedReady,
            hasExposedCeiling,
            hasTerrace,
            partitionCount,
            acCount,
            acPerFloor,
            hasCentralHvac,
            multiUnitsText,
            multiUnitsSpoken,
            expandText,
            alsoRentText,
            parkingRaw,
            regParkNum,
            actualParkNum,
            selfParkNum,
            fixedParkNum,
            hasBackParking,
            hasDedicatedLot,
            hasNearbyPark,
            hasParkingAttendant,
            hasFreeCustomerPark,
            customerParkFee,
            parkNone,
            elevatorRaw,
            elevActual,
            elevCount,
            hasElevator,
            bathRaw,
            bathNum,
            hotelBath,
            disabledBath,
            bathInside,
            bathOutside,
            bathSolo,
            restrictionNote,
            recBizRaw,
            featLines
        };
    }

    // =========================================================================
    // 3. 핵심 강점 문장 빌더 (어설픈 복붙 금지 · 사실 기반 정교한 문장)
    // =========================================================================
    function buildConditionSummary(f) {
        const parts = [];
        if (f.isEvictedReady && f.isAllRemodeled) {
            parts.push(f.hasNewSash ? '명도 완료에 내부 샤시 교체·올리모델링까지 마친 상태' : '명도와 내부 올리모델링을 모두 마친 상태');
        } else if (f.hasNewSash && f.hasAutoDoor) {
            parts.push('유리샤시와 자동문을 새로 설치해 외관이 정돈된 상태');
        } else if (f.isAllRemodeled) {
            parts.push(f.hasExposedCeiling ? '최신 인테리어와 노출천장으로 새로 마감된 공간' : '최신 인테리어를 새로 마친 깔끔한 공간');
        } else if (f.hasInteriorDone && f.hasDemolitionFlex) {
            parts.push('기존 인테리어를 살려 바로 써도 되고, 업종에 맞춰 철거 협의도 가능한 공간');
        } else if (f.hasInteriorDone && f.partitionCount > 0) {
            parts.push(`칸막이 공간 ${f.partitionCount}개까지 인테리어가 갖춰져 초기 공사비 부담이 적은 상태`);
        } else if (f.hasInteriorDone) {
            parts.push('내부 인테리어가 갖춰져 입주 준비 기간을 줄일 수 있는 상태');
        } else if (f.isDemolished) {
            parts.push('내부 철거를 마친 공실이라 업종 도면대로 바로 시공할 수 있는 상태');
        }

        if (f.acCount > 0) {
            parts.push(f.acPerFloor > 0
                ? `천장형 냉난방기 ${f.acCount}대(층당 ${f.acPerFloor}대)가 이미 설치돼 있습니다`
                : `천장형 냉난방기 ${f.acCount}대가 설치돼 있습니다`);
        } else if (f.hasCentralHvac) {
            parts.push('건물 중앙 냉난방 시스템을 지원합니다');
        }

        if (f.hasTerrace) parts.push('전용 옥상 테라스 공간도 활용할 수 있습니다');
        return parts;
    }

    function buildParkingPhrase(f) {
        if (f.selfParkNum > 0 && f.fixedParkNum > 0) {
            const feeBit = f.customerParkFee ? ` · 고객주차 ${f.customerParkFee}` : '';
            return {
                title: `상가 자주식 ${f.selfParkNum}대 · 고정 ${f.fixedParkNum}대`,
                desc: `지하 상가 전용 자주식 주차장 ${f.selfParkNum}대, 고정주차 ${f.fixedParkNum}대 제공${feeBit}`,
                spoken: `상가 전용 자주식 주차장 ${f.selfParkNum}대에 고정주차 ${f.fixedParkNum}대가 기본으로 붙습니다.`
            };
        }
        if (f.hasParkingAttendant && f.actualParkNum > 0) {
            return {
                title: `현황 약 ${f.actualParkNum}대 · 주차관리인 상주`,
                desc: `주차관리인이 상주해 차량 진출입을 관리${f.hasFreeCustomerPark ? ', 방문 고객 무료주차 지원' : ''}`,
                spoken: `현황 약 ${f.actualParkNum}대 주차에 주차관리인이 상주해 방문 차량 관리가 편합니다.`
            };
        }
        if (f.hasDedicatedLot) {
            const cnt = f.actualParkNum || f.regParkNum;
            return {
                title: cnt > 0 ? `부설주차장 · ${cnt}대 주차` : '건물 부설주차장 이용',
                desc: cnt > 0 ? `건물 전용 부설주차장(현황 ${cnt}대)으로 도심 주차 부담 완화` : '건물 전용 부설주차장이 있어 직원·방문객 차량 이용이 수월',
                spoken: cnt > 0 ? `건물 부설주차장이 따로 있어 ${cnt}대 주차가 가능합니다.` : `건물 전용 부설주차장이 있어 도심에서도 주차 부담을 덜 수 있습니다.`
            };
        }
        if (f.hasBackParking) {
            return {
                title: '건물 뒤편 주차장 이용',
                desc: f.regParkNum > 0 ? `대장상 ${f.regParkNum}대, 건물 뒤편 주차장 이용 가능` : '건물 뒤편에 주차장이 마련돼 있어 차량 방문 응대에 유리',
                spoken: `건물 뒤편에 주차장이 따로 있어 차량으로 오가는 손님도 편하게 댈 수 있습니다.`
            };
        }
        if (f.actualParkNum > 0) {
            return {
                title: `현황 약 ${f.actualParkNum}대 주차 가능`,
                desc: f.regParkNum > 0 && f.regParkNum !== f.actualParkNum
                    ? `대장상 ${f.regParkNum}대이나 현장 기준 약 ${f.actualParkNum}대까지 주차 여유`
                    : `현장 기준 약 ${f.actualParkNum}대 주차 공간 확보`,
                spoken: `현황 기준 약 ${f.actualParkNum}대까지 주차가 가능해 방문 차량이 많아도 여유가 있습니다.`
            };
        }
        if (f.hasNearbyPark) {
            return {
                title: f.regParkNum > 0 ? `건물 앞 ${f.regParkNum}대 + 인근 주차 여유` : '인근 무료·노상 주차 여유',
                desc: '건물 앞 주차와 함께 주변에 댈 곳이 많아 차량 방문 부담이 적음',
                spoken: `건물 앞 주차는 물론 주변에도 댈 곳이 넉넉해 차량 방문 부담이 적은 편입니다.`
            };
        }
        if (f.regParkNum >= 30) {
            return {
                title: `대형 주차장 ${f.regParkNum}대 규모`,
                desc: `대장상 ${f.regParkNum}대 주차 가능${f.fixedParkNum > 0 ? `, 고정주차 ${f.fixedParkNum}대 제공` : ''}`,
                spoken: `주차 ${f.regParkNum}대 규모 건물이라 직원과 방문객 모두 차량 이용이 편합니다.`
            };
        }
        if (f.regParkNum > 0) {
            return {
                title: `건물 주차 ${f.regParkNum}대`,
                desc: `대장상 ${f.regParkNum}대 주차 가능${f.fixedParkNum > 0 ? `, 고정주차 ${f.fixedParkNum}대` : ''}`,
                spoken: `건물 주차는 대장 기준 ${f.regParkNum}대이며, 현장 주차 동선도 직접 안내해 드립니다.`
            };
        }
        return {
            title: f.stationName ? `${f.stationName} 도보 · 대중교통 중심` : '전용 주차 없음 · 인근 주차 안내',
            desc: f.stationName
                ? `건물 내 전용 주차는 없으나 ${f.stationName} 초근접으로 대중교통 출퇴근에 유리`
                : '건물 내 전용 주차 없음 (주변 공영·유료주차장 위치 상담 시 안내)',
            spoken: f.stationName
                ? `전용 주차는 없지만 ${f.stationName} 바로 앞이라 대중교통 출퇴근 비중이 높은 업종에 잘 맞습니다.`
                : `전용 주차는 없으므로 차량 방문 비중이 높다면 인근 공영주차장 여건을 함께 보시는 편이 좋습니다.`
        };
    }

    function buildFloorSummaryShort(f) {
        if (f.floorBreakdown.length >= 2) {
            const allSame = f.floorBreakdown.every(x => Math.abs(x.py - f.floorBreakdown[0].py) < 0.3);
            if (allSame) {
                return `층당 약 ${Math.round(f.floorBreakdown[0].py)}평씩 ${f.floorBreakdown.length}개 층`;
            }
            const nums = f.floorBreakdown.slice(0, 3).map(x => `${Math.round(x.py)}`).join('·');
            return `층별 ${nums}평 구성`;
        }
        return f.floorShort ? `${f.floorShort} · 약 ${fmtPyeong(f.pyeong)}` : `약 ${fmtPyeong(f.pyeong)}`;
    }

    function buildCostMathLine(f, spoken) {
        if (f.isSale) {
            const price = fmtManwon(f.salePriceMan, false);
            if (f.salePerGrossPy > 0) {
                return spoken
                    ? `매매가 ${price}, 연면적 기준 ${fmtPerPyeong(f.salePerGrossPy, true)} 수준입니다.`
                    : `매매가 ${price} · 연면적 ${fmtPerPyeong(f.salePerGrossPy, false)}`;
            }
            return spoken ? `매매가는 ${price || '별도 협의'}입니다.` : `매매가 ${price || '별도 문의'}`;
        }
        const dep = fmtManwon(f.depositMan, !spoken);
        const rent = fmtManwon(f.rentMan, !spoken);
        const unit = f.rentPerPyeong > 0 ? fmtPerPyeong(f.rentPerPyeong, spoken) : '';
        if (spoken) {
            if (f.isNoPremium && f.isZeroMaint && unit) {
                return `권리금과 공용관리비 없이 보증금 ${dep}, 월 ${rent}입니다. 계산해 보면 ${unit} 꼴이에요.`;
            }
            if (f.maintMan > 0 && f.totalMonthlyMan > 0) {
                return `보증금 ${dep}에 월세 ${rent}, 공용관리비 ${fmtManwon(f.maintMan, false)}까지 월 고정비는 ${fmtManwon(f.totalMonthlyMan, false)} 선입니다.`;
            }
            if (unit) {
                return `보증금 ${dep}, 월세 ${josa(rent, '으로/로')} ${unit} 수준${f.isNoPremium ? '에 무권리 조건' : ''}입니다.`;
            }
            return `보증금 ${dep || '협의'}, 월세 ${rent || '협의'} 조건입니다.`;
        }
        const bits = [];
        if (unit) bits.push(unit);
        if (f.isNoPremium) bits.push('무권리');
        if (f.isZeroMaint) bits.push('공용관리비 0원');
        else if (f.maintMan > 0) bits.push(`월 고정비 약 ${fmtManwon(f.totalMonthlyMan, true)}`);
        return bits.join(' · ');
    }

    // =========================================================================
    // 4. 카드뉴스 정교한 에디토리얼 문구 생성 (composeCardNewsCopy)
    // =========================================================================
    function composeCardNewsCopy(rawPost, baseData, styleId) {
        if (!baseData) return baseData;
        const style = WRITER_STYLES.some(s => s.id === styleId) ? styleId : getSavedStyle();
        const f = mineListingFacts(rawPost, baseData);
        const d = JSON.parse(JSON.stringify(baseData));
        const park = buildParkingPhrase(f);

        // 1p 표지 — 더 또렷하고 담백한 에디토리얼 위계
        d.s1.ribbonLeft = style === 'numbers'
            ? `최가네 조건 브리핑`
            : (style === 'story' ? `최가네 현장 답사기` : `최가네부동산 실매물`);

        const tags = [];
        if (f.stationTag) tags.push(f.stationTag);
        else if (f.buildingName) tags.push(f.buildingName);
        else if (f.landmarkName) tags.push(f.landmarkName);

        if (f.roadName) tags.push(f.isCorner ? `${f.roadName} 코너` : f.roadName);
        else if (f.isCorner) tags.push('대로변 코너');

        if (f.pyeong > 0) tags.push(`약 ${fmtPyeong(f.pyeong)}`);

        if (style === 'numbers') {
            if (!f.isSale && f.rentPerPyeong > 0) tags.push(fmtPerPyeong(f.rentPerPyeong, false));
            else if (f.isSale && f.salePerGrossPy > 0) tags.push(`연면적 ${fmtPerPyeong(f.salePerGrossPy, false)}`);
        }
        if (f.isNoPremium && tags.length < 4) tags.push('무권리');
        else if (f.isEvictedReady && tags.length < 4) tags.push('명도 완료');
        if (f.isZeroMaint && tags.length < 4) tags.push('관리비 0원');
        if (f.hasNewSash && f.hasAutoDoor && tags.length < 4) tags.push('유리샤시·자동문');
        if (f.isDemolished && tags.length < 4) tags.push('철거 완료');

        if (tags.length > 0) {
            d.s1.subTags = [...new Set(tags)].slice(0, 4).join(' · ');
        }

        // 3p 입지 · 노출 강점 — 기계적 문구 전면 제거, 실제 앵커·노출·주차 3포인트
        const s3Points = [];
        // Point 1: 교통·거점 팩트
        if (f.stationName && f.landmarkName && f.landmarkName !== f.roadName) {
            s3Points.push({
                title: `${f.stationName} · ${f.landmarkName} 인접`,
                desc: `${f.districtShort} 핵심 동선 위, 대중교통과 도보 방문 모두 편한 위치`
            });
        } else if (f.stationName && f.roadName) {
            s3Points.push({
                title: `${f.stationTag} · ${f.roadName}`,
                desc: `${f.roadName}에 붙어 있어 차량 진입과 지하철 출퇴근이 모두 수월`
            });
        } else if (f.stationTag) {
            const bldgSuffix = f.buildingName ? f.buildingName.replace(f.stationName, '').trim() : '';
            s3Points.push({
                title: bldgSuffix ? `${f.stationTag} · ${bldgSuffix}` : f.stationTag,
                desc: `${f.districtShort} 역세권 입지로 직원 출퇴근과 방문객 안내가 분명한 자리`
            });
        } else if (f.landmarkName) {
            s3Points.push({
                title: f.roadName ? `${f.landmarkName} · ${f.roadName}` : `${f.landmarkName} 생활·상권 구간`,
                desc: `${f.districtShort} 인근에서 이름만 대면 찾아오기 쉬운 인지도 높은 위치`
            });
        } else {
            s3Points.push({
                title: `${f.districtShort} 중심 접근성`,
                desc: `${f.locationFull} 일대, 차량·도보 방문객 모두 동선이 깔끔한 자리`
            });
        }

        // Point 2: 전면·노출·건물 규모 팩트
        if (f.multiUnitsText) {
            s3Points.push({
                title: f.multiUnitsText,
                desc: `${f.buildingName || '대로변 상가'} 내 전면 노출과 넓은 내부 면적을 함께 확보`
            });
        } else if (f.isHighway) {
            s3Points.push({
                title: '대로변 + 고속도로 양면 노출',
                desc: '건물 외벽·옥상 간판을 단독으로 쓰며 고속도로 통행 차량 시선까지 확보'
            });
        } else if (f.isCorner) {
            s3Points.push({
                title: `${f.floorShort ? f.floorShort + ' ' : ''}대로변 코너 전면`,
                desc: f.hasNewSash
                    ? '교차로 코너에 유리샤시까지 새로 넣어 지나가는 차량·보행자 시선에 또렷함'
                    : '두 방향 도로에 면한 코너 건물로 간판 인지성과 접근 동선이 좋음'
            });
        } else if (f.isWhole) {
            s3Points.push({
                title: `${f.floorShort || '전 층'} 단독 건물 사용`,
                desc: f.isAllCommercial
                    ? '전 층 근린생활시설 단독 구조로 간판·출입 동선을 온전히 자사 기준으로 운영'
                    : '다른 세입자 간섭 없이 건물 외관과 층별 동선을 단독으로 꾸릴 수 있는 구조'
            });
        } else if (f.isMainRoad) {
            s3Points.push({
                title: `${f.roadName || '대로변'} 전면 가시성`,
                desc: '차량 통행이 꾸준한 대로변 라인으로 처음 찾는 손님도 쉽게 발견하는 자리'
            });
        } else {
            s3Points.push({
                title: f.approvalYear >= 2021 ? `${f.approvalYear}년 준공 깔끔한 외관` : `${f.dongName} 실속 상권 입지`,
                desc: f.isSale
                    ? '인근 주거·상업 배후 수요가 꾸준해 사옥·임대 운용 모두 검토하기 좋은 구간'
                    : '불필요한 거품 없이 실질 운영 동선에 집중할 수 있는 조용하고 탄탄한 입지'
            });
        }

        // Point 3: 정확한 주차 여건
        s3Points.push({ title: park.title, desc: park.desc });
        d.s3.points = s3Points.map(p => ({ title: stripAiTone(p.title), desc: stripAiTone(p.desc) }));

        // 3p 상단 헤드라인
        if (f.isHighway) {
            d.s3.titleTop = f.roadName ? `${f.stationTag || f.dongName} · ${f.roadName}` : `${f.districtShort} 대로변`;
            d.s3.titleBotNavy = '도로 + 고속도로';
            d.s3.titleBotGold = '양면 간판 노출';
        } else if (f.multiUnitsText) {
            d.s3.titleTop = f.buildingName ? `${f.stationName || f.dongName} ${f.buildingName}` : `${f.districtShort} 메인 대로변`;
            d.s3.titleBotNavy = '전면 · 후면 통합';
            d.s3.titleBotGold = '대형 핵심 호실';
        } else if (f.isCorner) {
            d.s3.titleTop = f.geoAnchor;
            d.s3.titleBotNavy = '대로변 코너 ·';
            d.s3.titleBotGold = '눈에 띄는 전면';
        } else {
            d.s3.titleTop = f.geoAnchor;
            d.s3.titleBotNavy = f.stationName ? '역세권 동선 ·' : `${f.dongName} 입지 ·`;
            d.s3.titleBotGold = f.isWhole ? '단독 건물 경쟁력' : '실속 접근성';
        }

        // 4p 시설 · 조건 4카드 — 빈 칸 채우기용 상투어 없이 실제 현장 팩트만!
        const s4Cards = [];
        // (1) 외관/내부/리모델링/명도/철거
        if (f.isEvictedReady && f.isAllRemodeled) {
            s4Cards.push({
                title: '명도 · 내부 올리모델링 완료',
                desc: f.hasNewSash
                    ? '내부 샤시 전면 교체와 리모델링이 끝나 추가 공사 부담이 적음'
                    : '명도와 내부 정비가 끝나 계약 후 바로 사옥·임대로 활용 가능'
            });
        } else if (f.hasNewSash && f.hasAutoDoor) {
            s4Cards.push({
                title: '유리샤시 신설 · 자동문 설치',
                desc: '전면 유리샤시와 자동문이 새로 들어가 초기 외관 공사비를 절감'
            });
        } else if (f.isAllRemodeled) {
            s4Cards.push({
                title: f.hasExposedCeiling ? '최신 인테리어 · 노출천장' : '최신 인테리어 새로 마감',
                desc: '내부 마감이 새로 돼 있어 간단한 집기 배치만으로 입주 준비 완료'
            });
        } else if (f.hasInteriorDone && f.hasDemolitionFlex) {
            s4Cards.push({
                title: '인테리어 완비 · 철거 협의',
                desc: '현 시설 그대로 써도 되고, 업종에 맞춰 철거 후 시공하는 것도 가능'
            });
        } else if (f.partitionCount > 0) {
            s4Cards.push({
                title: `칸막이 공간 ${f.partitionCount}개 완비`,
                desc: '부서별 사무실·상담실·원장실로 바로 나눠 쓰기 좋은 완성형 구획'
            });
        } else if (f.hasInteriorDone) {
            s4Cards.push({
                title: '내부 인테리어 완비',
                desc: '기본 마감이 깔끔하게 정리돼 있어 입주 초기 시공 기간과 비용을 단축'
            });
        } else if (f.isDemolished) {
            s4Cards.push({
                title: '깔끔한 공실 · 자유 설계',
                desc: '불필요한 철거비 없이 브랜드 도면과 동선에 맞춰 처음부터 시공 가능'
            });
        }

        // (2) 냉난방기
        if (f.acCount > 0) {
            s4Cards.push({
                title: `천장형 냉난방기 ${f.acCount}대`,
                desc: f.acPerFloor > 0
                    ? `각 층 ${f.acPerFloor}대씩 빠짐없이 설치돼 있어 설비 투자비 절감`
                    : '실내 주요 구역에 냉난방기가 미리 설치돼 있어 바로 가동 가능'
            });
        } else if (f.hasCentralHvac) {
            s4Cards.push({
                title: '중앙집중식 냉난방 지원',
                desc: '별도 실외기 공사 부담 없이 건물 중앙 시스템으로 실내 온도 유지'
            });
        }

        // (3) 평당 단가 / 고정비 숫자 카드 (실제 숫자 있을 때 최우선 강조!)
        if (!f.isSale && f.rentPerPyeong > 0 && (style === 'numbers' || f.rentPerPyeong <= 5.5 || (f.isNoPremium && f.isZeroMaint))) {
            s4Cards.push({
                title: f.isZeroMaint ? `${fmtPerPyeong(f.rentPerPyeong, false)} · 관리비 0원` : `${fmtPerPyeong(f.rentPerPyeong, false)} 조건`,
                desc: f.isNoPremium && f.isZeroMaint
                    ? '바닥 권리금과 공용관리비가 모두 없어 월 고정비 구조가 단출함'
                    : (f.maintMan > 0
                        ? `공용관리비(${fmtManwon(f.maintMan, true)}) 합산 월 고정비 약 ${fmtManwon(f.totalMonthlyMan, true)}`
                        : `${f.isNoPremium ? '무권리 조건으로 ' : ''}면적 대비 임대료 단가 부담이 뚜렷하게 낮음`)
            });
        } else if (f.isSale && f.salePerGrossPy > 0) {
            s4Cards.push({
                title: `연면적 ${fmtPerPyeong(f.salePerGrossPy, false)}`,
                desc: f.alsoRentText
                    ? `매매 외 통임대(${f.alsoRentText})도 함께 협의할 수 있는 유연한 조건`
                    : (f.isAllCommercial ? '전 층 근린생활시설 등록, 사옥 겸 임대 수익 모델로 검토 적합' : '실사용 사옥 및 임대 수익형 모두 검토해 볼 만한 단가대')
            });
        }

        // (4) 테라스 / 화장실 / 엘리베이터
        if (f.hasTerrace && s4Cards.length < 4) {
            s4Cards.push({
                title: '전용 옥상 테라스 공간',
                desc: '직원 휴게공간이나 야외 촬영·브랜드 연출 공간으로 쓰기 좋은 테라스'
            });
        }

        if (f.bathNum > 0 && s4Cards.length < 4) {
            const bathTitle = f.hotelBath
                ? `호텔식 화장실 ${f.bathNum}개`
                : (f.disabledBath
                    ? `화장실 ${f.bathNum}개 (장애인용 포함)`
                    : (f.bathInside
                        ? `내부 화장실 ${f.bathNum}개`
                        : (f.bathSolo ? `단독 사용 화장실 ${f.bathNum}개` : `화장실 ${f.bathNum}개 구성`)));
            const bathNoteM = f.bathRaw.match(/\(([^)]+)\)/);
            const bathDesc = f.hotelBath
                ? '방문객 응대 수준을 높여 주는 깔끔한 호텔식 마감 화장실'
                : (bathNoteM ? `${bathNoteM[1].trim()} 배치로 층별·이용 동선이 깔끔함` : '직원 및 방문 고객 이용 동선이 편리한 화장실 구성');
            s4Cards.push({ title: bathTitle, desc: bathDesc });
        }

        if (f.hasElevator && s4Cards.length < 4) {
            s4Cards.push({
                title: f.elevActual ? '현황 엘리베이터 운행' : (f.elevCount > 1 ? `엘리베이터 ${f.elevCount}대 운행` : '엘리베이터 운행'),
                desc: f.elevActual
                    ? '건축물대장 미기재이나 현장 확인 기준 승강기 정상 운행 중'
                    : (f.elevCount >= 4 ? `총 ${f.elevCount}대 운행으로 출퇴근·진료 피크 시간대 대기 최소화` : '짐 운반과 방문객 층간 이동 부담을 줄여 주는 승강기 완비')
            });
        }

        // (5) 솔직한 업종 안내 (신뢰 포인트!)
        if (f.restrictionNote && s4Cards.length < 4) {
            s4Cards.push({
                title: '업종 가능 · 제한 안내',
                desc: f.restrictionNote
            });
        }

        // (6) 건축물대장 확정 용도(의원/학원) / 확장 계약 / 무권리 / 입주 일정 보완
        if (f.isMedicalUsage && s4Cards.length < 4) {
            s4Cards.push({
                title: '의원 용도 등록 완료',
                desc: `${f.usageShort || '근린생활시설(의원)'} 등록으로 병의원 개원 시 별도 용도변경 부담 절감`
            });
        } else if (f.isAcademyUsage && s4Cards.length < 4) {
            s4Cards.push({
                title: '학원 용도 등록 완료',
                desc: `${f.usageShort || '교육연구시설(학원)'} 등록으로 학원·독서실 개원 시 별도 용도변경 불필요`
            });
        }
        if (f.expandText && s4Cards.length < 4) {
            s4Cards.push({
                title: '인접 층 확장 계약 가능',
                desc: f.expandText
            });
        }
        if (f.isNoPremium && s4Cards.length < 4 && !s4Cards.some(c => /무권리|권리금/.test(`${c.title}${c.desc}`))) {
            s4Cards.push({
                title: '바닥 권리금 · 시설비 0원',
                desc: '권리금 없는 무권리 조건이라 초기 자금을 인테리어·운영비에 집중 가능'
            });
        }
        if (s4Cards.length < 4) {
            s4Cards.push({
                title: f.moveInImmediate ? '즉시 입주 · 시공 협의' : '입주 일정 유연 협의',
                desc: f.moveInRaw || '계약 후 인테리어 일정에 맞춰 입주 시기 조율 가능'
            });
        }

        d.s4.items = s4Cards.slice(0, 4).map((it, idx) => ({
            num: String(idx + 1).padStart(2, '0'),
            title: stripAiTone(it.title),
            desc: stripAiTone(it.desc)
        }));

        // 4p 상단 헤드라인
        if (f.isEvictedReady && f.isAllRemodeled) {
            d.s4.titleTop = '명도 완료 · 샤시 교체';
            d.s4.titleBot = '손볼 곳 줄인 올리모델링';
        } else if (f.hasNewSash && f.hasAutoDoor) {
            d.s4.titleTop = '유리샤시 · 자동문 신설';
            d.s4.titleBot = '외관부터 정돈된 현장';
        } else if (f.acCount > 0 && f.hasInteriorDone) {
            d.s4.titleTop = `냉난방기 ${f.acCount}대 · 인테리어`;
            d.s4.titleBot = '바로 쓰기 좋은 현장 컨디션';
        } else if (f.isAllRemodeled) {
            d.s4.titleTop = f.hasExposedCeiling ? '노출천장 · 최신 마감' : '신규 인테리어 완비';
            d.s4.titleBot = '초기 공사비 덜어낸 공간';
        } else if (f.partitionCount > 0) {
            d.s4.titleTop = `칸막이 ${f.partitionCount}개 구획`;
            d.s4.titleBot = '바로 업무 가능한 인테리어';
        } else if (f.isDemolished) {
            d.s4.titleTop = f.approvalYear >= 2024 ? `${f.approvalYear}년 신축 첫 입주` : '깔끔한 철거 완료 공실';
            d.s4.titleBot = '업종 맞춤 자유 설계';
        }

        // 5p 공간 활용 — 실제 층별 면적 분해가 있으면 반드시 그 숫자로 작성!
        if (f.floorBreakdown.length >= 2) {
            const allSame = f.floorBreakdown.every(x => Math.abs(x.py - f.floorBreakdown[0].py) < 0.3);
            let cols = [];
            if (f.floorBreakdown.length <= 3) {
                const roleHints = f.isSale
                    ? ['매장 · 임대 수익 또는 쇼룸·접수 공간', '사무실 · 상담실 · 주요 업무 공간', '대표실 · 회의실 · 지원 및 임대 공간']
                    : ['전시장 · 쇼룸 · 고객 응대 및 접수 데스크', '메인 업무홀 · 상담실 · 팀별 작업 공간', '대표실 · 회의실 · 스태프 휴게 및 지원 공간'];
                cols = f.floorBreakdown.map((fl, i) => ({
                    floor: fl.label,
                    sub: `약 ${fmtPyeong(fl.py)}${fl.bath ? ` · ${fl.bath}` : ''}`,
                    desc: fl.use ? `현황 ${fl.use} 용도 · ${roleHints[i] || roleHints[1]}` : (roleHints[i] || roleHints[1])
                }));
            } else {
                // 4~5개 층 (예: B1~4F #5566) -> 3단으로 깔끔히 묶기
                const b1 = f.floorBreakdown.find(x => /^지하/.test(x.floor));
                const low = f.floorBreakdown.filter(x => /^[12]층/.test(x.floor));
                const high = f.floorBreakdown.filter(x => /^[345]층/.test(x.floor));
                if (b1) {
                    cols.push({
                        floor: b1.label,
                        sub: `약 ${fmtPyeong(b1.py)}`,
                        desc: `${b1.use ? `${b1.use} 등록 · ` : ''}창고 · 스튜디오 · 근린 임대 공간`
                    });
                }
                if (low.length) {
                    cols.push({
                        floor: low.length > 1 ? `${low[0].label}~${low[low.length - 1].label}` : low[0].label,
                        sub: `층당 약 ${fmtPyeong(low[0].py)}`,
                        desc: `${low[0].use ? `${low[0].use} 등록 · ` : ''}접근성 높은 저층부 매장·쇼룸·임대존`
                    });
                }
                if (high.length) {
                    cols.push({
                        floor: high.length > 1 ? `${high[0].label}~${high[high.length - 1].label}` : high[0].label,
                        sub: `층당 약 ${fmtPyeong(high[0].py)}`,
                        desc: `${high[0].use ? `${high[0].use} 등록 · ` : ''}사옥 사무실 · 대표실 · 안정 임대존`
                    });
                }
            }
            if (cols.length >= 2) {
                d.s5.head1 = allSame ? '층당 약' : '층별 실면적';
                d.s5.headAccent = allSame ? fmtPyeong(f.floorBreakdown[0].py) : `${f.floorBreakdown.length}개 층`;
                d.s5.head2 = allSame ? `(${f.floorBreakdown[0].sqm}㎡) 활용 구상` : '동선별 활용 구상';
                d.s5.cols = cols;
            }
        }

        // 6p 현장 핵심 정리 — 작가급 완성형 2문장 코멘트 (절대 '…' 중간 끊김 없음, AI 말투 0%)
        d.s6.title1 = style === 'numbers' ? `${f.dongName}` : `왜 ${f.dongName}`;
        d.s6.title2 = `${f.propNo}번`;
        d.s6.title3 = style === 'numbers'
            ? '숫자로 보는 핵심'
            : (f.isSale ? '건물 매매인가?' : (f.isWhole ? '단독 통건물인가?' : (f.category === 'medical' ? '병의원 자리인가?' : (f.category === 'academy' ? '학원 자리인가?' : '자리를 볼 만한가?'))));

        d.s6.quote = composeEditorialQuote(f, style);
        d.s6.kpis = composeEditorialKpis(f, style);

        // 최종 전 슬라이드 AI 말투 안전 패스 (s7/specs 법정 표기 제외!)
        d.s1.subTags = stripAiTone(d.s1.subTags);
        d.s6.quote = stripAiTone(d.s6.quote);

        // 작가 스타일 메타 기록 (저장본 복원·캡션 연동용)
        d._writerStyle = style;
        d._factsSummary = {
            rentPerPyeong: f.rentPerPyeong,
            totalMonthlyMan: f.totalMonthlyMan,
            salePerGrossPy: f.salePerGrossPy,
            floorSummary: buildFloorSummaryShort(f)
        };
        return d;
    }

    function composeEditorialQuote(f, style) {
        const areaStr = f.pyeong > 0 ? `약 ${fmtPyeong(f.pyeong)}` : '';
        const floorText = buildFloorSummaryShort(f);
        const condParts = buildConditionSummary(f);
        const park = buildParkingPhrase(f);

        // 1) 매매 (꼬마빌딩 / 상가건물)
        if (f.isSale) {
            const price = fmtManwon(f.salePriceMan, false);
            const perPy = f.salePerGrossPy > 0 ? `연면적 ${fmtPerPyeong(f.salePerGrossPy, false)} 수준` : '';
            if (style === 'numbers') {
                const s1 = `${f.geoAnchor} ${josa(f.spaceNoun, '으로/로')}, 매매가 ${price}${perPy ? `(${perPy})` : ''} 조건입니다.`;
                const s2 = f.isEvictedReady && f.isAllRemodeled
                    ? '명도와 내부 리모델링이 끝나 추가 공사비와 공실 대기 부담을 함께 줄일 수 있습니다.'
                    : (f.alsoRentText
                        ? `매매와 함께 통임대(${f.alsoRentText}) 조건도 열려 있어 자금 계획에 맞게 검토하기 좋습니다.`
                        : `${f.isAllCommercial ? '전 층 근린생활시설 구성으로 ' : ''}사옥 실입주와 임대 운용을 함께 계산해 볼 만한 물건입니다.`);
                return stripAiTone(`${s1} ${s2}`);
            }
            if (style === 'story') {
                const s1 = `${f.geoAnchor} 앞에 서면 ${f.floorShort || '전 층'} 볼륨감이 한눈에 들어오는 ${f.spaceNoun}입니다.`;
                const s2 = f.isEvictedReady && f.isAllRemodeled
                    ? '명도와 샤시·내부 정비까지 끝난 상태라 열쇠를 넘겨받자마자 사옥이나 임대로 바로 움직일 수 있습니다.'
                    : `${f.acCount > 0 ? `냉난방기 ${f.acCount}대와 ` : ''}${f.actualParkNum > 0 ? `현황 ${f.actualParkNum}대 주차 여건까지 ` : ''}현장 관리 상태가 단정합니다.`;
                return stripAiTone(`${s1} ${s2}`);
            }
            // column (default)
            const anchorClean = f.geoAnchor.endsWith('인근') ? f.geoAnchor : `${f.geoAnchor} 인근`;
            const s1 = `${anchorClean} ${f.isAllCommercial ? '전 층 근생 ' : ''}${f.isEvictedReady && f.isAllRemodeled ? `${josa(f.spaceNoun, '으로/로')} 명도와 내부 리모델링까지 마친 상태` : f.spaceNoun}입니다.`;
            const s2 = perPy
                ? `${perPy}에 ${f.alsoRentText ? '통임대 협의도 가능해' : '사옥이나 임대용으로'} 실속 있게 따져볼 자리입니다.`
                : `${f.actualParkNum > 0 ? `현황 약 ${f.actualParkNum}대 주차와 ` : ''}깔끔한 건물 컨디션을 현장에서 직접 확인해 보시길 권합니다.`;
            return stripAiTone(`${s1} ${s2}`);
        }

        // 2) 임대 — 숫자·조건 브리핑형
        if (style === 'numbers') {
            const rentStr = fmtManwon(f.rentMan, false);
            const perPy = f.rentPerPyeong > 0 ? fmtPerPyeong(f.rentPerPyeong, false) : '';
            const s1 = perPy
                ? `${f.geoAnchor} ${areaStr}에 월 ${rentStr}, ${perPy} 조건입니다.`
                : `${f.geoAnchor} ${areaStr} ${josa(f.spaceNoun, '으로/로')} 보증금 ${fmtManwon(f.depositMan, true)} · 월 ${rentStr}입니다.`;
            let s2 = '';
            if (f.isNoPremium && f.isZeroMaint) {
                s2 = '권리금과 공용관리비가 모두 없어 입주 초기 비용과 매달 고정비 부담이 뚜렷하게 낮습니다.';
            } else if (f.maintMan > 0 && f.totalMonthlyMan > 0) {
                s2 = `공용관리비 포함 월 고정비는 약 ${fmtManwon(f.totalMonthlyMan, false)}${f.isNoPremium ? '이며 권리금 부담도 없습니다' : ' 수준으로 계산이 명확합니다'}.`;
            } else if (f.restrictionNote) {
                s2 = `무권리 조건에 외관 설비 부담이 적으며, ${f.restrictionNote}된다는 점만 미리 참고하시면 됩니다.`;
            } else {
                s2 = `${f.isNoPremium ? '무권리 조건에 ' : ''}${f.acCount > 0 ? `냉난방기 ${f.acCount}대까지 갖춰 ` : ''}초기 투자금을 아끼기 좋은 구조입니다.`;
            }
            return stripAiTone(`${s1} ${s2}`);
        }

        // 3) 임대 — 현장 답사 스토리형
        if (style === 'story') {
            let s1 = '';
            if (f.multiUnitsSpoken) {
                s1 = `${f.geoAnchor} ${f.floorShort || '해당층'}에서 ${f.multiUnitsSpoken} 한 번에 쓰는 드문 구성입니다.`;
            } else if (f.hasNewSash && f.hasAutoDoor) {
                s1 = `${f.geoAnchor} 코너에 서면 새로 단 유리샤시와 자동문부터 깔끔하게 눈에 들어옵니다.`;
            } else if (f.isWhole && f.floorBreakdown.length >= 2) {
                s1 = `${f.geoAnchor}에서 ${josa(floorText, '을/를')} 건물 통째로 쓰는 단독 ${f.spaceNoun}입니다.`;
            } else if (f.isAllRemodeled) {
                s1 = `${f.geoAnchor.endsWith('인근') ? f.geoAnchor : `${f.geoAnchor} 바로 인근`}, 문을 열자마자 새로 마친 인테리어가 정돈돼 보이는 공간입니다.`;
            } else {
                s1 = `${f.geoAnchor}에서 ${areaStr} 실속 면적을 쓰는 ${f.isNoPremium ? '무권리 ' : ''}${f.spaceNoun}입니다.`;
            }

            let s2 = '';
            if (f.restrictionNote) {
                s2 = `${f.restrictionNote}된다는 점만 참고하시면 카페·일반 식당·전시 매장으로 그림이 잘 나옵니다.`;
            } else if (f.acCount > 0 && f.hasElevator) {
                s2 = `냉난방기 ${f.acCount}대와 엘리베이터${f.actualParkNum > 0 ? `, 현황 ${f.actualParkNum}대 주차` : ''}까지 갖춰 현장 손볼 곳이 적습니다.`;
            } else if (f.selfParkNum > 0 && f.fixedParkNum > 0) {
                s2 = `고정주차 ${f.fixedParkNum}대와 엘리베이터 ${f.elevCount || ''}대가 받쳐 주어 방문객 많은 대형 업종에 잘 맞습니다.`;
            } else if (f.hasInteriorDone && f.hasDemolitionFlex) {
                s2 = `기존 인테리어를 살릴지 철거할지 업종에 맞춰 고를 수 있고, ${park.title} 여건도 든든합니다.`;
            } else if (f.hasTerrace) {
                s2 = `복층 동선에 화장실 ${f.bathNum || 2}개와 옥상 테라스까지 붙어 공간 활용 폭이 넓습니다.`;
            } else if (f.partitionCount > 0) {
                s2 = `칸막이 공간 ${f.partitionCount}개가 이미 나눠져 있어 팀별 동선을 바로 잡기 편합니다.`;
            } else {
                s2 = `${park.title} 여건과 ${f.isNoPremium ? '무권리 ' : ''}실속 조건이 맞물려 직접 보고 결정하실 만합니다.`;
            }
            return stripAiTone(`${s1} ${s2}`);
        }

        // 4) 임대 — 담백한 칼럼형 (기본 추천)
        let c1 = '';
        if (f.multiUnitsText) {
            c1 = `${f.geoAnchor} ${f.floorShort || ''} ${f.multiUnitsText}, 전용 ${areaStr} 무권리 공간입니다.`;
        } else if (f.isWhole && f.floorBreakdown.length >= 2) {
            c1 = `${f.geoAnchor}에서 ${josa(floorText, '을/를')} 단독으로 쓰는 ${f.isNoPremium ? '무권리 ' : ''}통건물입니다.`;
        } else if (f.hasNewSash && f.hasAutoDoor) {
            c1 = `${f.geoAnchor} 코너에 유리샤시와 자동문까지 새로 넣은 ${f.isNoPremium ? '무권리 ' : ''}자리입니다.`;
        } else if (f.rentPerPyeong > 0 && f.rentPerPyeong <= 4.5) {
            c1 = `${f.geoAnchor} ${areaStr}에 ${fmtPerPyeong(f.rentPerPyeong, false)} 수준${f.isZeroMaint ? ', 공용관리비도 없는' : '의'} ${f.spaceNoun}입니다.`;
        } else {
            c1 = `${f.geoAnchor} ${areaStr} ${f.isNoPremium ? '무권리 ' : ''}${condParts.length ? `${josa(f.spaceNoun, '으로/로')} ${trimClean(condParts[0], 34)}` : f.spaceNoun}입니다.`;
        }

        let c2 = '';
        if (f.restrictionNote) {
            c2 = `${f.hasBackParking ? '건물 뒤편 주차장을 이용할 수 있고, ' : ''}${f.restrictionNote}됩니다.`;
        } else if (f.acCount > 0 && f.hasElevator) {
            c2 = `냉난방기 ${f.acCount}대와 엘리베이터${f.actualParkNum > 0 ? `, 현황 ${f.actualParkNum}대 주차` : ''}까지 갖춰 초기 준비 부담이 적습니다.`;
        } else if (f.selfParkNum > 0 && f.fixedParkNum > 0) {
            c2 = `고정주차 ${f.fixedParkNum}대와 자주식 ${f.selfParkNum}대 주차장 덕분에 대형 의원·기관 입점으로 손색없습니다.`;
        } else if (f.hasDedicatedLot) {
            c2 = `${f.floorBreakdown.length >= 2 ? '층마다 쓰임이 자연스럽게 나뉘고 ' : ''}부설주차장까지 갖춰 사옥·쇼룸으로 검토하기 좋습니다.`;
        } else if (f.hasInteriorDone && f.hasDemolitionFlex) {
            c2 = '기존 인테리어 활용과 철거 협의가 모두 열려 있고 주변 주차 여건도 여유롭습니다.';
        } else if (f.hasTerrace) {
            c2 = `최신 인테리어에 화장실 ${f.bathNum || 2}개와 옥상 테라스까지 갖춰 활용도가 높습니다.`;
        } else if (f.partitionCount > 0) {
            c2 = `칸막이 ${f.partitionCount}개가 깔끔하게 구획돼 있어 공사 기간을 줄이고 바로 업무를 시작하기 좋습니다.`;
        } else if (f.isNoPremium && f.isZeroMaint) {
            c2 = '권리금과 공용관리비가 모두 없어 실사용 면적 대비 고정비 효율이 뚜렷합니다.';
        } else {
            c2 = `${park.title} 조건과 깔끔한 현장 상태를 직접 비교해 보시길 권합니다.`;
        }
        return stripAiTone(`${c1} ${c2}`);
    }

    function composeEditorialKpis(f, style) {
        if (f.isSale) {
            return [
                {
                    big: f.salePerGrossPy > 0 ? `평당 ${f.salePerGrossPy.toLocaleString('ko-KR')}만` : fmtManwon(f.salePriceMan, true),
                    desc: f.salePerGrossPy > 0 ? `연면적 ${fmtPyeong(f.grossPy || f.pyeong)} 기준 단가` : '건물 전체 매매 조건'
                },
                {
                    big: fmtPyeong(f.grossPy || f.pyeong) || '전 층 근생',
                    desc: f.landPy > 0 ? `대지 약 ${fmtPyeong(f.landPy)} · ${f.floorShort || '통건물'}` : (f.floorShort || '단독 건물 구성')
                },
                {
                    big: f.isEvictedReady ? '명도 완료' : (f.moveInImmediate ? '즉시 입주' : '일정 협의'),
                    desc: f.isAllRemodeled ? '샤시·내부 올리모델링 완료' : (f.alsoRentText ? '매매·통임대 병행 협의 가능' : '사옥 실입주 · 임대 수익 겸용')
                }
            ];
        }

        const kpi1 = (f.rentPerPyeong > 0 && (style === 'numbers' || f.rentPerPyeong <= 6.5))
            ? {
                big: `평당 ${Number.isInteger(f.rentPerPyeong) ? f.rentPerPyeong : f.rentPerPyeong.toFixed(1)}만`,
                desc: f.isNoPremium && f.isZeroMaint
                    ? '무권리 · 공용관리비 0원'
                    : (f.isNoPremium ? '권리금·시설비 0원 조건' : `월세 ${fmtManwon(f.rentMan, true)} 기준 단가`)
            }
            : {
                big: f.isNoPremium && f.isZeroMaint ? '0원' : (f.isNoPremium ? '무권리' : (f.isZeroMaint ? '관리비 0원' : fmtManwon(f.rentMan, true))),
                desc: f.isNoPremium && f.isZeroMaint
                    ? '권리금 · 공용관리비 모두 없음'
                    : (f.isNoPremium
                        ? `권리금 0원 · ${f.maintMan > 0 ? `공용관리비 ${fmtManwon(f.maintMan, true)}` : '실속 조건'}`
                        : `공용관리비 ${f.maintMan > 0 ? fmtManwon(f.maintMan, true) : (f.maintRaw || '확인')}`)
            };

        const kpi2 = {
            big: fmtPyeong(f.pyeong) || '실속 면적',
            desc: f.floorBreakdown.length >= 2
                ? buildFloorSummaryShort(f)
                : (f.multiUnitsText ? f.multiUnitsText : `${f.floorShort || '해당층'}${f.usageShort ? ` · ${trimClean(f.usageShort, 16)}` : ''}`)
        };

        const kpi3 = f.fixedParkNum >= 3
            ? { big: `고정 ${f.fixedParkNum}대`, desc: f.selfParkNum > 0 ? `상가 전용 자주식 ${f.selfParkNum}대` : '편리한 전용 주차 혜택' }
            : (f.acCount >= 4
                ? { big: `냉난방 ${f.acCount}대`, desc: f.hasInteriorDone ? '인테리어 · 설비 완비' : '초기 설비 공사비 절감' }
                : (f.partitionCount >= 3
                    ? { big: `룸 ${f.partitionCount}개`, desc: '칸막이 인테리어 완비' }
                    : {
                        big: f.moveInImmediate ? '즉시 입주' : trimClean(f.moveInShort, 10),
                        desc: f.hasNewSash && f.hasAutoDoor
                            ? '유리샤시 · 자동문 신설'
                            : (f.isAllRemodeled ? '최신 인테리어 새로 마감' : (f.isDemolished ? '철거 완료 · 자유 시공' : '현장 확인 후 일정 협의'))
                    }));

        return [kpi1, kpi2, kpi3];
    }

    /**
     * 인스타그램 홍보 캡션 — 작가급 도입부 3줄 + 법정 18~19종 전체 + 정갈한 마무리
     */
    function composeInstagramCaption(rawPost, cardData, styleId) {
        if (!cardData) return '';
        const f = mineListingFacts(rawPost, cardData);
        const style = styleId || cardData._writerStyle || getSavedStyle();
        const no = cardData.listingNo || f.propNo;
        const specLines = (cardData.specs || []).map(sp => `✅ ${sp.key}: ${String(sp.value || '').replace(/\n/g, ' ')}`);

        const hookTitle = `[매물번호 ${no}] ${f.districtShort} ${f.floorShort ? `${f.floorShort} ` : ''}${fmtPyeong(f.pyeong)} ${f.spaceNoun}`;
        const leadQuote = stripAiTone((cardData.s6 && cardData.s6.quote) || composeEditorialQuote(f, style));

        const bulletLines = [];
        const costLine = buildCostMathLine(f, false);
        if (costLine) bulletLines.push(`· 핵심 조건: ${costLine}`);
        if (f.floorBreakdown.length >= 2) bulletLines.push(`· 층별 구성: ${buildFloorSummaryShort(f)}`);
        const park = buildParkingPhrase(f);
        bulletLines.push(`· 주차 여건: ${park.title}`);
        if (f.restrictionNote) bulletLines.push(`· 실무 참고: ${f.restrictionNote}`);

        const office = (cardData.s8 && cardData.s8.legal1) ? cardData.s8.legal1.split('|')[0].trim() : '최가네부동산공인중개사사무소';
        const rep = (cardData.s8 && cardData.s8.repName) || '최이명';
        const phone = (cardData.s8 && cardData.s8.phone) || '010-3548-4000';
        const site = (cardData.s8 && cardData.s8.ch1Val) || 'choi114.com';
        const blogName = (cardData.s8 && cardData.s8.ch3Val) || '최가네부동산로그';
        const legal1 = (cardData.s8 && cardData.s8.legal1) || `${office}  |  대표 ${rep}`;
        const legal2 = (cardData.s8 && cardData.s8.legal2) || '대구광역시 수성구 수성동1가 72-3번지';
        const legal3 = (cardData.s8 && cardData.s8.legal3) || '등록번호 제27260-2024-00085호  |  매수신청대리인 12-25-21';

        const hashDong = f.dongName ? `#${f.dongName.replace(/\s+/g, '')}` : '';
        const hashBase = f.isSale
            ? `#대구건물매매 #대구상가매매 #대구꼬마빌딩`
            : `#대구상가임대 #대구사무실임대 ${f.isWhole ? '#대구통건물임대' : '#대구무권리상가'}`;

        return [
            hookTitle,
            '',
            leadQuote,
            '',
            ...bulletLines,
            '',
            ...specLines,
            '',
            `${(cardData.s5 && cardData.s5.recLabel) || '추천 업종'}: ${(cardData.s5 && cardData.s5.recBiz) || f.recBizRaw || '현장 상담 시 안내'}`,
            '',
            `현장 안내 · 조건 문의`,
            `${office} 대표소장 ${rep}`,
            `${phone} / 053-746-7114`,
            `지도로 보는 실매물: ${site} (매물번호 ${no} 검색)`,
            `네이버 블로그: ${blogName}`,
            '',
            `[개업공인중개사 정보]`,
            `${legal1} | ${legal2}`,
            `${legal3}`,
            '',
            `${hashBase} ${hashDong} #최가네부동산 #${blogName} #choi114 #매물번호${no}`.replace(/\s{2,}/g, ' ').trim()
        ].join('\n');
    }

    function composeBlogTitle(rawPost, cardData) {
        if (!cardData) return '';
        const f = mineListingFacts(rawPost, cardData);
        const no = cardData.listingNo || f.propNo;
        const bits = [f.districtShort];
        if (f.stationName) bits.push(f.stationName);
        else if (f.landmarkName) bits.push(f.landmarkName);
        if (f.pyeong > 0) bits.push(`약 ${fmtPyeong(f.pyeong)}`);
        if (f.isSale && f.salePriceMan > 0) bits.push(`매매 ${fmtManwon(f.salePriceMan, true)}`);
        else if (!f.isSale && f.rentMan > 0) bits.push(`월세 ${fmtManwon(f.rentMan, true)}`);
        if (f.isNoPremium) bits.push('무권리');
        bits.push(f.spaceNoun);
        return stripAiTone(`[매물번호 ${no}] ${bits.filter(Boolean).join(' ')} — 최가네부동산로그`);
    }

    // =========================================================================
    // 5. 릴스(9:16) 정교한 자막 + 구어체 나레이션 대본 생성 (composeReelsScenes)
    // =========================================================================
    function composeReelsScenes(rawPost, meta, styleId, statutoryLines) {
        const style = WRITER_STYLES.some(s => s.id === styleId) ? styleId : getSavedStyle();
        const f = mineListingFacts(rawPost, meta);
        const park = buildParkingPhrase(f);
        const propNo = f.propNo || (meta && meta.propNo) || '';
        const areaStr = f.pyeong > 0 ? `전용 ${fmtPyeong(f.pyeong)} (${f.sqm}㎡)` : '실속 공간';
        const shortArea = f.pyeong > 0 ? fmtPyeong(f.pyeong) : '실속 평수';

        // ---------- 씬 1: 첫 3초 훅 (구체 숫자 / 현장 포인트로 자연스럽게 열기) ----------
        let sc1Badge = f.isSale ? `대구 매매 실매물 · NO.${propNo}` : `${f.guName} 실매물 · NO.${propNo}`;
        let sc1Head = '';
        let sc1Sub = '';
        let sc1Script = '';

        if (f.isSale) {
            const pShort = fmtManwon(f.salePriceMan, true);
            const pLong = fmtManwon(f.salePriceMan, false);
            sc1Head = f.isEvictedReady && f.isAllRemodeled
                ? `${f.stationName || f.dongName} ${f.spaceNoun}\n명도·리모델링 완료`
                : `${f.geoAnchor}\n${shortArea} ${f.spaceNoun} 매매`;
            sc1Sub = [
                pShort ? `매매가 ${pShort}` : '매매가 협의',
                f.grossPy > 0 ? `연면적 ${fmtPyeong(f.grossPy)}` : shortArea,
                f.salePerGrossPy > 0 ? `평당 ${f.salePerGrossPy.toLocaleString('ko-KR')}만` : (f.isAllCommercial ? '전 층 근생' : '단독 매매')
            ].filter(Boolean).join(' / ');

            if (style === 'numbers') {
                sc1Script = `${f.geoAnchor} ${f.spaceNoun} 매매입니다. 연면적 ${shortArea}, 매매가 ${pLong}${f.salePerGrossPy > 0 ? `으로 ${fmtPerPyeong(f.salePerGrossPy, true)} 선` : ''}입니다.`;
            } else if (style === 'story') {
                sc1Script = `${f.geoAnchor}에 나온 ${f.spaceNoun}입니다. ${f.isEvictedReady ? '명도가 이미 끝나 있어 계약 후 바로 사옥이나 임대로 움직일 수 있습니다.' : `${f.floorShort || '전 층'} 볼륨감이 또렷한 자리예요.`}`;
            } else {
                sc1Script = `${f.geoAnchor} ${f.spaceNoun} 매매, 매물번호 ${propNo}번입니다. ${f.isEvictedReady && f.isAllRemodeled ? '명도와 내부 리모델링까지 마친 상태라 바로 검토해 보실 만합니다.' : `연면적 ${shortArea}에 ${pLong} 조건입니다.`}`;
            }
        } else {
            const depShort = fmtManwon(f.depositMan, true);
            const rentShort = fmtManwon(f.rentMan, true);
            const rentLong = fmtManwon(f.rentMan, false);

            if (style === 'numbers' && f.rentPerPyeong > 0) {
                sc1Head = `${f.stationName || f.dongName} ${shortArea}\n월 ${rentShort} · 평당 ${Number.isInteger(f.rentPerPyeong) ? f.rentPerPyeong : f.rentPerPyeong.toFixed(1)}만`;
            } else if (f.isWhole) {
                sc1Head = `${f.stationName || f.dongName} ${f.floorShort || '전 층'} 통건물\n${shortArea} 단독 사용`;
            } else if (f.hasNewSash && f.hasAutoDoor) {
                sc1Head = `${f.dongName} 대로변 코너\n유리샤시 신설 · 무권리`;
            } else if (f.multiUnitsText) {
                sc1Head = `${f.stationName || f.dongName} ${f.buildingName || '대로변'}\n전용 ${shortArea} 대형 호실`;
            } else if (f.rentPerPyeong > 0 && f.rentPerPyeong <= 4.0) {
                sc1Head = `${f.stationName || f.dongName} ${shortArea}\n월 ${rentShort} · 평당 ${f.rentPerPyeong.toFixed(1)}만`;
            } else {
                sc1Head = `${f.districtShort}\n${shortArea} ${f.isNoPremium ? '무권리 ' : ''}${f.spaceNoun}`;
            }

            sc1Sub = [
                depShort ? `보증금 ${depShort}` : '',
                rentShort ? `월세 ${rentShort}${f.rentHasVat ? '(VAT별도)' : ''}` : '',
                f.isZeroMaint ? '관리비 0원' : (f.maintMan > 0 ? `관리비 ${fmtManwon(f.maintMan, true)}` : (f.isNoPremium ? '무권리' : ''))
            ].filter(Boolean).join(' / ') || '임대 조건 현장 협의';

            if (style === 'numbers') {
                sc1Script = f.rentPerPyeong > 0
                    ? `${f.geoAnchor} ${shortArea} ${f.spaceNoun}, 월세 ${rentLong}에 ${fmtPerPyeong(f.rentPerPyeong, true)} 꼴입니다.${f.isZeroMaint ? ' 공용관리비도 따로 없고요.' : ''}`
                    : `${f.geoAnchor} ${shortArea} ${f.spaceNoun}입니다. 보증금 ${fmtManwon(f.depositMan, false)}에 월 ${rentLong} 조건부터 보시죠.`;
            } else if (style === 'story') {
                sc1Script = f.hasNewSash && f.hasAutoDoor
                    ? `${f.geoAnchor} 코너에 서면 새로 단 유리샤시와 자동문부터 눈에 들어옵니다. 매물번호 ${propNo}번 자리예요.`
                    : (f.isWhole
                        ? `${f.geoAnchor}에서 ${josa(f.floorShort || '건물 전체', '을/를')} 단독으로 쓰는 통건물입니다. 매물번호 ${propNo}번, 현장부터 보시죠.`
                        : `${f.geoAnchor}에서 ${shortArea} ${josa(f.spaceNoun, '을/를')} 보고 계신다면, 매물번호 ${propNo}번 조건을 한번 비교해 보세요.`);
            } else {
                if (f.rentPerPyeong > 0 && f.rentPerPyeong <= 4.0) {
                    sc1Script = `${f.geoAnchor} ${shortArea} ${f.spaceNoun}인데 월세가 ${rentLong}, ${fmtPerPyeong(f.rentPerPyeong, true)} 수준입니다.${f.isZeroMaint ? ' 공용관리비도 따로 없어요.' : ''}`;
                } else if (f.isWhole) {
                    sc1Script = `${f.geoAnchor} ${f.floorShort || '전 층'} 통건물입니다. ${f.floorBreakdown.length >= 2 ? josa(buildFloorSummaryShort(f), '으로/로') : `약 ${shortArea} 규모로`} 건물 하나를 단독으로 쓰는 자리예요.`;
                } else if (f.hasNewSash && f.hasAutoDoor) {
                    sc1Script = `${f.geoAnchor} 대로변 코너 자리입니다. 유리샤시와 자동문을 새로 넣어 외관부터 정돈돼 있어요.`;
                } else {
                    sc1Script = `${f.geoAnchor} ${shortArea} ${f.isNoPremium ? '무권리 ' : ''}${f.spaceNoun}입니다. 매물번호 ${propNo}번, 핵심 조건만 짚어 드릴게요.`;
                }
            }
        }

        // ---------- 씬 2: 내부 컨디션 · 층별 구조 · 설비 팩트 ----------
        let sc2Badge = '공간 · 시설 체크 ①';
        let sc2Head = '';
        let sc2Sub = '';
        let sc2Script = '';

        if (f.isEvictedReady && f.isAllRemodeled) {
            sc2Badge = '내부 정비 · 명도 ①';
            sc2Head = f.hasNewSash ? '샤시 전면 교체 완료\n내부 올리모델링 건물' : '명도 · 리모델링 완료\n손볼 곳 줄인 통건물';
            sc2Sub = [
                f.floorBreakdown.length >= 2 ? buildFloorSummaryShort(f) : f.floorShort,
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.isAllCommercial ? '전 층 근린생활시설' : f.usageShort
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = f.hasNewSash
                ? `내부 샤시를 전부 교체하고 인테리어까지 새로 마쳤습니다. ${f.isAllCommercial ? '전 층 근린생활시설이라 주택 수 부담 없이 사옥이나 임대로 바로 쓰기 좋습니다.' : '추가 공사 부담이 적다는 게 가장 큰 장점입니다.'}`
                : `명도와 내부 정비가 이미 끝나 있어, 매입 직후 바로 사옥으로 쓰거나 임대를 맞추기 수월합니다.`;
        } else if (f.hasNewSash && f.hasAutoDoor) {
            sc2Badge = '외관 · 업종 안내 ①';
            sc2Head = '유리샤시 · 자동문 신설\n외관 공사비 덜어낸 자리';
            sc2Sub = f.restrictionNote
                ? '일반음식점·카페 가능 · 해산물·횟집 제한'
                : `${f.bathNum > 0 ? `화장실 ${f.bathNum}개 · ` : ''}코너 전면 노출 우수`;
            sc2Script = f.restrictionNote
                ? `유리샤시와 자동문이 새로 들어가 있어 외관 공사 부담이 적습니다. 일반 음식점과 카페는 가능하지만, 해산물과 횟집 업종은 제한된다는 점은 미리 참고하셔야 합니다.`
                : `전면 유리샤시와 자동문이 새로 설치돼 있어 외관 공사비를 줄이고 바로 매장 분위기를 잡기 좋습니다.`;
        } else if (f.floorBreakdown.length >= 2 && f.acCount > 0) {
            sc2Badge = '층별 구조 · 설비 ①';
            sc2Head = `${buildFloorSummaryShort(f)}\n냉난방기 ${f.acCount}대 · 승강기`;
            sc2Sub = [
                f.hotelBath ? `호텔식 화장실 ${f.bathNum || 2}개` : (f.bathNum > 0 ? `화장실 ${f.bathNum}개` : ''),
                f.hasElevator ? '엘리베이터 운행' : '',
                f.isHighway ? '고속도로에서도 노출' : '인테리어 완비'
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = `${buildFloorSummaryShort(f)}에 층마다 냉난방기가 ${f.acPerFloor ? `${f.acPerFloor}대씩 총 ` : ''}${f.acCount}대 이미 달려 있습니다. ${f.hotelBath ? '호텔식 화장실과 ' : ''}${f.hasElevator ? '엘리베이터까지 갖춰져 있어 바로 써도 손볼 곳이 적습니다.' : '설비 투자 부담을 크게 덜 수 있습니다.'}`;
        } else if (f.multiUnitsText) {
            sc2Badge = '호실 구성 · 신축 ①';
            sc2Head = `${f.multiUnitsText}\n${f.approvalYear >= 2024 ? `${f.approvalYear}년 신축 첫 입주` : '메인 대로변 전면 노출'}`;
            sc2Sub = [
                f.elevCount > 0 ? `엘리베이터 ${f.elevCount}대` : '',
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                '무권리 공실'
            ].filter(Boolean).join(' · ');
            sc2Script = `${f.buildingName || '대로변 건물'} ${f.floorShort || ''}에서 ${f.multiUnitsSpoken} 쓰는 구조입니다. ${f.elevCount >= 4 ? `엘리베이터 ${f.elevCount}대에 ` : ''}대로변 전면 노출이 또렷해 대형 의원이나 본부 자리로 보기 좋습니다.`;
        } else if (f.floorBreakdown.length >= 2) {
            const spokenFloors = f.floorBreakdown.slice(0, 3).map(x => `${x.floor} ${Math.round(x.py)}평`).join(', ');
            sc2Badge = '층별 면적 · 내부 ①';
            sc2Head = `${buildFloorSummaryShort(f)}\n${f.hasInteriorDone && f.hasDemolitionFlex ? '인테리어 완비 · 철거 협의' : (f.hasInteriorDone ? '인테리어 완비 · 즉시 활용' : '층별 독립 동선 설계')}`;
            sc2Sub = [
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.hasElevator ? '엘리베이터' : (f.isDuplex ? '1~2층 복층' : '단독 출입'),
                f.hasDemolitionFlex ? '원상·철거 협의' : f.moveInShort
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = f.hasInteriorDone && f.hasDemolitionFlex
                ? `${josa(spokenFloors, '으로/로')} 나뉘는 구조입니다. 기존 인테리어를 살려 바로 써도 되고, 업종에 맞춰 철거하는 것도 협의할 수 있습니다.`
                : `${spokenFloors} 구조라 층마다 쇼룸과 사무실, 상담 공간으로 역할을 나누기 편합니다.${f.bathNum >= 2 ? ` 화장실도 ${f.bathNum}개 갖춰져 있어요.` : ''}`;
        } else if (f.partitionCount > 0) {
            sc2Badge = '인테리어 · 룸 구성 ①';
            sc2Head = `칸막이 공간 ${f.partitionCount}개 완비\n공사비 덜어내는 오피스`;
            sc2Sub = [
                f.hasElevator ? '엘리베이터 운행' : '',
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.usageShort || '근린생활시설'
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = `내부에 칸막이 공간 ${f.partitionCount}개가 이미 깔끔하게 나눠져 있습니다. 인테리어 공사 기간과 비용을 줄이고 바로 업무를 시작하기 좋은 컨디션이에요.`;
        } else if (f.isAllRemodeled || f.hasTerrace) {
            sc2Badge = '내부 마감 · 구조 ①';
            sc2Head = f.hasTerrace
                ? `최신 인테리어 · 복층\n화장실 ${f.bathNum || 3}개 · 옥상 테라스`
                : `최신 인테리어 새로 마감\n${f.hasExposedCeiling ? '노출천장 · ' : ''}${f.bathInside ? '내부 화장실' : '깔끔한 컨디션'}`;
            sc2Sub = [
                f.hasExposedCeiling ? '노출천장 마감' : '',
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.hasTerrace ? '옥상 테라스 포함' : (f.isNoPremium ? '무권리 조건' : '')
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = f.hasTerrace
                ? `최신 인테리어를 새로 마친 복층 구조에 화장실 ${f.bathNum || 3}개와 옥상 테라스까지 붙어 있습니다. 층을 나눠 쓰거나 스튜디오·사무실로 꾸미기 좋습니다.`
                : `내부 인테리어를 새로 마감해 둔 상태${f.hasExposedCeiling ? '에 노출천장으로 개방감까지 살렸습니다' : '입니다'}. 집기만 들여놓으면 바로 문을 열 수 있을 정도예요.`;
        } else if (f.hasInteriorDone) {
            sc2Badge = '인테리어 · 설비 ①';
            sc2Head = `인테리어 완비 · ${shortArea}\n${f.elevCount >= 3 ? `엘리베이터 ${f.elevCount}대 대형 빌딩` : '초기 공사 부담 덜어낸 자리'}`;
            sc2Sub = [
                f.elevCount > 1 ? `엘리베이터 ${f.elevCount}대` : (f.hasElevator ? '엘리베이터 운행' : ''),
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.usageShort || '근린생활시설'
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = `${f.floorShort || '해당층'} ${shortArea}에 내부 인테리어가 갖춰져 있어 입주 준비 기간을 크게 줄일 수 있습니다.${f.elevCount >= 3 ? ` 엘리베이터도 ${f.elevCount}대 운행돼 출퇴근 동선이 쾌적합니다.` : ''}`;
        } else {
            sc2Badge = '현장 컨디션 체크 ①';
            sc2Head = f.isDemolished ? '철거 완료 깨끗한 공실\n업종 맞춤 자유 설계' : `${f.floorShort || '해당층'} ${shortArea}\n${f.isCorner ? '코너 전면 노출 공간' : '현장 확인 완료 공간'}`;
            sc2Sub = [
                f.hasElevator ? (f.elevActual ? '현황 엘리베이터 운행' : (f.elevCount > 1 ? `엘리베이터 ${f.elevCount}대` : '엘리베이터 운행')) : '',
                f.bathNum > 0 ? `화장실 ${f.bathNum}개` : '',
                f.usageShort || '근린생활시설'
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc2Script = f.isDemolished
                ? `내부 철거가 끝나 있어 별도 철거비 없이 원하시는 도면대로 바로 시공할 수 있습니다. 건축물 용도는 ${f.usageShort || '근린생활시설'}입니다.`
                : `${f.floorShort || '해당층'} 약 ${shortArea}${f.sqm > 0 ? `(${f.sqm}㎡)` : ''} 규모${f.elevActual ? '에 현황 엘리베이터가 운행 중' : (f.hasElevator ? '에 엘리베이터가 운행 중' : '')}입니다. 건축물 용도는 ${f.usageShort || '근린생활시설'}입니다.`;
        }

        // ---------- 씬 3: 고정비 숫자 계산 · 주차 · 입지 실무 ----------
        let sc3Badge = f.isSale ? '활용 · 입지 체크 ②' : '고정비 · 주차 체크 ②';
        let sc3Head = '';
        let sc3Sub = '';
        let sc3Script = '';

        if (f.isSale) {
            sc3Head = f.alsoRentText
                ? `매매 · 통임대 모두 협의\n${park.title}`
                : `${park.title}\n${f.stationTag || `${f.dongName} 핵심 입지`}`;
            sc3Sub = [
                f.salePerGrossPy > 0 ? `연면적 평당 ${f.salePerGrossPy.toLocaleString('ko-KR')}만` : '',
                f.landPy > 0 ? `대지 ${fmtPyeong(f.landPy)}` : '',
                f.moveInShort
            ].filter(Boolean).slice(0, 3).join(' · ');
            sc3Script = `${park.spoken} ${f.alsoRentText ? `참고로 매매뿐 아니라 통임대 조건도 함께 열려 있습니다.` : `사옥 실사용과 임대 수익 구조를 현장에서 함께 비교해 드리겠습니다.`}`;
        } else {
            const maintClean = stripParens(f.maintRaw).replace(/\s*부가세\s*별도/gi, '').trim();
            const premClean = stripParens(f.premRaw);
            sc3Head = `${park.title}\n${f.isNoPremium && f.isZeroMaint ? '무권리 · 공용관리비 0원' : (f.maintMan > 0 ? `월 고정비 약 ${fmtManwon(f.totalMonthlyMan, true)}` : (f.isNoPremium ? '권리금 · 시설비 0원' : f.moveInShort))}`;
            sc3Sub = [
                f.isZeroMaint ? '공용관리비 없음' : (maintClean ? `공용관리비 ${trimClean(maintClean, 14)}` : '관리비 확인'),
                f.isNoPremium ? '무권리' : (premClean ? `권리금 ${trimClean(premClean, 12)}` : '권리금 협의'),
                f.moveInImmediate ? '즉시 입주' : trimClean(f.moveInShort, 12)
            ].filter(Boolean).join(' · ');
            sc3Script = `${buildCostMathLine(f, true)} ${park.spoken}`;
        }

        // ---------- 씬 4: 차분하고 신뢰감 있는 CTA ----------
        const sc4Badge = '실사진 · 위치 지도 안내';
        const sc4Head = `댓글에 "${propNo}" 남겨주세요`;
        const sc4Sub = '내부 실사진과 정확한 위치 지도 링크를 DM으로 보내드립니다';
        const sc4Script = `내부 실사진과 정확한 위치가 궁금하시면 댓글에 ${propNo} 남겨주세요. 확인하시는 대로 지도 링크와 상세 자료를 보내드리겠습니다.`;

        // ---------- 씬 5: 법정 필수 씬 (18~19종 100% 원형 보존) ----------
        const legalSubtext = Array.isArray(statutoryLines) && statutoryLines.length
            ? statutoryLines.join('\n')
            : [
                `✅ 위치 : ${f.locationFull}`,
                `✅ 면적 : ${areaStr}`,
                `✅ 방향 : ${f.directionRaw || '현장 확인 (건물 1층 주출입구 기준)'}`,
                `✅ 용도 : ${f.usageRaw || '근린생활시설'} | 사용승인일 : ${f.approvalRaw || '대장확인'}`
            ].join('\n');

        return [
            {
                id: 'sc1',
                type: 'photo',
                photoIdx: 0,
                duration: 3.8,
                badge: stripAiTone(sc1Badge),
                eyebrow: '',
                headline: stripAiTone(sc1Head),
                subtext: stripAiTone(sc1Sub),
                script: stripAiTone(sc1Script)
            },
            {
                id: 'sc2',
                type: 'photo',
                photoIdx: 1,
                duration: 4.2,
                badge: stripAiTone(sc2Badge),
                eyebrow: '',
                headline: stripAiTone(sc2Head),
                subtext: stripAiTone(sc2Sub),
                script: stripAiTone(sc2Script)
            },
            {
                id: 'sc3',
                type: 'photo',
                photoIdx: 2,
                duration: 4.2,
                badge: stripAiTone(sc3Badge),
                eyebrow: '',
                headline: stripAiTone(sc3Head),
                subtext: stripAiTone(sc3Sub),
                script: stripAiTone(sc3Script)
            },
            {
                id: 'sc4',
                type: 'photo',
                photoIdx: 3,
                duration: 3.6,
                badge: sc4Badge,
                eyebrow: '',
                headline: sc4Head,
                subtext: sc4Sub,
                script: sc4Script
            },
            {
                id: 'sc5',
                type: 'legal',
                photoIdx: -1,
                duration: 4.2,
                badge: `매물번호 ${propNo} 상세 정보`,
                eyebrow: '',
                headline: '최가네부동산공인중개사사무소',
                subtext: legalSubtext,
                script: '최가네부동산공인중개사사무소 대표소장 최이명, 상담 문의 010-3548-4000입니다.'
            }
        ];
    }

    // =========================================================================
    // 6. 선택형 1클릭 Gemini 작가 정교 다듬기 (Graceful Local Fallback)
    // =========================================================================
    async function polishWithAi({ mode, style, rawPost, currentDraft }) {
        const chosenStyle = WRITER_STYLES.some(s => s.id === style) ? style : getSavedStyle();
        const facts = mineListingFacts(rawPost, currentDraft);
        const pw = (typeof window !== 'undefined' && typeof window.getStoredAdminPassword === 'function')
            ? window.getStoredAdminPassword()
            : '';

        if (!pw) {
            return { ok: false, mode: 'local-fallback', reason: '관리자 세션 인증 필요', facts };
        }

        const compactFacts = {
            propNo: facts.propNo,
            locationFull: facts.locationFull,
            districtShort: facts.districtShort,
            geoAnchor: facts.geoAnchor,
            isSale: facts.isSale,
            isWhole: facts.isWhole,
            spaceNoun: facts.spaceNoun,
            pyeong: facts.pyeong,
            sqm: facts.sqm,
            floorShort: facts.floorShort,
            floorBreakdown: facts.floorBreakdown.map(fl => `${fl.floor} 약 ${fl.py}평${fl.use ? `(${fl.use})` : ''}${fl.bath ? ` ${fl.bath}` : ''}`),
            deposit: fmtManwon(facts.depositMan, false),
            rent: fmtManwon(facts.rentMan, false),
            maint: facts.maintRaw || '',
            salePrice: fmtManwon(facts.salePriceMan, false),
            rentPerPyeong: facts.rentPerPyeong > 0 ? fmtPerPyeong(facts.rentPerPyeong, false) : '',
            salePerGrossPy: facts.salePerGrossPy > 0 ? fmtPerPyeong(facts.salePerGrossPy, false) : '',
            totalMonthly: facts.totalMonthlyMan > 0 ? fmtManwon(facts.totalMonthlyMan, false) : '',
            premium: facts.premRaw || '',
            parking: facts.parkingRaw || '',
            parkingSummary: buildParkingPhrase(facts).desc,
            elevator: facts.elevatorRaw || '',
            bath: facts.bathRaw || '',
            usage: facts.usageShort || '',
            approvalDate: facts.approvalRaw || '',
            moveIn: facts.moveInRaw || '',
            restrictionNote: facts.restrictionNote || '',
            alsoRentText: facts.alsoRentText || '',
            rawHighlights: facts.featLines.slice(0, 8)
        };

        try {
            const resp = await fetch('/api/config?action=editorial-copy', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Admin-Password': pw
                },
                body: JSON.stringify({
                    action: 'editorial-copy',
                    password: pw,
                    mode,
                    style: chosenStyle,
                    facts: compactFacts,
                    currentDraft
                })
            });
            if (!resp.ok) {
                return { ok: false, mode: 'local-fallback', reason: `HTTP ${resp.status}`, facts };
            }
            const json = await resp.json();
            if (json && json.ok && json.mode === 'gemini' && json.data) {
                return {
                    ok: true,
                    mode: 'gemini',
                    modelLabel: json.modelLabel || json.model || 'Gemini',
                    data: sanitizeAiDraftOutput(mode, json.data),
                    facts
                };
            }
            return {
                ok: false,
                mode: 'local-fallback',
                reason: (json && (json.fallbackReason || json.error)) || 'AI 응답 지연',
                facts
            };
        } catch (err) {
            return { ok: false, mode: 'local-fallback', reason: err && err.message ? err.message : '네트워크 오류', facts };
        }
    }

    function sanitizeAiDraftOutput(mode, raw) {
        if (!raw || typeof raw !== 'object') return raw;
        if (mode === 'reels' && Array.isArray(raw.scenes)) {
            return {
                scenes: raw.scenes.slice(0, 4).map(sc => ({
                    badge: stripAiTone(sc && sc.badge ? String(sc.badge) : ''),
                    headline: stripAiTone(sc && sc.headline ? String(sc.headline) : ''),
                    subtext: stripAiTone(sc && sc.subtext ? String(sc.subtext) : ''),
                    script: stripAiTone(sc && sc.script ? String(sc.script) : '')
                }))
            };
        }
        if (mode === 'cardnews') {
            const cleanObj = {};
            if (raw.s1 && typeof raw.s1 === 'object') {
                cleanObj.s1 = {
                    ribbonLeft: stripAiTone(raw.s1.ribbonLeft || ''),
                    subTags: stripAiTone(raw.s1.subTags || '')
                };
            }
            if (raw.s3 && typeof raw.s3 === 'object') {
                cleanObj.s3 = {
                    titleTop: stripAiTone(raw.s3.titleTop || ''),
                    titleBotNavy: stripAiTone(raw.s3.titleBotNavy || ''),
                    titleBotGold: stripAiTone(raw.s3.titleBotGold || ''),
                    points: Array.isArray(raw.s3.points)
                        ? raw.s3.points.slice(0, 3).map(p => ({
                            title: stripAiTone((p && p.title) || ''),
                            desc: stripAiTone((p && p.desc) || '')
                        }))
                        : []
                };
            }
            if (raw.s4 && typeof raw.s4 === 'object') {
                cleanObj.s4 = {
                    titleTop: stripAiTone(raw.s4.titleTop || ''),
                    titleBot: stripAiTone(raw.s4.titleBot || ''),
                    items: Array.isArray(raw.s4.items)
                        ? raw.s4.items.slice(0, 4).map((it, idx) => ({
                            num: String(idx + 1).padStart(2, '0'),
                            title: stripAiTone((it && it.title) || ''),
                            desc: stripAiTone((it && it.desc) || '')
                        }))
                        : []
                };
            }
            if (raw.s6 && typeof raw.s6 === 'object') {
                cleanObj.s6 = {
                    title1: stripAiTone(raw.s6.title1 || ''),
                    title2: stripAiTone(raw.s6.title2 || ''),
                    title3: stripAiTone(raw.s6.title3 || ''),
                    quote: stripAiTone(raw.s6.quote || '')
                };
            }
            return cleanObj;
        }
        return raw;
    }

    // =========================================================================
    // 7. 공인중개사법 표시·광고 18종 + 개업공인중개사 5요소 정밀 검증기 (카드뉴스·릴스 공통)
    // =========================================================================
    function normLegalKey(k) {
        return String(k || '').replace(/[\s()（）:：✅]/g, '').trim();
    }

    function parseLegalPairsFromText(text) {
        const out = [];
        const lines = String(text || '').split(/\r?\n/);
        for (const rawLine of lines) {
            const line = rawLine.replace(/^✅\s*/, '').trim();
            if (!line) continue;
            // Reels 5번 법정 씬의 "항목1 : 값1  |  항목2 : 값2" 2단 병렬 형식도 정확히 분리
            const segs = line.split(/\s+\|\s+/);
            for (const seg of segs) {
                const m = seg.replace(/^✅\s*/, '').trim().match(/^([^:：]{1,28}?)\s*[:：]\s*(.+)$/);
                if (m) {
                    out.push({ key: m[1].trim(), value: m[2].trim() });
                }
            }
        }
        return out;
    }

    /**
     * 부동산 매물 광고 18종(매매 16종) + 개업공인중개사 5요소 + 금지어 항목별 전수 검증
     * @param {Object} opts
     * @param {Array<{key:string, value:string, rawKey?:string}>} [opts.specs] - 카드뉴스 7p 스펙 배열
     * @param {string} [opts.legalText] - 릴스 5번 법정 씬 텍스트
     * @param {string} [opts.allText] - 전체 슬라이드/씬 문구 (금지어·swipe 검출용)
     * @param {boolean} [opts.isSale] - 매매 여부 (미전달 시 거래형태/매매가로 자동 판별)
     * @param {boolean} [opts.hasLegalScene] - 릴스 법정 씬 존재 여부 (카드뉴스는 true)
     * @param {Object} [opts.broker] - { office, rep, addr, reg, phone }
     */
    function auditStatutory18(opts) {
        const o = opts || {};
        const pairs = [];
        if (Array.isArray(o.specs)) {
            o.specs.forEach(sp => {
                if (!sp) return;
                const k = String(sp.rawKey || sp.key || '').trim();
                const v = String(sp.value || '').trim();
                if (k && v) pairs.push({ key: k, value: v });
            });
        }
        if (o.legalText) {
            parseLegalPairsFromText(o.legalText).forEach(p => pairs.push(p));
        }

        const findByPatterns = (patterns) => {
            for (const p of pairs) {
                const nk = normLegalKey(p.key);
                for (const pat of patterns) {
                    if (pat instanceof RegExp ? pat.test(nk) : nk.includes(normLegalKey(pat))) {
                        return p;
                    }
                }
            }
            return null;
        };

        const tradePair = findByPatterns([/^거래형태$/]);
        const salePair = findByPatterns([/^매매가/, /^매매금액/]);
        const isSale = typeof o.isSale === 'boolean'
            ? o.isSale
            : (Boolean(salePair) || Boolean(tradePair && /매매/.test(tradePair.value)));

        // 면적 항목(전용/공급/계약/연면적/대지/면적) 모두 수집해 ㎡ 병기 여부 확인
        const areaPairs = pairs.filter(p => /^(전용면적|공급면적|계약면적|연면적|대지면적|건축면적|면적)/.test(normLegalKey(p.key)));
        const areaJoined = areaPairs.map(p => p.value).join(' ');
        const areaHasSqm = /㎡|m2|m²/i.test(areaJoined);

        // 항목별 정밀 정의 (임대 18종 / 매매 16종)
        const defs = [
            { id: 'loc', label: '위치(소재지)', pats: [/^위치/, /^소재지/], stubKey: '위치', stubVal: '대구광역시 (지번·동 확인)' },
            {
                id: 'area',
                label: '면적(㎡ 병기)',
                customCheck: () => {
                    if (!areaPairs.length) return { ok: false, value: '', reason: '면적 항목 누락' };
                    if (!areaHasSqm) return { ok: false, value: areaPairs[0].value, reason: '제곱미터(㎡) 병기 누락' };
                    return { ok: true, value: areaPairs[0].value, reason: '' };
                },
                stubKey: '전용면적',
                stubVal: '약 00평 (00.0㎡)'
            }
        ];

        if (isSale) {
            defs.push(
                { id: 'salePrice', label: '매매가', pats: [/^매매가/, /^매매금액/, /^가격/], stubKey: '매매가', stubVal: '매매가 확인 필요' }
            );
        } else {
            defs.push(
                { id: 'deposit', label: '보증금', pats: [/^보증금/, /^가격/], stubKey: '보증금', stubVal: '보증금 확인 필요' },
                { id: 'rent', label: '월세', pats: [/^월세/, /^임대료/, /^가격/], stubKey: '월세', stubVal: '월세 확인 필요 (부가세별도)' }
            );
        }

        defs.push(
            { id: 'commonFee', label: '공용관리비', pats: [/^공용관리비/, /^관리비/], stubKey: '공용관리비', stubVal: '없음 (확인 필요)' },
            {
                id: 'indivFee',
                label: '개별관리비',
                customCheck: () => {
                    const p = findByPatterns([/^개별관리비/]);
                    if (p) return { ok: true, value: p.value, reason: '' };
                    const mgmt = findByPatterns([/^관리비/, /^공용관리비/]);
                    if (mgmt && /개별|모든\s*관리비|전기|수도|실비/.test(mgmt.value)) {
                        return { ok: true, value: mgmt.value, reason: '' };
                    }
                    return { ok: false, value: '', reason: '개별관리비 누락' };
                },
                stubKey: '개별관리비',
                stubVal: '실비정산'
            }
        );

        if (!isSale) {
            defs.push(
                { id: 'premium', label: '권리금(시설비)', pats: [/^권리금/, /^시설비/], stubKey: '권리금(시설비)', stubVal: '무권리 (확인 필요)' }
            );
        }

        defs.push(
            { id: 'rooms', label: '방 수', pats: [/^방수/, /^방갯수/], stubKey: '방 수', stubVal: '해당사항없음' },
            { id: 'baths', label: '욕실 수', pats: [/^욕실수/, /^화장실/], stubKey: '욕실 수', stubVal: '1개 (현장 확인)' },
            { id: 'parking', label: '주차대수', pats: [/^주차/], stubKey: '주차', stubVal: '대장 확인 필요' },
            { id: 'elevator', label: '엘리베이터', pats: [/^엘리베이터/, /^승강기/], stubKey: '엘리베이터', stubVal: '없음 (현장 확인)' },
            { id: 'totalFloor', label: '총 층수', pats: [/^총층/], stubKey: '총 층수', stubVal: '대장 확인 필요' },
            { id: 'targetFloor', label: '해당 층수', pats: [/^해당층/, /^층수/], stubKey: '해당 층수', stubVal: '현장 확인 필요' },
            {
                id: 'direction',
                label: '방향(기준점)',
                customCheck: () => {
                    const p = findByPatterns([/^방향/]);
                    if (!p) return { ok: false, value: '', reason: '방향 항목 누락' };
                    const hasRef = /기준|출입구|거실|창|정문|도로|베란다/.test(p.value);
                    if (!hasRef) return { ok: false, value: p.value, reason: '방향 기준점(예: 건물 1층 주출입구 기준) 누락' };
                    return { ok: true, value: p.value, reason: '' };
                },
                stubKey: '방향',
                stubVal: '남향 (건물 1층 주출입구 기준)'
            },
            { id: 'usage', label: '중개대상물 종류', pats: [/^중개대상물/, /^건축물용도/, /^용도/], stubKey: '중개대상물 종류', stubVal: '근린생활시설 (건축물대장 확인)' },
            { id: 'approval', label: '사용승인일', pats: [/^사용승인/, /^준공일/], stubKey: '사용승인일', stubVal: '건축물대장 확인 필요' },
            { id: 'tradeType', label: '거래형태', pats: [/^거래형태/], stubKey: '거래형태', stubVal: isSale ? '매매계약' : '임대차계약 (월세)' },
            { id: 'moveIn', label: '입주가능일', pats: [/^입주가능일/, /^입주일/], stubKey: '입주가능일', stubVal: '즉시 입주 (협의 가능)' }
        );

        const items = defs.map(def => {
            if (typeof def.customCheck === 'function') {
                const r = def.customCheck();
                return { id: def.id, label: def.label, ok: r.ok, value: r.value, reason: r.reason, stubKey: def.stubKey, stubVal: def.stubVal };
            }
            const found = findByPatterns(def.pats);
            if (!found) {
                return { id: def.id, label: def.label, ok: false, value: '', reason: `${def.label} 누락`, stubKey: def.stubKey, stubVal: def.stubVal };
            }
            return { id: def.id, label: def.label, ok: true, value: found.value, reason: '', stubKey: def.stubKey, stubVal: def.stubVal };
        });

        // 개업공인중개사 법정 5요소 검증
        const b = o.broker || {};
        const brokerItems = [
            { id: 'office', label: '중개사무소 명칭', ok: Boolean(String(b.office || '').trim()) },
            { id: 'rep', label: '대표자 성명', ok: Boolean(String(b.rep || '').trim()) },
            { id: 'addr', label: '사무소 소재지', ok: Boolean(String(b.addr || '').trim()) },
            { id: 'reg', label: '등록번호', ok: Boolean(String(b.reg || '').trim()) },
            { id: 'phone', label: '연락처', ok: Boolean(String(b.phone || '').trim()) }
        ];
        const brokerMissing = brokerItems.filter(x => !x.ok);
        const brokerOk = brokerMissing.length === 0;

        // 전체 문구 금지어·브랜드 가드레일 검증
        const allText = String(o.allText || '');
        const warnings = [];
        if (o.hasLegalScene === false) {
            warnings.push('마지막 법정 필수 씬(18종 상세 정보 + 개업공인중개사 5요소)이 누락되었습니다.');
        }

        const missingItems = items.filter(it => !it.ok);
        if (missingItems.length > 0) {
            warnings.push(`법정 필수 항목 점검 필요 (${missingItems.length}건): ${missingItems.map(m => m.reason || m.label).join(', ')}`);
        }
        if (!brokerOk) {
            warnings.push(`개업공인중개사 5요소 누락: ${brokerMissing.map(m => m.label).join(', ')}`);
        }
        const forbiddenMatch = allText.match(/(무조건\s*대박|100%\s*(?:수익|보장|확정|만족|완벽)|확정\s*수익|최저가\s*보장|원금\s*보장|권리금\s*무조건|투자\s*성공\s*보장|절대\s*손해\s*없)/i);
        if (forbiddenMatch) {
            warnings.push(`과장·허위 우려 표현 감지("${forbiddenMatch[0]}") — 과태료 예방을 위해 문구를 수정해 주세요.`);
        }
        if (/\bswipe\b/i.test(allText)) {
            warnings.push('영어 "swipe" 대신 한글 "밀어서 보기 →"를 사용해 주세요.');
        }
        if (/매물정보\s*18종\s*상세표/.test(allText)) {
            warnings.push('"매물정보 18종 상세표" 대신 "매물번호 XXXX 상세 정보" 표기를 사용해 주세요.');
        }

        const passedCount = items.filter(it => it.ok).length;
        return {
            ok: warnings.length === 0,
            isSale,
            passedCount,
            totalCount: items.length,
            items,
            missingItems,
            brokerItems,
            brokerOk,
            warnings
        };
    }

    function autoAppendSqmIfMissing(val) {
        const s = String(val || '').trim();
        if (!s || /㎡|m2|m²/i.test(s)) return s;
        const m = s.match(/([\d,.]+)\s*평/);
        if (!m) return s;
        const py = parseFloat(m[1].replace(/,/g, ''));
        if (!py || !Number.isFinite(py)) return s;
        const sqm = (py * 3.3058).toFixed(1);
        return s.replace(m[0], `${m[0]} (${sqm}㎡)`);
    }

    function ensureDirectionReference(val) {
        const s = String(val || '').trim();
        if (!s || /기준|출입구|거실|창|정문|도로|베란다/.test(s)) return s;
        return `${s} (건물 1층 주출입구 기준)`;
    }

    function getMissingStatutoryFixes(auditResult) {
        if (!auditResult || !Array.isArray(auditResult.missingItems)) return [];
        return auditResult.missingItems.map(it => ({
            id: it.id,
            key: it.stubKey,
            value: it.stubVal,
            reason: it.reason
        }));
    }

    function getSavedStyle() {
        try {
            const v = localStorage.getItem(STYLE_STORAGE_KEY);
            if (WRITER_STYLES.some(s => s.id === v)) return v;
        } catch (_) {}
        return 'column';
    }

    function setSavedStyle(id) {
        const next = WRITER_STYLES.some(s => s.id === id) ? id : 'column';
        try { localStorage.setItem(STYLE_STORAGE_KEY, next); } catch (_) {}
        return next;
    }

    const api = {
        VERSION: '20261209_v2',
        WRITER_STYLES,
        getSavedStyle,
        setSavedStyle,
        josa,
        stripAiTone,
        parseKoreanMoneyToManwon,
        fmtManwon,
        fmtPerPyeong,
        mineListingFacts,
        composeCardNewsCopy,
        composeInstagramCaption,
        composeBlogTitle,
        composeReelsScenes,
        polishWithAi,
        auditStatutory18,
        autoAppendSqmIfMissing,
        ensureDirectionReference,
        getMissingStatutoryFixes
    };

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
    if (root && typeof root === 'object') {
        root.ChoiCopyWriter = api;
        // 기존 window.humanizeBrokerText도 더 정교한 stripAiTone으로 보강 (호환성 유지)
        const prevHumanize = root.humanizeBrokerText;
        root.humanizeBrokerText = function (text) {
            const base = typeof prevHumanize === 'function' ? prevHumanize(text) : String(text || '');
            return stripAiTone(base);
        };
    }
})(typeof window !== 'undefined' ? window : globalThis);
