import { FolderOpen, Keyboard, Languages, Power, RotateCcw } from 'lucide-react';
import type { AppSettings, ThemeId } from '../types/note';
import { THEMES, type ThemePalette } from '../utils/themes';

interface SettingsPopoverProps {
  theme: ThemePalette;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onPickYoudaoPath: () => void;
  onOpenDataDir: () => void;
  onQuitApp: () => void;
}

export function SettingsPopover({
  theme,
  settings,
  onUpdateSettings,
  onPickYoudaoPath,
  onOpenDataDir,
  onQuitApp,
}: SettingsPopoverProps) {
  const themeList = Object.values(THEMES);

  return (
    <div
      className={`app-no-drag absolute right-3 top-12 z-30 w-68 rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${theme.popoverBg}`}
    >
      {/* 主题选择 */}
      <div className="mb-3.5">
        <div className={`text-[11px] font-medium mb-2 ${theme.textMuted}`}>便签主题</div>
        <div className="grid grid-cols-2 gap-1.5">
          {themeList.map((item) => {
            const active = settings.theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onUpdateSettings({ theme: item.id as ThemeId })}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-xs transition-all cursor-pointer ${
                  active
                    ? 'border-indigo-400 ring-1 ring-indigo-400/40 font-medium'
                    : `${theme.cardBorder} hover:border-indigo-400/50`
                } ${theme.textPrimary}`}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                  style={{ backgroundColor: item.swatch }}
                />
                <span className="truncate">{item.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 透明度滑块 */}
      <div className="mb-3.5">
        <div className="flex items-center justify-between text-[11px] mb-1.5">
          <span className={theme.textMuted}>窗口不透明度</span>
          <span className={`font-mono ${theme.textSecondary}`}>
            {Math.round(settings.opacity * 100)}%
          </span>
        </div>
        <input
          type="range"
          min={55}
          max={100}
          value={Math.round(settings.opacity * 100)}
          onChange={(e) => onUpdateSettings({ opacity: Number(e.target.value) / 100 })}
          className="w-full accent-indigo-500 cursor-pointer h-1.5 rounded-lg"
        />
      </div>

      {/* 开关项 */}
      <div className="space-y-2 mb-3.5">
        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className={`flex items-center gap-1.5 ${theme.textSecondary}`}>
            <RotateCcw className="w-3.5 h-3.5 opacity-75" />
            未完成任务自动顺延
          </span>
          <input
            type="checkbox"
            checked={settings.autoRollover}
            onChange={(e) => onUpdateSettings({ autoRollover: e.target.checked })}
            className="accent-indigo-500 w-3.5 h-3.5 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-xs cursor-pointer">
          <span className={`flex items-center gap-1.5 ${theme.textSecondary}`}>
            <Power className="w-3.5 h-3.5 opacity-75" />
            Windows 开机自启
          </span>
          <input
            type="checkbox"
            checked={settings.launchAtLogin}
            onChange={(e) => onUpdateSettings({ launchAtLogin: e.target.checked })}
            className="accent-indigo-500 w-3.5 h-3.5 cursor-pointer"
          />
        </label>
      </div>

      {/* 有道快捷方式绑定 */}
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-[11px] mb-2 ${theme.cardBg} ${theme.textMuted}`}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate" title={settings.youdaoPath || '自动探测网易有道翻译'}>
          <Languages className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">有道快捷方式</span>
        </span>
        <button
          type="button"
          onClick={onPickYoudaoPath}
          className={`shrink-0 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer ${theme.accentSoftBg} ${theme.accentText}`}
        >
          修改
        </button>
      </div>

      {/* 快捷键说明 */}
      <div
        className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-[11px] mb-3 ${theme.cardBg} ${theme.textMuted}`}
      >
        <span className="flex items-center gap-1.5">
          <Keyboard className="w-3.5 h-3.5" />
          全局呼出/隐藏
        </span>
        <kbd
          className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${theme.cardBorder} ${theme.textPrimary}`}
        >
          Alt + N
        </kbd>
      </div>

      {/* 底部操作 */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
        <button
          type="button"
          onClick={onOpenDataDir}
          className={`flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${theme.cardBg} ${theme.cardHoverBg} ${theme.textSecondary}`}
        >
          <FolderOpen className="w-3.5 h-3.5" />
          数据目录
        </button>
        <button
          type="button"
          onClick={onQuitApp}
          className="px-3 py-1.5 rounded-xl text-xs bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 transition-colors cursor-pointer"
        >
          彻底退出
        </button>
      </div>
    </div>
  );
}
