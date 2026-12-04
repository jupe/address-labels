/** Shared UI building blocks. */
import type { ButtonHTMLAttributes, ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { useI18n } from "../i18n";
import { Icon, type IconName } from "./icons";

export function Card({
  title,
  icon,
  step,
  actions,
  children,
  class: cls = "",
}: {
  title: ComponentChildren;
  icon?: IconName;
  step?: number;
  actions?: ComponentChildren;
  children: ComponentChildren;
  class?: string;
}) {
  return (
    <section class={`card ${cls}`}>
      <header class="card-head">
        <h2>
          {step != null ? (
            <span class="step">{step}</span>
          ) : icon ? (
            <span class="step icon-step">
              <Icon name={icon} size={14} />
            </span>
          ) : null}
          {title}
        </h2>
        {actions && <div class="card-actions">{actions}</div>}
      </header>
      <div class="card-body">{children}</div>
    </section>
  );
}

type BtnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "size" | "type" | "icon"> & {
  variant?: "primary" | "ghost" | "default" | "danger" | "subtle";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  disabled?: boolean;
  type?: "button" | "submit";
};

export function Button({ variant = "default", size = "md", icon, children, class: cls = "", type = "button", ...rest }: BtnProps) {
  return (
    <button type={type} class={`btn ${variant} ${size} ${children ? "" : "icon-only"} ${cls}`} {...rest}>
      {icon && <Icon name={icon} size={size === "sm" ? 15 : 17} />}
      {children}
    </button>
  );
}

/** Native <dialog> as a modal. */
export function Dialog({
  open,
  title,
  onClose,
  children,
  footer,
  wide,
}: {
  open: boolean;
  title: ComponentChildren;
  onClose: () => void;
  children: ComponentChildren;
  footer?: ComponentChildren;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useI18n();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      // Focus the first text field, else the primary action – never the close button.
      const target =
        d.querySelector<HTMLElement>("[autofocus]") ??
        d.querySelector<HTMLElement>(".dialog-body input:not([type=checkbox]):not([type=radio]), .dialog-body textarea") ??
        d.querySelector<HTMLElement>(".dialog-foot .btn.primary");
      target?.focus();
    }
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      class={`dialog ${wide ? "wide" : ""}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div class="dialog-inner">
          <header class="dialog-head">
            <h2>{title}</h2>
            <Button variant="ghost" size="sm" icon="x" onClick={onClose} aria-label={t("common.close")} />
          </header>
          <div class="dialog-body">{children}</div>
          {footer && <footer class="dialog-foot">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}

export function Field({
  label,
  hint,
  children,
  class: cls = "",
}: {
  label: ComponentChildren;
  hint?: ComponentChildren;
  children: ComponentChildren;
  class?: string;
}) {
  return (
    <label class={`field ${cls}`}>
      <span class="field-label">{label}</span>
      {children}
      {hint && <span class="field-hint">{hint}</span>}
    </label>
  );
}

/** Parses "63,5" and "63.5"; empty → null; garbage → NaN. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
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
  min?: number;
}

/** Numeric input that accepts a decimal comma and keeps partial input while typing. */
export function NumField({ label, value, onChange, suffix, placeholder, integer, disabled, hint, width, min }: NumFieldProps) {
  const { num } = useI18n();
  const show = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "" : num(v, 3));
  const [text, setText] = useState(show(value));
  useEffect(() => {
    const parsed = parseNum(text);
    if (parsed !== value && !(parsed === null && value == null)) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, num]);
  const parsed = parseNum(text);
  const invalid =
    Number.isNaN(parsed) || (integer && parsed != null && !Number.isInteger(parsed)) || (min != null && parsed != null && parsed < min);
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
          aria-invalid={invalid}
          onInput={(e) => {
            const t = (e.target as HTMLInputElement).value;
            setText(t);
            const n = parseNum(t);
            if (n === null) onChange(null);
            else if (!Number.isNaN(n) && (!integer || Number.isInteger(n)) && (min == null || n >= min)) onChange(n);
          }}
        />
        {suffix && <span class="suffix">{suffix}</span>}
      </span>
    </label>
  );
}

export function Tabs<K extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { key: K; label: string; icon?: IconName }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div class="tabs" role="tablist">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          type="button"
          aria-selected={value === t.key}
          class={`tab ${value === t.key ? "active" : ""}`}
          onClick={() => onChange(t.key)}
        >
          {t.icon && <Icon name={t.icon} size={16} />}
          <span>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Disclosure({
  title,
  icon,
  children,
  defaultOpen = false,
}: {
  title: ComponentChildren;
  icon?: IconName;
  children: ComponentChildren;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div class={`disclosure ${open ? "open" : ""}`}>
      <button type="button" class="disclosure-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon && <Icon name={icon} size={16} />}
        <span class="grow">{title}</span>
        <Icon name="chevronDown" size={16} class="chev" />
      </button>
      {open && <div class="disclosure-body">{children}</div>}
    </div>
  );
}

export function Toggle({
  checked,
  onChange,
  children,
  title,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: ComponentChildren;
  title?: string;
}) {
  return (
    <label class="toggle" title={title}>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
      <span class="toggle-track" aria-hidden="true">
        <span class="toggle-thumb" />
      </span>
      <span>{children}</span>
    </label>
  );
}

/** Keeps focus once when the element first mounts. */
export function focusOnce(el: HTMLElement | null) {
  if (el && !el.dataset.focused) {
    el.dataset.focused = "1";
    el.focus();
  }
}
