import { useEffect, useState } from 'react';
import { Check, ClipboardPaste, Flag, Sparkles, Wand2, X } from 'lucide-react';
import type { TaskPriority } from '../types/note';
import { smartSplitTasks, type SmartDraftTask } from '../utils/smartSplit';
import { PRIORITY_META, PRIORITY_ORDER, type ThemePalette } from '../utils/themes';

interface SmartImportModalProps {
  theme: ThemePalette;
  initialText: string;
  onClose: () => void;
  onConfirm: (drafts: SmartDraftTask[]) => void;
}

export function SmartImportModal({
  theme,
  initialText,
  onClose,
  onConfirm,
}: SmartImportModalProps) {
  const [rawText, setRawText] = useState(initialText);
  const [drafts, setDrafts] = useState<SmartDraftTask[]>(() => smartSplitTasks(initialText));

  useEffect(() => {
    setDrafts(smartSplitTasks(rawText));
  }, [rawText]);

  const selectedCount = drafts.filter((d) => d.selected).length;

  const toggleSelect = (tempId: string) => {
    setDrafts((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, selected: !item.selected } : item))
    );
  };

  const cyclePriority = (tempId: string) => {
    setDrafts((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const idx = PRIORITY_ORDER.indexOf(item.priority);
        const next: TaskPriority = PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length];
        return { ...item, priority: next };
      })
    );
  };

  const removeTag = (tempId: string, tagToRemove: string) => {
    setDrafts((prev) =>
      prev.map((item) =>
        item.tempId === tempId
          ? { ...item, tags: item.tags.filter((t) => t !== tagToRemove) }
          : item
      )
    );
  };

  const handlePasteClipboard = async () => {
    try {
      const clip = await navigator.clipboard.readText();
      if (clip.trim()) {
        setRawText(clip);
      }
    } catch (err) {
      console.error('读取剪贴板失败:', err);
    }
  };

  const handleConfirm = () => {
    const chosen = drafts.filter((d) => d.selected && d.title.trim());
    if (chosen.length === 0) return;
    onConfirm(chosen);
  };

  return (
    <div
      className="absolute inset-0 z-40 bg-slate-900/35 backdrop-blur-xs flex items-center justify-center p-3"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-h-[90%] rounded-2xl border shadow-2xl flex flex-col overflow-hidden ${theme.popoverBg}`}
      >
        {/* 顶栏 */}
        <div
          className={`flex items-center justify-between px-3.5 py-2.5 border-b ${theme.shellBorder}`}
        >
          <div className="flex items-center gap-1.5">
            <Wand2 className={`w-4 h-4 ${theme.accentText}`} />
            <span className={`text-xs font-semibold ${theme.textPrimary}`}>
              智能拆解与自动归类
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className={`w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer ${theme.textMuted} hover:bg-black/5`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 原始散乱文本输入区 */}
        <div className="p-3 pb-2">
          <div className="flex items-center justify-between mb-1.5">
            <span className={`text-[11px] ${theme.textMuted}`}>
              直接粘贴散乱备忘录 / 聊天记录，自动拆行并识别分类与优先级
            </span>
            <button
              type="button"
              onClick={() => void handlePasteClipboard()}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium cursor-pointer ${theme.accentSoftBg} ${theme.accentText}`}
            >
              <ClipboardPaste className="w-3 h-3" />
              粘贴
            </button>
          </div>
          <textarea
            rows={4}
            autoFocus
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={'例如：\n鸿蒙搭建创建马甲包流程\ngoogle搭建coufui\n水印相机 支持批量处理多少图片\n埋点\n云控创建'}
            className={`w-full rounded-xl border px-2.5 py-2 text-xs leading-relaxed outline-none resize-none select-text ${theme.inputBg} ${theme.cardBorder} ${theme.textPrimary} placeholder:opacity-45`}
          />
        </div>

        {/* 自动拆解结果预览 */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-1.5 custom-scroll">
          <div className="flex items-center justify-between text-[11px] px-0.5 mb-1">
            <span className={`flex items-center gap-1 font-medium ${theme.textSecondary}`}>
              <Sparkles className={`w-3 h-3 ${theme.accentText}`} />
              已自动拆解 {drafts.length} 条任务
            </span>
            <span className={theme.textMuted}>点击旗帜切优先级</span>
          </div>

          {drafts.length === 0 ? (
            <div className={`py-6 text-center text-xs ${theme.textMuted}`}>
              粘贴多行任务后，这里会实时预览拆解与归类结果
            </div>
          ) : (
            drafts.map((item) => {
              const pMeta = PRIORITY_META[item.priority];
              return (
                <div
                  key={item.tempId}
                  className={`flex items-start gap-2 px-2.5 py-2 rounded-xl border transition-opacity ${theme.cardBg} ${theme.cardBorder} ${
                    item.selected ? '' : 'opacity-45'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleSelect(item.tempId)}
                    className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                      item.selected
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : `${theme.cardBorder}`
                    }`}
                  >
                    {item.selected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                  </button>

                  <div className="flex-1 min-w-0">
                    <div className={`text-xs leading-snug break-words ${theme.textPrimary}`}>
                      {item.title}
                    </div>
                    <div className="flex flex-wrap items-center gap-1 mt-1">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className={`inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.2 rounded-full ${theme.tagBg} ${theme.tagText}`}
                        >
                          #{tag}
                          <button
                            type="button"
                            onClick={() => removeTag(item.tempId, tag)}
                            className="opacity-60 hover:opacity-100 cursor-pointer"
                            title="移除标签"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => cyclePriority(item.tempId)}
                    title={`优先级：${pMeta.label}（点击切换）`}
                    className={`shrink-0 px-1.5 py-0.5 rounded-md border text-[10px] font-mono flex items-center gap-0.5 cursor-pointer ${pMeta.badge}`}
                  >
                    <Flag className="w-2.5 h-2.5" />
                    {pMeta.short}
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* 底部操作栏 */}
        <div
          className={`flex items-center justify-end gap-2 px-3 py-2.5 border-t ${theme.shellBorder}`}
        >
          <button
            type="button"
            onClick={onClose}
            className={`px-3 py-1.5 rounded-xl text-xs cursor-pointer ${theme.cardBg} ${theme.textSecondary}`}
          >
            取消
          </button>
          <button
            type="button"
            disabled={selectedCount === 0}
            onClick={handleConfirm}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-medium text-white transition-opacity cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${theme.accentBg}`}
          >
            一键加入今日清单 ({selectedCount})
          </button>
        </div>
      </div>
    </div>
  );
}
