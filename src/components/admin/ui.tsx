"use client";

import { useFormStatus } from "react-dom";
import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, Loader2, Trash2 } from "lucide-react";
import type { ActionResult } from "@/lib/types";
import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1 className="text-2xl font-black tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SubmitButton({
  children,
  className,
  pendingText = "Salvando...",
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn("btn btn-primary", className)}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {pending ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionResult | null }) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    setVisible(true);
    if (state?.ok) {
      const t = setTimeout(() => setVisible(false), 4000);
      return () => clearTimeout(t);
    }
  }, [state]);
  if (!state || !visible) return null;
  if (state.ok) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-4 w-4" /> {state.message ?? "Salvo com sucesso!"}
      </p>
    );
  }
  return (
    <p className="flex items-center gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 ring-1 ring-red-200">
      <AlertCircle className="h-4 w-4" /> {state.error}
    </p>
  );
}

/** Botão que executa uma server action após confirmação. */
export function ConfirmButton({
  action,
  message = "Tem certeza que deseja excluir? Esta ação não pode ser desfeita.",
  children,
  className,
  title,
}: {
  action: () => Promise<unknown>;
  message?: string;
  children?: React.ReactNode;
  className?: string;
  title?: string;
}) {
  const [pending, setPending] = useState(false);
  return (
    <button
      type="button"
      title={title ?? "Excluir"}
      disabled={pending}
      onClick={async () => {
        if (!window.confirm(message)) return;
        setPending(true);
        try {
          const res = (await action()) as ActionResult | undefined;
          if (res && !res.ok) window.alert(res.error);
        } finally {
          setPending(false);
        }
      }}
      className={cn("inline-flex items-center gap-1.5 rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50", className)}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : children ?? <Trash2 className="h-4 w-4" />}
    </button>
  );
}

/** Interruptor (switch) que dispara uma server action. */
export function ToggleSwitch({
  checked,
  action,
  label,
}: {
  checked: boolean;
  action: (value: boolean) => Promise<unknown>;
  label?: string;
}) {
  const [value, setValue] = useState(checked);
  const [pending, setPending] = useState(false);
  useEffect(() => setValue(checked), [checked]);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={value}
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={async () => {
        const next = !value;
        setValue(next);
        setPending(true);
        try {
          const res = (await action(next)) as ActionResult | undefined;
          if (res && !res.ok) {
            setValue(!next);
            window.alert(res.error);
          }
        } finally {
          setPending(false);
        }
      }}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-60",
        value ? "bg-brand-700" : "bg-slate-300",
      )}
    >
      <span className={cn("inline-block h-5 w-5 transform rounded-full bg-white shadow transition", value ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}

export function Checkbox({
  name,
  label,
  defaultChecked,
  description,
}: {
  name: string;
  label: string;
  defaultChecked?: boolean;
  description?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3.5 transition hover:border-brand-200 has-[:checked]:border-brand-300 has-[:checked]:bg-brand-50/50">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="mt-0.5 h-4 w-4 rounded accent-brand-700" />
      <span>
        <span className="block text-sm font-semibold text-slate-800">{label}</span>
        {description && <span className="block text-xs text-slate-500">{description}</span>}
      </span>
    </label>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
        {icon}
      </span>
      <p className="mt-4 font-bold text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
