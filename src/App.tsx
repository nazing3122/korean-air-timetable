import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  SearchX,
} from 'lucide-react';
import { ChangeNotesFooter } from './components/ChangeNotesFooter';
import { type BoardViewMode, HeaderBar } from './components/HeaderBar';
import { KoreanAirLogo } from './components/KoreanAirLogo';
import { RegionalClusterBoard } from './components/RegionalClusterBoard';
import { RegionSection } from './components/RegionSection';
import type { FilterState, TimetableData } from './types/timetable';
import {
  collectChangeNotes,
  filterRegions,
  formatMonthLabel,
  formatUpdatedTimestamp,
  getAvailableMonths,
  getDefaultMonth,
  getSeasonForMonth,
  getSeasonLabel,
  getTodayKoreanDay,
  resolveRegionsForMonth,
} from './utils/dateAndFilter';
import type { PdfExportMode } from './utils/exportVectorPdf';

const INITIAL_FILTERS: FilterState = {
  regionId: 'all',
  query: '',
  onlyToday: false,
  onlyDaily: false,
  onlyChangedOrNew: false,
};

export function App() {
  const [data, setData] = useState<TimetableData | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-12');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [viewMode, setViewMode] = useState<BoardViewMode>('compact');
  const [exportingPdfMode, setExportingPdfMode] =
    useState<PdfExportMode | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('ke-timetable-theme') === 'dark';
  });
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const todayDay = useMemo(() => getTodayKoreanDay(), []);

  const loadTimetable = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('./data/timetable.json', {
        cache: 'no-store',
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} (${response.statusText})`);
      }
      const json: TimetableData = await response.json();
      setData(json);
      setSelectedMonth(getDefaultMonth(json));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : '타임테이블 데이터를 불러오지 못했습니다.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTimetable();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem(
        'ke-timetable-theme',
        isDark ? 'dark' : 'light'
      );
    } catch {
      // ignore storage restrictions
    }
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#051129' : '#00256C');
    }
  }, [isDark]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const availableMonths = useMemo(
    () => (data ? getAvailableMonths(data) : ['2026-12']),
    [data]
  );

  const updatedFormatted = useMemo(
    () => (data ? formatUpdatedTimestamp(data.updated_at) : '-'),
    [data]
  );

  // 선택된 월(하계/동계 계절 스케줄 및 운항월) 반영
  const { regions: monthlyRegions, isProvisional } = useMemo(() => {
    if (!data) return { regions: [], isProvisional: false };
    return resolveRegionsForMonth(data.regions, selectedMonth);
  }, [data, selectedMonth]);

  const filteredRegions = useMemo(() => {
    return filterRegions(monthlyRegions, filters, todayDay);
  }, [monthlyRegions, filters, todayDay]);

  const stats = useMemo(() => {
    let cityCount = 0;
    let flightCount = 0;
    let updatedCount = 0;
    for (const region of filteredRegions) {
      cityCount += region.cities.length;
      for (const city of region.cities) {
        flightCount += city.flights.length;
        for (const flight of city.flights) {
          if (flight.is_new || flight.change_note) {
            updatedCount += 1;
          }
        }
      }
    }
    return {
      regionCount: filteredRegions.length,
      cityCount,
      flightCount,
      updatedCount,
    };
  }, [filteredRegions]);

  const changeNotes = useMemo(
    () => collectChangeNotes(filteredRegions),
    [filteredRegions]
  );

  const handleFilterChange = (patch: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  };

  const handleResetFilters = () => {
    setFilters(INITIAL_FILTERS);
  };

  const handleSelectRegionCluster = (regionId: string) => {
    setFilters((prev) => ({
      ...prev,
      regionId: prev.regionId === regionId ? 'all' : regionId,
    }));
  };

  const handleDownloadPdf = async (mode: PdfExportMode) => {
    if (exportingPdfMode !== null || filteredRegions.length === 0) return;
    setExportingPdfMode(mode);
    try {
      const { exportTimetableToVectorPdf } = await import(
        './utils/exportVectorPdf'
      );
      const regionTag =
        filters.regionId !== 'all' ? `-${filters.regionId}` : '';
      const modeTag = mode === 'single' ? '-1page' : '-a4';
      await exportTimetableToVectorPdf({
        regions: filteredRegions,
        selectedMonth,
        updatedFormatted,
        todayDay,
        filters,
        stats,
        mode,
        filename: `korean-air-timetable-${selectedMonth}${regionTag}${modeTag}.pdf`,
      });
      setToast({
        type: 'success',
        message:
          mode === 'single'
            ? `${formatMonthLabel(selectedMonth)} 1장 고선명 벡터 PDF 저장 완료!`
            : `${formatMonthLabel(selectedMonth)} 권역별 A4 벡터 PDF 저장 완료!`,
      });
    } catch (err) {
      setToast({
        type: 'error',
        message:
          err instanceof Error
            ? `PDF 생성 실패: ${err.message}`
            : 'PDF 파일 생성 중 오류가 발생했습니다.',
      });
    } finally {
      setExportingPdfMode(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-background)] text-[#00256C] dark:text-[#9BE3FA] gap-3">
        <KoreanAirLogo
          variant={isDark ? 'light' : 'dark'}
          className="w-11 h-11 animate-pulse"
        />
        <p className="text-sm font-semibold">
          대한항공 타임테이블 데이터를 불러오는 중...
        </p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-background)] p-4">
        <div className="bg-white dark:bg-[#0E182E] rounded-xl border border-[var(--color-border)] shadow-sm p-6 max-w-md w-full text-center space-y-3">
          <AlertTriangle
            className="w-9 h-9 text-[#EA580C] mx-auto"
            aria-hidden="true"
          />
          <h1 className="text-base font-bold text-slate-900 dark:text-slate-100">
            타임테이블 데이터를 불러올 수 없습니다
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-300">
            <code>public/data/timetable.json</code> 파일을 확인해 주세요. (
            {error ?? '알 수 없는 오류'})
          </p>
          <button
            type="button"
            onClick={() => void loadTimetable()}
            className="focus-ring inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#00256C] text-white text-xs font-semibold hover:bg-[#1E3A8A] transition-colors duration-150"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>다시 시도</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--color-background)] text-[var(--color-foreground)]">
      {/* Print-Only Compact Masthead */}
      <div className="print-only hidden border-b-2 border-[#00256C] pb-1.5 mb-2">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-[8pt] font-bold tracking-widest text-[#00256C] uppercase">
              KOREAN AIR · {formatMonthLabel(selectedMonth)} (
              {getSeasonLabel(getSeasonForMonth(selectedMonth))})
            </p>
            <h1 className="text-[13pt] font-extrabold text-[#00256C] leading-tight">
              대한항공 노선별 타임테이블
            </h1>
          </div>
          <div className="text-right text-[8pt] text-slate-600 tabular-nums">
            <p>일 1회 자동 업데이트: {updatedFormatted} KST</p>
            <p>
              표시 노선: {stats.regionCount}개 권역 · {stats.cityCount}개 도시 ·{' '}
              {stats.flightCount}편
            </p>
          </div>
        </div>
      </div>

      {/* Screen Header & Controls */}
      <HeaderBar
        selectedMonth={selectedMonth}
        availableMonths={availableMonths}
        updatedFormatted={updatedFormatted}
        allRegions={monthlyRegions}
        filters={filters}
        todayDay={todayDay}
        viewMode={viewMode}
        exportingPdfMode={exportingPdfMode}
        isOffline={isOffline}
        isDark={isDark}
        stats={stats}
        onMonthChange={setSelectedMonth}
        onFilterChange={handleFilterChange}
        onViewModeChange={setViewMode}
        onToggleDark={() => setIsDark((prev) => !prev)}
        onResetFilters={handleResetFilters}
        onDownloadPdf={(mode) => void handleDownloadPdf(mode)}
        onPrint={handlePrint}
      />

      {/* Main Regional Cluster Board */}
      <main className="flex-1 max-w-[1920px] w-full mx-auto px-3 py-2.5 print:p-0 print:max-w-none">
        {isProvisional && (
          <div className="mb-2.5 px-3 py-1.5 rounded-lg bg-[#E8F7FC] dark:bg-[#0D2542] border border-[#5AC2E7]/60 dark:border-[#5AC2E7]/35 text-[#00256C] dark:text-[#BAE6FD] text-xs font-medium flex items-center justify-between gap-2 no-print">
            <span>
              <strong>{formatMonthLabel(selectedMonth)}</strong> (
              {getSeasonLabel(getSeasonForMonth(selectedMonth))}) 공식 정기운항
              스케줄은 인천공항 API 고시 전입니다. 현재 확정 정기편 기준 참고
              스케줄로 표시 중이며, 고시 즉시 매일 자동 갱신됩니다.
            </span>
          </div>
        )}

        {filteredRegions.length === 0 ? (
          <div className="bg-white dark:bg-[#0E182E] rounded-xl border border-[var(--color-border)] shadow-sm py-14 px-4 text-center space-y-3">
            <SearchX
              className="w-9 h-9 text-slate-400 mx-auto"
              aria-hidden="true"
            />
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                조건에 일치하는 운항편이 없습니다
              </p>
              <p className="text-xs text-[var(--color-muted-foreground)]">
                조회 월이나 검색어·토글 필터 조건을 변경해 보세요.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="focus-ring inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-[#00256C] text-white text-xs font-semibold hover:bg-[#1E3A8A] transition-colors duration-150"
            >
              전체 노선 다시 보기
            </button>
          </div>
        ) : viewMode === 'compact' ? (
          <RegionalClusterBoard
            regions={filteredRegions}
            todayDay={todayDay}
            compact
            onSelectRegion={handleSelectRegionCluster}
          />
        ) : (
          filteredRegions.map((region) => (
            <RegionSection
              key={region.id}
              region={region}
              todayDay={todayDay}
            />
          ))
        )}

        <ChangeNotesFooter
          notes={changeNotes}
          updatedFormatted={updatedFormatted}
        />
      </main>

      {/* Accessible Feedback Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2 rounded-md shadow-lg text-xs font-semibold border no-print ${
            toast.type === 'success'
              ? 'bg-[#00256C] text-white border-[#5AC2E7]'
              : 'bg-[#DC2626] text-white border-red-300'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2
              className="w-4 h-4 text-[#5AC2E7] shrink-0"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
