import { useEffect, useState } from "preact/hooks";
import type { ComponentChildren } from "preact";

/** Parses "63,5" and "63.5"; empty → null. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

export function fmtNum(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(n)) return "";
  return String(Math.round(n * 10 ** digits) / 10 ** digits).replace(".", ",");
}

interface NumFieldProps {
  label: ComponentChildren;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  suffix?: string;
  placeholder?: string;
  integer?: boolean;
  disabled?: boolean;
  hint?: string;
  width?: string;
}

/** Numeric input that accepts a decimal comma and keeps partial input while typing. */
export function NumField({ label, value, onChange, suffix, placeholder, integer, disabled, hint, width }: NumFieldProps) {
  const [text, setText] = useState(fmtNum(value));
  useEffect(() => {
    const parsed = parseNum(text);
    if (parsed !== value && !(parsed === null && value == null)) setText(fmtNum(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  const parsed = parseNum(text);
  const invalid = Number.isNaN(parsed) || (integer && parsed != null && !Number.isInteger(parsed));
  return (
    <label class={`field num${invalid ? " invalid" : ""}`} title={hint}>
      <span class="field-label">{label}</span>
      <span class="input-wrap" style={width ? { width } : undefined}>
        <input
          type="text"
          inputMode={integer ? "numeric" : "decimal"}
          value={text}
          placeholder={placeholder}
          disabled={disabled}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value;
            setText(t);
            const n = parseNum(t);
            if (n === null) onChange(null);
            else if (!Number.isNaN(n) && (!integer || Number.isInteger(n))) onChange(n);
          }}
        />
        {suffix && <span class="suffix">{suffix}</span>}
      </span>
    </label>
  );
}

export function Section({ title, step, actions, children }: { title: string; step?: number; actions?: ComponentChildren; children: ComponentChildren }) {
  return (
    <section class="card">
      <header class="card-head">
        <h2>
          {step != null && <span class="step">{step}</span>}
          {title}
        </h2>
        {actions && <div class="card-actions">{actions}</div>}
      </header>
      <div class="card-body">{children}</div>
    </section>
  );
}
