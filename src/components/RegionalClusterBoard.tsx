import type { DayOfWeek, RegionSchedule } from '../types/timetable';
import { RegionClusterBox } from './RegionClusterBox';

interface RegionalClusterBoardProps {
  regions: RegionSchedule[];
  todayDay: DayOfWeek;
  compact?: boolean;
  forPdf?: boolean;
  onSelectRegion?: (regionId: string) => void;
}

interface BentoSlot {
  colSpanClass: string;
  innerGridClass: string;
  regions: RegionSchedule[];
}

/**
 * 권역을 절대 분할하지 않고, 각 권역을 독립된 컬러 클러스터 박스로 유지하면서
 * 12컬럼 Bento 그리드에 3행 균형 배치합니다.
 * - 1행: 유럽(6) + 미주(6)
 * - 2행: 일본(6) + 동남아(6)
 * - 3행: 중국·대만(6) + 대양주(3) + [중동 + 몽골 + 환승전용내항기](3, 각자 독립 클러스터 박스)
 */
function buildBentoSlots(
  regions: RegionSchedule[],
  forPdf: boolean
): BentoSlot[] {
  if (regions.length === 0) return [];

  if (regions.length === 1) {
    return [
      {
        colSpanClass: 'col-span-12',
        innerGridClass: forPdf
          ? 'grid-cols-5'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
        regions,
      },
    ];
  }

  const slots: BentoSlot[] = [];
  const smallRegions: RegionSchedule[] = [];

  for (const region of regions) {
    const cityCount = region.cities.length;

    if (cityCount >= 6) {
      slots.push({
        colSpanClass: forPdf ? 'col-span-6' : 'col-span-12 xl:col-span-6',
        innerGridClass: forPdf
          ? cityCount >= 10
            ? 'grid-cols-4'
            : 'grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3',
        regions: [region],
      });
    } else if (cityCount >= 3) {
      slots.push({
        colSpanClass: forPdf
          ? 'col-span-3'
          : 'col-span-12 md:col-span-6 xl:col-span-3',
        innerGridClass: 'grid-cols-1',
        regions: [region],
      });
    } else {
      smallRegions.push(region);
    }
  }

  // 소규모 권역(1~2도시: 중동·몽골·환승전용내항기 등)은 총 6도시 이하 단위로
  // 하나의 3컬럼 슬롯 안에 각자 독립된 클러스터 박스로 상하 배치
  let bucket: RegionSchedule[] = [];
  let bucketCities = 0;

  for (const region of smallRegions) {
    if (bucket.length > 0 && bucketCities + region.cities.length > 6) {
      slots.push({
        colSpanClass: forPdf
          ? 'col-span-3'
          : 'col-span-12 md:col-span-6 xl:col-span-3',
        innerGridClass: 'grid-cols-1',
        regions: bucket,
      });
      bucket = [];
      bucketCities = 0;
    }
    bucket.push(region);
    bucketCities += region.cities.length;
  }

  if (bucket.length > 0) {
    slots.push({
      colSpanClass: forPdf
        ? 'col-span-3'
        : 'col-span-12 md:col-span-6 xl:col-span-3',
      innerGridClass: 'grid-cols-1',
      regions: bucket,
    });
  }

  // 검색 결과 등으로 슬롯이 2개뿐이면 6:6으로 넓혀 시각 균형 유지
  if (slots.length === 2 && !forPdf) {
    return slots.map((slot) => ({
      ...slot,
      colSpanClass: 'col-span-12 lg:col-span-6',
      innerGridClass:
        slot.regions[0].cities.length >= 4
          ? 'grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3'
          : 'grid-cols-1 sm:grid-cols-2',
    }));
  }

  return slots;
}

export function RegionalClusterBoard({
  regions,
  todayDay,
  compact = true,
  forPdf = false,
  onSelectRegion,
}: RegionalClusterBoardProps) {
  const slots = buildBentoSlots(regions, forPdf);

  return (
    <div
      className={`grid grid-cols-12 items-start ${forPdf ? 'gap-2' : 'gap-2.5'}`}
    >
      {slots.map((slot, idx) => (
        <div
          key={`bento-slot-${idx}-${slot.regions.map((r) => r.id).join('-')}`}
          className={`${slot.colSpanClass} flex flex-col gap-2.5 min-w-0`}
        >
          {slot.regions.map((region) => (
            <RegionClusterBox
              key={region.id}
              region={region}
              todayDay={todayDay}
              innerGridClass={slot.innerGridClass}
              compact={compact}
              forPdf={forPdf}
              onSelectRegion={onSelectRegion}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
