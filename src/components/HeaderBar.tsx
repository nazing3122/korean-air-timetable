import { useEffect, useRef } from 'react';
import {
  Calendar,
  CalendarCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  LayoutGrid,
  Loader2,
  Moon,
  Printer,
  RotateCcw,
  Rows3,
  Search,
  Sparkles,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import type {
  DayOfWeek,
  FilterState,
  RegionSchedule,
} from '../types/timetable';
import {
  formatMonthLabel,
  getRegionTabLabel,
  getSeasonForMonth,
  getSeasonLabel,
} from '../utils/dateAndFilter';

import type { PdfExportMode } from '../utils/exportVectorPdf';
import { InstallAppButton } from './InstallAppButton';
import { KoreanAirLogo } from './KoreanAirLogo';
import { RegionBadgeArt } from './RegionBadgeArt';

export type BoardViewMode = 'compact' | 'region';

interface HeaderBarProps {
  selectedMonth: string;
  availableMonths: string[];
  updatedFormatted: string;
  allRegions: RegionSchedule[];
  filters: FilterState;
  todayDay: DayOfWeek;
  viewMode: BoardViewMode;
  exportingPdfMode: PdfExportMode | null;
  isOffline?: boolean;
  isDark: boolean;
  stats: {
    regionCount: number;
    cityCount: number;
    flightCount: number;
    updatedCount: number;
  };
  onMonthChange: (month: string) => void;
  onFilterChange: (patch: Partial<FilterState>) => void;
  onViewModeChange: (mode: BoardViewMode) => void;
  onToggleDark: () => void;
  onResetFilters: () => void;
  onDownloadPdf: (mode: PdfExportMode) => void;
  onPrint: () => void;
}

export function HeaderBar({
  selectedMonth,
  availableMonths,
  updatedFormatted,
  allRegions,
  filters,
  todayDay,
  viewMode,
  exportingPdfMode,
  isOffline = false,
  isDark,
  stats,
  onMonthChange,
  onFilterChange,
  onViewModeChange,
  onToggleDark,
  onResetFilters,
  onDownloadPdf,
  onPrint,
}: HeaderBarProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const currentIdx = availableMonths.indexOf(selectedMonth);
  const canPrev = currentIdx > 0;
  const canNext = currentIdx >= 0 && currentIdx < availableMonths.length - 1;
  const season = getSeasonForMonth(selectedMonth);
  const seasonLabel = getSeasonLabel(season);

  const hasActiveFilter =
    filters.regionId !== 'all' ||
    filters.query.trim().length > 0 ||
    filters.onlyToday ||
    filters.onlyDaily ||
    filters.onlyChangedOrNew;

  return (
    <header className="sticky top-0 z-30 shadow-sm no-print">
      {/* Slim Crew-Ops Masthead */}
      <div className="bg-[#00256C] dark:bg-[#051129] text-white border-b-2 border-[#5AC2E7]">
        <div className="max-w-[1920px] mx-auto px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          {/* Brand + Fixed Title + Interactive Month Selector */}
          <div className="flex items-center gap-2.5 flex-wrap min-w-0">
            <KoreanAirLogo className="w-7 h-7 shrink-0 drop-shadow-sm" />

            <div className="flex items-center gap-2 flex-wrap min-w-0">
              <span className="hidden sm:inline text-[10px] font-bold tracking-[0.15em] text-[#5AC2E7] uppercase shrink-0">
                KOREAN AIR
              </span>
              <h1 className="text-sm sm:text-[15.5px] font-bold tracking-tight leading-tight whitespace-nowrap">
                대한항공 노선별 타임테이블
              </h1>
              {isOffline && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 text-[10px] font-bold shrink-0">
                  <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                  오프라인
                </span>
              )}

              {/* Monthly Selector Control */}
              <div
                role="group"
                aria-label="조회 월 선택"
                className="inline-flex items-center bg-[#00194A] rounded-md border border-[#5AC2E7]/45 p-0.5 shrink-0"
              >
                <button
                  type="button"
                  onClick={() =>
                    canPrev && onMonthChange(availableMonths[currentIdx - 1])
                  }
                  disabled={!canPrev}
                  aria-label="이전 달"
                  className="focus-ring p-1 rounded text-slate-200 hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors duration-150"
                >
                  <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                </button>

                <div className="inline-flex items-center gap-1 px-1">
                  <Calendar
                    className="w-3 h-3 text-[#5AC2E7] shrink-0"
                    aria-hidden="true"
                  />
                  <select
                    value={selectedMonth}
                    onChange={(e) => onMonthChange(e.target.value)}
                    aria-label="기준 월 선택"
                    className="focus-ring bg-transparent text-white font-bold text-xs cursor-pointer pr-1 py-0.5 outline-none"
                  >
                    {Array.from(
                      new Set(availableMonths.map((m) => m.slice(0, 4)))
                    ).map((year) => (
                      <optgroup
                        key={year}
                        label={`${year}년`}
                        className="bg-[#00194A] text-[#5AC2E7]"
                      >
                        {availableMonths
                          .filter((m) => m.startsWith(`${year}-`))
                          .map((month) => (
                            <option
                              key={month}
                              value={month}
                              className="bg-[#00256C] text-white"
                            >
                              {formatMonthLabel(month)}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                  <span
                    className={`text-[9.5px] font-bold px-1.5 py-[1px] rounded leading-none ${
                      season === 'summer'
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                        : 'bg-[#5AC2E7]/20 text-[#9BE3FA] border border-[#5AC2E7]/40'
                    }`}
                  >
                    {seasonLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    canNext && onMonthChange(availableMonths[currentIdx + 1])
                  }
                  disabled={!canNext}
                  aria-label="다음 달"
                  className="focus-ring p-1 rounded text-slate-200 hover:bg-white/10 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors duration-150"
                >
                  <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <span className="hidden xl:inline-flex items-center gap-1 text-[10.5px] text-slate-200 bg-white/10 px-2 py-0.5 rounded border border-white/15 tabular-nums shrink-0">
                <Clock
                  className="w-3 h-3 text-[#5AC2E7] shrink-0"
                  aria-hidden="true"
                />
                일 1회 자동 갱신 · {updatedFormatted}
              </span>

              <span className="inline-flex items-center text-[10px] font-medium text-slate-300/90 tracking-wide px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/10 shrink-0">
                만든이 : <strong className="text-[#9BE3FA] font-semibold ml-1">syeom</strong>
              </span>
            </div>
          </div>

          {/* Right Action Controls */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Compact KPI Strip */}
            <div className="hidden 2xl:flex items-center gap-2 bg-white/10 rounded px-2.5 py-1 text-[11px] border border-white/15 tabular-nums">
              <span className="text-slate-200">
                권역 <strong className="text-white">{stats.regionCount}</strong>
              </span>
              <span className="text-white/25">·</span>
              <span className="text-slate-200">
                도시 <strong className="text-white">{stats.cityCount}</strong>
              </span>
              <span className="text-white/25">·</span>
              <span className="text-slate-200">
                항공편{' '}
                <strong className="text-[#5AC2E7]">{stats.flightCount}</strong>
              </span>
              {stats.updatedCount > 0 && (
                <>
                  <span className="text-white/25">·</span>
                  <span className="text-[#FDBA74]">
                    변경/신규 <strong>{stats.updatedCount}</strong>
                  </span>
                </>
              )}
            </div>

            {/* View Mode Toggle */}
            <div
              role="group"
              aria-label="보기 밀도 선택"
              className="inline-flex items-center bg-[#00194A] rounded p-0.5 border border-white/15"
            >
              <button
                type="button"
                onClick={() => onViewModeChange('compact')}
                aria-pressed={viewMode === 'compact'}
                className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors duration-150 whitespace-nowrap ${
                  viewMode === 'compact'
                    ? 'bg-white text-[#00256C]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>권역 묶음(한눈에)</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('region')}
                aria-pressed={viewMode === 'region'}
                className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors duration-150 whitespace-nowrap ${
                  viewMode === 'region'
                    ? 'bg-white text-[#00256C]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Rows3 className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>넓게 보기</span>
              </button>
            </div>

            {/* Direct Vector PDF Download Controls (1-Page Vector & A4 By-Region) */}
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => onDownloadPdf('single')}
                disabled={exportingPdfMode !== null || stats.flightCount === 0}
                title="전체 노선을 확대해도 안 깨지는 1장짜리 고선명 벡터 PDF로 저장"
                className="focus-ring inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#5AC2E7] hover:bg-[#47b3da] disabled:opacity-60 disabled:cursor-not-allowed text-[#00194A] font-bold text-[11.5px] transition-colors duration-150 shadow-sm whitespace-nowrap"
              >
                {exportingPdfMode === 'single' ? (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <FileDown
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {exportingPdfMode === 'single'
                    ? '생성 중...'
                    : '1장 PDF'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onDownloadPdf('by-region')}
                disabled={exportingPdfMode !== null || stats.flightCount === 0}
                title="A4 가로 인쇄에 최적화된 권역별 선명한 벡터 PDF로 저장"
                className="focus-ring inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white hover:bg-[#EFF6FF] disabled:opacity-60 disabled:cursor-not-allowed text-[#00256C] font-bold text-[11.5px] transition-colors duration-150 shadow-sm whitespace-nowrap"
              >
                {exportingPdfMode === 'by-region' ? (
                  <Loader2
                    className="w-3.5 h-3.5 animate-spin shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <FileDown
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {exportingPdfMode === 'by-region'
                    ? '생성 중...'
                    : '권역별 A4 PDF'}
                </span>
              </button>
            </div>

            {/* Night-Flight Dark Mode Toggle */}
            <button
              type="button"
              onClick={onToggleDark}
              aria-pressed={isDark}
              aria-label={isDark ? '주간 모드로 전환' : '야간 다크 모드로 전환'}
              title={isDark ? '주간 모드로 전환' : '기내 야간 다크 모드로 전환'}
              className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded border font-semibold text-[11px] transition-colors duration-150 whitespace-nowrap ${
                isDark
                  ? 'bg-[#5AC2E7]/20 hover:bg-[#5AC2E7]/30 text-[#9BE3FA] border-[#5AC2E7]/50'
                  : 'bg-white/10 hover:bg-white/20 text-slate-100 border-white/20'
              }`}
            >
              {isDark ? (
                <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[#9BE3FA] shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">{isDark ? '주간' : '야간'}</span>
            </button>

            {/* PWA App Install Button */}
            <InstallAppButton />

            {/* Browser Print */}
            <button
              type="button"
              onClick={onPrint}
              aria-label="브라우저 인쇄"
              className="focus-ring inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-white border border-white/20 font-medium text-[11.5px] transition-colors duration-150 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">인쇄</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unified Compact Control Strip */}
      <div className="bg-white/95 dark:bg-[#0B1426]/95 backdrop-blur border-b border-[var(--color-border)] transition-colors duration-150">
        <div className="max-w-[1920px] mx-auto px-3 py-1.5 flex flex-wrap items-center justify-between gap-2">
          {/* Region Filter Tabs */}
          <nav
            aria-label="권역 필터"
            className="flex items-center gap-1 overflow-x-auto scrollbar-thin min-w-0"
          >
            <button
              type="button"
              onClick={() => onFilterChange({ regionId: 'all' })}
              aria-pressed={filters.regionId === 'all'}
              className={`focus-ring shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11.5px] font-semibold transition-colors duration-150 whitespace-nowrap ${
                filters.regionId === 'all'
                  ? 'bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029]'
                  : 'bg-[#E9EEF5] dark:bg-[#13203B] text-slate-700 dark:text-slate-200 hover:bg-[#DBEAFE] dark:hover:bg-[#1B2D52]'
              }`}
            >
              <span>전체</span>
              <span
                className={`text-[10px] px-1 rounded-full tabular-nums ${
                  filters.regionId === 'all'
                    ? 'bg-white/20 dark:bg-[#041029]/15 text-white dark:text-[#041029]'
                    : 'bg-white dark:bg-[#0B1426] text-slate-600 dark:text-slate-300'
                }`}
              >
                {allRegions.reduce((acc, r) => acc + r.cities.length, 0)}
              </span>
            </button>

            {allRegions.map((region) => {
              const isActive = filters.regionId === region.id;
              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => onFilterChange({ regionId: region.id })}
                  aria-pressed={isActive}
                  className={`focus-ring shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11.5px] font-semibold transition-colors duration-150 border whitespace-nowrap ${
                    isActive
                      ? 'text-white border-transparent'
                      : 'bg-white dark:bg-[#111C33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#233860] hover:border-[#1E3A8A]/40 dark:hover:border-[#5AC2E7]/50 hover:bg-[#EFF6FF] dark:hover:bg-[#192949]'
                  }`}
                  style={isActive ? { backgroundColor: region.color } : undefined}
                >
                  <span
                    className={`inline-flex items-center justify-center rounded ${
                      isActive ? 'bg-white/95 p-[1.5px]' : ''
                    }`}
                  >
                    <RegionBadgeArt regionId={region.id} size="sm" />
                  </span>
                  <span>{getRegionTabLabel(region)}</span>
                  <span
                    className={`text-[10px] px-1 rounded-full tabular-nums ${
                      isActive
                        ? 'bg-black/20 text-white'
                        : 'bg-[#E9EEF5] dark:bg-[#1D2F52] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {region.cities.length}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right: Search + Compact Toggle Filters */}
          <div className="flex flex-wrap items-center gap-1.5 flex-1 justify-end min-w-[260px]">
            {/* Quick Search */}
            <div className="relative flex-1 min-w-[180px] max-w-[260px]">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={filters.query}
                onChange={(e) => onFilterChange({ query: e.target.value })}
                placeholder="도시, 공항(CDG), 편명(KE901)  [/]"
                aria-label="도시명, 공항코드, 편명 검색"
                className="w-full pl-7 pr-7 py-1 text-[11.5px] bg-[#F8FAFC] dark:bg-[#111C33] border border-slate-300 dark:border-[#263E68] rounded text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-400 focus:outline-none focus:bg-white dark:focus:bg-[#152442] focus:border-[#1E3A8A] dark:focus:border-[#5AC2E7] focus:ring-2 focus:ring-[#1E3A8A]/20 dark:focus:ring-[#5AC2E7]/25 transition-colors duration-150"
              />
              {filters.query && (
                <button
                  type="button"
                  onClick={() => onFilterChange({ query: '' })}
                  aria-label="검색어 지우기"
                  className="focus-ring absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white p-0.5 rounded"
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Toggle Pills */}
            <button
              type="button"
              onClick={() => onFilterChange({ onlyToday: !filters.onlyToday })}
              aria-pressed={filters.onlyToday}
              className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors duration-150 whitespace-nowrap ${
                filters.onlyToday
                  ? 'bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029] border-[#00256C] dark:border-[#5AC2E7]'
                  : 'bg-white dark:bg-[#111C33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#233860] hover:border-[#00256C]/40 dark:hover:border-[#5AC2E7]/50 hover:bg-[#EFF6FF] dark:hover:bg-[#192949]'
              }`}
            >
              <CalendarCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>오늘 운항({todayDay})</span>
            </button>

            <button
              type="button"
              onClick={() => onFilterChange({ onlyDaily: !filters.onlyDaily })}
              aria-pressed={filters.onlyDaily}
              className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors duration-150 whitespace-nowrap ${
                filters.onlyDaily
                  ? 'bg-[#1E8BB5] text-white border-[#1E8BB5]'
                  : 'bg-white dark:bg-[#111C33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#233860] hover:border-[#1E8BB5]/40 dark:hover:border-[#5AC2E7]/50 hover:bg-[#EFF6FF] dark:hover:bg-[#192949]'
              }`}
            >
              <CalendarDays className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>매일 운항</span>
            </button>

            <button
              type="button"
              onClick={() =>
                onFilterChange({
                  onlyChangedOrNew: !filters.onlyChangedOrNew,
                })
              }
              aria-pressed={filters.onlyChangedOrNew}
              className={`focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold border transition-colors duration-150 whitespace-nowrap ${
                filters.onlyChangedOrNew
                  ? 'bg-[#EA580C] text-white border-[#EA580C]'
                  : 'bg-white dark:bg-[#111C33] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#233860] hover:border-[#EA580C]/50 hover:bg-[#FFF7ED] dark:hover:bg-[#2A1B12]'
              }`}
            >
              <Sparkles className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>변경/신규</span>
            </button>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={onResetFilters}
                className="focus-ring inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#00256C] dark:hover:text-[#5AC2E7] hover:bg-[#E9EEF5] dark:hover:bg-[#192949] transition-colors duration-150 whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>초기화</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
