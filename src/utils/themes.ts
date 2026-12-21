import type { TaskPriority, ThemeId } from '../types/note';

export interface ThemePalette {
  id: ThemeId;
  name: string;
  swatch: string;
  isDark: boolean;
  shellBg: string;
  shellBorder: string;
  headerBg: string;
  cardBg: string;
  cardHoverBg: string;
  cardBorder: string;
  inputBg: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentBg: string;
  accentText: string;
  accentSoftBg: string;
  tagBg: string;
  tagText: string;
  progressTrack: string;
  progressFill: string;
  popoverBg: string;
}

export const THEMES: Record<ThemeId, ThemePalette> = {
  pure: {
    id: 'pure',
    name: '极简纯白',
    swatch: '#ffffff',
    isDark: false,
    shellBg: 'bg-white/97',
    shellBorder: 'border-slate-200/90',
    headerBg: 'bg-slate-50/85',
    cardBg: 'bg-slate-50/75',
    cardHoverBg: 'hover:bg-slate-100/80',
    cardBorder: 'border-slate-200/80',
    inputBg: 'bg-white',
    textPrimary: 'text-slate-800',
    textSecondary: 'text-slate-600',
    textMuted: 'text-slate-400',
    accentBg: 'bg-blue-600 hover:bg-blue-500',
    accentText: 'text-blue-600',
    accentSoftBg: 'bg-blue-500/10',
    tagBg: 'bg-slate-200/70',
    tagText: 'text-slate-700',
    progressTrack: 'bg-slate-200/80',
    progressFill: 'bg-gradient-to-r from-blue-500 to-sky-400',
    popoverBg: 'bg-white/98 border-slate-200',
  },
  midnight: {
    id: 'midnight',
    name: '深空极客',
    swatch: '#1e2433',
    isDark: true,
    shellBg: 'bg-[#141824]/95',
    shellBorder: 'border-white/10',
    headerBg: 'bg-white/[0.03]',
    cardBg: 'bg-white/[0.045]',
    cardHoverBg: 'hover:bg-white/[0.08]',
    cardBorder: 'border-white/[0.07]',
    inputBg: 'bg-white/[0.06]',
    textPrimary: 'text-slate-100',
    textSecondary: 'text-slate-300',
    textMuted: 'text-slate-400',
    accentBg: 'bg-indigo-500 hover:bg-indigo-400',
    accentText: 'text-indigo-300',
    accentSoftBg: 'bg-indigo-500/20',
    tagBg: 'bg-indigo-500/15',
    tagText: 'text-indigo-200',
    progressTrack: 'bg-white/10',
    progressFill: 'bg-gradient-to-r from-indigo-400 to-sky-400',
    popoverBg: 'bg-[#1b2030]/98 border-white/12',
  },
  paper: {
    id: 'paper',
    name: '暖纸便签',
    swatch: '#fef7e5',
    isDark: false,
    shellBg: 'bg-[#fffaf0]/96',
    shellBorder: 'border-amber-900/12',
    headerBg: 'bg-amber-900/[0.04]',
    cardBg: 'bg-white/80',
    cardHoverBg: 'hover:bg-white',
    cardBorder: 'border-amber-900/10',
    inputBg: 'bg-white/90',
    textPrimary: 'text-stone-800',
    textSecondary: 'text-stone-600',
    textMuted: 'text-stone-400',
    accentBg: 'bg-amber-500 hover:bg-amber-600',
    accentText: 'text-amber-700',
    accentSoftBg: 'bg-amber-500/15',
    tagBg: 'bg-amber-500/12',
    tagText: 'text-amber-800',
    progressTrack: 'bg-amber-900/10',
    progressFill: 'bg-gradient-to-r from-amber-400 to-orange-400',
    popoverBg: 'bg-[#fffdf7]/98 border-amber-900/15',
  },
  mint: {
    id: 'mint',
    name: '薄荷清爽',
    swatch: '#e8f7f1',
    isDark: false,
    shellBg: 'bg-[#f0faf6]/96',
    shellBorder: 'border-emerald-900/12',
    headerBg: 'bg-emerald-900/[0.04]',
    cardBg: 'bg-white/80',
    cardHoverBg: 'hover:bg-white',
    cardBorder: 'border-emerald-900/10',
    inputBg: 'bg-white/90',
    textPrimary: 'text-slate-800',
    textSecondary: 'text-slate-600',
    textMuted: 'text-slate-400',
    accentBg: 'bg-emerald-500 hover:bg-emerald-600',
    accentText: 'text-emerald-700',
    accentSoftBg: 'bg-emerald-500/15',
    tagBg: 'bg-emerald-500/12',
    tagText: 'text-emerald-800',
    progressTrack: 'bg-emerald-900/10',
    progressFill: 'bg-gradient-to-r from-emerald-400 to-teal-400',
    popoverBg: 'bg-[#f8fdfb]/98 border-emerald-900/15',
  },
  lavender: {
    id: 'lavender',
    name: '雾紫轻语',
    swatch: '#f2effb',
    isDark: false,
    shellBg: 'bg-[#f6f3fc]/96',
    shellBorder: 'border-violet-900/12',
    headerBg: 'bg-violet-900/[0.04]',
    cardBg: 'bg-white/80',
    cardHoverBg: 'hover:bg-white',
    cardBorder: 'border-violet-900/10',
    inputBg: 'bg-white/90',
    textPrimary: 'text-slate-800',
    textSecondary: 'text-slate-600',
    textMuted: 'text-slate-400',
    accentBg: 'bg-violet-500 hover:bg-violet-600',
    accentText: 'text-violet-700',
    accentSoftBg: 'bg-violet-500/15',
    tagBg: 'bg-violet-500/12',
    tagText: 'text-violet-800',
    progressTrack: 'bg-violet-900/10',
    progressFill: 'bg-gradient-to-r from-violet-400 to-fuchsia-400',
    popoverBg: 'bg-[#fbfaff]/98 border-violet-900/15',
  },
};

export const PRIORITY_META: Record<
  TaskPriority,
  { label: string; short: string; bar: string; badge: string }
> = {
  urgent: {
    label: '紧急',
    short: 'P0',
    bar: 'bg-rose-500',
    badge: 'bg-rose-500/15 text-rose-500 border-rose-500/25',
  },
  high: {
    label: '高',
    short: 'P1',
    bar: 'bg-amber-500',
    badge: 'bg-amber-500/15 text-amber-500 border-amber-500/25',
  },
  normal: {
    label: '普通',
    short: 'P2',
    bar: 'bg-sky-400/70',
    badge: 'bg-sky-500/12 text-sky-500 border-sky-500/20',
  },
  low: {
    label: '低',
    short: 'P3',
    bar: 'bg-slate-400/50',
    badge: 'bg-slate-500/12 text-slate-400 border-slate-500/20',
  },
};

export const PRIORITY_ORDER: TaskPriority[] = ['urgent', 'high', 'normal', 'low'];
