import type { DayOfWeek, RegionSchedule } from '../types/timetable';
import { RegionClusterBox } from './RegionClusterBox';

interface RegionSectionProps {
  region: RegionSchedule;
  todayDay: DayOfWeek;
}

export function RegionSection({ region, todayDay }: RegionSectionProps) {
  return (
    <div className="mb-3 last:mb-0">
      <RegionClusterBox
        region={region}
        todayDay={todayDay}
        innerGridClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5"
        compact={false}
      />
    </div>
  );
}
