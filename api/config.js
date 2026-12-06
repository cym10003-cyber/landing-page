import crypto from 'crypto';

const LAW_MCP_URL = 'https://www.law.go.kr/lawmcp';

const ALLOWED_LAW_TOOLS = new Set([
  'search_situation',
  'search_law_name',
  'search_law_text',
  'get_article',
  'search_articles_in_law',
  'get_article_list',
  'get_structure',
  'get_law_info',
  'get_law_as_of_date',
  'get_upcoming_changes',
  'get_three_tier_comparison',
  'get_penalties',
  'get_attached_form',
  'explain_legal_term',
  'search_precedent',
  'get_precedent',
  'search_ordinances',
  'get_ordinance'
]);

// Curated Korean real-estate multi-law topic routes so cross-statute practical queries
// (e.g., "한의원 개설 방법", "음식점 50㎡ 편의시설", "학원 용도") pull the EXACT authoritative
// statutes + 별표s from law.go.kr instead of unrelated single-law semantic hits.
const BROKER_TOPICS = [
  {
    id: 'medical_clinic',
    re: /한의원|치과의원|의원\s*개설|병원\s*개설|개원|병의원|산후조리원|침술원|의료기관\s*개설|한의원.*편의|의원.*편의|장애인\s*편의시설.*(?:의원|한의원|병원|근린)/i,
    title: '의원 · 치과의원 · 한의원 개설 실무 핵심 정리',
    headline: '한의원·의원 개설은 ① 건축물대장 용도(제1종 근린생활시설), ② 장애인 편의시설(2022.5.1 개정 기준 및 기존 건물 예외 여부), ③ 의료법 시설기준(보건소 개설신고) 3가지를 계약 전 반드시 동시에 확인해야 합니다.',
    points: [
      {
        label: '1. 건축물 용도 기준 (건축법 시행령 별표 1)',
        text: '의원·치과의원·한의원은 「건축법 시행령」 별표 1 제3호 라목의 [제1종 근린생활시설]입니다(30병상 이상 입원실 보유 시 의료시설). 현재 호실이 제2종 근린생활시설·업무시설(사무소) 등이라면 개설 전 제1종 근린생활시설로 용도변경(기재내용 변경·신고·허가)이 필요합니다.'
      },
      {
        label: '2. 장애인 편의시설 의무 기준 (장애인등편의법 시행령 별표 1·2)',
        text: '의원·치과의원·한의원은 바닥면적과 무관하게 편의시설 설치 대상시설(별표 1 제2호 가목 (8))입니다. 500㎡(약 151평) 이상은 2층 이상 장애인 승강기·장애인 화장실 등 엄격한 기준이 적용되며, 2022년 5월 1일 개정 시행령으로 100㎡~500㎡ 미만(약 30~151평) 소규모 의원급에도 출입구 단차 제거·유효폭·화장실 등 의무가 확대되었습니다.'
      },
      {
        label: '3. 기존 건물(2022년 5월 1일 이전) 예외 · 경과조치 주의!',
        text: '2022년 5월 1일 이전에 이미 준공(또는 건축허가 신청·시공 중)된 기존 건물에 신축·별동증축·전부개축·재축 없이 단순 입주하는 경우에는 종전 규정이 적용되어 강화된 소규모(100㎡ 이상) 의무가 소급 적용되지 않습니다. 단, 2022.5.1 이후 다른 용도에서 의원으로 용도변경·증축·대수선을 수반하는 경우 법제처 해석(23-0733) 및 지자체 판단에 따라 편의시설 설치가 요구될 수 있으므로 계약 전 관할 구청(건축·복지과) 사전 협의가 필수입니다.'
      },
      {
        label: '4. 구조상 설치 곤란 시 완화 & 보건소 개설 요건 (의료법 제33조·시행규칙 제34조)',
        text: '기존 건물 구조상 편의시설 기준을 맞추기 어렵다면 「장애인등편의법」 제15조에 따라 관할 지자체에 [적용의 완화] 승인을 신청할 수 있습니다. 보건소 개설신고 시 진료실·처치실·대기실 등을 갖추어야 하며, 한의원은 원외탕전실을 공동이용하면 내부 탕전실 설치를 생략할 수 있습니다.'
      }
    ],
    caution: '※ 실제 용도변경 및 장애인 편의시설 면제·완화 여부는 건물 허가 시점(1998.4.11 / 2022.5.1 기준), 기존 용도, 연면적 합계에 따라 구청·보건소 판단이 달라지므로 임대차계약 특약에 "의료기관 개설신고 및 용도변경 불가 시 계약 해지 및 계약금 반환" 조건을 넣으시는 것이 안전합니다.',
    fetches: [
      { kind: 'article', law_name: '의료법', no: 33 },
      { kind: 'article', law_name: '의료법 시행규칙', no: 34 },
      { kind: 'article', law_name: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률', no: 15 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '한의원' },
      { kind: 'form', law_name: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', no: '1', label: '장애인등편의법 시행령 별표 1 (편의시설 설치 대상시설)', highlight: '한의원' }
    ]
  },
  {
    id: 'food_cafe',
    re: /음식점|식당|카페|커피|제과점|베이커리|휴게음식점|일반음식점|호프|주점|영업신고/i,
    title: '음식점 · 카페 · 제과점 개설 및 용도·편의시설 핵심 정리',
    headline: '식당·카페 창업 임대차는 ① 1종·2종 근린생활시설 구분, ② 50㎡(약 15평) 이상 장애인 편의시설(2022.5.1 개정 기준), ③ 정화조 용량·소방·주차대수를 사전에 체크해야 합니다.',
    points: [
      {
        label: '1. 건축물 용도 구분 (건축법 시행령 별표 1)',
        text: '휴게음식점·제과점은 같은 건물 내 합산 300㎡ 미만이면 [제1종 근린생활시설], 300㎡ 이상이면 [제2종 근린생활시설]입니다. 주류 판매가 가능한 [일반음식점]은 면적과 관계없이 [제2종 근린생활시설]이어야 합니다.'
      },
      {
        label: '2. 장애인 편의시설 50㎡ 기준 & 기존 건물 경과조치',
        text: '2022년 5월 1일 시행 「장애인등편의법 시행령」 별표 1 개정으로 일반음식점·휴게음식점·제과점의 편의시설 의무 면적이 기존 300㎡에서 [50㎡(약 15.1평) 이상]으로 강화되었습니다. 2022.5.1 이전 기존 건물에 단순 입주 시 종전 규정이 적용되나, 이후 신축·별동증축·용도변경 시 강화 기준이 적용될 수 있어 구청 확인이 필요합니다.'
      },
      {
        label: '3. 영업신고 및 정화조·다중이용업소 체크 (식품위생법 제36조·제37조)',
        text: '관할 구청 위생과 영업신고 전 건축물대장상 위반건축물 등재 여부, 정화조 처리 용량(오수발생량 증가 시 원인자부담금), 2층 이상 100㎡(지하 66㎡) 이상 일반음식점·휴게음식점의 다중이용업소 소방 안전시설 완비증명 여부를 반드시 확인하세요.'
      }
    ],
    caution: '※ 위반건축물로 등재된 건물이나 불법 증축 부분에는 식품위생법상 영업신고가 반려될 수 있으므로 건축물대장 변동사항과 현황을 반드시 대조하세요.',
    fetches: [
      { kind: 'article', law_name: '식품위생법', no: 36 },
      { kind: 'article', law_name: '식품위생법', no: 37 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '음식점' },
      { kind: 'form', law_name: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', no: '1', label: '장애인등편의법 시행령 별표 1 (50㎡ 이상 대상시설)', highlight: '음식점' }
    ]
  },
  {
    id: 'academy',
    re: /학원\s*개설|학원\s*설립|교습소|독서실|스터디카페|유해업소.*학원|학원.*용도|학원.*면적/i,
    title: '학원 · 교습소 · 독서실 개설 실무 핵심 정리',
    headline: '학원·교습소는 ① 동일 건축물 내 학원·교습소 합산 면적 500㎡ 기준(2종 근생 vs 교육연구시설), ② 동일 건물 내 유해업소 금지, ③ 직통계단·소방 완비증명이 핵심입니다.',
    points: [
      {
        label: '1. 건축물 용도 및 500㎡ 합산 기준 (건축법 시행령 별표 1)',
        text: '같은 건축물 안에 있는 모든 학원·교습소·독서실 바닥면적의 합계가 500㎡(약 151평) 미만이면 [제2종 근린생활시설], 500㎡ 이상이면 [교육연구시설]로 용도변경해야 합니다. 기존 입주 학원 면적까지 합산되므로 반드시 건축물대장 전체 층을 확인하세요.'
      },
      {
        label: '2. 유해업소 제한 (학원법 제5조·교육환경보호법 제9조)',
        text: '학교교과교습학원·교습소는 동일 건축물 내에 단란주점·유흥주점·노래연습장·성인용 게임장 등 교육환경 유해업소가 있으면 등록할 수 없습니다. (단, 연면적 1,650㎡ 이상 건축물에서 수평거리 20m / 1개 층 이상 이격 등 법정 예외 요건 충족 시 예외 인정)'
      },
      {
        label: '3. 시설기준 및 소방 (학원법 제6조·제8조)',
        text: '관할 교육지원청 등록(교습소는 신고) 전 지역별 강의실 최소 면적 기준(대구광역시 학원 조례), 3층 이상 학원의 직통계단 2개소 또는 피난기구, 수용인원 기준 다중이용업소 소방 완비증명 여부를 확인하세요.'
      }
    ],
    caution: '※ 특히 기존 건물에 다른 학원이 이미 입점해 있어 본인 입주 시 합산 500㎡를 넘는 사례가 잦으므로, 계약 전 반드시 건축물대장 층별 현황과 교육지원청 사전 확인을 거치세요.',
    fetches: [
      { kind: 'article', law_name: '학원의 설립·운영 및 과외교습에 관한 법률', no: 6 },
      { kind: 'article', law_name: '학원의 설립·운영 및 과외교습에 관한 법률', no: 8 },
      { kind: 'article', law_name: '교육환경 보호에 관한 법률', no: 9 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (2종 근생 / 교육연구시설)', highlight: '학원' }
    ]
  },
  {
    id: 'fitness',
    re: /헬스장|체력단련장|필라테스|요가|체육시설|스크린골프|골프연습장|당구장|운동시설/i,
    title: '헬스장 · 필라테스 · 체육시설 개설 핵심 정리',
    headline: '체력단련장·골프연습장·당구장 등은 동일 건물 내 합산 면적 500㎡ 미만은 [제2종 근린생활시설], 500㎡ 이상은 [운동시설]이어야 하며, 신고 체육시설업 여부와 정화조·하중을 확인해야 합니다.',
    points: [
      {
        label: '1. 건축물 용도 기준 (건축법 시행령 별표 1)',
        text: '체력단련장·에어로빅장·탁구장·테니스장·당구장·실내골프연습장 등은 동일 건축물 내 해당 용도 합산 면적이 500㎡ 미만이면 [제2종 근린생활시설], 500㎡ 이상이면 [운동시설] 용도여야 합니다.'
      },
      {
        label: '2. 체육시설업 신고 및 시설기준 (체육시설법 제10조·제20조)',
        text: '체력단련장(헬스장)·골프연습장·당구장·수영장·무도학원 등은 관할 구청 신고 체육시설업이며, 체육지도자 배치·배상책임보험 가입·환기 및 조명 기준을 충족해야 합니다. (단순 요가·필라테스는 지자체별 자유업 여부를 확인하세요.)'
      },
      {
        label: '3. 현장 실무 체크 (샤워실·하중·방음)',
        text: '샤워실 설치 시 오수발생량 증가에 따른 정화조 용량 및 하수도원인자부담금, 고중량 기구 반입 시 슬래브 허용 하중, 아래층 층간 진동·소음 민원 방지를 계약 전 확인하세요.'
      }
    ],
    caution: '※ 500㎡ 이상 운동시설로 용도변경 시 부설주차장 추가 확보 및 소방(스프링클러·피난설비) 기준이 크게 강화되므로 사전 검토가 필수입니다.',
    fetches: [
      { kind: 'article', law_name: '체육시설의 설치·이용에 관한 법률', no: 10 },
      { kind: 'article', law_name: '체육시설의 설치·이용에 관한 법률', no: 20 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (2종 근생 / 운동시설)', highlight: '체력단련장' }
    ]
  },
  {
    id: 'commercial_lease',
    re: /권리금|상가.*갱신|10년.*갱신|환산보증금|3기.*연체|상가.*임대차|상가.*증액|상가.*해지/i,
    title: '상가건물 임대차 · 권리금 · 10년 갱신요구권 핵심 정리',
    headline: '상가 임차인은 최초 임대차 포함 전체 10년 범위에서 계약갱신을 요구할 수 있고(만료 6개월~1개월 전), 종료 6개월 전부터 권리금 회수기회를 법으로 보호받습니다.',
    points: [
      {
        label: '1. 권리금 회수기회 보호 (상가건물 임대차보호법 제10조의4)',
        text: '임대인은 임대차기간 만료 6개월 전부터 종료 시까지 임차인이 주선한 신규임차인에게 권리금을 요구·수수하거나, 현저히 고액의 차임·보증금을 요구하거나, 정당한 사유 없이 계약을 거절해 권리금 회수를 방해할 수 없습니다. 위반 시 임대차 종료일로부터 3년 내 손해배상 청구가 가능합니다.'
      },
      {
        label: '2. 10년 계약갱신요구권 및 거절 사유 (제10조)',
        text: '임차인이 만료 6개월 전~1개월 전 사이에 갱신을 요구하면 임대인은 정당한 사유(3기 차임 연체, 거짓·부정한 임차, 합의 보상, 무단 전대, 고의·중과실 파손, 철거·재건축 고지 등 제10조제1항 각 호) 없이 거절할 수 없습니다.'
      },
      {
        label: '3. 5% 증액 상한 & 환산보증금 초과 상가 적용 범위 (제11조·제2조)',
        text: '환산보증금(보증금 + 월세×100) 범위 내 상가는 차임·보증금 증액이 5%로 제한됩니다. 환산보증금을 초과하더라도 [10년 계약갱신요구권], [권리금 회수기회 보호], [3기 차임연체 해지], [대항력] 규정은 그대로 적용됩니다.'
      }
    ],
    caution: '※ 대구광역시 환산보증금 기준(광역시: 5억 4천만원, 그 밖의 지역 경산시: 3억 7천만원)과 계약 체결일별 적용 규정을 함께 확인하세요.',
    fetches: [
      { kind: 'article', law_name: '상가건물 임대차보호법', no: 10, branch: '4' },
      { kind: 'article', law_name: '상가건물 임대차보호법', no: 10 },
      { kind: 'article', law_name: '상가건물 임대차보호법', no: 11 },
      { kind: 'article', law_name: '상가건물 임대차보호법', no: 10, branch: '8' }
    ]
  },
  {
    id: 'housing_lease',
    re: /주택.*임대차|묵시적\s*갱신|전세.*갱신|대항력|확정일자|임차권\s*등기|주택.*해지/i,
    title: '주택임대차 · 묵시적 갱신 · 계약갱신요구권 · 대항력 핵심 정리',
    headline: '주택 임대차는 만료 6개월~2개월 전 통지가 없으면 2년 묵시적 갱신되며, 임차인은 묵시적 갱신 후 언제든 해지 통지(3개월 뒤 효력)할 수 있습니다.',
    points: [
      {
        label: '1. 대항력 발생 시점 (주택임대차보호법 제3조)',
        text: '임차인이 주택의 인도(열쇠 수령·입주)와 주민등록(전입신고)을 마친 [그 다음 날 0시]부터 제3자에 대한 대항력이 생깁니다. 같은 날 근저당이 설정되면 근저당이 선순위가 되므로 특약으로 잔금 익일까지 담보권 설정 금지 조항을 반드시 넣으세요.'
      },
      {
        label: '2. 묵시적 갱신과 중도 해지 효력 (제6조 · 제6조의2)',
        text: '임대인이 만료 6개월 전~2개월 전까지 갱신거절·조건변경 통지를 하지 않으면 종전 조건으로 2년 자동 연장됩니다. 묵시적 갱신 후 임차인은 언제든지 해지를 통지할 수 있으며, 임대인이 통지를 받은 날부터 [3개월이 지나면] 해지 효력이 발생합니다.'
      },
      {
        label: '3. 계약갱신요구권 2+2년 & 5% 상한 (제6조의3 · 제7조)',
        text: '임차인은 만료 6개월~2개월 전 1회에 한해 2년 갱신을 요구할 수 있고, 증액은 5% 이내로 제한됩니다. 임대인의 실거주 등 법정 거절 사유(제6조의3제1항 각 호)에 해당할 때만 거절 가능합니다.'
      }
    ],
    caution: '※ 계약갱신요구권을 사용해 연장된 경우에도 임차인은 제6조의2를 준용해 언제든 해지 통지(3개월 뒤 효력)할 수 있습니다.',
    fetches: [
      { kind: 'article', law_name: '주택임대차보호법', no: 3 },
      { kind: 'article', law_name: '주택임대차보호법', no: 6 },
      { kind: 'article', law_name: '주택임대차보호법', no: 6, branch: '2' },
      { kind: 'article', law_name: '주택임대차보호법', no: 6, branch: '3' }
    ]
  },
  {
    id: 'broker_ad_fee',
    re: /표시.*광고|중개대상물.*광고|중개보수|복비|확인.*설명|중개보조원|금지행위|공인중개사법/i,
    title: '공인중개사 표시·광고 · 확인·설명 · 중개보수 핵심 정리',
    headline: '인터넷 매물 광고는 소재지·면적·가격·용도·거래형태·층수·사용승인일·주차·관리비를 필수 명시해야 하며, 부당 광고·중개보조원 미고지·확인설명 누락 시 최대 500만원 과태료가 부과됩니다.',
    points: [
      {
        label: '1. 인터넷 표시·광고 필수 명시 & 부당 광고 금지 (공인중개사법 제18조의2 · 제51조)',
        text: '중개사무소 명칭·소재지·연락처·등록번호·대표자 성명과 함께 매물의 소재지·면적·가격·용도·거래형태·층수·사용승인일·방향·방/욕실수·입주가능일·주차대수·관리비를 명시해야 합니다. 허위·과장·미끼 매물 등 부당 광고는 최대 500만원, 명시 누락은 100만원 이하 과태료 대상입니다.'
      },
      {
        label: '2. 중개보조원 고지 의무 & 확인·설명 근거자료 (제18조의4 · 제25조)',
        text: '중개보조원이 현장 안내 등 업무를 보조할 때는 사전에 본인이 중개보조원임을 의뢰인에게 알려야 합니다(미고지 시 500만원 이하 과태료). 개업공인중개사는 등기부·건축물대장 등 근거자료를 제시해 성실·정확하게 확인·설명해야 합니다.'
      },
      {
        label: '3. 중개보수 상한 및 금지행위 (제32조 · 제33조)',
        text: '주택은 시·도 조례(대구광역시·경상북도 조례) 상한 요율, 오피스텔(85㎡ 이하 일정 요건)은 매매 0.5%/임대 0.4%, 상가·토지 등 주택 외는 거래금액의 0.9% 이내에서 협의합니다. 법정 한도 초과 수수 시 1년 이하 징역 또는 1천만원 이하 벌금 및 행정처분 대상입니다.'
      }
    ],
    caution: '※ 광고 표시사항·과태료 세부 금액은 아래 조문에서 [3단 비교] 또는 [과태료·벌칙] 버튼을 눌러 시행령 별표 2까지 바로 확인하실 수 있습니다.',
    fetches: [
      { kind: 'article', law_name: '공인중개사법', no: 18, branch: '2' },
      { kind: 'article', law_name: '공인중개사법', no: 18, branch: '4' },
      { kind: 'article', law_name: '공인중개사법', no: 25 },
      { kind: 'article', law_name: '공인중개사법', no: 32 },
      { kind: 'article', law_name: '공인중개사법', no: 51 }
    ]
  },
  {
    id: 'contract_deposit',
    re: /계약금|가계약|해약금|배액\s*상환|일방\s*해제|위약금|민법\s*565/i,
    title: '계약금 · 가계약금 · 해약금 해제(민법 제565조) 핵심 정리',
    headline: '당사자 일방이 이행에 착수(중도금 지급 등)하기 전까지 교부자는 계약금을 포기하고, 수령자는 계약금의 배액을 상환하여 계약을 해제할 수 있습니다.',
    points: [
      {
        label: '1. 해약금 해제 원칙 (민법 제565조)',
        text: '다른 약정이 없는 한 계약금은 해약금으로 추정됩니다. 중도금 지급 등 [이행의 착수] 전에는 매수인은 계약금 포기, 매도인은 배액 상환으로 일방 해제가 가능하며, 이행에 착수한 이후에는 상대방 동의 없이 단순 변심 해제가 불가합니다.'
      },
      {
        label: '2. 계약금 일부만 지급(가계약금) 시 해제 기준 (대법원 판례)',
        text: '매매대금·목적물·지급시기 등 핵심 내용이 합의된 상태에서 계약금 일부(가계약금)만 입금된 경우, 대법원 판례는 [약정한 계약금 전체]를 기준으로 해약금(포기·배액)을 산정하는 경향이 있으므로, 가계약 문자에 "본계약 미체결 시 가계약금 처리 기준"을 명시하는 것이 중요합니다.'
      },
      {
        label: '3. 손해배상액의 예정 / 위약금 (민법 제398조)',
        text: '채무불이행(잔금 미지급 등)에 대비해 위약금 특약을 두면 손해배상액의 예정으로 추정되며, 부당히 과다한 경우 법원이 감액할 수 있습니다.'
      }
    ],
    caution: '※ 매도인이 배액 상환 해제를 하려면 단순 의사표시만으로는 부족하고, 실제로 배액을 제공(계좌이체 또는 공탁)해야 해제 효력이 발생합니다.',
    fetches: [
      { kind: 'article', law_name: '민법', no: 565 },
      { kind: 'article', law_name: '민법', no: 398 },
      { kind: 'article', law_name: '민법', no: 544 }
    ]
  }
];

function safePasswordEquals(inputPw, expectedPw) {
  const a = crypto.createHash('sha256').update(String(inputPw || '')).digest();
  const b = crypto.createHash('sha256').update(String(expectedPw || '')).digest();
  return crypto.timingSafeEqual(a, b);
}

async function callLawMcpRaw(tool, args, timeoutMs = 20000) {
  const cleanArgs = {};
  for (const [k, v] of Object.entries(args || {})) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    cleanArgs[k] = typeof v === 'string' ? v.trim() : v;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const mcpRes = await fetch(LAW_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'User-Agent': 'choi114-broker-suite/1.0'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now() + Math.floor(Math.random() * 1000),
        method: 'tools/call',
        params: { name: tool, arguments: cleanArgs }
      }),
      signal: controller.signal
    });
    if (!mcpRes.ok) {
      throw new Error(`국가법령정보센터 응답 오류 (HTTP ${mcpRes.status})`);
    }
    const rpc = await mcpRes.json();
    if (rpc.error) {
      throw new Error(rpc.error.message || '국가법령정보센터 호출 오류가 발생했습니다.');
    }
    const content = rpc.result && Array.isArray(rpc.result.content) ? rpc.result.content : [];
    const textItem = content.find(c => c && c.type === 'text') || content[0];
    const rawText = (textItem && textItem.text) || '';
    const isError = Boolean(rpc.result && rpc.result.isError);
    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (_) {
      parsed = { rawText };
    }
    return { ok: !isError, data: parsed, rawText, args: cleanArgs };
  } finally {
    clearTimeout(timeoutId);
  }
}

function summarizeArticleText(d) {
  if (!d) return '';
  if (Array.isArray(d['항']) && d['항'].length > 0) {
    const first = d['항'].slice(0, 2).map(h => h['내용'] || '').join(' ').trim();
    return first.slice(0, 280);
  }
  return String(d['본문'] || '').replace(/\s+/g, ' ').trim().slice(0, 280);
}

function extractFormSnippet(bodyText, keyword) {
  const txt = String(bodyText || '');
  if (!txt) return '';
  if (keyword) {
    const idx = txt.indexOf(keyword);
    if (idx >= 0) {
      const start = Math.max(0, idx - 120);
      const end = Math.min(txt.length, idx + 220);
      return (start > 0 ? '…' : '') + txt.slice(start, end).replace(/\s+/g, ' ').trim() + (end < txt.length ? '…' : '');
    }
  }
  return txt.slice(0, 260).replace(/\s+/g, ' ').trim() + (txt.length > 260 ? '…' : '');
}

function buildAutoSummaryFromItems(query, items) {
  const uniqueLaws = [];
  const seenLaw = new Set();
  for (const it of items) {
    const ln = it['법령명'] || '';
    if (ln && !seenLaw.has(ln)) {
      seenLaw.add(ln);
      uniqueLaws.push(ln);
    }
  }
  const top3 = items.slice(0, 3);
  const points = top3.map((it, idx) => {
    const label = `${idx + 1}. 「${it['법령명'] || ''}」 ${it['조문'] || ''}${it['조문제목'] ? ` (${it['조문제목']})` : ''}`;
    const excerpt = String(it['발췌'] || '').replace(/\s+/g, ' ').trim();
    return {
      label,
      text: excerpt.length > 220 ? excerpt.slice(0, 220) + '…' : (excerpt || '아래 목록에서 [전문 보기]를 눌러 전체 조문을 확인하세요.')
    };
  });

  return {
    engine: 'grounded-rule',
    title: `"${query}" 관련 핵심 법조문 정리`,
    headline: uniqueLaws.length > 0
      ? `국가법령정보센터 실시간 조회 결과, 주로 「${uniqueLaws.slice(0, 3).join('」, 「')}」 등 ${uniqueLaws.length}개 법령(${items.length}건)에서 관련 규정이 확인되었습니다.`
      : `"${query}"와 직접 일치하는 법조문이 검색되었습니다.`,
    points,
    caution: '※ 아래 목록에서 각 조문의 [전문 보기] · [3단 비교(시행령·시행규칙)] · [과태료·벌칙] 버튼을 누르면 법제처 공식 원문 전체를 확인하실 수 있습니다.'
  };
}

const GEMINI_MODEL_LABELS = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite'
};

async function callSingleGeminiModel(apiKey, modelId, prompt, thinkingLevel, timeoutMs) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    const generationConfig = {
      responseMimeType: 'application/json',
      maxOutputTokens: 8192
    };
    if (thinkingLevel) {
      generationConfig.thinkingConfig = { thinkingLevel };
    }
    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig
        }),
        signal: controller.signal
      }
    );
    const ms = Date.now() - t0;
    if (!resp.ok) {
      const errJson = await resp.json().catch(() => null);
      const errMsg = errJson && errJson.error && errJson.error.message ? String(errJson.error.message).slice(0, 120) : `HTTP ${resp.status}`;
      return { ok: false, modelId, status: resp.status, ms, reason: errMsg };
    }
    const j = await resp.json();
    const parts = (j && j.candidates && j.candidates[0] && j.candidates[0].content && Array.isArray(j.candidates[0].content.parts))
      ? j.candidates[0].content.parts
      : [];
    // Thinking models may return thought parts before the actual JSON answer
    const answerPart = parts.find(p => p && !p.thought && typeof p.text === 'string' && p.text.trim()) || parts[parts.length - 1];
    const raw = answerPart && answerPart.text;
    if (!raw) return { ok: false, modelId, status: 200, ms, reason: 'empty-text' };
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (parsed && parsed.headline && Array.isArray(parsed.points) && parsed.points.length > 0) {
      return { ok: true, parsed, modelId, status: 200, ms };
    }
    return { ok: false, modelId, status: 200, ms, reason: 'invalid-schema' };
  } catch (err) {
    const ms = Date.now() - t0;
    const reason = err && err.name === 'AbortError' ? 'timeout' : (err && err.message ? String(err.message).slice(0, 100) : 'error');
    return { ok: false, modelId, status: 0, ms, reason };
  } finally {
    clearTimeout(tid);
  }
}

async function synthesizeWithGeminiIfConfigured(query, items, topicMeta, requestedModel) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || items.length === 0) return null;

  const contextBlocks = items.slice(0, 10).map((it, i) => {
    const head = `[${i + 1}] ${it['법령명'] || ''} ${it['조문'] || ''} (${it['조문제목'] || ''}, 시행 ${it['시행일자'] || '-'})`;
    const body = String(it['발췌'] || '').slice(0, 1200);
    return `${head}\n${body}`;
  }).join('\n\n');

  const curatedNotes = topicMeta
    ? [
        `[검증된 부동산 중개 실무 핵심 기준]`,
        topicMeta.headline,
        ...(topicMeta.points || []).map(p => `- ${p.label}: ${p.text}`),
        topicMeta.caution || ''
      ].filter(Boolean).join('\n')
    : '';

  const prompt = [
    '당신은 대한민국에서 20년 경력의 베테랑 공인중개사·부동산 행정 전문 자문가입니다.',
    '대표님이 손님(임차인·임대인·매수인)과 상담하거나 계약서를 작성할 때 바로 실전에 써먹을 수 있도록, 겉핥기 요약이 아니라 **실무에서 정말 필요한 구체적이고 상세한 브리핑**을 작성해 주세요.',
    '',
    '[작성 원칙 — 반드시 지키세요]',
    '1. 질문에 특정 조건(준공연도, 전용/연면적 ㎡·평, 층수, 업종, 기존 용도 등)이 있으면 맨 위 headline과 각 항목에서 **그 조건에 딱 맞춰 직접 판정·적용**해 설명하세요.',
    '2. points는 **반드시 5개~7개 항목**으로 충분히 상세하게 나눠 작성하세요. (단순 2~3개 요약 금지!)',
    '   - 업종 개설·인허가·용도변경 질문이라면: ① 건축물대장 용도 기준 및 용도변경 절차(기재내용변경/신고/허가 구분), ② 장애인편의시설 기준(면적·층수 기준 및 2022.5.1 / 1998.4.11 등 기존건물 경과조치·예외 여부), ③ 구조상 곤란 시 적용 완화·대체 방법, ④ 소방·다중이용업소·주차장·정화조·승강기 등 부대시설 실무 체크, ⑤ 보건소·구청 인허가(개설신고) 필수 시설기준 및 절차, ⑥ 위반 시 행정처분·과태료·이행강제금 리스크 등 해당 주제에 맞는 실무 쟁점을 빠짐없이 다루세요.',
    '   - 임대차·매매·분쟁·중개보수 질문이라면: ① 핵심 법리 및 요건, ② 기간·금액·비율 등 구체적 수치 기준, ③ 예외·적용 제외 사유, ④ 판례/실무 쟁점 및 입증 방법(내용증명·문자 등), ⑤ 절차 및 대응 순서, ⑥ 위반 시 손해배상·과태료 기준 등을 5~7개 항목으로 상세히 다루세요.',
    '3. 각 point의 text는 **최소 3~5문장 이상**으로 구체적 숫자(㎡와 평 환산 병기), 기준일, 예외 조건, 실무 팁을 꼼꼼하게 적으세요. 단, 확실하지 않은 법령 조문번호나 숫자를 지어내지 말고, 지자체(구청 건축과·복지과·보건소·소방서)마다 해석이 달라질 수 있는 부분은 명확히 구분해 안내하세요.',
    '4. checklist에는 대표님이 계약 전 건축물대장·현장·관공서에서 바로 확인할 **구체적 점검 항목 4~6개**를 적으세요.',
    '5. specialClause에는 실제 임대차/매매계약서에 바로 복사해 넣을 수 있는 **실전 계약서 특약 문구 1~2문장**을 작성하세요.',
    '6. 반드시 아래 순수 JSON 형식으로만 답하세요 (마크다운 코드펜스 금지):',
    '{"title":"구체적인 브리핑 제목","headline":"질문 조건에 대한 2~3문장 핵심 결론","points":[{"label":"1. 항목 제목 (관련 법령·조문/별표)","text":"3~5문장 이상의 상세한 실무 설명"}],"checklist":["현장/관공서 확인 항목 1","항목 2","항목 3","항목 4"],"specialClause":"실제 계약서에 넣을 추천 특약 문구","caution":"실무 사고 예방 주의사항 및 예외 2~3문장"}',
    '',
    `[질문] ${query}`,
    curatedNotes,
    '',
    '[국가법령정보센터 공식 조회 결과]',
    contextBlocks
  ].filter(Boolean).join('\n');

  const reqModel = requestedModel && GEMINI_MODEL_LABELS[requestedModel] ? requestedModel : '';
  const candidates = [];
  if (reqModel) {
    candidates.push({ id: reqModel, thinking: reqModel === 'gemini-3.5-flash-lite' ? null : 'LOW', timeout: 42000 });
  }
  const customModel = (process.env.GEMINI_MODEL || '').trim();
  if (customModel && !candidates.some(c => c.id === customModel)) {
    candidates.push({ id: customModel, thinking: 'LOW', timeout: 35000 });
  }
  const defaults = [
    { id: 'gemini-3.6-flash', thinking: 'LOW', timeout: 22000 },
    { id: 'gemini-4-hydrogen', thinking: 'LOW', timeout: 26000 },
    { id: 'gemini-3.5-flash-lite', thinking: null, timeout: 12000 }
  ];
  for (const d of defaults) {
    if (!candidates.some(c => c.id === d.id)) candidates.push(d);
  }

  const attempts = [];
  for (const cand of candidates) {
    const res = await callSingleGeminiModel(apiKey, cand.id, prompt, cand.thinking, cand.timeout);
    attempts.push({ model: res.modelId, ok: res.ok, status: res.status, ms: res.ms, reason: res.reason || undefined });
    if (res.ok) {
      const { parsed, modelId } = res;
      const cleanList = Array.isArray(parsed.checklist)
        ? parsed.checklist.map(x => String(x || '').trim()).filter(Boolean).slice(0, 8)
        : [];
      return {
        engine: 'gemini-ai',
        model: modelId,
        modelLabel: GEMINI_MODEL_LABELS[modelId] || modelId,
        attempts,
        title: parsed.title || `"${query}" AI 심층 실무 정리`,
        headline: parsed.headline,
        points: parsed.points.slice(0, 8),
        checklist: cleanList,
        specialClause: String(parsed.specialClause || '').trim(),
        caution: String(parsed.caution || '').trim()
      };
    }
  }
  return null;
}

async function handleLawBrief(req, res, body) {
  const query = String((body && body.query) || '').trim();
  if (!query) {
    return res.status(400).json({ ok: false, error: '검색어를 입력해 주세요.' });
  }

  try {
    const matchedTopic = BROKER_TOPICS.find(t => t.re.test(query)) || null;
    const curatedItems = [];

    // 1. Run curated multi-law fetches (if real-estate topic matched) + live search_situation in parallel
    const tasks = [];
    if (matchedTopic) {
      for (const spec of matchedTopic.fetches) {
        if (spec.kind === 'article') {
          tasks.push(
            callLawMcpRaw('get_article', {
              law_name: spec.law_name,
              no: spec.no,
              branch: spec.branch || undefined
            }, 15000).then(r => ({ spec, r })).catch(() => null)
          );
        } else if (spec.kind === 'form') {
          tasks.push(
            callLawMcpRaw('get_attached_form', {
              law_name: spec.law_name,
              no: spec.no
            }, 15000).then(r => ({ spec, r })).catch(() => null)
          );
        }
      }
    }

    const sitTask = callLawMcpRaw('search_situation', { query }, 18000).catch(() => null);
    const [settledCurated, sitResult] = await Promise.all([Promise.all(tasks), sitTask]);

    // Format curated items
    for (const entry of settledCurated) {
      if (!entry || !entry.r || !entry.r.ok || !entry.r.data) continue;
      const { spec, r } = entry;
      const d = r.data;
      if (spec.kind === 'article' && d['조문']) {
        curatedItems.push({
          kind: 'article',
          curated: true,
          법령명: d['법령명'] || spec.law_name,
          조문: d['조문'],
          조문제목: d['제목'] || '',
          조문번호: Number(d['조문번호']) || spec.no,
          가지번호: d['가지번호'] || spec.branch || '',
          시행일자: d['법령_시행일자'] || d['시행일자'] || '',
          mst: '',
          출처: d['출처'] || '',
          발췌: summarizeArticleText(d)
        });
      } else if (spec.kind === 'form' && Array.isArray(d['별표']) && d['별표'].length > 0) {
        const b = d['별표'][0];
        curatedItems.push({
          kind: 'form',
          curated: true,
          법령명: d['법령명'] || spec.law_name,
          조문: b['별표'] || `별표 ${spec.no}`,
          조문제목: b['제목'] || spec.label || '',
          별표번호: String(spec.no),
          시행일자: d['시행일자'] || '',
          원문PDF: b['원문PDF'] || '',
          출처: b['별표주소'] || d['출처'] || '',
          발췌: extractFormSnippet(b['본문'], spec.highlight || '')
        });
      }
    }

    // Append non-duplicate live search_situation results
    const sitItems = (sitResult && sitResult.ok && sitResult.data && Array.isArray(sitResult.data['결과']))
      ? sitResult.data['결과']
      : [];

    const seenKeys = new Set(curatedItems.map(it => `${it['법령명']}|${it['조문']}`));
    const mergedItems = [...curatedItems];
    // For curated real-estate/licensing topics, only append supplemental hits from genuinely related laws
    // so random semantic matches (e.g., 한국교원대학교 설치령, 민영교도소법) never clutter the list.
    const RELEVANT_REALESTATE_LAW_RE = /의료|보건|약사|한의|치과|건축|장애인|편의|식품|위생|소방|다중이용|주차|학원|평생교육|체육|임대차|중개|민법|부동산|집합건물|주택|상가|국토|도시|토지|등기|세법|소음|근린/;
    const sitLimit = matchedTopic ? 6 : 20;
    let addedSit = 0;
    for (const it of sitItems) {
      if (addedSit >= sitLimit) break;
      const lawNm = String(it['법령명'] || '');
      const k = `${lawNm}|${it['조문'] || ''}`;
      if (seenKeys.has(k)) continue;
      if (matchedTopic && !RELEVANT_REALESTATE_LAW_RE.test(lawNm)) {
        continue;
      }
      seenKeys.add(k);
      mergedItems.push(Object.assign({ kind: 'article' }, it));
      addedSit++;
    }

    // 2. Build AI summary (Live Gemini if GEMINI_API_KEY is set, else grounded curated/auto summary)
    const reqModel = body && typeof body.model === 'string' ? body.model.trim() : '';
    let summary = await synthesizeWithGeminiIfConfigured(query, mergedItems, matchedTopic, reqModel);
    if (!summary) {
      if (matchedTopic) {
        summary = {
          engine: 'broker-curated',
          title: matchedTopic.title,
          headline: matchedTopic.headline,
          points: matchedTopic.points,
          caution: matchedTopic.caution
        };
      } else if (mergedItems.length > 0) {
        summary = buildAutoSummaryFromItems(query, mergedItems);
      } else {
        summary = null;
      }
    }

    return res.status(200).json({
      ok: true,
      query,
      topicId: matchedTopic ? matchedTopic.id : null,
      aiPowered: Boolean(summary && summary.engine === 'gemini-ai'),
      aiModel: (summary && summary.model) || null,
      summary,
      count: mergedItems.length,
      items: mergedItems
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? '국가법령정보센터 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : `법령 브리핑 생성 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`
    });
  }
}

async function handleLawSearch(req, res, body) {
  const tool = String((body && body.tool) || '').trim();
  const rawArgs = (body && typeof body.args === 'object' && body.args !== null && !Array.isArray(body.args))
    ? body.args
    : {};

  if (!tool || !ALLOWED_LAW_TOOLS.has(tool)) {
    return res.status(400).json({ ok: false, error: `허용되지 않은 법령 조회 도구입니다: ${tool}` });
  }

  try {
    const result = await callLawMcpRaw(tool, rawArgs, 25000);
    return res.status(200).json({
      ok: result.ok,
      tool,
      args: result.args,
      data: result.data,
      rawText: result.data && result.data.rawText ? result.rawText : undefined
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? '국가법령정보센터 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : `법령 서버 연결 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`
    });
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Password');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const expectedPw = (process.env.ADMIN_PASSWORD || 'choi!!@@').trim();
  const githubToken = (process.env.GITHUB_TOKEN || '').trim();

  if (req.method === 'GET') {
    // Never expose github_token or admin_password on unauthenticated GET requests
    return res.status(200).json({
      authRequired: true,
      configured: Boolean(githubToken)
    });
  }

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    const provided = String((body && body.password) || req.headers['x-admin-password'] || '').trim();
    if (!provided || !safePasswordEquals(provided, expectedPw)) {
      return res.status(401).json({
        ok: false,
        authenticated: false,
        error: '비밀번호가 올바르지 않습니다.'
      });
    }

    const action =
      (req.query && req.query.action) ||
      (body && body.action) ||
      (String(req.url || '').includes('action=law-brief') ? 'law-brief' :
        String(req.url || '').includes('action=law-search') ? 'law-search' : '');

    if (action === 'law-brief') {
      return await handleLawBrief(req, res, body);
    }
    if (action === 'law-search') {
      return await handleLawSearch(req, res, body);
    }

    return res.status(200).json({
      authenticated: true,
      github_token: githubToken
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
