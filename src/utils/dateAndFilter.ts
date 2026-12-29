import type {
  ChangeNoteItem,
  DayOfWeek,
  FilterState,
  Flight,
  RegionSchedule,
  SeasonKey,
  TimetableData,
} from '../types/timetable';

export const ALL_DAYS: DayOfWeek[] = ['월', '화', '수', '목', '금', '토', '일'];

const JS_DAY_TO_KO: DayOfWeek[] = ['일', '월', '화', '수', '목', '금', '토'];

export function getTodayKoreanDay(): DayOfWeek {
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Seoul',
      weekday: 'short',
    });
    const weekday = formatter.format(new Date());
    const map: Record<string, DayOfWeek> = {
      Mon: '월',
      Tue: '화',
      Wed: '수',
      Thu: '목',
      Fri: '금',
      Sat: '토',
      Sun: '일',
    };
    return map[weekday] ?? JS_DAY_TO_KO[new Date().getDay()];
  } catch {
    return JS_DAY_TO_KO[new Date().getDay()];
  }
}

export function formatUpdatedTimestamp(isoString: string): string {
  const match = isoString.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (match) {
    const [, year, month, day, hour, minute] = match;
    return `${year}-${month}-${day} ${hour}:${minute}`;
  }

  const parsed = new Date(isoString);
  if (!Number.isNaN(parsed.getTime())) {
    const year = parsed.getFullYear();
    const month = parsed.getMonth() + 1;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${year}-${pad(month)}-${pad(parsed.getDate())} ${pad(
      parsed.getHours()
    )}:${pad(parsed.getMinutes())}`;
  }

  return isoString;
}

export function getDefaultMonth(data: TimetableData): string {
  const available = getAvailableMonths(data);
  if (data.default_month && available.includes(data.default_month)) {
    return data.default_month;
  }
  const match = data.updated_at.match(/^(\d{4}-\d{2})/);
  if (match && available.includes(match[1])) {
    return match[1];
  }
  return available[0];
}

export function getAvailableMonths(data: TimetableData): string[] {
  if (data.available_months && data.available_months.length > 0) {
    return data.available_months;
  }
  const baseYear = getDefaultMonth(data).slice(0, 4);
  return Array.from(
    { length: 12 },
    (_, i) => `${baseYear}-${String(i + 1).padStart(2, '0')}`
  );
}

export function parseMonthNumber(monthStr: string): number {
  const match = monthStr.match(/^\d{4}-(\d{2})$/);
  return match ? parseInt(match[1], 10) : 12;
}

export function getSeasonForMonth(monthStr: string): SeasonKey {
  const monthNum = parseMonthNumber(monthStr);
  // 항공 IATA 스케줄 기준: 4~10월 하계(Summer), 11~3월 동계(Winter)
  return monthNum >= 4 && monthNum <= 10 ? 'summer' : 'winter';
}

export function getSeasonLabel(season: SeasonKey): string {
  return season === 'summer' ? '하계(S)' : '동계(W)';
}

export function formatMonthLabel(monthStr: string): string {
  const match = monthStr.match(/^(\d{4})-(\d{2})$/);
  if (!match) return monthStr;
  return `${match[1]}년 ${parseInt(match[2], 10)}월`;
}

export interface ResolvedMonthSchedule {
  regions: RegionSchedule[];
  isProvisional: boolean;
}

/**
 * 선택된 월(YYYY-MM)에 해당하는 운항편만 추려내고,
 * 하계/동계 계절별 시각·요일 오버라이드를 적용합니다.
 * 아직 공항 API에 고시되지 않은 미래 시즌(예: 2027 하계)은 빈 화면 대신
 * 현재 정기운항 기준 참고 스케줄(isProvisional: true)로 자동 표시합니다.
 */
export function resolveRegionsForMonth(
  regions: RegionSchedule[],
  selectedMonth: string
): ResolvedMonthSchedule {
  const monthNum = parseMonthNumber(selectedMonth);
  const season = getSeasonForMonth(selectedMonth);

  const applySeasonOverride = (flight: Flight): Flight => {
    const override = flight.season_overrides?.[season];
    if (!override) return flight;
    const mergedDays = override.days ?? flight.days;
    return {
      ...flight,
      dep_time: override.dep_time ?? flight.dep_time,
      arr_time: override.arr_time ?? flight.arr_time,
      day_offset: override.day_offset ?? flight.day_offset,
      days: mergedDays,
      is_daily: mergedDays.length === 7,
      change_note:
        override.change_note !== undefined
          ? override.change_note
          : flight.change_note,
    };
  };

  const buildForMode = (ignoreOperatingMonths: boolean): RegionSchedule[] =>
    regions
      .map((region) => {
        const resolvedCities = region.cities
          .map((city) => {
            const resolvedFlights: Flight[] = [];

            for (const flight of city.flights) {
              if (!ignoreOperatingMonths) {
                if (
                  flight.operating_year_months &&
                  flight.operating_year_months.length > 0
                ) {
                  if (!flight.operating_year_months.includes(selectedMonth)) {
                    continue;
                  }
                } else if (
                  flight.operating_months &&
                  flight.operating_months.length > 0 &&
                  !flight.operating_months.includes(monthNum)
                ) {
                  continue;
                }
              }
              resolvedFlights.push(applySeasonOverride(flight));
            }

            if (resolvedFlights.length === 0) return null;
            return { ...city, flights: resolvedFlights };
          })
          .filter((city): city is NonNullable<typeof city> => city !== null);

        if (resolvedCities.length === 0) return null;
        return { ...region, cities: resolvedCities };
      })
      .filter((region): region is NonNullable<typeof region> => region !== null);

  const exact = buildForMode(false);
  if (exact.length > 0) {
    return { regions: exact, isProvisional: false };
  }

  // 해당 월 공식 고시 데이터가 아직 없는 경우 현재 정기편 기준 참고 스케줄 표시
  return { regions: buildForMode(true), isProvisional: true };
}

export function filterRegions(
  regions: RegionSchedule[],
  filters: FilterState,
  todayDay: DayOfWeek
): RegionSchedule[] {
  const normalizedQuery = filters.query.trim().toLowerCase();

  return regions
    .filter(
      (region) => filters.regionId === 'all' || region.id === filters.regionId
    )
    .map((region) => {
      const filteredCities = region.cities
        .map((city) => {
          const cityMatchesQuery =
            normalizedQuery.length > 0 &&
            (city.city_ko.toLowerCase().includes(normalizedQuery) ||
              city.airport_code.toLowerCase().includes(normalizedQuery) ||
              region.name.toLowerCase().includes(normalizedQuery));

          const filteredFlights = city.flights.filter((flight) => {
            if (filters.onlyToday && !flight.days.includes(todayDay)) {
              return false;
            }
            if (filters.onlyDaily && !flight.is_daily) {
              return false;
            }
            if (
              filters.onlyChangedOrNew &&
              !flight.is_new &&
              !flight.change_note
            ) {
              return false;
            }
            if (normalizedQuery.length > 0 && !cityMatchesQuery) {
              const flightMatches =
                flight.flight_no.toLowerCase().includes(normalizedQuery) ||
                flight.route.toLowerCase().includes(normalizedQuery) ||
                (flight.change_note &&
                  flight.change_note.toLowerCase().includes(normalizedQuery));
              if (!flightMatches) {
                return false;
              }
            }
            return true;
          });

          if (filteredFlights.length === 0) {
            return null;
          }

          return {
            ...city,
            flights: filteredFlights,
          };
        })
        .filter((city): city is NonNullable<typeof city> => city !== null);

      if (filteredCities.length === 0) {
        return null;
      }

      return {
        ...region,
        cities: filteredCities,
      };
    })
    .filter((region): region is NonNullable<typeof region> => region !== null);
}

export function collectChangeNotes(regions: RegionSchedule[]): ChangeNoteItem[] {
  const items: ChangeNoteItem[] = [];
  for (const region of regions) {
    for (const city of region.cities) {
      for (const flight of city.flights) {
        if (flight.is_new || flight.change_note) {
          items.push({
            regionName: region.name,
            regionColor: region.color,
            cityKo: city.city_ko,
            airportCode: city.airport_code,
            flightNo: flight.flight_no,
            route: flight.route,
            isNew: flight.is_new,
            changeNote: flight.change_note,
          });
        }
      }
    }
  }
  return items;
}

export function getRegionTabLabel(region: RegionSchedule): string {
  return region.name.replace(/\s*노선$/, '');
}
