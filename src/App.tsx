import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flag, Layers, Plus, Search, Sparkles, Wand2, X } from 'lucide-react';
import { DateNavigator } from './components/DateNavigator';
import { SettingsPopover } from './components/SettingsPopover';
import { SmartImportModal } from './components/SmartImportModal';
import { TaskCard } from './components/TaskCard';
import { TitleBar } from './components/TitleBar';
import { TranslateDrawer } from './components/TranslateDrawer';
import type { AppSettings, NoteStoreData, TaskItem, TaskPriority } from './types/note';
import { getTodayString, shiftDateKey } from './utils/date';
import { buildDailyMarkdown, parseQuickTaskInput } from './utils/parser';
import type { SmartDraftTask } from './utils/smartSplit';
import { PRIORITY_META, PRIORITY_ORDER, THEMES } from './utils/themes';

type FilterStatus = 'all' | 'todo' | 'done';

const LOCAL_STORAGE_KEY = 'devnote-browser-fallback-v1';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'pure',
  opacity: 0.98,
  alwaysOnTop: true,
  autoRollover: true,
  launchAtLogin: false,
  shortcut: 'Alt+N',
};

function createStarterTasks(today: string): TaskItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: crypto.randomUUID(),
      title: '梳理今日核心开发任务，拆出最小可交付项',
      note: '支持双击修改标题、点击右侧按钮添加备注或切换优先级',
      completed: false,
      createdAt: now,
      date: today,
      priority: 'high',
      tags: ['plan'],
      order: 1,
    },
    {
      id: crypto.randomUUID(),
      title: '试试底部快捷输入：支持 #标签 与 !高 / !紧急',
      note: '例如输入：修复登录态刷新异常 #bug !紧急',
      completed: false,
      createdAt: now,
      date: today,
      priority: 'normal',
      tags: ['tips'],
      order: 2,
    },
  ];
}

function rolloverTasks(tasks: TaskItem[], today: string): { tasks: TaskItem[]; changed: boolean } {
  let changed = false;
  const maxOrderToday = tasks
    .filter((t) => t.date === today)
    .reduce((max, t) => Math.max(max, t.order), 0);
  let nextOrder = maxOrderToday + 1;

  const updated = tasks.map((task) => {
    if (!task.completed && task.date < today) {
      changed = true;
      return {
        ...task,
        rolledFrom: task.rolledFrom ?? task.date,
        date: today,
        order: nextOrder++,
      };
    }
    return task;
  });

  return { tasks: updated, changed };
}

export function App() {
  const [ready, setReady] = useState(false);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [selectedDate, setSelectedDate] = useState<string>(getTodayString);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [groupByCategory, setGroupByCategory] = useState(true);
  const [smartImportOpen, setSmartImportOpen] = useState(false);
  const [smartImportInitial, setSmartImportInitial] = useState('');
  const [translateOpen, setTranslateOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  const [inputText, setInputText] = useState('');
  const [inputPriority, setInputPriority] = useState<TaskPriority>('normal');
  const inputRef = useRef<HTMLInputElement>(null);

  const theme = THEMES[settings.theme] ?? THEMES.pure;

  const persistStore = useCallback((nextTasks: TaskItem[], nextSettings: AppSettings) => {
    const payload: NoteStoreData = {
      version: 1,
      tasks: nextTasks,
      settings: nextSettings,
      lastRolloverDate: getTodayString(),
    };
    if (window.devNoteAPI) {
      void window.devNoteAPI.saveData(payload);
    } else {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
    }
  }, []);

  // 初始化加载数据
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      const today = getTodayString();
      let loaded: NoteStoreData | null = null;

      if (window.devNoteAPI) {
        loaded = await window.devNoteAPI.loadData();
      } else {
        const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
        if (raw) {
          try {
            loaded = JSON.parse(raw) as NoteStoreData;
          } catch {
            loaded = null;
          }
        }
      }

      if (!mounted) return;

      const mergedSettings: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...(loaded?.settings ?? {}),
      };

      let initialTasks = loaded?.tasks ?? [];
      if (initialTasks.length === 0 && !loaded?.lastRolloverDate) {
        initialTasks = createStarterTasks(today);
      }

      let shouldSave = initialTasks.length > 0 && !loaded?.lastRolloverDate;
      if (mergedSettings.autoRollover) {
        const rolled = rolloverTasks(initialTasks, today);
        initialTasks = rolled.tasks;
        if (rolled.changed) shouldSave = true;
      }

      setSettings(mergedSettings);
      setTasks(initialTasks);
      setReady(true);

      if (shouldSave) {
        persistStore(initialTasks, mergedSettings);
      }
    };

    void init();

    const unsubscribe = window.devNoteAPI?.onSettingsSync((patch) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    });

    return () => {
      mounted = false;
      unsubscribe?.();
    };
  }, [persistStore]);

  // 更新数据并落盘
  const commitTasks = useCallback(
    (updater: (prev: TaskItem[]) => TaskItem[]) => {
      setTasks((prev) => {
        const next = updater(prev);
        persistStore(next, settings);
        return next;
      });
    },
    [persistStore, settings]
  );

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.alwaysOnTop !== undefined) {
          void window.devNoteAPI?.setAlwaysOnTop(patch.alwaysOnTop);
        }
        if (patch.opacity !== undefined) {
          void window.devNoteAPI?.setOpacity(patch.opacity);
        }
        if (patch.launchAtLogin !== undefined) {
          void window.devNoteAPI?.setLaunchAtLogin(patch.launchAtLogin);
        }
        persistStore(tasks, next);
        return next;
      });
    },
    [persistStore, tasks]
  );

  // 当前日期的任务列表
  const dayTasks = useMemo(() => {
    return tasks
      .filter((t) => t.date === selectedDate)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return a.order - b.order;
      });
  }, [tasks, selectedDate]);

  // 历史未完成任务数量（手动顺延用）
  const pendingRolloverCount = useMemo(() => {
    const today = getTodayString();
    return tasks.filter((t) => !t.completed && t.date < today).length;
  }, [tasks]);

  // 当日标签汇总
  const dayTags = useMemo(() => {
    const set = new Set<string>();
    for (const t of dayTasks) {
      for (const tag of t.tags) set.add(tag);
    }
    return Array.from(set);
  }, [dayTasks]);

  // 筛选后的展示列表
  const visibleTasks = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    return dayTasks.filter((t) => {
      if (filterStatus === 'todo' && t.completed) return false;
      if (filterStatus === 'done' && !t.completed) return false;
      if (activeTag && !t.tags.includes(activeTag)) return false;
      if (keyword) {
        const haystack = `${t.title} ${t.note} ${t.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }
      return true;
    });
  }, [dayTasks, filterStatus, activeTag, searchText]);

  const doneCount = useMemo(() => dayTasks.filter((t) => t.completed).length, [dayTasks]);

  // 按主分类（第一个标签）分组，方便逐类打勾
  const groupedTasks = useMemo(() => {
    const groups = new Map<string, TaskItem[]>();
    for (const task of visibleTasks) {
      const category = task.tags[0] ?? '未分类';
      const list = groups.get(category) ?? [];
      list.push(task);
      groups.set(category, list);
    }
    return Array.from(groups.entries());
  }, [visibleTasks]);

  const handleSmartImportConfirm = (drafts: SmartDraftTask[]) => {
    const now = new Date().toISOString();
    let nextOrder = dayTasks.reduce((max, t) => Math.max(max, t.order), 0) + 1;
    const newItems: TaskItem[] = drafts.map((d) => ({
      id: crypto.randomUUID(),
      title: d.title,
      note: '',
      completed: false,
      createdAt: now,
      date: selectedDate,
      priority: d.priority,
      tags: d.tags,
      order: nextOrder++,
    }));
    commitTasks((prev) => [...prev, ...newItems]);
    setSmartImportOpen(false);
    setSmartImportInitial('');
    setInputText('');
  };

  const handleAddTask = () => {
    const parsed = parseQuickTaskInput(inputText, inputPriority);
    if (!parsed.title) return;

    const maxOrder = dayTasks.reduce((max, t) => Math.max(max, t.order), 0);
    const newTask: TaskItem = {
      id: crypto.randomUUID(),
      title: parsed.title,
      note: '',
      completed: false,
      createdAt: new Date().toISOString(),
      date: selectedDate,
      priority: parsed.priority,
      tags: parsed.tags,
      order: maxOrder + 1,
    };

    commitTasks((prev) => [...prev, newTask]);
    setInputText('');
    setInputPriority('normal');
    inputRef.current?.focus();
  };

  const handleToggleComplete = (id: string) => {
    commitTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      )
    );
  };

  const handleUpdateTask = (id: string, patch: Partial<TaskItem>) => {
    commitTasks((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleDeleteTask = (id: string) => {
    commitTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleMoveTask = (id: string, direction: 'up' | 'down') => {
    const idx = visibleTasks.findIndex((t) => t.id === id);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= visibleTasks.length) return;

    const current = visibleTasks[idx];
    const target = visibleTasks[swapIdx];
    if (current.completed !== target.completed) return;

    commitTasks((prev) =>
      prev.map((t) => {
        if (t.id === current.id) return { ...t, order: target.order };
        if (t.id === target.id) return { ...t, order: current.order };
        return t;
      })
    );
  };

  const handleManualRollover = () => {
    const today = getTodayString();
    commitTasks((prev) => rolloverTasks(prev, today).tasks);
  };

  const handleCopyReport = async () => {
    const markdown = buildDailyMarkdown(selectedDate, dayTasks);
    try {
      await navigator.clipboard.writeText(markdown);
      setCopiedReport(true);
      setTimeout(() => setCopiedReport(false), 1800);
    } catch (err) {
      console.error('复制日报失败:', err);
    }
  };

  const cycleInputPriority = () => {
    const idx = PRIORITY_ORDER.indexOf(inputPriority);
    setInputPriority(PRIORITY_ORDER[(idx + 1) % PRIORITY_ORDER.length]);
  };

  if (!ready) {
    return null;
  }

  return (
    <div
      className="h-full w-full p-1.5"
      onClick={() => {
        if (settingsOpen) setSettingsOpen(false);
      }}
    >
      <div
        className={`relative h-full w-full rounded-2xl border shadow-2xl backdrop-blur-2xl flex flex-col overflow-hidden transition-colors duration-200 ${theme.shellBg} ${theme.shellBorder}`}
      >
        {/* 顶部自定义标题栏 */}
        <TitleBar
          theme={theme}
          alwaysOnTop={settings.alwaysOnTop}
          copiedReport={copiedReport}
          translateOpen={translateOpen}
          settingsOpen={settingsOpen}
          onTogglePin={() => updateSettings({ alwaysOnTop: !settings.alwaysOnTop })}
          onCopyReport={() => void handleCopyReport()}
          onToggleTranslate={() => setTranslateOpen((v) => !v)}
          onToggleSettings={() => setSettingsOpen((v) => !v)}
          onMinimize={() => void window.devNoteAPI?.collapseToBall()}
          onHideToTray={() => void window.devNoteAPI?.collapseToBall()}
        />

        {/* 设置浮层 */}
        {settingsOpen && (
          <div onClick={(e) => e.stopPropagation()}>
            <SettingsPopover
              theme={theme}
              settings={settings}
              onUpdateSettings={updateSettings}
              onPickYoudaoPath={async () => {
                const chosen = await window.devNoteAPI?.pickYoudaoPath();
                if (chosen) {
                  updateSettings({ youdaoPath: chosen });
                }
              }}
              onOpenDataDir={() => void window.devNoteAPI?.openDataDir()}
              onQuitApp={() => void window.devNoteAPI?.quitApp()}
            />
          </div>
        )}

        {/* 快捷翻译抽屉（内置中英快译 + 一键唤起网易有道翻译） */}
        {translateOpen && (
          <TranslateDrawer
            theme={theme}
            onClose={() => setTranslateOpen(false)}
            onAddAsTask={(text) => {
              const maxOrder = dayTasks.reduce((max, t) => Math.max(max, t.order), 0);
              commitTasks((prev) => [
                ...prev,
                {
                  id: crypto.randomUUID(),
                  title: text,
                  note: '',
                  completed: false,
                  createdAt: new Date().toISOString(),
                  date: selectedDate,
                  priority: 'normal',
                  tags: ['日常待办'],
                  order: maxOrder + 1,
                },
              ]);
            }}
          />
        )}

        {/* 日期切换与进度条 */}
        <DateNavigator
          theme={theme}
          selectedDate={selectedDate}
          totalCount={dayTasks.length}
          doneCount={doneCount}
          pendingRolloverCount={pendingRolloverCount}
          onPrevDay={() => {
            setSelectedDate((d) => shiftDateKey(d, -1));
            setActiveTag(null);
          }}
          onNextDay={() => {
            setSelectedDate((d) => shiftDateKey(d, 1));
            setActiveTag(null);
          }}
          onGoToday={() => {
            setSelectedDate(getTodayString());
            setActiveTag(null);
          }}
          onManualRollover={handleManualRollover}
        />

        {/* 筛选条 + 分组 + 搜索 */}
        <div className="px-3.5 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'todo', label: '待办' },
                { id: 'done', label: '已完成' },
              ] as const
            ).map((tab) => {
              const active = filterStatus === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterStatus(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? `${theme.accentSoftBg} ${theme.accentText}`
                      : `${theme.textMuted} hover:bg-black/5`
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setGroupByCategory((v) => !v)}
              title={groupByCategory ? '当前：按分类分组（点击切换平铺）' : '按分类分组展示'}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                groupByCategory
                  ? `${theme.accentSoftBg} ${theme.accentText}`
                  : `${theme.textMuted} hover:bg-black/5`
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSearchOpen((v) => !v);
                if (searchOpen) setSearchText('');
              }}
              title="搜索任务"
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                searchOpen || searchText
                  ? `${theme.accentSoftBg} ${theme.accentText}`
                  : `${theme.textMuted} hover:bg-black/5`
              }`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 展开搜索框 */}
        {searchOpen && (
          <div className="px-3.5 pb-2">
            <div
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border ${theme.inputBg} ${theme.cardBorder}`}
            >
              <Search className={`w-3.5 h-3.5 ${theme.textMuted}`} />
              <input
                type="text"
                autoFocus
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="筛选标题、备注或标签..."
                className={`flex-1 bg-transparent text-xs outline-none ${theme.textPrimary} placeholder:opacity-50`}
              />
              {searchText && (
                <button
                  type="button"
                  onClick={() => setSearchText('')}
                  className={`cursor-pointer ${theme.textMuted}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* 标签快捷筛选（仅在多于 1 个分类时展示，节省垂直空间） */}
        {dayTags.length > 1 && (
          <div className="px-3 pb-1.5 flex items-center gap-1 flex-wrap">
            {activeTag && (
              <button
                type="button"
                onClick={() => setActiveTag(null)}
                className={`text-[10px] px-2 py-0.5 rounded-full border cursor-pointer ${theme.cardBorder} ${theme.textMuted}`}
              >
                全部
              </button>
            )}
            {dayTags.map((tag) => {
              const selected = activeTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTag(selected ? null : tag)}
                  className={`text-[10px] px-2 py-0.5 rounded-full transition-colors cursor-pointer ${
                    selected
                      ? `${theme.accentBg} text-white`
                      : `${theme.tagBg} ${theme.tagText}`
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}

        {/* 任务列表主体 */}
        <main className="flex-1 overflow-y-auto px-3 py-0.5 space-y-1.5 custom-scroll">
          {visibleTasks.length === 0 ? (
            <div className="h-full min-h-40 flex flex-col items-center justify-center text-center px-6 opacity-75">
              <Sparkles className={`w-7 h-7 mb-2 ${theme.accentText}`} />
              <p className={`text-xs font-medium ${theme.textSecondary}`}>
                {dayTasks.length === 0 ? '今天还没有任务，记下第一条吧' : '当前筛选下没有匹配任务'}
              </p>
              <p className={`text-[11px] mt-1 ${theme.textMuted}`}>
                在下方直接粘贴多行任务，自动拆解归类
              </p>
            </div>
          ) : groupByCategory ? (
            groupedTasks.map(([category, items]) => {
              const groupDone = items.filter((i) => i.completed).length;
              return (
                <div key={category} className="space-y-1 pb-1">
                  <div className="flex items-center justify-between px-1 pt-0.5">
                    <span className={`text-[11px] font-semibold ${theme.accentText}`}>
                      {category}
                    </span>
                    <span className={`text-[10px] font-mono ${theme.textMuted}`}>
                      {groupDone}/{items.length}
                    </span>
                  </div>
                  {items.map((task) => {
                    const idx = visibleTasks.findIndex((t) => t.id === task.id);
                    const prev = visibleTasks[idx - 1];
                    const next = visibleTasks[idx + 1];
                    return (
                      <TaskCard
                        key={task.id}
                        task={task}
                        theme={theme}
                        hiddenCategoryTag={category}
                        canMoveUp={Boolean(prev && prev.completed === task.completed)}
                        canMoveDown={Boolean(next && next.completed === task.completed)}
                        onToggleComplete={handleToggleComplete}
                        onUpdateTask={handleUpdateTask}
                        onDeleteTask={handleDeleteTask}
                        onMoveTask={handleMoveTask}
                        onSelectTag={(tag) => setActiveTag((cur) => (cur === tag ? null : tag))}
                      />
                    );
                  })}
                </div>
              );
            })
          ) : (
            visibleTasks.map((task, idx) => {
              const prev = visibleTasks[idx - 1];
              const next = visibleTasks[idx + 1];
              return (
                <TaskCard
                  key={task.id}
                  task={task}
                  theme={theme}
                  canMoveUp={Boolean(prev && prev.completed === task.completed)}
                  canMoveDown={Boolean(next && next.completed === task.completed)}
                  onToggleComplete={handleToggleComplete}
                  onUpdateTask={handleUpdateTask}
                  onDeleteTask={handleDeleteTask}
                  onMoveTask={handleMoveTask}
                  onSelectTag={(tag) => setActiveTag((cur) => (cur === tag ? null : tag))}
                />
              );
            })
          )}
        </main>

        {/* 智能拆解弹窗 */}
        {smartImportOpen && (
          <SmartImportModal
            theme={theme}
            initialText={smartImportInitial}
            onClose={() => {
              setSmartImportOpen(false);
              setSmartImportInitial('');
            }}
            onConfirm={handleSmartImportConfirm}
          />
        )}

        {/* 底部极速任务输入区 */}
        <footer className={`px-3.5 pt-2 pb-3 border-t ${theme.shellBorder} ${theme.headerBg}`}>
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 transition-colors focus-within:border-blue-500/70 ${theme.inputBg} ${theme.cardBorder}`}
          >
            <button
              type="button"
              onClick={() => {
                setSmartImportInitial(inputText);
                setSmartImportOpen(true);
              }}
              title="智能拆解多条散乱任务"
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${theme.accentSoftBg} ${theme.accentText}`}
            >
              <Wand2 className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={cycleInputPriority}
              title={`新任务优先级：${PRIORITY_META[inputPriority].label}（点击切换）`}
              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                inputPriority === 'normal'
                  ? `${theme.textMuted} hover:bg-black/5`
                  : PRIORITY_META[inputPriority].badge
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onPaste={(e) => {
                const pasted = e.clipboardData.getData('text');
                if (pasted && (pasted.includes('\n') || pasted.includes('\r'))) {
                  e.preventDefault();
                  setSmartImportInitial(pasted);
                  setSmartImportOpen(true);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  handleAddTask();
                }
              }}
              placeholder="输入任务或直接粘贴多行自动拆解..."
              className={`flex-1 bg-transparent text-[13px] outline-none ${theme.textPrimary} placeholder:opacity-45`}
            />

            <button
              type="button"
              onClick={handleAddTask}
              disabled={!inputText.trim()}
              title="添加任务 (Enter)"
              className={`w-7 h-7 rounded-lg flex items-center justify-center text-white transition-all shrink-0 cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${theme.accentBg}`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className={`mt-1.5 flex items-center justify-between text-[10px] px-1 ${theme.textMuted}`}>
            <span>直接 Ctrl+V 多行文本可自动拆解归类</span>
            <span className="font-mono">Alt+N</span>
          </div>
        </footer>
      </div>
    </div>
  );
}
export default App;
