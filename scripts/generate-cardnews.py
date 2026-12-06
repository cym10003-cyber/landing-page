#!/usr/bin/env python3
"""
최가네부동산공인중개사사무소 인스타(4:5) · 네이버 블로그(1:1) 카드뉴스 초고속 자동 생성기
- AI 한도 소모 0 / 실행 시간 약 3~5초 (Headless Chrome + Playwright)
- Pretendard 한글 폰트 네이티브 적용 (굵기·가독성 최적화, word-break: keep-all)
- data/posts.json 원본에서 공인중개사법 표시·광고 의무 기재사항(18~19종) 100% 자동 반영 (오타·누락 방지)
- 인스타 4:5 (1080x1350) 8장 + 블로그 1:1 (1080x1080) 8장 + SNS 캡션 동시 생성

사용법:
    python3 scripts/generate-cardnews.py 1820
    python3 scripts/generate-cardnews.py 1820 --listing-only
    python3 scripts/generate-cardnews.py 5563 --formats 4x5,1x1
    python3 scripts/generate-cardnews.py --list
"""

from __future__ import annotations

import argparse
import base64
import html
import json
import mimetypes
import os
import re
import shutil
import sys
import time
from pathlib import Path
from typing import Any


REPO_DIR = Path(__file__).resolve().parent.parent
ASSETS_DIR = REPO_DIR.parent / "landing-page-assets"
POSTS_JSON = REPO_DIR / "data" / "posts.json"
ASSETS_POSTS_JSON = ASSETS_DIR / "data" / "posts.json"
DEFAULT_OUT_BASE = REPO_DIR / "output" / "cardnews"

BROKER_INFO = {
    "office": "최가네부동산공인중개사사무소",
    "short_office": "최가네부동산",
    "rep": "최이명",
    "phone": "010-3548-4000",
    "tel": "053-746-7114",
    "address": "대구광역시 수성구 수성동1가 72-3번지",
    "reg_no": "27260-2024-00085",
    "reg_no_full": "제27260-2024-00085호",
    "auction_reg": "12-25-21",
    "website": "choi114.com",
    "insta": "@cym10003",
    "blog_name": "최가네부동산로그",
    "trust_line1": "대구지방고용노동청 · 대형법인 ·",
    "trust_line2": "병의원 · 대형학원 다수 중개 실적",
}

PRICE_KEYWORDS = ("보증금", "월세", "매매가", "관리비", "권리금", "분양가", "전세가")


def load_posts() -> list[dict[str, Any]]:
    src = POSTS_JSON if POSTS_JSON.exists() else ASSETS_POSTS_JSON
    if not src.exists():
        raise FileNotFoundError(f"posts.json을 찾을 수 없습니다: {src}")
    with src.open("r", encoding="utf-8-sig") as f:
        data = json.load(f)
    return data if isinstance(data, list) else data.get("posts", [])


def extract_listing_no(post: dict[str, Any]) -> str:
    text = f"{post.get('title', '')}\n{post.get('content', '')}"
    m = re.search(r"매물번호\s*[:：]\s*(\d+)", text)
    return m.group(1) if m else ""


def find_listing(posts: list[dict[str, Any]], listing_no: str) -> dict[str, Any]:
    target = str(listing_no).strip()
    for p in posts:
        if extract_listing_no(p) == target:
            return p
    raise ValueError(f"매물번호 {target}번을 posts.json에서 찾을 수 없습니다.")


def file_to_data_uri(path: Path) -> str:
    mime, _ = mimetypes.guess_type(str(path))
    mime = mime or "image/jpeg"
    b64 = base64.b64encode(path.read_bytes()).decode("ascii")
    return f"data:{mime};base64,{b64}"


def resolve_image_src(url: str) -> str:
    """로컬 landing-page-assets/images에 캐시된 파일이 있으면 Data URI로 즉시 로드(초고속·오프라인 안전)."""
    fname = url.split("/")[-1].split("?")[0]
    local_candidates = [
        ASSETS_DIR / "images" / fname,
        REPO_DIR / "images" / fname,
        REPO_DIR / fname,
    ]
    for c in local_candidates:
        if c.exists() and c.is_file():
            return file_to_data_uri(c)
    return url


def extract_images_with_meta(content: str) -> list[dict[str, str]]:
    imgs = []
    for alt, url in re.findall(r"!\[([^\]]*)\]\((https?://[^\)]+)\)", content):
        fname = url.split("/")[-1]
        imgs.append({"alt": alt, "url": url, "fname": fname, "src": resolve_image_src(url)})
    return imgs


def find_related_building_photos(
    posts: list[dict[str, Any]], post: dict[str, Any]
) -> dict[str, dict[str, str]]:
    """
    동일 좌표·동일 촬영일시의 공개 매물(예: 통건물 매매 매물)에 상호 블러 처리된 외관/주차장/화장실 사진이
    있는 경우 보조 사진으로 탐색한다. (--listing-only 옵션 시 미사용)
    """
    coords = post.get("coordinates")
    if not coords or len(coords) != 2:
        return {}
    my_id = post.get("id")
    my_imgs = extract_images_with_meta(post.get("content", ""))
    stamps = set()
    for im in my_imgs:
        m = re.search(r"(20\d{6}_\d{4})", im["fname"])
        if m:
            stamps.add(m.group(1))
    if not stamps:
        return {}

    related: dict[str, dict[str, str]] = {}
    for other in posts:
        if other.get("id") == my_id or other.get("isPrivate"):
            continue
        oc = other.get("coordinates")
        if not oc or len(oc) != 2:
            continue
        if abs(oc[0] - coords[0]) > 0.0005 or abs(oc[1] - coords[1]) > 0.0005:
            continue
        other_imgs = extract_images_with_meta(other.get("content", ""))
        matched_stamp = any(any(st in im["fname"] for st in stamps) for im in other_imgs)
        if not matched_stamp:
            continue
        other_no = extract_listing_no(other)
        for im in other_imgs:
            fn = im["fname"]
            # 블러 외관(_01), 주차장(_10), 화장실(_02) 휴리스틱
            if fn.endswith("_01.jpg") and "exterior" not in related:
                related["exterior"] = {**im, "from_listing": other_no}
            elif fn.endswith("_10.jpg") and "parking" not in related:
                related["parking"] = {**im, "from_listing": other_no}
            elif fn.endswith("9531_02.jpg") and "bathroom" not in related:
                related["bathroom"] = {**im, "from_listing": other_no}
            elif re.search(r"_\d{6}_02\.jpg$", fn) and "bathroom" not in related:
                related["bathroom"] = {**im, "from_listing": other_no}
    return related


def format_korean_money(raw: str) -> str:
    """숫자 원문을 해치지 않으면서 천 단위 쉼표만 깔끔하게 정리 (예: 1200만원 -> 1,200만원)."""
    s = raw.strip()
    def add_commas(m: re.Match[str]) -> str:
        num = m.group(1)
        if len(num) >= 4:
            return f"{int(num):,}{m.group(2)}"
        return m.group(0)
    return re.sub(r"(?<!\d)(\d{4,})(만원|원)", add_commas, s)


def parse_listing(
    posts: list[dict[str, Any]],
    post: dict[str, Any],
    include_building_photos: bool = True,
) -> dict[str, Any]:
    content = post.get("content", "")
    title = post.get("title", "")
    listing_no = extract_listing_no(post)

    # 1) 18~19종 매물정보 파싱 (매물정보 블록 기준, 주요중개 이력 제외)
    info_section = content
    m_start = re.search(r"매물정보", content)
    m_end = re.search(r"⭐\s*매물특징|주요중개\s*이력", content)
    if m_start:
        end_idx = m_end.start() if m_end and m_end.start() > m_start.start() else len(content)
        info_section = content[m_start.start():end_idx]

    raw_specs = re.findall(r"✅\s*([^:\n]+?)\s*[:：]\s*([^\n]+)", info_section)
    specs: list[dict[str, str]] = []
    spec_map: dict[str, str] = {}
    for k, v in raw_specs:
        key = k.strip()
        val = format_korean_money(v.strip())
        specs.append({"key": key, "value": val})
        spec_map[key] = val

    # 2) 매물특징 파싱
    features = [f.strip() for f in re.findall(r"🔎\s*([^\n]+)", content) if f.strip()]

    # 3) 전문가 인사이트 / 요약 문단 파싱
    def extract_section(pattern: str) -> str:
        m = re.search(pattern, content)
        if not m:
            return ""
        rest = content[m.end():].lstrip(" \n\r\"“'")
        para = rest.split("\n\n")[0].strip().strip('"“”\'')
        return re.sub(r"\s+", " ", para)

    insight_para = extract_section(r"(?:최가네부동산의|최소장의)\s*전문가\s*인사이트")
    location_para = extract_section(r"📢\s*입지\s*및\s*기본\s*제원")
    condition_para = extract_section(r"📢\s*내부\s*컨디션\s*및\s*차별점[^\n]*")
    summary_m = re.search(r"⭐매물특징⭐.*?📢\s*([^\n]+)", content, re.S)
    summary_para = summary_m.group(1).strip() if summary_m else ""

    # 4) 사진 선별
    own_imgs = extract_images_with_meta(content)
    related_imgs = find_related_building_photos(posts, post) if include_building_photos else {}

    def pick_own(idx: int) -> dict[str, str]:
        if not own_imgs:
            return {"src": "", "fname": "", "alt": ""}
        return own_imgs[min(idx, len(own_imgs) - 1)]

    # 1820과 같이 다수 내부 사진이 있는 경우 최적 슬롯 자동 매핑
    n_own = len(own_imgs)
    cover_img = related_imgs.get("exterior") or pick_own(0)
    showroom_img = pick_own(min(9, n_own - 1)) if n_own >= 10 else pick_own(0)
    hall_img = pick_own(min(5, n_own - 1)) if n_own >= 6 else pick_own(1)
    elev_img = pick_own(min(2, n_own - 1)) if n_own >= 3 else pick_own(1)
    office_img = pick_own(min(10, n_own - 1)) if n_own >= 11 else pick_own(max(0, n_own - 2))
    meeting_img = pick_own(min(11, n_own - 1)) if n_own >= 12 else pick_own(max(0, n_own - 1))
    parking_img = related_imgs.get("parking") or pick_own(min(7, n_own - 1))
    bathroom_img = related_imgs.get("bathroom") or pick_own(min(3, n_own - 1))

    agent_path = REPO_DIR / "agent.jpg"
    agent_src = file_to_data_uri(agent_path) if agent_path.exists() else "https://www.choi114.com/agent.jpg"

    # 5) 거래 유형(임대 vs 매매) 및 핵심 파생 텍스트 구성
    trade_type = spec_map.get("거래형태", "")
    is_sale = "매매" in trade_type or "매매가" in spec_map

    location_full = spec_map.get("위치", post.get("address", ""))
    # 시/구/동 축약 (표지 헤드라인용)
    location_short = location_full.replace("대구광역시 ", "대구 ").strip()

    area_raw = (
        spec_map.get("면적")
        or spec_map.get("전용면적")
        or spec_map.get("연면적")
        or ""
    )
    pyeong_m = re.search(r"약?\s*([\d,.]+평)", area_raw)
    pyeong_short = f"약 {pyeong_m.group(1)}" if pyeong_m else area_raw

    deposit = spec_map.get("보증금", "")
    rent = spec_map.get("월세", "")
    sale_price = spec_map.get("매매가", "")
    common_fee = spec_map.get("공용관리비", "")
    indiv_fee = spec_map.get("개별관리비", "")
    premium = spec_map.get("권리금(시설비)", "")
    approval_date = spec_map.get("사용승인일", "")
    direction = spec_map.get("방향", "")
    usage = spec_map.get("중개대상물 종류", "")
    move_in = spec_map.get("입주가능일", "")
    parking_reg = spec_map.get("주차", "")
    elevator = spec_map.get("엘리베이터", "")
    total_floors = spec_map.get("총 층수", "")
    target_floors = spec_map.get("해당 층수", "")
    bath_cnt = spec_map.get("욕실 수", "")

    # 현황 주차 추출 (특징 문구에서)
    actual_parking_m = re.search(r"주차\s*(?:현황상\s*)?(약?\s*\d+대[^,\n]*)", "\n".join(features))
    actual_parking_note = actual_parking_m.group(1).strip() if actual_parking_m else ""
    parking_display = parking_reg
    if actual_parking_note and "현황" not in parking_reg:
        num_m = re.search(r"(\d+대)", actual_parking_note)
        if num_m and num_m.group(1) != parking_reg:
            parking_display = f"{parking_reg} (현황 약 {num_m.group(1)} 가능)"

    # 18종 표에 주차 현황 병기하되 대장상 대수 원문 보존
    enriched_specs: list[dict[str, str]] = []
    for sp in specs:
        k, v = sp["key"], sp["value"]
        if k == "위치":
            k_label = "위치(소재지)"
        elif k == "주차":
            k_label = "주차대수"
            v = parking_display
        elif k == "월세" and "부가세별도" in v and "(" not in v:
            k_label = k
            v = v.replace(" 부가세별도", " (부가세별도)")
        elif k == "방향" and "(" in v and " (" not in v:
            k_label = k
            v = v.replace("(", " (", 1)
        elif k == "중개대상물 종류":
            k_label = k
            v = re.sub(r",\s*\(", "\n(", v)
            v = v.replace("건축물 대장상", "건축물대장상")
        else:
            k_label = k
        enriched_specs.append({"key": k_label, "value": v, "raw_key": k})

    # 추천업종 추출
    rec_biz = ""
    for f in features:
        m_rec = re.search(r"추천업종\s*[:：]\s*(.+)", f)
        if m_rec:
            rec_biz = m_rec.group(1).strip()
            break
    if not rec_biz:
        rec_biz = "기업 단독 사옥 · 브랜드 플래그십 매장 · 대형 오피스"

    # 핵심 태그 & 헤드라인 자동 도출
    floor_short = ""
    if "1~3층" in area_raw or ("1층" in target_floors and "3층" in target_floors):
        floor_short = "1~3층"
    elif target_floors:
        floor_short = target_floors.replace("지상 ", "")

    is_whole_building = "통건물" in title or "통임대" in content or "단독" in content
    if is_sale:
        cover_line2_accent = floor_short or "단독 통건물"
        cover_line2_main = "상가건물 · 사옥 매매" if is_whole_building else "상업용 매매"
    else:
        cover_line2_accent = floor_short or "프리미엄"
        if is_whole_building:
            cover_line2_main = "단독 통건물 사옥"
        elif "사무실" in title:
            cover_line2_main = "대형 오피스 · 상가"
        else:
            cover_line2_main = "상가 · 사무실 임대"

    # 역세권/대로변 키워드 추출
    station_m = re.search(r"([가-힣]+역\s*초역세권|[가-힣]+역\s*인근|[가-힣]+역)", title + " " + content)
    road_m = re.search(r"(달구벌대로변|달구벌대로|동대구로|범어로|수성로)", title + " " + content)
    sub_tags = []
    if station_m:
        sub_tags.append(station_m.group(1).strip())
    if road_m:
        r_txt = road_m.group(1)
        sub_tags.append("달구벌대로변" if r_txt == "달구벌대로" else r_txt)
    if pyeong_short:
        sub_tags.append(pyeong_short)
    if "무권리" in premium:
        sub_tags.append("무권리")
    elif is_sale and "명도가능" in title:
        sub_tags.append("명도 가능")

    # 가격바 데이터
    if is_sale:
        price_bar_html = (
            f'매매가 <span class="gold">{html.escape(sale_price)}</span>'
            f' <span class="muted">({html.escape(pyeong_short)} · 공용관리비 {html.escape(common_fee or "없음")})</span>'
        )
    else:
        dep_short = deposit.replace("억원", "억").replace("만원", "만")
        rent_num = re.sub(r"\s*부가세별도.*", "", rent).replace("만원", "만").strip()
        fee_short = "0원" if common_fee == "없음" else common_fee
        price_bar_html = (
            f'보증금 <span class="gold">{html.escape(dep_short)}</span>'
            f' / 월세 <span class="gold">{html.escape(rent_num)}</span>'
            f' <span class="muted">(부가세별도 · 공용관리비 <span class="gold">{html.escape(fee_short)}</span>)</span>'
        )

    # Slide 3: 입지·강점 3포인트
    s3_points = []
    if "고산역" in content and "수성IC" in content:
        s3_points.append((
            "초역세권 교통 허브",
            "대구 2호선 고산역 초역세권 & 수성IC 인접, 대구·경산·영남권 광역 이동 최적",
        ))
    elif station_m or road_m:
        s3_points.append((
            "핵심 대로변 · 역세권 입지",
            f"{location_full} 핵심 상권, 대중교통 및 차량 접근성 우수",
        ))
    else:
        s3_points.append(("우수한 접근성 · 핵심 입지", f"{location_full} 중심 입지로 고객·임직원 방문 편리"))

    if "고속도로" in content:
        s3_points.append((
            "건물 전체 단독 브랜딩",
            "타 업종 간섭 없이 외벽·옥상 간판 단독 활용, 고속도로에서도 건물 선명 노출",
        ))
    else:
        s3_points.append((
            "뛰어난 가시성 · 브랜드 노출",
            "대로변 유동인구와 차량 통행량에 자연스럽게 노출되는 우수한 홍보 입지",
        ))

    if parking_display:
        s3_points.append((
            "여유로운 주차 환경",
            f"대장상 {parking_reg}" + (f" / 현황 주차 약 {re.search(r'(\d+대)', actual_parking_note).group(1)} 가능" if actual_parking_note and re.search(r'(\d+대)', actual_parking_note) else "") + ", 임직원 및 VIP 고객 방문 편리",
        ))

    s3_title_top = "달구벌대로 + 고속도로" if "고속도로" in content else f"{location_short} 핵심 입지"
    s3_title_bot_navy = "이중 노출" if "고속도로" in content else "유동인구 ·"
    s3_title_bot_gold = "압도적 광고효과" if "고속도로" in content else "압도적 가시성"

    # Slide 4: 시설 4포인트
    s4_items = []
    if "인테리어" in content:
        s4_items.append(("01", "최상급 인테리어 완비", "모던 쇼룸·오피스 마감 즉시 활용"))
    else:
        s4_items.append(("01", "쾌적한 내부 컨디션", "즉시 입점 가능한 깔끔한 공간 구성"))

    ac_m = re.search(r"천장형\s*냉난방기\s*(\d+대(?:\([^)]+\))?)", content)
    if ac_m:
        ac_label = re.sub(r"\([^)]+\)", "", ac_m.group(1)).strip()
        ac_sub = "1·2·3층 각 층 3대씩 완벽 설치" if "각층 3대" in content else "전 구역 냉난방 시스템 완비"
        s4_items.append(("02", f"천장형 냉난방기 {ac_label}", ac_sub))
    else:
        s4_items.append(("02", "효율적 설비 인프라", "업무·영업에 최적화된 기본 설비 구비"))

    if elevator and elevator != "없음":
        s4_items.append(("03", f"엘리베이터 {elevator} 운행", "전 층 쾌적한 수직 이동 동선"))
    else:
        s4_items.append(("03", "편리한 출입 동선", "고객 및 임직원 접근이 편리한 구조"))

    if "호텔식" in content and bath_cnt:
        bath_num = re.search(r"\d+개", bath_cnt)
        s4_items.append(("04", f"호텔식 화장실 {bath_num.group(0) if bath_num else bath_cnt}", "2층 고급 분리형 화장실 구비"))
    elif bath_cnt:
        s4_items.append(("04", f"화장실 {bath_cnt.split('(')[0].strip()}", f"쾌적하게 관리된 {bath_cnt}"))
    else:
        s4_items.append(("04", "즉시 입주 가능", f"{move_in or '일정 협의 가능'}"))

    # Slide 5: 층별/공간 활용
    per_floor_m = re.search(r"각\s*층\s*(?:면적\s*)?(약?\s*[\d.]+평\s*\([\d.]+㎡\))", content)
    if per_floor_m:
        per_floor_py = re.search(r"[\d.]+평", per_floor_m.group(1)).group(0)
        per_floor_sqm = re.search(r"\([\d.]+㎡\)", per_floor_m.group(1)).group(0)
        s5_head_1 = "층별 약"
        s5_head_accent = per_floor_py
        s5_head_2 = f"{per_floor_sqm} 입체 복합 운영"
        s5_cols = [
            ("1F", f"(약 {per_floor_py})", "브랜드 쇼룸 · 플래그십 스토어 · 전시장 · VIP 라운지"),
            ("2F", f"(약 {per_floor_py})", "고객 상담존 · 확장 전시 공간 또는 오피스 (호텔식 화장실 2개)"),
            ("3F", f"(약 {per_floor_py})", "본사 임직원 업무공간 · 임원실 · 회의실 · 백오피스"),
        ]
    else:
        s5_head_1 = "전용"
        s5_head_accent = pyeong_short.replace("약 ", "")
        s5_head_2 = "효율적인 공간 활용 제안"
        s5_cols = [
            ("ZONE 1", "고객 응대존", "브랜드 쇼룸 · 접수 데스크 · 고객 대기 라운지"),
            ("ZONE 2", "메인 업무존", "개방감 있는 핵심 업무 · 영업 · 진료 공간"),
            ("ZONE 3", "지원 공간", "임원실 · 미팅룸 · 창고 및 스태프 휴게실"),
        ]

    # 추천 업종 정리
    if "건설·제조·IT" in content:
        rec_biz_display = "기업 단독 사옥(건설·제조·IT·유통·의료기기) · 가구/가전 전시장 · 브랜드 매장"
    else:
        rec_biz_display = rec_biz

    # Slide 6: 전문가 인사이트
    quote_m = re.search(r"'([^']{15,90})'", insight_para)
    if quote_m:
        insight_quote = quote_m.group(1)
    elif insight_para:
        insight_quote = insight_para.split(".")[0][:85]
    else:
        insight_quote = f"{location_short} 핵심 입지에서 브랜드 가치와 운영 효율을 동시에 확보하는 추천 매물"

    kpi_list = [
        ("0원" if ("무권리" in premium or common_fee == "없음") else (common_fee or "실속"), "바닥 권리금 · 공용관리비 부담 제로" if ("무권리" in premium and common_fee == "없음") else f"권리금 {premium or '협의'} · 공용관리비 {common_fee or '확인'}"),
        (pyeong_short.replace("약 ", ""), f"{floor_short or target_floors} 단독 사용으로 브랜드 독립성 극대화" if is_whole_building else f"{target_floors} 반듯하고 효율적인 대형 평면"),
        ("즉시 입주" if "즉시" in move_in else (move_in or "협의 입주"), "인테리어 · 냉난방기 9대 완비로 빠른 오픈" if ac_m else "깔끔한 컨디션으로 빠른 입점 · 오픈 가능"),
    ]

    # 6) 법정 필수항목 검증
    warnings = verify_legal_specs(spec_map, is_sale)

    return {
        "id": post.get("id", ""),
        "listing_no": listing_no,
        "title": title,
        "date": post.get("date", ""),
        "is_sale": is_sale,
        "location_full": location_full,
        "location_short": location_short,
        "area_raw": area_raw,
        "pyeong_short": pyeong_short,
        "deposit": deposit,
        "rent": rent,
        "sale_price": sale_price,
        "common_fee": common_fee,
        "indiv_fee": indiv_fee,
        "premium": premium,
        "approval_date": approval_date,
        "direction": direction,
        "usage": usage,
        "move_in": move_in,
        "parking_reg": parking_reg,
        "parking_display": parking_display,
        "elevator": elevator,
        "total_floors": total_floors,
        "target_floors": target_floors,
        "bath_cnt": bath_cnt,
        "trade_type": trade_type,
        "specs": enriched_specs,
        "features": features,
        "warnings": warnings,
        "related_photos_used": {
            k: v.get("from_listing") for k, v in related_imgs.items()
        },
        "images": {
            "cover": cover_img["src"],
            "showroom": showroom_img["src"],
            "hall": hall_img["src"],
            "elev": elev_img["src"],
            "office": office_img["src"],
            "meeting": meeting_img["src"],
            "parking": parking_img["src"],
            "bathroom": bathroom_img["src"],
            "agent": agent_src,
        },
        "slide1": {
            "line1": location_short,
            "line2_accent": cover_line2_accent,
            "line2_main": cover_line2_main,
            "sub_tags": " · ".join(sub_tags),
            "price_bar_html": price_bar_html,
        },
        "slide3": {
            "title_top": s3_title_top,
            "title_bot_navy": s3_title_bot_navy,
            "title_bot_gold": s3_title_bot_gold,
            "points": s3_points,
        },
        "slide4": {
            "title_top": "초기 세팅비 확 줄이는",
            "title_bot": "풀옵션 준신축 컨디션" if approval_date >= "2020" else "실속 있는 내부 컨디션",
            "items": s4_items,
        },
        "slide5": {
            "head_1": s5_head_1,
            "head_accent": s5_head_accent,
            "head_2": s5_head_2,
            "cols": s5_cols,
            "rec_biz": rec_biz_display,
        },
        "slide6": {
            "title_1": f"왜 {location_short.split()[-1]}",
            "title_2": f"{listing_no}번",
            "title_3": "단독 통건물인가?" if is_whole_building else "추천 매물인가?",
            "quote": insight_quote,
            "kpis": kpi_list,
        },
    }


def verify_legal_specs(spec_map: dict[str, str], is_sale: bool) -> list[str]:
    warnings: list[str] = []
    required_common = [
        ("위치", ("위치", "소재지")),
        ("면적", ("면적", "전용면적", "연면적")),
        ("방 수", ("방 수",)),
        ("욕실 수", ("욕실 수",)),
        ("주차", ("주차", "주차대수")),
        ("총 층수", ("총 층수",)),
        ("해당 층수", ("해당 층수",)),
        ("방향", ("방향",)),
        ("중개대상물 종류", ("중개대상물 종류",)),
        ("사용승인일", ("사용승인일",)),
        ("거래형태", ("거래형태",)),
        ("입주가능일", ("입주가능일",)),
    ]
    if is_sale:
        required_common.append(("매매가", ("매매가",)))
    else:
        required_common.extend([
            ("보증금", ("보증금",)),
            ("월세", ("월세",)),
            ("공용관리비", ("공용관리비", "관리비")),
        ])
    for label, keys in required_common:
        if not any(spec_map.get(k) for k in keys):
            warnings.append(f"법정 필수 항목 누락 의심: {label}")
    direction = spec_map.get("방향", "")
    if direction and "기준" not in direction:
        warnings.append(f"방향 기준점 미기재 주의: '{direction}' (예: 건물 1층 주출입구 기준 필요)")
    return warnings


# ======================== SVG ICONS (Clean Line/Vector) ========================
ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s-7-6.5-7-12a7 7 0 1 1 14 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="10" r="2.6"/></svg>'
ICON_LAYERS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 3 2 8.5 12 14 22 8.5 12 3"/><polyline points="2 13.5 12 19 22 13.5"/><polyline points="2 18 12 23 22 18"/></svg>'
ICON_WON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.5"/><path d="M7.5 8.5L9.5 16l2.5-6 2.5 6 2-7.5"/><path d="M6.8 11.8h10.4"/></svg>'
ICON_DOC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>'
ICON_BLDG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2M10 21v-3h4v3"/></svg>'
ICON_STORE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/></svg>'
ICON_CAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 13l2-5h10l2 5"/><rect x="3" y="13" width="18" height="5" rx="1.5"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="16.5" cy="18" r="1.5"/></svg>'
ICON_KEY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="M11 12l8-8m-3 0h3v3m-5 2l2 2"/></svg>'
ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
ICON_SHIELD = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2L4 5v6.09c0 5.05 3.41 9.76 8 10.91 4.59-1.15 8-5.86 8-10.91V5l-8-3zm-1.2 13.4L7.4 12l1.4-1.4 2 2 4.4-4.4 1.4 1.4-5.8 5.8z"/></svg>'


def build_slides_html(d: dict[str, Any], ratio: str) -> str:
    """ratio: '4x5' (1080x1350) 또는 '1x1' (1080x1080)"""
    w, h = (1080, 1350) if ratio == "4x5" else (1080, 1080)
    esc = html.escape
    no = esc(d["listing_no"])
    b = BROKER_INFO

    # Slide 2 summary cards (법정 기준 100% 정합)
    if d["is_sale"]:
        price_card_title = "매매가 · 거래형태"
        price_card_val = f"매매가 {d['sale_price']}\n({d['trade_type'] or '매매계약'})"
    else:
        rent_clean = d["rent"].replace(" 부가세별도", "").strip()
        price_card_title = "임대료 · 거래형태"
        price_card_val = f"보증금 {d['deposit']} / 월세 {rent_clean}\n(임대차 월세 · 부가세별도)"

    usage_short = re.sub(r",?\s*\(건축물[^)]*\)", "", d["usage"]).strip().rstrip(",")
    s2_cards = [
        (ICON_PIN, "위치(소재지)", f"{d['location_full']}\n({d['slide1']['sub_tags'].split(' · ')[0]})"),
        (ICON_LAYERS, "면적", d["area_raw"].replace(", ", "\n")),
        (ICON_WON, price_card_title, price_card_val),
        (ICON_DOC, "관리비 · 권리금", f"공용관리비 {d['common_fee'] or '없음'} ·\n{d['premium'] or '협의'}"),
        (ICON_BLDG, "승인일 · 방향", f"{d['approval_date']} 사용승인\n({d['direction']})"),
        (ICON_STORE, "입주 · 용도", f"{d['move_in']} ·\n{usage_short}"),
    ]

    s2_cards_html = ""
    for icon, label, val in s2_cards:
        val_html = "<br>".join(esc(line) for line in val.split("\n"))
        s2_cards_html += f"""
        <div class="spec-mini-card">
          <div class="mini-icon">{icon}</div>
          <div class="mini-accent"></div>
          <div class="mini-body">
            <div class="mini-label">{esc(label)}</div>
            <div class="mini-val">{val_html}</div>
          </div>
        </div>"""

    # Slide 3 points
    s3_icons = [ICON_PIN, ICON_BLDG, ICON_CAR]
    s3_points_html = ""
    for idx, (pt_title, pt_desc) in enumerate(d["slide3"]["points"][:3]):
        s3_points_html += f"""
        <div class="s3-card">
          <div class="s3-icon-box">{s3_icons[idx % len(s3_icons)]}</div>
          <div class="s3-text">
            <div class="s3-card-title">{esc(pt_title)}</div>
            <div class="s3-card-desc">{esc(pt_desc)}</div>
          </div>
        </div>"""

    # Slide 4 items
    s4_items_html = ""
    for num, it_title, it_desc in d["slide4"]["items"][:4]:
        s4_items_html += f"""
        <div class="s4-item">
          <div class="s4-num">{esc(num)}</div>
          <div class="s4-item-body">
            <div class="s4-item-title">{esc(it_title)}</div>
            <div class="s4-item-desc">{esc(it_desc)}</div>
          </div>
        </div>"""

    # Slide 5 cols
    s5_icons = [ICON_STORE, ICON_BLDG, ICON_LAYERS]
    s5_cols_html = ""
    for idx, (fl, sub, desc) in enumerate(d["slide5"]["cols"][:3]):
        s5_cols_html += f"""
        <div class="s5-col">
          <div class="s5-col-icon">{s5_icons[idx % len(s5_icons)]}</div>
          <div class="s5-col-floor">{esc(fl)}</div>
          <div class="s5-col-sub">{esc(sub)}</div>
          <div class="s5-col-divider"></div>
          <div class="s5-col-desc">{esc(desc)}</div>
        </div>"""

    # Slide 6 KPIs
    s6_icons = [ICON_WON, ICON_BLDG, ICON_KEY]
    s6_kpis_html = ""
    for idx, (k_big, k_desc) in enumerate(d["slide6"]["kpis"][:3]):
        s6_kpis_html += f"""
        <div class="s6-kpi">
          <div class="s6-kpi-icon">{s6_icons[idx % len(s6_icons)]}</div>
          <div class="s6-kpi-big">{esc(k_big)}</div>
          <div class="s6-kpi-desc">{esc(k_desc)}</div>
        </div>"""

    # Slide 7: ALL 18~19 mandatory legal specs verbatim (NO "매물정보 18종 상세표" wording!)
    specs = d["specs"]
    is_odd = len(specs) % 2 == 1
    s7_cards_html = ""
    for idx, sp in enumerate(specs, 1):
        is_price = any(pk in sp["raw_key"] for pk in PRICE_KEYWORDS)
        span_cls = " span-2" if (is_odd and idx == len(specs)) else ""
        price_cls = " is-price" if is_price else ""
        val_lines = sp["value"].split("\n")
        val_cls = " is-multiline" if len(val_lines) > 1 or len(sp["value"]) > 24 else ""
        val_html = "<br>".join(esc(x) for x in val_lines)
        s7_cards_html += f"""
        <div class="s7-card{price_cls}{span_cls}">
          <div class="s7-bar"></div>
          <div class="s7-inner">
            <div class="s7-label"><span class="s7-idx">{idx:02d}</span> {esc(sp['key'])}</div>
            <div class="s7-val{val_cls}">{val_html}</div>
          </div>
        </div>"""

    row_count = (len(specs) + 1) // 2

    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>[매물번호 {no}] 최가네부동산 카드뉴스 ({ratio})</title>
<link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard.min.css" />
<style>
  :root {{
    --navy: #002661;
    --navy-deep: #001B47;
    --blue: #003891;
    --blue-mid: #0A4BB5;
    --gold: #F59E0B;
    --gold-bright: #FBBF24;
    --ice: #F3F6FB;
    --border: #D8E2F0;
    --ink: #0F172A;
    --muted: #475569;
    --w: {w}px;
    --h: {h}px;
  }}

  * {{
    box-sizing: border-box;
    margin: 0;
    padding: 0;
  }}

  body {{
    font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Noto Sans KR', sans-serif;
    background: #CBD5E1;
    color: var(--ink);
    -webkit-font-smoothing: antialiased;
    font-variant-numeric: tabular-nums;
    word-break: keep-all;
    overflow-wrap: anywhere;
    padding: 24px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 28px;
  }}

  .slide {{
    width: var(--w);
    height: var(--h);
    position: relative;
    overflow: hidden;
    background: #FFFFFF;
    flex-shrink: 0;
    box-shadow: 0 20px 50px rgba(0, 27, 71, 0.18);
  }}

  /* ================= SLIDE 1: COVER ================= */
  .slide-1 {{
    background: var(--navy-deep);
    color: #FFFFFF;
  }}
  .s1-bg {{
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 35%;
  }}
  .s1-grad {{
    position: absolute;
    inset: 0;
    background: linear-gradient(
      180deg,
      rgba(0, 27, 71, 0.28) 0%,
      rgba(0, 27, 71, 0.08) 32%,
      rgba(0, 27, 71, 0.80) 56%,
      rgba(0, 24, 64, 0.97) 75%,
      #00173D 100%
    );
  }}
  .s1-top-ribbon {{
    position: absolute;
    top: 0;
    left: 0;
    background: var(--navy);
    padding: 22px 46px 22px 36px;
    clip-path: polygon(0 0, 100% 0, 92% 100%, 0 100%);
    border-bottom: 3px solid var(--gold);
    display: inline-flex;
    align-items: center;
    gap: 18px;
    z-index: 3;
  }}
  .s1-top-ribbon span {{
    font-size: 24px;
    font-weight: 800;
    color: var(--gold-bright);
    letter-spacing: -0.02em;
  }}
  .s1-top-ribbon .sep {{
    width: 2px;
    height: 22px;
    background: rgba(251, 191, 36, 0.5);
  }}
  .s1-content {{
    position: absolute;
    left: 64px;
    right: 64px;
    bottom: 58px;
    z-index: 3;
  }}
  .ratio-1x1 .s1-content {{ bottom: 42px; left: 56px; right: 56px; }}
  .s1-h1-1 {{
    font-size: 74px;
    font-weight: 900;
    line-height: 1.15;
    letter-spacing: -0.035em;
    color: #FFFFFF;
  }}
  .s1-h1-2 {{
    font-size: 74px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.035em;
    margin-top: 4px;
  }}
  .ratio-1x1 .s1-h1-1, .ratio-1x1 .s1-h1-2 {{ font-size: 62px; }}
  .s1-h1-2 .gold {{ color: var(--gold-bright); margin-right: 12px; }}
  .s1-sub {{
    margin-top: 22px;
    font-size: 28px;
    font-weight: 600;
    color: #E2E8F0;
    letter-spacing: -0.02em;
  }}
  .ratio-1x1 .s1-sub {{ margin-top: 14px; font-size: 24px; }}
  .s1-price-box {{
    margin-top: 30px;
    padding: 24px 32px;
    border: 2px solid rgba(251, 191, 36, 0.78);
    border-radius: 14px;
    background: rgba(0, 27, 71, 0.72);
    font-size: 32px;
    font-weight: 800;
    color: #FFFFFF;
    letter-spacing: -0.02em;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    text-align: center;
  }}
  .ratio-1x1 .s1-price-box {{ margin-top: 20px; padding: 18px 24px; font-size: 27px; }}
  .s1-price-box .gold {{ color: var(--gold-bright); font-weight: 900; }}
  .s1-price-box .muted {{ font-size: 25px; font-weight: 600; color: #E2E8F0; }}
  .ratio-1x1 .s1-price-box .muted {{ font-size: 22px; }}
  .s1-footer {{
    margin-top: 36px;
    display: flex;
    align-items: center;
    gap: 20px;
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.01em;
  }}
  .ratio-1x1 .s1-footer {{ margin-top: 24px; font-size: 23px; }}
  .s1-swipe {{
    color: var(--gold-bright);
    display: inline-flex;
    align-items: center;
    gap: 12px;
    font-weight: 800;
  }}
  .s1-footer .vsep {{ color: rgba(255,255,255,0.35); font-weight: 300; }}
  .s1-footer .site {{ color: #E2E8F0; font-weight: 600; }}

  /* ================= COMMON HEADER / FOOTER ================= */
  .brand-footer {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 82px;
    background: var(--navy);
    border-top: 3px solid var(--gold);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 22px;
    color: #FFFFFF;
    font-size: 23px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }}
  .ratio-1x1 .brand-footer {{ height: 68px; font-size: 20px; }}
  .brand-footer .gold {{ color: var(--gold-bright); font-weight: 800; }}
  .brand-footer .sep {{ color: rgba(255,255,255,0.35); }}

  /* ================= SLIDE 2: CORE SPECS ================= */
  .s2-hero {{
    position: relative;
    width: 100%;
    height: 455px;
    overflow: hidden;
  }}
  .ratio-1x1 .s2-hero {{ height: 325px; }}
  .s2-hero img {{ width: 100%; height: 100%; object-fit: cover; }}
  .s2-tag {{
    position: absolute;
    top: 0; left: 0;
    background: var(--navy);
    padding: 18px 46px 18px 34px;
    clip-path: polygon(0 0, 100% 0, 88% 100%, 0 100%);
    display: flex;
    align-items: center;
    gap: 14px;
    color: #FFFFFF;
  }}
  .s2-tag .num {{ font-size: 34px; font-weight: 900; }}
  .s2-tag .lbl {{ font-size: 22px; font-weight: 700; color: var(--gold-bright); letter-spacing: 0.02em; }}
  .s2-body {{
    padding: 34px 48px 0;
  }}
  .ratio-1x1 .s2-body {{ padding: 22px 42px 0; }}
  .s2-subno {{
    font-size: 32px;
    font-weight: 800;
    color: var(--blue);
    letter-spacing: -0.02em;
  }}
  .ratio-1x1 .s2-subno {{ font-size: 25px; }}
  .s2-title {{
    font-size: 56px;
    font-weight: 900;
    color: var(--ink);
    letter-spacing: -0.035em;
    margin-top: 2px;
    line-height: 1.15;
  }}
  .ratio-1x1 .s2-title {{ font-size: 44px; }}
  .s2-title .accent {{ color: var(--navy); }}
  .s2-grid {{
    margin-top: 28px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
  }}
  .ratio-1x1 .s2-grid {{ margin-top: 18px; gap: 12px; }}
  .spec-mini-card {{
    background: var(--ice);
    border: 1.5px solid var(--border);
    border-radius: 16px;
    padding: 20px 22px;
    display: flex;
    align-items: center;
    gap: 16px;
    min-height: 160px;
  }}
  .ratio-1x1 .spec-mini-card {{ padding: 14px 16px; min-height: 120px; border-radius: 13px; gap: 13px; }}
  .mini-icon {{
    width: 78px;
    height: 78px;
    border-radius: 14px;
    background: var(--navy);
    color: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }}
  .ratio-1x1 .mini-icon {{ width: 64px; height: 64px; border-radius: 12px; }}
  .mini-icon svg {{ width: 38px; height: 38px; }}
  .ratio-1x1 .mini-icon svg {{ width: 30px; height: 30px; }}
  .mini-accent {{
    width: 4px;
    align-self: stretch;
    background: var(--gold);
    border-radius: 4px;
    flex-shrink: 0;
  }}
  .mini-body {{ flex: 1; min-width: 0; }}
  .mini-label {{
    font-size: 22px;
    font-weight: 800;
    color: var(--blue);
    margin-bottom: 6px;
  }}
  .ratio-1x1 .mini-label {{ font-size: 18px; margin-bottom: 4px; }}
  .mini-val {{
    font-size: 22.5px;
    font-weight: 700;
    color: var(--ink);
    line-height: 1.36;
    letter-spacing: -0.025em;
  }}
  .ratio-1x1 .mini-val {{ font-size: 18.5px; line-height: 1.3; }}
  .s2-foot {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 76px;
    background: #E8EFF9;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 22px;
    font-size: 23px;
    font-weight: 800;
    color: var(--navy);
  }}
  .ratio-1x1 .s2-foot {{ height: 60px; font-size: 19px; }}
  .s2-foot .bar {{ color: var(--gold); font-weight: 900; }}

  /* ================= SLIDE 3: LOCATION & EXPOSURE ================= */
  .s3-top {{
    padding: 40px 52px 24px;
    position: relative;
  }}
  .ratio-1x1 .s3-top {{ padding: 28px 46px 16px; }}
  .s3-badge-row {{
    display: flex;
    align-items: center;
    gap: 16px;
    margin-bottom: 18px;
  }}
  .ratio-1x1 .s3-badge-row {{ margin-bottom: 10px; }}
  .s3-num {{
    background: var(--navy);
    color: #FFFFFF;
    font-size: 28px;
    font-weight: 900;
    padding: 8px 20px;
    border-radius: 10px;
  }}
  .s3-tag-txt {{
    font-size: 22px;
    font-weight: 800;
    color: var(--blue);
    letter-spacing: 0.04em;
  }}
  .s3-title {{
    font-size: 62px;
    font-weight: 900;
    line-height: 1.18;
    letter-spacing: -0.035em;
    color: var(--navy);
  }}
  .ratio-1x1 .s3-title {{ font-size: 48px; }}
  .s3-title .gold {{ color: var(--gold); }}
  .s3-photos {{
    padding: 0 52px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 18px;
    height: 365px;
  }}
  .ratio-1x1 .s3-photos {{ padding: 0 46px; height: 270px; gap: 14px; }}
  .s3-photos img {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 16px;
    border: 2px solid var(--border);
  }}
  .s3-list {{
    padding: 26px 52px 0;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }}
  .ratio-1x1 .s3-list {{ padding: 18px 46px 0; gap: 11px; }}
  .s3-card {{
    background: var(--ice);
    border: 1.5px solid var(--border);
    border-radius: 16px;
    display: flex;
    align-items: stretch;
    overflow: hidden;
    min-height: 132px;
  }}
  .ratio-1x1 .s3-card {{ min-height: 102px; border-radius: 13px; }}
  .s3-icon-box {{
    width: 112px;
    background: var(--navy);
    color: var(--gold-bright);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s3-icon-box {{ width: 90px; }}
  .s3-icon-box svg {{ width: 46px; height: 46px; }}
  .ratio-1x1 .s3-icon-box svg {{ width: 38px; height: 38px; }}
  .s3-text {{
    padding: 20px 26px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 6px;
  }}
  .ratio-1x1 .s3-text {{ padding: 14px 20px; gap: 4px; }}
  .s3-card-title {{
    font-size: 27px;
    font-weight: 800;
    color: var(--navy);
  }}
  .ratio-1x1 .s3-card-title {{ font-size: 23px; }}
  .s3-card-desc {{
    font-size: 23px;
    font-weight: 500;
    color: #334155;
    line-height: 1.4;
  }}
  .ratio-1x1 .s3-card-desc {{ font-size: 19.5px; line-height: 1.32; }}

  /* ================= SLIDE 4: FULL OPTION ================= */
  .s4-header {{
    display: flex;
    align-items: stretch;
    height: 215px;
    background: #FFFFFF;
    border-bottom: 2px solid var(--border);
  }}
  .ratio-1x1 .s4-header {{ height: 162px; }}
  .s4-num-block {{
    width: 225px;
    background: var(--navy);
    clip-path: polygon(0 0, 100% 0, 84% 100%, 0 100%);
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding-left: 38px;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s4-num-block {{ width: 185px; padding-left: 28px; }}
  .s4-num-big {{ font-size: 74px; font-weight: 900; color: var(--gold-bright); line-height: 1; }}
  .ratio-1x1 .s4-num-big {{ font-size: 56px; }}
  .s4-num-sub {{ font-size: 19px; font-weight: 700; color: #CBD5E1; letter-spacing: 0.06em; margin-top: 6px; }}
  .s4-title-wrap {{
    flex: 1;
    display: flex;
    flex-direction: column;
    justify-content: center;
    padding: 0 42px 0 18px;
  }}
  .s4-t1 {{ font-size: 44px; font-weight: 800; color: var(--ink); letter-spacing: -0.03em; line-height: 1.18; }}
  .s4-t2 {{ font-size: 56px; font-weight: 900; color: var(--blue); letter-spacing: -0.035em; line-height: 1.15; margin-top: 4px; }}
  .ratio-1x1 .s4-t1 {{ font-size: 32px; }}
  .ratio-1x1 .s4-t2 {{ font-size: 44px; }}
  .s4-main {{
    display: grid;
    grid-template-columns: 1.48fr 1fr;
    gap: 20px;
    padding: 22px 36px 22px;
    height: calc(var(--h) - 215px - 82px);
    min-height: 0;
    overflow: hidden;
  }}
  .ratio-1x1 .s4-main {{
    padding: 16px 32px 16px;
    gap: 16px;
    height: calc(var(--h) - 162px - 68px);
  }}
  .s4-photos {{
    display: grid;
    grid-template-rows: repeat(3, minmax(0, 1fr));
    gap: 14px;
    height: 100%;
    min-height: 0;
  }}
  .ratio-1x1 .s4-photos {{ gap: 10px; }}
  .s4-photos img {{
    width: 100%;
    height: 100%;
    min-height: 0;
    object-fit: cover;
    border-radius: 14px;
    border: 2px solid var(--border);
    display: block;
  }}
  .s4-panel {{
    background: var(--ice);
    border: 2.5px solid var(--navy);
    border-radius: 18px;
    padding: 16px 22px;
    display: grid;
    grid-template-rows: repeat(4, minmax(0, 1fr));
    height: 100%;
    min-height: 0;
    overflow: hidden;
  }}
  .ratio-1x1 .s4-panel {{ padding: 10px 18px; border-radius: 14px; }}
  .s4-item {{
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 0;
    border-bottom: 1.5px solid var(--border);
    min-height: 0;
  }}
  .ratio-1x1 .s4-item {{ padding: 6px 0; gap: 11px; }}
  .s4-item:last-child {{ border-bottom: none; }}
  .s4-num {{
    font-size: 42px;
    font-weight: 900;
    color: var(--gold);
    line-height: 1;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s4-num {{ font-size: 32px; }}
  .s4-item-title {{
    font-size: 26px;
    font-weight: 800;
    color: var(--navy);
    line-height: 1.25;
  }}
  .ratio-1x1 .s4-item-title {{ font-size: 21px; line-height: 1.22; }}
  .s4-item-desc {{
    margin-top: 6px;
    font-size: 21px;
    font-weight: 600;
    color: #334155;
    line-height: 1.38;
  }}
  .ratio-1x1 .s4-item-desc {{ margin-top: 4px; font-size: 17px; line-height: 1.3; }}

  /* ================= SLIDE 5: SPACE PLAN ================= */
  .slide-5 {{ background: var(--navy); }}
  .s5-top {{
    padding: 40px 52px 26px;
    color: #FFFFFF;
  }}
  .ratio-1x1 .s5-top {{ padding: 26px 46px 18px; }}
  .s5-badge {{
    font-size: 22px;
    font-weight: 800;
    color: var(--gold-bright);
    letter-spacing: 0.04em;
    margin-bottom: 14px;
  }}
  .ratio-1x1 .s5-badge {{ font-size: 19px; margin-bottom: 8px; }}
  .s5-h1 {{
    font-size: 64px;
    font-weight: 900;
    line-height: 1.15;
    letter-spacing: -0.035em;
  }}
  .ratio-1x1 .s5-h1 {{ font-size: 50px; }}
  .s5-h1 .gold {{ color: var(--gold-bright); }}
  .s5-h2 {{
    font-size: 38px;
    font-weight: 700;
    color: #E2E8F0;
    margin-top: 6px;
    letter-spacing: -0.025em;
  }}
  .ratio-1x1 .s5-h2 {{ font-size: 30px; }}
  .s5-sheet {{
    position: absolute;
    left: 28px; right: 28px; top: 285px; bottom: 28px;
    background: #FFFFFF;
    border-radius: 22px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }}
  .ratio-1x1 .s5-sheet {{ top: 215px; left: 24px; right: 24px; bottom: 24px; border-radius: 18px; }}
  .s5-photos {{
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    padding: 14px 14px 0;
    height: 360px;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s5-photos {{ height: 270px; padding: 12px 12px 0; }}
  .s5-photos img {{
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 12px;
  }}
  .s5-cols {{
    flex: 1;
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    padding: 28px 20px 18px;
  }}
  .ratio-1x1 .s5-cols {{ padding: 18px 16px 12px; }}
  .s5-col {{
    padding: 0 22px;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    border-right: 2px solid #E2E8F0;
  }}
  .s5-col:last-child {{ border-right: none; }}
  .s5-col-icon {{ width: 48px; height: 48px; color: var(--navy); margin-bottom: 10px; }}
  .ratio-1x1 .s5-col-icon {{ width: 38px; height: 38px; margin-bottom: 6px; }}
  .s5-col-floor {{ font-size: 46px; font-weight: 900; color: var(--gold); line-height: 1.05; }}
  .ratio-1x1 .s5-col-floor {{ font-size: 38px; }}
  .s5-col-sub {{ font-size: 22px; font-weight: 800; color: var(--gold); margin-top: 4px; }}
  .ratio-1x1 .s5-col-sub {{ font-size: 19px; }}
  .s5-col-divider {{ width: 48px; height: 3px; background: var(--navy); margin: 16px 0; border-radius: 3px; }}
  .ratio-1x1 .s5-col-divider {{ margin: 10px 0; }}
  .s5-col-desc {{ font-size: 23px; font-weight: 700; color: var(--ink); line-height: 1.45; }}
  .ratio-1x1 .s5-col-desc {{ font-size: 19px; line-height: 1.35; }}
  .s5-rec {{
    background: var(--navy-deep);
    padding: 22px 32px;
    display: flex;
    align-items: center;
    gap: 24px;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s5-rec {{ padding: 16px 24px; gap: 18px; }}
  .s5-rec-lbl {{
    font-size: 28px;
    font-weight: 900;
    color: var(--gold-bright);
    white-space: nowrap;
    padding-right: 22px;
    border-right: 2px solid rgba(251,191,36,0.45);
  }}
  .ratio-1x1 .s5-rec-lbl {{ font-size: 23px; padding-right: 16px; }}
  .s5-rec-val {{
    font-size: 22px;
    font-weight: 600;
    color: #F1F5F9;
    line-height: 1.42;
  }}
  .ratio-1x1 .s5-rec-val {{ font-size: 19px; line-height: 1.35; }}

  /* ================= SLIDE 6: EXPERT INSIGHT ================= */
  .slide-6 {{
    background: var(--navy-deep);
    color: #FFFFFF;
  }}
  .s6-bg {{
    position: absolute;
    top: 0; right: 0;
    width: 65%;
    height: 55%;
    object-fit: cover;
    opacity: 0.22;
    mask-image: linear-gradient(225deg, rgba(0,0,0,0.9) 0%, transparent 75%);
    -webkit-mask-image: linear-gradient(225deg, rgba(0,0,0,0.9) 0%, transparent 75%);
  }}
  .s6-wrap {{
    position: relative;
    z-index: 2;
    padding: 58px 56px 52px;
    height: 100%;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }}
  .ratio-1x1 .s6-wrap {{ padding: 40px 50px 38px; }}
  .s6-badge {{
    display: inline-flex;
    align-items: center;
    gap: 14px;
    font-size: 23px;
    font-weight: 800;
    color: var(--gold-bright);
    letter-spacing: 0.04em;
  }}
  .s6-badge .box {{
    border: 2px solid var(--gold-bright);
    padding: 4px 12px;
    border-radius: 6px;
  }}
  .s6-title {{
    margin-top: 26px;
    font-size: 76px;
    font-weight: 900;
    line-height: 1.15;
    letter-spacing: -0.035em;
  }}
  .ratio-1x1 .s6-title {{ margin-top: 16px; font-size: 58px; }}
  .s6-title .gold {{ color: var(--gold-bright); }}
  .s6-quote {{
    margin-top: 32px;
    padding: 36px 40px;
    border: 2px solid rgba(251, 191, 36, 0.78);
    border-radius: 18px;
    background: rgba(0, 38, 97, 0.62);
    font-size: 33px;
    font-weight: 700;
    line-height: 1.52;
    color: #F8FAFC;
    letter-spacing: -0.02em;
  }}
  .ratio-1x1 .s6-quote {{ margin-top: 20px; padding: 26px 30px; font-size: 27px; line-height: 1.44; }}
  .s6-quote .q {{ color: var(--gold-bright); font-size: 38px; font-weight: 900; }}
  .s6-kpis {{
    margin-top: 28px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }}
  .ratio-1x1 .s6-kpis {{ margin-top: 18px; gap: 13px; }}
  .s6-kpi {{
    border: 1.5px solid rgba(251, 191, 36, 0.58);
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.06);
    padding: 28px 34px;
    display: grid;
    grid-template-columns: 76px 265px 1fr;
    align-items: center;
    gap: 18px;
  }}
  .ratio-1x1 .s6-kpi {{ padding: 19px 28px; grid-template-columns: 64px 225px 1fr; gap: 14px; }}
  .s6-kpi-icon {{ width: 58px; height: 58px; color: var(--gold-bright); }}
  .ratio-1x1 .s6-kpi-icon {{ width: 46px; height: 46px; }}
  .s6-kpi-big {{ font-size: 50px; font-weight: 900; color: var(--gold-bright); letter-spacing: -0.03em; }}
  .ratio-1x1 .s6-kpi-big {{ font-size: 40px; }}
  .s6-kpi-desc {{ font-size: 27px; font-weight: 600; color: #E2E8F0; line-height: 1.42; }}
  .ratio-1x1 .s6-kpi-desc {{ font-size: 22px; line-height: 1.32; }}

  /* ================= SLIDE 7: MANDATORY LEGAL SPECS (NO "매물정보 18종 상세표") ================= */
  .slide-7 {{
    display: flex;
    flex-direction: column;
    background: #FFFFFF;
  }}
  .s7-header {{
    background: var(--navy);
    padding: 34px 52px 26px;
    border-bottom: 4px solid var(--gold);
    flex-shrink: 0;
  }}
  .ratio-1x1 .s7-header {{ padding: 20px 44px 16px; }}
  .s7-tag {{
    font-size: 22px;
    font-weight: 800;
    color: var(--gold-bright);
    letter-spacing: -0.01em;
  }}
  .ratio-1x1 .s7-tag {{ font-size: 18px; }}
  .s7-title {{
    margin-top: 6px;
    font-size: 54px;
    font-weight: 900;
    color: #FFFFFF;
    letter-spacing: -0.035em;
    line-height: 1.15;
  }}
  .ratio-1x1 .s7-title {{ margin-top: 4px; font-size: 40px; }}
  .s7-grid-wrap {{
    flex: 1;
    padding: 20px 46px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    grid-template-rows: repeat({row_count}, 1fr);
    gap: 11px 18px;
    min-height: 0;
  }}
  .ratio-1x1 .s7-grid-wrap {{
    padding: 13px 40px;
    gap: 8px 14px;
  }}
  .s7-card {{
    background: var(--ice);
    border: 1.5px solid var(--border);
    border-radius: 12px;
    padding: 10px 18px 10px 14px;
    display: flex;
    align-items: center;
    gap: 14px;
    min-height: 0;
  }}
  .ratio-1x1 .s7-card {{
    padding: 6px 14px 6px 10px;
    border-radius: 10px;
    gap: 11px;
  }}
  .s7-card.span-2 {{ grid-column: span 2; }}
  .s7-bar {{
    width: 5px;
    height: 70%;
    border-radius: 4px;
    background: var(--blue);
    flex-shrink: 0;
  }}
  .s7-card.is-price .s7-bar {{ background: var(--gold); }}
  .s7-inner {{
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 4px;
  }}
  .ratio-1x1 .s7-inner {{ gap: 2px; }}
  .s7-label {{
    font-size: 18px;
    font-weight: 800;
    color: var(--blue);
    letter-spacing: -0.01em;
    line-height: 1.15;
  }}
  .ratio-1x1 .s7-label {{ font-size: 15px; }}
  .s7-idx {{ opacity: 0.72; margin-right: 4px; }}
  .s7-val {{
    font-size: 24px;
    font-weight: 800;
    color: var(--ink);
    letter-spacing: -0.025em;
    line-height: 1.24;
  }}
  .s7-card.is-price .s7-val {{ color: var(--navy); }}
  .s7-val.is-multiline {{ font-size: 18.5px; line-height: 1.22; }}
  .ratio-1x1 .s7-val {{ font-size: 19.5px; line-height: 1.18; }}
  .ratio-1x1 .s7-val.is-multiline {{ font-size: 14.5px; line-height: 1.18; }}
  .s7-footer {{
    background: var(--navy);
    border-top: 4px solid var(--gold);
    padding: 18px 46px 20px;
    text-align: center;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s7-footer {{ padding: 13px 36px 14px; }}
  .s7-f1 {{ font-size: 24px; font-weight: 800; color: var(--gold-bright); letter-spacing: -0.015em; }}
  .s7-f2 {{ font-size: 19px; font-weight: 600; color: #E2E8F0; margin-top: 5px; letter-spacing: -0.01em; }}
  .ratio-1x1 .s7-f1 {{ font-size: 19.5px; }}
  .ratio-1x1 .s7-f2 {{ font-size: 15.5px; margin-top: 3px; }}

  /* ================= SLIDE 8: CONTACT CTA ================= */
  .slide-8 {{
    background: #FFFFFF;
    position: relative;
  }}
  .s8-diag {{
    position: absolute;
    top: 0; left: 0; bottom: 142px;
    width: 265px;
    background: var(--navy);
    clip-path: polygon(0 0, 100% 0, 22% 100%, 0 100%);
    overflow: hidden;
  }}
  .ratio-1x1 .s8-diag {{ bottom: 118px; width: 215px; }}
  .s8-diag img {{
    width: 100%; height: 100%;
    object-fit: cover;
    opacity: 0.25;
  }}
  .s8-main {{
    position: relative;
    z-index: 2;
    padding: 56px 56px 0;
  }}
  .ratio-1x1 .s8-main {{ padding: 34px 48px 0; }}
  .s8-top-center {{
    padding-left: 265px;
  }}
  .ratio-1x1 .s8-top-center {{ padding-left: 215px; }}
  .s8-pill {{
    display: inline-block;
    background: var(--navy);
    color: #FFFFFF;
    font-size: 23px;
    font-weight: 800;
    padding: 11px 28px;
    border-radius: 999px;
    letter-spacing: -0.01em;
  }}
  .ratio-1x1 .s8-pill {{ font-size: 19px; padding: 8px 22px; }}
  .s8-no {{
    margin-top: 26px;
    font-size: 56px;
    font-weight: 900;
    color: var(--navy);
    letter-spacing: -0.03em;
  }}
  .ratio-1x1 .s8-no {{ margin-top: 16px; font-size: 44px; }}
  .s8-h1 {{
    margin-top: 8px;
    font-size: 92px;
    font-weight: 900;
    color: var(--blue);
    line-height: 1.08;
    letter-spacing: -0.04em;
  }}
  .ratio-1x1 .s8-h1 {{ font-size: 68px; margin-top: 4px; }}
  .s8-profile-row {{
    margin-top: 38px;
    display: flex;
    align-items: center;
    gap: 28px;
  }}
  .ratio-1x1 .s8-profile-row {{ margin-top: 24px; gap: 22px; }}
  .s8-avatar {{
    width: 286px;
    height: 286px;
    border-radius: 50%;
    border: 8px solid #FFFFFF;
    box-shadow: 0 12px 30px rgba(0, 38, 97, 0.22);
    overflow: hidden;
    background: #E2E8F0;
    flex-shrink: 0;
  }}
  .ratio-1x1 .s8-avatar {{ width: 215px; height: 215px; border-width: 6px; }}
  .s8-avatar img {{ width: 100%; height: 100%; object-fit: cover; object-position: center top; }}
  .s8-contact-card {{
    flex: 1;
    background: var(--navy);
    border: 3px solid var(--gold);
    border-radius: 20px;
    padding: 28px 30px;
    text-align: center;
    color: #FFFFFF;
    box-shadow: 0 12px 28px rgba(0, 38, 97, 0.16);
  }}
  .ratio-1x1 .s8-contact-card {{ padding: 20px 24px; border-radius: 16px; }}
  .s8-phone-circle {{
    width: 62px; height: 62px;
    border-radius: 50%;
    border: 2.5px solid var(--gold-bright);
    color: var(--gold-bright);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 14px;
  }}
  .ratio-1x1 .s8-phone-circle {{ width: 48px; height: 48px; margin-bottom: 10px; }}
  .s8-phone-circle svg {{ width: 30px; height: 30px; }}
  .ratio-1x1 .s8-phone-circle svg {{ width: 24px; height: 24px; }}
  .s8-rep {{
    font-size: 34px;
    font-weight: 800;
    color: #FFFFFF;
    padding-bottom: 14px;
    border-bottom: 1.5px solid rgba(251, 191, 36, 0.45);
    margin-bottom: 14px;
  }}
  .ratio-1x1 .s8-rep {{ font-size: 28px; padding-bottom: 10px; margin-bottom: 10px; }}
  .s8-rep .gold {{ color: var(--gold-bright); }}
  .s8-tel-main {{
    font-size: 46px;
    font-weight: 900;
    color: var(--gold-bright);
    letter-spacing: -0.02em;
    line-height: 1.15;
  }}
  .ratio-1x1 .s8-tel-main {{ font-size: 38px; }}
  .s8-tel-sub {{
    font-size: 28px;
    font-weight: 700;
    color: #E2E8F0;
    margin-top: 6px;
  }}
  .ratio-1x1 .s8-tel-sub {{ font-size: 22px; margin-top: 4px; }}
  .s8-channels {{
    margin-top: 28px;
    background: var(--navy);
    border-radius: 14px;
    padding: 18px 26px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: #FFFFFF;
    font-size: 21px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }}
  .ratio-1x1 .s8-channels {{ margin-top: 18px; padding: 14px 20px; font-size: 18.5px; }}
  .s8-channels .sep {{ color: rgba(255,255,255,0.35); }}
  .s8-channels .gold {{ color: var(--gold-bright); font-weight: 800; }}
  .s8-trust {{
    margin-top: 18px;
    border: 2px solid var(--border);
    background: var(--ice);
    border-radius: 16px;
    padding: 22px 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 22px;
  }}
  .ratio-1x1 .s8-trust {{ margin-top: 12px; padding: 15px 24px; gap: 16px; }}
  .s8-shield {{ width: 58px; height: 58px; color: var(--gold); flex-shrink: 0; }}
  .ratio-1x1 .s8-shield {{ width: 44px; height: 44px; }}
  .s8-trust-txt {{
    font-size: 31px;
    font-weight: 800;
    color: var(--navy);
    line-height: 1.35;
    letter-spacing: -0.025em;
  }}
  .ratio-1x1 .s8-trust-txt {{ font-size: 25px; line-height: 1.28; }}
  .s8-legal {{
    position: absolute;
    left: 0; right: 0; bottom: 0;
    height: 142px;
    background: var(--navy);
    border-top: 4px solid var(--gold);
    padding: 22px 56px;
    display: flex;
    align-items: center;
    gap: 32px;
    color: #E2E8F0;
  }}
  .ratio-1x1 .s8-legal {{ height: 118px; padding: 16px 48px; gap: 24px; }}
  .s8-legal-icon {{ width: 66px; height: 66px; color: var(--gold-bright); flex-shrink: 0; }}
  .ratio-1x1 .s8-legal-icon {{ width: 52px; height: 52px; }}
  .s8-legal-lines {{
    border-left: 2px solid rgba(251, 191, 36, 0.45);
    padding-left: 26px;
    font-size: 21px;
    font-weight: 600;
    line-height: 1.5;
  }}
  .ratio-1x1 .s8-legal-lines {{ font-size: 18px; line-height: 1.42; padding-left: 20px; }}
  .s8-legal-lines .strong {{ font-size: 23px; font-weight: 800; color: #FFFFFF; }}
  .ratio-1x1 .s8-legal-lines .strong {{ font-size: 20px; }}
</style>
</head>
<body>

  <!-- SLIDE 1: COVER -->
  <section class="slide slide-1 ratio-{ratio}" data-slide="01_cover">
    <img class="s1-bg" src="{d['images']['cover']}" alt="매물 대표 사진" />
    <div class="s1-grad"></div>
    <div class="s1-top-ribbon">
      <span>{esc(b['short_office'])} 추천 매물</span>
      <div class="sep"></div>
      <span>매물번호 {no}</span>
    </div>
    <div class="s1-content">
      <div class="s1-h1-1">{esc(d['slide1']['line1'])}</div>
      <div class="s1-h1-2"><span class="gold">{esc(d['slide1']['line2_accent'])}</span>{esc(d['slide1']['line2_main'])}</div>
      <div class="s1-sub">{esc(d['slide1']['sub_tags'])}</div>
      <div class="s1-price-box">{d['slide1']['price_bar_html']}</div>
      <div class="s1-footer">
        <span class="s1-swipe">밀어서 보기 →</span>
        <span class="vsep">|</span>
        <span class="site">{esc(b['website'])}</span>
      </div>
    </div>
  </section>

  <!-- SLIDE 2: CORE SPECS SUMMARY -->
  <section class="slide slide-2 ratio-{ratio}" data-slide="02_specs_summary">
    <div class="s2-hero">
      <img src="{d['images']['showroom']}" alt="내부 전경" />
      <div class="s2-tag">
        <span class="num">01</span>
        <span class="lbl">핵심 조건 요약</span>
      </div>
    </div>
    <div class="s2-body">
      <div class="s2-subno">매물번호 {no}</div>
      <div class="s2-title"><span class="accent">핵심 조건</span> 한눈에 보기</div>
      <div class="s2-grid">{s2_cards_html}</div>
    </div>
    <div class="s2-foot">
      <span>개별관리비 {esc(d['indiv_fee'] or '실비정산')}</span>
      <span class="bar">|</span>
      <span>{esc(d['target_floors'])} { '전 층 단독 사용' if d['slide6']['title_3'].startswith('단독') else '즉시 상담 가능' }</span>
    </div>
  </section>

  <!-- SLIDE 3: LOCATION & EXPOSURE -->
  <section class="slide slide-3 ratio-{ratio}" data-slide="03_location">
    <div class="s3-top">
      <div class="s3-badge-row">
        <span class="s3-num">02</span>
        <span class="s3-tag-txt">입지 · 노출 강점</span>
      </div>
      <div class="s3-title">
        {esc(d['slide3']['title_top'])}<br>
        {esc(d['slide3']['title_bot_navy'])} <span class="gold">{esc(d['slide3']['title_bot_gold'])}</span>
      </div>
    </div>
    <div class="s3-photos">
      <img src="{d['images']['cover']}" alt="외관 및 전면" />
      <img src="{d['images']['parking']}" alt="주차 공간" />
    </div>
    <div class="s3-list">{s3_points_html}</div>
    <div class="brand-footer">
      <span class="gold">{esc(b['office'])}</span>
      <span class="sep">|</span>
      <span>대구 상업용 부동산 전문</span>
    </div>
  </section>

  <!-- SLIDE 4: FULL OPTION FACILITIES -->
  <section class="slide slide-4 ratio-{ratio}" data-slide="04_facilities">
    <div class="s4-header">
      <div class="s4-num-block">
        <div class="s4-num-big">03</div>
        <div class="s4-num-sub">시설 · 옵션</div>
      </div>
      <div class="s4-title-wrap">
        <div class="s4-t1">{esc(d['slide4']['title_top'])}</div>
        <div class="s4-t2">{esc(d['slide4']['title_bot'])}</div>
      </div>
    </div>
    <div class="s4-main">
      <div class="s4-photos">
        <img src="{d['images']['hall']}" alt="1층 메인 공간" />
        <img src="{d['images']['elev']}" alt="엘리베이터 및 내부" />
        <img src="{d['images']['bathroom']}" alt="화장실 시설" />
      </div>
      <div class="s4-panel">{s4_items_html}</div>
    </div>
    <div class="brand-footer">
      <span class="gold">{esc(b['office'])}</span>
      <span class="sep">|</span>
      <span>대구 상업용 부동산 전문</span>
    </div>
  </section>

  <!-- SLIDE 5: SPACE PLAN -->
  <section class="slide slide-5 ratio-{ratio}" data-slide="05_space_plan">
    <div class="s5-top">
      <div class="s5-badge">04  |  공간 활용 · 추천 업종</div>
      <div class="s5-h1">{esc(d['slide5']['head_1'])} <span class="gold">{esc(d['slide5']['head_accent'])}</span></div>
      <div class="s5-h2">{esc(d['slide5']['head_2'])}</div>
    </div>
    <div class="s5-sheet">
      <div class="s5-photos">
        <img src="{d['images']['office']}" alt="업무 공간" />
        <img src="{d['images']['meeting']}" alt="회의 및 사무 공간" />
      </div>
      <div class="s5-cols">{s5_cols_html}</div>
      <div class="s5-rec">
        <div class="s5-rec-lbl">추천 업종</div>
        <div class="s5-rec-val">{esc(d['slide5']['rec_biz'])}</div>
      </div>
    </div>
  </section>

  <!-- SLIDE 6: EXPERT INSIGHT -->
  <section class="slide slide-6 ratio-{ratio}" data-slide="06_insight">
    <img class="s6-bg" src="{d['images']['showroom']}" alt="" />
    <div class="s6-wrap">
      <div>
        <div class="s6-badge"><span class="box">05</span> 전문가 인사이트</div>
        <div class="s6-title">
          {esc(d['slide6']['title_1'])}<br>
          <span class="gold">{esc(d['slide6']['title_2'])}</span><br>
          {esc(d['slide6']['title_3'])}
        </div>
        <div class="s6-quote">
          <span class="q">“</span> {esc(d['slide6']['quote'])} <span class="q">”</span>
        </div>
      </div>
      <div class="s6-kpis">{s6_kpis_html}</div>
    </div>
  </section>

  <!-- SLIDE 7: ALL MANDATORY LEGAL SPECS (18~19 ITEMS VERBATIM) -->
  <section class="slide slide-7 ratio-{ratio}" data-slide="07_legal_details">
    <div class="s7-header">
      <div class="s7-tag">06  |  공인중개사법 표시·광고 의무 기재사항</div>
      <div class="s7-title">매물번호 {no} 상세 정보</div>
    </div>
    <div class="s7-grid-wrap">{s7_cards_html}</div>
    <div class="s7-footer">
      <div class="s7-f1">{esc(b['office'])}  |  대표 {esc(b['rep'])}  |  {esc(b['phone'])}</div>
      <div class="s7-f2">{esc(b['address'])}  |  등록번호 {esc(b['reg_no'])}  |  매수신청대리인 {esc(b['auction_reg'])}</div>
    </div>
  </section>

  <!-- SLIDE 8: CONTACT CTA -->
  <section class="slide slide-8 ratio-{ratio}" data-slide="08_cta">
    <div class="s8-diag">
      <img src="{d['images']['cover']}" alt="" />
    </div>
    <div class="s8-main">
      <div class="s8-top-center">
        <div class="s8-pill">상가 · 사무실 · 사옥 중개 전문</div>
        <div class="s8-no">매물번호 {no}</div>
        <div class="s8-h1">현장 투어 ·<br>맞춤 상담</div>
      </div>
      <div class="s8-profile-row">
        <div class="s8-avatar">
          <img src="{d['images']['agent']}" alt="대표소장 {esc(b['rep'])}" />
        </div>
        <div class="s8-contact-card">
          <div class="s8-phone-circle">{ICON_PHONE}</div>
          <div class="s8-rep">{esc(b['short_office'])} 대표소장 <span class="gold">{esc(b['rep'])}</span></div>
          <div class="s8-tel-main">{esc(b['phone'])}</div>
          <div class="s8-tel-sub">(유선 {esc(b['tel'])})</div>
        </div>
      </div>
      <div class="s8-channels">
        <span>지도로 보는 실매물 <span class="gold">{esc(b['website'])}</span></span>
        <span class="sep">|</span>
        <span>인스타 {esc(b['insta'])}</span>
        <span class="sep">|</span>
        <span>네이버 블로그 <span class="gold">{esc(b['blog_name'])}</span></span>
      </div>
      <div class="s8-trust">
        <div class="s8-shield">{ICON_SHIELD}</div>
        <div class="s8-trust-txt">{esc(b['trust_line1'])}<br>{esc(b['trust_line2'])}</div>
      </div>
    </div>
    <div class="s8-legal">
      <div class="s8-legal-icon">{ICON_BLDG}</div>
      <div class="s8-legal-lines">
        <div class="strong">{esc(b['office'])}  |  대표 {esc(b['rep'])}</div>
        <div>{esc(b['address'])}</div>
        <div>등록번호 {esc(b['reg_no_full'])}  |  매수신청대리인 {esc(b['auction_reg'])}</div>
      </div>
    </div>
  </section>

</body>
</html>
"""


def build_caption(d: dict[str, Any]) -> str:
    b = BROKER_INFO
    no = d["listing_no"]
    lines = [
        f"[인스타그램 캡션 — 매물번호 {no}]",
        "─" * 44,
        f"[매물번호 {no}] {d['location_short']} {d['slide1']['line2_accent']} {d['slide1']['line2_main']} 🏢",
        "",
        f"“{d['slide6']['quote']}”",
        "",
    ]
    for sp in d["specs"]:
        val_inline = sp["value"].replace("\n", " ")
        lines.append(f"✅ {sp['key']}: {val_inline}")
    lines.extend([
        "",
        f"💡 추천 업종: {d['slide5']['rec_biz']}",
        "",
        "📞 현장 투어 및 맞춤 상담",
        f"{b['office']} 대표소장 {b['rep']}",
        f"{b['phone']} / {b['tel']}",
        f"🗺️ 실매물 지도 검색 👉 {b['website']} (매물번호 {no} 검색)",
        f"📝 네이버 블로그: {b['blog_name']}",
        "",
        "[개업공인중개사 정보]",
        f"{b['office']} | 대표 {b['rep']} | {b['address']}",
        f"등록번호 {b['reg_no_full']} | 매수신청대리인 {b['auction_reg']}",
        "",
        f"#대구상가임대 #대구사무실임대 #수성구상가 #대구사옥임대 #최가네부동산 #최가네부동산로그 #choi114 #매물번호{no}",
        "",
        "─" * 44,
        "[네이버 블로그 추천 제목]",
        f"[매물번호 {no}] {d['title']}",
    ])
    return "\n".join(lines) + "\n"


def detect_chrome_executable() -> str | None:
    candidates = [
        os.environ.get("CHROME_PATH", ""),
        shutil.which("google-chrome"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ]
    for c in candidates:
        if c and Path(c).exists():
            return str(c)
    return None


def render_pngs(
    d: dict[str, Any],
    formats: list[str],
    out_dir: Path,
    scale: int = 1,
) -> dict[str, list[Path]]:
    from playwright.sync_api import sync_playwright

    out_dir.mkdir(parents=True, exist_ok=True)
    exe = detect_chrome_executable()
    launch_kwargs: dict[str, Any] = {"args": ["--no-sandbox", "--disable-gpu"]}
    if exe:
        launch_kwargs["executable_path"] = exe

    results: dict[str, list[Path]] = {}
    with sync_playwright() as p:
        browser = p.chromium.launch(**launch_kwargs)
        for fmt in formats:
            w, h = (1080, 1350) if fmt == "4x5" else (1080, 1080)
            folder_name = "instagram_4x5" if fmt == "4x5" else "blog_1x1"
            sub_dir = out_dir / folder_name
            sub_dir.mkdir(parents=True, exist_ok=True)

            html_doc = build_slides_html(d, fmt)
            html_file = out_dir / f"preview_{fmt}.html"
            html_file.write_text(html_doc, encoding="utf-8")

            context = browser.new_context(
                viewport={"width": w + 80, "height": h + 80},
                device_scale_factor=scale,
            )
            page = context.new_page()
            page.set_content(html_doc, wait_until="networkidle")
            page.evaluate("() => document.fonts.ready")

            slides = page.locator("section.slide")
            count = slides.count()
            saved: list[Path] = []
            for i in range(count):
                el = slides.nth(i)
                slug = el.get_attribute("data-slide") or f"{i+1:02d}"
                png_path = sub_dir / f"{slug}.png"
                el.screenshot(path=str(png_path), type="png")
                saved.append(png_path)
            results[fmt] = saved
            context.close()
        browser.close()

    (out_dir / "caption.txt").write_text(build_caption(d), encoding="utf-8")
    return results


def main() -> int:
    parser = argparse.ArgumentParser(
        description="최가네부동산 인스타(4:5) + 블로그(1:1) 카드뉴스 초고속 HTML→PNG 생성기"
    )
    parser.add_argument("listing_no", nargs="?", help="매물번호 (예: 1820)")
    parser.add_argument("--formats", default="4x5,1x1", help="출력 비율 목록 (기본: 4x5,1x1)")
    parser.add_argument("--out", default="", help="출력 디렉토리 (기본: output/cardnews/<매물번호>)")
    parser.add_argument("--listing-only", action="store_true", help="해당 매물 본문 사진만 사용(동일 건물 다른 매물 사진 제외)")
    parser.add_argument("--scale", type=int, default=1, choices=[1, 2], help="렌더링 배율 (1=1080px, 2=2160px)")
    parser.add_argument("--list", action="store_true", help="최근 매물번호 20개 목록 출력")
    args = parser.parse_args()

    posts = load_posts()
    if args.list:
        shown = 0
        for p in posts:
            no = extract_listing_no(p)
            if no:
                print(f"  {no:>5s} | {p.get('date','')} | {p.get('title','')[:65]}")
                shown += 1
                if shown >= 20:
                    break
        return 0

    if not args.listing_no:
        parser.print_help()
        return 1

    t0 = time.perf_counter()
    post = find_listing(posts, args.listing_no)
    data = parse_listing(posts, post, include_building_photos=not args.listing_only)

    formats = [x.strip() for x in args.formats.split(",") if x.strip() in ("4x5", "1x1")]
    if not formats:
        raise ValueError("--formats는 4x5, 1x1 중 하나 이상이어야 합니다.")

    out_dir = Path(args.out) if args.out else (DEFAULT_OUT_BASE / str(args.listing_no))
    results = render_pngs(data, formats, out_dir, scale=args.scale)
    elapsed = time.perf_counter() - t0

    print(f"\n✅ 매물번호 {data['listing_no']} 카드뉴스 생성 완료! ({elapsed:.2f}초)")
    print(f"   - 법정 필수 매물정보 항목 수: {len(data['specs'])}개 (posts.json 원본 100% 반영)")
    if data["related_photos_used"]:
        print(f"   - 동일 건물 공개 매물 보조 사진 사용: {data['related_photos_used']}")
    if data["warnings"]:
        print("   ⚠️ 법정 표기 검수 경고:")
        for w in data["warnings"]:
            print(f"      · {w}")
    else:
        print("   🛡️ 공인중개사법 필수 표기 자동 검증: 통과 (누락·기준점 미기재 없음)")
    for fmt, paths in results.items():
        print(f"   - [{fmt}] {len(paths)}장 저장 -> {paths[0].parent}")
    print(f"   - 캡션 파일 -> {out_dir / 'caption.txt'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
