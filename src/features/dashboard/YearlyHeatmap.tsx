import * as React from 'react';
import { format, parseISO } from 'date-fns';
import { CalendarDays } from 'lucide-react';
import { SectionCard } from '@/components/data-display/SectionCard';
import { cn } from '@/lib/utils';
import type { YearlyActivityDay } from './yearlyActivity';

interface YearlyHeatmapProps {
  days: YearlyActivityDay[];
  totalActiveDays: number;
  currentStreak: number;
  longestStreakInYear: number;
}

function getIntensityClass(count: number): string {
  if (count === 0) return 'bg-bg border border-border-light';
  if (count === 1) return 'bg-[#C6DEC9] border border-[#B0D0B4]';
  if (count <= 3) return 'bg-[#6FA685] border border-[#5B9472]';
  return 'bg-[#347653] border border-[#286143]';
}

export function YearlyHeatmap({
  days,
  totalActiveDays,
  currentStreak,
  longestStreakInYear,
}: YearlyHeatmapProps) {
  const [selectedDay, setSelectedDay] = React.useState<YearlyActivityDay | null>(null);

  // Build Sunday-aligned weeks (up to 53 columns x 7 rows)
  const { weeks, monthLabels } = React.useMemo(() => {
    if (days.length === 0)
      return { weeks: [], monthLabels: [] as Array<{ col: number; label: string }> };

    const firstDate = parseISO(days[0]!.date);
    const leadingEmpty = firstDate.getDay(); // 0=Sun..6=Sat
    const padded: Array<YearlyActivityDay | null> = [
      ...Array.from({ length: leadingEmpty }, () => null),
      ...days,
    ];

    const cols: Array<Array<YearlyActivityDay | null>> = [];
    for (let i = 0; i < padded.length; i += 7) {
      cols.push(padded.slice(i, i + 7));
    }

    const labels: Array<{ col: number; label: string }> = [];
    let lastMonth = -1;
    cols.forEach((col, colIdx) => {
      const firstReal = col.find((c) => c !== null);
      if (!firstReal) return;
      const d = parseISO(firstReal.date);
      const m = d.getMonth();
      if (m !== lastMonth) {
        labels.push({ col: colIdx, label: format(d, 'MMM') });
        lastMonth = m;
      }
    });

    return { weeks: cols, monthLabels: labels };
  }, [days]);

  return (
    <SectionCard
      title="Yearly Learning Streak"
      subtitle="Daily completed solves and revisions over the last 12 months"
      actions={
        <div className="flex flex-wrap items-center gap-4 text-xs text-text-secondary">
          <span>
            Active days: <strong className="text-heading">{totalActiveDays}</strong>
          </span>
          <span>
            Current streak: <strong className="text-primary-dark">{currentStreak}d</strong>
          </span>
          <span>
            Max streak (1y): <strong className="text-success-dark">{longestStreakInYear}d</strong>
          </span>
        </div>
      }
    >
      <div className="overflow-x-auto pb-1">
        <div className="inline-block min-w-full">
          {/* Month labels */}
          <div className="mb-1.5 flex pl-8 text-[11px] text-text-muted">
            {weeks.map((_, colIdx) => {
              const found = monthLabels.find((m) => m.col === colIdx);
              return (
                <div key={colIdx} className="w-[14px] shrink-0">
                  {found ? found.label : ''}
                </div>
              );
            })}
          </div>

          <div className="flex gap-1.5">
            {/* Weekday labels */}
            <div className="grid w-6 shrink-0 grid-rows-7 gap-[3px] text-[10px] text-text-muted">
              <span />
              <span className="leading-[11px]">Mon</span>
              <span />
              <span className="leading-[11px]">Wed</span>
              <span />
              <span className="leading-[11px]">Fri</span>
              <span />
            </div>

            {/* Heatmap Grid */}
            <div
              className="flex gap-[3px]"
              role="grid"
              aria-label="Yearly learning activity heatmap"
            >
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                  {week.map((day, dIdx) =>
                    day ? (
                      <button
                        key={day.date}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        onMouseEnter={() => setSelectedDay(day)}
                        title={`${day.date}: ${day.count} ${day.count === 1 ? 'question' : 'questions'}`}
                        aria-label={`${day.date}: ${day.count} ${day.count === 1 ? 'question' : 'questions'}`}
                        className={cn(
                          'h-[11px] w-[11px] rounded-[2px] transition-transform duration-100 hover:scale-125 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary',
                          getIntensityClass(day.count),
                        )}
                      />
                    ) : (
                      <span key={`empty-${wIdx}-${dIdx}`} className="h-[11px] w-[11px]" />
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer: Selected day + Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-border-light pt-3 text-xs text-text-secondary">
        <div className="flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5 text-primary-dark" strokeWidth={1.8} />
          {selectedDay ? (
            <span>
              <strong className="text-heading">{selectedDay.date}</strong>:{' '}
              {selectedDay.count === 0
                ? 'No activity'
                : `${selectedDay.count} ${selectedDay.count === 1 ? 'question' : 'questions'} completed`}
            </span>
          ) : (
            <span>Hover or select a square to view daily activity</span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px]">
          <span>No Activity</span>
          <span className="h-[11px] w-[11px] rounded-[2px] border border-border-light bg-bg" />
          <span className="ml-1">Low</span>
          <span className="h-[11px] w-[11px] rounded-[2px] border border-[#B0D0B4] bg-[#C6DEC9]" />
          <span>Med</span>
          <span className="h-[11px] w-[11px] rounded-[2px] border border-[#5B9472] bg-[#6FA685]" />
          <span>High</span>
          <span className="h-[11px] w-[11px] rounded-[2px] border border-[#286143] bg-[#347653]" />
        </div>
      </div>
    </SectionCard>
  );
}
