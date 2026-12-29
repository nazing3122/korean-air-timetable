import { AlertCircle, Sparkles } from 'lucide-react';
import type { CitySchedule, DayOfWeek, Flight } from '../types/timetable';
import { CountryFlag } from './CountryFlag';

interface CityCardProps {
  city: CitySchedule;
  regionColor: string;
  todayDay: DayOfWeek;
  compact?: boolean;
  forPdf?: boolean;
}

interface RouteGroup {
  route: string;
  isOutbound: boolean;
  flights: Flight[];
}

function groupFlightsByRoute(flights: Flight[]): RouteGroup[] {
  const map = new Map<string, Flight[]>();
  for (const flight of flights) {
    const existing = map.get(flight.route);
    if (existing) {
      existing.push(flight);
    } else {
      map.set(flight.route, [flight]);
    }
  }

  const groups: RouteGroup[] = Array.from(map.entries()).map(
    ([route, list]) => ({
      route,
      isOutbound: route.startsWith('ICN-') || route.startsWith('GMP-'),
      flights: list,
    })
  );

  // 가는편(ICN-/GMP-) 먼저, 오는편 나중 순서 유지
  groups.sort((a, b) => Number(b.isOutbound) - Number(a.isOutbound));
  return groups;
}

function DayBadgeCell({
  flight,
  todayDay,
  compact,
}: {
  flight: Flight;
  todayDay: DayOfWeek;
  compact: boolean;
}) {
  if (flight.is_daily) {
    return (
      <span
        className={`inline-flex items-center justify-center rounded font-bold bg-[#E8F7FC] dark:bg-[#0D2A4A] text-[#00256C] dark:text-[#7DD3FC] border border-[#5AC2E7]/50 dark:border-[#38BDF8]/35 leading-none whitespace-nowrap ${
          compact ? 'px-1.5 py-[2px] text-[9.5px]' : 'px-2 py-0.5 text-[10.5px]'
        }`}
      >
        매일
      </span>
    );
  }

  return (
    <div className="inline-flex items-center justify-end gap-[2px] whitespace-nowrap">
      {flight.days.map((day) => {
        const isToday = day === todayDay;
        return (
          <span
            key={day}
            className={`inline-flex items-center justify-center rounded font-semibold leading-none shrink-0 ${
              compact
                ? 'w-[14px] h-[14px] text-[9px]'
                : 'w-[17px] h-[17px] text-[10px]'
            } ${
              isToday
                ? 'bg-[#00256C] dark:bg-[#5AC2E7] text-white dark:text-[#041029]'
                : 'bg-[#E9EEF5] dark:bg-[#192847] text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-[#2A4069]'
            }`}
          >
            {day}
          </span>
        );
      })}
    </div>
  );
}

export function CityCard({
  city,
  regionColor,
  todayDay,
  compact = true,
  forPdf = false,
}: CityCardProps) {
  const hasNew = city.flights.some((f) => f.is_new);
  const hasChange = city.flights.some((f) => Boolean(f.change_note));
  const routeGroups = groupFlightsByRoute(city.flights);

  return (
    <article
      className={`city-card bg-white dark:bg-[#0E182E] rounded-md border border-[var(--color-border)] overflow-hidden flex flex-col ${
        forPdf
          ? ''
          : 'shadow-[var(--shadow-sm)] hover:border-[#1E3A8A]/60 dark:hover:border-[#5AC2E7]/60 transition-colors duration-150'
      }`}
    >
      {/* City Card Header */}
      <div
        className={`flex items-center justify-between gap-1.5 border-b border-[var(--color-border-subtle)] bg-[#F8FAFC] dark:bg-[#13203B] ${
          compact ? 'px-2 py-[3px]' : 'px-2.5 py-1.5'
        }`}
        style={{ borderLeft: `3px solid ${regionColor}` }}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <CountryFlag
            airportCode={city.airport_code}
            size={compact ? 'sm' : 'md'}
          />
          <h3
            className={`font-bold text-slate-900 dark:text-slate-100 truncate leading-tight ${
              compact ? 'text-[12px]' : 'text-[13.5px]'
            }`}
          >
            {city.city_ko}
          </h3>
          <span
            className={`font-mono font-bold rounded text-white leading-none tracking-wide shrink-0 ${
              compact ? 'text-[10px] px-1 py-[2px]' : 'text-[11px] px-1.5 py-0.5'
            }`}
            style={{ backgroundColor: regionColor }}
          >
            {city.airport_code}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasNew && (
            <span className="inline-flex items-center gap-0.5 px-1 py-[2px] rounded text-[8.5px] font-bold tracking-wide bg-[#00256C] text-[#5AC2E7] leading-none">
              <Sparkles className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
              NEW
            </span>
          )}
          {hasChange && !hasNew && (
            <span className="inline-flex items-center px-1 py-[2px] rounded text-[8.5px] font-bold bg-[#FFF7ED] text-[#C2410C] border border-[#FDBA74] leading-none">
              변경
            </span>
          )}
          <span className="text-[10px] text-[var(--color-muted-foreground)] font-medium tabular-nums">
            {city.flights.length}편
          </span>
        </div>
      </div>

      {/* High-Density Schedule Table (Route-Merged Going / Return) */}
      <div className="overflow-x-auto">
        <table
          className={`w-full border-collapse tabular-nums ${
            compact ? 'text-[10.5px]' : 'text-[11.5px]'
          }`}
        >
          <thead>
            <tr className="bg-[#F1F5F9]/80 dark:bg-[#101B32] text-[var(--color-muted-foreground)] border-b border-slate-200/80 dark:border-[#1E3256] text-[9.5px] font-semibold">
              <th
                className={`text-left font-semibold border-r border-slate-200/70 dark:border-[#1E3256] ${
                  compact ? 'py-[2px] pl-2 pr-1.5' : 'py-1 pl-2.5 pr-2'
                }`}
              >
                구간
              </th>
              <th
                className={`text-left font-semibold ${
                  compact ? 'py-[2px] px-1.5' : 'py-1 px-2'
                }`}
              >
                편명
              </th>
              <th
                className={`text-center font-semibold ${
                  compact ? 'py-[2px] px-1' : 'py-1 px-1'
                }`}
              >
                출발-도착
              </th>
              <th
                className={`text-right font-semibold ${
                  compact ? 'py-[2px] pl-1 pr-2' : 'py-1 pl-1 pr-2.5'
                }`}
              >
                요일
              </th>
            </tr>
          </thead>
          <tbody>
            {routeGroups.map((group, groupIdx) =>
              group.flights.map((flight, flightIdx) => {
                const isFirstInGroup = flightIdx === 0;
                const rowBorderClass =
                  groupIdx > 0 && isFirstInGroup
                    ? 'border-t border-t-slate-300 dark:border-t-[#2A426E]'
                    : flightIdx > 0
                      ? 'border-t border-t-slate-100 dark:border-t-[#172540]'
                      : '';

                const cellBg = flight.is_new
                  ? 'bg-[#EFF6FF] dark:bg-[#0F2444]'
                  : flight.change_note
                    ? 'bg-[#FFF7ED] dark:bg-[#291B12]'
                    : forPdf
                      ? 'bg-white'
                      : 'group-hover/row:bg-[#F8FAFC] dark:group-hover/row:bg-[#152442]';

                const cellPy = compact ? 'py-[2.5px]' : 'py-1.5';

                return (
                  <tr
                    key={`${flight.route}-${flight.flight_no}-${flight.dep_time}`}
                    className={`group/row ${rowBorderClass}`}
                  >
                    {/* Merged Route Cell (rowSpan per Going / Return direction) */}
                    {isFirstInGroup && (
                      <td
                        rowSpan={group.flights.length}
                        className={`align-middle whitespace-nowrap border-r border-slate-200/80 dark:border-[#1E3256] ${
                          compact ? 'pl-2 pr-1.5 py-1' : 'pl-2.5 pr-2 py-1.5'
                        } ${
                          group.isOutbound
                            ? 'bg-[#F8FAFC] dark:bg-[#111E37]'
                            : 'bg-slate-50/50 dark:bg-[#0B1528]'
                        }`}
                      >
                        <span
                          className={`font-mono font-bold ${
                            compact ? 'text-[10px]' : 'text-[11px]'
                          } ${
                            group.isOutbound
                              ? 'text-[#00256C] dark:text-[#7DD3FC]'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {group.route}
                        </span>
                      </td>
                    )}

                    {/* Flight No + Badges */}
                    <td
                      className={`${cellPy} ${
                        compact ? 'px-1.5' : 'px-2'
                      } whitespace-nowrap transition-colors duration-150 ${cellBg}`}
                    >
                      <div className="inline-flex items-center gap-1">
                        <span
                          className={`font-mono font-bold text-[#00256C] dark:text-[#93C5FD] ${
                            compact ? 'text-[10.5px]' : 'text-[11.5px]'
                          }`}
                        >
                          {flight.flight_no}
                        </span>
                        {flight.is_new && (
                          <span
                            title={flight.change_note ?? '신규 취항/증편 노선'}
                            className="px-1 py-[1px] rounded bg-[#5AC2E7] text-[#00194A] text-[8.5px] font-extrabold leading-none"
                          >
                            NEW
                          </span>
                        )}
                        {flight.change_note && !forPdf && (
                          <span
                            title={flight.change_note}
                            className="relative group inline-flex items-center cursor-help"
                          >
                            <AlertCircle
                              className="w-3 h-3 text-[#EA580C] dark:text-[#FB923C] shrink-0"
                              aria-hidden="true"
                            />
                            <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1 z-40 whitespace-nowrap rounded bg-slate-900 dark:bg-slate-800 text-white text-[10px] font-medium px-2 py-1 shadow-lg border border-white/10 no-print">
                              {flight.change_note}
                            </span>
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Dep - Arr Time */}
                    <td
                      className={`${cellPy} px-1 text-center whitespace-nowrap font-mono text-slate-900 dark:text-slate-100 transition-colors duration-150 ${cellBg} ${
                        compact ? 'text-[10.5px]' : 'text-[11.5px]'
                      }`}
                    >
                      <span className="font-semibold">{flight.dep_time}</span>
                      <span className="text-slate-400 dark:text-slate-500 mx-[1px]">-</span>
                      <span className="font-semibold">{flight.arr_time}</span>
                      {flight.day_offset !== 0 && (
                        <sup className="ml-[1px] text-[8.5px] font-extrabold text-[#DC2626] dark:text-[#FB7185]">
                          {flight.day_offset > 0
                            ? `+${flight.day_offset}`
                            : flight.day_offset}
                        </sup>
                      )}
                    </td>

                    {/* Operating Days */}
                    <td
                      className={`${cellPy} ${
                        compact ? 'pl-1 pr-2' : 'pl-1 pr-2.5'
                      } text-right whitespace-nowrap transition-colors duration-150 ${cellBg}`}
                    >
                      <DayBadgeCell
                        flight={flight}
                        todayDay={todayDay}
                        compact={compact}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </article>
  );
}
