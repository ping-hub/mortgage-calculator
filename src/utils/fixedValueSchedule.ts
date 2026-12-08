/**
 * 固定值还款计划生成(拆分自 loanEngine.ts,保持核心文件精简)
 * ------------------------------------------------------------
 * 提供两类"用固定值逐期模拟"的计划生成函数,用于:
 * 1. "缩短年限"场景:月供/每期本金严格维持原值不变,逐期模拟到提前还清
 *    (forceSettleAtMax=true,到安全上限强制结清)。
 * 2. "周期性提前还款"场景:截取"按固定值逐期模拟"的某一段(到下次触发点为止),
 *    此时本金远没还完,不应在片段末尾强制清零(forceSettleAtMax=false)。
 */

import { roundFen } from './money';
import { ScheduleRow, RateSegment, RepaymentMethod, generateSchedule } from './loanEngine';

/**
 * 按"固定月供"生成等额本息还款计划。
 * @param maxPeriods 安全上限。forceSettleAtMax=true(默认)时,达到上限强制在当期结清
 *   剩余本金;forceSettleAtMax=false 时,达到上限就正常停止返回,不强制清零本金
 *   (用于只截取片段、本金还没还完的场景)。
 */
export function generateScheduleByFixedPayment(
  principal: number,
  fixedPayment: number,
  annualRate: number,
  startPeriodIndex: number = 1,
  maxPeriods: number = 600,
  forceSettleAtMax: boolean = true
): ScheduleRow[] {
  if (principal <= 0) return [];

  const rows: ScheduleRow[] = [];
  let remaining = principal;
  const monthlyRate = annualRate / 12;
  let i = 1;

  while (remaining > 0 && i <= maxPeriods) {
    const globalPeriod = startPeriodIndex + i - 1;
    const interest = roundFen(remaining * monthlyRate);

    let thisPrincipal = fixedPayment - interest;
    let payment = fixedPayment;

    const isFinalByAmount = thisPrincipal >= remaining;
    const isForcedLast = forceSettleAtMax && i === maxPeriods;

    if (isFinalByAmount || isForcedLast) {
      thisPrincipal = remaining;
      payment = thisPrincipal + interest;
    }

    remaining = remaining - thisPrincipal;
    if (remaining < 0) remaining = 0;

    rows.push({
      period: globalPeriod,
      payment,
      principal: thisPrincipal,
      interest,
      remainingPrincipal: remaining,
      annualRate,
    });

    i++;
  }

  return rows;
}

/**
 * 按"固定每期还本金额度"生成等额本金还款计划。
 * @param forceSettleAtMax 同上:true 用于最终结清场景,false 用于截取片段。
 */
export function generateEqualPrincipalScheduleByFixedPrincipal(
  principal: number,
  fixedPrincipalPerPeriod: number,
  annualRate: number,
  startPeriodIndex: number = 1,
  maxPeriods: number = 600,
  forceSettleAtMax: boolean = true
): ScheduleRow[] {
  if (principal <= 0) return [];

  const rows: ScheduleRow[] = [];
  let remaining = principal;
  const monthlyRate = annualRate / 12;
  let i = 1;

  while (remaining > 0 && i <= maxPeriods) {
    const globalPeriod = startPeriodIndex + i - 1;
    const interest = roundFen(remaining * monthlyRate);

    let thisPrincipal = fixedPrincipalPerPeriod;
    const isForcedLast = forceSettleAtMax && i === maxPeriods;

    if (thisPrincipal >= remaining || isForcedLast) {
      thisPrincipal = remaining;
    }

    const payment = thisPrincipal + interest;
    remaining = remaining - thisPrincipal;
    if (remaining < 0) remaining = 0;

    rows.push({
      period: globalPeriod,
      payment,
      principal: thisPrincipal,
      interest,
      remainingPrincipal: remaining,
      annualRate,
    });

    i++;
  }

  return rows;
}

/**
 * 生成"按真实总期数计算的完整还款计划",但只截取前 sliceCount 期返回 —— 用于
 * "周期性提前还款"场景走到下一次触发点之前的片段(策略为"减少月供"/尚未进入
 * 缩短年限锁定模式时)。
 * 与直接调用 generateSchedule(principal, sliceCount, ...) 的区别(关键!):
 * 后者会把 sliceCount 误当作"这笔贷款的总期数"来反推月供(月供会畸高/畸低,
 * 且在第sliceCount期被错误地强制清零本金),而本函数按 totalPeriods 算出真实
 * 月供后只是"看"前 sliceCount 期,不会在期中提前清零本金。
 */
export function generateScheduleSlice(
  principal: number,
  totalPeriods: number,
  sliceCount: number,
  rateSegments: RateSegment[],
  method: RepaymentMethod,
  startPeriodIndex: number = 1
): ScheduleRow[] {
  const full = generateSchedule(principal, totalPeriods, rateSegments, method, startPeriodIndex);
  return full.slice(0, Math.max(0, Math.min(sliceCount, full.length)));
}
