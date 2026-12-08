/**
 * 房贷还款计算核心引擎
 * ------------------------------------------------------------
 * 设计原则:
 * 1. 所有金额以"分"(整数)存储和计算,杜绝浮点误差。
 * 2. 还款方式:等额本息(EQUAL_INSTALLMENT) / 等额本金(EQUAL_PRINCIPAL)。
 * 3. 每期计算独立可重入 —— 提前还款/变更方式/重定价,本质都是
 *    "用新的(剩余本金, 剩余期数, 利率, 还款方式)重新生成一段还款计划",
 *    因此核心只有一个函数 generateSchedule,其它场景都是对它的调用组合。
 * 4. 最后一期强制冲销尾差,保证剩余本金精确归零。
 *
 * 注意:"用固定月供/固定本金逐期模拟"的生成函数(缩短年限、周期性提前还款片段)
 * 拆在 fixedValueSchedule.ts,避免本文件过长。
 */

import { roundFen } from './money';

export type RepaymentMethod = 'EQUAL_INSTALLMENT' | 'EQUAL_PRINCIPAL';

export interface ScheduleRow {
  period: number; // 第几期(整个贷款生命周期中的期数,从1开始)
  payment: number; // 本期还款总额(分)
  principal: number; // 本期还本金(分)
  interest: number; // 本期还利息(分)
  remainingPrincipal: number; // 还款后剩余本金(分)
  annualRate: number; // 本期生效的年利率(小数,如0.031)
  isExtraRepayment?: boolean; // 是否为提前还款发生期(标记用)
  extraRepaymentAmount?: number; // 本期发生的提前还款金额(分),仅标记展示
  note?: string;
}

export interface RateSegment {
  fromPeriod: number; // 从第几期开始生效(含)
  annualRate: number; // 年利率,如 0.0310 表示3.10%
}

/**
 * 根据期数查找当期生效利率(利率区间表,支持LPR重定价场景的分段利率)
 */
export function getRateForPeriod(rateSegments: RateSegment[], period: number): number {
  let rate = rateSegments[0]?.annualRate ?? 0;
  for (const seg of rateSegments) {
    if (seg.fromPeriod <= period) {
      rate = seg.annualRate;
    } else {
      break;
    }
  }
  return rate;
}

/**
 * 生成一段还款计划(核心函数)
 * @param principal 期初本金(分)
 * @param totalPeriods 总期数(月) —— 注意:这是"这笔本金要在多少期内还完"的真实总期数,
 *   不能用"到某个中间触发点还有几期"之类的片段长度代入,否则会反推出错误的月供。
 *   需要截取片段时用 fixedValueSchedule.ts 里的 generateScheduleSlice。
 * @param rateSegments 利率区间表(支持中途重定价)
 * @param method 还款方式
 * @param startPeriodIndex 起始期数编号(用于全局期数展示,默认1)
 */
export function generateSchedule(
  principal: number,
  totalPeriods: number,
  rateSegments: RateSegment[],
  method: RepaymentMethod,
  startPeriodIndex: number = 1
): ScheduleRow[] {
  if (totalPeriods <= 0 || principal <= 0) return [];

  const rows: ScheduleRow[] = [];
  let remaining = principal;

  if (method === 'EQUAL_PRINCIPAL') {
    // 等额本金:每期还本金固定 = 本金/期数,利息按剩余本金*月利率计算
    const principalPerPeriod = Math.floor(principal / totalPeriods);

    for (let i = 1; i <= totalPeriods; i++) {
      const globalPeriod = startPeriodIndex + i - 1;
      const annualRate = getRateForPeriod(rateSegments, i);
      const monthlyRate = annualRate / 12;
      const interest = roundFen(remaining * monthlyRate);

      let thisPrincipal: number;
      if (i === totalPeriods) {
        // 最后一期:冲销尾差,还清所有剩余本金
        thisPrincipal = remaining;
      } else {
        thisPrincipal = principalPerPeriod;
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
    }
  } else {
    // 等额本息:每期月供理论上固定,但利率中途重定价时,从重定价期开始需要用
    // "新利率+剩余本金+剩余期数"重新计算新的固定月供(银行标准做法)
    let i = 1;
    while (i <= totalPeriods) {
      const annualRate = getRateForPeriod(rateSegments, i);
      const monthlyRate = annualRate / 12;

      // 找出当前利率段还能连续用多少期(到下一次重定价或总期数结束)
      let segEnd = totalPeriods;
      for (const seg of rateSegments) {
        if (seg.fromPeriod > i && seg.fromPeriod <= totalPeriods) {
          segEnd = Math.min(segEnd, seg.fromPeriod - 1);
        }
      }
      const periodsLeftInSeg = segEnd - i + 1;

      // 按剩余本金+本段剩余期数,重新计算固定月供
      const fixedPayment = calcEqualInstallmentPayment(remaining, periodsLeftInSeg, annualRate);

      for (let j = 0; j < periodsLeftInSeg; j++) {
        const globalPeriod = startPeriodIndex + i - 1;
        const interest = roundFen(remaining * monthlyRate);
        const isLastOverall = i === totalPeriods;

        let payment: number;
        let thisPrincipal: number;

        if (isLastOverall) {
          // 全局最后一期:强制冲销尾差
          thisPrincipal = remaining;
          payment = thisPrincipal + interest;
        } else {
          payment = fixedPayment;
          thisPrincipal = payment - interest;
          if (thisPrincipal > remaining) {
            thisPrincipal = remaining;
            payment = thisPrincipal + interest;
          }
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
    }
  }

  return rows;
}

/**
 * 等额本息月供计算公式: M = P * r * (1+r)^n / ((1+r)^n - 1)
 * P=本金(分), r=月利率, n=期数
 * 返回值四舍五入到分
 */
export function calcEqualInstallmentPayment(
  principal: number,
  periods: number,
  annualRate: number
): number {
  const r = annualRate / 12;
  if (r === 0) {
    return roundFen(principal / periods);
  }
  const factor = Math.pow(1 + r, periods);
  const payment = (principal * r * factor) / (factor - 1);
  return roundFen(payment);
}

/** 汇总统计 */
export interface ScheduleSummary {
  totalPayment: number; // 总还款额(分)
  totalInterest: number; // 总利息(分)
  totalPrincipal: number; // 总本金(分)
  periods: number;
}

export function summarizeSchedule(rows: ScheduleRow[]): ScheduleSummary {
  let totalPayment = 0;
  let totalInterest = 0;
  let totalPrincipal = 0;
  for (const r of rows) {
    totalPayment += r.payment;
    totalInterest += r.interest;
    totalPrincipal += r.principal;
  }
  return { totalPayment, totalInterest, totalPrincipal, periods: rows.length };
}

/** 合并两张明细表(用于组合贷:商贷+公积金贷按期对齐相加) */
export function mergeSchedules(a: ScheduleRow[], b: ScheduleRow[]): ScheduleRow[] {
  const maxLen = Math.max(a.length, b.length);
  const merged: ScheduleRow[] = [];
  for (let i = 0; i < maxLen; i++) {
    const ra = a[i];
    const rb = b[i];
    const period = (ra?.period ?? rb?.period) as number;
    merged.push({
      period,
      payment: (ra?.payment ?? 0) + (rb?.payment ?? 0),
      principal: (ra?.principal ?? 0) + (rb?.principal ?? 0),
      interest: (ra?.interest ?? 0) + (rb?.interest ?? 0),
      remainingPrincipal: (ra?.remainingPrincipal ?? 0) + (rb?.remainingPrincipal ?? 0),
      annualRate: 0, // 合计行利率无意义
    });
  }
  return merged;
}
