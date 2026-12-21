import type { TaskItem, TaskPriority } from '../types/note';

export interface ParsedTaskInput {
  title: string;
  priority: TaskPriority;
  tags: string[];
}

/**
 * 解析快捷任务输入：
 * - `#标签` 自动提取为标签
 * - `!0` / `!紧急` -> urgent
 * - `!1` / `!高` -> high
 * - `!2` / `!中` -> normal
 * - `!3` / `!低` -> low
 */
export function parseQuickTaskInput(
  raw: string,
  fallbackPriority: TaskPriority = 'normal'
): ParsedTaskInput {
  let text = raw.trim();
  let priority: TaskPriority = fallbackPriority;

  const priorityPatterns: Array<{ regex: RegExp; value: TaskPriority }> = [
    { regex: /(?:^|\s)!(?:0|p0|紧急|urgent)(?=\s|$)/gi, value: 'urgent' },
    { regex: /(?:^|\s)!(?:1|p1|高|high)(?=\s|$)/gi, value: 'high' },
    { regex: /(?:^|\s)!(?:2|p2|中|normal)(?=\s|$)/gi, value: 'normal' },
    { regex: /(?:^|\s)!(?:3|p3|低|low)(?=\s|$)/gi, value: 'low' },
  ];

  for (const item of priorityPatterns) {
    if (item.regex.test(text)) {
      priority = item.value;
      text = text.replace(item.regex, ' ');
    }
  }

  const tags: string[] = [];
  text = text.replace(/(?:^|\s)#([^\s#]{1,18})/g, (_match, tag: string) => {
    const clean = tag.trim();
    if (clean && !tags.includes(clean)) {
      tags.push(clean);
    }
    return ' ';
  });

  return {
    title: text.replace(/\s+/g, ' ').trim(),
    priority,
    tags,
  };
}

/**
 * 生成开发日报风格的 Markdown 清单
 */
export function buildDailyMarkdown(dateStr: string, tasks: TaskItem[]): string {
  const done = tasks.filter((t) => t.completed);
  const todo = tasks.filter((t) => !t.completed);

  const lines: string[] = [`## ${dateStr} 每日任务清单`, ''];

  if (done.length > 0) {
    lines.push('### ✅ 已完成');
    for (const t of done) {
      const tagStr = t.tags.length > 0 ? ` ${t.tags.map((g) => `#${g}`).join(' ')}` : '';
      lines.push(`- [x] ${t.title}${tagStr}`);
      if (t.note.trim()) {
        lines.push(`  - ${t.note.trim().replace(/\n+/g, '\n  - ')}`);
      }
    }
    lines.push('');
  }

  if (todo.length > 0) {
    lines.push('### 🚧 进行中 / 待办');
    for (const t of todo) {
      const tagStr = t.tags.length > 0 ? ` ${t.tags.map((g) => `#${g}`).join(' ')}` : '';
      const pPrefix = t.priority === 'urgent' ? '[P0] ' : t.priority === 'high' ? '[P1] ' : '';
      lines.push(`- [ ] ${pPrefix}${t.title}${tagStr}`);
      if (t.note.trim()) {
        lines.push(`  - ${t.note.trim().replace(/\n+/g, '\n  - ')}`);
      }
    }
    lines.push('');
  }

  if (done.length === 0 && todo.length === 0) {
    lines.push('_当日暂无任务记录_');
  }

  return lines.join('\n').trim();
}
