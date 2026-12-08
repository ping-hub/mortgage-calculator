/**
 * 共享UI样式与基础组件(卡片、按钮、表格、统计条)
 */
import React from 'react';

export const theme = {
  bg: '#f5f6f8',
  panel: '#ffffff',
  border: '#e3e6ea',
  borderLight: '#eef0f3',
  text: '#1f2937',
  textMuted: '#6b7280',
  textFaint: '#9aa3b2',
  primary: '#2f5fb3',
  primaryDark: '#244a8f',
  primarySoft: '#eef3fb',
  success: '#1f8a5a',
  successSoft: '#eaf7f0',
  warn: '#b5750a',
  warnSoft: '#fdf3e3',
  danger: '#c0392b',
};

export const sharedStyles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: '100vh',
    backgroundColor: theme.bg,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif',
    color: theme.text,
  },
  card: {
    backgroundColor: theme.panel,
    border: `1px solid ${theme.border}`,
    borderRadius: '12px',
    padding: '20px',
  },
  sectionTitle: {
    fontSize: '15px',
    fontWeight: 600,
    color: theme.text,
    margin: '0 0 14px',
  },
  grid2: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
    gap: '14px',
  },
  grid3: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '14px',
  },
};

export const PrimaryButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  full?: boolean;
}> = ({ onClick, children, disabled, full }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    style={{
      backgroundColor: disabled ? '#b9c3d6' : theme.primary,
      color: '#fff',
      border: 'none',
      borderRadius: '8px',
      padding: '11px 20px',
      fontSize: '14px',
      fontWeight: 600,
      cursor: disabled ? 'not-allowed' : 'pointer',
      width: full ? '100%' : undefined,
      transition: 'background-color 0.15s',
    }}
  >
    {children}
  </button>
);

export const SecondaryButton: React.FC<{
  onClick: () => void;
  children: React.ReactNode;
  active?: boolean;
}> = ({ onClick, children, active }) => (
  <button
    onClick={onClick}
    style={{
      backgroundColor: active ? theme.primarySoft : '#fff',
      color: active ? theme.primary : theme.textMuted,
      border: `1px solid ${active ? theme.primary : theme.border}`,
      borderRadius: '8px',
      padding: '9px 16px',
      fontSize: '13px',
      fontWeight: 500,
      cursor: 'pointer',
    }}
  >
    {children}
  </button>
);

export const StatBox: React.FC<{ label: string; value: string; tone?: 'default' | 'success' | 'warn' }> = ({
  label,
  value,
  tone = 'default',
}) => {
  const color = tone === 'success' ? theme.success : tone === 'warn' ? theme.warn : theme.text;
  return (
    <div
      style={{
        backgroundColor: tone === 'success' ? theme.successSoft : tone === 'warn' ? theme.warnSoft : '#f7f8fa',
        borderRadius: '10px',
        padding: '14px 16px',
      }}
    >
      <div style={{ fontSize: '12px', color: theme.textMuted, marginBottom: '6px' }}>{label}</div>
      <div style={{ fontSize: '19px', fontWeight: 700, color }}>{value}</div>
    </div>
  );
};

export const TabBar: React.FC<{
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div
    style={{
      display: 'flex',
      gap: '4px',
      backgroundColor: '#eceef1',
      borderRadius: '10px',
      padding: '4px',
      width: 'fit-content',
      maxWidth: '100%',
      overflowX: 'auto',
    }}
  >
    {tabs.map((t) => (
      <button
        key={t.key}
        onClick={() => onChange(t.key)}
        style={{
          padding: '8px 16px',
          borderRadius: '8px',
          border: 'none',
          fontSize: '13px',
          fontWeight: 600,
          whiteSpace: 'nowrap',
          cursor: 'pointer',
          backgroundColor: active === t.key ? '#fff' : 'transparent',
          color: active === t.key ? theme.primary : theme.textMuted,
          boxShadow: active === t.key ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
        }}
      >
        {t.label}
      </button>
    ))}
  </div>
);
