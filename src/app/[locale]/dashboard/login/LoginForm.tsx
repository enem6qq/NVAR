"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { login } from "@/lib/actions-dashboard";

export function LoginForm({ next, locale, missing = [] }: { next?: string; locale: string; missing?: string[] }) {
  const t = useTranslations("dashboard.login");
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4 rounded-2xl bg-card p-7">
      <h1 className="font-display text-2xl font-bold">{t("title")}</h1>
      {missing.length > 0 && (
        <div className="rounded-lg bg-accent/25 px-3 py-2 text-sm">
          <p className="font-semibold">{t("setup")}</p>
          <ul className="mt-1 list-disc ps-5 font-mono text-xs">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
        </div>
      )}
      <div>
        <label className="label" htmlFor="user">{t("user")}</label>
        <input id="user" name="user" defaultValue={state?.user ?? ""} required autoComplete="username" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="password">{t("password")}</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {state?.db && (
        <div className="rounded-lg bg-bad/10 px-3 py-2 text-sm text-bad">
          <p className="font-semibold">{t("dbError")}</p>
          <p className="mt-1 break-words font-mono text-xs">{state.db}</p>
        </div>
      )}
      {state?.error && !state.setup && !state.db && <p className="text-sm text-bad">{t("wrong")}</p>}
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="locale" value={locale} />
      <button disabled={pending} className="btn btn-primary w-full disabled:opacity-60">{pending ? "…" : t("submit")}</button>
    </form>
  );
}
