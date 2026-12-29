import type { CSSProperties } from 'react';
import type { DayOfWeek, RegionSchedule } from '../types/timetable';
import { CityCard } from './CityCard';
import { RegionBadgeArt } from './RegionBadgeArt';

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(30, 58, 138, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface RegionClusterBoxProps {
  region: RegionSchedule;
  todayDay: DayOfWeek;
  innerGridClass: string;
  compact?: boolean;
  forPdf?: boolean;
  onSelectRegion?: (regionId: string) => void;
}

/**
 * 벤다이어그램 / 권역 클러스터 스타일의 단일 권역 그룹 컨테이너.
 * 한 권역에 속한 모든 도시를 하나의 명확한 컬러 경계(라운드 박스 + 은은한 권역 틴트) 안에
 * 분리 없이 묶어 표시합니다.
 */
export function RegionClusterBox({
  region,
  todayDay,
  innerGridClass,
  compact = true,
  forPdf = false,
  onSelectRegion,
}: RegionClusterBoxProps) {
  const totalFlights = region.cities.reduce(
    (sum, city) => sum + city.flights.length,
    0
  );

  return (
    <section
      aria-label={region.name}
      className="region-cluster rounded-2xl border-[1.5px] p-2 flex flex-col gap-1.5 transition-colors duration-150"
      style={
        {
          '--cluster-bg': hexToRgba(region.color, 0.055),
          '--cluster-bg-dark': hexToRgba(region.color, 0.16),
          '--cluster-border': hexToRgba(region.color, 0.38),
          '--cluster-border-dark': hexToRgba(region.color, 0.55),
        } as CSSProperties
      }
    >
      {/* Region Cluster Header Pill */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {onSelectRegion && !forPdf ? (
            <button
              type="button"
              onClick={() => onSelectRegion(region.id)}
              title={`${region.name}만 크게 보기`}
              className="focus-ring inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-0.5 rounded-full text-white shadow-sm hover:opacity-90 transition-opacity duration-150 shrink-0"
              style={{ backgroundColor: region.color }}
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/95 shadow-sm shrink-0">
                <RegionBadgeArt regionId={region.id} size="sm" />
              </span>
              <h2 className="text-[11.5px] font-bold tracking-tight leading-none whitespace-nowrap">
                {region.name}
              </h2>
            </button>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 pl-1.5 pr-2.5 py-0.5 rounded-full text-white shadow-sm shrink-0"
              style={{ backgroundColor: region.color }}
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-white/95 shadow-sm shrink-0">
                <RegionBadgeArt regionId={region.id} size="sm" />
              </span>
              <h2 className="text-[11.5px] font-bold tracking-tight leading-none whitespace-nowrap">
                {region.name}
              </h2>
            </div>
          )}

          {/* City IATA Quick Summary */}
          <div className="hidden sm:flex items-center gap-1 overflow-hidden min-w-0">
            <span className="text-[10px] font-mono font-semibold text-slate-500 dark:text-slate-400 truncate">
              {region.cities.map((c) => c.airport_code).join(' · ')}
            </span>
          </div>
        </div>

        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums border whitespace-nowrap bg-white dark:bg-[#0E182E] dark:text-slate-100"
          style={{
            color: undefined,
            borderColor: hexToRgba(region.color, 0.4),
          }}
        >
          <span className="dark:hidden" style={{ color: region.color }}>
            {region.cities.length}도시 · {totalFlights}편
          </span>
          <span className="hidden dark:inline text-slate-200">
            {region.cities.length}도시 · {totalFlights}편
          </span>
        </span>
      </div>

      {/* Contained Cities Grid (All Cities Stay Strictly Inside Their Region Cluster) */}
      <div className={`grid gap-1.5 items-start ${innerGridClass}`}>
        {region.cities.map((city) => (
          <CityCard
            key={`${region.id}-${city.airport_code}`}
            city={city}
            regionColor={region.color}
            todayDay={todayDay}
            compact={compact}
            forPdf={forPdf}
          />
        ))}
      </div>
    </section>
  );
}
