import type { TaskPriority } from '../types/note';
import { parseQuickTaskInput } from './parser';

export interface SmartDraftTask {
  tempId: string;
  title: string;
  priority: TaskPriority;
  tags: string[];
  selected: boolean;
}

interface TagRule {
  tag: string;
  keywords: RegExp;
}

const TAG_RULES: TagRule[] = [
  { tag: '鸿蒙', keywords: /鸿蒙|harmony|arkts|ohos|hap|元服务/i },
  { tag: '水印相机', keywords: /水印相机|水印|相机/i },
  { tag: 'AI工具', keywords: /comfyui|coufui|comfy|ai|llm|模型|agent|prompt|工作流|sd|生图/i },
  { tag: '埋点', keywords: /埋点|上报|统计|事件|漏斗|volcano|打点/i },
  { tag: '云控', keywords: /云控|开关|下发|动态配置|ab实验|远程配置/i },
  { tag: '定位', keywords: /定位|gps|经纬度|高德|百度地图|地理|位置刷新/i },
  { tag: '架构封装', keywords: /封装|模块|组件|重构|解耦|架构|sdk|基类|抽象/i },
  { tag: '排查测试', keywords: /边界|异常|测试|校验|兼容|崩溃|crash|bug|修复|fix|排查|兜底/i },
  { tag: '工程搭建', keywords: /搭建|流程|马甲包|打包|构建|ci|jenkins|签名|迁移|部署|环境|google|谷歌|配置/i },
  { tag: '功能调研', keywords: /支持.*多少|调研|评估|方案|批量处理|性能|上限|对比|选型/i },
  { tag: 'UI交互', keywords: /界面|ui|figma|切图|弹窗|样式|动画|布局|交互|主题/i },
];

const URGENT_REGEX = /紧急|线上|阻塞|马上|立刻|p0|crash|崩溃|热修|hotfix/i;
const HIGH_REGEX = /流程|搭建|架构|云控|迁移|核心|重要|p1|发布|上线|提审/i;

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
 * 推断单条任务的分类标签与优先级
 */
function inferTagsAndPriority(
  cleanText: string,
  explicitTags: string[],
  explicitPriority: TaskPriority,
  hasExplicitPriority: boolean
): { tags: string[]; priority: TaskPriority } {
  const tags = [...explicitTags];

  for (const rule of TAG_RULES) {
    if (rule.keywords.test(cleanText) && !tags.includes(rule.tag)) {
      tags.push(rule.tag);
    }
  }

  // 如果未命中任何规则，归入「待办」
  if (tags.length === 0) {
    tags.push('待办');
  }

  // 最多保留 3 个最具代表性的标签，保持卡片整洁
  const trimmedTags = tags.slice(0, 3);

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

  return { tags: trimmedTags, priority };
}

/**
 * 将一段散乱文本自动拆解为多条结构化任务并智能归类
 */
export function smartSplitTasks(rawText: string): SmartDraftTask[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 先按换行拆；如果只有一行但包含中文分号/英文分号，则按分号拆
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

    const hasExplicitPriority = /(?:^|\s)!(?:0|1|2|3|p0|p1|p2|p3|紧急|urgent|高|high|中|normal|低|low)(?=\s|$)/i.test(
      stripped
    );
    const parsed = parseQuickTaskInput(stripped, 'normal');
    if (!parsed.title) continue;

    const { tags, priority } = inferTagsAndPriority(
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
