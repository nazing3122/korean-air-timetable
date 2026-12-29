# 대한항공(Korean Air) 노선별 타임테이블 & 자동 업데이트 파이프라인

인천국제공항(ICN) 기점 대한항공(KE) 노선별 정기운항 스케줄을 **유럽 · 중국 · 몽골 · 동남아 · 대양주 · 환승전용내항기** 권역별로 한눈에 볼 수 있는 고밀도 대시보드 웹앱과, 매일 새벽 자동으로 스케줄을 수집·비교·반영하는 GitHub Actions 파이프라인입니다.

---

## 주요 기능

- **대한항공 시그니처 고밀도 보드**: 네이비(`#00256C`) · 스카이 블루(`#5AC2E7`) · 화이트 기반의 깔끔한 권역별 그리드 카드 레이아웃
- **실시간 필터링 & 검색**
  - 권역 탭 필터: `[전체]`, `[유럽]`, `[중국]`, `[몽골]`, `[동남아]`, `[대양주]`, `[환승전용내항기]`
  - 빠른 검색 (`/` 단축키 지원): 국문 도시명(`파리`), IATA 공항코드(`CDG`), 편명(`KE901`) 즉시 검색
  - 토글 필터: `[오늘 운항편만 보기]`, `[매일 운항편만 보기]`, `[최근 변경/신규 노선만 보기]`
- **신규·변경 노선 하이라이트**: 신규 취항/증편(`NEW`)과 시간·요일 변경(`change_note`)을 배지, 툴팁, 카드 각주 및 하단 통합 각주로 자동 표기
- **A4 인쇄 / PDF 저장 최적화**: `@media print` 스타일로 상단 컨트롤 숨김, 권역 헤더/도시 카드 잘림 방지, A4 가로(3열) 및 세로(2열) 출력 지원
- **매일 자동 업데이트 파이프라인**: GitHub Actions가 매일 한국시간(KST) 새벽 03:00에 공공데이터포털 API를 호출해 `public/data/timetable.json`을 갱신하고 변경분이 있을 때만 자동 커밋 & 푸시

---

## 프로젝트 구조

```text
korean-air-timetable/
├── .github/
│   └── workflows/
│       └── daily-update.yml        # 매일 KST 03:00 자동 업데이트 워크플로우
├── public/
│   └── data/
│       └── timetable.json          # 프론트엔드가 읽는 단일 데이터 파일
├── scripts/
│   └── update_timetable.py         # 인천공항 API 수집 + 어제자 비교(Diff) 스크립트
├── src/
│   ├── components/
│   │   ├── ChangeNotesFooter.tsx   # 변경/신규 노선 각주 및 안내
│   │   ├── CityCard.tsx            # 도시별 고밀도 스케줄 카드
│   │   ├── HeaderBar.tsx           # 상단 타이틀, 권역 탭, 검색, 토글, 인쇄 버튼
│   │   └── RegionSection.tsx       # 권역 헤더 및 도시 카드 그리드
│   ├── types/timetable.ts
│   ├── utils/dateAndFilter.ts
│   ├── App.tsx
│   ├── index.css                   # Tailwind + @media print 스타일
│   └── main.tsx
└── README.md
```

---

## 로컬 실행 방법

### 1) 프론트엔드 실행

```bash
npm install
npm run dev
```

프로덕션 빌드:

```bash
npm run build
npm run preview
```

### 2) 업데이트 스크립트 테스트

`scripts/update_timetable.py`는 Python 3.10+ 표준 라이브러리만 사용하므로 별도 패키지 설치 없이 바로 실행할 수 있습니다.

```bash
# API 키 없이 안전 모드 동작 확인 (기존 timetable.json 유지)
python scripts/update_timetable.py

# 변경 감지(Diff) 로직 셀프 테스트
python scripts/update_timetable.py --test-diff

# 실제 API 키로 업데이트 실행 (PowerShell)
$env:ICN_API_KEY="발급받은_인증키"
python scripts/update_timetable.py
```

---

## 공공데이터포털 API 키 발급 방법

1. [공공데이터포털(data.go.kr)](https://www.data.go.kr/)에 로그인합니다.
2. 검색창에서 **`인천국제공항공사_여객편 주간 운항 현황`** (또는 **`인천국제공항공사 여객편 정기운항 현황`**) Open API를 검색합니다.
   - 사용 엔드포인트: `http://apis.data.go.kr/B551177/PaxFltSched/getPaxFltSchedDepartures` / `getPaxFltSchedArrivals`
3. **활용신청**을 클릭해 승인을 받습니다(자동 승인).
4. **마이페이지 → 데이터 활용 → Open API → 개발계정**에서 **일반 인증키(Encoding 또는 Decoding)**를 복사합니다.
   - `scripts/update_timetable.py`는 Encoding/Decoding 키를 모두 자동 인식해 이중 인코딩을 방지합니다.

---

## GitHub Secrets (`ICN_API_KEY`) 등록 및 자동 실행 설정

1. GitHub 저장소 페이지에서 **Settings** 탭으로 이동합니다.
2. 좌측 메뉴에서 **Secrets and variables → Actions**를 클릭합니다.
3. **New repository secret** 버튼을 누르고 아래 값을 등록합니다.
   - **Name**: `ICN_API_KEY`
   - **Secret**: 공공데이터포털에서 발급받은 인증키 붙여넣기
4. **Actions** 탭 → **Daily Korean Air Timetable Update** 워크플로우로 이동해 **Run workflow** 버튼으로 수동 실행 테스트를 진행할 수 있습니다.
5. 이후 매일 **한국시간 새벽 3시(`cron: '0 18 * * *'`)**에 자동 실행되며, `public/data/timetable.json`에 변경이 발생한 경우에만 자동으로 커밋 및 푸시됩니다.
   - 시크릿을 아직 등록하지 않았더라도 스크립트는 오류로 실패하지 않고 기존 `timetable.json`을 안전하게 유지합니다.
