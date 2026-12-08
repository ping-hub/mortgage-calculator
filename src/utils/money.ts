/**
 * 金额与精度处理工具
 * 所有金额内部以"分"为单位的整数(JS number,安全范围内足够贷款场景使用)存储和计算,
 * 避免浮点数误差；仅在展示层转换为"元"并格式化为两位小数(元角分)。
 */

// 元 -> 分(四舍五入到整数分)
export function yuanToFen(yuan: number): number {
  return Math.round(yuan * 100);
}

// 分 -> 元(数值,供计算使用)
export function fenToYuan(fen: number): number {
  return fen / 100;
}

// 分 -> 格式化字符串,如 1234567 -> "12,345.67"
export function formatFenAsYuan(fen: number, withComma: boolean = true): string {
  const negative = fen < 0;
  const abs = Math.abs(Math.round(fen));
  const yuanPart = Math.floor(abs / 100);
  const fenPart = abs % 100;
  const yuanStr = withComma ? yuanPart.toLocaleString('zh-CN') : String(yuanPart);
  const result = `${yuanStr}.${String(fenPart).padStart(2, '0')}`;
  return negative ? `-${result}` : result;
}

// 格式化为带¥符号的金额字符串
export function formatMoney(fen: number): string {
  return `¥${formatFenAsYuan(fen)}`;
}

// 分转中文元角分描述,如 1234567分 -> "12345元67分" (供极端精细场景使用,一般用formatMoney即可)
export function fenToYuanJiaoFen(fen: number): string {
  const negative = fen < 0;
  const abs = Math.abs(Math.round(fen));
  const yuan = Math.floor(abs / 100);
  const jiao = Math.floor((abs % 100) / 10);
  const fenDigit = abs % 10;
  const result = `${yuan}元${jiao}角${fenDigit}分`;
  return negative ? `负${result}` : result;
}

// 四舍五入到整数分(用于中间计算结果规整)
export function roundFen(fen: number): number {
  return Math.round(fen);
}
