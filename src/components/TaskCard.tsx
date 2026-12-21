import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  History,
  StickyNote,
  Trash2,
} from 'lucide-react';
import type { TaskItem, TaskPriority } from '../types/note';
import { formatShortMonthDay } from '../utils/date';
import { PRIORITY_META, PRIORITY_ORDER, type ThemePalette } from '../utils/themes';

interface TaskCardProps {
  task: TaskItem;
  theme: ThemePalette;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onToggleComplete: (id: string) => void;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => void;
  onDeleteTask: (id: string) => void;
  onMoveTask: (id: string, direction: 'up' | 'down') => void;
  onSelectTag: (tag: string) => void;
}

export function TaskCard({
  task,
  theme,
  canMoveUp,
  canMoveDown,
  onToggleComplete,
  onUpdateTask,
  onDeleteTask,
  onMoveTask,
  onSelectTag,
}: TaskCardProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(task.title);
  const [expanded, setExpanded] = useState(false);
  const [noteDraft, setNoteDraft] = useState(task.note);

  const priorityMeta = PRIORITY_META[task.priority];

  const commitTitle = () => {
    const clean = titleDraft.trim();
    if (clean && clean !== task.title) {
      onUpdateTask(task.id, { title: clean });
    } else {
      setTitleDraft(task.title);
    }
    setEditingTitle(false);
  };

  const cyclePriority = () => {
    const idx = PRIORITY_ORDER.indexOf(task.priority);
    const next: TaskPriority = PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length];
    onUpdateTask(task.id, { priority: next });
  };

  const commitNote = () => {
    if (noteDraft !== task.note) {
      onUpdateTask(task.id, { note: noteDraft });
    }
  };

  return (
    <div
      className={`group relative rounded-xl border transition-all duration-150 overflow-hidden ${theme.cardBg} ${theme.cardHoverBg} ${theme.cardBorder} ${
        task.completed ? 'opacity-65' : ''
      }`}
    >
      {/* 左侧优先级竖条 */}
      <div className={`absolute left-0 top-0 bottom-0 w-1 ${priorityMeta.bar}`} />

      <div className="pl-3 pr-2.5 py-2.5">
        <div className="flex items-start gap-2.5">
          {/* 勾选框 */}
          <button
            type="button"
            onClick={() => onToggleComplete(task.id)}
            className={`mt-0.5 w-4.5 h-4.5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
              task.completed
                ? 'bg-emerald-500 border-emerald-500 text-white scale-95'
                : `${theme.cardBorder} hover:border-indigo-400`
            }`}
          >
            {task.completed && <Check className="w-3 h-3 stroke-[3]" />}
          </button>

          {/* 主内容 */}
          <div className="flex-1 min-w-0">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(task.title);
                    setEditingTitle(false);
                  }
                }}
                className={`w-full text-[13px] px-1.5 py-0.5 rounded border outline-none ${theme.inputBg} ${theme.cardBorder} ${theme.textPrimary}`}
              />
            ) : (
              <div
                onDoubleClick={() => {
                  setTitleDraft(task.title);
                  setEditingTitle(true);
                }}
                title="双击编辑任务"
                className={`text-[13px] leading-snug break-words select-text cursor-text ${
                  task.completed ? `line-through ${theme.textMuted}` : theme.textPrimary
                }`}
              >
                {task.title}
              </div>
            )}

            {/* 元信息：优先级、标签、顺延标记、备注提示 */}
            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {task.priority !== 'normal' && (
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded border ${priorityMeta.badge}`}
                >
                  {priorityMeta.short} {priorityMeta.label}
                </span>
              )}

              {task.tags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onSelectTag(tag)}
                  className={`text-[10px] px-1.5 py-0.2 rounded-full transition-opacity hover:opacity-80 cursor-pointer ${theme.tagBg} ${theme.tagText}`}
                >
                  #{tag}
                </button>
              ))}

              {task.rolledFrom && (
                <span
                  title={`原计划日期：${task.rolledFrom}`}
                  className={`inline-flex items-center gap-0.5 text-[10px] ${theme.textMuted}`}
                >
                  <History className="w-2.5 h-2.5" />
                  顺延自 {formatShortMonthDay(task.rolledFrom)}
                </span>
              )}

              {task.note.trim() && !expanded && (
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  className={`inline-flex items-center gap-0.5 text-[10px] cursor-pointer ${theme.accentText}`}
                >
                  <StickyNote className="w-2.5 h-2.5" />
                  有备注
                </button>
              )}
            </div>
          </div>

          {/* 悬浮操作区 */}
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
            <button
              type="button"
              onClick={cyclePriority}
              title={`切换优先级（当前：${priorityMeta.label}）`}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.textMuted} hover:bg-black/10 hover:text-amber-400`}
            >
              <Flag className="w-3 h-3" />
            </button>

            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? '收起备注' : '展开 / 编辑备注'}
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.textMuted} hover:bg-black/10`}
            >
              {expanded ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>

            {canMoveUp && (
              <button
                type="button"
                onClick={() => onMoveTask(task.id, 'up')}
                title="上移"
                className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.textMuted} hover:bg-black/10`}
              >
                <ArrowUp className="w-3 h-3" />
              </button>
            )}

            {canMoveDown && (
              <button
                type="button"
                onClick={() => onMoveTask(task.id, 'down')}
                title="下移"
                className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.textMuted} hover:bg-black/10`}
              >
                <ArrowDown className="w-3 h-3" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onDeleteTask(task.id)}
              title="删除任务"
              className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors cursor-pointer ${theme.textMuted} hover:bg-rose-500/20 hover:text-rose-400`}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* 展开备注区（支持代码/链接/要点） */}
        {expanded && (
          <div className="mt-2.5 pl-7">
            <textarea
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={commitNote}
              placeholder="补充接口路径、报错日志、PR 链接或子步骤..."
              className={`w-full rounded-lg border px-2.5 py-1.5 text-xs leading-relaxed outline-none resize-y font-mono select-text ${theme.inputBg} ${theme.cardBorder} ${theme.textPrimary} placeholder:opacity-50`}
            />
          </div>
        )}
      </div>
    </div>
  );
}
