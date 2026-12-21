import { Calendar, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { formatDisplayDate } from '../utils/date';
import type { ThemePalette } from '../utils/themes';

interface DateNavigatorProps {
  theme: ThemePalette;
  selectedDate: string;
  totalCount: number;
  doneCount: number;
  pendingRolloverCount: number;
  onPrevDay: () => void;
  onNextDay: () => void;
  onGoToday: () => void;
  onManualRollover: () => void;
}

export function DateNavigator({
  theme,
  selectedDate,
  totalCount,
  doneCount,
  pendingRolloverCount,
  onPrevDay,
  onNextDay,
  onGoToday,
  onManualRollover,
}: DateNavigatorProps) {
  const { primary, secondary, isToday } = formatDisplayDate(selectedDate);
  const percent = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

  return (
    <section className="px-3 pt-2 pb-1.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrevDay}
            title="前一天"
            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.cardBg} ${theme.cardHoverBg} ${theme.textSecondary}`}
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>

          <div className="px-1">
            <div className="flex items-baseline gap-1.5">
              <h1 className={`text-sm font-bold tracking-tight ${theme.textPrimary}`}>
                {primary}
              </h1>
              <span className={`text-[11px] ${theme.textMuted}`}>{secondary}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onNextDay}
            title="后一天"
            className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.cardBg} ${theme.cardHoverBg} ${theme.textSecondary}`}
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {!isToday && (
            <button
              type="button"
              onClick={onGoToday}
              className={`h-6 px-2 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${theme.accentSoftBg} ${theme.accentText}`}
            >
              <Calendar className="w-3 h-3" />
              今天
            </button>
          )}
          <span
            className={`text-[11px] font-mono px-2 py-0.5 rounded-full ${theme.cardBg} ${theme.textSecondary}`}
          >
            {doneCount}/{totalCount}
          </span>
        </div>
      </div>

      {/* 今日进度条 */}
      <div className="mt-1.5 flex items-center gap-2">
        <div className={`flex-1 h-1 rounded-full overflow-hidden ${theme.progressTrack}`}>
          <div
            className={`h-full rounded-full transition-all duration-300 ${theme.progressFill}`}
            style={{ width: `${percent}%` }}
          />
        </div>
        <span className={`text-[10px] font-mono w-7 text-right ${theme.textMuted}`}>
          {percent}%
        </span>
      </div>

      {/* 手动顺延提示条 */}
      {isToday && pendingRolloverCount > 0 && (
        <button
          type="button"
          onClick={onManualRollover}
          className={`mt-2 w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[11px] transition-colors cursor-pointer ${theme.accentSoftBg} ${theme.accentText}`}
        >
          <span className="flex items-center gap-1.5">
            <RotateCcw className="w-3 h-3" />
            发现 {pendingRolloverCount} 条历史未完成任务
          </span>
          <span className="font-semibold underline underline-offset-2">一键顺延到今天</span>
        </button>
      )}
    </section>
  );
}
