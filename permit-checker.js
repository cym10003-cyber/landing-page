// =========================================================================
// 🏛️ 최가네부동산 업종별 개설 · 등록 · 인허가 팩트체커 (중개사고 예방 엔진)
//    100% 클라이언트 0원 즉시 작동 (API 키·외부 과금 없음 + data/permit-law-rules.json 자동 동기화)
//    근거 법령 · 대구광역시/교육청 조례 · 대구 9개 구·군 담배소매인 규칙 (총 28종 자동감시):
//      - 「건축법」 제19조·제79조 / 「건축법 시행령」 제14조·제34조·별표 1
//      - 「국토의 계획 및 이용에 관한 법률 시행령」 별표 2~20
//      - 「대구광역시 건축 조례」 제30·32·36·37·38·40·42·43조·별표 3 (2026.11.12 시행)
//      - 「대구광역시 도시계획 조례」 제31조~제49조 (2026.05.11 시행)
//      - 「대구광역시 학원의 설립·운영 및 과외교습에 관한 조례」 제2·4·5·8조·별표 1 (2024.10.30 시행)
//      - 「대구광역시 하수도 사용 조례」 제17조 (2026.06.25 시행)
//      - 「대구광역시 주차장 설치 및 관리 조례」 제15·16조 (2025.12.10 시행)
//      - 「담배사업법」 제16조 · 시행규칙 제7조의3 (2026.04.01 시행) · 대구 9개 구·군 담배소매인 지정기준 규칙
//      - 「학원의 설립·운영 및 과외교습에 관한 법률」 제5조(2023.4.18 개정)·제6조·제14조
//      - 「교육환경 보호에 관한 법률」 제8조·제9조 (절대 50m / 상대 200m)
//      - 「장애인등편의법」 제9조·시행령 제5조 ③ 단서·별표 1 비고·부칙 제32607호(2022.5.1 시행)
//      - 「하수도법」 제61조·시행령 제35조 / 「의료법」 제33조 / 「약사법」 제20조 / 「식품위생법」 제37조
//      - 「공중위생관리법」 제3조 / 「체육시설법」 제20조·시행규칙 별표 5 / 「음악산업법」 제18조
//      - 「게임산업법」 제26조 / 「수의사법」 제17조 / 「동물보호법」 제73조 / 「모자보건법」 제15조
//      - 「공인중개사법」 제9조·시행령 제13·24조 / 「다중이용업소법」·「소방시설법」 (fire-safety-checker.js 연동)
// =========================================================================
(function () {
    'use strict';

    const PY_TO_SQM = 3.305785;

    function pcEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function pcNum(val, dec = 1) {
        const n = Number(val) || 0;
        if (!n) return '0';
        const f = Math.pow(10, dec);
        return (Math.round(n * f) / f).toLocaleString('ko-KR', { maximumFractionDigits: dec });
    }

    function pcFmtYmd(raw) {
        const s = String(raw || '').replace(/[^0-9]/g, '');
        if (s.length === 8) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
        return String(raw || '-');
    }

    function parseYmdInt(raw) {
        const s = String(raw || '').trim();
        if (!s) return 0;
        const m = s.match(/(\d{4})\D+(\d{1,2})(?:\D+(\d{1,2}))?/);
        if (m) {
            const y = parseInt(m[1], 10);
            const mo = Math.min(12, Math.max(1, parseInt(m[2], 10) || 1));
            const da = Math.min(31, Math.max(1, parseInt(m[3] || '1', 10) || 1));
            return y * 10000 + mo * 100 + da;
        }
        const d = s.replace(/[^0-9]/g, '');
        if (d.length >= 8) return parseInt(d.slice(0, 8), 10) || 0;
        if (d.length === 6) return parseInt(d + '01', 10) || 0;
        if (d.length === 4) return parseInt(d + '0101', 10) || 0;
        return 0;
    }

    // =========================================================================
    // 0원 내장 기준선 + data/permit-law-rules.json 실시간 자동업데이트 동기화 레이어
    // =========================================================================
    const DAEGU_DISTRICTS_ORDER = ['중구', '동구', '서구', '남구', '북구', '수성구', '달서구', '달성군', '군위군'];

    const DEFAULT_LIVE_RULES = {
        schemaVersion: 2,
        source: 'https://www.law.go.kr/lawmcp',
        schedule: '매주 월·목 07:47 KST 자동감시 · 개정 시 자동 반영',
        totalMonitored: 28,
        lastVerifiedAt: '2026-12-12 06:57 KST',
        lastUpdatedYmd: '2026-12-12',
        nationalLaws: [
            { key: 'building_act', category: 'permit', lawName: '건축법', effectiveDate: '20261112', promulgationNo: '21880', mst: '288701' },
            { key: 'building_decree', category: 'permit', lawName: '건축법 시행령', effectiveDate: '20261112', promulgationNo: '36817', mst: '291715' },
            { key: 'land_plan_decree', category: 'permit', lawName: '국토의 계획 및 이용에 관한 법률 시행령', effectiveDate: '20261203', promulgationNo: '36878', mst: '292103' },
            { key: 'ada_decree', category: 'permit', lawName: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', effectiveDate: '20261110', promulgationNo: '36810', mst: '291667' },
            { key: 'academy_act', category: 'permit', lawName: '학원의 설립·운영 및 과외교습에 관한 법률', effectiveDate: '20261001', promulgationNo: '21501', mst: '285147' },
            { key: 'tobacco_rule', category: 'tobacco', lawName: '담배사업법 시행규칙', effectiveDate: '20260401', promulgationNo: '00027', mst: '285315' }
        ],
        daeguOrdinances: [
            {
                key: 'daegu_building',
                name: '대구광역시 건축 조례',
                region: '대구광역시',
                mst: '2181437',
                effectiveDate: '20261112',
                promulgationNo: '6551',
                metrics: {
                    splitMinSqm: { res: 90, com: 150, ind: 200, green: 200, other: 90 },
                    daylight: { lowHeightM: 10, lowSetbackM: 1.5, midHeightM: 17, midSetbackM: 5 },
                    fineAnnualCount: 2,
                    landscapingExemptComSqm: 500,
                    openSpaceMinSqm: 5000
                }
            },
            { key: 'daegu_urban_plan', name: '대구광역시 도시계획 조례', region: '대구광역시', mst: '2128915', effectiveDate: '20260511', promulgationNo: '6487' },
            { key: 'daegu_academy', name: '대구광역시 학원의 설립ㆍ운영 및 과외교습에 관한 조례', region: '대구광역시교육청', mst: '1979325', effectiveDate: '20241030', promulgationNo: '06222' },
            { key: 'daegu_sewage', name: '대구광역시 하수도 사용 조례', region: '대구광역시', mst: '2133963', effectiveDate: '20260625', promulgationNo: '6490' },
            { key: 'daegu_parking', name: '대구광역시 주차장 설치 및 관리 조례', region: '대구광역시', mst: '2091151', effectiveDate: '20251210', promulgationNo: '6420' }
        ],
        tobaccoRules: {
            '중구': { district: '중구', name: '대구광역시 중구 담배소매인 지정기준에 관한 규칙', region: '대구광역시 중구', mst: '1852401', effectiveDate: '20230920', promulgationNo: '923', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '경제과', phone: '053-661-2642', specialNote: '구내소매인: 6층↑·연면적 2,000㎡↑(내부출입구) / 내벽 기준 실매장 100㎡↑(제4조). 약국·병의원·청소년 이용장소 부적당(제5조).' },
            '동구': { district: '동구', name: '대구광역시 동구 담배소매인 지정기준에 관한 규칙', region: '대구광역시 동구', mst: '1499975', effectiveDate: '20200601', promulgationNo: '850', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '민생경제과', phone: '053-662-4711', specialNote: '이격거리·측정방법은 규칙 [별표] 규정: 50m 이상, 구내 6층↑·연면적 2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.' },
            '서구': { district: '서구', name: '대구광역시 서구 담배소매인 지정기준에 관한 규칙', region: '대구광역시 서구', mst: '1411213', effectiveDate: '20190930', promulgationNo: '859', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '경제과', phone: '053-663-2641', specialNote: '현행 50m 이상 · 구내 6층↑·2,000㎡↑ / 실매장 100㎡↑. ※ 2026.10.07 전부개정규칙안 입법예고 진행 중(공포 즉시 자동업데이트 예정 — 계약 전 서구청 경제과 확인 필수).' },
            '남구': { district: '남구', name: '대구광역시 남구 담배소매인 지정기준에 관한 규칙', region: '대구광역시 남구', mst: '1414138', effectiveDate: '20191021', promulgationNo: '843', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '경제일자리과 에너지관리팀', phone: '053-664-2652', specialNote: '외벽~외벽 보행자 최단거리 50m 이상 · 왕복 2차선 이하 도로는 50m 이내 횡단보도 경유 / 50m 밖은 최단거리 측정(제6조). 구내 6층↑·2,000㎡↑ / 내벽 실매장 100㎡↑.' },
            '북구': { district: '북구', name: '대구광역시 북구 담배소매인 지정기준에 관한 규칙', region: '대구광역시 북구', mst: '1692845', effectiveDate: '20220330', promulgationNo: '944', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '경제정책과', phone: '053-665-2081', specialNote: '50m 이상 · 주유소·LPG충전소·축산물판매업 등 부적당 장소와 독립 구획(외벽·출입문 분리) 명시(제3조). 구내 6층↑·2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.' },
            '수성구': { district: '수성구', name: '대구광역시 수성구 담배소매인 지정 기준에 관한 규칙', region: '대구광역시 수성구', mst: '1852459', effectiveDate: '20230920', promulgationNo: '965', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '일자리청년과', phone: '053-666-4313', specialNote: '이격거리·측정방법은 규칙 [별표 1] 규정: 50m 이상, 구내 6층↑·2,000㎡↑ / 내벽 실매장 100㎡↑. 주유소·충전소 내 별도 점포는 근린생활시설 용도변경 필수(제4조 4호).' },
            '달서구': { district: '달서구', name: '대구광역시달서구 담배소매인의 지정기준에 관한 규칙', region: '대구광역시 달서구', mst: '1358519', effectiveDate: '20180921', promulgationNo: '901', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '경제지원과', phone: '053-667-2682', specialNote: '50m 이상 · 신축상가는 보존등기·사용승인 후 60일 경과 또는 점포 1/3 이상 입점·영업 개시 시 지정공고(제2조). 구내 6층↑·2,000㎡↑(내부출입구) / 내벽 실매장 100㎡↑.' },
            '달성군': { district: '달성군', name: '대구광역시 달성군 담배소매인 지정기준에 관한 규칙', region: '대구광역시 달성군', mst: '1332633', effectiveDate: '20180101', promulgationNo: '1421', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 100, dept: '민생경제과', phone: '053-668-2653', specialNote: '외벽~외벽 보행자 통행로 최단거리 50m 이상(2층↑·지하는 1층 출입구 중앙 기준). 구내 6층↑·2,000㎡↑ / 실매장 100㎡↑.' },
            '군위군': { district: '군위군', name: '대구광역시 군위군 담배소매인 지정기준에 관한 규칙', region: '대구광역시 군위군', mst: '2162845', effectiveDate: '20260818', promulgationNo: '1301', distanceMeters: 50, indoorMinFloors: 6, indoorMinGrossSqm: 2000, indoorMinStoreSqm: 165, dept: '지역활력과', phone: '054-380-6231', specialNote: '2026.08.18 최신 개정 · 50m 이상 · 부적당 장소 인접 시 개구부 없는 벽으로 완전 구획 필수(제3조). 구내: 6층↑·2,000㎡↑ / ★내벽 실매장 165㎡ 이상(대구 타 구·군 100㎡와 상이!).' }
        }
    };

    let _pcLiveRules = null;
    let _pcLiveRulesLoadedFromJson = false;
    let _pcSelectedTobaccoDistrict = '';

    function getLiveRules(override) {
        return (override && typeof override === 'object') ? override : (_pcLiveRules || DEFAULT_LIVE_RULES);
    }

    function getLiveOrd(key, rules) {
        const r = getLiveRules(rules);
        const list = Array.isArray(r.daeguOrdinances) ? r.daeguOrdinances : [];
        const fallbackList = DEFAULT_LIVE_RULES.daeguOrdinances;
        return list.find(o => o && o.key === key) || fallbackList.find(o => o && o.key === key) || null;
    }

    function getLiveTobaccoRule(district, rules) {
        if (!district) return null;
        const r = getLiveRules(rules);
        const map = (r && r.tobaccoRules) || {};
        return map[district] || DEFAULT_LIVE_RULES.tobaccoRules[district] || null;
    }

    /**
     * 소재지 문자열에서 대구 9개 구·군 자동 판별 (반드시 '달서구'를 '서구'보다 먼저 체크!)
     */
    function detectDaeguDistrict(address) {
        const s = String(address || '').replace(/\s+/g, '');
        if (!s) return '';
        const hasDaegu = /대구/.test(s);
        const hasOtherRegion = /(서울|부산|인천|광주|대전|울산|세종|경기|강원|충청|충북|충남|전라|전북|전남|경상|경북|경남|제주)/.test(s);
        if (hasOtherRegion && !hasDaegu) return '';
        // 달서구/달성군/수성구/군위군은 전국 고유명사, 중구·동구·서구·남구·북구는 타 시·도 접두사 없을 때만 매칭
        const ordered = ['달서구', '달성군', '수성구', '군위군', '중구', '동구', '서구', '남구', '북구'];
        for (const dist of ordered) {
            if (s.includes(dist)) return dist;
        }
        return '';
    }

    async function loadPermitLawRulesJson() {
        try {
            const res = await fetch(`./data/permit-law-rules.json?t=${Date.now()}`, { cache: 'no-store' });
            if (!res.ok) return false;
            const json = await res.json();
            if (json && json.tobaccoRules && Array.isArray(json.daeguOrdinances)) {
                _pcLiveRules = json;
                _pcLiveRulesLoadedFromJson = true;
                updateLawSyncBadgeUi();
                if (document.getElementById('pc-biz-select')) runPermitCheckEvaluation();
                return true;
            }
        } catch (_) {}
        return false;
    }

    // 9개 시설군 (건축법 제19조 제4항 · 시행령 제14조 제5항 원문 기준)
    const FACILITY_GROUPS = {
        1: '자동차 관련 시설군',
        2: '산업 등 시설군 (공장·창고·운수·장례)',
        3: '전기통신시설군',
        4: '문화집회시설군 (문화집회·종교·위락)',
        5: '영업시설군 (판매·운동·숙박·다중생활시설)',
        6: '교육 및 복지시설군 (의료·교육연구·노유자·수련)',
        7: '근린생활시설군 (1·2종 근생, 다중생활 제외)',
        8: '주거업무시설군 (주택·업무시설)',
        9: '그 밖의 시설군 (동·식물 관련)'
    };

    const FLOOR_OPTIONS = [
        { id: 'basement', label: '지하층 (B1 이하)' },
        { id: '1f_direct', label: '지상 1층 (외부 지면 직접 출입 단층)' },
        { id: '1f_mall', label: '지상 1층 (내부 복도·몰 경유 출입)' },
        { id: '2f', label: '지상 2층' },
        { id: '3f', label: '지상 3층' },
        { id: '4_10f', label: '지상 4~10층' },
        { id: '11f_plus', label: '지상 11층 이상 (고층)' },
        { id: 'duplex', label: '복층 (내부계단 연결)' },
        { id: 'whole', label: '단독 · 통건물 전체' }
    ];

    const ZONING_OPTIONS = [
        { id: '', label: '-- 용도지역 미입력 (토지이용계획확인원·대장 업로드 시 자동입력) --' },
        { id: 'excl_res1', label: '제1종 전용주거지역' },
        { id: 'excl_res2', label: '제2종 전용주거지역' },
        { id: 'gen_res1', label: '제1종 일반주거지역' },
        { id: 'gen_res2', label: '제2종 일반주거지역' },
        { id: 'gen_res3', label: '제3종 일반주거지역' },
        { id: 'gen_res_any', label: '일반주거지역 (구 대장 · 1·2·3종 미구분)' },
        { id: 'semi_res', label: '준주거지역' },
        { id: 'center_com', label: '중심상업지역' },
        { id: 'gen_com', label: '일반상업지역' },
        { id: 'near_com', label: '근린상업지역' },
        { id: 'dist_com', label: '유통상업지역' },
        { id: 'excl_ind', label: '전용공업지역' },
        { id: 'gen_ind', label: '일반공업지역' },
        { id: 'semi_ind', label: '준공업지역' },
        { id: 'pres_green', label: '보전녹지지역' },
        { id: 'prod_green', label: '생산녹지지역' },
        { id: 'nat_green', label: '자연녹지지역' },
        { id: 'plan_mgmt', label: '계획관리지역' }
    ];

    const CURRENT_USE_OPTIONS = [
        { id: '', label: '-- 현재 건축물대장 용도 미입력 (대장 업로드 시 자동입력) --' },
        { id: 'geun1', label: '제1종 근린생활시설', group: 7 },
        { id: 'geun2', label: '제2종 근린생활시설 (일반)', group: 7 },
        { id: 'gosiwon_use', label: '제2종 근린생활시설 (다중생활시설·고시원)', group: 5 },
        { id: 'office_use', label: '업무시설 (사무소·오피스텔)', group: 8 },
        { id: 'edu_use', label: '교육연구시설 (학원 등)', group: 6 },
        { id: 'med_use', label: '의료시설 (병원급)', group: 6 },
        { id: 'welfare_use', label: '노유자 · 수련시설 (어린이집·노인복지 등)', group: 6 },
        { id: 'sales_use', label: '판매시설', group: 5 },
        { id: 'sports_use', label: '운동시설', group: 5 },
        { id: 'lodging_use', label: '숙박시설', group: 5 },
        { id: 'amuse_use', label: '위락시설', group: 4 },
        { id: 'culture_use', label: '문화 및 집회시설 · 종교시설', group: 4 },
        { id: 'housing_use', label: '단독·공동주택', group: 8 },
        { id: 'factory_use', label: '공장 · 창고 · 운수시설', group: 2 },
        { id: 'ancillary_use', label: '주차장 · 기계실 · 대피실 (부속·자동차시설)', group: 1 }
    ];

    // =========================================================================
    // 27개 핵심 실무 업종 카탈로그 (국가법령정보센터 + 대구광역시·교육청 조례 + 9개 구·군 담배소매인 규칙 대조)
    // =========================================================================
    const PERMIT_BIZ_CATALOG = [
        // 1. 교육 · 학원
        {
            id: 'academy',
            group: '교육 · 학원',
            label: '학원 (학교교과교습 · 평생직업교육)',
            keywords: ['학원', '입시', '보습', '영어학원', '수학학원', '피아노', '음악학원', '미술학원', '코딩학원', '요리학원', '미용학원', '어학원', '직업훈련'],
            fireBizId: 'academy',
            authority: '대구광역시 교육지원청 (동부·서부·남부·달성·군위 학원담당)',
            permitType: '설립·운영 등록 (「학원법」 제6조 · 처리기간 8일)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(학원)', group: 7, clause: '건축법 시행령 별표 1 제4호 카목' }, over: { code: 'edu_use', label: '교육연구시설(학원)', group: 6, clause: '건축법 시행령 별표 1 제10호 라목' }, ledgerRegex: /학원|교습소|직업훈련/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 제1·2종 근생 내 변경이라도 [학원·교습소·직업훈련소(제4호 카목)]로 변경 시 건축물대장 기재내용 변경 신청 필수',
            adaRule: { threshold: 0, is2024NewTarget: true, legacyThreshold: 500, label: '제2종근생 학원(500㎡↓): 2025.3.20/9.20 신축·허가부터 의무 (기존 건물은 부칙 제34892호 제3조 비소급) / 500㎡↑ 교육연구시설은 종전부터 의무', law: '장애인등편의법 시행령 별표 1 제2호 나목 (6) · 사목 (2) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            academyHazardCheck: true,
            daeguAcademyRule: 'academy',
            sewageRisk: 'medium',
            twoStairRule: '3f_200',
            keyChecklist: [
                '★ 「대구광역시 학원 조례」 별표 1 (계열별 최소 면적): 보습(논술) 60㎡↑ / 진학상담·특수교육 자치구 80㎡↑(군 60㎡↑) / 실용외국어·성인어학 자치구 110㎡↑(군 80㎡↑) / 검정고시 자치구 130㎡↑(군 100㎡↑) / 입시종합 자치구 230㎡↑(군 130㎡↑) / 예능(음악·미술)은 별표 2 개별 기준',
                '★ 「대구광역시 학원 조례」 제4·5조: 단위 강의실 30~135㎡(종합반 85㎡↓), 실습실 45㎡↑, [지하실 학원 설치 원칙 금지](한 방향 이상 지상 완전노출 예외), 칸막이 시 타 강의실 경유 출입 불가, 남·여 화장실 구분',
                '★ 「대구광역시 학원 조례」 제2·8조: 교습시간 [05:00~22:00], 배상책임보험 필수(1인당 1.5억↑ · 1사고당 10억↑ · 의료실비 3천만↑), 건물 내 학원·독서실 전체 수용인원 300명↑ 시 한국전기안전공사 [전기안전점검확인서] 필수',
                '「학원법」 제5조: 연면적 1,650㎡ 미만 건물은 유해업소(단란·유흥주점, 노래연습장, 숙박업 등 · PC방 제외)와 동일 건물 입점 불가 / 1,650㎡↑은 같은 층 20m·위아래 층 6m 이격',
                '동일 건축물 학원·교습소 합계(공용 비례배분 포함) 500㎡ 미만 제2종근생 / 500㎡↑ [교육연구시설], 3층↑ 거실 200㎡↑ 시 직통계단 2개소 필수'
            ]
        },
        {
            id: 'gyoseupso',
            group: '교육 · 학원',
            label: '교습소 (1인 교습자 소규모)',
            keywords: ['교습소', '공부방', '피아노교습소', '미술교습소', '수학교습소', '영어교습소'],
            fireBizId: 'academy',
            authority: '대구광역시 관할 교육지원청 (학원·교습소 담당)',
            permitType: '설립·운영 신고 (「학원법」 제14조 · 처리기간 8일)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(교습소)', group: 7, clause: '건축법 시행령 별표 1 제4호 카목' }, over: { code: 'edu_use', label: '교육연구시설', group: 6, clause: '건축법 시행령 별표 1 제10호 라목' }, ledgerRegex: /학원|교습소|직업훈련/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: [교습소(제4호 카목)]는 근생 상호 변경이라도 건축물대장 기재내용 변경 신청 필수',
            adaRule: { threshold: 0, is2024NewTarget: true, legacyThreshold: 500, label: '제2종근생 교습소(500㎡↓): 2025.3.20/9.20 신축·허가부터 의무 (기존 건물은 부칙 제34892호 제3조 비소급)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (6) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            academyHazardCheck: true,
            daeguAcademyRule: 'gyoseupso',
            sewageRisk: 'low',
            twoStairRule: '3f_200',
            keyChecklist: [
                '교습소는 교습자 1인이 1개소에서 1과목만 직접 교습 가능(강사 채용 불가 · 「학원법」 제14조 · 일시 수용인원 9명 이하)',
                '★ 「대구광역시 학원 조례」 제5조 ④·제8조·제2조: [지하실 교습소 설치 금지](한 방향 이상 지상 완전노출 예외), 교습시간 [05:00~22:00], 배상책임보험(1인당 1.5억↑ · 1사고당 5억↑ · 의료실비 3천만↑)',
                '「학원법」 제5조: 학교교과교습 교습소 역시 유해업소 동일 건물 제한(연면적 1,650㎡ 미만 전 층 불가 / 1,650㎡↑ 20m·6m 이격 · PC방 제외) 적용',
                '동일 건축물 내 기존 학원·교습소 합산 면적(공용 비례배분 포함)이 500㎡ 이상이면 [교육연구시설] 용도 확인 필수'
            ]
        },
        {
            id: 'study_cafe',
            group: '교육 · 학원',
            label: '독서실 · 스터디카페',
            keywords: ['독서실', '스터디카페', '스터디룸', '열람실', '프리미엄독서실'],
            fireBizId: 'study_cafe',
            authority: '독서실: 대구 교육지원청 / 휴게음식점형: 구청 위생과 / 공간임대: 세무서',
            permitType: '독서실(학원 등록 · 「학원법」 제6조) 또는 휴게음식점 영업신고 / 공간임대업',
            useRule: { kind: 'fixed', req: { code: 'geun2', label: '제2종 근린생활시설(독서실)', group: 7, clause: '건축법 시행령 별표 1 제4호 타목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '독서실(제4호 타목)은 제1·2종 근생 상호 변경 예외 범위이나, 교육청 등록 시 건축물대장상 독서실 표기 또는 용도 확인을 요구할 수 있어 사전 문의 권장',
            adaRule: { threshold: 0, is2024NewTarget: true, legacyThreshold: null, label: '제2종근생 독서실: 2025.3.20/9.20 신축·허가부터 의무 (기존 건물은 부칙 제34892호 제3조 비소급 · 휴게음식점형은 50㎡↑ 별도)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (7) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            academyHazardCheck: false,
            daeguAcademyRule: 'study_cafe',
            sewageRisk: 'low',
            twoStairRule: '3f_200',
            keyChecklist: [
                '★ 「대구광역시 학원 조례」 제4조·별표 1: 학생 대상 독서실 등록 시 [열람실 단위 60㎡↑(1㎡당 0.8명↓)], 전체 시설규모 [자치구 130㎡↑ / 달성·군위군 90㎡↑], 운영시간은 설립·운영자가 자율 결정(제8조)',
                '독서실은 「건축법 시행령」 별표 1 제4호 타목으로 면적 무관 [제2종 근린생활시설] 해당 (학원 500㎡ 합산 대상 아님)',
                '3층 이상 독서실 거실 바닥면적 합계 200㎡ 이상 시 직통계단 2개소 필수 (건축법 시행령 제34조 제2항 제2호)',
                '운영 형태(독서실 등록 vs 휴게음식점 vs 공간임대업)에 따라 다중이용업 완비증명(독서실 900㎡↑·휴게음식점 2층↑ 100㎡↑) 및 관할 부서가 달라지므로 사전 확정 필수'
            ]
        },

        // 2. 의료 · 약국 · 산후
        {
            id: 'clinic_outpatient',
            group: '의료 · 약국 · 산후',
            label: '의원 · 치과의원 · 한의원 (외래 전용)',
            keywords: ['의원', '내과', '소아과', '피부과', '정형외과', '안과', '이비인후과', '정신과', '성형외과', '치과', '치과의원', '한의원', '병의원', '클리닉'],
            fireBizId: 'clinic_outpatient',
            authority: '관할 보건소 (의약과 / 의료기관 개설 담당)',
            permitType: '의료기관 개설신고 (「의료법」 제33조 제3항)',
            useRule: { kind: 'fixed', req: { code: 'geun1', label: '제1종 근린생활시설(의원·치과의원·한의원)', group: 7, clause: '건축법 시행령 별표 1 제3호 라목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 제1·2종 근생 내 변경이라도 [의원·치과의원·한의원(제3호 라목)]은 건축물대장 기재내용 변경 신청 필수',
            adaRule: { threshold: 0, biko100ExemptOnChange: true, label: '신축(2022.5.1↑)·100㎡↑ 용도변경 시 편의시설 의무 (단, 100㎡ 미만 기존 건물 용도변경은 제5조③ 단서·별표 1 비고 3 제외)', law: '장애인등편의법 시행령 제5조 ③ 단서 · 별표 1 제1종근생 (8) · 비고 3' },
            schoolZoneRule: 'none',
            pharmacyMedicalRestriction: 'clinic',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「의료법」 제33조 제7항: ① 약국 시설 안·구내, ② 약국 부지·시설 분할·변경·개수, ③ 약국과 전용통로 설치, ④ 무허가·미신고(위반) 건축물에는 개설 절대 불가',
                '「건축법 시행령」 제14조 제4항 단서: 기존 소매점·사무소(근생)라도 개설 전 건축물대장상 [의원/치과의원/한의원] 기재내용 변경 신청 필수',
                '「소방시설법 시행령」 제30조 제1호: 외래 전용 의원·치과·한의원도 층·면적 무관 전 구역 방염대상물품(커튼·블라인드·합판 등) 필수',
                '「장애인등편의법 시행령」 제5조 ③ 단서·별표 1 비고 3: 100㎡ 이상 용도변경·대수선 또는 신축 시 편의시설(경사로·유효폭·화장실·승강기) 적용, [100㎡ 미만 기존 건물 용도변경은 별동 증축·전부 개축 외 제외]',
                '방사선 진단장치(X-ray·CT) 설치 시 차폐시설(납판) 검사 및 진단용 방사선 발생장치 신고, 의료폐기물 위탁계약 필수'
            ]
        },
        {
            id: 'clinic_inpatient',
            group: '의료 · 약국 · 산후',
            label: '병원 · 한방·치과·요양병원 · 입원실/인공신장실 의원',
            keywords: ['병원', '요양병원', '한방병원', '치과병원', '정신병원', '입원실', '인공신장실', '투석', '투석실', '종합병원'],
            fireBizId: 'clinic_inpatient',
            authority: '병원급: 시·도지사(개설허가·사전심의) / 입원실·투석실 의원: 관할 보건소(개설신고)',
            permitType: '병원급 개설허가(사전심의 · 「의료법」 제33조 ④) / 의원급 개설신고(제33조 ③)',
            useRule: { kind: 'fixed', req: { code: 'med_use', label: '의료시설(병원급) 또는 제1종 근생(입원실·인공신장실 의원)', group: 6, clause: '건축법 시행령 별표 1 제9호 / 제3호 라목' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '근린생활시설(7군) → 의료시설(6군) 변경은 [상위 시설군 용도변경 허가] 대상이며, 의원급도 제3호 라목 기재내용 변경 신청 필수',
            adaRule: { threshold: 0, label: '면적 무관 의무 대상 (의료시설·병원급 전부 · 장애인 승강기/화장실/경사로 필수)', law: '장애인등편의법 시행령 별표 1 바목' },
            schoolZoneRule: 'none',
            pharmacyMedicalRestriction: 'clinic',
            sewageRisk: 'high',
            twoStairRule: '3f_200',
            keyChecklist: [
                '「의료법」 제33조 제4항: 병원급(30병상 이상 등)은 시·도 의료기관개설위원회 사전심의·본심의를 거쳐 시·도지사 개설허가 필요',
                '「소방시설법 시행령」 별표 4: 입원실·인공신장실 보유 의원=간이스프링클러(+입원실 속보설비), 병원급=600㎡↑ 스프링클러 / 600㎡↓ 간이스프링클러 + 자동화재속보설비 + 방염 의무 (기존 의료기관 소급 유예 2026.12.31 만료)',
                '「건축법 시행령」 제34조 제2항 제2호: 의료시설(입원실 없는 치과병원 제외)·입원실 있는 정신과의원은 3층 이상 거실 200㎡ 이상 시 직통계단 2개소 필수',
                '환자용 엘리베이터(침대용 승강기 규격), 의료가스·비상발전기·정화조 용량 및 하수도 원인자부담금(대구시 하수도 조례 제17조) 사전 확인 필수'
            ]
        },
        {
            id: 'pharmacy',
            group: '의료 · 약국 · 산후',
            label: '약국',
            keywords: ['약국', '한약국', '조제약국', '문전약국'],
            fireBizId: 'retail',
            authority: '관할 보건소 (의약과 / 약무팀)',
            permitType: '약국 개설등록 (「약사법」 제20조 제2항)',
            useRule: { kind: 'threshold', threshold: 1000, under: { code: 'geun1', label: '제1종 근린생활시설(소매점·의약품)', group: 7, clause: '건축법 시행령 별표 1 제3호 가목' }, over: { code: 'sales_use', label: '판매시설', group: 5, clause: '건축법 시행령 별표 1 제7호' }, ledgerRegex: /소매점|판매|약국/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '제1종·제2종 근생 상호 변경 예외 범위이나, 실제 개설등록 시 보건소가 건축물대장 용도(근생) 및 독립 출입구 실사 진행',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '소매점 합계 50㎡ 이상 (2022.5.1↑ 신축·용도변경·대수선 시 / 기존 근생 단순 입점은 300㎡↑ 종전 기준)', law: '장애인등편의법 시행령 별표 1 제1종근생 (1) · 부칙 제32607호 제2조' },
            schoolZoneRule: 'none',
            pharmacyMedicalRestriction: 'pharmacy',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「약사법」 제20조 제5항 (절대 개설 불가 4대 사유 — 중개사고 최다!): ① 의료기관 시설 안·구내, ② 의료기관 시설/부지 일부 분할·변경·개수, ③ 의료기관과 전용 복도·계단·승강기·구름다리 설치 장소는 개설등록 불가',
                '병의원과 같은 층·인접 호실 입점 시 "공간적·기능적 독립성"(다중이 통행하는 공용복도·외부출입구 확보)을 반드시 관할 보건소 약무팀에 도면 사전 상담 후 계약 체결 필수',
                '「약사법」 제20조 제1항: 약사·한약사 본인 면허 필수(면허 대여·비약사 개설 금지) 및 조제실·저온보관시설·수돗물(급배수) 시설 기준 충족 필요',
                '대형 상가·메디컬빌딩의 경우 분양계약서·관리규약상 [독점 약국 지정/동종업종 제한] 조항 유무 반드시 확인'
            ]
        },
        {
            id: 'postpartum',
            group: '의료 · 약국 · 산후',
            label: '산후조리원',
            keywords: ['산후조리원', '조리원', '산후조리', '조산원'],
            fireBizId: 'postpartum',
            authority: '관할 시·군·구청 (보건소 모자보건팀)',
            permitType: '산후조리업 신고 (「모자보건법」 제15조)',
            useRule: { kind: 'fixed', req: { code: 'geun1', label: '제1종 근린생활시설(산후조리원)', group: 7, clause: '건축법 시행령 별표 1 제3호 라목' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: [산후조리원(제3호 라목)]은 근생 내 변경이라도 건축물대장 기재내용 변경 신청 필수',
            adaRule: { threshold: 0, biko100ExemptOnChange: true, label: '신축(2022.5.1↑)·100㎡↑ 용도변경 시 편의시설 의무 (100㎡ 미만 기존 건물 용도변경은 비고 3 제외)', law: '장애인등편의법 시행령 별표 1 제1종근생 (8) · 비고 3' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「모자보건법」 제15조: 간호사·간호조무사 법정 인력 기준, 임산부실·신생아실·감염예방 격리실·급식시설 기준 및 책임보험 가입 필수',
                '층·면적 무관 다중이용업소 해당 → 안전시설등 완비증명서 + 600㎡↓ 간이스프링클러 / 600㎡↑ 스프링클러 + 자동화재속보설비 + 방염 의무',
                '주방·세탁·목욕 시설로 오수발생량이 높으므로 건물 정화조 용량 및 하수도 원인자부담금(대구시 하수도 조례 제17조) 사전 확인 필수'
            ]
        },

        // 3. 음식 · 카페 · 주점
        {
            id: 'restaurant_general',
            group: '음식 · 카페 · 주점',
            label: '일반음식점 · 식당 · 호프 · 공유주방',
            keywords: ['일반음식점', '식당', '음식점', '고기집', '고깃집', '국밥', '분식', '치킨', '호프', '포차', '술집', '이자카야', '중식', '일식', '한식', '양식', '배달전문', '공유주방', '레스토랑'],
            fireBizId: 'restaurant_general',
            authority: '관할 구청 위생과 (식품위생팀)',
            permitType: '식품접객업 영업신고 (「식품위생법」 제37조)',
            useRule: { kind: 'fixed', req: { code: 'geun2', label: '제2종 근린생활시설(일반음식점)', group: 7, clause: '건축법 시행령 별표 1 제4호 자목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '제1·2종 근생 상호 변경 예외 범위이나, 용도지역(전용주거·보전녹지 등) 제한 및 정화조·하수도 원인자부담금 확인이 필수입니다',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '일반음식점 합계 50㎡ 이상 (2022.5.1↑ 신축·용도변경·대수선 시 / 기존 근생 단순 입점은 300㎡↑ 종전 기준)', law: '장애인등편의법 시행령 별표 1 제2종근생 (1) · 부칙 제32607호 제2조' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 중개사고 최다 TOP 1: 사무실·소매점 → 일반음식점 입점 시 [정화조 용량 부족] 및 [하수도 원인자부담금(대구시 하수도 조례 제17조: 1일 오수 10㎥↑ 증가, 용도변경 승인 전 납부!)] 수백만~수천만 원 분쟁 빈발 → 계약 전 구청 조회 및 비용 부담 특약 필수!',
                '건축물대장 용도: 제2종 근린생활시설(일반음식점) 적합 여부 확인 (업무시설·판매시설·단독주택 등 타 시설군이면 용도변경 허가/신고 필수)',
                '주방 급배수·그리스트랩(유수분리기)·옥상까지 연결되는 배기덕트(연통) 경로 및 민원 여부, 도시가스(LPG) 배관·용량 현장 확인',
                '영업신고 구비: 영업신고서, 위생교육 수료증, 보건증(건강진단결과서), 임대차계약서, 건축물대장, (지하 66㎡↑·지상 2층↑ 100㎡↑ 시) 소방 완비증명서, (LPG 사용 시) 액화석유가스 완성검사증명서'
            ]
        },
        {
            id: 'restaurant_cafe',
            group: '음식 · 카페 · 주점',
            label: '휴게음식점 · 카페 · 디저트 · 테이크아웃',
            keywords: ['휴게음식점', '카페', '커피', '커피숍', '디저트', '아이스크림', '테이크아웃', '김밥', '떡볶이', '패스트푸드', '와플', '브런치'],
            fireBizId: 'restaurant_cafe',
            authority: '관할 구청 위생과 (식품위생팀)',
            permitType: '식품접객업 영업신고 (「식품위생법」 제37조)',
            useRule: { kind: 'threshold', threshold: 300, under: { code: 'geun1', label: '제1종 근린생활시설(휴게음식점)', group: 7, clause: '건축법 시행령 별표 1 제3호 나목' }, over: { code: 'geun2', label: '제2종 근린생활시설(휴게음식점)', group: 7, clause: '건축법 시행령 별표 1 제4호 아목' }, ledgerRegex: /휴[게계]음식점|제과점/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생 — 근생 상호 변경 예외 범위이나 용도지역(전용주거 300㎡↑ 불가 등) 및 정화조·하수도 확인 필수',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '휴게음식점·제과점 합계 50㎡ 이상 (2022.5.1↑ 신축·용도변경·대수선 시 / 기존 근생 단순 입점은 300㎡↑ 종전 기준)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호 제2조' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '동일 건축물 휴게음식점·제과점 바닥면적 합계 300㎡ 미만은 제1종근생, 300㎡ 이상은 제2종근생 (주류 판매 불가, 주류 판매 원하면 일반음식점 신고 필수)',
                '사무실·소매점 → 카페 입점 시 급배수(상하수도) 인입 가능 여부, 정화조 용량 및 하수도 원인자부담금(대구시 하수도 조례 제17조) 확인 필수',
                '에스프레소 머신·제빙기·오븐 동시 가동 시 전기 승압 용량(계약전력 15~30kW 이상 권장) 확인',
                '지하 66㎡↑ 또는 2층↑·내부복도형 100㎡↑ 시 다중이용업 완비증명 필수 (지상 1층 외부 직접 출입 단층은 다중이용업 제외, 단 K급 소화기는 의무)'
            ]
        },
        {
            id: 'bakery',
            group: '음식 · 카페 · 주점',
            label: '제과점 · 베이커리 · 떡방앗간(판매)',
            keywords: ['제과점', '베이커리', '빵집', '케이크', '마카롱', '도넛', '제빵'],
            fireBizId: 'bakery',
            authority: '관할 구청 위생과 (식품위생팀)',
            permitType: '제과점영업 신고 (「식품위생법」 제37조)',
            useRule: { kind: 'threshold', threshold: 300, under: { code: 'geun1', label: '제1종 근린생활시설(제과점)', group: 7, clause: '건축법 시행령 별표 1 제3호 나목' }, over: { code: 'geun2', label: '제2종 근린생활시설(제과점)', group: 7, clause: '건축법 시행령 별표 1 제4호 아목' }, ledgerRegex: /휴[게계]음식점|제과점/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생 — 근생 상호 변경 예외 범위이나 정화조·전력·배기덕트 확인 필수',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '휴게음식점·제과점 합계 50㎡ 이상 (2022.5.1↑ 신축·용도변경·대수선 시 / 기존 근생 단순 입점은 300㎡↑ 종전 기준)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호 제2조' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '동일 건축물 휴게음식점·제과점 합계 300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생 (제빵용 대형 오븐 전기 용량·삼상전력 및 배기후드 확인 필수)',
                '위생교육 수료증, 보건증, 임대차계약서, 건축물대장, (해당 시) 소방 완비증명서·K급 소화기 구비',
                '정화조 용량·하수도 원인자부담금(대구시 하수도 조례 제17조) 및 신축·용도변경(2022.5.1↑) 50㎡↑ 시 장애인 편의시설 확인'
            ]
        },
        {
            id: 'bar_danran',
            group: '음식 · 카페 · 주점',
            label: '단란주점',
            keywords: ['단란주점', '단란', '노래주점'],
            fireBizId: 'bar_karaoke',
            authority: '관할 구청 위생과 (식품위생팀)',
            permitType: '단란주점 영업허가 (「식품위생법」 제37조 제1항 — 신고 아닌 허가!)',
            useRule: { kind: 'threshold', threshold: 150, under: { code: 'geun2', label: '제2종 근린생활시설(단란주점)', group: 7, clause: '건축법 시행령 별표 1 제4호 더목' }, over: { code: 'amuse_use', label: '위락시설', group: 4, clause: '건축법 시행령 별표 1 제16호' }, ledgerRegex: /단란주점/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 150㎡ 미만 근생이라도 [단란주점(제4호 더목)] 기재내용 변경 신청 필수 (150㎡ 이상은 위락시설 상위군 용도변경 허가 필수)',
            adaRule: { threshold: null, applicable: false, label: '「장애인등편의법 시행령」 별표 1 편의시설 의무 설치 대상시설 아님 (단, 영업허가 시설기준 확인)', law: '장애인등편의법 시행령 별표 1' },
            schoolZoneRule: 'strict_all',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 용도지역 절대 주의: 전용주거·제1/2/3종 일반주거·준주거·자연녹지지역에서는 단란주점 입점 절대 불가 (국토계획법 시행령 별표 2~7·17) — 상업지역·대구 준공업지역(제43조) 확인!',
                '★ 「교육환경 보호에 관한 법률」 제8·9조: 학교 경계 절대보호구역(50m) 절대 금지, 상대보호구역(200m) 교육환경보호위원회 심의 필수(통과 매우 어려움)',
                '동일 건축물 단란주점 합계 150㎡ 미만 제2종근생 / 150㎡ 이상 [위락시설(4군)] — 근생 내 변경이라도 건축물대장 기재내용 변경 필수',
                '층·면적 무관 다중이용업소 해당 → 영업허가 전 소방 완비증명서·방염·화재배상책임보험·안전교육 완료 필수'
            ]
        },
        {
            id: 'bar_yuheung',
            group: '음식 · 카페 · 주점',
            label: '유흥주점 · 클럽 · 룸살롱 · 나이트',
            keywords: ['유흥주점', '유흥', '클럽', '룸살롱', '나이트', '카바레', '착석바', '토킹바', '모던바', '라운지바', '가라오케'],
            fireBizId: 'bar_karaoke',
            authority: '관할 구청 위생과 (식품위생팀)',
            permitType: '유흥주점 영업허가 (「식품위생법」 제37조 제1항)',
            useRule: { kind: 'fixed', req: { code: 'amuse_use', label: '위락시설 (문화집회시설군 4호)', group: 4, clause: '건축법 시행령 별표 1 제16호 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '면적과 무관하게 [위락시설(문화집회시설군 4호)] 용도 필수 — 근생(7군)·업무(8군)에서 변경 시 상위군 용도변경 허가 필수',
            adaRule: { threshold: null, applicable: false, label: '「장애인등편의법 시행령」 별표 1 편의시설 의무 설치 대상시설 아님 (단, 위락시설 건축·피난기준 확인)', law: '장애인등편의법 시행령 별표 1' },
            schoolZoneRule: 'strict_all',
            sewageRisk: 'high',
            twoStairRule: 'any_200',
            keyChecklist: [
                '★ 면적과 무관하게 건축물대장상 [위락시설] 용도 필수 + 주거지역·공업지역·녹지지역 입점 절대 불가 (대구시 도시계획 조례 제37~40조: 상업지역에서도 주거지역과 [50m 이상] 이격 또는 지형지물 차단 필수!)',
                '★ 「교육환경 보호에 관한 법률」 제9조 제26호: 학교 절대(50m)·상대(200m) 보호구역 제한',
                '★ 「건축법 시행령」 제34조 제2항 제1호: 위락시설 중 주점영업 용도 층(피난층 외) 바닥면적 합계 200㎡ 이상 시 직통계단 2개소 필수',
                '층·면적 무관 다중이용업소(완비증명·방염·화재배상책임보험) + 지방세 중과세(취득세·재산세 중과 리스크) 건물주 협의 필수'
            ]
        },

        // 4. 미용 · 운동 · 체육
        {
            id: 'beauty',
            group: '미용 · 운동 · 체육',
            label: '미용실 · 네일샵 · 피부관리 · 에스테틱 · 이용원',
            keywords: ['미용실', '헤어샵', '헤어', '네일', '네일샵', '피부관리', '에스테틱', '속눈썹', '메이크업', '이용원', '바버샵', '이발소'],
            fireBizId: 'beauty',
            authority: '관할 구청 위생과 (공중위생팀)',
            permitType: '공중위생영업(미용업/이용업) 신고 (「공중위생관리법」 제3조)',
            useRule: { kind: 'fixed', req: { code: 'geun1', label: '제1종 근린생활시설(이용원·미용원)', group: 7, clause: '건축법 시행령 별표 1 제3호 다목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '제1·2종 근생 상호 변경 예외 범위이나(목욕장 제외), 샴푸대 급배수·정화조 용량 및 업종별 면허 확인 필수',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '이용원·미용원 합계 50㎡ 이상 (2022.5.1↑ 신축·용도변경·대수선 시 / 기존 근생 단순 입점은 300㎡↑ 종전 기준)', law: '장애인등편의법 시행령 별표 1 제1종근생 (3) · 부칙 제32607호 제2조' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「공중위생관리법」 제3조: 미용사(일반·피부·네일·화장) 또는 이용사 국가기술자격 면허증 + 위생교육 수료증 필수',
                '헤어샵(샴푸대) 입점 시 급배수 배관·온수기 전력 용량 및 정화조 용량·하수도 원인자부담금(대구시 하수도 조례 제17조) 확인 필수',
                '★ 장애인 편의시설 팩트(부칙 제32607호): 2022.5.1 시행으로 50㎡↑ 확대되었으나, [2022.5.1 이전 기존 근생 건물에 용도변경·대수선 없이 단순 임차·영업신고]하는 경우 50~299㎡는 [비소급](기존 300㎡↑ 기준)! 단, 2022.5.1 이후 신축 또는 용도변경·대수선 시 50㎡↑ 적용',
                '피부관리실 칸막이(룸) 설치 시 천장 개방/밀폐 여부에 따른 감지기·스프링클러 헤드 보완 및 의료기기(불법 시술) 구분 유의'
            ]
        },
        {
            id: 'fitness',
            group: '미용 · 운동 · 체육',
            label: '헬스장 · 체력단련장 · PT샵 · 필라테스 · 요가',
            keywords: ['헬스장', '헬스', '피트니스', '체력단련장', 'PT', '피티', '필라테스', '요가', '크로스핏', '에어로빅', '헬스짐', '피트니스짐'],
            fireBizId: 'fitness',
            authority: '관할 구청 문화체육과 (체육시설업 담당)',
            permitType: '신고 체육시설업(체력단련장업) 신고 (「체육시설법」 제20조 · 처리기한 7일)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(체력단련장)', group: 7, clause: '건축법 시행령 별표 1 제4호 파목' }, over: { code: 'sports_use', label: '운동시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제13호' }, ledgerRegex: /체력단련|에어로빅|테니스|볼링|당구|실내낚시|골프연습|놀이형|운동시설/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '500㎡ 미만 체력단련장은 근생 내 변경 예외이나, 500㎡ 이상이 되면 [운동시설(영업시설군 5호)]로 상위군 용도변경 허가 필수!',
            adaRule: { threshold: 500, label: '운동시설(500㎡ 이상) 전환 시 편의시설 확인 (별표 1 제2호 차목: 체육관·운동장 및 부수건축물 500㎡↑ 기준 · 체력단련장 적용 여부 구청 확인)', law: '장애인등편의법 시행령 별표 1 제2호 차목' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 동일 건축물 체력단련장·당구장·골프연습장 등(제4호 파목) 합계 500㎡ 미만은 제2종근생, 500㎡ 이상은 [운동시설(5군)] 용도변경 허가 필수 (기존 동종 체육시설 면적 합산 주의!)',
                '★ 「소방시설법 시행령」 제30조 제1호·제2호 다목: 체력단련장·옥내 운동시설은 층·면적 무관 방염대상물품(커튼·카펫·벽지·합판 등) 필수',
                '샤워실·탈의실 설치 시 급배수·방수·정화조 용량 및 하수도 원인자부담금(1일 10㎥↑ 증가) 확인 + 바닥 하중(중량 기구·소음진동) 사전 확인',
                '「체육시설법 시행규칙」 별표 5: 운동전용면적 300㎡ 초과 체력단련장은 체육지도자 2명 이상(300㎡ 이하 1명 이상 · 업자 직접 지도 시 해당 인원 배치 생략 가능) 확인 (필라테스·요가는 운영 형태별 신고 여부 구청 사전 확인)'
            ]
        },
        {
            id: 'martial_arts',
            group: '미용 · 운동 · 체육',
            label: '태권도 · 합기도 · 유도 · 검도 · 복싱 (체육도장 · 탁구장)',
            keywords: ['태권도', '합기도', '유도', '검도', '주짓수', '복싱', '권투', '체육도장', '도장', '탁구장', '무술'],
            fireBizId: 'fitness',
            authority: '관할 구청 문화체육과 (체육시설업 담당)',
            permitType: '신고 체육시설업(체육도장업) 신고 (「체육시설법」 제20조 · 처리기한 7일)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun1', label: '제1종 근린생활시설(탁구장·체육도장)', group: 7, clause: '건축법 시행령 별표 1 제3호 마목' }, over: { code: 'sports_use', label: '운동시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제13호 가목' }, ledgerRegex: /탁구장|체육도장|운동시설/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '탁구장·체육도장은 500㎡ 미만 [제1종 근린생활시설(제3호 마목)] 해당 — 500㎡ 이상이면 운동시설(5군) 용도변경 허가 필수',
            adaRule: { threshold: 500, label: '운동시설(500㎡ 이상) 전환 시 편의시설 확인 (별표 1 제2호 차목: 체육관·운동장 500㎡↑ 기준 · 체육도장 적용 여부 구청 확인)', law: '장애인등편의법 시행령 별표 1 제2호 차목' },
            schoolZoneRule: 'none',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「건축법 시행령」 별표 1 제3호 마목: 탁구장·체육도장은 500㎡ 미만 [제1종 근린생활시설]로 제1종일반주거·자연녹지 등에서도 입지 폭이 넓음',
                '「체육시설법 시행규칙」 별표 5: 운동전용면적 300㎡ 이하 체육지도자 1명 / 300㎡ 초과 2명 이상 배치(업자 직접 지도 시 생략 가능), 바닥 충격완화 매트·천장 높이 및 하층 층간소음 사전 점검 필수',
                '어린이 대상 도장의 경우 어린이통학버스 신고 및 안전요원 기준 확인'
            ]
        },
        {
            id: 'screen_golf',
            group: '미용 · 운동 · 체육',
            label: '스크린골프 · 실내골프연습장',
            keywords: ['스크린골프', '골프연습장', '실내골프', '골프존', '파크골프', '가상체험'],
            fireBizId: 'screen_golf',
            authority: '관할 구청 문화체육과 (체육시설업 담당)',
            permitType: '신고 체육시설업(골프연습장업/가상체험 체육시설업) 신고 (「체육시설법」 제20조)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(골프연습장)', group: 7, clause: '건축법 시행령 별표 1 제4호 파목' }, over: { code: 'sports_use', label: '운동시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제13호 가목' }, ledgerRegex: /골프연습|체력단련|당구|볼링|테니스|놀이형|운동시설/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 500㎡ 미만 근생이라도 [골프연습장(제4호 파목)]은 건축물대장 기재내용 변경 신청 필수! (500㎡↑은 운동시설 용도변경 허가)',
            adaRule: { threshold: 500, label: '운동시설(500㎡ 이상) 전환 시 편의시설 확인 (별표 1 제2호 차목: 체육관·운동장 500㎡↑ 기준 · 골프연습장 적용 여부 구청 확인)', law: '장애인등편의법 시행령 별표 1 제2호 차목' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「건축법 시행령」 제14조 제4항 단서: 근생 내 변경이라도 [골프연습장]은 건축물대장 기재내용 변경 신청 필수 (합계 500㎡↑은 운동시설 용도변경 허가)',
                '★ 「다중이용업소법 시행령」 제2조 제7호의4: 1개 이상 구획된 룸(실)이 있는 스크린골프장은 층·면적 무관 다중이용업소 → 안전시설등 완비증명서·방염·화재배상책임보험 필수',
                '층고(보 하단 기준 최소 3.0~3.3m 이상 권장), 기둥 간격, 타구 소음·진동 차음 및 부설주차장 여유 대수 현장 실측 필수'
            ]
        },
        {
            id: 'billiards',
            group: '미용 · 운동 · 체육',
            label: '당구장',
            keywords: ['당구장', '당구', '포켓볼'],
            fireBizId: 'office',
            authority: '관할 구청 문화체육과 (체육시설업 담당)',
            permitType: '신고 체육시설업(당구장업) 신고 (「체육시설법」 제20조)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(당구장)', group: 7, clause: '건축법 시행령 별표 1 제4호 파목' }, over: { code: 'sports_use', label: '운동시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제13호 가목' }, ledgerRegex: /당구|체력단련|골프연습|볼링|테니스|운동시설/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '500㎡ 미만 제2종근생 / 500㎡ 이상 운동시설(영업시설군 5호) 용도변경 허가 필수',
            adaRule: { threshold: 500, label: '운동시설(500㎡ 이상) 전환 시 편의시설 확인 (별표 1 제2호 차목: 체육관·운동장 500㎡↑ 기준 · 당구장 적용 여부 구청 확인)', law: '장애인등편의법 시행령 별표 1 제2호 차목' },
            schoolZoneRule: 'none',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '동일 건축물 제4호 파목 체육활동 시설 합계 500㎡ 미만 제2종근생 / 500㎡ 이상 [운동시설] 용도변경 허가 필수',
                '당구장은 현행 「교육환경 보호에 관한 법률」 제9조 금지업종에서 제외되어 있으며, 「국민건강증진법」상 전면 금연구역(흡연실 별도 설치 시 기준 준수)',
                '음료·주류 판매 겸업 시 별도 휴게/일반음식점 신고 가능 여부 구청 확인'
            ]
        },

        // 5. 게임 · 노래 · 다중생활 · 놀이
        {
            id: 'singing_room',
            group: '게임 · 노래 · 다중생활 · 놀이',
            label: '노래연습장 · 코인노래방',
            keywords: ['노래연습장', '노래방', '코인노래방', '코노'],
            fireBizId: 'singing_room',
            authority: '관할 구청 문화체육과 (문화예술팀)',
            permitType: '노래연습장업 등록 (「음악산업진흥법」 제18조)',
            useRule: { kind: 'fixed', req: { code: 'geun2', label: '제2종 근린생활시설(노래연습장)', group: 7, clause: '건축법 시행령 별표 1 제4호 러목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 근생 내 변경이라도 [노래연습장(제4호 러목)]은 건축물대장 기재내용 변경 신청 필수',
            adaRule: { threshold: null, applicable: false, label: '「장애인등편의법 시행령」 별표 1 편의시설 의무 설치 대상시설 아님 (단, 음악산업법상 통로폭·출입문 기준 확인)', law: '장애인등편의법 시행령 별표 1 · 음악산업진흥법 시행규칙' },
            schoolZoneRule: 'no_kinder_univ',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「교육환경 보호에 관한 법률」 제9조 제24호: 초·중·고 경계 절대보호구역(50m) 절대 금지, 상대보호구역(200m) 교육환경보호위원회 심의 필수 (유치원·대학은 제외)',
                '★ 「건축법 시행령」 제14조 제4항 단서: 근생 내 변경이라도 건축물대장 [노래연습장] 기재내용 변경 신청 필수',
                '★ 층·면적 무관 다중이용업소 → 안전시설등 완비증명서(지하층 간이스프링클러 필수)·방염·화재배상책임보험·안전교육 필수',
                '「음악산업진흥법」: 통로 유효폭·방음시설·투명유리창(1㎡ 이상) 설치 기준 및 주류 판매·접대부 고용 엄격 금지, 동일 건물 내 학교교과교습학원 존재 시 교육청 협의 필요(학원법 제5조③)'
            ]
        },
        {
            id: 'pc_room',
            group: '게임 · 노래 · 다중생활 · 놀이',
            label: 'PC방 · 인터넷컴퓨터게임시설제공업',
            keywords: ['PC방', '피시방', '피씨방', '게임방', '게임제공업', '오락실', '인형뽑기'],
            fireBizId: 'pc_room',
            authority: '관할 구청 문화체육과 (게임업 담당)',
            permitType: '인터넷컴퓨터게임시설제공업 등록 (「게임산업진흥법」 제26조 제2항)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(인터넷컴퓨터게임시설제공업소)', group: 7, clause: '건축법 시행령 별표 1 제4호 사목' }, over: { code: 'sales_use', label: '판매시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제7호' }, ledgerRegex: /게임제공|인터넷컴퓨터|가상현실/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 500㎡ 미만 근생이라도 [인터넷컴퓨터게임시설제공업소(제4호 사목)] 기재내용 변경 신청 필수 (500㎡↑ 판매시설 용도변경 허가)',
            adaRule: { threshold: 1000, label: '판매시설(1,000㎡↑) 해당 시 장애인 편의시설 의무 (근생 규모는 별표 1 의무대상 아님)', law: '장애인등편의법 시행령 별표 1 마목' },
            schoolZoneRule: 'no_kinder_univ',
            sewageRisk: 'medium',
            twoStairRule: 'pc_3f_300',
            keyChecklist: [
                '★ 「교육환경 보호에 관한 법률」 제9조 제19호: 초·중·고 경계 절대보호구역(50m) 금지, 상대보호구역(200m) 심의 필수 (유치원·대학 제외)',
                '★ 「건축법 시행령」 별표 1 제4호 사목: 동일 건축물 합계 500㎡ 미만 제2종근생 / 500㎡ 이상 [판매시설(5군)] — 근생 내 변경이라도 제14조 제4항 단서로 기재내용 변경 신청 필수',
                '★ 1층 외부 직접 출입 단층 일반 PC방은 다중이용업 제외이나, 2층↑·지하층·복합유통게임제공업은 완비증명 필수 (휴게음식점 겸업 시 별도 영업신고 및 정화조 확인)',
                '대용량 전기 수전용량(PC 대수×0.5~0.7kW + 냉난방), 「건축법 시행령」 제34조 제2항 제2호상 3층↑ 300㎡↑(판매시설 전환 시 200㎡↑) 시 직통계단 2개소 확인'
            ]
        },
        {
            id: 'gosiwon',
            group: '게임 · 노래 · 다중생활 · 놀이',
            label: '고시원 · 다중생활시설 · 리빙텔',
            keywords: ['고시원', '고시텔', '원룸텔', '리빙텔', '다중생활시설', '미니룸'],
            fireBizId: 'gosiwon',
            authority: '관할 구청 건축과 (용도변경) + 관할 소방서 (완비증명)',
            permitType: '건축물 용도변경 허가 + 다중이용업 안전시설등 완비증명',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'gosiwon_use', label: '제2종 근린생활시설 중 다중생활시설 (★영업시설군 5호!)', group: 5, clause: '건축법 시행령 별표 1 제4호 거목 · 제14조 제5항 제5호' }, over: { code: 'lodging_use', label: '숙박시설 (다중생활시설 · 영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제15호 다목' }, ledgerRegex: /다중생활|고시원/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '★ 중개사고 주의! 고시원(다중생활시설)은 제2종근생이더라도 「건축법 시행령」 제14조 제5항상 [영업시설군(5호)]이므로 일반 근생(7호)·업무(8호)에서 변경 시 [상위군 용도변경 허가] 필수!',
            adaRule: { threshold: null, applicable: false, label: '다중생활시설(고시원) 자체는 별표 1 의무대상 아님 (단, 일반숙박·생활숙박시설 30실↑ 전환 시 별표 1 제2호 타목(1) 의무 적용)', law: '장애인등편의법 시행령 별표 1 제2호 타목 (1)' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 중개사고 최다 주의: 일반 근생(7군) → 고시원(다중생활시설, 5군)은 같은 근생이 아니라 [상위 시설군 용도변경 허가] 대상! (동일 건물 합계 500㎡ 이상은 숙박시설)',
                '★ 「대구광역시 건축 조례」 제36조·별표 3 & 국토교통부 「다중생활시설 건축기준」: 고시원(5실 이상) 인접대지경계선 [1m 이상] 이격, 실별 최소 면적(화장실 제외 7㎡↑), 창문·채광, 복도 폭, 지하층 금지 기준 필수 확인',
                '★ 층·면적 무관 다중이용업소 → 완비증명 + 간이스프링클러(1층 외부직접출입 단서 제외) + 방염 + 화재배상책임보험 필수',
                '호실별 샤워·화장실 설치 시 정화조 용량 증설, 하수도 원인자부담금 및 부설주차장 추가 확보(주차장법) 이슈 반드시 사전 검토'
            ]
        },
        {
            id: 'kids_cafe',
            group: '게임 · 노래 · 다중생활 · 놀이',
            label: '키즈카페 · 실내 어린이놀이시설',
            keywords: ['키즈카페', '키즈', '어린이놀이시설', '실내놀이터', '트램펄린', '방방'],
            fireBizId: 'kids_cafe',
            authority: '관할 구청 문화체육과(기타테마파크업) + 위생과(음식점 겸업 시) + 소방서',
            permitType: '기타테마파크업(구 기타유원시설업) 신고 / 어린이놀이시설 설치검사 + 식품접객업 신고(겸업 시)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(놀이형시설)', group: 7, clause: '건축법 시행령 별표 1 제4호 파목' }, over: { code: 'sports_use', label: '운동시설 · 위락(테마파크)시설', group: 5, clause: '건축법 시행령 별표 1 제13호·제16호' }, ledgerRegex: /놀이형|키즈|유원시설|테마파크/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 근생 내 변경이라도 [놀이형시설(제4호 파목)]은 건축물대장 기재내용 변경 신청 필수 (500㎡↑ 상위군 허가)',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '음식점 겸업 50㎡ 이상 시 장애인 편의시설 대상 (2022.5.1↑ 신축·용도변경 적용 / 기존 건물 단순 입점 비소급)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호(2022.5.1)' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「건축법 시행령」 제14조 제4항 단서: [놀이형시설(기타테마파크업)]은 근생 상호 변경이라도 건축물대장 기재내용 변경 신청 필수',
                '「다중이용업소법 시행규칙」 제2조 제5호: 키즈카페는 층·면적 무관 다중이용업소 → 완비증명서·방염·화재배상책임보험 필수',
                '「어린이놀이시설 안전관리법」: 놀이기구 설치검사 합격증·안전관리자 교육·배상책임보험 가입 필수, 음식 제공 시 휴게/일반음식점 별도 영업신고'
            ]
        },

        // 6. 반려동물 · 판매 · 사무 · 전문
        {
            id: 'vet_clinic',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '동물병원',
            keywords: ['동물병원', '수의사', '애견병원', '반려동물병원'],
            fireBizId: 'office',
            authority: '관할 시·군·구청 (축산과 / 동물보호팀)',
            permitType: '동물병원 개설신고 (「수의사법」 제17조)',
            useRule: { kind: 'threshold', threshold: 300, under: { code: 'geun1', label: '제1종 근린생활시설(동물병원)', group: 7, clause: '건축법 시행령 별표 1 제3호 카목' }, over: { code: 'geun2', label: '제2종 근린생활시설(동물병원)', group: 7, clause: '건축법 시행령 별표 1 제4호 차목' }, ledgerRegex: /동물병원|동물미용|동물위탁/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '동일 건축물 합계 300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생 — 근생 상호 변경 예외 범위이나 구청 개설신고 시 용도 확인 권장',
            adaRule: { threshold: 300, is2024NewTarget: true, legacyThreshold: null, label: '제2종근생 동물병원(300㎡ 이상): 2025.3.20/9.20 신축·허가부터 의무 (기존 건물은 부칙 제34892호 제3조 비소급)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (5) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「건축법 시행령」 별표 1 제3호 카목·제4호 차목: 동일 건축물 합계 300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생',
                '「수의사법」 제17조: 수의사 면허 필수, 진료실·입원실·수술실 등 시설 및 진단용 방사선 발생장치(X-ray) 설치 시 별도 신고·방사선 차폐 기준 충족',
                '동물 소음·악취 민원 방지를 위한 방음·환기 설비 및 의료폐기물 처리 계약, 집합건물 관리규약상 반려동물 업종 제한 여부 확인 필수'
            ]
        },
        {
            id: 'pet_salon',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '애견미용실 · 동물위탁관리업 (애견호텔·유치원)',
            keywords: ['애견미용', '동물미용', '애견호텔', '애견유치원', '반려동물', '펫샵', '동물위탁', '강아지미용'],
            fireBizId: 'retail',
            authority: '관할 시·군·구청 (동물보호팀 / 축산과)',
            permitType: '동물미용업·동물위탁관리업 등록 (「동물보호법」 제73조)',
            useRule: { kind: 'threshold', threshold: 300, under: { code: 'geun1', label: '제1종 근린생활시설(동물미용·위탁)', group: 7, clause: '건축법 시행령 별표 1 제3호 카목' }, over: { code: 'geun2', label: '제2종 근린생활시설(동물미용·위탁)', group: 7, clause: '건축법 시행령 별표 1 제4호 차목' }, ledgerRegex: /동물병원|동물미용|동물위탁/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '동일 건축물 합계 300㎡ 미만 제1종근생 / 300㎡ 이상 제2종근생 (건축법 시행령 별표 1)',
            adaRule: { threshold: 300, is2024NewTarget: true, legacyThreshold: null, label: '제2종근생 동물미용·위탁(300㎡ 이상): 2025.3.20/9.20 신축·허가부터 의무 (기존 건물은 부칙 제34892호 제3조 비소급)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (5) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「동물보호법」 제73조: 동물미용업·동물위탁관리업은 영업 개시 전 구청 등록 필수 (미용실·욕조·급배수·소독장비·CCTV 설치 의무 등 법정 시설기준 충족)',
                '주거복합·상가 건물 입점 시 개 짖음(소음)·털·냄새 민원 및 관리규약 제한 여부를 계약 전 임대인·관리사무소에 반드시 서면 확인',
                '욕조 급배수·털 걸름망(배관 막힘 방지) 및 300㎡ 이상 시 장애인 편의시설 기준 확인'
            ]
        },
        {
            id: 'real_estate_office',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '공인중개사사무소 (부동산)',
            keywords: ['공인중개사', '부동산', '중개사무소', '부동산사무실'],
            fireBizId: 'office',
            authority: '관할 시·군·구청 (토지정보과 / 부동산관리팀)',
            permitType: '중개사무소 개설등록 (「공인중개사법」 제9조 · 시행령 제13조)',
            useRule: { kind: 'multi_tier', tiers: [{ max: 30, code: 'geun1', label: '제1종 근린생활시설(부동산중개사무소)', group: 7, clause: '건축법 시행령 별표 1 제3호 자목' }, { max: 500, code: 'geun2', label: '제2종 근린생활시설(부동산중개사무소)', group: 7, clause: '건축법 시행령 별표 1 제4호 하목' }, { max: Infinity, code: 'office_use', label: '업무시설 (주거업무시설군 8호)', group: 8, clause: '건축법 시행령 별표 1 제14호 나목' }], ledgerRegex: /사무소|금융업소|부동산중개|업무시설/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '30㎡↓ 1종근생 / 30~500㎡ 2종근생 / 500㎡↑ 업무시설 — 건축물대장상 근생·업무시설 확보 필수 (가설건축물·주택 불가)',
            adaRule: { threshold: 500, label: '업무시설(500㎡ 이상) 해당 시 장애인 편의시설 의무', law: '장애인등편의법 시행령 별표 1 카목' },
            schoolZoneRule: 'none',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '「공인중개사법 시행령」 제13조: 건축물대장에 기재된 건물(가설건축물대장 제외!)에 소유·전세·임대차·사용대차 사용권 확보 필수 (주택 용도 불가, 근생·업무시설 필수)',
                '공인중개사 자격증, 실무교육 수료증(1년 이내), 업무보증(개인 2억 / 법인 4억 원 이상) 설정 및 옥외광고물 실명 표기 준수',
                '위반건축물 여부에 따라 관할 구청 개설등록이 반려될 수 있으므로 건축물대장 사전 확인 필수'
            ]
        },
        {
            id: 'convenience_tobacco',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '편의점 · 담배소매인 지정 (GS25·CU·세븐·이마트24)',
            keywords: ['편의점', '담배소매인', '담배', '담배권', '담배판매', 'GS25', 'CU', '세븐일레븐', '이마트24', '미니스톱', '편의점창업'],
            fireBizId: 'retail',
            authority: '관할 구·군청 경제과/일자리청년과(담배소매인) · 위생과(즉석조리/휴게음식점) · 세무서',
            permitType: '담배소매인 지정 (「담배사업법」 제16조 · 시행규칙 제7조의3 · 대구 구·군 규칙)',
            useRule: { kind: 'threshold', threshold: 1000, under: { code: 'geun1', label: '제1종 근린생활시설(소매점·편의점)', group: 7, clause: '건축법 시행령 별표 1 제3호 가목' }, over: { code: 'sales_use', label: '판매시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제7호' }, ledgerRegex: /소매점|판매시설|상점/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '동일 건축물 소매점 합계 1,000㎡ 미만 제1종근생 / 1,000㎡↑ 판매시설(5군) — 「담배사업법 시행규칙」 제7조의3에 따라 적법 건축물 점포 필수(위반·가설건축물 불가)',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '소매점·편의점 50㎡ 이상 시 편의시설 의무 (2022.5.1↑ 신축·용도변경 적용 / 기존 근생 단순 입점 50~299㎡ 비소급)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호(2022.5.1)' },
            schoolZoneRule: 'none',
            tobaccoCheck: 'primary',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 중개사고 TOP 1: 편의점 매출의 핵심인 [담배소매인 지정]은 관할 구·군 규칙상 기존 소매인 영업소와 [50m 이상(외벽~외벽 보행자 최단거리)] 이격 필수! 계약 전 구청 담당부서 거리 실측 조회 및 "담배소매인 지정 불가 시 계약 해제" 특약 필수!',
                '★ 구내소매인(거리제한 예외) 확인: ① 6층 이상·연면적 2,000㎡ 이상 건축물(내부 출입구) 또는 ② 건축물 내벽 기준 실매장면적 100㎡ 이상(슈퍼·편의점) 등은 구내소매인 지정 가능 여부 확인 (구·군별 세부 출입구 요건 확인 필수)',
                '★ 「담배사업법 시행규칙」 제7조의3 부적당 장소 금지: 약국·병의원, 문구점·게임장·만화방 등 청소년 주로 이용 장소, 무허가·위반건축물·가설건축물, 주유소 내 미용도변경 점포는 담배소매인 지정 불가',
                '편의점 내 즉석조리(어묵·치킨·커피머신·취식테이블) 운영 시 구청 위생과 [휴게음식점] 별도 영업신고 및 정화조·급배수 확인 + 2022.5.1↑ 신축·용도변경 50㎡↑ 장애인 편의시설 확인'
            ]
        },
        {
            id: 'retail',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '소매점 · 마트 · 슈퍼 · 잡화 · 의류 · 무인점포',
            keywords: ['소매점', '마트', '슈퍼', '옷가게', '의류', '잡화', '꽃집', '안경원', '휴대폰', '무인', '무인아이스크림', '문구점', '화장품', '판매점'],
            fireBizId: 'retail',
            authority: '세무서(사업자등록) / 담배 판매 시 구청 / 즉석조리·식품: 위생과',
            permitType: '자유업(사업자등록) · 품목별 개별 신고(담배소매인/안경업소/휴게음식점 등)',
            useRule: { kind: 'threshold', threshold: 1000, under: { code: 'geun1', label: '제1종 근린생활시설(소매점)', group: 7, clause: '건축법 시행령 별표 1 제3호 가목' }, over: { code: 'sales_use', label: '판매시설 (영업시설군 5호)', group: 5, clause: '건축법 시행령 별표 1 제7호' }, ledgerRegex: /소매점|판매시설|상점/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '동일 건축물 소매점 합계 1,000㎡ 미만 제1종근생 / 1,000㎡ 이상 [판매시설(5군)] 상위군 용도변경 허가 필수',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '소매점 50㎡ 이상 시 편의시설 의무 (2022.5.1↑ 신축·용도변경 적용 / 기존 근생 단순 입점 50~299㎡ 비소급)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호(2022.5.1)' },
            schoolZoneRule: 'none',
            tobaccoCheck: 'advisory',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '동일 건축물 소매점 합계 1,000㎡ 미만 제1종근생 / 1,000㎡ 이상 [판매시설(영업시설군 5호)] 용도변경 허가 필수',
                '담배 판매(마트·슈퍼·편의점) 겸업 시: 관할 대구 구·군 담배소매인 지정기준 규칙상 이격거리(50m 이상 · 내벽 실매장 100㎡↑ 구내 예외) 사전 조회 필수',
                '안경원(보건소 안경업소 개설등록), 의료기기 판매(구청 신고), 즉석조리(휴게음식점 신고) 등 취급 품목별 개별 인허가 확인',
                '★ 장애인 편의시설 팩트(부칙 제32607호): 2022.5.1 이전 기존 근생 건물에 용도변경·대수선 없이 50~299㎡ 소매점 단순 입점 시 50㎡ 기준 비소급(종전 300㎡↑ 적용) · 2022.5.1 이후 신축 또는 용도변경·대수선 시 50㎡↑ 적용'
            ]
        },
        {
            id: 'office',
            group: '반려동물 · 판매 · 사무 · 전문',
            label: '일반 사무실 · 법인 오피스 · 세무/법무/노무 사무소',
            keywords: ['사무실', '사무소', '오피스', '법인', '세무사', '회계사', '변호사', '법무사', '노무사', '보험', '금융', '스타트업', 'IT', '디자인'],
            fireBizId: 'office',
            authority: '관할 세무서 (사업자등록)',
            permitType: '사업자등록 (전문자격 사무소는 소속 협회·관청 개업신고)',
            useRule: { kind: 'multi_tier', tiers: [{ max: 30, code: 'geun1', label: '제1종 근린생활시설(사무소)', group: 7, clause: '건축법 시행령 별표 1 제3호 자목' }, { max: 500, code: 'geun2', label: '제2종 근린생활시설(사무소)', group: 7, clause: '건축법 시행령 별표 1 제4호 하목' }, { max: Infinity, code: 'office_use', label: '업무시설 (주거업무시설군 8호)', group: 8, clause: '건축법 시행령 별표 1 제14호 나목' }], ledgerRegex: /사무소|금융업소|부동산중개|업무시설/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '30㎡↓ 1종근생 / 30~500㎡ 2종근생 / 500㎡↑ 업무시설(8군) — 근생(7군)에서 업무시설(8군)은 하위군 용도변경 신고 대상',
            adaRule: { threshold: 500, label: '일반업무시설(500㎡ 이상) 해당 시 장애인 편의시설 의무 (별표 1)', law: '장애인등편의법 시행령 별표 1 카목 (2)' },
            schoolZoneRule: 'none',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '동일 건축물 일반업무시설(사무소 등) 합계 30㎡ 미만 제1종근생, 30~500㎡ 미만 제2종근생, 500㎡ 이상 [업무시설(주거업무시설군 8호)]',
                '주택(단독·공동주택) 용도 공간에 일반 법인·사업자등록 및 영업 시 무단 용도변경(위반건축물) 처분 대상이 되므로 근생·업무시설 용도 확인 필수',
                '지식산업센터 입주 시 「산업집적법」상 입주가능 업종(제조·지식산업·정보통신 등) 해당 여부 관리공단 사전 확인 필수',
                '칸막이·회의실 구획 공사 시 기존 천장 감지기·스프링클러 헤드 가림 여부 및 냉난방기 실외기·전기 용량 확인'
            ]
        },

        // 7. 특수 다중이용업 · 위생 · 문화 · 산업 (기존 소방·완비증명 업종 100% 통합!)
        {
            id: 'escape_room',
            group: '특수 다중이용 · 문화 · 산업',
            label: '방탈출카페',
            keywords: ['방탈출', '방탈출카페', '이스케이프'],
            fireBizId: 'escape_room',
            authority: '관할 소방서(완비증명) · 관할 세무서(사업자등록) · 위생과(음료 겸업 시)',
            permitType: '자유업 + 다중이용업 안전시설등 완비증명 필수 (「다중이용업소법 시행규칙」 제2조 4호)',
            useRule: { kind: 'fixed', req: { code: 'geun2', label: '제2종 근린생활시설(놀이형·일반 근생)', group: 7, clause: '건축법 시행령 별표 1 제4호' } },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '제1·2종 근생 상호 변경 범위이나, 다중이용업 완비증명 시 관할 소방서·구청에 밀폐 구획실·비상개폐장치 사전 도면 협의 필수',
            adaRule: { threshold: null, applicable: false, label: '별표 1 일반 의무시설 아님 (단, 휴게음식점 50㎡↑ 겸업 시 신축·용도변경 적용)', law: '장애인등편의법 시행령 별표 1' },
            schoolZoneRule: 'none',
            sewageRisk: 'low',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「다중이용업소법 시행규칙」 제2조 제4호: 방탈출카페는 층수·면적과 무관하게 다중이용업소 해당 → 영업 전 소방 안전시설등 완비증명서 필수!',
                '구획된 밀폐 룸(테마방)마다 화재감지기·비상벨·유도등·피난안내도 및 정전 시 자동 잠금해제 장치 설치 여부 필수 확인',
                '지하층 입점 시 간이스프링클러설비(캐비닛형 포함) 의무, 방염성능검사·화재배상책임보험·소방안전교육 완료 필수'
            ]
        },
        {
            id: 'comic_cafe',
            group: '특수 다중이용 · 문화 · 산업',
            label: '만화카페 (50㎡ 이상 다중이용업)',
            keywords: ['만화카페', '만화방', '코믹카페', '북카페'],
            fireBizId: 'comic_cafe',
            authority: '구청 위생과(휴게음식점 겸업 시) + 관할 소방서(50㎡↑ 완비증명)',
            permitType: '휴게음식점 영업신고 / 도서대여업 + 50㎡↑ 다중이용업 완비증명 (시행규칙 제2조 6호)',
            useRule: { kind: 'threshold', threshold: 300, under: { code: 'geun1', label: '제1종 근린생활시설(휴게음식점·소매점)', group: 7, clause: '건축법 시행령 별표 1 제3호 가·나목' }, over: { code: 'geun2', label: '제2종 근린생활시설(휴게음식점)', group: 7, clause: '건축법 시행령 별표 1 제4호 아목' }, ledgerRegex: /휴[게계]음식점|만화/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '근생 내 변경 범위이나, 다수의 구획실·벌집형 입체 구조물 설치 및 휴게음식점 겸업 시 소방·정화조 사전 확인 필수',
            adaRule: { threshold: 50, legacyThreshold: 300, is2022Expanded50: true, label: '휴게음식점 겸업 50㎡↑ (2022.5.1↑ 신축·용도변경 적용 / 기존 근생 단순 입점 50~299㎡ 비소급)', law: '장애인등편의법 시행령 별표 1 · 부칙 제32607호' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「다중이용업소법 시행규칙」 제2조 제6호: 구획실·입체 구조물(벌집방 등) 또는 휴게음식점을 갖춘 만화카페는 바닥면적 합계 [50㎡ 이상]이면 층수 무관 다중이용업소(완비증명·방염·화재배상책임보험 필수)!',
                '입체 구조물(2층 다락형 벌집방) 설치 시 내부 감지기·스프링클러 살수장애 해소 및 건축법상 불법 복층(위반건축물) 해당 여부 사전 확인 필수',
                '「담배사업법 시행규칙」 제7조의3상 만화방은 청소년 주로 이용 장소로 담배소매인 지정 불가(인접 점포도 독립 구획 확인)'
            ]
        },
        {
            id: 'bathhouse',
            group: '특수 다중이용 · 문화 · 산업',
            label: '목욕장 · 찜질방 · 사우나',
            keywords: ['목욕탕', '목욕장', '찜질방', '사우나', '스파', '발한실'],
            fireBizId: 'bathhouse',
            authority: '관할 구청 위생과(공중위생팀) + 관할 소방서(찜질·발한 설비 시)',
            permitType: '공중위생영업(목욕장업) 신고 (「공중위생관리법」 제3조)',
            useRule: { kind: 'fixed', req: { code: 'geun1', label: '제1종 근린생활시설(목욕장)', group: 7, clause: '건축법 시행령 별표 1 제3호 다목 (면적 무관)' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 제1·2종 근생 내 변경이라도 [목욕장(제3호 다목)]은 건축물대장 기재내용 변경 신청 필수!',
            adaRule: { threshold: 300, label: '목욕장 바닥면적 합계 300㎡ 이상 시 장애인 편의시설 의무 (별표 1 제2호 가목 4 · 2022.5.1 이전 기존 동일용도 단순 승계는 종전 500㎡↑ 유지)', law: '장애인등편의법 시행령 별표 1 제2호 가목 (4) · 비고 2' },
            schoolZoneRule: 'none',
            sewageRisk: 'high',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「건축법 시행령」 제14조 제4항 단서: 근생 상호 변경 예외에서 [목욕장]은 제외 → 반드시 건축물대장 기재내용 변경 신청 필수!',
                '★ 「다중이용업소법 시행령」 제2조 제4호: 전용 찜질방(발한 설비)은 규모 무관 다중이용업소, 물 목욕탕+발한실 겸업은 발한 부분 수용인원 100명↑ 시 완비증명 필수',
                '★ 「장애인등편의법 시행령」 별표 1 제2호 가목 (4): 목욕장은 동일 건축물 합계 [300㎡ 이상] 시 장애인 편의시설 의무 대상!',
                '대용량 급배수·보일러·방수·정화조 용량 및 하수도 원인자부담금(대구시 하수도 조례 제17조 — 초고위험) 사전 산정 필수'
            ]
        },
        {
            id: 'massage',
            group: '특수 다중이용 · 문화 · 산업',
            label: '안마시술소 · 안마원',
            keywords: ['안마시술소', '안마원', '안마', '시각장애인안마'],
            fireBizId: 'massage',
            authority: '관할 시·군·구청 (보건소 의약과) + 관할 소방서(완비증명)',
            permitType: '안마시술소/안마원 개설신고 (「의료법」 제82조 · 시행규칙)',
            useRule: { kind: 'fixed', req: { code: 'geun2', label: '제2종 근린생활시설(안마시술소 · 단, 소규모 안마원은 제1종근생 제3호 라목)', group: 7, clause: '건축법 시행령 별표 1 제4호 러목 (안마원: 제3호 라목)' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 제1·2종 근생 내 변경이라도 [안마시술소(제4호 러목) · 안마원(제3호 라목)]은 건축물대장 기재내용 변경 신청 필수!',
            adaRule: { threshold: 0, is2024NewTarget: true, legacyThreshold: 500, label: '안마시술소 면적 무관 대상 (별표 1 제2호 나목 4 · 기존 건물은 부칙 제34892호 경과조치 확인)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (4) · 부칙 제34892호' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 대구시 도시계획 조례 제33~35조·제49조: 제1·2·3종 일반주거지역·전용주거·보전녹지·계획관리지역에서는 [안마시술소(제4호 러목)] 입지 불가! (단, 소규모 [안마원]은 제1종근생 제3호 라목이므로 구분 확인 필수)',
                '「의료법」 제82조: 시각장애인 안마사 자격인정 보유자만 개설 가능 (무자격 마사지·타이마사지 업소는 불법 개설 주의)',
                '「다중이용업소법 시행령」 제2조 제6호: 안마시술소는 층·면적 무관 다중이용업소(완비증명·방염·화재배상책임보험 필수 · 단, 의료법상 소규모 안마원 여부 소방서 확인)',
                '「장애인등편의법 시행령」 별표 1 제2호 나목 (4): 안마시술소는 편의시설 설치 대상시설(2024.9.19 개정 부칙 제34892호 경과조치 적용 여부 구청 확인)'
            ]
        },
        {
            id: 'cinema',
            group: '특수 다중이용 · 문화 · 산업',
            label: '영화상영관 · 비디오물감상실 · 소극장 · 공연장',
            keywords: ['영화관', '영화상영관', '비디오물감상실', 'DVD방', '멀티방', '소극장', '공연장'],
            fireBizId: 'cinema',
            authority: '관할 구청 문화체육과 + 관할 소방서(완비증명)',
            permitType: '영화상영관·비디오물감상실업 등록 (「영화비디오법」 제36·58조)',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(공연장·비디오물감상실)', group: 7, clause: '건축법 시행령 별표 1 제4호 가목 (500㎡ 미만)' }, over: { code: 'culture_use', label: '문화 및 집회시설(공연장 · 4군)', group: 4, clause: '건축법 시행령 별표 1 제5호 가목 (500㎡ 이상)' }, ledgerRegex: /문화|집회|공연장|영화|비디오/ },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '「건축법 시행령」 제14조 제4항 단서: 500㎡ 미만 근생 내 변경이라도 [공연장·비디오물감상실(제4호 가목)] 기재내용 변경 신청 필수 (500㎡↑은 문화 및 집회시설 4군 상위 용도변경 허가 필수!)',
            adaRule: { threshold: 0, is2024NewTarget: true, legacyThreshold: 300, label: '공연장(500㎡↓ 제2호 나목 3 / 500㎡↑ 다목 1): 2025.3.20/9.20 신축·허가부터 면적 무관 의무 (기존 건물은 종전 300㎡↑ 기준)', law: '장애인등편의법 시행령 별표 1 제2호 나목 (3) · 다목 (1) · 부칙 제34892호' },
            schoolZoneRule: 'strict_all',
            sewageRisk: 'medium',
            twoStairRule: 'cinema_any',
            keyChecklist: [
                '★ 「교육환경 보호에 관한 법률」 제9조: 비디오물감상실·복합영상물제공업(멀티방)은 학교 절대(50m)·상대(200m) 보호구역 제한 적용!',
                '★ 「건축법 시행령」 별표 1 제4호 가목·제5호 가목: 동일 건축물 합계 500㎡ 미만 [제2종 근생 공연장](기재내용 변경 필수), 500㎡ 이상 [문화 및 집회시설(4군)] 상위 용도변경 허가 필수!',
                '★ 「다중이용업소법 시행령」 제2조 제2호: 영화상영관·비디오물감상실·소극장은 층·면적 무관 다중이용업소 → 완비증명·방염·비상구·피난안내영상물 필수',
                '★ 「건축법 시행령」 제34조 제2항 제1호: 피난층 외의 층(2층 포함)에서 제2종근생 공연장은 [300㎡ 이상], 문화 및 집회시설은 [200㎡ 이상] 시 직통계단 2개소 필수!'
            ]
        },
        {
            id: 'sleep_colatec',
            group: '특수 다중이용 · 문화 · 산업',
            label: '수면방 · 콜라텍 · 전화방 · 화상대화방',
            keywords: ['수면방', '콜라텍', '전화방', '화상대화방', '성인콜라텍', '무도장'],
            fireBizId: 'sleep_colatec',
            authority: '관할 구청(업종별 담당과) + 관할 소방서(완비증명)',
            permitType: '다중이용업 안전시설등 완비증명 필수 (「다중이용업소법 시행령」 제2조)',
            useRule: { kind: 'fixed', req: { code: 'amuse_use', label: '위락시설 (또는 제2종 근생 · 업종별 대장 용도 확인)', group: 4, clause: '건축법 시행령 별표 1 제16호 / 제4호' } },
            needsLedgerEntryChangeInGeun: true,
            ledgerEntryChangeReason: '무도장·콜라텍 등 위락시설(4군) 용도 필요 시 근생(7군)·업무(8군)에서 [상위 시설군 용도변경 허가] 필수',
            adaRule: { threshold: null, applicable: false, label: '별표 1 의무시설 아님 (단, 위락·다중이용업 피난·출입 기준 준수)', law: '장애인등편의법 시행령 별표 1' },
            schoolZoneRule: 'strict_all',
            sewageRisk: 'medium',
            twoStairRule: 'any_200',
            keyChecklist: [
                '★ 「교육환경 보호에 관한 법률」 제9조: 전화방·화상대화방·무도장 등은 학교 절대(50m)·상대(200m) 보호구역 금지·심의 대상!',
                '★ 「다중이용업소법 시행령」 제2조: 층·면적 무관 다중이용업소 → 완비증명·간이스프링클러(수면방·전화방 등 별표 1의2)·방염·화재배상책임보험 필수',
                '위락시설(무도장 등) 해당 시 대구시 도시계획 조례 제37~40조상 상업지역에서도 주거지역과 50m 이상 이격 필수'
            ]
        },
        {
            id: 'factory_warehouse',
            group: '특수 다중이용 · 문화 · 산업',
            label: '공장 · 창고 · 작업장 · 제조업소',
            keywords: ['공장', '창고', '물류창고', '작업장', '제조업소', '제조업', '공방', '식품제조', '물류'],
            fireBizId: 'factory_warehouse',
            authority: '관할 구·군청 경제과/건축과 (공장등록 · 식품제조업 시 위생과)',
            permitType: '공장등록(건축면적 500㎡↑ 의무 · 「산업집적법」 제16조) / 제조업소 건축용도 확인',
            useRule: { kind: 'threshold', threshold: 500, under: { code: 'geun2', label: '제2종 근린생활시설(제조업소 · 배출시설 기준 충족 시)', group: 7, clause: '건축법 시행령 별표 1 제4호 너목 (500㎡ 미만)' }, over: { code: 'factory_use', label: '공장 · 창고시설 (산업 등 시설군 2호)', group: 2, clause: '건축법 시행령 별표 1 제17·18호' }, ledgerRegex: /공장|창고|제조업소|수리점|운수/ },
            needsLedgerEntryChangeInGeun: false,
            ledgerEntryChangeReason: '★ 500㎡ 미만 무배출 제조업소(제4호 너목)는 제2종근생이나 배출시설(대기/수질/소음·진동) 미해당 확인 필수, 500㎡↑ 공장·창고는 [산업등시설군 2호] 상위군 용도변경 허가 필수!',
            adaRule: { threshold: null, factoryEmployerRule: true, label: '「장애인고용촉진법」상 장애인고용의무 사업주(상시근로자 50명↑) 운영 공장 해당 시 의무 (별표 1 제2호 파목)', law: '장애인등편의법 시행령 별표 1 제2호 파목' },
            schoolZoneRule: 'none',
            sewageRisk: 'medium',
            twoStairRule: '3f_400',
            keyChecklist: [
                '★ 「건축법 시행령」 별표 1 제4호 너목: 500㎡ 미만 소규모 제조업소(공방·식품제조 등)는 대기/수질/소음·진동 배출시설 허가·신고 대상에 해당하지 않아야(또는 폐수 전량 위탁처리) 제2종근생 입점 가능!',
                '★ 「대구광역시 건축 조례」 제36조·별표 3: 500㎡↑ 공장·창고(전용·일반공업·산단 제외)는 준공업 건축선 1.5m·인접대지 1m / 기타지역 건축선 3m·인접대지 1.5m 이격 기준 확인',
                '산업단지(성서·서대구·달성·국가산단 등) 내 입주 시 관리공단 [입주계약] 및 업종코드(한국표준산업분류) 적합 여부 사전 조회 필수',
                '전기 수전용량(삼상 동력), 층고·지게차/화물차 진입 도로폭, 폐수·소음·악취 민원 및 「소방시설법」 특정소방대상물·위험물 저장 여부 확인 필수'
            ]
        }
    ];

    function getPermitBiz(bizId) {
        return PERMIT_BIZ_CATALOG.find(b => b.id === bizId) || PERMIT_BIZ_CATALOG[0];
    }

    function getFloorDef(floorId) {
        return FLOOR_OPTIONS.find(f => f.id === floorId) || FLOOR_OPTIONS[3];
    }

    /**
     * 자유 입력 업종 텍스트 -> 가장 정확한 법정 업종 ID 자동 매칭
     */
    function matchBizByKeyword(rawText) {
        const q = String(rawText || '').trim().toLowerCase();
        if (!q) return null;
        // 1) Exact keyword containment (prefer longest keyword match so "동물병원" beats "병원", "치과의원" beats "의원", "단란주점" beats "주점")
        let best = null;
        let bestLen = 0;
        for (const b of PERMIT_BIZ_CATALOG) {
            if (b.label.toLowerCase().includes(q) && q.length >= 2) {
                if (q.length + 5 > bestLen) {
                    best = b;
                    bestLen = q.length + 5;
                }
            }
            for (const kw of (b.keywords || [])) {
                const k = kw.toLowerCase();
                if (k.length < 2 && q !== k) continue;
                if (q.includes(k) || (q.length >= 2 && k.includes(q))) {
                    const score = q.includes(k) ? k.length + 3 : q.length;
                    if (score > bestLen) {
                        best = b;
                        bestLen = score;
                    }
                }
            }
        }
        return best;
    }

    /**
     * 건축물대장/토지이용계획확인원 용도지역 텍스트 -> 표준 zoningId 변환
     */
    function parseZoningIdFromText(raw) {
        const s = String(raw || '').replace(/\s+/g, '');
        if (!s) return '';
        if (/제?1종전용주거/.test(s)) return 'excl_res1';
        if (/제?2종전용주거/.test(s)) return 'excl_res2';
        if (/제?1종일반주거/.test(s)) return 'gen_res1';
        if (/제?2종일반주거/.test(s)) return 'gen_res2';
        if (/제?3종일반주거/.test(s)) return 'gen_res3';
        if (/일반주거/.test(s)) return 'gen_res_any';
        if (/준주거/.test(s)) return 'semi_res';
        if (/중심상업/.test(s)) return 'center_com';
        if (/일반상업/.test(s)) return 'gen_com';
        if (/근린상업/.test(s)) return 'near_com';
        if (/유통상업/.test(s)) return 'dist_com';
        if (/전용공업/.test(s)) return 'excl_ind';
        if (/일반공업/.test(s)) return 'gen_ind';
        if (/준공업/.test(s)) return 'semi_ind';
        if (/보전녹지/.test(s)) return 'pres_green';
        if (/생산녹지/.test(s)) return 'prod_green';
        if (/자연녹지/.test(s)) return 'nat_green';
        if (/계획관리/.test(s)) return 'plan_mgmt';
        return '';
    }

    /**
     * 현재 건축물대장 용도 문자열 -> CURRENT_USE_OPTIONS 코드 및 시설군 번호 판별
     */
    function parseCurrentUseCodeFromText(raw) {
        const s = String(raw || '').replace(/\s+/g, '');
        if (!s) return { code: '', group: 0, label: '' };
        if (/다중생활|고시원/.test(s)) return { code: 'gosiwon_use', group: 5, label: '제2종 근생(다중생활시설·영업시설군 5호)' };
        if (/위락시설/.test(s)) return { code: 'amuse_use', group: 4, label: '위락시설 (문화집회시설군 4호)' };
        if (/문화및집회|공연장|집회장|종교시설|종교집회장/.test(s)) return { code: 'culture_use', group: 4, label: '문화 및 집회·종교시설 (문화집회시설군 4호)' };
        if (/판매시설/.test(s)) return { code: 'sales_use', group: 5, label: '판매시설 (영업시설군 5호)' };
        if (/운동시설/.test(s)) return { code: 'sports_use', group: 5, label: '운동시설 (영업시설군 5호)' };
        if (/숙박시설/.test(s)) return { code: 'lodging_use', group: 5, label: '숙박시설 (영업시설군 5호)' };
        if (/의료시설|종합병원|요양병원|한방병원|치과병원|(?:^|[^가-힣])병원/.test(s)) return { code: 'med_use', group: 6, label: '의료시설 (교육및복지시설군 6호)' };
        if (/교육연구시설/.test(s)) return { code: 'edu_use', group: 6, label: '교육연구시설 (교육및복지시설군 6호)' };
        if (/노유자|아동관련|노인복지|어린이집|수련시설/.test(s)) return { code: 'welfare_use', group: 6, label: '노유자·수련시설 (교육및복지시설군 6호)' };
        if (/제?2종근린생활|2종근생/.test(s)) return { code: 'geun2', group: 7, label: '제2종 근린생활시설 (근린생활시설군 7호)' };
        if (/제?1종근린생활|1종근생/.test(s)) return { code: 'geun1', group: 7, label: '제1종 근린생활시설 (근린생활시설군 7호)' };
        if (/근린생활|근생/.test(s)) return { code: 'geun2', group: 7, label: '근린생활시설 (근린생활시설군 7호)' };
        if (/업무시설|오피스텔/.test(s)) return { code: 'office_use', group: 8, label: '업무시설 (주거업무시설군 8호)' };
        if (/단독주택|공동주택|다세대|다가구|연립|아파트|주택/.test(s)) return { code: 'housing_use', group: 8, label: '주택 (주거업무시설군 8호)' };
        if (/공장|창고|운수시설|위험물|장례/.test(s)) return { code: 'factory_use', group: 2, label: '공장·창고·운수시설 (산업등시설군 2호)' };
        // 전유부·층별현황에 "소매점"·"의원"·"사무실"·"휴계음식점(오타 포함)" 등 세부 용도만 기재된 경우 보정
        if (/소매점|이용원|미용원|산후조리원|조산원|탁구장|체육도장|휴[게계]음식점|제과점|약국|(?:^|[^가-힣])(?:의원|치과의원|한의원)/.test(s)) {
            return { code: 'geun1', group: 7, label: `제1종 근린생활시설(${raw}) (근린생활시설군 7호)` };
        }
        if (/일반음식점|단란주점|노래연습장|독서실|체력단련장|골프연습장|당구장|게임제공|인터넷컴퓨터|사무소|사무실|금융업소|부동산중개|학원|교습소|동물병원|동물미용/.test(s)) {
            return { code: 'geun2', group: 7, label: `제2종 근린생활시설(${raw}) (근린생활시설군 7호)` };
        }
        if (/자동차관련|주차장|기계실|전기실|보일러실|대피실|방재실|휀룸|고가수조|차로|계단실|HALL/i.test(s)) {
            return { code: 'ancillary_use', group: 1, label: `주차장·기계실 등 부속/자동차시설 (${raw})` };
        }
        return { code: '', group: 0, label: raw };
    }

    /**
     * 국토계획법 시행령 별표 2~20 + 대구광역시 도시계획 조례 제31~49조 (2026.05.11 시행) 원문 기준 용도지역 적합성 판정
     */
    function evaluateZoningCompatibility(zoningId, requiredUseCode, biz, groundFloors, zoningText, combinedSameUseSqm) {
        const sqm = Number(combinedSameUseSqm) || 0;
        if (!zoningId) {
            if (zoningText) {
                return {
                    level: 'warn',
                    badge: '별도 용도지역 조례 확인',
                    title: `대장 표기 용도지역 [${zoningText}] — 대구시 도시계획조례 허용 여부 확인 필수`,
                    detail: `추출된 용도지역(${zoningText})은 보전·생산관리·농림·자연환경보전 등 특수 용도지역이거나 복합 지정일 수 있습니다. 토지이용계획확인원 및 「국토계획법 시행령」·「대구광역시 도시계획 조례」로 [${biz.label}] 입지 가능 여부를 사전 확인하세요.`,
                    daeguClause: ''
                };
            }
            return {
                level: 'info',
                badge: '용도지역 미입력',
                title: '용도지역 입지 가능 여부 (토지이용계획확인원·건축물대장 확인 필요)',
                detail: '토지이용계획확인원 또는 건축물대장 PDF를 올리거나 용도지역을 선택하시면 「국토계획법 시행령」 별표 및 「대구광역시 도시계획 조례」 제31~49조 기준으로 입지 가능 여부를 즉시 판정합니다.',
                daeguClause: ''
            };
        }
        const zObj = ZONING_OPTIONS.find(z => z.id === zoningId) || { label: zoningId };
        const zLabel = zObj.label;

        // 1) 전용주거지역 (영 별표 2·3 + 대구 조례 제31·32조)
        if (zoningId === 'excl_res1' || zoningId === 'excl_res2') {
            const ordArt = zoningId === 'excl_res1' ? '제31조' : '제32조';
            const tbl = zoningId === 'excl_res1' ? '별표 2' : '별표 3';
            if (requiredUseCode === 'geun1') {
                return {
                    level: sqm >= 1000 ? 'danger' : 'warn',
                    badge: sqm >= 1000 ? '1,000㎡↑ 불가' : `대구조례 ${ordArt} · 1,000㎡↓ 제한`,
                    title: `${zLabel} — 제1종 근린생활시설(1,000㎡ 미만) 제한적 허용 (영 ${tbl} · 대구 조례 ${ordArt})`,
                    detail: `「대구광역시 도시계획 조례」 ${ordArt}: ${zLabel}에서는 영 ${tbl} 제1호에 따른 바닥면적 합계 1,000㎡ 미만 제1종 근린생활시설(일부 세부용도 제한)만 허용됩니다. 계약 전 관할 구청 건축과 및 지구단위계획 제한 여부를 반드시 확인하세요.`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 1종근생 1,000㎡↓ 제한 허용 / 2종근생(종교집회장 외)·학원·업무·판매·운동 불가`
                };
            }
            return {
                level: 'danger',
                badge: `대구조례 ${ordArt} 불가`,
                title: `${zLabel} — [${biz.label}] 입지 불가 구간 (영 ${tbl} · 대구 조례 ${ordArt})`,
                detail: `「대구광역시 도시계획 조례」 ${ordArt}: ${zLabel}은 양호한 주거환경 보호 지역으로 제2종 근린생활시설(종교집회장 제외)·업무·판매·운동·위락·교육연구(학교 외 학원) 등 상업 업종 건축·용도변경이 불가합니다.`,
                daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 2종근생(종교집회장 외)·상업·학원·운동 입지 불가`
            };
        }

        // 2) 제1종일반주거지역 (영 별표 4 + 대구 조례 제33조, 4층 이하)
        if (zoningId === 'gen_res1') {
            const over4F = groundFloors > 4;
            const floorNote = over4F ? ` (⚠️ 현재 건물 지상 ${groundFloors}층 — 1종일반주거 4층 이하 원칙 확인 필수!)` : ' (4층 이하 건축물 기준)';
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'lodging_use' || requiredUseCode === 'factory_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung' || biz.id === 'massage') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 (영 별표 4 · 대구 조례 제33조)`,
                    detail: '제1종일반주거지역에서는 단란주점·안마시술소·위락시설·숙박시설·공장의 건축 및 용도변경이 허용되지 않습니다.',
                    daeguClause: '대구광역시 도시계획 조례 제33조 (1종일반주거 · 4층↓): 단란주점·안마·위락·숙박·공장·업무시설(500㎡↑) 불가'
                };
            }
            if (requiredUseCode === 'office_use') {
                return {
                    level: 'danger',
                    badge: '대구조례 제33조 불가',
                    title: `${zLabel} — 업무시설(500㎡ 이상) 입지 불가 (대구 조례 제33조)`,
                    detail: '「대구광역시 도시계획 조례」 제33조에는 제14호 [업무시설(500㎡ 이상)] 허용 규정이 없습니다! 500㎡ 미만 제1·2종 근린생활시설(사무소)로만 입점이 가능합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제33조 (1종일반주거): 500㎡↑ 업무시설 불가 (500㎡↓ 근생 사무소만 허용)'
                };
            }
            if (requiredUseCode === 'sales_use') {
                const over2000 = sqm >= 2000;
                return {
                    level: over2000 ? 'danger' : 'warn',
                    badge: over2000 ? '2,000㎡ 이상 불가' : '15m↑ 도로 · 2,000㎡↓ 조건부',
                    title: `${zLabel} — 판매시설 ${over2000 ? '2,000㎡ 미만 한도 초과' : '너비 15m 이상 도로 접합 · 2,000㎡ 미만 한정'} (대구 조례 제33조 4호)`,
                    detail: `「대구광역시 도시계획 조례」 제33조 제4호: 제1종일반주거지역 판매시설(일반게임제공업 제외)은 바닥면적 합계 2,000㎡ 미만이고 너비 15m 이상 도로에 접한 대지에 한해 허용됩니다(4층 이하).${floorNote}`,
                    daeguClause: '대구광역시 도시계획 조례 제33조 제4호 (1종일반주거): 판매시설 2,000㎡↓ & 너비 15m↑ 도로 접합 대지 한정'
                };
            }
            if (biz.id === 'factory_warehouse') {
                return {
                    level: 'warn',
                    badge: '500㎡↓ 제조업소 한정 (창고 불가)',
                    title: `${zLabel} — 500㎡ 미만 무공해 [제조업소(제2종근생)]만 조건부 가능 · 일반 공장/창고 불가 (영 별표 4 · 대구 조례 제33조)`,
                    detail: `「대구광역시 도시계획 조례」 제33조: 제1종일반주거지역에서 일반 공장·창고시설은 불가합니다. 바닥면적 500㎡ 미만 소규모 제조업소(공방 등)만 대기·수질·소음·진동 배출시설 허가·신고 대상에 해당하지 않을 때 제2종근생으로 예외 허용되므로 계약 전 관할 구청 건축과·환경과 확인 필수!${floorNote}`,
                    daeguClause: '대구광역시 도시계획 조례 제33조 (1종일반주거): 공장·창고 불가 / 500㎡↓ 무배출 제2종근생 제조업소만 예외 확인'
                };
            }
            return {
                level: over4F ? 'warn' : 'ok',
                badge: over4F ? '4층 초과 확인 · 대구조례 허용' : '대구조례 제33조 허용',
                title: `${zLabel} — [${biz.label}] 대구시 조례 허용 구간 (영 별표 4 · 대구 조례 제33조)${floorNote}`,
                detail: `「대구광역시 도시계획 조례」 제33조: 제1종일반주거지역(4층 이하)에서 제1종근생, 제2종근생(단란주점·안마시술소 제외), 의료시설(격리병원 제외), 교육연구시설(학원), 운동시설(옥외철탑 골프연습장 제외)이 허용됩니다. (단, 지구단위계획구역별 권장/불허용도는 토지이용계획확인원에서 최종 확인)`,
                daeguClause: '대구광역시 도시계획 조례 제33조 (1종일반주거 · 4층↓): 1·2종근생(단란·안마 제외)·의료·학원·운동 허용 / 500㎡↑ 업무 불가 / 판매 15m도로·2,000㎡↓'
            };
        }

        // 2-2) 제2종·3종 일반주거지역 (영 별표 5·6 + 대구 조례 제34·35조)
        if (zoningId === 'gen_res2' || zoningId === 'gen_res3') {
            const is2 = zoningId === 'gen_res2';
            const ordArt = is2 ? '제34조' : '제35조';
            const tbl = is2 ? '별표 5' : '별표 6';
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'lodging_use' || requiredUseCode === 'factory_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung' || biz.id === 'massage') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 (영 ${tbl} · 대구 조례 ${ordArt})`,
                    detail: `${zLabel}에서는 단란주점·안마시술소·위락시설·숙박시설·공장의 건축 및 용도변경이 허용되지 않습니다.`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 단란주점·안마·위락·숙박·공장 불가`
                };
            }
            if (biz.id === 'factory_warehouse') {
                return {
                    level: 'warn',
                    badge: '500㎡↓ 제조업소 한정 (창고 불가)',
                    title: `${zLabel} — 500㎡ 미만 무공해 [제조업소(제2종근생)]만 조건부 가능 · 일반 공장/창고 불가 (영 ${tbl} · 대구 조례 ${ordArt})`,
                    detail: `「대구광역시 도시계획 조례」 ${ordArt}: ${zLabel}에서 일반 공장·창고시설은 불가합니다. 바닥면적 500㎡ 미만 소규모 제조업소(공방 등)만 대기·수질·소음·진동 배출시설 허가·신고 대상에 해당하지 않을 때 제2종근생으로 예외 허용되므로 계약 전 관할 구청 건축과·환경과 확인 필수!`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 공장·창고 불가 / 500㎡↓ 무배출 제2종근생 제조업소만 예외 확인`
                };
            }
            if (requiredUseCode === 'sales_use') {
                const over2000 = sqm >= 2000;
                return {
                    level: over2000 ? 'danger' : 'warn',
                    badge: over2000 ? '2,000㎡ 이상 불가' : '15m↑ 도로 · 2,000㎡↓ 조건부',
                    title: `${zLabel} — 판매시설 ${over2000 ? '2,000㎡ 미만 한도 초과' : '너비 15m 이상 도로 접합 · 2,000㎡ 미만 한정'} (대구 조례 ${ordArt})`,
                    detail: `「대구광역시 도시계획 조례」 ${is2 ? '제34조 제3항 제3호' : '제35조 제3호'}: ${zLabel} 판매시설(일반게임제공업 제외)은 바닥면적 합계 2,000㎡ 미만이고 너비 15m 이상 도로에 접한 대지(기존 시장 재건축 특례 제외)에 한해 허용됩니다.`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 판매시설 2,000㎡↓ & 너비 15m↑ 도로 접합 대지 한정`
                };
            }
            if (requiredUseCode === 'office_use') {
                const over3000 = is2 ? sqm >= 3000 : sqm > 3000;
                const capTxt = is2 ? '3,000㎡ 미만' : '3,000㎡ 이하';
                return {
                    level: over3000 ? 'danger' : 'ok',
                    badge: over3000 ? '3,000㎡ 한도 초과' : `대구조례 ${ordArt} 허용 (${capTxt})`,
                    title: `${zLabel} — 업무시설(500㎡↑) 바닥면적 합계 ${capTxt} 허용 (대구 조례 ${ordArt})`,
                    detail: `「대구광역시 도시계획 조례」 ${is2 ? '제34조 제3항 제8호' : '제35조 제8호'}: ${zLabel}에서 업무시설은 해당 용도 바닥면적 합계 ${capTxt}까지 허용됩니다.${over3000 ? ` 현재 합산 검토 면적(${pcNum(sqm, 1)}㎡)이 한도를 초과합니다!` : ''}`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 업무시설 바닥면적 합계 ${capTxt} 허용`
                };
            }
            return {
                level: 'ok',
                badge: `대구조례 ${ordArt} 허용`,
                title: `${zLabel} — [${biz.label}] 대구시 도시계획 조례 허용 (영 ${tbl} · 대구 조례 ${ordArt})`,
                detail: `「대구광역시 도시계획 조례」 ${ordArt}: ${zLabel}에서는 제1종근생, 제2종근생(단란주점·안마시술소 제외), 의료시설(격리병원 제외), 교육연구시설(학원), 운동시설, 업무시설(${is2 ? '3,000㎡ 미만' : '3,000㎡ 이하'})이 모두 허용됩니다. (단, 지구단위계획구역별 권장/불허용도는 토지이용계획확인원에서 최종 확인)`,
                daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 1·2종근생(단란·안마 제외)·의료·학원·운동 허용 / 업무 ${is2 ? '3,000㎡↓' : '3,000㎡ 이하'} / 판매 15m도로·2,000㎡↓`
            };
        }

        // 2-3) 구 대장 '일반주거지역' (1·2·3종 구분 누락)
        if (zoningId === 'gen_res_any') {
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'lodging_use' || requiredUseCode === 'factory_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung' || biz.id === 'massage') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 (영 별표 4~6 · 대구 조례 제33~35조)`,
                    detail: '일반주거지역(1·2·3종 공통)에서는 단란주점·안마시술소·위락시설·숙박시설이 허용되지 않습니다.',
                    daeguClause: '대구광역시 도시계획 조례 제33~35조: 일반주거지역 단란·안마·위락·숙박 불가'
                };
            }
            return {
                level: 'warn',
                badge: '종별 확인 (토지이용계획 필수)',
                title: `${zLabel} — 구 대장 종별 미기재 · 토지이용계획확인원으로 1·2·3종 확인 필수`,
                detail: '구 건축물대장에 1·2·3종 구분이 생략되어 있습니다. 대구시 조례(제33~35조)상 1·2·3종 모두 1·2종근생(단란·안마 제외)·학원·병의원·운동은 허용되나, 1종은 4층 이하 및 업무시설(500㎡↑) 불가이므로 토지이용계획확인원을 올려 정확한 종별을 확인하세요.',
                daeguClause: '대구광역시 도시계획 조례 제33~35조: 1종(4층↓·업무 불가) vs 2·3종(업무 3,000㎡ 허용) — 토지이용계획확인원 필수'
            };
        }

        // 3) 준주거지역 (영 별표 7 + 대구 조례 제36조)
        if (zoningId === 'semi_res') {
            if (requiredUseCode === 'amuse_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung') {
                return {
                    level: 'danger',
                    badge: '법령상 불가',
                    title: `${zLabel} — [${biz.label}] 건축·용도변경 불가 (영 별표 7 제1호 · 대구 조례 제36조)`,
                    detail: '준주거지역에서는 단란주점·위락시설·일반게임제공업·격리병원이 법령상 건축할 수 없는 건축물입니다.',
                    daeguClause: '대구광역시 도시계획 조례 제36조 (준주거): 주거밀집지 이격 50m / 단란·위락·소매시장 불가'
                };
            }
            if (requiredUseCode === 'lodging_use') {
                return {
                    level: 'danger',
                    badge: '주거밀집지 50m 이격 필수',
                    title: `${zLabel} — 숙박시설 원칙 불가 (주거밀집지 50m 이격 생활숙박 등 극히 제한 · 대구 조례 제36조 ①)`,
                    detail: '「대구광역시 도시계획 조례」 제36조 제1항: 준주거지역 숙박시설의 주거밀집지역 이격거리는 50m로 규정되어 있으며, 50m 이내 일반·생활숙박시설은 절대 불가합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제36조 ① (준주거): 숙박시설 주거밀집지 이격거리 50m'
                };
            }
            if (requiredUseCode === 'sales_use') {
                return {
                    level: 'warn',
                    badge: '소매시장 불가 · 일반상점 허용',
                    title: `${zLabel} — 대구 조례상 [소매시장] 불가 · 일반 상점/판매시설 허용 (대구 조례 제36조 ② 1호)`,
                    detail: '「대구광역시 도시계획 조례」 제36조 제2항 제1호: 준주거지역에서는 판매시설 중 [소매시장(전통시장 정비구역 제외)]만 금지되며, 일반 상점·대형매장 등 그 외 판매시설은 허용됩니다(지구단위계획 별도 확인).',
                    daeguClause: '대구광역시 도시계획 조례 제36조 ② 1호 (준주거): 소매시장만 불가, 일반 판매시설 허용'
                };
            }
            return {
                level: 'ok',
                badge: '대구조례 제36조 허용',
                title: `${zLabel} — [${biz.label}] 입지 허용 구간 (영 별표 7 · 대구 조례 제36조)`,
                detail: '준주거지역은 주거와 상업·업무 기능을 함께 수행하는 지역으로, 단란주점·위락·숙박(50m 내)·소매시장을 제외한 근생·학원·병의원·사무실·운동시설 입지가 폭넓게 허용됩니다.',
                daeguClause: '대구광역시 도시계획 조례 제36조 (준주거): 근생·학원·병의원·사무실·운동 허용 / 이격거리 50m / 소매시장 불가'
            };
        }

        // 4) 중심상업(제37조) · 일반상업(제38조) · 근린상업(제39조)
        if (['center_com', 'gen_com', 'near_com'].includes(zoningId)) {
            const ordArt = zoningId === 'center_com' ? '제37조' : (zoningId === 'gen_com' ? '제38조' : '제39조');
            const tableNo = zoningId === 'center_com' ? '별표 8' : (zoningId === 'gen_com' ? '별표 9' : '별표 10');
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'lodging_use' || biz.id === 'bar_yuheung') {
                return {
                    level: 'warn',
                    badge: '주거지 50m 이격 확인',
                    title: `${zLabel} — 위락·숙박시설 주거지역 50m 이격거리 확인 필수 (대구 조례 ${ordArt} ①)`,
                    detail: `「대구광역시 도시계획 조례」 ${ordArt} 제1항: ${zLabel}이라도 위락시설·숙박시설은 주거지역으로부터 [50m 이상 이격] 기준 및 학교 교육환경보호구역(200m)을 반드시 사전 확인해야 합니다.`,
                    daeguClause: `대구광역시 도시계획 조례 ${ordArt} ① (${zLabel}): 위락·숙박시설 주거지역 이격거리 50m`
                };
            }
            return {
                level: 'ok',
                badge: `상업지역 · 대구조례 ${ordArt} 적합`,
                title: `${zLabel} — [${biz.label}] 입지 적합 (영 ${tableNo} · 대구 조례 ${ordArt})`,
                detail: `${zLabel}(대구 조례 ${ordArt})에서는 근린생활·업무·교육연구(학원)·의료·판매·운동시설 등 대부분의 상업·전문 업종 입지가 허용됩니다 (단, 지구단위계획구역별 권장/불허용도 유무는 토지이용계획확인원에서 최종 확인).`,
                daeguClause: `대구광역시 도시계획 조례 ${ordArt} (${zLabel}): 근생·학원·병의원·사무실·판매·운동 적합 (위락·숙박 주거지 이격 50m)`
            };
        }

        // 4-2) 유통상업지역 (영 별표 11 + 대구 조례 제40조)
        if (zoningId === 'dist_com') {
            if (requiredUseCode === 'med_use') {
                return {
                    level: 'danger',
                    badge: '법령상 불가',
                    title: `${zLabel} — 의료시설(병원급) 건축·용도변경 불가 (영 별표 11 제1호 다목)`,
                    detail: '유통상업지역에서는 의료시설(병원급)·단독/공동주택·공장이 법령상 건축할 수 없는 건축물입니다.',
                    daeguClause: '대구광역시 도시계획 조례 제40조 · 영 별표 11 (유통상업): 병원급 의료시설 불가'
                };
            }
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'lodging_use' || biz.id === 'bar_yuheung') {
                return {
                    level: 'warn',
                    badge: '주거지 50m 이격 확인',
                    title: `${zLabel} — 위락·숙박시설 주거지역 50m 이격 확인 필수 (대구 조례 제40조 ①)`,
                    detail: '「대구광역시 도시계획 조례」 제40조 제1항: 유통상업지역 위락·숙박시설은 주거지역으로부터 50m 이격 기준 및 학교 200m 보호구역을 확인해야 합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제40조 ① (유통상업): 위락·숙박 주거지역 이격거리 50m'
                };
            }
            return {
                level: 'ok',
                badge: '대구조례 제40조 허용',
                title: `${zLabel} — [${biz.label}] 대구시 조례 허용 구간 (영 별표 11 · 대구 조례 제40조)`,
                detail: '「대구광역시 도시계획 조례」 제40조 제2항은 위험물·폐차장·교정/군사/발전시설만 금지하므로, 판매·업무·1·2종근생·학원·운동시설 입지가 허용됩니다 (단, 유통단지 지구단위계획·관리규정 별도 확인).',
                daeguClause: '대구광역시 도시계획 조례 제40조 (유통상업): 병원급 불가 / 1·2종근생·학원·운동·판매·업무 허용 / 이격 50m'
            };
        }

        // 5) 전용공업(제41조) · 일반공업(제42조) · 준공업(제43조)
        if (zoningId === 'excl_ind') {
            if (['amuse_use', 'lodging_use', 'sports_use', 'office_use'].includes(requiredUseCode) || biz.id === 'bar_danran' || biz.id === 'bar_yuheung') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 (영 별표 12 · 대구 조례 제41조)`,
                    detail: '전용공업지역에서는 단란주점·위락·숙박·운동·일반업무시설(500㎡↑)의 건축·용도변경이 허용되지 않습니다.',
                    daeguClause: '대구광역시 도시계획 조례 제41조 (전용공업): 단란·위락·숙박·운동·일반업무·일반교과학원 불가'
                };
            }
            if (biz.id === 'academy' || biz.id === 'gyoseupso') {
                return {
                    level: 'warn',
                    badge: '기술계 학원 한정 (제41조 7호)',
                    title: `${zLabel} — 학원은 [기술계 학원]만 허용 · 일반 보습/입시 불가 (대구 조례 제41조 7호)`,
                    detail: '「대구광역시 도시계획 조례」 제41조 제7호: 전용공업지역에서는 기술계 학원 및 직업능력개발훈련시설만 허용되며, 일반 학교교과교습학원(보습·입시·예능 등)은 불가합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제41조 제7호 (전용공업): 기술계 학원만 허용 (일반 학원 불가)'
                };
            }
            if (requiredUseCode === 'sales_use') {
                return {
                    level: 'warn',
                    badge: '자체 생산품 판매 한정',
                    title: `${zLabel} — 해당 공업지역 생산 제품 판매시설만 허용 (대구 조례 제41조 4호)`,
                    detail: '「대구광역시 도시계획 조례」 제41조 제4호: 전용공업지역 판매시설은 해당 전용공업지역 공장에서 생산되는 제품을 판매하는 경우에 한해 허용됩니다.',
                    daeguClause: '대구광역시 도시계획 조례 제41조 제4호 (전용공업): 지역 공장 생산품 판매 한정'
                };
            }
            return {
                level: 'warn',
                badge: '대구조례 제41조 제한 허용',
                title: `${zLabel} — 대구시 조례 허용 범위 · 산단 관리계획 확인 필수 (대구 조례 제41조)`,
                detail: '「대구광역시 도시계획 조례」 제41조: 전용공업지역에서도 1종근생, 2종근생 중 휴게·일반음식점·제과점·노래연습장·안마시술소·기원 및 의료시설이 허용됩니다. (단, 산업단지 관리기본계획상 입주제한 별도 확인)',
                daeguClause: '대구광역시 도시계획 조례 제41조 (전용공업): 1종근생·음식점·노래방·의료·기술계학원 허용 (산단 관리계획 별도 확인)'
            };
        }
        if (zoningId === 'gen_ind') {
            if (['amuse_use', 'lodging_use', 'sports_use'].includes(requiredUseCode) || biz.id === 'bar_danran' || biz.id === 'bar_yuheung') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 (영 별표 13 · 대구 조례 제42조)`,
                    detail: '일반공업지역에서는 단란주점·위락시설·숙박시설·운동시설이 영 별표 13 및 대구시 조례 제42조 허용 대상에 포함되지 않아 입지 불가합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제42조 (일반공업): 단란·위락·숙박·운동 불가'
                };
            }
            if (requiredUseCode === 'office_use') {
                return {
                    level: 'warn',
                    badge: '지식산업센터 지원 한정',
                    title: `${zLabel} — 업무시설(500㎡↑)은 지식산업센터 지원시설 한정 (대구 조례 제42조 9호)`,
                    detail: '「대구광역시 도시계획 조례」 제42조 제9호: 일반공업지역에서 일반업무시설(500㎡↑)은 지식산업센터 입주 지원시설에 한해 허용됩니다(500㎡↓ 근생 사무소는 허용).',
                    daeguClause: '대구광역시 도시계획 조례 제42조 제9호 (일반공업): 500㎡↑ 업무시설은 지식산업센터 지원시설 한정'
                };
            }
            if (requiredUseCode === 'sales_use') {
                return {
                    level: 'warn',
                    badge: '지역 생산품 판매 한정',
                    title: `${zLabel} — 판매시설은 해당 공업지역 생산품 판매 한정 (영 별표 13 제1호)`,
                    detail: '일반공업지역의 판매시설은 해당 공업지역 공장 생산품 판매에 한정됩니다(1,000㎡↓ 1종근생 소매점은 허용).',
                    daeguClause: '대구광역시 도시계획 조례 제42조 · 영 별표 13 (일반공업): 판매시설은 자체 생산품 판매 한정'
                };
            }
            return {
                level: 'ok',
                badge: '대구조례 제42조 허용',
                title: `${zLabel} — [${biz.label}] 대구시 조례 허용 (영 별표 13 · 대구 조례 제42조)`,
                detail: '「대구광역시 도시계획 조례」 제42조: 일반공업지역에서 1·2종근생(단란주점 제외 · 안마시술소 포함), 의료시설(제6호), 교육연구시설(학원 포함 · 제7호)이 허용됩니다. (단, 성서·서대구 등 산업단지 관리기본계획 입주업종 별도 확인 필수)',
                daeguClause: '대구광역시 도시계획 조례 제42조 (일반공업): 1·2종근생(단란 제외)·의료·학원 허용 / 업무는 지산 지원 한정 / 산단 관리계획 별도 확인'
            };
        }
        if (zoningId === 'semi_ind') {
            if (requiredUseCode === 'amuse_use' || biz.id === 'bar_yuheung' || requiredUseCode === 'lodging_use') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 제43조 불가',
                    title: `${zLabel} — [${biz.label}] 건축·용도변경 불가 (영 별표 14 · 대구 조례 제43조)`,
                    detail: '영 별표 14 제1호 및 「대구광역시 도시계획 조례」 제43조 제2호에 따라 준공업지역에서는 위락시설(유흥주점·150㎡↑ 단란주점)과 숙박시설이 금지됩니다.',
                    daeguClause: '대구광역시 도시계획 조례 제43조 (준공업): 위락시설·숙박시설·교정시설·아파트(연립/다세대/기숙사 외) 불가'
                };
            }
            return {
                level: 'ok',
                badge: '대구조례 제43조 허용',
                title: `${zLabel} — [${biz.label}] 대구시 조례 허용 구간 (영 별표 14 · 대구 조례 제43조)`,
                detail: '「대구광역시 도시계획 조례」 제43조는 준공업지역에서 아파트·숙박·교정시설과 위락시설(영 별표 14)만 금지하므로, 1·2종근생(150㎡↓ 단란주점 포함)·판매·운동·업무·학원·병의원 입지가 모두 허용됩니다. (단, 산업단지 관리계획·지구단위계획 별도 확인)',
                daeguClause: '대구광역시 도시계획 조례 제43조 (준공업): 위락·숙박 외 근생·판매·운동·학원·병의원·업무 모두 허용'
            };
        }

        // 6) 보전녹지(제44조) · 생산녹지(제45조) · 자연녹지(제46조) — 4층 이하
        if (zoningId === 'pres_green') {
            const flWarn = groundFloors > 4 ? ` (⚠️ 현재 ${groundFloors}층 — 4층 이하 기준 확인!)` : '';
            if (requiredUseCode === 'geun1') {
                const over500 = sqm >= 500;
                return {
                    level: over500 ? 'danger' : 'warn',
                    badge: over500 ? '500㎡ 이상 불가' : '대구조례 제44조 · 500㎡↓ 허용',
                    title: `${zLabel} — 제1종 근생 ${over500 ? '500㎡ 미만 한도 초과' : '500㎡ 미만 · 4층 이하 허용'} (대구 조례 제44조 2호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제44조 제2호: 보전녹지지역(4층 이하)에서는 바닥면적 합계 500㎡ 미만 제1종 근린생활시설만 허용됩니다(개발제한구역·농지/산지전용 별도 확인).',
                    daeguClause: '대구광역시 도시계획 조례 제44조 (보전녹지 · 4층↓): 500㎡↓ 1종근생·의료만 허용 / 2종근생·학원·업무·판매·운동 불가'
                };
            }
            if (requiredUseCode === 'med_use') {
                return {
                    level: 'warn',
                    badge: '대구조례 제44조 6호 허용',
                    title: `${zLabel} — 의료시설 4층 이하 조례 허용 (대구 조례 제44조 6호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제44조 제6호: 보전녹지지역(4층 이하)에서 의료시설은 조례상 허용 대상입니다(농지·산지전용·기반시설 여부 구청 확인 필수).',
                    daeguClause: '대구광역시 도시계획 조례 제44조 제6호 (보전녹지 · 4층↓): 의료시설 허용'
                };
            }
            return {
                level: 'danger',
                badge: '대구조례 제44조 불가',
                title: `${zLabel} — [${biz.label}] 건축·용도변경 불가 (영 별표 15 · 대구 조례 제44조)`,
                detail: '「대구광역시 도시계획 조례」 제44조: 보전녹지지역에서는 제2종 근린생활시설(종교집회장 제외)·업무·판매·운동·학원·위락·숙박시설이 허용되지 않습니다.',
                daeguClause: '대구광역시 도시계획 조례 제44조 (보전녹지): 2종근생(종교집회장 외)·학원·업무·판매·운동·위락·숙박 불가'
            };
        }
        if (zoningId === 'prod_green') {
            const flWarn = groundFloors > 4 ? ` (⚠️ 현재 ${groundFloors}층 — 4층 이하 기준 확인!)` : '';
            if (['amuse_use', 'lodging_use', 'office_use', 'edu_use'].includes(requiredUseCode) || biz.id === 'bar_danran' || biz.id === 'bar_yuheung') {
                return {
                    level: 'danger',
                    badge: '대구조례 제45조 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 구간 (영 별표 16 · 대구 조례 제45조)`,
                    detail: '「대구광역시 도시계획 조례」 제45조: 생산녹지지역(4층 이하)에서는 단란주점·위락·숙박·일반업무시설(500㎡↑)·일반 교육연구시설(500㎡↑ 학원, 농수산 교육원 외)이 허용되지 않습니다.',
                    daeguClause: '대구광역시 도시계획 조례 제45조 (생산녹지 · 4층↓): 단란·위락·숙박·업무·500㎡↑ 일반학원 불가'
                };
            }
            if (requiredUseCode === 'sales_use') {
                return {
                    level: 'warn',
                    badge: '농·수·축·임업용 한정',
                    title: `${zLabel} — 판매시설은 농·임·축·수산업용 한정 (대구 조례 제45조 3호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제45조 제3호: 생산녹지지역 판매시설은 농업·임업·축산업·수산업용에 한해 허용됩니다.',
                    daeguClause: '대구광역시 도시계획 조례 제45조 제3호 (생산녹지): 농·임·축·수산업용 판매시설 한정'
                };
            }
            if (requiredUseCode === 'geun2') {
                const over1000 = sqm >= 1000;
                return {
                    level: over1000 ? 'danger' : (groundFloors > 4 ? 'warn' : 'ok'),
                    badge: over1000 ? '1,000㎡ 이상 불가' : '대구조례 제45조 1호 허용',
                    title: `${zLabel} — 제2종 근생 ${over1000 ? '1,000㎡ 미만 한도 초과' : '1,000㎡ 미만(단란 제외) · 4층 이하 허용'} (대구 조례 제45조 1호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제45조 제1호: 생산녹지지역(4층 이하)에서는 단란주점을 제외한 바닥면적 합계 1,000㎡ 미만 제2종 근린생활시설이 허용됩니다(농지전용·개발제한구역 여부 별도 확인).',
                    daeguClause: '대구광역시 도시계획 조례 제45조 제1호 (생산녹지 · 4층↓): 1,000㎡↓ 2종근생(단란 제외)·의료·운동(운동장 제외) 허용'
                };
            }
            return {
                level: groundFloors > 4 ? 'warn' : 'ok',
                badge: '대구조례 제45조 허용 (4층↓)',
                title: `${zLabel} — [${biz.label}] 4층 이하 대구시 조례 허용 (영 별표 16 · 대구 조례 제45조)${flWarn}`,
                detail: '「대구광역시 도시계획 조례」 제45조: 생산녹지지역(4층 이하)에서는 1종근생, 1,000㎡↓ 2종근생(단란 제외), 의료시설, 운동시설(운동장 제외)이 허용됩니다(농지전용·지구단위계획 별도 확인).',
                daeguClause: '대구광역시 도시계획 조례 제45조 (생산녹지 · 4층↓): 1종근생·1,000㎡↓ 2종근생·의료·운동 허용'
            };
        }
        if (zoningId === 'nat_green') {
            const flWarn = groundFloors > 4 ? ` (⚠️ 현재 ${groundFloors}층 — 4층 이하 기준 확인!)` : '';
            if (requiredUseCode === 'amuse_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung' || requiredUseCode === 'office_use') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 입지 불가 구간 (영 별표 17 · 대구 조례 제46조)`,
                    detail: '자연녹지지역(4층 이하)에서는 단란주점·위락시설·일반업무시설(500㎡↑)의 건축 및 용도변경이 불가합니다.',
                    daeguClause: '대구광역시 도시계획 조례 제46조 (자연녹지 · 4층↓): 단란·위락·업무(500㎡↑) 불가'
                };
            }
            if (requiredUseCode === 'lodging_use') {
                return {
                    level: 'warn',
                    badge: '관광지·관광단지 한정',
                    title: `${zLabel} — 숙박시설은 관광지·관광단지 지정 구역 한정 (대구 조례 제46조 9호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제46조 제9호: 자연녹지지역의 숙박시설은 「관광진흥법」에 따라 지정된 관광지·관광단지 안에 한해 허용됩니다.',
                    daeguClause: '대구광역시 도시계획 조례 제46조 제9호 (자연녹지): 숙박시설은 관광지·관광단지 한정'
                };
            }
            if (requiredUseCode === 'sales_use') {
                return {
                    level: 'warn',
                    badge: '농수산물·고시매장 한정',
                    title: `${zLabel} — 일반 판매시설 불가 (농수산물 직판장·공판장·고시 매장 한정 · 대구 조례 제46조 5호)${flWarn}`,
                    detail: '「대구광역시 도시계획 조례」 제46조 제5호: 자연녹지지역 판매시설은 농수산물공판장·직판장(1만㎡↓) 및 산업통상부장관 고시 대형할인점·중소기업공동판매시설에 한정됩니다(1,000㎡↓ 소매점은 1종근생 허용).',
                    daeguClause: '대구광역시 도시계획 조례 제46조 제5호 (자연녹지): 일반 판매시설 불가 (농수산물·고시매장 한정)'
                };
            }
            return {
                level: groundFloors > 4 ? 'warn' : 'ok',
                badge: '대구조례 제46조 허용 (4층↓)',
                title: `${zLabel} — [${biz.label}] 4층 이하 대구시 조례 허용 (영 별표 17 · 대구 조례 제46조)${flWarn}`,
                detail: '「대구광역시 도시계획 조례」 제46조: 대구 자연녹지지역(4층 이하)에서는 1종근생뿐 아니라 [일반음식점·휴게음식점/제과점(300㎡↑)·안마시술소·병원급 의료시설·교육연구시설(학원·직업훈련소)·운동시설]이 모두 조례로 허용됩니다! (단, 개발제한구역·농지/산지전용·지구단위계획 중첩 여부는 토지이용계획확인원에서 반드시 확인)',
                daeguClause: '대구광역시 도시계획 조례 제46조 (자연녹지 · 4층↓): 1종근생·일반/휴게음식점·제과·안마·병원·학원·운동 모두 허용 (개발제한구역 중첩 별도 확인)'
            };
        }

        // 7) 계획관리지역 (영 별표 20 + 대구 조례 제49조, 4층 이하)
        if (zoningId === 'plan_mgmt') {
            if (requiredUseCode === 'amuse_use' || requiredUseCode === 'office_use' || biz.id === 'bar_danran' || biz.id === 'bar_yuheung' || biz.id === 'massage') {
                return {
                    level: 'danger',
                    badge: '법령·대구조례 불가',
                    title: `${zLabel} — [${biz.label}] 건축·용도변경 불가 (영 별표 20 제1호 · 대구 조례 제49조)`,
                    detail: '계획관리지역(4층 이하)에서는 단란주점·위락시설·업무시설(500㎡↑)·안마시술소가 건축할 수 없는 건축물입니다.',
                    daeguClause: '대구광역시 도시계획 조례 제49조 (계획관리 · 4층↓): 단란·위락·업무(500㎡↑)·안마시술소 불가'
                };
            }
            if (requiredUseCode === 'lodging_use') {
                return {
                    level: 'warn',
                    badge: '공공하수처리시설 필수',
                    title: `${zLabel} — 숙박시설은 공공하수처리시설 설치·운영 지역 한정 (대구 조례 제49조 3호)`,
                    detail: '「대구광역시 도시계획 조례」 제49조 제3호: 계획관리지역 숙박시설은 원칙 불가이나 「하수도법」상 공공하수처리시설이 설치·운영되는 경우에 한해 예외 허용됩니다.',
                    daeguClause: '대구광역시 도시계획 조례 제49조 제3호 (계획관리): 공공하수처리시설 설치 지역 외 숙박 불가'
                };
            }
            return {
                level: 'warn',
                badge: '4층↓ · 수질/성장관리 확인',
                title: `${zLabel} — 4층 이하 허용 범위 · 수질보전/성장관리계획 확인 (영 별표 20 · 대구 조례 제49조)`,
                detail: '계획관리지역(달성군·군위군 등, 4층 이하)은 근생·학원·병의원 등이 폭넓게 가능하나, 음식점·제과점은 수질보전 기준 지역 제한 여부를, 판매시설은 성장관리계획·지구단위계획 수립 지역(3,000㎡↓) 여부를 관할 군청에 확인해야 합니다.',
                daeguClause: '대구광역시 도시계획 조례 제49조 (계획관리 · 4층↓): 안마·공공하수 미설치 숙박·단란·위락·업무 불가'
            };
        }

        return {
            level: 'info',
            badge: '확인 필요',
            title: `${zLabel} — 관할 구청 도시계획조례 확인`,
            detail: '해당 용도지역의 허용 업종·지구단위계획 제한 여부를 토지이용계획확인원 및 관할 구청에서 확인하세요.',
            daeguClause: ''
        };
    }

    /**
     * 핵심 8축 업종 개설 · 인허가 팩트체크 통합 판정 엔진
     */
    function evaluateBusinessPermitCompliance(params) {
        const p = params || {};
        const liveRules = getLiveRules(p.liveRules);
        const bldgOrd = getLiveOrd('daegu_building', liveRules) || DEFAULT_LIVE_RULES.daeguOrdinances[0];
        const urbanOrd = getLiveOrd('daegu_urban_plan', liveRules) || DEFAULT_LIVE_RULES.daeguOrdinances[1];
        const eduOrd = getLiveOrd('daegu_academy', liveRules) || DEFAULT_LIVE_RULES.daeguOrdinances[2];
        const sewageOrd = getLiveOrd('daegu_sewage', liveRules) || DEFAULT_LIVE_RULES.daeguOrdinances[3];
        const parkingOrd = getLiveOrd('daegu_parking', liveRules) || DEFAULT_LIVE_RULES.daeguOrdinances[4];
        const bldgMetrics = (bldgOrd && bldgOrd.metrics) || DEFAULT_LIVE_RULES.daeguOrdinances[0].metrics;
        const bldgEffStr = pcFmtYmd(bldgOrd && bldgOrd.effectiveDate);

        const biz = getPermitBiz(p.bizType || 'academy');
        const floor = getFloorDef(p.floorType || '4_10f');
        const areaSqm = Math.max(0, Number(p.areaSqm) || 0);
        const areaPyeong = areaSqm > 0 ? Math.round((areaSqm / PY_TO_SQM) * 100) / 100 : 0;
        const customBizInput = String(p.customBizInput || '').trim();
        const address = String(p.address || '').trim();
        const title = String(p.title || '').trim();

        const bldgLedger = p.buildingLedger && p.buildingLedger.ok ? p.buildingLedger : null;
        const jeonyuLedger = p.jeonyuLedger && p.jeonyuLedger.ok ? p.jeonyuLedger : null;
        const landPlan = p.landUsePlan && p.landUsePlan.ok ? p.landUsePlan : null;
        const landLedger = p.landLedger && p.landLedger.ok ? p.landLedger : null;
        const selectedChoice = p.selectedLedgerChoice || null;

        // 대장 통합 추출값
        const zoningText = String(
            p.zoningText ||
            (landPlan && landPlan.buildingSpec && landPlan.buildingSpec.zoning) ||
            (bldgLedger && bldgLedger.buildingSpec && bldgLedger.buildingSpec.zoning) || ''
        ).trim();
        const zoningId = p.zoningId || parseZoningIdFromText(zoningText);

        const landCategory = String(
            (landLedger && landLedger.buildingSpec && landLedger.buildingSpec.landCategory) ||
            (landPlan && landPlan.buildingSpec && landPlan.buildingSpec.landCategory) || ''
        ).trim();
        const landAreaRaw = String(
            (landLedger && landLedger.buildingSpec && landLedger.buildingSpec.landArea) ||
            (landPlan && landPlan.buildingSpec && landPlan.buildingSpec.landArea) ||
            (bldgLedger && bldgLedger.buildingSpec && bldgLedger.buildingSpec.landArea) || ''
        ).trim();
        const landAreaSqm = parseFloat(landAreaRaw.replace(/,/g, '')) || 0;
        const roadAccess = String(
            (landPlan && landPlan.buildingSpec && landPlan.buildingSpec.roadAccess) || ''
        ).trim();
        const landOwnerNote = String((landLedger && landLedger.landOwnerNote) || '').trim();

        const rawEntries = (bldgLedger && Array.isArray(bldgLedger.rawFloorEntries)) ? bldgLedger.rawFloorEntries : [];
        const grossSqm = Number((bldgLedger && bldgLedger.grossFloorAreaSqm) || 0);
        const groundFloors = Number((bldgLedger && bldgLedger.groundFloors) || 0);
        const isViolationBuilding = Boolean((bldgLedger && bldgLedger.isViolationBuilding) || (jeonyuLedger && jeonyuLedger.isViolationBuilding));
        const violationHistoryCleared = !isViolationBuilding && Boolean((bldgLedger && bldgLedger.violationHistoryCleared) || (jeonyuLedger && jeonyuLedger.violationHistoryCleared));
        const violationNote = (bldgLedger && bldgLedger.violationNote) || (jeonyuLedger && jeonyuLedger.violationNote) || '';

        // 건축 허가일·사용승인일 추출 (장애인등편의법 시행령 부칙 제32607호 2022.5.1 비소급 판별용!)
        const bldgPermitDate = String(
            p.permitDate ||
            (bldgLedger && bldgLedger.permitDate) ||
            (jeonyuLedger && jeonyuLedger.permitDate) || ''
        ).trim();
        const bldgApprovalDate = String(
            p.approvalDate ||
            (bldgLedger && bldgLedger.buildingSpec && bldgLedger.buildingSpec.approvalDate) ||
            (jeonyuLedger && jeonyuLedger.buildingSpec && jeonyuLedger.buildingSpec.approvalDate) || ''
        ).trim();
        const permitDateInt = parseYmdInt(bldgPermitDate);
        const approvalDateInt = parseYmdInt(bldgApprovalDate);
        const bldgDateInt = permitDateInt || approvalDateInt;
        const bldgDateLabel = permitDateInt
            ? `허가일 ${bldgPermitDate}`
            : (approvalDateInt ? `사용승인일 ${bldgApprovalDate}` : '');

        // 현재 건축물대장 용도 판별 (선택된 층/전유부 용도 우선 -> 건물 주용도 -> 수동 선택)
        const curUseRawText = String(
            p.currentUseText ||
            (selectedChoice && selectedChoice.use) ||
            (jeonyuLedger && jeonyuLedger.jeonyuUse) ||
            (bldgLedger && bldgLedger.mainUseRaw) || ''
        ).trim();
        const curUseManual = CURRENT_USE_OPTIONS.find(u => u.id === p.currentUseCode) || null;
        const curUseParsed = curUseManual
            ? { code: curUseManual.id, group: curUseManual.group, label: curUseManual.label }
            : parseCurrentUseCodeFromText(curUseRawText);

        // 동일 건축물 내 기존 동종 용도 합산 면적 & 포괄 근생 행 & 동일 층 합산 계산 (선택 행·기포함 전유부 중복 제외!)
        const excludeIdx = (selectedChoice && selectedChoice.source === 'floor_row') ? selectedChoice.rawEntryIdx : -999;
        let existingSameUseSqm = 0;
        const existingSameUseRows = [];
        const genericGeunsaengRows = [];
        const rawSpecialZones = Array.isArray(landPlan && landPlan.specialZones) ? landPlan.specialZones.slice() : [];
        if (zoningText && /지구단위계획구역/.test(zoningText) && !rawSpecialZones.includes('지구단위계획구역')) {
            rawSpecialZones.unshift('지구단위계획구역');
        }
        const isLivestockBizRelevant = ['vet_clinic', 'pet_salon', 'factory_warehouse'].includes(biz.id);
        const specialZones = rawSpecialZones.filter((z, idx, arr) => {
            if (arr.indexOf(z) !== idx) return false;
            if (z === '가축사육제한구역' && !isLivestockBizRelevant) return false;
            if (z === '교육환경보호구역' && arr.some(x => /교육환경\s*(?:절대|상대)보호구역/.test(x))) return false;
            return true;
        });

        const selectedFloorExact = String((selectedChoice && selectedChoice.floor) || '').trim();
        let sameFloorOtherSqm = 0;
        let sameFloorTotalSqm = 0;
        const isSameFloorEntry = (entryFloor) => {
            const ef = String(entryFloor || '').trim();
            if (!ef) return false;
            if (selectedFloorExact) return ef === selectedFloorExact;
            if (floor.id === 'basement') return /^지하\s*1층?$/i.test(ef) || /^B1$/i.test(ef);
            if (floor.id === '1f_direct' || floor.id === '1f_mall') return /^(?:지상\s*)?1층$/.test(ef);
            if (floor.id === '2f') return /^(?:지상\s*)?2층$/.test(ef);
            if (floor.id === '3f') return /^(?:지상\s*)?3층$/.test(ef);
            return false;
        };

        if (rawEntries.length > 0) {
            for (let i = 0; i < rawEntries.length; i++) {
                const rowUse = String(rawEntries[i].use || '').trim();
                const rowSqm = Number(rawEntries[i].sqm) || 0;
                if (isSameFloorEntry(rawEntries[i].floor)) {
                    sameFloorTotalSqm += rowSqm;
                    if (i !== excludeIdx) sameFloorOtherSqm += rowSqm;
                }
                if (i === excludeIdx) continue;
                if (biz.useRule && biz.useRule.ledgerRegex && biz.useRule.ledgerRegex.test(rowUse)) {
                    existingSameUseSqm += rowSqm;
                    existingSameUseRows.push({ floor: rawEntries[i].floor || '', use: rowUse, sqm: rowSqm });
                } else if (/근린생활/.test(rowUse)) {
                    const stripped = rowUse
                        .replace(/제?\s*[12]\s*종/g, '')
                        .replace(/근린생활시설|근린생활|근생/g, '')
                        .replace(/[(),·•/\s및등]+/g, '')
                        .trim();
                    if (!stripped && rowSqm > 0) {
                        genericGeunsaengRows.push({ floor: rawEntries[i].floor || '', use: rowUse, sqm: rowSqm });
                    }
                }
            }
            existingSameUseSqm = Math.round(existingSameUseSqm * 100) / 100;
            sameFloorOtherSqm = Math.round(sameFloorOtherSqm * 100) / 100;
            sameFloorTotalSqm = Math.round(sameFloorTotalSqm * 100) / 100;
        }
        const isWholeSelected = Boolean(selectedChoice && selectedChoice.source === 'whole');
        const isFloorRowSelected = Boolean(selectedChoice && selectedChoice.source === 'floor_row');
        if (!isFloorRowSelected && sameFloorTotalSqm > 0) {
            // 전유부 또는 수동 입력 시 표제부 해당 층 전체 면적에 본 호실이 이미 포함되어 있으므로 차감 산정
            sameFloorOtherSqm = Math.max(0, Math.round((sameFloorTotalSqm - areaSqm) * 100) / 100);
        }
        const sameFloorEffectiveTotal = isFloorRowSelected
            ? Math.round((sameFloorOtherSqm + areaSqm) * 100) / 100
            : (sameFloorTotalSqm > 0 ? Math.max(sameFloorTotalSqm, areaSqm) : 0);

        const isJeonyuAlreadySameUse = Boolean(
            selectedChoice &&
            selectedChoice.source === 'jeonyu' &&
            biz.useRule && biz.useRule.ledgerRegex &&
            biz.useRule.ledgerRegex.test(selectedChoice.use || '')
        );
        let jeonyuDeductedSqm = 0;
        if (isJeonyuAlreadySameUse && existingSameUseSqm > 0) {
            jeonyuDeductedSqm = Math.round(Math.min(existingSameUseSqm, areaSqm) * 100) / 100;
            existingSameUseSqm = Math.max(0, Math.round((existingSameUseSqm - areaSqm) * 100) / 100);
        }
        const combinedSameUseSqm = isWholeSelected
            ? Math.max(areaSqm, existingSameUseSqm)
            : Math.round((existingSameUseSqm + areaSqm) * 100) / 100;

        // 필요 건축물 용도 산출 (건축법 시행령 별표 1)
        let reqUse = null;
        if (biz.useRule.kind === 'fixed') {
            reqUse = biz.useRule.req;
        } else if (biz.useRule.kind === 'threshold') {
            reqUse = combinedSameUseSqm >= biz.useRule.threshold ? biz.useRule.over : biz.useRule.under;
        } else if (biz.useRule.kind === 'multi_tier') {
            reqUse = biz.useRule.tiers.find(t => combinedSameUseSqm < t.max) || biz.useRule.tiers[biz.useRule.tiers.length - 1];
        }

        const checks = [];

        // ---------------------------------------------------------------------
        // 축 1: 위반건축물 · 가설건축물 여부 (건축법 제79조 · 대구광역시 건축 조례 제42·43조)
        // ---------------------------------------------------------------------
        if (isViolationBuilding) {
            checks.push({
                axis: '1. 위반건축물 여부',
                level: 'danger',
                badge: '🚨 개설·등록 반려 위험',
                title: '건축물대장상 [위반건축물] 표기가 감지되었습니다! (건축법 제79조 · 대구 건축조례 제42조)',
                detail: `${violationNote || '위반건축물 표기 확인'} — 시정명령 미이행 위반건축물은 관할 지자체가 영업허가·신고·등록 제한을 요청할 수 있으며(「의료법」 제33조 제7항 제4호·「담배사업법 시행규칙」 제7조의3 금지), ★ 「대구광역시 건축 조례」 제42조 ①에 따라 이행강제금이 [연 ${bldgMetrics.fineAnnualCount || 2}회] 반복 부과됩니다(공개공지 타 용도 전용 시 제43조 ④ 가중 대상 / 옥외계단 지붕 등 제43조 ③ 50% 감경). 계약 전 시정·해제 가능 여부를 반드시 확인하세요.`
            });
        } else if (bldgLedger || jeonyuLedger) {
            checks.push({
                axis: '1. 위반건축물 여부',
                level: violationHistoryCleared ? 'warn' : 'ok',
                badge: violationHistoryCleared ? '과거 해제이력 확인' : '위반 표기 없음',
                title: violationHistoryCleared
                    ? '현행 위반건축물 표기는 없으나 과거 해제·말소 이력이 확인됩니다.'
                    : '업로드된 건축물대장 기준 위반건축물 표기가 없습니다.',
                detail: violationHistoryCleared
                    ? `${violationNote} — 계약 직전 발급일 최신 건축물대장과 현장 불법 증축·무단 용도변경(옥상·발코니 확장 등) 유무를 한 번 더 확인하세요(적발 시 대구 건축조례 제42조 ① 연 ${bldgMetrics.fineAnnualCount || 2}회 이행강제금).`
                    : `단, 건축물대장에 아직 미등재된 현장 불법 증축·무단 용도변경(복층 무단 설치·옥상 가설물 등)은 현장 실사로 반드시 확인해야 합니다(적발 시 대구 건축조례 제42조 ① 연 ${bldgMetrics.fineAnnualCount || 2}회 이행강제금).`
            });
        }

        // ---------------------------------------------------------------------
        // 축 2: 건축물대장 용도 적합성 & 용도변경 절차 (건축법 제19조 · 시행령 제14조 · 별표 1)
        // ---------------------------------------------------------------------
        let useCheckLevel = 'info';
        let useCheckBadge = '대장 용도 확인 필요';
        let useCheckTitle = `필요 건축물 용도: [${reqUse.label}] (${reqUse.clause})`;
        const useDetails = [];
        if (existingSameUseSqm > 0 && !isWholeSelected) {
            const matchedDesc = existingSameUseRows.length > 0
                ? ` [${existingSameUseRows.slice(0, 4).map(r => `${r.floor} ${r.use} ${pcNum(r.sqm, 1)}㎡`).join(', ')}${existingSameUseRows.length > 4 ? ` 외 ${existingSameUseRows.length - 4}건` : ''}${jeonyuDeductedSqm > 0 ? ` · 본 전유호실 기포함분 ${pcNum(jeonyuDeductedSqm, 1)}㎡ 차감` : ''}]`
                : '';
            useDetails.push(`★ 동일 건축물 기존 동종 용도(${pcNum(existingSameUseSqm, 1)}㎡${matchedDesc}) + 본 영업장(${pcNum(areaSqm, 1)}㎡) = 합산 ${pcNum(combinedSameUseSqm, 1)}㎡ 기준으로 판정했습니다(「건축법 시행령」 별표 1 비고 1·2: 공용부분 비례배분 포함 · 기존 호실 승계 시 중복 제외).`);
        }

        if (curUseParsed.code) {
            const curG = curUseParsed.group;
            const reqG = reqUse.group;
            if (curUseParsed.code === 'ancillary_use') {
                useCheckLevel = 'danger';
                useCheckBadge = '🚨 부속용도(주차장·기계실) 영업 불가';
                useCheckTitle = `현재 [${curUseParsed.label}] — 영업장 개설 불가 · 부설주차장 무단 용도변경 엄격 금지!`;
                useDetails.push('주차장·기계실·전기실·대피실 등 부속·자동차시설은 영업장 용도가 아니며, 특히 부설주차장 무단 용도변경은 「주차장법」 형사처벌·이행강제금 대상입니다. 실제 임대 대상 층·호실을 다시 선택하거나 적법한 용도변경 및 대체주차장 확보 가능 여부를 구청에 확인하세요.');
            } else if (curUseParsed.code === reqUse.code) {
                if (biz.needsLedgerEntryChangeInGeun && curG === 7) {
                    useCheckLevel = 'warn';
                    useCheckBadge = '대장 기재내용 변경 확인';
                    useCheckTitle = `현재 [${curUseParsed.label}] → 필요 [${reqUse.label}] (세부용도 기재 확인)`;
                    useDetails.push(biz.ledgerEntryChangeReason);
                } else {
                    useCheckLevel = 'ok';
                    useCheckBadge = '용도 적합';
                    useCheckTitle = `현재 [${curUseParsed.label}] — [${reqUse.label}] 용도 적합`;
                    useDetails.push(`필요 용도(${reqUse.clause})와 현재 건축물대장 용도가 일치합니다.`);
                }
            } else if (curG === 7 && reqG === 7) {
                // 제1종 근생 ↔ 제2종 근생 상호 변경
                if (biz.needsLedgerEntryChangeInGeun) {
                    useCheckLevel = 'warn';
                    useCheckBadge = '기재내용 변경 신청 필수';
                    useCheckTitle = `현재 [${curUseParsed.label}] → 필요 [${reqUse.label}] (건축물대장 기재내용 변경 필수)`;
                    useDetails.push(biz.ledgerEntryChangeReason);
                } else {
                    useCheckLevel = 'ok';
                    useCheckBadge = '근생 상호 변경 가능';
                    useCheckTitle = `현재 [${curUseParsed.label}] → [${reqUse.label}] (근생 상호 변경 범위)`;
                    useDetails.push('「건축법 시행령」 제14조 제4항: 용도지역 제한에 적합한 범위에서 제1·2종 근생 상호 변경은 대장 기재내용 변경 없이 가능하나, 인허가 담당 부서 요구 시 기재내용 변경 신청이 필요할 수 있습니다.');
                }
            } else if (curG > reqG && curG > 0 && reqG > 0) {
                // 상위 시설군으로 이동 -> 용도변경 허가!
                useCheckLevel = 'danger';
                useCheckBadge = '용도변경 [허가] 필수';
                useCheckTitle = `현재 [${curUseParsed.label}] → 필요 [${reqUse.label}] — 상위 시설군 용도변경 허가 대상!`;
                const inpatientClinicNote = (biz.id === 'clinic_inpatient' && curG === 7)
                    ? ' (※ 단, 30병상 미만 입원실·인공신장실 보유 [의원급]은 「건축법 시행령」 별표 1 제3호 라목 제1종 근린생활시설이므로 기재내용 변경 신청으로 가능)'
                    : '';
                useDetails.push(`「건축법」 제19조 제2항 제1호: ${FACILITY_GROUPS[curG]}(${curG}군) → ${FACILITY_GROUPS[reqG]}(${reqG}군) 이동은 [용도변경 허가] 대상입니다. 건축사 검토·구조/피난/주차장/장애인편의/정화조 기준 충족 및 임대인 동의가 선행되어야 합니다.${areaSqm >= 500 ? ' (★ 500㎡ 이상 허가 대상은 건축사 설계 및 사용승인 필수 · 제19조 제5·6항)' : (areaSqm >= 100 ? ' (★ 100㎡ 이상은 대수선 수반 시 사용승인 대상 · 제19조 제5항)' : '')}${inpatientClinicNote}`);
            } else if (curG < reqG && curG > 0 && reqG > 0) {
                // 하위 시설군으로 이동 -> 용도변경 신고!
                useCheckLevel = 'warn';
                useCheckBadge = '용도변경 [신고] 필수';
                useCheckTitle = `현재 [${curUseParsed.label}] → 필요 [${reqUse.label}] — 하위 시설군 용도변경 신고 대상`;
                useDetails.push(`「건축법」 제19조 제2항 제2호: ${FACILITY_GROUPS[curG]}(${curG}군) → ${FACILITY_GROUPS[reqG]}(${reqG}군) 이동은 [용도변경 신고] 대상입니다. 변경 전 관할 구청 건축과 신고 및 임대인 승낙이 필요합니다.`);
            } else {
                // 같은 시설군(7군 외) 내 용도 변경 -> 기재내용 변경 신청
                useCheckLevel = 'warn';
                useCheckBadge = '기재내용 변경 신청 필수';
                useCheckTitle = `현재 [${curUseParsed.label}] → 필요 [${reqUse.label}] (같은 시설군 내 변경)`;
                useDetails.push(`「건축법」 제19조 제3항: 같은 ${FACILITY_GROUPS[reqG]} 내 용도 변경은 구청에 [건축물대장 기재내용 변경 신청]이 필요합니다.`);
            }
        } else {
            useDetails.push(`${reqUse.clause} 기준 필요 용도는 [${reqUse.label}]입니다. ${biz.ledgerEntryChangeReason}`);
        }

        checks.push({
            axis: '2. 건축물대장 용도 · 용도변경',
            level: useCheckLevel,
            badge: useCheckBadge,
            title: useCheckTitle,
            detail: useDetails.join(' ')
        });

        // ---------------------------------------------------------------------
        // 축 3: 용도지역 · 토지 · 대구 건축조례(대지분할 제37조 · 정북일조권 제40조 · 맞벽 제38조)
        // ---------------------------------------------------------------------
        const zoningCheck = evaluateZoningCompatibility(zoningId, reqUse.code, biz, groundFloors, zoningText, combinedSameUseSqm);
        const landExtraNotes = [];
        if (landCategory) {
            if (/^(전|답|과수원|임야|목장용지|하천|구거|도로|묘지)$/.test(landCategory)) {
                landExtraNotes.push(`🚨 지목 [${landCategory}] 확인: 대지('대')가 아닌 농지·임야 등은 농지전용/산지전용 및 건축허가 적법 여부를 반드시 확인해야 합니다.`);
                if (zoningCheck.level === 'ok' || zoningCheck.level === 'info') {
                    zoningCheck.level = 'warn';
                    zoningCheck.badge = `지목 [${landCategory}] 확인 필수`;
                }
            } else {
                landExtraNotes.push(`토지 지목: [${landCategory}]${roadAccess ? ` · 도로접합: ${roadAccess}` : ''}`);
            }
        } else if (roadAccess) {
            landExtraNotes.push(`토지이용계획 도로접합: ${roadAccess}`);
        }
        if (landOwnerNote) landExtraNotes.push(landOwnerNote);

        // 「대구광역시 건축 조례」 제37조 대지분할 최소면적 · 제40조 ①(2026.11.12 시행 정북일조권) · 제38조 맞벽건축
        const splitMap = bldgMetrics.splitMinSqm || { res: 90, com: 150, ind: 200, green: 200, other: 90 };
        const daylight = bldgMetrics.daylight || { lowHeightM: 10, lowSetbackM: 1.5, midHeightM: 17, midSetbackM: 5 };
        const isResZone = ['excl_res1', 'excl_res2', 'gen_res1', 'gen_res2', 'gen_res3', 'gen_res_any', 'semi_res'].includes(zoningId);
        const isDaylightResZone = ['excl_res1', 'excl_res2', 'gen_res1', 'gen_res2', 'gen_res3', 'gen_res_any'].includes(zoningId);
        const isComZone = ['center_com', 'gen_com', 'near_com', 'dist_com'].includes(zoningId);
        const isIndZone = ['excl_ind', 'gen_ind', 'semi_ind'].includes(zoningId);
        const isGreenZone = ['pres_green', 'prod_green', 'nat_green'].includes(zoningId);
        const zoneSplitMin = isResZone ? splitMap.res : (isComZone ? splitMap.com : (isIndZone ? splitMap.ind : (isGreenZone ? splitMap.green : splitMap.other)));
        if (zoningId) {
            const splitWarn = (landAreaSqm > 0 && landAreaSqm < zoneSplitMin)
                ? ` (⚠️ 대지면적 ${pcNum(landAreaSqm, 1)}㎡ < 분할 최소면적 ${zoneSplitMin}㎡ — 추가 분할 불가!)`
                : '';
            landExtraNotes.push(`대구 건축조례(${bldgEffStr} 시행) 제37조 대지분할 최소 ${zoneSplitMin}㎡${splitWarn}`);
            if (isDaylightResZone) {
                landExtraNotes.push(`★ 제40조 ① 정북방향 일조권(${bldgEffStr} 신설 시행): 높이 ${daylight.lowHeightM}m↓ ${daylight.lowSetbackM}m↑ · ${daylight.lowHeightM}m초과~${daylight.midHeightM}m↓ ${daylight.midSetbackM}m↑ · ${daylight.midHeightM}m초과 높이의 1/2↑ (증축·신축 시 확인)`);
            } else if (isComZone) {
                landExtraNotes.push(`제30조 ③ 상업지역 대지 ${bldgMetrics.landscapingExemptComSqm || 500}㎡ 이하 조경 면제 · 제38조 너비 20m↑ 도로 맞벽건축(2동↓·5층↓)`);
            }
        }

        checks.push({
            axis: '3. 용도지역(대구 도시계획·건축 조례) · 토지',
            level: zoningCheck.level,
            badge: zoningCheck.badge,
            title: zoningCheck.title,
            detail: [zoningCheck.detail, ...landExtraNotes].filter(Boolean).join(' | ')
        });

        // ---------------------------------------------------------------------
        // 축 4: 입지 결격 · 유해업소 · 학교정화구역 · 약국/의료 담합 금지
        // ---------------------------------------------------------------------
        if (biz.academyHazardCheck) {
            // 학원법 제5조 (교육환경보호법 제9조 유해업소 — 2023.4.18 개정으로 PC방 제외!)
            const hazardRows = rawEntries.filter(e => /단란주점|유흥주점|노래연습장|노래방|숙박|모텔|여관|호텔|무도장|무도학원|비디오물감상실|성인용품|전화방|화상대화방|제한상영관|카지노/.test(e.use || ''));
            if (hazardRows.length > 0) {
                const isUnder1650 = grossSqm > 0 && grossSqm < 1650;
                const hazardDesc = hazardRows.map(h => `${h.floor} ${h.use}(${pcNum(h.sqm, 1)}㎡)`).join(', ');
                checks.push({
                    axis: '4. 학원 유해업소 · 입지 제한',
                    level: isUnder1650 ? 'danger' : 'warn',
                    badge: isUnder1650 ? '🚨 학원법 제5조 등록 불가' : '⚠️ 거리 제한 실측 필수',
                    title: isUnder1650
                        ? `연면적 ${pcNum(grossSqm, 1)}㎡(< 1,650㎡) 건물 내 유해업소 감지 — 학교교과교습학원·교습소 등록 불가!`
                        : `연면적 ${grossSqm > 0 ? pcNum(grossSqm, 1) + '㎡(≥ 1,650㎡)' : '미확인'} 건물 내 유해업소 감지 — 수평거리(같은 층 20m / 위아래 층 6m) 확인 필수`,
                    detail: `탐지된 유해업소: ${hazardDesc}. 「학원법」 제5조 제2·4·5항: 연면적 1,650㎡ 미만 건축물은 유해업소와 동일 건물 입점 절대 불가, 1,650㎡ 이상은 같은 층 수평거리 20m 이내 또는 바로 위·아래 층 수평거리 6m 이내 입점 불가 (※ 2023.4.18 개정으로 일반 PC방은 학원 유해업소에서 제외).`
                });
            } else {
                checks.push({
                    axis: '4. 학원 유해업소 · 입지 제한',
                    level: 'ok',
                    badge: rawEntries.length > 0 ? '대장상 유해업소 미탐지' : '현장 유해업소 확인',
                    title: rawEntries.length > 0
                        ? `건축물대장 층별 표기 기준 학원 유해업소 미탐지 (${grossSqm > 0 ? `연면적 ${pcNum(grossSqm, 1)}㎡` : '연면적 확인'})`
                        : '동일 건물 내 유해업소 공존 여부 현장 확인 필수 (학원법 제5조)',
                    detail: `「학원법」 제5조: 연면적 1,650㎡ 미만 건물은 단란·유흥주점, 노래연습장, 숙박업, 무도장 등과 동일 건물 입점 불가(1,650㎡ 이상은 같은 층 20m / 위아래 층 6m 이격 · PC방 제외). 대장에 '근린생활시설'로만 포괄 표기된 층은 실제 입점 간판을 현장 확인하세요.`
                });
            }
        } else if (biz.schoolZoneRule === 'strict_all' || biz.schoolZoneRule === 'no_kinder_univ') {
            const exemptTxt = biz.schoolZoneRule === 'no_kinder_univ' ? ' (유치원·대학교 교육환경보호구역은 제외 · 초·중·고 기준)' : ' (유치원·초·중·고·대학 모두 적용)';
            checks.push({
                axis: '4. 교육환경보호구역(학교정화구역)',
                level: 'danger',
                badge: '⚠️ 학교 200m 사전 조회 필수',
                title: `[${biz.label}]은 「교육환경 보호에 관한 법률」 제8·9조 금지·심의 업종입니다!`,
                detail: `학교 경계선으로부터 직선거리 50m 이내 [절대보호구역]은 예외 없이 절대 불가, 200m 이내 [상대보호구역]은 관할 교육지원청 교육환경보호위원회 심의 통과 필수${exemptTxt}. 계약 전 반드시 관할 교육지원청(또는 학교알리미/토지이음)에서 보호구역 해당 여부를 조회하세요.`
            });
        } else if (biz.pharmacyMedicalRestriction === 'pharmacy') {
            const medRows = rawEntries.filter(e => /(?:^|[^가-힣])(?:의원|치과의원|한의원|병원|의료시설)/.test(e.use || ''));
            checks.push({
                axis: '4. 약국 개설 금지 장소 (약사법 제20조)',
                level: 'warn',
                badge: medRows.length > 0 ? `건물 내 병의원 ${medRows.length}건 감지` : '보건소 사전 도면상담 필수',
                title: '「약사법」 제20조 제5항 — 의료기관 구내·분할·전용통로 약국 개설 절대 불가',
                detail: `${medRows.length > 0 ? `★ 본 건물 대장에 기존 의료기관(${medRows.map(m => `${m.floor} ${m.use}`).join(', ')})이 확인됩니다. ` : ''}의료기관 시설 안·구내, 의료기관 부지/시설 분할·개수, 전용 복도·계단·승강기 연결 장소는 개설등록이 반려됩니다. 계약 전 관할 보건소 약무팀에 도면·현장 사진으로 공간적·기능적 독립성을 반드시 사전 확인받으세요.`
            });
        } else if (biz.pharmacyMedicalRestriction === 'clinic') {
            const pharmRows = rawEntries.filter(e => /약국/.test(e.use || ''));
            checks.push({
                axis: '4. 의료기관 개설 제한 (의료법 제33조)',
                level: 'warn',
                badge: pharmRows.length > 0 ? '건물 내 약국 감지' : '약국·무허가 건물 제한 확인',
                title: '「의료법」 제33조 제7항 — 약국 구내·전용통로 및 무허가 건축물 개설 금지',
                detail: `${pharmRows.length > 0 ? `본 건물 대장에 약국(${pharmRows.map(m => `${m.floor} ${m.use}`).join(', ')})이 확인됩니다. ` : ''}약국 시설 안·구내, 약국 시설/부지 분할·개수, 약국과 전용 통로 설치 및 위반·무허가 건축물에는 의료기관 개설신고/허가가 불가합니다.`
            });
        } else {
            checks.push({
                axis: '4. 입지 · 관리규약(동종업종 제한)',
                level: 'info',
                badge: '관리규약·임대인 확인',
                title: '집합건물 관리규약(동종업종 독점 제한) 및 임대인 업종 동의 확인',
                detail: '법정 입지 제한 외에 집합상가 분양계약서·관리규약에 특정 업종 독점(예: 약국·편의점·부동산·미용실·카페·학원) 제한 조항이 있으면 개설 후 영업금지 가처분 분쟁이 발생할 수 있으므로 관리사무소에 사전 확인하세요.'
            });
        }

        // ---------------------------------------------------------------------
        // 축 4-2: 대구광역시교육청 학원·교습소·독서실 조례 자동 판정 (2024.10.30 시행)
        // ---------------------------------------------------------------------
        let daeguEduOrdinanceNote = '';
        if (biz.daeguAcademyRule) {
            const isGunArea = /달성군|군위군/.test(address);
            const regionTxt = isGunArea ? '달성군·군위군(군 지역)' : '대구 자치구(시 지역)';
            const isBasementFloor = floor.id === 'basement';
            if (isBasementFloor && (biz.daeguAcademyRule === 'academy' || biz.daeguAcademyRule === 'gyoseupso')) {
                checks.push({
                    axis: '4-2. 대구교육청 학원 조례 (지하·면적)',
                    level: 'danger',
                    badge: '🚨 조례 제5조 ④ 지하실 금지',
                    title: '지하층 학원·교습소 설치 원칙 금지! (대구광역시 학원 조례 제5조 제4항)',
                    detail: '「대구광역시 학원의 설립·운영 및 과외교습에 관한 조례」 제5조 제4항: 지하실은 학원이나 교습소의 강의실·실습실 및 부대시설로 사용할 수 없습니다! (유일한 예외: 건물 한 방향 이상이 지상에 완전 노출 + 제4조 4~6호 환기·채광·화장실·방음·소방 기준 충족 시). 계약 전 관할 교육지원청 현장 실사 확인 필수!'
                });
                daeguEduOrdinanceNote = '대구광역시 학원 조례 제5조 ④: 지하실 학원·교습소 설치 금지(한 방향 이상 지상 완전노출 예외) / 교습시간 05:00~22:00(제8조)';
            } else if (biz.daeguAcademyRule === 'academy') {
                const under60 = areaSqm < 60;
                const metList = [];
                if (areaSqm >= 60) metList.push('보습·논술(60㎡↑)');
                if (areaSqm >= (isGunArea ? 60 : 80)) metList.push(`진학·특수(${isGunArea ? '60' : '80'}㎡↑)`);
                if (areaSqm >= (isGunArea ? 80 : 110)) metList.push(`실용외국어·성인어학(${isGunArea ? '80' : '110'}㎡↑)`);
                if (areaSqm >= (isGunArea ? 100 : 130)) metList.push(`검정고시(${isGunArea ? '100' : '130'}㎡↑)`);
                if (areaSqm >= (isGunArea ? 130 : 230)) metList.push(`입시종합(${isGunArea ? '130' : '230'}㎡↑)`);
                checks.push({
                    axis: '4-2. 대구교육청 학원 조례 (시설·면적)',
                    level: under60 ? 'warn' : 'ok',
                    badge: under60 ? '최소 60㎡ 미만 (별표 1)' : `별표 1 충족 (${regionTxt})`,
                    title: under60
                        ? `검토 면적 ${pcNum(areaSqm, 1)}㎡ < 대구교육청 보습 최소 기준(60㎡) — 1인 교습소 또는 예능 별표 2 검토`
                        : `대구교육청 학원 조례 최소 면적 충족 — ${metList.join(' · ')} (${regionTxt})`,
                    detail: `「대구광역시 학원 조례」 제2·4·5·8조 · 별표 1(${regionTxt}): 단위 강의실 30~135㎡(종합반 85㎡↓, 1㎡당 1명↓), 실습실 45㎡↑, 지하실 금지(제5조④), 교습시간 05:00~22:00(제8조), 배상책임보험(1인 1.5억↑ / 1사고 10억↑ / 의료실비 3천만↑ · 제2조), 건물 전체 학원·독서실 수용인원 300명↑ 시 전기안전점검확인서 필수.`
                });
                daeguEduOrdinanceNote = `대구광역시 학원 조례(${regionTxt} · 별표 1): 보습 60㎡ / 진학 ${isGunArea ? '60' : '80'}㎡ / 외국어 ${isGunArea ? '80' : '110'}㎡ / 입시종합 ${isGunArea ? '130' : '230'}㎡↑ · 지하실 금지 · 05~22시 · 보험 1.5억/10억/3천만`;
            } else if (biz.daeguAcademyRule === 'study_cafe') {
                const minReading = isGunArea ? 90 : 130;
                const underMin = areaSqm < minReading;
                checks.push({
                    axis: '4-2. 대구교육청 독서실 조례 (면적)',
                    level: underMin ? 'warn' : 'ok',
                    badge: underMin ? `독서실 기준(${minReading}㎡) 미만` : `독서실 기준(${minReading}㎡↑) 충족`,
                    title: underMin
                        ? `학생 독서실 등록 최소 면적(${regionTxt} ${minReading}㎡) 미만 — 스터디카페(공간임대/휴게음식점) 검토`
                        : `대구교육청 독서실 등록 최소 면적(${regionTxt} ${minReading}㎡↑) 충족`,
                    detail: `「대구광역시 학원 조례」 제4조·제8조·별표 1: 학생 대상 독서실 등록 시 전체 ${minReading}㎡↑(${isGunArea ? '자치구 130㎡' : '달성·군위군 90㎡'}), 단위 열람실 60㎡↑(1㎡당 0.8명↓), 운영시간 자율(제8조), 배상보험(1.5억/10억/3천만). 자유업 스터디카페·휴게음식점은 구청 위생과·세무서 기준 별도.`
                });
                daeguEduOrdinanceNote = `대구광역시 학원 조례(${regionTxt} · 독서실): 전체 ${minReading}㎡↑ · 열람실 60㎡↑(1㎡당 0.8명↓) · 운영시간 자율(제8조)`;
            } else if (biz.daeguAcademyRule === 'gyoseupso') {
                checks.push({
                    axis: '4-2. 대구교육청 교습소 조례 기준',
                    level: 'ok',
                    badge: '지상층 적합 · 교습소 조례 확인',
                    title: '대구교육청 교습소 설치·운영 기준 확인 (지상층 적합 · 제2·5·8조)',
                    detail: '「대구광역시 학원 조례」 제2·5·8조: 지하실 금지(제5조④ — 지상층 적합), 교습시간 05:00~22:00(제8조), 배상책임보험 필수(1인당 1.5억↑ · 1사고당 5억↑ · 의료실비 3천만↑ · 제2조), 교습자 1인 1과목·동시 수용 9명 이하(학원법 제14조).'
                });
                daeguEduOrdinanceNote = '대구광역시 학원 조례(교습소): 지하실 금지(제5조④) · 교습시간 05:00~22:00(제8조) · 보험 1.5억/5억/3천만(제2조)';
            }
        }

        // ---------------------------------------------------------------------
        // 축 4-3: 담배소매인 지정기준 (「담배사업법 시행규칙」 제7조의3 · 대구 9개 구·군 지정기준 규칙)
        // ---------------------------------------------------------------------
        let tobaccoMeta = null;
        let daeguTobaccoOrdinanceNote = '';
        if (biz.tobaccoCheck) {
            const isPrimaryTobacco = biz.tobaccoCheck === 'primary';
            const detectedDistrict = String(p.selectedTobaccoDistrict || detectDaeguDistrict(address) || _pcSelectedTobaccoDistrict || '').trim();
            const tobRule = detectedDistrict ? getLiveTobaccoRule(detectedDistrict, liveRules) : null;
            const tobNational = (liveRules.nationalLaws || []).find(l => l.key === 'tobacco_rule') || { effectiveDate: '20260401', promulgationNo: '00027' };

            if (tobRule) {
                const distM = Number(tobRule.distanceMeters) || 50;
                const minFl = Number(tobRule.indoorMinFloors) || 6;
                const minGross = Number(tobRule.indoorMinGrossSqm) || 2000;
                const minStore = Number(tobRule.indoorMinStoreSqm) || 100;
                const meetsBuildingIndoor = groundFloors >= minFl && grossSqm >= minGross;
                const meetsStoreIndoor = areaSqm >= minStore;
                const indoorBits = [];
                if (meetsBuildingIndoor) {
                    indoorBits.push(`★ 건물 규모(${groundFloors}층·연면적 ${pcNum(grossSqm, 1)}㎡)가 구내소매인 건물 기준(${minFl}층↑·${pcNum(minGross, 0)}㎡↑) 충족(내부 출입구 요건 확인!)`);
                }
                if (meetsStoreIndoor) {
                    indoorBits.push(`★ 검토 면적(${pcNum(areaSqm, 1)}㎡)이 내벽 기준 실매장 구내소매인 기준(${minStore}㎡↑) 검토 가능 구간(창고·화장실·기둥 제외 실매장 재측정 필수!)`);
                }
                const indoorSummary = indoorBits.length > 0
                    ? indoorBits.join(' / ')
                    : `구내소매인(거리제한 예외) 기준: ${minFl}층↑·연면적 ${pcNum(minGross, 0)}㎡↑(내부 출입구) 또는 내벽 기준 실매장 ${minStore}㎡↑(냉장고·계산대 포함 / 창고·화장실·기둥 제외)`;

                const ruleEffTxt = pcFmtYmd(tobRule.effectiveDate);
                const isSeogu = tobRule.district === '서구';
                checks.push({
                    axis: '4-3. 담배소매인 지정거리 (대구 구·군 규칙)',
                    isTobaccoAxis: true,
                    level: isPrimaryTobacco ? (isViolationBuilding ? 'danger' : 'warn') : 'info',
                    badge: isViolationBuilding
                        ? '🚨 위반건축물 지정 불가'
                        : `대구 ${tobRule.district} ${distM}m 이상${isSeogu ? ' (개정예고)' : ''}`,
                    title: `[대구 ${tobRule.district}] 일반소매인 영업소 간 거리 [${distM}m 이상] 필수 · 구내 실매장 ${minStore}㎡↑ (${tobRule.name})`,
                    detail: `「담배사업법 시행규칙」 제7조의3(${pcFmtYmd(tobNational.effectiveDate)} 시행) · 「${tobRule.name}」(${ruleEffTxt} 시행 · 제${tobRule.promulgationNo || '-'}호): ① 일반소매인 기존 영업소 외벽~외벽 보행자 통행로 최단거리 [${distM}m 이상] 유지(2층↑·지하는 1층 출입구 중앙 기준), ② ${indoorSummary}, ③ 부적당 장소(약국·병의원·문구점·게임장·만화방·위반/가설건축물) 지정 불가. ④ ${tobRule.specialNote} 📞 사전 거리조회: ${tobRule.region} ${tobRule.dept}${tobRule.phone ? ` (${tobRule.phone})` : ''}`
                });
                daeguTobaccoOrdinanceNote = `${tobRule.name} (${ruleEffTxt} 시행 · 제${tobRule.promulgationNo || '-'}호): 일반소매인 이격거리 ${distM}m 이상 / 구내소매인 ${minFl}층↑·${pcNum(minGross, 0)}㎡↑ 또는 내벽 실매장 ${minStore}㎡↑ / 문의 ${tobRule.dept} ${tobRule.phone || ''}`;
                tobaccoMeta = { district: tobRule.district, rule: tobRule, isPrimary: isPrimaryTobacco };
            } else {
                const allDistSummary = DAEGU_DISTRICTS_ORDER.map(dName => {
                    const r = getLiveTobaccoRule(dName, liveRules);
                    const dm = (r && r.distanceMeters) || 50;
                    const sm = (r && r.indoorMinStoreSqm) || 100;
                    return `${dName} ${dm}m${sm !== 100 ? `(실매장${sm}㎡)` : ''}`;
                }).join(' · ');
                checks.push({
                    axis: '4-3. 담배소매인 지정거리 (대구 9개 구·군 규칙)',
                    isTobaccoAxis: true,
                    level: isPrimaryTobacco ? 'warn' : 'info',
                    badge: '대구 9개 구·군 현행 50m↑ · 구 선택',
                    title: '대구 9개 구·군 담배소매인 지정거리 조회 (소재지 입력 또는 아래 구·군 선택)',
                    detail: `「담배사업법 시행규칙」 제7조의3(${pcFmtYmd(tobNational.effectiveDate)} 시행) 및 대구 9개 구·군 규칙 실시간 기준: [${allDistSummary}]. 공통: ① 적법 건축물(위반·가설 불가), ② 외벽~외벽 보행자 최단거리 기준, ③ 구내소매인(6층↑·연면적 2,000㎡↑ 또는 내벽 실매장 100㎡↑ · 단 군위군 165㎡↑), ④ 약국·병의원·청소년 이용장소 불가. ※ 서구 2026.10.07 전부개정규칙안 입법예고 진행 중. 위 소재지에 구·군명을 입력하거나 아래 구·군 버튼을 누르면 해당 구청 기준·담당부서 전화번호가 즉시 표시됩니다.`
                });
                daeguTobaccoOrdinanceNote = `대구 9개 구·군 담배소매인 지정기준 규칙: 전 구·군 현행 50m 이상 (구내 6층↑·2,000㎡↑ / 내벽 실매장 100㎡↑ · 단 군위군 165㎡↑ · 서구 2026.10.07 입법예고 진행 중)`;
                tobaccoMeta = { district: '', rule: null, isPrimary: isPrimaryTobacco };
            }
        }

        // ---------------------------------------------------------------------
        // 축 5: 장애인 편의시설 의무 (장애인등편의법 제9조 · 시행령 제5조③ 단서 · 별표 1 · 부칙 제32607호/제34892호!)
        // ---------------------------------------------------------------------
        const ada = biz.adaRule;
        const adaNotApplicable = (ada.applicable === false || ada.threshold === null) && !ada.factoryEmployerRule;
        const isPre2022 = bldgDateInt > 0 && bldgDateInt < 20220501;
        const isPost2022 = bldgDateInt >= 20220501;
        const needsUseChange = useCheckLevel === 'danger' || useCheckLevel === 'warn';
        // 대통령령 제34892호 (2024.9.19 공포) 적용일: 연면적 2,000㎡↑ 2025.03.20 / 2,000㎡↓ 2025.09.20
        const decree2024CutoffInt = (grossSqm >= 2000) ? 20250320 : 20250920;
        const decree2024CutoffStr = (grossSqm >= 2000) ? '2025.03.20' : (grossSqm > 0 ? '2025.09.20' : '2025.03.20·09.20');
        const isPre2024Decree = bldgDateInt > 0 && bldgDateInt < (grossSqm > 0 ? decree2024CutoffInt : 20250320);
        const isPost2024Decree = bldgDateInt >= (grossSqm > 0 ? decree2024CutoffInt : 20250920);

        let adaLevel = 'ok';
        let adaBadge = '';
        let adaTitle = '';
        let adaDetail = '';

        if (ada.factoryEmployerRule) {
            adaLevel = 'info';
            adaBadge = '상시근로자 50명↑ 기준';
            adaTitle = '공장 장애인 편의시설 — 면적 아닌 [장애인고용의무 사업주(상시 50명↑)] 여부 기준 (별표 1 파목)';
            adaDetail = '「장애인등편의법 시행령」 별표 1 제2호 파목: 물품 제조·가공·수리 공장은 바닥면적이 아니라 「장애인고용촉진 및 직업재활법」상 장애인고용의무가 있는 사업주(상시근로자 50명 이상)가 운영하는 시설에 한해 편의시설 설치 의무가 적용됩니다.';
        } else if (adaNotApplicable) {
            adaLevel = 'ok';
            adaBadge = '별표 1 의무대상 아님';
            adaTitle = ada.label;
            adaDetail = '「장애인등편의법 시행령」 별표 1 설치 대상시설에는 해당하지 않으나, 개별 업종 법령(음악산업법·식품위생법·건축법)의 출입구·통로폭·피난 기준은 별도 확인해야 합니다.';
        } else if (ada.is2024NewTarget) {
            // 2024.9.19 대통령령 제34892호 신설·확대 대상: 제2종근생 학원·교습소·독서실·동물병원(300㎡↑)·공연장(500㎡↓)·안마시술소
            const minReq = Number(ada.threshold) || 0;
            const legacyTh = ada.legacyThreshold;
            const hitsLegacy = legacyTh !== null && legacyTh !== undefined && combinedSameUseSqm >= legacyTh;
            if (minReq > 0 && combinedSameUseSqm < minReq) {
                adaLevel = 'ok';
                adaBadge = `기준(${minReq}㎡) 미만`;
                adaTitle = `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ < ${minReq}㎡ — 제1종근생 해당으로 편의시설 의무 제외`;
                adaDetail = `${ada.label} — 현재 합계 ${pcNum(combinedSameUseSqm, 1)}㎡로 ${minReq}㎡ 미만(제1종근생)에 해당하나, 같은 건물 내 동일 업종 합산이 ${minReq}㎡ 이상이 되면 제2종근생 기준을 확인해야 합니다.`;
            } else if (hitsLegacy) {
                adaLevel = 'warn';
                adaBadge = `${legacyTh}㎡↑ 종전 기준 의무`;
                adaTitle = `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ ≥ ${legacyTh}㎡ — 신축·기존 건물 모두 편의시설 확인 필수`;
                adaDetail = `「장애인등편의법 시행령」 별표 1 (${ada.law}): ${legacyTh}㎡ 이상 구간은 2024.9.19 개정 이전 종전 규정에서도 설치 의무 대상입니다. 주출입구 접근로·단차 제거(경사로)·출입문 유효폭(0.9m↑)·장애인 화장실·승강기 등 기준 충족 여부를 관할 구청에 확인하세요 (단, 기존 동일 용도 단순 승계는 기존 준공 기준 유지).`;
            } else if (isPost2024Decree) {
                adaLevel = 'warn';
                adaBadge = `2025년 신축·허가 의무`;
                adaTitle = `${decree2024CutoffStr} 이후 건물(${bldgDateLabel}) — 2024.9.19 개정 편의시설 의무 적용! (${pcNum(combinedSameUseSqm, 1)}㎡)`;
                adaDetail = `「장애인등편의법 시행령」 별표 1 (${ada.law}) · 부칙 제34892호 제2조: 적용일(${decree2024CutoffStr}) 이후 허가·신축 건축물이므로 주출입구 접근로·경사로·출입문 유효폭(0.9m↑)·장애인 화장실 등 의무 기준을 관할 구청에 반드시 확인하세요.`;
            } else if (isPre2024Decree) {
                adaLevel = 'ok';
                adaBadge = '기존 건물 비소급 (부칙 제3조)';
                adaTitle = `적용일(${decree2024CutoffStr}) 이전 기존 건물(${bldgDateLabel}) — 2024.9.19 신설 기준 비소급! (${pcNum(combinedSameUseSqm, 1)}㎡)`;
                adaDetail = `★ 핵심 팩트(대통령령 제34892호 부칙 제3조 ①② · 2024.9.19 공포): 연면적 2,000㎡ 이상은 2025.03.20, 2,000㎡ 미만은 2025.09.20 전에 이미 설치(허가·시공)된 기존 건축물은 이후 증축·대수선·용도변경을 하더라도 2024.9.19 신설·확대된 제2종근생 기준이 소급 적용되지 않고 [종전의 규정]에 따릅니다!${legacyTh ? ` (단, 동일 건물 합계 ${legacyTh}㎡ 이상 구간으로 넘어가면 종전 규정상 의무 대상)` : ''}`;
            } else {
                adaLevel = 'warn';
                adaBadge = '허가일·연면적 확인 (부칙 제3조)';
                adaTitle = `2024.9.19 개정 대상(${pcNum(combinedSameUseSqm, 1)}㎡) — 기존 건물(2025.3.20/9.20 이전)은 비소급 · 신축은 의무`;
                adaDetail = `★ 핵심 팩트(대통령령 제34892호 부칙 제2·3조): ① 연면적 2,000㎡↑은 2025.03.20, 2,000㎡↓은 2025.09.20 이후 신축·허가 건물부터 편의시설 의무 적용! ② 그 이전 기존 건축물은 용도변경·대수선을 하더라도 종전의 규정이 적용됩니다. 건축물대장 PDF를 올리시면 허가일·연면적으로 자동 판별합니다.`;
            }
        } else if (ada.is2022Expanded50) {
            // 소매점 · 휴게/일반음식점 · 제과점 · 이용원/미용원 · 키즈카페 음식점겸업 (2022.5.1 대통령령 제32607호 300㎡→50㎡ 확대 · 부칙 제2조 비소급!)
            if (combinedSameUseSqm < 50) {
                adaLevel = 'ok';
                adaBadge = '기준(50㎡) 미만';
                adaTitle = `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ < 50㎡ — 장애인 편의시설 의무 제외 (별표 1 비고 1)`;
                adaDetail = `${ada.label} — 동일 건축물 내 동종 용도 합계 50㎡ 미만은 신축·용도변경 모두 장애인 편의시설 설치 의무 대상이 아닙니다.`;
            } else if (combinedSameUseSqm >= 300) {
                adaLevel = 'warn';
                adaBadge = '300㎡↑ 의무 대상 (공통)';
                adaTitle = `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ ≥ 300㎡ — 신축·기존 건물 모두 편의시설 확인 필수`;
                adaDetail = `「장애인등편의법 시행령」 별표 1: 300㎡ 이상은 2022.5.1 개정 이전 종전 기준에서도 설치 의무 대상입니다. 주출입구 접근로·단차 제거(경사로)·출입문 유효폭(0.9m↑)·장애인 화장실 등 설치 여부를 관할 구청에 확인하세요 (단, 기존 동일 용도 건물 단순 승계는 기존 준공 기준 유지).`;
            } else if (isPost2022) {
                adaLevel = 'warn';
                adaBadge = '2022.5.1↑ 신축 · 50㎡↑ 적용';
                adaTitle = `2022.5.1 이후 건물(${bldgDateLabel}) · ${pcNum(combinedSameUseSqm, 1)}㎡(≥ 50㎡) — 편의시설 기준 적용!`;
                adaDetail = `「장애인등편의법 시행령」 별표 1 (대통령령 제32607호 · 2022.5.1 시행): 2022.5.1 이후 신축·허가 건물의 50㎡ 이상 시설은 주출입구 접근로·턱 제거(경사로)·출입문 유효폭(0.9m↑) 등 장애인 편의시설 설치가 의무입니다.`;
            } else if (isPre2022 && useCheckLevel === 'ok') {
                adaLevel = 'ok';
                adaBadge = '기존 건물 단순 입점 (50㎡ 비소급)';
                adaTitle = `2022.5.1 이전 기존 근생 단순 입점(${pcNum(combinedSameUseSqm, 1)}㎡) — 50㎡ 기준 비소급(종전 300㎡↑ 적용)!`;
                adaDetail = `★ 핵심 팩트(시행령 부칙 제32607호 제2조): 본 건물은 2022.5.1 이전(${bldgDateLabel}) 허가·승인 건물로, [용도변경·대수선·증축 없이 기존 근생 공간에 단순 임차·영업신고]하는 경우(50~299㎡) 강화된 50㎡ 기준이 [소급 적용되지 않습니다](종전 300㎡ 이상 기준 유지)! 단, 대장 용도변경·대수선을 수반하는 공사를 하면 50㎡↑ 기준이 적용되므로 공사 범위를 구청에 확인하세요.`;
            } else if (isPre2022 && needsUseChange) {
                adaLevel = 'warn';
                adaBadge = '용도변경 시 50㎡↑ 적용 주의';
                adaTitle = `2022.5.1 이전(${bldgDateLabel}) 건물이나 용도변경·기재변경 수반 시 50㎡↑ 기준 적용 가능 (${pcNum(combinedSameUseSqm, 1)}㎡)`;
                adaDetail = `「장애인등편의법 시행령」 부칙 제32607호 제2조 제1·2항: 2022.5.1 이전 기존 건물은 단순 임차·동일 용도 승계 시 50㎡ 기준이 비소급(종전 300㎡↑)이지만, 용도변경·대수선·증축을 수반하면 제5조에 따라 50㎡↑ 편의시설(출입구 단차 경사로·유효폭 0.9m↑ 등)이 요구될 수 있습니다. 계약 전 관할 구청 장애인복지과·건축과에 사전 확인하세요.`;
            } else {
                adaLevel = 'warn';
                adaBadge = '신축(2022.5.1↑)·용도변경 시 50㎡↑';
                adaTitle = `검토 ${pcNum(combinedSameUseSqm, 1)}㎡(50~299㎡) — 기존 근생 단순 입점은 비소급 / 신축·용도변경 시 50㎡↑ 적용`;
                adaDetail = `★ 핵심 팩트(시행령 부칙 제32607호 제2조 · 2022.5.1 시행): ① 2022.5.1 이전 기존 근생 건물에 용도변경·대수선 없이 단순 임차·영업신고 시 50㎡ 기준 [비소급](종전 300㎡↑ 기준)! ② 2022.5.1 이후 신축·허가 건물이거나 용도변경·대수선 수반 시 [50㎡↑ 편의시설 의무 적용]! 위에서 건축물대장 PDF를 올리시면 허가일·사용승인일로 자동 판별해 드립니다.`;
            }
        } else if (ada.biko100ExemptOnChange) {
            // 의원 · 치과의원 · 한의원 · 산후조리원 (시행령 제5조 ③ 단서 · 별표 1 가목 8 · 비고 3: 100㎡ 미만 기존 건물 용도변경·대수선 제외!)
            if (combinedSameUseSqm < 100) {
                adaLevel = (bldgDateInt > 0) ? 'ok' : 'warn';
                adaBadge = '100㎡ 미만 기존건물 용도변경 제외';
                adaTitle = `100㎡ 미만(${pcNum(combinedSameUseSqm, 1)}㎡${bldgDateLabel ? ` · ${bldgDateLabel}` : ''}) — 기존 건물 용도변경·대수선 의무 제외 (신축·별동증축·전부개축만 의무)`;
                adaDetail = `★ 핵심 팩트(「장애인등편의법 시행령」 제5조 제3호 단서 · 별표 1 제2호 가목 8 · 비고 3): 바닥면적 합계 100㎡ 미만 의원·치과의원·한의원·산후조리원은 기존 건축물에서 용도변경·대수선으로 입점할 때 장애인 편의시설 설치 의무에서 제외됩니다! (단, 최초 신축·별개의 건축물 증축·전부 개축·재축 시에는 면적 무관 의무 적용 — 신축 분양 상가 최초 입점 여부 확인)`;
            } else {
                adaLevel = 'warn';
                adaBadge = '100㎡↑ 편의시설 확인 필수';
                adaTitle = `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡(≥ 100㎡${bldgDateLabel ? ` · ${bldgDateLabel}` : ''}) — 용도변경·대수선·신축 시 편의시설 확인 필수 (별표 1 가목 8)`;
                adaDetail = `「장애인등편의법」 제9조 · 시행령 제5조 ③ · 별표 1 제2호 가목 (8) · 비고 3: 100㎡ 이상 의원·산후조리원은 신축·용도변경·대수선 시 주출입구 접근로·단차 제거(경사로)·출입문 유효폭(0.9m↑)·장애인 화장실·승강기(500㎡↑ 의무/미만 권장 등 별표 2 기준) 적용 여부를 관할 구청·보건소에 반드시 확인하세요 (※ 2022.5.1 이전 이미 동일 용도였던 공간을 용도변경·대수선 없이 단순 승계 시 종전 500㎡↑ 기준 유지).`;
            }
        } else {
            const adaTriggered = ada.threshold === 0 || combinedSameUseSqm >= ada.threshold;
            adaLevel = adaTriggered ? 'warn' : 'ok';
            adaBadge = adaTriggered ? '편의시설 확인 필수' : `기준(${ada.threshold}㎡) 미만`;
            adaTitle = adaTriggered
                ? `${ada.label} (현 검토 ${pcNum(combinedSameUseSqm, 1)}㎡)`
                : `동일 건축물 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ < 기준 ${ada.threshold}㎡`;
            adaDetail = adaTriggered
                ? `「장애인등편의법」 제9조·시행령 별표 1 (${ada.law}): 신축·증축·대수선·용도변경 시 주출입구 접근로·턱 제거(경사로)·출입문 유효폭(0.9m↑)·장애인 화장실·승강기 등 기준 적용 여부를 관할 구청에 확인하세요 (※ 용도변경·대수선 없이 기존 동일 용도 공간을 단순 승계하는 경우 소급 적용되지 않음).`
                : `${ada.label} — 현재 면적 기준 미만이나, 같은 건물 내 동일 업종 합산 면적이 ${ada.threshold}㎡ 이상이면 편의시설 의무 대상이 되므로 대장 전체 합계를 확인하세요.`;
        }

        checks.push({
            axis: '5. 장애인 편의시설 의무',
            level: adaLevel,
            badge: adaBadge,
            title: adaTitle,
            detail: adaDetail
        });

        // ---------------------------------------------------------------------
        // 축 6: 하수도 원인자부담금(대구 하수도 조례 제17조) · 직통계단 2개소 · 주차장(대구 주차장 조례 제16조)
        // ---------------------------------------------------------------------
        const is3PlusFloor = ['3f', '4_10f', '11f_plus'].includes(floor.id);
        const isBasement = floor.id === 'basement';
        const isNonEvacFloor = floor.id !== '1f_direct' && floor.id !== '1f_mall';
        let needsTwoStairs = false;
        let twoStairReason = '';
        let twoStairFloorLimit = isBasement ? 200 : (is3PlusFloor ? 400 : 0);
        if (isBasement && areaSqm >= 200) {
            needsTwoStairs = true;
            twoStairReason = `지하층 거실 바닥면적 ${pcNum(areaSqm, 1)}㎡ ≥ 200㎡ (건축법 시행령 제34조 제2항 제5호)`;
        } else if (biz.twoStairRule === 'cinema_any' && isNonEvacFloor) {
            const cinemaLimit = reqUse.code === 'culture_use' ? 200 : 300;
            twoStairFloorLimit = cinemaLimit;
            if (areaSqm >= cinemaLimit) {
                needsTwoStairs = true;
                twoStairReason = `${reqUse.code === 'culture_use' ? '문화 및 집회시설 공연장' : '제2종근생 공연장'}(피난층 외) 바닥면적 ${pcNum(areaSqm, 1)}㎡ ≥ ${cinemaLimit}㎡ (제34조 제2항 제1호)`;
            }
        } else if ((biz.twoStairRule === 'any_200' || reqUse.code === 'amuse_use') && isNonEvacFloor) {
            twoStairFloorLimit = 200;
            if (areaSqm >= 200) {
                needsTwoStairs = true;
                twoStairReason = `위락시설 주점영업 층(피난층 외) 바닥면적 ${pcNum(areaSqm, 1)}㎡ ≥ 200㎡ (제34조 제2항 제1호)`;
            }
        } else if (is3PlusFloor && (biz.twoStairRule === '3f_200' || reqUse.code === 'sales_use' || reqUse.code === 'lodging_use')) {
            twoStairFloorLimit = 200;
            if (areaSqm >= 200) {
                needsTwoStairs = true;
                twoStairReason = `3층 이상 학원·독서실·의료·판매·숙박시설 거실 ${pcNum(areaSqm, 1)}㎡ ≥ 200㎡ (제34조 제2항 제2호)`;
            }
        } else if (is3PlusFloor && biz.twoStairRule === 'pc_3f_300') {
            twoStairFloorLimit = 300;
            if ((combinedSameUseSqm >= 300 && areaSqm >= 200) || areaSqm >= 300) {
                needsTwoStairs = true;
                twoStairReason = `3층 이상 PC방(해당 용도 합계 ${pcNum(combinedSameUseSqm, 1)}㎡ ≥ 300㎡ · 거실 200㎡↑) (제34조 제2항 제2호)`;
            }
        } else if (is3PlusFloor && areaSqm >= 400) {
            needsTwoStairs = true;
            twoStairReason = `3층 이상 일반 거실 ${pcNum(areaSqm, 1)}㎡ ≥ 400㎡ (제34조 제2항 제4호)`;
        }

        const infraBits = [];
        if (biz.sewageRisk === 'high') {
            infraBits.push(`★ [정화조·하수도 원인자부담금 고위험] 「하수도법」 제61조 · 「대구광역시 하수도 사용 조례」 제17조(${pcFmtYmd(sewageOrd && sewageOrd.effectiveDate)} 시행): 1회 행정행위 1일 오수발생량 10㎥↑ 시 [전체 오수량], 누적 10㎥↑ 시 [10㎥ 초과분]을 건축물 소유자에게 부과(기납부 오수량 공제 · 제17조 ① 7호, 용도변경 인·허가 또는 승인 전 납부 · 제17조 ② 2호). 계약 전 구청 환경/하수과에 기존 정화조 용량 확인 및 비용 부담 특약 필수!`);
        } else if (biz.sewageRisk === 'medium') {
            infraBits.push('정화조·하수도(대구시 하수도 조례 제17조): 업종 전환·용도변경 시 1일 오수발생량 10㎥ 이상 증가 여부(누적 합산 주의 · 기납부 공제) 및 급배수 배관 확인 권장.');
        }
        if (needsTwoStairs) {
            infraBits.push(`★ [직통계단 2개소 필수 확인] ${twoStairReason} — 복도·계단·화장실 제외 거실 합계 기준이며, 2개소 출입구 간 이격거리(평면 대각선 1/2↑ · 스프링클러 시 1/3↑, 피난방화규칙 제8조 ②)까지 도면·현장 확인 필수!`);
        }
        if (useCheckLevel === 'danger' || useCheckLevel === 'warn') {
            infraBits.push(`부설주차장(대구시 주차장 조례 제15·16조 · ${pcFmtYmd(parkingOrd && parkingOrd.effectiveDate)} 시행): 용도변경 시 법정 주차대수 증가분 확보 여부 확인 (※ 부설주차장 10대 이상 시설은 총 주차대수의 3% 이상 장애인 전용주차구획 설치 의무).`);
        }
        // 「대구광역시 건축 조례」 제36조·별표 3 대지안의 공지 · 제30조 조경 · 제32조/제43조④ 공개공지
        if (biz.id === 'gosiwon') {
            infraBits.push(`★ [대구 건축조례 제36조·별표 3] 고시원(5실 이상)·다중/다가구(5가구↑)는 인접대지경계선으로부터 [1m 이상] 이격 기준 적용.`);
        } else if (
            combinedSameUseSqm >= 1000 &&
            ['sales_use', 'sports_use', 'lodging_use', 'med_use', 'culture_use'].includes(reqUse.code)
        ) {
            infraBits.push(`★ [대구 건축조례 제36조·별표 3] 바닥면적 합계 1,000㎡ 이상 판매·숙박(일반숙박 제외)·문화·종교·운동·종합병원·장례식장은 건축선 [3m 이상] / 인접대지경계선 [1.5m 이상](상업지역 제외) 이격 확인.`);
        }
        const openSpaceMin = Number(bldgMetrics.openSpaceMinSqm) || 5000;
        if (grossSqm >= openSpaceMin || areaSqm >= openSpaceMin) {
            infraBits.push(`★ [대구 건축조례 제32조·제43조 ④] 바닥면적 합계 ${pcNum(openSpaceMin, 0)}㎡ 이상 판매·업무·의료·운동·숙박·위락·문화집회 시설은 공개공지(5~10%, 1개소 60㎡·폭 5m↑) 확보 대상이며, 공개공지를 테라스·적치물 등 타 용도로 전용 시 [이행강제금 가중 부과(제43조 ④)] 대상입니다!`);
        } else if (isComZone) {
            infraBits.push(`대구 건축조례 제30조(대지 안의 조경): 대지 200㎡↑ 조경 의무(연면적 1,000㎡↓ 5% / 2,000㎡↓ 10% / 2,000㎡↑ 15%) — 단, 상업지역 대지 ${bldgMetrics.landscapingExemptComSqm || 500}㎡ 이하는 조경 면제(제30조 ③).`);
        }

        checks.push({
            axis: '6. 정화조·하수도·계단·주차·대구 건축조례',
            level: (biz.sewageRisk === 'high' || needsTwoStairs || grossSqm >= openSpaceMin) ? 'warn' : 'ok',
            badge: needsTwoStairs ? '직통계단·건축조례 확인' : (biz.sewageRisk === 'high' ? '하수도 원인자부담금 고위험' : (grossSqm >= openSpaceMin ? '공개공지·인프라 확인' : '일반 기준 확인')),
            title: needsTwoStairs
                ? `직통계단 2개소 확인 대상 + ${biz.sewageRisk === 'high' ? '정화조·하수도 원인자부담금 고위험 업종' : '인프라·대구 건축조례 점검'}`
                : (biz.sewageRisk === 'high' ? '오수발생량 높은 업종 — 정화조 용량 · 대구시 하수도 원인자부담금 사전 조회 필수' : '급배수 · 전기용량 · 대구 건축/주차장 조례 확인'),
            detail: infraBits.length > 0 ? infraBits.join(' ') : `입점 전 전기 계약전력(냉난방·장비), 급배수 배관, 부설주차장 대수(대구시 주차장 조례 제16조: 10대↑ 시 장애인 주차구획 3%↑) 및 대구 건축조례(조경·대지안의 공지·공개공지 전용 금지)를 현장 확인하세요.`
        });

        // ---------------------------------------------------------------------
        // 축 7: 소방 · 다중이용업 완비증명 실시간 통합 (fire-safety-checker.js 엔진 재사용!)
        // ---------------------------------------------------------------------
        let fireEval = null;
        let fireLedgerDiag = null;
        if (typeof window.analyzeBuildingLedgerFireSafety === 'function' && (bldgLedger || jeonyuLedger)) {
            fireLedgerDiag = window.analyzeBuildingLedgerFireSafety(bldgLedger, jeonyuLedger);
        }
        const includeFireInOutputs = p.includeFireInOutputs !== false;
        const excludeIdxForFire = (selectedChoice && selectedChoice.source === 'floor_row') ? selectedChoice.rawEntryIdx : -999;
        const autoOtherMulti = Boolean(fireLedgerDiag && (
            fireLedgerDiag.hasDormitory ||
            (fireLedgerDiag.detectedMultiUses || []).some(d => (d.kind === 'multi' || d.kind === 'dormitory') && d.idx !== excludeIdxForFire)
        ));
        const hasOtherMultiInBuilding = Boolean(p.hasOtherMultiInBuilding) || autoOtherMulti;
        const hasInteriorRemodel = p.hasInteriorRemodel !== false;

        if (typeof window.evaluateFireSafetyCompliance === 'function') {
            fireEval = window.evaluateFireSafetyCompliance({
                bizType: biz.fireBizId || 'office',
                floorType: floor.id,
                areaSqm,
                address,
                title,
                hasOtherMultiInBuilding,
                hasInteriorRemodel,
                ledgerDiagnosis: fireLedgerDiag,
                includeLedgerInOutputs: Boolean(fireLedgerDiag) && includeFireInOutputs,
                selectedLedgerChoice: selectedChoice
            });
            const fireLevel = fireEval.status === 'required' ? 'danger' : ((fireEval.status === 'conditional' || fireEval.status === 'special') ? 'warn' : 'ok');
            checks.push({
                axis: '7. 소방 · 다중이용업 완비증명',
                level: fireLevel,
                badge: fireEval.badgeText,
                title: fireEval.headline,
                detail: [
                    fireEval.reasonLines[0] || '',
                    fireLedgerDiag && fireLedgerDiag.safetyClass ? `[건축물대장] ${fireLedgerDiag.safetyClass}` : '',
                    fireLedgerDiag && fireLedgerDiag.inspectionSchedule ? `[자체점검] ${fireLedgerDiag.inspectionSchedule.summary}` : ''
                ].filter(Boolean).join(' / ')
            });
        }

        // ---------------------------------------------------------------------
        // 중개사가 추가로 꼭 확인해야 할 체크포인트 (동일업종 합산·서류누락·연쇄규제·현장실사)
        // ---------------------------------------------------------------------
        const additionalChecks = [];
        const addCheck = (priority, category, itemTitle, why, howToVerify) => {
            additionalChecks.push({ priority, category, title: itemTitle, why, howToVerify });
        };

        // (A) 공적장부 누락 · 교차발급 가이드
        if (!bldgLedger && jeonyuLedger) {
            addCheck(
                'critical',
                '공적장부 추가 발급',
                '집합건축물대장 [표제부](및 총괄표제부) 추가 업로드 필수',
                '현재 [전유부] 1장만 분석되어 건물 전체의 타 호실 동일업종 누적면적, 표제부 위반건축물, 연면적, 건축허가일, 부설주차장 총 대수, 건물 소방안전관리 등급을 확인할 수 없습니다.',
                '정부24·세움터에서 해당 동 [집합건축물대장 표제부](같은 대지 내 2동 이상이면 [총괄표제부] 포함) PDF를 발급해 위 칸에 추가로 올리세요.'
            );
        } else if (bldgLedger && bldgLedger.isChonggwal) {
            addCheck(
                'critical',
                '공적장부 추가 발급',
                '해당 동 [표제부] 및 해당 호실 [전유부] 추가 업로드 필수',
                '총괄표제부에는 층별 세부 용도·면적과 개별 동 위반내역이 생략됩니다. 또한 「건축법 시행령」 별표 1 제3호 가목에 따라 하나의 대지에 2동 이상 건축물이 있으면 같은 건축물로 보아 동일업종 면적을 합산 검토해야 합니다.',
                '임대할 동(棟)의 [표제부]와 [전유부] PDF를 함께 발급해 교차분석하고, 다른 동에 동일 업종이 입점해 있는지도 확인하세요.'
            );
        } else if (!bldgLedger && !jeonyuLedger) {
            addCheck(
                'warn',
                '공적장부 추가 발급',
                '건축물대장(표제부·전유부) PDF 업로드 후 위반건축물·동일업종 합산·허가일 확정',
                '현재 수동 입력 기준 사전 검토입니다. 실제 건축물대장의 위반건축물 표기, 타 층 동일업종 누적면적, 부속용도(주차장·기계실) 여부, 건축허가일(장애인편의·스프링클러 비소급 판별)은 대장 원본 확인이 필수입니다.',
                '정부24·세움터에서 최신 건축물대장 PDF를 내려받아 위 업로드 칸에 넣으세요.'
            );
        }
        if (!landPlan) {
            addCheck(
                'warn',
                '공적장부 추가 발급',
                '토지이용계획확인원(토지이음 무료) 추가 발급·교차검증 권장',
                '건축물대장만으로는 [지구단위계획구역(권장·불허용도)], [학교 교육환경보호구역(절대 50m·상대 200m)], [접도 도로폭(판매시설 15m↑ 등)], 구 대장 누락 [용도지역 1·2·3종 구분]을 놓쳐 중개사고가 발생할 수 있습니다.',
                '토지이음(eum.go.kr)에서 지번 조회 후 PDF 저장 → 위 [토지이용계획확인원 올리기]에 넣으세요.'
            );
        }

        // (B) 동일 건축물 내 동일업종 바닥면적 합산 정밀 가이드 (별표 1 비고 제1·2호 + 초과 시 연쇄규제!)
        let areaThreshold = 0;
        let overUseLabel = '';
        let overUseCode = '';
        let overUseGroup = 0;
        let underUseGroup = 7;
        if (biz.useRule.kind === 'threshold') {
            areaThreshold = biz.useRule.threshold;
            overUseLabel = biz.useRule.over.label;
            overUseCode = biz.useRule.over.code;
            overUseGroup = biz.useRule.over.group;
            underUseGroup = biz.useRule.under.group;
        } else if (biz.useRule.kind === 'multi_tier') {
            const topTier = biz.useRule.tiers[biz.useRule.tiers.length - 1];
            const midTier = biz.useRule.tiers.length >= 3 ? biz.useRule.tiers[1] : biz.useRule.tiers[0];
            areaThreshold = midTier.max;
            overUseLabel = topTier.label;
            overUseCode = topTier.code;
            overUseGroup = topTier.group;
            underUseGroup = midTier.group;
        }

        if (areaThreshold > 0) {
            const isExceeded = combinedSameUseSqm >= areaThreshold;
            const isNearLimit = !isExceeded && combinedSameUseSqm >= areaThreshold * 0.75;
            const remainSqm = Math.max(0, Math.round((areaThreshold - combinedSameUseSqm) * 10) / 10);
            const isHigherGroupJump = overUseGroup > 0 && underUseGroup > 0 && overUseGroup < underUseGroup;
            const isDanran = biz.id === 'bar_danran';
            const sameRowsTxt = existingSameUseSqm > 0 && existingSameUseRows.length > 0
                ? `대장에서 탐지된 기존 동종 용도 [${existingSameUseRows.slice(0, 4).map(r => `${r.floor} ${r.use} ${pcNum(r.sqm, 1)}㎡`).join(', ')}${existingSameUseRows.length > 4 ? ` 외 ${existingSameUseRows.length - 4}건` : ''}${jeonyuDeductedSqm > 0 ? ` · 본 전유호실 기포함분 ${pcNum(jeonyuDeductedSqm, 1)}㎡ 차감` : ''}] 합계 ${pcNum(existingSameUseSqm, 1)}㎡ + 본 영업장 ${pcNum(areaSqm, 1)}㎡ = 총 ${pcNum(combinedSameUseSqm, 1)}㎡.`
                : `검토 면적 ${pcNum(combinedSameUseSqm, 1)}㎡(기준 ${pcNum(areaThreshold, 0)}㎡).`;

            if (isExceeded) {
                const rawChainItems = [];
                if (isHigherGroupJump) {
                    rawChainItems.push(`[상위 시설군 용도변경 허가](「건축법」 제19조 ②: ${FACILITY_GROUPS[underUseGroup]}→${FACILITY_GROUPS[overUseGroup]}, 500㎡↑ 허가는 건축사 설계 및 사용승인 필수)`);
                    rawChainItems.push(`[부설주차장 추가 확보](「대구시 주차장 조례」 제15조·별표 2: 용도 전환으로 법정 주차대수가 늘어나면 부족분 확보 불가 시 용도변경 자체가 반려!)`);
                    rawChainItems.push(`[구조안전 확인서 제출 여부](「건축법 시행령」 제32조: 상위군 용도변경·대수선 수반 시 기존 건물 구조안전/내진 확인 필요 여부 건축사 사전 검토)`);
                } else if (overUseGroup > underUseGroup) {
                    rawChainItems.push(`[하위 시설군 용도변경 신고](「건축법」 제19조 ②: ${FACILITY_GROUPS[underUseGroup]}→${FACILITY_GROUPS[overUseGroup]}) 및 용도지역 한도(예: 1종일반주거 500㎡↑ 업무시설 불가) 확인`);
                    rawChainItems.push(`[부설주차장 기준 변동 여부](「대구시 주차장 조례」 제15조: 용도 전환에 따른 주차대수 증감 확인)`);
                } else if (underUseGroup === 7 && overUseGroup === 7) {
                    rawChainItems.push(`[제1종→제2종 근생 전환](용도지역 허용 여부·정화조 용량 및 하수도 원인자부담금·장애인편의시설 기준 확인)`);
                } else {
                    rawChainItems.push(`[같은 시설군(${FACILITY_GROUPS[overUseGroup]}) 내 건축물대장 기재내용 변경 신청](「건축법」 제19조 ③) 및 전환 용도의 용도지역·부설주차장 기준 확인`);
                }
                if (['edu_use', 'sales_use', 'lodging_use', 'culture_use', 'amuse_use', 'med_use'].includes(overUseCode)) {
                    rawChainItems.push(`[직통계단 2개소·피난 기준 강화](「건축법 시행령」 제34조 ②: [${overUseLabel}] 전환 시 피난층 외/3층 이상 2개소 기준이 400㎡→200㎡로 강화!)`);
                } else {
                    rawChainItems.push(`[직통계단·피난 기준 확인](「건축법 시행령」 제34조 ②: 지하층 200㎡↑ · 3층 이상 거실 400㎡↑ 해당 여부 확인)`);
                }
                rawChainItems.push(`[장애인 편의시설·소방 등급 확인](「장애인등편의법」·「소방시설법」: 500㎡↑ 교육연구/업무/운동, 1,000㎡↑ 판매, 300㎡↑ 휴게음식점·동물병원 등 전환 기준 확인)`);
                const circNums = ['①', '②', '③', '④', '⑤', '⑥'];
                const chainItems = rawChainItems.map((txt, idx) => `${circNums[idx] || `${idx + 1}.`} ${txt}`);
                addCheck(
                    'critical',
                    '동일업종 합산 초과 · 연쇄규제',
                    `합산 ${pcNum(combinedSameUseSqm, 1)}㎡ ≥ [${pcNum(areaThreshold, 0)}㎡] 기준 초과 → [${overUseLabel}] 연쇄규제 필수 확인!`,
                    `${sameRowsTxt} 기준(${pcNum(areaThreshold, 0)}㎡)을 초과하므로 아래 사항을 반드시 확인해야 합니다: ${chainItems.join(' / ')} ※ 단, 「건축법 시행령」 별표 1 비고 제2호에 따라 집합건물 등 내부가 독립 구분된 별개 호실은 원칙적 구분 산정 대상이나, ${isDanran ? '[단란주점(제4호 더목)]은 내부 구분과 무관하게 무조건 건물 전체 합산!' : '(가) 동일인이 둘 이상 호실·층 사용, (나) 다른 임차인이라도 통로·창고 공유·동일 명칭 홍보/연계 사용, (다) 비구분 통건물(일반건축물)인 경우 모두 합산됩니다!'}`,
                    '관할 구청 건축과(세움터 용도별 누적면적 조회) 및 건축사사무소에 [주차대수 증가분 · 구조안전 · 직통계단 · 용도변경 허가 가능 여부]를 계약 전 사전 검토받으세요.'
                );
            } else if (isNearLimit) {
                addCheck(
                    'critical',
                    '동일업종 합산 임박 (공용면적 주의)',
                    `[${pcNum(areaThreshold, 0)}㎡] 기준까지 잔여 ${pcNum(remainSqm, 1)}㎡ 임박 — 공용면적 비례배분·타 호실 합산 시 초과 위험!`,
                    `${sameRowsTxt} 「건축법 시행령」 별표 1 비고 제1호에 따라 법정 "해당 용도로 쓰는 바닥면적"은 전용면적이 아니라 [실사용면적 + 공용부분(복도·계단·화장실 등) 비례배분 면적]을 합한 면적입니다! 임대차계약서 전용면적만 보고 ${pcNum(areaThreshold, 0)}㎡ 미만이라 안심했다가 공용면적 비례배분이나 같은 건물(또는 같은 대지 내 다른 동)의 기존 동일업종 면적이 더해져 ${pcNum(areaThreshold, 0)}㎡를 넘기면 즉시 [${overUseLabel}]로 전환되어 용도변경 허가·주차장 추가 확보 문제가 발생합니다.`,
                    '건축물대장상 [전용+공용(공급) 바닥면적]으로 재계산하고, 관할 구청 건축과(세움터)에서 건물 내 동일 세부용도 기존 누적면적을 반드시 조회하세요.'
                );
            } else if (existingSameUseSqm > 0) {
                addCheck(
                    'warn',
                    '동일업종 합산 확인',
                    `건물 내 기존 동일업종(${pcNum(existingSameUseSqm, 1)}㎡) 탐지 — 공용면적 포함 ${pcNum(areaThreshold, 0)}㎡ 미만 유지 확인`,
                    `${sameRowsTxt} 현재 기준(${pcNum(areaThreshold, 0)}㎡) 대비 잔여 ${pcNum(remainSqm, 1)}㎡입니다. 「건축법 시행령」 별표 1 비고 제1·2호(공용부분 비례배분 · 동일인 다수 호실 합산 · 통로/창고/명칭 연계 사용 합산${isDanran ? ' · 단란주점은 구분 여부 무관 무조건 합산' : ''}) 및 같은 대지 내 다른 동(棟) 존재 여부까지 함께 확인하세요.`,
                    '관할 구청 건축과(세움터)에서 기존 동일용도 누적면적 및 본 호실 공용면적 비례배분 포함 바닥면적을 최종 확인하세요.'
                );
            } else {
                addCheck(
                    'tip',
                    '동일업종 합산 원칙',
                    `같은 건물(·같은 대지 타 동) 동일업종 합산 ${pcNum(areaThreshold, 0)}㎡ 초과 여부 사전 확인`,
                    `「건축법 시행령」 별표 1 비고 제1·2호: 바닥면적은 공용부분(복도·계단·화장실) 비례배분 면적을 포함하며, 같은 대지 내 2동 이상 건축물도 같은 건축물로 봅니다. 독립 구분 호실은 구분 산정이 원칙이나, ${isDanran ? '[단란주점(더목)]은 구분 여부와 무관하게 무조건 합산' : '동일인이 둘 이상 호실 사용(나목) 또는 다른 임차인 간 통로·창고 공유/동일 명칭 연계 사용(다목) · 비구분 일반건축물은 합산'}되어 ${pcNum(areaThreshold, 0)}㎡ 이상이 되면 [${overUseLabel}] 용도변경 허가·부설주차장 추가 확보·직통계단·장애인편의 기준이 연쇄 적용됩니다.`,
                    '임대인·관리사무소·현장 간판 및 구청 건축과(세움터)에서 타 층·타 동 동일업종 입점 면적을 확인하세요.'
                );
            }
        }

        // (B-2) 건축물대장 층별현황에 세부용도 없이 '근린생활시설'로만 포괄 표기된 층 경고
        if (genericGeunsaengRows.length > 0 && (areaThreshold > 0 || biz.academyHazardCheck)) {
            const genPreview = genericGeunsaengRows.slice(0, 4).map(r => `${r.floor} ${r.use}(${pcNum(r.sqm, 1)}㎡)`).join(', ');
            addCheck(
                'warn',
                '대장 포괄표기 숨은 업종',
                `대장에 세부업종 없이 [근린생활시설]로만 표기된 층 ${genericGeunsaengRows.length}건 — 현장 간판·실사용 업종 필수 확인!`,
                `탐지 행: ${genPreview}${genericGeunsaengRows.length > 4 ? ` 외 ${genericGeunsaengRows.length - 4}건` : ''}. 대장에 세부 업종명이 생략되어 있으면 자동 면적 합산${biz.academyHazardCheck ? ' 및 유해업소(단란·노래연습장 등) 탐지' : ''}에서 누락될 수 있습니다.`,
                '현장 건물 간판·층별 안내판·임대인 확인을 통해 해당 층에 실제로 어떤 업종이 몇 ㎡로 영업 중인지 반드시 직접 확인하세요.'
            );
        }

        // (B-3) 학원·교습소 전용 2중 합산 트랩 (건축 500㎡ vs 소방·전기 수용인원 300명!)
        if (biz.id === 'academy' || biz.id === 'gyoseupso') {
            addCheck(
                'warn',
                '학원 2중 합산 주의',
                '학원은 ① 건축용도(500㎡: 학원·교습소 합산)와 ② 소방·전기(300명: 학원·독서실 합산) 기준이 별도!',
                '① 「건축법 시행령」 별표 1 제4호 카목: 같은 건축물 내 학원+교습소+직업훈련소 합계 500㎡↑ 시 [교육연구시설] 용도변경 허가(독서실은 제4호 타목으로 별도). ② 「다중이용업소법 시행령」 제2조 ③ · 「대구시 학원 조례」: 건물 내 학원·독서실 전체 수용인원 합산(강의실 면적 ÷ 1.9㎡)이 300명↑(또는 100~299명+타 다중이용업소 공존)이면 다중이용업 완비증명 + 한국전기안전공사 [전기안전점검확인서] 필수!',
                '관할 교육지원청(학원담당) 및 관할 소방서에서 건물 내 기존 학원·독서실 등록 현황과 총 수용인원을 계약 전 확인하세요.'
            );
        }

        // (C) 같은 층 면적 합산에 따른 직통계단 2개소 함정 (건축법 시행령 제34조 제2항)
        if (isNonEvacFloor && twoStairFloorLimit > 0 && !needsTwoStairs && sameFloorEffectiveTotal >= twoStairFloorLimit) {
            addCheck(
                'critical',
                '같은 층 직통계단 2개소 주의',
                `해당 층 대장 전체 면적(${pcNum(sameFloorEffectiveTotal, 1)}㎡) ≥ 직통계단 2개소 기준(${twoStairFloorLimit}㎡) — 같은 층 타 호실 합산 확인!`,
                `본 영업장(${pcNum(areaSqm, 1)}㎡)만 보면 기준(${twoStairFloorLimit}㎡) 미만이지만, 「건축법 시행령」 제34조 제2항은 [그 층의 해당 용도(또는 거실) 바닥면적 합계]로 판단합니다! 같은 층의 다른 호실(${pcNum(sameFloorOtherSqm, 1)}㎡)과 합산 시 ${twoStairFloorLimit}㎡ 이상이 되면 직통계단 2개소(출입구 간 이격거리 대각선 1/2↑ · 스프링클러 시 1/3↑) 및 계단 유효너비 기준이 적용되어 1계단 건물은 인허가가 불가할 수 있습니다.`,
                '해당 층에 직통계단이 실제로 2개소 이상 있는지, 같은 층 타 호실 용도가 무엇인지 현장 및 건축물 현황도(평면도)에서 반드시 확인하세요.'
            );
        } else if (needsTwoStairs) {
            addCheck(
                'critical',
                '직통계단 이격거리·유효너비',
                '직통계단 2개소 개수뿐 아니라 [계단 간 이격거리] · [유효너비]까지 현장 실측 필수!',
                '「건축물의 피난·방화구조 등의 기준에 관한 규칙」 제8조 ②·제15조: 가장 먼 직통계단 2개소 출입구 간 직선거리가 건물 평면 최대 대각선의 1/2 이상(스프링클러 설치 시 1/3 이상)이어야 하며, 리모델링·손잡이 시공으로 계단 유효너비가 축소된 구 건물은 용도변경 심사가 반려될 수 있습니다.',
                '건축물 현황도(평면도)와 현장 계단 위치·유효너비·피난통로 장애물(적치물/잠금장치)을 실측 확인하세요.'
            );
        }

        // (D) 토지이용계획확인원에서 실제 감지된 특이 지구·구역 알림
        if (specialZones.length > 0) {
            const hasDistUnit = specialZones.includes('지구단위계획구역');
            const hasSchoolZone = specialZones.some(z => /보호구역/.test(z));
            const hasIndComplex = specialZones.includes('산업단지');
            const hasGreenBelt = specialZones.includes('개발제한구역(그린벨트)');
            if (hasDistUnit) {
                addCheck(
                    'critical',
                    '토지이용계획 특이구역',
                    '토지이용계획확인원에서 [지구단위계획구역]이 감지되었습니다 — 권장·불허용도 필수 열람!',
                    '지구단위계획구역은 일반 용도지역(대구 도시계획 조례)에서 허용되는 업종이라도 구역별 시행지침(권장용도·불허용도·지정층수·주차·간판 기준)에 따라 특정 업종 입점이 금지될 수 있습니다.',
                    '토지이음(eum.go.kr) [지구단위계획 고시문/시행지침] 또는 관할 구청 도시계획과에서 해당 필지의 불허용도표를 계약 전 반드시 열람하세요.'
                );
            }
            if (hasSchoolZone) {
                const schoolLabels = specialZones.filter(z => /보호구역/.test(z)).join(', ');
                addCheck(
                    (biz.schoolZoneRule === 'strict_all' || biz.schoolZoneRule === 'no_kinder_univ') ? 'critical' : 'warn',
                    '토지이용계획 특이구역',
                    `토지이용계획확인원에서 [${schoolLabels}] 감지!`,
                    '「교육환경 보호에 관한 법률」 제8·9조에 따라 학교 절대보호구역(50m) 금지 및 상대보호구역(200m) 심의 대상 업종(단란·유흥주점, 노래연습장, PC방, 비디오물감상실, 전화방, 무도장, 숙박업 등)은 개설이 제한됩니다. (담배소매인 등 타 업종도 인접 학교 동선 확인 권장)',
                    '관할 교육지원청(교육환경보호담당)에 지번·예정업종을 사전 조회하여 금지/심의 대상 여부를 서면 확인하세요.'
                );
            }
            if (hasIndComplex) {
                addCheck(
                    'critical',
                    '토지이용계획 특이구역',
                    '토지이용계획확인원에서 [산업단지] 감지 — 관리공단 입주업종코드 사전 확인 필수!',
                    '산업단지(성서·서대구·달성·대구국가산단 등) 및 지식산업센터는 「산업집적법」에 따라 지원시설구역·산업시설구역별 허용 업종코드(한국표준산업분류)가 엄격히 제한되며, 미계약 입주 시 형사처벌·퇴거 대상입니다.',
                    '한국산업단지공단 대구지역본부 또는 해당 산업단지 관리공단에 필지·호실의 지원시설 여부와 입주가능 업종코드를 사전 조회하세요.'
                );
            }
            if (hasGreenBelt) {
                addCheck(
                    'critical',
                    '토지이용계획 특이구역',
                    '토지이용계획확인원에서 [개발제한구역(그린벨트)] 감지 — 행위허가·용도변경 엄격 제한!',
                    '「개발제한구역의 지정 및 관리에 관한 특별조치법」상 신축·증축·용도변경이 엄격히 제한되며, 기존 적법 건축물 외 업종 전환(특히 음식점·근생)은 구청 행위허가 가능 여부 확인이 필수입니다.',
                    '관할 구·군청 도시과/개발제한구역 담당 부서에 기존 건축물 이력 및 예정 업종 용도변경 가능 여부를 사전 문의하세요.'
                );
            }
            const otherSpecial = specialZones.filter(z => !/지구단위계획구역|보호구역|산업단지|개발제한구역/.test(z));
            if (otherSpecial.length > 0) {
                addCheck(
                    'warn',
                    '토지이용계획 특이구역',
                    `토지이용계획 추가 지정 구역 감지: [${otherSpecial.join(' · ')}]`,
                    '다른 법령 등에 따른 지역·지구등 지정 구역은 건축선·외벽 마감(방화지구)·높이(고도지구)·정비사업(정비구역)·문화재 심의·대규모점포 제한(전통상업보존구역) 등 추가 규제가 적용될 수 있습니다.',
                    '토지이용계획확인원 2쪽 행위제한 내용 및 관할 구청 담당 부서에서 본 업종 영향을 확인하세요.'
                );
            }
        }

        // (E) 실무 현장·민사 필수 체크 (서류에 절대 안 나오는 중개사고 원인 4종!)
        const needsMgmtRuleCheck = Boolean(jeonyuLedger) || ['pharmacy', 'convenience_tobacco', 'beauty', 'real_estate_office', 'clinic_outpatient', 'clinic_inpatient', 'restaurant_cafe', 'bakery', 'academy', 'vet_clinic', 'pet_salon', 'fitness'].includes(biz.id);
        if (needsMgmtRuleCheck) {
            addCheck(
                'warn',
                '관리규약 · 독점업종 (민사)',
                '집합상가·주상복합 관리규약 및 분양계약서 [업종제한·독점조항] 확인 필수',
                '건축법·지자체 공법상 인허가가 정상 통과되더라도, 상가 관리규약이나 분양계약서에 동종업종 제한(약국·편의점·부동산·미용실·카페·병의원·학원·애견 등) 조항이 있으면 기존 점포로부터 [영업금지 가처분·손해배상] 소송을 당할 수 있습니다.',
                '상가 관리사무소·관리단에서 관리규약 원문과 임대인의 분양계약서 업종제한 조항을 계약 전 서면 확인하세요.'
            );
        }

        const needsPriorClosureCheck = !['office', 'factory_warehouse'].includes(biz.id);
        if (needsPriorClosureCheck) {
            addCheck(
                'warn',
                '전 임차인 폐업 · 승계 확인',
                '전 임차인의 기존 영업신고·등록(·담배소매인) 폐업 완료 및 행정처분 승계 여부 확인',
                '동일 소재지·호실에 전 임차인의 식품접객업·공중위생업·학원·약국·병의원·체육시설·노래방·PC방·담배소매인 등록이 말소(폐업)되지 않으면 신규 신고·등록이 반려됩니다. 또한 영업자 지위승계 시 전 영업자의 행정처분(영업정지 등)이 승계될 수 있습니다.',
                '관할 구청 담당과(위생과·문화체육과·경제과·보건소·교육지원청)에 해당 호실 기존 인허가 폐업 처리 및 행정처분 이력을 사전 조회하세요.'
            );
        }

        // (F) 업종별 물리 인프라 · 기계식주차 확인
        const infraCheckParts = [];
        if (['restaurant_general', 'restaurant_cafe', 'bakery', 'bar_danran', 'bar_yuheung', 'bathhouse'].includes(biz.id)) {
            infraCheckParts.push('주방 급배수·그리스트랩(유수분리기), 옥상까지 연결되는 배기덕트(연통) 설치 경로 및 임대인·관리단 동의, 도시가스(LPG) 인입, 전기 계약전력 승압 가능 여부');
        } else if (['fitness', 'martial_arts', 'screen_golf', 'kids_cafe'].includes(biz.id)) {
            infraCheckParts.push('바닥 적재하중(기구·충격), 천장 유효층고(보 하단 실측), 샤워실 방수·급배수·온수 전력, 하층 층간소음 차음 조건');
        } else if (['clinic_outpatient', 'clinic_inpatient', 'postpartum', 'vet_clinic'].includes(biz.id)) {
            infraCheckParts.push('진료실·체어 급배수(특히 치과 배관 코어천공 가능 여부), X-ray/CT 차폐 공간, 전기 계약전력, 의료폐기물 보관 공간, 환자용 승강기 규격');
        } else if (['beauty', 'pet_salon'].includes(biz.id)) {
            infraCheckParts.push('샴푸대/애견욕조 급배수 및 털 거름망 배관, 순간온수기 전기 계약전력, 소음·냄새 환기 및 관리단 동의');
        } else if (['pc_room', 'factory_warehouse'].includes(biz.id)) {
            infraCheckParts.push('삼상 동력·대용량 전기 수전용량(변압기 여유), 화물차/지게차 진입 도로폭, 소음·진동·배출시설 민원 여부');
        } else {
            infraCheckParts.push('전기 계약전력(냉난방기·장비 동시 가동), 실외기 설치 위치(관리단 규정), 급배수·환기 및 간판 부착 위치 동의');
        }
        const mechParkCnt = Number((bldgLedger && bldgLedger.mechanicalParkingCount) || 0);
        if (mechParkCnt > 0) {
            infraCheckParts.push(`★ 대장상 기계식 주차장 ${mechParkCnt}대 감지 — SUV·대형세단·전기차 입고 제한 및 정기검사 유효 여부 확인 필수!`);
        }
        addCheck(
            'tip',
            '물리 설비 · 현장 실사',
            `[${biz.label}] 필수 설비·인프라 및 현장 대장 일치(무단복층·불법증축) 실사`,
            `${infraCheckParts.join(' / ')}. 아울러 건축물대장에 위반 표기가 없더라도 현장에 불법 발코니 확장·옥상 가건물·무단 복층(중층)·공개공지 테라스 전용이 있으면 구청·교육청·소방서 현장 실사에서 즉시 반려됩니다.`,
            '현장 방문 시 분전반(계약전력)·배관·덕트 경로·계단·불법 증축 유무를 체크하고, 인허가·설비 불가 시 계약금 반환 특약을 계약서에 넣으세요.'
        );

        // 우선순위 정렬 (critical -> warn -> tip)
        const prioOrder = { critical: 0, warn: 1, tip: 2 };
        additionalChecks.sort((a, b) => (prioOrder[a.priority] ?? 9) - (prioOrder[b.priority] ?? 9));

        // 대구광역시 · 대구광역시교육청 · 대구 9개 구·군 핵심 자치법규 요약 생성 (실시간 동기화 시행일 반영)
        const daeguOrdinanceNotes = [
            zoningCheck.daeguClause || `대구광역시 도시계획 조례 제31~49조 (${pcFmtYmd(urbanOrd && urbanOrd.effectiveDate)} 시행 · 제${(urbanOrd && urbanOrd.promulgationNo) || '6487'}호): 토지이용계획확인원을 올리거나 용도지역을 선택하면 대구시 조례 허용·제한 기준이 자동 표시됩니다.`,
            `대구광역시 건축 조례 (${bldgEffStr} 시행 · 제${(bldgOrd && bldgOrd.promulgationNo) || '6551'}호): 대지분할 최소(제37조: 주거 ${splitMap.res}·상업 ${splitMap.com}·공업/녹지 ${splitMap.ind}㎡) · 정북일조권(제40조 ① 신설: ${daylight.lowHeightM}m↓ ${daylight.lowSetbackM}m / ${daylight.lowHeightM}~${daylight.midHeightM}m ${daylight.midSetbackM}m / ${daylight.midHeightM}m↑ 1/2) · 대지안의 공지(별표 3: 고시원5실↑ 1m·1,000㎡↑ 판매/운동/의료 3m) · 조경 상업 ${bldgMetrics.landscapingExemptComSqm || 500}㎡↓ 면제(제30조③) · 공개공지 5,000㎡↑ 전용 시 이행강제금 가중(제32·43조④) · 위반건축물 연 ${bldgMetrics.fineAnnualCount || 2}회 부과(제42조①)`,
            ...(daeguEduOrdinanceNote ? [daeguEduOrdinanceNote] : []),
            ...(daeguTobaccoOrdinanceNote ? [daeguTobaccoOrdinanceNote] : []),
            `대구광역시 하수도 사용 조례 제17조 (${pcFmtYmd(sewageOrd && sewageOrd.effectiveDate)} 시행 · 제${(sewageOrd && sewageOrd.promulgationNo) || '6490'}호): 1회 10㎥/일↑ 전체 오수량 · 누적 10㎥/일↑ 초과분 부과 / 용도변경 승인 전 납부(제17조②2호) / 기납부 오수량 공제(제17조①7호)`,
            `대구광역시 주차장 설치 및 관리 조례 제15·16조 (${pcFmtYmd(parkingOrd && parkingOrd.effectiveDate)} 시행 · 제${(parkingOrd && parkingOrd.promulgationNo) || '6420'}호): 부설주차장 10대 이상 시설은 총 주차대수의 3% 이상 장애인 전용주차구획 설치 의무`
        ];

        // 종합 위험도 판정
        const dangerCount = checks.filter(c => c.level === 'danger').length;
        const warnCount = checks.filter(c => c.level === 'warn').length;
        const overallLevel = dangerCount > 0 ? 'danger' : (warnCount > 0 ? 'warn' : 'ok');
        const overallBadge = dangerCount > 0
            ? `🚨 계약 전 중대 결격·절차 리스크 ${dangerCount}건 감지 (사전 해소 필수)`
            : (warnCount > 0
                ? `⚠️ 개설·등록 전 필수 확인·절차 ${warnCount}건 (관청 사전조회 후 계약 권장)`
                : '✅ 대장·법령 기본 요건 적합 구간 (현장 실사·관청 최종 확인 후 진행)');

        // 중개사고 예방 맞춤 특약 문구 자동 생성 (인허가 + 담배소매인 + 하수도 + 소방완비증명 통합)
        const clauseBits = [];
        clauseBits.push(`제○조(업종 개설·인허가·소방 및 용도변경 특약) 본 임대차 목적물에 임차인의 예정 업종(${customBizInput ? `${customBizInput} / ` : ''}${biz.label}) 개설·등록·영업신고(${biz.authority})에 필요한 건축물 용도적합성, 위반건축물 해소, 소방 안전시설등 완비증명서 등 인허가 요건 충족을 계약의 전제로 한다.`);
        if (biz.tobaccoCheck === 'primary') {
            const dName = tobaccoMeta && tobaccoMeta.district ? `대구광역시 ${tobaccoMeta.district}` : '관할 구·군청';
            const dM = (tobaccoMeta && tobaccoMeta.rule && tobaccoMeta.rule.distanceMeters) || 50;
            clauseBits.push(`특히 본 계약은 「담배사업법」 및 ${dName} 담배소매인 지정기준 규칙(일반소매인 이격거리 ${dM}m 이상 등)에 따른 임차인의 [담배소매인 지정] 취득을 핵심 전제로 하며, 기존 소매인 이격거리 미달·건물 위반사항 등 임차인의 귀책 없는 사유로 담배소매인 지정이 불가(반려)한 경우 본 계약은 해지하고 임대인은 수령한 계약금 전액을 지체 없이 반환한다.`);
        }
        if (includeFireInOutputs && fireEval && ['required', 'conditional', 'special'].includes(fireEval.status)) {
            clauseBits.push(`「다중이용업소법」·「소방시설법」상 안전시설등 완비증명서·방염·스프링클러 등 법정 소방시설 설치 및 기존 소방설비 정상 작동(자체점검 지적사항 해소 포함) 여부를 계약·착공 전 관할 소방서에서 확인하며, 건물 구조·기존 설비 미비 등 임차인 귀책 없는 사유로 완비증명·설비 설치가 불가한 경우 본 계약은 해제하고 계약금 전액을 반환한다.`);
        }
        if (biz.sewageRisk === 'high') {
            clauseBits.push('본 업종 입점·용도변경으로 인해 발생하는 정화조 용량 증설 및 「하수도법」·「대구광역시 하수도 사용 조례」상 하수도 원인자부담금은 사전 합의된 당사자(원칙적 부과대상: 건축물 소유자)가 부담하기로 하며, 부과 금액·시공 불가로 영업신고가 불가한 경우 본 계약은 해지하고 임대인은 계약금 전액을 반환한다.');
        }
        clauseBits.push('임대차 목적물 자체의 구조적 결함·위반건축물·용도지역 제한·관리규약상 업종제한 등 임차인의 귀책 없는 사유로 예정 업종의 개설·등록·영업신고가 불가한 경우, 임차인은 본 계약을 해제할 수 있으며 임대인은 수령한 계약금 전액을 지체 없이 임차인에게 반환한다.');
        const specialClause = clauseBits.join(' ');

        // 카톡·문자 사전안내 요약
        const topExtraLines = additionalChecks
            .filter(x => x.priority === 'critical' || x.priority === 'warn')
            .slice(0, 4)
            .map(x => `• [${x.category}] ${x.title}`);
        const kakaoSummary = [
            `[최가네부동산 업종 개설·인허가·소방 사전 팩트체크]`,
            address || title ? `📍 대상: ${[address, title].filter(Boolean).join(' · ')}` : '',
            `🏷️ 검토 업종: ${customBizInput ? `${customBizInput} (${biz.label})` : biz.label} | ${floor.label} | ${pcNum(areaSqm, 1)}㎡(약 ${pcNum(areaPyeong, 1)}평)`,
            `🏛️ 인허가 관청: ${biz.authority} (${biz.permitType})`,
            `🚦 종합 결과: ${overallBadge}`,
            '',
            ...checks.map(c => `• [${c.axis}] ${c.badge} — ${c.title}`),
            ...(topExtraLines.length > 0 ? ['', '[추가 현장·관청 필수 확인사항]', ...topExtraLines] : []),
            '',
            `※ 본 자료는 국가법령정보센터 현행 법령 및 대구광역시·대구교육청·구·군 조례/규칙 기준 중개 사전 검토용이며, 최종 개설·등록·인허가·완비증명 가능 여부는 계약·착공 전 관할 구청·교육청·보건소·소방서 최종 확인이 필요합니다.`,
            `최가네부동산공인중개사사무소 (대표 최이명 | 010-3548-4000)`
        ].filter(Boolean).join('\n');

        return {
            biz,
            customBizInput,
            floor,
            areaSqm,
            areaPyeong,
            address,
            title,
            zoningId,
            zoningText,
            landCategory,
            roadAccess,
            bldgPermitDate,
            bldgApprovalDate,
            bldgDateInt,
            bldgDateLabel,
            curUseParsed,
            reqUse,
            existingSameUseSqm,
            existingSameUseRows,
            jeonyuDeductedSqm,
            combinedSameUseSqm,
            genericGeunsaengRows,
            sameFloorOtherSqm,
            sameFloorTotalSqm,
            sameFloorEffectiveTotal,
            specialZones,
            overallLevel,
            overallBadge,
            dangerCount,
            warnCount,
            checks,
            additionalChecks,
            daeguOrdinanceNotes,
            tobaccoMeta,
            liveRulesMeta: {
                lastVerifiedAt: liveRules.lastVerifiedAt || '',
                lastUpdatedYmd: liveRules.lastUpdatedYmd || '',
                totalMonitored: liveRules.totalMonitored || 28,
                loadedFromJson: _pcLiveRulesLoadedFromJson
            },
            fireEval,
            fireLedgerDiag,
            includeFireInOutputs,
            hasOtherMultiInBuilding,
            autoOtherMulti,
            hasInteriorRemodel,
            specialClause,
            kakaoSummary
        };
    }

    // =========================================================================
    // UI 마운트 (admin.html -> AI 중개 실무 -> 🏛️ 업종 개설·인허가 통합 서브탭)
    // =========================================================================
    let _pcPostsCache = [];
    let _pcLastResult = null;
    let _pcLastInput = null;
    let _pcPendingPrefill = null;
    let _pcDocsState = {
        buildingLedger: null,
        jeonyuLedger: null,
        landUsePlan: null,
        landLedger: null,
        fileNames: [],
        floorChoices: [],
        selectedChoiceId: ''
    };

    function pcToast(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
        else alert(msg);
    }

    function pcCopyText(text, label) {
        if (!text) return;
        const done = () => pcToast(`📋 ${label || '내용'}을(를) 클립보드에 복사했습니다.`);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.appendChild(ta); ta.select();
                try { document.execCommand('copy'); } catch (_) {}
                ta.remove(); done();
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text; document.body.appendChild(ta); ta.select();
            try { document.execCommand('copy'); } catch (_) {}
            ta.remove(); done();
        }
    }

    function buildBizSelectHtml(selectedId) {
        const groups = {};
        PERMIT_BIZ_CATALOG.forEach(b => {
            if (!groups[b.group]) groups[b.group] = [];
            groups[b.group].push(b);
        });
        return Object.entries(groups).map(([g, list]) => {
            const opts = list.map(b => `<option value="${pcEsc(b.id)}" ${b.id === selectedId ? 'selected' : ''}>${pcEsc(b.label)}</option>`).join('');
            return `<optgroup label="${pcEsc(g)}">${opts}</optgroup>`;
        }).join('');
    }

    function rebuildDocFloorChoices() {
        const bldg = _pcDocsState.buildingLedger;
        const unit = _pcDocsState.jeonyuLedger;
        const choices = [];
        const parseFloorType = (fl) => {
            const s = String(fl || '').replace(/\s+/g, '');
            if (/지하|B\d/i.test(s)) return 'basement';
            if (/전층|통건물/.test(s)) return 'whole';
            const m = s.match(/(\d+)/);
            if (!m) return '4_10f';
            const n = parseInt(m[1], 10);
            if (n === 1) return '1f_direct';
            if (n === 2) return '2f';
            if (n === 3) return '3f';
            if (n >= 11) return '11f_plus';
            return '4_10f';
        };
        if (unit && unit.isJeonyu && unit.jeonyuSqm > 0) {
            choices.push({
                id: 'jeonyu_unit',
                source: 'jeonyu',
                rawEntryIdx: -1,
                floor: unit.currentFloor || '',
                hoName: unit.hoName || '',
                use: unit.jeonyuUse || '',
                sqm: unit.jeonyuSqm,
                floorType: parseFloorType(unit.currentFloor),
                label: `🎯 전유부 호실 — ${[unit.currentFloor, unit.hoName].filter(Boolean).join(' ')} · ${unit.jeonyuUse || '용도미상'} · ${pcNum(unit.jeonyuSqm, 1)}㎡ (약 ${pcNum(unit.jeonyuSqm / PY_TO_SQM, 1)}평)`
            });
        }
        if (bldg && Array.isArray(bldg.rawFloorEntries)) {
            bldg.rawFloorEntries.forEach((e, idx) => {
                if (Number(e.sqm) <= 0) return;
                choices.push({
                    id: `row_${idx}`,
                    source: 'floor_row',
                    rawEntryIdx: idx,
                    floor: e.floor || '',
                    hoName: '',
                    use: e.use || '',
                    sqm: Number(e.sqm) || 0,
                    floorType: parseFloorType(e.floor),
                    label: `${e.floor} · ${e.use || '용도미상'} · ${pcNum(e.sqm, 1)}㎡ (약 ${pcNum(e.sqm / PY_TO_SQM, 1)}평)`
                });
            });
        }
        if (bldg && !bldg.isChonggwal && Number(bldg.grossFloorAreaSqm) > 0) {
            choices.push({
                id: 'whole_building',
                source: 'whole',
                rawEntryIdx: -2,
                floor: '전층 (통건물)',
                hoName: '',
                use: bldg.mainUseRaw || '',
                sqm: Number(bldg.grossFloorAreaSqm),
                floorType: 'whole',
                label: `🏢 단독·통건물 전체 (${bldg.totalFloor || ''} · 연면적 ${pcNum(bldg.grossFloorAreaSqm, 1)}㎡)`
            });
        }
        _pcDocsState.floorChoices = choices;
        if (!choices.some(c => c.id === _pcDocsState.selectedChoiceId)) {
            const firstCommercial = choices.find(c => c.id === 'jeonyu_unit') ||
                choices.find(c => c.source === 'floor_row' && !/주차장|기계실|전기실|대피실|계단실|옥탑/.test(`${c.floor} ${c.use}`)) ||
                choices[0];
            _pcDocsState.selectedChoiceId = firstCommercial ? firstCommercial.id : '';
        }
    }

    function getSelectedDocChoice() {
        return (_pcDocsState.floorChoices || []).find(c => c.id === _pcDocsState.selectedChoiceId) || null;
    }

    function updateUploadSlotBadges() {
        const bldgReady = Boolean(_pcDocsState.buildingLedger || _pcDocsState.jeonyuLedger);
        const lpReady = Boolean(_pcDocsState.landUsePlan);
        const llReady = Boolean(_pcDocsState.landLedger);
        const setSlot = (badgeId, cardId, ready, readyText) => {
            const b = document.getElementById(badgeId);
            const card = document.getElementById(cardId);
            if (b) {
                b.textContent = ready ? (readyText || '✅ 등록됨') : 'PDF 선택';
                b.className = ready
                    ? 'px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-black shrink-0'
                    : 'px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0';
            }
            if (card) {
                card.classList.toggle('border-emerald-500', ready);
                card.classList.toggle('bg-emerald-50/80', ready);
                card.classList.toggle('border-slate-300', !ready);
                card.classList.toggle('bg-white', !ready);
            }
        };
        const bldgCnt = (_pcDocsState.buildingLedger ? 1 : 0) + (_pcDocsState.jeonyuLedger ? 1 : 0);
        setSlot('pc-slot-bldg-badge', 'pc-slot-bldg-card', bldgReady, bldgCnt > 1 ? `✅ ${bldgCnt}건 등록` : '✅ 등록됨');
        setSlot('pc-slot-lp-badge', 'pc-slot-lp-card', lpReady, '✅ 등록됨');
        setSlot('pc-slot-ll-badge', 'pc-slot-ll-card', llReady, '✅ 등록됨');
    }

    function renderUploadedDocsBanner() {
        updateUploadSlotBadges();
        const box = document.getElementById('pc-docs-summary-box');
        if (!box) return;
        const { buildingLedger: bldg, jeonyuLedger: unit, landUsePlan: lp, landLedger: ll, floorChoices } = _pcDocsState;
        if (!bldg && !unit && !lp && !ll) {
            box.innerHTML = '';
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');

        const docBadges = [];
        if (bldg) docBadges.push(`<span class="px-2 py-0.5 rounded-full bg-[#003891] text-white text-[11px] font-black">🏢 ${pcEsc(bldg.docKind)}</span>`);
        if (unit) docBadges.push(`<span class="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[11px] font-black">🔑 ${pcEsc(unit.docKind)}</span>`);
        if (lp) docBadges.push(`<span class="px-2 py-0.5 rounded-full bg-emerald-700 text-white text-[11px] font-black">🗺️ 토지이용계획확인원</span>`);
        if (ll) docBadges.push(`<span class="px-2 py-0.5 rounded-full bg-teal-700 text-white text-[11px] font-black">📜 ${pcEsc(ll.docKind)}</span>`);

        const facts = [];
        const addr = (bldg && bldg.address) || (unit && unit.address) || (lp && lp.address) || (ll && ll.address) || '';
        if (addr) facts.push(`소재지: <b>${pcEsc(addr)}</b>`);
        if (bldg && bldg.totalFloor) facts.push(`규모: <b>${pcEsc(bldg.totalFloor)}</b>`);
        if (bldg && bldg.grossFloorAreaSqm > 0) facts.push(`연면적: <b>${pcEsc(pcNum(bldg.grossFloorAreaSqm, 1))}㎡</b>`);
        const pDate = (bldg && bldg.permitDate) || (unit && unit.permitDate) || '';
        const aDate = (bldg && bldg.buildingSpec && bldg.buildingSpec.approvalDate) || (unit && unit.buildingSpec && unit.buildingSpec.approvalDate) || '';
        const dateVal = pDate || aDate;
        if (dateVal) {
            const dInt = parseYmdInt(dateVal);
            const eraTag = dInt > 0 ? (dInt < 20220501 ? ' · 2022.5.1 이전' : ' · 2022.5.1 이후') : '';
            facts.push(`${pDate ? '허가일' : '사용승인일'}: <b>${pcEsc(dateVal)}</b>${pcEsc(eraTag)}`);
        }
        const zoning = (lp && lp.buildingSpec && lp.buildingSpec.zoning) || (bldg && bldg.buildingSpec && bldg.buildingSpec.zoning) || '';
        if (zoning) facts.push(`용도지역: <b>${pcEsc(zoning)}</b>`);
        const jimok = (ll && ll.buildingSpec && ll.buildingSpec.landCategory) || (lp && lp.buildingSpec && lp.buildingSpec.landCategory) || '';
        if (jimok) facts.push(`지목: <b>${pcEsc(jimok)}</b>`);
        const landArea = (ll && ll.buildingSpec && ll.buildingSpec.landArea) || (lp && lp.buildingSpec && lp.buildingSpec.landArea) || (bldg && bldg.buildingSpec && bldg.buildingSpec.landArea) || '';
        if (landArea) facts.push(`토지면적: <b>${pcEsc(landArea)}</b>`);
        if (lp && lp.buildingSpec && lp.buildingSpec.roadAccess) facts.push(`도로: <b>${pcEsc(lp.buildingSpec.roadAccess)}</b>`);

        box.innerHTML = `
            <div class="rounded-2xl border-2 border-emerald-300 bg-emerald-50/50 p-3.5 space-y-2.5 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span class="text-xs font-black text-emerald-950">📑 연동된 공적장부:</span>
                        ${docBadges.join('')}
                    </div>
                    <button type="button" onclick="window.pcClearDocs()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-300 text-[11px] font-extrabold cursor-pointer">🗑️ 장부 초기화</button>
                </div>
                ${facts.length > 0 ? `<div class="text-xs text-slate-800 leading-relaxed flex flex-wrap gap-x-3 gap-y-1">${facts.map(f => `<span>• ${f}</span>`).join('')}</div>` : ''}
                ${floorChoices.length > 0 ? `
                    <div class="p-2.5 rounded-xl bg-white border border-emerald-200 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center min-w-0">
                        <span class="text-xs font-black text-emerald-900 shrink-0">🎯 검토 대상 층 · 호실 선택</span>
                        <select id="pc-doc-choice-select" onchange="window.pcSelectDocChoice(this.value)" class="flex-1 min-w-0 rounded-lg border-emerald-300 bg-emerald-50/30 text-xs sm:text-sm font-extrabold px-3 py-1.5 text-slate-900">
                            ${floorChoices.map(c => `<option value="${pcEsc(c.id)}" ${c.id === _pcDocsState.selectedChoiceId ? 'selected' : ''}>${pcEsc(c.label)}</option>`).join('')}
                        </select>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function applyChoiceToPermitForm(choiceId) {
        _pcDocsState.selectedChoiceId = choiceId || _pcDocsState.selectedChoiceId;
        const c = getSelectedDocChoice();
        const bldg = _pcDocsState.buildingLedger;
        const unit = _pcDocsState.jeonyuLedger;
        const lp = _pcDocsState.landUsePlan;
        const ll = _pcDocsState.landLedger;

        const addrEl = document.getElementById('pc-addr-input');
        const titleEl = document.getElementById('pc-title-input');
        const floorEl = document.getElementById('pc-floor-select');
        const sqmEl = document.getElementById('pc-area-sqm');
        const pyEl = document.getElementById('pc-area-py');
        const curUseEl = document.getElementById('pc-curuse-select');
        const zoningEl = document.getElementById('pc-zoning-select');

        const addr = (bldg && bldg.address) || (unit && unit.address) || (lp && lp.address) || (ll && ll.address) || '';
        if (addrEl && addr) addrEl.value = addr;

        const zoningRaw = (lp && lp.buildingSpec && lp.buildingSpec.zoning) || (bldg && bldg.buildingSpec && bldg.buildingSpec.zoning) || '';
        const parsedZ = parseZoningIdFromText(zoningRaw);
        if (zoningEl && zoningRaw) zoningEl.value = parsedZ || '';

        if (c) {
            if (floorEl && c.floorType) floorEl.value = c.floorType;
            if (sqmEl && c.sqm > 0) sqmEl.value = String(Math.round(c.sqm * 10) / 10);
            if (pyEl && c.sqm > 0) pyEl.value = String(Math.round((c.sqm / PY_TO_SQM) * 100) / 100);
            if (titleEl) {
                const bName = (bldg && bldg.buildingName) || (unit && unit.buildingName) || '';
                titleEl.value = [bName, c.floor, c.hoName].filter(Boolean).join(' ');
            }
            const parsedUse = parseCurrentUseCodeFromText(c.use || (bldg && bldg.mainUseRaw) || '');
            if (curUseEl) curUseEl.value = parsedUse.code || '';
        }
        renderUploadedDocsBanner();
        runPermitCheckEvaluation();
    }

    function updateLawSyncBadgeUi() {
        const badge = document.getElementById('pc-law-sync-badge');
        if (!badge) return;
        const r = getLiveRules();
        const total = Number(r.totalMonitored) || 28;
        const verified = String(r.lastVerifiedAt || r.lastUpdatedYmd || '2026-12-12').trim();
        const srcTag = _pcLiveRulesLoadedFromJson ? '자동동기화 ON' : '내장 기준선';
        badge.textContent = `🔄 ${srcTag} · ${total}종 감시 (최근 검증: ${verified})`;
    }

    function renderPermitResult(res) {
        _pcLastResult = res;
        const out = document.getElementById('pc-result-box');
        if (!out) return;

        const bannerTone = res.overallLevel === 'danger'
            ? { wrap: 'bg-rose-50 border-rose-300', badge: 'bg-rose-600 text-white', title: 'text-rose-950' }
            : (res.overallLevel === 'warn'
                ? { wrap: 'bg-amber-50 border-amber-300', badge: 'bg-amber-600 text-white', title: 'text-amber-950' }
                : { wrap: 'bg-emerald-50 border-emerald-300', badge: 'bg-emerald-700 text-white', title: 'text-emerald-950' });

        const activeTobaccoDist = (res.tobaccoMeta && res.tobaccoMeta.district) || '';
        const tobaccoPillsHtml = `
            <div class="pt-2 mt-1 border-t border-slate-200/80 flex flex-wrap items-center gap-1">
                <span class="text-[10px] font-black text-slate-600 mr-1">대구 구·군 바로선택:</span>
                ${DAEGU_DISTRICTS_ORDER.map(dist => {
                    const active = dist === activeTobaccoDist;
                    const cls = active
                        ? 'bg-[#0B2545] text-white border-[#0B2545]'
                        : 'bg-white hover:bg-blue-50 text-slate-700 border-slate-300';
                    return `<button type="button" onclick="window.pcSelectTobaccoDistrict('${pcEsc(dist)}')" class="px-2 py-0.5 rounded-md border text-[11px] font-extrabold cursor-pointer transition ${cls}">${pcEsc(dist)}</button>`;
                }).join('')}
            </div>
        `;

        const checkCardsHtml = res.checks.map(c => {
            const tone = c.level === 'danger'
                ? { card: 'bg-rose-50/70 border-rose-300', badge: 'bg-rose-600 text-white', icon: '🚨' }
                : (c.level === 'warn'
                    ? { card: 'bg-amber-50/70 border-amber-300', badge: 'bg-amber-600 text-white', icon: '⚠️' }
                    : (c.level === 'ok'
                        ? { card: 'bg-emerald-50/60 border-emerald-200', badge: 'bg-emerald-700 text-white', icon: '✅' }
                        : { card: 'bg-slate-50 border-slate-200', badge: 'bg-slate-600 text-white', icon: 'ℹ️' }));
            return `
                <div class="rounded-xl border ${tone.card} p-3.5 space-y-1.5 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                        <span class="text-xs font-black text-[#0B2545]">${tone.icon} ${pcEsc(c.axis)}</span>
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-black ${tone.badge}">${pcEsc(c.badge)}</span>
                    </div>
                    <div class="text-xs sm:text-sm font-black text-slate-900 leading-snug break-words">${pcEsc(c.title)}</div>
                    <p class="text-xs text-slate-700 leading-relaxed break-words">${pcEsc(c.detail)}</p>
                    ${c.isTobaccoAxis ? tobaccoPillsHtml : ''}
                </div>
            `;
        }).join('');

        const daeguNotes = Array.isArray(res.daeguOrdinanceNotes) ? res.daeguOrdinanceNotes : [];
        const fe = res.fireEval || null;
        const flDiag = res.fireLedgerDiag || null;
        const firePanelHtml = fe ? (() => {
            const feTone = fe.status === 'required'
                ? { wrap: 'border-rose-300 bg-rose-50/40', badge: 'bg-rose-600 text-white' }
                : ((fe.status === 'conditional' || fe.status === 'special')
                    ? { wrap: 'border-amber-300 bg-amber-50/40', badge: 'bg-amber-600 text-white' }
                    : { wrap: 'border-emerald-200 bg-emerald-50/40', badge: 'bg-emerald-700 text-white' });
            const preDocs = Array.isArray(fe.preOpenDocs) ? fe.preOpenDocs : [];
            const dls = Array.isArray(fe.deadlines) ? fe.deadlines : [];
            const diagLines = (flDiag && Array.isArray(flDiag.summaryLines)) ? flDiag.summaryLines : [];
            return `
                <div class="rounded-2xl border-2 ${feTone.wrap} p-4 space-y-3 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200/80">
                        <div class="flex flex-wrap items-center gap-2 min-w-0">
                            <h5 class="font-black text-sm sm:text-base text-[#0B2545]">🔥 소방 · 다중이용업 완비증명 정밀 진단 (통합)</h5>
                            <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${feTone.badge}">${pcEsc(fe.badgeText)}</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="window.pcAttachToBriefing()" class="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer transition">📌 브리핑 보드에 넣기</button>
                            <button type="button" onclick="window.pcCopyConfirmSheet()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-[11px] font-extrabold cursor-pointer transition">📋 확인·설명서[Ⅱ] 복사</button>
                        </div>
                    </div>

                    <div class="text-xs sm:text-sm font-black text-slate-900 leading-snug break-words">${pcEsc(fe.headline)}</div>
                    ${Array.isArray(fe.reasonLines) && fe.reasonLines.length > 0 ? `
                        <ul class="space-y-1 text-xs text-slate-700 leading-relaxed list-disc pl-5">
                            ${fe.reasonLines.map(line => `<li class="break-words">${pcEsc(line)}</li>`).join('')}
                            ${(Array.isArray(fe.floorNotes) ? fe.floorNotes : []).map(n => `<li class="break-words font-bold text-rose-800">${pcEsc(n)}</li>`).join('')}
                        </ul>
                    ` : ''}

                    ${diagLines.length > 0 ? `
                        <div class="rounded-xl bg-white border border-rose-200/80 p-3 space-y-1 min-w-0">
                            <div class="text-xs font-black text-rose-900">🏢 업로드된 건축물대장 건물 전체 소방 진단</div>
                            <ul class="space-y-1 text-xs text-slate-800 leading-relaxed list-disc pl-5">
                                ${diagLines.map(line => `<li class="break-words">${pcEsc(line)}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}

                    <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                        ${preDocs.length > 0 ? `
                            <div class="rounded-xl bg-white border border-slate-200 p-3 space-y-2 min-w-0">
                                <div class="text-xs font-black text-[#0B2545]">📑 영업 개시 전 필수 소방 서류 · 설비 (${preDocs.length}건)</div>
                                <div class="space-y-2">
                                    ${preDocs.map(d => `
                                        <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-0.5">
                                            <div class="flex flex-wrap items-center justify-between gap-1">
                                                <span class="text-xs font-black text-slate-900 break-words">${pcEsc(d.name)}</span>
                                                <span class="text-[10px] font-extrabold text-[#003891] bg-blue-50 px-1.5 py-0.5 rounded shrink-0">${pcEsc(d.when)}</span>
                                            </div>
                                            <p class="text-[11px] text-slate-600 leading-relaxed break-words">${pcEsc(d.detail)}</p>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}

                        ${dls.length > 0 ? `
                            <div class="rounded-xl bg-white border border-slate-200 p-3 space-y-2 min-w-0">
                                <div class="text-xs font-black text-[#0B2545]">🗓️ 법정 소방 점검 · 보고 · 게시 기한 (${dls.length}건)</div>
                                <div class="space-y-2">
                                    ${dls.map(d => `
                                        <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200/80 space-y-0.5">
                                            <div class="flex flex-wrap items-center justify-between gap-1">
                                                <span class="text-xs font-black text-slate-900 break-words">${pcEsc(d.title)}</span>
                                                <span class="text-[10px] font-extrabold text-rose-800 bg-rose-50 px-1.5 py-0.5 rounded shrink-0">${pcEsc(d.cycle)}</span>
                                            </div>
                                            <p class="text-[11px] text-slate-600 leading-relaxed break-words">${pcEsc(d.desc)}</p>
                                        </div>
                                    `).join('')}
                                </div>
                            </div>
                        ` : ''}
                    </div>

                    ${fe.confirmSheetText ? `
                        <div class="rounded-xl bg-white border border-slate-200 p-3 space-y-1.5 min-w-0">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <span class="text-xs font-black text-[#0B2545]">📝 중개대상물 확인·설명서[Ⅱ] 소방 칸 기재 문구</span>
                                <button type="button" onclick="window.pcCopyConfirmSheet()" class="px-2.5 py-1 rounded-lg bg-[#0B2545] hover:bg-slate-800 text-white text-[11px] font-extrabold cursor-pointer">📋 복사</button>
                            </div>
                            <pre class="text-[11px] leading-relaxed text-slate-800 bg-slate-50 border border-slate-200 rounded-lg p-2.5 whitespace-pre-wrap font-sans overflow-x-auto">${pcEsc(fe.confirmSheetText)}</pre>
                        </div>
                    ` : ''}
                </div>
            `;
        })() : '';

        const extraChecks = Array.isArray(res.additionalChecks) ? res.additionalChecks : [];
        const critCnt = extraChecks.filter(x => x.priority === 'critical').length;
        const warnExtraCnt = extraChecks.filter(x => x.priority === 'warn').length;
        const tipCnt = extraChecks.filter(x => x.priority === 'tip').length;
        const additionalChecksHtml = extraChecks.length > 0 ? `
            <div id="pc-additional-checks-panel" class="rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/80 via-white to-orange-50/40 p-4 space-y-3 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-200/80">
                    <div class="min-w-0">
                        <h5 class="font-black text-sm sm:text-base text-[#0B2545] flex flex-wrap items-center gap-1.5">
                            <span>🔎 중개사가 추가로 꼭 확인해야 할 체크포인트</span>
                            <span class="text-[11px] font-extrabold text-amber-900 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full">동일업종 합산 · 서류누락 · 현장·관청 확인</span>
                        </h5>
                        <p class="text-[11px] text-slate-600 mt-0.5">업로드한 서류와 업종·면적·층수 기준에서 서류만 보고 놓치기 쉬운 중개사고 포인트만 팩트 기반으로 추렸습니다.</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-black shrink-0">
                        ${critCnt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white">🚨 필수 ${critCnt}건</span>` : ''}
                        ${warnExtraCnt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-amber-600 text-white">⚠️ 사전 ${warnExtraCnt}건</span>` : ''}
                        ${tipCnt > 0 ? `<span class="px-2 py-0.5 rounded-full bg-slate-700 text-white">🔍 현장 ${tipCnt}건</span>` : ''}
                    </div>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    ${extraChecks.map(item => {
                        const pTone = item.priority === 'critical'
                            ? { card: 'border-rose-300 bg-rose-50/60', badge: 'bg-rose-600 text-white', label: '🚨 필수 확인' }
                            : (item.priority === 'warn'
                                ? { card: 'border-amber-300 bg-white', badge: 'bg-amber-600 text-white', label: '⚠️ 사전 확인' }
                                : { card: 'border-slate-200 bg-white', badge: 'bg-slate-700 text-white', label: '🔍 현장 확인' });
                        return `
                            <div class="rounded-xl border ${pTone.card} p-3 space-y-1.5 min-w-0 flex flex-col justify-between">
                                <div class="space-y-1.5 min-w-0">
                                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                                        <span class="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-900/5 text-[10px] font-black text-slate-700">${pcEsc(item.category)}</span>
                                        <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${pTone.badge} shrink-0">${pcEsc(pTone.label)}</span>
                                    </div>
                                    <div class="text-xs sm:text-[13px] font-black text-slate-900 leading-snug break-words">${pcEsc(item.title)}</div>
                                    <p class="text-[11px] sm:text-xs text-slate-700 leading-relaxed break-words">${pcEsc(item.why)}</p>
                                </div>
                                <div class="pt-1.5 mt-1 border-t border-slate-200/80 text-[11px] font-bold text-[#003891] leading-snug break-words">
                                    📍 확인처·방법: <span class="font-semibold text-slate-800">${pcEsc(item.howToVerify)}</span>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        ` : '';

        const spZones = Array.isArray(res.specialZones) ? res.specialZones : [];

        out.innerHTML = `
            <div class="space-y-4 min-w-0">
                <!-- 종합 판정 배너 -->
                <div class="rounded-2xl border-2 ${bannerTone.wrap} p-4 sm:p-5 space-y-2.5 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-2 min-w-0">
                        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-black break-words ${bannerTone.badge}">${pcEsc(res.overallBadge)}</span>
                        <span class="text-xs font-extrabold text-[#003891] bg-white px-2.5 py-1 rounded-lg border border-blue-200 break-words">
                            🏛️ 관청: ${pcEsc(res.biz.authority)}
                        </span>
                    </div>
                    <h4 class="text-base sm:text-lg font-black ${bannerTone.title} leading-snug break-words">
                        ${res.customBizInput ? `[${pcEsc(res.customBizInput)}] → ` : ''}${pcEsc(res.biz.label)} 개설·인허가·소방 통합 팩트체크
                    </h4>
                    <div class="flex flex-wrap gap-2 text-xs font-bold text-slate-700 min-w-0">
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 break-words">절차: ${pcEsc(res.biz.permitType)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200 break-words">필요 용도: ${pcEsc(res.reqUse.label)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">검토 면적: ${pcEsc(pcNum(res.areaSqm, 1))}㎡ (약 ${pcEsc(pcNum(res.areaPyeong, 1))}평)</span>
                        ${res.existingSameUseSqm > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 font-black break-words">동종 합산: ${pcEsc(pcNum(res.combinedSameUseSqm, 1))}㎡ (기존 ${pcEsc(pcNum(res.existingSameUseSqm, 1))}㎡ 포함)</span>` : ''}
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">층수: ${pcEsc(res.floor.label)}</span>
                        ${res.bldgDateLabel ? `<span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">📅 ${pcEsc(res.bldgDateLabel)}</span>` : ''}
                        ${spZones.map(z => `<span class="px-2.5 py-1 rounded-lg bg-rose-100 border border-rose-300 text-rose-900 font-black break-words">🗺️ ${pcEsc(z)}</span>`).join('')}
                    </div>
                </div>

                <!-- 원클릭 실무 액션 바 (인허가 · 소방 · 브리핑 · 계약서 통합) -->
                <div class="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-900 text-white">
                    <button type="button" onclick="window.pcApplyClauseToContract()" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black text-xs sm:text-sm cursor-pointer transition">
                        ✍️ 인허가·소방 특약 계약서에 넣기
                    </button>
                    <button type="button" onclick="window.pcAttachToBriefing()" class="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition">
                        📌 브리핑 보드에 넣기
                    </button>
                    <button type="button" onclick="window.pcCopyConfirmSheet()" class="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        📋 확인·설명서[Ⅱ] 소방 칸 복사
                    </button>
                    <button type="button" onclick="window.pcCopyKakao()" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        💬 카톡·문자 사전안내 복사
                    </button>
                    <button type="button" onclick="window.pcPrintReport()" class="px-3.5 py-2 rounded-lg bg-[#003891] hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        🖨️ A4 통합 인허가·소방 검토서 인쇄
                    </button>
                </div>

                <!-- 법정 교차 검증 카드 그리드 -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    ${checkCardsHtml}
                </div>

                <!-- 🔎 중개사가 추가로 꼭 확인해야 할 체크포인트 (동일업종 합산·서류누락·연쇄규제·현장실사) -->
                ${additionalChecksHtml}

                <!-- 🔥 소방 · 다중이용업 완비증명 정밀 진단 섹션 (통합 내장) -->
                ${firePanelHtml}

                <!-- 대구광역시 · 대구광역시교육청 · 9개 구·군 핵심 자치법규 요약 -->
                ${daeguNotes.length > 0 ? `
                    <div class="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h5 class="font-black text-xs sm:text-sm text-[#0B2545]">🏛️ 대구광역시 · 대구교육청 · 구·군 적용 조례·규칙 핵심 요약</h5>
                            <span class="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-black">국가법령정보센터 원문 · 자동업데이트 연동</span>
                        </div>
                        <ul class="space-y-1.5 text-xs text-slate-800 leading-relaxed list-disc pl-5">
                            ${daeguNotes.map(n => `<li class="break-words">${pcEsc(n)}</li>`).join('')}
                        </ul>
                    </div>
                ` : ''}

                <!-- 업종별 개설·등록 필수 체크리스트 & 중개사고 예방 특약 -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 min-w-0">
                        <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <h5 class="font-black text-sm sm:text-base text-[#0B2545]">📋 [${pcEsc(res.biz.label)}] 개설·등록 필수 확인 체크리스트</h5>
                            <span class="text-[11px] font-bold text-slate-500 shrink-0">${res.biz.keyChecklist.length}개 핵심</span>
                        </div>
                        <ul class="space-y-2 text-xs text-slate-800 leading-relaxed list-disc pl-5">
                            ${res.biz.keyChecklist.map(item => `<li class="break-words">${pcEsc(item)}</li>`).join('')}
                        </ul>
                    </div>

                    <div class="bg-blue-50/60 rounded-2xl border border-blue-200 p-4 space-y-2.5 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <h5 class="font-black text-sm sm:text-base text-[#0B2545]">✍️ 중개사고 예방 맞춤 계약 특약 문구</h5>
                            <button type="button" onclick="window.pcCopyClause()" class="px-3 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer">📋 특약 복사</button>
                        </div>
                        <pre class="text-xs leading-relaxed text-slate-800 bg-white border border-blue-200/80 rounded-xl p-3 whitespace-pre-wrap font-sans overflow-x-auto">${pcEsc(res.specialClause)}</pre>
                        <p class="text-[11px] text-slate-600 leading-relaxed">
                            ※ 본 화면은 국가법령정보센터 현행 법령(건축·국토계획·장애인편의·소방·다중이용업·담배사업법) 및 대구광역시·대구교육청·9개 구·군 자치법규 원문 기반 사전 검토 팩트체커입니다. 계약·착공 전 반드시 관할 구청·교육청·보건소·소방서에서 최종 확인하시기 바랍니다.
                        </p>
                    </div>
                </div>
            </div>
        `;
    }

    function runPermitCheckEvaluation() {
        const bizType = (document.getElementById('pc-biz-select') || {}).value || 'academy';
        const customBizInput = ((document.getElementById('pc-biz-search') || {}).value || '').trim();
        const floorType = (document.getElementById('pc-floor-select') || {}).value || '4_10f';
        const areaSqm = parseFloat((document.getElementById('pc-area-sqm') || {}).value) || 0;
        const currentUseCode = (document.getElementById('pc-curuse-select') || {}).value || '';
        const zoningId = (document.getElementById('pc-zoning-select') || {}).value || '';
        const address = ((document.getElementById('pc-addr-input') || {}).value || '').trim();
        const title = ((document.getElementById('pc-title-input') || {}).value || '').trim();
        const hasOtherMultiInBuilding = Boolean((document.getElementById('pc-chk-other-multi') || {}).checked);
        const hasInteriorRemodel = document.getElementById('pc-chk-remodel') ? Boolean(document.getElementById('pc-chk-remodel').checked) : true;
        const includeFireInOutputs = document.getElementById('pc-chk-include-fire') ? Boolean(document.getElementById('pc-chk-include-fire').checked) : true;

        if (areaSqm <= 0) {
            pcToast('⚠️ 영업장 면적(㎡ 또는 평)을 입력해 주세요.');
            return false;
        }
        const input = {
            bizType,
            customBizInput,
            floorType,
            areaSqm,
            currentUseCode,
            zoningId,
            address,
            title,
            hasOtherMultiInBuilding,
            hasInteriorRemodel,
            includeFireInOutputs,
            approvalDate: (!_pcDocsState.buildingLedger && !_pcDocsState.jeonyuLedger) ? (_pcDocsState.postApprovalDate || '') : '',
            buildingLedger: _pcDocsState.buildingLedger,
            jeonyuLedger: _pcDocsState.jeonyuLedger,
            landUsePlan: _pcDocsState.landUsePlan,
            landLedger: _pcDocsState.landLedger,
            selectedLedgerChoice: getSelectedDocChoice()
        };
        _pcLastInput = input;
        const res = evaluateBusinessPermitCompliance(input);
        renderPermitResult(res);
        return true;
    }

    function extractPostListingNo(post) {
        if (!post || typeof post !== 'object') return '';
        const direct = String(post.propertyNumber || post.itemNo || post.listingNo || '').replace(/[^0-9]/g, '');
        if (direct) return direct;
        const mTitle = String(post.title || '').match(/(?:매물번호|매물\s*No\.?|#)\s*[:：]?\s*(\d{2,6})/i);
        if (mTitle) return mTitle[1];
        const mContent = String(post.content || '').match(/(?:매물번호|매물\s*No\.?)\s*[:：]?\s*(\d{2,6})/i);
        return mContent ? mContent[1] : '';
    }

    async function loadPostsForPermitChecker() {
        try {
            if (typeof window.getPosts === 'function') {
                const list = await window.getPosts();
                if (Array.isArray(list)) {
                    _pcPostsCache = list.filter(p => p && (p.category === '매물리스트' || p.category === '매물' || p.address));
                }
            }
        } catch (_) {}
        const sel = document.getElementById('pc-post-select');
        if (!sel) return;
        const cur = sel.value;
        sel.innerHTML = `<option value="">-- 등록 매물 DB에서 주소·층수·면적 불러오기 (${_pcPostsCache.length}건 · 선택) --</option>` +
            _pcPostsCache.map((p, idx) => {
                const no = extractPostListingNo(p);
                const label = `${no ? `[#${no}] ` : ''}${String(p.title || p.address || '매물').slice(0, 52)}`;
                return `<option value="${idx}">${pcEsc(label)}</option>`;
            }).join('');
        if (cur) sel.value = cur;
    }

    function parcelAddrKey(a) {
        const s = String(a || '').replace(/\s+/g, '');
        const m = s.match(/([가-힣]+(?:동\d+가|동|읍|면|리)산?\d+(?:-\d+)?)/);
        return m ? m[1] : s.slice(0, 20);
    }

    function resetStaleDocsIfDifferentAddress(newAddr) {
        const existingRef = _pcDocsState.buildingLedger || _pcDocsState.jeonyuLedger || _pcDocsState.landUsePlan || _pcDocsState.landLedger;
        if (!existingRef) return false;
        const oldKey = parcelAddrKey(existingRef.address || existingRef.roadAddress);
        const newKey = parcelAddrKey(newAddr);
        if (oldKey && (!newKey || newKey !== oldKey)) {
            _pcDocsState.buildingLedger = null;
            _pcDocsState.jeonyuLedger = null;
            _pcDocsState.landUsePlan = null;
            _pcDocsState.landLedger = null;
            _pcDocsState.fileNames = [];
            _pcDocsState.floorChoices = [];
            _pcDocsState.selectedChoiceId = '';
            const statusEl = document.getElementById('pc-docs-upload-status');
            if (statusEl) { statusEl.textContent = ''; statusEl.classList.add('hidden'); }
            return true;
        }
        return false;
    }

    function applyPrefillItemToPermitForm(item, parsedLedger) {
        const itemAddr = (item && item.address) || (parsedLedger && (parsedLedger.address || parsedLedger.roadAddress)) || '';
        resetStaleDocsIfDifferentAddress(itemAddr);
        if (parsedLedger && parsedLedger.ok) {
            if (parsedLedger.isLandUsePlan) _pcDocsState.landUsePlan = parsedLedger;
            else if (parsedLedger.isLandLedger) _pcDocsState.landLedger = parsedLedger;
            else if (parsedLedger.isJeonyu) _pcDocsState.jeonyuLedger = parsedLedger;
            else _pcDocsState.buildingLedger = parsedLedger;
            rebuildDocFloorChoices();
        }
        if (item && typeof window.inferFireInputsFromItem === 'function') {
            const inf = window.inferFireInputsFromItem(item);
            const floorEl = document.getElementById('pc-floor-select');
            const sqmEl = document.getElementById('pc-area-sqm');
            const pyEl = document.getElementById('pc-area-py');
            const addrEl = document.getElementById('pc-addr-input');
            const titleEl = document.getElementById('pc-title-input');
            const curUseEl = document.getElementById('pc-curuse-select');
            const zoningEl = document.getElementById('pc-zoning-select');
            const bizEl = document.getElementById('pc-biz-select');
            const bizSearchEl = document.getElementById('pc-biz-search');
            const bizHintEl = document.getElementById('pc-biz-match-hint');
            const noInputEl = document.getElementById('pc-post-no-input');

            if (floorEl && inf.floorType) floorEl.value = inf.floorType;
            if (sqmEl && inf.areaSqm > 0) sqmEl.value = String(Math.round(inf.areaSqm * 10) / 10);
            if (pyEl && inf.areaSqm > 0) pyEl.value = String(Math.round((inf.areaSqm / PY_TO_SQM) * 100) / 100);
            if (addrEl) addrEl.value = inf.address || '';
            if (titleEl) titleEl.value = inf.title || '';
            const pu = parseCurrentUseCodeFromText(inf.usageRaw || '');
            if (curUseEl) curUseEl.value = pu.code || '';
            const postZoning = (item.buildingSpec && item.buildingSpec.zoning) || (parsedLedger && parsedLedger.buildingSpec && parsedLedger.buildingSpec.zoning) || '';
            if (zoningEl && !_pcDocsState.landUsePlan) {
                zoningEl.value = postZoning ? (parseZoningIdFromText(postZoning) || '') : '';
            }
            const contentAppMatch = String(item.content || '').match(/사용승인일?\s*[:：]?\s*([0-9.\-년월일\s]{4,18})/);
            _pcDocsState.postApprovalDate = String((item.buildingSpec && item.buildingSpec.approvalDate) || (contentAppMatch && contentAppMatch[1]) || '').trim();
            const matchedBiz = PERMIT_BIZ_CATALOG.find(b => b.id === inf.bizType)
                || PERMIT_BIZ_CATALOG.find(b => b.fireBizId === inf.bizType);
            if (bizEl && matchedBiz) bizEl.value = matchedBiz.id;
            if (bizSearchEl) bizSearchEl.value = '';
            if (bizHintEl) { bizHintEl.textContent = ''; bizHintEl.classList.add('hidden'); }
            const listingNo = extractPostListingNo(item);
            if (noInputEl && listingNo) noInputEl.value = listingNo;
        }
        renderUploadedDocsBanner();
        runPermitCheckEvaluation();
    }

    function mountBusinessPermitCheckerTool(mountId) {
        const container = document.getElementById(mountId || 'bs-permit-mount');
        if (!container) return;

        container.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft p-4 sm:p-6 space-y-5 overflow-x-hidden">
                <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                    <div class="space-y-1 min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-black">
                                <span>🏛️ 업종 개설 · 인허가 · 소방 완비증명 올인원 팩트체커 (0원)</span>
                            </span>
                            <span class="text-[11px] font-bold text-slate-500 dark:text-slate-400">건축·도시계획·학원·하수도·주차장 조례 · 9개 구·군 담배소매인 · 장애인편의 · 소방/다중이용업 통합</span>
                        </div>
                        <h3 class="text-lg sm:text-xl font-black text-[#0B2545] dark:text-white">
                            업종 개설 · 인허가 통합 팩트체커 (소방 완비증명 · 대구 조례 · 담배소매인 포함)
                        </h3>
                        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            입점 예정 <b>업종(선택 또는 직접 입력)</b>과 <b>면적</b>을 넣고 <b>건축물대장 · 토지이용계획확인원 · 토지대장 PDF</b>를 올리면,
                            <b>용도적합성·용도변경·대구 건축/도시계획/학원/하수도 조례·9개 구·군 담배소매인·장애인편의(2022.5.1 비소급)·소방 완비증명·브리핑/계약서 특약</b>까지 한 화면에서 즉시 교차 검증합니다.
                        </p>
                    </div>
                </div>

                <!-- 0. 28종 법령·조례·담배규칙 자동업데이트 상태 바 -->
                <div id="pc-law-sync-bar" class="rounded-xl border border-blue-200 bg-blue-50/60 p-3 space-y-2 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span id="pc-law-sync-badge" class="px-2.5 py-0.5 rounded-full bg-[#0B2545] text-white text-[11px] font-black">🔄 자동동기화 · 28종 감시 중</span>
                            <span class="text-[11px] font-bold text-slate-700">국가법령 14(소방 5 포함) · 대구 조례 5 · 9개 구·군 담배규칙 9 (매주 월·목 07:47 자동감시·자동반영)</span>
                        </div>
                        <div class="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button type="button" id="pc-law-check-btn" onclick="window.pcCheckLatestLawsNow()" class="px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-100 border border-blue-300 text-[#003891] text-[11px] font-black cursor-pointer transition">
                                ⚖️ 지금 실시간 개정 확인
                            </button>
                            <button type="button" id="pc-law-sync-btn" onclick="window.pcTriggerLawAutoUpdate()" class="px-2.5 py-1.5 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-[11px] font-black cursor-pointer transition">
                                🔄 전체 28종 자동업데이트 실행
                            </button>
                        </div>
                    </div>
                    <div id="pc-law-live-result" class="hidden"></div>
                </div>

                <!-- 1. 공적장부 3종 전용 PDF 업로더 (동시·순차 자동 병합 + 드래그앤드롭 지원) -->
                <div id="pc-docs-dropzone"
                     ondragover="event.preventDefault(); this.classList.add('border-emerald-600','bg-emerald-50');"
                     ondragleave="this.classList.remove('border-emerald-600','bg-emerald-50');"
                     ondrop="event.preventDefault(); this.classList.remove('border-emerald-600','bg-emerald-50'); window.pcHandleDocFiles(event.dataTransfer && event.dataTransfer.files);"
                     class="p-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-gradient-to-r from-emerald-50/80 to-blue-50/60 transition space-y-3 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                            <span class="text-sm font-black text-[#0B2545]">📄 공적장부 PDF 올리기 (각각 올려도 · 한꺼번에 드래그해도 자동 병합)</span>
                            <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black">0원 브라우저 내부 분석</span>
                        </div>
                        <label class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[#0B2545] text-[11px] font-extrabold cursor-pointer transition shrink-0">
                            <span>📂 여러 파일 한꺼번에 선택</span>
                            <input type="file" id="pc-docs-file-input" accept=".pdf,application/pdf" multiple class="hidden" onchange="window.pcHandleDocFiles(this.files); this.value='';" />
                        </label>
                    </div>

                    <!-- 3종 전용 업로드 버튼 그리드 -->
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <label id="pc-slot-bldg-card" class="flex flex-col justify-between gap-1.5 p-3 rounded-xl border-2 border-slate-300 bg-white hover:border-[#003891] hover:bg-blue-50/40 cursor-pointer transition shadow-2xs min-w-0">
                            <div class="flex items-center justify-between gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-[#0B2545]">🏢 건축물대장 올리기</span>
                                <span id="pc-slot-bldg-badge" class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0">PDF 선택</span>
                            </div>
                            <span class="text-[11px] text-slate-600 leading-snug">일반·표제부·전유부 (용도·면적·허가/승인일·위반·소방등급 자동 추출)</span>
                            <input type="file" id="pc-docs-bldg-input" accept=".pdf,application/pdf" multiple class="hidden" onchange="window.pcHandleDocFiles(this.files); this.value='';" />
                        </label>

                        <label id="pc-slot-lp-card" class="flex flex-col justify-between gap-1.5 p-3 rounded-xl border-2 border-slate-300 bg-white hover:border-emerald-600 hover:bg-emerald-50/40 cursor-pointer transition shadow-2xs min-w-0">
                            <div class="flex items-center justify-between gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-emerald-950">🗺️ 토지이용계획확인원 올리기</span>
                                <span id="pc-slot-lp-badge" class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0">PDF 선택</span>
                            </div>
                            <span class="text-[11px] text-slate-600 leading-snug">토지이음 발급 PDF (용도지역·대구 조례·도로접합·지구단위 자동 추출)</span>
                            <input type="file" id="pc-docs-lp-input" accept=".pdf,application/pdf" multiple class="hidden" onchange="window.pcHandleDocFiles(this.files); this.value='';" />
                        </label>

                        <label id="pc-slot-ll-card" class="flex flex-col justify-between gap-1.5 p-3 rounded-xl border-2 border-slate-300 bg-white hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer transition shadow-2xs min-w-0">
                            <div class="flex items-center justify-between gap-1.5">
                                <span class="text-xs sm:text-sm font-black text-teal-950">📜 토지대장·임야대장 올리기</span>
                                <span id="pc-slot-ll-badge" class="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-black shrink-0">PDF 선택</span>
                            </div>
                            <span class="text-[11px] text-slate-600 leading-snug">정부24 발급 PDF (지목 대/전/답/임야·면적·소유권 변동 자동 추출)</span>
                            <input type="file" id="pc-docs-ll-input" accept=".pdf,application/pdf" multiple class="hidden" onchange="window.pcHandleDocFiles(this.files); this.value='';" />
                        </label>
                    </div>

                    <!-- 공적장부 공식 무료 발급 바로가기 -->
                    <div class="flex flex-wrap items-center gap-1.5 pt-1 text-[11px] font-bold text-slate-600">
                        <span class="text-[#0B2545] font-black">🔗 무료 발급 바로가기:</span>
                        <a href="https://www.eum.go.kr" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-extrabold transition">🗺️ 토지이음 (토지이용계획확인원)</a>
                        <a href="https://www.gov.kr" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-blue-100 border border-blue-300 text-[#003891] font-extrabold transition">🏢 정부24 (건축물·토지대장)</a>
                        <a href="https://www.eais.go.kr" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-extrabold transition">🏗️ 세움터 (건축물대장)</a>
                    </div>

                    <div id="pc-docs-upload-status" class="hidden text-xs font-bold text-emerald-800"></div>
                </div>

                <!-- 업로드된 공적장부 통합 요약 -->
                <div id="pc-docs-summary-box" class="hidden"></div>

                <!-- 등록 매물 DB 불러오기 (매물번호 직접 입력 + 드롭다운 선택) -->
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 min-w-0">
                    <div class="flex flex-col lg:flex-row gap-2 items-stretch lg:items-center min-w-0">
                        <span class="text-xs font-black text-[#0B2545] shrink-0">📂 매물 DB 불러오기</span>
                        <div class="flex items-center gap-1.5 w-full lg:w-auto shrink-0 min-w-0">
                            <input type="text" id="pc-post-no-input" inputmode="numeric" placeholder="매물번호 입력 (예: 1859)" onkeydown="if(event.key==='Enter'){event.preventDefault();window.pcLoadPostByNumber();}" class="flex-1 lg:w-44 min-w-0 rounded-lg border-blue-300 bg-white text-xs sm:text-sm font-black px-3 py-2 text-slate-900 placeholder:font-semibold placeholder:text-slate-400" />
                            <button type="button" onclick="window.pcLoadPostByNumber()" class="px-3 py-2 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-black cursor-pointer transition shrink-0 whitespace-nowrap">🔍 불러오기</button>
                        </div>
                        <select id="pc-post-select" onchange="window.pcLoadSelectedPost(this.value)" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-xs sm:text-sm font-bold px-3 py-2 text-slate-900">
                            <option value="">-- 등록 매물 DB에서 주소·층수·면적 불러오기 (선택) --</option>
                        </select>
                    </div>
                    <div id="pc-post-no-hint" class="hidden text-[11px] font-bold"></div>
                </div>

                <!-- 2. 업종 직접 입력 + 선택 & 면적/층수 입력 -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div class="space-y-1 min-w-0 sm:col-span-2">
                        <label for="pc-biz-search" class="block text-xs font-black text-slate-700 dark:text-slate-200">1. 입점 예정 업종 직접 입력 (자동 매칭)</label>
                        <div class="flex items-center gap-2">
                            <input type="text" id="pc-biz-search" oninput="window.pcOnBizSearchInput(this.value)" placeholder="예: 편의점, 담배소매인, 피아노학원, 치과, 약국, 미용실, 헬스장, 방탈출, 만화카페, 찜질방..." class="w-full min-w-0 rounded-xl border-emerald-300 bg-emerald-50/30 focus:bg-white text-sm font-bold px-3 py-2.5 text-slate-900" />
                        </div>
                        <div id="pc-biz-match-hint" class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hidden"></div>
                    </div>
                    <div class="space-y-1 min-w-0 sm:col-span-2">
                        <label for="pc-biz-select" class="block text-xs font-black text-slate-700 dark:text-slate-200">또는 34개 법정 업종에서 직접 선택</label>
                        <select id="pc-biz-select" onchange="window.runPermitCheckEvaluation()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold px-3 py-2.5 text-slate-900">
                            ${buildBizSelectHtml('academy')}
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div class="space-y-1 min-w-0">
                        <label for="pc-floor-select" class="block text-xs font-black text-slate-700 dark:text-slate-200">2. 영업장 층수</label>
                        <select id="pc-floor-select" onchange="window.runPermitCheckEvaluation()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold px-3 py-2.5 text-slate-900">
                            ${FLOOR_OPTIONS.map(f => `<option value="${pcEsc(f.id)}" ${f.id === '3f' ? 'selected' : ''}>${pcEsc(f.label)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="pc-area-sqm" class="block text-xs font-black text-slate-700 dark:text-slate-200">3. 바닥면적 (㎡ · 법정 기준)</label>
                        <div class="flex items-center gap-1.5">
                            <input type="number" step="0.1" min="1" id="pc-area-sqm" value="165" oninput="window.pcSyncArea('sqm')" class="w-full min-w-0 rounded-xl border-slate-300 bg-white text-sm font-black px-3 py-2.5 text-slate-900" />
                            <span class="text-xs font-black text-slate-600 dark:text-slate-300 shrink-0">㎡</span>
                        </div>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="pc-area-py" class="block text-xs font-black text-slate-700 dark:text-slate-200">바닥면적 (평 · 자동 환산)</label>
                        <div class="flex items-center gap-1.5">
                            <input type="number" step="0.1" min="0.5" id="pc-area-py" value="49.91" oninput="window.pcSyncArea('py')" class="w-full min-w-0 rounded-xl border-slate-300 bg-white text-sm font-black px-3 py-2.5 text-slate-900" />
                            <span class="text-xs font-black text-slate-600 dark:text-slate-300 shrink-0">평</span>
                        </div>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="pc-curuse-select" class="block text-xs font-black text-slate-700 dark:text-slate-200">4. 현재 대장 용도 (자동/선택)</label>
                        <select id="pc-curuse-select" onchange="window.runPermitCheckEvaluation()" class="w-full rounded-xl border-slate-300 bg-white text-xs sm:text-sm font-bold px-2.5 py-2.5 text-slate-900">
                            ${CURRENT_USE_OPTIONS.map(u => `<option value="${pcEsc(u.id)}">${pcEsc(u.label)}</option>`).join('')}
                        </select>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <select id="pc-zoning-select" onchange="window.runPermitCheckEvaluation()" class="w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-bold px-3 py-2 text-slate-900">
                        ${ZONING_OPTIONS.map(z => `<option value="${pcEsc(z.id)}">${pcEsc(z.label)}</option>`).join('')}
                    </select>
                    <input type="text" id="pc-addr-input" onchange="window.runPermitCheckEvaluation()" placeholder="소재지 (예: 대구 수성구 범어동 — 구·군 자동 판별)" class="w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold px-3 py-2 text-slate-900" />
                    <input type="text" id="pc-title-input" onchange="window.runPermitCheckEvaluation()" placeholder="건물명 · 호실 (선택)" class="w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold px-3 py-2 text-slate-900" />
                </div>

                <!-- 소방·브리핑 연동 세부 옵션 토글 -->
                <div class="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-bold text-slate-700">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="pc-chk-other-multi" onchange="window.runPermitCheckEvaluation()" class="w-4 h-4 rounded text-rose-600" />
                            <span>건물 내 타 다중이용업소·기숙사 공존 (학원 100~299명 복합건물)</span>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="pc-chk-remodel" checked onchange="window.runPermitCheckEvaluation()" class="w-4 h-4 rounded text-[#003891]" />
                            <span>내부 인테리어·칸막이·방염 공사 예정</span>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer">
                            <input type="checkbox" id="pc-chk-include-fire" checked onchange="window.runPermitCheckEvaluation()" class="w-4 h-4 rounded text-emerald-700" />
                            <span>특약·브리핑·A4에 소방·완비증명 상세 포함</span>
                        </label>
                    </div>
                    <button type="button" onclick="window.runPermitCheckEvaluation()" class="px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-slate-800 text-white font-black text-sm cursor-pointer shadow-xs shrink-0">
                        🏛️ 업종 개설 · 인허가 · 소방 통합 판정
                    </button>
                </div>

                <!-- 판정 결과 영역 -->
                <div id="pc-result-box"></div>
            </div>
        `;

        updateLawSyncBadgeUi();
        loadPermitLawRulesJson();
        loadPostsForPermitChecker();
        if (_pcPendingPrefill) {
            const pend = _pcPendingPrefill;
            _pcPendingPrefill = null;
            applyPrefillItemToPermitForm(pend.item, pend.parsedLedger);
        } else if (_pcDocsState.buildingLedger || _pcDocsState.jeonyuLedger || _pcDocsState.landUsePlan || _pcDocsState.landLedger) {
            applyChoiceToPermitForm(_pcDocsState.selectedChoiceId);
        } else {
            renderUploadedDocsBanner();
            runPermitCheckEvaluation();
        }
    }

    // =========================================================================
    // 전역 인터랙션 핸들러
    // =========================================================================
    window.pcOnBizSearchInput = function (val) {
        const hint = document.getElementById('pc-biz-match-hint');
        const sel = document.getElementById('pc-biz-select');
        const q = String(val || '').trim();
        if (!q) {
            if (hint) { hint.textContent = ''; hint.classList.add('hidden'); }
            runPermitCheckEvaluation();
            return;
        }
        const matched = matchBizByKeyword(q);
        if (matched && sel) {
            sel.value = matched.id;
            if (hint) {
                hint.classList.remove('hidden');
                hint.className = 'text-[11px] font-bold text-emerald-700';
                hint.textContent = `✓ 자동 매칭된 법정 업종: ${matched.label} (${matched.authority})`;
            }
        } else if (hint) {
            hint.classList.remove('hidden');
            hint.className = 'text-[11px] font-bold text-amber-700';
            hint.textContent = `ℹ️ '${q}'에 정확히 일치하는 단축 키워드가 없습니다. 우측 34개 법정 업종에서 가장 유사한 업종을 선택해 주세요.`;
        }
        runPermitCheckEvaluation();
    };

    window.pcSyncArea = function (source) {
        const sqmEl = document.getElementById('pc-area-sqm');
        const pyEl = document.getElementById('pc-area-py');
        if (!sqmEl || !pyEl) return;
        let validVal = 0;
        if (source === 'sqm') {
            validVal = parseFloat(sqmEl.value) || 0;
            pyEl.value = validVal > 0 ? String(Math.round((validVal / PY_TO_SQM) * 100) / 100) : '';
        } else {
            validVal = parseFloat(pyEl.value) || 0;
            sqmEl.value = validVal > 0 ? String(Math.round((validVal * PY_TO_SQM) * 10) / 10) : '';
        }
        if (validVal > 0) runPermitCheckEvaluation();
    };

    window.pcHandleDocFiles = async function (fileList) {
        const files = Array.from(fileList || []).filter(f => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')));
        if (files.length === 0) {
            pcToast('⚠️ 건축물대장·토지대장·토지이용계획확인원 PDF 파일을 선택해 주세요.');
            return;
        }
        if (typeof window.parseKoreanBuildingLedgerPdf !== 'function') {
            pcToast('⚠️ 공적장부 파싱 엔진을 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
            return;
        }
        const statusEl = document.getElementById('pc-docs-upload-status');
        if (statusEl) {
            statusEl.classList.remove('hidden');
            statusEl.textContent = `⏳ 공적장부 PDF ${files.length}건을 브라우저 내부에서 분석하고 있습니다...`;
        }

        let okCnt = 0;
        const errs = [];
        for (const file of files) {
            try {
                const parsed = await window.parseKoreanBuildingLedgerPdf(file);
                if (!parsed || !parsed.ok) {
                    errs.push(`${file.name}: ${(parsed && parsed.error) || '분석 실패'}`);
                    continue;
                }
                const newKey = parcelAddrKey(parsed.address || parsed.roadAddress);
                // 기존 장부들과 완전히 다른 필지(주소)라면 이전 장부들을 자동 초기화해 혼선 방지
                const existingRef = _pcDocsState.buildingLedger || _pcDocsState.jeonyuLedger || _pcDocsState.landUsePlan || _pcDocsState.landLedger;
                const oldKey = existingRef ? parcelAddrKey(existingRef.address || existingRef.roadAddress) : '';
                if (newKey && oldKey && newKey !== oldKey) {
                    _pcDocsState.buildingLedger = null;
                    _pcDocsState.jeonyuLedger = null;
                    _pcDocsState.landUsePlan = null;
                    _pcDocsState.landLedger = null;
                    _pcDocsState.fileNames = [];
                    _pcDocsState.selectedChoiceId = '';
                    const curUseEl = document.getElementById('pc-curuse-select');
                    const zoningEl = document.getElementById('pc-zoning-select');
                    const titleEl = document.getElementById('pc-title-input');
                    if (curUseEl) curUseEl.value = '';
                    if (zoningEl) zoningEl.value = '';
                    if (titleEl) titleEl.value = '';
                }

                if (parsed.isLandUsePlan) _pcDocsState.landUsePlan = parsed;
                else if (parsed.isLandLedger) _pcDocsState.landLedger = parsed;
                else if (parsed.isJeonyu) { _pcDocsState.jeonyuLedger = parsed; _pcDocsState.postApprovalDate = ''; }
                else { _pcDocsState.buildingLedger = parsed; _pcDocsState.postApprovalDate = ''; }

                if (!_pcDocsState.fileNames.includes(file.name)) _pcDocsState.fileNames.push(file.name);
                okCnt++;
            } catch (e) {
                errs.push(`${file.name}: ${e && e.message ? e.message : 'PDF 분석 오류'}`);
            }
        }

        rebuildDocFloorChoices();
        if (okCnt > 0) {
            applyChoiceToPermitForm(_pcDocsState.selectedChoiceId);
            if (statusEl) {
                statusEl.textContent = `✅ 공적장부 ${okCnt}건 반영 완료! (${_pcDocsState.fileNames.join(', ')})${errs.length ? ` · 제외 ${errs.length}건` : ''}`;
            }
            pcToast(`🏛️ 공적장부 ${okCnt}건을 반영해 업종 개설·인허가 팩트체크를 완료했습니다!`);
        } else {
            if (statusEl) statusEl.textContent = `⚠️ ${errs[0] || '공적장부를 읽지 못했습니다.'}`;
            if (errs[0]) pcToast(`⚠️ ${errs[0]}`);
        }
    };

    window.pcSelectDocChoice = function (choiceId) {
        applyChoiceToPermitForm(choiceId);
    };

    window.pcClearDocs = function () {
        _pcDocsState = {
            buildingLedger: null, jeonyuLedger: null, landUsePlan: null, landLedger: null,
            fileNames: [], floorChoices: [], selectedChoiceId: '', postApprovalDate: ''
        };
        const statusEl = document.getElementById('pc-docs-upload-status');
        if (statusEl) { statusEl.textContent = ''; statusEl.classList.add('hidden'); }
        const curUseEl = document.getElementById('pc-curuse-select');
        const zoningEl = document.getElementById('pc-zoning-select');
        if (curUseEl) curUseEl.value = '';
        if (zoningEl) zoningEl.value = '';
        renderUploadedDocsBanner();
        runPermitCheckEvaluation();
        pcToast('🗑️ 업로드된 공적장부 정보를 초기화했습니다.');
    };

    window.pcLoadSelectedPost = function (idxStr) {
        if (idxStr === '' || idxStr == null) return;
        const post = _pcPostsCache[Number(idxStr)];
        if (!post) return;
        const listingNo = extractPostListingNo(post);
        const noInputEl = document.getElementById('pc-post-no-input');
        const noHintEl = document.getElementById('pc-post-no-hint');
        if (noInputEl && listingNo) noInputEl.value = listingNo;
        if (typeof window.inferFireInputsFromItem === 'function') {
            const inf = window.inferFireInputsFromItem(post);
            const clearedStaleDocs = resetStaleDocsIfDifferentAddress(inf.address || post.address || '');
            if (clearedStaleDocs) renderUploadedDocsBanner();
            const floorEl = document.getElementById('pc-floor-select');
            const sqmEl = document.getElementById('pc-area-sqm');
            const pyEl = document.getElementById('pc-area-py');
            const addrEl = document.getElementById('pc-addr-input');
            const titleEl = document.getElementById('pc-title-input');
            const curUseEl = document.getElementById('pc-curuse-select');
            const bizSearchEl = document.getElementById('pc-biz-search');
            const bizHintEl = document.getElementById('pc-biz-match-hint');
            if (floorEl && inf.floorType) floorEl.value = inf.floorType;
            if (sqmEl && inf.areaSqm > 0) sqmEl.value = String(Math.round(inf.areaSqm * 10) / 10);
            if (pyEl && inf.areaSqm > 0) pyEl.value = String(Math.round((inf.areaSqm / PY_TO_SQM) * 100) / 100);
            if (addrEl) addrEl.value = inf.address || '';
            if (titleEl) titleEl.value = inf.title || '';
            const pu = parseCurrentUseCodeFromText(inf.usageRaw || '');
            if (curUseEl) curUseEl.value = pu.code || '';
            const zoningEl = document.getElementById('pc-zoning-select');
            const postZoning = (post.buildingSpec && post.buildingSpec.zoning) || '';
            if (zoningEl && !_pcDocsState.landUsePlan) {
                zoningEl.value = postZoning ? (parseZoningIdFromText(postZoning) || '') : '';
            }
            const contentAppMatch = String(post.content || '').match(/사용승인일?\s*[:：]?\s*([0-9.\-년월일\s]{4,18})/);
            _pcDocsState.postApprovalDate = String((post.buildingSpec && post.buildingSpec.approvalDate) || (contentAppMatch && contentAppMatch[1]) || '').trim();
            const matchedBiz = PERMIT_BIZ_CATALOG.find(b => b.id === inf.bizType)
                || PERMIT_BIZ_CATALOG.find(b => b.fireBizId === inf.bizType);
            const bizEl = document.getElementById('pc-biz-select');
            if (bizEl && matchedBiz) bizEl.value = matchedBiz.id;
            if (bizSearchEl) bizSearchEl.value = '';
            if (bizHintEl) { bizHintEl.textContent = ''; bizHintEl.classList.add('hidden'); }
            if (noHintEl) {
                noHintEl.classList.remove('hidden');
                noHintEl.className = 'text-[11px] font-bold text-emerald-700 break-words';
                noHintEl.textContent = `✅ ${listingNo ? `[#${listingNo}] ` : ''}${String(post.title || post.address || '매물').slice(0, 65)} 정보를 반영했습니다.${clearedStaleDocs ? ' (다른 주소의 이전 공적장부는 자동 초기화됨)' : ''}`;
            }
            runPermitCheckEvaluation();
            pcToast(`📂 ${listingNo ? `매물번호 ${listingNo}번` : '선택한 매물'} 정보를 불러와 개설·인허가 팩트체크를 실행했습니다.`);
        }
    };

    window.pcLoadPostByNumber = async function (rawVal) {
        const inputEl = document.getElementById('pc-post-no-input');
        const hintEl = document.getElementById('pc-post-no-hint');
        const selEl = document.getElementById('pc-post-select');
        const q = String(rawVal !== undefined ? rawVal : (inputEl ? inputEl.value : '')).trim();
        if (!q) {
            if (hintEl) {
                hintEl.classList.remove('hidden');
                hintEl.className = 'text-[11px] font-bold text-amber-700';
                hintEl.textContent = '⚠️ 매물번호를 입력해 주세요. (예: 1859)';
            }
            pcToast('⚠️ 불러올 매물번호를 입력해 주세요. (예: 1859)');
            if (inputEl && typeof inputEl.focus === 'function') inputEl.focus();
            return false;
        }
        if (_pcPostsCache.length === 0) {
            await loadPostsForPermitChecker();
        }
        const digits = q.replace(/[^0-9]/g, '');
        const isNumericQuery = Boolean(digits) && /^(?:#|매물번호|매물|no\.?)?\s*[:：]?\s*\d+\s*번?$/i.test(q);
        let foundIdx = -1;
        if (digits) {
            foundIdx = _pcPostsCache.findIndex(p => extractPostListingNo(p) === digits);
            if (foundIdx < 0) {
                foundIdx = _pcPostsCache.findIndex(p => String(p.id || '') === digits);
            }
        }
        if (foundIdx < 0 && !isNumericQuery) {
            const low = q.toLowerCase();
            foundIdx = _pcPostsCache.findIndex(p =>
                String(p.title || '').toLowerCase().includes(low) ||
                String(p.address || '').toLowerCase().includes(low)
            );
        }
        if (foundIdx >= 0) {
            if (selEl) selEl.value = String(foundIdx);
            window.pcLoadSelectedPost(String(foundIdx));
            return true;
        }
        if (hintEl) {
            hintEl.classList.remove('hidden');
            hintEl.className = 'text-[11px] font-bold text-rose-700 break-words';
            hintEl.textContent = `⚠️ ${isNumericQuery ? `매물번호 ${digits}번` : `'${q}'`} 매물을 찾지 못했습니다. (현재 등록 매물 ${_pcPostsCache.length}건 중 미존재)`;
        }
        pcToast(`⚠️ ${isNumericQuery ? `매물번호 ${digits}번` : `'${q}'`} 매물을 DB에서 찾지 못했습니다.`);
        return false;
    };

    window.pcCopyClause = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        pcCopyText(_pcLastResult.specialClause, '중개사고 예방 인허가 보호 특약');
    };

    window.pcApplyClauseToContract = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        const r = _pcLastResult;
        if (typeof window.choiApplyFireSafetyClauseToContract === 'function') {
            window.choiApplyFireSafetyClauseToContract(r.specialClause, {
                termId: 'st_permit',
                toastLabel: '업종 개설·인허가 보호 특약',
                address: r.address || '',
                title: r.title || '',
                floorLabel: r.floor.label,
                areaSqm: r.areaSqm,
                areaPyeong: r.areaPyeong
            });
        } else {
            pcCopyText(r.specialClause, '인허가 보호 특약');
        }
    };

    window.pcCopyKakao = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        pcCopyText(_pcLastResult.kakaoSummary, '카카오톡·문자 업종 개설·인허가 사전안내');
    };

    window.pcCopyConfirmSheet = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        const txt = (_pcLastResult.fireEval && _pcLastResult.fireEval.confirmSheetText) || _pcLastResult.specialClause;
        pcCopyText(txt, '중개대상물 확인·설명서[Ⅱ] 소방 칸 기재 문구');
    };

    window.pcAttachToBriefing = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        const r = _pcLastResult;
        const fe = r.fireEval;
        if (!fe) {
            pcCopyText(r.kakaoSummary, '업종 개설·인허가·소방 요약');
            return;
        }
        if (typeof window.choiAttachFireSafetyToBriefing === 'function') {
            window.choiAttachFireSafetyToBriefing({
                bizType: fe.biz ? fe.biz.id : r.biz.fireBizId,
                floorType: r.floor.id,
                floorLabel: r.floor.label,
                areaSqm: r.areaSqm,
                areaPyeong: r.areaPyeong,
                address: r.address || '',
                itemTitle: r.title || '',
                status: fe.status,
                badge: fe.badgeText,
                title: fe.briefingTitle,
                body: fe.briefingBody,
                specialClause: r.specialClause,
                confirmSheetText: fe.confirmSheetText
            });
        } else {
            pcCopyText(fe.briefingBody || r.kakaoSummary, '브리핑용 소방·인허가 확인서 내용');
        }
    };

    window.pcSelectTobaccoDistrict = function (dist) {
        const clean = String(dist || '').trim();
        if (!clean || !DAEGU_DISTRICTS_ORDER.includes(clean)) return;
        _pcSelectedTobaccoDistrict = clean;
        const addrEl = document.getElementById('pc-addr-input');
        if (addrEl) {
            const curAddr = String(addrEl.value || '').trim();
            if (!curAddr || /^대구광역시\s+[가-힣]+(?:구|군)$/.test(curAddr)) {
                addrEl.value = `대구광역시 ${clean}`;
            } else if (detectDaeguDistrict(curAddr) && detectDaeguDistrict(curAddr) !== clean) {
                addrEl.value = curAddr.replace(detectDaeguDistrict(curAddr), clean);
            }
        }
        runPermitCheckEvaluation();
        pcToast(`📍 대구광역시 ${clean} 담배소매인 지정기준 규칙을 적용했습니다.`);
    };

    window.pcCheckLatestLawsNow = async function () {
        const box = document.getElementById('pc-law-live-result');
        const btn = document.getElementById('pc-law-check-btn');
        if (!box) return;
        box.classList.remove('hidden');
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ 실시간 대조 중...';
        }
        box.innerHTML = '<div class="p-2.5 rounded-lg bg-white border border-blue-200 text-xs font-bold text-slate-600">⚖️ 국가법령정보센터(law.go.kr)에서 핵심 법령(소방·건축·국토·담배) · 대구 조례 · 구·군 담배소매인 규칙을 실시간 조회하고 있습니다...</div>';

        const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
        const r = getLiveRules();
        const curAddr = ((document.getElementById('pc-addr-input') || {}).value || '').trim();
        const activeDist = detectDaeguDistrict(curAddr) || _pcSelectedTobaccoDistrict || '수성구';
        const activeTob = getLiveTobaccoRule(activeDist, r);
        const seoguTob = getLiveTobaccoRule('서구', r);

        const targets = [
            { kind: 'law', label: '다중이용업소법 시행령', key: 'multi_use_decree', lawName: '다중이용업소의 안전관리에 관한 특별법 시행령', base: (r.nationalLaws || []).find(x => x.key === 'multi_use_decree') },
            { kind: 'law', label: '소방시설법 시행규칙', key: 'fire_facility_rule', lawName: '소방시설 설치 및 관리에 관한 법률 시행규칙', base: (r.nationalLaws || []).find(x => x.key === 'fire_facility_rule') },
            { kind: 'law', label: '건축법 시행령', key: 'building_decree', lawName: '건축법 시행령', base: (r.nationalLaws || []).find(x => x.key === 'building_decree') },
            { kind: 'law', label: '국토계획법 시행령', key: 'land_plan_decree', lawName: '국토의 계획 및 이용에 관한 법률 시행령', base: (r.nationalLaws || []).find(x => x.key === 'land_plan_decree') },
            { kind: 'law', label: '담배사업법 시행규칙', key: 'tobacco_rule', lawName: '담배사업법 시행규칙', base: (r.nationalLaws || []).find(x => x.key === 'tobacco_rule') },
            { kind: 'ord', label: '대구광역시 건축 조례', query: '대구광역시 건축 조례', regionExact: '대구광역시', base: getLiveOrd('daegu_building', r) },
            { kind: 'ord', label: '대구광역시 도시계획 조례', query: '대구광역시 도시계획 조례', regionExact: '대구광역시', base: getLiveOrd('daegu_urban_plan', r) },
            { kind: 'ord', label: `대구 ${activeDist} 담배소매인 규칙`, query: `대구광역시 ${activeDist} 담배소매인`, regionExact: `대구광역시 ${activeDist}`, isRule: true, base: activeTob },
            ...(activeDist !== '서구' ? [{ kind: 'ord', label: '대구 서구 담배소매인 규칙 (입법예고 감시)', query: '대구광역시 서구 담배소매인', regionExact: '대구광역시 서구', isRule: true, base: seoguTob }] : [])
        ];

        const results = [];
        for (const t of targets) {
            try {
                if (t.kind === 'law') {
                    const res = await fetch('/api/config?action=law-search', {
                        method: 'POST',
                        headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                        body: JSON.stringify({ action: 'law-search', tool: 'get_law_info', args: { law_name: t.lawName } }),
                        cache: 'no-store'
                    });
                    const payload = await res.json().catch(() => ({}));
                    if (!res.ok || !payload.ok || !payload.data) throw new Error(payload.error || `HTTP ${res.status}`);
                    const cur = payload.data['현행_시행본'] || payload.data['현행'] || payload.data;
                    const liveEff = String(cur['시행일자'] || '').replace(/[^0-9]/g, '');
                    const liveProm = String(cur['공포번호'] || '').trim();
                    const baseEff = String((t.base && t.base.effectiveDate) || '');
                    const changed = Boolean(baseEff && liveEff && liveEff !== baseEff);
                    results.push({ label: t.label, ok: true, liveEff, liveProm, changed, baseEff });
                } else {
                    const res = await fetch('/api/config?action=law-search', {
                        method: 'POST',
                        headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                        body: JSON.stringify({ action: 'law-search', tool: 'search_ordinances', args: { query: t.query } }),
                        cache: 'no-store'
                    });
                    const payload = await res.json().catch(() => ({}));
                    if (!res.ok || !payload.ok || !payload.data) throw new Error(payload.error || `HTTP ${res.status}`);
                    const list = payload.data['자치법규'] || payload.data['결과'] || [];
                    const normR = (s) => String(s || '').replace(/\s+/g, '');
                    const matched = (Array.isArray(list) ? list : [])
                        .filter(x => normR(x['지자체']) === normR(t.regionExact) && (t.isRule ? String(x['종류'] || '').includes('규칙') : String(x['종류'] || '').includes('조례')))
                        .sort((a, b) => String(b['시행일자'] || '').localeCompare(String(a['시행일자'] || '')))[0];
                    if (!matched) throw new Error('검색 결과 없음');
                    const liveEff = String(matched['시행일자'] || '').replace(/[^0-9]/g, '');
                    const liveMst = String(matched['자치법규일련번호'] || '').trim();
                    const baseEff = String((t.base && t.base.effectiveDate) || '');
                    const baseMst = String((t.base && t.base.mst) || '');
                    const changed = Boolean((baseEff && liveEff && liveEff !== baseEff) || (baseMst && liveMst && liveMst !== baseMst));
                    results.push({ label: t.label, ok: true, liveEff, liveProm: matched['제개정구분'] || '', changed, baseEff });
                }
            } catch (err) {
                results.push({ label: t.label, ok: false, error: (err && err.message) || '조회 지연', changed: false, baseEff: String((t.base && t.base.effectiveDate) || '') });
            }
        }

        if (btn) {
            btn.disabled = false;
            btn.textContent = '⚖️ 지금 실시간 개정 확인';
        }

        const changedCnt = results.filter(x => x.changed).length;
        const okCnt = results.filter(x => x.ok).length;
        const boxTone = changedCnt > 0 ? 'bg-amber-50 border-amber-300' : (okCnt === 0 ? 'bg-slate-50 border-slate-300' : 'bg-emerald-50 border-emerald-200');
        const headline = changedCnt > 0
            ? `🚨 ${changedCnt}건의 법령·조례·담배규칙 개정이 감지되었습니다! 우측 [🔄 전체 28종 자동업데이트 실행] 버튼을 눌러 즉시 반영하세요.`
            : (okCnt === 0
                ? 'ℹ️ 실시간 법령 서버 응답이 지연되었습니다 (내장 28종 기준선으로 정상 판정 가능)'
                : `✅ 국가법령정보센터 실시간 대조 완료 — 소방·건축·국토 법령·대구 조례·담배규칙 모두 최신 기준과 일치합니다!`);

        box.innerHTML = `
            <div class="rounded-xl border ${boxTone} p-3 space-y-2 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-black text-slate-900">${pcEsc(headline)}</span>
                    <button type="button" onclick="document.getElementById('pc-law-live-result').classList.add('hidden')" class="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer">닫기 ✕</button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${results.map(item => {
                        const badge = !item.ok
                            ? '<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">지연</span>'
                            : (item.changed
                                ? '<span class="px-1.5 py-0.5 rounded bg-rose-600 text-white font-black">개정감지</span>'
                                : '<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">최신일치</span>');
                        const info = !item.ok
                            ? `기준 ${pcFmtYmd(item.baseEff)}`
                            : `시행 ${pcFmtYmd(item.liveEff)}${item.liveProm ? ` (${item.liveProm})` : ''}`;
                        return `
                            <div class="flex flex-wrap items-center justify-between gap-1 bg-white/95 rounded-lg border border-slate-200 px-2.5 py-1.5">
                                <span class="font-extrabold text-slate-800 truncate">${pcEsc(item.label)}</span>
                                <span class="inline-flex items-center gap-1.5 text-[11px] text-slate-600 shrink-0">${pcEsc(info)} ${badge}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    };

    window.pcTriggerLawAutoUpdate = async function () {
        const btn = document.getElementById('pc-law-sync-btn');
        const box = document.getElementById('pc-law-live-result');
        const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
        if (btn) {
            btn.disabled = true;
            btn.textContent = '⏳ 자동업데이트 요청 중...';
        }
        try {
            const res = await fetch('/api/config?action=cron-dispatch&wf=fire-law-watch.yml', {
                method: 'POST',
                headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                body: JSON.stringify({ action: 'cron-dispatch', wf: 'fire-law-watch.yml' }),
                cache: 'no-store'
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.ok) {
                pcToast('🔄 전체 28종(국가법령 14 · 대구 조례 5 · 9개 구·군 담배규칙) 자동업데이트 봇이 실행되었습니다! (약 1~2분 후 자동 반영)');
                if (box) {
                    box.classList.remove('hidden');
                    box.innerHTML = `<div class="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-xs font-bold text-emerald-950 flex flex-wrap items-center justify-between gap-2">
                        <span>✅ <b>GitHub 자동업데이트 봇(fire-law-watch.yml) 실행 완료!</b> 약 1~2분 내 국가법령정보센터 28종을 전수 대조해 <code>data/permit-law-rules.json</code>에 자동 커밋·배포합니다. (개정 감지 시 대표님 이메일 알림 발송)</span>
                        <button type="button" onclick="document.getElementById('pc-law-live-result').classList.add('hidden')" class="text-[11px] text-slate-500 cursor-pointer">닫기 ✕</button>
                    </div>`;
                }
            } else {
                throw new Error(data.error || `HTTP ${res.status}`);
            }
        } catch (err) {
            pcToast(`⚠️ 자동업데이트 실행 요청 실패: ${(err && err.message) || '관리자 로그인 상태를 확인해 주세요.'}`);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.textContent = '🔄 전체 28종 자동업데이트 실행';
            }
        }
    };

    window.pcPrintReport = function () {
        if (!runPermitCheckEvaluation() || !_pcLastResult) return;
        const r = _pcLastResult;
        const fe = r.includeFireInOutputs ? r.fireEval : null;
        const today = new Date().toISOString().slice(0, 10);
        const w = window.open('', '_blank', 'width=860,height=980');
        if (!w) {
            pcToast('⚠️ 팝업 차단을 해제한 뒤 다시 인쇄를 눌러 주세요.');
            return;
        }
        const statusColor = r.overallLevel === 'danger' ? '#dc2626' : (r.overallLevel === 'warn' ? '#d97706' : '#047857');
        let secNo = 2;
        const extraPrintSection = Array.isArray(r.additionalChecks) && r.additionalChecks.length > 0 ? `
  <h2>${secNo++}. 중개사 추가 현장 · 관청 필수 확인사항 (${r.additionalChecks.length}건)</h2>
  <table>
    <thead><tr><th>분류 · 중요도</th><th>추가 확인 내용 및 법정 사유</th><th style="width:26%;">확인처 · 방법</th></tr></thead>
    <tbody>
      ${r.additionalChecks.map(x => `<tr><th>${pcEsc(x.category)}<br/><span class="${x.priority === 'critical' ? 'lvl-danger' : (x.priority === 'warn' ? 'lvl-warn' : 'lvl-ok')}">${x.priority === 'critical' ? '필수 확인' : (x.priority === 'warn' ? '사전 확인' : '현장 확인')}</span></th><td><b>${pcEsc(x.title)}</b><br/>${pcEsc(x.why)}</td><td>${pcEsc(x.howToVerify)}</td></tr>`).join('')}
    </tbody>
  </table>` : '';
        const daeguPrintSection = Array.isArray(r.daeguOrdinanceNotes) && r.daeguOrdinanceNotes.length > 0 ? `
  <h2>${secNo++}. 대구광역시 · 대구교육청 · 구·군 적용 조례·규칙 핵심 기준</h2>
  <ul>${r.daeguOrdinanceNotes.map(x => `<li>${pcEsc(x)}</li>`).join('')}</ul>` : '';
        const firePrintSection = fe ? `
  <h2>${secNo++}. 소방 · 다중이용업 완비증명 정밀 확인 (${pcEsc(fe.badgeText)})</h2>
  ${r.fireLedgerDiag && Array.isArray(r.fireLedgerDiag.summaryLines) && r.fireLedgerDiag.summaryLines.length > 0 ? `<div class="box" style="margin-bottom:8px;">${pcEsc(r.fireLedgerDiag.summaryLines.join('\n'))}</div>` : ''}
  ${Array.isArray(fe.preOpenDocs) && fe.preOpenDocs.length > 0 ? `<table>
    <thead><tr><th>영업 전 필수 소방 서류·설비</th><th style="width:22%;">이행 시기</th><th>법정 확인 내용</th></tr></thead>
    <tbody>${fe.preOpenDocs.map(d => `<tr><th>${pcEsc(d.name)}</th><td>${pcEsc(d.when)}</td><td>${pcEsc(d.detail)}</td></tr>`).join('')}</tbody>
  </table>` : ''}
  ${Array.isArray(fe.deadlines) && fe.deadlines.length > 0 ? `<table>
    <thead><tr><th>법정 기한 · 주기</th><th style="width:26%;">의무 항목</th><th>세부 기준</th></tr></thead>
    <tbody>${fe.deadlines.map(d => `<tr><th>${pcEsc(d.cycle)}</th><td>${pcEsc(d.title)}</td><td>${pcEsc(d.desc)}</td></tr>`).join('')}</tbody>
  </table>` : ''}
  ${fe.confirmSheetText ? `<div class="box" style="margin-bottom:8px;">${pcEsc(fe.confirmSheetText)}</div>` : ''}
` : '';
        const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>업종 개설·인허가·소방 통합 팩트체크 보고서 - 최가네부동산</title>
<style>
  @page { size: A4; margin: 13mm; }
  body { font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif; color: #0f172a; margin: 0; padding: 18px; line-height: 1.5; font-size: 12px; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #0B2545; padding-bottom: 8px; margin-bottom: 12px; }
  .brand { font-size: 16px; font-weight: 900; color: #0B2545; }
  .sub { font-size: 11px; color: #475569; margin-top: 2px; }
  .date { font-size: 11px; color: #475569; text-align: right; }
  .verdict { border: 2px solid ${statusColor}; border-radius: 10px; padding: 10px 14px; background: #f8fafc; margin-bottom: 12px; }
  .badge { display: inline-block; background: ${statusColor}; color: #fff; font-weight: 800; font-size: 11.5px; padding: 3px 10px; border-radius: 999px; margin-bottom: 5px; }
  .vh { font-size: 14.5px; font-weight: 900; margin: 0 0 5px; }
  .meta { font-size: 11.5px; color: #334155; font-weight: 700; }
  h2 { font-size: 13px; font-weight: 900; color: #0B2545; border-left: 4px solid #003891; padding-left: 8px; margin: 12px 0 6px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 11.5px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 800; color: #0B2545; width: 23%; }
  .lvl-danger { color: #b91c1c; font-weight: 900; }
  .lvl-warn { color: #b45309; font-weight: 900; }
  .lvl-ok { color: #047857; font-weight: 900; }
  ul { margin: 4px 0 0 18px; padding: 0; }
  li { margin-bottom: 3px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 9px; background: #f8fafc; white-space: pre-wrap; font-size: 11.5px; }
  .foot { margin-top: 14px; border-top: 1px solid #cbd5e1; padding-top: 7px; font-size: 10.5px; color: #475569; }
  @media print { body { padding: 0; } .noprint { display: none; } }
</style></head><body>
  <div class="noprint" style="text-align:right;margin-bottom:8px;">
    <button onclick="window.print()" style="background:#0B2545;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:800;cursor:pointer;">🖨️ A4 인쇄 / PDF 저장</button>
  </div>
  <div class="head">
    <div>
      <div class="brand">업종 개설 · 인허가 · 소방 통합 사전 팩트체크 보고서</div>
      <div class="sub">최가네부동산공인중개사사무소 | 상가 · 사무실 · 병의원 · 학원 · 사옥 전문</div>
    </div>
    <div class="date">작성일: ${pcEsc(today)}<br/>choi114.com</div>
  </div>
  <div class="verdict">
    <span class="badge">${pcEsc(r.overallBadge)}</span>
    <div class="vh">${r.customBizInput ? `[${pcEsc(r.customBizInput)}] ` : ''}${pcEsc(r.biz.label)} — ${pcEsc(r.biz.permitType)}</div>
    <div class="meta">
      ${r.address || r.title ? `대상 물건: ${pcEsc([r.address, r.title].filter(Boolean).join(' · '))} | ` : ''}
      층수: ${pcEsc(r.floor.label)} | 면적: ${pcEsc(pcNum(r.areaSqm, 1))}㎡(약 ${pcEsc(pcNum(r.areaPyeong, 1))}평)${r.existingSameUseSqm > 0 ? ` | 동종 합산: ${pcEsc(pcNum(r.combinedSameUseSqm, 1))}㎡` : ''}${r.bldgDateLabel ? ` | ${pcEsc(r.bldgDateLabel)}` : ''} | 관할: ${pcEsc(r.biz.authority)}
    </div>
  </div>
  <h2>1. 법정 개설 · 인허가 · 소방 교차 검증 결과</h2>
  <table>
    <thead><tr><th>검증 항목</th><th style="width:18%;">판정</th><th>법정 검토 내용</th></tr></thead>
    <tbody>
      ${r.checks.map(c => `<tr><th>${pcEsc(c.axis)}</th><td class="lvl-${pcEsc(c.level)}">${pcEsc(c.badge)}</td><td><b>${pcEsc(c.title)}</b><br/>${pcEsc(c.detail)}</td></tr>`).join('')}
    </tbody>
  </table>
  ${extraPrintSection}
  ${daeguPrintSection}
  ${firePrintSection}
  <h2>${secNo++}. 업종별 개설 · 등록 필수 확인 체크리스트</h2>
  <ul>${r.biz.keyChecklist.map(x => `<li>${pcEsc(x)}</li>`).join('')}</ul>
  <h2>${secNo++}. 중개사고 예방 맞춤 계약 특약 문구</h2>
  <div class="box">${pcEsc(r.specialClause)}</div>
  <div class="foot">
    <b>※ 유의사항:</b> 본 보고서는 국가법령정보센터 현행 법령(건축·국토계획·장애인편의·소방·다중이용업·담배사업법) 및 대구광역시·대구교육청·9개 구·군 자치법규 원문 기반 중개 사전 검토 자료이며, 지구단위계획·건물 관리규약·현장 구조에 따라 결과가 달라질 수 있으므로 최종 인허가·완비증명 가능 여부는 반드시 계약·착공 전 관할 관청(구청·교육청·보건소·소방서)에서 최종 확인하시기 바랍니다.<br/>
    <b>최가네부동산공인중개사사무소</b> | 대표 최이명 | 등록번호 제27260-2024-00085호 (매수신청대리인 12-25-21) | 대구광역시 수성구 수성동1가 72-3번지 | 010-3548-4000 / 053-746-7114
  </div>
</body></html>`;
        w.document.open(); w.document.write(html); w.document.close();
    };

    function openPermitCheckerWithItem(item, parsedLedger) {
        const cachedLedger = parsedLedger ||
            (item && item.itemId && window._briefingLedgerCache && typeof window._briefingLedgerCache.get === 'function'
                ? window._briefingLedgerCache.get(item.itemId)
                : null);
        _pcPendingPrefill = { item: item || null, parsedLedger: cachedLedger || null };
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('permit');
        if (document.getElementById('pc-biz-select') && _pcPendingPrefill) {
            const pend = _pcPendingPrefill;
            _pcPendingPrefill = null;
            applyPrefillItemToPermitForm(pend.item, pend.parsedLedger);
        }
    }

    function openPermitCheckerWithDocs(docs) {
        if (docs && typeof docs === 'object') {
            _pcDocsState.buildingLedger = docs.buildingLedger || null;
            _pcDocsState.jeonyuLedger = docs.jeonyuLedger || null;
            _pcDocsState.landUsePlan = docs.landUsePlan || null;
            _pcDocsState.landLedger = docs.landLedger || null;
            _pcDocsState.fileNames = Array.isArray(docs.fileNames) ? docs.fileNames.slice() : [];
            _pcDocsState.selectedChoiceId = '';
            rebuildDocFloorChoices();
        }
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('permit');
        if (document.getElementById('pc-biz-select')) {
            applyChoiceToPermitForm(_pcDocsState.selectedChoiceId);
        }
    }

    // 전역 API 노출
    window.PERMIT_BIZ_CATALOG = PERMIT_BIZ_CATALOG;
    window.detectDaeguDistrict = detectDaeguDistrict;
    window.getPermitLiveRules = getLiveRules;
    window.matchPermitBizByKeyword = matchBizByKeyword;
    window.evaluateBusinessPermitCompliance = evaluateBusinessPermitCompliance;
    window.mountBusinessPermitCheckerTool = mountBusinessPermitCheckerTool;
    window.runPermitCheckEvaluation = runPermitCheckEvaluation;
    window.openPermitCheckerWithItem = openPermitCheckerWithItem;
    window.openPermitCheckerWithDocs = openPermitCheckerWithDocs;
})();
