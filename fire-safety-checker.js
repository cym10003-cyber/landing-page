// =========================================================================
// 🔥 최가네부동산 소방 · 다중이용업 판정 & 중개대상물 확인·설명서 · 브리핑 연동 엔진
//    100% 클라이언트 0원 즉시 작동 (API 키·외부 과금 없음)
//    근거 법령 (국가법령정보센터 2026.12.11 실시간 검증 기준):
//      - 「다중이용업소의 안전관리에 관한 특별법」 (시행 2024.01.04) · 시행령/시행규칙 (시행 2026.07.01)
//      - 「소방시설 설치 및 관리에 관한 법률」 시행령 (시행 2026.10.02) · 시행규칙 (시행 2026.12.04 / 2027.03.05 제23조 시행예정 반영)
//      - 「공인중개사법 시행규칙」 별지 제20호의2서식 중개대상물 확인·설명서[Ⅱ] (비주거용)
// =========================================================================
(function () {
    'use strict';

    const PY_TO_SQM = 3.305785;

    // 국가법령정보센터(law.go.kr) 5대 핵심 소방 법령 기준선 (data/fire-law-snapshot.json과 동기화)
    const FIRE_LAW_BASELINE = [
        { key: 'multi_use_act', lawName: '다중이용업소의 안전관리에 관한 특별법', effectiveDate: '20240104', promulgationNo: '19157', mst: '247231', upcoming: [] },
        { key: 'multi_use_decree', lawName: '다중이용업소의 안전관리에 관한 특별법 시행령', effectiveDate: '20260701', promulgationNo: '36432', mst: '287233', upcoming: [] },
        { key: 'multi_use_rule', lawName: '다중이용업소의 안전관리에 관한 특별법 시행규칙', effectiveDate: '20260701', promulgationNo: '00628', mst: '287773', upcoming: [] },
        { key: 'fire_facility_decree', lawName: '소방시설 설치 및 관리에 관한 법률 시행령', effectiveDate: '20261002', promulgationNo: '36728', mst: '290451', upcoming: [{ effectiveDate: '20270101', promulgationNo: '35151', brokerImpact: false, note: '제41조 시험과목 면제 삭제(중개 실무 변동 없음)' }] },
        { key: 'fire_facility_rule', lawName: '소방시설 설치 및 관리에 관한 법률 시행규칙', effectiveDate: '20261204', promulgationNo: '00656', mst: '292557', upcoming: [{ effectiveDate: '20270305', promulgationNo: '00656', brokerImpact: true, note: '제23조 제2항 제3호 신설: 자체점검 결과보고 시 자체점검 계약서 첨부 의무' }] }
    ];

    function fsEsc(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function fsNum(val, dec = 1) {
        const n = Number(val) || 0;
        if (!n) return '0';
        const f = Math.pow(10, dec);
        return (Math.round(n * f) / f).toLocaleString('ko-KR', { maximumFractionDigits: dec });
    }

    function fsFmtYmd(raw) {
        const s = String(raw || '').replace(/[^0-9]/g, '');
        if (s.length === 8) return `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;
        return String(raw || '-');
    }

    // 25개 실무 업종 정의 (국가법령정보센터 2026.12.11 원문 대조 완료)
    const FIRE_BIZ_CATALOG = [
        // 1. 교육 · 의료 · 사무 (최가네부동산 주력)
        { id: 'academy', group: '교육 · 의료 · 사무', label: '학원 · 교습소', rule: 'academy', law: '다중이용업소법 시행령 제2조 제3호' },
        { id: 'study_cafe', group: '교육 · 의료 · 사무', label: '독서실 · 스터디카페', rule: 'study_cafe', law: '다중이용업소법 시행령 제2조 제1·3호' },
        { id: 'clinic_outpatient', group: '교육 · 의료 · 사무', label: '병의원 · 치과 · 한의원 (외래 전용)', rule: 'clinic_outpatient', law: '소방시설법 시행령 제30조 제1호 (방염 의무)' },
        { id: 'clinic_inpatient', group: '교육 · 의료 · 사무', label: '병의원 · 요양병원 (입원실 · 인공신장실 있음)', rule: 'clinic_inpatient', law: '소방시설법 시행령 별표 4 (스프링클러·속보설비 의무)' },
        { id: 'office', group: '교육 · 의료 · 사무', label: '일반 사무실 · 법인 오피스', rule: 'general', law: '소방시설 설치 및 관리에 관한 법률' },

        // 2. 음식점 · 카페 · 판매 · 생활
        { id: 'restaurant_general', group: '음식점 · 카페 · 판매 · 생활', label: '일반음식점 · 식당 · 공유주방', rule: 'food', law: '다중이용업소법 시행령 제2조 제1호 가목·제1호의2' },
        { id: 'restaurant_cafe', group: '음식점 · 카페 · 판매 · 생활', label: '휴게음식점 · 카페', rule: 'food', law: '다중이용업소법 시행령 제2조 제1호 가목' },
        { id: 'bakery', group: '음식점 · 카페 · 판매 · 생활', label: '제과점 · 베이커리', rule: 'food', law: '다중이용업소법 시행령 제2조 제1호 가목' },
        { id: 'retail', group: '음식점 · 카페 · 판매 · 생활', label: '소매점 · 판매매장 · 약국', rule: 'general', law: '소방시설 설치 및 관리에 관한 법률' },
        { id: 'beauty', group: '음식점 · 카페 · 판매 · 생활', label: '미용실 · 뷰티샵 · 피부관리', rule: 'general', law: '소방시설 설치 및 관리에 관한 법률' },
        { id: 'fitness', group: '음식점 · 카페 · 판매 · 생활', label: '헬스장 · 체력단련장 · 필라테스 · 요가', rule: 'fitness', law: '소방시설법 시행령 제30조 제1호 (체력단련장 방염)' },

        // 3. 다중이용업 중점 업종 (층·면적 무관 또는 별도 면적 기준)
        { id: 'bar_karaoke', group: '다중이용업 중점 업종', label: '단란주점 · 유흥주점', rule: 'always_multi', law: '다중이용업소법 시행령 제2조 제1호 나목' },
        { id: 'singing_room', group: '다중이용업 중점 업종', label: '노래연습장', rule: 'always_multi', law: '다중이용업소법 시행령 제2조 제6호' },
        { id: 'screen_golf', group: '다중이용업 중점 업종', label: '스크린골프 · 가상체험 체육시설 (구획실)', rule: 'screen_golf', law: '다중이용업소법 시행령 제2조 제7호의4' },
        { id: 'pc_room', group: '다중이용업 중점 업종', label: 'PC방 · 게임제공업', rule: 'pc_room', law: '다중이용업소법 시행령 제2조 제5호' },
        { id: 'kids_cafe', group: '다중이용업 중점 업종', label: '키즈카페 (실내 어린이놀이시설)', rule: 'always_multi', law: '다중이용업소법 시행규칙 제2조 제5호' },
        { id: 'escape_room', group: '다중이용업 중점 업종', label: '방탈출카페', rule: 'always_multi', law: '다중이용업소법 시행규칙 제2조 제4호' },
        { id: 'comic_cafe', group: '다중이용업 중점 업종', label: '만화카페 (50㎡ 이상)', rule: 'comic_cafe', law: '다중이용업소법 시행규칙 제2조 제6호' },
        { id: 'gosiwon', group: '다중이용업 중점 업종', label: '고시원 · 다중생활시설', rule: 'gosiwon', law: '다중이용업소법 시행령 제2조 제7호의2' },
        { id: 'postpartum', group: '다중이용업 중점 업종', label: '산후조리원', rule: 'postpartum', law: '다중이용업소법 시행령 제2조 제7호' },
        { id: 'bathhouse', group: '다중이용업 중점 업종', label: '목욕장 · 찜질방', rule: 'bathhouse', law: '다중이용업소법 시행령 제2조 제4호' },
        { id: 'massage', group: '다중이용업 중점 업종', label: '안마시술소', rule: 'always_multi', law: '다중이용업소법 시행령 제2조 제7호의5' },
        { id: 'cinema', group: '다중이용업 중점 업종', label: '영화상영관 · 비디오물감상실', rule: 'always_multi', law: '다중이용업소법 시행령 제2조 제2호' },
        { id: 'sleep_colatec', group: '다중이용업 중점 업종', label: '수면방 · 전화방 · 콜라텍', rule: 'always_multi', law: '다중이용업소법 시행규칙 제2조 제1~3호' },
        { id: 'factory_warehouse', group: '기타 · 산업시설', label: '공장 · 창고 · 작업장', rule: 'industrial', law: '소방시설 설치 및 관리에 관한 법률' }
    ];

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

    function getBizDef(bizId) {
        return FIRE_BIZ_CATALOG.find(b => b.id === bizId) || FIRE_BIZ_CATALOG[0];
    }

    function getFloorDef(floorId) {
        return FLOOR_OPTIONS.find(f => f.id === floorId) || FLOOR_OPTIONS[3];
    }

    /**
     * 매물 객체(posts.json 또는 briefing item)에서 층수 ID · 면적(㎡) · 추정 업종을 자동 추론
     */
    function inferFireInputsFromItem(item) {
        const it = item || {};
        const bs = (it.buildingSpec && typeof it.buildingSpec === 'object') ? it.buildingSpec : {};
        const content = String(it.content || '');
        const title = String(it.title || '');
        const usageRaw = String(
            bs.mainUseStructure ||
            it.buildingUse ||
            ((content.match(/(?:건축물\s*용도|중개대상물\s*종류)\s*[:：]\s*([^\n]+)/) || [])[1] || '')
        ).trim();
        const floorRaw = String(
            it.currentFloor ||
            ((content.match(/해당\s*층수?\s*[:：]\s*([^\n]+)/) || [])[1] || '') ||
            ((content.match(/(?:^|[\s✅•])층수\s*[:：]\s*([^\n]+)/) || [])[1] || '') ||
            it.floor || ''
        ).trim();
        const areaRaw = String(
            bs.exclusiveArea ||
            it.area ||
            ((content.match(/전용\s*면적\s*[:：]\s*([^\n]+)/) || [])[1] || '') ||
            ((content.match(/(?:^|[\s✅•])면적\s*[:：]\s*([^\n]+)/) || [])[1] || '') ||
            ((content.match(/연면적\s*[:：]\s*([^\n]+)/) || [])[1] || '') ||
            ((content.match(/공급\s*면적\s*[:：]\s*([^\n]+)/) || [])[1] || '')
        ).trim();
        const address = String(
            it.address ||
            ((content.match(/(?:위치|소재지)\s*[:：]\s*([^\n]+)/) || [])[1] || '')
        ).trim();

        // 1) 면적(㎡) 파싱
        let sqm = 0;
        let pyeong = 0;
        if (typeof window.parseAreaSqmAndPyeong === 'function') {
            const parsed = window.parseAreaSqmAndPyeong(areaRaw);
            sqm = parsed.sqm || 0;
            pyeong = parsed.pyeong || 0;
        } else {
            const mSqm = areaRaw.replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
            const mPy = areaRaw.replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
            if (mSqm) sqm = parseFloat(mSqm[1]);
            if (mPy) pyeong = parseFloat(mPy[1]);
            if (sqm > 0 && !pyeong) pyeong = Math.round((sqm / PY_TO_SQM) * 100) / 100;
            if (pyeong > 0 && !sqm) sqm = Math.round((pyeong * PY_TO_SQM) * 10) / 10;
        }
        if (!sqm && bs.grossFloorArea) {
            const mG = String(bs.grossFloorArea).replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
            if (mG) sqm = parseFloat(mG[1]);
        }
        if (!sqm) sqm = 165; // 기본 50평

        // 2) 층수 판별 (floorRaw 우선, 비어있거나 미매칭 시 title 보조 탐색)
        let floorType = '4_10f';
        const floorAndTitle = `${floorRaw} ${title}`;
        if (/통건물|통임대|전\s*층|단독\s*건물/.test(floorAndTitle)) {
            floorType = 'whole';
        } else if (/복층|(?:지상\s*)?1\s*층?\s*[~～-]\s*(?:지상\s*)?[23]\s*층/.test(floorAndTitle)) {
            floorType = 'duplex';
        } else if ((/(?:지하|B)\s*\d+/i.test(floorRaw) && !/지상/.test(floorRaw)) || (!floorRaw && /(?:지하|B)\s*\d+\s*층?/i.test(title) && !/지상/.test(title))) {
            floorType = 'basement';
        } else {
            const mF = floorRaw.match(/(?:지상\s*)?(\d+)\s*층/) || (!floorRaw ? title.match(/(?:지상\s*)?(\d+)\s*층/) : null);
            if (mF) {
                const n = parseInt(mF[1], 10);
                if (n === 1) floorType = '1f_direct';
                else if (n === 2) floorType = '2f';
                else if (n === 3) floorType = '3f';
                else if (n >= 11) floorType = '11f_plus';
                else floorType = '4_10f';
            }
        }

        // 3) 건축물용도 우선 업종 추정 (100% 대장 용도 우선!)
        const combined = `${usageRaw} ${title}`;
        let bizType = 'office';
        if (/교육연구|학원|교습소/.test(usageRaw)) bizType = 'academy';
        else if (/독서실|스터디/.test(combined)) bizType = 'study_cafe';
        else if (/입원실|인공신장실|투석|요양병원/.test(combined)) bizType = 'clinic_inpatient';
        else if (/(?:^|[^가-힣])(?:의원|의료시설|한의원|치과)/.test(usageRaw)) bizType = 'clinic_outpatient';
        else if (/산후조리원/.test(combined)) bizType = 'postpartum';
        else if (/고시원|다중생활/.test(combined)) bizType = 'gosiwon';
        else if (/노래연습장|노래방/.test(combined)) bizType = 'singing_room';
        else if (/스크린골프/.test(combined)) bizType = 'screen_golf';
        else if (/키즈카페/.test(combined)) bizType = 'kids_cafe';
        else if (/방탈출/.test(combined)) bizType = 'escape_room';
        else if (/만화카페/.test(combined)) bizType = 'comic_cafe';
        else if (/PC방|피시방/.test(combined)) bizType = 'pc_room';
        else if (/단란주점|유흥주점/.test(combined)) bizType = 'bar_karaoke';
        else if (/일반음식점|대중음식점|공유주방/.test(usageRaw)) bizType = 'restaurant_general';
        else if (/휴게음식점/.test(usageRaw)) bizType = 'restaurant_cafe';
        else if (/제과점|베이커리/.test(combined)) bizType = 'bakery';
        else if (/공장|창고/.test(usageRaw)) bizType = 'factory_warehouse';
        else if (/업무시설|\(사무소\)|\(사무실\)/.test(usageRaw)) bizType = 'office';
        else if (/소매점|판매시설/.test(usageRaw)) bizType = 'retail';
        else if (/학원|교습소/.test(title)) bizType = 'academy';
        else if (/병의원|한의원|치과|클리닉/.test(title.replace(/(?:효성|경북대|영대|동산|파티마)병원(?:역|인근)?/g, ''))) bizType = 'clinic_outpatient';
        else if (/음식점|식당|공유주방/.test(title)) bizType = 'restaurant_general';
        else if (/카페|커피/.test(title)) bizType = 'restaurant_cafe';
        else if (/미용실|뷰티|피부/.test(title)) bizType = 'beauty';
        else if (/체력단련|필라테스|헬스|피트니스/.test(title)) bizType = 'fitness';
        else if (floorType === '1f_direct') bizType = 'retail';

        return {
            bizType,
            floorType,
            areaSqm: Math.round(sqm * 10) / 10,
            areaPyeong: pyeong || Math.round((sqm / PY_TO_SQM) * 100) / 100,
            address,
            title,
            usageRaw,
            floorRaw
        };
    }

    // =========================================================================
    // 🏢 건축물대장 PDF 기반 건물 전체 소방·다중이용업·피난 팩트 진단 엔진
    //    (국가법령정보센터 원문 100% 대조 — 환각 금지 / 미확인 항목은 명시적 현장확인 표기)
    // =========================================================================
    function parseLedgerYmdDate(raw) {
        const s = String(raw || '').trim();
        if (!s) return null;
        const m = s.match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
        if (m) {
            const y = parseInt(m[1], 10);
            const mo = parseInt(m[2], 10);
            const d = parseInt(m[3], 10);
            if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
                return {
                    year: y,
                    month: mo,
                    day: d,
                    ymdNum: y * 10000 + mo * 100 + d,
                    iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
                    formatted: `${y}.${String(mo).padStart(2, '0')}.${String(d).padStart(2, '0')}`
                };
            }
        }
        const digits = s.replace(/[^0-9]/g, '');
        if (digits.length === 8) {
            const y = parseInt(digits.slice(0, 4), 10);
            const mo = parseInt(digits.slice(4, 6), 10);
            const d = parseInt(digits.slice(6, 8), 10);
            if (y >= 1900 && y <= 2100 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
                return {
                    year: y,
                    month: mo,
                    day: d,
                    ymdNum: y * 10000 + mo * 100 + d,
                    iso: `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
                    formatted: `${y}.${String(mo).padStart(2, '0')}.${String(d).padStart(2, '0')}`
                };
            }
        }
        return null;
    }

    function parseLedgerFloorMeta(floorStr) {
        const s = String(floorStr || '').replace(/\s+/g, '').trim();
        if (!s) return { kind: 'unknown', num: 0, floorType: '4_10f', label: '' };
        if (/옥탑/.test(s)) return { kind: 'rooftop', num: 0, floorType: '4_10f', label: floorStr };
        const mb = s.match(/^(?:지하|지|B)(\d+)층?$/i);
        if (mb) {
            const n = parseInt(mb[1], 10);
            return { kind: 'basement', num: n, floorType: 'basement', label: `지하 ${n}층` };
        }
        const mg = s.match(/^(?:지상)?(\d+)층?$/);
        if (mg) {
            const n = parseInt(mg[1], 10);
            const ft = n === 1 ? '1f_direct' : (n === 2 ? '2f' : (n === 3 ? '3f' : (n >= 11 ? '11f_plus' : '4_10f')));
            return { kind: 'ground', num: n, floorType: ft, label: `지상 ${n}층` };
        }
        if (/전층|통건물/.test(s)) return { kind: 'whole', num: 0, floorType: 'whole', label: '전층 (통건물)' };
        return { kind: 'unknown', num: 0, floorType: '4_10f', label: floorStr };
    }

    function inferBizTypeFromLedgerUse(useStr, floorType) {
        const u = String(useStr || '').trim();
        if (!u) return floorType === '1f_direct' ? 'retail' : 'office';
        if (/교육연구|학원|교습소|직업훈련/.test(u)) return 'academy';
        if (/독서실|스터디/.test(u)) return 'study_cafe';
        if (/종합병원|요양병원|치과병원|한방병원|정신병원|정신의료|(?:^|[^가-힣])병원(?:$|[^가-힣])|입원실|인공신장실/.test(u)) return 'clinic_inpatient';
        if (/(?:^|[^가-힣])(?:의원|치과의원|한의원|의료시설)/.test(u)) return 'clinic_outpatient';
        if (/산후조리원|조산원/.test(u)) return 'postpartum';
        if (/고시원|다중생활/.test(u)) return 'gosiwon';
        if (/단란주점|유흥주점/.test(u)) return 'bar_karaoke';
        if (/노래연습장|노래방/.test(u)) return 'singing_room';
        if (/스크린골프|가상체험/.test(u)) return 'screen_golf';
        if (/인터넷컴퓨터|PC방|피시방|게임제공/.test(u)) return 'pc_room';
        if (/키즈카페|어린이놀이/.test(u)) return 'kids_cafe';
        if (/방탈출/.test(u)) return 'escape_room';
        if (/만화카페/.test(u)) return 'comic_cafe';
        if (/목욕장|찜질방/.test(u)) return 'bathhouse';
        if (/안마시술소/.test(u)) return 'massage';
        if (/영화상영관|비디오물/.test(u)) return 'cinema';
        if (/수면방|전화방|콜라텍/.test(u)) return 'sleep_colatec';
        if (/일반음식점|대중음식점|공유주방|음식점/.test(u)) return 'restaurant_general';
        if (/휴게음식점|카페|다방/.test(u)) return 'restaurant_cafe';
        if (/제과점|베이커리/.test(u)) return 'bakery';
        if (/체력단련|헬스|필라테스|요가|운동시설/.test(u)) return 'fitness';
        if (/미용|이용원|피부관리/.test(u)) return 'beauty';
        if (/공장|창고|제조업소/.test(u)) return 'factory_warehouse';
        if (/업무시설|사무소|사무실|오피스/.test(u)) return 'office';
        if (/소매점|판매시설|약국|슈퍼/.test(u)) return 'retail';
        return floorType === '1f_direct' ? 'retail' : 'office';
    }

    function normalizeLedgerAddressKey(addr) {
        const s = String(addr || '').replace(/\s+/g, '');
        const m = s.match(/([가-힣]+(?:동\d*가|동|읍|면|리)\d+(?:-\d+)?)/);
        return m ? m[1] : s.slice(0, 24);
    }

    /**
     * 건축물대장 파싱 결과(일반/표제부/총괄표제부 + 선택적 전유부)를 국가법령정보센터 원문 기준으로 진단
     */
    function analyzeBuildingLedgerFireSafety(buildingLedger, jeonyuLedger) {
        const bldg = buildingLedger && buildingLedger.ok && !buildingLedger.isLandUsePlan && !buildingLedger.isLandLedger ? buildingLedger : null;
        const unit = jeonyuLedger && jeonyuLedger.ok && !jeonyuLedger.isLandUsePlan && !jeonyuLedger.isLandLedger ? jeonyuLedger : null;
        const primary = bldg || unit;
        if (!primary) return null;

        const isChonggwalOnly = Boolean(bldg && bldg.isChonggwal && !unit);
        const isJeonyuOnly = Boolean(!bldg && unit && unit.isJeonyu);
        const hasMergedPair = Boolean(bldg && !bldg.isChonggwal && unit && unit.isJeonyu);

        const docKinds = [];
        if (bldg && bldg.docKind) docKinds.push(bldg.docKind);
        if (unit && unit.docKind) docKinds.push(unit.docKind);

        const address = (bldg && bldg.address) || (unit && unit.address) || '';
        const roadAddress = (bldg && bldg.roadAddress) || (unit && unit.roadAddress) || '';
        const buildingName = (bldg && bldg.buildingName) || (unit && unit.buildingName) || '';
        const hoName = (unit && unit.hoName) || '';
        const bs = (bldg && bldg.buildingSpec) || (unit && unit.buildingSpec) || {};

        // 위반건축물 (표제부·전유부 어느 쪽이든 감지 시 반영 — 「건축법」 제79조 제2·4항)
        const isViolationBuilding = Boolean((bldg && bldg.isViolationBuilding) || (unit && unit.isViolationBuilding));
        const violationHistoryCleared = !isViolationBuilding && Boolean((bldg && bldg.violationHistoryCleared) || (unit && unit.violationHistoryCleared));
        const violationNote = (bldg && bldg.violationNote) || (unit && unit.violationNote) || '';

        // 숫자 제원
        const groundFloors = Number((bldg && bldg.groundFloors) || 0);
        const basementFloors = Number((bldg && bldg.basementFloors) || 0);
        const totalFloorsAll = groundFloors + basementFloors;
        const grossSqm = Number((bldg && bldg.grossFloorAreaSqm) || 0) ||
            (() => {
                const m = String(bs.grossFloorArea || '').replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
                return m ? parseFloat(m[1]) : 0;
            })();
        const mechanicalParkingCount = Number((bldg && bldg.mechanicalParkingCount) || 0);
        const totalParkingCount = Number((bldg && bldg.totalParkingCount) || 0);
        const mainUseRaw = String((bldg && bldg.mainUseRaw) || (bs.mainUseStructure || '').split('/')[0] || (unit && unit.jeonyuUse) || '').trim();
        const isApartment = /아파트/.test(mainUseRaw);

        // 허가일 · 착공일 · 사용승인일
        const permitDate = parseLedgerYmdDate(bldg && bldg.permitDate);
        const startDate = parseLedgerYmdDate(bldg && bldg.startDate);
        const approvalDate = parseLedgerYmdDate(bs.approvalDate);

        // unmerged rawFloorEntries 우선 사용 (없으면 floorRows fallback)
        const rawEntries = (() => {
            if (bldg && Array.isArray(bldg.rawFloorEntries) && bldg.rawFloorEntries.length > 0) {
                return bldg.rawFloorEntries.map((e, i) => ({
                    idx: i,
                    floor: String(e.floor || '').trim(),
                    use: String(e.use || '').trim(),
                    sqm: Number(e.sqm) || 0
                })).filter(e => e.sqm > 0);
            }
            if (bldg && Array.isArray(bldg.floorRows) && bldg.floorRows.length > 0) {
                return bldg.floorRows.map((r, i) => {
                    const m = String(r.area || '').replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
                    return {
                        idx: i,
                        floor: String(r.floor || '').trim(),
                        use: String(r.use || '').trim(),
                        sqm: m ? parseFloat(m[1]) : 0
                    };
                }).filter(e => e.sqm > 0);
            }
            return [];
        })();

        // 전 층 정밀 스캔
        const floorSumMap = new Map();
        const detectedMultiUses = [];
        const academyRows = [];
        const flameRetardantUses = [];
        const hospitalOrVulnerableRows = [];
        let geunsaengSqm = 0;
        let indoorParkingSqm = 0;
        let basementParkingSqm = 0;
        let hasDormitory = false;
        let hasComprehensiveMultiUse = false;
        const distinctUseCategories = new Set();

        for (const e of rawEntries) {
            const fm = parseLedgerFloorMeta(e.floor);
            const u = e.use || '';
            const sqm = e.sqm;

            // 층별 합산 (옥탑 제외)
            if (fm.kind === 'basement' || fm.kind === 'ground') {
                if (!floorSumMap.has(e.floor)) {
                    floorSumMap.set(e.floor, { floor: e.floor, meta: fm, sqm: 0, uses: [] });
                }
                const bucket = floorSumMap.get(e.floor);
                bucket.sqm += sqm;
                if (u && !bucket.uses.includes(u)) bucket.uses.push(u);
            }

            // 용도군 분류 (복합건축물 판별)
            if (/근린생활|근생/.test(u)) distinctUseCategories.add('근생');
            if (/업무시설|오피스텔/.test(u)) distinctUseCategories.add('업무');
            if (/판매시설/.test(u)) distinctUseCategories.add('판매');
            if (/교육연구시설/.test(u)) distinctUseCategories.add('교육연구');
            if (/의료시설|병원/.test(u)) distinctUseCategories.add('의료');
            if (/숙박시설/.test(u)) distinctUseCategories.add('숙박');
            if (/단독주택|다가구|다세대|공동주택|아파트|주택/.test(u)) distinctUseCategories.add('주택');
            if (/공장|창고/.test(u)) distinctUseCategories.add('공장창고');
            if (/운동시설/.test(u)) distinctUseCategories.add('운동');
            if (/위락시설/.test(u)) distinctUseCategories.add('위락');

            // 주차장 면적 합산 (내부/지하 주차장 200㎡ 기준)
            if (/주차장|차고/.test(u) && !/옥외/.test(u)) {
                indoorParkingSqm += sqm;
                if (fm.kind === 'basement') basementParkingSqm += sqm;
            }

            // 근린생활시설 바닥면적 합계 (별표 4 마목 2) 가) 1,000㎡ 간이스프링클러)
            const isExplicitNonGeun = /업무시설|판매시설|의료시설|교육연구시설|숙박시설|위락시설|공장|창고시설|공동주택|단독주택|다가구|다세대|아파트|오피스텔|주차장|기계실|전기실|대피실|계단실|보일러실|발전실|물탱크/.test(u);
            if (/근린생활|근생/.test(u) || (!isExplicitNonGeun && /소매점|음식점|제과점|의원|치과의원|한의원|체력단련장|이용원|미용원|세탁소|부동산|기원|당구장|탁구장|학원|교습소|독서실|사무소|노래연습장|고시원|산후조리원/.test(u))) {
                geunsaengSqm += sqm;
            }

            // 기존 학원·교습소·직업훈련소 합산 (건축법 별표 1 제4호 카목 500㎡ & 다중이용업소법 300명 — 독서실은 타목이므로 제외)
            if (/학원|교습소|직업훈련/.test(u)) {
                academyRows.push({
                    idx: e.idx,
                    floor: e.floor,
                    use: u,
                    sqm,
                    estCap: Math.round(sqm / 1.9)
                });
            }

            // 병원급·산후조리원·노유자·숙박시설 합산 (별표 4 라목 5) 600㎡ 스프링클러 / 마목 간이스프링클러)
            if (/종합병원|요양병원|치과병원|한방병원|정신병원|정신의료|(?:^|[^가-힣])병원(?:$|[^가-힣])|산후조리원|조산원|노유자|숙박시설/.test(u)) {
                hospitalOrVulnerableRows.push({ idx: e.idx, floor: e.floor, use: u, sqm });
            }

            // 방염대상물품 의무 업종 (소방시설법 시행령 제30조 제1·3호)
            if (/(?:^|[^가-힣])(?:의원|치과의원|한의원|병원|의료시설|체력단련장|운동시설|산후조리원|조산원|노유자|숙박|공연장|종교집회장|합숙소|안마시술소|노래연습장|단란주점|유흥주점|고시원|다중생활)/.test(u)) {
                flameRetardantUses.push({ idx: e.idx, floor: e.floor, use: u, sqm });
            }

            // 기존 다중이용업소 · 기숙사 자동 탐지
            if (/기숙사/.test(u)) {
                hasDormitory = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'dormitory', reason: '기숙사 (학원 100~299명 복합 기준 해당 · 시행령 제2조 제3호 나목)' });
            } else if (/단란주점|유흥주점/.test(u)) {
                hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '단란·유흥주점 (층·면적 무관 다중이용업 · 시행령 제2조 제1호 나목)' });
            } else if (/노래연습장|노래방/.test(u)) {
                hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '노래연습장 (층·면적 무관 다중이용업 · 시행령 제2조 제6호)' });
            } else if (/고시원|다중생활/.test(u)) {
                hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '고시원·다중생활시설 (다중이용업 · 시행령 제2조 제7호의2)' });
            } else if (/산후조리원/.test(u)) {
                hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '산후조리원 (다중이용업 · 시행령 제2조 제7호)' });
            } else if (/안마시술소/.test(u)) {
                hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '안마시술소 (다중이용업 · 시행령 제2조 제7호의5)' });
            } else if (/영화상영관|비디오물/.test(u)) {
                if (!/소극장/.test(u)) hasComprehensiveMultiUse = true;
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '영화상영관·비디오물감상실 (다중이용업 · 시행령 제2조 제2호)' });
            } else if (/키즈카페|어린이놀이시설/.test(u)) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '키즈카페 (다중이용업 · 시행규칙 제2조 제5호)' });
            } else if (/방탈출/.test(u)) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '방탈출카페 (다중이용업 · 시행규칙 제2조 제4호)' });
            } else if (/수면방|전화방|콜라텍/.test(u)) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '수면방·전화방·콜라텍 (다중이용업 · 시행규칙 제2조 제1~3호)' });
            } else if (/스크린골프|가상체험/.test(u)) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '스크린골프·가상체험 체육시설 (구획실 시 다중이용업 · 제7호의4)' });
            } else if (/인터넷컴퓨터게임|PC방|피시방|게임제공/.test(u) && (fm.kind === 'basement' || (fm.kind === 'ground' && fm.num >= 2))) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: '1층 외 PC방·게임제공업 (다중이용업 · 시행령 제2조 제5호)' });
            } else if (/만화카페/.test(u) && sqm >= 50) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: `만화카페 ${fsNum(sqm, 1)}㎡ ≥ 50㎡ (다중이용업 · 시행규칙 제2조 제6호)` });
            } else if (/일반음식점|휴게음식점|제과점|대중음식점|공유주방/.test(u)) {
                if (fm.kind === 'basement' && sqm >= 66) {
                    detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: `지하층 음식점·제과점 ${fsNum(sqm, 1)}㎡ ≥ 66㎡ (다중이용업 추정)` });
                } else if (fm.kind === 'ground' && fm.num >= 2 && sqm >= 100) {
                    detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'multi', reason: `${e.floor} 음식점·제과점 ${fsNum(sqm, 1)}㎡ ≥ 100㎡ (다중이용업 추정)` });
                }
            } else if (/목욕장|찜질방/.test(u)) {
                detectedMultiUses.push({ idx: e.idx, floor: e.floor, use: u, sqm, kind: 'check', reason: '목욕장·찜질방 (발한 설비 유무·100명 기준 확인 필요 · 제4호)' });
            }
        }

        const existingAcademySqm = Math.round(academyRows.reduce((s, r) => s + r.sqm, 0) * 100) / 100;
        const existingAcademyCap = existingAcademySqm > 0 ? Math.round(existingAcademySqm / 1.9) : 0;
        const hospitalVulnerableSqm = Math.round(hospitalOrVulnerableRows.reduce((s, r) => s + r.sqm, 0) * 100) / 100;
        geunsaengSqm = Math.round(geunsaengSqm * 100) / 100;

        // 층별 최대 면적 및 직통계단 2개소 검토 대상 층 (건축법 시행령 제34조 제2항)
        let maxBasementSqm = 0;
        let max4PlusSqm = 0;
        const twoStairFloors = [];
        for (const bucket of floorSumMap.values()) {
            const usesJoined = bucket.uses.join(', ');
            const isUtilityOnly = bucket.uses.length > 0 && bucket.uses.every(uu => /^(?:주차장|차고|기계실|전기실|발전실|보일러실|물탱크|펌프실|계단실|대피실|창고|저수조|정화조|\s|,|\(|\))+$/.test(uu));
            if (bucket.meta.kind === 'basement') {
                maxBasementSqm = Math.max(maxBasementSqm, bucket.sqm);
                if (bucket.sqm >= 200 && !isUtilityOnly) {
                    twoStairFloors.push({ floor: bucket.floor, sqm: bucket.sqm, rule: '지하층 거실 200㎡ 이상 (건축법 시행령 제34조 제2항 제5호)' });
                }
            } else if (bucket.meta.kind === 'ground') {
                if (bucket.meta.num >= 4) max4PlusSqm = Math.max(max4PlusSqm, bucket.sqm);
                if (bucket.meta.num >= 3 && !isUtilityOnly) {
                    const is200Cat = /학원|독서실|판매시설|의료시설|병원|노유자|숙박|다중주택|다가구/.test(usesJoined);
                    if (is200Cat && bucket.sqm >= 200) {
                        twoStairFloors.push({ floor: bucket.floor, sqm: bucket.sqm, rule: '3층 이상 학원·독서실·판매·의료·숙박 등 거실 200㎡ 이상 (제34조 제2항 제2호)' });
                    } else if (bucket.sqm >= 400) {
                        twoStairFloors.push({ floor: bucket.floor, sqm: bucket.sqm, rule: '3층 이상 일반 거실 400㎡ 이상 (제34조 제2항 제4호)' });
                    }
                }
            }
        }

        // 복합건축물 여부
        const isMixedComplex = distinctUseCategories.size >= 2 || /복합|주상복합/.test(mainUseRaw) || (mainUseRaw.split(/[,·/]/).filter(Boolean).length >= 2);
        const isStrict1500HydrantUse = /근린생활|근생|판매|운수|의료|병원|노유자|업무|숙박|위락|공장|창고|장례|복합/.test(mainUseRaw) || geunsaengSqm > 0 || isMixedComplex;

        // ---------------------------------------------------------------------
        // 건물 전체 법정 소방시설 · 방염 · 소방안전관리자 등급 · 자체점검 시기 진단
        // (전유부 단독 / 총괄표제부 단독인 경우는 환각 방지를 위해 제한 표시)
        // ---------------------------------------------------------------------
        const facilityChecks = [];
        let safetyClass = '';
        let safetyClassReason = '';
        let inspectionSchedule = null;
        let sprinkler6fNote = null;

        if (!isJeonyuOnly && !isChonggwalOnly) {
            // 1) 6~10층 2018.01.27 허가일 기준 판별 (구 화재예방법 시행령 대통령령 제27810호 2018.01.27 시행)
            const isLegacy6to10 = groundFloors >= 6 && groundFloors <= 10 && (
                (permitDate && permitDate.ymdNum < 20180127) ||
                (!permitDate && approvalDate && approvalDate.ymdNum < 20180127)
            );
            const isPost2018_6to10 = groundFloors >= 6 && groundFloors <= 10 && permitDate && permitDate.ymdNum >= 20180127;
            const isUncertain6to10 = groundFloors >= 6 && groundFloors <= 10 && !isLegacy6to10 && !isPost2018_6to10;

            if (groundFloors >= 6 && groundFloors <= 10) {
                if (isLegacy6to10) {
                    sprinkler6fNote = {
                        tone: 'amber',
                        text: `6~10층 기존 건축물 (${permitDate ? `허가일 ${permitDate.formatted}` : `사용승인일 ${approvalDate.formatted}`} · 2018.01.27 이전) — 6층 이상 전 층 스프링클러 확대 시행 전 건축물로 일괄 소급 제외 대상이므로 스프링클러 실제 설치 여부를 현장·소방점검표에서 반드시 확인하세요.`
                    };
                } else if (isPost2018_6to10) {
                    sprinkler6fNote = {
                        tone: 'blue',
                        text: `2018.01.27 이후 건축허가(${permitDate.formatted})된 지상 ${groundFloors}층 건축물 — 「소방시설법 시행령」 별표 4 제1호 라목 1)에 따른 전 층 스프링클러설비 의무 대상입니다.`
                    };
                } else {
                    sprinkler6fNote = {
                        tone: 'amber',
                        text: `지상 ${groundFloors}층 건축물 — 2018.01.27 이후 건축허가·신고분부터 전 층 스프링클러 의무 적용(이전 허가분은 소급 제외)이므로 실제 설치 여부를 확인하세요.`
                    };
                }
            }

            // 2) 스프링클러 (별표 4 제1호 라목)
            const sprinklerReasons = [];
            if (groundFloors >= 11) sprinklerReasons.push(`지상 ${groundFloors}층 ≥ 6층 (전 층 · 별표 4 라목 1))`);
            else if (isPost2018_6to10) sprinklerReasons.push(`지상 ${groundFloors}층 ≥ 6층 · 2018.01.27 이후 허가 (전 층 · 라목 1))`);
            if (isMixedComplex && grossSqm >= 5000) sprinklerReasons.push(`복합건축물 연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 5,000㎡ (전 층 · 라목 2))`);
            if (hospitalVulnerableSqm >= 600) sprinklerReasons.push(`병원·산후조리원·노유자·숙박 합계 ${fsNum(hospitalVulnerableSqm, 1)}㎡ ≥ 600㎡ (전 층 · 라목 5))`);
            if (maxBasementSqm >= 1000) sprinklerReasons.push(`지하층 바닥면적 ${fsNum(maxBasementSqm, 1)}㎡ ≥ 1,000㎡ (해당 층 · 라목 7))`);
            if (max4PlusSqm >= 1000) sprinklerReasons.push(`4층 이상 층 바닥면적 ${fsNum(max4PlusSqm, 1)}㎡ ≥ 1,000㎡ (해당 층 · 라목 7))`);
            const hasDefiniteSprinkler = sprinklerReasons.length > 0;
            const sprinklerPossibleLegacy = !hasDefiniteSprinkler && (isLegacy6to10 || isUncertain6to10);

            if (hasDefiniteSprinkler) {
                facilityChecks.push({ name: '스프링클러설비', level: 'required', detail: sprinklerReasons.join(' / ') });
            } else if (sprinklerPossibleLegacy) {
                facilityChecks.push({ name: '스프링클러설비 (현장확인)', level: 'check', detail: `지상 ${groundFloors}층 (2018.01.27 이전 허가·미확인분 소급 제외 가능 — 실제 설치 여부 확인)` });
            }

            // 3) 간이스프링클러 (별표 4 제1호 마목)
            const miniReasons = [];
            if (geunsaengSqm >= 1000) miniReasons.push(`근린생활시설 바닥면적 합계 ${fsNum(geunsaengSqm, 1)}㎡ ≥ 1,000㎡ (모든 층 · 별표 4 마목 2) 가))`);
            if (hospitalVulnerableSqm > 0 && hospitalVulnerableSqm < 600) miniReasons.push(`병원급·산후조리원 등 합계 ${fsNum(hospitalVulnerableSqm, 1)}㎡ < 600㎡ (별표 4 마목 2) 다)·3) 가))`);
            const hasMiniSprinkler = miniReasons.length > 0;
            if (hasMiniSprinkler && !hasDefiniteSprinkler) {
                facilityChecks.push({ name: '간이스프링클러설비', level: 'required', detail: miniReasons.join(' / ') });
            } else if (hasMiniSprinkler && hasDefiniteSprinkler) {
                facilityChecks.push({ name: '근생 합계 1,000㎡↑', level: 'info', detail: `근린생활시설 합계 ${fsNum(geunsaengSqm, 1)}㎡ (스프링클러 설치 시 간이스프링클러 갈음 가능)` });
            }

            // 4) 옥내소화전설비 (별표 4 제1호 다목)
            const hydrantReasons = [];
            if (grossSqm >= 3000) hydrantReasons.push(`연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 3,000㎡ (모든 층 · 다목 1))`);
            else if (isStrict1500HydrantUse && grossSqm >= 1500) hydrantReasons.push(`근생·업무·복합 등 연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 1,500㎡ (모든 층 · 다목 2))`);
            if (maxBasementSqm >= (isStrict1500HydrantUse ? 300 : 600)) hydrantReasons.push(`지하층 바닥면적 ${fsNum(maxBasementSqm, 1)}㎡ ≥ ${isStrict1500HydrantUse ? 300 : 600}㎡ (모든 층 · 다목)`);
            if (max4PlusSqm >= (isStrict1500HydrantUse ? 300 : 600)) hydrantReasons.push(`4층 이상 층 바닥면적 ${fsNum(max4PlusSqm, 1)}㎡ ≥ ${isStrict1500HydrantUse ? 300 : 600}㎡ (모든 층 · 다목)`);
            const hasHydrant = hydrantReasons.length > 0;
            if (hasHydrant) {
                facilityChecks.push({ name: '옥내소화전설비', level: 'required', detail: hydrantReasons.join(' / ') });
            }

            // 5) 물분무등소화설비 (별표 4 제1호 바목)
            const waterSprayReasons = [];
            if (mechanicalParkingCount >= 20) waterSprayReasons.push(`기계식 주차시설 ${mechanicalParkingCount}대 ≥ 20대 (별표 4 바목 4))`);
            if (indoorParkingSqm >= 200) waterSprayReasons.push(`건물 내부 주차장 ${fsNum(indoorParkingSqm, 1)}㎡ ≥ 200㎡ (해당 부분 · 별표 4 바목 3))`);
            const hasWaterSpray = waterSprayReasons.length > 0;
            if (hasWaterSpray) {
                facilityChecks.push({ name: '물분무등소화설비', level: 'required', detail: waterSprayReasons.join(' / ') });
            }

            // 6) 자동화재탐지설비 (별표 4 제2호 다목)
            const autoDetectReasons = [];
            if (groundFloors >= 6) autoDetectReasons.push(`층수 ${groundFloors}층 ≥ 6층 (다목 2))`);
            else if ((/근린생활|근생|의료|위락|장례|복합/.test(mainUseRaw) || geunsaengSqm > 0 || isMixedComplex) && grossSqm >= 600) autoDetectReasons.push(`근생·의료·복합 등 연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 600㎡ (다목 3))`);
            else if (/업무|판매|운동|공장|창고|문화|종교|운수/.test(mainUseRaw) && grossSqm >= 1000) autoDetectReasons.push(`업무·판매·공장·창고 등 연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 1,000㎡ (다목 4))`);
            else if (/교육연구|수련/.test(mainUseRaw) && grossSqm >= 2000) autoDetectReasons.push(`교육연구·수련시설 연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 2,000㎡ (다목 5))`);
            if (basementParkingSqm >= 200) autoDetectReasons.push(`지하 주차장 ${fsNum(basementParkingSqm, 1)}㎡ ≥ 200㎡ (다목 15))`);
            const hasAutoDetect = autoDetectReasons.length > 0;
            if (hasAutoDetect) {
                facilityChecks.push({ name: '자동화재탐지설비', level: 'required', detail: autoDetectReasons.join(' / ') });
            }

            // 7) 비상방송설비 (별표 4 제2호 바목)
            if (grossSqm >= 3500 || groundFloors >= 11 || basementFloors >= 3) {
                const bcBits = [];
                if (grossSqm >= 3500) bcBits.push(`연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 3,500㎡`);
                if (groundFloors >= 11) bcBits.push(`지상 ${groundFloors}층 ≥ 11층`);
                if (basementFloors >= 3) bcBits.push(`지하 ${basementFloors}층 ≥ 3층`);
                facilityChecks.push({ name: '비상방송설비', level: 'required', detail: `${bcBits.join(' · ')} (모든 층 · 별표 4 제2호 바목)` });
            }

            // 8) 11층 이상 전 층 방염대상물품 (시행령 제30조 제10호)
            if (groundFloors >= 11 && !isApartment) {
                facilityChecks.push({ name: '전 층 방염대상물품 의무', level: 'required', detail: `지상 ${groundFloors}층 ≥ 11층 (아파트 제외 · 시행령 제30조 제10호)` });
            }

            // 9) 소방안전관리대상물 추정 등급 (화재의 예방 및 안전관리에 관한 법률 시행령 별표 4 — 100% 원문)
            if ((!isApartment && (totalFloorsAll >= 30 || grossSqm >= 100000)) || (isApartment && groundFloors >= 50)) {
                safetyClass = '특급 소방안전관리대상물';
                safetyClassReason = isApartment
                    ? `아파트 지상 ${groundFloors}층 ≥ 50층 (화재예방법 시행령 별표 4 제1호)`
                    : `${totalFloorsAll >= 30 ? `지하 포함 총 ${totalFloorsAll}층 ≥ 30층` : `연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 10만㎡`} (화재예방법 시행령 별표 4 제1호)`;
            } else if ((!isApartment && (groundFloors >= 11 || grossSqm >= 15000)) || (isApartment && groundFloors >= 30)) {
                safetyClass = '1급 소방안전관리대상물';
                safetyClassReason = isApartment
                    ? `아파트 지상 ${groundFloors}층 ≥ 30층 (화재예방법 시행령 별표 4 제2호)`
                    : `${groundFloors >= 11 ? `지상 ${groundFloors}층 ≥ 11층` : `연면적 ${fsNum(grossSqm, 1)}㎡ ≥ 15,000㎡`} (화재예방법 시행령 별표 4 제2호)`;
            } else if (hasDefiniteSprinkler || hasHydrant || hasWaterSpray) {
                safetyClass = '2급 소방안전관리대상물';
                const r2 = [];
                if (hasDefiniteSprinkler) r2.push('스프링클러');
                if (hasHydrant) r2.push('옥내소화전');
                if (hasWaterSpray) r2.push('물분무등소화설비(호스릴 제외)');
                safetyClassReason = `${r2.join('·')} 설치 대상 (화재예방법 시행령 별표 4 제3호)`;
            } else if (sprinklerPossibleLegacy) {
                safetyClass = '2급 또는 3급 (스프링클러 설치 여부 확인)';
                safetyClassReason = '6~10층 기존 건축물 — 스프링클러 설치 시 2급, 미설치(간이스프링클러·자탐만 설치) 시 3급 (화재예방법 시행령 별표 4)';
            } else if (hasMiniSprinkler || hasAutoDetect) {
                safetyClass = '3급 소방안전관리대상물';
                safetyClassReason = `${hasMiniSprinkler ? '간이스프링클러' : '자동화재탐지설비'} 설치 대상 (화재예방법 시행령 별표 4 제4호)`;
            } else {
                safetyClass = '소규모 (안전관리자 비선임 구간 추정)';
                safetyClassReason = '대장 수치상 특급·1·2·3급 기준 미만 (단, 무창층·실제 설치 소방시설·다중이용업소 여부에 따라 달라질 수 있어 현장 확인 필요)';
            }

            // 10) 자체점검 시기 계산 (소방시설법 시행규칙 별표 3 — 100% 원문)
            const isComprehensiveTarget = Boolean(
                hasDefiniteSprinkler ||
                (hasWaterSpray && grossSqm >= 5000) ||
                (hasComprehensiveMultiUse && grossSqm >= 2000)
            );
            const isAnyInspectTarget = isComprehensiveTarget || sprinklerPossibleLegacy || hasHydrant || hasMiniSprinkler || hasAutoDetect || hasWaterSpray;
            if (approvalDate) {
                const m = approvalDate.month;
                const opMonth = ((m - 1 + 6) % 12) + 1;
                const daysSinceApproval = Math.floor((Date.now() - new Date(approvalDate.year, approvalDate.month - 1, approvalDate.day).getTime()) / 86400000);
                const isNew60DayCheck = daysSinceApproval >= -30 && daysSinceApproval <= 60;
                let summary = '';
                if (isComprehensiveTarget) {
                    summary = safetyClass.startsWith('특급')
                        ? `매년 ${m}월·${opMonth}월 종합점검(반기 1회 · 특급) 및 작동점검 병행`
                        : `종합점검 매년 ${m}월(사용승인월) / 작동점검 매년 ${opMonth}월(종합점검 +6개월)`;
                } else if (sprinklerPossibleLegacy) {
                    summary = `스프링클러 설치 시 ${m}월 종합·${opMonth}월 작동점검 / 미설치 시 매년 ${m}월 말일 작동점검`;
                } else if (isAnyInspectTarget) {
                    summary = `작동점검 매년 ${m}월 말일까지 연 1회 (사용승인월 기준)`;
                } else {
                    summary = `사용승인월 ${m}월 (자체점검 대상 설비 설치 시 매년 ${m}월 말일 작동점검)`;
                }
                inspectionSchedule = {
                    approvalFormatted: approvalDate.formatted,
                    approvalMonth: m,
                    workingMonth: isComprehensiveTarget ? opMonth : m,
                    isComprehensiveTarget,
                    isNew60DayCheck,
                    summary
                };
            }
        }

        // 대상 층 선택 옵션 목록 생성 (전유부 우선 → 전 층 개별 행 → 단독·통건물 전체)
        const floorChoices = [];
        if (unit && unit.isJeonyu && unit.jeonyuSqm > 0) {
            const fm = parseLedgerFloorMeta(unit.currentFloor);
            floorChoices.push({
                id: 'jeonyu_unit',
                source: 'jeonyu',
                rawEntryIdx: -1,
                floor: unit.currentFloor || '',
                hoName: hoName,
                use: unit.jeonyuUse || '',
                sqm: unit.jeonyuSqm,
                floorType: fm.floorType,
                bizType: inferBizTypeFromLedgerUse(unit.jeonyuUse, fm.floorType),
                label: `🎯 전유부 호실 — ${[unit.currentFloor, hoName].filter(Boolean).join(' ')} · ${unit.jeonyuUse || '용도미상'} · ${fsNum(unit.jeonyuSqm, 1)}㎡ (약 ${fsNum(unit.jeonyuSqm / PY_TO_SQM, 1)}평)`
            });
        }
        rawEntries.forEach((e, i) => {
            const fm = parseLedgerFloorMeta(e.floor);
            floorChoices.push({
                id: `row_${i}`,
                source: 'floor_row',
                rawEntryIdx: e.idx,
                floor: e.floor,
                hoName: '',
                use: e.use,
                sqm: e.sqm,
                floorType: fm.floorType,
                bizType: inferBizTypeFromLedgerUse(e.use, fm.floorType),
                label: `${e.floor} · ${e.use || '용도미상'} · ${fsNum(e.sqm, 1)}㎡ (약 ${fsNum(e.sqm / PY_TO_SQM, 1)}평)`
            });
        });
        if (bldg && !bldg.isChonggwal && grossSqm > 0) {
            floorChoices.push({
                id: 'whole_building',
                source: 'whole',
                rawEntryIdx: -2,
                floor: '전층 (통건물)',
                hoName: '',
                use: mainUseRaw,
                sqm: grossSqm,
                floorType: 'whole',
                bizType: inferBizTypeFromLedgerUse(mainUseRaw, 'whole'),
                label: `🏢 단독 · 통건물 전체 (${bldg.totalFloor || ''} · 연면적 ${fsNum(grossSqm, 1)}㎡ / 약 ${fsNum(grossSqm / PY_TO_SQM, 1)}평)`
            });
        }

        // 기본 추천 선택 항목 (전유부 있으면 전유부, 아니면 비주차·비기계실 첫 상업/학원/의원 층, 없으면 첫 행)
        let defaultChoiceId = '';
        if (floorChoices.length > 0) {
            if (floorChoices[0].id === 'jeonyu_unit') {
                defaultChoiceId = 'jeonyu_unit';
            } else {
                const commercialRow = floorChoices.find(c => c.source === 'floor_row' && !/주차장|기계실|전기실|대피실|계단실|옥탑/.test(`${c.floor} ${c.use}`));
                defaultChoiceId = (commercialRow || floorChoices[0]).id;
            }
        }

        // 브리핑·인쇄·카톡 부착용 팩트 요약 텍스트 생성
        const summaryLines = [];
        summaryLines.push(`• 장부 구분 : ${docKinds.join(' + ')}${buildingName ? ` (${buildingName}${hoName ? ' ' + hoName : ''})` : ''}`);
        if (!isJeonyuOnly) {
            const specBits = [];
            if (bldg && bldg.totalFloor) specBits.push(`규모 ${bldg.totalFloor}`);
            if (grossSqm > 0) specBits.push(`연면적 ${fsNum(grossSqm, 1)}㎡(약 ${fsNum(grossSqm / PY_TO_SQM, 1)}평)`);
            if (permitDate) specBits.push(`허가일 ${permitDate.formatted}`);
            if (approvalDate) specBits.push(`사용승인일 ${approvalDate.formatted}`);
            if (specBits.length > 0) summaryLines.push(`• 건물 제원 : ${specBits.join(' / ')}`);
        }
        if (isViolationBuilding) {
            summaryLines.push(`• 🚨 위반건축물 경고 : 건축물대장 위반건축물 표기 감지(${violationNote || '확인 필요'}) — 「건축법」 제79조 제2·4항상 영업허가·신고·완비증명 제한 리스크 필수 점검`);
        } else if (violationHistoryCleared) {
            summaryLines.push(`• 위반건축물 : 현행 위반 표기 없음 (과거 해제·말소 이력 확인 — 최신 대장 재확인 권장)`);
        } else {
            summaryLines.push(`• 위반건축물 : 건축물대장상 위반 표기 없음`);
        }
        if (safetyClass) {
            summaryLines.push(`• 소방안전관리 등급(추정) : ${safetyClass} — ${safetyClassReason}`);
        }
        if (sprinkler6fNote) {
            summaryLines.push(`• 6~10층 스프링클러 : ${sprinkler6fNote.text}`);
        }
        if (facilityChecks.length > 0) {
            summaryLines.push(`• 현행 별표 4 기준 소방시설 대조 : ${facilityChecks.map(f => `${f.name}(${f.detail})`).join(' | ')}`);
            summaryLines.push(`• 기존 건축물 기준 특례(소방시설법 제13조 제1·3항) : 건축허가 당시보다 이후 강화된 기준은 기존 건축물에 일괄 소급되지 않으나(의료·노유자 등 별도 소급 제외), 증축·용도변경 시 변경 시점 기준 적용 — 실제 설치 현황은 건물 자체점검표·현장 확인 필수`);
        }
        if (inspectionSchedule) {
            summaryLines.push(`• 자체점검 기준월 : ${inspectionSchedule.summary}${inspectionSchedule.isNew60DayCheck ? ' [신축 사용승인 60일 이내 최초점검 대상 확인]' : ''}`);
        }
        if (detectedMultiUses.length > 0) {
            summaryLines.push(`• 건물 내 기존 다중이용업소·기숙사(${detectedMultiUses.length}건) : ${detectedMultiUses.map(d => `${d.floor} ${d.use}(${fsNum(d.sqm, 1)}㎡)`).join(', ')}`);
        }
        if (existingAcademySqm > 0) {
            const remain500 = Math.round((500 - existingAcademySqm) * 10) / 10;
            summaryLines.push(`• 건물 내 기존 학원·교습소 합산 : ${fsNum(existingAcademySqm, 1)}㎡(추정 약 ${existingAcademyCap}명) — ${remain500 > 0 ? `500㎡ 교육연구시설 전환까지 잔여 ${fsNum(remain500, 1)}㎡` : '500㎡ 기준 초과(교육연구시설 용도 필요)'}`);
        }
        if (twoStairFloors.length > 0) {
            summaryLines.push(`• 직통계단 2개소 확인 층(건축법 시행령 제34조 제2항) : ${twoStairFloors.map(f => `${f.floor}(${fsNum(f.sqm, 1)}㎡)`).join(', ')} — 복도·계단 제외 거실 합계 기준 현장 확인`);
        }

        return {
            docKinds,
            isChonggwalOnly,
            isJeonyuOnly,
            hasMergedPair,
            address,
            roadAddress,
            buildingName,
            hoName,
            totalFloor: (bldg && bldg.totalFloor) || '',
            groundFloors,
            basementFloors,
            totalFloorsAll,
            grossSqm,
            mainUseRaw,
            permitDate,
            startDate,
            approvalDate,
            totalParkingCount,
            mechanicalParkingCount,
            indoorParkingSqm: Math.round(indoorParkingSqm * 100) / 100,
            isViolationBuilding,
            violationHistoryCleared,
            violationNote,
            safetyClass,
            safetyClassReason,
            sprinkler6fNote,
            facilityChecks,
            inspectionSchedule,
            detectedMultiUses,
            hasDormitory,
            hasExistingMultiUseOrDorm: detectedMultiUses.some(d => d.kind === 'multi' || d.kind === 'dormitory'),
            academyRows,
            existingAcademySqm,
            existingAcademyCap,
            geunsaengSqm,
            flameRetardantUses,
            hospitalOrVulnerableRows,
            hospitalVulnerableSqm,
            twoStairFloors,
            rawEntriesCount: rawEntries.length,
            floorChoices,
            defaultChoiceId,
            summaryLines
        };
    }

    /**
     * 핵심 2026 소방법 · 다중이용업소 판정 엔진 (국가법령정보센터 원문 100% 대조)
     */
    function evaluateFireSafetyCompliance(params) {
        const p = params || {};
        const biz = getBizDef(p.bizType || 'academy');
        const floor = getFloorDef(p.floorType || '4_10f');
        const areaSqm = Math.max(0, Number(p.areaSqm) || 0);
        const areaPyeong = areaSqm > 0 ? Math.round((areaSqm / PY_TO_SQM) * 100) / 100 : 0;
        const hasOtherMultiInBuilding = Boolean(p.hasOtherMultiInBuilding);
        const hasInteriorRemodel = p.hasInteriorRemodel !== false;
        const ledgerDiagnosis = p.ledgerDiagnosis || null;
        const includeLedgerInOutputs = Boolean(ledgerDiagnosis && p.includeLedgerInOutputs !== false);
        const isHighRise = floor.id === '11f_plus';
        const isBasement = floor.id === 'basement';
        const isMidHigh = ['4_10f', '11f_plus'].includes(floor.id);
        const isDirect1F = floor.id === '1f_direct';
        const isDuplex = floor.id === 'duplex';

        // status: 'required' (다중이용업 해당/의무) | 'conditional' (조건부 해당·현장확인) | 'special' (의료기관 등 강화 소방의무) | 'general' (비대상·일반소방)
        let status = 'general';
        let badgeText = '다중이용업 비대상 · 일반 소방시설 적용';
        let headline = '';
        let reasonLines = [];
        let academyCapacity = 0;

        if (biz.rule === 'food') {
            if (isDirect1F) {
                status = 'general';
                badgeText = '다중이용업 예외 (지상 1층 외부 직접 출입 단층)';
                headline = '지상 1층 외부 직접 출입 단층 매장은 다중이용업소 제외 대상입니다.';
                reasonLines.push(`영업장 면적 ${fsNum(areaSqm, 1)}㎡(약 ${fsNum(areaPyeong, 1)}평)이나, 지상 1층(또는 지상과 직접 접하는 층) 단층으로 주된 출입구가 건축물 외부 지면과 직접 연결된 경우 「다중이용업소법 시행령」 제2조 제1호 가목(공유주방은 제1호의2) 단서에 따라 다중이용업에서 제외됩니다.`);
                reasonLines.push('단, 내부 계단으로 2층·지하층과 연결된 복층 구조이거나 건물 내부 복도·몰을 통해서만 출입하는 구조라면 1층 제외 특례가 적용되지 않습니다.');
            } else if (isBasement) {
                if (areaSqm >= 66) {
                    status = 'required';
                    badgeText = '다중이용업 해당 (완비증명 + 지하층 간이스프링클러 의무)';
                    headline = `지하층 바닥면적 ${fsNum(areaSqm, 1)}㎡(기준 66㎡ 이상)로 다중이용업소에 해당합니다.`;
                    reasonLines.push('지하층 휴게·일반음식점·제과점·공유주방은 영업장 바닥면적 합계 66㎡(약 20평) 이상이면 안전시설등 완비증명서 발급이 필수입니다.');
                    reasonLines.push('특히 「다중이용업소법 시행령」 별표 1의2에 따라 지하층에 설치된 다중이용업 영업장은 간이스프링클러설비(캐비닛형 포함) 설치가 법적 의무입니다.');
                } else {
                    status = 'general';
                    badgeText = '다중이용업 비대상 (지하 66㎡ 미만)';
                    headline = `지하층 ${fsNum(areaSqm, 1)}㎡(기준 66㎡ 미만)로 다중이용업소 기준 미만입니다.`;
                    reasonLines.push('지하층 음식점·카페는 영업장 바닥면적 합계 66㎡ 미만이면 다중이용업 비대상이나, 주방·창고 등 영업장 면적 합산 시 66㎡를 넘기지 않도록 건축물대장·도면 면적을 꼭 확인하세요.');
                }
            } else {
                // 2층 이상, 1층 몰형, 복층, 통건물
                if (areaSqm >= 100) {
                    status = 'required';
                    badgeText = '다중이용업 해당 (안전시설등 완비증명 의무)';
                    headline = `${floor.label} 바닥면적 ${fsNum(areaSqm, 1)}㎡(기준 100㎡ 이상)로 다중이용업소에 해당합니다.`;
                    reasonLines.push('지상 2층 이상(또는 복층·내부복도 경유 1층) 휴게·일반음식점·제과점·공유주방은 영업장 바닥면적 합계 100㎡(약 30.25평) 이상이면 다중이용업소에 해당합니다.');
                    if (isDuplex) reasonLines.push('내부계단으로 연결된 복층 구조는 1층 면적을 포함해 합산하며, 1층 제외 특례가 적용되지 않습니다.');
                    if (floor.id === 'whole') reasonLines.push('※ 단, 단독건물이 지상 1층 단층이고 주된 출입구가 외부 지면과 직접 연결된 경우 1층 제외 특례 대상이며, 2층 이상·복층이 포함되면 100㎡ 이상 다중이용업 해당입니다.');
                } else {
                    status = 'general';
                    badgeText = '다중이용업 비대상 (100㎡ 미만)';
                    headline = `${floor.label} ${fsNum(areaSqm, 1)}㎡(기준 100㎡ 미만)로 다중이용업소 기준 미만입니다.`;
                    reasonLines.push('영업장 바닥면적 합계 100㎡ 미만은 다중이용업 비대상이나, 향후 확장·증축으로 100㎡ 이상이 되면 완비증명 대상이 됩니다.');
                }
            }
        } else if (biz.rule === 'academy') {
            // 「소방시설법 시행령」 별표 7 비고 2: 계산 결과 소수점 이하의 수는 반올림!
            academyCapacity = Math.round(areaSqm / 1.9);
            if (academyCapacity >= 300) {
                status = 'required';
                badgeText = `다중이용업 해당 (추정 수용인원 약 ${academyCapacity}명 ≥ 300명)`;
                headline = `바닥면적 ${fsNum(areaSqm, 1)}㎡ 기준 추정 수용인원 약 ${academyCapacity}명으로 다중이용업소에 해당합니다.`;
                reasonLines.push(`「다중이용업소법 시행령」 제2조 제3호 및 「소방시설법 시행령」 별표 7: 강의실·교무실·상담실·실습실·휴게실 바닥면적 합계 ÷ 1.9㎡(소수점 반올림) 기준 수용인원 300명 이상 학원은 다중이용업소 의무 대상입니다.`);
                reasonLines.push('※ 준불연 이상 재료로 바닥~천장 구획된 복도·계단·화장실 면적은 산정에서 제외되므로, 실제 도면 면적 기준으로 300명 미만이라면 100~299명 복합건물 기준 적용 여부를 관할 소방서에서 확인하세요.');
            } else if (academyCapacity >= 100) {
                if (hasOtherMultiInBuilding) {
                    status = 'required';
                    badgeText = `다중이용업 해당 (추정 약 ${academyCapacity}명 + 복합건물)`;
                    headline = `수용인원 100~299명 구간(추정 약 ${academyCapacity}명) + 건물 내 다중이용업소 공존으로 다중이용업에 해당합니다.`;
                    reasonLines.push('「다중이용업소법 시행령」 제2조 제3호 나목: 수용인원 100명 이상 300명 미만 학원이 ① 같은 건축물에 기숙사, ② 둘 이상 학원 합산 300명 이상, ③ 같은 건축물에 다른 다중이용업소와 함께 있으면 다중이용업소에 해당합니다.');
                    reasonLines.push('단, 학원 사용 부분과 다른 용도 부분(타 운영권자 학원 포함)이 「건축법 시행령」 제46조에 따른 방화구획으로 나누어진 경우는 제외되므로 관할 소방서 사전 확인이 필수입니다.');
                } else {
                    status = 'conditional';
                    badgeText = `조건부 확인 필수 (추정 약 ${academyCapacity}명 · 100~299명 구간)`;
                    headline = `추정 수용인원 약 ${academyCapacity}명(100~299명 구간) — 건물 내 타 학원·다중이용업소 공존 여부 확인이 필수입니다.`;
                    reasonLines.push(`「소방시설법 시행령」 별표 7 기준 ${fsNum(areaSqm, 1)}㎡ ÷ 1.9㎡(반올림) = ${academyCapacity}명입니다(구획 복도·계단·화장실 제외). 단독 학원이고 건물 내 기숙사·타 다중이용업소가 없으며 타 학원 합산 300명 미만이면 비대상이나, 하나라도 해당하고 방화구획 미분리 시 완비증명 의무 대상입니다.`);
                    reasonLines.push('또한 「건축법 시행령」 별표 1 제4호 카목상 동일 건축물 내 학원·교습소·직업훈련소 바닥면적 합계 500㎡ 이상은 [교육연구시설], 「건축법 시행령」 제34조 제2항상 3층 이상 거실 합계 200㎡ 이상은 직통계단 2개소가 필수입니다.');
                }
            } else {
                status = 'general';
                badgeText = `다중이용업 비대상 (추정 약 ${academyCapacity}명 < 100명)`;
                headline = `추정 수용인원 약 ${academyCapacity}명(100명 미만)으로 단독 기준 다중이용업소 비대상입니다.`;
                reasonLines.push('단독 수용인원 100명 미만(약 189㎡ 이하)이라도 동일 건축물 내 학원·교습소·직업훈련소 합산 면적이 500㎡ 이상이면 건축물대장상 [교육연구시설] 용도, 3층 이상 거실 합계 200㎡ 이상이면 직통계단 2개소 여부를 확인해야 합니다.');
            }
        } else if (biz.rule === 'study_cafe') {
            academyCapacity = Math.round(areaSqm / 1.9);
            // 학원법상 독서실은 1층 제외 특례가 없으므로 100명 이상(약 189.1㎡ 이상)이면 층수 무관 복합건물 확인 필수!
            const foodTrigger = !isDirect1F && ((isBasement && areaSqm >= 66) || (!isBasement && areaSqm >= 100));
            const academyTrigger = academyCapacity >= 100;
            if (academyTrigger || foodTrigger) {
                status = 'conditional';
                badgeText = academyCapacity >= 300
                    ? `조건부 확인 필수 (추정 ${academyCapacity}명 ≥ 300명 · 신고 형태 분기)`
                    : '조건부 확인 필수 (업종 신고 형태·복합건물 여부 분기)';
                headline = '독서실(학원법상 학원) vs 휴게음식점·공간임대업 신고 형태에 따라 다중이용업 해당 여부가 갈립니다.';
                reasonLines.push(`① 휴게음식점으로 신고 시: ${isDirect1F ? '지상 1층 외부 직접 출입 단층은 예외' : `${isBasement ? '지하 66㎡' : '지상 100㎡'} 이상이면 다중이용업 해당(완비증명 필수)`}. ② 「학원법」 제2조 제1호상 독서실(30일 이상 학습장소)로 등록 시: 층수 무관 수용인원 300명 이상 또는 100~299명 복합건물(현 추정 약 ${academyCapacity}명${hasOtherMultiInBuilding ? ' · 타 다중이용업소 공존 체크됨' : ''}) 시 다중이용업 해당.`);
                reasonLines.push('※ 「건축법 시행령」 별표 1상 독서실은 제4호 타목(면적 무관 제2종 근린생활시설)이나, 「건축법 시행령」 제34조 제2항상 3층 이상 거실 합계 200㎡ 이상이면 직통계단 2개소가 필수입니다.');
            } else {
                status = 'general';
                badgeText = '다중이용업 비대상 가능성 높음 (신고 형태 확인)';
                headline = `바닥면적 ${fsNum(areaSqm, 1)}㎡ 규모로 일반 소규모 스터디카페·독서실 기준 다중이용업 비대상 구간입니다.`;
                reasonLines.push('독서실은 「건축법 시행령」 별표 1 제4호 타목(제2종 근린생활시설)이며, 열람실 구획·칸막이 설치 시 감지기·스프링클러 헤드·피난구유도등·소화기 배치를 확인하세요.');
            }
        } else if (biz.rule === 'clinic_inpatient') {
            status = 'special';
            badgeText = '강화 소방의무 대상 (입원실·인공신장실 스프링클러 필수)';
            headline = '다중이용업소는 아니나, 입원실·인공신장실 보유 의원 및 병원급은 스프링클러(또는 간이스프링클러)·방염이 법적 의무입니다.';
            reasonLines.push('「소방시설법 시행령」 별표 4: ① 의원·치과의원·한의원 중 입원실 또는 인공신장실(투석실)이 있는 시설은 간이스프링클러 필수(입원실 있는 시설은 자동화재속보설비도 필수), ② 병원급(종합·일반·치과·한방·요양병원)은 600㎡ 이상 스프링클러 / 600㎡ 미만 간이스프링클러 + 자동화재속보설비 필수(기존 의료기관 소급 유예 2026.12.31 만료).');
            reasonLines.push('또한 「소방시설법 시행령」 제30조 제1·3호에 따라 층수·면적과 무관하게 전 구역 방염대상물품(커튼·블라인드·합판 등) 설치가 의무이므로 개원 전 건물 기존 스프링클러 배관·수원 용량을 반드시 확인하세요.');
        } else if (biz.rule === 'clinic_outpatient') {
            status = 'general';
            badgeText = '다중이용업 비대상 · 의원 방염(제30조) 및 건축기준 필수';
            headline = '입원실·인공신장실 없는 외래 전용 병의원은 다중이용업 비대상이나, 층수·면적 무관 방염대상물품 설치 의무 대상입니다.';
            reasonLines.push('★ 「소방시설법 시행령」 제30조 제1호: 근린생활시설 중 의원·치과의원·한의원은 층수·면적과 무관하게 커튼·블라인드·카펫·합판 등 실내장식물에 방염성능기준 이상 자재(방염필증) 사용이 법적 의무입니다.');
            reasonLines.push('개원 계약 전 ① 건축물대장 용도(제1종근린생활시설·의원), ② 진료실·처치실 칸막이 구획에 따른 감지기·스프링클러 헤드 이설, ③ 장애인편의시설 기준(출입구·화장실·승강기)을 반드시 확인하세요.');
        } else if (biz.rule === 'fitness') {
            status = 'general';
            badgeText = '다중이용업 비대상 · 체력단련장 방염(제30조) 의무 확인';
            headline = '헬스장·체력단련장은 다중이용업 비대상이나, 「소방시설법 시행령」 제30조 제1호에 따른 방염대상물품 의무 대상입니다.';
            reasonLines.push('★ 「소방시설법 시행령」 제30조 제1호·제2호 다목: 근린생활시설 중 체력단련장 및 옥내 운동시설(수영장 제외)은 층수·면적과 무관하게 커튼·카펫·합판·벽지 등 방염대상물품 기준이 적용됩니다.');
            reasonLines.push('샤워실·탈의실·PT룸 구획에 따른 감지기·유도등·소화기 배치와 건축물대장 용도(제2종근생 체력단련장 500㎡ 미만 / 운동시설 500㎡ 이상)를 함께 확인하세요.');
        } else if (biz.rule === 'gosiwon') {
            status = 'required';
            badgeText = isDirect1F
                ? '다중이용업 해당 (완비증명 필수 · 1층 외부출입 간이스프링클러 예외 검토)'
                : '다중이용업 해당 (완비증명 + 간이스프링클러 필수)';
            headline = isDirect1F
                ? '고시원은 층수·면적 무관 다중이용업소이며, 간이스프링클러는 지상 1층 외부 직접 출입 단층 예외 여부를 소방서에 확인하세요.'
                : '고시원·다중생활시설은 층수·면적과 무관하게 다중이용업소이며 간이스프링클러 설비가 법적 필수입니다.';
            reasonLines.push('「다중이용업소법 시행령」 제2조 제7호의2에 따라 안전시설등 완비증명서, 방염성능검사, 창문(고시원 전용 기준), 화재배상책임보험, 소방안전교육이 모두 필수입니다.');
            reasonLines.push(isDirect1F
                ? '「다중이용업소법 시행령」 별표 1의2 단서에 따라 지상 1층(또는 지상과 직접 맞닿은 층으로서 외부 지면 직접 출입) 고시원은 간이스프링클러 제외 단서가 있으나, 근생 합계 1,000㎡ 이상·밀폐구조 여부 등을 관할 소방서에 반드시 확인하세요.'
                : '「다중이용업소법 시행령」 별표 1의2에 따라 지상 2층 이상·지하층·내부복도형 고시원은 간이스프링클러설비(캐비닛형 포함) 설치가 법적 의무입니다.');
        } else if (biz.rule === 'postpartum') {
            status = 'required';
            badgeText = '다중이용업 해당 (완비증명 + 스프링클러/간이스프링클러·속보설비 필수)';
            headline = '산후조리원은 층수·면적과 무관하게 다중이용업소이며 스프링클러(또는 간이스프링클러)와 자동화재속보설비가 필수입니다.';
            reasonLines.push('「다중이용업소법 시행령」 제2조 제7호 및 「소방시설법 시행령」 별표 4: 600㎡ 미만은 간이스프링클러, 600㎡ 이상은 스프링클러 설비 및 자동화재속보설비가 층수와 무관하게 법적 필수입니다.');
            reasonLines.push('안전시설등 완비증명서, 방염성능검사(시행령 제30조 제1호), 화재배상책임보험, 소방안전교육을 영업 개시 전 모두 완료해야 합니다.');
        } else if (biz.rule === 'screen_golf') {
            status = 'required';
            badgeText = '다중이용업 해당 (구획된 실 있는 가상체험 체육시설업)';
            headline = '실내에 1개 이상의 별도 구획된 실(룸)을 갖춘 스크린골프·가상체험 체육시설업은 층·면적 무관 다중이용업소입니다.';
            reasonLines.push('「다중이용업소법 시행령」 제2조 제7호의4: 실내에 1개 이상의 별도 구획된 실을 만들어 골프 종목의 운동이 가능한 가상체험 체육시설업은 층수·면적과 무관하게 안전시설등 완비증명서가 필수입니다.');
            reasonLines.push('※ 참고: 별도의 구획된 룸(실) 없이 개방된 타석으로만 구성된 일반 실내골프연습장은 제7호의4 다중이용업 대상이 아니므로, 구획 구조 및 관할 지자체 체육시설 신고 업종을 꼭 확인하세요.');
        } else if (biz.rule === 'always_multi') {
            status = 'required';
            badgeText = isBasement
                ? '다중이용업 해당 (완비증명 + 지하층 간이스프링클러 필수)'
                : '다중이용업 해당 (층·면적 무관 완비증명 의무)';
            headline = `${biz.label}은(는) 층수·면적과 무관하게 다중이용업소 안전시설등 완비증명서 발급이 필수입니다.`;
            reasonLines.push(`${biz.law}에 따라 영업 개시 전 관할 소방서에 안전시설등 설치신고·완공신고 후 현장 확인을 거쳐 완비증명서를 받아야 허가·등록·영업이 가능합니다.`);
            if (isBasement) {
                reasonLines.push('「다중이용업소법 시행령」 별표 1의2에 따라 지하층에 설치된 다중이용업 영업장은 간이스프링클러설비(캐비닛형 포함) 설치가 추가 필수입니다.');
            }
        } else if (biz.rule === 'pc_room') {
            if (isDirect1F) {
                status = 'conditional';
                badgeText = '조건부 비대상 (일반 PC방·게임제공업 1층 외부 직접 출입 제외)';
                headline = '일반 PC방·게임제공업은 지상 1층 외부 직접 출입 단층이면 법정 제외되나, 복합유통게임제공업·복층은 해당합니다.';
                reasonLines.push('「다중이용업소법 시행령」 제2조 제5호 단서: 게임제공업·인터넷컴퓨터게임시설제공업(PC방)이 지상 1층(또는 지상 직접 접하는 층) 단층이고 주된 출입구가 외부 지면과 직접 연결되면 다중이용업에서 제외됩니다.');
                reasonLines.push('단, 복합유통게임제공업이거나 내부계단 복층·내부복도 경유 출입 구조라면 예외가 적용되지 않으므로 업종 등록 형태를 관할 소방서·구청에 사전 확인하세요.');
            } else {
                status = 'required';
                badgeText = isBasement
                    ? '다중이용업 해당 (완비증명 + 지하층 간이스프링클러 의무)'
                    : '다중이용업 해당 (안전시설등 완비증명 의무)';
                headline = `${floor.label} PC방·게임제공업은 면적과 무관하게 다중이용업소에 해당합니다.`;
                reasonLines.push('「다중이용업소법 시행령」 제2조 제5호에 따라 안전시설등 설치·완공신고, 방염 자재, 비상구·피난안내영상물, 화재배상책임보험, 소방안전교육 이수가 필수입니다.');
                if (isBasement) reasonLines.push('지하층 다중이용업 영업장은 「다중이용업소법 시행령」 별표 1의2에 따라 간이스프링클러설비 설치가 필수입니다.');
            }
        } else if (biz.rule === 'comic_cafe') {
            if (areaSqm >= 50) {
                status = 'required';
                badgeText = isBasement
                    ? '다중이용업 해당 (만화카페 50㎡ 이상 + 지하층 간이스프링클러)'
                    : '다중이용업 해당 (만화카페 50㎡ 이상 의무)';
                headline = `바닥면적 ${fsNum(areaSqm, 1)}㎡(기준 50㎡ 이상)로 만화카페 다중이용업소에 해당합니다.`;
                reasonLines.push('「다중이용업소법 시행규칙」 제2조 제6호: 휴게음식점 또는 다수의 구획실·입체 구조물을 설치한 만화카페업은 바닥면적 합계 50㎡ 이상이면 층수와 무관하게 다중이용업소에 해당합니다(단순 도서 대여·판매만 하는 영업 제외).');
                if (isBasement) reasonLines.push('지하층 다중이용업 영업장은 「다중이용업소법 시행령」 별표 1의2에 따라 간이스프링클러설비 설치가 필수입니다.');
            } else {
                status = 'general';
                badgeText = '다중이용업 비대상 (만화카페 50㎡ 미만)';
                headline = `바닥면적 ${fsNum(areaSqm, 1)}㎡(기준 50㎡ 미만)로 만화카페 다중이용업 기준 미만입니다.`;
                reasonLines.push('「다중이용업소법 시행규칙」 제2조 제6호 단서에 따라 영업장 바닥면적 합계 50㎡ 미만은 제외되나, 향후 면적 확장 시 완비증명 대상이 되므로 건축물대장 실면적을 확인하세요.');
            }
        } else if (biz.rule === 'bathhouse') {
            // 「소방시설법 시행령」 별표 7 제2호 다목·비고 2: 그 밖의 특정소방대상물 ÷ 3㎡ (반올림)
            const bathCap = Math.round(areaSqm / 3);
            if (bathCap >= 100) {
                status = 'required';
                badgeText = `다중이용업 해당 (찜질·발한 설비 기준 충족 · 추정 ${bathCap}명)`;
                headline = '전용 찜질방(발한 설비) 또는 목욕장+발한실 겸업 중 발한 부분 수용인원 100명 이상은 다중이용업소입니다.';
                reasonLines.push('「다중이용업소법 시행령」 제2조 제4호: ① 전용 찜질방(「공중위생관리법」 제2조 제1항 제3호 나목 발한 설비)은 규모·인원 무관 다중이용업 해당, ② 물 목욕탕에 발한 설비를 겸비한 경우(가목)는 물 목욕 부분을 제외한 수용인원이 100명 이상이면 해당합니다.');
                reasonLines.push('※ 발한실(맥반석·황토·옥 등 찜질 설비)이 전혀 없는 순수 물 목욕탕만 운영하는 경우에는 다중이용업 비대상입니다.');
            } else {
                status = 'conditional';
                badgeText = `조건부 확인 (전용 찜질방은 규모 무관 해당 / 겸업은 100명 이상)`;
                headline = '발한실(찜질방) 업종 형태에 따라 다중이용업 해당 여부가 갈립니다.';
                reasonLines.push(`「다중이용업소법 시행령」 제2조 제4호: ① 전용 찜질방(발한 설비)은 면적·인원과 무관하게 다중이용업 해당, ② 물 목욕장+발한실 겸업은 물 목욕 제외 부분 수용인원 100명 이상(현 추정 약 ${bathCap}명)부터 해당, ③ 발한실 없는 순수 물 목욕장은 비대상입니다.`);
            }
        } else if (biz.rule === 'industrial') {
            status = 'general';
            badgeText = '다중이용업 비대상 · 공장/창고 소방시설 기준 적용';
            headline = '공장·창고는 다중이용업 비대상이나, 연면적·층별 바닥면적·특수가연물에 따라 옥내소화전 등 소방기준이 적용됩니다.';
            reasonLines.push('「소방시설법 시행령」 별표 4: 소화기(연면적 33㎡ 이상), 자동화재탐지설비, 옥내소화전(공장·창고 연면적 1,500㎡ 이상 또는 지하층·무창층·4층 이상 바닥면적 300㎡ 이상, 또는 특수가연물 750배 이상) 및 위험물 취급 여부를 확인하세요.');
        } else {
            status = 'general';
            badgeText = '다중이용업 비대상 · 일반 소방시설 적용';
            headline = `${biz.label}은(는) 다중이용업소 비대상이며, 건물 규모·층수에 따른 일반 「소방시설법」 기준이 적용됩니다.`;
            reasonLines.push('완비증명서 발급 의무는 없으나, 인테리어 칸막이·천장 공사 시 기존 감지기·스프링클러 헤드·유도등이 가려지거나 미설치 구획이 생기지 않도록 소방설비 보완이 필요합니다.');
        }

        // 층수·규모별 추가 리스크 포인트 (원문 기준)
        const floorNotes = [];
        const isBuilding11PlusNonApt = Boolean(ledgerDiagnosis && ledgerDiagnosis.groundFloors >= 11 && !/아파트/.test(ledgerDiagnosis.mainUseRaw || ''));
        if (ledgerDiagnosis && ledgerDiagnosis.isViolationBuilding) {
            floorNotes.push(`🚨 [건축물대장 위반건축물 경고] 위반건축물 표기가 감지되었습니다(${ledgerDiagnosis.violationNote || '확인 필요'}). 「건축법」 제79조 제2·4항에 따라 영업허가·신고·완비증명 발급이 제한될 수 있으므로 계약 전 시정·해제 가능 여부를 반드시 확인하세요.`);
        }
        if (isBasement) {
            floorNotes.push('지하층: 비상구·유도등·비상조명등·휴대용비상조명등·배연설비 확인 필수 (다중이용업 해당 시 지하층 간이스프링클러 의무, 거실 합계 200㎡ 이상 시 직통계단 2개소 확인).');
        }
        if (isHighRise) {
            floorNotes.push('11층 이상 고층: 「소방시설법 시행령」 제30조 제10호(전 층 방염대상물품 의무, 아파트 제외) 및 별표 4(6층 이상 전 층 스프링클러 설비 대상) 적용.');
        } else if (isBuilding11PlusNonApt) {
            floorNotes.push(`★ 건축물대장 확인(총 지상 ${ledgerDiagnosis.groundFloors}층): 11층 이상 건축물(아파트 제외)은 저층부 입점이라도 「소방시설법 시행령」 제30조 제10호에 따라 전 층 방염대상물품(커튼·블라인드·합판·벽지 등) 설치가 법적 의무입니다.`);
        } else if (isMidHigh) {
            floorNotes.push('4~10층 중·고층: 6층 이상 건물은 「소방시설법 시행령」 별표 4상 전 층 스프링클러 대상(2018.01.27 이전 허가 6~10층 기존 건물은 소급 제외 가능 — 설치 여부 현장 확인)이며, 4~10층은 완강기·2방향 피난동선 확인 권장.');
        }
        if (isDuplex) {
            floorNotes.push('복층(내부계단): 상·하층 바닥면적을 합산하여 다중이용업·소방시설 기준을 판정하며 1층 제외 특례가 적용되지 않습니다.');
        }
        if (floor.id === 'whole') {
            floorNotes.push('단독·통건물 전체: 연면적 및 옥내소화전·스프링클러·자동화재탐지설비 설치 여부에 따라 특급·1·2·3급 소방안전관리자 선임 및 연 1~2회 건물 자체점검 의무가 부여되므로 건축물대장과 기존 소방점검표를 꼭 확인하세요.');
        }
        if (areaSqm >= 1000 && biz.rule !== 'industrial') {
            floorNotes.push('대규모 근린생활시설(합계 1,000㎡ 이상): 「소방시설법 시행령」 별표 4 제1호 마목에 따라 근린생활시설 바닥면적 합계 1,000㎡ 이상 건축물은 모든 층 간이스프링클러(또는 스프링클러) 대상입니다.');
        }
        if (biz.id === 'academy' && ledgerDiagnosis && ledgerDiagnosis.existingAcademySqm > 0) {
            const selChoice = p.selectedLedgerChoice || null;
            const isSelectedExistingAcademyRow = Boolean(
                selChoice &&
                selChoice.source === 'floor_row' &&
                ledgerDiagnosis.academyRows.some(ar => ar.idx === selChoice.rawEntryIdx)
            );
            const isSelectedWhole = Boolean(selChoice && selChoice.source === 'whole');
            if (isSelectedExistingAcademyRow) {
                const otherAcadSqm = Math.max(0, Math.round((ledgerDiagnosis.existingAcademySqm - selChoice.sqm) * 100) / 100);
                const combinedSqm = Math.round((otherAcadSqm + areaSqm) * 100) / 100;
                const combinedCap = Math.round(combinedSqm / 1.9);
                floorNotes.push(`★ 건축물대장 학원 합산 체크: 본 층(${fsNum(areaSqm, 1)}㎡)${otherAcadSqm > 0 ? ` + 타 층 기존 학원(${fsNum(otherAcadSqm, 1)}㎡)` : ''} = 합계 ${fsNum(combinedSqm, 1)}㎡(추정 약 ${combinedCap}명) — ${combinedSqm >= 500 ? '500㎡ 이상 [교육연구시설] 용도 확인 필수' : `500㎡ 교육연구시설 기준까지 잔여 ${fsNum(500 - combinedSqm, 1)}㎡`}.`);
            } else if (isSelectedWhole) {
                floorNotes.push(`★ 건축물대장 학원 합산 체크: 대장 내 기존 학원·교습소 합계 ${fsNum(ledgerDiagnosis.existingAcademySqm, 1)}㎡(추정 약 ${ledgerDiagnosis.existingAcademyCap}명) — ${ledgerDiagnosis.existingAcademySqm >= 500 ? '500㎡ 이상 [교육연구시설] 용도 확인 필수' : `500㎡ 기준까지 잔여 ${fsNum(500 - ledgerDiagnosis.existingAcademySqm, 1)}㎡`}.`);
            } else {
                const addedSqm = Math.round((ledgerDiagnosis.existingAcademySqm + areaSqm) * 100) / 100;
                const addedCap = Math.round(addedSqm / 1.9);
                floorNotes.push(`★ 건축물대장 기존 학원 합산 주의: 대장상 기존 학원 합계 ${fsNum(ledgerDiagnosis.existingAcademySqm, 1)}㎡ + 신규 ${fsNum(areaSqm, 1)}㎡ = 합산 ${fsNum(addedSqm, 1)}㎡(추정 약 ${addedCap}명, 기존 학원 호실 승계 시 중복 합산 제외) — ${addedSqm >= 500 ? '500㎡ 초과 시 [교육연구시설] 용도변경 필수!' : `500㎡ 기준 이내(잔여 ${fsNum(500 - addedSqm, 1)}㎡)`}${addedCap >= 300 ? ' · 타 학원 합산 300명 이상 다중이용업 해당 검토 필수!' : ''}`);
            }
        }
        if (hasInteriorRemodel) {
            floorNotes.push('인테리어·칸막이 공사 시: 천장까지 막는 실(룸) 구획마다 감지기·스프링클러 헤드 증설 및 피난구유도등 시인성 확보 필요 (밀폐구조 다중이용업소는 간이스프링클러 추가 의무).');
        }

        // 2. 영업 전 필수 서류 및 절차
        const preOpenDocs = [];
        const condPrefix = status === 'conditional' ? '[다중이용업 해당 시] ' : '';
        const needsMiniSprinklerMulti =
            (status === 'required' || status === 'conditional') &&
            (isBasement || biz.rule === 'postpartum' || (biz.rule === 'gosiwon' && !isDirect1F));

        if (ledgerDiagnosis && ledgerDiagnosis.isViolationBuilding) {
            preOpenDocs.push({
                name: '🚨 위반건축물 시정·해제 여부 사전 확인 (건축법 제79조)',
                when: '임대차 계약 체결 전 필수',
                detail: '건축물대장상 위반건축물 표기가 감지되었습니다. 시정명령 미이행 위반건축물은 지자체 영업허가·신고 제한 요청 및 다중이용업 완비증명·대출 반려 사유가 될 수 있으므로 계약 전 해소 가능 여부를 반드시 확인하세요.'
            });
        }

        if (status === 'required' || status === 'conditional') {
            preOpenDocs.push({
                name: `${condPrefix}안전시설등 설치(완공)신고서 & 완비증명서`,
                when: '인테리어 착공 전 설치신고 → 완공 후 영업 개시 전 발급',
                detail: '소방시설설계업자 도면 제출 → 시공 → 관할 소방서 현장확인 후 「안전시설등 완비증명서」 발급 (기존 업소 승계 시에도 내부구조·업종 변경 있으면 재발급 필요).'
            });
            preOpenDocs.push({
                name: `${condPrefix}방염성능검사 성적서 (방염필증)`,
                when: '실내장식물(합판·목재·커튼·카펫·벽지 등) 시공·완공신고 시',
                detail: '불연·준불연 재료 또는 방염처리된 자재 사용 필수(현장 방염처리 시 소방서 시료 채취·성능검사 합격 필요).'
            });
            preOpenDocs.push({
                name: `${condPrefix}화재배상책임보험 가입증명서`,
                when: '완공신고 및 영업 개시 전 의무 가입',
                detail: '「다중이용업소법 시행령」 제9조의3: 사망 피해자 1명당 1억 5천만 원 / 재산상 손해 사고 1건당 10억 원 범위 의무 가입 (미가입 시 법 제25조 300만 원 이하 과태료).'
            });
            preOpenDocs.push({
                name: `${condPrefix}다중이용업소 소방안전교육 이수증명서`,
                when: '완공신고 전(업주) · 종사 전(교육대상 종업원)',
                detail: '「다중이용업소법 시행규칙」 제5조: 소방서·한국소방안전원 교육(4시간 이내) 이수 — 업주 변경·지위승계 신고 시 허가관청 신고 수리 전까지 이수 필수.'
            });
            if (needsMiniSprinklerMulti) {
                preOpenDocs.push({
                    name: `${condPrefix}${biz.rule === 'postpartum' ? '스프링클러(600㎡↑) / 간이스프링클러(600㎡↓) · 자동화재속보설비' : '간이스프링클러 설비 완공 확인 (별표 1의2)'}`,
                    when: '영업 개시 전 필수 설치',
                    detail: biz.rule === 'postpartum'
                        ? '산후조리원은 「다중이용업소법 시행령」 별표 1의2 및 「소방시설법 시행령」 별표 4에 따라 600㎡ 미만 간이스프링클러·600㎡ 이상 스프링클러와 자동화재속보설비가 필수입니다.'
                        : `${isBasement ? '지하층 다중이용업 영업장' : biz.label}은(는) 「다중이용업소법 시행령」 별표 1의2에 따라 간이스프링클러설비(캐비닛형 포함) 미설치 시 완비증명서 발급이 불가합니다.`
                });
            }
            if (biz.rule === 'food') {
                preOpenDocs.push({
                    name: 'K급(주방용) 소화기 의무 비치',
                    when: '영업 개시 전 주방 비치',
                    detail: '「소화기구 및 자동소화장치의 화재안전성능기준(NFPC 101)」: 음식점·다중이용업소 주방 면적 25㎡ 미만은 K급 소화기 1대, 25㎡ 이상은 K급 1대 + 25㎡마다 분말소화기 추가 설치 필수.'
                });
            }
        } else if (status === 'special') {
            preOpenDocs.push({
                name: '스프링클러(병원 600㎡↑) / 간이스프링클러(입원실·인공신장실 의원) · 자동화재속보설비',
                when: '의료기관 개설신고·허가 전 (기존 의료기관 소급 유예 2026.12.31 만료)',
                detail: '「소방시설법 시행령」 별표 4: 입원실 또는 인공신장실이 있는 의원·치과·한의원은 간이스프링클러(입원실 보유 시 자동화재속보설비 추가), 병원급은 600㎡ 기준 스프링클러/간이스프링클러 및 속보설비가 필수입니다.'
            });
            preOpenDocs.push({
                name: '방염성능검사 성적서 (시행령 제30조 제1·3호) & 피난설비 점검',
                when: '인테리어 시공 완료 전',
                detail: '의료시설 및 의원·치과·한의원은 층수·면적 무관 방염대상물품(커튼·블라인드·합판 등) 설치 의무 대상이며 비상구·유도등·피난기구 점검이 필요합니다.'
            });
        } else {
            preOpenDocs.push({
                name: '소화기 비치 및 기존 소방설비(감지기·스프링클러·비상벨) 정상 작동 확인',
                when: '인테리어 완료 및 입주 전',
                detail: '연면적 33㎡ 이상 대상물은 각 층 및 33㎡ 이상 구획 거실별 소화기 비치(분말소화기 내용연수 10년) 및 인테리어 후 감지기·스프링클러 헤드 가림 여부 점검.'
            });
            if (biz.rule === 'clinic_outpatient' || biz.rule === 'fitness') {
                preOpenDocs.push({
                    name: `방염성능기준 이상 실내장식물(방염필증) 필수 (${biz.rule === 'clinic_outpatient' ? '의원·치과·한의원' : '체력단련장'})`,
                    when: '인테리어 자재 선정 및 시공 시',
                    detail: '「소방시설법 시행령」 제30조 제1호에 따라 층수·면적과 무관하게 커튼·블라인드·카펫·합판·벽지 등 방염대상물품 기준이 적용됩니다.'
                });
            }
            if (biz.rule === 'food') {
                preOpenDocs.push({
                    name: 'K급(주방용) 소화기 의무 비치 (1층 비대상 음식점 포함)',
                    when: '영업 개시 전 주방 비치',
                    detail: '「화재안전성능기준(NFPC 101)」: 지상 1층 다중이용업 예외 매장이라도 음식점 주방 25㎡ 미만은 K급 소화기 1대, 25㎡ 이상은 K급 1대 + 25㎡마다 분말소화기 추가 비치가 법적 의무입니다.'
                });
            }
            if ((isHighRise || isBuilding11PlusNonApt) && biz.rule !== 'clinic_outpatient' && biz.rule !== 'fitness') {
                preOpenDocs.push({
                    name: '방염대상물품 확인 (11층 이상 고층 · 시행령 제30조 제10호)',
                    when: '인테리어 자재 선정 및 시공 시',
                    detail: '11층 이상 건축물(아파트 제외)은 저층부 포함 모든 층이 업종과 무관하게 커튼·블라인드·합판·벽지 등 방염대상물품 기준이 법적 의무입니다.'
                });
            }
            if (biz.id === 'academy') {
                preOpenDocs.push({
                    name: '건축물대장 용도(500㎡ 합산) · 직통계단 2개소(3층↑ 200㎡↑) · 교육청 시설기준 확인',
                    when: '임대차 계약 체결 전',
                    detail: '동일 건축물 학원·교습소·직업훈련소 합계 500㎡ 이상 시 [교육연구시설](별표 1 카목), 「건축법 시행령」 제34조 제2항상 3층 이상 거실 합계 200㎡ 이상 시 직통계단 2개소 설치 여부를 사전 확인하세요.'
                });
            } else if (biz.id === 'study_cafe') {
                preOpenDocs.push({
                    name: '건축물대장 용도(제2종근생 독서실) · 직통계단 2개소(3층↑ 200㎡↑) 확인',
                    when: '임대차 계약 체결 전',
                    detail: '독서실은 「건축법 시행령」 별표 1 제4호 타목(제2종 근린생활시설)이며, 제34조 제2항상 3층 이상 거실 합계 200㎡ 이상 시 직통계단 2개소가 필수입니다.'
                });
            }
        }

        // 3. 점검 · 보고 · 게시 법정 기한 (원문 대조 완료)
        const deadlines = [];
        if (status === 'required' || status === 'conditional') {
            deadlines.push({ cycle: `${condPrefix}영업 개시 전`, title: '안전시설등 완비증명서 · 화재배상책임보험 · 신규교육', desc: '완비증명서 미발급·보험 미가입·교육 미이수 시 과태료(300만 원 이하) 및 행정처분 대상 (다중이용업소법 제25조)' });
            deadlines.push({ cycle: `${condPrefix}매 분기 1회 (연 4회)`, title: '다중이용업소 안전시설등 정기 안전점검', desc: '시행규칙 제14조·별지 제10호 세부점검표 작성 후 1년간 자체 보관 (건물 자체점검 실시 분기는 생략 가능)' });
            deadlines.push({ cycle: `${condPrefix}2년마다 1회`, title: '다중이용업소 소방안전 보수교육', desc: '신규·직전 보수교육 받은 날이 속하는 달의 마지막 날부터 2년 이내 1회 이상 이수 (시행규칙 제5조 제3항)' });
        }
        if (ledgerDiagnosis && ledgerDiagnosis.inspectionSchedule) {
            deadlines.push({
                cycle: `매년 ${ledgerDiagnosis.inspectionSchedule.approvalMonth}월 기준 (대장 사용승인일)`,
                title: '본 건축물 자체점검 기준월 (건축물대장 자동 산출)',
                desc: `${ledgerDiagnosis.inspectionSchedule.summary} (사용승인일 ${ledgerDiagnosis.inspectionSchedule.approvalFormatted} 기준 · 시행규칙 별표 3)`
            });
        }
        deadlines.push({ cycle: '사용 가능일 60일 이내', title: '특정소방대상물 최초점검 (신설 소방시설)', desc: '건축법 제22조에 따라 건축물을 사용할 수 있게 된 날부터 60일 이내 최초 종합점검 실시 (소방시설법 시행규칙 별표 3)' });
        deadlines.push({ cycle: '점검 종료 후 15일 이내', title: '건물 소방 자체점검(작동·종합) 결과 소방서 보고', desc: '공휴일·토요일 불산입 15일 이내 보고, 점검표 2년간 자체 보관 (시행규칙 제23조 · ★2027.03.05 시행예정 제23조 제2항 제3호로 관리업자 점검 시 자체점검 계약서 첨부 의무 신설)' });
        deadlines.push({ cycle: '보고 후 10일 이내 → 상시 게시', title: '자체점검기록표 출입구 게시 (2025.12.1 개정)', desc: '보고한 날부터 10일 이내 출입자가 쉽게 볼 수 있는 장소에 다음 점검기록표 작성·게시 전까지 상시 게시 (시행규칙 제25조)' });

        // 4. 중개대상물 확인·설명서[Ⅱ] (비주거용) 소방 칸 기재 문구 + 임대차 특약 문구
        const multiConfirmPhrase = (status === 'required')
            ? `입점 예정 업종(${biz.label}, ${floor.label}, 약 ${fsNum(areaSqm, 1)}㎡)은 다중이용업소 해당 대상이므로 영업 전 관할 소방서 안전시설등 완비증명서 발급·화재배상책임보험 가입·소방안전교육 이수${needsMiniSprinklerMulti ? '·간이스프링클러(또는 스프링클러) 설치' : ''} 필요 안내함.`
            : (status === 'conditional'
                ? `입점 예정 업종(${biz.label}, ${floor.label}, 약 ${fsNum(areaSqm, 1)}㎡)은 복합건축물·업종 신고 형태·방화구획 여부에 따라 다중이용업소 해당 가능성이 있으므로 계약·착공 전 관할 소방서 최종 확인 필요 안내함.`
                : (status === 'special'
                    ? `입원실·인공신장실 보유 의원 및 병원급 의료기관은 「소방시설법 시행령」 별표 4·제30조상 스프링클러(또는 간이스프링클러)·자동화재속보설비·방염 기준이 필수이므로 계약 전 건물 소방설비 수용 여부 관할 소방서 확인 필요 안내함.`
                    : `입점 예정 업종(${biz.label}, ${floor.label}, 약 ${fsNum(areaSqm, 1)}㎡)은 다중이용업소 비대상 구간이나, ${(biz.rule === 'clinic_outpatient' || biz.rule === 'fitness') ? '「소방시설법 시행령」 제30조 제1호 방염대상물품 기준 및 ' : (isBuilding11PlusNonApt ? '11층 이상 건축물 전 층 방염대상물품 기준(시행령 제30조 제10호) 및 ' : '')}인테리어 구획 변경 시 감지기·스프링클러·소화기 기준 확인 필요 안내함.`));

        const specialClause = (status === 'required' || status === 'conditional' || status === 'special' || (ledgerDiagnosis && ledgerDiagnosis.isViolationBuilding))
            ? `제○조(소방·인허가 특약) 본 임대차 목적물에 임차인의 예정 업종(${biz.label}) 개설을 위한 소방 안전시설등 완비증명서(또는 간이스프링클러·방염 등 필수 소방설비) 보완·설치 비용은 사전 협의된 범위로 하며, 건물 자체의 구조적 결함·위반건축물 등 임대인 귀책사유로 인허가 또는 완비증명 발급이 불가한 경우 본 계약은 무효로 하고 임대인은 수령한 계약금 전액을 임차인에게 반환한다.`
            : `제○조(소방설비 원상·보완 특약) 임차인이 인테리어 및 칸막이 구획 변경으로 인하여 감지기·스프링클러 헤드·유도등·방염대상물품 등 소방설비를 이설·증설·보완하는 경우 관계 법령에 적합하게 임차인 부담으로 시공하며, 건물 공용부 소방설비 자체의 하자는 임대인이 보수한다.`;

        const ledgerConfirmNote = (includeLedgerInOutputs && ledgerDiagnosis)
            ? ` [건축물대장 확인: ${[
                ledgerDiagnosis.totalFloor || '',
                ledgerDiagnosis.grossSqm > 0 ? `연면적 ${fsNum(ledgerDiagnosis.grossSqm, 1)}㎡` : '',
                ledgerDiagnosis.safetyClass || '',
                ledgerDiagnosis.isViolationBuilding ? '위반건축물 표기 감지(사전 확인 필수)' : '위반건축물 표기 없음',
                ledgerDiagnosis.inspectionSchedule ? `자체점검 기준 ${ledgerDiagnosis.inspectionSchedule.approvalMonth}월` : ''
            ].filter(Boolean).join(' / ')}]`
            : '';

        const confirmSheetText = [
            '[중개대상물 확인·설명서Ⅱ (비주거용 · 별지 제20호의2서식) — ⑨ 내부·외부 시설물의 상태(건축물) > 소방 칸 기재 예시]',
            '• 소화전 : [ ] 없음 / [ ] 있음 (위치: 현장 실사 후 직접 체크·기재)',
            '• 비상벨 : [ ] 없음 / [ ] 있음 (위치: 현장 실사 후 직접 체크·기재)',
            `• 추가 확인사항(비고) : 건물 내 소화기·자동화재탐지설비(감지기)·피난구유도등${(isHighRise || isMidHigh || isBuilding11PlusNonApt) ? '·스프링클러' : ''} 설치 현황을 현장 확인하였으며, ${multiConfirmPhrase}${ledgerConfirmNote}`,
            '',
            '[임대차 계약서 추천 특약 문구]',
            specialClause
        ].join('\n');

        // 5. 고객 브리핑 리포트(briefing.html / PPTX) 부착용 깔끔한 요약 텍스트
        const briefingTitle = `소방 · 다중이용업 사전 확인서 (${biz.label} · ${floor.label} · ${fsNum(areaSqm, 1)}㎡ / 약 ${fsNum(areaPyeong, 1)}평)`;
        const briefingLines = [
            `■ 판정 결과 : ${badgeText}`,
            `• 검토 기준 : ${biz.label} / ${floor.label} / 영업장 면적 약 ${fsNum(areaSqm, 1)}㎡(약 ${fsNum(areaPyeong, 1)}평)${academyCapacity > 0 ? ` · 추정 수용인원 약 ${academyCapacity}명(÷1.9㎡ 반올림)` : ''}`,
            `• 판단 근거 : ${reasonLines[0]}`,
            reasonLines[1] ? `• 추가 체크 : ${reasonLines[1]}` : '',
            floorNotes.length ? `• 층수·시공 유의 : ${floorNotes.join(' ')}` : '',
            ...(includeLedgerInOutputs && ledgerDiagnosis && ledgerDiagnosis.summaryLines.length > 0
                ? ['', '■ 건축물대장 기반 건물 전체 소방 진단', ...ledgerDiagnosis.summaryLines]
                : []),
            '',
            '■ 영업 전 확인 서류 · 설비',
            ...preOpenDocs.map((d, i) => `${i + 1}) ${d.name} (${d.when}) — ${d.detail}`),
            '',
            '■ 주요 법정 점검 · 보고 · 게시 기한',
            ...deadlines.map(d => `• [${d.cycle}] ${d.title} : ${d.desc}`),
            '',
            '※ 본 확인서는 국가법령정보센터 현행 「다중이용업소법」·「소방시설법」 원문 기준 중개 사전 검토용 참고자료이며, 실제 완비증명·설비 설치 의무는 건축물 기존 설비·방화구획·도면 실측에 따라 달라지므로 계약·착공 전 반드시 관할 소방서 최종 확인이 필요합니다.'
        ].filter(l => l !== null && l !== undefined);

        // 연속 빈 줄 정리
        const briefingBody = briefingLines.join('\n').replace(/\n{3,}/g, '\n\n').trim();

        const kakaoLedgerLine = (includeLedgerInOutputs && ledgerDiagnosis && !ledgerDiagnosis.isJeonyuOnly && !ledgerDiagnosis.isChonggwalOnly)
            ? `🏢 건축물대장 진단: ${[
                ledgerDiagnosis.totalFloor || '',
                ledgerDiagnosis.safetyClass || '',
                ledgerDiagnosis.isViolationBuilding ? '🚨위반건축물 감지' : '위반표기 없음',
                ledgerDiagnosis.inspectionSchedule ? `자체점검 ${ledgerDiagnosis.inspectionSchedule.approvalMonth}월 기준` : ''
            ].filter(Boolean).join(' | ')}`
            : '';

        const kakaoSummary = [
            `[최가네부동산 소방 · 다중이용업 사전 확인]`,
            p.address || p.title ? `📍 대상: ${[p.address, p.title].filter(Boolean).join(' · ')}` : '',
            `🏷️ 검토 조건: ${biz.label} | ${floor.label} | ${fsNum(areaSqm, 1)}㎡(약 ${fsNum(areaPyeong, 1)}평)`,
            `🚦 판정: ${badgeText}`,
            kakaoLedgerLine,
            '',
            `✅ 핵심 안내`,
            `• ${headline}`,
            ...preOpenDocs.slice(0, 3).map(d => `• 필요서류: ${d.name} (${d.when})`),
            `• 점검·게시: 자체점검 종료 15일 이내(공휴일·토요일 불산입) 소방서 보고, 보고 후 10일 이내 다음 점검까지 상시 게시${(status === 'required' || status === 'conditional') ? ' / 다중이용업 분기 1회 점검 · 2년마다 보수교육' : ''}`,
            '',
            `※ 참고용 사전 검토 자료이며 최종 의무는 계약·착공 전 관할 소방서 확인이 필요합니다.`,
            `최가네부동산공인중개사사무소 (대표 최이명 | 010-3548-4000)`
        ].filter(Boolean).join('\n');

        return {
            biz,
            floor,
            areaSqm,
            areaPyeong,
            academyCapacity,
            status,
            badgeText,
            headline,
            reasonLines,
            floorNotes,
            preOpenDocs,
            deadlines,
            specialClause,
            confirmSheetText,
            briefingTitle,
            briefingBody,
            kakaoSummary,
            ledgerDiagnosis: ledgerDiagnosis || null,
            includeLedgerInOutputs
        };
    }

    /**
     * 브리핑 매물 객체에서 원클릭으로 fireSafetyBrief 페이로드 생성
     */
    function buildFireSafetyBriefingPayload(item, bizTypeOverride, parsedLedgerOverride) {
        const inferred = inferFireInputsFromItem(item);
        const cachedLedger = parsedLedgerOverride ||
            (item && item.itemId && window._briefingLedgerCache && typeof window._briefingLedgerCache.get === 'function'
                ? window._briefingLedgerCache.get(item.itemId)
                : null);
        const ledgerDiag = cachedLedger && cachedLedger.ok && !cachedLedger.isLandUsePlan && !cachedLedger.isLandLedger
            ? analyzeBuildingLedgerFireSafety(cachedLedger.isJeonyu ? null : cachedLedger, cachedLedger.isJeonyu ? cachedLedger : null)
            : null;
        const res = evaluateFireSafetyCompliance({
            bizType: bizTypeOverride || inferred.bizType,
            floorType: inferred.floorType,
            areaSqm: inferred.areaSqm,
            address: inferred.address,
            title: inferred.title,
            hasOtherMultiInBuilding: Boolean(ledgerDiag && ledgerDiag.hasExistingMultiUseOrDorm),
            hasInteriorRemodel: true,
            ledgerDiagnosis: ledgerDiag,
            includeLedgerInOutputs: Boolean(ledgerDiag)
        });
        return {
            enabled: true,
            bizType: res.biz.id,
            floorType: res.floor.id,
            areaSqm: res.areaSqm,
            status: res.status,
            badge: res.badgeText,
            title: res.briefingTitle,
            body: res.briefingBody,
            specialClause: res.specialClause,
            confirmSheetText: res.confirmSheetText,
            updatedAt: new Date().toISOString().slice(0, 10)
        };
    }

    // =========================================================================
    // UI 마운트 (admin.html -> AI 중개 실무 -> 🔥 소방·완비증명 서브탭)
    // =========================================================================
    let _fsMountedId = '';
    let _fsLastResult = null;
    let _fsLastInput = null;
    let _fsPendingPrefill = null;
    let _fsPendingLedger = null;
    let _fsPostsCache = [];
    let _fsLedgerState = {
        buildingLedger: null,
        jeonyuLedger: null,
        fileNames: [],
        diagnosis: null,
        selectedChoiceId: '',
        includeInBriefing: true
    };

    function fsToast(msg) {
        if (typeof window.showToast === 'function') {
            window.showToast(msg);
        } else {
            alert(msg);
        }
    }

    function fsCopyText(text, label) {
        if (!text) return;
        const done = () => fsToast(`📋 ${label || '내용'}을(를) 클립보드에 복사했습니다.`);
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(() => {
                const ta = document.createElement('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                try { document.execCommand('copy'); } catch (_) {}
                ta.remove();
                done();
            });
        } else {
            const ta = document.createElement('textarea');
            ta.value = text;
            document.body.appendChild(ta);
            ta.select();
            try { document.execCommand('copy'); } catch (_) {}
            ta.remove();
            done();
        }
    }

    function buildBizSelectOptionsHtml(selectedId) {
        const groups = {};
        FIRE_BIZ_CATALOG.forEach(b => {
            if (!groups[b.group]) groups[b.group] = [];
            groups[b.group].push(b);
        });
        return Object.entries(groups).map(([g, list]) => {
            const opts = list.map(b => `<option value="${fsEsc(b.id)}" ${b.id === selectedId ? 'selected' : ''}>${fsEsc(b.label)}</option>`).join('');
            return `<optgroup label="${fsEsc(g)}">${opts}</optgroup>`;
        }).join('');
    }

    async function loadPostsForFireSafety() {
        try {
            if (typeof window.getPosts === 'function') {
                const list = await window.getPosts();
                if (Array.isArray(list)) {
                    _fsPostsCache = list.filter(p => p && (p.category === '매물리스트' || p.category === '매물' || p.address));
                }
            }
        } catch (_) {}
        const sel = document.getElementById('fs-post-select');
        if (!sel) return;
        const cur = sel.value;
        sel.innerHTML = `<option value="">-- 등록 매물에서 주소·층수·면적 자동 불러오기 (${_fsPostsCache.length}건 · 선택) --</option>` +
            _fsPostsCache.map((p, idx) => {
                const no = (String(p.title || '').match(/매물번호\s*[:：]?\s*(\d+)/) || String(p.content || '').match(/매물번호\s*[:：]?\s*(\d+)/) || [])[1] || '';
                const label = `${no ? `[#${no}] ` : ''}${String(p.title || p.address || '매물').slice(0, 52)}`;
                return `<option value="${idx}">${fsEsc(label)}</option>`;
            }).join('');
        if (cur) sel.value = cur;
    }

    function renderFireSafetyResult(res, input) {
        _fsLastResult = res;
        _fsLastInput = input;
        const out = document.getElementById('fs-result-box');
        if (!out) return;

        const toneMap = {
            required: {
                wrap: 'bg-rose-50 border-rose-300',
                badge: 'bg-rose-600 text-white',
                title: 'text-rose-900',
                icon: '🚨'
            },
            conditional: {
                wrap: 'bg-amber-50 border-amber-300',
                badge: 'bg-amber-600 text-white',
                title: 'text-amber-950',
                icon: '⚠️'
            },
            special: {
                wrap: 'bg-orange-50 border-orange-300',
                badge: 'bg-orange-600 text-white',
                title: 'text-orange-950',
                icon: '🏥'
            },
            general: {
                wrap: 'bg-emerald-50 border-emerald-300',
                badge: 'bg-emerald-700 text-white',
                title: 'text-emerald-950',
                icon: '✅'
            }
        };
        const t = toneMap[res.status] || toneMap.general;

        out.innerHTML = `
            <div class="space-y-4">
                <!-- 1. 핵심 판정 배너 -->
                <div class="rounded-2xl border-2 ${t.wrap} p-4 sm:p-5 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs sm:text-sm font-black ${t.badge}">
                            <span>${t.icon}</span>
                            <span>${fsEsc(res.badgeText)}</span>
                        </span>
                        <span class="text-xs font-bold text-slate-600 bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200">
                            ${fsEsc(res.biz.law)}
                        </span>
                    </div>
                    <h4 class="text-base sm:text-lg font-black ${t.title} leading-snug">${fsEsc(res.headline)}</h4>
                    <div class="flex flex-wrap gap-2 text-xs font-bold text-slate-700">
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">업종: ${fsEsc(res.biz.label)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">층수: ${fsEsc(res.floor.label)}</span>
                        <span class="px-2.5 py-1 rounded-lg bg-white border border-slate-200">면적: ${fsEsc(fsNum(res.areaSqm, 1))}㎡ (약 ${fsEsc(fsNum(res.areaPyeong, 1))}평)</span>
                        ${res.academyCapacity > 0 ? `<span class="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-900 border border-indigo-200">${res.biz.id === 'study_cafe' ? '독서실(학원법) 추정 수용인원' : '학원 추정 수용인원'}: 약 ${fsEsc(res.academyCapacity)}명 (÷1.9㎡ 반올림)</span>` : ''}
                    </div>
                    <ul class="space-y-1 text-xs sm:text-sm text-slate-800 leading-relaxed pt-1 list-disc pl-5">
                        ${res.reasonLines.map(r => `<li>${fsEsc(r)}</li>`).join('')}
                        ${res.floorNotes.map(n => `<li class="font-semibold text-slate-900">${fsEsc(n)}</li>`).join('')}
                    </ul>
                </div>

                <!-- 원클릭 실무 액션 바 -->
                <div class="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-900 text-white">
                    <button type="button" onclick="window.fsAttachCurrentToBriefing()" class="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer transition">
                        📑 고객 브리핑에 바로 붙이기
                    </button>
                    <button type="button" onclick="window.fsApplyClauseToContract()" class="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        ✍️ 계약서·특약에 넣기
                    </button>
                    <button type="button" onclick="window.fsCopyConfirmSheet()" class="px-3.5 py-2 rounded-lg bg-[#003891] hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        📝 확인·설명서 소방 칸 복사
                    </button>
                    <button type="button" onclick="window.fsCopyKakao()" class="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        💬 카톡·문자 요약 복사
                    </button>
                    <button type="button" onclick="window.fsPrintReport()" class="px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-white font-extrabold text-xs sm:text-sm cursor-pointer transition">
                        🖨️ 고객 전달용 A4 인쇄
                    </button>
                </div>

                <!-- 2. 영업 전 필요 서류 · 설비 + 3. 점검·보고·게시 기한 (2열 그리드) -->
                <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 min-w-0">
                        <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <h5 class="font-black text-sm sm:text-base text-[#0B2545]">📋 영업 전 필수 서류 · 설비 체크</h5>
                            <span class="text-[11px] font-bold text-slate-500">${res.preOpenDocs.length}개 항목</span>
                        </div>
                        <div class="space-y-2.5">
                            ${res.preOpenDocs.map((d, i) => `
                                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
                                    <div class="flex flex-wrap items-center justify-between gap-1.5">
                                        <span class="text-xs sm:text-sm font-black text-slate-900">${i + 1}. ${fsEsc(d.name)}</span>
                                        <span class="text-[11px] font-extrabold text-[#003891] bg-blue-50 px-2 py-0.5 rounded border border-blue-200">${fsEsc(d.when)}</span>
                                    </div>
                                    <p class="text-xs text-slate-700 leading-relaxed">${fsEsc(d.detail)}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>

                    <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                            <h5 class="font-black text-sm sm:text-base text-[#0B2545]">🗓️ 점검 · 보고 · 게시 법정 기한</h5>
                            <span class="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">2026.12 현행 · 2027.03 개정예고 반영</span>
                        </div>
                        <div class="space-y-2">
                            ${res.deadlines.map(d => `
                                <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                                    <div class="flex flex-wrap items-center gap-2">
                                        <span class="text-[11px] font-black text-white bg-[#0B2545] px-2 py-0.5 rounded">${fsEsc(d.cycle)}</span>
                                        <span class="text-xs sm:text-sm font-extrabold text-slate-900">${fsEsc(d.title)}</span>
                                    </div>
                                    <p class="text-xs text-slate-600 mt-1 leading-relaxed">${fsEsc(d.desc)}</p>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                <!-- 4. 중개대상물 확인·설명서[Ⅱ] 소방 칸 기재 문구 & 특약 -->
                <div class="bg-blue-50/60 rounded-2xl border border-blue-200 p-4 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <h5 class="font-black text-sm sm:text-base text-[#0B2545]">📝 중개대상물 확인·설명서[Ⅱ] (비주거용) 소방 칸 & 특약 문구</h5>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <button type="button" onclick="window.fsApplyClauseToContract()" class="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer">✍️ 계약서 특약에 넣기</button>
                            <button type="button" onclick="window.fsCopyConfirmSheet()" class="px-3 py-1 rounded-lg bg-[#003891] hover:bg-blue-800 text-white text-xs font-extrabold cursor-pointer">📋 문구 복사</button>
                        </div>
                    </div>
                    <pre class="text-xs sm:text-[13px] leading-relaxed text-slate-800 bg-white border border-blue-200/80 rounded-xl p-3 whitespace-pre-wrap font-sans overflow-x-auto">${fsEsc(res.confirmSheetText)}</pre>
                </div>

                <!-- 5. 법적 면책 안내 -->
                <p class="text-[11px] sm:text-xs text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-xl p-3">
                    ※ 본 화면은 「다중이용업소의 안전관리에 관한 특별법」·「소방시설 설치 및 관리에 관한 법률」 기준 중개 상담 사전 검토용 도구입니다.
                    실제 건축물의 기존 소방설비, 방화구획 분리, 내부 구조 변경 여부에 따라 결과가 달라질 수 있으므로 최종 의무 및 완비증명 가능 여부는 반드시 계약·착공 전 관할 소방서(대구소방안전본부·수성소방서 등)에서 확인하시기 바랍니다.
                </p>
            </div>
        `;
    }

    function getSelectedLedgerChoice() {
        const diag = _fsLedgerState.diagnosis;
        if (!diag || !Array.isArray(diag.floorChoices) || !_fsLedgerState.selectedChoiceId) return null;
        return diag.floorChoices.find(c => c.id === _fsLedgerState.selectedChoiceId) || null;
    }

    function computeOtherMultiAutoFlag(diag, choice) {
        if (!diag) return false;
        if (diag.hasDormitory) return true;
        const excludeIdx = (choice && choice.source === 'floor_row') ? choice.rawEntryIdx : -999;
        const hasOtherMulti = (diag.detectedMultiUses || []).some(d => (d.kind === 'multi' || d.kind === 'dormitory') && d.idx !== excludeIdx);
        if (hasOtherMulti) return true;
        // 타 학원 공존 (본 선택 행 외 다른 학원이 있거나, 전유부/신규 층 검토 시 건물 내 기존 학원이 존재하는 경우)
        const otherAcademies = (diag.academyRows || []).filter(a => a.idx !== excludeIdx);
        if (otherAcademies.length > 0) {
            const otherSqm = otherAcademies.reduce((s, a) => s + a.sqm, 0);
            const curSqm = Number(choice && choice.sqm) || 0;
            if (Math.round((otherSqm + curSqm) / 1.9) >= 300) return true;
        }
        return false;
    }

    function renderBuildingLedgerDiagnosisCard() {
        const box = document.getElementById('fs-ledger-report-box');
        if (!box) return;
        const diag = _fsLedgerState.diagnosis;
        if (!diag) {
            box.innerHTML = '';
            box.classList.add('hidden');
            return;
        }
        box.classList.remove('hidden');

        const violationBanner = diag.isViolationBuilding
            ? `<div class="p-3 rounded-xl bg-rose-600 text-white text-xs sm:text-sm font-black flex flex-wrap items-start gap-2">
                <span>🚨 위반건축물 표기 감지 (「건축법」 제79조 제2·4항)</span>
                <span class="font-semibold text-rose-100 text-xs">${fsEsc(diag.violationNote || '건축물대장상 위반건축물 표기가 확인되었습니다.')} — 시정명령 미이행 시 영업허가·신고 제한 요청 및 다중이용업 완비증명·대출 반려 리스크가 크므로 계약 전 해소 가능 여부를 반드시 확인하세요.</span>
               </div>`
            : (diag.violationHistoryCleared
                ? `<div class="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900">ℹ️ 과거 위반건축물 해제·말소 이력이 확인됩니다 (현행 상단 위반 표기 없음 · 발급일 최신 대장 재확인 권장)</div>`
                : '');

        const chonggwalGuide = diag.isChonggwalOnly
            ? `<div class="p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 font-bold leading-relaxed">
                ⚠️ <b>총괄표제부(단지 전체 합산)</b> 문서만 업로드되었습니다. 개별 동의 층수·층별 용도·소방안전관리 등급을 정확히 진단하려면 입점 예정 동의 <b>[집합건축물대장 표제부]</b>(및 <b>[전유부]</b>) PDF를 위 영역에 추가로 올려주세요.
               </div>`
            : '';

        const jeonyuGuide = diag.isJeonyuOnly
            ? `<div class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-[#0B2545] font-bold leading-relaxed">
                💡 <b>전유부(개별 호실)</b> 기준으로 층수·전용면적·용도를 자동 입력했습니다. 건물 전체 층수·연면적·사용승인일·소방안전관리자 등급·타 층 다중이용업소 공존 여부까지 함께 진단하려면 같은 건물의 <b>[집합건축물대장 표제부] PDF</b>를 위 영역에 추가로 올려주세요 (자동 병합됩니다).
               </div>`
            : '';

        const sprinklerNoteHtml = diag.sprinkler6fNote
            ? `<div class="p-2.5 rounded-xl border text-xs font-bold leading-relaxed ${diag.sprinkler6fNote.tone === 'amber' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-blue-50 border-blue-200 text-blue-950'}">
                💦 ${fsEsc(diag.sprinkler6fNote.text)}
               </div>`
            : '';

        const facilityChipsHtml = (diag.facilityChecks && diag.facilityChecks.length > 0)
            ? `<div class="space-y-1.5">
                <div class="text-[11px] font-black text-slate-600">🧯 건축물대장 수치 기준 현행 소방시설 · 방염 기준 대조 (소방시설법 시행령 별표 4 · 제30조)</div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${diag.facilityChecks.map(f => {
                        const cls = f.level === 'required'
                            ? 'bg-rose-50/80 border-rose-200 text-rose-950'
                            : (f.level === 'check' ? 'bg-amber-50/80 border-amber-200 text-amber-950' : 'bg-slate-50 border-slate-200 text-slate-800');
                        const tag = f.level === 'required' ? '현행기준' : (f.level === 'check' ? '현장확인' : '참고');
                        const tagCls = f.level === 'required' ? 'bg-rose-600 text-white' : (f.level === 'check' ? 'bg-amber-600 text-white' : 'bg-slate-600 text-white');
                        return `<div class="p-2 rounded-lg border ${cls} text-xs min-w-0">
                            <div class="flex items-center justify-between gap-1.5 mb-0.5">
                                <span class="font-black">${fsEsc(f.name)}</span>
                                <span class="px-1.5 py-0.5 rounded text-[10px] font-black shrink-0 ${tagCls}">${tag}</span>
                            </div>
                            <div class="text-[11px] opacity-90 leading-snug break-words">${fsEsc(f.detail)}</div>
                        </div>`;
                    }).join('')}
                </div>
                <div class="text-[11px] text-slate-600 leading-snug bg-white/80 rounded-lg border border-slate-200 px-2.5 py-1.5">
                    ⚖️ <b>기존 건축물 소급 제외 원칙 (「소방시설법」 제13조 제1·3항):</b> 위 항목은 현행 「소방시설법 시행령」 별표 4 기준 대조입니다. ${diag.permitDate ? `건축허가(${fsEsc(diag.permitDate.formatted)})` : (diag.approvalDate ? `사용승인(${fsEsc(diag.approvalDate.formatted)})` : '건축허가')} 이후 강화된 기준은 기존 건축물에 일괄 소급되지 않으나(의료·노유자 등 별도 소급 제외), <b>증축·용도변경 시에는 변경 시점 기준이 적용</b>되므로 실제 설치 여부는 건물 자체점검표·현장에서 반드시 확인하세요.
                </div>
               </div>`
            : '';

        const floorScanBullets = [];
        if (diag.detectedMultiUses.length > 0) {
            floorScanBullets.push(`<b>기존 다중이용업소·기숙사 (${diag.detectedMultiUses.length}건 자동 탐지):</b> ${diag.detectedMultiUses.map(d => `${fsEsc(d.floor)} ${fsEsc(d.use)}(${fsEsc(fsNum(d.sqm, 1))}㎡)`).join(', ')}`);
        } else if (!diag.isJeonyuOnly && !diag.isChonggwalOnly && diag.rawEntriesCount > 0) {
            floorScanBullets.push(`<b>기존 다중이용업소·기숙사:</b> 층별 현황 표기 기준 탐지된 업소 없음 (단, 대장에 '근린생활시설'로만 포괄 표기된 경우 실제 입점 업종 현장 확인 필요)`);
        }
        if (diag.existingAcademySqm > 0) {
            const rem = Math.round((500 - diag.existingAcademySqm) * 10) / 10;
            floorScanBullets.push(`<b>기존 학원·교습소 합계:</b> ${fsEsc(fsNum(diag.existingAcademySqm, 1))}㎡ (추정 약 ${fsEsc(diag.existingAcademyCap)}명) — ${rem > 0 ? `500㎡ 교육연구시설 전환까지 잔여 ${fsEsc(fsNum(rem, 1))}㎡` : '⚠️ 500㎡ 초과(교육연구시설 용도 필요)'}`);
        }
        if (diag.geunsaengSqm > 0) {
            floorScanBullets.push(`<b>근린생활시설 합계:</b> ${fsEsc(fsNum(diag.geunsaengSqm, 1))}㎡${diag.geunsaengSqm >= 1000 ? ' (≥ 1,000㎡ · 별표 4 마목 간이스프링클러 기준 충족)' : ''}`);
        }
        if (diag.flameRetardantUses.length > 0) {
            floorScanBullets.push(`<b>방염 의무 용도 층 (${diag.flameRetardantUses.length}건 · 시행령 제30조):</b> ${diag.flameRetardantUses.slice(0, 6).map(x => `${fsEsc(x.floor)} ${fsEsc(x.use)}`).join(', ')}${diag.flameRetardantUses.length > 6 ? ` 외 ${diag.flameRetardantUses.length - 6}건` : ''}`);
        }
        if (diag.twoStairFloors.length > 0) {
            floorScanBullets.push(`<b>직통계단 2개소 검토 층 (건축법 시행령 제34조 제2항):</b> ${diag.twoStairFloors.map(f => `${fsEsc(f.floor)}(${fsEsc(fsNum(f.sqm, 1))}㎡)`).join(', ')} — 복도·계단 제외 거실 합계 기준 현장 확인`);
        }

        const choiceSelectorHtml = (diag.floorChoices && diag.floorChoices.length > 0)
            ? `<div class="p-3 rounded-xl bg-white border border-blue-200 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center min-w-0">
                <span class="text-xs font-black text-[#003891] shrink-0">🎯 분석 대상 층 · 호실 선택</span>
                <select id="fs-ledger-choice-select" onchange="window.fsSelectLedgerChoice(this.value)" class="flex-1 min-w-0 rounded-lg border-blue-300 bg-blue-50/40 text-xs sm:text-sm font-extrabold px-3 py-2 text-slate-900">
                    ${diag.floorChoices.map(c => `<option value="${fsEsc(c.id)}" ${c.id === _fsLedgerState.selectedChoiceId ? 'selected' : ''}>${fsEsc(c.label)}</option>`).join('')}
                </select>
               </div>`
            : '';

        box.innerHTML = `
            <div class="rounded-2xl border-2 ${diag.isViolationBuilding ? 'border-rose-400 bg-rose-50/40' : 'border-blue-300 bg-blue-50/40'} p-4 space-y-3 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-blue-200/80">
                    <div class="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span class="px-2.5 py-0.5 rounded-full bg-[#0B2545] text-white text-xs font-black">🏢 건축물대장 자동 소방 진단</span>
                        <span class="px-2 py-0.5 rounded-full bg-white border border-blue-200 text-[#003891] text-[11px] font-extrabold">${fsEsc(diag.docKinds.join(' + '))}</span>
                        ${diag.hasMergedPair ? `<span class="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[11px] font-black">✓ 표제부+전유부 자동 병합</span>` : ''}
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-black ${diag.isViolationBuilding ? 'bg-rose-600 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                            ${diag.isViolationBuilding ? '🚨 위반건축물 감지' : '✅ 위반 표기 없음'}
                        </span>
                    </div>
                    <div class="flex flex-wrap items-center gap-2 shrink-0">
                        <label class="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 cursor-pointer select-none bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                            <input type="checkbox" id="fs-include-ledger-brief" ${_fsLedgerState.includeInBriefing ? 'checked' : ''} onchange="window.fsToggleLedgerInBriefing(this.checked)" class="w-3.5 h-3.5 rounded text-[#003891]" />
                            <span>브리핑·인쇄에 대장 진단 포함</span>
                        </label>
                        <button type="button" onclick="window.fsClearLedger()" class="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-300 text-[11px] font-extrabold cursor-pointer">🗑️ 대장 초기화</button>
                    </div>
                </div>

                ${violationBanner}
                ${chonggwalGuide}
                ${jeonyuGuide}

                ${!diag.isJeonyuOnly && !diag.isChonggwalOnly ? `
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                        <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1 min-w-0">
                            <div class="text-[11px] font-black text-slate-500">건물 개요 · 인허가일</div>
                            <div class="text-xs sm:text-sm font-black text-[#0B2545] break-words">${fsEsc(diag.buildingName || diag.address || '건축물대장')}</div>
                            <div class="text-[11px] text-slate-700 leading-snug">
                                ${diag.totalFloor ? `${fsEsc(diag.totalFloor)} · ` : ''}${diag.grossSqm > 0 ? `연면적 ${fsEsc(fsNum(diag.grossSqm, 1))}㎡` : ''}
                                ${diag.permitDate ? `<br/>허가일: <b>${fsEsc(diag.permitDate.formatted)}</b>` : ''}
                                ${diag.approvalDate ? `<br/>사용승인일: <b>${fsEsc(diag.approvalDate.formatted)}</b>` : ''}
                                ${diag.mechanicalParkingCount > 0 ? `<br/>기계식 주차: <b>${fsEsc(diag.mechanicalParkingCount)}대</b>` : ''}
                            </div>
                        </div>
                        <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1 min-w-0">
                            <div class="text-[11px] font-black text-slate-500">소방안전관리자 등급 (추정)</div>
                            <div class="text-xs sm:text-sm font-black text-[#003891] break-words">${fsEsc(diag.safetyClass || '-')}</div>
                            <div class="text-[11px] text-slate-600 leading-snug break-words">${fsEsc(diag.safetyClassReason || '')}</div>
                        </div>
                        <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1 min-w-0">
                            <div class="text-[11px] font-black text-slate-500">자체점검 기준월 (시행규칙 별표 3)</div>
                            <div class="text-xs sm:text-sm font-black text-emerald-800 break-words">
                                ${diag.inspectionSchedule ? `매년 ${fsEsc(diag.inspectionSchedule.approvalMonth)}월 기준` : '사용승인일 미기재'}
                            </div>
                            <div class="text-[11px] text-slate-600 leading-snug break-words">
                                ${diag.inspectionSchedule ? fsEsc(diag.inspectionSchedule.summary) : '건축물대장 2면 사용승인일 확인 필요'}
                                ${diag.inspectionSchedule && diag.inspectionSchedule.isNew60DayCheck ? '<br/><b class="text-rose-600">★ 신축 60일 이내 최초점검 대상 확인</b>' : ''}
                            </div>
                        </div>
                        <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1 min-w-0">
                            <div class="text-[11px] font-black text-slate-500">전 층 공존 · 합산 스캔 (${diag.rawEntriesCount}개 행)</div>
                            <div class="text-xs font-extrabold text-slate-900">
                                다중이용업·기숙사 ${diag.detectedMultiUses.length}건 / 기존 학원 ${fsEsc(fsNum(diag.existingAcademySqm, 1))}㎡
                            </div>
                            <div class="text-[11px] text-slate-600 leading-snug">
                                근생 합계 ${fsEsc(fsNum(diag.geunsaengSqm, 1))}㎡ · 직통계단 2개소 확인 층 ${diag.twoStairFloors.length}곳
                            </div>
                        </div>
                    </div>
                ` : ''}

                ${sprinklerNoteHtml}
                ${facilityChipsHtml}

                ${floorScanBullets.length > 0 ? `
                    <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-1 text-xs text-slate-800 leading-relaxed">
                        <div class="text-[11px] font-black text-slate-500 mb-1">📋 전 층 현황 교차 검증 요약</div>
                        ${floorScanBullets.map(b => `<div class="break-words">• ${b}</div>`).join('')}
                    </div>
                ` : ''}

                ${choiceSelectorHtml}
            </div>
        `;
    }

    function applyLedgerChoiceToForm(choiceId, silent) {
        const diag = _fsLedgerState.diagnosis;
        if (!diag) return;
        const choice = (diag.floorChoices || []).find(c => c.id === choiceId) || (diag.floorChoices || [])[0];
        if (!choice) {
            renderBuildingLedgerDiagnosisCard();
            runFireSafetyEvaluation();
            return;
        }
        _fsLedgerState.selectedChoiceId = choice.id;

        const bizEl = document.getElementById('fs-biz-select');
        const floorEl = document.getElementById('fs-floor-select');
        const sqmEl = document.getElementById('fs-area-sqm');
        const pyEl = document.getElementById('fs-area-py');
        const addrEl = document.getElementById('fs-addr-input');
        const titleEl = document.getElementById('fs-title-input');
        const otherMultiEl = document.getElementById('fs-other-multi');

        if (bizEl && choice.bizType) bizEl.value = choice.bizType;
        if (floorEl && choice.floorType) floorEl.value = choice.floorType;
        if (sqmEl && choice.sqm > 0) sqmEl.value = String(Math.round(choice.sqm * 10) / 10);
        if (pyEl && choice.sqm > 0) pyEl.value = String(Math.round((choice.sqm / PY_TO_SQM) * 100) / 100);
        if (addrEl) addrEl.value = diag.address || diag.roadAddress || '';
        if (titleEl) {
            const titleBits = [diag.buildingName, choice.floor, choice.hoName].filter(Boolean);
            titleEl.value = titleBits.join(' ');
        }
        if (otherMultiEl) {
            otherMultiEl.checked = computeOtherMultiAutoFlag(diag, choice);
        }

        renderBuildingLedgerDiagnosisCard();
        runFireSafetyEvaluation();
        if (!silent) {
            fsToast(`🏢 [${choice.floor}${choice.hoName ? ' ' + choice.hoName : ''}] ${choice.use || ''} (${fsNum(choice.sqm, 1)}㎡) 기준으로 즉시 판정했습니다.`);
        }
    }

    function applyParsedLedgerToFireTool(parsed, fileName, preservePair) {
        if (!parsed || !parsed.ok) return false;
        if (parsed.isLandUsePlan || parsed.isLandLedger) {
            fsToast('⚠️ 토지대장·토지이용계획확인원은 [🏛️ 업종 개설·인허가] 탭에서 용도지역·지목과 함께 자동 분석할 수 있습니다. 소방 진단은 [건축물대장(일반/표제부/전유부)] PDF를 올려주세요.');
            return false;
        }

        const newAddrKey = normalizeLedgerAddressKey(parsed.address || parsed.roadAddress);
        const curBldgKey = _fsLedgerState.buildingLedger ? normalizeLedgerAddressKey(_fsLedgerState.buildingLedger.address || _fsLedgerState.buildingLedger.roadAddress) : '';
        const curUnitKey = _fsLedgerState.jeonyuLedger ? normalizeLedgerAddressKey(_fsLedgerState.jeonyuLedger.address || _fsLedgerState.jeonyuLedger.roadAddress) : '';

        if (!preservePair) {
            _fsLedgerState.buildingLedger = null;
            _fsLedgerState.jeonyuLedger = null;
            _fsLedgerState.fileNames = [];
        }

        if (parsed.isJeonyu) {
            // 다른 건물 표제부가 남아있으면 자동 초기화하여 혼합 방지
            if (_fsLedgerState.buildingLedger && newAddrKey && curBldgKey && newAddrKey !== curBldgKey) {
                _fsLedgerState.buildingLedger = null;
                _fsLedgerState.fileNames = [];
            }
            _fsLedgerState.jeonyuLedger = parsed;
        } else {
            if (_fsLedgerState.jeonyuLedger && newAddrKey && curUnitKey && newAddrKey !== curUnitKey) {
                _fsLedgerState.jeonyuLedger = null;
                _fsLedgerState.fileNames = [];
            }
            _fsLedgerState.buildingLedger = parsed;
        }
        if (fileName && !_fsLedgerState.fileNames.includes(fileName)) {
            _fsLedgerState.fileNames.push(fileName);
        }

        _fsLedgerState.diagnosis = analyzeBuildingLedgerFireSafety(_fsLedgerState.buildingLedger, _fsLedgerState.jeonyuLedger);
        _fsLedgerState.includeInBriefing = true;
        if (_fsLedgerState.diagnosis) {
            const defId = _fsLedgerState.diagnosis.defaultChoiceId;
            applyLedgerChoiceToForm(defId, true);
        }
        return true;
    }

    function runFireSafetyEvaluation() {
        const bizType = (document.getElementById('fs-biz-select') || {}).value || 'academy';
        const floorType = (document.getElementById('fs-floor-select') || {}).value || '4_10f';
        const areaSqm = parseFloat((document.getElementById('fs-area-sqm') || {}).value) || 0;
        const address = ((document.getElementById('fs-addr-input') || {}).value || '').trim();
        const title = ((document.getElementById('fs-title-input') || {}).value || '').trim();
        const hasOtherMultiInBuilding = Boolean((document.getElementById('fs-other-multi') || {}).checked);
        const hasInteriorRemodel = Boolean((document.getElementById('fs-interior-remodel') || {}).checked);

        if (areaSqm <= 0) {
            fsToast('⚠️ 영업장 바닥면적(㎡ 또는 평)을 입력해 주세요.');
            return false;
        }
        const input = {
            bizType,
            floorType,
            areaSqm,
            address,
            title,
            hasOtherMultiInBuilding,
            hasInteriorRemodel,
            ledgerDiagnosis: _fsLedgerState.diagnosis || null,
            includeLedgerInOutputs: Boolean(_fsLedgerState.diagnosis && _fsLedgerState.includeInBriefing),
            selectedLedgerChoice: getSelectedLedgerChoice()
        };
        const res = evaluateFireSafetyCompliance(input);
        renderFireSafetyResult(res, input);
        return true;
    }

    function applyPrefillToDom(data) {
        if (!data) return;
        const bizEl = document.getElementById('fs-biz-select');
        const floorEl = document.getElementById('fs-floor-select');
        const sqmEl = document.getElementById('fs-area-sqm');
        const pyEl = document.getElementById('fs-area-py');
        const addrEl = document.getElementById('fs-addr-input');
        const titleEl = document.getElementById('fs-title-input');

        if (bizEl && data.bizType) bizEl.value = data.bizType;
        if (floorEl && data.floorType) floorEl.value = data.floorType;
        if (sqmEl && data.areaSqm > 0) sqmEl.value = String(Math.round(data.areaSqm * 10) / 10);
        if (pyEl && data.areaSqm > 0) pyEl.value = String(Math.round((data.areaSqm / PY_TO_SQM) * 100) / 100);
        if (addrEl && data.address !== undefined) addrEl.value = data.address;
        if (titleEl && data.title !== undefined) titleEl.value = data.title;
        runFireSafetyEvaluation();
    }

    function mountFireSafetyCheckerTool(mountId) {
        const container = document.getElementById(mountId || 'bs-firesafety-mount');
        if (!container) return;
        _fsMountedId = mountId || 'bs-firesafety-mount';

        container.innerHTML = `
            <div class="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-card-soft p-4 sm:p-6 space-y-5 overflow-x-hidden">
                <div class="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
                    <div class="space-y-1 min-w-0 flex-1">
                        <div class="flex flex-wrap items-center gap-2">
                            <span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-black">
                                <span>🔥 2026.12 최신 소방법 · 다중이용업소법 즉시 판정 (0원 자체 내장)</span>
                            </span>
                            <button type="button" id="fs-law-check-btn" onclick="window.fsCheckLatestFireLaws()" class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-[#0B2545] hover:text-[#003891] border border-slate-300 text-xs font-extrabold cursor-pointer transition">
                                <span>⚖️ 최신 법령 개정일 실시간 확인</span>
                            </button>
                        </div>
                        <h3 class="text-lg sm:text-xl font-black text-[#0B2545] dark:text-white">
                            소방 · 다중이용업 완비증명 판정기 &amp; 건축물대장 PDF 자동 진단
                        </h3>
                        <p class="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                            <b>건축물대장 PDF(일반·표제부·전유부)를 올리면</b> 위반건축물 여부·소방안전관리자 등급·스프링클러/옥내소화전/방염·자체점검월·건물 내 타 다중이용업소 및 학원 합산 면적을 0원으로 즉시 자동 진단하고, 고객 브리핑·PPTX·계약서 특약에 1클릭으로 반영합니다.
                        </p>
                    </div>
                </div>
                <div id="fs-law-status-box" class="hidden"></div>

                <!-- 건축물대장 PDF 0원 자동 소방 진단 업로더 (드래그&드롭 + 표제부·전유부 동시/순차 병합 지원) -->
                <div id="fs-ledger-dropzone"
                     ondragover="event.preventDefault(); this.classList.add('border-[#003891]','bg-blue-50');"
                     ondragleave="this.classList.remove('border-[#003891]','bg-blue-50');"
                     ondrop="event.preventDefault(); this.classList.remove('border-[#003891]','bg-blue-50'); window.fsHandleLedgerFiles(event.dataTransfer && event.dataTransfer.files);"
                     class="p-4 rounded-2xl border-2 border-dashed border-blue-300 bg-gradient-to-r from-[#f0f6ff] to-slate-50 transition space-y-2.5 min-w-0">
                    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div class="space-y-0.5 min-w-0">
                            <div class="flex flex-wrap items-center gap-1.5">
                                <span class="text-sm font-black text-[#0B2545]">📄 건축물대장 PDF 업로드 → 0원 즉시 소방 진단</span>
                                <span class="px-2 py-0.5 rounded-full bg-blue-100 text-[#003891] text-[10px] font-black">표제부 + 전유부 동시/추가 병합 지원</span>
                            </div>
                            <p class="text-[11px] sm:text-xs text-slate-600 leading-snug">
                                정부24·세움터에서 저장한 <b>일반건축물대장 / 집합건축물대장(표제부·전유부)</b> PDF를 여기에 끌어다 놓거나 클릭해 선택하세요. (서버 전송 없이 브라우저에서 즉시 분석)
                            </p>
                        </div>
                        <label class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#003891] hover:bg-blue-800 text-white text-xs sm:text-sm font-black cursor-pointer shadow-xs shrink-0 transition">
                            <span>📂 건축물대장 PDF 선택</span>
                            <input type="file" id="fs-ledger-file-input" accept=".pdf,application/pdf" multiple class="hidden" onchange="window.fsHandleLedgerFiles(this.files); this.value='';" />
                        </label>
                    </div>
                    <div id="fs-ledger-upload-status" class="hidden text-xs font-bold text-[#003891]"></div>
                </div>

                <!-- 건축물대장 자동 소방 진단 리포트 영역 -->
                <div id="fs-ledger-report-box" class="hidden"></div>

                <!-- 등록 매물 1클릭 불러오기 -->
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row gap-2 items-stretch sm:items-center min-w-0">
                    <span class="text-xs font-black text-[#0B2545] shrink-0">📂 매물 DB 불러오기</span>
                    <select id="fs-post-select" onchange="window.fsLoadSelectedPost(this.value)" class="flex-1 min-w-0 rounded-lg border-slate-300 bg-white text-xs sm:text-sm font-bold px-3 py-2 text-slate-900">
                        <option value="">-- 등록 매물에서 주소·층수·면적 자동 불러오기 (선택) --</option>
                    </select>
                    <button type="button" onclick="window.fsRefreshPostList()" class="px-3 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold text-slate-700 shrink-0 cursor-pointer">🔄 목록 갱신</button>
                </div>

                <!-- 입력 폼 (업종 · 층수 · 면적 ㎡↔평 양방향 환산) -->
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div class="space-y-1 min-w-0">
                        <label for="fs-biz-select" class="block text-xs font-black text-slate-700">1. 입점 예정 업종</label>
                        <select id="fs-biz-select" onchange="window.runFireSafetyEvaluation()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold px-3 py-2.5 text-slate-900">
                            ${buildBizSelectOptionsHtml('academy')}
                        </select>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="fs-floor-select" class="block text-xs font-black text-slate-700">2. 영업장 층수</label>
                        <select id="fs-floor-select" onchange="window.runFireSafetyEvaluation()" class="w-full rounded-xl border-slate-300 bg-white text-sm font-bold px-3 py-2.5 text-slate-900">
                            ${FLOOR_OPTIONS.map(f => `<option value="${fsEsc(f.id)}" ${f.id === '4_10f' ? 'selected' : ''}>${fsEsc(f.label)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="fs-area-sqm" class="block text-xs font-black text-slate-700">3. 바닥면적 (㎡ · 법정 기준)</label>
                        <div class="flex items-center gap-1.5">
                            <input type="number" step="0.1" min="1" id="fs-area-sqm" value="306.6" oninput="window.fsSyncArea('sqm')" class="w-full min-w-0 rounded-xl border-slate-300 bg-white text-sm font-black px-3 py-2.5 text-slate-900" />
                            <span class="text-xs font-black text-slate-600 shrink-0">㎡</span>
                        </div>
                    </div>
                    <div class="space-y-1 min-w-0">
                        <label for="fs-area-py" class="block text-xs font-black text-slate-700">바닥면적 (평 · 자동 환산)</label>
                        <div class="flex items-center gap-1.5">
                            <input type="number" step="0.1" min="0.5" id="fs-area-py" value="92.75" oninput="window.fsSyncArea('py')" class="w-full min-w-0 rounded-xl border-slate-300 bg-white text-sm font-black px-3 py-2.5 text-slate-900" />
                            <span class="text-xs font-black text-slate-600 shrink-0">평</span>
                        </div>
                    </div>
                </div>

                <!-- 선택 정보 & 세부 조건 -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input type="text" id="fs-addr-input" onchange="window.runFireSafetyEvaluation()" placeholder="매물 소재지 (선택 · 예: 대구 수성구 만촌동 1036-2)" class="w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold px-3 py-2 text-slate-900" />
                    <input type="text" id="fs-title-input" onchange="window.runFireSafetyEvaluation()" placeholder="건물명 · 호실 (선택 · 예: 수성엠비션타워 9층)" class="w-full min-w-0 rounded-xl border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold px-3 py-2 text-slate-900" />
                </div>

                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
                        <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                            <input type="checkbox" id="fs-other-multi" onchange="window.runFireSafetyEvaluation()" class="w-4 h-4 rounded text-rose-600" />
                            <span>같은 건물에 다른 다중이용업소·기숙사·타 학원 공존 (학원 복합 판정)</span>
                        </label>
                        <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
                            <input type="checkbox" id="fs-interior-remodel" checked onchange="window.runFireSafetyEvaluation()" class="w-4 h-4 rounded text-[#003891]" />
                            <span>입주 시 인테리어 · 칸막이 구획 공사 예정</span>
                        </label>
                    </div>
                    <button type="button" onclick="window.runFireSafetyEvaluation()" class="px-5 py-2.5 rounded-xl bg-[#0B2545] hover:bg-slate-800 text-white font-black text-sm cursor-pointer shadow-xs shrink-0">
                        🔥 소방 · 완비증명 즉시 판정
                    </button>
                </div>

                <!-- 결과 영역 -->
                <div id="fs-result-box"></div>
            </div>
        `;

        loadPostsForFireSafety();
        if (_fsPendingLedger) {
            const pend = _fsPendingLedger;
            _fsPendingLedger = null;
            applyParsedLedgerToFireTool(pend.parsed, pend.fileName || '', false);
            if (pend.secondary) applyParsedLedgerToFireTool(pend.secondary, '', true);
            if (_fsPendingPrefill) {
                const d = _fsPendingPrefill;
                _fsPendingPrefill = null;
                applyPrefillToDom(d);
            }
        } else if (_fsPendingPrefill) {
            const d = _fsPendingPrefill;
            _fsPendingPrefill = null;
            applyPrefillToDom(d);
        } else if (_fsLedgerState.diagnosis) {
            renderBuildingLedgerDiagnosisCard();
            runFireSafetyEvaluation();
        } else {
            runFireSafetyEvaluation();
        }
    }

    function openFireSafetyWithItem(item, parsedLedger) {
        if (typeof window.openPermitCheckerWithItem === 'function') {
            window.openPermitCheckerWithItem(item, parsedLedger);
            return;
        }
        const inferred = inferFireInputsFromItem(item);
        const ledger = parsedLedger ||
            (item && item.itemId && window._briefingLedgerCache && typeof window._briefingLedgerCache.get === 'function'
                ? window._briefingLedgerCache.get(item.itemId)
                : null);
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('permit');
        const validLedger = ledger && ledger.ok && !ledger.isLandUsePlan && !ledger.isLandLedger ? ledger : null;
        if (document.getElementById('fs-biz-select')) {
            if (validLedger) {
                applyParsedLedgerToFireTool(validLedger, '', false);
                applyPrefillToDom(inferred);
            } else {
                window.fsClearLedger(true);
                applyPrefillToDom(inferred);
            }
        } else {
            _fsPendingPrefill = inferred;
            _fsPendingLedger = validLedger ? { parsed: validLedger, fileName: '' } : null;
        }
    }

    function openFireSafetyWithLedger(parsedLedger, fileName, secondaryLedger) {
        if (!parsedLedger || !parsedLedger.ok || parsedLedger.isLandUsePlan || parsedLedger.isLandLedger) {
            fsToast('⚠️ 유효한 건축물대장 PDF 분석 결과가 아닙니다.');
            return;
        }
        const sec = secondaryLedger && secondaryLedger.ok && !secondaryLedger.isLandUsePlan && !secondaryLedger.isLandLedger ? secondaryLedger : null;
        if (typeof window.openPermitCheckerWithDocs === 'function') {
            window.openPermitCheckerWithDocs({
                buildingLedger: parsedLedger.isJeonyu ? sec : parsedLedger,
                jeonyuLedger: parsedLedger.isJeonyu ? parsedLedger : sec,
                fileNames: fileName ? [fileName] : []
            });
            return;
        }
        if (typeof window.showAdminTab === 'function') window.showAdminTab('suite');
        if (typeof window.switchBrokerSuiteSubTab === 'function') window.switchBrokerSuiteSubTab('permit');
        if (document.getElementById('fs-biz-select')) {
            applyParsedLedgerToFireTool(parsedLedger, fileName || '', false);
            if (sec) applyParsedLedgerToFireTool(sec, '', true);
            fsToast(`🏢 [${parsedLedger.docKind || '건축물대장'}${sec ? ' + ' + (sec.docKind || '전유부') : ''}] 소방 자동 진단을 완료했습니다!`);
        } else {
            _fsPendingLedger = { parsed: parsedLedger, fileName: fileName || '', secondary: sec };
            _fsPendingPrefill = null;
        }
    }

    window.fsHandleLedgerFiles = async function (fileList) {
        const files = Array.from(fileList || []).filter(f => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '')));
        if (files.length === 0) {
            fsToast('⚠️ 정부24·세움터에서 저장한 건축물대장 PDF 파일을 선택해 주세요.');
            return;
        }
        if (typeof window.parseKoreanBuildingLedgerPdf !== 'function') {
            fsToast('⚠️ 건축물대장 PDF 파싱 엔진을 불러오지 못했습니다. 페이지를 새로고침해 주세요.');
            return;
        }

        const statusEl = document.getElementById('fs-ledger-upload-status');
        if (statusEl) {
            statusEl.classList.remove('hidden');
            statusEl.textContent = `⏳ 건축물대장 PDF ${files.length}건에서 층수·연면적·사용승인일·위반여부·전 층 용도를 추출하고 있습니다...`;
        }

        let successCount = 0;
        const errors = [];
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            try {
                const parsed = await window.parseKoreanBuildingLedgerPdf(file);
                if (!parsed || !parsed.ok) {
                    errors.push(`${file.name}: ${(parsed && parsed.error) || '분석 실패'}`);
                    continue;
                }
                if (parsed.isLandUsePlan || parsed.isLandLedger) {
                    errors.push(`${file.name}: 토지대장·토지이용계획확인원은 [🏛️ 업종 개설·인허가] 탭에서 자동 분석할 수 있습니다. 소방 진단은 건축물대장 PDF를 올려주세요.`);
                    continue;
                }
                // 같은 건물 표제부+전유부 동시/순차 업로드 시 자동 병합(preservePair=true)
                const ok = applyParsedLedgerToFireTool(parsed, file.name, true);
                if (ok) successCount++;
            } catch (err) {
                errors.push(`${file.name}: ${err && err.message ? err.message : 'PDF 분석 오류'}`);
            }
        }

        if (statusEl) {
            if (successCount > 0) {
                const diag = _fsLedgerState.diagnosis;
                statusEl.textContent = `✅ 분석 완료: ${diag ? diag.docKinds.join(' + ') : ''}${diag && diag.buildingName ? ` · ${diag.buildingName}` : ''}${errors.length ? ` (제외 ${errors.length}건)` : ''}`;
            } else {
                statusEl.textContent = `⚠️ ${errors[0] || '건축물대장 PDF를 읽지 못했습니다.'}`;
            }
        }

        if (successCount > 0) {
            const diag = _fsLedgerState.diagnosis;
            fsToast(`🏢 건축물대장(${diag ? diag.docKinds.join(' + ') : ''}) 소방 진단을 완료했습니다!`);
        } else if (errors.length > 0) {
            fsToast(`⚠️ ${errors[0]}`);
        }
    };

    window.fsSelectLedgerChoice = function (choiceId) {
        applyLedgerChoiceToForm(choiceId, false);
    };

    window.fsToggleLedgerInBriefing = function (checked) {
        _fsLedgerState.includeInBriefing = Boolean(checked);
        runFireSafetyEvaluation();
    };

    window.fsClearLedger = function (silent) {
        _fsLedgerState = {
            buildingLedger: null,
            jeonyuLedger: null,
            fileNames: [],
            diagnosis: null,
            selectedChoiceId: '',
            includeInBriefing: true
        };
        const statusEl = document.getElementById('fs-ledger-upload-status');
        if (statusEl) {
            statusEl.textContent = '';
            statusEl.classList.add('hidden');
        }
        renderBuildingLedgerDiagnosisCard();
        if (!silent) {
            runFireSafetyEvaluation();
            fsToast('🗑️ 업로드된 건축물대장 진단 정보를 초기화했습니다.');
        }
    };

    window.fsSyncArea = function (source) {
        const sqmEl = document.getElementById('fs-area-sqm');
        const pyEl = document.getElementById('fs-area-py');
        if (!sqmEl || !pyEl) return;
        let validVal = 0;
        if (source === 'sqm') {
            validVal = parseFloat(sqmEl.value) || 0;
            pyEl.value = validVal > 0 ? String(Math.round((validVal / PY_TO_SQM) * 100) / 100) : '';
        } else {
            validVal = parseFloat(pyEl.value) || 0;
            sqmEl.value = validVal > 0 ? String(Math.round((validVal * PY_TO_SQM) * 10) / 10) : '';
        }
        // 입력 도중 지웠을 때는 토스트를 띄우지 않고 숫자 입력을 조용히 대기
        if (validVal > 0) {
            runFireSafetyEvaluation();
        }
    };

    window.fsRefreshPostList = loadPostsForFireSafety;

    window.fsLoadSelectedPost = function (idxStr) {
        if (idxStr === '' || idxStr == null) return;
        const post = _fsPostsCache[Number(idxStr)];
        if (!post) return;
        // 다른 매물 선택 시 이전 건축물대장 진단 정보가 섞이지 않도록 초기화
        if (_fsLedgerState.diagnosis) {
            window.fsClearLedger(true);
        }
        const inferred = inferFireInputsFromItem(post);
        applyPrefillToDom(inferred);
        fsToast(`📂 매물 정보(${inferred.bizType ? getBizDef(inferred.bizType).label : ''} · ${fsNum(inferred.areaSqm, 1)}㎡)를 불러와 즉시 판정했습니다.`);
    };

    window.fsCopyConfirmSheet = function () {
        if (!runFireSafetyEvaluation() || !_fsLastResult) return;
        fsCopyText(_fsLastResult.confirmSheetText, '중개대상물 확인·설명서 소방 칸 및 특약 문구');
    };

    window.fsCopyKakao = function () {
        if (!runFireSafetyEvaluation() || !_fsLastResult) return;
        fsCopyText(_fsLastResult.kakaoSummary, '카카오톡·문자 소방 확인 요약');
    };

    window.fsApplyClauseToContract = function () {
        if (!runFireSafetyEvaluation() || !_fsLastResult) return;
        const inp = _fsLastInput || {};
        if (typeof window.choiApplyFireSafetyClauseToContract === 'function') {
            window.choiApplyFireSafetyClauseToContract(_fsLastResult.specialClause, {
                address: inp.address || '',
                title: inp.title || '',
                floorLabel: _fsLastResult.floor.label,
                areaSqm: _fsLastResult.areaSqm,
                areaPyeong: _fsLastResult.areaPyeong
            });
        } else {
            fsCopyText(_fsLastResult.specialClause, '임대차 계약서 소방 특약 문구');
        }
    };

    window.fsAttachCurrentToBriefing = function () {
        if (!runFireSafetyEvaluation() || !_fsLastResult) return;
        const inp = _fsLastInput || {};
        if (typeof window.choiAttachFireSafetyToBriefing === 'function') {
            window.choiAttachFireSafetyToBriefing({
                bizType: _fsLastResult.biz.id,
                floorType: _fsLastResult.floor.id,
                floorLabel: _fsLastResult.floor.label,
                areaSqm: _fsLastResult.areaSqm,
                areaPyeong: _fsLastResult.areaPyeong,
                address: inp.address || '',
                itemTitle: inp.title || '',
                status: _fsLastResult.status,
                badge: _fsLastResult.badgeText,
                title: _fsLastResult.briefingTitle,
                body: _fsLastResult.briefingBody,
                specialClause: _fsLastResult.specialClause,
                confirmSheetText: _fsLastResult.confirmSheetText
            });
        } else {
            fsCopyText(_fsLastResult.briefingBody, '브리핑용 소방 확인서 내용');
        }
    };

    window.fsCheckLatestFireLaws = async function () {
        const box = document.getElementById('fs-law-status-box');
        const btn = document.getElementById('fs-law-check-btn');
        if (!box) return;
        box.classList.remove('hidden');
        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<span>⏳ 국가법령정보센터 조회 중...</span>';
        }
        box.innerHTML = '<div class="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600">⚖️ 국가법령정보센터(law.go.kr)에서 5대 핵심 소방·다중이용업 법령의 최신 시행일·개정예정을 대조하고 있습니다...</div>';

        const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
        const checks = [];
        let failCount = 0;

        for (const base of FIRE_LAW_BASELINE) {
            try {
                const res = await fetch('/api/config?action=law-search', {
                    method: 'POST',
                    headers: Object.assign({ 'Content-Type': 'application/json' }, authHeaders),
                    body: JSON.stringify({
                        action: 'law-search',
                        tool: 'get_law_info',
                        args: { law_name: base.lawName }
                    }),
                    cache: 'no-store'
                });
                const payload = await res.json().catch(() => ({}));
                if (!res.ok || !payload.ok || !payload.data) {
                    throw new Error(payload.error || `HTTP ${res.status}`);
                }
                const d = payload.data;
                const cur = d['현행_시행본'] || d['현행'] || {};
                const liveEff = String(cur['시행일자'] || d['시행일자'] || '').replace(/[^0-9]/g, '');
                const liveProm = String(cur['공포번호'] || d['공포번호'] || '').trim();
                const liveMst = String(cur.mst || d.mst || '').trim();
                const liveUp = Array.isArray(d['시행예정']) ? d['시행예정'] : [];
                const baseUpKeys = new Set((base.upcoming || []).map(u => `${u.effectiveDate}|${u.promulgationNo}`));
                const newUp = liveUp.filter(u => {
                    const eff = String(u['시행일자'] || '').replace(/[^0-9]/g, '');
                    const pno = String(u['공포번호'] || '').trim();
                    return eff && !baseUpKeys.has(`${eff}|${pno}`);
                });
                const changed = Boolean(
                    (liveEff && liveEff !== base.effectiveDate) ||
                    (liveProm && liveProm !== base.promulgationNo) ||
                    (liveMst && liveMst !== base.mst) ||
                    newUp.length > 0
                );
                checks.push({ base, ok: true, liveEff, liveProm, liveUp, newUp, changed });
            } catch (err) {
                failCount++;
                checks.push({ base, ok: false, error: err.message || '조회 오류', changed: false });
            }
        }

        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<span>⚖️ 최신 법령 개정일 실시간 확인</span>';
        }

        const changedCount = checks.filter(c => c.changed).length;
        const okCount = checks.filter(c => c.ok).length;
        const wrapCls = changedCount > 0
            ? 'bg-amber-50 border-amber-300'
            : (okCount === 0 ? 'bg-slate-50 border-slate-300' : 'bg-emerald-50 border-emerald-200');
        const headTxt = changedCount > 0
            ? `🚨 ${changedCount}개 소방 법령에 신규 개정/시행예정이 감지되었습니다! (기준 업데이트 권장)`
            : (okCount === 0
                ? 'ℹ️ 실시간 법령 서버 응답을 불러오지 못했습니다 (내장 2026.12.11 기준선으로 정상 판정 가능)'
                : `✅ 국가법령정보센터 5대 소방 법령 모두 현행 기준선(2026.12.11)과 일치합니다!${failCount > 0 ? ` (${failCount}건 일시 지연)` : ''}`);

        box.innerHTML = `
            <div class="rounded-xl border ${wrapCls} p-3.5 space-y-2 text-xs">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="font-black text-slate-900">${fsEsc(headTxt)}</span>
                    <button type="button" onclick="document.getElementById('fs-law-status-box').classList.add('hidden')" class="text-[11px] font-bold text-slate-500 hover:text-slate-800 cursor-pointer">닫기 ✕</button>
                </div>
                <div class="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    ${checks.map(c => {
                        const stBadge = !c.ok
                            ? `<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-bold">지연</span>`
                            : (c.changed
                                ? `<span class="px-1.5 py-0.5 rounded bg-rose-600 text-white font-black">변동감지</span>`
                                : `<span class="px-1.5 py-0.5 rounded bg-emerald-600 text-white font-bold">최신일치</span>`);
                        const detail = !c.ok
                            ? `내장 기준 ${fsFmtYmd(c.base.effectiveDate)} (제${c.base.promulgationNo}호)`
                            : `시행 ${fsFmtYmd(c.liveEff)} (제${c.liveProm}호)${c.liveUp.length ? ` · 예정 ${c.liveUp.map(u => fsFmtYmd(u['시행일자'])).join(', ')}` : ''}`;
                        return `
                            <div class="flex flex-wrap items-center justify-between gap-1 bg-white/90 rounded-lg border border-slate-200 px-2.5 py-1.5">
                                <span class="font-extrabold text-slate-800 truncate">${fsEsc(c.base.lawName)}</span>
                                <span class="inline-flex items-center gap-1.5 text-[11px] text-slate-600 shrink-0">${fsEsc(detail)} ${stBadge}</span>
                            </div>
                        `;
                    }).join('')}
                </div>
                <div class="text-[11px] text-slate-600 leading-relaxed">
                    🗓️ <b>자동 감시 작동 중:</b> 매주 월요일 07:47(KST) GitHub 자동 감시봇이 5대 소방 법령 개정 여부를 자동 대조해 변경 시 이메일·GitHub 이슈로 즉시 알려드립니다. (★ 2027.03.05 시행예정: 소방시설법 시행규칙 제23조 자체점검 계약서 첨부 의무 추적 중)
                </div>
            </div>
        `;
    };

    window.fsPrintReport = function () {
        if (!runFireSafetyEvaluation() || !_fsLastResult) return;
        const r = _fsLastResult;
        const inp = _fsLastInput || {};
        const today = new Date().toISOString().slice(0, 10);
        const w = window.open('', '_blank', 'width=860,height=980');
        if (!w) {
            fsToast('⚠️ 팝업 차단을 해제한 뒤 다시 인쇄를 눌러 주세요.');
            return;
        }
        const statusColor = r.status === 'required' ? '#dc2626' : (r.status === 'conditional' || r.status === 'special' ? '#d97706' : '#047857');
        const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>소방 · 다중이용업 사전 확인서 - 최가네부동산</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Malgun Gothic', sans-serif; color: #0f172a; margin: 0; padding: 20px; line-height: 1.55; font-size: 12.5px; }
  .head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #0B2545; padding-bottom: 10px; margin-bottom: 14px; }
  .brand { font-size: 16px; font-weight: 900; color: #0B2545; }
  .sub { font-size: 11px; color: #475569; margin-top: 2px; }
  .date { font-size: 11px; color: #475569; text-align: right; }
  .verdict { border: 2px solid ${statusColor}; border-radius: 10px; padding: 12px 14px; background: #f8fafc; margin-bottom: 14px; }
  .badge { display: inline-block; background: ${statusColor}; color: #fff; font-weight: 800; font-size: 12px; padding: 3px 10px; border-radius: 999px; margin-bottom: 6px; }
  .vh { font-size: 15px; font-weight: 900; margin: 0 0 6px; }
  .meta { font-size: 12px; color: #334155; font-weight: 700; margin-bottom: 6px; }
  h2 { font-size: 13.5px; font-weight: 900; color: #0B2545; border-left: 4px solid #003891; padding-left: 8px; margin: 14px 0 8px; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #f1f5f9; font-weight: 800; color: #0B2545; width: 26%; }
  ul { margin: 4px 0 0 18px; padding: 0; }
  li { margin-bottom: 3px; }
  .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px; background: #f8fafc; white-space: pre-wrap; font-size: 11.5px; }
  .foot { margin-top: 16px; border-top: 1px solid #cbd5e1; padding-top: 8px; font-size: 10.5px; color: #475569; }
  @media print { body { padding: 0; } .noprint { display: none; } }
</style></head><body>
  <div class="noprint" style="text-align:right;margin-bottom:10px;">
    <button onclick="window.print()" style="background:#0B2545;color:#fff;border:none;padding:8px 16px;border-radius:8px;font-weight:800;cursor:pointer;">🖨️ A4 인쇄 / PDF 저장</button>
  </div>
  <div class="head">
    <div>
      <div class="brand">소방 · 다중이용업 사전 확인서</div>
      <div class="sub">최가네부동산공인중개사사무소 | 상가 · 사무실 · 병의원 · 학원 · 사옥 전문</div>
    </div>
    <div class="date">작성일: ${fsEsc(today)}<br/>choi114.com</div>
  </div>
  <div class="verdict">
    <span class="badge">${fsEsc(r.badgeText)}</span>
    <div class="vh">${fsEsc(r.headline)}</div>
    <div class="meta">
      ${inp.address || inp.title ? `대상 물건: ${fsEsc([inp.address, inp.title].filter(Boolean).join(' · '))} | ` : ''}
      업종: ${fsEsc(r.biz.label)} | 층수: ${fsEsc(r.floor.label)} | 면적: ${fsEsc(fsNum(r.areaSqm, 1))}㎡ (약 ${fsEsc(fsNum(r.areaPyeong, 1))}평)
      ${r.academyCapacity > 0 ? ` | 추정 수용인원: 약 ${fsEsc(r.academyCapacity)}명` : ''}
    </div>
    <ul>
      ${r.reasonLines.map(x => `<li>${fsEsc(x)}</li>`).join('')}
      ${r.floorNotes.map(x => `<li><b>${fsEsc(x)}</b></li>`).join('')}
    </ul>
  </div>
  ${(r.includeLedgerInOutputs && r.ledgerDiagnosis && r.ledgerDiagnosis.summaryLines && r.ledgerDiagnosis.summaryLines.length > 0) ? `
  <h2>건축물대장 기반 건물 전체 소방 진단 요약</h2>
  <div class="box" style="margin-bottom:12px;">${fsEsc(r.ledgerDiagnosis.summaryLines.join('\n'))}</div>
  ` : ''}
  <h2>1. 영업 개시 전 필수 서류 및 설비 확인</h2>
  <table>
    <thead><tr><th>항목</th><th>이행 시기</th><th>실무 확인 내용</th></tr></thead>
    <tbody>
      ${r.preOpenDocs.map(d => `<tr><th>${fsEsc(d.name)}</th><td style="width:22%;font-weight:700;">${fsEsc(d.when)}</td><td>${fsEsc(d.detail)}</td></tr>`).join('')}
    </tbody>
  </table>
  <h2>2. 법정 점검 · 보고 · 게시 기한</h2>
  <table>
    <thead><tr><th>법정 기한 · 주기</th><th>의무 항목</th><th>세부 기준</th></tr></thead>
    <tbody>
      ${r.deadlines.map(d => `<tr><th>${fsEsc(d.cycle)}</th><td style="width:28%;font-weight:700;">${fsEsc(d.title)}</td><td>${fsEsc(d.desc)}</td></tr>`).join('')}
    </tbody>
  </table>
  <h2>3. 중개대상물 확인·설명서[Ⅱ] 소방 칸 기재 및 추천 특약</h2>
  <div class="box">${fsEsc(r.confirmSheetText)}</div>
  <div class="foot">
    <b>※ 유의사항:</b> 본 문서는 「다중이용업소법」·「소방시설법」 기준 중개 상담 참고자료이며, 과태료 면제나 인허가를 보장하지 않습니다. 최종 완비증명·설비 설치 의무는 반드시 계약·착공 전 관할 소방서에서 확인하시기 바랍니다.<br/>
    <b>최가네부동산공인중개사사무소</b> | 대표 최이명 | 등록번호 제27260-2024-00085호 (매수신청대리인 12-25-21) | 대구광역시 수성구 수성동1가 72-3번지 | 010-3548-4000 / 053-746-7114
  </div>
</body></html>`;
        w.document.open();
        w.document.write(html);
        w.document.close();
    };

    // 전역 API 노출
    window.FIRE_LAW_BASELINE = FIRE_LAW_BASELINE;
    window.FIRE_BIZ_CATALOG = FIRE_BIZ_CATALOG;
    window.FIRE_FLOOR_OPTIONS = FLOOR_OPTIONS;
    window.inferFireInputsFromItem = inferFireInputsFromItem;
    window.analyzeBuildingLedgerFireSafety = analyzeBuildingLedgerFireSafety;
    window.evaluateFireSafetyCompliance = evaluateFireSafetyCompliance;
    window.buildFireSafetyBriefingPayload = buildFireSafetyBriefingPayload;
    window.mountFireSafetyCheckerTool = mountFireSafetyCheckerTool;
    window.openFireSafetyWithItem = openFireSafetyWithItem;
    window.openFireSafetyWithLedger = openFireSafetyWithLedger;
    window.runFireSafetyEvaluation = runFireSafetyEvaluation;
})();
