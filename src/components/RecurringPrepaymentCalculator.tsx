/**
 * 周期性提前还款(Plus) —— 在"提前还款试算"基础上,按年或自定义周期自动叠加多次提前还款。
 * 输入方式与提前还款试算一致:直接输入"当前剩余本金+剩余还款期数(月)+利率+还款方式",
 * 不依赖主计算器的历史数据,也不是从"贷款本金+贷款年限"从零开始算。
 *
 * 校验要点(修复"首次触发期数可填0/可超过总期数"的问题):
 * 首次触发期数必须是 1~剩余还款期数 之间的整数 —— 0 没有意义(当前实现里0会让触发
 * 条件被跳过,等于"什么都不触发",容易让用户误以为是"立即先还一笔"),超过剩余期数
 * 则这笔贷款在触发点之前就已经结束,同样不会有任何触发发生。
 */
import React, { useState } from 'react';
import { NumberField, SelectField } from './FormFields';
import { sharedStyles, StatBox, PrimaryButton, theme } from './shared';
import { ScheduleTable } from './ScheduleTable';
import { calcRecurringPrepayment, RecurringPlanResult } from '../utils/recurringPrepaymentEngine';
import { RepaymentMethod, generateSchedule, summarizeSchedule } from '../utils/loanEngine';
import { formatFenAsYuan, yuanToFen } from '../utils/money';
import {
  validatePositiveNumber,
  validateRate,
  validateIntegerInRange,
  hasErrors,
  ValidationErrors,
} from '../utils/validation';

export const RecurringPrepaymentCalculator: React.FC = () => {
  const [remainingPrincipal, setRemainingPrincipal] = useState('800000');
  const [remainingPeriods, setRemainingPeriods] = useState('240');
  const [annualRate, setAnnualRate] = useState('3.10');
  const [method, setMethod] = useState<RepaymentMethod>('EQUAL_INSTALLMENT');

  const [intervalMonths, setIntervalMonths] = useState('12');
  const [firstTrigger, setFirstTrigger] = useState('12');
  const [extraPerTrigger, setExtraPerTrigger] = useState('50000');
  const [strategy, setStrategy] = useState<'SHORTEN_TERM' | 'REDUCE_PAYMENT'>('SHORTEN_TERM');
  const [maxTriggers, setMaxTriggers] = useState('10');

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [result, setResult] = useState<RecurringPlanResult | null>(null);
  const [baselineInterest, setBaselineInterest] = useState(0);

  function validate(): ValidationErrors {
    const next: ValidationErrors = {};

    const e1 = validatePositiveNumber(remainingPrincipal, '当前剩余本金');
    if (e1) next.remainingPrincipal = e1;

    const e2 = validateIntegerInRange(remainingPeriods, '剩余还款期数', 1, 600);
    if (e2) next.remainingPeriods = e2;

    const e3 = validateRate(annualRate, '当前执行年利率');
    if (e3) next.annualRate = e3;

    const totalPeriods = parseInt(remainingPeriods) || 0;

    const e4 = validateIntegerInRange(intervalMonths, '提前还款周期', 1, totalPeriods > 0 ? totalPeriods : undefined);
    if (e4) next.intervalMonths = e4;

    // 首次触发期数:必须在 1~剩余还款期数 之间,不能为0(0不代表"立即先还一笔",
    // 当前实现里会被当作"不触发"处理),也不能超过总期数(超过就不会有任何触发)
    const e5 = validateIntegerInRange(firstTrigger, '首次触发期数', 1, totalPeriods > 0 ? totalPeriods : undefined);
    if (e5) next.firstTrigger = e5;

    const e6 = validatePositiveNumber(extraPerTrigger, '每次提前还款金额');
    if (e6) next.extraPerTrigger = e6;

    if (maxTriggers.trim() !== '') {
      const e7 = validateIntegerInRange(maxTriggers, '最多触发次数', 1);
      if (e7) next.maxTriggers = e7;
    }

    return next;
  }

  function handleCalculate() {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    const p = yuanToFen(parseFloat(remainingPrincipal) || 0);
    const totalPeriods = parseInt(remainingPeriods) || 0;
    const rate = (parseFloat(annualRate) || 0) / 100;

    // 基线:不做任何提前还款,按当前剩余本金+剩余期数走完原计划
    const baseline = generateSchedule(p, totalPeriods, [{ fromPeriod: 1, annualRate: rate }], method, 1);
    const baselineSummary = summarizeSchedule(baseline);
    setBaselineInterest(baselineSummary.totalInterest);

    const r = calcRecurringPrepayment({
      principal: p,
      totalPeriods,
      annualRate: rate,
      method,
      recurringIntervalMonths: parseInt(intervalMonths) || 12,
      firstTriggerPeriod: parseInt(firstTrigger) || 1,
      extraAmountPerTrigger: yuanToFen(parseFloat(extraPerTrigger) || 0),
      strategy,
      maxTriggers: maxTriggers.trim() ? parseInt(maxTriggers) : undefined,
    });
    setResult(r);
  }

  const interestSaved = result ? baselineInterest - result.totalInterest : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={sharedStyles.card}>
        <div style={sharedStyles.sectionTitle}>当前贷款状态(独立输入,无需关联主计算器)</div>
        <div style={sharedStyles.grid3}>
          <NumberField
            label="当前剩余本金"
            value={remainingPrincipal}
            onChange={setRemainingPrincipal}
            suffix="元"
            hint="以银行最新账单/APP显示的剩余本金为准"
            error={errors.remainingPrincipal}
          />
          <NumberField
            label="剩余还款期数"
            value={remainingPeriods}
            onChange={setRemainingPeriods}
            suffix="月"
            error={errors.remainingPeriods}
          />
          <NumberField
            label="当前执行年利率"
            value={annualRate}
            onChange={setAnnualRate}
            suffix="%"
            error={errors.annualRate}
          />
        </div>
        <div style={{ marginTop: '14px' }}>
          <SelectField
            label="当前还款方式"
            value={method}
            onChange={(v) => setMethod(v as RepaymentMethod)}
            options={[
              { value: 'EQUAL_INSTALLMENT', label: '等额本息' },
              { value: 'EQUAL_PRINCIPAL', label: '等额本金' },
            ]}
          />
        </div>
      </div>

      <div style={sharedStyles.card}>
        <div style={sharedStyles.sectionTitle}>周期性提前还款规则</div>
        <div style={sharedStyles.grid3}>
          <NumberField
            label="提前还款周期"
            value={intervalMonths}
            onChange={setIntervalMonths}
            suffix="月"
            hint="12=每年一次,6=每半年一次"
            error={errors.intervalMonths}
          />
          <NumberField
            label="首次触发期数"
            value={firstTrigger}
            onChange={setFirstTrigger}
            suffix="月"
            hint="从第1期起算,不能为0"
            error={errors.firstTrigger}
          />
          <NumberField
            label="每次提前还款金额"
            value={extraPerTrigger}
            onChange={setExtraPerTrigger}
            suffix="元"
            error={errors.extraPerTrigger}
          />
        </div>
        <div style={{ ...sharedStyles.grid2, marginTop: '14px' }}>
          <SelectField
            label="每次触发时采用策略"
            value={strategy}
            onChange={(v) => setStrategy(v as 'SHORTEN_TERM' | 'REDUCE_PAYMENT')}
            options={[
              { value: 'SHORTEN_TERM', label: '缩短年限' },
              { value: 'REDUCE_PAYMENT', label: '减少月供' },
            ]}
          />
          <NumberField
            label="最多触发次数"
            value={maxTriggers}
            onChange={setMaxTriggers}
            suffix="次"
            hint="留空表示不限,直到还清"
            error={errors.maxTriggers}
          />
        </div>
        <div style={{ marginTop: '18px' }}>
          <PrimaryButton onClick={handleCalculate}>生成周期性提前还款计划</PrimaryButton>
        </div>
      </div>

      {result && (
        <>
          <div style={sharedStyles.card}>
            <div style={sharedStyles.sectionTitle}>效果对比</div>
            <div style={sharedStyles.grid3}>
              <StatBox label="实际还款期数" value={`${result.finalPeriods} 月`} />
              <StatBox label="累计提前还款" value={`¥${formatFenAsYuan(
                result.triggerEvents.reduce((s, e) => s + e.extraAmount, 0)
              )}`} />
              <StatBox label="累计节省利息" value={`¥${formatFenAsYuan(interestSaved)}`} tone="success" />
            </div>
          </div>

          <div style={sharedStyles.card}>
            <div style={sharedStyles.sectionTitle}>触发记录</div>
            {result.triggerEvents.length === 0 ? (
              <div style={{ color: theme.textFaint, fontSize: '13px' }}>未触发任何提前还款(请检查首次触发期数是否超过剩余期数)</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {result.triggerEvents.map((e, i) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '13px',
                      padding: '10px 14px',
                      backgroundColor: '#f7f8fa',
                      borderRadius: '8px',
                    }}
                  >
                    <span>第 {i + 1} 次 · 第 {e.period} 期</span>
                    <span>提前还款 ¥{formatFenAsYuan(e.extraAmount)}</span>
                    <span>还款后剩余 ¥{formatFenAsYuan(e.remainingAfter)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div style={sharedStyles.card}>
            <div style={sharedStyles.sectionTitle}>完整还款明细</div>
            <ScheduleTable rows={result.rows} />
          </div>
        </>
      )}
    </div>
  );
};
