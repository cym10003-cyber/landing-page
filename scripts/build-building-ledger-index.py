#!/usr/bin/env python3
"""
국토교통부 건축HUB(hub.go.kr) 건축물대장 표제부·총괄표제부 → 대구광역시·경산시 사용승인일 역검색 인덱스 빌더

Usage:
  # 로컬 다운로드된 zip 파일로 빌드:
  python3 scripts/build-building-ledger-index.py \
    --title-zip /tmp/hub_data/title.zip \
    --recap-zip /tmp/hub_data/recap_title.zip \
    --out-dir ../landing-page-assets/data/building-ledger

  # hub.go.kr에서 최신 월간 대용량 파일 자동 다운로드 후 빌드:
  python3 scripts/build-building-ledger-index.py --download \
    --out-dir ../landing-page-assets/data/building-ledger
"""

import argparse
import collections
import datetime
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.parse
import urllib.request
import http.cookiejar
import zipfile
from pathlib import Path

REGIONS = {
    "27110": {"name": "대구광역시 중구", "short": "대구 중구"},
    "27140": {"name": "대구광역시 동구", "short": "대구 동구"},
    "27170": {"name": "대구광역시 서구", "short": "대구 서구"},
    "27200": {"name": "대구광역시 남구", "short": "대구 남구"},
    "27230": {"name": "대구광역시 북구", "short": "대구 북구"},
    "27260": {"name": "대구광역시 수성구", "short": "대구 수성구"},
    "27290": {"name": "대구광역시 달서구", "short": "대구 달서구"},
    "27710": {"name": "대구광역시 달성군", "short": "대구 달성군"},
    "27720": {"name": "대구광역시 군위군", "short": "대구 군위군"},
    "47290": {"name": "경상북도 경산시", "short": "경북 경산시"},
}

TARGET_SGG_CODES = set(REGIONS.keys())


def clean_date(raw: str) -> str:
    """Normalize 사용승인일 into YYYYMMDD, YYYYMM, or YYYY (1900~2029), else ''."""
    s = (raw or "").strip()
    if not s:
        return ""
    s2 = re.sub(r"\s+", "0", s)
    if re.fullmatch(r"\d{8}", s2):
        y, m, d = int(s2[:4]), int(s2[4:6]), int(s2[6:8])
        if 1900 <= y <= 2029 and 1 <= m <= 12 and 1 <= d <= 31:
            return s2
        if 1900 <= y <= 2029 and 1 <= m <= 12 and d == 0:
            return s2[:6]
        if 1900 <= y <= 2029 and m == 0 and d == 0:
            return s2[:4]
        return ""
    if re.fullmatch(r"\d{6}", s2):
        y, m = int(s2[:4]), int(s2[4:6])
        if 1900 <= y <= 2029 and 1 <= m <= 12:
            return s2
        if 1900 <= y <= 2029:
            return s2[:4]
        return ""
    if re.fullmatch(r"\d{4}", s2):
        y = int(s2)
        if 1900 <= y <= 2029:
            return s2
        return ""
    return ""


def parse_float(val: str) -> float:
    s = (val or "").strip()
    if not s:
        return 0.0
    try:
        v = float(s)
        return round(v, 1) if v > 0 else 0.0
    except ValueError:
        return 0.0


def parse_int(val: str) -> int:
    s = (val or "").strip()
    if not s:
        return 0
    try:
        v = int(float(s))
        return v if v > 0 else 0
    except ValueError:
        return 0


def parse_jibun(sgg: str, plat_plc: str, plat_gb: str, bun: str, ji: str):
    """Extract (dong_name, jibun_tail) cleanly from 대지위치 + 번/지."""
    region_prefix = REGIONS[sgg]["name"]
    addr = re.sub(r"\s+", " ", (plat_plc or "").strip())
    rest = addr
    if rest.startswith(region_prefix + " "):
        rest = rest[len(region_prefix) + 1:].strip()
    else:
        # Handle legacy 군위군 addresses that might still say 경상북도 군위군
        parts = rest.split(" ")
        if len(parts) >= 3 and parts[0].endswith(("시", "도")):
            rest = " ".join(parts[2:]).strip()

    # Typical rest:
    # "범어동 123-4번지"
    # "논공읍 삼리리 661-1번지"
    # "다사읍 매곡리 산 12-3번지"
    # "동인동1가 409번지"
    # "와촌면 음양리 1218-10번지"
    rest_clean = re.sub(r"번지$", "", rest).strip()

    # Split administrative dong/eup-myeon-ri from lot number
    m = re.match(r"^(.+?)\s+((?:산\s*)?\d+(?:-\d+)?(?:\s+.*)?)$", rest_clean)
    if m:
        dong = m.group(1).strip()
        tail = re.sub(r"\s+", " ", m.group(2).strip())
        return dong, tail

    # Fallback using bun/ji columns
    b_int = int(bun) if bun.isdigit() else 0
    j_int = int(ji) if ji.isdigit() else 0
    san = "산 " if plat_gb == "1" else ""
    if b_int > 0:
        tail = f"{san}{b_int}-{j_int}" if j_int > 0 else f"{san}{b_int}"
    else:
        tail = ""
    dong = rest_clean or "미상"
    return dong, tail


def clean_road(sgg: str, road_plc: str, dong: str) -> str:
    """Strip '<sido> <sgg> ' prefix and redundant trailing ' (동)' from road address."""
    r = re.sub(r"\s+", " ", (road_plc or "").strip())
    if not r:
        return ""
    region_prefix = REGIONS[sgg]["name"]
    if r.startswith(region_prefix + " "):
        r = r[len(region_prefix) + 1:].strip()
    else:
        parts = r.split(" ")
        if len(parts) >= 3 and parts[0].endswith(("시", "도")) and parts[1].endswith(("구", "군", "시")):
            r = " ".join(parts[2:]).strip()
    # Strip trailing " (범어동)" or " (논공읍 삼리리)" if it duplicates dong
    if dong and r.endswith(f" ({dong})"):
        r = r[: -(len(dong) + 3)].strip()
    else:
        # Also strip trailing "(...동)" / "(...리)" if exact suffix
        r = re.sub(r"\s*\([^)]*[동가리로읍면]\)$", "", r).strip()
    return r


def compact_units(hhld: int, fmly: int, ho: int) -> str:
    parts = []
    if hhld > 0:
        parts.append(f"{hhld}세")
    if fmly > 0:
        parts.append(f"{fmly}가")
    if ho > 0:
        parts.append(f"{ho}호")
    return "/".join(parts)


def shard_key_for_year(year: int) -> str:
    if year < 1950:
        return "pre1950"
    if year < 1960:
        return "1950-1959"
    if year < 1965:
        return "1960-1964"
    if year < 1970:
        return "1965-1969"
    return str(year)


def download_latest_from_hub(download_dir: Path):
    """Download latest 표제부(0303) & 총괄표제부(0302) from hub.go.kr 대용량 제공 서비스."""
    download_dir.mkdir(parents=True, exist_ok=True)
    cj = http.cookiejar.CookieJar()
    opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
    opener.addheaders = [("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36")]

    list_url = "https://www.hub.go.kr/portal/opn/lps/idx-lgcpt-pvsn-srvc-list.do?opnLgcptTaskSeCd=03"
    html = opener.open(list_url, timeout=30).read().decode("utf-8", errors="replace")

    csrf_m = re.search(r'name="_csrf"\s+content="([^"]+)"', html)
    if not csrf_m:
        raise RuntimeError("Could not locate CSRF token on hub.go.kr")
    csrf = csrf_m.group(1)

    # Extract latest file IDs and month labels for 0303 (표제부) and 0302 (총괄표제부)
    m_title = re.search(r"fnDownloadPop\('03','0303','([^']+)'\)", html)
    m_recap = re.search(r"fnDownloadPop\('03','0302','([^']+)'\)", html)
    m_month = re.search(r"표제부\s*\((\d{4})년\s*(\d{1,2})월\)", html)
    if not m_title or not m_recap:
        raise RuntimeError("Could not locate 표제부/총괄표제부 download IDs on hub.go.kr")

    data_month = f"{m_month.group(1)}-{int(m_month.group(2)):02d}" if m_month else ""

    def fetch_one(task_cd: str, file_id: str, out_path: Path):
        log_req = urllib.request.Request(
            "https://www.hub.go.kr/portal/opn/lps/idx-srvc-hstry-insert.do",
            data=urllib.parse.urlencode({
                "opnLgcptTaskSeCd": "03",
                "opnTaskCd": task_cd,
                "opnPrcusePrpsCd": "1",
            }).encode(),
            headers={"X-CSRF-TOKEN": csrf, "X-Requested-With": "XMLHttpRequest"},
        )
        opener.open(log_req, timeout=30).read()

        dl_req = urllib.request.Request(
            "https://www.hub.go.kr/cmm/fms/fileOpnDown.do",
            data=urllib.parse.urlencode({"_csrf": csrf, "srvrFileNm": file_id}).encode(),
        )
        print(f"[download] task={task_cd} file={file_id} -> {out_path}", flush=True)
        with opener.open(dl_req, timeout=600) as resp, open(out_path, "wb") as out_f:
            while True:
                chunk = resp.read(1024 * 1024)
                if not chunk:
                    break
                out_f.write(chunk)
        print(f"[download] done: {out_path.stat().st_size / (1024*1024):.1f} MB", flush=True)

    recap_zip = download_dir / "recap_title.zip"
    title_zip = download_dir / "title.zip"
    fetch_one("0302", m_recap.group(1), recap_zip)
    fetch_one("0303", m_title.group(1), title_zip)
    return title_zip, recap_zip, data_month


def extract_filtered_lines_from_zip(zip_path: Path):
    """Fast stream matching Daegu(27*) and Gyeongsan(47290) lines via unzip -p | rg."""
    # Check if rg and unzip are available for maximum speed on 3.8GB txt
    try:
        p1 = subprocess.Popen(["unzip", "-p", str(zip_path)], stdout=subprocess.PIPE)
        p2 = subprocess.Popen(
            ["rg", "-a", r"\|(27[0-9]{3}|47290)\|"],
            stdin=p1.stdout,
            stdout=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        p1.stdout.close()
        for line in p2.stdout:
            yield line
        p2.wait()
        p1.wait()
        return
    except FileNotFoundError:
        pass

    # Pure-Python fallback
    with zipfile.ZipFile(zip_path) as zf:
        txt_name = zf.namelist()[0]
        with zf.open(txt_name) as f:
            for raw in f:
                if b"|27" in raw or b"|47290|" in raw:
                    yield raw.decode("utf-8", errors="replace")


def detect_zip_metadata(title_zip: Path, explicit_month: str = ""):
    with zipfile.ZipFile(title_zip) as zf:
        info = zf.infolist()[0]
        dt = datetime.datetime(*info.date_time)
        published_at = dt.strftime("%Y-%m-%d")
        if explicit_month:
            data_month = explicit_month
        else:
            # hub.go.kr publishes month M-1 data around day 20 of month M
            prev_month = (dt.replace(day=1) - datetime.timedelta(days=1))
            data_month = prev_month.strftime("%Y-%m")
        return data_month, published_at


def build_index(title_zip: Path, recap_zip: Path, out_dir: Path, data_month_hint: str = ""):
    data_month, published_at = detect_zip_metadata(title_zip, data_month_hint)
    print(f"[build] dataMonth={data_month}, publishedAt={published_at}", flush=True)

    # 1. Load 총괄표제부 (recap_title.zip) first for enrichment & unique parcel+date entries
    recap_by_parcel = {}  # parcel -> best metadata (platArea, totPkng, bldNm, road)
    recap_rows = []       # rows with valid approval date

    print("[build] Scanning 총괄표제부...", flush=True)
    for line in extract_filtered_lines_from_zip(recap_zip):
        cols = line.rstrip("\r\n").split("|")
        if len(cols) < 51:
            continue
        sgg = cols[10].strip()
        if sgg not in TARGET_SGG_CODES:
            continue
        bjd = cols[11].strip()
        plat_gb = cols[12].strip()
        bun = cols[13].strip()
        ji = cols[14].strip()
        parcel = (sgg, bjd, plat_gb, bun, ji)

        plat_area = parse_float(cols[24])
        tot_area = parse_float(cols[27])
        tot_pkng = parse_int(cols[38])
        if tot_pkng == 0:
            tot_pkng = (
                parse_int(cols[39]) + parse_int(cols[41]) +
                parse_int(cols[43]) + parse_int(cols[45])
            )
        bld_nm = re.sub(r"\s+", " ", cols[9].strip())
        road_raw = cols[8].strip()

        prev = recap_by_parcel.get(parcel)
        if not prev or plat_area > prev["plat_area"] or tot_pkng > prev["tot_pkng"]:
            recap_by_parcel[parcel] = {
                "plat_area": max(plat_area, prev["plat_area"] if prev else 0.0),
                "tot_pkng": max(tot_pkng, prev["tot_pkng"] if prev else 0),
                "bld_nm": bld_nm or (prev["bld_nm"] if prev else ""),
                "road_raw": road_raw or (prev["road_raw"] if prev else ""),
            }

        dt = clean_date(cols[49])
        if dt:
            dong, jb = parse_jibun(sgg, cols[7], plat_gb, bun, ji)
            rd = clean_road(sgg, road_raw, dong)
            purp = cols[31].strip() or "기타"
            ep = re.sub(r"\s+", " ", cols[32].strip())
            if ep == purp:
                ep = ""
            elif len(ep) > 60:
                ep = ep[:60]
            hh = compact_units(parse_int(cols[33]), parse_int(cols[34]), parse_int(cols[55]) if len(cols) > 55 else 0)
            is_set = cols[1].strip() == "2"
            flag = 5 if is_set else 4  # 총괄표제부
            recap_rows.append((parcel, dt, sgg, dong, jb, rd, bld_nm, "", purp, ep, plat_area, tot_area, 0, 0, hh, tot_pkng, 0, flag))

    print(f"[build] 총괄표제부 parcels={len(recap_by_parcel):,}, dated rows={len(recap_rows):,}", flush=True)

    # 2. Scan 표제부 (title.zip)
    print("[build] Scanning 표제부...", flush=True)
    main_parcel_dates = set()
    all_records = []  # tuples: (dt, sgg, dong, jb, rd, bn, dn, purp, ep, pa, ta, gf, uf, hh, pk, ev, flag)
    atch_candidates = []

    for line in extract_filtered_lines_from_zip(title_zip):
        cols = line.rstrip("\r\n").split("|")
        if len(cols) < 62:
            continue
        sgg = cols[8].strip()
        if sgg not in TARGET_SGG_CODES:
            continue
        dt = clean_date(cols[60])
        if not dt:
            continue

        bjd = cols[9].strip()
        plat_gb = cols[10].strip()
        bun = cols[11].strip()
        ji = cols[12].strip()
        parcel = (sgg, bjd, plat_gb, bun, ji)

        is_atch = cols[23].strip() == "1"
        is_set = cols[1].strip() == "2"
        dong, jb = parse_jibun(sgg, cols[5], plat_gb, bun, ji)
        recap_meta = recap_by_parcel.get(parcel)

        road_raw = cols[6].strip() or (recap_meta["road_raw"] if recap_meta else "")
        rd = clean_road(sgg, road_raw, dong)

        bn = re.sub(r"\s+", " ", cols[7].strip())
        if not bn and recap_meta:
            bn = recap_meta["bld_nm"]

        dn = re.sub(r"\s+", " ", cols[22].strip())
        if dn in ("주건축물제1동", "주1동", "1"):
            dn = ""

        purp = cols[35].strip() or "기타"
        ep = re.sub(r"\s+", " ", cols[36].strip())
        if ep == purp:
            ep = ""
        elif len(ep) > 60:
            ep = ep[:60]

        pa = parse_float(cols[25])
        if pa == 0.0 and recap_meta:
            pa = recap_meta["plat_area"]
        ta = parse_float(cols[28])
        gf = parse_int(cols[43])
        uf = parse_int(cols[44])
        hh = compact_units(
            parse_int(cols[40]),
            parse_int(cols[41]),
            parse_int(cols[66]) if len(cols) > 66 else 0,
        )
        pk = parse_int(cols[50]) + parse_int(cols[52]) + parse_int(cols[54]) + parse_int(cols[56])
        if pk == 0 and recap_meta and is_set:
            pk = recap_meta["tot_pkng"]
        ev = parse_int(cols[45]) + parse_int(cols[46])

        if not is_atch:
            flag = 1 if is_set else 0
            main_parcel_dates.add((parcel, dt))
            all_records.append((dt, sgg, dong, jb, rd, bn, dn, purp, ep, pa, ta, gf, uf, hh, pk, ev, flag))
        else:
            flag = 3 if is_set else 2
            atch_candidates.append((parcel, dt, sgg, dong, jb, rd, bn, dn, purp, ep, pa, ta, gf, uf, hh, pk, ev, flag))

    # Add unique 부속건축물 (whose parcel+date has no 주건축물)
    added_atch = 0
    for rec in atch_candidates:
        parcel, dt = rec[0], rec[1]
        if (parcel, dt) not in main_parcel_dates:
            all_records.append(rec[1:])
            added_atch += 1

    # Add unique 총괄표제부 (whose parcel+date has no 표제부 주건축물)
    added_recap = 0
    seen_recap = set()
    for rec in recap_rows:
        parcel, dt = rec[0], rec[1]
        if (parcel, dt) not in main_parcel_dates and (parcel, dt) not in seen_recap:
            seen_recap.add((parcel, dt))
            all_records.append(rec[1:])
            added_recap += 1

    print(
        f"[build] Total indexed records={len(all_records):,} "
        f"(주건축물={len(all_records)-added_atch-added_recap:,}, 단독부속={added_atch:,}, 총괄단독={added_recap:,})",
        flush=True,
    )

    # 3. Bucket records by shard (single year for >=1970, grouped decades for <1970)
    shards_raw = collections.defaultdict(list)
    region_counts = collections.Counter()
    dongs_by_sgg = collections.defaultdict(set)
    year_to_shard = {}
    purp_counts = collections.Counter()

    for rec in all_records:
        dt, sgg, dong = rec[0], rec[1], rec[2]
        yr = int(dt[:4])
        sk = shard_key_for_year(yr)
        year_to_shard[str(yr)] = sk
        shards_raw[sk].append(rec)
        region_counts[sgg] += 1
        dongs_by_sgg[sgg].add(dong)
        purp_counts[rec[7]] += 1

    # 4. Write compact sharded JSON files
    by_year_dir = out_dir / "by-year"
    by_year_dir.mkdir(parents=True, exist_ok=True)
    # Clean stale json files
    for old_f in by_year_dir.glob("*.json"):
        old_f.unlink()

    shards_meta = {}
    total_bytes = 0
    max_file_bytes = 0
    max_file_name = ""

    for sk in sorted(shards_raw.keys()):
        recs = shards_raw[sk]
        is_single_year = re.fullmatch(r"\d{4}", sk) is not None

        # Per-shard lookup tables for dongs and main purposes
        dong_idx_map = {}
        dong_list = []
        purp_idx_map = {}
        purp_list = []
        date_map = collections.defaultdict(list)

        # Sort records deterministically: date, sgg, dong, jibun, dongNm
        recs.sort(key=lambda r: (r[0], r[1], r[2], r[3], r[6]))

        for rec in recs:
            dt, sgg, dong, jb, rd, bn, dn, purp, ep, pa, ta, gf, uf, hh, pk, ev, flag = rec
            dk = f"{sgg}|{dong}"
            di = dong_idx_map.get(dk)
            if di is None:
                di = len(dong_list)
                dong_idx_map[dk] = di
                dong_list.append(dk)

            pi = purp_idx_map.get(purp)
            if pi is None:
                pi = len(purp_list)
                purp_idx_map[purp] = pi
                purp_list.append(purp)

            # For single-year shards, strip the 4-digit year prefix -> "MMDD", "MM", or ""
            # For multi-year shards, keep full dt -> "YYYYMMDD", "YYYYMM", or "YYYY"
            mkey = dt[4:] if is_single_year else dt

            # Trim trailing .0 on floats for smaller JSON
            pa_v = int(pa) if pa == int(pa) else pa
            ta_v = int(ta) if ta == int(ta) else ta

            date_map[mkey].append([di, jb, rd, bn, dn, pi, ep, pa_v, ta_v, gf, uf, hh, pk, ev, flag])

        shard_obj = {
            "s": sk,
            "m1": 1 if is_single_year else 0,
            "d": dong_list,
            "u": purp_list,
            "m": dict(date_map),
        }
        shard_path = by_year_dir / f"{sk}.json"
        payload = json.dumps(shard_obj, ensure_ascii=False, separators=(",", ":"))
        shard_path.write_text(payload, encoding="utf-8")
        sz = shard_path.stat().st_size
        total_bytes += sz
        if sz > max_file_bytes:
            max_file_bytes = sz
            max_file_name = shard_path.name
        shards_meta[sk] = {"file": f"by-year/{sk}.json", "count": len(recs), "bytes": sz}

    meta = {
        "version": 1,
        "source": "국토교통부 건축HUB (hub.go.kr) 건축물대장 표제부·총괄표제부",
        "dataMonth": data_month,
        "publishedAt": published_at,
        "builtAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%d"),
        "totalRecords": len(all_records),
        "regions": {
            code: {
                "name": info["name"],
                "short": info["short"],
                "count": region_counts.get(code, 0),
            }
            for code, info in REGIONS.items()
        },
        "dongs": {
            code: sorted(dongs_by_sgg.get(code, set()))
            for code in REGIONS.keys()
        },
        "topPurposes": [p for p, _ in purp_counts.most_common(25)],
        "yearToShard": dict(sorted(year_to_shard.items())),
        "shards": shards_meta,
    }

    meta_path = out_dir / "meta.json"
    meta_path.write_text(json.dumps(meta, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    total_bytes += meta_path.stat().st_size

    print(f"[build] Wrote {len(shards_meta)} shards + meta.json -> {out_dir}")
    print(f"[build] Total size: {total_bytes / (1024*1024):.2f} MB | Largest shard: {max_file_name} ({max_file_bytes/1024:.1f} KB)")


def main():
    parser = argparse.ArgumentParser(description="Build Daegu & Gyeongsan building approval-date lookup index")
    parser.add_argument("--download", action="store_true", help="Auto-download latest monthly zip files from hub.go.kr")
    parser.add_argument("--title-zip", type=Path, help="Path to 표제부 zip file")
    parser.add_argument("--recap-zip", type=Path, help="Path to 총괄표제부 zip file")
    parser.add_argument("--data-month", default="", help="Optional YYYY-MM data month label")
    parser.add_argument("--out-dir", type=Path, required=True, help="Output directory for meta.json and by-year/*.json")
    args = parser.parse_args()

    if args.download:
        with tempfile.TemporaryDirectory(prefix="hub_dl_") as tmpdir:
            title_zip, recap_zip, data_month = download_latest_from_hub(Path(tmpdir))
            build_index(title_zip, recap_zip, args.out_dir, args.data_month or data_month)
    else:
        if not args.title_zip or not args.recap_zip:
            parser.error("Provide --download or both --title-zip and --recap-zip")
        build_index(args.title_zip, args.recap_zip, args.out_dir, args.data_month)


if __name__ == "__main__":
    main()
