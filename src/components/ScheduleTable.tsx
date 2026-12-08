/**
 * 还款明细表组件:展示逐期还款数据,金额精确到分
 * 为避免360+期的长表格一次性渲染卡顿,默认只展示前N行+可展开查看全部
 */
import React, { useState } from 'react';
import { ScheduleRow } from '../utils/loanEngine';
import { formatFenAsYuan } from '../utils/money';
import { addMonths, formatYearMonth, SimpleDate } from '../utils/date';
import { theme } from './shared';

interface ScheduleTableProps {
  rows: ScheduleRow[];
  startDate?: SimpleDate; // 若提供,展示每期对应的年月
  collapsedCount?: number; // 折叠时展示的行数,默认12
  title?: string;
}

export const ScheduleTable: React.FC<ScheduleTableProps> = ({
  rows,
  startDate,
  collapsedCount = 12,
  title,
}) => {
  const [expanded, setExpanded] = useState(false);
  const visibleRows = expanded ? rows : rows.slice(0, collapsedCount);

  if (rows.length === 0) {
    return <div style={{ color: theme.textFaint, fontSize: '13px', padding: '12px 0' }}>暂无还款明细</div>;
  }

  return (
    <div>
      {title && <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '10px' }}>{title}</div>}
      <div style={{ overflowX: 'auto', border: `1px solid ${theme.borderLight}`, borderRadius: '10px' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '560px' }}>
          <thead>
            <tr style={{ backgroundColor: '#f7f8fa' }}>
              <Th>期数</Th>
              {startDate && <Th>还款年月</Th>}
              <Th align="right">月供</Th>
              <Th align="right">本金</Th>
              <Th align="right">利息</Th>
              <Th align="right">剩余本金</Th>
              <Th>备注</Th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((r) => (
              <tr
                key={r.period}
                style={{
                  borderTop: `1px solid ${theme.borderLight}`,
                  backgroundColor: r.isExtraRepayment ? theme.successSoft : 'transparent',
                }}
              >
                <Td>{r.period}</Td>
                {startDate && <Td>{formatYearMonth(addMonths(startDate, r.period - 1))}</Td>}
                <Td align="right">{formatFenAsYuan(r.payment)}</Td>
                <Td align="right">{formatFenAsYuan(r.principal)}</Td>
                <Td align="right">{formatFenAsYuan(r.interest)}</Td>
                <Td align="right">{formatFenAsYuan(r.remainingPrincipal)}</Td>
                <Td>
                  {r.isExtraRepayment
                    ? `提前还款 ¥${formatFenAsYuan(r.extraRepaymentAmount ?? 0)}`
                    : ''}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > collapsedCount && (
        <button
          onClick={() => setExpanded(!expanded)}
          style={{
            marginTop: '10px',
            background: 'none',
            border: 'none',
            color: theme.primary,
            fontSize: '13px',
            fontWeight: 500,
            cursor: 'pointer',
            padding: '4px 0',
          }}
        >
          {expanded ? '收起' : `展开全部 ${rows.length} 期明细`}
        </button>
      )}
    </div>
  );
};

const Th: React.FC<{ children: React.ReactNode; align?: 'left' | 'right' }> = ({ children, align = 'left' }) => (
  <th
    style={{
      textAlign: align,
      padding: '10px 12px',
      fontWeight: 600,
      color: theme.textMuted,
      fontSize: '12px',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </th>
);

const Td: React.FC<{ children: React.ReactNode; align?: 'left' | 'right' }> = ({ children, align = 'left' }) => (
  <td
    style={{
      textAlign: align,
      padding: '9px 12px',
      whiteSpace: 'nowrap',
      color: theme.text,
    }}
  >
    {children}
  </td>
);
