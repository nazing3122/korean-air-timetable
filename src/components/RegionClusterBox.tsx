import {
  ArrowLeftRight,
  Building2,
  Compass,
  Globe2,
  Landmark,
  MapPin,
  Palmtree,
  PlaneTakeoff,
  Sun,
  Waves,
} from 'lucide-react';
import type { DayOfWeek, RegionSchedule } from '../types/timetable';
import { CityCard } from './CityCard';

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(30, 58, 138, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function RegionClusterIcon({
  regionId,
  className = 'w-3.5 h-3.5 text-white shrink-0',
}: {
  regionId: string;
  className?: string;
}) {
  switch (regionId) {
    case 'europe':
      return <Globe2 className={className} aria-hidden="true" />;
    case 'americas':
      return <MapPin className={className} aria-hidden="true" />;
    case 'japan':
      return <Sun className={className} aria-hidden="true" />;
    case 'china':
      return <Landmark className={className} aria-hidden="true" />;
    case 'mongolia':
      return <Compass className={className} aria-hidden="true" />;
    case 'southeast_asia':
      return <Palmtree className={className} aria-hidden="true" />;
    case 'oceania':
      return <Waves className={className} aria-hidden="true" />;
    case 'middle_east':
      return <Building2 className={className} aria-hidden="true" />;
    case 'domestic_transfer':
      return <ArrowLeftRight className={className} aria-hidden="true" />;
    default:
      return <PlaneTakeoff className={className} aria-hidden="true" />;
  }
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
      style={{
        backgroundColor: hexToRgba(region.color, 0.055),
        borderColor: hexToRgba(region.color, 0.38),
      }}
    >
      {/* Region Cluster Header Pill */}
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {onSelectRegion && !forPdf ? (
            <button
              type="button"
              onClick={() => onSelectRegion(region.id)}
              title={`${region.name}만 크게 보기`}
              className="focus-ring inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white shadow-sm hover:opacity-90 transition-opacity duration-150 shrink-0"
              style={{ backgroundColor: region.color }}
            >
              <RegionClusterIcon regionId={region.id} />
              <h2 className="text-[11.5px] font-bold tracking-tight leading-none whitespace-nowrap">
                {region.name}
              </h2>
            </button>
          ) : (
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-white shadow-sm shrink-0"
              style={{ backgroundColor: region.color }}
            >
              <RegionClusterIcon regionId={region.id} />
              <h2 className="text-[11.5px] font-bold tracking-tight leading-none whitespace-nowrap">
                {region.name}
              </h2>
            </div>
          )}

          {/* City IATA Quick Summary */}
          <div className="hidden sm:flex items-center gap-1 overflow-hidden min-w-0">
            <span className="text-[10px] font-mono font-semibold text-slate-500 truncate">
              {region.cities.map((c) => c.airport_code).join(' · ')}
            </span>
          </div>
        </div>

        <span
          className="text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 tabular-nums border whitespace-nowrap"
          style={{
            color: region.color,
            backgroundColor: '#ffffff',
            borderColor: hexToRgba(region.color, 0.3),
          }}
        >
          {region.cities.length}도시 · {totalFlights}편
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
