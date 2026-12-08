/**
 * 提前还款试算核心逻辑
 * ------------------------------------------------------------
 * 设计:独立输入"当前剩余本金 + 剩余期数 + 当前年利率 + 还款方式",
 * 不依赖主计算器的历史还款记录,用户自己手动输入即可试算。
 *
 * 支持三种操作,统一走同一个 recalc 入口:
 * 1. 缩短年限(SHORTEN_TERM):月供尽量维持不变,计算新的剩余期数
 * 2. 减少月供(REDUCE_PAYMENT):期数不变,重新计算新月供
 * 3. 变更还款方式(CHANGE_METHOD):本金/期数不变,只切换等额本息<->等额本金
 *
 * 支持"滚动追加":把一次试算的结果(新剩余本金、新剩余期数)作为下一次试算的输入。
 *
 * 重要实现细节(滚动追加下的月供漂移问题):
 * "缩短年限"场景下,固定月供/固定每期本金必须作为状态显式向下传递(lockedFixedPayment /
 * lockedFixedPrincipalPerPeriod),不能在每一轮里用 calcEqualInstallmentPayment(本轮剩余本金,
 * 本轮剩余期数, 利率) 重新反推。原因:"固定月供逐期模拟还款"产生的剩余本金,和"用等额本息解析公式
 * 从该剩余本金+剩余期数重新反推"并不是精确的互逆运算(受逐期四舍五入、最后一期冲销尾差影响),
 * 重新反推出来的月供会比原月供产生几元的漂移,多轮滚动追加后误差会越滚越大,让用户看到
 * "明明选了缩短年限,月供却变了"的错觉。因此第二轮起必须直接复用上一轮实际使用的固定月供。
 */

import { calcEqualInstallmentPayment, generateSchedule, RepaymentMethod, ScheduleRow, summarizeSchedule } from './loanEngine';
import { generateScheduleByFixedPayment, generateEqualPrincipalScheduleByFixedPrincipal } from './fixedValueSchedule';

export type PrepaymentStrategy = 'SHORTEN_TERM' | 'REDUCE_PAYMENT' | 'CHANGE_METHOD';

export interface PrepaymentInput {
  remainingPrincipal: number; // 当前剩余本金(分)
  remainingPeriods: number; // 当前剩余期数(月)
  annualRate: number; // 当前年利率(小数)
  method: RepaymentMethod; // 当前还款方式
  extraAmount: number; // 本次提前还款金额(分),CHANGE_METHOD场景可为0
  strategy: PrepaymentStrategy;
  newMethod?: RepaymentMethod; // 仅CHANGE_METHOD时使用:目标还款方式
  // 若此前已经处于"缩短年限"锁定状态,传入锁定的固定月供/固定本金,
  // 避免本轮重新反推导致漂移。首次试算时留空,由本函数按当前输入计算并在结果中返回。
  lockedFixedPayment?: number;
  lockedFixedPrincipalPerPeriod?: number;
}

export interface PrepaymentResult {
  input: PrepaymentInput;
  beforeSchedule: ScheduleRow[]; // 不做提前还款,原计划剩余的还款明细
  afterSchedule: ScheduleRow[]; // 提前还款后,新的剩余还款明细
  newRemainingPrincipal: number; // 提前还款后立即的剩余本金(分)
  newRemainingPeriods: number; // 新的剩余期数
  newMonthlyPayment: number; // 新的(首期)月供(分)
  interestSaved: number; // 预计节省利息(分) = before总利息 - after总利息 - 提前还款本金本身不算利息
  periodsReduced: number; // 缩短的期数(SHORTEN_TERM场景有意义)
  // 本轮实际使用/新产生的固定月供或固定本金锁定值,供下一轮滚动追加直接复用
  lockedFixedPayment?: number;
  lockedFixedPrincipalPerPeriod?: number;
}

/**
 * 核心试算函数
 */
export function calcPrepayment(input: PrepaymentInput): PrepaymentResult {
  const { remainingPrincipal, remainingPeriods, annualRate, method, extraAmount, strategy } = input;

  // 原计划:不做提前还款,剩余期数按原条件走完
  const rateSegments = [{ fromPeriod: 1, annualRate }];
  const beforeSchedule = generateSchedule(remainingPrincipal, remainingPeriods, rateSegments, method, 1);

  const principalAfterExtra = Math.max(0, remainingPrincipal - extraAmount);

  let newRemainingPeriods = remainingPeriods;
  let newMethod: RepaymentMethod = method;
  let afterSchedule: ScheduleRow[] = [];
  let lockedFixedPayment: number | undefined;
  let lockedFixedPrincipalPerPeriod: number | undefined;

  if (strategy === 'CHANGE_METHOD') {
    newMethod = input.newMethod ?? method;
    // 变更还款方式:本金(扣除本次提前还款,若有)、期数都不变,只切换方式。
    // 变更方式后原有的"固定月供锁定"状态失效(方式都变了,不再适用旧锁定值)。
    afterSchedule = generateSchedule(principalAfterExtra, remainingPeriods, rateSegments, newMethod, 1);
    newRemainingPeriods = remainingPeriods;
  } else if (strategy === 'REDUCE_PAYMENT') {
    // 减少月供:期数不变,重新算新本金对应的新月供/新计划。
    // 这一步本来就是要让月供变化,所以不延续旧的固定月供锁定。
    afterSchedule = generateSchedule(principalAfterExtra, remainingPeriods, rateSegments, method, 1);
    newRemainingPeriods = remainingPeriods;
  } else {
    // 缩短年限:月供(或等额本金的每期还本额度)严格维持不变,逐期扣减直到提前还清。
    // 若上一轮已经锁定了固定月供/固定本金,直接复用,不重新反推(避免漂移)。
    if (principalAfterExtra <= 0) {
      afterSchedule = [];
      newRemainingPeriods = 0;
    } else if (method === 'EQUAL_INSTALLMENT') {
      const fixedPayment =
        input.lockedFixedPayment ?? calcEqualInstallmentPayment(remainingPrincipal, remainingPeriods, annualRate);
      afterSchedule = generateScheduleByFixedPayment(principalAfterExtra, fixedPayment, annualRate, 1, remainingPeriods);
      newRemainingPeriods = afterSchedule.length;
      lockedFixedPayment = fixedPayment;
    } else {
      const fixedPrincipalPerPeriod =
        input.lockedFixedPrincipalPerPeriod ?? Math.floor(remainingPrincipal / remainingPeriods);
      afterSchedule = generateEqualPrincipalScheduleByFixedPrincipal(
        principalAfterExtra,
        fixedPrincipalPerPeriod,
        annualRate,
        1,
        remainingPeriods
      );
      newRemainingPeriods = afterSchedule.length;
      lockedFixedPrincipalPerPeriod = fixedPrincipalPerPeriod;
    }
  }

  const beforeSummary = summarizeSchedule(beforeSchedule);
  const afterSummary = summarizeSchedule(afterSchedule);

  // 节省利息 = 原计划总利息 - (新计划总利息) —— 提前还款的本金本身不是"节省",只是提前归还
  const interestSaved = beforeSummary.totalInterest - afterSummary.totalInterest;

  return {
    input,
    beforeSchedule,
    afterSchedule,
    newRemainingPrincipal: principalAfterExtra,
    newRemainingPeriods,
    newMonthlyPayment: afterSchedule[0]?.payment ?? 0,
    interestSaved,
    periodsReduced: remainingPeriods - newRemainingPeriods,
    lockedFixedPayment,
    lockedFixedPrincipalPerPeriod,
  };
}

/**
 * 滚动追加:把上一次试算结果作为下一次试算的起点。
 * 若上一轮是"缩短年限"且产生了锁定的固定月供/固定本金,且本轮也选择"缩短年限",
 * 则直接传递该锁定值,避免重新反推导致的月供漂移。
 */
export function chainPrepayment(
  previous: PrepaymentResult,
  nextInput: Omit<PrepaymentInput, 'remainingPrincipal' | 'remainingPeriods' | 'method' | 'lockedFixedPayment' | 'lockedFixedPrincipalPerPeriod'>
): PrepaymentResult {
  const carryLock = nextInput.strategy === 'SHORTEN_TERM';
  return calcPrepayment({
    ...nextInput,
    remainingPrincipal: previous.newRemainingPrincipal,
    remainingPeriods: previous.newRemainingPeriods,
    method: nextInput.newMethod ?? previous.input.method,
    lockedFixedPayment: carryLock ? previous.lockedFixedPayment : undefined,
    lockedFixedPrincipalPerPeriod: carryLock ? previous.lockedFixedPrincipalPerPeriod : undefined,
  });
}
