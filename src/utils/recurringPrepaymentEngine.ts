/**
 * 周期性提前还款(Plus功能)
 * ------------------------------------------------------------
 * 在当前剩余贷款状态基础上(与"提前还款试算"输入一致:剩余本金+剩余期数,而不是
 * 从零开始的贷款本金+贷款年限),按设定的周期(每年/每N个月)自动触发提前还款。
 *
 * 关键实现要点(两个曾经出现过的bug,写明原因避免回归):
 * 1. 生成"到下一次触发点为止"的片段时,绝不能把"到触发点的期数"当作 generateSchedule
 *    的 totalPeriods 参数传入 —— 那样会让函数把这个小数字当成"贷款总期数"反推出一个
 *    畸高/畸低的月供,并在片段末尾错误地强制清零本金(片段期数远小于真实剩余期数,
 *    本金根本不可能还完)。必须用 generateScheduleSlice(本金,真实剩余期数,切片长度,...),
 *    它按真实总期数算出正确月供后只截取前N期,不会在期中提前清零。
 * 2. "缩短年限"锁定模式下生成片段,要用 forceSettleAtMax=false 调用
 *    generateScheduleByFixedPayment/generateEqualPrincipalScheduleByFixedPrincipal,
 *    理由同上:片段末尾本金远没还完,不能被强制结清。
 */

import {
  calcEqualInstallmentPayment,
  generateSchedule,
  RepaymentMethod,
  ScheduleRow,
} from './loanEngine';
import {
  generateScheduleByFixedPayment,
  generateEqualPrincipalScheduleByFixedPrincipal,
  generateScheduleSlice,
} from './fixedValueSchedule';

export interface RecurringPlanInput {
  principal: number; // 当前剩余本金(分)
  totalPeriods: number; // 当前剩余还款期数(月)
  annualRate: number; // 年利率(暂不考虑利率中途变化,专注周期提前还款逻辑)
  method: RepaymentMethod;
  recurringIntervalMonths: number; // 每隔多少个月触发一次(12=每年,6=每半年等)
  firstTriggerPeriod: number; // 第一次触发的期数
  extraAmountPerTrigger: number; // 每次提前还款金额(分)
  strategy: 'SHORTEN_TERM' | 'REDUCE_PAYMENT'; // 每次触发时采用的策略
  maxTriggers?: number; // 最多触发次数(可选,默认不限,直到还清或到期)
}

export interface RecurringPlanResult {
  rows: ScheduleRow[]; // 完整还款明细(含所有周期性提前还款的影响)
  triggerEvents: { period: number; extraAmount: number; remainingAfter: number }[];
  totalInterest: number;
  totalPayment: number;
  finalPeriods: number; // 实际还清所用的总期数
}

export function calcRecurringPrepayment(input: RecurringPlanInput): RecurringPlanResult {
  const {
    principal,
    totalPeriods,
    annualRate,
    method,
    recurringIntervalMonths,
    firstTriggerPeriod,
    extraAmountPerTrigger,
    strategy,
    maxTriggers,
  } = input;

  const rateSegments = [{ fromPeriod: 1, annualRate }];
  const rows: ScheduleRow[] = [];
  const triggerEvents: RecurringPlanResult['triggerEvents'] = [];

  let remaining = principal;
  let periodsLeft = totalPeriods;
  let currentGlobalPeriod = 1;
  let triggerCount = 0;
  // 标记下一次触发的"相对期数"(从当前剩余计划的第1期算起)
  let nextTriggerRelativePeriod = firstTriggerPeriod;

  // 固定月供(等额本息)/固定每期本金(等额本金) —— 一旦进入"缩短年限"模式就不再变化,
  // 始终等于"第一次提前还款发生前"的原值。
  let fixedPaymentForShortenMode: number | null = null;
  let fixedPrincipalForShortenMode: number | null = null;

  // 安全上限:避免极端输入导致死循环(最多模拟1200期=100年)
  let safetyCounter = 0;

  while (remaining > 0 && periodsLeft > 0 && safetyCounter < 1200) {
    safetyCounter++;

    const canTrigger =
      nextTriggerRelativePeriod >= 1 &&
      nextTriggerRelativePeriod <= periodsLeft &&
      (maxTriggers === undefined || triggerCount < maxTriggers);

    if (!canTrigger) {
      // 没有更多触发,直接把剩余计划走完(这就是终点,允许强制结清)
      const rest =
        strategy === 'SHORTEN_TERM' && fixedPaymentForShortenMode !== null
          ? generateScheduleByFixedPayment(remaining, fixedPaymentForShortenMode, annualRate, currentGlobalPeriod, periodsLeft, true)
          : strategy === 'SHORTEN_TERM' && fixedPrincipalForShortenMode !== null
          ? generateEqualPrincipalScheduleByFixedPrincipal(remaining, fixedPrincipalForShortenMode, annualRate, currentGlobalPeriod, periodsLeft, true)
          : generateSchedule(remaining, periodsLeft, rateSegments, method, currentGlobalPeriod);
      rows.push(...rest);
      break;
    }

    // 生成到触发期(含)为止的片段 —— 本金远没还完,不能强制结清(forceSettleAtMax=false)
    const segment =
      strategy === 'SHORTEN_TERM' && fixedPaymentForShortenMode !== null
        ? generateScheduleByFixedPayment(remaining, fixedPaymentForShortenMode, annualRate, currentGlobalPeriod, nextTriggerRelativePeriod, false)
        : strategy === 'SHORTEN_TERM' && fixedPrincipalForShortenMode !== null
        ? generateEqualPrincipalScheduleByFixedPrincipal(remaining, fixedPrincipalForShortenMode, annualRate, currentGlobalPeriod, nextTriggerRelativePeriod, false)
        : generateScheduleSlice(remaining, periodsLeft, nextTriggerRelativePeriod, rateSegments, method, currentGlobalPeriod);
    rows.push(...segment);

    const lastRow = segment[segment.length - 1];
    const afterExtra = Math.max(0, lastRow.remainingPrincipal - extraAmountPerTrigger);
    const actualExtra = lastRow.remainingPrincipal - afterExtra;

    // 记录本段走完后实际用掉的期数(可能因为固定月供提前还清而少于计划的触发间隔)
    const periodsConsumed = segment.length;
    currentGlobalPeriod = lastRow.period + 1;
    periodsLeft = periodsLeft - periodsConsumed;

    if (afterExtra <= 0) {
      remaining = 0;
      triggerEvents.push({ period: lastRow.period, extraAmount: actualExtra, remainingAfter: 0 });
      break;
    }

    // 标记本期发生了提前还款
    lastRow.isExtraRepayment = true;
    lastRow.extraRepaymentAmount = actualExtra;

    triggerEvents.push({ period: lastRow.period, extraAmount: actualExtra, remainingAfter: afterExtra });
    triggerCount++;

    if (strategy === 'SHORTEN_TERM' && fixedPaymentForShortenMode === null && fixedPrincipalForShortenMode === null) {
      // 第一次触发时,把"触发前的原月供/原每期本金"(按当前剩余本金+剩余期数算出的真实值)
      // 锁定下来,后续所有触发都维持这个值不变
      if (method === 'EQUAL_INSTALLMENT') {
        fixedPaymentForShortenMode = calcEqualInstallmentPayment(principal, totalPeriods, annualRate);
      } else {
        fixedPrincipalForShortenMode = Math.floor(principal / totalPeriods);
      }
    }
    // REDUCE_PAYMENT 策略:期数(periodsLeft)不变,下一段会用新本金+periodsLeft重新算出更低月供

    remaining = afterExtra;
    nextTriggerRelativePeriod = recurringIntervalMonths;
  }

  const totalInterest = rows.reduce((s, r) => s + r.interest, 0);
  const totalPayment = rows.reduce((s, r) => s + r.payment, 0);

  return {
    rows,
    triggerEvents,
    totalInterest,
    totalPayment,
    finalPeriods: rows.length,
  };
}
