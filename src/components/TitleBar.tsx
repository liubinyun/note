import { Check, ClipboardCheck, Copy, Languages, Minus, Pin, Settings, X } from 'lucide-react';
import type { ThemePalette } from '../utils/themes';

interface TitleBarProps {
  theme: ThemePalette;
  alwaysOnTop: boolean;
  copiedReport: boolean;
  translateOpen: boolean;
  settingsOpen: boolean;
  onTogglePin: () => void;
  onCopyReport: () => void;
  onToggleTranslate: () => void;
  onToggleSettings: () => void;
  onMinimize: () => void;
  onHideToTray: () => void;
}

export function TitleBar({
  theme,
  alwaysOnTop,
  copiedReport,
  translateOpen,
  settingsOpen,
  onTogglePin,
  onCopyReport,
  onToggleTranslate,
  onToggleSettings,
  onMinimize,
  onHideToTray,
}: TitleBarProps) {
  return (
    <header
      className={`app-drag flex items-center justify-between px-3.5 py-2.5 border-b ${theme.headerBg} ${theme.shellBorder}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-sky-400 flex items-center justify-center shadow-sm shrink-0">
          <Check className="w-3.5 h-3.5 text-white stroke-[3]" />
        </div>
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className={`text-sm font-semibold tracking-tight ${theme.textPrimary}`}>
            DevNote
          </span>
          <span className={`text-[11px] truncate ${theme.textMuted}`}>每日便签</span>
        </div>
      </div>

      <div className="app-no-drag flex items-center gap-1">
        <button
          type="button"
          onClick={onToggleTranslate}
          title="快捷翻译 / 打开网易有道翻译"
          className={`h-7 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
            translateOpen
              ? `${theme.accentSoftBg} ${theme.accentText}`
              : `${theme.textSecondary} hover:bg-black/5`
          }`}
        >
          <Languages className="w-3.5 h-3.5" />
          <span>翻译</span>
        </button>

        <button
          type="button"
          onClick={onCopyReport}
          title="一键复制今日 Markdown 日报"
          className={`h-7 px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
            copiedReport
              ? 'bg-emerald-500/20 text-emerald-400'
              : `${theme.textSecondary} hover:bg-black/10 dark:hover:bg-white/10`
          }`}
        >
          {copiedReport ? (
            <>
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>已复制</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>日报</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onTogglePin}
          title={alwaysOnTop ? '取消窗口置顶' : '窗口置顶'}
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            alwaysOnTop
              ? `${theme.accentSoftBg} ${theme.accentText}`
              : `${theme.textSecondary} hover:bg-black/10`
          }`}
        >
          <Pin className={`w-3.5 h-3.5 transition-transform ${alwaysOnTop ? 'rotate-45' : ''}`} />
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          title="主题与偏好设置"
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            settingsOpen
              ? `${theme.accentSoftBg} ${theme.accentText}`
              : `${theme.textSecondary} hover:bg-black/10`
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
        </button>

        <div className={`w-px h-3.5 mx-0.5 ${theme.isDark ? 'bg-white/10' : 'bg-black/10'}`} />

        <button
          type="button"
          onClick={onMinimize}
          title="收起为悬浮球"
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${theme.textSecondary} hover:bg-black/10`}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={onHideToTray}
          title="收起为悬浮球 (Alt+N 唤起)"
          className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${theme.textSecondary} hover:bg-rose-500/20 hover:text-rose-400`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
