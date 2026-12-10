/* ============================================================================
 * 최가네부동산 · 89스타일 롱폼 자동화 & 16개국 AI 다국어 더빙 스튜디오 (longform-studio.js)
 * - YouTube n4A2emuDjXc(89스타일 롱폼 자동화) + pnQUKnmPkFg(16개국 무료 AI 더빙) 홈페이지 완벽 이식
 * - 100% 브라우저 ₩0 작동 (Canvas 16:9/9:16 + WebAudio 무료 BGM + MediaRecorder MP4/WebM)
 * - 선택형 Gemini AI + 무료 16개국 번역·MP3 더빙(/api/config) + 로컬 오프라인 스마트 폴백
 * - 공인중개사법 표시·광고 5요소 및 전용면적 ㎡ 병기 자동 검증 포함
 * ============================================================================ */
(function () {
    'use strict';

    const LF_FONT = '"Pretendard", "Pretendard Variable", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
    const LF_SERIF = '"MaruBuri", "Batang", "Noto Serif KR", Georgia, serif';

    const LF_CATEGORIES = [
        { id: 'all', label: '전체 89종' },
        { id: 'featured', label: '⭐ 인기 대표 8종' },
        { id: 'issue', label: '📰 이슈·뉴스 (01~10)' },
        { id: 'oriental', label: '🖌️ 수묵·역사 (11~20)' },
        { id: 'realestate', label: '🏢 최가네 부동산 (21~30)' },
        { id: 'edu', label: '🎓 칠판·강의 (31~40)' },
        { id: 'messenger', label: '💬 메신저·실화 (41~50)' },
        { id: 'tech', label: '💻 애플·AI (51~60)' },
        { id: 'mystery', label: '🕵️ 미스터리 (61~70)' },
        { id: 'paper', label: '📖 팝업북·아트 (71~80)' },
        { id: 'docu', label: '🎬 인물·다큐 (81~89)' }
    ];

    // Identical 1-to-1 #01~#89 catalog matching AutoCut Studio WIN v27.0
    const LF_STYLE_SPECS = [
        [1, '이슈 리포트', 'issue', 'issue_report', '#0B1220', '#132038', '#16233B', '#F8FAFC', '#94A3B8', '#EF4444', '#38BDF8', 'sans', '속보 헤더 + 유리 KPI 카드 + 뉴스 티커', true],
        [2, '수묵·동양화 다큐', 'oriental', 'ink_painting', '#F5F0E4', '#EAE1CE', '#FAF7F0', '#1E1B18', '#6B6258', '#B91C1C', '#3F3A34', 'serif', '한지 질감 + 수묵 산수 + 붉은 낙관', true],
        [3, '속보 브리핑 데스크', 'issue', 'issue_report', '#090F1A', '#152238', '#111C2E', '#F8FAFC', '#9CA3AF', '#DC2626', '#F59E0B', 'sans', '긴급 브리핑 앵커 데스크 + 경고 배너', false],
        [4, '월스트리트 데이터', 'issue', 'bento_modern', '#06121A', '#0D2130', '#112838', '#F1F5F9', '#94A3B8', '#10B981', '#38BDF8', 'sans', '금융 차트 딥틸 + 에메랄드 지표', false],
        [5, '경제 지표 대시보드', 'issue', 'issue_report', '#0D1526', '#162440', '#1A2B4C', '#FFFFFF', '#A5B4FC', '#3B82F6', '#22D3EE', 'sans', '금리·물가·환율 빅넘버 대시보드', false],
        [6, '신문 스크랩 헤드라인', 'issue', 'newspaper_file', '#F4EFE6', '#E8E0D1', '#FAF7F1', '#18181B', '#52525B', '#991B1B', '#1D4ED8', 'serif', '클래식 지면 신문 제호 + 빨간 밑줄', false],
        [7, '시사 매거진 커버', 'issue', 'cinema_docu', '#111114', '#1D1D24', '#191920', '#FAF7F2', '#A1A1AA', '#E11D48', '#F59E0B', 'sans', '강렬한 레드 프레임 시사 매거진', false],
        [8, '팩트체크 리포트', 'issue', 'comparison_vs', '#0F172A', '#1E293B', '#172136', '#F8FAFC', '#94A3B8', '#22C55E', '#EF4444', 'sans', '진실 vs 오해 팩트체크 비교 카드', false],
        [9, '글로벌 투자 전략', 'issue', 'bento_modern', '#0A101F', '#14203B', '#162444', '#F8FAFC', '#94A3B8', '#EAB308', '#60A5FA', 'sans', '골드 포인트 거시경제 리포트', false],
        [10, '위클리 마켓 펄스', 'issue', 'issue_report', '#111827', '#1F2937', '#182234', '#F9FAFB', '#9CA3AF', '#06B6D4', '#A855F7', 'sans', '주간 핵심 이슈 5분 요약 리포트', false],

        [11, '조선 실록 연대기', 'oriental', 'ink_painting', '#F2E9D8', '#E5D8BF', '#FAF5EA', '#231C14', '#6E5F4E', '#991B1B', '#854D0E', 'serif', '고서적 한지 + 주홍 인장 역사 기록', false],
        [12, '청자·비취 인문 다큐', 'oriental', 'ink_painting', '#EBF2EE', '#DAE7E0', '#F6FAF7', '#162620', '#4F6B60', '#0F766E', '#B45309', 'serif', '청자 비취 여백 + 담묵 인문 에세이', false],
        [13, '서예 붓글씨 명언', 'oriental', 'ink_painting', '#F7F3EA', '#ECE4D3', '#FDFBF7', '#171412', '#6B645C', '#B91C1C', '#1C1917', 'serif', '대형 붓글씨 여백미 + 동양 철학', false],
        [14, '고지도 역사 탐험', 'oriental', 'newspaper_file', '#EFE4CC', '#DFCFAF', '#F7EEDC', '#2C2115', '#705C44', '#9A3412', '#1E40AF', 'serif', '양피지 고지도 톤 + 시대별 경로', false],
        [15, '밤하늘 별자리 철학', 'oriental', 'cinema_docu', '#080D1E', '#121C3A', '#101832', '#F1F5F9', '#94A3B8', '#FBBF24', '#818CF8', 'serif', '깊은 밤하늘 골드 성좌 인문학', false],
        [16, '고전 문학 낭독북', 'oriental', 'popup_book', '#F6EFE2', '#EAE0CC', '#FCF9F2', '#261E18', '#786A5E', '#9F1239', '#B45309', 'serif', '펼쳐진 문학 책장 챕터 낭독', false],
        [17, '박물관 도슨트 해설', 'oriental', 'cinema_docu', '#141311', '#22201C', '#1D1B18', '#F5F2EB', '#A8A29E', '#D4AF37', '#FDE68A', 'serif', '미술관 스포트라이트 도슨트 톤', false],
        [18, '사찰·명상 다큐', 'oriental', 'ink_painting', '#EFECE4', '#E2DDD0', '#F8F6F0', '#292524', '#78716C', '#7C2D12', '#4D7C0F', 'serif', '차분한 산사 수묵 힐링 롱폼', false],
        [19, '삼국지 전략 브리핑', 'oriental', 'timeline_epic', '#19110D', '#2B1D15', '#241811', '#FEF3C7', '#D6B88C', '#DC2626', '#F59E0B', 'serif', '전쟁사·세력 판도 붉은 타임라인', false],
        [20, '한국 근현대사 기록', 'oriental', 'newspaper_file', '#EAE5DA', '#DCD5C6', '#F5F1E8', '#1C1917', '#57534E', '#1E3A8A', '#B91C1C', 'serif', '아카이브 신문 기록 연도별 변천사', false],

        [21, '최가네 부동산 시그니처', 'realestate', 'realestate_pro', '#0B2545', '#07172C', '#102E56', '#FFFFFF', '#CBD5E1', '#E8C574', '#38BDF8', 'sans', '최가네 네이비·골드 VIP 브리핑 (최강 추천)', true],
        [22, '대구 상권 데이터 분석', 'realestate', 'realestate_pro', '#081C36', '#0F2B52', '#12325E', '#F8FAFC', '#94A3B8', '#10D9A0', '#E8C574', 'sans', '공실률·월세·무권리 상권 리포트', false],
        [23, '상가·사무실 A vs B 비교', 'realestate', 'comparison_vs', '#0B1D36', '#132D52', '#112848', '#FFFFFF', '#94A3B8', '#E8C574', '#38BDF8', 'sans', '두 입지·조건 좌우 비교표', false],
        [24, '임대차 법률·권리금 가이드', 'realestate', 'realestate_pro', '#F8FAFC', '#EEF2F7', '#FFFFFF', '#0B2545', '#475569', '#003891', '#C89B3C', 'sans', '화이트·코발트 법률·특약 실무 강의', false],
        [25, '현장 실매물 롱폼 투어', 'realestate', 'photo_story', '#0B192C', '#132845', '#11223B', '#FFFFFF', '#CBD5E1', '#E8C574', '#10B981', 'sans', '실제 매물 사진 중심 시네마 투어', false],
        [26, '건물주 수익률·세금 계산', 'realestate', 'bento_modern', '#0A1728', '#12243E', '#152B4A', '#F8FAFC', '#94A3B8', '#F59E0B', '#34D399', 'sans', '수익률·대출·세금 빅넘버 벤토', false],
        [27, '공실 탈출 실전 체크리스트', 'realestate', 'chalk_whiteboard', '#F5F7FA', '#E8EEF5', '#FFFFFF', '#0F172A', '#475569', '#003891', '#10B981', 'sans', '임대인·창업자 필독 체크리스트 보드', false],
        [28, '창업 입지·배후수요 분석', 'realestate', 'issue_report', '#0A192F', '#12294A', '#153057', '#F8FAFC', '#94A3B8', '#38BDF8', '#E8C574', 'sans', '역세권·유동인구·업종 추천 리포트', false],
        [29, 'VIP 투자 브리핑 덱', 'realestate', 'realestate_pro', '#111318', '#1C2029', '#171B24', '#FAF7F0', '#A1A1AA', '#D4AF37', '#FDE68A', 'sans', '빌딩 매매용 블랙·골드 VIP 덱', false],
        [30, '경매·급매 핵심 분석', 'realestate', 'issue_report', '#181014', '#2B1820', '#24141C', '#FFF1F2', '#FDA4AF', '#F43F5E', '#FBBF24', 'sans', '권리분석·시세차익 레드·골드 브리핑', false],

        [31, '칠판 판서 강의', 'edu', 'chalk_whiteboard', '#162A22', '#10211A', '#1B3329', '#F3F6F1', '#A7BDB3', '#FDE047', '#86EFAC', 'sans', '흑판 질감 + 노란 분필 밑줄 강의', true],
        [32, '화이트보드 마커 설명', 'edu', 'chalk_whiteboard', '#F9FAFB', '#EEF2F6', '#FFFFFF', '#111827', '#6B7280', '#2563EB', '#EF4444', 'sans', '화이트보드 + 파랑/빨강 보드마커', false],
        [33, '굿노트 아이패드 필기', 'edu', 'chalk_whiteboard', '#FDFBF7', '#F4EFE6', '#FFFFFF', '#1F2937', '#6B7280', '#F59E0B', '#3B82F6', 'sans', '모눈종이 노트 + 형광펜 스터디', false],
        [34, '포스트잇 아이디어 보드', 'edu', 'popup_book', '#F8F5EE', '#EDE8DC', '#FFFBEB', '#1C1917', '#57534E', '#EAB308', '#EC4899', 'sans', '포스트잇 카드 정리 브레인스토밍', false],
        [35, '교과서 형광펜 정리', 'edu', 'chalk_whiteboard', '#FFFDF8', '#F5F0E3', '#FFFFFF', '#1E293B', '#64748B', '#FACC15', '#0284C7', 'sans', '핵심 키워드 형광펜 강조 강의', false],
        [36, '마인드맵 개념 구조도', 'edu', 'timeline_epic', '#0F172A', '#1E293B', '#17233B', '#F8FAFC', '#94A3B8', '#38BDF8', '#A78BFA', 'sans', '단계별 연결 노드 개념 구조화', false],
        [37, '플래시카드 핵심 암기', 'edu', 'bento_modern', '#EEF2FF', '#E0E7FF', '#FFFFFF', '#1E1B4B', '#4F46E5', '#4338CA', '#EC4899', 'sans', '질문→정답 집중 암기 카드', false],
        [38, '건축 블루프린트 설계도', 'edu', 'chalk_whiteboard', '#0A2463', '#071B4B', '#0E2E7A', '#FFFFFF', '#BFDBFE', '#38BDF8', '#FDE047', 'sans', '청사진 격자 그리드 설계 설명', false],
        [39, '아카데믹 논문·세미나', 'edu', 'bento_modern', '#F8FAFC', '#EFF3F8', '#FFFFFF', '#0F172A', '#475569', '#1E3A8A', '#0F766E', 'serif', '대학 강연풍 깔끔한 학술 슬라이드', false],
        [40, 'TED 키노트 미니멀', 'edu', 'cinema_docu', '#0B0B0D', '#17171C', '#131318', '#FFFFFF', '#A1A1AA', '#E62B1E', '#FFFFFF', 'sans', '블랙 배경 + 대형 키워드 레드 강연', false],

        [41, '카카오톡 상담 실화', 'messenger', 'messenger_chat', '#BACEE0', '#A6BFD6', '#FFFFFF', '#191919', '#55606E', '#FEE500', '#3C1E1E', 'sans', '카톡 하늘색 배경 + 노랑 말풍선', false],
        [42, '아이메시지 다크 채팅', 'messenger', 'messenger_chat', '#0B0C10', '#14161F', '#1F2330', '#F8FAFC', '#94A3B8', '#0A84FF', '#30D158', 'sans', '다크모드 블루 말풍선 심야 대화', false],
        [43, '커뮤니티 베스트 썰', 'messenger', 'newspaper_file', '#F9FAFB', '#F1F5F9', '#FFFFFF', '#111827', '#6B7280', '#EA580C', '#2563EB', 'sans', '게시글 제목 + 댓글 반응 스토리', false],
        [44, '메신저 대화 (실화·Q&A)', 'messenger', 'messenger_chat', '#AFC5DC', '#9CB6D1', '#FFFFFF', '#18181B', '#475569', '#FEE500', '#2563EB', 'sans', '스마트폰 대화방 + 좌우 말풍선 (인기 44번)', true],
        [45, '사연 라디오 야간편지', 'messenger', 'popup_book', '#1E162B', '#2D2140', '#271C38', '#FAF5FF', '#C4B5FD', '#F472B6', '#FBBF24', 'serif', '감성 라디오 사연 엽서 조명', false],
        [46, '문자 증거 재구성', 'messenger', 'messenger_chat', '#111827', '#1F2937', '#273244', '#F9FAFB', '#9CA3AF', '#EF4444', '#10B981', 'sans', '문자 타임스탬프 증거 화면', false],
        [47, '1:1 인터뷰 Q&A 스플릿', 'messenger', 'comparison_vs', '#10141F', '#1A2233', '#161D2E', '#F8FAFC', '#94A3B8', '#38BDF8', '#F59E0B', 'sans', '질문자(Q) vs 전문가(A) 분할 대담', false],
        [48, '고객 리얼 후기 스토리', 'messenger', 'messenger_chat', '#F0FDF4', '#DCFCE7', '#FFFFFF', '#14532D', '#4D7C0F', '#16A34A', '#F59E0B', 'sans', '고객 후기·별점 리뷰 대화형 카드', false],
        [49, '이메일 폭로·비하인드', 'messenger', 'newspaper_file', '#F8FAFC', '#E2E8F0', '#FFFFFF', '#0F172A', '#64748B', '#DC2626', '#2563EB', 'sans', '받은편지함 UI 본문 하이라이트', false],
        [50, '구독자 댓글 반응 모음', 'messenger', 'messenger_chat', '#0F0F12', '#1A1A22', '#1E1E28', '#F4F4F5', '#A1A1AA', '#FF0033', '#38BDF8', 'sans', '유튜브 댓글창 시청자 의견 정리', false],

        [51, '애플 키노트 벤토', 'tech', 'bento_modern', '#F5F5F7', '#E8E8ED', '#FFFFFF', '#1D1D1F', '#6E6E73', '#0071E3', '#1D1D1F', 'sans', '애플 발표회 스타일 순백 벤토 그리드', true],
        [52, '토스 클린 화이트', 'tech', 'bento_modern', '#FFFFFF', '#F2F4F6', '#F9FAFB', '#191F28', '#6B7684', '#3182F6', '#00C471', 'sans', '초간결 금융·생활 설명 슬라이드', false],
        [53, '다크 SaaS 프로 대시보드', 'tech', 'bento_modern', '#090D16', '#111827', '#131C2E', '#F8FAFC', '#94A3B8', '#6366F1', '#22D3EE', 'sans', '실리콘밸리 다크 글래스 지표 소개', false],
        [54, '개발자 터미널 코드', 'tech', 'chalk_whiteboard', '#0D1117', '#161B22', '#161B22', '#E6EDF3', '#8B949E', '#3FB950', '#58A6FF', 'sans', '다크 터미널 + 에메랄드 테크 강의', false],
        [55, 'AI 네온 퓨처 브리핑', 'tech', 'issue_report', '#070714', '#12102B', '#141230', '#F8FAFC', '#A5B4FC', '#A855F7', '#06B6D4', 'sans', 'AI 신기술·툴 비교 퓨처리스틱 룩', false],
        [56, '노션 워크스페이스 문서', 'tech', 'chalk_whiteboard', '#FFFFFF', '#F7F6F3', '#FBFBFA', '#37352F', '#787774', '#2383E2', '#EB5757', 'sans', '노션 콜아웃·토글 리스트 정리', false],
        [57, '스타트업 IR 피치덱', 'tech', 'bento_modern', '#0C1222', '#172038', '#151E34', '#FFFFFF', '#94A3B8', '#F97316', '#38BDF8', 'sans', '문제→해결→시장규모 IR 슬라이드', false],
        [58, '제품·서비스 스펙 비교표', 'tech', 'comparison_vs', '#F8FAFC', '#EEF2F7', '#FFFFFF', '#0F172A', '#64748B', '#2563EB', '#10B981', 'sans', '기기·AI 툴·요금제 장단점 비교', false],
        [59, '자동화 파이프라인 도식', 'tech', 'timeline_epic', '#0B1120', '#131C33', '#15203B', '#F8FAFC', '#94A3B8', '#10B981', '#38BDF8', 'sans', 'Step 1→2→3→4 자동화 흐름도', false],
        [60, '클라우드 아키텍처 리포트', 'tech', 'bento_modern', '#0B1324', '#162442', '#13203A', '#F1F5F9', '#94A3B8', '#38BDF8', '#818CF8', 'sans', '모던 블루 테크 트렌드 분석', false],

        [61, '기밀 수사 파일 (TOP SECRET)', 'mystery', 'newspaper_file', '#1C1917', '#292524', '#2E2622', '#F5EFE4', '#C7B9A5', '#EF4444', '#F59E0B', 'serif', '크래프트 기밀 폴더 + 붉은 도장', false],
        [62, '탐정 코르크 증거 보드', 'mystery', 'newspaper_file', '#2B2118', '#3D2F22', '#443526', '#FAF5EB', '#D6C4AE', '#EF4444', '#FACC15', 'sans', '코르크 보드 핀 고정 사건 추적', false],
        [63, '흑백 느와르 사건 추적', 'mystery', 'cinema_docu', '#09090B', '#18181B', '#141418', '#FAFAFA', '#A1A1AA', '#EF4444', '#E4E4E7', 'serif', '고대비 흑백 느와르 + 붉은 단서', false],
        [64, '옛 신문 미제사건 스크랩', 'mystery', 'newspaper_file', '#E8E0CE', '#D8CEB8', '#F2ECDE', '#1C1917', '#57534E', '#7F1D1D', '#374151', 'serif', '빛바랜 신문 절취 사건 연표', false],
        [65, 'VHS 레트로 아카이브', 'mystery', 'cinema_docu', '#0B0C14', '#161829', '#131524', '#E2E8F0', '#94A3B8', '#EC4899', '#22D3EE', 'sans', '90년대 캠코더 REC 레트로 사건', false],
        [66, '붉은 경고 리스크 브리핑', 'mystery', 'issue_report', '#14080A', '#260E13', '#220D11', '#FFF1F2', '#FDA4AF', '#EF4444', '#FBBF24', 'sans', '사기 주의·경제 위기 경고 브리핑', false],
        [67, '심리 프로파일링 리포트', 'mystery', 'bento_modern', '#11131C', '#1B1E2E', '#191C2B', '#F1F5F9', '#94A3B8', '#A78BFA', '#F472B6', 'sans', '인간 심리·행동경제학 분석 카드', false],
        [68, '법정 증거 기록부', 'mystery', 'newspaper_file', '#F4F3EE', '#E6E4DC', '#FAF9F5', '#18181B', '#52525B', '#1E3A8A', '#991B1B', 'serif', '사건번호·판결요지 법정 실화', false],
        [69, '미스터리 경로 추적', 'mystery', 'timeline_epic', '#0C1118', '#161F2C', '#131B26', '#F1F5F9', '#94A3B8', '#F59E0B', '#EF4444', 'sans', '시간·장소별 행적 추적 타임라인', false],
        [70, '심야 라디오 도시괴담', 'mystery', 'cinema_docu', '#08090F', '#121524', '#10121E', '#E2E8F0', '#94A3B8', '#60A5FA', '#C084FC', 'serif', '서늘한 새벽 블루 미스터리', false],

        [71, '웜 페이퍼 에세이', 'paper', 'popup_book', '#F7F4EC', '#ECE6D8', '#FFFDF9', '#1C1917', '#78716C', '#C89B3C', '#EA580C', 'serif', '따뜻한 미색 종이 자기계발 에세이', false],
        [72, '수채화 일러스트 스토리', 'paper', 'popup_book', '#F2F7FA', '#E3EEF5', '#FFFFFF', '#1E293B', '#64748B', '#0EA5E9', '#F472B6', 'serif', '파스텔 하늘·핑크 수채화 힐링', false],
        [73, '빈티지 엽서 여행기', 'paper', 'popup_book', '#F5EDE0', '#E8DBC7', '#FDF9F2', '#292018', '#786552', '#0D9488', '#D97706', 'serif', '우표·소인 감성 여행 에세이', false],
        [74, '동화책 챕터북', 'paper', 'popup_book', '#FDF6E9', '#F3E5CA', '#FFFDF7', '#2E2218', '#7A6552', '#D97706', '#16A34A', 'serif', '쉬운 입문자용 동화책 펼침 레이아웃', false],
        [75, '폴라로이드 스크랩북', 'paper', 'photo_story', '#F4EFE6', '#E6DFD2', '#FFFFFF', '#1F2937', '#6B7280', '#E11D48', '#2563EB', 'sans', '폴라로이드 프레임 감성 캡션', false],
        [76, '팝업북 / 3D 페이퍼 아트', 'paper', 'popup_book', '#F6EFE2', '#E8DCC6', '#FFFDF7', '#231B14', '#6F6051', '#D97706', '#0D9488', 'serif', '입체 책 펼침 + 종이 그림자 (인기 76번)', true],
        [77, '오리가미 기하학 아트', 'paper', 'popup_book', '#EEF4F8', '#DCE8F0', '#FFFFFF', '#0F172A', '#64748B', '#2563EB', '#F59E0B', 'sans', '종이접기 다각형 입체 인포그래픽', false],
        [78, '크래프트지 핸드메이드', 'paper', 'popup_book', '#DFCEB4', '#CFB997', '#F7F1E5', '#291E14', '#6B5744', '#9A3412', '#15803D', 'serif', '자연 크래프트지 로컬 브랜드 스토리', false],
        [79, '코닥 필름 감성 브이로그', 'paper', 'photo_story', '#1A1714', '#2B2520', '#221E1A', '#FBF7F0', '#B5A99A', '#F59E0B', '#FB7185', 'sans', '따뜻한 필름 색감 감성 일상 기록', false],
        [80, '북리뷰 서재 카드', 'paper', 'popup_book', '#F4F0E8', '#E6DFD1', '#FFFFFF', '#1C1917', '#6B6258', '#1E3A8A', '#B45309', 'serif', '책 인용구 + 핵심 요약 독서 리뷰', false],

        [81, '월드 히스토리 연대기', 'docu', 'timeline_epic', '#12100E', '#211D18', '#1C1814', '#FAF5EB', '#B8A992', '#D97706', '#DC2626', 'serif', '세계사 대전환 연표 다큐', false],
        [82, '전쟁사·전략 다큐멘터리', 'docu', 'timeline_epic', '#121417', '#1F2329', '#1A1E24', '#F1F5F9', '#94A3B8', '#DC2626', '#D4AF37', 'sans', '역사적 결전 전략 브리핑 타임라인', false],
        [83, '위인 전기 타임라인', 'docu', 'timeline_epic', '#141720', '#1E2433', '#1A202E', '#F8FAFC', '#A1A9B8', '#E8C574', '#60A5FA', 'serif', '탄생→전환점→업적 연대기 인물 다큐', false],
        [84, '기업 흥망성쇠 다큐', 'docu', 'issue_report', '#0B111E', '#151F36', '#131C30', '#F8FAFC', '#94A3B8', '#F59E0B', '#EF4444', 'sans', '글로벌 기업 창업·전성기 비즈니스 다큐', false],
        [85, '명품 브랜드 탄생 스토리', 'docu', 'cinema_docu', '#0E0D0C', '#1C1A17', '#161412', '#FAF6EE', '#A89F91', '#D4AF37', '#F5F0E6', 'serif', '럭셔리 블랙·골드 헤리티지 다큐', false],
        [86, '천재들의 습관·루틴 분석', 'docu', 'bento_modern', '#111827', '#1E293B', '#182235', '#F8FAFC', '#94A3B8', '#38BDF8', '#FBBF24', 'sans', '성공한 인물들의 하루 루틴 데이터화', false],
        [87, '배우·인물 인생 다큐', 'docu', 'cinema_docu', '#0B0B0E', '#17171D', '#14141A', '#F7F3EA', '#A1A1AA', '#E8C574', '#EF4444', 'serif', '35mm 필름 프레임 인물 일대기 (인기 87번)', true],
        [88, '스포츠 레전드 다큐', 'docu', 'issue_report', '#090E1A', '#141E36', '#121B30', '#FFFFFF', '#94A3B8', '#F97316', '#38BDF8', 'sans', '극적인 명경기 기록 레전드 스토리', false],
        [89, '시네마 엔딩 에필로그', 'docu', 'cinema_docu', '#090A0F', '#151826', '#111420', '#F8FAFC', '#94A3B8', '#E8C574', '#A78BFA', 'serif', '영화 엔딩 크레딧 여운 에필로그 다큐', false]
    ];

    const LF_STYLES = LF_STYLE_SPECS.map(s => ({
        num: s[0], id: `lf_${String(s[0]).padStart(2, '0')}`, name: s[1], category: s[2], archetype: s[3],
        bg: s[4], bg2: s[5], surface: s[6], text: s[7], muted: s[8], accent: s[9], accent2: s[10],
        font: s[11], desc: s[12], featured: Boolean(s[13])
    }));

    const LF_LAYOUTS = [
        { id: 'title_hero', label: '🎬 챕터 타이틀 / 훅 히어로' },
        { id: 'key_points', label: '📌 핵심 포인트 3단 카드' },
        { id: 'stat_kpi', label: '📊 빅넘버 핵심 수치 / 통계' },
        { id: 'comparison', label: '⚖️ 좌우 A vs B 비교표' },
        { id: 'timeline', label: '🕰️ 연대기 / 단계별 타임라인' },
        { id: 'messenger', label: '💬 메신저 대화 버블' },
        { id: 'quote', label: '✨ 임팩트 인용 / 결론 카드' },
        { id: 'photo_showcase', label: '🖼️ 실사진 강조 프레임' }
    ];

    const LF_DUB_LANGUAGES = [
        { code: 'ko', flag: '🇰🇷', name: '한국어 (원본)', native: '한국어', bcp47: 'ko-KR' },
        { code: 'en', flag: '🇺🇸', name: '영어', native: 'English', bcp47: 'en-US' },
        { code: 'ja', flag: '🇯🇵', name: '일본어', native: '日本語', bcp47: 'ja-JP' },
        { code: 'zh-CN', flag: '🇨🇳', name: '중국어(간체)', native: '中文', bcp47: 'zh-CN' },
        { code: 'es', flag: '🇪🇸', name: '스페인어', native: 'Español', bcp47: 'es-ES' },
        { code: 'pt', flag: '🇧🇷', name: '포르투갈어', native: 'Português', bcp47: 'pt-BR' },
        { code: 'hi', flag: '🇮🇳', name: '힌디어', native: 'हिन्दी', bcp47: 'hi-IN' },
        { code: 'fr', flag: '🇫🇷', name: '프랑스어', native: 'Français', bcp47: 'fr-FR' },
        { code: 'de', flag: '🇩🇪', name: '독일어', native: 'Deutsch', bcp47: 'de-DE' },
        { code: 'vi', flag: '🇻🇳', name: '베트남어', native: 'Tiếng Việt', bcp47: 'vi-VN' },
        { code: 'th', flag: '🇹🇭', name: '태국어', native: 'ไทย', bcp47: 'th-TH' },
        { code: 'id', flag: '🇮🇩', name: '인도네시아어', native: 'Bahasa Indonesia', bcp47: 'id-ID' },
        { code: 'ru', flag: '🇷🇺', name: '러시아어', native: 'Русский', bcp47: 'ru-RU' },
        { code: 'ar', flag: '🇸🇦', name: '아랍어', native: 'العربية', bcp47: 'ar-SA' },
        { code: 'it', flag: '🇮🇹', name: '이탈리아어', native: 'Italiano', bcp47: 'it-IT' },
        { code: 'tr', flag: '🇹🇷', name: '튀르키예어', native: 'Türkçe', bcp47: 'tr-TR' }
    ];

    const LF_BGM_PRESETS = [
        { id: 'corp_clean', label: '🏢 프리미엄 브리핑 앰비언트 (추천)', freq: [220, 277.18, 329.63, 440] },
        { id: 'docu_piano', label: '🎹 다큐멘터리 감성 피아노', freq: [196, 246.94, 293.66, 392] },
        { id: 'lofi_chill', label: '☕ 차분한 로파이 라운지', freq: [174.61, 220, 261.63, 349.23] },
        { id: 'none', label: '🔇 배경음악 없음', freq: [] }
    ];

    const STATE = {
        mounted: false,
        allPosts: [],
        styleNum: 21,
        activeCategory: 'all',
        searchQuery: '',
        aspect: '16x9', // '16x9' | '9x16'
        quality: 'hd', // 'hd' (1280x720) | 'fhd' (1920x1080)
        topic: '대구 수성구·중구 무권리 상가 창업 실전 가이드',
        numChapters: 5,
        targetMinutes: 3,
        selectedPropId: '',
        plan: null,
        originalKoreanPlan: null,
        activeCutIdx: 0,
        audit: null,
        dubLang: 'ko',
        appliedDubLang: 'ko',
        dubAudioLang: 'ko',
        dubTranslateScreen: true,
        dubAudioBlob: null,
        dubAudioBuffer: null,
        dubAudioUrl: '',
        dubAudioDur: 0,
        bgmPreset: 'corp_clean',
        bgmVol: 0.14,
        photoCache: {}, // url -> HTMLImageElement
        playing: false,
        recording: false,
        rafId: null,
        playAudioCtx: null,
        playStartTs: 0,
        busy: false
    };

    function lfEsc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    function lfToast(msg) {
        if (typeof window.showToast === 'function') window.showToast(msg);
        else alert(msg);
    }

    function getStyle(num) {
        const n = Math.max(1, Math.min(89, parseInt(String(num || '21').replace(/[^0-9]/g, ''), 10) || 21));
        return LF_STYLES[n - 1] || LF_STYLES[20];
    }

    function hexToRgb(hex) {
        const h = String(hex || '#0B2545').replace('#', '');
        const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
        const n = parseInt(full, 16) || 0;
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }

    function rgba(hex, a) {
        const [r, g, b] = hexToRgb(hex);
        return `rgba(${r},${g},${b},${a})`;
    }

    function isDarkHex(hex) {
        const [r, g, b] = hexToRgb(hex);
        return (r * 0.299 + g * 0.587 + b * 0.114) < 145;
    }

    async function ensurePostsLoaded() {
        if (STATE.allPosts.length > 0) return STATE.allPosts;
        try {
            if (typeof window.ensureBrokerSuitePostsLoaded === 'function') {
                const list = await window.ensureBrokerSuitePostsLoaded(false);
                if (Array.isArray(list) && list.length) { STATE.allPosts = list; return list; }
            }
            if (typeof window.getPosts === 'function') {
                const raw = await window.getPosts();
                STATE.allPosts = (Array.isArray(raw) ? raw : []).map(p => ({
                    post: p,
                    id: String(p.id),
                    propNo: (typeof window.getPropertyDisplayNumber === 'function' ? window.getPropertyDisplayNumber(p) : '') || (String(p.title || '').match(/매물번호\s*[:：]?\s*(\d+)/) || [])[1] || String(p.id || '').slice(-4),
                    title: String(p.title || ''),
                    address: String(p.address || ''),
                    rent: Number(p.rent) || 0,
                    deposit: Number(p.deposit) || 0
                }));
            }
        } catch (_) { STATE.allPosts = []; }
        return STATE.allPosts;
    }

    function computeChoiStats() {
        const list = STATE.allPosts || [];
        const total = list.length;
        const guCounts = {};
        let noPremium = 0;
        const rents = [];
        list.forEach(m => {
            const p = m.post || m;
            const txt = `${m.address || ''} ${m.title || ''} ${String(p.content || '').slice(0, 600)}`;
            const guM = txt.match(/(수성구|중구|달서구|동구|북구|서구|남구|달성군)/);
            if (guM) guCounts[guM[1]] = (guCounts[guM[1]] || 0) + 1;
            if (/무권리|권리금\s*없|권리금\s*0|시설비\s*없/.test(txt)) noPremium++;
            const rm = txt.match(/월세\s*[:：]?\s*(\d{2,4})\s*만/);
            if (rm) rents.push(parseInt(rm[1], 10));
        });
        rents.sort((a, b) => a - b);
        const medianRent = rents.length ? rents[Math.floor(rents.length / 2)] : 150;
        const noPremPct = total ? Math.round((noPremium / total) * 100) : 65;
        const topGus = Object.entries(guCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, c]) => `${g} ${c}건`).join(', ') || '수성구·중구·달서구 중심';
        return { total: total || 300, medianRent, noPremPct, topGus };
    }

    function extractListingPhotos(meta) {
        const post = meta && meta.post ? meta.post : meta;
        if (!post) return [];
        const content = String(post.content || '');
        const md = [...content.matchAll(/!\[.*?\]\((https?:\/\/[^\s)]+)\)/g)].map(m => m[1]);
        const html = [...content.matchAll(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/gi)].map(m => m[1]);
        const arr = Array.isArray(post.images) ? post.images.filter(u => /^https?:\/\//i.test(String(u))) : [];
        const th = (post.thumbnail && /^https?:\/\//i.test(String(post.thumbnail))) ? [String(post.thumbnail)] : [];
        return [...new Set([...md, ...html, ...arr, ...th])].slice(0, 6);
    }

    async function loadCorsPhoto(url) {
        if (!url) return null;
        if (STATE.photoCache[url]) return STATE.photoCache[url];
        const candidates = url.startsWith('data:') || url.startsWith('blob:')
            ? [url]
            : [url, `/api/briefing?action=img_proxy&url=${encodeURIComponent(url)}`];
        for (const cand of candidates) {
            const img = await new Promise(resolve => {
                const im = new Image();
                if (!cand.startsWith('data:') && !cand.startsWith('blob:')) im.crossOrigin = 'anonymous';
                const t = setTimeout(() => resolve(null), 8000);
                im.onload = () => { clearTimeout(t); resolve(im.naturalWidth > 0 ? im : null); };
                im.onerror = () => { clearTimeout(t); resolve(null); };
                im.src = cand;
            });
            if (img) { STATE.photoCache[url] = img; return img; }
        }
        return null;
    }

    // -------------------------------------------------------------------------
    // Local ₩0 Smart Architect (Always works with 0 API keys!)
    // -------------------------------------------------------------------------
    function buildLocalLongformPlan(topic, numChapters, styleObj, selectedMeta) {
        const stats = computeChoiStats();
        const cleanTopic = String(topic || '').trim() || '대구 상가·사무실 창업 실전 가이드';
        const isRe = /(상가|매물|부동산|임대|권리금|대구|수성|빌딩|사무실|건물|창업|공실|월세|매매)/.test(cleanTopic) || styleObj.category === 'realestate' || Boolean(selectedMeta);
        const photos = selectedMeta ? extractListingPhotos(selectedMeta) : [];
        const propNo = selectedMeta ? selectedMeta.propNo : '';

        const chapterDefs = isRe ? [
            '1장 · 현장 충격 실태',
            '2장 · 대구 실매물 데이터',
            '3장 · 계약 전 필수 점검',
            '4장 · 성공 vs 실패 비교',
            '5장 · 실전 행동 & 공식 고지'
        ] : [
            '1장 · 왜 지금 주목해야 하나',
            '2장 · 숫자로 보는 핵심 현황',
            '3장 · 반드시 알아야 할 3원칙',
            '4장 · 성공 vs 실패 결정적 차이',
            '5장 · 오늘 바로 적용하는 결론'
        ];
        const chapters = chapterDefs.slice(0, Math.max(3, Math.min(6, numChapters || 5)));

        const cuts = [
            {
                id: 'cut_1', chapter_idx: 0, chapter_title: chapters[0], layout: 'title_hero',
                badge: propNo ? `CHOI REAL ESTATE · NO.${propNo}` : 'OPENING HOOK',
                headline: cleanTopic.slice(0, 22),
                subline: isRe ? `실매물 ${stats.total}건 현장 데이터로 핵심만 짚어드립니다` : '한 번에 정리하는 롱폼 완벽 브리핑',
                items: isRe
                    ? [`공개 실매물 ${stats.total}건 분석`, `무권리 실매물 비중 ${stats.noPremPct}%`, '표시·광고법 무결점 실무 가이드']
                    : ['핵심 배경 30초 요약', '실전 데이터 기반 검증', '바로 쓰는 실행 체크리스트'],
                narration: isRe
                    ? `안녕하세요, 최가네부동산입니다. 오늘 주제는 ${cleanTopic}입니다. 현장에서 직접 확인한 ${stats.total}건의 실제 매물 데이터를 바탕으로 핵심만 정확히 짚어드리겠습니다.`
                    : `안녕하세요. 오늘은 많은 분들이 궁금해하시는 ${cleanTopic}에 대해 핵심 데이터와 실전 전략까지 한 번에 정리해 드리겠습니다.`,
                duration: 7.5, photo_url: photos[0] || ''
            },
            {
                id: 'cut_2', chapter_idx: 1 % chapters.length, chapter_title: chapters[1 % chapters.length],
                layout: styleObj.archetype === 'messenger_chat' ? 'messenger' : 'stat_kpi',
                badge: 'DATA INSIGHT',
                headline: isRe ? `월세 중앙값 약 ${stats.medianRent}만원` : '핵심 수치로 보는 진짜 흐름',
                subline: isRe ? `대구 공개 실매물 ${stats.total}건 · 무권리 ${stats.noPremPct}%` : '겉모습보다 숫자가 먼저 답을 알려줍니다',
                items: isRe
                    ? [`주요 분포: ${stats.topGus}`, `무권리 비중 ${stats.noPremPct}%`, '전용 33㎡(약 10평)~165㎡(약 50평) 집중']
                    : ['상위 20%가 선택하는 핵심 기준', '비용 대비 효율 최대 3배 차이', '초반 1개월 세팅이 1년을 결정'],
                narration: isRe
                    ? `실제 대구권 공개 매물 ${stats.total}건을 집계해 보면 월세 중앙값은 약 ${stats.medianRent}만원 수준이며, 무권리 비중이 ${stats.noPremPct}퍼센트에 달합니다. 전용 33제곱미터에서 165제곱미터 구간이 가장 활발합니다.`
                    : `실제 데이터를 살펴보면 성과 차이는 운이 아니라 구조에서 나옵니다. 핵심 지표를 먼저 이해하면 불필요한 시행착오를 크게 줄일 수 있습니다.`,
                duration: 8.0, photo_url: photos[1] || ''
            },
            {
                id: 'cut_3', chapter_idx: 2 % chapters.length, chapter_title: chapters[2 % chapters.length],
                layout: 'key_points',
                badge: 'KEY POINTS',
                headline: isRe ? '계약 전 반드시 확인할 3가지' : '반드시 기억해야 할 3가지 원칙',
                subline: isRe ? '건축물대장 · 관리비 · 권리관계' : '실패를 막는 가장 확실한 기준',
                items: isRe
                    ? ['1) 건축물대장 용도(1·2종 근생) 및 위반건축물 여부', '2) 전용면적(㎡·평) 및 방향 기준점(주출입구) 확인', '3) 권리금 회수기회·원상복구 범위 특약 명시']
                    : ['1) 목표와 타깃 기준을 한 줄로 명확히 정의', '2) 검증된 포맷과 루틴을 반복 적용', '3) 발행 전 자가검수로 치명적 실수 차단'],
                narration: isRe
                    ? `첫째 건축물대장 용도와 위반건축물 여부를 꼭 확인하세요. 둘째 전용면적 제곱미터 표기와 주출입구 기준 방향을 체크해야 합니다. 셋째 권리금과 원상복구 특약을 계약서에 분명히 남겨야 안전합니다.`
                    : `첫째 명확한 기준을 세우고, 둘째 검증된 구조를 반복하며, 셋째 실행 전 핵심 체크리스트로 빈틈을 막는 것이 가장 확실한 지름길입니다.`,
                duration: 8.5, photo_url: photos[2] || ''
            },
            {
                id: 'cut_4', chapter_idx: 3 % chapters.length, chapter_title: chapters[3 % chapters.length],
                layout: 'comparison',
                badge: 'COMPARE A vs B',
                headline: isRe ? '준비된 계약 vs 성급한 계약' : '성공하는 방식 vs 실패하는 방식',
                subline: '단 하나의 체크 차이가 결과를 완전히 바꿉니다',
                items: isRe
                    ? ['✅ A 준비된 계약: 대장·실거래·특약 사전 검증', '✅ A 무권리·적정 월세로 고정비 방어', '❌ B 성급한 계약: 말만 믿고 계약금 선입금', '❌ B 업종 인허가·정화조 용량 미확인']
                    : ['✅ A 시스템 구축: 데이터 기반 의사결정', '✅ A 단계별 검수 후 일관된 품질 유지', '❌ B 감에 의존: 기준 없는 즉흥적 선택', '❌ B 사후 대응으로 시간·비용 낭비'],
                narration: isRe
                    ? `준비된 계약과 성급한 계약의 차이는 분명합니다. 서류와 인허가, 고정비 구조를 먼저 확인한 매장은 오래 살아남지만, 말만 믿고 서두르면 입점 단계에서 큰 손실을 겪게 됩니다.`
                    : `성공하는 쪽은 감이 아니라 시스템으로 움직입니다. 사전에 기준을 점검하고 실행하면 비용과 시간을 모두 아낄 수 있습니다.`,
                duration: 8.0, photo_url: photos[3] || ''
            },
            {
                id: 'cut_5', chapter_idx: chapters.length - 1, chapter_title: chapters[chapters.length - 1],
                layout: photos.length ? 'photo_showcase' : 'timeline',
                badge: propNo ? `실매물 #${propNo} 현장 포인트` : 'STEP BY STEP',
                headline: selectedMeta ? String(selectedMeta.title || '').slice(0, 22) : (isRe ? '현장 임장 → 계약 3단계' : '오늘 바로 실천할 3단계'),
                subline: selectedMeta ? `${selectedMeta.address || '대구 실매물'}` : '순서대로만 따라오면 안전하게 끝납니다',
                items: isRe
                    ? ['STEP 1 · 조건·예산·희망 상권 1:1 진단', 'STEP 2 · 실매물 비교 임장 + 대장·등기 검증', 'STEP 3 · 안전 특약 계약 및 사후 관리']
                    : ['STEP 1 · 주제와 타깃 스타일 결정', 'STEP 2 · 핵심 포인트 컷시트 작성', 'STEP 3 · 자가검수 후 영상 발행·확산'],
                narration: isRe
                    ? `실전에서는 예산과 업종에 맞는 상권을 먼저 추리고, 현장 임장과 서류 검증을 거친 뒤 안전한 특약으로 마무리하는 3단계만 지키면 됩니다.`
                    : `지금 바로 1단계 목표 설정, 2단계 구조화, 3단계 점검과 실행까지 차근차근 적용해 보시기 바랍니다.`,
                duration: 7.5, photo_url: photos[0] || ''
            },
            {
                id: 'cut_6', chapter_idx: chapters.length - 1, chapter_title: chapters[chapters.length - 1],
                layout: 'quote',
                badge: isRe ? '표시·광고법 준수 공식 안내' : 'CLOSING CTA',
                headline: isRe ? '최가네부동산공인중개사사무소' : '구독·좋아요로 다음 편도 받아보세요',
                subline: isRe ? '대표 최이명 · 등록번호 제27260-2024-00085호' : '궁금한 주제는 댓글로 남겨주세요',
                items: isRe
                    ? ['소재지: 대구광역시 수성구 수성동1가 72-3', '상담전화: 010-3548-4000 · 053-746-7114', '홈페이지: choi114.com (전용면적 ㎡ 실매물 공개)']
                    : ['오늘 정리한 핵심 포인트 저장하기', '다국어 더빙으로 글로벌 채널 확장', '다음 영상에서 더 깊이 다뤄드리겠습니다'],
                narration: isRe
                    ? `대구 상가·사무실·빌딩 매물 상담은 최가네부동산공인중개사사무소, 대표 최이명, 010-3548-4000으로 편하게 문의해 주세요. 감사합니다.`
                    : `오늘 내용이 도움이 되셨다면 구독과 좋아요 부탁드립니다. 다음 영상에서 더 알찬 정보로 돌아오겠습니다. 감사합니다.`,
                duration: 7.0, photo_url: ''
            }
        ];

        return {
            title: `${cleanTopic} — ${chapters.length}챕터 완벽 총정리`,
            topic: cleanTopic,
            chapters,
            cuts,
            engine: 'local_architect',
            isRealEstate: isRe
        };
    }

    // -------------------------------------------------------------------------
    // 6-Rule Pre-Render Self-Check + 1-Click Auto-Fix
    // -------------------------------------------------------------------------
    function runSelfCheck(autoFix) {
        if (!STATE.plan || !Array.isArray(STATE.plan.cuts)) return null;
        const cuts = STATE.plan.cuts;
        const fixes = [];

        // 1. Headline overflow (<= 26 chars for CJK/Korean, <= 64 chars for Latin/mixed dubbed scripts)
        const maxHeadLen = (s) => {
            const clean = String(s || '');
            const cjk = (clean.match(/[가-힣ぁ-ゔァ-ヴー一-龥]/g) || []).length;
            return (clean.length > 0 && (cjk / clean.length) >= 0.4) ? 26 : 64;
        };
        const longHeads = cuts.filter(c => {
            const clean = String(c.headline || '').replace(/\n/g, '');
            return clean.length > maxHeadLen(clean);
        });
        if (autoFix && longHeads.length) {
            longHeads.forEach(c => {
                const clean = String(c.headline || '').replace(/\n/g, '');
                const lim = maxHeadLen(clean) - 3;
                c.headline = clean.slice(0, lim) + '…';
            });
            fixes.push(`긴 헤드라인 ${longHeads.length}건 축약`);
        }

        // 2. Consecutive duplicate layouts
        let dupLayouts = 0;
        const cycle = ['title_hero', 'stat_kpi', 'key_points', 'comparison', 'timeline', 'quote'];
        for (let i = 1; i < cuts.length; i++) {
            if (cuts[i].layout === cuts[i - 1].layout) {
                dupLayouts++;
                if (autoFix) {
                    const alt = cycle.find(l => l !== cuts[i - 1].layout && (!cuts[i + 1] || l !== cuts[i + 1].layout)) || 'key_points';
                    cuts[i].layout = alt;
                }
            }
        }
        if (autoFix && dupLayouts) fixes.push(`연속 동일 레이아웃 ${dupLayouts}건 다양화`);

        // 3. Cut duration pacing (2.0 ~ 18.0s)
        const badDur = cuts.filter(c => Number(c.duration) < 2 || Number(c.duration) > 18);
        if (autoFix && badDur.length) {
            badDur.forEach(c => { c.duration = Math.max(3.5, Math.min(12.0, Number(c.duration) || 7.0)); });
            fixes.push(`컷 호흡 길이 ${badDur.length}건 보정`);
        }

        // 4. Narration completeness
        const noNarr = cuts.filter(c => !String(c.narration || '').trim());
        if (autoFix && noNarr.length) {
            noNarr.forEach(c => { c.narration = `${c.headline || '핵심 내용'}. ${c.subline || ''}`.trim(); });
            fixes.push(`누락 내레이션 ${noNarr.length}건 자동 채움`);
        }

        // 5. Hook & CTA
        const hasHook = cuts.length >= 2 && Boolean(String(cuts[0].headline || '').trim());
        const hasCta = cuts.length >= 2 && /(문의|구독|상담|010-3548-4000|최가네|subscribe|contact|call)/i.test(JSON.stringify(cuts[cuts.length - 1]));
        if (autoFix && !hasCta && cuts.length) {
            cuts[cuts.length - 1].subline = '상담문의 010-3548-4000 · choi114.com';
            fixes.push('엔딩 CTA 자동 보강');
        }

        // 6. Real-estate ad compliance (5 elements + ㎡)
        const fullTxt = JSON.stringify(cuts);
        const isRe = STATE.plan.isRealEstate || /(상가|매물|부동산|임대|대구|수성)/.test(fullTxt);
        const check5 = (txt) => txt.includes('최가네부동산') && txt.includes('최이명') && txt.includes('제27260-2024-00085호') && txt.includes('수성동1가 72-3') && txt.includes('010-3548-4000');
        const hasOffice5 = !isRe || check5(fullTxt);
        const hasSqm = !isRe || /㎡|제곱미터/.test(fullTxt);
        if (autoFix && isRe && (!hasOffice5 || !hasSqm)) {
            const last = cuts[cuts.length - 1];
            last.headline = '최가네부동산공인중개사사무소';
            last.subline = '대표 최이명 · 등록번호 제27260-2024-00085호';
            last.items = ['소재지: 대구광역시 수성구 수성동1가 72-3', '상담: 010-3548-4000 · 전용면적 ㎡ 표기 준수', '공식 홈페이지: choi114.com'];
            fixes.push('공인중개사법 5요소 및 ㎡ 표기 자동 삽입');
        }

        // Re-evaluate after autoFix
        const fTxt2 = JSON.stringify(cuts);
        const r1 = cuts.every(c => {
            const clean = String(c.headline || '').replace(/\n/g, '');
            return clean.length <= maxHeadLen(clean);
        });
        let r2 = true;
        for (let i = 1; i < cuts.length; i++) if (cuts[i].layout === cuts[i - 1].layout) r2 = false;
        const r3 = cuts.every(c => Number(c.duration) >= 2 && Number(c.duration) <= 18);
        const r4 = cuts.every(c => Boolean(String(c.narration || '').trim()));
        const r5 = hasHook && (/(문의|구독|상담|010-3548-4000|최가네|subscribe|contact|call)/i.test(JSON.stringify(cuts[cuts.length - 1] || {})));
        const r6 = !isRe || (check5(fTxt2) && /㎡|제곱미터/.test(fTxt2));

        const checks = [
            { ok: r1, title: '1. 자막·헤드라인 넘침 검사', msg: r1 ? '모든 컷 헤드라인이 안전 길이 이내입니다.' : '권장 길이(한글 26자/영문 64자)를 초과한 헤드라인이 있습니다.' },
            { ok: r2, title: '2. 화면 지루함 방지 (레이아웃 다양성)', msg: r2 ? '연속된 컷마다 시각 구성이 자연스럽게 전환됩니다.' : '연속으로 같은 레이아웃을 쓰는 컷이 있습니다.' },
            { ok: r3, title: '3. 컷 호흡·템포 점검 (2~18초 권장)', msg: r3 ? '모든 컷이 최적 호흡을 유지합니다.' : '너무 짧거나 긴 컷이 있습니다.' },
            { ok: r4, title: '4. AI 성우 내레이션 누락 점검', msg: r4 ? `전체 ${cuts.length}컷 모두 성우 대사가 준비되었습니다.` : '대사가 비어 있는 컷이 있습니다.' },
            { ok: r5, title: '5. 오프닝 훅 & 엔딩 CTA 점검', msg: r5 ? '오프닝 훅과 엔딩 행동유도(CTA)가 갖춰졌습니다.' : '마지막 컷에 상담/구독 CTA를 넣어주세요.' },
            { ok: r6, title: '6. 부동산 표시·광고법 안전 점검', msg: r6 ? '㎡ 병기 및 개업공인중개사 5요소 기준 통과!' : '부동산 주제에는 개업공인중개사 5요소와 ㎡ 병기가 필요합니다.' }
        ];
        const passed = checks.filter(x => x.ok).length;
        STATE.audit = { score: Math.round((passed / checks.length) * 100), passed, total: checks.length, checks, fixes };
        return STATE.audit;
    }

    // -------------------------------------------------------------------------
    // High-Res HTML5 Canvas Slide Renderer (89 Styles · 16:9 & 9:16 · Ken Burns)
    // -------------------------------------------------------------------------
    function roundRectPath(ctx, x, y, w, h, r) {
        const rr = Math.min(r, w / 2, h / 2);
        ctx.beginPath();
        ctx.moveTo(x + rr, y);
        ctx.arcTo(x + w, y, x + w, y + h, rr);
        ctx.arcTo(x + w, y + h, x, y + h, rr);
        ctx.arcTo(x, y + h, x, y, rr);
        ctx.arcTo(x, y, x + w, y, rr);
        ctx.closePath();
    }

    function wrapCanvasLines(ctx, text, maxW, maxLines) {
        const raw = String(text || '').trim();
        if (!raw) return [];
        const out = [];
        raw.split('\n').forEach(para => {
            const words = para.split(/\s+/);
            let line = '';
            for (const w of words) {
                const cand = line ? `${line} ${w}` : w;
                if (ctx.measureText(cand).width <= maxW) {
                    line = cand;
                } else {
                    if (line) out.push(line);
                    if (ctx.measureText(w).width > maxW) {
                        let chBuf = '';
                        for (const ch of w) {
                            if (ctx.measureText(chBuf + ch).width > maxW && chBuf) {
                                out.push(chBuf);
                                chBuf = ch;
                            } else chBuf += ch;
                        }
                        line = chBuf;
                    } else {
                        line = w;
                    }
                }
            }
            if (line) out.push(line);
        });
        return out.slice(0, maxLines || 4);
    }

    function drawSlideToCanvas(canvas, cutIdx, localProgress, activeSubtitle) {
        if (!canvas || !STATE.plan || !STATE.plan.cuts.length) return;
        const ctx = canvas.getContext('2d');
        const W = canvas.width;
        const H = canvas.height;
        const sc = Math.min(W, H) / 720;
        const style = getStyle(STATE.styleNum);
        const cuts = STATE.plan.cuts;
        const idx = Math.max(0, Math.min(cuts.length - 1, cutIdx || 0));
        const cut = cuts[idx];
        const chapters = STATE.plan.chapters || [];
        const fontFam = style.font === 'serif' ? LF_SERIF : LF_FONT;
        const p = Math.max(0, Math.min(1, localProgress || 0));
        const dark = isDarkHex(style.bg);

        // 1) Background Gradient
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, style.bg);
        grad.addColorStop(1, style.bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        // 2) Archetype Signature Decor
        if (style.archetype === 'ink_painting') {
            // Subtle rice paper wash mountains + red seal "인"
            ctx.fillStyle = rgba(style.accent2, 0.08);
            ctx.beginPath();
            ctx.moveTo(0, H * 0.85);
            ctx.quadraticCurveTo(W * 0.28, H * 0.52, W * 0.56, H * 0.78);
            ctx.quadraticCurveTo(W * 0.82, H * 0.56, W, H * 0.76);
            ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
            ctx.fill();
            // Red seal
            const sSz = 42 * sc;
            ctx.strokeStyle = style.accent;
            ctx.lineWidth = 3 * sc;
            ctx.strokeRect(W - 66 * sc, H - 72 * sc, sSz, sSz);
            ctx.fillStyle = style.accent;
            ctx.font = `900 ${Math.round(22 * sc)}px ${LF_SERIF}`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText('인', W - 66 * sc + sSz / 2, H - 72 * sc + sSz / 2 + 1);
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        } else if (style.archetype === 'popup_book') {
            // 3D Folded Paper Book frame + bookmark ribbon tucked cleanly on far right
            const pad = 28 * sc;
            ctx.fillStyle = rgba('#000000', 0.10);
            roundRectPath(ctx, pad + 8 * sc, 78 * sc, W - pad * 2, H - 108 * sc, 20 * sc);
            ctx.fill();
            ctx.fillStyle = style.surface;
            roundRectPath(ctx, pad, 72 * sc, W - pad * 2, H - 106 * sc, 20 * sc);
            ctx.fill();
            ctx.strokeStyle = rgba(style.accent, 0.35);
            ctx.lineWidth = 2 * sc;
            ctx.stroke();
            // Center book crease
            const crease = ctx.createLinearGradient(W / 2 - 22 * sc, 0, W / 2 + 22 * sc, 0);
            crease.addColorStop(0, 'rgba(0,0,0,0)');
            crease.addColorStop(0.5, 'rgba(0,0,0,0.08)');
            crease.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = crease;
            ctx.fillRect(W / 2 - 22 * sc, 72 * sc, 44 * sc, H - 106 * sc);
            // Right ribbon
            ctx.fillStyle = style.accent;
            ctx.beginPath();
            ctx.moveTo(W - 56 * sc, 72 * sc);
            ctx.lineTo(W - 30 * sc, 72 * sc);
            ctx.lineTo(W - 30 * sc, 134 * sc);
            ctx.lineTo(W - 43 * sc, 120 * sc);
            ctx.lineTo(W - 56 * sc, 134 * sc);
            ctx.closePath();
            ctx.fill();
        } else if (style.archetype === 'cinema_docu') {
            // 35mm cinema letterbox film strips
            ctx.fillStyle = '#040406';
            ctx.fillRect(0, 0, W, 38 * sc);
            ctx.fillRect(0, H - 38 * sc, W, 38 * sc);
            ctx.fillStyle = rgba(style.accent, 0.45);
            for (let x = 22 * sc; x < W - 20 * sc; x += 56 * sc) {
                roundRectPath(ctx, x, 10 * sc, 22 * sc, 14 * sc, 3 * sc); ctx.fill();
                roundRectPath(ctx, x, H - 24 * sc, 22 * sc, 14 * sc, 3 * sc); ctx.fill();
            }
        } else if (style.archetype === 'chalk_whiteboard') {
            // Subtle grid lines
            ctx.strokeStyle = rgba(style.text, 0.06);
            ctx.lineWidth = 1;
            const step = 42 * sc;
            for (let x = step; x < W; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
            for (let y = step; y < H; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
        } else {
            // Ambient glow orb
            const gOrb = ctx.createRadialGradient(W * 0.85, H * 0.2, 10, W * 0.85, H * 0.2, W * 0.48);
            gOrb.addColorStop(0, rgba(style.accent, dark ? 0.16 : 0.10));
            gOrb.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gOrb;
            ctx.fillRect(0, 0, W, H);
        }

        // 3) Top Chapter Progress Bar
        const topY = style.archetype === 'cinema_docu' ? 46 * sc : 16 * sc;
        const barPad = 30 * sc;
        const chCount = Math.max(1, chapters.length);
        const maxBarW = W - barPad * 2 - 190 * sc;
        const pillGap = 8 * sc;
        const pillW = Math.min(185 * sc, (maxBarW - pillGap * (chCount - 1)) / chCount);
        const pillH = 28 * sc;

        chapters.forEach((chTitle, ci) => {
            const x = barPad + ci * (pillW + pillGap);
            const active = ci === Number(cut.chapter_idx || 0);
            ctx.fillStyle = active ? style.accent : rgba(style.text, dark ? 0.11 : 0.09);
            roundRectPath(ctx, x, topY, pillW, pillH, 14 * sc);
            ctx.fill();
            ctx.fillStyle = active ? (isDarkHex(style.accent) ? '#FFFFFF' : '#111827') : style.muted;
            ctx.font = `800 ${Math.round(11.5 * sc)}px ${LF_FONT}`;
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            const rawLbl = String(chTitle || (STATE.appliedDubLang === 'ko' ? `${ci + 1}장` : `CH ${ci + 1}`));
            const lbl = (pillW < 115 * sc)
                ? (STATE.appliedDubLang === 'ko' ? `${ci + 1}장` : `CH ${ci + 1}`)
                : rawLbl.slice(0, 14);
            ctx.fillText(lbl, x + pillW / 2, topY + pillH / 2 + 0.5, Math.max(20, pillW - 14 * sc));
        });

        // Style & Cut Counter Pill (offset clear of popup_book ribbon)
        const rightMargin = style.archetype === 'popup_book' ? 68 * sc : 30 * sc;
        const counterTxt = `#${String(style.num).padStart(2, '0')} ${style.name.slice(0, 10)} · ${idx + 1}/${cuts.length}`;
        ctx.font = `800 ${Math.round(12 * sc)}px ${LF_FONT}`;
        const cW = ctx.measureText(counterTxt).width + 22 * sc;
        ctx.fillStyle = rgba(style.surface, 0.92);
        roundRectPath(ctx, W - rightMargin - cW, topY, cW, pillH, 14 * sc);
        ctx.fill();
        ctx.strokeStyle = rgba(style.accent, 0.45);
        ctx.lineWidth = 1.2 * sc;
        ctx.stroke();
        ctx.fillStyle = style.text;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(counterTxt, W - rightMargin - cW / 2, topY + pillH / 2 + 0.5);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

        // 4) Effective Layout (route #44 messenger style cleanly to chat bubbles!)
        let layout = cut.layout || 'key_points';
        if (style.archetype === 'messenger_chat' && ['key_points', 'stat_kpi', 'comparison', 'timeline'].includes(layout)) {
            layout = 'messenger';
        }

        const safeX = 56 * sc;
        const safeW = W - safeX * 2;
        const contentTop = topY + 64 * sc;

        // Optional Photo Background/Panel (with subtle Ken Burns zoom during playback!)
        const photoImg = cut.photo_url ? STATE.photoCache[cut.photo_url] : null;
        if (photoImg && photoImg.naturalWidth > 0 && photoImg.naturalHeight > 0 && layout === 'photo_showcase') {
            const isVert = H > W;
            const pX = safeX;
            const pY = contentTop + 10 * sc;
            const pW = isVert ? safeW : (safeW * 0.56);
            const pH = isVert ? Math.round(H * 0.35) : (H - contentTop - 110 * sc);
            ctx.save();
            roundRectPath(ctx, pX, pY, pW, pH, 20 * sc);
            ctx.clip();
            const zoom = 1.0 + p * 0.06;
            const scale = Math.max(pW / photoImg.naturalWidth, pH / photoImg.naturalHeight) * zoom;
            const dw = photoImg.naturalWidth * scale;
            const dh = photoImg.naturalHeight * scale;
            ctx.drawImage(photoImg, pX + (pW - dw) / 2, pY + (pH - dh) / 2, dw, dh);
            ctx.restore();
            ctx.strokeStyle = rgba(style.accent, 0.65);
            ctx.lineWidth = 3 * sc;
            roundRectPath(ctx, pX, pY, pW, pH, 20 * sc);
            ctx.stroke();

            if (isVert) {
                const ty = pY + pH + 22 * sc;
                const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX, ty, safeW, sc, 32, false);
                drawBulletCards(ctx, style, fontFam, cut.items || [], safeX, headEndY + 20 * sc, safeW, sc, 1, H - 112 * sc);
            } else {
                const tx = pX + pW + 30 * sc;
                const tw = safeW - pW - 30 * sc;
                const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, tx, pY + 12 * sc, tw, sc, 32, false);
                drawBulletCards(ctx, style, fontFam, cut.items || [], tx, Math.max(pY + 170 * sc, headEndY + 22 * sc), tw, sc, 1, H - 108 * sc);
            }
        } else if (layout === 'messenger') {
            // Kakao / iMessage authentic chat bubbles!
            const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX, contentTop, safeW, sc, 34, true);
            const msgs = (cut.items && cut.items.length) ? cut.items : [cut.subline || '핵심 내용을 확인하세요', cut.narration || ''];
            let by = Math.max(contentTop + 135 * sc, headEndY + 22 * sc);
            msgs.slice(0, 4).forEach((m, mi) => {
                const isRight = mi % 2 === 1;
                ctx.font = `700 ${Math.round(21 * sc)}px ${LF_FONT}`;
                const lines = wrapCanvasLines(ctx, m, safeW * 0.62, 2);
                const maxLineW = Math.max(...lines.map(l => ctx.measureText(l).width), 140 * sc);
                const bw = Math.min(safeW * 0.68, maxLineW + 44 * sc);
                const bh = lines.length * 30 * sc + 28 * sc;
                const bx = isRight ? (W - safeX - bw) : (safeX + 54 * sc);

                if (!isRight) {
                    ctx.fillStyle = style.accent2;
                    ctx.beginPath();
                    ctx.arc(safeX + 20 * sc, by + 22 * sc, 18 * sc, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.fillStyle = '#FFFFFF';
                    ctx.font = `900 ${Math.round(14 * sc)}px ${LF_FONT}`;
                    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillText('Q', safeX + 20 * sc, by + 23 * sc);
                    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
                }

                ctx.fillStyle = isRight ? style.accent : '#FFFFFF';
                roundRectPath(ctx, bx, by, bw, bh, 18 * sc);
                ctx.fill();
                ctx.fillStyle = isRight ? (isDarkHex(style.accent) ? '#FFFFFF' : '#18181B') : '#18181B';
                ctx.font = `700 ${Math.round(20 * sc)}px ${LF_FONT}`;
                lines.forEach((ln, li) => {
                    ctx.fillText(ln, bx + 22 * sc, by + 34 * sc + li * 29 * sc);
                });
                by += bh + 16 * sc;
            });
        } else if (layout === 'comparison') {
            const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX, contentTop, safeW, sc, 34, true);
            const items = cut.items || [];
            const leftItems = items.slice(0, Math.ceil(items.length / 2));
            const rightItems = items.slice(Math.ceil(items.length / 2));
            const colY = Math.max(contentTop + 145 * sc, headEndY + 22 * sc);
            const isPortrait = H > W;
            const pairs = [
                [leftItems, style.accent, STATE.appliedDubLang === 'ko' ? 'OPTION A · 추천' : 'OPTION A · RECOMMENDED'],
                [rightItems, style.accent2, STATE.appliedDubLang === 'ko' ? 'OPTION B · 주의' : 'OPTION B · CAUTION']
            ];
            if (isPortrait) {
                const availH = H - colY - 120 * sc;
                const boxH = Math.max(150 * sc, (availH - 20 * sc) / 2);
                pairs.forEach(([arr, col, hdr], pi) => {
                    const cy = colY + pi * (boxH + 20 * sc);
                    ctx.fillStyle = rgba(style.surface, 0.94);
                    roundRectPath(ctx, safeX, cy, safeW, boxH, 18 * sc);
                    ctx.fill();
                    ctx.strokeStyle = rgba(col, 0.55);
                    ctx.lineWidth = 2.5 * sc;
                    ctx.stroke();
                    ctx.fillStyle = col;
                    ctx.font = `900 ${Math.round(16 * sc)}px ${LF_FONT}`;
                    ctx.fillText(hdr, safeX + 22 * sc, cy + 34 * sc);
                    ctx.fillStyle = style.text;
                    ctx.font = `700 ${Math.round(18 * sc)}px ${fontFam}`;
                    let iy = cy + 68 * sc;
                    arr.forEach(it => {
                        const ls = wrapCanvasLines(ctx, it, safeW - 44 * sc, 2);
                        ls.forEach(l => { ctx.fillText(l, safeX + 22 * sc, iy); iy += 26 * sc; });
                        iy += 10 * sc;
                    });
                });
            } else {
                const colW = (safeW - 24 * sc) / 2;
                const colH = H - colY - 96 * sc;
                pairs.forEach(([arr, col, hdr], pi) => {
                    const cx = safeX + pi * (colW + 24 * sc);
                    ctx.fillStyle = rgba(style.surface, 0.94);
                    roundRectPath(ctx, cx, colY, colW, colH, 18 * sc);
                    ctx.fill();
                    ctx.strokeStyle = rgba(col, 0.55);
                    ctx.lineWidth = 2.5 * sc;
                    ctx.stroke();
                    ctx.fillStyle = col;
                    ctx.font = `900 ${Math.round(16 * sc)}px ${LF_FONT}`;
                    ctx.fillText(hdr, cx + 24 * sc, colY + 38 * sc);
                    ctx.fillStyle = style.text;
                    ctx.font = `700 ${Math.round(20 * sc)}px ${fontFam}`;
                    let iy = colY + 80 * sc;
                    arr.forEach(it => {
                        const ls = wrapCanvasLines(ctx, it, colW - 48 * sc, 2);
                        ls.forEach(l => { ctx.fillText(l, cx + 24 * sc, iy); iy += 30 * sc; });
                        iy += 16 * sc;
                    });
                });
            }
        } else if (layout === 'stat_kpi') {
            const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX, contentTop + 10 * sc, safeW, sc, 48, true);
            const kpiCols = W > H ? 3 : 1;
            drawBulletCards(ctx, style, fontFam, cut.items || [], safeX, Math.max(contentTop + 210 * sc, headEndY + 26 * sc), safeW, sc, kpiCols);
        } else if (layout === 'quote') {
            const boxY = contentTop + 34 * sc;
            const boxH = H - boxY - 96 * sc;
            ctx.fillStyle = rgba(style.surface, 0.92);
            roundRectPath(ctx, safeX + 24 * sc, boxY, safeW - 48 * sc, boxH, 24 * sc);
            ctx.fill();
            ctx.strokeStyle = rgba(style.accent, 0.65);
            ctx.lineWidth = 3 * sc;
            ctx.stroke();
            const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX + 60 * sc, boxY + 38 * sc, safeW - 120 * sc, sc, 40, true);
            drawBulletCards(ctx, style, fontFam, cut.items || [], safeX + 60 * sc, Math.max(boxY + 205 * sc, headEndY + 24 * sc), safeW - 120 * sc, sc, 1);
        } else {
            // title_hero, key_points, timeline
            const headSize = layout === 'title_hero' ? 44 : 38;
            const headEndY = drawBadgeAndHeadline(ctx, style, fontFam, cut, safeX, contentTop + 8 * sc, safeW, sc, headSize, layout === 'title_hero');
            const cols = (layout === 'key_points' && W > H) ? Math.min(3, Math.max(1, (cut.items || []).length)) : 1;
            drawBulletCards(ctx, style, fontFam, cut.items || [], safeX, Math.max(contentTop + 185 * sc, headEndY + 26 * sc), safeW, sc, cols);
        }

        // 5) Active Broadcast Subtitle Pill (bottom safe area)
        const subText = activeSubtitle || '';
        if (subText) {
            ctx.font = `800 ${Math.round(21 * sc)}px ${LF_FONT}`;
            const subLines = wrapCanvasLines(ctx, subText, W - 120 * sc, 2);
            const maxSW = Math.max(...subLines.map(l => ctx.measureText(l).width), 180 * sc);
            const boxW = Math.min(W - 80 * sc, maxSW + 48 * sc);
            const boxH = subLines.length * 30 * sc + 20 * sc;
            const bx = (W - boxW) / 2;
            const by = H - boxH - (style.archetype === 'cinema_docu' ? 48 * sc : 22 * sc);
            ctx.fillStyle = 'rgba(7, 11, 20, 0.86)';
            roundRectPath(ctx, bx, by, boxW, boxH, 14 * sc);
            ctx.fill();
            ctx.strokeStyle = rgba(style.accent, 0.55);
            ctx.lineWidth = 1.5 * sc;
            ctx.stroke();
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            subLines.forEach((ln, li) => {
                ctx.fillText(ln, W / 2, by + 25 * sc + li * 30 * sc);
            });
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        }
    }

    function drawBadgeAndHeadline(ctx, style, fontFam, cut, x, y, maxW, sc, baseHeadPx, centered) {
        const badge = String(cut.badge || '').trim();
        let curY = y;
        if (badge) {
            ctx.font = `900 ${Math.round(14 * sc)}px ${LF_FONT}`;
            const bw = Math.min(maxW, ctx.measureText(badge).width + 26 * sc);
            const bx = centered ? (x + (maxW - bw) / 2) : x;
            ctx.fillStyle = rgba(style.accent, 0.22);
            roundRectPath(ctx, bx, curY, bw, 30 * sc, 15 * sc);
            ctx.fill();
            ctx.fillStyle = style.accent;
            ctx.textAlign = centered ? 'center' : 'left';
            ctx.textBaseline = 'middle';
            ctx.fillText(badge.slice(0, 40), centered ? x + maxW / 2 : bx + 13 * sc, curY + 15.5 * sc);
            ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
            curY += 44 * sc;
        }
        ctx.fillStyle = style.text;
        ctx.font = `900 ${Math.round(baseHeadPx * sc)}px ${fontFam}`;
        const hLines = wrapCanvasLines(ctx, cut.headline || '', maxW, 2);
        ctx.textAlign = centered ? 'center' : 'left';
        hLines.forEach(ln => {
            curY += baseHeadPx * 1.15 * sc;
            ctx.fillText(ln, centered ? x + maxW / 2 : x, curY);
        });
        if (cut.subline) {
            ctx.fillStyle = style.muted;
            ctx.font = `700 ${Math.round(19 * sc)}px ${LF_FONT}`;
            const sLines = wrapCanvasLines(ctx, String(cut.subline), maxW, 2);
            sLines.forEach(sl => {
                curY += 28 * sc;
                ctx.fillText(sl, centered ? x + maxW / 2 : x, curY);
            });
        }
        ctx.textAlign = 'left';
        return curY;
    }

    function drawBulletCards(ctx, style, fontFam, items, x, y, maxW, sc, cols, maxBottomY) {
        const list = (items || []).filter(Boolean).slice(0, 4);
        if (!list.length) return;
        const gap = 16 * sc;
        if (cols > 1) {
            const cw = (maxW - gap * (cols - 1)) / cols;
            const ch = 168 * sc;
            list.slice(0, cols).forEach((it, i) => {
                const cx = x + i * (cw + gap);
                ctx.fillStyle = rgba(style.surface, 0.92);
                roundRectPath(ctx, cx, y, cw, ch, 16 * sc);
                ctx.fill();
                ctx.strokeStyle = rgba(style.accent, 0.42);
                ctx.lineWidth = 2 * sc;
                ctx.stroke();
                ctx.fillStyle = style.accent;
                ctx.font = `900 ${Math.round(14 * sc)}px ${LF_FONT}`;
                ctx.fillText(`0${i + 1}`, cx + 20 * sc, y + 32 * sc);
                ctx.fillStyle = style.text;
                ctx.font = `700 ${Math.round(19 * sc)}px ${fontFam}`;
                const ls = wrapCanvasLines(ctx, it, cw - 40 * sc, 3);
                ls.forEach((l, li) => ctx.fillText(l, cx + 20 * sc, y + 66 * sc + li * 28 * sc));
            });
        } else {
            const bottomLimit = maxBottomY || (ctx.canvas.height - 108 * sc);
            const rowGap = 10 * sc;
            const fontPx = Math.round(18.5 * sc);
            ctx.font = `700 ${fontPx}px ${fontFam}`;
            const parsed = list.map(it => {
                const ls = wrapCanvasLines(ctx, String(it), maxW - 44 * sc, 2);
                return { ls, rowH: (ls.length > 1 ? 68 : 52) * sc };
            });
            const needed = parsed.reduce((s, r) => s + r.rowH, 0) + rowGap * Math.max(0, parsed.length - 1);
            const avail = Math.max(120 * sc, bottomLimit - y);
            const compress = needed > avail ? Math.max(0.72, avail / needed) : 1.0;

            let cy = y;
            parsed.forEach(({ ls, rowH }) => {
                const h = rowH * compress;
                if (cy + h > bottomLimit + 4) return;
                ctx.fillStyle = rgba(style.surface, 0.90);
                roundRectPath(ctx, x, cy, maxW, h, 14 * sc);
                ctx.fill();
                ctx.fillStyle = style.accent;
                roundRectPath(ctx, x, cy, 8 * sc, h, 4 * sc);
                ctx.fill();
                ctx.fillStyle = style.text;
                ctx.font = `700 ${Math.round(fontPx * Math.min(1, compress + 0.08))}px ${fontFam}`;
                ls.forEach((ln, li) => {
                    const baseLine = ls.length > 1
                        ? (cy + h * 0.38 + li * (h * 0.36))
                        : (cy + h * 0.62);
                    ctx.fillText(ln, x + 24 * sc, baseLine, Math.max(60, maxW - 36 * sc));
                });
                cy += h + rowGap * compress;
            });
        }
    }

    // -------------------------------------------------------------------------
    // WebAudio ₩0 Ambient Studio BGM Synthesizer
    // -------------------------------------------------------------------------
    function createStudioBgmBuffer(audioCtx, presetId, durationSec) {
        const preset = LF_BGM_PRESETS.find(p => p.id === presetId);
        if (!preset || !preset.freq.length) return null;
        const sr = audioCtx.sampleRate || 44100;
        const len = Math.ceil(sr * Math.max(4, durationSec));
        const buf = audioCtx.createBuffer(2, len, sr);
        const L = buf.getChannelData(0);
        const R = buf.getChannelData(1);
        const freqs = preset.freq;
        for (let i = 0; i < len; i++) {
            const t = i / sr;
            const chordIdx = Math.floor(t / 4) % freqs.length;
            const base = freqs[chordIdx];
            const env = 0.55 + 0.45 * Math.sin(t * 0.8);
            const sig = (
                Math.sin(2 * Math.PI * base * t) * 0.34 +
                Math.sin(2 * Math.PI * base * 1.25 * t) * 0.22 +
                Math.sin(2 * Math.PI * base * 1.5 * t) * 0.18 +
                Math.sin(2 * Math.PI * (base / 2) * t) * 0.26
            ) * 0.18 * env;
            const fadeOut = t > (durationSec - 1.8) ? Math.max(0, (durationSec - t) / 1.8) : 1.0;
            const fadeIn = t < 0.8 ? (t / 0.8) : 1.0;
            L[i] = sig * fadeIn * fadeOut;
            R[i] = sig * fadeIn * fadeOut * (0.94 + 0.06 * Math.cos(t * 0.5));
        }
        return buf;
    }

    // -------------------------------------------------------------------------
    // Helpers: Chapters, SRT, Thumbnail, Base64
    // -------------------------------------------------------------------------
    function getTotalDuration() {
        if (!STATE.plan || !STATE.plan.cuts) return 0;
        return STATE.plan.cuts.reduce((s, c) => s + (Number(c.duration) || 6), 0);
    }

    function buildYoutubeChaptersText() {
        if (!STATE.plan || !STATE.plan.cuts) return '';
        let t = 0;
        const seen = new Set();
        const lines = [];
        STATE.plan.cuts.forEach(c => {
            const ci = Number(c.chapter_idx || 0);
            if (!seen.has(ci)) {
                seen.add(ci);
                const mm = Math.floor(t / 60);
                const ss = Math.floor(t % 60);
                lines.push(`${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')} ${c.chapter_title || `${ci + 1}장`}`);
            }
            t += (Number(c.duration) || 6);
        });
        return lines.join('\n');
    }

    function buildSrtText() {
        if (!STATE.plan || !STATE.plan.cuts) return '';
        const fmt = s => {
            const ms = Math.round(s * 1000);
            const h = Math.floor(ms / 3600000);
            const m = Math.floor((ms % 3600000) / 60000);
            const sec = Math.floor((ms % 60000) / 1000);
            return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`;
        };
        let t = 0;
        return STATE.plan.cuts.map((c, i) => {
            const d = Number(c.duration) || 6;
            const blk = `${i + 1}\n${fmt(t)} --> ${fmt(t + d)}\n${String(c.narration || c.headline || '').trim()}`;
            t += d;
            return blk;
        }).join('\n\n') + '\n';
    }

    function base64ToUint8(b64) {
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        return arr;
    }

    // -------------------------------------------------------------------------
    // Core Actions (Generate, Dub 16 Langs, Preview Play, Export Video)
    // -------------------------------------------------------------------------
    async function generatePlan() {
        if (STATE.busy) return;
        const topicEl = document.getElementById('lf-web-topic');
        const topic = String((topicEl && topicEl.value) || STATE.topic || '').trim();
        if (!topic) return lfToast('주제 한 줄을 입력해 주세요.');
        STATE.topic = topic;
        STATE.busy = true;
        const btn = document.getElementById('lf-web-gen-btn');
        if (btn) { btn.disabled = true; btn.textContent = '⏳ 챕터·컷시트 설계 중...'; }

        const styleObj = getStyle(STATE.styleNum);
        const selMeta = STATE.allPosts.find(m => String(m.id) === String(STATE.selectedPropId)) || null;
        const stats = computeChoiStats();

        let built = null;
        try {
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            const r = await fetch('/api/config?action=longform-plan', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', ...authHeaders },
                body: JSON.stringify({
                    topic,
                    styleName: `#${styleObj.num} ${styleObj.name}`,
                    numChapters: STATE.numChapters,
                    targetMinutes: STATE.targetMinutes,
                    statsSummary: `대구 실매물 ${stats.total}건, 월세 중앙값 ${stats.medianRent}만원, 무권리 ${stats.noPremPct}%, 분포: ${stats.topGus}`
                })
            });
            const j = await r.json().catch(() => ({}));
            if (r.ok && j.ok && j.plan && Array.isArray(j.plan.cuts) && j.plan.cuts.length >= 4) {
                const photos = selMeta ? extractListingPhotos(selMeta) : [];
                const validIds = new Set(LF_LAYOUTS.map(x => x.id));
                const layoutAliases = {
                    hero_title: 'title_hero', hero: 'title_hero', intro: 'title_hero',
                    compare_vs: 'comparison', compare: 'comparison', versus: 'comparison',
                    timeline_step: 'timeline', step: 'timeline', steps: 'timeline',
                    quote_story: 'quote', cta_outro: 'quote', closing: 'quote', outro: 'quote',
                    checklist: 'key_points', bullet: 'key_points', bullets: 'key_points',
                    chat: 'messenger', kakao: 'messenger', photo: 'photo_showcase', image: 'photo_showcase'
                };
                const normLayout = (raw) => {
                    const k = String(raw || '').trim().toLowerCase();
                    if (validIds.has(k)) return k;
                    return layoutAliases[k] || 'key_points';
                };
                built = {
                    title: j.plan.title || topic,
                    topic,
                    chapters: Array.isArray(j.plan.chapters) && j.plan.chapters.length ? j.plan.chapters : ['1장', '2장', '3장', '4장', '5장'],
                    cuts: j.plan.cuts.map((c, idx) => ({
                        id: `cut_${idx + 1}`,
                        chapter_idx: Math.max(0, Number(c.chapter_idx) || 0),
                        chapter_title: c.chapter_title || (j.plan.chapters && j.plan.chapters[c.chapter_idx]) || `${idx + 1}장`,
                        layout: normLayout(c.layout),
                        badge: c.badge || `POINT ${idx + 1}`,
                        headline: c.headline || '',
                        subline: c.subline || '',
                        items: Array.isArray(c.items) ? c.items : [],
                        narration: c.narration || '',
                        duration: Number(c.duration) || 7.5,
                        photo_url: photos.length ? (photos[idx % photos.length] || '') : ''
                    })),
                    engine: j.engine || 'gemini',
                    isRealEstate: /(상가|매물|부동산|임대|대구|수성|빌딩)/.test(topic) || styleObj.category === 'realestate' || Boolean(selMeta)
                };
            }
        } catch (_) {}

        if (!built) {
            built = buildLocalLongformPlan(topic, STATE.numChapters, styleObj, selMeta);
        }

        stopPlayback();
        if (STATE.dubAudioUrl) URL.revokeObjectURL(STATE.dubAudioUrl);
        STATE.plan = built;
        STATE.originalKoreanPlan = JSON.parse(JSON.stringify(built));
        STATE.dubLang = 'ko';
        STATE.appliedDubLang = 'ko';
        STATE.dubAudioLang = 'ko';
        STATE.dubAudioBlob = null;
        STATE.dubAudioBuffer = null;
        STATE.dubAudioUrl = '';
        STATE.dubAudioDur = 0;
        STATE.activeCutIdx = 0;
        const langSelReset = document.getElementById('lf-web-dub-lang');
        if (langSelReset) langSelReset.value = 'ko';
        const dubStReset = document.getElementById('lf-web-dub-status');
        if (dubStReset) dubStReset.textContent = '';

        // Preload attached listing photos
        const photoUrls = [...new Set(built.cuts.map(c => c.photo_url).filter(Boolean))];
        await Promise.all(photoUrls.map(loadCorsPhoto));

        runSelfCheck(false);
        STATE.busy = false;
        if (btn) { btn.disabled = false; btn.textContent = '✨ 챕터·컷시트 자동 설계'; }
        renderAllDynamicPanels();
        lfToast(`📚 "${built.title}" (${built.cuts.length}컷 · ${built.engine === 'local_architect' ? '₩0 로컬 스마트 설계' : built.engine}) 완성!`);
    }

    async function runLongformMultilingualDub() {
        if (STATE.busy || !STATE.plan) return;
        const langSel = document.getElementById('lf-web-dub-lang');
        const targetLang = (langSel && langSel.value) || STATE.dubLang || 'en';
        STATE.dubLang = targetLang;
        const meta = LF_DUB_LANGUAGES.find(l => l.code === targetLang) || LF_DUB_LANGUAGES[1];

        if (!STATE.originalKoreanPlan || STATE.appliedDubLang === 'ko') {
            STATE.originalKoreanPlan = JSON.parse(JSON.stringify(STATE.plan));
        }

        STATE.busy = true;
        const btn = document.getElementById('lf-web-dub-btn');
        const stEl = document.getElementById('lf-web-dub-status');
        if (btn) { btn.disabled = true; btn.textContent = `⏳ ${meta.flag} ${meta.name} 번역·MP3 생성 중...`; }
        if (stEl) stEl.textContent = `⏳ ${meta.flag} ${meta.name} 전체 컷 번역 + 유튜브 오디오 트랙(.mp3) 합성 중...`;

        try {
            const basePlan = JSON.parse(JSON.stringify(STATE.originalKoreanPlan));
            const authHeaders = typeof window.getAdminAuthHeaders === 'function' ? window.getAdminAuthHeaders() : {};
            let trEngine = 'original';

            if (targetLang !== 'ko') {
                const payloadTexts = [basePlan.title];
                const slots = [{ kind: 'title' }];
                if (STATE.dubTranslateScreen && Array.isArray(basePlan.chapters)) {
                    basePlan.chapters.forEach((ch, chi) => {
                        payloadTexts.push(String(ch || ''));
                        slots.push({ kind: 'chapter', chi });
                    });
                }
                basePlan.cuts.forEach((c, ci) => {
                    payloadTexts.push(c.narration || '');
                    slots.push({ kind: 'cut', ci, field: 'narration' });
                    if (STATE.dubTranslateScreen && ci < basePlan.cuts.length - 1) {
                        payloadTexts.push(c.headline || '');
                        slots.push({ kind: 'cut', ci, field: 'headline' });
                        payloadTexts.push(c.subline || '');
                        slots.push({ kind: 'cut', ci, field: 'subline' });
                        (c.items || []).slice(0, 4).forEach((it, ii) => {
                            payloadTexts.push(String(it || ''));
                            slots.push({ kind: 'item', ci, ii });
                        });
                    }
                });

                const trResp = await fetch('/api/config?action=translate-dub', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({ texts: payloadTexts, targetLang, sourceLang: 'ko' })
                });
                const trJson = await trResp.json().catch(() => ({}));
                if (!trResp.ok || !trJson.ok || !Array.isArray(trJson.translations)) {
                    throw new Error(trJson.error || `번역 API 오류 (${trResp.status})`);
                }
                trEngine = trJson.engine || 'google_free';
                slots.forEach((sl, i) => {
                    const v = trJson.translations[i];
                    if (!v) return;
                    if (sl.kind === 'title') basePlan.title = v;
                    else if (sl.kind === 'chapter') basePlan.chapters[sl.chi] = v;
                    else if (sl.kind === 'item') basePlan.cuts[sl.ci].items[sl.ii] = v;
                    else basePlan.cuts[sl.ci][sl.field] = v;
                });
                if (STATE.dubTranslateScreen && Array.isArray(basePlan.chapters)) {
                    basePlan.cuts.forEach(c => {
                        const chIdx = Number(c.chapter_idx) || 0;
                        if (basePlan.chapters[chIdx]) c.chapter_title = basePlan.chapters[chIdx];
                    });
                }
            }

            STATE.plan = basePlan;
            STATE.appliedDubLang = targetLang;

            // Generate real downloadable MP3 voiceover in Vercel-safe <=800-char batches (~1.3MB / ~1.3s each)
            const narrBatches = [];
            let curBatch = '';
            basePlan.cuts.forEach(c => {
                const seg = String(c.narration || '').trim();
                if (!seg) return;
                if (curBatch && (curBatch.length + seg.length + 2) > 800) {
                    narrBatches.push(curBatch);
                    curBatch = seg;
                } else {
                    curBatch = curBatch ? `${curBatch}. ${seg}` : seg;
                }
            });
            if (curBatch) narrBatches.push(curBatch);

            const byteParts = [];
            for (const bTxt of narrBatches) {
                const ttsResp = await fetch('/api/config?action=tts-audio', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', ...authHeaders },
                    body: JSON.stringify({ text: bTxt, lang: targetLang })
                });
                const ttsJson = await ttsResp.json().catch(() => ({}));
                if (ttsResp.ok && ttsJson.ok && ttsJson.audioBase64) {
                    byteParts.push(base64ToUint8(ttsJson.audioBase64));
                }
            }
            if (byteParts.length) {
                const totalBytes = byteParts.reduce((s, a) => s + a.length, 0);
                const mp3Bytes = new Uint8Array(totalBytes);
                let off = 0;
                byteParts.forEach(a => { mp3Bytes.set(a, off); off += a.length; });
                const blob = new Blob([mp3Bytes], { type: 'audio/mpeg' });
                if (STATE.dubAudioUrl) URL.revokeObjectURL(STATE.dubAudioUrl);
                STATE.dubAudioBlob = blob;
                STATE.dubAudioLang = targetLang;
                STATE.dubAudioUrl = URL.createObjectURL(blob);
                try {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    const tmp = new AC();
                    STATE.dubAudioBuffer = await tmp.decodeAudioData(mp3Bytes.buffer.slice(0));
                    STATE.dubAudioDur = STATE.dubAudioBuffer.duration || 0;
                    await tmp.close();
                } catch (_) {}

                // Proportionally sync cut durations to exact dubbed MP3 duration!
                if (STATE.dubAudioDur >= 4) {
                    const weights = STATE.plan.cuts.map(c => Math.max(12, String(c.narration || '').replace(/\s+/g, '').length));
                    const sumW = weights.reduce((a, b) => a + b, 0) || 1;
                    STATE.plan.cuts.forEach((c, idx) => {
                        c.duration = Math.max(2.5, Math.round((STATE.dubAudioDur * (weights[idx] / sumW)) * 10) / 10);
                    });
                }
            }

            runSelfCheck(false);
            renderAllDynamicPanels();
            if (stEl) {
                stEl.textContent = STATE.dubAudioBlob
                    ? `✅ ${meta.flag} ${meta.name} 롱폼 더빙 완성! (번역: ${trEngine} · 오디오 ${STATE.dubAudioDur.toFixed(1)}초 · MP3 트랙 및 영상 즉시 생성 가능)`
                    : `✅ ${meta.flag} ${meta.name} 롱폼 대본 번역 완료!`;
            }
            lfToast(`🌍 ${meta.flag} ${meta.name} 롱폼 다국어 더빙이 완료되었습니다!`);
        } catch (err) {
            if (stEl) stEl.textContent = `⚠️ 더빙 오류: ${err.message}`;
            lfToast(`⚠️ 롱폼 다국어 더빙 실패: ${err.message}`);
        } finally {
            STATE.busy = false;
            if (btn) { btn.disabled = false; btn.textContent = '🎙️ 선택 언어 AI 음성·더빙 MP3 생성'; }
        }
    }

    function stopPlayback() {
        STATE.playing = false;
        if (STATE.rafId) { cancelAnimationFrame(STATE.rafId); STATE.rafId = null; }
        if (STATE.playAudioCtx) { try { STATE.playAudioCtx.close(); } catch (_) {} STATE.playAudioCtx = null; }
        const dubAud = document.getElementById('lf-web-dub-audio');
        if (dubAud) { try { dubAud.pause(); } catch (_) {} }
        const pBtn = document.getElementById('lf-web-play-btn');
        if (pBtn) pBtn.textContent = '▶ 롱폼 미리보기 재생';
    }

    function getCutAtTime(t) {
        if (!STATE.plan || !STATE.plan.cuts.length) return { idx: 0, progress: 0, text: '' };
        let acc = 0;
        for (let i = 0; i < STATE.plan.cuts.length; i++) {
            const d = Number(STATE.plan.cuts[i].duration) || 6;
            if (t < acc + d || i === STATE.plan.cuts.length - 1) {
                return { idx: i, progress: Math.min(1, (t - acc) / Math.max(0.1, d)), text: STATE.plan.cuts[i].narration || '' };
            }
            acc += d;
        }
        return { idx: 0, progress: 0, text: '' };
    }

    async function togglePreviewPlay() {
        if (STATE.playing) { stopPlayback(); return; }
        if (!STATE.plan || !STATE.plan.cuts.length) return;
        const canvas = document.getElementById('lf-web-canvas');
        if (!canvas) return;
        const totalDur = getTotalDuration();
        STATE.playing = true;
        const pBtn = document.getElementById('lf-web-play-btn');
        if (pBtn) pBtn.textContent = '⏹ 재생 정지';

        try {
            const AC = window.AudioContext || window.webkitAudioContext;
            const ctx = new AC();
            if (ctx.state === 'suspended') await ctx.resume();
            STATE.playAudioCtx = ctx;
            if (STATE.dubAudioBuffer) {
                const vSrc = ctx.createBufferSource();
                vSrc.buffer = STATE.dubAudioBuffer;
                vSrc.connect(ctx.destination);
                vSrc.start(0);
            }
            const bgmBuf = createStudioBgmBuffer(ctx, STATE.bgmPreset, totalDur);
            if (bgmBuf) {
                const bSrc = ctx.createBufferSource();
                const g = ctx.createGain();
                g.gain.value = STATE.dubAudioBuffer ? STATE.bgmVol * 0.55 : STATE.bgmVol;
                bSrc.buffer = bgmBuf;
                bSrc.connect(g); g.connect(ctx.destination);
                bSrc.start(0);
            }
        } catch (_) {}

        STATE.playStartTs = performance.now();
        const step = (now) => {
            if (!STATE.playing) return;
            const t = (now - STATE.playStartTs) / 1000;
            if (t >= totalDur) {
                stopPlayback();
                drawSlideToCanvas(canvas, STATE.activeCutIdx, 0.5, '');
                return;
            }
            const cur = getCutAtTime(t);
            drawSlideToCanvas(canvas, cur.idx, cur.progress, cur.text);
            const lbl = document.getElementById('lf-web-time-lbl');
            if (lbl) lbl.textContent = `${t.toFixed(1)}초 / ${totalDur.toFixed(1)}초 · 컷 ${cur.idx + 1}/${STATE.plan.cuts.length}`;
            STATE.rafId = requestAnimationFrame(step);
        };
        STATE.rafId = requestAnimationFrame(step);
    }

    async function recordAndDownloadVideo() {
        if (STATE.recording || !STATE.plan || !STATE.plan.cuts.length) return;
        stopPlayback();
        if (typeof MediaRecorder === 'undefined') return lfToast('이 브라우저는 영상 녹화를 지원하지 않습니다. Chrome/Edge를 사용해 주세요.');

        const isVert = STATE.aspect === '9x16';
        const W = isVert ? 1080 : (STATE.quality === 'fhd' ? 1920 : 1280);
        const H = isVert ? 1920 : (STATE.quality === 'fhd' ? 1080 : 720);
        const recCanvas = document.createElement('canvas');
        recCanvas.width = W; recCanvas.height = H;

        const btn = document.getElementById('lf-web-rec-btn');
        const origHtml = btn ? btn.textContent : '';
        STATE.recording = true;
        if (btn) { btn.disabled = true; btn.textContent = '🔴 롱폼 영상 렌더링 중... (0%)'; }

        let audioCtx = null;
        try {
            const totalDur = getTotalDuration();
            // Pre-draw Frame #0 BEFORE recorder starts so the first frame is never black!
            const firstCut = getCutAtTime(0);
            drawSlideToCanvas(recCanvas, firstCut.idx, 0, firstCut.text);

            const stream = recCanvas.captureStream(30);
            const AC = window.AudioContext || window.webkitAudioContext;
            audioCtx = new AC();
            if (audioCtx.state === 'suspended') await audioCtx.resume();
            const dest = audioCtx.createMediaStreamDestination();
            let hasAudio = false;

            if (STATE.dubAudioBuffer) {
                const vSrc = audioCtx.createBufferSource();
                vSrc.buffer = STATE.dubAudioBuffer;
                vSrc.connect(dest);
                vSrc.start(0);
                hasAudio = true;
            }
            const bgmBuf = createStudioBgmBuffer(audioCtx, STATE.bgmPreset, totalDur);
            if (bgmBuf) {
                const bSrc = audioCtx.createBufferSource();
                const g = audioCtx.createGain();
                g.gain.value = STATE.dubAudioBuffer ? STATE.bgmVol * 0.55 : STATE.bgmVol;
                bSrc.buffer = bgmBuf;
                bSrc.connect(g); g.connect(dest);
                bSrc.start(0);
                hasAudio = true;
            }
            if (hasAudio) {
                dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
            }

            // Use video-only MIME candidates when no audio track exists (prevents Chrome NotSupportedError!)
            const mimeList = hasAudio
                ? ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
                : ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
            const mime = mimeList.find(m => MediaRecorder.isTypeSupported(m)) || '';
            const bps = STATE.quality === 'fhd' ? 10000000 : 6000000;
            let recorder;
            try {
                recorder = mime
                    ? new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: bps })
                    : new MediaRecorder(stream, { videoBitsPerSecond: bps });
            } catch (_) {
                recorder = new MediaRecorder(stream);
            }
            const actualMime = recorder.mimeType || mime || 'video/webm';
            const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
            const chunks = [];
            recorder.ondataavailable = e => { if (e.data && e.data.size > 0) chunks.push(e.data); };

            const doneP = new Promise(resolve => { recorder.onstop = () => resolve(new Blob(chunks, { type: actualMime })); });
            recorder.start(250);

            const startTs = performance.now();
            await new Promise(resolve => {
                const tick = (now) => {
                    const t = (now - startTs) / 1000;
                    const cur = getCutAtTime(Math.min(t, totalDur));
                    drawSlideToCanvas(recCanvas, cur.idx, cur.progress, cur.text);
                    const pct = Math.min(99, Math.round((t / Math.max(1, totalDur)) * 100));
                    if (btn) btn.textContent = `🔴 렌더링 중... (${pct}%)`;
                    if (t >= totalDur) { resolve(); return; }
                    requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
            });

            recorder.stop();
            const blob = await doneP;
            const dlUrl = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = dlUrl;
            a.download = `longform_s${String(STATE.styleNum).padStart(2, '0')}_${STATE.appliedDubLang}_${Date.now()}.${ext}`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(dlUrl), 4000);
            lfToast(`🎉 ${W}×${H} 롱폼 영상(.${ext})이 다운로드되었습니다!`);
        } catch (err) {
            lfToast(`⚠️ 영상 렌더링 오류: ${err && err.message ? err.message : '오류'}`);
        } finally {
            try { if (audioCtx) await audioCtx.close(); } catch (_) {}
            STATE.recording = false;
            if (btn) { btn.disabled = false; btn.textContent = origHtml || '🔴 롱폼 영상 생성 (.mp4/.webm)'; }
        }
    }

    function lfCopySafe(text, okMsg) {
        const s = String(text || '').trim();
        if (!s) return lfToast('복사할 내용이 없습니다.');
        const legacy = () => {
            try {
                const ta = document.createElement('textarea');
                ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
                document.body.appendChild(ta); ta.select(); document.execCommand('copy'); document.body.removeChild(ta);
                lfToast(okMsg || '복사되었습니다!');
            } catch (_) { lfToast('복사에 실패했습니다.'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(s).then(() => lfToast(okMsg || '복사되었습니다!')).catch(legacy);
        } else legacy();
    }

    function syncKoreanSnapshotIfKo() {
        if (STATE.appliedDubLang === 'ko' && STATE.plan) {
            STATE.originalKoreanPlan = JSON.parse(JSON.stringify(STATE.plan));
        }
    }

    // -------------------------------------------------------------------------
    // UI Mounting & Dynamic Panel Renders
    // -------------------------------------------------------------------------
    function renderStylesGrid() {
        const grid = document.getElementById('lf-web-style-grid');
        if (!grid) return;
        const q = String(STATE.searchQuery || '').trim().toLowerCase();
        const filtered = LF_STYLES.filter(s => {
            if (STATE.activeCategory === 'featured' && !s.featured) return false;
            if (STATE.activeCategory !== 'all' && STATE.activeCategory !== 'featured' && s.category !== STATE.activeCategory) return false;
            if (q) {
                const numStr = String(s.num).padStart(2, '0');
                return numStr.includes(q) || s.name.toLowerCase().includes(q) || s.desc.toLowerCase().includes(q);
            }
            return true;
        });
        grid.innerHTML = filtered.map(s => {
            const act = s.num === STATE.styleNum;
            return `
                <button type="button" onclick="window.lfWebSelectStyle(${s.num})" class="text-left rounded-xl overflow-hidden border-2 transition cursor-pointer min-w-0 ${act ? 'border-amber-400 ring-2 ring-amber-300/60 shadow-sm' : 'border-slate-200 hover:border-blue-400'}">
                    <div class="px-2.5 py-2 flex items-center justify-between" style="background:linear-gradient(135deg,${s.bg},${s.bg2});">
                        <span class="px-1.5 py-0.5 rounded text-[10px] font-black" style="background:${s.accent};color:${isDarkHex(s.accent) ? '#fff' : '#111827'};">#${String(s.num).padStart(2, '0')}</span>
                        <span class="w-2.5 h-2.5 rounded-full" style="background:${s.accent2};"></span>
                    </div>
                    <div class="p-2 bg-white">
                        <div class="text-xs font-black text-slate-900 truncate">${lfEsc(s.name)}</div>
                        <div class="text-[10.5px] text-slate-500 truncate mt-0.5">${lfEsc(s.desc)}</div>
                    </div>
                </button>
            `;
        }).join('');
    }

    function renderCutSheetPanel() {
        const listEl = document.getElementById('lf-web-cuts-list');
        const metaEl = document.getElementById('lf-web-cuts-meta');
        const titleInp = document.getElementById('lf-web-plan-title');
        if (!listEl || !STATE.plan) return;
        const cuts = STATE.plan.cuts || [];
        const total = getTotalDuration();
        if (metaEl) metaEl.textContent = `${(STATE.plan.chapters || []).length}챕터 · ${cuts.length}컷 · 예상 ${Math.floor(total / 60)}분 ${Math.round(total % 60)}초`;
        if (titleInp && titleInp.value !== STATE.plan.title) titleInp.value = STATE.plan.title || '';

        listEl.innerHTML = cuts.map((c, i) => `
            <div class="p-3 rounded-xl border-2 transition ${i === STATE.activeCutIdx ? 'border-[#003891] bg-blue-50/40' : 'border-slate-200 bg-white'} space-y-2 min-w-0">
                <div class="flex flex-wrap items-center justify-between gap-1.5">
                    <div class="flex items-center gap-1.5 min-w-0">
                        <span class="px-2 py-0.5 rounded-md bg-[#0B2545] text-white text-[11px] font-black">#${i + 1}</span>
                        <span class="text-[11px] font-bold text-slate-600 truncate">${lfEsc(c.chapter_title || '')}</span>
                    </div>
                    <div class="flex flex-wrap items-center gap-1">
                        <button type="button" onclick="window.lfWebSelectCut(${i})" class="px-2 py-1 rounded-lg bg-[#003891] text-white text-[11px] font-extrabold cursor-pointer">👁️ 미리보기</button>
                        <label class="px-2 py-1 rounded-lg ${c.photo_url ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'} hover:bg-emerald-200 text-[11px] font-extrabold cursor-pointer">
                            📷 ${c.photo_url ? '사진변경' : '사진'}
                            <input type="file" accept="image/*" class="hidden" onchange="window.lfWebUploadCutPhoto(${i}, this)" />
                        </label>
                        <button type="button" onclick="window.lfWebMoveCut(${i}, -1)" class="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">↑</button>
                        <button type="button" onclick="window.lfWebMoveCut(${i}, 1)" class="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">↓</button>
                        <button type="button" onclick="window.lfWebDelCut(${i})" class="px-1.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold cursor-pointer">✕</button>
                    </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    <select onchange="window.lfWebEditCut(${i}, 'layout', this.value)" class="rounded-lg border-slate-300 text-xs font-bold p-1.5 bg-white">
                        ${LF_LAYOUTS.map(lo => `<option value="${lo.id}" ${lo.id === c.layout ? 'selected' : ''}>${lfEsc(lo.label)}</option>`).join('')}
                    </select>
                    <input type="text" value="${lfEsc(c.badge || '')}" oninput="window.lfWebEditCut(${i}, 'badge', this.value)" placeholder="상단 배지" class="rounded-lg border-slate-300 text-xs p-1.5" />
                </div>
                <input type="text" value="${lfEsc(c.headline || '')}" oninput="window.lfWebEditCut(${i}, 'headline', this.value)" placeholder="컷 헤드라인 (22자 권장)" class="w-full rounded-lg border-slate-300 text-xs font-black p-1.5" />
                <input type="text" value="${lfEsc(c.subline || '')}" oninput="window.lfWebEditCut(${i}, 'subline', this.value)" placeholder="보조 설명" class="w-full rounded-lg border-slate-300 text-xs p-1.5" />
                <textarea rows="2" oninput="window.lfWebEditCut(${i}, 'items', this.value)" placeholder="핵심 항목 (줄바꿈으로 구분)" class="w-full rounded-lg border-slate-300 text-xs p-1.5">${lfEsc((c.items || []).join('\n'))}</textarea>
                <textarea rows="2" oninput="window.lfWebEditCut(${i}, 'narration', this.value)" placeholder="AI 성우 내레이션 대사" class="w-full rounded-lg border-blue-200 bg-blue-50/40 text-xs p-1.5">${lfEsc(c.narration || '')}</textarea>
            </div>
        `).join('');
    }

    function renderAuditPanel() {
        const box = document.getElementById('lf-web-audit-box');
        if (!box || !STATE.audit) return;
        const a = STATE.audit;
        box.innerHTML = `
            <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div class="text-xs font-black text-[#0B2545]">⑤-1 렌더링 전 6대 자가검수 <span class="ml-1 px-2 py-0.5 rounded-full ${a.score === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${a.score}점 (${a.passed}/${a.total} 통과)</span></div>
                <div class="flex gap-1.5">
                    <button type="button" onclick="window.lfWebRunAudit(false)" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-extrabold cursor-pointer">🔍 다시 검수</button>
                    <button type="button" onclick="window.lfWebRunAudit(true)" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black cursor-pointer">🪄 1클릭 자동 교정</button>
                </div>
            </div>
            ${a.fixes && a.fixes.length ? `<div class="mb-2 px-2.5 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">✨ 자동 교정 적용: ${lfEsc(a.fixes.join(' · '))}</div>` : ''}
            <div class="space-y-1.5">
                ${a.checks.map(ch => `
                    <div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-0.5 sm:gap-2 text-[11px] px-2.5 py-1.5 rounded-lg ${ch.ok ? 'bg-emerald-50/60 text-emerald-900' : 'bg-amber-50 text-amber-900'}">
                        <span class="font-extrabold shrink-0">${ch.ok ? '✅' : '⚠️'} ${lfEsc(ch.title)}</span>
                        <span class="sm:text-right opacity-85 pl-5 sm:pl-0 break-words">${lfEsc(ch.msg)}</span>
                    </div>
                `).join('')}
            </div>
        `;
    }

    function renderCanvasPreview() {
        const canvas = document.getElementById('lf-web-canvas');
        if (!canvas || !STATE.plan) return;
        const isVert = STATE.aspect === '9x16';
        canvas.width = isVert ? 720 : 1280;
        canvas.height = isVert ? 1280 : 720;
        canvas.className = isVert
            ? 'w-full max-w-[260px] mx-auto aspect-[9/16] rounded-xl bg-slate-950 block shadow-lg'
            : 'w-full aspect-video rounded-xl bg-slate-950 block shadow-lg';
        const cur = STATE.plan.cuts[STATE.activeCutIdx] || STATE.plan.cuts[0];
        drawSlideToCanvas(canvas, STATE.activeCutIdx, 0.35, cur ? cur.narration : '');
        const idxLbl = document.getElementById('lf-web-cut-counter');
        if (idxLbl) idxLbl.textContent = `${STATE.activeCutIdx + 1} / ${STATE.plan.cuts.length}`;
        const chTa = document.getElementById('lf-web-chapters-ta');
        if (chTa) chTa.value = buildYoutubeChaptersText();
    }

    function renderAllDynamicPanels() {
        renderStylesGrid();
        renderCutSheetPanel();
        renderAuditPanel();
        renderCanvasPreview();
        const dlBtn = document.getElementById('lf-web-dub-mp3-btn');
        if (dlBtn) dlBtn.classList.toggle('hidden', !STATE.dubAudioBlob);
        const aud = document.getElementById('lf-web-dub-audio');
        if (aud) {
            if (STATE.dubAudioUrl) { aud.src = STATE.dubAudioUrl; aud.classList.remove('hidden'); }
            else { aud.pause(); aud.removeAttribute('src'); aud.load(); aud.classList.add('hidden'); }
        }
        const restBtn = document.getElementById('lf-web-dub-restore-btn');
        if (restBtn) restBtn.classList.toggle('hidden', STATE.appliedDubLang === 'ko');
    }

    async function mountLongformStudioTool(mountId) {
        const root = document.getElementById(mountId || 'bs-longform-mount');
        if (!root) return;
        await ensurePostsLoaded();

        const styleObj = getStyle(STATE.styleNum);
        const sortedPosts = [...STATE.allPosts].sort((a, b) => Number(b.propNo || 0) - Number(a.propNo || 0)).slice(0, 120);

        root.innerHTML = `
            <div class="space-y-4 overflow-x-hidden min-w-0">
                <!-- Header Banner -->
                <div class="bg-gradient-to-r from-[#0B2545] via-[#0F2F5E] to-[#1E1B4B] text-white p-5 rounded-2xl border border-blue-900/50 shadow-md">
                    <div class="flex flex-wrap items-center justify-between gap-3">
                        <div class="min-w-0">
                            <div class="text-[11px] font-black tracking-wider text-amber-300">HOMEPAGE LONG-FORM PRO · 89 STYLES + 16-LANGUAGE DUBBING</div>
                            <h3 class="text-lg sm:text-xl font-black mt-0.5">📚 89스타일 롱폼 자동화 &amp; 16개국 AI 다국어 더빙 스튜디오</h3>
                            <p class="text-xs sm:text-sm text-blue-100 mt-1">① 번호 스타일 선택(#01~#89) → ② 주제 1줄로 챕터·컷시트 자동 설계 → ③ 컷시트 수정 → ④ 첫 페이지 즉시 미리보기 → ⑤ 6대 자가검수 &amp; 16개국 더빙·MP4 완성 (브라우저 ₩0)</p>
                        </div>
                        <div class="flex flex-wrap gap-1.5">
                            <button type="button" onclick="window.lfWebSetAspect('16x9')" id="lf-web-asp-16x9" class="px-3 py-1.5 rounded-lg bg-amber-400 text-slate-950 font-black text-xs cursor-pointer">🖥️ 16:9 유튜브 롱폼</button>
                            <button type="button" onclick="window.lfWebSetAspect('9x16')" id="lf-web-asp-9x16" class="px-3 py-1.5 rounded-lg bg-white/15 text-white font-bold text-xs cursor-pointer">📱 9:16 쇼츠·릴스</button>
                        </div>
                    </div>
                </div>

                <!-- Step 1: 89 Style Picker -->
                <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 min-w-0">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                        <div class="text-sm font-black text-[#0B2545]">① 89가지 번호별 디자인 스타일 선택 <span id="lf-web-active-style-badge" class="ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-xs">#${String(styleObj.num).padStart(2, '0')} ${lfEsc(styleObj.name)}</span></div>
                        <div class="flex flex-wrap items-center gap-1.5">
                            <input type="number" id="lf-web-jump-num" min="1" max="89" placeholder="#번호 (1~89)" class="w-28 rounded-lg border-slate-300 text-xs font-bold p-1.5" />
                            <button type="button" onclick="window.lfWebJumpNum()" class="px-2.5 py-1.5 rounded-lg bg-[#0B2545] text-white text-xs font-extrabold cursor-pointer">이동</button>
                            <input type="text" id="lf-web-style-search" oninput="window.lfWebSearchStyles(this.value)" placeholder="스타일 검색 (예: 수묵, 카톡, 팝업북, 부동산)" class="w-48 sm:w-56 rounded-lg border-slate-300 text-xs p-1.5" />
                        </div>
                    </div>
                    <div class="flex flex-wrap gap-1.5">
                        ${LF_CATEGORIES.map(c => `<button type="button" data-lf-cat="${c.id}" onclick="window.lfWebSetCat('${c.id}')" class="px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${c.id === STATE.activeCategory ? 'bg-[#003891] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">${lfEsc(c.label)}</button>`).join('')}
                    </div>
                    <div id="lf-web-style-grid" class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-[230px] overflow-y-auto p-0.5"></div>
                </div>

                <!-- Step 2: 1-Line Topic + Listing Data Hook -->
                <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 min-w-0">
                    <div class="text-sm font-black text-[#0B2545]">② 주제 한 줄 → 챕터별 대본 &amp; 컷시트(Cut Sheet) 자동 설계</div>
                    <div class="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
                        <input type="text" id="lf-web-topic" value="${lfEsc(STATE.topic)}" placeholder="예: 권리금 없는 상가 계약하려다 겪은 실화 / 대구 수성구 공실 탈출 전략" class="lg:col-span-6 rounded-xl border-slate-300 text-sm font-bold p-2.5" />
                        <select id="lf-web-prop-select" onchange="window.lfWebSelectProp(this.value)" class="lg:col-span-4 rounded-xl border-slate-300 text-xs font-bold p-2.5 bg-slate-50">
                            <option value="">🏢 (선택) 최가네 실매물 사진 연동 안 함 — 전체 대구 통계만 반영</option>
                            ${sortedPosts.map(m => `<option value="${lfEsc(m.id)}">#${lfEsc(m.propNo)} | ${lfEsc((m.address || '').replace(/^대구광역시\s*/, ''))} | ${lfEsc((m.title || '').slice(0, 24))}</option>`).join('')}
                        </select>
                        <button type="button" id="lf-web-gen-btn" onclick="window.lfWebGenerate()" class="lg:col-span-2 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#003891] to-[#0B2545] hover:from-blue-700 hover:to-slate-900 text-white font-black text-xs sm:text-sm cursor-pointer shadow-xs">✨ 챕터·컷시트 자동 설계</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span class="font-extrabold text-slate-500">빠른 예시:</span>
                        <button type="button" onclick="window.lfWebQuickTopic('대구 수성구·중구 무권리 상가 창업 실전 가이드', 21)" class="px-2.5 py-1 rounded-full bg-blue-50 text-[#003891] font-bold cursor-pointer">#21 대구 무권리 상가 가이드</button>
                        <button type="button" onclick="window.lfWebQuickTopic('권리금 없는 상가 계약하려다 겪은 카톡 실화', 44)" class="px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 font-bold cursor-pointer">#44 카톡 실화</button>
                        <button type="button" onclick="window.lfWebQuickTopic('2026년 자영업자 상가 임대차 보호법 핵심 정리', 1)" class="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 font-bold cursor-pointer">#01 이슈 리포트</button>
                        <button type="button" onclick="window.lfWebQuickTopic('초보 창업자가 꼭 알아야 할 상권 분석 5단계', 76)" class="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 font-bold cursor-pointer">#76 팝업북 가이드</button>
                    </div>
                </div>

                <!-- Step 3~6 Split Workspace -->
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start min-w-0">
                    <!-- Left: Step 3 Cut Sheet Editor (6 cols) -->
                    <div class="lg:col-span-6 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 min-w-0">
                        <div class="flex flex-wrap items-center justify-between gap-2">
                            <div class="text-sm font-black text-[#0B2545]">③ 컷시트(Cut Sheet) 편집 <span id="lf-web-cuts-meta" class="ml-1 text-xs font-bold text-slate-500"></span></div>
                            <div class="flex gap-1.5">
                                <button type="button" onclick="window.lfWebAddCut()" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-extrabold cursor-pointer">+ 컷 추가</button>
                                <button type="button" onclick="window.lfWebCopyScript()" class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#003891] text-xs font-extrabold cursor-pointer">📋 전체 대본 복사</button>
                            </div>
                        </div>
                        <input type="text" id="lf-web-plan-title" oninput="window.lfWebEditTitle(this.value)" placeholder="유튜브 영상 제목" class="w-full rounded-xl border-slate-300 bg-slate-50 text-xs sm:text-sm font-black p-2" />
                        <div id="lf-web-cuts-list" class="space-y-2.5 max-h-[820px] overflow-y-auto pr-1"></div>
                    </div>

                    <!-- Right: Step 4 Preview + Step 5 Audit + Step 6 16-Lang Dubbing & Render (6 cols) -->
                    <div class="lg:col-span-6 space-y-4 min-w-0">
                        <!-- Step 4: Instant High-Res Preview -->
                        <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 min-w-0">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                                <div class="text-sm font-black text-[#0B2545]">④ 첫 페이지 / 선택 컷 즉시 미리보기</div>
                                <div class="flex items-center gap-1.5">
                                    <button type="button" onclick="window.lfWebSelectCut('prev')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">⏮ 이전</button>
                                    <span id="lf-web-cut-counter" class="text-xs font-black text-slate-700 px-1">1 / 6</span>
                                    <button type="button" onclick="window.lfWebSelectCut('next')" class="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">다음 ⏭</button>
                                    <button type="button" onclick="window.lfWebDownloadThumb()" class="px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black cursor-pointer">🖼️ 썸네일 PNG</button>
                                </div>
                            </div>
                            <canvas id="lf-web-canvas" width="1280" height="720" class="w-full aspect-video rounded-xl bg-slate-950 block shadow-lg"></canvas>
                            <div id="lf-web-time-lbl" class="text-[11px] font-bold text-slate-500 text-center">위 ①번에서 다른 스타일 번호(#01→#02→#44→#76→#87)를 클릭하면 대본 그대로 스타일만 즉시 전환됩니다!</div>
                        </div>

                        <!-- Step 5: 6-Rule Audit -->
                        <div id="lf-web-audit-box" class="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs min-w-0"></div>

                        <!-- Step 6: 16-Language Dubbing + Full MP4/WebM Export -->
                        <div class="bg-gradient-to-br from-slate-900 to-[#0B2545] text-white p-4 rounded-2xl border border-slate-700 space-y-3 min-w-0">
                            <div class="text-sm font-black text-amber-300">⑤-2 🌍 16개국 AI 다국어 더빙 · BGM · 롱폼 영상 자동 완성</div>

                            <div class="bg-indigo-500/20 border border-indigo-400/40 rounded-xl p-3 space-y-2">
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <select id="lf-web-dub-lang" onchange="window.lfWebSetDubLang(this.value)" class="flex-1 min-w-[155px] rounded-lg bg-slate-900 border border-indigo-400/50 text-white text-xs font-extrabold px-2.5 py-2">
                                        ${LF_DUB_LANGUAGES.map(l => `<option value="${l.code}">${l.flag} ${lfEsc(l.name)} (${lfEsc(l.native)})</option>`).join('')}
                                    </select>
                                    <button type="button" id="lf-web-dub-btn" onclick="window.lfWebRunDub()" class="px-3 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-400 hover:to-sky-400 text-white font-black text-xs cursor-pointer">🎙️ 선택 언어 AI 음성·더빙 MP3 생성</button>
                                </div>
                                <div class="flex flex-wrap items-center gap-1.5">
                                    <button type="button" id="lf-web-dub-mp3-btn" onclick="window.lfWebDownloadDubMp3()" class="hidden px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-xs cursor-pointer">🎵 유튜브 오디오(.mp3) 저장</button>
                                    <button type="button" onclick="window.lfWebDownloadSrt()" class="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer">📝 자막(.srt) 저장</button>
                                    <button type="button" id="lf-web-dub-restore-btn" onclick="window.lfWebRestoreKorean()" class="hidden px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-xs cursor-pointer">🇰🇷 한국어 복원</button>
                                </div>
                                <label class="inline-flex items-center gap-1.5 text-[11px] text-indigo-100 cursor-pointer select-none">
                                    <input type="checkbox" checked onchange="window.lfWebSetDubScreen(this.checked)" class="rounded border-indigo-400 text-indigo-400" />
                                    <span>화면 슬라이드 제목·설명·항목도 번역 언어로 전환 (마지막 법정 표기 컷은 한국어 유지)</span>
                                </label>
                                <div id="lf-web-dub-status" class="text-[11px] font-bold text-sky-200 empty:hidden"></div>
                                <audio id="lf-web-dub-audio" controls class="hidden w-full h-9"></audio>
                            </div>

                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <select onchange="window.lfWebSetBgm(this.value)" class="rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold p-2">
                                    ${LF_BGM_PRESETS.map(b => `<option value="${b.id}" ${b.id === STATE.bgmPreset ? 'selected' : ''}>${lfEsc(b.label)}</option>`).join('')}
                                </select>
                                <select onchange="window.lfWebSetQuality(this.value)" class="rounded-lg bg-slate-800 border border-slate-600 text-white text-xs font-bold p-2">
                                    <option value="hd" selected>⚡ 1280×720 HD (빠른 생성 · 권장)</option>
                                    <option value="fhd">💎 1920×1080 Full HD (고화질)</option>
                                </select>
                            </div>

                            <div class="grid grid-cols-2 gap-2">
                                <button type="button" id="lf-web-play-btn" onclick="window.lfWebTogglePlay()" class="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white font-black text-xs sm:text-sm cursor-pointer">▶ 롱폼 미리보기 재생</button>
                                <button type="button" id="lf-web-rec-btn" onclick="window.lfWebRecordVideo()" class="py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm cursor-pointer shadow-md">🔴 롱폼 영상 생성 (.mp4/.webm)</button>
                            </div>

                            <div class="space-y-1">
                                <div class="flex items-center justify-between text-[11px]">
                                    <span class="font-extrabold text-blue-200">📑 유튜브 설명란 챕터 타임스탬프</span>
                                    <button type="button" onclick="window.lfWebCopyChapters()" class="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white font-bold cursor-pointer">📋 복사</button>
                                </div>
                                <textarea id="lf-web-chapters-ta" rows="3" readonly class="w-full rounded-lg bg-slate-950/70 border border-slate-700 text-[11px] font-mono text-slate-200 p-2"></textarea>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;

        STATE.mounted = true;
        if (!STATE.plan) {
            STATE.plan = buildLocalLongformPlan(STATE.topic, STATE.numChapters, styleObj, null);
            STATE.originalKoreanPlan = JSON.parse(JSON.stringify(STATE.plan));
            runSelfCheck(false);
        }
        renderAllDynamicPanels();
    }

    // Global Window Bindings (clean — zero generic global pollution)
    window.mountLongformStudioTool = mountLongformStudioTool;
    window.lfWebStopPlay = stopPlayback;
    window.lfWebSelectStyle = (num) => {
        const s = getStyle(num);
        STATE.styleNum = s.num;
        const badge = document.getElementById('lf-web-active-style-badge');
        if (badge) badge.textContent = `#${String(s.num).padStart(2, '0')} ${s.name}`;
        renderStylesGrid();
        renderCanvasPreview();
    };
    window.lfWebSetCat = (cat) => {
        STATE.activeCategory = cat;
        document.querySelectorAll('[data-lf-cat]').forEach(b => {
            const act = b.getAttribute('data-lf-cat') === cat;
            b.className = `px-2.5 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition ${act ? 'bg-[#003891] text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`;
        });
        renderStylesGrid();
    };
    window.lfWebSearchStyles = (q) => { STATE.searchQuery = q; renderStylesGrid(); };
    window.lfWebJumpNum = () => {
        const v = (document.getElementById('lf-web-jump-num') || {}).value;
        if (v) { STATE.activeCategory = 'all'; window.lfWebSelectStyle(v); }
    };
    window.lfWebSetAspect = (asp) => {
        STATE.aspect = asp === '9x16' ? '9x16' : '16x9';
        const b16 = document.getElementById('lf-web-asp-16x9');
        const b9 = document.getElementById('lf-web-asp-9x16');
        if (b16) b16.className = `px-3 py-1.5 rounded-lg text-xs cursor-pointer ${STATE.aspect === '16x9' ? 'bg-amber-400 text-slate-950 font-black' : 'bg-white/15 text-white font-bold'}`;
        if (b9) b9.className = `px-3 py-1.5 rounded-lg text-xs cursor-pointer ${STATE.aspect === '9x16' ? 'bg-amber-400 text-slate-950 font-black' : 'bg-white/15 text-white font-bold'}`;
        renderCanvasPreview();
    };
    window.lfWebSelectProp = (id) => { STATE.selectedPropId = id; };
    window.lfWebGenerate = generatePlan;
    window.lfWebQuickTopic = (topic, sNum) => {
        const inp = document.getElementById('lf-web-topic');
        if (inp) inp.value = topic;
        STATE.topic = topic;
        if (sNum) window.lfWebSelectStyle(sNum);
        generatePlan();
    };
    window.lfWebEditTitle = (val) => {
        if (!STATE.plan) return;
        STATE.plan.title = String(val || '');
        syncKoreanSnapshotIfKo();
    };
    window.lfWebSelectCut = (idx) => {
        if (!STATE.plan || !STATE.plan.cuts.length) return;
        let next = idx;
        if (idx === 'prev') next = STATE.activeCutIdx - 1;
        else if (idx === 'next') next = STATE.activeCutIdx + 1;
        STATE.activeCutIdx = Math.max(0, Math.min(STATE.plan.cuts.length - 1, Number(next) || 0));
        renderCutSheetPanel();
        renderCanvasPreview();
    };
    window.lfWebEditCut = (i, field, val) => {
        if (!STATE.plan || !STATE.plan.cuts[i]) return;
        if (field === 'items') STATE.plan.cuts[i].items = String(val || '').split('\n').map(x => x.trim()).filter(Boolean);
        else STATE.plan.cuts[i][field] = val;
        if (field === 'narration') {
            STATE.plan.cuts[i].duration = Math.max(3.5, Math.min(15.0, Math.round((String(val || '').length / 5.5) * 10) / 10));
            const metaEl = document.getElementById('lf-web-cuts-meta');
            const total = getTotalDuration();
            if (metaEl) metaEl.textContent = `${(STATE.plan.chapters || []).length}챕터 · ${STATE.plan.cuts.length}컷 · 예상 ${Math.floor(total / 60)}분 ${Math.round(total % 60)}초`;
        }
        syncKoreanSnapshotIfKo();
        if (i === STATE.activeCutIdx) renderCanvasPreview();
    };
    window.lfWebUploadCutPhoto = (i, inputEl) => {
        const file = inputEl && inputEl.files && inputEl.files[0];
        if (!file || !STATE.plan || !STATE.plan.cuts[i]) return;
        const reader = new FileReader();
        reader.onload = async () => {
            const dataUrl = String(reader.result || '');
            if (!dataUrl) return;
            await loadCorsPhoto(dataUrl);
            STATE.plan.cuts[i].photo_url = dataUrl;
            STATE.plan.cuts[i].layout = 'photo_showcase';
            syncKoreanSnapshotIfKo();
            STATE.activeCutIdx = i;
            renderCutSheetPanel();
            renderCanvasPreview();
            lfToast(`🖼️ #${i + 1} 컷에 사진이 적용되었습니다!`);
        };
        reader.readAsDataURL(file);
        inputEl.value = '';
    };
    window.lfWebMoveCut = (i, dir) => {
        if (!STATE.plan) return;
        const j = i + dir;
        if (j < 0 || j >= STATE.plan.cuts.length) return;
        const tmp = STATE.plan.cuts[i]; STATE.plan.cuts[i] = STATE.plan.cuts[j]; STATE.plan.cuts[j] = tmp;
        STATE.activeCutIdx = j;
        syncKoreanSnapshotIfKo();
        renderCutSheetPanel();
        renderCanvasPreview();
    };
    window.lfWebDelCut = (i) => {
        if (!STATE.plan || STATE.plan.cuts.length <= 2) return lfToast('최소 2컷은 유지해야 합니다.');
        STATE.plan.cuts.splice(i, 1);
        STATE.activeCutIdx = Math.max(0, Math.min(STATE.activeCutIdx, STATE.plan.cuts.length - 1));
        syncKoreanSnapshotIfKo();
        renderAllDynamicPanels();
    };
    window.lfWebAddCut = () => {
        if (!STATE.plan) return;
        const last = STATE.plan.cuts[STATE.plan.cuts.length - 1] || { chapter_idx: 0, chapter_title: '추가 챕터' };
        STATE.plan.cuts.push({
            id: `cut_${Date.now()}`, chapter_idx: last.chapter_idx, chapter_title: last.chapter_title,
            layout: 'key_points', badge: `POINT ${STATE.plan.cuts.length + 1}`, headline: '추가 핵심 포인트',
            subline: '설명을 입력하세요', items: ['핵심 1', '핵심 2', '핵심 3'],
            narration: '추가로 꼭 확인해야 할 핵심 내용을 정리해 드립니다.', duration: 6.5, photo_url: ''
        });
        STATE.activeCutIdx = STATE.plan.cuts.length - 1;
        syncKoreanSnapshotIfKo();
        renderAllDynamicPanels();
    };
    window.lfWebRunAudit = (autoFix) => {
        runSelfCheck(Boolean(autoFix));
        syncKoreanSnapshotIfKo();
        renderAllDynamicPanels();
        if (autoFix) lfToast(`🪄 자동 교정 완료! 검수 점수: ${STATE.audit.score}점 (${STATE.audit.passed}/${STATE.audit.total})`);
    };
    window.lfWebSetDubLang = (lc) => { STATE.dubLang = lc; };
    window.lfWebSetDubScreen = (chk) => { STATE.dubTranslateScreen = Boolean(chk); };
    window.lfWebRunDub = runLongformMultilingualDub;
    window.lfWebDownloadDubMp3 = () => {
        if (!STATE.dubAudioBlob) return lfToast('먼저 다국어 AI 더빙 MP3를 생성해 주세요.');
        const audioCode = STATE.dubAudioLang || STATE.appliedDubLang || 'ko';
        const dlUrl = URL.createObjectURL(STATE.dubAudioBlob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = `youtube_longform_audio_${audioCode}.mp3`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
        lfToast(`🎵 유튜브 다국어 오디오 트랙(${audioCode}.mp3)이 저장되었습니다!`);
    };
    window.lfWebDownloadSrt = () => {
        const blob = new Blob([buildSrtText()], { type: 'text/plain;charset=utf-8' });
        const dlUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = dlUrl;
        a.download = `longform_${STATE.appliedDubLang}.srt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(dlUrl), 3000);
        lfToast('📝 자막 파일(.srt)이 저장되었습니다!');
    };
    window.lfWebRestoreKorean = () => {
        if (!STATE.originalKoreanPlan) return;
        stopPlayback();
        STATE.plan = JSON.parse(JSON.stringify(STATE.originalKoreanPlan));
        STATE.dubLang = 'ko';
        STATE.appliedDubLang = 'ko';
        STATE.dubAudioLang = 'ko';
        if (STATE.dubAudioUrl) URL.revokeObjectURL(STATE.dubAudioUrl);
        STATE.dubAudioBlob = null;
        STATE.dubAudioBuffer = null;
        STATE.dubAudioUrl = '';
        STATE.dubAudioDur = 0;
        const sel = document.getElementById('lf-web-dub-lang');
        if (sel) sel.value = 'ko';
        const stEl = document.getElementById('lf-web-dub-status');
        if (stEl) stEl.textContent = '🇰🇷 한국어 원본 컷시트로 복원되었습니다.';
        runSelfCheck(false);
        renderAllDynamicPanels();
        lfToast('🇰🇷 한국어 원본 컷시트로 복원했습니다.');
    };
    window.lfWebDownloadThumb = () => {
        if (!STATE.plan) return;
        const cv = document.createElement('canvas');
        cv.width = 1280; cv.height = 720;
        drawSlideToCanvas(cv, 0, 0.5, '');
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = `youtube_thumbnail_s${String(STATE.styleNum).padStart(2, '0')}.png`;
        a.click();
        lfToast('🖼️ 16:9 유튜브 썸네일 PNG를 저장했습니다!');
    };
    window.lfWebCopyScript = () => {
        if (!STATE.plan) return;
        const txt = STATE.plan.cuts.map((c, i) => `[컷 ${i + 1} · ${c.chapter_title}]\n${c.narration}`).join('\n\n');
        lfCopySafe(txt, '📋 전체 대본이 복사되었습니다!');
    };
    window.lfWebCopyChapters = () => {
        lfCopySafe(buildYoutubeChaptersText(), '📋 유튜브 챕터 타임스탬프가 복사되었습니다!');
    };
    window.lfWebSetBgm = (id) => { STATE.bgmPreset = id; };
    window.lfWebSetQuality = (q) => { STATE.quality = q === 'fhd' ? 'fhd' : 'hd'; };
    window.lfWebTogglePlay = togglePreviewPlay;
    window.lfWebRecordVideo = recordAndDownloadVideo;
})();
