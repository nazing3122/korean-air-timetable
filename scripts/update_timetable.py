#!/usr/bin/env python3
"""
대한항공(KE) 인천국제공항 기점 노선별 타임테이블 자동 업데이트 스크립트.

- 공공데이터포털 '인천국제공항공사 여객편 주간(정기)운항 현황 API (PaxFltSched)'를
  호출해 대한항공(KE) 출발/도착 정기운항 스케줄을 수집합니다.
- 환경변수 ICN_API_KEY가 없거나 API 호출이 실패할 경우 오류로 종료하지 않고
  기존 public/data/timetable.json을 안전하게 유지(또는 샘플 모드 실행)합니다.
- 어제자 timetable.json과 비교해 신규 취항/증편은 is_new=True로,
  출발/도착 시각 또는 운항 요일 변동은 change_note에 자동 기록합니다.
"""

from __future__ import annotations

import argparse
import copy
import json
import logging
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

# ==============================================================================
# 1. 상수: 경로, 타임존, API 엔드포인트
# ==============================================================================

KST = timezone(timedelta(hours=9))
ROOT_DIR = Path(__file__).resolve().parent.parent
TIMETABLE_PATH = ROOT_DIR / "public" / "data" / "timetable.json"

ICN_API_BASE = "http://apis.data.go.kr/B551177/PaxFltSched"
DEPARTURES_ENDPOINT = f"{ICN_API_BASE}/getPaxFltSchedDepartures"
ARRIVALS_ENDPOINT = f"{ICN_API_BASE}/getPaxFltSchedArrivals"

DAY_KEYS_ORDER: list[tuple[str, str]] = [
    ("monday", "월"),
    ("tuesday", "화"),
    ("wednesday", "수"),
    ("thursday", "목"),
    ("friday", "금"),
    ("saturday", "토"),
    ("sunday", "일"),
]
ALL_DAYS_KO: list[str] = [ko for _, ko in DAY_KEYS_ORDER]

# ==============================================================================
# 2. 상수: 권역 메타데이터 & 공항(IATA) → 도시명/권역 매핑 딕셔너리
# ==============================================================================

REGION_CONFIG: list[dict[str, str]] = [
    {"id": "europe", "name": "유럽 노선", "color": "#355C8C"},
    {"id": "americas", "name": "미주 노선", "color": "#1D4ED8"},
    {"id": "japan", "name": "일본 노선", "color": "#BE123C"},
    {"id": "southeast_asia", "name": "동남아·서남아 노선", "color": "#B45309"},
    {"id": "china", "name": "중국·대만 노선", "color": "#C2410C"},
    {"id": "oceania", "name": "대양주 노선", "color": "#0369A1"},
    {"id": "middle_east", "name": "중동 노선", "color": "#0F766E"},
    {"id": "mongolia", "name": "몽골·중앙아 노선", "color": "#15803D"},
    {"id": "domestic_transfer", "name": "환승전용내항기", "color": "#5B21B6"},
]

# IATA 공항코드 → { city_ko: 국문 도시명, region_id: 권역 ID,
#                  block_min: 평균 비행시간(분), tz_offset_kst: KST 대비 시차(시간) }
AIRPORT_MAP: dict[str, dict[str, Any]] = {
    # 유럽 노선
    "CDG": {"city_ko": "파리", "region_id": "europe", "block_min": 870, "tz_offset_kst": -8.0},
    "LHR": {"city_ko": "런던", "region_id": "europe", "block_min": 875, "tz_offset_kst": -9.0},
    "FRA": {"city_ko": "프랑크푸르트", "region_id": "europe", "block_min": 855, "tz_offset_kst": -8.0},
    "MAD": {"city_ko": "마드리드", "region_id": "europe", "block_min": 885, "tz_offset_kst": -8.0},
    "FCO": {"city_ko": "로마", "region_id": "europe", "block_min": 870, "tz_offset_kst": -8.0},
    "AMS": {"city_ko": "암스테르담", "region_id": "europe", "block_min": 865, "tz_offset_kst": -8.0},
    "PRG": {"city_ko": "프라하", "region_id": "europe", "block_min": 750, "tz_offset_kst": -8.0},
    "LIS": {"city_ko": "리스본", "region_id": "europe", "block_min": 905, "tz_offset_kst": -9.0},
    "VIE": {"city_ko": "비엔나", "region_id": "europe", "block_min": 765, "tz_offset_kst": -8.0},
    "ZRH": {"city_ko": "취리히", "region_id": "europe", "block_min": 850, "tz_offset_kst": -8.0},
    "MXP": {"city_ko": "밀라노", "region_id": "europe", "block_min": 845, "tz_offset_kst": -8.0},
    "BUD": {"city_ko": "부다페스트", "region_id": "europe", "block_min": 760, "tz_offset_kst": -8.0},
    "IST": {"city_ko": "이스탄불", "region_id": "europe", "block_min": 725, "tz_offset_kst": -6.0},
    "BCN": {"city_ko": "바르셀로나", "region_id": "europe", "block_min": 875, "tz_offset_kst": -8.0},
    # 미주 노선
    "LAX": {"city_ko": "로스앤젤레스", "region_id": "americas", "block_min": 650, "tz_offset_kst": -17.0},
    "JFK": {"city_ko": "뉴욕", "region_id": "americas", "block_min": 855, "tz_offset_kst": -14.0},
    "SFO": {"city_ko": "샌프란시스코", "region_id": "americas", "block_min": 630, "tz_offset_kst": -17.0},
    "ATL": {"city_ko": "애틀랜타", "region_id": "americas", "block_min": 825, "tz_offset_kst": -14.0},
    "SEA": {"city_ko": "시애틀", "region_id": "americas", "block_min": 615, "tz_offset_kst": -17.0},
    "YVR": {"city_ko": "밴쿠버", "region_id": "americas", "block_min": 595, "tz_offset_kst": -17.0},
    "HNL": {"city_ko": "호놀룰루", "region_id": "americas", "block_min": 475, "tz_offset_kst": -19.0},
    "ORD": {"city_ko": "시카고", "region_id": "americas", "block_min": 780, "tz_offset_kst": -15.0},
    "DFW": {"city_ko": "댈러스", "region_id": "americas", "block_min": 775, "tz_offset_kst": -15.0},
    "IAD": {"city_ko": "워싱턴D.C.", "region_id": "americas", "block_min": 830, "tz_offset_kst": -14.0},
    "BOS": {"city_ko": "보스턴", "region_id": "americas", "block_min": 840, "tz_offset_kst": -14.0},
    "LAS": {"city_ko": "라스베이거스", "region_id": "americas", "block_min": 665, "tz_offset_kst": -17.0},
    "YYZ": {"city_ko": "토론토", "region_id": "americas", "block_min": 805, "tz_offset_kst": -14.0},
    "DTW": {"city_ko": "디트로이트", "region_id": "americas", "block_min": 800, "tz_offset_kst": -14.0},
    "MSP": {"city_ko": "미니애폴리스", "region_id": "americas", "block_min": 760, "tz_offset_kst": -15.0},
    "SLC": {"city_ko": "솔트레이크시티", "region_id": "americas", "block_min": 700, "tz_offset_kst": -16.0},
    "MEX": {"city_ko": "멕시코시티", "region_id": "americas", "block_min": 840, "tz_offset_kst": -15.0},
    # 일본 노선
    "NRT": {"city_ko": "도쿄(나리타)", "region_id": "japan", "block_min": 145, "tz_offset_kst": 0.0},
    "HND": {"city_ko": "도쿄(하네다)", "region_id": "japan", "block_min": 130, "tz_offset_kst": 0.0},
    "KIX": {"city_ko": "오사카", "region_id": "japan", "block_min": 110, "tz_offset_kst": 0.0},
    "UKB": {"city_ko": "고베", "region_id": "japan", "block_min": 110, "tz_offset_kst": 0.0},
    "FUK": {"city_ko": "후쿠오카", "region_id": "japan", "block_min": 85, "tz_offset_kst": 0.0},
    "CTS": {"city_ko": "삿포로", "region_id": "japan", "block_min": 160, "tz_offset_kst": 0.0},
    "NGO": {"city_ko": "나고야", "region_id": "japan", "block_min": 115, "tz_offset_kst": 0.0},
    "OKA": {"city_ko": "오키나와", "region_id": "japan", "block_min": 145, "tz_offset_kst": 0.0},
    "KOJ": {"city_ko": "가고시마", "region_id": "japan", "block_min": 100, "tz_offset_kst": 0.0},
    "OKJ": {"city_ko": "오카야마", "region_id": "japan", "block_min": 100, "tz_offset_kst": 0.0},
    "AOJ": {"city_ko": "아오모리", "region_id": "japan", "block_min": 150, "tz_offset_kst": 0.0},
    "KIJ": {"city_ko": "니가타", "region_id": "japan", "block_min": 125, "tz_offset_kst": 0.0},
    "KMQ": {"city_ko": "고마쓰", "region_id": "japan", "block_min": 115, "tz_offset_kst": 0.0},
    "NGS": {"city_ko": "나가사키", "region_id": "japan", "block_min": 90, "tz_offset_kst": 0.0},
    "KMJ": {"city_ko": "구마모토", "region_id": "japan", "block_min": 95, "tz_offset_kst": 0.0},
    "OIT": {"city_ko": "오이타", "region_id": "japan", "block_min": 95, "tz_offset_kst": 0.0},
    "TAK": {"city_ko": "다카마쓰", "region_id": "japan", "block_min": 100, "tz_offset_kst": 0.0},
    "KKJ": {"city_ko": "키타큐슈", "region_id": "japan", "block_min": 85, "tz_offset_kst": 0.0},
    "KMI": {"city_ko": "미야자키", "region_id": "japan", "block_min": 100, "tz_offset_kst": 0.0},
    "SDJ": {"city_ko": "센다이", "region_id": "japan", "block_min": 140, "tz_offset_kst": 0.0},
    "HIJ": {"city_ko": "히로시마", "region_id": "japan", "block_min": 95, "tz_offset_kst": 0.0},
    "SHI": {"city_ko": "미야코지마", "region_id": "japan", "block_min": 155, "tz_offset_kst": 0.0},
    "ISG": {"city_ko": "이시가키지마", "region_id": "japan", "block_min": 160, "tz_offset_kst": 0.0},
    "UBJ": {"city_ko": "야마구치 우베", "region_id": "japan", "block_min": 90, "tz_offset_kst": 0.0},
    "SHM": {"city_ko": "시라하마", "region_id": "japan", "block_min": 115, "tz_offset_kst": 0.0},
    "MYJ": {"city_ko": "마쓰야마", "region_id": "japan", "block_min": 100, "tz_offset_kst": 0.0},
    "YGJ": {"city_ko": "요나고", "region_id": "japan", "block_min": 95, "tz_offset_kst": 0.0},
    "FSZ": {"city_ko": "시즈오카", "region_id": "japan", "block_min": 125, "tz_offset_kst": 0.0},
    "HKD": {"city_ko": "하코다테", "region_id": "japan", "block_min": 155, "tz_offset_kst": 0.0},
    # 중국·대만 노선
    "PVG": {"city_ko": "상하이", "region_id": "china", "block_min": 130, "tz_offset_kst": -1.0},
    "SHA": {"city_ko": "상하이(홍차오)", "region_id": "china", "block_min": 130, "tz_offset_kst": -1.0},
    "PEK": {"city_ko": "베이징", "region_id": "china", "block_min": 135, "tz_offset_kst": -1.0},
    "PKX": {"city_ko": "베이징(다싱)", "region_id": "china", "block_min": 135, "tz_offset_kst": -1.0},
    "HKG": {"city_ko": "홍콩", "region_id": "china", "block_min": 235, "tz_offset_kst": -1.0},
    "TPE": {"city_ko": "타이베이", "region_id": "china", "block_min": 175, "tz_offset_kst": -1.0},
    "RMQ": {"city_ko": "타이중", "region_id": "china", "block_min": 185, "tz_offset_kst": -1.0},
    "KHH": {"city_ko": "가오슝", "region_id": "china", "block_min": 185, "tz_offset_kst": -1.0},
    "CAN": {"city_ko": "광저우", "region_id": "china", "block_min": 235, "tz_offset_kst": -1.0},
    "TAO": {"city_ko": "칭다오", "region_id": "china", "block_min": 100, "tz_offset_kst": -1.0},
    "SZX": {"city_ko": "선전", "region_id": "china", "block_min": 235, "tz_offset_kst": -1.0},
    "DLC": {"city_ko": "다롄", "region_id": "china", "block_min": 85, "tz_offset_kst": -1.0},
    "SHE": {"city_ko": "선양", "region_id": "china", "block_min": 105, "tz_offset_kst": -1.0},
    "TSN": {"city_ko": "톈진", "region_id": "china", "block_min": 120, "tz_offset_kst": -1.0},
    "XMN": {"city_ko": "샤먼", "region_id": "china", "block_min": 195, "tz_offset_kst": -1.0},
    "NKG": {"city_ko": "난징", "region_id": "china", "block_min": 145, "tz_offset_kst": -1.0},
    "WUH": {"city_ko": "우한", "region_id": "china", "block_min": 190, "tz_offset_kst": -1.0},
    "XIY": {"city_ko": "시안", "region_id": "china", "block_min": 215, "tz_offset_kst": -1.0},
    "MFM": {"city_ko": "마카오", "region_id": "china", "block_min": 240, "tz_offset_kst": -1.0},
    "HGH": {"city_ko": "항저우", "region_id": "china", "block_min": 140, "tz_offset_kst": -1.0},
    "YNT": {"city_ko": "옌타이", "region_id": "china", "block_min": 95, "tz_offset_kst": -1.0},
    "WEH": {"city_ko": "웨이하이", "region_id": "china", "block_min": 85, "tz_offset_kst": -1.0},
    "YNJ": {"city_ko": "옌지(연길)", "region_id": "china", "block_min": 130, "tz_offset_kst": -1.0},
    "HRB": {"city_ko": "하얼빈", "region_id": "china", "block_min": 145, "tz_offset_kst": -1.0},
    "CGQ": {"city_ko": "창춘", "region_id": "china", "block_min": 130, "tz_offset_kst": -1.0},
    "CGO": {"city_ko": "정저우", "region_id": "china", "block_min": 155, "tz_offset_kst": -1.0},
    "CSX": {"city_ko": "장사", "region_id": "china", "block_min": 205, "tz_offset_kst": -1.0},
    "HFE": {"city_ko": "허페이", "region_id": "china", "block_min": 155, "tz_offset_kst": -1.0},
    "FOC": {"city_ko": "푸저우", "region_id": "china", "block_min": 180, "tz_offset_kst": -1.0},
    "DYG": {"city_ko": "장가계", "region_id": "china", "block_min": 225, "tz_offset_kst": -1.0},
    "KMG": {"city_ko": "쿤밍", "region_id": "china", "block_min": 315, "tz_offset_kst": -1.0},
    "TFU": {"city_ko": "청두(톈푸)", "region_id": "china", "block_min": 255, "tz_offset_kst": -1.0},
    "CTU": {"city_ko": "청두", "region_id": "china", "block_min": 255, "tz_offset_kst": -1.0},
    "CKG": {"city_ko": "충칭", "region_id": "china", "block_min": 250, "tz_offset_kst": -1.0},
    "YNZ": {"city_ko": "옌청", "region_id": "china", "block_min": 120, "tz_offset_kst": -1.0},
    # 동남아·서남아 노선
    "BKK": {"city_ko": "방콕", "region_id": "southeast_asia", "block_min": 365, "tz_offset_kst": -2.0},
    "SIN": {"city_ko": "싱가포르", "region_id": "southeast_asia", "block_min": 400, "tz_offset_kst": -1.0},
    "SGN": {"city_ko": "호찌민", "region_id": "southeast_asia", "block_min": 330, "tz_offset_kst": -2.0},
    "HAN": {"city_ko": "하노이", "region_id": "southeast_asia", "block_min": 290, "tz_offset_kst": -2.0},
    "DAD": {"city_ko": "다낭", "region_id": "southeast_asia", "block_min": 305, "tz_offset_kst": -2.0},
    "DPS": {"city_ko": "발리", "region_id": "southeast_asia", "block_min": 430, "tz_offset_kst": -1.0},
    "MNL": {"city_ko": "마닐라", "region_id": "southeast_asia", "block_min": 255, "tz_offset_kst": -1.0},
    "CEB": {"city_ko": "세부", "region_id": "southeast_asia", "block_min": 285, "tz_offset_kst": -1.0},
    "CRK": {"city_ko": "클라크필드", "region_id": "southeast_asia", "block_min": 250, "tz_offset_kst": -1.0},
    "TAG": {"city_ko": "보홀(팡라오)", "region_id": "southeast_asia", "block_min": 295, "tz_offset_kst": -1.0},
    "KUL": {"city_ko": "쿠알라룸푸르", "region_id": "southeast_asia", "block_min": 400, "tz_offset_kst": -1.0},
    "BKI": {"city_ko": "코타키나발루", "region_id": "southeast_asia", "block_min": 340, "tz_offset_kst": -1.0},
    "CNX": {"city_ko": "치앙마이", "region_id": "southeast_asia", "block_min": 365, "tz_offset_kst": -2.0},
    "HKT": {"city_ko": "푸껫", "region_id": "southeast_asia", "block_min": 400, "tz_offset_kst": -2.0},
    "CGK": {"city_ko": "자카르타", "region_id": "southeast_asia", "block_min": 435, "tz_offset_kst": -2.0},
    "PNH": {"city_ko": "프놈펜", "region_id": "southeast_asia", "block_min": 345, "tz_offset_kst": -2.0},
    "KTI": {"city_ko": "프놈펜(떼조)", "region_id": "southeast_asia", "block_min": 345, "tz_offset_kst": -2.0},
    "RGN": {"city_ko": "양곤", "region_id": "southeast_asia", "block_min": 380, "tz_offset_kst": -2.5},
    "CXR": {"city_ko": "나트랑", "region_id": "southeast_asia", "block_min": 325, "tz_offset_kst": -2.0},
    "PQC": {"city_ko": "푸꾸옥", "region_id": "southeast_asia", "block_min": 355, "tz_offset_kst": -2.0},
    "DEL": {"city_ko": "델리", "region_id": "southeast_asia", "block_min": 515, "tz_offset_kst": -3.5},
    "CMB": {"city_ko": "콜롬보", "region_id": "southeast_asia", "block_min": 530, "tz_offset_kst": -3.5},
    "KTM": {"city_ko": "카트만두", "region_id": "southeast_asia", "block_min": 445, "tz_offset_kst": -3.25},
    # 대양주 노선
    "SYD": {"city_ko": "시드니", "region_id": "oceania", "block_min": 625, "tz_offset_kst": 2.0},
    "MEL": {"city_ko": "멜버른", "region_id": "oceania", "block_min": 660, "tz_offset_kst": 2.0},
    "AKL": {"city_ko": "오클랜드", "region_id": "oceania", "block_min": 680, "tz_offset_kst": 4.0},
    "BNE": {"city_ko": "브리즈번", "region_id": "oceania", "block_min": 590, "tz_offset_kst": 1.0},
    "GUM": {"city_ko": "괌", "region_id": "oceania", "block_min": 270, "tz_offset_kst": 1.0},
    "SPN": {"city_ko": "사이판", "region_id": "oceania", "block_min": 265, "tz_offset_kst": 1.0},
    "NAN": {"city_ko": "난디", "region_id": "oceania", "block_min": 600, "tz_offset_kst": 3.0},
    # 중동 노선
    "DXB": {"city_ko": "두바이", "region_id": "middle_east", "block_min": 635, "tz_offset_kst": -5.0},
    "DOH": {"city_ko": "도하", "region_id": "middle_east", "block_min": 650, "tz_offset_kst": -6.0},
    "RUH": {"city_ko": "리야드", "region_id": "middle_east", "block_min": 665, "tz_offset_kst": -6.0},
    "TLV": {"city_ko": "텔아비브", "region_id": "middle_east", "block_min": 710, "tz_offset_kst": -7.0},
    # 몽골·중앙아 노선
    "UBN": {"city_ko": "울란바토르", "region_id": "mongolia", "block_min": 220, "tz_offset_kst": -1.0},
    "TAS": {"city_ko": "타슈켄트", "region_id": "mongolia", "block_min": 445, "tz_offset_kst": -4.0},
    "ALA": {"city_ko": "알마티", "region_id": "mongolia", "block_min": 405, "tz_offset_kst": -4.0},
    # 환승전용내항기
    "PUS": {"city_ko": "부산", "region_id": "domestic_transfer", "block_min": 70, "tz_offset_kst": 0.0},
    "TAE": {"city_ko": "대구", "region_id": "domestic_transfer", "block_min": 65, "tz_offset_kst": 0.0},
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("ke-timetable-updater")


# ==============================================================================
# 3. 유틸리티 함수
# ==============================================================================


def normalize_hhmm(raw_time: str | None) -> str | None:
    """'1205' 또는 '12:05' 문자열을 'HH:MM' 형식으로 정규화합니다."""
    if not raw_time:
        return None
    digits = "".join(ch for ch in str(raw_time).strip() if ch.isdigit())
    if len(digits) == 3:
        digits = f"0{digits}"
    if len(digits) < 4:
        return None
    hh = int(digits[:2])
    mm = int(digits[2:4])
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        return None
    return f"{hh:02d}:{mm:02d}"


def hhmm_to_minutes(hhmm: str) -> int:
    hh, mm = hhmm.split(":")
    return int(hh) * 60 + int(mm)


def estimate_counterpart_time(
    icn_time: str,
    airport_code: str,
    direction: str,
) -> tuple[str, str, int]:
    """
    인천공항 API는 ICN 기준 시각(st)만 제공하므로,
    상대 공항 현지 시각(출발 또는 도착)과 day_offset을 비행시간/시차 테이블로 계산합니다.

    Returns: (dep_time, arr_time, day_offset)
    """
    info = AIRPORT_MAP.get(airport_code, {})
    block_min = int(info.get("block_min", 180))
    tz_diff_min = int(round(float(info.get("tz_offset_kst", 0.0)) * 60))

    icn_total = hhmm_to_minutes(icn_time)

    if direction == "DEP":
        # ICN 출발 → 상대 공항 도착 현지시각 = ICN출발 + 비행시간 + 시차
        arr_total = icn_total + block_min + tz_diff_min
        day_offset, arr_mod = divmod(arr_total, 1440)
        arr_str = f"{arr_mod // 60:02d}:{arr_mod % 60:02d}"
        return icn_time, arr_str, day_offset

    # direction == "ARR": 상대 공항 출발 → ICN 도착
    # 상대 공항 출발 현지시각 = ICN도착 - 비행시간 + 시차
    dep_total = icn_total - block_min + tz_diff_min
    dep_day_shift, dep_mod = divmod(dep_total, 1440)
    dep_str = f"{dep_mod // 60:02d}:{dep_mod % 60:02d}"
    # dep_day_shift가 -1이면 전날 현지 출발 → ICN 익일 도착(+1)
    day_offset = -dep_day_shift
    return dep_str, icn_time, day_offset


def format_days_label(days: list[str]) -> str:
    if len(days) == 7:
        return "매일"
    return "·".join(days)


def format_time_with_offset(time_str: str, day_offset: int) -> str:
    if day_offset > 0:
        return f"{time_str}+{day_offset}"
    if day_offset < 0:
        return f"{time_str}{day_offset}"
    return time_str


def is_active_today(item: dict[str, Any], today_yyyymmdd: str) -> bool:
    """정기운항 유효기간(firstdate ~ lastdate)에 오늘 날짜가 포함되는지 확인합니다."""
    first_date = str(item.get("firstdate") or "").strip()
    last_date = str(item.get("lastdate") or "").strip()
    if len(first_date) == 8 and first_date.isdigit() and today_yyyymmdd < first_date:
        return False
    if len(last_date) == 8 and last_date.isdigit() and today_yyyymmdd > last_date:
        return False
    return True


# ==============================================================================
# 4. 공공데이터포털 인천국제공항공사 API 호출
# ==============================================================================


def build_api_url(endpoint: str, api_key: str, page_no: int = 1, num_rows: int = 1000) -> str:
    """공공데이터포털 serviceKey의 이중 인코딩을 방지하며 요청 URL을 생성합니다."""
    encoded_key = api_key if "%" in api_key else urllib.parse.quote(api_key, safe="")
    params = urllib.parse.urlencode(
        {
            "lang": "K",
            "airline": "KE",
            "type": "json",
            "numOfRows": str(num_rows),
            "pageNo": str(page_no),
        }
    )
    return f"{endpoint}?serviceKey={encoded_key}&{params}"


def parse_api_payload(raw_bytes: bytes) -> list[dict[str, Any]]:
    """JSON 또는 XML 형식의 공공데이터포털 응답에서 item 목록을 추출합니다."""
    text = raw_bytes.decode("utf-8", errors="replace").strip()
    if not text:
        return []

    # JSON 파싱 시도
    if text.startswith("{") or text.startswith("["):
        payload = json.loads(text)
        response = payload.get("response", payload)
        header = response.get("header", {})
        result_code = str(header.get("resultCode", "00"))
        if result_code not in ("00", "0", ""):
            raise RuntimeError(
                f"API 오류 응답: code={result_code}, msg={header.get('resultMsg')}"
            )
        body = response.get("body", {})
        items = body.get("items", [])
        if isinstance(items, dict):
            items = items.get("item", [])
        if isinstance(items, dict):
            return [items]
        if isinstance(items, list):
            return items
        return []

    # XML 폴백 파싱 (공공데이터포털이 XML로 응답하는 경우 대응)
    root = ET.fromstring(text)
    result_code = root.findtext(".//resultCode") or root.findtext(".//returnReasonCode") or "00"
    if result_code not in ("00", "0", ""):
        result_msg = root.findtext(".//resultMsg") or root.findtext(".//errMsg") or "Unknown API error"
        raise RuntimeError(f"API XML 오류 응답: code={result_code}, msg={result_msg}")

    parsed_items: list[dict[str, Any]] = []
    for item_el in root.findall(".//item"):
        row = {child.tag: (child.text or "").strip() for child in item_el}
        parsed_items.append(row)
    return parsed_items


def fetch_icn_schedules(
    endpoint: str,
    api_key: str,
    timeout: int = 25,
    max_retries: int = 3,
) -> list[dict[str, Any]]:
    """지정된 ICN 정기운항 API 엔드포인트에서 모든 페이지의 대한항공 스케줄을 가져옵니다.
    HTTP 타임아웃 시 HTTPS 폴백 + 재시도를 시도하며, 차단된 러너 IP에서는
    빠르게 실패해 워크플로우가 다른 러너(Azure 등)로 자동 폴백하도록 합니다.
    """
    all_items: list[dict[str, Any]] = []
    page_no = 1
    num_rows = 1000

    candidate_endpoints = [endpoint]
    if endpoint.startswith("http://"):
        candidate_endpoints.append("https://" + endpoint[len("http://"):])

    while True:
        raw_bytes: bytes | None = None
        last_exc: Exception | None = None

        for ep in candidate_endpoints:
            url = build_api_url(ep, api_key, page_no=page_no, num_rows=num_rows)
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "KoreanAirTimetableBot/1.0"},
            )
            for attempt in range(1, max_retries + 1):
                try:
                    with urllib.request.urlopen(req, timeout=timeout) as resp:
                        raw_bytes = resp.read()
                    break
                except (urllib.error.URLError, TimeoutError, OSError) as exc:
                    last_exc = exc
                    logger.warning(
                        "API 요청 실패 (%s, page=%d, 시도 %d/%d): %s",
                        ep.split("://")[0].upper(),
                        page_no,
                        attempt,
                        max_retries,
                        exc,
                    )
                    if attempt < max_retries:
                        time.sleep(5 * attempt)
            if raw_bytes is not None:
                break

        if raw_bytes is None:
            assert last_exc is not None
            raise last_exc

        batch = parse_api_payload(raw_bytes)
        all_items.extend(batch)
        if len(batch) < num_rows or page_no >= 5:
            break
        page_no += 1

    return all_items


# ==============================================================================
# 5. 데이터 정규화 및 어제자 타임테이블과 변경 비교(Diff)
# ==============================================================================


def load_existing_timetable(path: Path) -> dict[str, Any] | None:
    if not path.exists():
        return None
    try:
        with path.open("r", encoding="utf-8") as fp:
            return json.load(fp)
    except Exception as exc:
        logger.warning("기존 timetable.json 읽기 실패 (%s): %s", path, exc)
        return None


def index_flights_by_key(timetable: dict[str, Any] | None) -> dict[tuple[str, str], dict[str, Any]]:
    """(route, flight_no) → flight dict 인덱스를 생성합니다."""
    index: dict[tuple[str, str], dict[str, Any]] = {}
    if not timetable:
        return index
    for region in timetable.get("regions", []):
        for city in region.get("cities", []):
            for flight in city.get("flights", []):
                key = (flight.get("route", ""), flight.get("flight_no", ""))
                index[key] = flight
    return index


def build_change_note(prev: dict[str, Any], curr: dict[str, Any]) -> str | None:
    """이전 스케줄과 현재 스케줄을 비교해 변경 내역 문자열을 생성합니다."""
    diffs: list[str] = []

    if prev.get("dep_time") != curr.get("dep_time"):
        diffs.append(f"출발시각 변경 ({prev.get('dep_time')} → {curr.get('dep_time')})")

    prev_arr = format_time_with_offset(prev.get("arr_time", ""), int(prev.get("day_offset", 0)))
    curr_arr = format_time_with_offset(curr.get("arr_time", ""), int(curr.get("day_offset", 0)))
    if prev_arr != curr_arr:
        diffs.append(f"도착시각 변경 ({prev_arr} → {curr_arr})")

    prev_days = prev.get("days", [])
    curr_days = curr.get("days", [])
    if prev_days != curr_days:
        diffs.append(
            f"운항요일 변경 ({format_days_label(prev_days)} → {format_days_label(curr_days)})"
        )

    return " / ".join(diffs) if diffs else None


def apply_diff_and_notes(
    new_timetable: dict[str, Any],
    prev_timetable: dict[str, Any] | None,
) -> tuple[dict[str, Any], int, int]:
    """
    신규 timetable과 어제자 timetable을 비교해 is_new 및 change_note를 마킹합니다.

    Returns: (annotated_timetable, new_count, changed_count)
    """
    result = copy.deepcopy(new_timetable)
    prev_index = index_flights_by_key(prev_timetable)

    # 이전 파일이 전혀 없으면 비교 기준이 없으므로 신규 마킹을 생략
    if not prev_index:
        return result, 0, 0

    new_count = 0
    changed_count = 0

    for region in result.get("regions", []):
        for city in region.get("cities", []):
            for flight in city.get("flights", []):
                key = (flight["route"], flight["flight_no"])
                prev_flight = prev_index.get(key)
                if prev_flight is None:
                    flight["is_new"] = True
                    flight["change_note"] = flight.get("change_note") or "신규 운항편 추가"
                    new_count += 1
                else:
                    note = build_change_note(prev_flight, flight)
                    flight["is_new"] = False
                    flight["change_note"] = note
                    if note:
                        changed_count += 1

    return result, new_count, changed_count


def build_lower_map(item: dict[str, Any]) -> dict[str, Any]:
    return {str(k).lower(): v for k, v in item.items()}


def pick_field(lower_item: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        val = lower_item.get(key.lower())
        if val is not None and str(val).strip() != "":
            return val
    return None


def is_truthy_day(val: Any) -> bool:
    return str(val or "").strip().upper() in ("Y", "1", "TRUE", "T")


def is_korean_air_operating_flight(
    flight_no: str,
    codeshare: str = "",
    include_codeshare: bool = False,
    include_charter: bool = False,
) -> bool:
    """
    대한항공 자체 정기 운항편 여부 판별:
    - KE0001 ~ KE2999: 대한항공 순수 자체 정기 운항편 (국제선·내항기·단거리 정규편)
    - KE3000 ~ KE7999: 타사 공동운항편(코드쉐어) — 기본 제외
    - KE8000 ~ KE9999: 임시편/전세기 — 기본 제외
    """
    if not flight_no.startswith("KE"):
        return False
    if not include_codeshare and codeshare.strip().upper() == "SLAVE":
        return False

    digits = "".join(ch for ch in flight_no if ch.isdigit())
    if not digits:
        return False
    num = int(digits)

    if 3000 <= num <= 7999 and not include_codeshare:
        return False
    if num >= 8000 and not include_charter:
        return False
    return 1 <= num <= 9999


def infer_region_by_flight_no(flight_no: str) -> str:
    """대한항공(KE) 편명 대역을 기준으로 미등록 신규 공항의 권역을 추정합니다."""
    digits = "".join(ch for ch in flight_no if ch.isdigit())
    if not digits:
        return "southeast_asia"
    num = int(digits)
    if 1 <= num <= 99:
        return "americas"
    if 197 <= num <= 209 or 941 <= num <= 949:
        return "mongolia"
    if 100 <= num <= 196 or 800 <= num <= 899:
        return "china"
    if 400 <= num <= 439:
        return "oceania"
    if 440 <= num <= 499 or 600 <= num <= 699:
        return "southeast_asia"
    if 700 <= num <= 799 or 2100 <= num <= 2199:
        return "japan"
    if 950 <= num <= 954:
        return "middle_east"
    if 900 <= num <= 999:
        return "europe"
    if 1400 <= num <= 1499:
        return "domestic_transfer"
    return "southeast_asia"


def transform_api_items_to_timetable(
    departures: list[dict[str, Any]],
    arrivals: list[dict[str, Any]],
    prev_timetable: dict[str, Any] | None,
    now_kst: datetime,
    include_codeshare: bool = False,
) -> dict[str, Any]:
    """ICN API 출발/도착 응답을 프론트엔드 스키마(timetable.json)로 변환합니다."""
    prev_index = index_flights_by_key(prev_timetable)

    # region_id -> airport_code -> dict[(route, flight_no), flight]
    grouped: dict[str, dict[str, dict[tuple[str, str], dict[str, Any]]]] = {
        region["id"]: {} for region in REGION_CONFIG
    }
    dynamic_city_names: dict[str, str] = {}
    all_api_year_months: set[str] = set()

    def extract_operating_year_months(lower_item: dict[str, Any]) -> list[str]:
        """API의 firstdate~lastdate(YYYYMMDD)에서 실제 운항 연월(YYYY-MM) 목록을 추출합니다."""
        first_date = str(pick_field(lower_item, "firstdate", "startdate") or "").strip()
        last_date = str(pick_field(lower_item, "lastdate", "enddate") or "").strip()
        if (
            len(first_date) == 8
            and first_date.isdigit()
            and len(last_date) == 8
            and last_date.isdigit()
        ):
            sy, sm = int(first_date[:4]), int(first_date[4:6])
            ey, em = int(last_date[:4]), int(last_date[4:6])
            if 1 <= sm <= 12 and 1 <= em <= 12 and (sy, sm) <= (ey, em):
                months_list: list[str] = []
                y, m = sy, sm
                while (y, m) <= (ey, em) and len(months_list) < 24:
                    months_list.append(f"{y:04d}-{m:02d}")
                    m += 1
                    if m > 12:
                        m = 1
                        y += 1
                if months_list:
                    return months_list
        return [f"{now_kst.year:04d}-{now_kst.month:02d}"]

    def ingest(items: list[dict[str, Any]], direction: str) -> None:
        day_aliases: list[tuple[tuple[str, ...], str]] = [
            (("monday", "mon"), "월"),
            (("tuesday", "tue"), "화"),
            (("wednesday", "wed"), "수"),
            (("thursday", "thu"), "목"),
            (("friday", "fri"), "금"),
            (("saturday", "sat"), "토"),
            (("sunday", "sun"), "일"),
        ]

        for raw_item in items:
            lower_item = build_lower_map(raw_item)

            flight_no = str(
                pick_field(lower_item, "flightid", "flightno", "flight_no") or ""
            ).strip().upper()
            codeshare = str(pick_field(lower_item, "codeshare") or "").strip().upper()
            if not is_korean_air_operating_flight(
                flight_no=flight_no,
                codeshare=codeshare,
                include_codeshare=include_codeshare,
            ):
                continue

            airport_code = str(
                pick_field(lower_item, "airportcode", "airport_code", "iata") or ""
            ).strip().upper()
            if not airport_code or airport_code == "ICN":
                continue

            icn_time = normalize_hhmm(
                pick_field(lower_item, "st", "scheduledatetime", "scheduletime")
            )
            if not icn_time:
                continue

            days = [
                ko
                for aliases, ko in day_aliases
                if is_truthy_day(pick_field(lower_item, *aliases))
            ]
            if not days:
                continue

            route = f"ICN-{airport_code}" if direction == "DEP" else f"{airport_code}-ICN"
            key = (route, flight_no)
            op_year_months = extract_operating_year_months(lower_item)
            op_months = sorted({int(ym.split("-")[1]) for ym in op_year_months})
            all_api_year_months.update(op_year_months)

            # 기존 데이터에 동일한 ICN 시각이 있으면 정밀한 상대 공항 시각을 보존
            prev_flight = prev_index.get(key)
            if direction == "DEP" and prev_flight and prev_flight.get("dep_time") == icn_time:
                dep_time = icn_time
                arr_time = prev_flight["arr_time"]
                day_offset = int(prev_flight.get("day_offset", 0))
            elif direction == "ARR" and prev_flight and prev_flight.get("arr_time") == icn_time:
                dep_time = prev_flight["dep_time"]
                arr_time = icn_time
                day_offset = int(prev_flight.get("day_offset", 0))
            else:
                dep_time, arr_time, day_offset = estimate_counterpart_time(
                    icn_time=icn_time,
                    airport_code=airport_code,
                    direction=direction,
                )

            is_unmapped_new = False
            if airport_code in AIRPORT_MAP:
                region_id = AIRPORT_MAP[airport_code]["region_id"]
            else:
                # 미등록 신규 공항도 별도 '기타' 권역을 만들지 않고 편명 대역 기반으로
                # 가장 적합한 권역에 합치며 NEW 배지로 강조 표시
                region_id = infer_region_by_flight_no(flight_no)
                api_city = str(pick_field(lower_item, "airport", "city") or "").strip()
                dynamic_city_names[airport_code] = api_city or airport_code
                is_unmapped_new = True

            city_bucket = grouped[region_id].setdefault(airport_code, {})

            # 동일 편명이 요일/기간별로 분할 응답되는 경우 병합
            if key in city_bucket:
                existing_days = set(city_bucket[key]["days"])
                merged_days = [d for d in ALL_DAYS_KO if d in existing_days or d in days]
                city_bucket[key]["days"] = merged_days
                city_bucket[key]["is_daily"] = len(merged_days) == 7
                existing_ym = set(city_bucket[key].get("operating_year_months", []))
                merged_ym = sorted(existing_ym.union(op_year_months))
                city_bucket[key]["operating_year_months"] = merged_ym
                city_bucket[key]["operating_months"] = sorted(
                    {int(ym.split("-")[1]) for ym in merged_ym}
                )
            else:
                city_bucket[key] = {
                    "route": route,
                    "flight_no": flight_no,
                    "dep_time": dep_time,
                    "arr_time": arr_time,
                    "day_offset": day_offset,
                    "days": days,
                    "is_daily": len(days) == 7,
                    "is_new": is_unmapped_new,
                    "change_note": "신규 취항 노선" if is_unmapped_new else None,
                    "operating_year_months": op_year_months,
                    "operating_months": op_months,
                }

    ingest(departures, "DEP")
    ingest(arrivals, "ARR")

    regions_output: list[dict[str, Any]] = []
    for region_meta in REGION_CONFIG:
        region_id = region_meta["id"]
        city_map = grouped[region_id]
        cities_output: list[dict[str, Any]] = []

        # AIRPORT_MAP 선언 순서를 우선 정렬 키로 사용
        airport_order = {code: idx for idx, code in enumerate(AIRPORT_MAP.keys())}
        for airport_code in sorted(city_map.keys(), key=lambda c: airport_order.get(c, 999)):
            flights = list(city_map[airport_code].values())
            # 출국편(ICN-XXX) 먼저, 이후 귀국편(XXX-ICN), 각 그룹 내 출발시각/편명순 정렬
            flights.sort(
                key=lambda f: (
                    0 if f["route"].startswith("ICN-") else 1,
                    f["dep_time"],
                    f["flight_no"],
                )
            )
            city_ko = (
                AIRPORT_MAP[airport_code]["city_ko"]
                if airport_code in AIRPORT_MAP
                else dynamic_city_names.get(airport_code, airport_code)
            )
            cities_output.append(
                {
                    "city_ko": city_ko,
                    "airport_code": airport_code,
                    "flights": flights,
                }
            )

        if cities_output:
            regions_output.append(
                {
                    "id": region_id,
                    "name": region_meta["name"],
                    "color": region_meta["color"],
                    "cities": cities_output,
                }
            )

    current_ym = f"{now_kst.year:04d}-{now_kst.month:02d}"
    available_months = sorted(all_api_year_months) if all_api_year_months else [current_ym]
    default_month = (
        current_ym
        if current_ym in available_months
        else next((m for m in available_months if m >= current_ym), available_months[-1])
    )
    return {
        "updated_at": now_kst.replace(microsecond=0).isoformat(),
        "default_month": default_month,
        "available_months": available_months,
        "regions": regions_output,
    }


def write_timetable_atomic(path: Path, data: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = path.with_suffix(".json.tmp")
    with tmp_path.open("w", encoding="utf-8", newline="\n") as fp:
        json.dump(data, fp, ensure_ascii=False, indent=2)
        fp.write("\n")
    tmp_path.replace(path)


def create_minimal_fallback_sample(now_kst: datetime) -> dict[str, Any]:
    """기존 timetable.json 파일 자체가 없을 때 생성되는 최소 샘플 데이터."""
    return {
        "updated_at": now_kst.replace(microsecond=0).isoformat(),
        "regions": [
            {
                "id": "europe",
                "name": "유럽 노선",
                "color": "#4A7C9B",
                "cities": [
                    {
                        "city_ko": "파리",
                        "airport_code": "CDG",
                        "flights": [
                            {
                                "route": "ICN-CDG",
                                "flight_no": "KE901",
                                "dep_time": "12:05",
                                "arr_time": "18:35",
                                "day_offset": 0,
                                "days": ALL_DAYS_KO,
                                "is_daily": True,
                                "is_new": False,
                                "change_note": None,
                            }
                        ],
                    }
                ],
            }
        ],
    }


# ==============================================================================
# 6. 셀프 테스트 (--test-diff) 및 메인 실행 진입점
# ==============================================================================


def run_diff_self_test() -> int:
    """실제 파일을 건드리지 않고 Diff/변경감지 로직을 검증합니다."""
    prev = {
        "updated_at": "2026-12-27T03:00:00+09:00",
        "regions": [
            {
                "id": "europe",
                "name": "유럽 노선",
                "color": "#4A7C9B",
                "cities": [
                    {
                        "city_ko": "파리",
                        "airport_code": "CDG",
                        "flights": [
                            {
                                "route": "ICN-CDG",
                                "flight_no": "KE901",
                                "dep_time": "12:05",
                                "arr_time": "18:35",
                                "day_offset": 0,
                                "days": ALL_DAYS_KO,
                                "is_daily": True,
                                "is_new": False,
                                "change_note": None,
                            }
                        ],
                    }
                ],
            }
        ],
    }
    curr = {
        "updated_at": "2026-12-28T03:00:00+09:00",
        "regions": [
            {
                "id": "europe",
                "name": "유럽 노선",
                "color": "#4A7C9B",
                "cities": [
                    {
                        "city_ko": "파리",
                        "airport_code": "CDG",
                        "flights": [
                            {
                                "route": "ICN-CDG",
                                "flight_no": "KE901",
                                "dep_time": "12:25",
                                "arr_time": "18:55",
                                "day_offset": 0,
                                "days": ["월", "수", "금", "일"],
                                "is_daily": False,
                                "is_new": False,
                                "change_note": None,
                            },
                            {
                                "route": "ICN-CDG",
                                "flight_no": "KE903",
                                "dep_time": "15:00",
                                "arr_time": "21:30",
                                "day_offset": 0,
                                "days": ["화", "목", "토"],
                                "is_daily": False,
                                "is_new": False,
                                "change_note": None,
                            },
                        ],
                    }
                ],
            }
        ],
    }

    annotated, new_cnt, changed_cnt = apply_diff_and_notes(curr, prev)
    flights = annotated["regions"][0]["cities"][0]["flights"]
    assert new_cnt == 1 and changed_cnt == 1, f"예상 (1, 1), 실제 ({new_cnt}, {changed_cnt})"
    assert flights[0]["is_new"] is False
    assert "출발시각 변경 (12:05 → 12:25)" in (flights[0]["change_note"] or "")
    assert "운항요일 변경 (매일 → 월·수·금·일)" in (flights[0]["change_note"] or "")
    assert flights[1]["is_new"] is True
    logger.info("Diff 셀프 테스트 통과! 변경 기록: %s", flights[0]["change_note"])
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(
        description="대한항공 노선별 타임테이블 자동 업데이트 스크립트"
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=TIMETABLE_PATH,
        help="출력 timetable.json 경로 (기본값: public/data/timetable.json)",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="API 호출 없이 샘플 모드로 실행 (기존 파일 유지 또는 부재 시 샘플 생성)",
    )
    parser.add_argument(
        "--test-diff",
        action="store_true",
        help="변경 감지(Diff) 로직 셀프 테스트만 실행",
    )
    parser.add_argument(
        "--skip-if-updated-today",
        action="store_true",
        help="오늘(KST) 이미 timetable.json이 갱신된 경우 API 호출을 생략",
    )
    args = parser.parse_args()

    if args.test_diff:
        return run_diff_self_test()

    now_kst = datetime.now(KST)
    today_kst_str = now_kst.strftime("%Y-%m-%d")
    existing = load_existing_timetable(args.output)
    api_key = os.environ.get("ICN_API_KEY", "").strip()

    def set_gh_output(name: str, value: str) -> None:
        gh_out = os.environ.get("GITHUB_OUTPUT")
        if gh_out:
            try:
                with open(gh_out, "a", encoding="utf-8") as fp:
                    fp.write(f"{name}={value}\n")
            except OSError:
                pass

    if (
        args.skip_if_updated_today
        and existing is not None
        and str(existing.get("updated_at", "")).startswith(today_kst_str)
    ):
        logger.info(
            "오늘(%s) 이미 갱신 완료된 파일(%s)이므로 API 호출을 건너뜁니다.",
            today_kst_str,
            existing.get("updated_at"),
        )
        set_gh_output("updated", "true")
        return 0

    if args.sample or not api_key:
        if not api_key:
            logger.warning(
                "환경변수 ICN_API_KEY가 설정되지 않았습니다. "
                "오류 없이 안전 모드로 동작합니다."
            )
        else:
            logger.info("--sample 모드로 실행합니다.")

        if existing is not None:
            logger.info(
                "기존 데이터 파일(%s)을 그대로 유지합니다. (최종 업데이트: %s)",
                args.output,
                existing.get("updated_at"),
            )
            return 0

        logger.info("기존 파일이 없어 기본 샘플 데이터로 초기화합니다: %s", args.output)
        write_timetable_atomic(args.output, create_minimal_fallback_sample(now_kst))
        return 0

    try:
        logger.info("인천국제공항공사 여객편 정기운항 API 호출 시작 (항공사: KE)...")
        departures = fetch_icn_schedules(DEPARTURES_ENDPOINT, api_key)
        arrivals = fetch_icn_schedules(ARRIVALS_ENDPOINT, api_key)
        logger.info("수신 완료: 출발 %d건, 도착 %d건", len(departures), len(arrivals))
    except (urllib.error.URLError, TimeoutError, OSError, RuntimeError, json.JSONDecodeError, ET.ParseError) as exc:
        logger.error("API 호출 또는 파싱 실패: %s", exc)
        set_gh_output("updated", "false")
        if existing is not None:
            logger.warning("기존 timetable.json을 유지하고 정상 종료합니다.")
            return 0
        logger.warning("기존 파일이 없어 기본 샘플 데이터를 생성합니다.")
        write_timetable_atomic(args.output, create_minimal_fallback_sample(now_kst))
        return 0

    raw_timetable = transform_api_items_to_timetable(
        departures=departures,
        arrivals=arrivals,
        prev_timetable=existing,
        now_kst=now_kst,
    )

    if not raw_timetable["regions"]:
        if departures:
            logger.warning("진단용 첫 번째 출발 응답 샘플: %s", json.dumps(departures[0], ensure_ascii=False))
        logger.warning(
            "매핑된 대한항공 운항편이 0건입니다. 기존 timetable.json을 유지합니다."
        )
        return 0

    final_timetable, new_cnt, changed_cnt = apply_diff_and_notes(raw_timetable, existing)

    # 스케줄 내용(regions)이 어제와 완전히 동일하면 불필요한 커밋을 피하기 위해
    # updated_at만 갱신할지 여부: 일일 업데이트 시각 반영을 위해 갱신 저장
    write_timetable_atomic(args.output, final_timetable)
    set_gh_output("updated", "true")
    logger.info(
        "업데이트 완료: %s (권역 %d개, 신규 %d편, 변경 %d편)",
        args.output,
        len(final_timetable["regions"]),
        new_cnt,
        changed_cnt,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
