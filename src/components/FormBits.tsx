"use client";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export const inputCls =
  "w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-brand-accent focus:outline-none";

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-medium text-zinc-300">{label}</span>
      {children}
      {hint && <span className="block text-xs text-zinc-500">{hint}</span>}
    </label>
  );
}
export const TextInput = (p: InputHTMLAttributes<HTMLInputElement>) => <input {...p} className={inputCls} />;
export const TextArea = (p: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...p} className={inputCls + " resize-y"} />;
export const Select = (p: SelectHTMLAttributes<HTMLSelectElement>) => <select {...p} className={inputCls} />;

export function Btn({ variant = "primary", ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const v = {
    primary: "bg-brand-fill text-white hover:bg-brand-hover",
    ghost: "border border-zinc-700 text-zinc-200 hover:bg-zinc-800",
    danger: "border border-red-900 text-red-400 hover:bg-red-950",
  }[variant];
  return <button type="button" {...p} className={`rounded-lg px-4 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 ${v} ${p.className ?? ""}`} />;
}

export function Section({ title, children, hint }: { title: string; children: ReactNode; hint?: string }) {
  return (
    <section className="space-y-3 rounded-2xl border border-zinc-700 bg-zinc-900/50 p-4">
      <div>
        <h2 className="font-semibold text-zinc-100">{title}</h2>
        {hint && <p className="text-xs text-zinc-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export function StringList({ label, items, onChange, placeholder }: { label: string; items: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-zinc-300">{label}</div>
      {items.map((it, i) => (
        <div key={i} className="flex gap-2">
          <input className={inputCls} value={it} placeholder={placeholder} onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))} />
          <button type="button" aria-label="삭제" onClick={() => onChange(items.filter((_, j) => j !== i))} className="px-2 text-zinc-500 hover:text-red-400">✕</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, ""])} className="text-sm text-brand-accent hover:text-brand-accent-hover">+ 추가</button>
    </div>
  );
}

export function ObjectList({ label, items, fields, onChange }: {
  label: string;
  items: Record<string, string>[];
  fields: { key: string; label: string; rows?: number }[];
  onChange: (v: Record<string, string>[]) => void;
}) {
  const empty = Object.fromEntries(fields.map((f) => [f.key, ""]));
  return (
    <div className="space-y-2">
      <div className="text-sm font-medium text-zinc-300">{label}</div>
      {items.map((it, i) => (
        <div key={i} className="space-y-2 rounded-xl border border-zinc-700 p-3">
          {fields.map((f) => (
            <div key={f.key}>
              <div className="mb-1 text-xs text-zinc-500">{f.label}</div>
              {f.rows && f.rows > 1 ? (
                <textarea className={inputCls} rows={f.rows} value={it[f.key] ?? ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
              ) : (
                <input className={inputCls} value={it[f.key] ?? ""} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x)))} />
              )}
            </div>
          ))}
          <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="text-xs text-zinc-500 hover:text-red-400">이 항목 삭제</button>
        </div>
      ))}
      <button type="button" onClick={() => onChange([...items, { ...empty }])} className="text-sm text-brand-accent hover:text-brand-accent-hover">+ 항목 추가</button>
    </div>
  );
}
