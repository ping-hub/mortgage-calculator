/**
 * 输入校验工具
 * ------------------------------------------------------------
 * 统一所有数值输入框的校验规则,返回字段名到错误文案的映射。
 * 校验在用户点击"生成/试算"类按钮时统一执行一次,而不是逐字符校验,
 * 避免用户输入过程中半成品数字(如刚输入了一个"1")被误判报错。
 */

export type ValidationErrors = Record<string, string>;

/** 必须是 > 0 的数值(金额、利率等) */
export function validatePositiveNumber(value: string, fieldLabel: string): string | undefined {
  const n = parseFloat(value);
  if (value.trim() === '' || isNaN(n)) return `请输入${fieldLabel}`;
  if (n <= 0) return `${fieldLabel}必须大于0`;
  return undefined;
}

/** 必须是 >= 0 的数值(可为0,如提前还款金额本身允许0表示"仅变更方式") */
export function validateNonNegativeNumber(value: string, fieldLabel: string): string | undefined {
  const n = parseFloat(value);
  if (value.trim() === '' || isNaN(n)) return `请输入${fieldLabel}`;
  if (n < 0) return `${fieldLabel}不能为负数`;
  return undefined;
}

/** 必须是 >= min 且 <= max 的正整数(期数类输入) */
export function validateIntegerInRange(
  value: string,
  fieldLabel: string,
  min: number,
  max?: number
): string | undefined {
  const n = parseFloat(value);
  if (value.trim() === '' || isNaN(n)) return `请输入${fieldLabel}`;
  if (!Number.isInteger(n)) return `${fieldLabel}必须是整数`;
  if (n < min) return `${fieldLabel}不能小于${min}`;
  if (max !== undefined && n > max) return `${fieldLabel}不能超过${max}`;
  return undefined;
}

/** 利率:允许0(无息贷款极少见但不禁止),但不能为负,且不宜超过合理上限(如30%)避免误填百分比基点 */
export function validateRate(value: string, fieldLabel: string): string | undefined {
  const n = parseFloat(value);
  if (value.trim() === '' || isNaN(n)) return `请输入${fieldLabel}`;
  if (n < 0) return `${fieldLabel}不能为负数`;
  if (n > 30) return `${fieldLabel}超过30%,请检查是否填写有误`;
  return undefined;
}

/** 提前还款金额不能超过当前剩余本金(否则意味着多还了钱,应直接视为结清) */
export function validateExtraAmountNotExceedPrincipal(
  extraAmountYuan: string,
  remainingPrincipalYuan: string
): string | undefined {
  const extra = parseFloat(extraAmountYuan);
  const principal = parseFloat(remainingPrincipalYuan);
  if (isNaN(extra) || isNaN(principal)) return undefined; // 交给各自字段的基础校验处理
  if (extra > principal) return `提前还款金额不能超过当前剩余本金(¥${principal.toLocaleString('zh-CN')})`;
  return undefined;
}

/** 是否存在任何校验错误 */
export function hasErrors(errors: ValidationErrors): boolean {
  return Object.values(errors).some((v) => !!v);
}
