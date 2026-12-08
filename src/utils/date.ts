/**
 * 日期处理工具:处理"加N个月"及月末对齐问题
 * 规则:还款日固定为放款日的"日"数；如果目标月份没有对应日期(如31日,2月没有),
 * 则取该月最后一天。
 */

export interface SimpleDate {
  year: number;
  month: number; // 1-12
  day: number;
}

// 获取某年某月的天数
export function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

// 在给定日期基础上加n个月,自动做月末对齐
export function addMonths(date: SimpleDate, n: number): SimpleDate {
  let totalMonth = date.year * 12 + (date.month - 1) + n;
  const year = Math.floor(totalMonth / 12);
  const month = (totalMonth % 12) + 1;
  const maxDay = daysInMonth(year, month);
  const day = Math.min(date.day, maxDay);
  return { year, month, day };
}

export function formatDate(date: SimpleDate): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}-${String(date.day).padStart(2, '0')}`;
}

export function formatYearMonth(date: SimpleDate): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}`;
}

export function parseDate(s: string): SimpleDate {
  const [y, m, d] = s.split('-').map(Number);
  return { year: y, month: m, day: d };
}
