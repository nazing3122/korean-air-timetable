import { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Info,
  Sparkles,
} from 'lucide-react';
import type { ChangeNoteItem } from '../types/timetable';

interface ChangeNotesFooterProps {
  notes: ChangeNoteItem[];
  updatedFormatted: string;
}

export function ChangeNotesFooter({
  notes,
  updatedFormatted,
}: ChangeNotesFooterProps) {
  // 변경/신규 로그는 기본 숨김 처리(필요할 때만 펼쳐서 확인)
  const [expanded, setExpanded] = useState(false);

  return (
    <footer className="mt-3 space-y-2">
      {notes.length > 0 && expanded && (
        <section className="bg-white dark:bg-[#0E182E] rounded-md border border-[var(--color-border)] shadow-[var(--shadow-sm)] overflow-hidden city-card no-print">
          <div className="px-2.5 py-1.5 bg-[#F8FAFC] dark:bg-[#13203B] border-b border-[var(--color-border-subtle)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[#00256C] dark:text-[#93C5FD]">
              <AlertCircle
                className="w-3.5 h-3.5 text-[#EA580C] dark:text-[#FB923C] shrink-0"
                aria-hidden="true"
              />
              <h3 className="text-[11.5px] font-bold">
                최근 변경 및 신규 취항/증편 노선 내역
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="focus-ring inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#00256C] dark:hover:text-[#5AC2E7] px-1.5 py-0.5 rounded hover:bg-slate-200/70 dark:hover:bg-[#1D2F52] transition-colors duration-150"
            >
              <span>숨기기</span>
              <ChevronUp className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>

          <div className="p-2 flex flex-wrap gap-1.5 max-h-56 overflow-y-auto scrollbar-thin">
            {notes.map((item) => (
              <div
                key={`footer-${item.flightNo}-${item.route}`}
                className="inline-flex items-center gap-1.5 text-[11px] bg-[#F8FAFC] dark:bg-[#13203B] rounded px-2 py-1 border border-slate-200/80 dark:border-[#233860]"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: item.regionColor }}
                  aria-hidden="true"
                />
                <span className="font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                  {item.cityKo}({item.airportCode})
                </span>
                <span className="font-mono font-bold text-[#00256C] dark:text-[#7DD3FC] whitespace-nowrap">
                  {item.flightNo}
                </span>
                {item.isNew && (
                  <span className="inline-flex items-center gap-0.5 px-1 py-[1px] rounded bg-[#5AC2E7] text-[#00194A] text-[8.5px] font-extrabold leading-none shrink-0">
                    <Sparkles className="w-2 h-2" aria-hidden="true" />
                    NEW
                  </span>
                )}
                <span className="text-slate-600 dark:text-slate-300">
                  {item.changeNote ?? '신규 취항/증편 노선'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Compact Disclaimer & Optional Change Log Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--color-muted-foreground)] px-1 pb-2">
        <p className="flex items-center gap-1.5">
          <Info
            className="w-3.5 h-3.5 text-[#00256C] dark:text-[#5AC2E7] shrink-0"
            aria-hidden="true"
          />
          <span>
            표시된 출발·도착 시각은 각 공항 현지 시각 기준이며, 익일 도착은{' '}
            <strong className="text-[#DC2626] dark:text-[#FB7185]">+1</strong> 위첨자로 표기됩니다.
            실제 운항 스케줄은 항공사 사정에 따라 변동될 수 있습니다.
          </span>
        </p>

        <div className="flex items-center gap-2.5">
          {notes.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="focus-ring no-print inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-[#263E68] bg-white dark:bg-[#111C33] hover:bg-slate-50 dark:hover:bg-[#192949] text-slate-600 dark:text-slate-200 hover:text-[#00256C] dark:hover:text-[#5AC2E7] text-[10.5px] font-semibold transition-colors duration-150"
            >
              <span>
                {expanded
                  ? '변경 로그 숨기기'
                  : `변경·신규 로그 보기 (${notes.length}건)`}
              </span>
              {expanded ? (
                <ChevronUp className="w-3 h-3" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-3 h-3" aria-hidden="true" />
              )}
            </button>
          )}
          <p className="font-mono text-[10px] text-slate-500">
            UPDATED {updatedFormatted} KST
          </p>
        </div>
      </div>
    </footer>
  );
}
