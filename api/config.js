import crypto from 'crypto';

// <AUTO_GEMINI_MODELS_START>
const GEMINI_MODEL_CONFIG = {
  "updatedAt": "2026-12-06",
  "source": "https://aistudio.google.com/docs/pricing.md",
  "primary": {
    "id": "gemini-4-hydrogen",
    "label": "Gemini 4 Hydrogen",
    "thinking": "LOW",
    "timeout": 20000
  },
  "fallback": {
    "id": "gemini-3.5-flash-lite",
    "label": "Gemini 3.5 Flash-Lite",
    "thinking": null,
    "timeout": 12000
  },
  "labels": {
    "gemini-4-hydrogen": "Gemini 4 Hydrogen",
    "gemini-3.8-flash": "Gemini 3.8 Flash",
    "gemini-3.6-flash": "Gemini 3.6 Flash",
    "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
    "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
    "gemini-3-flash-preview": "Gemini 3 Flash Preview"
  }
};
// <AUTO_GEMINI_MODELS_END>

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
    id: 'pet_business',
    re: /동물병원|애견미용|애견호텔|애견카페|애견유치원|반려동물|펫샵|동물위탁|동물미용|동물판매|수의사법|동물보호법/i,
    title: '동물병원 · 애견미용실 · 애견호텔 · 애견카페 개설 핵심 정리',
    headline: '동물병원·애견미용실·위탁관리(호텔/유치원)는 건축물대장 용도(근린생활시설 vs 동물관련시설)와 수의사법·동물보호법상 영업 허가/등록 요건을 구분해 확인해야 합니다.',
    points: [
      {
        label: '1. 건축물 용도 구분 (건축법 시행령 별표 1)',
        text: '동물병원·동물미용실·동물위탁관리업(일정 규모 이하)은 제2종 근린생활시설에 해당하며(일부 규모 초과나 사육·판매 복합 시 동물 및 식물 관련 시설 검토), 애견카페처럼 음료 판매와 동물 전시·위탁을 겸하면 식품위생법(휴게음식점)과 동물보호법(동물전시업/위탁관리업) 공간 분리 기준이 동시에 적용됩니다.'
      },
      {
        label: '2. 동물병원 개설신고 (수의사법 제17조)',
        text: '수의사 면허 보유자(또는 법인)가 관할 시·군·구청에 개설신고를 해야 하며, 진료실·처치실·방사선실(X-ray 설치 시 차폐 기준) 등 시설 기준을 갖추어야 합니다.'
      },
      {
        label: '3. 애견미용·호텔·판매 영업 허가/등록 (동물보호법 제69조·제73조)',
        text: '동물생산업·판매업·수입업·장묘업은 [허가], 동물미용업·위탁관리업·전시업·운송업은 [등록] 대상이며, CCTV 설치 의무, 개별 휴식공간·격리실·급배수·소독설비 및 소음·악취 민원 방음 기준을 갖추어야 합니다.'
      }
    ],
    caution: '※ 상가·주상복합 건물에서 애견호텔·애견유치원은 소음·악취 민원 및 집합건물 관리규약(업종 제한) 분쟁이 잦으므로 관리단 규약과 방음 공사 가능 여부를 계약 전 꼭 확인하세요.',
    fetches: [
      { kind: 'article', law_name: '수의사법', no: 17 },
      { kind: 'article', law_name: '동물보호법', no: 69 },
      { kind: 'article', law_name: '동물보호법', no: 73 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '동물병원' }
    ]
  },
  {
    id: 'food_cafe',
    re: /음식점|식당|(?<!애견|스터디|만화)카페|커피|제과점|베이커리|휴게음식점|일반음식점|호프|(?<!유흥|단란)주점|영업신고/i,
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
      { kind: 'article', law_name: '민법', no: 544 },
      { kind: 'article', law_name: '민법', no: 580 }
    ]
  },
  {
    id: 'pharmacy',
    re: /약국\s*개설|약국\s*입점|약국\s*용도|약국\s*담합|약사법/i,
    title: '약국 개설 요건 · 입지 제한(약사법 제20조) 핵심 정리',
    headline: '약국은 제1종 근린생활시설 용도 확인과 함께, 의료기관 시설 안·구내·분할·전용통로 금지(약사법 제20조 제5항) 해당 여부가 개설 허가의 최대 핵심입니다.',
    points: [
      {
        label: '1. 건축물 용도 기준 (건축법 시행령 별표 1)',
        text: '약국(소매점·의약품 판매)은 제1종 근린생활시설에 해당합니다. 기존 호실이 제2종 근린생활시설·업무시설 등이라면 용도변경(건축물대장 기재내용 변경) 가능 여부를 확인해야 합니다.'
      },
      {
        label: '2. 의료기관 구내·분할·전용통로 금지 (약사법 제20조 제5항)',
        text: '의료기관의 시설 안 또는 구내, 의료기관 시설·부지의 일부를 분할·변경·개수한 곳, 의료기관과 약국 사이에 전용 복도·계단·승강기·구름다리 등 전용 통로가 설치되어 있거나 설치하려는 곳은 약국 개설등록이 거절됩니다.'
      },
      {
        label: '3. 장애인 편의시설 및 보건소 사전 점검',
        text: '소매점·약국도 바닥면적과 준공연도(2022.5.1 개정 기준)에 따라 출입구 단차·유효폭 등 편의시설이 요구될 수 있으며, 같은 건물에 병·의원이 있는 경우 보건소 약무팀 현장 실사를 사전에 꼭 받아야 합니다.'
      }
    ],
    caution: '※ 병·의원 인접 상가의 약국 입점은 보건소별 "구내·전용통로·독립성" 판단이 매우 까다롭습니다. 계약 전 관할 보건소 약무팀 도면 사전 검토 및 "약국 개설등록 불가 시 계약 무효 및 계약금 반환" 특약을 반드시 넣으세요.',
    fetches: [
      { kind: 'article', law_name: '약사법', no: 20 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '소매점' },
      { kind: 'form', law_name: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', no: '1', label: '장애인등편의법 시행령 별표 1', highlight: '소매점' }
    ]
  },
  {
    id: 'beauty_lodging',
    re: /미용실|헤어샵|피부관리|네일샵|네일아트|이용원|세탁소|목욕장|숙박업|모텔|호텔|펜션|공유숙박|에어비앤비|생활숙박|공중위생/i,
    title: '미용·피부·네일·세탁·숙박업(공중위생관리법) 개설 핵심 정리',
    headline: '미용·피부·네일·세탁업은 제1종 근린생활시설(이용원·미용원·세탁소), 숙박업은 숙박시설 용도와 공중위생관리법·관광진흥법 기준을 충족해야 합니다.',
    points: [
      {
        label: '1. 건축물 용도 구분 (건축법 시행령 별표 1)',
        text: '이용원·미용원(피부·네일 포함)·목욕장·세탁소는 제1종 근린생활시설이며, 일반 숙박업·생활숙박업은 숙박시설 용도에서만 합법 영업이 가능합니다(오피스텔·주택의 무단 숙박업은 불법).'
      },
      {
        label: '2. 영업신고 및 시설·설비 기준 (공중위생관리법 제3조·제4조)',
        text: '관할 구청 위생과에 영업신고를 해야 하며, 면허증 보유(미용사 일반/피부/네일 등 업종별 분리), 소독장비·환기·채광·급배수 시설 및 바닥·벽면 위생 기준을 갖추어야 합니다.'
      },
      {
        label: '3. 주택 내 외국인관광도시민박업·한옥체험업 등 예외 (관광진흥법)',
        text: '주거지역에서 공유숙박을 하려면 건축물 용도와 실거주 요건, 연면적 230㎡ 미만 등 관광진흥법상 등록 요건 및 공동주택 관리규약·입주민 동의 여부를 반드시 확인해야 합니다.'
      }
    ],
    caution: '※ 1개의 호실에 미용(일반)과 피부·네일을 함께 하거나 샵인샵 형태로 입점할 때는 독립된 출입구·칸막이·위생설비 기준을 관할 구청 위생과에 사전 확인하세요.',
    fetches: [
      { kind: 'article', law_name: '공중위생관리법', no: 3 },
      { kind: 'article', law_name: '공중위생관리법', no: 4 },
      { kind: 'article', law_name: '관광진흥법', no: 4 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '미용원' }
    ]
  },
  {
    id: 'child_elderly',
    re: /어린이집|보육시설|유치원|요양원|노인요양|주간보호|데이케어|노유자시설|노인복지|영유아보육/i,
    title: '어린이집 · 노인요양원 · 주간보호센터(노유자시설) 개설 핵심 정리',
    headline: '어린이집·요양원·주간보호센터는 건축물 용도(노유자시설), 입지 층수 제한, 비상재해대비시설(피난구·미끄럼대·스프링클러), 장애인 편의시설 기준을 모두 충족해야 인가가 납니다.',
    points: [
      {
        label: '1. 건축물 용도 기준 (건축법 시행령 별표 1 — 노유자시설)',
        text: '어린이집·노인요양시설·주간보호센터는 원칙적으로 [노유자시설] 용도입니다(가정어린이집 등 일부 예외 제외). 근린생활시설·업무시설에서 전환 시 노유자시설로 용도변경 허가/신고와 정화조·주차장 검토가 필요합니다.'
      },
      {
        label: '2. 설치 인가 및 층수·안전 기준 (영유아보육법·노인복지법)',
        text: '어린이집은 원칙적으로 1층 설치 기준과 보육실 면적·비상재해대비시설(2층 이상 시 비상계단·미끄럼대 등)이 엄격하며, 노인복지시설은 정원별 침실·거실·화장실·간호사실 면적과 소방(스프링클러·자동화재속보설비) 기준을 충족해야 합니다.'
      },
      {
        label: '3. 장애인 편의시설 및 유해시설 이격 거리',
        text: '노유자시설은 장애인등편의법상 편의시설(출입구·승강기·장애인화장실 등) 핵심 대상시설이며, 어린이집은 위험물 저장소·유해업소로부터 50m 이상 이격 기준도 확인해야 합니다.'
      }
    ],
    caution: '※ 노유자시설은 타 용도 대비 소방(간이스프링클러 등)과 피난 기준 공사비가 매우 크게 발생할 수 있으므로 계약 전 건축사·소방업체 및 구청 복지과 사전 실사를 강력히 권장합니다.',
    fetches: [
      { kind: 'article', law_name: '영유아보육법', no: 13 },
      { kind: 'article', law_name: '영유아보육법', no: 15 },
      { kind: 'article', law_name: '노인복지법', no: 35 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (노유자시설)', highlight: '노유자시설' },
      { kind: 'form', law_name: '장애인·노인·임산부 등의 편의증진 보장에 관한 법률 시행령', no: '1', label: '장애인등편의법 시행령 별표 1', highlight: '노유자시설' }
    ]
  },
  {
    id: 'pc_karaoke',
    re: /피시방|PC방|노래방|노래연습장|게임장|오락실|다중이용업소|소방완비|안전시설등\s*완비증명|유흥주점|단란주점|교육환경보호구역/i,
    title: 'PC방 · 노래연습장 · 다중이용업소(소방완비·학교정화구역) 핵심 정리',
    headline: 'PC방·노래연습장·주점 등 다중이용업소는 ① 제2종 근린생활시설/위락시설 용도, ② 학교 경계 200m 교육환경보호구역(절대/상대), ③ 소방서 안전시설등 완비증명서가 필수입니다.',
    points: [
      {
        label: '1. 건축물 용도 및 면적 기준 (건축법 시행령 별표 1)',
        text: '노래연습장·인터넷컴퓨터게임시설제공업(PC방, 바닥면적 합계 300㎡ 미만)은 제2종 근린생활시설이며, 300㎡ 이상 PC방은 판매시설, 유흥주점은 위락시설(상업지역만 가능)에 해당합니다.'
      },
      {
        label: '2. 교육환경보호구역 200m 입지 제한 (교육환경 보호에 관한 법률 제9조)',
        text: '학교 출입문 직선거리 50m 이내(절대보호구역)에서는 원칙적으로 금지되며, 학교 경계 200m 이내(상대보호구역)에서는 PC방·노래연습장·당구장·숙박업 등 업종에 따라 지역교육환경보호위원회 심의를 통과해야 입점이 가능합니다.'
      },
      {
        label: '3. 다중이용업소 소방 안전시설등 완비증명서 (다중이용업소법 제9조)',
        text: '노래연습장·PC방·유흥/단란주점·고시원·산후조리원·일정 면적 이상 음식점(지하 66㎡·지상 100㎡ 이상) 등은 인테리어 착공 전 관할 소방서에 신고하고, 비상구·간이스프링클러·방염·화재배상책임보험 등을 갖춰 [완비증명서]를 받아야 영업 등록이 완료됩니다.'
      }
    ],
    caution: '※ 다중이용업소는 비상구 위치(주출입구 반대방향)·복도 폭·방염 기준 미달로 인테리어 후 완비증명이 반려되는 사고가 매우 많습니다. 계약 전 소방설비업체 현장 확인과 교육청 보호구역 조회를 반드시 진행하세요.',
    fetches: [
      { kind: 'article', law_name: '다중이용업소의 안전관리에 관한 특별법', no: 9 },
      { kind: 'article', law_name: '교육환경 보호에 관한 법률', no: 9 },
      { kind: 'article', law_name: '음악산업진흥에 관한 법률', no: 18 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1', highlight: '노래연습장' }
    ]
  },
  {
    id: 'building_change_use',
    re: /용도변경|위반건축물|불법건축물|이행강제금|부설주차장|주차장\s*추가|대수선|건축물대장\s*기재|근생\s*전환|시설군/i,
    title: '건축물 용도변경 · 부설주차장 · 위반건축물(이행강제금) 핵심 정리',
    headline: '건축물 용도변경은 9개 시설군(상위군→허가, 하위군→신고, 같은 군 내→기재내용변경)에 따라 절차가 달라지며, 부설주차장 추가 설치·정화조 용량·위반건축물 여부를 계약 전 반드시 확인해야 합니다.',
    points: [
      {
        label: '1. 용도변경 3단계 절차 (건축법 제19조)',
        text: '9개 시설군(자동차→산업→전기통신→문화집회→영업→교육복지→근린생활→주거업무→기타) 중 하위군에서 상위군으로 올리면 [허가], 상위군에서 하위군으로 내리면 [신고], 같은 시설군 안의 변경은 [건축물대장 기재내용 변경 신청]으로 진행합니다(1종↔2종 근생 간 일부 변경은 신청 생략 가능 예외 존재).'
      },
      {
        label: '2. 부설주차장 추가 설치 부담 (주차장법 제19조 및 대구·경산 주차장 조례)',
        text: '용도변경으로 주차장 설치 기준이 더 엄격한 용도(예: 업무·창고→근린생활·위락시설 등)로 바뀌면 부족한 주차 대수를 확보하거나 주차장 설치비용을 납부해야 할 수 있으므로 지자체 조례 기준을 사전에 계산해야 합니다.'
      },
      {
        label: '3. 위반건축물 등재 및 이행강제금 리스크 (건축법 제79조·제80조)',
        text: '건축물대장에 [위반건축물]로 등재되어 있으면 용도변경·영업신고·대출이 제한되며, 시정명령 불이행 시 시가표준액 비율에 따른 이행강제금이 시정 시까지 매년 반복 부과(주거용·영리목적 가중)됩니다.'
      }
    ],
    caution: '※ 용도변경 시 주차장·정화조(하수도법)·장애인편의시설·소방기준이 연쇄적으로 강화될 수 있으므로, 건축사사무소를 통해 사전 법규 검토를 거친 뒤 계약하는 것이 안전합니다.',
    fetches: [
      { kind: 'article', law_name: '건축법', no: 19 },
      { kind: 'article', law_name: '건축법', no: 79 },
      { kind: 'article', law_name: '건축법', no: 80 },
      { kind: 'article', law_name: '주차장법', no: 19 },
      { kind: 'form', law_name: '건축법 시행령', no: '1', label: '건축법 시행령 별표 1 (용도별 건축물의 종류)', highlight: '근린생활시설' }
    ]
  },
  {
    id: 'farmland_land',
    re: /농지취득|농취증|농지전용|개발행위\s*허가|토지거래허가|맹지|도로접도|산지전용|농지법|국토계획법|건폐율|용적률/i,
    title: '농지취득(농취증) · 농지전용 · 토지 개발행위·토지거래허가 핵심 정리',
    headline: '토지·농지 매매는 ① 농지취득자격증명(농취증) 발급 가능 여부, ② 용도지역별 건폐율·용적률 및 개발행위허가(도로·배수), ③ 토지거래허가구역 지정 여부를 계약 전에 반드시 검증해야 합니다.',
    points: [
      {
        label: '1. 농지취득자격증명(농취증) 발급 요건 (농지법 제8조)',
        text: '전·답·과수원 등 농지를 취득하려면 관할 시·구·읍·면에서 농업경영계획서(또는 주말·체험영농계획서 — 농업진흥지역 외 1,000㎡ 미만) 심사를 거쳐 농취증을 발급받아야 소유권이전등기가 가능합니다.'
      },
      {
        label: '2. 농지전용허가 및 농지보전부담금 (농지법 제34조)',
        text: '농지에 주택·창고·상가 등을 건축하려면 농지전용허가(또는 협의·신고)를 받아야 하며, 개별공시지가의 30%(㎡당 상한액 적용) 상당의 농지보전부담금이 부과됩니다.'
      },
      {
        label: '3. 개발행위허가 및 토지거래허가구역 (국토계획법 제56조·부동산거래신고법 제11조)',
        text: '건축물 건축·토지 형질변경(절토·성토)·토지 분할 등은 국토계획법상 개발행위허가 대상(도로 접도·배수·경사도 기준 확인 필수)이며, 토지거래허가구역 내 일정 면적 초과 토지는 계약 전 허가를 받지 않으면 계약 자체가 유동적 무효가 됩니다.'
      }
    ],
    caution: '※ 농지에 불법 성토·무단 건축물(농막 기준 위반 등)이 있으면 농취증 발급이 반려되므로, 매매계약서 특약에 "농취증(또는 토지거래허가) 미발급 시 계약 해제 및 계약금 반환" 조건을 반드시 명시하세요.',
    fetches: [
      { kind: 'article', law_name: '농지법', no: 8 },
      { kind: 'article', law_name: '농지법', no: 34 },
      { kind: 'article', law_name: '국토의 계획 및 이용에 관한 법률', no: 56 },
      { kind: 'article', law_name: '부동산 거래신고 등에 관한 법률', no: 11 }
    ]
  },
  {
    id: 'strata_building',
    re: /집합건물|관리단|관리비\s*분쟁|공용부분|전유부분|누수\s*책임|임대인\s*수선의무|하자담보|매도인\s*하자/i,
    title: '집합건물 관리단 · 관리비 · 누수 및 하자담보책임 핵심 정리',
    headline: '상가·오피스텔 등 집합건물의 관리단·관리비·공용/전유부분 책임과 매매·임대차 시 누수·하자 수선 책임은 집합건물법과 민법 제580조·제623조가 기준입니다.',
    points: [
      {
        label: '1. 집합건물 관리단 당연 설립 및 규약 (집합건물법 제23조·제28조)',
        text: '구분소유 관계가 성립하면 별도 절차 없이 구분소유자 전원으로 관리단이 당연 설립되며, 관리규약 설정·변경 및 업종 제한·관리비 부과 기준은 집회 결의(구분소유자 및 의결권의 3/4 이상 등)를 거쳐야 효력이 있습니다.'
      },
      {
        label: '2. 임대차 누수·파손 수선의무 (민법 제623조)',
        text: '임대인은 목적물을 사용·수익에 필요한 상태로 유지할 의무를 지므로, 배관 노후·외벽 누수·보일러 고장 등 주요 설비 하자는 임대인이 수선해야 하며, 형광등·소모품 등 사소한 파손은 임차인이 부담하는 것이 판례의 원칙입니다.'
      },
      {
        label: '3. 매매 목적물 하자담보책임 (민법 제580조)',
        text: '매수인이 선의·무과실인 중대한 숨은 하자(누수, 구조 결함 등)가 발견되면 안 날로부터 6개월 이내에 매도인에게 손해배상 또는 계약 해제를 청구할 수 있으므로, 계약 전 누수·결로 점검 및 특약 정리가 중요합니다.'
      }
    ],
    caution: '※ 집합건물 체납 관리비 중 [공용부분]은 경매·매매 승계인(특별승계인)에게 승계될 수 있으므로 잔금 전 관리사무소 완납확인서를 반드시 확인하세요.',
    fetches: [
      { kind: 'article', law_name: '집합건물의 소유 및 관리에 관한 법률', no: 23 },
      { kind: 'article', law_name: '집합건물의 소유 및 관리에 관한 법률', no: 28 },
      { kind: 'article', law_name: '민법', no: 623 },
      { kind: 'article', law_name: '민법', no: 580 }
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

const GEMINI_MODEL_LABELS = Object.assign({
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.8-flash': 'Gemini 3.8 Flash',
  'gemini-3.6-flash': 'Gemini 3.6 Flash',
  'gemini-3.5-flash-lite': 'Gemini 3.5 Flash-Lite'
}, (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.labels) || {});

async function callSingleGeminiModel(apiKey, modelId, prompt, thinkingLevel, timeoutMs) {
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), timeoutMs);
  const t0 = Date.now();
  try {
    // Gemini 4 models share maxOutputTokens across thinking + final output;
    // keep 32768 without heavy responseSchema grammar decoding so Gemini 4 Hydrogen finishes quickly and cleanly.
    const generationConfig = {
      responseMimeType: 'application/json',
      maxOutputTokens: 32768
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

  // Keep top 7 most authoritative statutes (trimmed to 800 chars) so Gemini 4 Hydrogen responds rapidly without timeout
  const contextBlocks = items.slice(0, 7).map((it, i) => {
    const head = `[${i + 1}] ${it['법령명'] || ''} ${it['조문'] || ''} (${it['조문제목'] || ''}, 시행 ${it['시행일자'] || '-'})`;
    const body = String(it['발췌'] || '').slice(0, 800);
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
    '당신은 대한민국 20년 경력의 베테랑 공인중개사·부동산 행정 전문 자문가입니다.',
    '내부 추론은 최소한으로 짧게 마치고, 대표님이 손님 상담·계약에 바로 쓸 수 있는 **구체적이고 밀도 높은 실무 브리핑**을 즉시 JSON으로 출력하세요.',
    '',
    '[작성 원칙]',
    '1. 질문에 특정 조건(준공연도, 평수/㎡, 층수, 업종, 기존 용도 등)이 있으면 headline과 각 항목에서 그 조건에 딱 맞춰 직접 판정하세요.',
    '2. points는 **반드시 5~6개 항목**으로 나눠 작성하세요. (단순 2~3개 요약 금지)',
    '   - 업종 개설·인허가·용도변경: ① 건축물 용도·용도변경 절차, ② 장애인편의시설 기준 및 기존건물(2022.5.1 이전 등) 경과조치·예외, ③ 적용 완화·대체 방법, ④ 소방·주차·정화조·부대시설, ⑤ 구청·보건소 인허가 시설기준·절차, ⑥ 위반 시 행정처분·과태료 리스크',
    '   - 임대차·매매·분쟁·중개보수: ① 핵심 법리·요건, ② 기간·금액·비율 수치 기준, ③ 예외·적용 제외, ④ 판례/입증 방법, ⑤ 대응 절차, ⑥ 손해배상·과태료 기준',
    '3. 각 point의 text는 군더더기 없이 **핵심 수치(㎡·평), 기준일, 예외 조건, 실무 팁 중심으로 2~4문장(약 180~280자)**으로 알차게 작성하세요. 근거 없는 조문번호나 숫자는 지어내지 말고, 지자체별 해석 차이가 있는 부분은 관할 구청·보건소 사전 확인을 명시하세요. "살펴보겠습니다", "주목할 만합니다", "최적의", "완벽한", "핵심 포인트입니다" 같은 AI 상투어와 과장 수식어는 쓰지 말고, 현장 공인중개사가 실무자에게 설명하듯 담백한 "합니다/습니다" 체로 작성하세요.',
    '4. checklist는 계약 전 현장·관공서 점검 항목 **4~5개**, specialClause는 바로 복사해 쓰는 **실전 계약서 특약 문구 1~2문장**으로 작성하세요.',
    '5. 마크다운 코드펜스 없이 아래 순수 JSON으로만 응답하세요:',
    '{"title":"브리핑 제목","headline":"2문장 핵심 결론","points":[{"label":"1. 항목 제목 (근거 법령·별표)","text":"구체적 실무 설명 2~4문장"}],"checklist":["점검 1","점검 2","점검 3","점검 4"],"specialClause":"추천 계약서 특약 문구","caution":"실무 주의사항 및 예외 1~2문장"}',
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
    candidates.push({ id: reqModel, thinking: /lite/i.test(reqModel) ? null : 'LOW', timeout: 32000, retry503: true });
  }
  const customModel = (process.env.GEMINI_MODEL || '').trim();
  if (customModel && !candidates.some(c => c.id === customModel)) {
    candidates.push({ id: customModel, thinking: /lite/i.test(customModel) ? null : 'LOW', timeout: 20000, retry503: true });
  }
  const primaryCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.primary) || { id: 'gemini-4-hydrogen', thinking: 'LOW', timeout: 20000 };
  const fallbackCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.fallback) || { id: 'gemini-3.5-flash-lite', thinking: null, timeout: 12000 };
  const defaults = [
    Object.assign({ retry503: true }, primaryCfg, { timeout: primaryCfg.timeout || 20000 }),
    Object.assign({ retry503: false }, fallbackCfg)
  ];
  for (const d of defaults) {
    if (d && d.id && !candidates.some(c => c.id === d.id)) candidates.push(d);
  }

  let primaryFailedId = '';
  let primaryFailedLabel = '';
  for (let i = 0; i < candidates.length; i++) {
    const cand = candidates[i];
    let res = await callSingleGeminiModel(apiKey, cand.id, prompt, cand.thinking, cand.timeout);
    // Transient Google Free-Tier 503/429 that fails quickly (<6s) gets one immediate retry
    if (!res.ok && cand.retry503 && (res.status === 503 || res.status === 429) && (res.ms || 0) < 6000) {
      await new Promise(r => setTimeout(r, 1000));
      res = await callSingleGeminiModel(apiKey, cand.id, prompt, cand.thinking, cand.timeout);
    }
    if (res.ok) {
      const { parsed, modelId } = res;
      const cleanList = Array.isArray(parsed.checklist)
        ? parsed.checklist.map(x => String(x || '').trim()).filter(Boolean).slice(0, 8)
        : [];
      return {
        engine: 'gemini-ai',
        model: modelId,
        modelLabel: GEMINI_MODEL_LABELS[modelId] || modelId,
        fallbackFrom: primaryFailedLabel || undefined,
        fallbackFromId: primaryFailedId || undefined,
        title: parsed.title || `"${query}" AI 심층 실무 정리`,
        headline: parsed.headline,
        points: parsed.points.slice(0, 8),
        checklist: cleanList,
        specialClause: String(parsed.specialClause || '').trim(),
        caution: String(parsed.caution || '').trim()
      };
    }
    if (i === 0) {
      primaryFailedId = cand.id;
      primaryFailedLabel = GEMINI_MODEL_LABELS[cand.id] || cand.id;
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
    const RELEVANT_REALESTATE_LAW_RE = /의료|보건|약사|한의|치과|건축|장애인|편의|식품|위생|소방|다중이용|주차|학원|평생교육|교육환경|체육|임대차|중개|민법|부동산|집합건물|주택|상가|국토|도시|토지|등기|세법|소음|근린|동물|수의|보육|노인|관광|게임|음악|농지|산지|개발|도로|하수도|공간정보|감정평가|전세사기|정비|민간임대|공동주택/;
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

async function handleTranscribeAudio(req, res, body) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      needsApiKey: true,
      error: '음성파일(.m4a/.mp3) 자동 전사에는 Vercel 환경변수 GEMINI_API_KEY 설정이 필요합니다. (실시간 마이크 받아쓰기와 갤럭시AI·클로바노트 텍스트 붙여넣기는 API 키 없이 지금 바로 무료로 사용하실 수 있습니다.)'
    });
  }

  const audioBase64 = String((body && body.audioBase64) || '').trim();
  const rawMime = String((body && body.mimeType) || 'audio/mp4').trim().toLowerCase();
  const baseMime = rawMime.split(';')[0].trim().replace(/^video\/webm$/, 'audio/webm');
  if (!audioBase64) {
    return res.status(400).json({ ok: false, error: '전사할 음성 파일 데이터가 비어 있습니다.' });
  }
  if (audioBase64.length > 5_500_000) {
    return res.status(413).json({
      ok: false,
      error: '음성 파일 용량이 너무 큽니다(약 4MB 이하 권장). 길이가 긴 녹음은 클로바노트/갤럭시AI 요약 텍스트를 붙여넣어 주세요.'
    });
  }

  const mimeAliasMap = {
    'audio/x-m4a': 'audio/mp4',
    'audio/m4a': 'audio/mp4',
    'audio/x-wav': 'audio/wav',
    'audio/mpeg': 'audio/mp3'
  };
  const normalizedMime = mimeAliasMap[baseMime] || baseMime;
  const allowedMimes = new Set([
    'audio/mp4', 'audio/mp3', 'audio/wav', 'audio/webm',
    'audio/ogg', 'audio/aac', 'audio/flac', 'audio/3gpp'
  ]);
  const safeMime = allowedMimes.has(normalizedMime) ? normalizedMime : 'audio/webm';

  const fallbackId = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.fallback && GEMINI_MODEL_CONFIG.fallback.id) || 'gemini-3.5-flash-lite';
  const primaryId = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.primary && GEMINI_MODEL_CONFIG.primary.id) || 'gemini-4-hydrogen';
  const audioModels = [...new Set([fallbackId, primaryId, 'gemini-2.5-flash'])];

  let lastErr = '음성 전사에 실패했습니다.';
  for (const modelId of audioModels) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 35000);
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const gemRes = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [
              {
                inline_data: {
                  mime_type: safeMime,
                  data: audioBase64
                }
              },
              {
                text: '이 한국어 음성(부동산 중개 메모 또는 통화 녹음)을 들리는 그대로 정확하게 받아써 주세요.\n규칙:\n1. 지역명(대구·수성구·범어동 등), 평수, 보증금, 월세, 매매가, 무권리, 렌트프리, 요일·시간·일정 등 숫자와 고유명사를 정확히 표기하세요.\n2. 여러 사람이 대화하는 녹음이면 화자를 구분하고, 혼자 말한 메모면 자연스러운 문장으로만 적으세요.\n3. 인사말, 설명, 사과, 추가 의견은 절대 쓰지 말고 전사된 텍스트만 출력하세요.\n4. 사람의 말소리가 전혀 들리지 않으면 정확히 [NO_SPEECH] 만 출력하세요.'
              }
            ]
          }]
        }),
        signal: controller.signal
      });

      if (!gemRes.ok) {
        const errTxt = await gemRes.text().catch(() => '');
        lastErr = `음성 전사 엔진(${modelId}) 응답 오류 (HTTP ${gemRes.status}): ${errTxt.slice(0, 120)}`;
        continue;
      }

      const gemJson = await gemRes.json();
      const parts = (gemJson && gemJson.candidates && gemJson.candidates[0] && gemJson.candidates[0].content && Array.isArray(gemJson.candidates[0].content.parts))
        ? gemJson.candidates[0].content.parts
        : [];
      const transcript = parts.filter(p => p && !p.thought && typeof p.text === 'string').map(p => p.text).join('\n').trim();
      if (!transcript || transcript.includes('[NO_SPEECH]') || !/[가-힣a-zA-Z]/.test(transcript) || /음성\s*파일.*첨부되지\s*않았습니다/.test(transcript)) {
        return res.status(200).json({
          ok: false,
          noSpeech: true,
          error: '목소리가 인식되지 않았습니다. 마이크 가까이에서 1초 이상 말씀한 뒤 완료 버튼을 눌러주세요.'
        });
      }
      return res.status(200).json({ ok: true, transcript, model: modelId });
    } catch (err) {
      const isTimeout = err && err.name === 'AbortError';
      lastErr = isTimeout
        ? '음성 전사 시간이 초과되었습니다. 파일 길이를 나누거나 텍스트로 붙여넣어 주세요.'
        : `음성 전사 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`;
    } finally {
      clearTimeout(timeoutId);
    }
  }
  return res.status(502).json({ ok: false, error: lastErr });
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

    const isTranscribeAudio =
      (req.query && req.query.action === 'transcribe-audio') ||
      (body && body.action === 'transcribe-audio') ||
      String(req.url || '').includes('action=transcribe-audio');

    if (isTranscribeAudio) {
      return await handleTranscribeAudio(req, res, body);
    }

    return res.status(200).json({
      authenticated: true,
      github_token: githubToken,
      gemini_configured: Boolean((process.env.GEMINI_API_KEY || '').trim())
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
