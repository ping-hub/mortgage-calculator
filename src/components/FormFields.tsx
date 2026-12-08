/**
 * 输入控件组件:带标签的数字输入框,统一样式
 */
import React from 'react';

interface FieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  suffix?: string;
  placeholder?: string;
  type?: string;
  hint?: string;
  error?: string;
}

const styles: Record<string, React.CSSProperties> = {
  wrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minWidth: 0,
  },
  label: {
    fontSize: '13px',
    color: '#4a5565',
    fontWeight: 500,
  },
  inputRow: {
    display: 'flex',
    alignItems: 'center',
    border: '1px solid #d7dce2',
    borderRadius: '8px',
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  inputRowError: {
    border: '1px solid #c0392b',
  },
  input: {
    flex: 1,
    border: 'none',
    outline: 'none',
    padding: '10px 12px',
    fontSize: '14px',
    color: '#1f2937',
    minWidth: 0,
    width: '100%',
    boxSizing: 'border-box',
  },
  suffix: {
    padding: '0 12px',
    fontSize: '13px',
    color: '#8a94a3',
    whiteSpace: 'nowrap',
    borderLeft: '1px solid #eef0f3',
    backgroundColor: '#fafbfc',
    alignSelf: 'stretch',
    display: 'flex',
    alignItems: 'center',
  },
  hint: {
    fontSize: '12px',
    color: '#9aa3b2',
  },
  errorText: {
    fontSize: '12px',
    color: '#c0392b',
  },
};

export const NumberField: React.FC<FieldProps> = ({
  label,
  value,
  onChange,
  suffix,
  placeholder,
  hint,
  error,
}) => {
  return (
    <div style={styles.wrapper}>
      <label style={styles.label}>{label}</label>
      <div style={{ ...styles.inputRow, ...(error ? styles.inputRowError : {}) }}>
        <input
          style={styles.input}
          type="text"
          inputMode="decimal"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const v = e.target.value;
            // 只允许数字和一个小数点
            if (/^\d*\.?\d*$/.test(v)) onChange(v);
          }}
        />
        {suffix && <span style={styles.suffix}>{suffix}</span>}
      </div>
      {error ? <span style={styles.errorText}>{error}</span> : hint ? <span style={styles.hint}>{hint}</span> : null}
    </div>
  );
};

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}

export const SelectField: React.FC<SelectFieldProps> = ({ label, value, onChange, options }) => {
  return (
    <div style={styles.wrapper}>
      <label style={styles.label}>{label}</label>
      <div style={{ ...styles.inputRow, padding: 0 }}>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            ...styles.input,
            appearance: 'none',
            cursor: 'pointer',
            backgroundColor: 'transparent',
          }}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
};
