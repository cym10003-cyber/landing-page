import crypto from 'crypto';

// <AUTO_GEMINI_MODELS_START>
const GEMINI_MODEL_CONFIG = {
  "updatedAt": "2026-12-12",
  "source": "https://aistudio.google.com/docs/pricing.md",
  "primary": {
    "id": "gemini-4-hydrogen",
    "label": "Gemini 4 Hydrogen",
    "thinking": "LOW",
    "timeout": 18000,
    "maxAttempts": 3
  },
  "secondary": {
    "id": "gemini-3.8-flash",
    "label": "Gemini 3.8 Flash",
    "thinking": "LOW",
    "timeout": 18000,
    "maxAttempts": 2
  },
  "fallback": {
    "id": "gemini-3.5-flash-lite",
    "label": "Gemini 3.5 Flash-Lite",
    "thinking": null,
    "timeout": 14000,
    "maxAttempts": 1
  },
  "ranked": [
    "gemini-4-hydrogen",
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
    "gemini-3-flash-preview"
  ],
  "labels": {
    "gemini-4-hydrogen": "Gemini 4 Hydrogen",
    "gemini-3.8-flash": "Gemini 3.8 Flash",
    "gemini-3.6-flash": "Gemini 3.6 Flash",
    "gemini-3.5-flash-lite": "Gemini 3.5 Flash-Lite",
    "gemini-3.1-flash-lite": "Gemini 3.1 Flash-Lite",
    "gemini-3-flash-preview": "Gemini 3 Flash Preview"
  },
  "imageModels": {
    "mode": "free_svg_editorial",
    "freePrimary": null,
    "freeRanked": [],
    "paidPrimary": {
      "id": "gemini-nano-banana-3",
      "label": "Gemini Nano Banana 3",
      "protocol": "interactions"
    },
    "paidRanked": [
      "gemini-nano-banana-3",
      "gemini-nano-banana-2.1",
      "gemini-3.1-flash-image",
      "gemini-3.1-flash-lite-image",
      "gemini-3-pro-image"
    ],
    "svgFallbackPrimary": "gemini-4-hydrogen",
    "svgFallbackLabel": "Gemini 4 Hydrogen",
    "labels": {
      "gemini-nano-banana-3": "Gemini Nano Banana 3",
      "gemini-nano-banana-2.1": "Gemini Nano Banana 2.1",
      "gemini-3.1-flash-image": "Gemini 3.1 Flash Image (Nano Banana 2)",
      "gemini-3.1-flash-lite-image": "Gemini 3.1 Flash Lite Image (Nano Banana 2 Lite)",
      "gemini-3-pro-image": "Gemini 3 Pro Image (Nano Banana Pro)"
    }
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
    const contentType = String(mcpRes.headers.get('content-type') || '').toLowerCase();
    let rpc = null;
    if (contentType.includes('text/event-stream')) {
      const sseText = await mcpRes.text();
      const dataLines = sseText
        .split(/\r?\n/)
        .filter(line => line.startsWith('data:'))
        .map(line => line.slice(5).trim())
        .filter(line => line && line !== '[DONE]');
      for (let i = dataLines.length - 1; i >= 0; i--) {
        try {
          const cand = JSON.parse(dataLines[i]);
          if (cand && (cand.result || cand.error)) {
            rpc = cand;
            break;
          }
        } catch (_) {}
      }
      if (!rpc) throw new Error('국가법령정보센터 SSE 응답을 해석할 수 없습니다.');
    } else {
      rpc = await mcpRes.json();
    }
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

function getGeminiModelChain(_preferFast = false, requestedModel = '') {
  const chain = [];
  const add = (id, thinking, timeout, maxAttempts = 1) => {
    const cleanId = String(id || '').trim();
    if (!cleanId || /^gemini-2\./i.test(cleanId)) return;
    if (chain.some(c => c.id === cleanId)) return;
    chain.push({
      id: cleanId,
      label: GEMINI_MODEL_LABELS[cleanId] || cleanId,
      thinking: thinking !== undefined ? thinking : (/lite/i.test(cleanId) ? null : 'LOW'),
      timeout: timeout || 18000,
      maxAttempts: Math.max(1, Number(maxAttempts) || 1)
    });
  };

  if (requestedModel && GEMINI_MODEL_LABELS[requestedModel]) {
    add(requestedModel, /lite/i.test(requestedModel) ? null : 'LOW', 20000, 3);
  }
  const envModel = (process.env.GEMINI_MODEL || '').trim();
  if (envModel) add(envModel, /lite/i.test(envModel) ? null : 'LOW', 18000, 3);

  const primaryCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.primary) || {
    id: 'gemini-4-hydrogen', thinking: 'LOW', timeout: 18000, maxAttempts: 3
  };
  const secondaryCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.secondary) || {
    id: 'gemini-3.8-flash', thinking: 'LOW', timeout: 18000, maxAttempts: 2
  };
  const fallbackCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.fallback) || {
    id: 'gemini-3.5-flash-lite', thinking: null, timeout: 14000, maxAttempts: 1
  };
  const rankedIds = Array.isArray(GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.ranked)
    ? GEMINI_MODEL_CONFIG.ranked
    : Object.keys(GEMINI_MODEL_LABELS);

  // Always try the highest Free-Tier model FIRST (currently gemini-4-hydrogen, up to 3 attempts;
  // automatically promoted whenever refresh-gemini-models.mjs discovers a higher Free-Tier version),
  // then fall back to secondary GA model (currently gemini-3.8-flash), then remaining ranked backups.
  add(primaryCfg.id, primaryCfg.thinking ?? (/lite/i.test(primaryCfg.id) ? null : 'LOW'), primaryCfg.timeout || 18000, primaryCfg.maxAttempts || 3);
  add(secondaryCfg.id, secondaryCfg.thinking ?? (/lite/i.test(secondaryCfg.id) ? null : 'LOW'), secondaryCfg.timeout || 18000, secondaryCfg.maxAttempts || 2);
  for (const rid of rankedIds) {
    if (rid === primaryCfg.id || rid === secondaryCfg.id) continue;
    add(rid, /lite/i.test(rid) ? null : 'LOW', /lite/i.test(rid) ? 14000 : 16000, 1);
  }
  add(fallbackCfg.id, fallbackCfg.thinking ?? null, fallbackCfg.timeout || 14000, fallbackCfg.maxAttempts || 1);
  for (const lid of Object.keys(GEMINI_MODEL_LABELS)) {
    add(lid, /lite/i.test(lid) ? null : 'LOW', /lite/i.test(lid) ? 14000 : 16000, 1);
  }
  return chain;
}

async function executeGeminiChain({
  apiKey,
  candidates,
  deadlineAt,
  buildPayload,
  parseResponse,
  reserveForSecondaryMs = 15000,
  reserveForTertiaryMs = 7000
}) {
  const list = Array.isArray(candidates) ? candidates : [];
  const hardDeadline = deadlineAt || (Date.now() + 50000);
  const startAll = Date.now();
  const primaryCand = list[0] || null;
  let primaryAttempts = 0;
  let primaryLastReason = '';
  let lastReason = 'AI 응답 생성에 실패했습니다.';
  const attemptTrace = [];

  for (let i = 0; i < list.length; i++) {
    const cand = list[i];
    const isPrimary = i === 0;
    const isSecondary = i === 1;
    const hasNext = i < list.length - 1;
    const reserveMs = !hasNext ? 0 : (isPrimary ? reserveForSecondaryMs : (isSecondary ? reserveForTertiaryMs : 0));
    const maxAttempts = Math.max(1, Number(cand.maxAttempts) || (isPrimary ? 3 : isSecondary ? 2 : 1));
    let useThinking = Boolean(cand.thinking);
    let droppedThinkingOnce = false;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const remainingTotal = hardDeadline - Date.now();
      const budgetForThisModel = remainingTotal - reserveMs;
      const minNeeded = (isPrimary && attempt === 1) ? 6000 : 5500;
      if (budgetForThisModel < minNeeded) {
        if (attempt === 1 && remainingTotal >= 5500 && !isPrimary) {
          // Allow fallback model to use remaining time if secondary/tertiary reserve exceeds remainingTotal
        } else {
          break;
        }
      }

      // Cap primary attempt timeouts (16s / 13s / 11s) so fast 429/503/parse failures easily run all 3 retries,
      // while slow hangs still leave >=15s reserved for secondary (e.g., Gemini 3.8 Flash) inside Vercel 60s limit.
      const baseTimeout = isPrimary
        ? (attempt === 1 ? Math.min(16000, cand.timeout || 18000) : attempt === 2 ? 13000 : 11000)
        : Math.min(cand.timeout || 18000, 18000);
      const effectivePool = isPrimary
        ? Math.max(5500, budgetForThisModel)
        : Math.max(5500, (hasNext && budgetForThisModel >= 6000) ? budgetForThisModel : (remainingTotal - 1000));
      const perAttemptTimeout = Math.max(5000, Math.min(baseTimeout, effectivePool));

      if (isPrimary) primaryAttempts++;
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), perAttemptTimeout);
      const t0 = Date.now();

      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cand.id)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        const payload = buildPayload(cand, useThinking);
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: ctrl.signal
        });
        const ms = Date.now() - t0;

        if (!resp.ok) {
          const errJson = await resp.json().catch(() => null);
          const errMsg = errJson && errJson.error && errJson.error.message
            ? String(errJson.error.message).slice(0, 140)
            : `HTTP ${resp.status}`;
          lastReason = `${cand.id} (HTTP ${resp.status}): ${errMsg}`;
          if (isPrimary) primaryLastReason = lastReason;
          attemptTrace.push(`${cand.id}#${attempt}:HTTP${resp.status}(${ms}ms)`);

          // Auto-compatibility guard for future higher Free-Tier models:
          // if HTTP 400 rejects thinkingConfig, disable thinkingConfig and retry immediately without burning an attempt.
          if (resp.status === 400 && useThinking && !droppedThinkingOnce && /thinking/i.test(errMsg)) {
            useThinking = false;
            droppedThinkingOnce = true;
            if (isPrimary && primaryAttempts > 0) primaryAttempts--;
            attempt--;
            clearTimeout(tid);
            continue;
          }
          if (resp.status === 404 || resp.status === 401 || resp.status === 403) {
            break;
          }
          if (attempt < maxAttempts) {
            const backoffMs = attempt === 1 ? 650 : 1200;
            if ((hardDeadline - Date.now() - reserveMs) > backoffMs + 5500) {
              clearTimeout(tid);
              await new Promise(r => setTimeout(r, backoffMs));
              continue;
            }
          }
          break;
        }

        const gemJson = await resp.json();
        const parts = (gemJson && gemJson.candidates && gemJson.candidates[0] && gemJson.candidates[0].content && Array.isArray(gemJson.candidates[0].content.parts))
          ? gemJson.candidates[0].content.parts
          : [];
        const answerParts = parts.filter(p => p && !p.thought && typeof p.text === 'string' && p.text.trim());
        const rawText = answerParts.length > 0
          ? answerParts.map(p => p.text).join('\n').trim()
          : String((parts[parts.length - 1] && parts[parts.length - 1].text) || '').trim();

        const checked = parseResponse(rawText, cand.id, gemJson);
        if (checked && checked.ok) {
          const fellBackFromPrimary = Boolean(primaryCand && cand.id !== primaryCand.id);
          return {
            ok: true,
            value: checked.value,
            modelId: cand.id,
            modelLabel: GEMINI_MODEL_LABELS[cand.id] || cand.id,
            ms: Date.now() - startAll,
            modelMs: ms,
            primaryId: primaryCand ? primaryCand.id : cand.id,
            primaryLabel: primaryCand ? (GEMINI_MODEL_LABELS[primaryCand.id] || primaryCand.id) : cand.id,
            primaryAttempts,
            fallbackFrom: fellBackFromPrimary && primaryCand ? (GEMINI_MODEL_LABELS[primaryCand.id] || primaryCand.id) : undefined,
            fallbackFromId: fellBackFromPrimary && primaryCand ? primaryCand.id : undefined,
            attemptTrace
          };
        }

        const failReason = (checked && checked.reason) || 'invalid-response';
        lastReason = `${cand.id}: ${failReason}`;
        if (isPrimary) primaryLastReason = lastReason;
        attemptTrace.push(`${cand.id}#${attempt}:${failReason}(${ms}ms)`);
        if (checked && checked.fatal) {
          return { ok: false, fatal: true, fatalPayload: checked.fatalPayload, reason: failReason, modelId: cand.id, attemptTrace };
        }
        if (attempt < maxAttempts && (hardDeadline - Date.now() - reserveMs) > 6500) {
          clearTimeout(tid);
          await new Promise(r => setTimeout(r, 500));
          continue;
        }
        break;
      } catch (err) {
        const ms = Date.now() - t0;
        const isTimeout = Boolean(err && err.name === 'AbortError');
        lastReason = isTimeout
          ? `${cand.id}: 시간 초과(${Math.round(perAttemptTimeout / 1000)}초)`
          : `${cand.id}: ${err && err.message ? String(err.message).slice(0, 100) : '통신 오류'}`;
        if (isPrimary) primaryLastReason = lastReason;
        attemptTrace.push(`${cand.id}#${attempt}:${isTimeout ? 'timeout' : 'err'}(${ms}ms)`);

        if (attempt < maxAttempts) {
          const backoffMs = isTimeout ? 400 : 700;
          if ((hardDeadline - Date.now() - reserveMs) > backoffMs + 6000) {
            clearTimeout(tid);
            await new Promise(r => setTimeout(r, backoffMs));
            continue;
          }
        }
        break;
      } finally {
        clearTimeout(tid);
      }
    }
  }

  return {
    ok: false,
    reason: lastReason,
    primaryLastReason,
    primaryAttempts,
    attemptTrace
  };
}

async function synthesizeWithGeminiIfConfigured(query, items, topicMetas, requestedModel, deadlineAt) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || items.length === 0) return null;

  // Keep top 7 most authoritative statutes (trimmed to 800 chars) so Gemini 4 Hydrogen responds rapidly without timeout
  const contextBlocks = items.slice(0, 7).map((it, i) => {
    const head = `[${i + 1}] ${it['법령명'] || ''} ${it['조문'] || ''} (${it['조문제목'] || ''}, 시행 ${it['시행일자'] || '-'})`;
    const body = String(it['발췌'] || '').slice(0, 800);
    return `${head}\n${body}`;
  }).join('\n\n');

  const metaList = Array.isArray(topicMetas) ? topicMetas.filter(Boolean) : (topicMetas ? [topicMetas] : []);
  const curatedNotes = metaList.length
    ? metaList.map(tm => [
        `[검증된 부동산 중개 실무 핵심 기준 — ${tm.title || ''}]`,
        tm.headline,
        ...(tm.points || []).map(p => `- ${p.label}: ${p.text}`),
        tm.caution || ''
      ].filter(Boolean).join('\n')).join('\n\n')
    : '';

  const prompt = [
    '당신은 대한민국 부동산 실무·인허가·임대차 법령 전문 자문가입니다.',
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

  const candidates = getGeminiModelChain(false, requestedModel).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey,
    candidates,
    deadlineAt: deadlineAt || (Date.now() + 48000),
    buildPayload: (cand, useThinking) => {
      // Gemini 4 models share maxOutputTokens across thinking + final output
      const generationConfig = {
        responseMimeType: 'application/json',
        maxOutputTokens: 32768
      };
      if (useThinking && cand.thinking) {
        generationConfig.thinkingConfig = { thinkingLevel: cand.thinking };
      }
      return {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (parsed && parsed.headline && Array.isArray(parsed.points) && parsed.points.length > 0) {
        return { ok: true, value: parsed };
      }
      return { ok: false, reason: rawText ? 'invalid-schema' : 'empty-text' };
    }
  });

  if (!run.ok) return null;
  const parsed = run.value;
  const cleanList = Array.isArray(parsed.checklist)
    ? parsed.checklist.map(x => String(x || '').trim()).filter(Boolean).slice(0, 8)
    : [];
  return {
    engine: 'gemini-ai',
    model: run.modelId,
    modelLabel: run.modelLabel,
    primaryAttempts: run.primaryAttempts,
    fallbackFrom: run.fallbackFrom,
    fallbackFromId: run.fallbackFromId,
    title: parsed.title || `"${query}" AI 심층 실무 정리`,
    headline: parsed.headline,
    points: parsed.points.slice(0, 8),
    checklist: cleanList,
    specialClause: String(parsed.specialClause || '').trim(),
    caution: String(parsed.caution || '').trim()
  };
}

async function handleLawBrief(req, res, body) {
  const query = String((body && body.query) || '').trim();
  if (!query) {
    return res.status(400).json({ ok: false, error: '검색어를 입력해 주세요.' });
  }

  const deadlineAt = Date.now() + 48000;
  try {
    const matchedTopics = BROKER_TOPICS.filter(t => t.re.test(query)).slice(0, 2);
    const matchedTopic = matchedTopics[0] || null;
    const curatedItems = [];

    // 1. Run curated multi-law fetches (up to 2 matched topics) + live search_situation in parallel
    const tasks = [];
    const seenFetchSpec = new Set();
    for (const topic of matchedTopics) {
      for (const spec of topic.fetches) {
        const specKey = `${spec.kind}|${spec.law_name}|${spec.no}|${spec.branch || ''}`;
        if (seenFetchSpec.has(specKey)) continue;
        seenFetchSpec.add(specKey);
        if (spec.kind === 'article') {
          tasks.push(
            callLawMcpRaw('get_article', {
              law_name: spec.law_name,
              no: spec.no,
              branch: spec.branch || undefined
            }, 13000).then(r => ({ spec, r })).catch(err => ({ spec, err }))
          );
        } else if (spec.kind === 'form') {
          tasks.push(
            callLawMcpRaw('get_attached_form', {
              law_name: spec.law_name,
              no: spec.no
            }, 13000).then(r => ({ spec, r })).catch(err => ({ spec, err }))
          );
        }
      }
    }

    let sitError = '';
    const sitTask = callLawMcpRaw('search_situation', { query }, 15000).catch(err => {
      sitError = (err && err.message) || '연결 오류';
      return null;
    });
    const [settledCurated, sitResult] = await Promise.all([Promise.all(tasks), sitTask]);

    let curatedFailCount = 0;
    // Format curated items
    for (const entry of settledCurated) {
      if (!entry || entry.err || !entry.r || !entry.r.ok || !entry.r.data) {
        if (entry && entry.err) curatedFailCount++;
        continue;
      }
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

    const lawServerWarning = (mergedItems.length === 0 && (sitError || curatedFailCount > 0))
      ? `국가법령정보센터 실시간 조회 서버 응답이 일시적으로 지연되었습니다(${sitError || '일부 조문 연결 실패'}). 잠시 후 다시 조회하시거나 아래 핵심 실무 요약과 국가법령정보센터(law.go.kr) 원문을 병행 확인해 주세요.`
      : '';

    // 2. Build AI summary (Live Gemini if GEMINI_API_KEY is set, else grounded curated/auto summary)
    const reqModel = body && typeof body.model === 'string' ? body.model.trim() : '';
    let summary = await synthesizeWithGeminiIfConfigured(query, mergedItems, matchedTopics, reqModel, deadlineAt);
    if (!summary) {
      if (matchedTopic) {
        const mergedPoints = matchedTopics.length > 1
          ? [...(matchedTopics[0].points || []).slice(0, 4), ...(matchedTopics[1].points || []).slice(0, 3)]
          : matchedTopic.points;
        summary = {
          engine: 'broker-curated',
          title: matchedTopics.length > 1 ? `${matchedTopics[0].title} · ${matchedTopics[1].title}` : matchedTopic.title,
          headline: matchedTopic.headline,
          points: mergedPoints,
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
      topicIds: matchedTopics.map(t => t.id),
      aiPowered: Boolean(summary && summary.engine === 'gemini-ai'),
      aiModel: (summary && summary.model) || null,
      lawServerWarning: lawServerWarning || undefined,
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
  if (audioBase64.length > 4_200_000) {
    return res.status(413).json({
      ok: false,
      error: '음성 파일 용량이 서버 한도(약 3MB 원본 / Base64 4.2MB)를 초과했습니다. 길이가 긴 녹음은 클로바노트·갤럭시AI 텍스트를 붙여넣거나 구간을 나누어 업로드해 주세요.'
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

  const audioModels = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey,
    candidates: audioModels,
    deadlineAt: Date.now() + 50000,
    buildPayload: (cand, useThinking) => {
      const generationConfig = { maxOutputTokens: 8192 };
      if (useThinking && cand.thinking) generationConfig.thinkingConfig = { thinkingLevel: cand.thinking };
      return {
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
        }],
        generationConfig
      };
    },
    parseResponse: (rawText) => {
      const transcript = String(rawText || '').trim();
      if (!transcript) return { ok: false, reason: 'empty-transcript' };
      if (transcript.includes('[NO_SPEECH]') || !/[가-힣a-zA-Z]/.test(transcript) || /음성\s*파일.*첨부되지\s*않았습니다/.test(transcript)) {
        return {
          ok: false,
          fatal: true,
          reason: 'no-speech',
          fatalPayload: {
            ok: false,
            noSpeech: true,
            error: '목소리가 인식되지 않았습니다. 마이크 가까이에서 1초 이상 말씀한 뒤 완료 버튼을 눌러주세요.'
          }
        };
      }
      return { ok: true, value: transcript };
    }
  });

  if (run.ok) {
    return res.status(200).json({
      ok: true,
      transcript: run.value,
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom
    });
  }
  if (run.fatal && run.fatalPayload) {
    return res.status(200).json(run.fatalPayload);
  }
  return res.status(502).json({ ok: false, error: `음성 전사 실패: ${run.reason || '알 수 없는 오류'}` });
}

// =============================================================================
// AI PRO SUITE BACKEND PROXY (Real-Trade, Commercial Area, Field Voice 4-in-1)
// Integrated into api/config.js to stay within Vercel Hobby 12-function limit.
// =============================================================================

const REAL_TRADE_ENDPOINTS = {
  commercial_sale: {
    label: '상업·업무용 매매',
    group: 'commercial',
    dealKind: 'sale',
    datasetName: '국토교통부_상업업무용 부동산 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcNrgTrade/getRTMSDataSvcNrgTrade']
  },
  land_sale: {
    label: '토지 매매',
    group: 'commercial',
    dealKind: 'sale',
    datasetName: '국토교통부_토지 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcLandTrade/getRTMSDataSvcLandTrade']
  },
  factory_sale: {
    label: '공장·창고 매매',
    group: 'commercial',
    dealKind: 'sale',
    datasetName: '국토교통부_공장 및 창고 등 부동산 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcInduTrade/getRTMSDataSvcInduTrade']
  },
  apt_sale: {
    label: '아파트 매매',
    group: 'residential',
    dealKind: 'sale',
    datasetName: '국토교통부_아파트 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcAptTrade/getRTMSDataSvcAptTrade']
  },
  apt_sale_dev: {
    label: '아파트 매매 (상세자료)',
    group: 'residential',
    dealKind: 'sale',
    datasetName: '국토교통부_아파트 매매 실거래가 상세 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcAptTradeDev/getRTMSDataSvcAptTradeDev']
  },
  apt_rent: {
    label: '아파트 전월세',
    group: 'residential',
    dealKind: 'rent',
    datasetName: '국토교통부_아파트 전월세 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcAptRent/getRTMSDataSvcAptRent']
  },
  offi_sale: {
    label: '오피스텔 매매',
    group: 'residential',
    dealKind: 'sale',
    datasetName: '국토교통부_오피스텔 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcOffiTrade/getRTMSDataSvcOffiTrade']
  },
  offi_rent: {
    label: '오피스텔 전월세',
    group: 'residential',
    dealKind: 'rent',
    datasetName: '국토교통부_오피스텔 전월세 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcOffiRent/getRTMSDataSvcOffiRent']
  },
  rh_sale: {
    label: '연립·다세대 매매',
    group: 'residential',
    dealKind: 'sale',
    datasetName: '국토교통부_연립다세대 매매 실거래가 자료',
    urls: [
      'https://apis.data.go.kr/1613000/RTMSDataSvcRHTrade/getRTMSDataSvcRHTrade',
      'https://apis.data.go.kr/1613000/RTMSDataSvcRHTrade2/getRTMSDataSvcRHTrade2'
    ]
  },
  rh_rent: {
    label: '연립·다세대 전월세',
    group: 'residential',
    dealKind: 'rent',
    datasetName: '국토교통부_연립다세대 전월세 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcRHRent/getRTMSDataSvcRHRent']
  },
  sh_sale: {
    label: '단독·다가구 매매',
    group: 'residential',
    dealKind: 'sale',
    datasetName: '국토교통부_단독/다가구 매매 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcSHTrade/getRTMSDataSvcSHTrade']
  },
  sh_rent: {
    label: '단독·다가구 전월세',
    group: 'residential',
    dealKind: 'rent',
    datasetName: '국토교통부_단독/다가구 전월세 실거래가 자료',
    urls: ['https://apis.data.go.kr/1613000/RTMSDataSvcSHRent/getRTMSDataSvcSHRent']
  }
};

const DAEGU_REGIONS_META = {
  '27110': { name: '대구 중구', dongs: ['동성로', '삼덕동', '대봉동', '남산동', '계산동', '공평동'], priceMult: 1.05 },
  '27140': { name: '대구 동구', dongs: ['신천동', '신암동', '효목동', '율하동', '각산동', '봉무동'], priceMult: 0.88 },
  '27170': { name: '대구 서구', dongs: ['내당동', '평리동', '비산동', '중리동', '이현동'], priceMult: 0.72 },
  '27200': { name: '대구 남구', dongs: ['대명동', '봉덕동', '이천동'], priceMult: 0.78 },
  '27230': { name: '대구 북구', dongs: ['침산동', '칠성동', '복현동', '동천동', '구암동', '태전동'], priceMult: 0.82 },
  '27260': { name: '대구 수성구', dongs: ['범어동', '만촌동', '황금동', '수성동', '두산동', '지산동', '범물동', '신매동', '시지동'], priceMult: 1.32 },
  '27290': { name: '대구 달서구', dongs: ['상인동', '월성동', '죽전동', '감삼동', '용산동', '이곡동', '진천동'], priceMult: 0.90 },
  '27710': { name: '대구 달성군', dongs: ['다사읍', '화원읍', '유가읍', '현풍읍', '옥포읍'], priceMult: 0.74 },
  '27720': { name: '대구 군위군', dongs: ['군위읍', '소보면', '효령면'], priceMult: 0.52 },
  '47290': { name: '경북 경산시', dongs: ['중방동', '정평동', '옥산동', '사동', '임당동', '조영동', '하양읍'], priceMult: 0.76 }
};

function encodeDataGoKrKey(rawKey) {
  const k = String(rawKey || '').trim();
  if (!k) return '';
  if (/%[0-9A-Fa-f]{2}/.test(k)) return k;
  return encodeURIComponent(k);
}

function getRecentMonthsYmd(count) {
  const n = Math.max(1, Math.min(6, Number(count) || 3));
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    out.push(`${y}${m}`);
  }
  return out;
}

function parseXmlTag(xmlBlock, tagNames) {
  for (const tag of tagNames) {
    const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i');
    const m = xmlBlock.match(re);
    if (m && m[1] != null) {
      return m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').trim();
    }
  }
  return '';
}

function parseNumKorean(str) {
  const cleaned = String(str || '').replace(/,/g, '').replace(/[^0-9.-]/g, '').trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function medianOf(nums) {
  const arr = (nums || []).filter(n => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  if (!arr.length) return 0;
  const mid = Math.floor(arr.length / 2);
  return arr.length % 2 === 1 ? arr[mid] : Math.round((arr[mid - 1] + arr[mid]) / 2);
}

function avgOf(nums) {
  const arr = (nums || []).filter(n => Number.isFinite(n) && n > 0);
  if (!arr.length) return 0;
  return Math.round(arr.reduce((s, v) => s + v, 0) / arr.length);
}

function parseMolitXmlItems(xmlText, category) {
  const meta = REAL_TRADE_ENDPOINTS[category] || REAL_TRADE_ENDPOINTS.commercial_sale;
  const resultCode = parseXmlTag(xmlText, ['resultCode', 'returnReasonCode']);
  const resultMsg = parseXmlTag(xmlText, ['resultMsg', 'returnAuthMsg', 'errMsg']);
  if (resultCode && !['00', '000', '0'].includes(resultCode)) {
    return { items: [], apiError: `${resultMsg || 'API 오류'} (코드 ${resultCode})` };
  }

  const matches = xmlText.match(/<item>[\s\S]*?<\/item>/gi) || [];
  const items = [];
  for (const block of matches) {
    const cancelType = parseXmlTag(block, ['cdealType', '해제여부']);
    if (cancelType && cancelType.toUpperCase() === 'O') continue;

    const dong = parseXmlTag(block, ['umdNm', '법정동', 'umdCd']);
    const jibun = parseXmlTag(block, ['jibun', '지번']);
    const year = parseXmlTag(block, ['dealYear', '년']);
    const month = String(parseXmlTag(block, ['dealMonth', '월']) || '').padStart(2, '0');
    const day = String(parseXmlTag(block, ['dealDay', '일']) || '').padStart(2, '0');
    const dealDate = year ? `${year}-${month || '01'}-${day || '01'}` : '';
    const floor = parseXmlTag(block, ['floor', '층']);
    const buildYear = parseXmlTag(block, ['buildYear', '건축년도']);
    const dealType = parseXmlTag(block, ['dealingGbn', '거래유형', 'contractType', '계약구분']);

    let name = '';
    let subType = '';
    let areaSqm = 0;
    let landAreaSqm = 0;
    let dealAmount = 0;
    let deposit = 0;
    let monthlyRent = 0;
    let extraDetail = '';

    if (category === 'commercial_sale' || category === 'factory_sale') {
      const bUse = parseXmlTag(block, ['buildingUse', '건물주용도']);
      const bType = parseXmlTag(block, ['buildingType', '유형']);
      const landUse = parseXmlTag(block, ['landUse', '용도지역']);
      const share = parseXmlTag(block, ['shareDealingType', '지분거래구분']);
      name = bUse || bType || meta.label;
      subType = [bType, landUse, share].filter(Boolean).join(' · ');
      areaSqm = parseNumKorean(parseXmlTag(block, ['buildingAr', '건물면적']));
      landAreaSqm = parseNumKorean(parseXmlTag(block, ['plottageAr', '대지면적']));
      if (areaSqm <= 0 && landAreaSqm > 0) areaSqm = landAreaSqm;
      dealAmount = parseNumKorean(parseXmlTag(block, ['dealAmount', '거래금액']));
      extraDetail = [
        landAreaSqm > 0 ? `대지 ${Math.round(landAreaSqm * 10) / 10}㎡` : '',
        dealType || ''
      ].filter(Boolean).join(' · ');
    } else if (category === 'land_sale') {
      const jimok = parseXmlTag(block, ['jimok', '지목']);
      const landUse = parseXmlTag(block, ['landUse', '용도지역']);
      const share = parseXmlTag(block, ['shareDealingType', '지분거래구분', 'dealingGbn', '거래유형']);
      name = jimok ? `지목: ${jimok}` : '토지';
      subType = [landUse, share].filter(Boolean).join(' · ');
      areaSqm = parseNumKorean(parseXmlTag(block, ['dealArea', '거래면적', 'plottageAr', '대지면적']));
      landAreaSqm = areaSqm;
      dealAmount = parseNumKorean(parseXmlTag(block, ['dealAmount', '거래금액']));
    } else if (category === 'apt_sale_dev') {
      name = parseXmlTag(block, ['aptNm', '아파트']) || meta.label;
      const aptDong = parseXmlTag(block, ['aptDong', '동']);
      const roadNm = parseXmlTag(block, ['roadNm', '도로명']);
      const roadBon = parseXmlTag(block, ['roadNmBonbun', '도로명건물본번호코드']).replace(/^0+/, '');
      const roadBu = parseXmlTag(block, ['roadNmBubun', '도로명건물부번호코드']).replace(/^0+/, '');
      const fullRoad = roadNm ? `${roadNm}${roadBon ? ' ' + roadBon + (roadBu ? '-' + roadBu : '') : ''}` : '';
      const rgstDate = parseXmlTag(block, ['rgstDate', '등기일자']);
      const buyerGbn = parseXmlTag(block, ['buyerGbn', '매수자']);
      const slerGbn = parseXmlTag(block, ['slerGbn', '매도자']);
      const agentSgg = parseXmlTag(block, ['estateAgentSggNm', '중개사소재지']);
      subType = [aptDong ? `${aptDong}` : '', fullRoad || '', dealType || ''].filter(Boolean).join(' · ');
      extraDetail = [
        rgstDate ? `등기 ${rgstDate}` : '',
        (slerGbn || buyerGbn) ? `${slerGbn || '-'}→${buyerGbn || '-'}` : '',
        agentSgg ? `중개:${agentSgg}` : ''
      ].filter(Boolean).join(' / ');
      areaSqm = parseNumKorean(parseXmlTag(block, ['excluUseAr', '전용면적']));
      dealAmount = parseNumKorean(parseXmlTag(block, ['dealAmount', '거래금액']));
    } else if (meta.dealKind === 'sale') {
      name = parseXmlTag(block, ['aptNm', '아파트', 'offiNm', '단지', 'mhouseNm', '연립다세대', 'houseType', '주택유형']) || meta.label;
      subType = parseXmlTag(block, ['houseType', '주택유형', 'buildingUse', '건물주용도']) || meta.label;
      areaSqm = parseNumKorean(parseXmlTag(block, ['excluUseAr', '전용면적', 'totalFloorAr', '연면적']));
      landAreaSqm = parseNumKorean(parseXmlTag(block, ['plottageAr', '대지면적']));
      dealAmount = parseNumKorean(parseXmlTag(block, ['dealAmount', '거래금액']));
    } else {
      name = parseXmlTag(block, ['aptNm', '아파트', 'offiNm', '단지', 'mhouseNm', '연립다세대', 'houseType', '주택유형']) || meta.label;
      subType = parseXmlTag(block, ['contractTerm', '계약기간', 'useRRRight', '갱신요구권사용']) || '';
      areaSqm = parseNumKorean(parseXmlTag(block, ['excluUseAr', '전용면적', 'totalFloorAr', '계약면적']));
      deposit = parseNumKorean(parseXmlTag(block, ['deposit', '보증금액', '보증금']));
      monthlyRent = parseNumKorean(parseXmlTag(block, ['monthlyRent', '월세금액', '월세']));
    }

    const areaPyeong = areaSqm > 0 ? Math.round((areaSqm / 3.305785) * 10) / 10 : 0;
    const baseMetric = meta.dealKind === 'sale' ? dealAmount : deposit;
    const pricePerPyeong = (meta.dealKind === 'sale' && areaPyeong > 0 && dealAmount > 0)
      ? Math.round(dealAmount / areaPyeong)
      : (meta.dealKind === 'rent' && areaPyeong > 0 && deposit > 0 && monthlyRent === 0)
        ? Math.round(deposit / areaPyeong)
        : 0;

    if (baseMetric <= 0 && monthlyRent <= 0) continue;

    items.push({
      dong: dong || '-',
      jibun: jibun || '',
      name: name || meta.label,
      subType,
      extraDetail,
      dealDate,
      floor: floor ? `${floor}층` : (category === 'land_sale' ? '토지' : '-'),
      buildYear: buildYear || '-',
      dealType: dealType || '',
      areaSqm: Math.round(areaSqm * 10) / 10,
      areaPyeong,
      landAreaSqm: Math.round(landAreaSqm * 10) / 10,
      dealAmount,
      deposit,
      monthlyRent,
      pricePerPyeong
    });
  }

  return { items, apiError: '' };
}

function buildRealTradeStats(items, category) {
  const meta = REAL_TRADE_ENDPOINTS[category] || REAL_TRADE_ENDPOINTS.commercial_sale;
  const sorted = [...items].sort((a, b) => String(b.dealDate || '').localeCompare(String(a.dealDate || '')));

  if (meta.dealKind === 'sale') {
    const amounts = sorted.map(x => x.dealAmount).filter(n => n > 0);
    const ppList = sorted.map(x => x.pricePerPyeong).filter(n => n > 0);
    const minVal = amounts.length ? Math.min(...amounts) : 0;
    const maxVal = amounts.length ? Math.max(...amounts) : 0;

    const buckets = [];
    if (amounts.length > 0 && maxVal > minVal) {
      const step = Math.max(1, Math.ceil((maxVal - minVal) / 5));
      for (let i = 0; i < 5; i++) {
        const lo = minVal + step * i;
        const hi = i === 4 ? maxVal + 1 : minVal + step * (i + 1);
        const cnt = amounts.filter(v => v >= lo && v < hi).length;
        buckets.push({ min: lo, max: Math.min(hi, maxVal), count: cnt });
      }
    } else if (amounts.length > 0) {
      buckets.push({ min: minVal, max: maxVal, count: amounts.length });
    }

    return {
      dealKind: 'sale',
      count: sorted.length,
      medianAmount: medianOf(amounts),
      avgAmount: avgOf(amounts),
      minAmount: minVal,
      maxAmount: maxVal,
      medianPerPyeong: medianOf(ppList),
      avgPerPyeong: avgOf(ppList),
      buckets
    };
  }

  const jeonse = sorted.filter(x => (x.monthlyRent || 0) === 0);
  const wolse = sorted.filter(x => (x.monthlyRent || 0) > 0);
  const allDeposits = sorted.map(x => x.deposit).filter(n => n > 0);
  const jeonseDeposits = jeonse.map(x => x.deposit).filter(n => n > 0);
  const wolseDeposits = wolse.map(x => x.deposit).filter(n => n > 0);
  const wolseRents = wolse.map(x => x.monthlyRent).filter(n => n > 0);
  const jeonsePP = jeonse.map(x => x.pricePerPyeong).filter(n => n > 0);

  const buckets = [
    { label: '전세 (월세 0원)', count: jeonse.length },
    { label: '월세 50만 미만', count: wolse.filter(x => x.monthlyRent < 50).length },
    { label: '월세 50~100만', count: wolse.filter(x => x.monthlyRent >= 50 && x.monthlyRent < 100).length },
    { label: '월세 100~150만', count: wolse.filter(x => x.monthlyRent >= 100 && x.monthlyRent < 150).length },
    { label: '월세 150만 이상', count: wolse.filter(x => x.monthlyRent >= 150).length }
  ].filter(b => b.count > 0);

  const rentBaseDeposits = jeonseDeposits.length ? jeonseDeposits : allDeposits;
  return {
    dealKind: 'rent',
    count: sorted.length,
    jeonseCount: jeonse.length,
    wolseCount: wolse.length,
    medianAmount: medianOf(rentBaseDeposits),
    avgAmount: avgOf(rentBaseDeposits),
    minAmount: rentBaseDeposits.length ? Math.min(...rentBaseDeposits) : 0,
    maxAmount: rentBaseDeposits.length ? Math.max(...rentBaseDeposits) : 0,
    medianDeposit: medianOf(wolseDeposits),
    avgDeposit: avgOf(wolseDeposits),
    minWolseDeposit: wolseDeposits.length ? Math.min(...wolseDeposits) : 0,
    maxWolseDeposit: wolseDeposits.length ? Math.max(...wolseDeposits) : 0,
    medianMonthlyRent: medianOf(wolseRents),
    avgMonthlyRent: avgOf(wolseRents),
    medianPerPyeong: medianOf(jeonsePP),
    avgPerPyeong: avgOf(jeonsePP),
    buckets
  };
}

function generateDemoRealTradeItems(category, lawdCd, monthsCount) {
  const reg = DAEGU_REGIONS_META[lawdCd] || { name: `지역(${lawdCd})`, dongs: ['중심동', '역세권동', '신규동'], priceMult: 0.9 };
  const ymList = getRecentMonthsYmd(monthsCount);
  const m = reg.priceMult;
  const dongs = reg.dongs;
  const nowKst = new Date(Date.now() + 9 * 3600 * 1000);
  const curYm = `${nowKst.getUTCFullYear()}${String(nowKst.getUTCMonth() + 1).padStart(2, '0')}`;
  const curDayCap = Math.max(1, Math.min(28, nowKst.getUTCDate()));

  let seed = (Number(lawdCd) || 27260) + category.split('').reduce((s, c) => s + c.charCodeAt(0) * 17, 0);
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  const templates = {
    commercial_sale: {
      names: ['제1종근린생활시설', '제2종근린생활시설', '업무시설(사무소)', '판매시설(상가)', '근린상가·복합빌딩'],
      subTypes: ['집합 · 일반상업지역', '일반 · 제2종일반주거', '집합 · 준주거지역', '일반 · 중심상업지역'],
      areas: [42, 68, 95, 132, 198, 310, 480],
      basePerPyeong: 1650
    },
    land_sale: {
      names: ['지목: 대 (상업·주거용지)', '지목: 대 (근생부지)', '지목: 전 (개발예정지)', '지목: 답', '지목: 잡종지'],
      subTypes: ['일반상업지역 · 단독거래', '제2종일반주거 · 단독거래', '준주거지역 · 단독거래', '자연녹지지역 · 지분'],
      areas: [165, 248, 330, 495, 660, 990],
      basePerPyeong: 1180
    },
    factory_sale: {
      names: ['공장(제조업소)', '창고시설(물류창고)', '지식산업센터·공장', '근생겸용 창고'],
      subTypes: ['일반 · 일반공업지역', '일반 · 준공업지역', '집합 · 공업지역', '일반 · 자연녹지'],
      areas: [220, 380, 560, 820, 1250],
      basePerPyeong: 780
    },
    apt_sale: {
      names: ['래미안·힐스테이트급', '수성범어W급 대단지', '역세권 신축 아파트', '학군지 중대형 단지', '브랜드 1군 아파트'],
      subTypes: ['아파트 매매'],
      areas: [59.9, 74.8, 84.9, 84.95, 102.4, 114.8, 134.2],
      basePerPyeong: 2150
    },
    apt_sale_dev: {
      names: ['힐스테이트 대단지', '범어 브랜드 아파트', '역세권 신축 단지', '학군지 중대형 아파트', '대단지 신축 아파트'],
      subTypes: ['103동 · 달구벌대로 · 중개거래', '108동 · 동대구로 · 중개거래', '205동 · 수성로 · 직거래'],
      areas: [59.9, 74.8, 84.9, 84.95, 102.4, 114.8],
      basePerPyeong: 2180,
      extraDetails: ['등기완료 / 개인→개인 / 중개:대구 수성구', '등기진행 / 개인→개인 / 중개:대구 수성구', '등기완료 / 법인→개인 / 중개:대구 중구']
    },
    apt_rent: {
      names: ['역세권 신축 단지', '학군지 브랜드 아파트', '중소형 실거주 단지', '대단지 아파트'],
      subTypes: ['신규계약', '갱신계약'],
      areas: [59.9, 74.9, 84.9, 84.95, 101.8],
      baseDepositPerPyeong: 1180
    },
    offi_sale: {
      names: ['역세권 주거형 오피스텔', '아파텔 3룸 오피스텔', '초역세권 수익형 오피스텔', '도심 업무형 오피스텔'],
      subTypes: ['오피스텔 매매'],
      areas: [24.5, 33.2, 54.8, 72.4, 84.2],
      basePerPyeong: 1320
    },
    offi_rent: {
      names: ['역세권 풀옵션 오피스텔', '주거형 투룸 아파텔', '신축 오피스텔', '직주근접 원룸형'],
      subTypes: ['신규계약', '갱신계약'],
      areas: [22.4, 29.8, 48.5, 68.2, 84.0],
      baseDepositPerPyeong: 860
    },
    rh_sale: {
      names: ['신축 다세대 빌라', '테라스 연립주택', '역세권 쓰리룸 다세대', '학군지 연립주택'],
      subTypes: ['다세대', '연립'],
      areas: [46.2, 58.4, 69.5, 81.2],
      basePerPyeong: 1120
    },
    rh_rent: {
      names: ['역세권 투룸 다세대', '신축 쓰리룸 빌라', '리모델링 연립'],
      subTypes: ['신규계약', '갱신계약'],
      areas: [38.5, 52.0, 66.4, 78.0],
      baseDepositPerPyeong: 690
    },
    sh_sale: {
      names: ['다가구 주택(통매매)', '상가주택(1층 근생)', '단독주택(리모델링)', '코너 다가구 원룸건물'],
      subTypes: ['다가구', '단독', '상가주택'],
      areas: [135, 195, 265, 340, 420],
      basePerPyeong: 1280
    },
    sh_rent: {
      names: ['단독·다가구 1.5룸', '다가구 투룸(주인세대 외)', '상가주택 2층 주거', '신축 다가구 풀옵션'],
      subTypes: ['신규계약', '갱신계약'],
      areas: [28.0, 42.5, 56.0, 74.0],
      baseDepositPerPyeong: 580
    }
  };

  const tpl = templates[category] || templates.commercial_sale;
  const meta = REAL_TRADE_ENDPOINTS[category] || REAL_TRADE_ENDPOINTS.commercial_sale;
  const items = [];
  const totalCount = Math.min(90, Math.max(24, ymList.length * 16));

  for (let i = 0; i < totalCount; i++) {
    const ym = ymList[i % ymList.length];
    const maxDay = ym === curYm ? curDayCap : 28;
    const day = String(Math.max(1, Math.min(maxDay, Math.floor(rand() * maxDay) + 1))).padStart(2, '0');
    const dong = dongs[i % dongs.length];
    const areaSqm = tpl.areas[Math.floor(rand() * tpl.areas.length)];
    const areaPyeong = Math.round((areaSqm / 3.305785) * 10) / 10;
    const jitter = 0.84 + rand() * 0.34;
    const buildYear = category === 'land_sale' ? '-' : String(2004 + Math.floor(rand() * 21));
    const floorNum = (category === 'sh_sale' || category === 'land_sale' || category === 'factory_sale') ? '' : String(1 + Math.floor(rand() * (category.startsWith('apt') ? 22 : 8)));
    const name = `${dong} ${tpl.names[i % tpl.names.length]}`;
    const subType = tpl.subTypes[i % tpl.subTypes.length];
    const extraDetail = tpl.extraDetails ? tpl.extraDetails[i % tpl.extraDetails.length] : '';

    if (meta.dealKind === 'sale') {
      const pp = Math.round(tpl.basePerPyeong * m * jitter);
      const dealAmount = Math.round((pp * areaPyeong) / 500) * 500;
      items.push({
        dong,
        jibun: `${100 + Math.floor(rand() * 800)}-${Math.floor(rand() * 15) + 1}`,
        name,
        subType,
        extraDetail,
        dealDate: `${ym.slice(0, 4)}-${ym.slice(4, 6)}-${day}`,
        floor: category === 'land_sale' ? '토지' : (floorNum ? `${floorNum}층` : '통건물'),
        buildYear,
        dealType: rand() > 0.25 ? '중개거래' : '직거래',
        areaSqm,
        areaPyeong,
        landAreaSqm: (category === 'commercial_sale' || category === 'sh_sale' || category === 'factory_sale') ? Math.round(areaSqm * 0.72) : (category === 'land_sale' ? areaSqm : 0),
        dealAmount: Math.max(5000, dealAmount),
        deposit: 0,
        monthlyRent: 0,
        pricePerPyeong: areaPyeong > 0 ? Math.round(Math.max(5000, dealAmount) / areaPyeong) : 0
      });
    } else {
      const isJeonse = rand() > 0.48;
      const fullDep = Math.round((tpl.baseDepositPerPyeong * m * jitter * areaPyeong) / 500) * 500;
      const deposit = isJeonse ? Math.max(5000, fullDep) : Math.max(500, Math.round((fullDep * (0.12 + rand() * 0.28)) / 500) * 500);
      const monthlyRent = isJeonse ? 0 : Math.max(35, Math.round(((fullDep - deposit) * 0.0048) / 5) * 5);
      items.push({
        dong,
        jibun: `${100 + Math.floor(rand() * 800)}`,
        name,
        subType,
        extraDetail: '',
        dealDate: `${ym.slice(0, 4)}-${ym.slice(4, 6)}-${day}`,
        floor: floorNum ? `${floorNum}층` : '2층',
        buildYear,
        dealType: isJeonse ? '전세' : '월세',
        areaSqm,
        areaPyeong,
        landAreaSqm: 0,
        dealAmount: 0,
        deposit,
        monthlyRent,
        pricePerPyeong: (isJeonse && areaPyeong > 0) ? Math.round(deposit / areaPyeong) : 0
      });
    }
  }
  return items;
}

async function handleRealTrade(req, res, body) {
  const category = REAL_TRADE_ENDPOINTS[body && body.category] ? body.category : 'commercial_sale';
  const meta = REAL_TRADE_ENDPOINTS[category];
  const lawdCd = String((body && body.lawdCd) || '27260').replace(/[^0-9]/g, '').slice(0, 5) || '27260';
  const months = Math.max(1, Math.min(6, Number(body && body.months) || 3));
  const dongFilter = String((body && body.dong) || '').trim();
  const keywordRaw = String((body && body.keyword) || '').trim();
  const keywordTokens = keywordRaw.toLowerCase().split(/\s+/).filter(Boolean);
  const keywordCompact = keywordRaw.toLowerCase().replace(/\s+/g, '');
  const minPyeong = Number(body && body.minPyeong) || 0;
  const maxPyeong = Number(body && body.maxPyeong) || 0;
  const regionLabelOverride = String((body && body.regionName) || '').trim();

  const rawKey = String((body && body.serviceKey) || process.env.DATA_GO_KR_API_KEY || '').trim();
  const ymList = getRecentMonthsYmd(months);
  const regInfo = DAEGU_REGIONS_META[lawdCd] || { name: regionLabelOverride || `지역코드 ${lawdCd}` };
  const resolvedRegionName = regionLabelOverride || regInfo.name;

  const applyBaseFilters = (list) => list.filter(it => {
    if (dongFilter && !String(it.dong || '').includes(dongFilter)) return false;
    if (minPyeong > 0 && (!(it.areaPyeong > 0) || it.areaPyeong < minPyeong)) return false;
    if (maxPyeong > 0 && (!(it.areaPyeong > 0) || it.areaPyeong > maxPyeong)) return false;
    return true;
  });

  const applyKeywordFilter = (list) => {
    if (!keywordCompact) return list;
    return list.filter(it => {
      const hay = `${it.dong} ${it.name} ${it.subType} ${it.jibun} ${it.extraDetail || ''}`.toLowerCase();
      const hayCompact = hay.replace(/\s+/g, '');
      if (hayCompact.includes(keywordCompact)) return true;
      return keywordTokens.length > 1 && keywordTokens.every(tok => hayCompact.includes(tok));
    });
  };

  const extractTopComplexNames = (baseList) => {
    if (!['apt_sale', 'apt_sale_dev', 'apt_rent', 'offi_sale', 'offi_rent', 'rh_sale', 'rh_rent'].includes(category)) {
      return [];
    }
    const counts = new Map();
    for (const it of baseList) {
      const nm = String(it.name || '').trim();
      if (!nm || nm === meta.label) continue;
      counts.set(nm, (counts.get(nm) || 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([name, count]) => ({ name, count }));
  };

  if (!rawKey) {
    const rawItems = generateDemoRealTradeItems(category, lawdCd, months);
    const baseFiltered = applyBaseFilters(rawItems);
    const topNames = extractTopComplexNames(baseFiltered);
    const filtered = applyKeywordFilter(baseFiltered);
    const stats = buildRealTradeStats(filtered, category);
    return res.status(200).json({
      ok: true,
      mode: 'demo',
      isDemo: true,
      needsApiKey: true,
      category,
      categoryLabel: meta.label,
      group: meta.group,
      dealKind: meta.dealKind,
      datasetName: meta.datasetName,
      lawdCd,
      regionName: resolvedRegionName,
      keyword: keywordRaw,
      topNames,
      months: ymList,
      totalMatched: filtered.length,
      notice: `⚠️ [체험용 시뮬레이션 데이터 — 실제 실거래가 아님 · 손님 브리핑 첨부 불가] 공공데이터포털 인증키가 아직 연결되지 않아 가상 예시로 표시 중입니다. 상단 [인증키 설정]에 키를 저장하거나 Vercel 환경변수(DATA_GO_KR_API_KEY)를 설정하시면 국토교통부 실시간 자료가 조회됩니다.`,
      stats,
      items: filtered.sort((a, b) => String(b.dealDate || '').localeCompare(String(a.dealDate || ''))).slice(0, 500)
    });
  }

  const encodedKey = encodeDataGoKrKey(rawKey);
  const fetchMonthOnce = async (baseUrl, ym, timeoutMs) => {
    const url = `${baseUrl}?serviceKey=${encodedKey}&LAWD_CD=${encodeURIComponent(lawdCd)}&DEAL_YMD=${encodeURIComponent(ym)}&pageNo=1&numOfRows=500`;
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const resp = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/xml,text/xml,*/*' } });
      const text = await resp.text();
      if (!resp.ok) {
        return { items: [], error: `HTTP ${resp.status}`, isTransient: resp.status >= 500, tryNextUrl: resp.status === 404 || resp.status >= 500 };
      }
      const parsed = parseMolitXmlItems(text, category);
      if (parsed.apiError) {
        const tryNextUrl = /NO_OPENAPI_SERVICE|\b12\b/.test(parsed.apiError);
        return { items: [], error: parsed.apiError, isTransient: false, tryNextUrl };
      }
      return { items: parsed.items, error: '', isTransient: false, tryNextUrl: false };
    } catch (err) {
      const isTimeout = err && err.name === 'AbortError';
      return {
        items: [],
        error: isTimeout ? '응답 시간 초과' : String(err && err.message || '네트워크 오류'),
        isTransient: true,
        tryNextUrl: false
      };
    } finally {
      clearTimeout(tid);
    }
  };

  const fetchMonth = async (ym) => {
    let lastError = '';
    let lastTransient = false;
    for (const baseUrl of meta.urls) {
      let r = await fetchMonthOnce(baseUrl, ym, 15000);
      if (r.error && r.isTransient) {
        r = await fetchMonthOnce(baseUrl, ym, 13000);
      }
      if (!r.error) return { ym, items: r.items, error: '', isTransient: false };
      lastError = r.error;
      lastTransient = r.isTransient;
      if (!r.tryNextUrl) return { ym, items: [], error: lastError, isTransient: lastTransient };
    }
    return { ym, items: [], error: lastError, isTransient: lastTransient };
  };

  const results = await Promise.all(ymList.map(fetchMonth));
  const allItems = [];
  const errors = [];
  const partialErrors = [];
  let isTruncated = false;
  let anyTransient = false;
  for (const r of results) {
    if (r.items && r.items.length) {
      allItems.push(...r.items);
      if (r.items.length >= 500) isTruncated = true;
    }
    if (r.error) {
      errors.push(r.error);
      partialErrors.push(`${r.ym}: ${r.error}`);
      if (r.isTransient) anyTransient = true;
    }
  }

  if (allItems.length === 0 && errors.length > 0) {
    const errMsg = anyTransient
      ? `국토교통부 공공서버 응답이 일시적으로 지연되었습니다(${errors[0]}). 인증키는 정상 연결되어 있으니 아래 [다시 조회] 버튼을 눌러보세요.`
      : `국토교통부 API 조회 오류: ${errors[0]}. 공공데이터포털(data.go.kr)에서 "${meta.datasetName}" 활용신청 승인 여부와 인증키를 확인해 주세요.`;
    return res.status(200).json({
      ok: false,
      mode: 'live-error',
      isTransient: anyTransient,
      category,
      categoryLabel: meta.label,
      datasetName: meta.datasetName,
      lawdCd,
      regionName: resolvedRegionName,
      months: ymList,
      error: errMsg
    });
  }

  const baseFiltered = applyBaseFilters(allItems);
  const topNames = extractTopComplexNames(baseFiltered);
  const filtered = applyKeywordFilter(baseFiltered);
  const stats = buildRealTradeStats(filtered, category);

  return res.status(200).json({
    ok: true,
    mode: 'live',
    isDemo: false,
    needsApiKey: false,
    category,
    categoryLabel: meta.label,
    group: meta.group,
    dealKind: meta.dealKind,
    datasetName: meta.datasetName,
    lawdCd,
    regionName: resolvedRegionName,
    keyword: keywordRaw,
    topNames,
    months: ymList,
    totalBeforeFilter: allItems.length,
    totalMatched: filtered.length,
    isTruncated: isTruncated || filtered.length > 500,
    partialErrors: partialErrors.length ? partialErrors : undefined,
    stats,
    items: filtered.sort((a, b) => String(b.dealDate || '').localeCompare(String(a.dealDate || ''))).slice(0, 500)
  });
}

// -----------------------------------------------------------------------------
// FEATURE 2: SEMAS Commercial Area & Underserved Business Analyzer
// -----------------------------------------------------------------------------
const COMMERCIAL_BENCHMARKS = [
  { key: '음식점·식당', targetShare: 0.25, icon: '🍽️', pitch: '주변 직장인·거주 세대에 비해 식당 수가 적은 편이라 점심·저녁 장사 자리를 찾는 분께 권하기 좋습니다.' },
  { key: '카페·디저트', targetShare: 0.10, icon: '☕', pitch: '인근 오피스·학군 규모 대비 카페가 덜 몰려 있어 테이크아웃이나 베이커리 카페 입점 여력이 있습니다.' },
  { key: '병의원·약국', targetShare: 0.08, icon: '🏥', pitch: '반경 안에 병의원 수가 적은 구간이라 내과·정형외과·치과·한의원 등 1차 진료과 개원 자리로 괜찮습니다.' },
  { key: '학원·교육', targetShare: 0.10, icon: '📚', pitch: '주거·학교 배후 대비 학원 밀도가 높지 않아 보습·예체능·어학원 수요를 받기 좋은 위치입니다.' },
  { key: '뷰티·생활서비스', targetShare: 0.12, icon: '✂️', pitch: '미용·네일·피부관리·세탁 같은 생활 업종이 과밀하지 않아 동네 단골을 만들기 수월합니다.' },
  { key: '소매·편의점', targetShare: 0.11, icon: '🏪', pitch: '생활소매·편의점 비중이 낮아 1층 근린상가 자리로 회전율을 내기 좋습니다.' },
  { key: '사무·전문직', targetShare: 0.08, icon: '🏢', pitch: '세무·법무·IT 등 사무실 비중이 적은 편이라 중대형 사무실 임차 수요를 노려볼 만합니다.' },
  { key: '스포츠·여가', targetShare: 0.05, icon: '🏋️', pitch: '필라테스·PT·스크린골프 같은 운동 시설이 적어 2~5층 중대형 공실에 맞추기 좋습니다.' },
  { key: '부동산·금융', targetShare: 0.04, icon: '🏦', pitch: '금융·보험·상담 업종이 많지 않아 대로변 접근성을 살리기 좋습니다.' },
  { key: '기타·생활', targetShare: 0.07, icon: '📦', pitch: '숙박·운송·수리·기타 생활 업종 분포입니다.' }
];

const MEDICAL_DEPTS = [
  { key: '내과·가정의학과', re: /내과|가정의학/ },
  { key: '정형외과·통증·재활', re: /정형외과|마취통증|통증의학|재활의학|신경외과/ },
  { key: '치과', re: /치과/ },
  { key: '한의원·한방', re: /한의원|한방/ },
  { key: '피부·성형외과', re: /피부과|성형외과/ },
  { key: '이비인후과', re: /이비인후과/ },
  { key: '소아청소년과', re: /소아|아동병원/ },
  { key: '안과', re: /안과/ },
  { key: '정신건강의학과', re: /정신건강|신경정신/ },
  { key: '약국', re: /약국/ }
];

function classifySemasStore(store) {
  const l = String(store.indsLclsNm || '');
  const m = String(store.indsMclsNm || '');
  const s = String(store.indsSclsNm || '');
  const nm = String(store.bizesNm || '');
  const codeText = `${l} ${m} ${s}`;
  const all = `${codeText} ${nm}`;

  // Exclude veterinary clinics from human medical stats
  if (/수의|동물병원|애완|반려동물/.test(all)) return '뷰티·생활서비스';

  // 1) Official SEMAS category hierarchy takes strict precedence over business name
  if (/보건의료|의원|병원|한의원|치과|약국/.test(codeText)) return '병의원·약국';
  if (/비알코올|카페|커피|제과|제빵|베이커리|디저트|떡|도넛|아이스크림/.test(codeText)) return '카페·디저트';
  if (/음식|식당|한식|중식|일식|서양식|치킨|분식|구내식당|주점|호프|패스트푸드/.test(codeText)) return '음식점·식당';
  if (/교육|학원|교습|독서실|스터디|유치원|어린이집/.test(codeText)) return '학원·교육';
  if (/미용|이용|네일|피부관리|세탁|수선|마사지|사진|욕탕/.test(codeText)) return '뷰티·생활서비스';
  if (/스포츠|여가|헬스|체력단련|필라테스|요가|골프|당구|볼링|태권도|체육/.test(codeText)) return '스포츠·여가';
  if (/부동산|공인중개|금융|보험|은행/.test(codeText)) return '부동산·금융';
  if (/과학·기술|전문서비스|법무|회계|세무|광고|디자인|건축|엔지니어링|소프트웨어|사무/.test(codeText)) return '사무·전문직';
  if (/소매|편의점|슈퍼|마트|잡화|의류|화장품|안경|문구|꽃|서점|가전|철물/.test(codeText)) return '소매·편의점';

  // 2) Fallback to business name only when SEMAS category is vague/empty
  if (/의원$|병원$|한의원|치과|약국/.test(nm)) return '병의원·약국';
  if (/커피|카페|베이커리|디저트/.test(nm)) return '카페·디저트';
  if (/식당|김밥|국밥|치킨|갈비|포차/.test(nm)) return '음식점·식당';
  if (/학원|교습소|스터디카페/.test(nm)) return '학원·교육';
  if (/미용실|헤어|네일|세탁/.test(nm)) return '뷰티·생활서비스';
  if (/필라테스|헬스|골프|요가/.test(nm)) return '스포츠·여가';
  if (/공인중개사|부동산/.test(nm)) return '부동산·금융';
  return '기타·생활';
}

function summarizeCommercialAnalysis(categoryCounts, medicalCounts, totalStores, radius, lat, lng, address, mode) {
  const total = Math.max(1, totalStores);
  const categories = COMMERCIAL_BENCHMARKS.map(b => {
    const count = Number(categoryCounts[b.key] || 0);
    const sharePct = Math.round((count / total) * 1000) / 10;
    const expectedCount = Math.max(1, Math.round(total * b.targetShare));
    const saturationIdx = Math.round((count / expectedCount) * 100);
    const status = saturationIdx >= 125 ? '과포화' : (saturationIdx <= 78 ? '공백(추천)' : '적정');
    return {
      key: b.key,
      icon: b.icon,
      count,
      sharePct,
      expectedCount,
      saturationIdx,
      status,
      pitch: b.pitch
    };
  }).sort((a, b) => b.count - a.count);

  const opportunities = [...categories]
    .filter(c => c.key !== '기타·생활')
    .sort((a, b) => a.saturationIdx - b.saturationIdx)
    .slice(0, 3);

  const saturated = [...categories]
    .filter(c => c.key !== '기타·생활' && c.saturationIdx >= 115)
    .sort((a, b) => b.saturationIdx - a.saturationIdx)
    .slice(0, 2);

  const medicalBreakdown = MEDICAL_DEPTS.map(d => ({
    dept: d.key,
    count: Number(medicalCounts[d.key] || 0)
  }));
  const missingMedical = medicalBreakdown.filter(m => m.count === 0).map(m => m.dept);

  return {
    ok: true,
    mode,
    isDemo: mode === 'demo',
    needsApiKey: mode === 'demo',
    address: address || `위도 ${lat}, 경도 ${lng}`,
    lat,
    lng,
    radius,
    totalStores,
    categories,
    opportunities,
    saturated,
    medicalBreakdown,
    missingMedical
  };
}

function generateDemoCommercialArea(lat, lng, radius, address) {
  const addr = String(address || '');
  const scale = radius <= 300 ? 0.42 : (radius >= 1000 ? 2.15 : 1.0);
  // Seeded by lat/lng/address so different locations give distinct, realistic Daegu commercial profiles
  let seed = Math.round((Math.abs(lat) * 10000 + Math.abs(lng) * 10000)) + addr.length * 131;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  let baseTotal = 260;
  let profile = {};
  if (/범어|황금|만촌|수성/.test(addr)) {
    baseTotal = 340;
    profile = { '학원·교육': 1.45, '병의원·약국': 1.25, '카페·디저트': 1.15, '스포츠·여가': 0.55, '사무·전문직': 0.72, '음식점·식당': 0.92 };
  } else if (/동성로|반월당|삼덕|중구/.test(addr)) {
    baseTotal = 460;
    profile = { '음식점·식당': 1.35, '카페·디저트': 1.45, '뷰티·생활서비스': 1.25, '학원·교육': 0.48, '스포츠·여가': 0.60, '소매·편의점': 1.15 };
  } else if (/동대구|신천|신암|동구/.test(addr)) {
    baseTotal = 310;
    profile = { '음식점·식당': 1.22, '사무·전문직': 1.30, '병의원·약국': 0.65, '스포츠·여가': 0.58, '학원·교육': 0.68 };
  } else if (/상인|월성|죽전|감삼|달서/.test(addr)) {
    baseTotal = 330;
    profile = { '음식점·식당': 1.18, '학원·교육': 1.28, '병의원·약국': 1.05, '사무·전문직': 0.52, '스포츠·여가': 0.65 };
  } else {
    baseTotal = 240;
    profile = { '음식점·식당': 1.15, '소매·편의점': 1.12, '병의원·약국': 0.62, '카페·디저트': 0.74, '스포츠·여가': 0.55 };
  }

  const targetTotal = Math.max(45, Math.round(baseTotal * scale * (0.9 + rand() * 0.2)));
  const categoryCounts = {};
  let sum = 0;
  for (const b of COMMERCIAL_BENCHMARKS) {
    const mult = (profile[b.key] || 1.0) * (0.78 + rand() * 0.44);
    const c = Math.max(2, Math.round(targetTotal * b.targetShare * mult));
    categoryCounts[b.key] = c;
    sum += c;
  }

  const medTotal = categoryCounts['병의원·약국'] || 10;
  const medicalCounts = {};
  MEDICAL_DEPTS.forEach((d, idx) => {
    const w = idx < 4 ? 0.16 : (idx === 9 ? 0.22 : 0.055);
    const val = Math.round(medTotal * w * (0.4 + rand() * 1.1));
    medicalCounts[d.key] = idx >= 5 && rand() < 0.42 ? 0 : val;
  });

  const out = summarizeCommercialAnalysis(categoryCounts, medicalCounts, sum, radius, lat, lng, address, 'demo');
  out.notice = '⚠️ [체험용 시뮬레이션 모델 — 실제 상권 집계 아님 · 손님 브리핑 첨부 불가] 공공데이터포털 무료 인증키를 입력하면 소상공인시장진흥공단 실시간 영업 업소 수와 공백 업종이 집계됩니다.';
  return out;
}

const _semasCache = new Map();
const SEMAS_CACHE_TTL_MS = 10 * 60 * 1000;
const _geoCache = new Map();

const DAEGU_QUICK_LANDMARKS = [
  { kw: '범어네거리', lat: 35.8588, lng: 128.6285, label: '대구 수성구 범어네거리' },
  { kw: '만촌네거리', lat: 35.8584, lng: 128.6416, label: '대구 수성구 만촌네거리' },
  { kw: '황금네거리', lat: 35.8445, lng: 128.6258, label: '대구 수성구 황금네거리' },
  { kw: '수성네거리', lat: 35.8581, lng: 128.6177, label: '대구 수성구 수성네거리' },
  { kw: '수성못', lat: 35.8275, lng: 128.6177, label: '대구 수성구 수성못' },
  { kw: '동대구역', lat: 35.8778, lng: 128.6286, label: '대구 동구 동대구역' },
  { kw: '반월당', lat: 35.8655, lng: 128.5934, label: '대구 중구 반월당' },
  { kw: '동성로', lat: 35.8688, lng: 128.5955, label: '대구 중구 동성로' },
  { kw: '중앙로역', lat: 35.8714, lng: 128.5958, label: '대구 중구 중앙로역' },
  { kw: '상인네거리', lat: 35.8190, lng: 128.5376, label: '대구 달서구 상인네거리' },
  { kw: '죽전네거리', lat: 35.8515, lng: 128.5355, label: '대구 달서구 죽전네거리' },
  { kw: '두류네거리', lat: 35.8569, lng: 128.5567, label: '대구 달서구 두류네거리' },
  { kw: '칠곡3지구', lat: 35.9426, lng: 128.5621, label: '대구 북구 칠곡3지구' },
  { kw: '경북대', lat: 35.8906, lng: 128.6121, label: '대구 북구 경북대학교 인근' },
  { kw: '계명대', lat: 35.8555, lng: 128.4876, label: '대구 달서구 계명대학교 인근' },
  { kw: '성서공단', lat: 35.8435, lng: 128.4970, label: '대구 달서구 성서산업단지' },
  { kw: '혁신도시', lat: 35.8775, lng: 128.7265, label: '대구 동구 신서혁신도시' },
  { kw: '이시아폴리스', lat: 35.9212, lng: 128.6365, label: '대구 동구 이시아폴리스' },
  { kw: '테크노폴리스', lat: 35.6945, lng: 128.4585, label: '대구 달성군 테크노폴리스' },
  { kw: '영남대역', lat: 35.8364, lng: 128.7536, label: '경북 경산시 영남대역' }
];

async function queryArcGisSingle(queryStr) {
  const q = String(queryStr || '').trim();
  if (!q) return null;
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(q)}&countryCode=KOR&outFields=Addr_type,Match_addr&maxLocations=3`;
    const resp = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!resp.ok) return null;
    const data = await resp.json();
    const candidates = Array.isArray(data && data.candidates) ? data.candidates : [];
    for (const cand of candidates) {
      if (!cand || !cand.location) continue;
      const lat = Number(cand.location.y);
      const lng = Number(cand.location.x);
      const score = Number(cand.score) || 0;
      const addrType = String((cand.attributes && cand.attributes.Addr_type) || '');
      if (lat < 33 || lat > 39 || lng < 124 || lng > 132) continue;
      if (score < 76) continue;
      return {
        lat,
        lng,
        score,
        addrType,
        matchedAddress: String(cand.address || (cand.attributes && cand.attributes.Match_addr) || q)
      };
    }
  } catch (_) {} finally {
    clearTimeout(tid);
  }
  return null;
}

async function queryNominatimSingle(queryStr) {
  const q = String(queryStr || '').trim();
  if (!q) return null;
  const controller = new AbortController();
  const tid = setTimeout(() => controller.abort(), 6000);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=kr&limit=1&q=${encodeURIComponent(q)}`;
    const resp = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json', 'User-Agent': 'ChoiRealEstateBrokerTool/1.0' }
    });
    if (!resp.ok) return null;
    const arr = await resp.json();
    const top = Array.isArray(arr) ? arr[0] : null;
    if (!top) return null;
    const lat = Number(top.lat);
    const lng = Number(top.lon);
    if (lat < 33 || lat > 39 || lng < 124 || lng > 132) return null;
    return { lat, lng, score: 80, addrType: 'Nominatim', matchedAddress: q };
  } catch (_) {} finally {
    clearTimeout(tid);
  }
  return null;
}

async function geocodeKoreanPlaceServer(rawQuery) {
  const clean = String(rawQuery || '').replace(/\(#\d+[^)]*\)/g, '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length < 2) return null;

  const cached = _geoCache.get(clean);
  if (cached && (Date.now() - cached.ts) < 60 * 60 * 1000) return cached.val;

  const hasNonDaeguSido = /(서울|부산|인천|광주|대전|울산|세종|경기|강원|충북|충남|충청|전북|전남|전라|경북|경남|경상|제주)/.test(clean);
  const hasAnySido = hasNonDaeguSido || /대구/.test(clean);
  const hasSpecificNum = /(?:동|가|리|로|길)\s*\d+(?:-\d+)?/.test(clean) || /\d+-\d+/.test(clean);

  // 1) Quick landmark check only for concise landmark queries (avoids hijacking full building/street addresses)
  if (!hasSpecificNum && !hasNonDaeguSido && clean.length <= 16) {
    for (const lm of DAEGU_QUICK_LANDMARKS) {
      if (clean === lm.kw || clean === `대구 ${lm.kw}` || clean.endsWith(` ${lm.kw}`) || clean === lm.label) {
        const resVal = { lat: lm.lat, lng: lm.lng, matchedAddress: lm.label, source: 'landmark' };
        _geoCache.set(clean, { ts: Date.now(), val: resVal });
        return resVal;
      }
    }
  }

  // 2) Build prioritized candidate queries (defaulting short dong names to Daegu or Gyeongsan, while supporting all of Korea)
  const queries = [];
  if (hasAnySido) {
    queries.push(clean);
  } else if (/(중방동|정평동|옥산동|사동|임당동|계양동|백천동|하양읍|진량읍|압량읍|경산)/.test(clean)) {
    queries.push(`경북 경산시 ${clean}`);
    queries.push(clean);
  } else if (/(강남구|서초구|송파구|마포구|영등포구|해운대구|수영구|분당구|일산|포항|구미|경주|창원|김해|유성구|연수구)/.test(clean)) {
    queries.push(clean);
  } else {
    queries.push(`대구광역시 ${clean}`);
    queries.push(clean);
  }

  const dongTokenMatch = clean.match(/([가-힣0-9]{2,6}(?:동|읍|면|리|가|로|길))/);
  const keyTok = dongTokenMatch ? dongTokenMatch[1] : clean.split(/\s+/).slice(-1)[0];

  let best = null;
  for (const q of queries) {
    const hit = await queryArcGisSingle(q);
    if (!hit) continue;
    const tokMatched = keyTok && hit.matchedAddress.includes(keyTok.replace(/(?:동|읍|면)$/, ''));
    const rank = hit.score + (tokMatched ? 15 : 0) + (['PointAddress', 'StreetAddress', 'Subaddress'].includes(hit.addrType) ? 10 : 0);
    if (!best || rank > best.rank) {
      best = Object.assign({}, hit, { rank, source: 'arcgis' });
    }
    if (hit.score >= 95 && tokMatched) break;
  }

  // Reject vague region-only fallback when user typed gibberish or unmatched dong
  if (best && keyTok && keyTok.length >= 2 && best.score < 88 && !best.matchedAddress.includes(keyTok.slice(0, 2))) {
    best = null;
  }

  if (!best) {
    for (const q of queries) {
      const nom = await queryNominatimSingle(q);
      if (nom) {
        best = Object.assign({}, nom, { source: 'nominatim' });
        break;
      }
    }
  }

  if (best) {
    const out = { lat: best.lat, lng: best.lng, matchedAddress: best.matchedAddress, source: best.source };
    _geoCache.set(clean, { ts: Date.now(), val: out });
    if (_geoCache.size > 200) {
      const oldest = _geoCache.keys().next().value;
      if (oldest) _geoCache.delete(oldest);
    }
    return out;
  }
  return null;
}

async function handleCommercialArea(req, res, body) {
  const deadlineAt = Date.now() + 45000;
  let lat = Number(body && body.lat) || 0;
  let lng = Number(body && body.lng) || 0;
  const radius = Math.max(200, Math.min(2000, Number(body && body.radius) || 500));
  const address = String((body && body.address) || '대구 수성구 범어네거리').trim();
  const autoGeocode = Boolean(body && body.autoGeocode) || !lat || !lng;
  const rawKey = String((body && body.serviceKey) || process.env.DATA_GO_KR_API_KEY || '').trim();

  let resolvedAddress = '';
  let geocoded = false;
  if (autoGeocode) {
    const geo = await geocodeKoreanPlaceServer(address);
    if (!geo) {
      return res.status(200).json({
        ok: false,
        mode: 'geocode-error',
        error: `"${address}" 위치를 찾지 못했습니다. "대구 북구 침산동", "수성구 달구벌대로 2500", "경산시 사동"처럼 구·동명이나 주소를 입력해 보세요.`
      });
    }
    lat = geo.lat;
    lng = geo.lng;
    resolvedAddress = geo.matchedAddress;
    geocoded = true;
  } else {
    if (!lat) lat = 35.8581;
    if (!lng) lng = 128.6285;
  }

  if (!rawKey) {
    const demoOut = generateDemoCommercialArea(lat, lng, radius, address);
    if (resolvedAddress) demoOut.resolvedAddress = resolvedAddress;
    demoOut.geocoded = geocoded;
    return res.status(200).json(demoOut);
  }

  // Fast 10-minute cache for repeat taps on the same location/radius
  const cacheKey = `${lat.toFixed(3)}_${lng.toFixed(3)}_${radius}`;
  const cached = _semasCache.get(cacheKey);
  if (cached && (Date.now() - cached.ts) < SEMAS_CACHE_TTL_MS) {
    return res.status(200).json(Object.assign({}, cached.data, {
      address,
      lat,
      lng,
      resolvedAddress: resolvedAddress || cached.data.resolvedAddress || '',
      geocoded,
      fromCache: true
    }));
  }

  const encodedKey = encodeDataGoKrKey(rawKey);
  const fetchPage = async (pageNo, numRows = 1000, timeoutMs = 16000) => {
    const remaining = deadlineAt - Date.now();
    if (remaining < 3500) {
      return { items: [], totalCount: 0, error: '응답 예산 초과', isTransient: true };
    }
    const url = `https://apis.data.go.kr/B553077/api/open/sdsc2/storeListInRadius?serviceKey=${encodedKey}&pageNo=${pageNo}&numOfRows=${numRows}&radius=${radius}&cx=${lng}&cy=${lat}&type=json`;
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), Math.min(timeoutMs, remaining - 1500));
    try {
      const resp = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json,*/*' } });
      const text = await resp.text();
      if (!resp.ok) return { items: [], totalCount: 0, error: `HTTP ${resp.status}`, isTransient: resp.status >= 500 };
      let data = null;
      try { data = JSON.parse(text); } catch (_) {
        const errMsg = parseXmlTag(text, ['returnAuthMsg', 'resultMsg', 'errMsg']);
        return { items: [], totalCount: 0, error: errMsg || '소상공인 API 응답 형식 오류', isTransient: false };
      }
      const header = (data && data.header) || {};
      if (header.resultCode && !['00', '03'].includes(String(header.resultCode))) {
        return { items: [], totalCount: 0, error: `${header.resultMsg || 'API 오류'} (코드 ${header.resultCode})`, isTransient: false };
      }
      const b = (data && data.body) || {};
      const items = Array.isArray(b.items) ? b.items : [];
      return { items, totalCount: Number(b.totalCount) || items.length, error: '', isTransient: false };
    } catch (err) {
      const isTimeout = err && err.name === 'AbortError';
      return {
        items: [],
        totalCount: 0,
        error: isTimeout ? '응답 시간 초과' : String(err && err.message || '네트워크 오류'),
        isTransient: true
      };
    } finally {
      clearTimeout(tid);
    }
  };

  // Attempt 1: 1,000 rows (16s); if SEMAS gateway stalls/times out, fast fallback with 500 rows (13s) then 250 rows (10s)
  let p1 = await fetchPage(1, 1000, 16000);
  if (p1.error && p1.items.length === 0 && p1.isTransient) {
    p1 = await fetchPage(1, 500, 13000);
  }
  if (p1.error && p1.items.length === 0 && p1.isTransient) {
    p1 = await fetchPage(1, 250, 10000);
  }

  if (p1.error && p1.items.length === 0) {
    const msg = p1.isTransient
      ? `소상공인시장진흥공단 공공서버 응답이 일시적으로 지연되었습니다(${p1.error}). 인증키는 정상 연결되어 있으니 아래 [다시 조회] 버튼을 눌러주시거나 반경을 300m로 줄여 조회해 보세요.`
      : `소상공인 상권정보 API 오류: ${p1.error}. 공공데이터포털(data.go.kr)에서 "소상공인시장진흥공단_상가(상권)정보_API" 활용신청 상태를 확인해 주세요.`;
    return res.status(200).json({
      ok: false,
      mode: 'live-error',
      isTransient: Boolean(p1.isTransient),
      error: msg
    });
  }

  let allStores = [...p1.items];
  // Fetch page 2 only when page 1 returned full 1,000 rows and more exist (short 10s timeout; ignore page 2 failure gracefully)
  if (p1.totalCount > 1000 && allStores.length >= 1000 && (deadlineAt - Date.now()) > 6000) {
    const p2 = await fetchPage(2, 1000, 10000);
    if (p2.items && p2.items.length) allStores.push(...p2.items);
  }

  const categoryCounts = {};
  const medicalCounts = {};
  for (const st of allStores) {
    const cat = classifySemasStore(st);
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
    if (cat === '병의원·약국') {
      const text = `${st.bizesNm || ''} ${st.indsSclsNm || ''} ${st.indsMclsNm || ''}`;
      for (const d of MEDICAL_DEPTS) {
        if (d.re.test(text)) {
          medicalCounts[d.key] = (medicalCounts[d.key] || 0) + 1;
        }
      }
    }
  }

  const totalEffective = Math.max(allStores.length, p1.totalCount || 0);
  const out = summarizeCommercialAnalysis(categoryCounts, medicalCounts, allStores.length, radius, lat, lng, address, 'live');
  out.reportedTotalCount = totalEffective;
  out.partialFallback = totalEffective > allStores.length;
  if (resolvedAddress) out.resolvedAddress = resolvedAddress;
  out.geocoded = geocoded;
  out.sampleStores = allStores.slice(0, 18).map(st => ({
    name: st.bizesNm || '',
    category: st.indsSclsNm || st.indsMclsNm || st.indsLclsNm || '',
    address: st.rdnmAdr || st.lnoAdr || '',
    floor: st.flrNo ? `${st.flrNo}층` : ''
  }));
  // Never cache degraded partial responses so retries can fetch complete data
  if (!out.partialFallback) {
    _semasCache.set(cacheKey, { ts: Date.now(), data: out });
    if (_semasCache.size > 60) {
      const oldestKey = _semasCache.keys().next().value;
      if (oldestKey) _semasCache.delete(oldestKey);
    }
  }
  return res.status(200).json(out);
}

// -----------------------------------------------------------------------------
// FEATURE 5: Field Voice 4-in-1 Structurer (Gemini optional + fast local fallback)
// -----------------------------------------------------------------------------
async function handleAiFieldNote(req, res, body) {
  const transcript = String((body && body.transcript) || '').trim();
  if (!transcript || transcript.length < 4) {
    return res.status(400).json({ ok: false, error: '정리할 현장 음성 메모가 너무 짧습니다.' });
  }
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: 'GEMINI_API_KEY 미설정' });
  }

  const prompt = `당신은 대구 최가네부동산공인중개사사무소의 실무 담당자입니다.
대표님이 현장에서 말한 아래 음성 메모를 읽고, **반드시 순수 JSON 객체 하나만** 출력하세요(코드블록/설명 금지).

[절대 규칙 — AI 말투 금지]
1. 메모에 없는 숫자·면적·가격·사실은 절대 지어내지 말고, 모르면 "" 또는 0으로 두세요.
2. "AI가 분석한", "최적의", "혁신적인", "효율적으로", "탁월한", "완벽한", "핵심 포인트는 다음과 같습니다", "~하는 것이 중요합니다", 과장된 감탄사·이모지 남발 같은 AI 특유 말투를 절대 쓰지 마세요.
3. 실제 부동산 대표님이 현장을 다녀온 뒤 손님께 담백하고 솔직하게 설명하듯 짧은 문장으로 쓰세요.

[현장 음성 메모]
${transcript.slice(0, 4000)}

[출력 JSON 스키마]
{
  "propertyDraft": {
    "title": "짧고 명확한 매물 제목 (예: 수성구 범어동 32평 무권리 사무실)",
    "address": "추출된 소재지 (예: 대구 수성구 범어동)",
    "tradeType": "rent 또는 sale",
    "floor": "예: 지상 3층",
    "areaPyeong": 0,
    "deposit": 0,
    "rent": 0,
    "salePrice": 0,
    "managementFee": 0,
    "premiumText": "예: 무권리 또는 권리금 3000만원",
    "parking": "예: 자주식 주차 가능",
    "highlights": ["핵심 장점 1", "핵심 장점 2", "핵심 장점 3"]
  },
  "clientNeeds": {
    "clientName": "고객명/직함 (없으면 미확인)",
    "region": "희망 지역",
    "businessType": "업종/용도 (예: 내과, 사무실, 아파트 실거주)",
    "areaWanted": "희망 면적",
    "budget": "예산 조건",
    "moveIn": "희망 입주/계약 시기",
    "mustHaves": ["필수 조건 1", "필수 조건 2"],
    "nextAction": "다음 할 일 및 일정"
  },
  "briefingComment": "손님 브리핑 카드에 바로 넣을 최가네부동산 현장 코멘트 (3~4문장, AI 말투·과장 금지, 담백한 실무 톤)",
  "kakaoFollowup": "미팅/통화 직후 손님께 보내는 자연스럽고 정중한 카톡 후속 안내 (AI 말투·과한 이모지 금지, 최가네부동산 서명 포함)"
}`;

  const models = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey: geminiKey,
    candidates: models,
    deadlineAt: Date.now() + 48000,
    buildPayload: (cand, useThinking) => {
      const genCfg = { temperature: 0.2, responseMimeType: 'application/json', maxOutputTokens: 16384 };
      if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
      return {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: genCfg
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (parsed && typeof parsed === 'object' && parsed.propertyDraft) {
        return { ok: true, value: parsed };
      }
      return { ok: false, reason: rawText ? '응답 스키마 불일치' : 'empty-text' };
    }
  });
  if (run.ok) {
    return res.status(200).json({
      ok: true,
      mode: 'gemini',
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom,
      data: run.value
    });
  }
  return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: run.reason || 'AI 응답 지연' });
}

// -----------------------------------------------------------------------------
// FEATURE 4: 30-Day Regional Blog Studio — Topic-Specific Gemini Writer
// -----------------------------------------------------------------------------
async function handleBlogDraft(req, res, body) {
  const title = String((body && body.title) || '').trim();
  const region = String((body && body.region) || '대구 수성구').trim();
  const niche = String((body && body.niche) || '상가·사무실 임대').trim();
  const target = String((body && body.target) || '예비 임차인·매수자').trim();
  const pillar = String((body && body.pillar) || '').trim();
  const keyword = String((body && body.keyword) || '').trim();
  const day = Number(body && body.day) || 1;
  const linked = (body && body.linkedListing && typeof body.linkedListing === 'object') ? body.linkedListing : null;

  if (!title) {
    return res.status(400).json({ ok: false, error: '작성할 블로그 주제 제목이 없습니다.' });
  }
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: 'GEMINI_API_KEY 미설정' });
  }

  const linkedBlock = linked
    ? `\n[연동된 실제 매물 정보 — 아래 사실만 사용하고 없는 수치는 지어내지 마세요]\n- 매물번호: #${linked.propNo || ''}\n- 제목: ${linked.title || ''}\n- 소재지: ${linked.address || ''}\n- 층/면적: ${linked.floor || '확인중'} / 전용 ${linked.exclusivePyeong ? linked.exclusivePyeong + '평' : '확인중'}\n- 거래조건: ${linked.priceSummary || '문의'}\n- 주차/특징: ${linked.parking || '확인중'} ${linked.premiumText || ''}\n`
    : '\n[매물 미연동 — 특정 매물 스펙을 지어내지 말고, 해당 주제에 집중한 현장 실무 경험·계산법·체크기준 글로 작성하세요.]\n';

  const prompt = `당신은 대구 수성구(수성동1가)에서 병의원·사무실·상가·꼬마빌딩·주거 매물을 중개하는 '최가네부동산공인중개사사무소' 대표 공인중개사 최이명입니다.
아래 네이버 블로그 주제를 보고, **오직 이 주제 하나에만 완전히 집중한 독창적인 실무 블로그 원고**를 순수 JSON 객체로 작성하세요(코드블록/설명 금지).

[글감 정보]
- DAY ${day} | 분류: ${pillar}
- 제목: ${title}
- 핵심 지역: ${region}
- 전문 분야: ${niche}
- 주 독자층: ${target}
- 네이버 검색 키워드: ${keyword}
${linkedBlock}
[절대 준수 규칙 — 반드시 지키세요]
1. **주제 일탈·돌려막기 절대 금지**: 제목이 "20평·30평·50평 예산 감 잡기"라면 20평/30평/50평 각각의 현실 예산·초기비용·인테리어·월고정비 감각을 구체적으로 비교해야 합니다. 제목이 "가계약금 문자 3줄"이라면 실제 보낼 수 있는 문자 예시 3줄과 각 조항이 왜 필요한지 써야 합니다. 어떤 글에나 갖다 붙이는 뻔한 '건축물대장·주차·관리비 3종 세트' 복붙 금지!
2. **AI 말투·클리셰 완전 금지**: 아래 표현은 단 한 번도 쓰지 마세요.
   - 금지어: "오늘은 ~에 대해 알아보겠습니다", "~하는 것이 중요합니다", "핵심 포인트", "최적의 솔루션", "완벽한 가이드", "결론적으로", "마무리하며", "필수적입니다", "탁월한", "혁신적인", "효율적으로", "다양한 요소를 고려해야", "AI", 과장된 감탄사(! 남발), 본문 내 이모지 남발.
3. **자연스러운 대구 현장 중개사 말투**:
   - 실제 현장에서 손님과 마주 앉아 차분히 설명하는 톤으로 쓰세요. ("현장에서 안내하다 보면~", "막상 계약서 쓰기 직전에~", "실제로 많이 헷갈려 하시는 게~", "~하시는 편이 훨씬 안전합니다")
   - 문단은 2~4문장씩 호흡을 짧게 끊어 모바일 네이버 블로그에서 읽기 편하게 쓰세요.
   - 전체 분량은 한글 기준 약 1,600~2,300자 수준으로 충실하게 작성하세요.
4. **허위 사실 금지**: 실존하지 않는 통계 출처나 가짜 매물 가격, 확인되지 않은 경력 연수("15년째", "20년 경력" 등)를 단정하지 마세요. 시장 예산 범위는 "대구 현장 체감 기준 대략 ~ 선"처럼 솔직하게 표현하세요.
5. **요약표(tableRows) 길이 제한**: 1080×1080 요약 이미지 카드에도 그대로 들어가므로, 각 행의 [항목]은 7자 이내, [내용]은 22자 이내로 핵심만 또렷하게 쓰세요!

[출력 JSON 스키마]
{
  "intro": [
    "이 주제와 바로 연결되는 현장 일화나 실제 상담 질문으로 시작하는 첫 문단 (2~3문장)",
    "이 글에서 어떤 기준을 짚어줄지 담백하게 풀어내는 두 번째 문단 (2~3문장)"
  ],
  "calloutTitle": "이 주제에 딱 맞는 짧은 강조 박스 제목 (예: 평형대 정하기 전 먼저 따져볼 3가지)",
  "calloutPoints": [
    "주제 특화 핵심 기준 1 (1문장)",
    "주제 특화 핵심 기준 2 (1문장)",
    "주제 특화 핵심 기준 3 (1문장)"
  ],
  "tableTitle": "주제에 맞는 정리표 제목",
  "tableRows": [
    { "label": "항목1(7자이내)", "value": "핵심 내용(22자이내)" },
    { "label": "항목2(7자이내)", "value": "핵심 내용(22자이내)" },
    { "label": "항목3(7자이내)", "value": "핵심 내용(22자이내)" },
    { "label": "항목4(7자이내)", "value": "핵심 내용(22자이내)" },
    { "label": "항목5(7자이내)", "value": "핵심 내용(22자이내)" }
  ],
  "sections": [
    {
      "heading": "1. 주제 핵심 소제목 1",
      "paragraphs": ["구체적 현장 설명 문단 1 (3~4문장)", "실전 예시/주의사항 문단 2 (2~4문장)"]
    },
    {
      "heading": "2. 주제 핵심 소제목 2",
      "paragraphs": ["구체적 현장 설명 문단 1 (3~4문장)", "실전 예시/주의사항 문단 2 (2~4문장)"]
    },
    {
      "heading": "3. 주제 핵심 소제목 3",
      "paragraphs": ["구체적 현장 설명 문단 1 (3~4문장)", "실전 예시/주의사항 문단 2 (2~4문장)"]
    }
  ],
  "faqs": [
    {
      "q": "이 주제에 대해 손님이 실제로 자주 묻는 구체적 질문 1",
      "a": "현장 경험 바탕의 솔직하고 실무적인 답변 (3~4문장)"
    },
    {
      "q": "이 주제에 대해 손님이 실제로 자주 묻는 구체적 질문 2",
      "a": "현장 경험 바탕의 솔직하고 실무적인 답변 (3~4문장)"
    }
  ],
  "closing": "부담 없이 마무리하는 자연스러운 맺음말 (2문장)",
  "hashtags": ["#지역키워드", "#주제키워드", "#최가네부동산", "#대구부동산", "#키워드5", "#키워드6", "#키워드7", "#키워드8"]
}`;

  const models = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey: geminiKey,
    candidates: models,
    deadlineAt: Date.now() + 50000,
    buildPayload: (cand, useThinking) => {
      // Gemini 4 shares maxOutputTokens across thinking + final output; use 16384 without heavy responseSchema decoding
      const genCfg = {
        temperature: 0.7,
        responseMimeType: 'application/json',
        maxOutputTokens: 16384
      };
      if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
      return {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: genCfg
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (
        parsed &&
        Array.isArray(parsed.intro) && parsed.intro.length >= 1 &&
        Array.isArray(parsed.sections) && parsed.sections.length >= 2 &&
        Array.isArray(parsed.tableRows) && parsed.tableRows.length >= 3
      ) {
        return { ok: true, value: parsed };
      }
      return { ok: false, reason: rawText ? '응답 스키마 불일치' : 'empty-text' };
    }
  });
  if (run.ok) {
    return res.status(200).json({
      ok: true,
      mode: 'gemini',
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom,
      draft: run.value
    });
  }
  return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: run.reason || 'AI 응답 지연' });
}

function isSafePublicHttpUrl(urlStr) {
  try {
    const u = new URL(String(urlStr || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    const host = (u.hostname || '').toLowerCase();
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return false;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|\[?::1\]?|\[?fe80:|\[?fc|\[?fd)/i.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return true;
  } catch (_) {
    return false;
  }
}

const CF_ADVERTORIAL_SPAM_RE = /(위기브|고향사랑기부|답례품|연예|아이돌|배우|열애|결혼설|화보|무료\s*특강|수강생\s*모집|협찬|할인\s*이벤트|사은품|경품|쿠폰\s*증정)/i;
const CF_AI_CLICHE_RE = /(살펴보겠습니다|알아보겠습니다|주목할\s*만합니다|핵심\s*포인트는|최적의\s*솔루션|완벽한\s*가이드|압도적인|혁신적인|효율적으로\s*활용|결론적으로|마무리하며|엄선한|필수적입니다|놀라운\s*변화)/g;

function isOfficialMetadataDomain(urlStr) {
  try {
    const host = new URL(urlStr).hostname.toLowerCase();
    return host === 'choi114.com' || host.endsWith('.choi114.com') || host.endsWith('.go.kr') || host.endsWith('.or.kr');
  } catch (_) {
    return false;
  }
}

async function fetchBriefResearchContext(topic, sourceUrl) {
  const results = { newsHeadlines: [], urlExcerpt: '', urlPolicyNote: '' };
  const tasks = [];

  if (topic) {
    tasks.push((async () => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 5000);
      try {
        const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(topic + ' when:14d')}&hl=ko&gl=KR&ceid=KR:ko`;
        const r = await fetch(rssUrl, {
          headers: { 'User-Agent': 'choi114-content-studio/2.0' },
          signal: ctrl.signal
        });
        if (!r.ok) return;
        const xml = await r.text();
        const itemRe = /<item>([\s\S]*?)<\/item>/g;
        let m;
        while ((m = itemRe.exec(xml)) !== null && results.newsHeadlines.length < 5) {
          const block = m[1];
          const rawT = ((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '')
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/<[^>]+>/g, ' ')
            .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
            .replace(/\s+/g, ' ').trim();
          const cleanT = rawT.replace(/\s+-\s+[^-]+$/, '').trim();
          if (!cleanT || CF_ADVERTORIAL_SPAM_RE.test(cleanT)) continue;
          const rawPub = ((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || '').trim();
          const dStr = rawPub ? new Date(rawPub).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' }) : '';
          results.newsHeadlines.push(dStr ? `[${dStr}] ${cleanT}` : cleanT);
        }
      } catch (_) {
      } finally {
        clearTimeout(tid);
      }
    })());
  }

  if (sourceUrl && isSafePublicHttpUrl(sourceUrl) && !/news\.google\.com/i.test(sourceUrl)) {
    tasks.push((async () => {
      const ctrl = new AbortController();
      const tid = setTimeout(() => ctrl.abort(), 3500);
      try {
        // 1) YouTube: official oEmbed metadata only
        if (/youtube\.com\/watch|youtu\.be\//i.test(sourceUrl)) {
          const oe = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(sourceUrl)}&format=json`, { signal: ctrl.signal });
          if (oe.ok) {
            const j = await oe.json();
            results.urlExcerpt = `유튜브 영상 제목: ${j.title || ''} / 채널: ${j.author_name || ''} (저작권 보호를 위해 영상 제목 메타정보만 참고)`;
            return;
          }
        }
        // 2) Only allow metadata (<title> + <meta description>) from official public domains (*.go.kr, *.or.kr, choi114.com)
        if (!isOfficialMetadataDomain(sourceUrl)) {
          results.urlPolicyNote = '언론사·외부 블로그 URL은 저작권 보호를 위해 본문을 스크래핑하지 않습니다. 핵심 사실만 직접 메모 칸에 요약해 입력해 주세요.';
          return;
        }
        const r = await fetch(sourceUrl, {
          redirect: 'manual',
          headers: { 'User-Agent': 'choi114-content-studio/2.0' },
          signal: ctrl.signal
        });
        if (!r.ok || (r.status >= 300 && r.status < 400)) return;
        const html = (await r.text()).slice(0, 40000);
        const title = ((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const desc = ((html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '').trim();
        results.urlExcerpt = [title ? `공식 페이지 제목: ${title}` : '', desc ? `공식 요약: ${desc}` : '']
          .filter(Boolean).join('\n');
      } catch (_) {
      } finally {
        clearTimeout(tid);
      }
    })());
  }

  await Promise.all(tasks);
  return results;
}

function tokenizeKoAudit(str) {
  return String(str || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[^가-힣a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim().toLowerCase())
    .filter(w => w.length >= 2);
}

function auditContentFactoryQuality(parsed, researchHeadlines, mode) {
  const warnings = [];
  const headlineTokensList = (Array.isArray(researchHeadlines) ? researchHeadlines : [])
    .map(h => new Set(tokenizeKoAudit(h)))
    .filter(s => s.size >= 3);

  let primaryTitle = '';
  let fullText = '';
  if (mode === 'ebook') {
    primaryTitle = String(parsed.title || '');
    const chTexts = Array.isArray(parsed.chapters)
      ? parsed.chapters.map(c => `${c.title || ''} ${c.lead || ''} ${(c.sections || []).map(s => `${s.heading || ''} ${s.body || ''}`).join(' ')}`).join(' ')
      : '';
    fullText = `${primaryTitle} ${parsed.subtitle || ''} ${chTexts}`;
  } else {
    primaryTitle = String((parsed.naverBlog && parsed.naverBlog.title) || (parsed.tistoryAdsense && parsed.tistoryAdsense.title) || '');
    fullText = [
      primaryTitle,
      parsed.naverBlog && parsed.naverBlog.body,
      parsed.tistoryAdsense && parsed.tistoryAdsense.bodyMarkdown,
      Array.isArray(parsed.threads && parsed.threads.posts) ? parsed.threads.posts.join(' ') : '',
      parsed.kakaoBrief || ''
    ].filter(Boolean).join('\n');
  }

  let maxOverlapPct = 0;
  const titleTokens = new Set(tokenizeKoAudit(primaryTitle));
  if (titleTokens.size >= 2) {
    for (const hSet of headlineTokensList) {
      let overlap = 0;
      for (const tok of titleTokens) {
        if (hSet.has(tok)) overlap++;
      }
      const pct = Math.round((overlap / Math.min(titleTokens.size, hSet.size)) * 100);
      if (pct > maxOverlapPct) maxOverlapPct = pct;
    }
  }
  if (maxOverlapPct >= 60) {
    warnings.push(`외부 뉴스 헤드라인과 제목 단어 중복률이 ${maxOverlapPct}%입니다. 고유 제목으로 수정해 주세요.`);
  }

  const clicheMatches = fullText.match(CF_AI_CLICHE_RE) || [];
  const clicheCount = clicheMatches.length;
  if (clicheCount >= 2) {
    warnings.push(`AI 상투어 표현이 ${clicheCount}회 감지되었습니다(${[...new Set(clicheMatches)].slice(0, 3).join(', ')}).`);
  }

  if (CF_ADVERTORIAL_SPAM_RE.test(fullText)) {
    warnings.push('광고성·협찬성 키워드가 포함되어 있습니다. 발행 전 제거해 주세요.');
  }

  const bodyLen = fullText.replace(/\s+/g, '').length;
  if (bodyLen < 400) {
    warnings.push('전체 원고 분량이 짧습니다. 실무 예시·체크포인트를 보강해 주세요.');
  }

  const score = Math.max(
    0,
    Math.min(100, 100 - (maxOverlapPct >= 60 ? 35 : Math.max(0, maxOverlapPct - 30)) - (clicheCount * 6) - (CF_ADVERTORIAL_SPAM_RE.test(fullText) ? 25 : 0) - (bodyLen < 400 ? 15 : 0))
  );
  return {
    copyrightSafe: maxOverlapPct < 60 && !CF_ADVERTORIAL_SPAM_RE.test(fullText),
    originalityScore: score,
    titleOverlapPct: maxOverlapPct,
    clicheCount,
    warnings
  };
}

function parseJsonSafelyFromGemini(rawText) {
  const s = String(rawText || '').trim();
  if (!s) return null;
  const cleaned = s.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch (_) {
    const m = cleaned.match(/\{[\s\S]*\}/);
    if (!m) return null;
    try {
      return JSON.parse(m[0]);
    } catch (_) {
      return null;
    }
  }
}

async function handleContentFactory(req, res, body) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      needsApiKey: true,
      error: 'AI 콘텐츠 공장 실행에는 Vercel 환경변수 GEMINI_API_KEY 설정이 필요합니다.'
    });
  }

  const mode = String((body && body.mode) || 'osmu').trim().toLowerCase();
  const topic = String((body && body.topic) || '').trim().slice(0, 220);
  const niche = String((body && body.niche) || 'realestate').trim().toLowerCase();
  const sourceText = String((body && body.sourceText) || '').trim().slice(0, 6000);
  const sourceUrl = String((body && body.sourceUrl) || '').trim().slice(0, 500);
  const voice = (body && typeof body.voiceProfile === 'object' && body.voiceProfile) ? body.voiceProfile : {};
  const affiliates = Array.isArray(body && body.affiliateLinks) ? body.affiliateLinks.slice(0, 5) : [];
  const includeAffiliate = Boolean(body && body.includeAffiliate && affiliates.length > 0);
  const adsenseFocus = Boolean(body && body.adsenseFocus);

  if (!topic && !sourceText && !sourceUrl) {
    return res.status(400).json({ ok: false, error: '주제, 참고 메모, 또는 URL 중 하나 이상 입력해 주세요.' });
  }

  const deadlineAt = Date.now() + 52000;
  const research = await fetchBriefResearchContext(topic || sourceText.slice(0, 60), sourceUrl);
  const todayKst = new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric' });

  const isRealEstateNiche = niche === 'realestate' || niche === 'real_estate' || niche === 'brokerage';
  const brandName = String(voice.brandName || (isRealEstateNiche ? '최가네부동산' : '실무 리포트')).trim();
  const industry = String(voice.industry || (isRealEstateNiche ? '대구 상가·사무실·빌딩 중개' : '실무 정보·가이드')).trim();
  const region = String(voice.region || '대구광역시').trim();
  const phone = String(voice.phone || '010-3548-4000').trim();
  const website = String(voice.website || 'www.choi114.com').trim();
  const toneRules = String(voice.toneRules || '현장 전문가가 실무자에게 설명하듯 담백하고 자연스러운 합니다/습니다 체. 과장·감탄사·느낌표 남발 금지.').trim();
  const forbidden = String(voice.forbiddenWords || '엄선한, 살펴보겠습니다, 압도적, 완벽한, 최적화되어 있습니다, 물론입니다!, 늘 든든한, 책임 협상').trim();
  const ctaFooter = isRealEstateNiche
    ? String(voice.ctaFooter || `${brandName} (${phone}${website ? ' / ' + website : ''})`).trim()
    : String(voice.ctaFooter || `${brandName}${website ? ' (' + website + ')' : ''}`).trim();

  const affiliateBlock = includeAffiliate
    ? `\n[수익화 제휴 링크 목록 — 글 흐름상 자연스러운 위치에 추천 박스/문구로 배치하고, 하단에 "이 포스팅은 제휴 파트너스 활동의 일환으로 일정액의 수수료를 제공받을 수 있습니다." 공정위 고지 포함]\n` +
      affiliates.map((a, i) => `${i + 1}. ${String(a.label || '').trim()} : ${String(a.url || '').trim()}${a.note ? ` (${String(a.note).trim()})` : ''}`).join('\n')
    : '';

  const contextBlock = [
    `작성 기준일: ${todayKst}`,
    `주제: ${topic || '(참고자료 기반 자동 주제 선정)'}`,
    `분야(Niche): ${niche} (${isRealEstateNiche ? '본업 부동산' : '투잡/비부동산 수익형 — 부동산 용어·건축물대장·#최가네부동산 억지 삽입 금지'})`,
    `브랜드/작성자: ${brandName} (${industry} / ${region})`,
    `연락처/웹: ${ctaFooter}`,
    `말투 지침(voice.md): ${toneRules}`,
    `절대 금지 표현: ${forbidden}`,
    research.newsHeadlines.length ? `[최근 이슈 키워드 참고 — 저작권 보호: 아래 기사 제목이나 문장을 절대 그대로 복제·전재하지 말고, 완전히 새로운 실무 각도와 독자적 구조로 창작하세요]\n${research.newsHeadlines.map((h, i) => `${i + 1}. ${h}`).join('\n')}` : '',
    research.urlExcerpt ? `[공식 메타 참고]\n${research.urlExcerpt}` : '',
    sourceText ? `[사용자 직접 작성 메모/자료]\n${sourceText}` : '',
    affiliateBlock
  ].filter(Boolean).join('\n\n');

  let systemPrompt = '';
  if (mode === 'ebook') {
    systemPrompt = [
      '당신은 한국 실무 전자책(PDF 가이드북) 전문 편집자입니다.',
      '아래 참고자료와 브랜드 프로필을 바탕으로, 크몽·탈잉·스마트스토어에서 실제 판매할 수 있을 만큼 실전적이고 독창적인 PDF 전자책 구조 JSON을 작성하세요.',
      '[저작권 및 품질 절대 규칙]',
      '1. 대한민국 저작권법 준수: 외부 기사·블로그·유튜브의 제목이나 문장을 그대로 복사하거나 단순 말바꾸기(패러프레이징)하지 말고, 실무 계산식·비교표·단계별 체크리스트·FAQ 중심의 100% 창작 가이드로 집필하세요.',
      '2. 분야(Niche) 일치: 부동산 분야가 아닌 주제(세무, 정책자금, AI 자동화, 부업 등)에는 건축물대장·등기부등본·#최가네부동산 등 무관한 부동산 문구를 넣지 마세요.',
      '3. 근거 없는 법 조항 번호나 허위 통계를 지어내지 말고, 지자체·시기별 변동 사항은 공식 기관(관할 구청, 소상공인시장진흥공단, 국세청 등) 사전 확인을 명시하세요.',
      '4. AI 상투어("살펴보겠습니다", "엄선한", "완벽한", "압도적", "최적의", "결론적으로")를 절대 쓰지 말고 담백한 실무체로 작성하세요.',
      '5. 반드시 아래 JSON 스키마만 순수 JSON으로 출력하세요(마크다운 코드블록 금지):',
      '{',
      '  "title": "전자책 메인 제목",',
      '  "subtitle": "부제목(독자가 얻는 구체적 이득)",',
      '  "author": "저자/브랜드명",',
      '  "targetReader": "추천 독자층 1줄",',
      '  "priceGuide": "권장 판매가 및 구성(예: 19,900원 / PDF 실무서 + 체크리스트)",',
      '  "tableOfContents": ["1장. ...", "2장. ...", "3장. ...", "4장. ...", "5장. ...", "6장. ..."],',
      '  "chapters": [',
      '    {',
      '      "number": 1,',
      '      "title": "챕터 제목",',
      '      "lead": "이 장의 핵심 요약 2문장",',
      '      "sections": [',
      '        { "heading": "소제목", "body": "구체적인 실무 설명 4~6문장", "checklist": ["체크항목 1", "체크항목 2", "체크항목 3"] }',
      '      ],',
      '      "tipBox": "현장 실무 팁 2~3문장"',
      '    }',
      '  ],',
      '  "finalChecklist": ["실전 최종 점검표 항목 8~10개"],',
      '  "faq": [{ "q": "자주 묻는 질문", "a": "실무 답변" }],',
      '  "kmongSalesCopy": {',
      '    "hookTitle": "크몽·스토어 판매용 제목",',
      '    "targetPoints": ["이런 분께 필요합니다 4개"],',
      '    "description": "판매 상세페이지 설득 카피 3~4문단"',
      '  },',
      '  "threadsPromos": ["전자책 홍보용 스레드 글 1 (300자 내외)", "홍보 스레드 글 2", "홍보 스레드 글 3"]',
      '}',
      'chapters는 정확히 6개, 각 챕터의 sections는 2개 이상, faq는 4개 작성하세요.'
    ].join('\n');
  } else {
    systemPrompt = [
      '당신은 한국 1인 기업·부동산·수익형 콘텐츠 전문 실무 에디터입니다.',
      '아래 자료와 voice.md 말투 지침을 바탕으로 ① 팩트시트, ② 네이버 블로그(SEO), ③ 티스토리/워드프레스(구글 애드센스 수익형), ④ 스레드 4연타 글, ⑤ 인스타 카드뉴스/캡션, ⑥ 카톡 안내문을 한 번에 JSON으로 작성하세요.',
      adsenseFocus ? '특히 티스토리/워드프레스 글은 구글 애드센스 고단가(CPC) 검색 유입에 맞게 명확한 H2/H3 소제목, 비교표/핵심요약, FAQ, 광고 삽입 권장 지점(<!-- ADSENSE_SLOT -->)을 포함하세요.' : '',
      '[저작권 및 품질 절대 규칙]',
      '1. 대한민국 저작권법 준수: 참고 뉴스 헤드라인이나 외부 글의 제목·문장을 절대로 그대로 옮기거나 이어붙이지 마세요. 오직 공개된 제도 기준·계산법·체크리스트·현장 실무 관점으로 100% 창작해 작성하세요.',
      '2. 분야(Niche) 일치: 부동산 주제가 아닌 경우(세무·정책자금·창업·AI·부업 등) 무관한 부동산 용어(건축물대장 등)나 #최가네부동산 해시태그를 억지로 넣지 마세요.',
      '3. 사실 기반 팩트시트를 먼저 정리하고, 지어낸 통계나 확인 안 된 법조문·경력 연수는 절대 쓰지 마세요.',
      '4. 절대 금지 표현(AI 상투어)과 느낌표 남발을 피하고, voice.md 지침에 맞춰 사람이 직접 쓴 것처럼 담백하고 자연스럽게 작성하세요.',
      '5. 스레드 각 글은 반드시 420자 이내로 작성하고, 1번 글은 스크롤을 멈추는 현실적 훅으로 시작하세요.',
      '6. 반드시 아래 JSON 스키마만 순수 JSON으로 출력하세요:',
      '{',
      '  "factSheet": {',
      '    "summary": "핵심 배경 요약 2~3문장",',
      '    "keyFacts": ["확인된 핵심 사실·기준 4~5개"],',
      '    "checklists": ["독자가 바로 실행할 체크포인트 4~5개"],',
      '    "caution": "주의사항 및 공식 확인 안내 1~2문장"',
      '  },',
      '  "naverBlog": {',
      '    "title": "네이버 검색 최적화 독창 제목(38자 내외)",',
      '    "body": "도입-본론(소제목 3~4개)-실무체크-마무리 CTA까지 완성된 네이버 블로그 본문(1300~1900자, 가독성 줄바꿈 포함)",',
      '    "tags": ["태그1", "태그2", "태그3", "태그4", "태그5", "태그6", "태그7", "태그8"]',
      '  },',
      '  "tistoryAdsense": {',
      '    "title": "구글 SEO/애드센스 독창 제목",',
      '    "seoMeta": "메타 디스크립션 110자 내외",',
      '    "bodyMarkdown": "H2(##), H3(###), 불릿, Markdown 요약표, <!-- ADSENSE_SLOT --> 2곳, FAQ 2개가 포함된 완성형 수익형 마크다운 본문(1500~2200자)",',
      '    "adPlacementTip": "이 글의 추천 고단가 키워드 및 애드센스·제휴 배치 팁 2줄",',
      '    "tags": ["키워드1", "키워드2", "키워드3", "키워드4", "키워드5"]',
      '  },',
      '  "threads": {',
      '    "posts": ["1/4 훅 글 (350자 이내)", "2/4 핵심 팩트/경험 (380자 이내)", "3/4 실전 체크리스트 (380자 이내)", "4/4 마무리 + 댓글/링크 유도 (320자 이내)"]',
      '  },',
      '  "instagram": {',
      '    "slides": [',
      '      { "slideNo": 1, "headline": "표지 큰 제목", "body": "부제 1줄" },',
      '      { "slideNo": 2, "headline": "핵심 포인트 1", "body": "2줄 설명" },',
      '      { "slideNo": 3, "headline": "핵심 포인트 2", "body": "2줄 설명" },',
      '      { "slideNo": 4, "headline": "실무 체크", "body": "체크항목 3개" },',
      '      { "slideNo": 5, "headline": "저장·문의 안내", "body": "CTA 문구" }',
      '    ],',
      '    "caption": "인스타 캡션(줄바꿈 포함, 담백한 말투)",',
      '    "hashtags": ["#태그1", "#태그2", "#태그3", "#태그4", "#태그5", "#태그6"]',
      '  },',
      '  "kakaoBrief": "단골 고객·지인에게 보내기 좋은 5~7줄 카톡 요약 안내문"',
      '}'
    ].filter(Boolean).join('\n');
  }

  const models = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey,
    candidates: models,
    deadlineAt,
    buildPayload: (cand, useThinking) => {
      const genCfg = {
        responseMimeType: 'application/json',
        maxOutputTokens: 16384
      };
      if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
      return {
        contents: [{
          role: 'user',
          parts: [{ text: `${systemPrompt}\n\n---\n${contextBlock}` }]
        }],
        generationConfig: genCfg
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      const validSchema = mode === 'ebook'
        ? Boolean(parsed && parsed.title && Array.isArray(parsed.chapters) && parsed.chapters.length >= 3)
        : Boolean(parsed && parsed.naverBlog && parsed.naverBlog.body && parsed.threads && Array.isArray(parsed.threads.posts) && parsed.threads.posts.length >= 2);
      if (validSchema) return { ok: true, value: parsed };
      return { ok: false, reason: rawText ? '응답 구조 검증 실패' : 'empty-text' };
    }
  });

  if (run.ok) {
    const parsed = run.value;
    const qualityReport = auditContentFactoryQuality(parsed, research.newsHeadlines, mode);
    return res.status(200).json({
      ok: true,
      mode,
      fallback: false,
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom,
      fallbackFromId: run.fallbackFromId,
      ms: run.ms,
      generatedAt: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
      researchCount: research.newsHeadlines.length,
      researchHeadlines: research.newsHeadlines,
      urlPolicyNote: research.urlPolicyNote || undefined,
      qualityReport,
      data: parsed
    });
  }
  const lastErr = run.reason || 'AI 콘텐츠 생성에 실패했습니다.';

  // Niche-aware honest structured fallback (never copies news headlines verbatim & never injects unrelated real-estate terms)
  const cleanTitle = topic || (isRealEstateNiche ? '대구 상가·사무실 실무 체크 가이드' : '실무 핵심 정리 가이드');
  const noteLines = sourceText ? sourceText.split(/\n+/).map(x => x.trim()).filter(Boolean) : [];
  const nicheMeta = isRealEstateNiche
    ? {
        docCheck: '건축물대장(위반건축물·용도)·등기부등본(근저당·압류)·관리비 내역을 계약 전 직접 열람해 확인합니다.',
        costCheck: '보증금·월세 외에 부가세(10%), 관리비, 권리금, 초기 시설비·원상복구 비용까지 월 실질 고정비로 합산합니다.',
        docItem1: '건축물대장 용도·면적 및 위반건축물 여부 확인',
        docItem2: '등기부등본 갑구·을구 권리제한 및 선순위 확인',
        tags: ['대구상가임대', '대구사무실', '실무체크리스트', brandName.replace(/\s+/g, '')],
        instaTags: ['#대구부동산', '#상가임대체크', '#실무가이드', `#${brandName.replace(/\s+/g, '')}`]
      }
    : {
        docCheck: '공식 주관 기관(국세청 홈택스·소상공인24·법령정보센터 등)의 최신 공고문 원문과 신청 자격 요건을 직접 확인합니다.',
        costCheck: '초기 투입 비용·고정비·세금(부가세·종소세)·수수료 구조를 표로 정리해 손익분기점(BEP)을 먼저 계산합니다.',
        docItem1: '공식 기관 최신 공고문 및 자격·제외 대상 확인',
        docItem2: '필수 증빙서류 발급 기한 및 제출 방식 점검',
        tags: [cleanTitle.replace(/\s+/g, '').slice(0, 12), '실무가이드', '체크리스트', '자영업실무'],
        instaTags: ['#실무가이드', '#체크리스트', '#1인사업자', '#수익구조']
      };
  const safeCorePoints = noteLines.length
    ? noteLines.slice(0, 4)
    : [
        `${cleanTitle} 진행 전 공식 기준과 자격·예외 조건을 먼저 확인합니다.`,
        nicheMeta.docCheck,
        nicheMeta.costCheck,
        '구두 설명 대신 문자·문서·체크표로 근거를 남겨 추후 분쟁과 누락을 줄입니다.'
      ];
  const affText = includeAffiliate
    ? '\n\n[추천 참고 링크]\n' + affiliates.map(a => `• ${a.label}: ${a.url}`).join('\n') + '\n※ 이 포스팅은 제휴 파트너스 활동의 일환으로 일정액의 수수료를 제공받을 수 있습니다.'
    : '';

  const fallbackData = mode === 'ebook'
    ? {
      title: cleanTitle,
      subtitle: `${brandName} 기준으로 정리한 단계별 체크리스트와 실무 판단 가이드`,
      author: brandName,
      targetReader: isRealEstateNiche ? `${region} 예비 임차인·매수자·창업 준비자` : '실무자·개인사업자·1인 크리에이터',
      priceGuide: '19,900원~29,000원 / A4 PDF 실무서 + 점검 체크리스트',
      tableOfContents: [
        '1장. 시작 전 반드시 확인해야 할 핵심 기준',
        '2장. 서류·자격·조건 사전 검증 방법',
        '3장. 실무에서 가장 자주 발생하는 실수와 예방책',
        '4장. 비용·세무·조건 비교 및 계산 프레임',
        '5장. 실행 단계별 체크리스트',
        '6장. 실행 후 관리와 리스크 대응'
      ],
      chapters: [
        { number: 1, title: '시작 전 반드시 확인해야 할 핵심 기준', lead: `${cleanTitle} 진행 전 가장 먼저 기준을 잡아야 할 핵심 사항을 정리했습니다.`, sections: [{ heading: '목적과 우선순위 설정', body: `${cleanTitle}에서 시행착오를 줄이려면 예산, 일정, 공식 요건을 문서로 먼저 정리해 두어야 합니다. ${noteLines[0] || ''}`, checklist: ['핵심 예산 및 여유자금 상한선 확정', '공식 기관 최신 기준 확인', '진행 일정 역산표 작성'] }, { heading: '공식 정보 교차 확인', body: '정부·지자체·주관기관 공식 공고문 원본을 기준으로 확인하면 오래된 블로그 정보로 인한 손실을 줄일 수 있습니다.', checklist: ['주관기관 공고문 원본 확인', '최근 개정 기준 체크', '유사 사례 2건 이상 비교'] }], tipBox: '구두 설명이나 요약 글만 믿지 말고 공식 공고문과 숫자 기준으로 확인하는 습관이 안전합니다.' },
        { number: 2, title: '서류·자격·조건 사전 검증 방법', lead: '진행 직전에 반려·분쟁이 생기는 원인은 대부분 사전 서류 확인 누락입니다.', sections: [{ heading: '필수 서류 및 요건 체크', body: `${nicheMeta.docCheck} ${noteLines[1] || ''}`, checklist: [nicheMeta.docItem1, nicheMeta.docItem2, '필수 첨부서류 유효기간 체크'] }, { heading: '예외 조건과 지역·시기별 차이', body: '지역과 연도별 예산·조례에 따라 세부 요건이 달라지므로 관할 기관 최신 기준을 함께 확인해야 합니다.', checklist: ['관할 기관·담당부서 사전 문의', '중복 적용·제한 사항 확인'] }], tipBox: '증빙 서류 유효기간(통상 1~3개월)을 미리 맞춰두면 일정이 꼬이지 않습니다.' },
        { number: 3, title: '실무에서 자주 발생하는 실수와 예방책', lead: '반복되는 함정을 미리 알면 불필요한 비용과 시간을 크게 줄일 수 있습니다.', sections: [{ heading: '대표적인 누락 항목', body: `${nicheMeta.costCheck}`, checklist: ['숨은 고정비·부가세·수수료 합산', '초기 투입비용 및 예비비 확보', '핵심 합의사항 서면 기록'] }, { heading: '사전 증빙 기록 확보', body: '진행 전 상태와 합의 내용을 날짜가 남는 기록(문자·이메일·사진)으로 남겨두면 분쟁을 예방할 수 있습니다.', checklist: ['주요 증빙 자료 날짜별 폴더 보관', '협의 내용 서면 확인'] }], tipBox: '애매한 조건은 구두로 넘기지 말고 한 줄이라도 문서로 남겨두는 편이 안전합니다.' },
        { number: 4, title: '비용·세무·조건 비교 및 계산 프레임', lead: '표면 금액만 보지 말고 총비용과 실질 수익 기준으로 비교해야 정확합니다.', sections: [{ heading: '실질 비용·수익 시뮬레이션', body: '월 고정비, 세금 처리 방식, 환급·공제 가능 여부를 함께 비교해야 실제 손익을 정확히 계산할 수 있습니다.', checklist: ['실질 월 부담액 시뮬레이션', '세무·부가세 처리 방식 사전 확인', '대안 후보 2~3개 비교표 작성'] }, { heading: '객관적 조건 비교 기준', body: '비교 대안을 2개 이상 표로 정리해 두면 감정적 판단이나 불리한 조건 수용을 피할 수 있습니다.', checklist: ['비교 기준표 작성', '일정·조건 우선순위 정리'] }], tipBox: '반드시 비교 대안을 2개 이상 확보한 상태에서 최종 결정하세요.' },
        { number: 5, title: '실행 단계별 체크리스트', lead: '준비부터 마무리까지 빠짐없이 챙길 수 있는 순서표입니다.', sections: [{ heading: '단계별 진행 순서', body: '사전 검증 → 기준 비교 → 조건 확정 → 실행 → 사후 점검 5단계로 체크하며 진행합니다.', checklist: ['사전 서류 검증 완료', '비교표·비용 계산 완료', '최종 조건 서면 확정'] }, { heading: '완료 후 증빙 보관', body: '계약서·신청서·영수증·확인서는 클라우드에 연도·주제별 폴더로 묶어 보관합니다.', checklist: ['PDF 스캔본 백업', '갱신·신고 마감일 캘린더 등록'] }], tipBox: '마감일·갱신일·신고일은 확정 당일 캘린더에 바로 등록해 두세요.' },
        { number: 6, title: '실행 후 관리와 리스크 대응', lead: '시작 이후에도 분기별 점검을 유지해야 안정적인 결과를 낼 수 있습니다.', sections: [{ heading: '정기 점검 루틴', body: '분기별로 비용·수익·세무 일정과 제도 변경 사항을 점검하면 갑작스러운 손실을 줄일 수 있습니다.', checklist: ['월 고정비 대비 성과 비중 점검', '세무·신고 일정 체크', '변경된 제도·지원 기준 확인'] }, { heading: '보완 및 리스크 관리', body: '중요한 결정 전에는 공식 기관 안내 또는 해당 분야 전문가와 조건을 교차 점검하는 것이 안전합니다.', checklist: ['주요 쟁점 사전 검토', '조건 변경 시 서면 업데이트'] }], tipBox: ctaFooter }
      ],
      finalChecklist: ['공식 공고문·기준 최신본 확인 완료', '총 초기비용과 월 고정비(부가세·세금 포함) 산정', '핵심 조건 및 예외사항 서면 기록', '증빙 자료 클라우드 백업', '마감일·갱신일 캘린더 등록', '비교 후보 2개 이상 교차 검토'],
      faq: [
        { q: '처음 준비할 때 가장 먼저 확인할 항목은 무엇인가요?', a: '공식 최신 기준(공고문·장부)과 예비비를 포함한 총 필요 예산을 먼저 확인하는 것이 가장 안전합니다.' },
        { q: '시기나 지역에 따라 기준이 달라질 수 있나요?', a: '네, 지자체 조례와 연도별 예산·세법 기준은 변동되므로 실행 전 관할 기관의 최신 안내를 반드시 함께 확인하세요.' },
        { q: '서면으로 꼭 남겨야 할 사항은 무엇인가요?', a: '비용 부담 범위, 일정, 예외 조건, 해지·변경 기준은 분쟁 빈도가 높으므로 반드시 문자·문서로 남기는 것이 좋습니다.' },
        { q: '추가 안내나 자료는 어디서 확인할 수 있나요?', a: `${ctaFooter}에서 관련 실무 가이드를 확인하실 수 있습니다.` }
      ],
      kmongSalesCopy: {
        hookTitle: `[실무 가이드] ${cleanTitle} (단계별 체크리스트 PDF)`,
        targetPoints: ['처음 준비하면서 무엇부터 확인해야 할지 정리된 순서표가 필요한 분', '서류·조건 누락으로 인한 시행착오와 비용 손실을 줄이고 싶은 분', '계산 기준과 최종 점검표를 한 번에 받아 실전에 바로 쓰고 싶은 분', '과장 없는 실무 기준 중심으로 빠르게 판단하고 싶은 분'],
        description: `${cleanTitle}를 실무 기준으로 정리한 PDF 가이드북입니다.\n\n추상적인 이론 대신 실제 진행 과정에서 자주 놓치는 사전 검증, 비용 계산, 비교 기준, 단계별 체크리스트 위주로 구성했습니다.\n\n구매 즉시 PDF를 내려받아 실전에 바로 활용하실 수 있습니다.`
      },
      threadsPromos: [
        `${cleanTitle} 준비할 때 가장 자주 놓치는 3가지.\n1) 공식 최신 기준 사전 검증\n2) 부가세·숨은 고정비 합산 계산\n3) 핵심 조건 서면 기록\n체크리스트 전체는 프로필 링크에 정리해 두었습니다.`,
        `같은 조건인데 결과 차이가 나는 이유는 대부분 '사전 점검표' 유무입니다.\n진행 전 10분 만에 핵심만 점검할 수 있게 ${cleanTitle} PDF로 정리했습니다.`,
        `감으로 진행했다가 나중에 비용이 새는 구간만 추렸습니다.\n${cleanTitle} 실무 가이드 + 최종 체크리스트, 필요하신 분은 참고해 보세요.`
      ]
    }
    : {
      factSheet: {
        summary: `${todayKst} 기준 '${cleanTitle}' 진행 전 반드시 확인해야 할 핵심 기준과 실무 체크리스트를 독자적으로 정리했습니다.`,
        keyFacts: safeCorePoints,
        checklists: [nicheMeta.docItem1, nicheMeta.docItem2, '부가세·고정비 포함 실질 총비용 계산', '핵심 마감일·갱신일 캘린더 등록'],
        caution: '세부 조건은 시기·기관별로 변동될 수 있으므로 실행 전 관할 공식 기관의 최신 기준을 확인하세요.'
      },
      naverBlog: {
        title: `${cleanTitle} | 실무 핵심 기준과 체크리스트 정리`,
        body: `안녕하세요. ${brandName}입니다.\n\n오늘은 실무에서 자주 확인해야 하는 '${cleanTitle}' 기준을 담백하게 정리했습니다.\n\n1. 시작 전 반드시 확인할 핵심 기준\n${safeCorePoints.map(f => '• ' + f).join('\n')}\n\n2. 실행 전 점검 체크리스트\n• ${nicheMeta.docItem1}\n• ${nicheMeta.docItem2}\n• 초기 비용과 월 고정비를 부가세·부대비용까지 포함해 계산합니다.\n• 구두 합의 대신 문자·문서로 근거를 남겨둡니다.\n\n3. 정리\n진행 전 체크리스트를 한 번만 점검해도 불필요한 시행착오를 크게 줄일 수 있습니다.\n${ctaFooter}${affText}`,
        tags: nicheMeta.tags
      },
      tistoryAdsense: {
        title: `${cleanTitle} 핵심 기준·실수 예방 체크리스트 정리`,
        seoMeta: `${cleanTitle} 진행 전 꼭 확인할 공식 기준, 비용 계산법, 실수 예방 체크리스트와 FAQ를 정리했습니다.`,
        bodyMarkdown: `## ${cleanTitle} 핵심 요약\n${todayKst} 기준 실무에서 바로 적용할 수 있는 핵심 확인 기준을 정리했습니다.\n\n| 점검 항목 | 핵심 확인 기준 |\n| :--- | :--- |\n| 사전 검증 | ${nicheMeta.docItem1} |\n| 서류 확인 | ${nicheMeta.docItem2} |\n| 비용 계산 | 부가세·관리비·수수료 포함 총비용 기준 |\n| 증빙 기록 | 핵심 조건 문자·문서 보관 |\n\n<!-- ADSENSE_SLOT -->\n\n## 핵심 실무 포인트\n${safeCorePoints.map(f => `- ${f}`).join('\n')}\n\n## 실행 전 최종 체크리스트\n- ${nicheMeta.docItem1}\n- ${nicheMeta.docItem2}\n- 부가세·부대비용 포함 실질 총비용 시뮬레이션\n- 마감일·갱신일 캘린더 등록\n\n<!-- ADSENSE_SLOT -->\n\n## 자주 묻는 질문\n### Q1. 세부 기준은 어디서 확인하는 것이 가장 정확한가요?\n관할 구청, 공식 정부 포털 또는 주관 기관의 최신 공고문 원문을 기준으로 확인하시는 것이 안전합니다.\n\n### Q2. 진행 전 가장 많이 놓치는 부분은 무엇인가요?\n표면 금액 외에 부가세·수수료·추가 비용과 예외 조항을 누락하는 경우가 가장 많으므로 체크표로 사전 합산해 두셔야 합니다.${affText}`,
        adPlacementTip: '요약표 하단과 체크리스트 하단 2곳(<!-- ADSENSE_SLOT -->)에 반응형 광고를 배치하세요.',
        tags: nicheMeta.tags.slice(0, 4)
      },
      threads: {
        posts: [
          `오늘 정리한 실무 주제: "${cleanTitle}"\n진행 전 꼭 따져봐야 할 핵심 기준만 4편으로 나눕니다.`,
          `먼저 확인할 핵심 포인트:\n${safeCorePoints.slice(0, 2).map(f => '• ' + f).join('\n')}`,
          `실전 체크 3가지:\n1. ${nicheMeta.docItem1}\n2. 부가세·숨은 고정비 포함 총비용 계산\n3. 구두 합의 대신 서면 기록`,
          `${ctaFooter}\n필요할 때 꺼내 보실 수 있게 저장해 두세요.`
        ]
      },
      instagram: {
        slides: [
          { slideNo: 1, headline: cleanTitle.slice(0, 28), body: `${todayKst} 실무 핵심 정리` },
          { slideNo: 2, headline: '사전 검증 기준', body: nicheMeta.docItem1 },
          { slideNo: 3, headline: '서류·조건 점검', body: nicheMeta.docItem2 },
          { slideNo: 4, headline: '실질 비용 계산', body: '부가세·부대비용 포함 총비용 합산하기' },
          { slideNo: 5, headline: '저장 후 바로 활용', body: ctaFooter }
        ],
        caption: `${cleanTitle}\n\n• ${nicheMeta.docItem1}\n• ${nicheMeta.docItem2}\n• 실질 총비용 계산 및 서면 기록\n\n${ctaFooter}`,
        hashtags: nicheMeta.instaTags
      },
      kakaoBrief: `[${todayKst}] ${cleanTitle}\n\n• ${safeCorePoints[0]}\n• 진행 전 공식 기준·총비용·서면 기록 3가지를 먼저 점검해 두시면 안전합니다.\n\n${ctaFooter}`
    };

  const qualityReport = auditContentFactoryQuality(fallbackData, research.newsHeadlines, mode);
  return res.status(200).json({
    ok: true,
    mode,
    fallback: true,
    fallbackReason: lastErr,
    model: 'structured-fallback',
    fallbackNotice: `⚠️ AI 생성이 일시 실패하여(${lastErr}) 기본 실무 템플릿으로 먼저 구성했습니다. 잠시 후 [다시 생성]을 눌러 AI 심화 버전을 받으세요.`,
    generatedAt: new Date().toLocaleString('ko-KR', { timeZone: 'Asia/Seoul' }),
    researchCount: research.newsHeadlines.length,
    researchHeadlines: research.newsHeadlines,
    urlPolicyNote: research.urlPolicyNote || undefined,
    qualityReport,
    data: fallbackData
  });
}

async function handleThreadsPublish(req, res, body) {
  const subAction = String((body && body.subAction) || 'status').trim().toLowerCase();
  const envUserId = (process.env.THREADS_USER_ID || '').trim();
  const envToken = (process.env.THREADS_ACCESS_TOKEN || '').trim();

  if (subAction === 'status') {
    return res.status(200).json({
      ok: true,
      configured: Boolean(envUserId && envToken),
      hasEnvUserId: Boolean(envUserId),
      hasEnvToken: Boolean(envToken)
    });
  }

  const userId = String((body && body.userId) || envUserId).trim();
  const accessToken = String((body && body.accessToken) || envToken).trim();
  const rawPosts = Array.isArray(body && body.posts)
    ? body.posts
    : (body && body.text ? [body.text] : []);
  const posts = rawPosts.map(t => String(t || '').trim().slice(0, 500)).filter(Boolean).slice(0, 5);

  if (!userId || !accessToken) {
    return res.status(200).json({
      ok: false,
      needsThreadsConfig: true,
      error: 'Threads 공식 API 설정(THREADS_USER_ID, THREADS_ACCESS_TOKEN)이 아직 등록되지 않았습니다. 아래 [스레드 앱 바로 열기] 버튼으로 1클릭 발행하시거나 Meta Threads 토큰을 입력해 주세요.'
    });
  }
  if (!/^\d{5,30}$/.test(userId)) {
    return res.status(400).json({ ok: false, error: 'Threads User ID는 숫자 형식이어야 합니다.' });
  }
  if (posts.length === 0) {
    return res.status(400).json({ ok: false, error: '발행할 스레드 글 내용이 비어 있습니다.' });
  }

  const fetchThreadsJson = async (url, init = {}, timeoutMs = 15000) => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(url, Object.assign({}, init, { signal: ctrl.signal }));
      const data = await resp.json().catch(() => ({}));
      return { ok: resp.ok, status: resp.status, data };
    } finally {
      clearTimeout(tid);
    }
  };

  const publishedIds = [];
  let replyToId = '';

  try {
    for (let i = 0; i < posts.length; i++) {
      const createParams = new URLSearchParams({
        media_type: 'TEXT',
        text: posts[i],
        access_token: accessToken
      });
      if (replyToId) createParams.set('reply_to_id', replyToId);

      const createRes = await fetchThreadsJson(`https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: createParams.toString()
      });
      const createData = createRes.data || {};
      if (!createRes.ok || !createData.id) {
        const errMsg = (createData && createData.error && createData.error.message) || `컨테이너 생성 실패 (HTTP ${createRes.status})`;
        return res.status(200).json({ ok: false, error: `Threads API 오류 (${i + 1}번 글): ${errMsg}`, publishedIds });
      }

      // Poll Threads container status until FINISHED (max 5 attempts)
      for (let attempt = 0; attempt < 5; attempt++) {
        await new Promise(r => setTimeout(r, attempt === 0 ? 900 : 1200));
        const stUrl = `https://graph.threads.net/v1.0/${encodeURIComponent(createData.id)}?fields=status,error_message&access_token=${encodeURIComponent(accessToken)}`;
        const stRes = await fetchThreadsJson(stUrl, { method: 'GET' }, 10000).catch(() => null);
        const st = String((stRes && stRes.data && stRes.data.status) || '').toUpperCase();
        if (st === 'FINISHED' || st === 'PUBLISHED' || !st) break;
        if (st === 'ERROR' || st === 'EXPIRED') {
          const detail = (stRes && stRes.data && stRes.data.error_message) || st;
          return res.status(200).json({ ok: false, error: `Threads 컨테이너 처리 오류 (${i + 1}번 글): ${detail}`, publishedIds });
        }
      }

      const pubParams = new URLSearchParams({
        creation_id: createData.id,
        access_token: accessToken
      });
      const pubRes = await fetchThreadsJson(`https://graph.threads.net/v1.0/${encodeURIComponent(userId)}/threads_publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: pubParams.toString()
      });
      const pubData = pubRes.data || {};
      if (!pubRes.ok || !pubData.id) {
        const errMsg = (pubData && pubData.error && pubData.error.message) || `발행 실패 (HTTP ${pubRes.status})`;
        return res.status(200).json({ ok: false, error: `Threads 발행 오류 (${i + 1}번 글): ${errMsg}`, publishedIds });
      }

      publishedIds.push(pubData.id);
      replyToId = pubData.id;
    }

    return res.status(200).json({
      ok: true,
      count: publishedIds.length,
      publishedIds,
      message: publishedIds.length > 1
        ? `스레드 ${publishedIds.length}연타 글이 공식 API로 발행되었습니다.`
        : '스레드 글이 공식 API로 발행되었습니다.'
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? 'Threads API 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : `Threads API 통신 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`,
      publishedIds
    });
  }
}

async function callGeminiOsmuJson(apiKey, prompt, requestedModel, validateFn) {
  const candidates = getGeminiModelChain(false, requestedModel).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey,
    candidates,
    deadlineAt: Date.now() + 50000,
    buildPayload: (cand, useThinking) => {
      const generationConfig = {
        responseMimeType: 'application/json',
        maxOutputTokens: 16384
      };
      if (useThinking && cand.thinking) {
        generationConfig.thinkingConfig = { thinkingLevel: cand.thinking };
      }
      return {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, reason: rawText ? 'invalid-json' : 'empty-text' };
      }
      if (typeof validateFn === 'function' && !validateFn(parsed)) {
        return { ok: false, reason: 'invalid-schema' };
      }
      return { ok: true, value: parsed };
    }
  });
  if (!run.ok) {
    return { ok: false, reason: run.reason || 'Gemini 응답 생성에 실패했습니다.' };
  }
  return {
    ok: true,
    parsed: run.value,
    modelId: run.modelId,
    modelLabel: run.modelLabel,
    primaryAttempts: run.primaryAttempts,
    fallbackFrom: run.fallbackFrom,
    fallbackFromId: run.fallbackFromId,
    ms: run.ms
  };
}

async function handleOsmuGenerate(req, res, body) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      needsApiKey: true,
      error: 'Vercel 환경변수 GEMINI_API_KEY가 미설정되어 즉시 로컬 OSMU 엔진으로 전환합니다.'
    });
  }

  const mode = String((body && body.mode) || 'realestate').trim();
  const tone = String((body && body.tone) || 'trust').trim();
  const title = String((body && body.title) || '').trim().slice(0, 200);
  const sourceText = String((body && body.sourceText) || '').trim().slice(0, 7000);
  const highlight = String((body && body.highlight) || '').trim().slice(0, 600);
  const painPoints = String((body && body.painPoints) || '').trim().slice(0, 800);
  const propNo = String((body && body.propNo) || '').trim().slice(0, 40);
  const listingUrl = String((body && body.listingUrl) || '').trim().slice(0, 240);
  const dmKeyword = String((body && body.dmKeyword) || (mode === 'realestate' ? (propNo || '매물번호') : '링크')).trim().slice(0, 30);

  if (!title && !sourceText) {
    return res.status(400).json({ ok: false, error: '각색할 원문 또는 매물 정보가 비어 있습니다.' });
  }

  const toneGuide = {
    trust: '신뢰감 있고 차분한 전문가 톤 (과장 없이 수치·팩트 중심)',
    friendly: '친근하고 현장감 있는 대표소장·셀러 대화체 (부담 없이 읽기 쉬움)',
    viral: '시선을 3초 안에 잡는 직설·문제제기 바이럴 훅 톤 (저장·댓글 유도 극대화)'
  }[tone] || '신뢰감 있고 실용적인 한국어 톤';

  const modeRules = mode === 'realestate'
    ? [
        '대상 분야: 대구·경산 상업용 부동산 전문 "최가네부동산공인중개사사무소" (대표소장 최이명, 010-3548-4000, 공식 블로그명: 최가네부동산로그, 사이트: choi114.com).',
        '공인중개사법 표시·광고 의무 엄수: 원문에 없는 수치·권리금·수익률을 절대 지어내지 말고, 확정 수익 보장("무조건 대박", "100% 보장") 같은 허위·과장 표현을 절대 쓰지 마세요.',
        '건축물대장 용도 엄수: 건축물용도가 교육연구시설(학원)이나 업무시설(사무실)인 매물을 "병의원 자리"로 단정 표기하지 마세요. 대장 용도에 맞는 업종을 메인으로 소개하고, 타 업종 언급 시 반드시 "용도변경 가능 여부 사전 확인 필요"를 명시하세요.',
        '카드뉴스 1페이지 하단 안내 문구는 영어 swipe 대신 반드시 "밀어서 보기 →", 7페이지 제목은 "매물번호 ' + (propNo || 'XXXX') + ' 상세 정보", 8페이지 블로그명은 "최가네부동산로그"로 표기하세요.',
        'shortPost는 당근부동산·카카오톡 단톡방에 바로 복사해 붙일 수 있는 깔끔한 핵심 요약 홍보문으로 작성하세요.'
      ].join('\n')
    : mode === 'commerce'
      ? [
          '대상 분야: 이커머스(스마트스토어·쿠팡) 및 SNS 공동구매(인스타 릴스·스레드) 마케팅.',
          '고객의 1점 리뷰 불만(페인포인트)을 먼저 찌르고, 본 제품이 그 불편을 어떻게 해결하는지 구체적 사용 장면과 수치로 설득하세요.',
          '인스타 릴스·스레드에는 댓글로 "' + dmKeyword + '"를 남기면 자동 DM으로 구매/공구 링크를 보내주는 전환형 CTA를 자연스럽게 넣으세요.',
          'shortPost는 X(트위터)용 한국어 + 영어 + 일본어 3개 국어 현지화 홍보 포스트(각 240자 이내)를 함께 작성하세요.'
        ].join('\n')
      : [
          '대상 분야: 블로그·칼럼·정보성 콘텐츠 원소스 멀티채널(OSMU) 확산.',
          '원문의 핵심 인사이트와 문제 해결 구조를 살려 각 플랫폼 알고리즘이 좋아하는 문법으로 재구성하세요.',
          'shortPost는 X(트위터) 또는 카카오톡 공유용 핵심 3줄 요약 + CTA로 작성하세요.'
        ].join('\n');

  const prompt = [
    '당신은 대한민국 최상위 1인 AI 콘텐츠 팀(네이버 블로그 SEO 에디터 + 스레드 바이럴 라이터 + 숏폼 PD + 카드뉴스 기획자)입니다.',
    '아래 원소스 1건을 받아 5개 채널에 완벽히 맞춤 각색된 결과물을 순수 JSON으로만 반환하세요. 마크다운 코드펜스 없이 JSON만 출력하세요.',
    '',
    `[톤앤매너] ${toneGuide}`,
    '[분야별 필수 규칙]',
    modeRules,
    '',
    '[출력 JSON 스키마 - 키 이름을 정확히 지키세요]',
    JSON.stringify({
      blog: {
        titles: ['클릭률 높은 제목 1', '검색 SEO 제목 2', '문제해결형 제목 3'],
        body: '소제목·줄바꿈·[사진 배치 가이드]가 포함된 완성형 네이버 블로그 본문 (900~1500자)',
        hashtags: ['#태그1', '#태그2']
      },
      threads: [
        '1번 포스트: 3초 안에 멈추는 강력한 훅/질문 (350자 이내)',
        '2번 포스트: 기존 방식/제품의 문제점·페인포인트 짚기 (400자 이내)',
        '3번 포스트: 핵심 스펙·수치·해결 포인트 3가지 정리 (400자 이내)',
        '4번 포스트: 저장·댓글·문의 유도 CTA (300자 이내)'
      ],
      reels: {
        hook: '0~3초 첫 화면 자막 및 오프닝 멘트',
        scenes: [
          { time: '0~3초', visual: '화면 촬영/컷 지시', caption: '화면 큰 자막', script: '내레이션 대사' },
          { time: '3~12초', visual: '문제/현장/사용 시연', caption: '자막', script: '대사' },
          { time: '12~22초', visual: '핵심 스펙·차별점 강조', caption: '자막', script: '대사' },
          { time: '22~30초', visual: '마무리·CTA 화면', caption: '댓글 유도 자막', script: '마무리 대사' }
        ],
        caption: '인스타그램 릴스 본문 캡션 (댓글 키워드 DM 유도 포함)',
        hashtags: ['#릴스태그1', '#릴스태그2']
      },
      cardnews: [
        { page: 1, role: '표지 훅', headline: '짧고 강한 제목', body: '서브 문구 + 밀어서 보기 →' },
        { page: 2, role: '공감/문제제기', headline: '제목', body: '핵심 내용 2~3줄' },
        { page: 3, role: '핵심강점 1', headline: '제목', body: '내용' },
        { page: 4, role: '핵심강점 2', headline: '제목', body: '내용' },
        { page: 5, role: '핵심강점 3', headline: '제목', body: '내용' },
        { page: 6, role: '추천대상/활용', headline: '제목', body: '내용' },
        { page: 7, role: '상세 스펙표', headline: '핵심 제원 요약', body: '핵심 수치 정리' },
        { page: 8, role: '마무리 CTA', headline: '문의/행동 유도', body: '마무리 안내' }
      ],
      shortPost: '당근부동산/카톡 단문 또는 X 다국어 단문'
    }),
    '',
    `[원소스 제목] ${title || '(제목 없음)'}`,
    propNo ? `[매물번호] ${propNo}` : '',
    listingUrl ? `[상세 링크] ${listingUrl}` : '',
    highlight ? `[특별 강조 포인트 / 현장 메모] ${highlight}` : '',
    painPoints ? `[고객 불만·페인포인트(1점 리뷰 등)] ${painPoints}` : '',
    '[원소스 본문]',
    sourceText
  ].filter(Boolean).join('\n');

  const gem = await callGeminiOsmuJson(
    apiKey,
    prompt,
    body && body.model,
    (p) => Boolean(p && p.blog && Array.isArray(p.threads) && p.reels)
  );
  if (!gem.ok) {
    return res.status(200).json({ ok: false, fallback: true, error: gem.reason });
  }
  const p = gem.parsed || {};
  return res.status(200).json({
    ok: true,
    engine: 'gemini-ai',
    model: gem.modelId,
    modelLabel: gem.modelLabel,
    primaryAttempts: gem.primaryAttempts,
    fallbackFrom: gem.fallbackFrom,
    fallbackFromId: gem.fallbackFromId,
    ms: gem.ms,
    data: p
  });
}

async function handleTrendResearch(req, res, body) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      needsApiKey: true,
      error: 'Vercel 환경변수 GEMINI_API_KEY가 미설정되어 자체 정밀 분석 엔진으로 실행합니다.'
    });
  }

  const researchMode = String((body && body.researchMode) || 'market').trim();
  const region = String((body && body.region) || '대구 수성구').trim().slice(0, 80);
  const businessType = String((body && body.businessType) || '상가·사무실').trim().slice(0, 80);
  const customerType = String((body && body.customerType) || '임차인·창업자').trim().slice(0, 120);
  const rawReviews = String((body && body.rawReviews) || '').trim().slice(0, 7000);
  const dbSummary = String((body && body.dbSummary) || '').trim().slice(0, 2000);

  let prompt = '';
  if (researchMode === 'reviews') {
    if (!rawReviews) {
      return res.status(400).json({ ok: false, error: '분석할 1점 리뷰 또는 고객 불만 텍스트를 입력해 주세요.' });
    }
    prompt = [
      '당신은 이커머스·SNS 공동구매·상권 리서치 전문 AI 애널리스트입니다.',
      '아래 고객 불만/1점 리뷰 데이터를 분석해, 실제로 돈을 벌 수 있는 상품 소싱·공동구매 포인트와 바이럴 콘텐츠 기획안을 순수 JSON으로만 반환하세요.',
      '',
      '[출력 JSON 스키마]',
      JSON.stringify({
        headline: '한 줄 핵심 시장 인사이트',
        painPoints: [
          { rank: 1, category: '불만 유형', summary: '고객이 진짜 화난 포인트', quote: '원문 핵심 표현', severity: '높음' }
        ],
        opportunities: [
          { title: '해결 아이템/공구·제안 아이디어', target: '핵심 타깃', angle: '차별화 소구점', estimatedMarginTip: '수익화/전환 팁' }
        ],
        contentIdeas: [
          { title: '블로그/릴스/스레드 추천 주제', hook: '3초 훅 첫 문장', channel: '릴스+스레드+블로그', brief: 'OSMU 원문으로 바로 쓸 핵심 요약 3~4문장' }
        ]
      }),
      '',
      `[분석 분야/키워드] ${businessType} (${region})`,
      '[수집된 1점 리뷰 / 고객 불만 원문]',
      rawReviews
    ].join('\n');
  } else {
    prompt = [
      '당신은 대구·경산 상업용 부동산(최가네부동산공인중개사사무소) 전담 AI 상권·마케팅 애널리스트입니다.',
      '아래 지역·업종 조건과 실제 보유 매물 DB 통계를 바탕으로, 현재 임차인/매수자가 가장 고민하는 페인포인트와 검색·SNS에서 문의가 터지는 콘텐츠 기획안 5건을 순수 JSON으로만 반환하세요.',
      '',
      '[출력 JSON 스키마]',
      JSON.stringify({
        headline: '해당 지역·업종 상권 핵심 진단 2문장',
        painPoints: [
          { rank: 1, category: '임차인/매수자 고민', summary: '현장 실수요자가 가장 망설이는 이유', quote: '실제 자주 묻는 질문 형태', severity: '높음' }
        ],
        opportunities: [
          { title: '최가네부동산 차별화 제안 전략', target: '핵심 업종/고객', angle: '상담·계약 전환 포인트', estimatedMarginTip: '현장 중개 팁' }
        ],
        contentIdeas: [
          { title: '바로 발행할 블로그/스레드/릴스 주제', hook: '3초 훅 첫 문장', channel: '블로그+스레드+릴스', brief: 'OSMU 각색기에 바로 넣을 수 있는 실전 요약 초안 3~4문장' }
        ]
      }),
      '',
      `[타깃 지역] ${region}`,
      `[업종/매물 유형] ${businessType}`,
      `[핵심 고객층] ${customerType}`,
      dbSummary ? `[최가네부동산 실제 매물 DB 통계]\n${dbSummary}` : ''
    ].filter(Boolean).join('\n');
  }

  const gem = await callGeminiOsmuJson(
    apiKey,
    prompt,
    body && body.model,
    (p) => Boolean(p && p.headline && Array.isArray(p.painPoints))
  );
  if (!gem.ok) {
    return res.status(200).json({ ok: false, fallback: true, error: gem.reason });
  }
  const p = gem.parsed || {};
  return res.status(200).json({
    ok: true,
    engine: 'gemini-ai',
    model: gem.modelId,
    modelLabel: gem.modelLabel,
    primaryAttempts: gem.primaryAttempts,
    fallbackFrom: gem.fallbackFrom,
    fallbackFromId: gem.fallbackFromId,
    ms: gem.ms,
    data: p
  });
}

// -----------------------------------------------------------------------------
// FEATURE: Editorial Copy Polish (Card News & Reels — Anti-AI Human Writer Mode)
// -----------------------------------------------------------------------------
async function handleEditorialCopy(req, res, body) {
  const mode = (body && body.mode === 'reels') ? 'reels' : 'cardnews';
  const style = (body && ['column', 'numbers', 'story'].includes(body.style)) ? body.style : 'column';
  const facts = (body && body.facts && typeof body.facts === 'object') ? body.facts : null;
  if (!facts) {
    return res.status(400).json({ ok: false, error: '다듬을 매물 정보가 전달되지 않았습니다.' });
  }
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: 'GEMINI_API_KEY 미설정' });
  }

  const styleGuide = style === 'numbers'
    ? '숫자·조건 브리핑형: 평당 월세(또는 연면적 평당가), 월 총 고정비(월세+관리비), 무권리 절감 효과, 층별 면적 숫자부터 또렷하고 담백하게 짚어 주는 실속 문체.'
    : (style === 'story'
      ? '현장 답사 스토리형: 건물 앞에 섰을 때 처음 눈에 띄는 외관·코너 전면·샤시·내부 채광·주차 동선을 현장 메모처럼 차분하고 생생하게 그려 주는 문체.'
      : '담백한 칼럼형: 매거진 B 에디터와 15년 차 대구 상업용 부동산 전문가가 함께 쓴 것처럼 군더더기 없는 짧은 문장, 조용한 설득력, 정확한 근거 중심 문체.');

  const schemaBlock = mode === 'reels'
    ? `{
  "scenes": [
    {
      "badge": "상단 짧은 배지 (15자 내외)",
      "headline": "화면 메인 자막 (줄바꿈 \\n 포함 2줄, 각 줄 13자 이내, 임팩트 있게)",
      "subtext": "보조 스펙 칩 (/ 또는 · 로 2~3개 구분, 36자 이내)",
      "script": "자연스러운 구어체 나레이션 (2문장, 45~75자, 숨 쉬기 편한 한국어)"
    }
  ]
}
(scenes 배열은 반드시 4개: 1번 훅 · 2번 내부/구조 팩트 · 3번 고정비/주차 팩트 · 4번 댓글 "${facts.propNo || ''}" 안내 CTA. 법정 5번 씬은 절대 생성하지 말 것.)`
    : `{
  "s1": {
    "ribbonLeft": "상단 짧은 리본 문구 (12자 이내)",
    "subTags": "핵심 키워드 3~4개 (· 구분, 34자 이내)"
  },
  "s3": {
    "titleTop": "입지 슬라이드 상단 소제목 (20자 이내)",
    "titleBotNavy": "강조 앞구절 (10자 이내)",
    "titleBotGold": "강조 뒷구절 (12자 이내)",
    "points": [
      { "title": "포인트 제목 (18자 이내)", "desc": "구체 팩트 설명 (38자 이내)" }
    ]
  },
  "s4": {
    "titleTop": "시설 슬라이드 상단 소제목 (18자 이내)",
    "titleBot": "시설 슬라이드 메인 제목 (18자 이내)",
    "items": [
      { "title": "시설·조건 제목 (16자 이내)", "desc": "구체 팩트 설명 (36자 이내)" }
    ]
  },
  "s6": {
    "title1": "6p 상단 1행 (10자 이내)",
    "title2": "매물번호 (예: ${facts.propNo || ''}번)",
    "title3": "6p 하단 질문형/핵심구 (12자 이내)",
    "quote": "독자가 '글 진짜 잘 썼다'고 느낄 완성형 2문장 코멘트 (75~115자, 중간 끊김·말줄임표 '…' 절대 금지)"
  }
}
(s3.points는 정확히 3개, s4.items는 정확히 4개.)`;

  const prompt = `당신은 대구 최가네부동산공인중개사사무소의 수석 에디터이자 15년 차 상업용 부동산 칼럼니스트입니다.
아래 [실제 매물 팩트]만 근거로, 독자가 읽고 "어설픈 복붙이나 AI 글이 아니라 글 잘 쓰는 전문가가 꼼꼼하게 쓴 글"이라고 느낄 수 있도록 순수 JSON 객체 하나만 작성하세요(설명·마크다운 코드블록 금지).

[원하는 글쓰기 톤]
${styleGuide}

[AI 말투 절대 금지 규칙 — 아래 표현을 1개라도 쓰면 실격]
- 금지 상투어: "자리 잡은", "선점할 수 있는", "압도적", "초가성비", "매머드급", "노른자위", "0순위", "강력 추천", "적극 추천", "희소 매물", "알짜 매물", "최적의", "최적화된", "완벽한", "완벽하게", "탁월한", "혁신적인", "파격적인", "최상의", "극대화", "단연", "~는 물론", "~을 자랑하는", "~이 돋보이는", "놓치지 마세요", "기회를 잡아보세요", "100% 무권리", "살펴보실 수 있습니다", "첫 번째 강점은 ~입니다", "핵심 포인트는 다음과 같습니다", 과한 느낌표(!!), 말줄임표(…)로 문장 끊기.
- 표시·광고법 금지어: "무조건 대박", "100% 보장", "확정 수익", "수익 보장", "절대 손해 없음" 등 과장·단정 표현 절대 금지.

[글쓰기 장인 원칙]
1. 형용사 대신 숫자와 현장 디테일로 말하세요. (예: 평당 월세, 월 고정비 합계, 층별 면적, 냉난방기 대수, 유리샤시·자동문 신설, 고정주차 대수 등)
2. 업종 제한(예: 해산물·횟집 불가)이나 전용 주차 없음 같은 솔직한 조건이 팩트에 있으면 숨기지 말고 담백하게 짚어 신뢰도를 높이세요.
3. 팩트에 없는 숫자·시설·주차대수·브랜드·수익률은 단 하나도 지어내지 마세요.
4. 한국어 조사(은/는, 이/가, 을/를, 으로/로)와 문장 끝맺음을 완벽하게 자연스럽게 다듬으세요.

[실제 매물 팩트 JSON]
${JSON.stringify(facts, null, 2).slice(0, 5000)}

[출력 JSON 스키마]
${schemaBlock}`;

  const models = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey: geminiKey,
    candidates: models,
    deadlineAt: Date.now() + 45000,
    buildPayload: (cand, useThinking) => {
      const genCfg = { temperature: 0.45, responseMimeType: 'application/json', maxOutputTokens: 8192 };
      if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
      return {
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: genCfg
      };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'JSON 파싱 실패' };
      if (mode === 'reels' && Array.isArray(parsed.scenes) && parsed.scenes.length >= 3) {
        return { ok: true, value: parsed };
      }
      if (mode === 'cardnews' && parsed.s6 && typeof parsed.s6.quote === 'string' && parsed.s6.quote.trim()) {
        return { ok: true, value: parsed };
      }
      return { ok: false, reason: '응답 스키마 불일치' };
    }
  });

  if (run.ok) {
    return res.status(200).json({
      ok: true,
      mode: 'gemini',
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom,
      data: run.value
    });
  }
  return res.status(200).json({ ok: true, mode: 'local-fallback', fallbackReason: run.reason || 'AI 응답 지연' });
}

async function handleWriterCompose(req, res, body) {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiKey) {
    return res.status(200).json({
      ok: true,
      mode: 'local-fallback',
      fallbackReason: 'GEMINI_API_KEY 미설정 — 0원 로컬 작가·편집장 엔진으로 전환합니다.'
    });
  }

  const stage = String((body && body.stage) || 'draft').trim().toLowerCase();
  const domain = String((body && body.domain) || 'general').trim().toLowerCase(); // 'listing' | 'realestate' | 'general'
  const generalCategory = String((body && body.generalCategory) || '').trim().slice(0, 60);
  const framework = String((body && body.framework) || 'essay').trim().toLowerCase(); // 'essay' | 'column' | 'viral' | 'review'
  const title = String((body && body.title) || '').trim().slice(0, 220);
  const propNo = String((body && body.propNo) || '').trim().slice(0, 30);
  const sourceText = String((body && body.sourceText) || '').trim().slice(0, 6500);
  const fieldMemo = String((body && body.fieldMemo) || '').trim().slice(0, 1200);
  const honestCon = String((body && body.honestCon) || '').trim().slice(0, 1000);
  const writingSamples = String((body && body.writingSamples) || '').trim().slice(0, 3200);
  const knowledgeBlock = String((body && body.knowledgeBlock) || '').trim().slice(0, 2500);
  const bannedWords = String((body && body.bannedWords) || '').trim().slice(0, 600);
  const legalFooter = String((body && body.legalFooter) || '').trim().slice(0, 400);

  const isRealEstateDomain = domain === 'listing' || domain === 'realestate';

  const frameworkGuides = {
    essay: '📖 에세이·스토리 작가형: 현장·경험의 구체적인 한 장면이나 대화로 문을 열고, 내가 직접 보고 느낀 통찰을 2~3줄 짧은 문단 리듬으로 풀어낸 뒤, 솔직한 아쉬운 점/실수 1가지와 현실적 대안을 짚고 여운 남는 문장으로 마무리합니다.',
    column: '📰 베테랑 전문가 칼럼형: 첫 2줄에서 핵심 결론과 숫자를 먼저 던지고, 왜 그런지 실무 근거와 비교 기준을 조목조목 짚은 뒤, 초보자가 자주 빠지는 함정·아쉬운 점 1가지와 실행 체크리스트 3~4개를 담백하게 정리합니다.',
    viral: '🔥 3초 훅·오해 깨기 바이럴형: 사람들이 흔히 착각하는 상식을 깨는 강렬한 첫 문장으로 시선을 붙잡고, 독자의 답답한 페인포인트를 정확히 짚은 뒤, 바로 써먹을 핵심 포인트 3가지와 댓글·저장을 부르는 질문으로 끝냅니다.',
    review: '🛒 솔직 체험·비교 리뷰형: 한 줄 결론부터 말하고, 실제로 확인·사용하며 느낀 구체적인 장점 2~3가지와 "솔직히 이 점은 아쉽습니다" 1가지(보완책 포함)를 가감 없이 적은 뒤, 추천 대상과 비추천 대상을 명확히 가릅니다.'
  };
  const fwGuide = frameworkGuides[framework] || frameworkGuides.essay;

  const universalAiBan = [
    'AI 상투어 절대 금지: "살펴보겠습니다", "알아보겠습니다", "결론적으로", "~하는 것이 중요합니다", "~라고 할 수 있습니다", "다양한", "효과적인", "엄선한", "압도적", "완벽한", "혁신적인", "파괴적인", "최적의", "최적화된", "탁월한", "물론입니다!", "늘 든든한", "놓치지 마세요", "기회를 잡아보세요", "첫 번째 강점은 ~입니다", 과한 느낌표(!!), 문장 끝 말줄임표(…) 남발.',
    bannedWords ? `추가 금지어: ${bannedWords}` : ''
  ].filter(Boolean).join('\n');

  const domainRules = isRealEstateDomain
    ? [
        '분야: 대구·경산 상업용 부동산 전문 개업공인중개사(최가네부동산공인중개사사무소) 시점의 현장 실무 글.',
        '공인중개사법 표시·광고 의무 엄수: 원문에 없는 보증금·월세·면적·수익률·주차대수를 절대 지어내지 말고, 면적은 ㎡와 평을 함께 표기하며 "100% 보장", "무조건 대박", "확정 수익" 등 과장 표현을 절대 쓰지 마세요.',
        '건축물대장 용도 엄수: 건축물용도가 교육연구시설(학원)이나 업무시설(사무실)인 매물을 "병의원 자리"로 단정 표기하지 마세요. 대장 용도에 맞는 업종을 메인으로 소개하고, 다른 업종 언급 시 반드시 "용도변경 가능 여부 사전 확인 필요"를 명시하세요.',
        legalFooter ? `블로그 본문 맨 마지막에는 반드시 아래 개업공인중개사 표시사항을 빠짐없이 유지하세요:\n${legalFooter}` : ''
      ].filter(Boolean).join('\n')
    : [
        `분야: 비부동산 일반·투잡·정보·에세이 작가 모드${generalCategory ? ` (카테고리: ${generalCategory})` : ''}.`,
        '절대 금지: 부동산 중개사무소 명칭, 개설등록번호, 대구 매물 홍보 문구 등 부동산 관련 내용을 이 글에 억지로 끼워 넣지 마세요.',
        '주제 자체에 100% 몰입해 경험 많은 에세이스트·칼럼니스트가 독자와 마주 앉아 이야기하듯 생생하고 진정성 있게 집필하세요.'
      ].join('\n');

  if (stage === 'edit') {
    const draftTitle = String((body && body.blogTitle) || title).trim().slice(0, 220);
    const draftBody = String((body && body.blogBody) || '').trim().slice(0, 8000);
    const draftThreads = Array.isArray(body && body.threads) ? body.threads.map(t => String(t || '').slice(0, 500)).slice(0, 5) : [];
    if (!draftBody) {
      return res.status(400).json({ ok: false, error: '퇴고할 초안 본문이 비어 있습니다.' });
    }

    const editPrompt = [
      '당신은 출판사·경제지 출신 20년 차 수석 편집장(김편집장)입니다.',
      '아래 [작가 초안]을 정밀 퇴고해 "AI가 쓴 티가 0%이고, 필력 좋은 사람이 직접 쓴 글"로 끌어올린 뒤 순수 JSON만 반환하세요(마크다운 코드펜스 금지).',
      '',
      '[수석 편집장 퇴고 6대 원칙]',
      '1. AI 번역체·상투어·추상적 형용사를 한 단어도 남기지 말고 구체적 동사·장면·숫자로 바꾸세요.',
      '2. 첫 3줄을 더 날카롭고 흥미롭게 다듬어 독자가 스크롤을 멈추게 만드세요.',
      '3. 문장 길이에 강약 리듬을 주세요. 짧은 단문(15~25자)과 자연스러운 호흡의 문장을 섞고, 한 문단은 모바일에서 읽기 편하게 2~3줄 이내로 나눕니다.',
      '4. "~합니다. ~합니다. ~합니다."처럼 같은 어미가 3번 연속 나오지 않도록 자연스럽게 변주하세요.',
      '5. 원문의 실제 사실·숫자·㎡ 표기·대표님 현장 찐메모·솔직한 아쉬운 점·(부동산 글인 경우) 개업공인중개사 표시사항은 절대 삭제하거나 축소하지 마세요. 전체 분량은 초안 이상으로 유지합니다.',
      domainRules,
      universalAiBan,
      '',
      writingSamples ? `[대표님 실제 베스트 글 샘플 — 이 문장 호흡과 리듬에 맞춰 퇴고]\n${writingSamples}` : '',
      fieldMemo ? `[반드시 자연스럽게 살아 있어야 할 현장/경험 디테일]\n${fieldMemo}` : '',
      honestCon ? `[반드시 진솔하게 살아 있어야 할 아쉬운 점/주의점 + 대안]\n${honestCon}` : '',
      '',
      `[초안 제목]\n${draftTitle}`,
      `[초안 본문]\n${draftBody}`,
      draftThreads.length ? `[초안 스레드]\n${JSON.stringify(draftThreads)}` : '',
      '',
      '[출력 JSON 스키마 — 키 이름 정확히 준수]',
      JSON.stringify({
        polishedTitle: '더 읽고 싶게 다듬은 최종 제목',
        polishedBody: '퇴고 완료된 최종 장문 본문 (줄바꿈 유지, 축소 금지)',
        polishedThreads: ['퇴고된 1번 스레드(420자 이내)', '2번', '3번', '4번'],
        editorNotes: ['고친 핵심 포인트 1 (구체적으로)', '고친 핵심 포인트 2', '고친 핵심 포인트 3'],
        readabilityScore: 95,
        aiToneCount: 0
      })
    ].filter(Boolean).join('\n');

    const models = getGeminiModelChain(false, body && body.model).slice(0, 3);
    const minPolishedLen = Math.max(150, Math.min(900, Math.floor(draftBody.length * 0.55)));
    const run = await executeGeminiChain({
      apiKey: geminiKey,
      candidates: models,
      deadlineAt: Date.now() + 26000,
      reserveForSecondaryMs: 10000,
      reserveForTertiaryMs: 4000,
      buildPayload: (cand, useThinking) => {
        const genCfg = { temperature: 0.45, responseMimeType: 'application/json', maxOutputTokens: 12288 };
        if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
        return { contents: [{ role: 'user', parts: [{ text: editPrompt }] }], generationConfig: genCfg };
      },
      parseResponse: (rawText) => {
        const parsed = parseJsonSafelyFromGemini(rawText);
        if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'edit-invalid-json' };
        const pBody = typeof parsed.polishedBody === 'string' ? parsed.polishedBody.replace(/\\n/g, '\n').trim() : '';
        if (pBody.length < minPolishedLen) {
          return { ok: false, reason: pBody.length < 150 ? 'edit-body-too-short' : 'edit-body-truncated' };
        }
        const normalized = {
          polishedTitle: typeof parsed.polishedTitle === 'string' && parsed.polishedTitle.trim() ? parsed.polishedTitle.trim() : draftTitle,
          polishedBody: pBody,
          polishedThreads: Array.isArray(parsed.polishedThreads)
            ? parsed.polishedThreads.map(t => String(t || '').replace(/\\n/g, '\n').trim().slice(0, 480)).filter(Boolean).slice(0, 5)
            : [],
          editorNotes: Array.isArray(parsed.editorNotes)
            ? parsed.editorNotes.map(n => String(n || '').trim()).filter(Boolean).slice(0, 5)
            : [],
          readabilityScore: Math.min(100, Math.max(70, Number(parsed.readabilityScore) || 93)),
          aiToneCount: Math.max(0, Number(parsed.aiToneCount) || 0)
        };
        return { ok: true, value: normalized };
      }
    });

    if (run.ok) {
      return res.status(200).json({
        ok: true,
        mode: 'gemini',
        stage: 'edit',
        model: run.modelId,
        modelLabel: run.modelLabel,
        data: run.value
      });
    }
    return res.status(200).json({ ok: true, mode: 'local-fallback', stage: 'edit', fallbackReason: run.reason || '편집장 응답 지연' });
  }

  // STAGE: 'draft' (Master Writer Long-form Compose)
  if (!title && !sourceText) {
    return res.status(400).json({ ok: false, error: '글을 작성할 주제 또는 매물 정보가 비어 있습니다.' });
  }

  const draftPrompt = [
    isRealEstateDomain
      ? '당신은 필력이 뛰어나고 현장 경험이 깊은 대한민국 최고 수준의 상업용 부동산 칼럼니스트 겸 에세이스트입니다.'
      : '당신은 브런치·네이버 프리미엄콘텐츠·베스트셀러 에세이를 집필하는 대한민국 최상위 전업 작가 겸 수석 칼럼니스트입니다.',
    '독자가 첫 3줄을 읽고 끝까지 스크롤을 내릴 수밖에 없는 "사람 냄새 나는 명문장"을 작성해 순수 JSON만 반환하세요(마크다운 코드펜스 금지).',
    '',
    `[선택한 글쓰기 프레임워크]\n${fwGuide}`,
    `[분야 규칙]\n${domainRules}`,
    `[금지 표현 규칙]\n${universalAiBan}`,
    '',
    '[작가급 필력 5대 원칙]',
    '1. 뻔한 인사말("안녕하세요 오늘은 ~에 대해 알아보겠습니다") 대신, 현장 장면·날카로운 질문·의외의 숫자 중 하나로 바로 문을 여세요.',
    '2. 대표님의 [현장 찐메모 / 직접 경험]이 주어지면 단순 나열하지 말고 글의 핵심 서사로 생생하게 펼쳐내세요.',
    '3. [솔직한 아쉬운 점 / 주의점]이 주어지면 반드시 본문 중간에 "솔직히 이 부분은 아쉽습니다 / 미리 알고 가셔야 합니다"처럼 정직하게 짚고 해결책·대안을 함께 제시하세요.',
    '4. 형용사를 줄이고 구체적인 숫자·상황·비교·현장 묘사로 설득하세요. 한 문단은 모바일 기준 2~3줄로 시원하게 끊어 읽히게 쓰세요.',
    '5. 블로그 본문(blogBody)은 1,200~1,900자 분량의 깊이 있는 완성 글로 작성하고, 스레드 4연타는 블로그 요약 복붙이 아니라 스레드 특유의 짧은 호흡(각 350자 내외)으로 재창작하세요.',
    '',
    knowledgeBlock ? `[작가·채널 배경 지식]\n${knowledgeBlock}` : '',
    writingSamples ? `[대표님 베스트 글 샘플 (Few-shot) — 이 문장 리듬·어미·온도를 그대로 닮게 쓰되 내용은 100% 새로 작성]\n${writingSamples}` : '',
    `[주제 / 제목] ${title || '(제목 없음)'}`,
    propNo ? `[매물번호] ${propNo}` : '',
    fieldMemo ? `[대표님 현장 찐메모 / 1차 경험 디테일]\n${fieldMemo}` : '',
    honestCon ? `[솔직한 아쉬운 점 / 독자가 꼭 알아야 할 함정 1가지]\n${honestCon}` : '',
    sourceText ? `[참고 원문 / 실데이터]\n${sourceText}` : '',
    '',
    '[출력 JSON 스키마 — 키 이름 정확히 준수]',
    JSON.stringify({
      blogTitles: ['호기심·공감형 작가 제목 1', '검색 키워드 반영 SEO 제목 2', '숫자·반전형 제목 3'],
      blogBody: '소제목과 짧은 문단 호흡을 살린 1,200~1,900자 완성형 장문 글 (AI 상투어 0%)',
      threads: [
        '1번 글: 3초 안에 멈추는 강력한 도입 훅 (320자 이내)',
        '2번 글: 구체적인 경험·현장 장면·핵심 숫자 (380자 이내)',
        '3번 글: 솔직한 아쉬운 점/함정 1가지 + 현실적 해법 (380자 이내)',
        '4번 글: 여운 있는 한 줄 정리 + 자연스러운 댓글·문의 CTA (300자 이내)'
      ],
      instagramCaption: '인스타그램 게시물 본문 캡션 + 자연스러운 해시태그 5~8개',
      kakaoBrief: '카카오톡 공유용 깔끔하고 정중한 4~6줄 요약',
      hookQuote: '카드뉴스 표지·릴스 첫 화면용 임팩트 한 줄 문장 (28자 이내)'
    })
  ].filter(Boolean).join('\n');

  const models = getGeminiModelChain(false, body && body.model).slice(0, 4);
  const run = await executeGeminiChain({
    apiKey: geminiKey,
    candidates: models,
    deadlineAt: Date.now() + 34000,
    reserveForSecondaryMs: 12000,
    reserveForTertiaryMs: 5000,
    buildPayload: (cand, useThinking) => {
      const genCfg = { temperature: 0.72, responseMimeType: 'application/json', maxOutputTokens: 16384 };
      if (useThinking && cand.thinking) genCfg.thinkingConfig = { thinkingLevel: cand.thinking };
      return { contents: [{ role: 'user', parts: [{ text: draftPrompt }] }], generationConfig: genCfg };
    },
    parseResponse: (rawText) => {
      const parsed = parseJsonSafelyFromGemini(rawText);
      if (!parsed || typeof parsed !== 'object') return { ok: false, reason: 'draft-invalid-json' };
      const bBody = typeof parsed.blogBody === 'string' ? parsed.blogBody.replace(/\\n/g, '\n').trim() : '';
      if (bBody.length < 220) {
        return { ok: false, reason: 'draft-body-too-short' };
      }
      const normalized = {
        blogTitles: Array.isArray(parsed.blogTitles)
          ? parsed.blogTitles.map(x => String(x || '').trim()).filter(Boolean).slice(0, 3)
          : (typeof parsed.blogTitle === 'string' && parsed.blogTitle.trim() ? [parsed.blogTitle.trim()] : []),
        blogBody: bBody,
        threads: Array.isArray(parsed.threads)
          ? parsed.threads.map(t => String(t || '').replace(/\\n/g, '\n').trim().slice(0, 480)).filter(Boolean).slice(0, 5)
          : [],
        instagramCaption: typeof parsed.instagramCaption === 'string' ? parsed.instagramCaption.replace(/\\n/g, '\n').trim() : '',
        kakaoBrief: typeof parsed.kakaoBrief === 'string' ? parsed.kakaoBrief.replace(/\\n/g, '\n').trim() : '',
        hookQuote: typeof parsed.hookQuote === 'string' ? parsed.hookQuote.trim().slice(0, 34) : ''
      };
      return { ok: true, value: normalized };
    }
  });

  if (run.ok) {
    return res.status(200).json({
      ok: true,
      mode: 'gemini',
      stage: 'draft',
      model: run.modelId,
      modelLabel: run.modelLabel,
      primaryAttempts: run.primaryAttempts,
      fallbackFrom: run.fallbackFrom,
      data: run.value
    });
  }
  return res.status(200).json({ ok: true, mode: 'local-fallback', stage: 'draft', fallbackReason: run.reason || 'AI 작가 응답 지연' });
}

const ALLOWED_CRON_WORKFLOWS = new Set([
  'daily-content-factory.yml',
  'daily-briefing-report.yml'
]);

const ALLOWED_ADMIN_WORKFLOWS = new Set([
  'refresh-gemini-model.yml',
  'daily-content-factory.yml',
  'daily-briefing-report.yml',
  'seo-weekly-audit.yml',
  'weekly-listing-patrol.yml',
  'fire-law-watch.yml'
]);

async function handleCronDispatch(req, res, githubToken, expectedPw) {
  const cronSecret = String(process.env.CRON_SECRET || '').trim();
  const authHeader = String((req.headers && req.headers.authorization) || '').trim();
  const bearerToken = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
  const adminHeader = String((req.headers && req.headers['x-admin-password']) || '').trim();
  const ua = String((req.headers && req.headers['user-agent']) || '');
  const isVercelCron = ua.startsWith('vercel-cron/') && Boolean(req.headers['x-vercel-cron-schedule'] || req.headers['x-vercel-id']);

  const isAdminAuth = Boolean(expectedPw && adminHeader && safePasswordEquals(adminHeader, expectedPw));
  const authorized =
    isAdminAuth ||
    (cronSecret ? (bearerToken && safePasswordEquals(bearerToken, cronSecret)) : isVercelCron);

  if (!authorized) {
    return res.status(401).json({ ok: false, error: 'Unauthorized cron dispatch' });
  }

  const reqUrl = String(req.url || '');
  let wf = String((req.query && req.query.wf) || '').trim();
  if (!wf && reqUrl.includes('wf=')) {
    try {
      wf = new URL(reqUrl, 'https://www.choi114.com').searchParams.get('wf') || '';
    } catch (_) {}
  }
  const allowedSet = isAdminAuth ? ALLOWED_ADMIN_WORKFLOWS : ALLOWED_CRON_WORKFLOWS;
  if (!allowedSet.has(wf)) {
    return res.status(400).json({ ok: false, error: 'Invalid workflow target' });
  }
  if (!githubToken) {
    return res.status(503).json({ ok: false, error: 'GITHUB_TOKEN is not configured on Vercel' });
  }

  try {
    const dispatchBody = isAdminAuth
      ? { ref: 'main' }
      : { ref: 'main', inputs: { dedup_if_sent: 'true' } };
    const ghRes = await fetch(
      `https://api.github.com/repos/cym10003-cyber/landing-page/actions/workflows/${encodeURIComponent(wf)}/dispatches`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${githubToken}`,
          'Accept': 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'X-GitHub-Api-Version': '2022-11-28',
          'User-Agent': 'choi114-vercel-cron/1.0'
        },
        body: JSON.stringify(dispatchBody)
      }
    );
    if (ghRes.status === 204 || ghRes.ok) {
      return res.status(200).json({
        ok: true,
        dispatched: true,
        workflow: wf,
        githubStatus: ghRes.status,
        at: new Date().toISOString()
      });
    }
    const errText = (await ghRes.text().catch(() => '')).slice(0, 200);
    return res.status(502).json({
      ok: false,
      dispatched: false,
      workflow: wf,
      githubStatus: ghRes.status,
      error: errText || `GitHub dispatch failed (HTTP ${ghRes.status})`
    });
  } catch (err) {
    return res.status(502).json({
      ok: false,
      dispatched: false,
      workflow: wf,
      error: String((err && err.message) || 'GitHub dispatch request failed')
    });
  }
}

async function fetchKakaoBuildingAddress(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  try {
    const url = `https://search.map.kakao.com/mapsearch/map.daum?callback=cb&q=${encodeURIComponent(q)}&msFlag=A&sort=0`;
    const r = await fetch(url, {
      headers: {
        'Referer': 'https://map.kakao.com/',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      }
    });
    if (!r.ok) return null;
    const txt = await r.text();
    const m = txt.match(/cb\(([\s\S]*)\);?\s*$/);
    if (!m) return null;
    const json = JSON.parse(m[1]);
    const list = Array.isArray(json && json.address) ? json.address : [];
    const hit = list.find(a => a && a.lat && a.lon);
    if (!hit) return null;
    const lat = Number(hit.lat);
    const lng = Number(hit.lon);
    const x = Number(hit.x);
    const y = Number(hit.y);
    if (!(lat >= 33 && lat <= 39 && lng >= 124 && lng <= 132)) return null;
    return {
      lat,
      lng,
      x: Number.isFinite(x) ? x : null,
      y: Number.isFinite(y) ? y : null,
      matchedAddr: String(hit.addr || q)
    };
  } catch (_) {
    return null;
  }
}

async function handleRoadviewResolve(req, res, body) {
  const roadAddr = String((body && body.roadAddr) || '').trim();
  const jibunAddr = String((body && body.jibunAddr) || '').trim();
  const fallbackAddr = roadAddr || jibunAddr;
  if (!fallbackAddr) {
    return res.status(400).json({ ok: false, error: '조회할 주소가 필요합니다.' });
  }

  let bldg = null;
  for (const q of [roadAddr, jibunAddr].filter(Boolean)) {
    bldg = await fetchKakaoBuildingAddress(q);
    if (bldg) break;
  }
  if (!bldg && typeof geocodeKoreanPlaceServer === 'function') {
    for (const q of [roadAddr, jibunAddr].filter(Boolean)) {
      try {
        const g = await geocodeKoreanPlaceServer(q);
        if (g && Number.isFinite(Number(g.lat)) && Number.isFinite(Number(g.lng))) {
          bldg = { lat: Number(g.lat), lng: Number(g.lng), x: null, y: null, matchedAddr: q };
          break;
        }
      } catch (_) {}
    }
  }
  if (!bldg) {
    return res.status(200).json({
      ok: false,
      fallbackUrl: `https://map.kakao.com/?q=${encodeURIComponent(fallbackAddr)}`
    });
  }

  try {
    const linkUrl = `https://map.kakao.com/link/roadview/${bldg.lat.toFixed(6)},${bldg.lng.toFixed(6)}`;
    const rvRes = await fetch(linkUrl, {
      redirect: 'manual',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
      }
    });
    const loc = rvRes.headers.get('location') || '';
    const parsed = new URL(loc, 'https://map.kakao.com');
    const panoid = parsed.searchParams.get('panoid');
    const defaultPan = Number(parsed.searchParams.get('pan') || 0);
    const urlX = Number(parsed.searchParams.get('urlX'));
    const urlY = Number(parsed.searchParams.get('urlY'));

    if (!panoid || !Number.isFinite(urlX) || !Number.isFinite(urlY)) {
      return res.status(200).json({
        ok: true,
        url: linkUrl,
        lat: bldg.lat,
        lng: bldg.lng,
        matchedAddr: bldg.matchedAddr
      });
    }

    let pan = defaultPan;
    let distM = 0;

    if (bldg.x !== null && bldg.y !== null) {
      const dx = bldg.x - urlX;
      const dy = bldg.y - urlY;
      distM = Math.hypot(dx, dy) * 0.4;
      if (distM >= 2.0) {
        pan = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
      }
    } else {
      try {
        const nodeRes = await fetch(`https://rv.map.kakao.com/roadview-search/v2/node/${encodeURIComponent(panoid)}?SERVICE=glpano`);
        if (nodeRes.ok) {
          const nj = await nodeRes.json();
          const st = nj && nj.street_view && nj.street_view.street;
          if (st && st.wgsy && st.wgsx) {
            const camLat = Number(st.wgsy);
            const camLng = Number(st.wgsx);
            const dN = (bldg.lat - camLat) * 111320;
            const dE = (bldg.lng - camLng) * 111320 * Math.cos((camLat * Math.PI) / 180);
            distM = Math.hypot(dN, dE);
            if (distM >= 2.0) {
              pan = ((Math.atan2(dE, dN) * 180) / Math.PI + 360) % 360;
            }
          }
        }
      } catch (_) {}
    }

    const panStr = pan.toFixed(1);
    const directUrl = `https://map.kakao.com/?panoid=${encodeURIComponent(panoid)}&pan=${panStr}&rvPan=${panStr}&tilt=0&zoom=0&map_type=TYPE_MAP&map_attribute=ROADVIEW&urlX=${Math.round(urlX)}&urlY=${Math.round(urlY)}`;
    return res.status(200).json({
      ok: true,
      url: directUrl,
      panoid,
      pan: Number(panStr),
      defaultPan: Number(defaultPan.toFixed(1)),
      distM: Number(distM.toFixed(1)),
      lat: bldg.lat,
      lng: bldg.lng,
      matchedAddr: bldg.matchedAddr
    });
  } catch (_) {
    return res.status(200).json({
      ok: true,
      url: `https://map.kakao.com/link/roadview/${bldg.lat.toFixed(6)},${bldg.lng.toFixed(6)}`,
      lat: bldg.lat,
      lng: bldg.lng,
      matchedAddr: bldg.matchedAddr
    });
  }
}

const GLOBAL_DUB_LANGS = {
  ko: { tl: 'ko', name: 'Korean (한국어)' },
  en: { tl: 'en', name: 'English' },
  ja: { tl: 'ja', name: 'Japanese (日本語)' },
  'zh-CN': { tl: 'zh-CN', name: 'Chinese Simplified (中文)' },
  es: { tl: 'es', name: 'Spanish (Español)' },
  pt: { tl: 'pt', name: 'Portuguese (Português)' },
  hi: { tl: 'hi', name: 'Hindi (हिन्दी)' },
  fr: { tl: 'fr', name: 'French (Français)' },
  de: { tl: 'de', name: 'German (Deutsch)' },
  vi: { tl: 'vi', name: 'Vietnamese (Tiếng Việt)' },
  th: { tl: 'th', name: 'Thai (ไทย)' },
  id: { tl: 'id', name: 'Indonesian' },
  ru: { tl: 'ru', name: 'Russian (Русский)' },
  ar: { tl: 'ar', name: 'Arabic (العربية)' },
  it: { tl: 'it', name: 'Italian (Italiano)' },
  tr: { tl: 'tr', name: 'Turkish (Türkçe)' }
};

async function googleFreeTranslateOne(text, targetTl, sourceTl = 'auto') {
  const clean = String(text || '').trim();
  if (!clean || targetTl === sourceTl) return clean;
  const u = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(sourceTl)}&tl=${encodeURIComponent(targetTl)}&dt=t&q=${encodeURIComponent(clean.slice(0, 1800))}`;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(u, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      if (Array.isArray(j) && Array.isArray(j[0])) {
        return j[0].map(seg => (Array.isArray(seg) && seg[0] ? String(seg[0]) : '')).join('').trim() || clean;
      }
      return clean;
    } catch (e) {
      lastErr = e;
      if (attempt === 0) await new Promise(rs => setTimeout(rs, 300));
    }
  }
  throw lastErr || new Error('translate_failed');
}

async function handleTranslateDub(req, res, body) {
  const rawTexts = Array.isArray(body && body.texts) ? body.texts : [];
  const texts = rawTexts.slice(0, 200).map(t => String(t == null ? '' : t).trim().slice(0, 1200));
  if (!texts.length) {
    return res.status(400).json({ ok: false, error: '번역할 문장이 비어 있습니다.' });
  }
  const targetKey = String((body && body.targetLang) || 'en').trim();
  const sourceKey = String((body && body.sourceLang) || 'ko').trim();
  const targetMeta = GLOBAL_DUB_LANGS[targetKey] || GLOBAL_DUB_LANGS[targetKey.split('-')[0]] || GLOBAL_DUB_LANGS.en;
  const sourceMeta = GLOBAL_DUB_LANGS[sourceKey] || { tl: 'auto', name: sourceKey };

  if (targetMeta.tl === sourceMeta.tl) {
    return res.status(200).json({ ok: true, targetLang: targetKey, engine: 'original', translations: texts });
  }

  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const preferAi = body && body.useAi !== false;

  if (apiKey && preferAi && texts.length <= 75) {
    try {
      const prompt = [
        `You are a native ${targetMeta.name} YouTube & Shorts dubbing script translator for Choi Real Estate (최가네부동산).`,
        `Translate each item in the input array from ${sourceMeta.name} into natural spoken ${targetMeta.name}.`,
        'Rules:',
        '- Keep each line concise and natural for voiceover timing.',
        '- Preserve exact numbers, areas (㎡), phone numbers, and brand name (Choi Real Estate).',
        `- Return ONLY valid JSON: { "translations": [ ...exactly ${texts.length} strings... ] }`,
        '',
        JSON.stringify(texts)
      ].join('\n');
      const aiRes = await callGeminiOsmuJson(
        apiKey,
        prompt,
        String((body && body.model) || ''),
        (v) => v && Array.isArray(v.translations) && v.translations.length === texts.length
      );
      if (aiRes.ok && aiRes.parsed && Array.isArray(aiRes.parsed.translations)) {
        return res.status(200).json({
          ok: true,
          targetLang: targetKey,
          engine: `gemini:${aiRes.modelLabel || aiRes.modelId || 'AI'}`,
          translations: aiRes.parsed.translations.map((x, i) => String(x || '').trim() || texts[i])
        });
      }
    } catch (_) {}
  }

  // Graceful ₩0 Google Translate fallback (6 concurrent — handles up to 200 items swiftly)
  const out = new Array(texts.length);
  const batchSize = 6;
  for (let i = 0; i < texts.length; i += batchSize) {
    const slice = texts.slice(i, i + batchSize);
    const done = await Promise.all(slice.map(async (t) => {
      if (!t) return '';
      try {
        return await googleFreeTranslateOne(t, targetMeta.tl, sourceMeta.tl);
      } catch (_) {
        return t;
      }
    }));
    done.forEach((v, k) => { out[i + k] = v; });
  }
  return res.status(200).json({ ok: true, targetLang: targetKey, engine: 'google_free', translations: out });
}

function splitTtsChunksServer(text, maxLen = 165) {
  const clean = String(text || '').replace(/\[+([^\]]+)\]+/g, '$1').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const parts = clean.split(/(?<=[.!?。！？,，、;；])\s*/).map(s => s.trim()).filter(Boolean);
  const chunks = [];
  let cur = '';
  for (const p of parts) {
    if (p.length > maxLen) {
      if (cur) { chunks.push(cur); cur = ''; }
      const words = p.split(' ');
      let wbuf = '';
      for (const w of words) {
        if (!w) continue;
        if (w.length > maxLen) {
          if (wbuf) { chunks.push(wbuf); wbuf = ''; }
          for (let i = 0; i < w.length; i += maxLen) chunks.push(w.slice(i, i + maxLen));
        } else if (wbuf && (wbuf.length + 1 + w.length) > maxLen) {
          chunks.push(wbuf);
          wbuf = w;
        } else {
          wbuf = wbuf ? `${wbuf} ${w}` : w;
        }
      }
      if (wbuf) chunks.push(wbuf);
    } else if (cur && (cur.length + 1 + p.length) > maxLen) {
      chunks.push(cur);
      cur = p;
    } else {
      cur = cur ? `${cur} ${p}` : p;
    }
  }
  if (cur) chunks.push(cur);
  return chunks.slice(0, 48);
}

async function fetchGoogleTtsChunkMp3(chunk, tl) {
  const u = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(chunk)}`;
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(u, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://translate.google.com/'
        },
        signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(12000) : undefined
      });
      if (!r.ok) throw new Error(`TTS HTTP ${r.status}`);
      const ab = await r.arrayBuffer();
      return Buffer.from(ab);
    } catch (e) {
      lastErr = e;
      if (attempt === 0) await new Promise(rs => setTimeout(rs, 350));
    }
  }
  throw lastErr || new Error('TTS_FAILED');
}

async function handleTtsAudio(req, res, body) {
  const langKey = String((body && body.lang) || 'ko').trim();
  const meta = GLOBAL_DUB_LANGS[langKey] || GLOBAL_DUB_LANGS[langKey.split('-')[0]] || GLOBAL_DUB_LANGS.en;
  const text = String((body && body.text) || '').trim();
  if (!text) {
    return res.status(400).json({ ok: false, error: '음성으로 변환할 대본이 비어 있습니다.' });
  }
  // Keep per-request chunk count within Vercel Hobby 10s timeout & 4.5MB JSON response hard limit
  const chunks = splitTtsChunksServer(text, 165).slice(0, 12);
  if (!chunks.length) {
    return res.status(400).json({ ok: false, error: '유효한 텍스트가 없습니다.' });
  }
  try {
    const buffers = new Array(chunks.length);
    const concurrency = 6;
    for (let i = 0; i < chunks.length; i += concurrency) {
      const slice = chunks.slice(i, i + concurrency);
      const resBatch = await Promise.all(slice.map(ch => fetchGoogleTtsChunkMp3(ch, meta.tl)));
      resBatch.forEach((b, k) => { buffers[i + k] = b; });
    }
    const safeParts = [];
    let totalBytes = 0;
    const MAX_RAW_BYTES = 3100000; // ~4.13MB base64 JSON — safely under Vercel 4.5MB hard limit
    for (const b of buffers) {
      if (!b || !b.length) continue;
      if (totalBytes + b.length > MAX_RAW_BYTES && safeParts.length > 0) break;
      safeParts.push(b);
      totalBytes += b.length;
    }
    const merged = Buffer.concat(safeParts);
    if (merged.length < 128) {
      return res.status(502).json({ ok: false, error: '음성 MP3 데이터가 비어 있습니다.' });
    }
    return res.status(200).json({
      ok: true,
      lang: langKey,
      tl: meta.tl,
      mimeType: 'audio/mpeg',
      bytes: merged.length,
      chunkCount: safeParts.length,
      audioBase64: merged.toString('base64')
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      fallbackBrowserTts: true,
      error: `서버 무료 TTS 합성 중 일시 오류(${err && err.message ? err.message : 'network'}) — 브라우저 내장 TTS로 전환합니다.`
    });
  }
}

async function handleLongformPlan(req, res, body) {
  const topic = String((body && body.topic) || '').trim().slice(0, 240);
  if (!topic) {
    return res.status(400).json({ ok: false, error: '주제 한 줄을 입력해 주세요.' });
  }
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({ ok: false, fallback: true, reason: 'no_api_key' });
  }
  const styleName = String((body && body.styleName) || '이슈 리포트').trim().slice(0, 60);
  const numChapters = Math.max(3, Math.min(6, Number(body && body.numChapters) || 5));
  const targetMinutes = Math.max(1, Math.min(12, Number(body && body.targetMinutes) || 3));
  const statsSummary = String((body && body.statsSummary) || '').trim().slice(0, 900);
  const totalCuts = Math.max(8, Math.min(18, numChapters * 2 + 2));

  const prompt = [
    '당신은 대한민국 최상위 유튜브 롱폼 다큐·정보·부동산 채널 PD입니다.',
    `주제: "${topic}"`,
    `비주얼 스타일: ${styleName}`,
    `구성: ${numChapters}개 챕터, 총 ${totalCuts}컷 (목표 ${targetMinutes}분).`,
    statsSummary ? `참고 실데이터(최가네부동산): ${statsSummary}` : '',
    '규칙:',
    '- 각 컷의 headline은 22자 이내로 임팩트 있게 작성.',
    '- layout은 반드시 다음 8종 중 하나만 사용: title_hero, stat_kpi, key_points, comparison, timeline, quote, messenger, photo_showcase (연속 동일 레이아웃 지양).',
    '- 부동산 관련 주제라면 반드시 전용면적 ㎡ 병기와 개업공인중개사 5요소(최가네부동산공인중개사사무소 · 대표 최이명 · 제27260-2024-00085호 · 대구 수성구 수성동1가 72-3 · 010-3548-4000)를 마지막 컷에 포함.',
    '- 오직 JSON만 반환: { "title": "...", "chapters": ["1장 제목", ...], "cuts": [{ "chapter_idx": 0, "chapter_title": "...", "layout": "title_hero", "badge": "...", "headline": "...", "subline": "...", "items": ["...", "..."], "narration": "자연스러운 한국어 성우 대사 2~3문장", "duration": 7.5 }] }'
  ].filter(Boolean).join('\n');

  try {
    const aiRes = await callGeminiOsmuJson(
      apiKey,
      prompt,
      String((body && body.model) || ''),
      (v) => v && Array.isArray(v.cuts) && v.cuts.length >= 6
    );
    if (aiRes.ok && aiRes.parsed) {
      return res.status(200).json({
        ok: true,
        engine: `gemini:${aiRes.modelLabel || aiRes.modelId || 'AI'}`,
        plan: aiRes.parsed
      });
    }
  } catch (_) {}
  return res.status(200).json({ ok: false, fallback: true, reason: 'gemini_fallback' });
}

// =========================================================================
// OS TOPIC IMAGE GENERATOR + LIVE FREE-TIER MODEL AUTO-UPGRADE CHECK
// Uses top auto-updated Free-Tier Gemini model (native Free-Tier image model
// as soon as Google enables one, or flagship Free-Tier Gemini 4 Hydrogen
// editorial illustration SVG->PNG at $0, plus optional Nano Banana 3 opt-in).
// =========================================================================
function getGeminiImageModelSummary() {
  const activeText = getGeminiModelChain(false);
  const textTop = activeText[0] || { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' };
  const imgCfg = (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.imageModels) || {};
  const freePrimary = imgCfg.freePrimary && imgCfg.freePrimary.id ? imgCfg.freePrimary : null;
  const paidPrimary = (imgCfg.paidPrimary && imgCfg.paidPrimary.id)
    ? imgCfg.paidPrimary
    : { id: 'gemini-nano-banana-3', label: 'Gemini Nano Banana 3', protocol: 'interactions' };
  const labels = Object.assign({
    'gemini-nano-banana-3': 'Gemini Nano Banana 3',
    'gemini-nano-banana-2.1': 'Gemini Nano Banana 2.1',
    'gemini-3.1-flash-image': 'Gemini 3.1 Flash Image (Nano Banana 2)',
    'gemini-3.1-flash-lite-image': 'Gemini 3.1 Flash Lite Image (Nano Banana 2 Lite)',
    'gemini-3-pro-image': 'Gemini 3 Pro Image (Nano Banana Pro)'
  }, imgCfg.labels || {});
  return {
    mode: freePrimary ? 'native_free' : 'free_svg_editorial',
    freePrimary,
    freeRanked: Array.isArray(imgCfg.freeRanked) ? imgCfg.freeRanked.slice(0, 5) : [],
    paidPrimary,
    paidRanked: Array.isArray(imgCfg.paidRanked) && imgCfg.paidRanked.length
      ? imgCfg.paidRanked.slice(0, 6)
      : ['gemini-nano-banana-3', 'gemini-nano-banana-2.1', 'gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image', 'gemini-3-pro-image'],
    svgFallbackPrimary: textTop.id,
    svgFallbackLabel: textTop.label,
    labels,
    updatedAt: (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.updatedAt) || ''
  };
}

function parseLivePricingForModels(md) {
  const sections = String(md || '').split(/\n(?=## )/);
  const depRe = /\b(is \[?deprecated|no longer available to select|Shut down|will be shut\s+down|has been replaced)\b/i;
  const nonTextRe = /(live|tts|image|transcribe|audio|embedding|robotics|decision|nano|omni|lyria|genie|veo|imagen|gemma|computer-use|deep-research)/i;
  const imgRe = /(?:^gemini-.*(?:image|nano-banana)|^imagen-\d)/i;
  const parsePrice = (s) => {
    const m = String(s || '').match(/\$([0-9]+(?:\.[0-9]+)?)/);
    return m ? Number(m[1]) : 0;
  };
  const scoreText = (code, paid) => {
    const m = String(code || '').match(/^gemini-(\d+)(?:\.(\d+))?/i);
    const maj = m ? (Number(m[1]) || 0) : 0;
    const min = m ? (Number(m[2]) || 0) : 0;
    const isGA = /preview|exp/i.test(code) ? 0 : 1;
    const isNonLite = /lite/i.test(code) ? 0 : 1;
    return maj * 1_000_000 + min * 10_000 + isGA * 5_000 + isNonLite * 2_000 + Math.min(1500, Math.round(paid * 100));
  };
  const scoreImg = (code, paid) => {
    const clean = String(code || '').toLowerCase();
    let gen = 0;
    const nb = clean.match(/nano-banana-(\d+)(?:\.(\d+))?/);
    if (nb) {
      gen = (Number(nb[1]) + 1) + (nb[2] ? (0.1 + Number(nb[2]) * 0.05) : 0);
    } else {
      const gm = clean.match(/^(?:gemini|imagen)-(\d+)(?:\.(\d+))?/);
      if (gm) gen = (Number(gm[1]) || 0) + (Number(gm[2]) || 0) * 0.1;
    }
    const isGA = /preview|exp/i.test(clean) ? 0 : 1;
    const isNonLite = /lite/i.test(clean) ? 0 : 1;
    const tierBonus = /\bultra\b/i.test(clean) ? 160 : (/\bpro\b/i.test(clean) ? 80 : 0);
    return Math.round(gen * 1_000_000) + isGA * 5_000 + isNonLite * 2_000 + Math.min(1500, Math.round(paid * 100)) + tierBonus;
  };

  const textFree = [];
  const imgAll = [];
  const seenText = new Set();
  const seenImg = new Set();

  for (const sec of sections) {
    const hm = sec.match(/^## ([^\{]+)/);
    const cm = sec.match(/`([a-z0-9][a-z0-9.\-]+)`/);
    if (!hm || !cm || depRe.test(sec)) continue;
    const label = hm[1].replace(/[🍌✨🚀]/g, '').trim();
    const code = cm[1].trim();
    const standardTab = (sec.split('{% tab title="Standard" %}')[1] || sec).split('{% /tab %}')[0];
    const inRow = standardTab.match(/\* Input price[^\n]*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i)
      || standardTab.match(/\|\s*Input price[^|]*\|\s*([^|]+)\|\s*([^|]+)\|/i);
    const outRow = standardTab.match(/\* Output price[^\n]*\n\s*\* ([^\n]+)\s*\n\s*\* ([^\n]+)/i)
      || standardTab.match(/\|\s*Output price[^|]*\|\s*([^|]+)\|\s*([^|]+)\|/i);
    const freeIn = inRow ? inRow[1].trim() : '';
    const freeOut = outRow ? outRow[1].trim() : '';
    const paidPrice = parsePrice((inRow && inRow[2]) || (outRow && outRow[2]) || '');
    const isFree = /free of charge/i.test(freeIn) || /free of charge/i.test(freeOut);

    if (imgRe.test(code) && !seenImg.has(code)) {
      seenImg.add(code);
      imgAll.push({
        id: code,
        label,
        isFreeTier: isFree,
        protocol: /nano-banana/i.test(code) ? 'interactions' : 'generateContent',
        score: scoreImg(code, paidPrice)
      });
    } else if (/^gemini-\d/i.test(code) && !nonTextRe.test(code) && isFree && !seenText.has(code)) {
      seenText.add(code);
      textFree.push({ id: code, label, score: scoreText(code, paidPrice) });
    }
  }

  textFree.sort((a, b) => b.score - a.score);
  imgAll.sort((a, b) => b.score - a.score);
  const imgFree = imgAll.filter(m => m.isFreeTier);
  return {
    textPrimary: textFree[0] || null,
    textRanked: textFree.slice(0, 6).map(m => m.id),
    imageFreePrimary: imgFree[0] || null,
    imageFreeRanked: imgFree.slice(0, 5).map(m => m.id),
    imagePaidPrimary: imgAll[0] || null,
    imagePaidRanked: imgAll.slice(0, 6).map(m => m.id)
  };
}

function sanitizeEditorialSvg(rawSvg, width = 1200, height = 900) {
  let s = String(rawSvg || '').trim();
  const m = s.match(/<svg[\s\S]*?<\/svg>/i);
  if (!m) return '';
  s = m[0];
  // Strictly strip any active/scriptable elements or external URLs (XSS & canvas-taint protection)
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, '');
  s = s.replace(/<foreignObject\b[\s\S]*?<\/foreignObject>/gi, '');
  s = s.replace(/<(?:iframe|object|embed|applet|meta|link)\b[^>]*\/?>/gi, '');
  s = s.replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  s = s.replace(/javascript\s*:/gi, '');
  s = s.replace(/\s(?:xlink:)?href\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, '');
  s = s.replace(/\ssrc\s*=\s*(?:"https?:[^"]*"|'https?:[^']*')/gi, '');
  s = s.replace(/url\(\s*['"]?https?:[^)]+\)/gi, 'none');

  const openMatch = s.match(/^<svg\b([^>]*)>/i);
  if (!openMatch) return '';
  let attrs = openMatch[1] || '';
  if (!/\bxmlns\s*=/i.test(attrs)) attrs += ' xmlns="http://www.w3.org/2000/svg"';
  if (!/\bviewBox\s*=/i.test(attrs)) attrs += ` viewBox="0 0 ${width} ${height}"`;
  attrs = attrs.replace(/\bwidth\s*=\s*["'][^"']*["']/i, '').replace(/\bheight\s*=\s*["'][^"']*["']/i, '');
  s = `<svg${attrs} width="${width}" height="${height}">` + s.slice(openMatch[0].length);
  if (s.length < 180 || s.length > 90000) return '';
  return s;
}

function extractNativeImageFromResponse(json) {
  if (!json || typeof json !== 'object') return null;
  if (json.output_image && json.output_image.data) {
    return {
      mimeType: json.output_image.mime_type || json.output_image.mimeType || 'image/png',
      data: String(json.output_image.data)
    };
  }
  const outputs = Array.isArray(json.outputs) ? json.outputs : [];
  for (let i = outputs.length - 1; i >= 0; i--) {
    const out = outputs[i];
    if (!out) continue;
    if (out.type === 'image' && out.data) {
      return { mimeType: out.mime_type || out.mimeType || 'image/png', data: String(out.data) };
    }
    const contentArr = Array.isArray(out.content) ? out.content : [];
    for (let j = contentArr.length - 1; j >= 0; j--) {
      const blk = contentArr[j];
      if (blk && blk.type === 'image' && blk.data) {
        return { mimeType: blk.mime_type || blk.mimeType || 'image/png', data: String(blk.data) };
      }
    }
  }
  const parts = (json.candidates && json.candidates[0] && json.candidates[0].content && Array.isArray(json.candidates[0].content.parts))
    ? json.candidates[0].content.parts
    : [];
  for (const p of parts) {
    const inl = p && (p.inlineData || p.inline_data);
    if (inl && inl.data) {
      return { mimeType: inl.mimeType || inl.mime_type || 'image/png', data: String(inl.data) };
    }
  }
  return null;
}

async function callGeminiNativeImageModel(apiKey, modelId, prompt, aspectRatio = '4:3', timeoutMs = 20000) {
  const safeId = String(modelId || '').trim();
  if (!/^(?:gemini|imagen)-[a-z0-9.\-]{3,60}$/i.test(safeId)) {
    return { ok: false, status: 400, reason: 'invalid_model_id' };
  }
  const ar = ['1:1', '4:3', '3:4', '16:9', '9:16'].includes(aspectRatio) ? aspectRatio : '4:3';
  const tryInteractionsFirst = /nano-banana/i.test(safeId);

  const attemptProtocols = tryInteractionsFirst ? ['interactions', 'generateContent'] : ['generateContent', 'interactions'];
  let lastErr = '';
  let lastStatus = 0;

  for (const proto of attemptProtocols) {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      let resp;
      if (proto === 'interactions') {
        resp = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
            'Api-Revision': '2026-05-20'
          },
          body: JSON.stringify({
            model: safeId,
            input: [{ type: 'text', text: prompt }],
            response_format: { type: 'image', aspect_ratio: ar, image_size: '1K' }
          }),
          signal: ctrl.signal
        });
      } else {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(safeId)}:generateContent?key=${encodeURIComponent(apiKey)}`;
        resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE', 'TEXT'],
              imageConfig: { aspectRatio: ar }
            }
          }),
          signal: ctrl.signal
        });
      }
      clearTimeout(tid);
      lastStatus = resp.status;
      if (!resp.ok) {
        const ej = await resp.json().catch(() => null);
        lastErr = (ej && ej.error && ej.error.message) ? String(ej.error.message).slice(0, 160) : `HTTP ${resp.status}`;
        if (resp.status === 401 || resp.status === 403 || resp.status === 429) {
          return { ok: false, status: resp.status, reason: lastErr };
        }
        continue;
      }
      const data = await resp.json();
      const img = extractNativeImageFromResponse(data);
      if (img && img.data) {
        return {
          ok: true,
          mimeType: img.mimeType,
          dataUrl: `data:${img.mimeType};base64,${img.data}`,
          protocol: proto
        };
      }
      lastErr = 'no_image_bytes_in_response';
    } catch (err) {
      clearTimeout(tid);
      lastErr = (err && err.message) || 'network_error';
    }
  }
  return { ok: false, status: lastStatus || 500, reason: lastErr || 'native_image_failed' };
}

async function handleGenerateImage(req, res, body, githubToken) {
  const subAction = String((body && body.subAction) || 'generate').trim().toLowerCase();
  const imgSummary = getGeminiImageModelSummary();

  // 1) Live Free-Tier Model Check & Optional GitHub Actions Auto-Upgrade Dispatch
  if (subAction === 'check-models') {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 11000);
    try {
      const prRes = await fetch('https://aistudio.google.com/docs/pricing.md', {
        headers: { 'User-Agent': 'choi114-gemini-model-updater/2.1' },
        signal: ctrl.signal
      });
      clearTimeout(tid);
      if (!prRes.ok) {
        return res.status(200).json({
          ok: true,
          liveChecked: false,
          current: imgSummary,
          error: `Google AI Studio 가격 문서 조회 실패 (HTTP ${prRes.status})`
        });
      }
      const md = await prRes.text();
      const live = parseLivePricingForModels(md);

      const upgradeReasons = [];
      if (live.imageFreePrimary && (!imgSummary.freePrimary || imgSummary.freePrimary.id !== live.imageFreePrimary.id)) {
        upgradeReasons.push(`신규 무료 네이티브 이미지 모델 감지: ${live.imageFreePrimary.label} (${live.imageFreePrimary.id})`);
      }
      if (live.textPrimary && live.textPrimary.id !== imgSummary.svgFallbackPrimary) {
        upgradeReasons.push(`상위 무료 Gemini 주력 모델 감지: ${live.textPrimary.label} (${live.textPrimary.id})`);
      }
      if (live.imagePaidPrimary && live.imagePaidPrimary.id !== (imgSummary.paidPrimary && imgSummary.paidPrimary.id)) {
        upgradeReasons.push(`신규 최상위 네이티브 이미지 모델 감지: ${live.imagePaidPrimary.label} (${live.imagePaidPrimary.id})`);
      }
      const upgradeAvailable = upgradeReasons.length > 0;

      let dispatched = false;
      let dispatchNote = '';
      if (Boolean(body && body.triggerUpdate)) {
        if (!githubToken) {
          dispatchNote = '서버에 GITHUB_TOKEN이 없어 자동 워크플로우를 실행할 수 없습니다. Vercel 환경변수를 확인해 주세요.';
        } else {
          try {
            const gh = await fetch('https://api.github.com/repos/cym10003-cyber/landing-page/actions/workflows/refresh-gemini-model.yml/dispatches', {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${githubToken}`,
                'Accept': 'application/vnd.github+json',
                'Content-Type': 'application/json',
                'X-GitHub-Api-Version': '2022-11-28'
              },
              body: JSON.stringify({ ref: 'main' })
            });
            dispatched = gh.status === 204 || gh.ok;
            dispatchNote = dispatched
              ? 'GitHub Actions 자동 모델 업그레이드 워크플로우를 실행했습니다. (약 1~2분 후 자동 반영)'
              : `워크플로우 실행 응답 HTTP ${gh.status}`;
          } catch (e) {
            dispatchNote = `워크플로우 실행 요청 오류: ${(e && e.message) || 'network'}`;
          }
        }
      }

      return res.status(200).json({
        ok: true,
        liveChecked: true,
        checkedAt: new Date().toISOString(),
        current: imgSummary,
        live,
        upgradeAvailable,
        upgradeReasons,
        dispatched,
        dispatchNote
      });
    } catch (err) {
      clearTimeout(tid);
      return res.status(200).json({
        ok: true,
        liveChecked: false,
        current: imgSummary,
        error: `실시간 모델 확인 지연: ${(err && err.message) || 'timeout'}`
      });
    }
  }

  // 2) Generate Topic Images via Top Free-Tier Gemini Model
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return res.status(200).json({
      ok: false,
      fallback: true,
      reason: 'missing_gemini_key',
      current: imgSummary
    });
  }

  const topic = String((body && body.topic) || '').trim().slice(0, 180);
  if (!topic) {
    return res.status(400).json({ ok: false, error: '이미지를 생성할 주제를 입력해 주세요.' });
  }
  const category = String((body && body.category) || '에세이·경험담·칼럼').trim().slice(0, 60);
  const style = String((body && body.style) || 'editorial').trim().toLowerCase();
  const aspectRatio = ['1:1', '4:3', '16:9', '9:16'].includes(String(body && body.aspectRatio))
    ? String(body.aspectRatio)
    : '4:3';
  const count = Math.max(1, Math.min(3, Number(body && body.count) || 3));
  const customPrompt = String((body && body.customPrompt) || '').trim().slice(0, 300);
  const allowNativePaid = Boolean(body && body.allowNativePaid === true);
  const freeOnly = body && body.freeOnly !== undefined ? Boolean(body.freeOnly) : !allowNativePaid;
  const rawScenes = Array.isArray(body && body.scenes) ? body.scenes.slice(0, count) : [];

  const dimsByAr = {
    '1:1': { w: 1080, h: 1080 },
    '4:3': { w: 1200, h: 900 },
    '16:9': { w: 1280, h: 720 },
    '9:16': { w: 1080, h: 1920 }
  };
  const dims = dimsByAr[aspectRatio] || dimsByAr['4:3'];

  const styleGuideMap = {
    editorial: 'Warm modern editorial magazine art (Monocle / New Yorker / Toss blog style): rich soft gradients, crisp depth shadows, refined muted navy/amber/terracotta/cream palette, atmospheric daylight',
    infographic: 'Clean Apple Keynote / Toss fintech 3D isometric infographic illustration: crisp cards, glowing data charts, floating UI elements, deep slate + cobalt + emerald + gold accents',
    minimal: 'Warm Korean stationery & Kinfolk minimal art: ivory paper texture tone, organic botanical/desk silhouettes, charcoal ink accents, soft sunlight beams',
    cinematic: 'High-contrast moody documentary editorial scene: deep midnight obsidian backdrop, dramatic rim lighting, champagne gold & cyan highlights, architectural depth'
  };
  const styleDesc = styleGuideMap[style] || styleGuideMap.editorial;

  const sceneSpecs = [];
  for (let i = 0; i < count; i++) {
    const sc = rawScenes[i] || {};
    const defaultRole = i === 0 ? '대표 커버 히어로 장면' : (i === 1 ? '핵심 인사이트·실행 장면' : '주의점·체크포인트·마무리 장면');
    sceneSpecs.push({
      index: i + 1,
      role: String(sc.role || defaultRole).slice(0, 40),
      title: String(sc.title || (i === 0 ? topic : `${topic} — 포인트 ${i}`)).slice(0, 70),
      detail: String(sc.detail || customPrompt || '').slice(0, 140)
    });
  }

  // Stage 1: Try Top Free-Tier Native Gemini Image Model (auto-activates as soon as Google enables Free Tier on any image model,
  // or if liveModelOverride was freshly discovered as Free-Tier, or if user explicitly opted into Nano Banana 3 credit mode).
  const nativeCandidates = [];
  const liveFreeOverride = String((body && body.liveFreeImageModel) || '').trim();
  if (/^(?:gemini|imagen)-[a-z0-9.\-]{3,60}$/i.test(liveFreeOverride)) {
    nativeCandidates.push({ id: liveFreeOverride, label: liveFreeOverride, isFreeTier: true });
  }
  for (const id of imgSummary.freeRanked) {
    if (!nativeCandidates.some(c => c.id === id)) {
      nativeCandidates.push({ id, label: imgSummary.labels[id] || id, isFreeTier: true });
    }
  }
  if (!freeOnly && allowNativePaid) {
    for (const id of imgSummary.paidRanked.slice(0, 3)) {
      if (!nativeCandidates.some(c => c.id === id)) {
        nativeCandidates.push({ id, label: imgSummary.labels[id] || id, isFreeTier: false });
      }
    }
  }

  let nativeFailReason = '';
  if (nativeCandidates.length > 0) {
    for (const cand of nativeCandidates) {
      const results = [];
      let abortedBilling = false;
      for (const sc of sceneSpecs) {
        const imgPrompt = [
          `Create a high-craft photorealistic editorial photograph / illustration for a Korean blog & Instagram post.`,
          `Category: ${category}`,
          `Topic: ${topic}`,
          `Scene (${sc.role}): ${sc.title}${sc.detail ? ` — ${sc.detail}` : ''}`,
          customPrompt ? `User direction: ${customPrompt}` : '',
          `Art direction: ${styleDesc}.`,
          `Rules: NO text, NO letters, NO watermarks, NO logos inside the image. Pure clean visual composition, sharp focus, balanced negative space.`
        ].filter(Boolean).join('\n');

        const call = await callGeminiNativeImageModel(apiKey, cand.id, imgPrompt, aspectRatio, 18000);
        if (call.ok && call.dataUrl) {
          results.push({
            index: sc.index,
            mimeType: call.mimeType,
            dataUrl: call.dataUrl,
            caption: `${sc.role} · ${sc.title}`,
            prompt: imgPrompt
          });
        } else {
          nativeFailReason = `${cand.id}: ${call.reason || call.status}`;
          if (call.status === 401 || call.status === 403 || call.status === 429) {
            abortedBilling = true;
          }
          break;
        }
      }
      if (results.length > 0) {
        return res.status(200).json({
          ok: true,
          mode: cand.isFreeTier ? 'gemini-native-free' : 'gemini-native-paid',
          isFreeTier: cand.isFreeTier,
          modelId: cand.id,
          modelLabel: cand.label,
          aspectRatio,
          width: dims.w,
          height: dims.h,
          images: results,
          current: imgSummary
        });
      }
      if (abortedBilling && !cand.isFreeTier) break;
    }
  }

  // Stage 2: Top Free-Tier Gemini Flagship (currently Gemini 4 Hydrogen -> 3.8 Flash -> 3.5 Flash-Lite)
  // Generates rich multi-layered editorial vector artwork (SVG -> high-res PNG/JPG on client canvas) at $0!
  const svgPrompt = [
    `You are an award-winning Korean editorial illustrator and art director (Monocle, Toss Design, Apple Keynote level).`,
    `Design ${count} DISTINCT, visually stunning SVG illustrations for this topic:`,
    `- Category: ${category}`,
    `- Topic: ${topic}`,
    customPrompt ? `- Extra visual request: ${customPrompt}` : '',
    `- Visual Style: ${styleDesc}`,
    `- Canvas viewBox: "0 0 ${dims.w} ${dims.h}" (aspect ratio ${aspectRatio})`,
    ``,
    `Scenes to illustrate:`,
    ...sceneSpecs.map(sc => `${sc.index}. [${sc.role}] ${sc.title}${sc.detail ? ` (detail: ${sc.detail})` : ''}`),
    ``,
    `STRICT DESIGN & SAFETY RULES:`,
    `1. Every SVG MUST start with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${dims.w} ${dims.h}"> and fill the entire canvas with a rich multi-stop gradient background (<defs><linearGradient>/<radialGradient>), ambient bokeh/glows, and detailed layered foreground artwork.`,
    `2. Draw recognizable, concrete symbolic objects matching the topic (e.g., laptop/workspace/coffee cup/calendar/growth charts/coins/documents/lightbulb/architecture/books/smartphone UI cards) using clean <path>, <rect rx="...">, <circle>, <ellipse>, <polygon>, <g opacity="..."> with soft depth shadows.`,
    `3. Make each of the ${count} illustrations visibly DIFFERENT in composition, focal object, and accent color harmony.`,
    `4. Keep artwork pure visual — DO NOT put long sentences or gibberish words inside the SVG (at most 1 tiny iconic numeral or symbol like "01", "%", "✓", "↑" if appropriate for an infographic).`,
    `5. NO <script>, NO <foreignObject>, NO external image URLs, NO event attributes.`,
    `6. Output ONLY valid JSON matching this schema:`,
    `{ "images": [{ "caption": "짧은 한국어 장면 설명 (25자 이내)", "palette": ["#hex1", "#hex2", "#hex3"], "svg": "<svg xmlns=\\"http://www.w3.org/2000/svg\\" viewBox=\\"0 0 ${dims.w} ${dims.h}\\">...</svg>" }] }`
  ].filter(Boolean).join('\n');

  try {
    const candidates = getGeminiModelChain(false);
    const aiRes = await executeGeminiChain({
      apiKey,
      candidates,
      deadlineAt: Date.now() + 44000,
      buildPayload: (cand, useThinking) => {
        const generationConfig = {
          temperature: 0.72,
          maxOutputTokens: count >= 3 ? 8192 : 4096,
          responseMimeType: 'application/json'
        };
        if (useThinking && cand.thinking) {
          generationConfig.thinkingConfig = { thinkingLevel: cand.thinking };
        }
        return {
          contents: [{ role: 'user', parts: [{ text: svgPrompt }] }],
          generationConfig
        };
      },
      parseResponse: (rawText) => {
        const parsed = parseLooseJson(rawText);
        if (!parsed || !Array.isArray(parsed.images)) return { ok: false, reason: 'invalid_svg_json' };
        const valid = [];
        for (let i = 0; i < parsed.images.length && valid.length < count; i++) {
          const item = parsed.images[i];
          const cleanSvg = sanitizeEditorialSvg(item && item.svg, dims.w, dims.h);
          if (cleanSvg) {
            valid.push({
              index: valid.length + 1,
              mimeType: 'image/svg+xml',
              svg: cleanSvg,
              caption: String((item && item.caption) || (sceneSpecs[valid.length] && sceneSpecs[valid.length].title) || topic).slice(0, 60),
              palette: Array.isArray(item && item.palette) ? item.palette.slice(0, 4) : []
            });
          }
        }
        if (valid.length === 0) return { ok: false, reason: 'no_valid_svg_generated' };
        return { ok: true, value: valid };
      }
    });

    if (aiRes.ok && Array.isArray(aiRes.value) && aiRes.value.length > 0) {
      return res.status(200).json({
        ok: true,
        mode: 'gemini-free-svg',
        isFreeTier: true,
        modelId: aiRes.modelId,
        modelLabel: aiRes.modelLabel,
        aspectRatio,
        width: dims.w,
        height: dims.h,
        nativeFailReason: nativeFailReason || undefined,
        images: aiRes.value,
        current: imgSummary
      });
    }
    return res.status(200).json({
      ok: false,
      fallback: true,
      reason: aiRes.reason || nativeFailReason || 'gemini_image_fallback',
      current: imgSummary
    });
  } catch (err) {
    return res.status(200).json({
      ok: false,
      fallback: true,
      reason: (err && err.message) || 'gemini_image_exception',
      current: imgSummary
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

  const expectedPw = String(process.env.ADMIN_PASSWORD || '').trim();
  const githubToken = (process.env.GITHUB_TOKEN || '').trim();

  if (req.method === 'GET') {
    const reqUrl = String(req.url || '');
    const getAction = (req.query && req.query.action) || (reqUrl.includes('action=cron-dispatch') ? 'cron-dispatch' : '');
    if (getAction === 'cron-dispatch') {
      return await handleCronDispatch(req, res, githubToken, expectedPw);
    }
    // Never expose github_token or admin_password on unauthenticated GET requests
    return res.status(200).json({
      authRequired: true,
      configured: Boolean(githubToken)
    });
  }

  if (req.method === 'POST') {
    if (!expectedPw) {
      return res.status(503).json({
        ok: false,
        authenticated: false,
        error: '서버 관리자 비밀번호(ADMIN_PASSWORD)가 설정되지 않았습니다.'
      });
    }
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

    const reqUrl = String(req.url || '');
    const action =
      (req.query && req.query.action) ||
      (body && body.action) ||
      (reqUrl.includes('action=law-brief') ? 'law-brief' :
        reqUrl.includes('action=law-search') ? 'law-search' :
        reqUrl.includes('action=real-trade') ? 'real-trade' :
        reqUrl.includes('action=commercial-area') ? 'commercial-area' :
        reqUrl.includes('action=ai-field-note') ? 'ai-field-note' :
        reqUrl.includes('action=blog-draft') ? 'blog-draft' :
        reqUrl.includes('action=transcribe-audio') ? 'transcribe-audio' :
        reqUrl.includes('action=content-factory') ? 'content-factory' :
        reqUrl.includes('action=threads-publish') ? 'threads-publish' :
        reqUrl.includes('action=osmu-generate') ? 'osmu-generate' :
        reqUrl.includes('action=trend-research') ? 'trend-research' :
        reqUrl.includes('action=editorial-copy') ? 'editorial-copy' :
        reqUrl.includes('action=roadview') ? 'roadview' :
        reqUrl.includes('action=translate-dub') ? 'translate-dub' :
        reqUrl.includes('action=tts-audio') ? 'tts-audio' :
        reqUrl.includes('action=longform-plan') ? 'longform-plan' :
        reqUrl.includes('action=writer-compose') ? 'writer-compose' :
        reqUrl.includes('action=generate-image') ? 'generate-image' : '');

    if (action === 'law-brief') {
      return await handleLawBrief(req, res, body);
    }
    if (action === 'law-search') {
      return await handleLawSearch(req, res, body);
    }
    if (action === 'real-trade') {
      return await handleRealTrade(req, res, body);
    }
    if (action === 'commercial-area') {
      return await handleCommercialArea(req, res, body);
    }
    if (action === 'ai-field-note') {
      return await handleAiFieldNote(req, res, body);
    }
    if (action === 'blog-draft') {
      return await handleBlogDraft(req, res, body);
    }
    if (action === 'transcribe-audio') {
      return await handleTranscribeAudio(req, res, body);
    }
    if (action === 'content-factory') {
      return await handleContentFactory(req, res, body);
    }
    if (action === 'threads-publish') {
      return await handleThreadsPublish(req, res, body);
    }
    if (action === 'osmu-generate') {
      return await handleOsmuGenerate(req, res, body);
    }
    if (action === 'trend-research') {
      return await handleTrendResearch(req, res, body);
    }
    if (action === 'editorial-copy') {
      return await handleEditorialCopy(req, res, body);
    }
    if (action === 'roadview') {
      return await handleRoadviewResolve(req, res, body);
    }
    if (action === 'translate-dub') {
      return await handleTranslateDub(req, res, body);
    }
    if (action === 'tts-audio') {
      return await handleTtsAudio(req, res, body);
    }
    if (action === 'longform-plan') {
      return await handleLongformPlan(req, res, body);
    }
    if (action === 'writer-compose') {
      return await handleWriterCompose(req, res, body);
    }
    if (action === 'generate-image') {
      return await handleGenerateImage(req, res, body, githubToken);
    }

    const activeChain = getGeminiModelChain(false);
    return res.status(200).json({
      authenticated: true,
      github_token: githubToken,
      gemini_configured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      gemini_models: {
        primary: activeChain[0] ? { id: activeChain[0].id, label: activeChain[0].label, maxAttempts: activeChain[0].maxAttempts } : null,
        secondary: activeChain[1] ? { id: activeChain[1].id, label: activeChain[1].label, maxAttempts: activeChain[1].maxAttempts } : null,
        ranked: activeChain.map(m => m.id),
        updatedAt: (GEMINI_MODEL_CONFIG && GEMINI_MODEL_CONFIG.updatedAt) || ''
      },
      gemini_image_models: getGeminiImageModelSummary(),
      data_go_kr_configured: Boolean((process.env.DATA_GO_KR_API_KEY || '').trim()),
      threads_configured: Boolean((process.env.THREADS_USER_ID || '').trim() && (process.env.THREADS_ACCESS_TOKEN || '').trim())
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
