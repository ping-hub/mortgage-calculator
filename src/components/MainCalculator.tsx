/**
 * 主计算器:输入完整贷款信息(商贷/公积金贷/组合贷),生成完整还款明细表
 */
import React, { useMemo, useState } from 'react';
import { NumberField, SelectField } from './FormFields';
import { sharedStyles, StatBox, PrimaryButton, theme } from './shared';
import { ScheduleTable } from './ScheduleTable';
import {
  generateSchedule,
  mergeSchedules,
  RepaymentMethod,
  summarizeSchedule,
} from '../utils/loanEngine';
import { formatFenAsYuan, yuanToFen } from '../utils/money';
import { parseDate, SimpleDate } from '../utils/date';
import { validatePositiveNumber, validateRate, validateIntegerInRange, hasErrors, ValidationErrors } from '../utils/validation';

type LoanType = 'COMMERCIAL' | 'HOUSING_FUND' | 'COMBINED';

const DATE_FORMAT_RE = /^\d{4}-\d{2}-\d{2}$/;

export const MainCalculator: React.FC = () => {
  const [loanType, setLoanType] = useState<LoanType>('COMMERCIAL');
  const [method, setMethod] = useState<RepaymentMethod>('EQUAL_INSTALLMENT');
  const [startDateStr, setStartDateStr] = useState('2027-01-20');

  // 商贷参数
  const [commercialPrincipal, setCommercialPrincipal] = useState('1000000');
  const [commercialRate, setCommercialRate] = useState('3.10');
  const [commercialYears, setCommercialYears] = useState('30');

  // 公积金贷参数
  const [fundPrincipal, setFundPrincipal] = useState('600000');
  const [fundRate, setFundRate] = useState('2.85');
  const [fundYears, setFundYears] = useState('30');

  const [errors, setErrors] = useState<ValidationErrors>({});

  const [result, setResult] = useState<{
    commercialRows: ReturnType<typeof generateSchedule>;
    fundRows: ReturnType<typeof generateSchedule>;
    mergedRows: ReturnType<typeof generateSchedule>;
    startDate: SimpleDate;
  } | null>(null);

  const showCommercial = loanType === 'COMMERCIAL' || loanType === 'COMBINED';
  const showFund = loanType === 'HOUSING_FUND' || loanType === 'COMBINED';

  function validate(): ValidationErrors {
    const next: ValidationErrors = {};

    if (!DATE_FORMAT_RE.test(startDateStr.trim())) {
      next.startDate = '请按 YYYY-MM-DD 格式填写起贷日期';
    }

    if (showCommercial) {
      const e1 = validatePositiveNumber(commercialPrincipal, '商业贷款本金');
      if (e1) next.commercialPrincipal = e1;
      const e2 = validateRate(commercialRate, '商业贷款年利率');
      if (e2) next.commercialRate = e2;
      const e3 = validateIntegerInRange(commercialYears, '商业贷款年限', 1, 50);
      if (e3) next.commercialYears = e3;
    }

    if (showFund) {
      const e1 = validatePositiveNumber(fundPrincipal, '公积金贷款本金');
      if (e1) next.fundPrincipal = e1;
      const e2 = validateRate(fundRate, '公积金贷款年利率');
      if (e2) next.fundRate = e2;
      const e3 = validateIntegerInRange(fundYears, '公积金贷款年限', 1, 50);
      if (e3) next.fundYears = e3;
    }

    return next;
  }

  function handleCalculate() {
    const validationErrors = validate();
    setErrors(validationErrors);
    if (hasErrors(validationErrors)) return;

    const startDate = parseDate(startDateStr);
    let commercialRows: ReturnType<typeof generateSchedule> = [];
    let fundRows: ReturnType<typeof generateSchedule> = [];

    if (showCommercial) {
      const principal = yuanToFen(parseFloat(commercialPrincipal) || 0);
      const periods = (parseInt(commercialYears) || 0) * 12;
      const rate = (parseFloat(commercialRate) || 0) / 100;
      commercialRows = generateSchedule(principal, periods, [{ fromPeriod: 1, annualRate: rate }], method, 1);
    }
    if (showFund) {
      const principal = yuanToFen(parseFloat(fundPrincipal) || 0);
      const periods = (parseInt(fundYears) || 0) * 12;
      const rate = (parseFloat(fundRate) || 0) / 100;
      fundRows = generateSchedule(principal, periods, [{ fromPeriod: 1, annualRate: rate }], method, 1);
    }

    const mergedRows =
      loanType === 'COMBINED' ? mergeSchedules(commercialRows, fundRows) : commercialRows.length ? commercialRows : fundRows;

    setResult({ commercialRows, fundRows, mergedRows, startDate });
  }

  const summary = useMemo(() => {
    if (!result) return null;
    const commercialSummary = summarizeSchedule(result.commercialRows);
    const fundSummary = summarizeSchedule(result.fundRows);
    const totalPayment = commercialSummary.totalPayment + fundSummary.totalPayment;
    const totalInterest = commercialSummary.totalInterest + fundSummary.totalInterest;
    const totalPrincipal = commercialSummary.totalPrincipal + fundSummary.totalPrincipal;
    const firstPayment = result.mergedRows[0]?.payment ?? 0;
    return { totalPayment, totalInterest, totalPrincipal, firstPayment };
  }, [result]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={sharedStyles.card}>
        <div style={sharedStyles.sectionTitle}>贷款信息</div>

        <div style={{ display: 'flex', gap: '20px', marginBottom: '16px', flexWrap: 'wrap' }}>
          <SelectField
            label="贷款类型"
            value={loanType}
            onChange={(v) => setLoanType(v as LoanType)}
            options={[
              { value: 'COMMERCIAL', label: '商业贷款' },
              { value: 'HOUSING_FUND', label: '公积金贷款' },
              { value: 'COMBINED', label: '组合贷款' },
            ]}
          />
          <SelectField
            label="还款方式"
            value={method}
            onChange={(v) => setMethod(v as RepaymentMethod)}
            options={[
              { value: 'EQUAL_INSTALLMENT', label: '等额本息' },
              { value: 'EQUAL_PRINCIPAL', label: '等额本金' },
            ]}
          />
          <NumberField
            label="起贷日期"
            value={startDateStr}
            onChange={setStartDateStr}
            placeholder="2027-01-20"
            error={errors.startDate}
          />
        </div>

        {showCommercial && (
          <div style={{ marginBottom: showFund ? '18px' : 0 }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: theme.primary, marginBottom: '10px' }}>
              商业贷款
            </div>
            <div style={sharedStyles.grid3}>
              <NumberField
                label="贷款本金"
                value={commercialPrincipal}
                onChange={setCommercialPrincipal}
                suffix="元"
                error={errors.commercialPrincipal}
              />
              <NumberField
                label="年利率"
                value={commercialRate}
                onChange={setCommercialRate}
                suffix="%"
                error={errors.commercialRate}
              />
              <NumberField
                label="贷款年限"
                value={commercialYears}
                onChange={setCommercialYears}
                suffix="年"
                hint="1~50年"
                error={errors.commercialYears}
              />
            </div>
          </div>
        )}

        {showFund && (
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: theme.success, marginBottom: '10px' }}>
              公积金贷款
            </div>
            <div style={sharedStyles.grid3}>
              <NumberField
                label="贷款本金"
                value={fundPrincipal}
                onChange={setFundPrincipal}
                suffix="元"
                error={errors.fundPrincipal}
              />
              <NumberField
                label="年利率"
                value={fundRate}
                onChange={setFundRate}
                suffix="%"
                error={errors.fundRate}
              />
              <NumberField
                label="贷款年限"
                value={fundYears}
                onChange={setFundYears}
                suffix="年"
                hint="1~50年"
                error={errors.fundYears}
              />
            </div>
          </div>
        )}

        <div style={{ marginTop: '18px' }}>
          <PrimaryButton onClick={handleCalculate}>生成还款计划</PrimaryButton>
        </div>
      </div>

      {result && summary && (
        <>
          <div style={sharedStyles.card}>
            <div style={sharedStyles.sectionTitle}>还款概览</div>
            <div style={sharedStyles.grid3}>
              <StatBox label="首期月供" value={`¥${formatFenAsYuan(summary.firstPayment)}`} />
              <StatBox label="还款总额" value={`¥${formatFenAsYuan(summary.totalPayment)}`} />
              <StatBox label="支付利息总额" value={`¥${formatFenAsYuan(summary.totalInterest)}`} tone="warn" />
            </div>
          </div>

          <div style={sharedStyles.card}>
            <div style={sharedStyles.sectionTitle}>
              {loanType === 'COMBINED' ? '合计还款明细' : '还款明细'}
            </div>
            <ScheduleTable rows={result.mergedRows} startDate={result.startDate} />
          </div>

          {loanType === 'COMBINED' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div style={sharedStyles.card}>
                <div style={sharedStyles.sectionTitle}>商业贷款明细</div>
                <ScheduleTable rows={result.commercialRows} startDate={result.startDate} />
              </div>
              <div style={sharedStyles.card}>
                <div style={sharedStyles.sectionTitle}>公积金贷款明细</div>
                <ScheduleTable rows={result.fundRows} startDate={result.startDate} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
