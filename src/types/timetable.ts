export type DayOfWeek = '월' | '화' | '수' | '목' | '금' | '토' | '일';

export type SeasonKey = 'summer' | 'winter';

export interface SeasonOverride {
  dep_time?: string;
  arr_time?: string;
  day_offset?: number;
  days?: DayOfWeek[];
  change_note?: string | null;
}

export interface Flight {
  route: string;
  flight_no: string;
  dep_time: string;
  arr_time: string;
  day_offset: number;
  days: DayOfWeek[];
  is_daily: boolean;
  is_new: boolean;
  change_note: string | null;
  operating_year_months?: string[];
  operating_months?: number[];
  season_overrides?: Partial<Record<SeasonKey, SeasonOverride>>;
}

export interface CitySchedule {
  city_ko: string;
  airport_code: string;
  flights: Flight[];
}

export interface RegionSchedule {
  id: string;
  name: string;
  color: string;
  cities: CitySchedule[];
}

export interface TimetableData {
  updated_at: string;
  default_month?: string;
  available_months?: string[];
  regions: RegionSchedule[];
}

export interface FilterState {
  regionId: string; // 'all' or region.id
  query: string;
  onlyToday: boolean;
  onlyDaily: boolean;
  onlyChangedOrNew: boolean;
}

export interface ChangeNoteItem {
  regionName: string;
  regionColor: string;
  cityKo: string;
  airportCode: string;
  flightNo: string;
  route: string;
  isNew: boolean;
  changeNote: string | null;
}
