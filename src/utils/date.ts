const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function getTodayString(): string {
  return formatDateKey(new Date());
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function shiftDateKey(dateStr: string, offsetDays: number): string {
  const d = parseDateKey(dateStr);
  d.setDate(d.getDate() + offsetDays);
  return formatDateKey(d);
}

export function formatDisplayDate(dateStr: string): {
  primary: string;
  secondary: string;
  isToday: boolean;
} {
  const today = getTodayString();
  const yesterday = shiftDateKey(today, -1);
  const tomorrow = shiftDateKey(today, 1);

  const d = parseDateKey(dateStr);
  const month = d.getMonth() + 1;
  const day = d.getDate();
  const weekday = WEEKDAYS[d.getDay()];

  if (dateStr === today) {
    return { primary: '今天', secondary: `${month}月${day}日 ${weekday}`, isToday: true };
  }
  if (dateStr === yesterday) {
    return { primary: '昨天', secondary: `${month}月${day}日 ${weekday}`, isToday: false };
  }
  if (dateStr === tomorrow) {
    return { primary: '明天', secondary: `${month}月${day}日 ${weekday}`, isToday: false };
  }
  return {
    primary: `${month}月${day}日`,
    secondary: `${d.getFullYear()}年 ${weekday}`,
    isToday: false,
  };
}

export function formatShortMonthDay(dateStr: string): string {
  const [, m, d] = dateStr.split('-');
  return `${Number(m)}/${Number(d)}`;
}
