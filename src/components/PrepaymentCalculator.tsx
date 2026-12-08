/**
 * 提前还款试算 —— 独立小工具
 * 直接输入"当前剩余本金+剩余期数+利率+还款方式",不依赖主计算器的历史数据。
 * 支持在一次试算结果基础上,继续滚动追加下一次提前还款。
 */
import React, { useState } from 'react';
import { NumberField, SelectField } from './FormFields';
import { sharedStyles, StatBox, PrimaryButton, SecondaryButton, theme } from './shared';
import { ScheduleTable } from './ScheduleTable';
import { calcPrepayment, chainPrepayment, PrepaymentResult, PrepaymentStrategy } from '../utils/prepaymentEngine';
import { RepaymentMethod } from '../utils/loanEngine';
import { formatFenAsYuan, yuanToFen, fenToYuan } from '../utils/money';
import {
  validatePositiveNumber,
  validateNonNegativeNumber,
  validateRate,
  validateIntegerInRange,
  validateExtraAmountNotExceedPrincipal,
  hasErrors,
  ValidationErrors,
} from '../utils/validation';

interface Round {
  result: PrepaymentResult;
}

export const PrepaymentCalculator: React.FC = () => {
  // 初始输入(独立,不依赖主计算器)
  const [remainingPrincipal, setRemainingPrincipal] = useState('800000');
  const [remainingPeriods, setRemainingPeriods] = useState('240');
  const [annualRate, setAnnualRate] = useState('3.10');
  const [method, setMethod] = useState<RepaymentMethod>('EQUAL_INSTALLMENT');
  const [extraAmount, setExtraAmount] = useState('100000');
  const [strategy, setStrategy] = useState<PrepaymentStrategy>('SHORTEN_TERM');
  const [newMethod, setNewMethod] = useState<RepaymentMethod>('EQUAL_PRINCIPAL');

  const [errors, setErrors] = useState<ValidationErrors>({});
  const [rounds, setRounds] = useState<Round[]>([]);

  function validate(): ValidationErrors {
    const next: ValidationErrors = {};

    const e1 = validatePositiveNumber(remainingPrincipal, '当前剩余本金');
    if (e1) next.remainingPrincipal = e1;

    const e2 = validateIntegerInRange(remainingPeriods, '剩余还款期数', 1, 600);
    if (e2) next.remainingPeriods = e2;

    const e3 = validateRate(annualRate, '当前执行年利率');
    if (e3) next.annualRate = e3;

    // 变更还款方式时,提前还款金额允许为0;其它策略必须>0(否则没有意义)
    const e4 =
      strategy === 'CHANGE_METHOD'
        ? validateNonNegativeNumber(extraAmount, '本次提前还款金额')
        : validatePositiveNumber(extraAmount, '本次提前还款金额');
    if (e4) {
      next.extraAmount = e4;
    } else if (!next.remainingPrincipal) {
      const e5 = validateExtraAmountNotExceedPrincipal(extraAmount, remainingPrincipal);
      if (e5) next.extraAmount = e5;
    }

    return next;
  }

  function handleFirstCalc() {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    const result = calcPrepayment({
      remainingPrincipal: yuanToFen(parseFloat(remainingPrincipal) || 0),
      remainingPeriods: parseInt(remainingPeriods) || 0,
      annualRate: (parseFloat(annualRate) || 0) / 100,
      method,
      extraAmount: yuanToFen(parseFloat(extraAmount) || 0),
      strategy,
      newMethod: strategy === 'CHANGE_METHOD' ? newMethod : undefined,
    });
    setRounds([{ result }]);
  }

  function handleAppendRound(nextExtraAmountYuan: string, nextStrategy: PrepaymentStrategy, nextNewMethod?: RepaymentMethod) {
    const prev = rounds[rounds.length - 1].result;
    const result = chainPrepayment(prev, {
      annualRate: prev.input.annualRate,
      extraAmount: yuanToFen(parseFloat(nextExtraAmountYuan) || 0),
      strategy: nextStrategy,
      newMethod: nextStrategy === 'CHANGE_METHOD' ? nextNewMethod : undefined,
    });
    setRounds([...rounds, { result }]);
  }

  function reset() {
    setRounds([]);
    setErrors({});
  }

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

        <div style={{ margin: '18px 0 10px', fontSize: '13px', fontWeight: 600, color: theme.text }}>
          本次操作
        </div>
        <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
          <SecondaryButton active={strategy === 'SHORTEN_TERM'} onClick={() => setStrategy('SHORTEN_TERM')}>
            提前还款 - 缩短年限
          </SecondaryButton>
          <SecondaryButton active={strategy === 'REDUCE_PAYMENT'} onClick={() => setStrategy('REDUCE_PAYMENT')}>
            提前还款 - 减少月供
          </SecondaryButton>
          <SecondaryButton active={strategy === 'CHANGE_METHOD'} onClick={() => setStrategy('CHANGE_METHOD')}>
            变更还款方式
          </SecondaryButton>
        </div>

        <div style={sharedStyles.grid2}>
          {strategy !== 'CHANGE_METHOD' ? (
            <NumberField
              label="本次提前还款金额"
              value={extraAmount}
              onChange={setExtraAmount}
              suffix="元"
              error={errors.extraAmount}
            />
          ) : (
            <>
              <NumberField
                label="同时提前还款金额(可为0)"
                value={extraAmount}
                onChange={setExtraAmount}
                suffix="元"
                hint="仅变更方式可填0"
                error={errors.extraAmount}
              />
              <SelectField
                label="变更为"
                value={newMethod}
                onChange={(v) => setNewMethod(v as RepaymentMethod)}
                options={[
                  { value: 'EQUAL_INSTALLMENT', label: '等额本息' },
                  { value: 'EQUAL_PRINCIPAL', label: '等额本金' },
                ]}
              />
            </>
          )}
        </div>

        <div style={{ marginTop: '18px', display: 'flex', gap: '10px' }}>
          <PrimaryButton onClick={handleFirstCalc}>开始试算</PrimaryButton>
          {rounds.length > 0 && <SecondaryButton onClick={reset}>重新开始</SecondaryButton>}
        </div>
      </div>

      {rounds.map((round, idx) => (
        <RoundResult
          key={idx}
          index={idx}
          result={round.result}
          isLatest={idx === rounds.length - 1}
          onAppend={handleAppendRound}
        />
      ))}
    </div>
  );
};

const RoundResult: React.FC<{
  index: number;
  result: PrepaymentResult;
  isLatest: boolean;
  onAppend: (extraAmountYuan: string, strategy: PrepaymentStrategy, newMethod?: RepaymentMethod) => void;
}> = ({ index, result, isLatest, onAppend }) => {
  const [showAppendForm, setShowAppendForm] = useState(false);
  const [nextExtra, setNextExtra] = useState('50000');
  const [nextStrategy, setNextStrategy] = useState<PrepaymentStrategy>('SHORTEN_TERM');
  const [nextMethod, setNextMethod] = useState<RepaymentMethod>('EQUAL_PRINCIPAL');
  const [appendError, setAppendError] = useState<string | undefined>(undefined);

  const strategyLabel =
    result.input.strategy === 'SHORTEN_TERM'
      ? '缩短年限'
      : result.input.strategy === 'REDUCE_PAYMENT'
      ? '减少月供'
      : '变更还款方式';

  function handleConfirmAppend() {
    const err =
      nextStrategy === 'CHANGE_METHOD'
        ? validateNonNegativeNumber(nextExtra, '本次提前还款金额')
        : validatePositiveNumber(nextExtra, '本次提前还款金额');
    if (err) {
      setAppendError(err);
      return;
    }
    const exceedErr = validateExtraAmountNotExceedPrincipal(nextExtra, fenToYuan(result.newRemainingPrincipal).toString());
    if (exceedErr) {
      setAppendError(exceedErr);
      return;
    }
    setAppendError(undefined);
    onAppend(nextExtra, nextStrategy, nextStrategy === 'CHANGE_METHOD' ? nextMethod : undefined);
    setShowAppendForm(false);
  }

  return (
    <div style={sharedStyles.card}>
      <div style={sharedStyles.sectionTitle}>
        第 {index + 1} 次试算 · {strategyLabel}
      </div>

      <div style={sharedStyles.grid3}>
        <StatBox
          label="提前还款后剩余本金"
          value={`¥${formatFenAsYuan(result.newRemainingPrincipal)}`}
        />
        <StatBox label="剩余期数" value={`${result.newRemainingPeriods} 月`} />
        <StatBox
          label="预计节省利息"
          value={`¥${formatFenAsYuan(result.interestSaved)}`}
          tone="success"
        />
      </div>

      <div style={{ ...sharedStyles.grid2, marginTop: '14px' }}>
        <StatBox label="新月供(首期)" value={`¥${formatFenAsYuan(result.newMonthlyPayment)}`} />
        <StatBox
          label="缩短期数"
          value={result.periodsReduced > 0 ? `${result.periodsReduced} 月` : '—'}
        />
      </div>

      <div style={{ marginTop: '18px' }}>
        <ScheduleTable rows={result.afterSchedule} title="提前还款后的还款明细" />
      </div>

      {isLatest && (
        <div style={{ marginTop: '16px', borderTop: `1px solid ${theme.borderLight}`, paddingTop: '16px' }}>
          {!showAppendForm ? (
            <SecondaryButton onClick={() => setShowAppendForm(true)}>
              + 在此基础上继续追加下一次提前还款
            </SecondaryButton>
          ) : (
            <div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
                <SecondaryButton active={nextStrategy === 'SHORTEN_TERM'} onClick={() => setNextStrategy('SHORTEN_TERM')}>
                  缩短年限
                </SecondaryButton>
                <SecondaryButton active={nextStrategy === 'REDUCE_PAYMENT'} onClick={() => setNextStrategy('REDUCE_PAYMENT')}>
                  减少月供
                </SecondaryButton>
                <SecondaryButton active={nextStrategy === 'CHANGE_METHOD'} onClick={() => setNextStrategy('CHANGE_METHOD')}>
                  变更还款方式
                </SecondaryButton>
              </div>
              <div style={sharedStyles.grid2}>
                <NumberField
                  label="本次提前还款金额"
                  value={nextExtra}
                  onChange={setNextExtra}
                  suffix="元"
                  error={appendError}
                />
                {nextStrategy === 'CHANGE_METHOD' && (
                  <SelectField
                    label="变更为"
                    value={nextMethod}
                    onChange={(v) => setNextMethod(v as RepaymentMethod)}
                    options={[
                      { value: 'EQUAL_INSTALLMENT', label: '等额本息' },
                      { value: 'EQUAL_PRINCIPAL', label: '等额本金' },
                    ]}
                  />
                )}
              </div>
              <div style={{ marginTop: '14px', display: 'flex', gap: '10px' }}>
                <PrimaryButton onClick={handleConfirmAppend}>确认追加</PrimaryButton>
                <SecondaryButton
                  onClick={() => {
                    setShowAppendForm(false);
                    setAppendError(undefined);
                  }}
                >
                  取消
                </SecondaryButton>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
