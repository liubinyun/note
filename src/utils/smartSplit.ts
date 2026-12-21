import type { TaskPriority } from '../types/note';
import { parseQuickTaskInput } from './parser';

export interface SmartDraftTask {
  tempId: string;
  title: string;
  priority: TaskPriority;
  tags: string[];
  selected: boolean;
}

interface CategoryRule {
  category: string;
  keywords: RegExp;
}

/**
 * 收敛为高内聚的研发大类（每条任务只归属 1 个主分类，避免分组过散）
 * 优先级按从上到下顺序匹配
 */
const CATEGORY_RULES: CategoryRule[] = [
  {
    category: '排查测试',
    keywords: /边界|异常|测试|校验|兼容|崩溃|crash|\bbug\b|修复|\bfix\b|排查|兜底|回归/i,
  },
  {
    category: '工程搭建',
    keywords:
      /搭建|流程|马甲包|打包|构建|\bci\b|jenkins|签名|迁移|部署|环境|google|谷歌|comfyui|coufui|鸿蒙|harmony|发版|提审/i,
  },
  {
    category: '功能开发',
    keywords:
      /水印|相机|批量|埋点|上报|云控|开关|定位|gps|刷新|封装|模块|组件|重构|架构|界面|\bui\b|切图|弹窗|交互|调研|支持.*多少|需求|接口/i,
  },
];

const URGENT_REGEX = /紧急|线上|阻塞|马上|立刻|\bp0\b|crash|崩溃|热修|hotfix/i;
const HIGH_REGEX = /流程|搭建|架构|云控|迁移|核心|重要|\bp1\b|发布|上线|提审/i;

/**
 * 清理行首无意义列表符号、序号、复选框标记
 */
function stripListPrefix(line: string): string {
  return line
    .replace(/^\s*[-*•·▪▫◦➤➢✅☑️☐\[\]xX\s]+(?=\S)/, '')
    .replace(/^\s*(?:\d{1,2}[.、)）]\s*|[（(]\d{1,2}[)）]\s*)/, '')
    .replace(/^\s*[一二三四五六七八九十]+[、.．]\s*/, '')
    .trim();
}

/**
 * 推断单条任务的主分类与优先级（每条只保留 1 个主分类，除非用户显式手写了多个 #标签）
 */
function inferCategoryAndPriority(
  cleanText: string,
  explicitTags: string[],
  explicitPriority: TaskPriority,
  hasExplicitPriority: boolean
): { tags: string[]; priority: TaskPriority } {
  let tags = [...explicitTags];

  if (tags.length === 0) {
    const matched = CATEGORY_RULES.find((rule) => rule.keywords.test(cleanText));
    tags = [matched ? matched.category : '日常待办'];
  }

  let priority: TaskPriority = explicitPriority;
  if (!hasExplicitPriority) {
    if (URGENT_REGEX.test(cleanText)) {
      priority = 'urgent';
    } else if (HIGH_REGEX.test(cleanText)) {
      priority = 'high';
    } else {
      priority = 'normal';
    }
  }

  return { tags, priority };
}

/**
 * 将一段散乱文本自动拆解为多条结构化任务并收敛归类
 */
export function smartSplitTasks(rawText: string): SmartDraftTask[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  let rawLines = normalized
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 1 && /[;；]/.test(rawLines[0])) {
    rawLines = rawLines[0]
      .split(/[;；]/)
      .map((l) => l.trim())
      .filter(Boolean);
  }

  const results: SmartDraftTask[] = [];

  for (let i = 0; i < rawLines.length; i++) {
    const stripped = stripListPrefix(rawLines[i]);
    if (!stripped) continue;

    const hasExplicitPriority =
      /(?:^|\s)!(?:0|1|2|3|p0|p1|p2|p3|紧急|urgent|高|high|中|normal|低|low)(?=\s|$)/i.test(
        stripped
      );
    const parsed = parseQuickTaskInput(stripped, 'normal');
    if (!parsed.title) continue;

    const { tags, priority } = inferCategoryAndPriority(
      parsed.title,
      parsed.tags,
      parsed.priority,
      hasExplicitPriority
    );

    results.push({
      tempId: `${Date.now()}-${i}-${Math.random().toString(36).slice(2, 7)}`,
      title: parsed.title,
      priority,
      tags,
      selected: true,
    });
  }

  return results;
}
