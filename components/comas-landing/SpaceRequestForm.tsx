"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  APPROVAL_DAYS,
  formatDocument,
  formatPhone,
  parseSpaceRequest,
  REQUIRED_SOCIAL_MESSAGE,
  SOCIAL_FIELDS,
  slugProblem,
  SPACE_HOST,
  toSlug,
  type SpaceRequest,
  type SpaceRequestErrors,
} from "@/lib/landing/spaceRequest";
import { focus, primaryButton, t } from "./styles";

type Field = keyof SpaceRequest;
type SlugStatus = { state: "idle" | "checking" | "ok" | "bad"; message?: string };

const EMPTY: SpaceRequest = { slug: "", name: "", email: "", phone: "", document: "", address: "", instagram: "", tiktok: "", youtube: "", x: "", linkedin: "", site: "" };

const inputBase = `${t.body3} block w-full rounded-xl border bg-white px-4 py-3 text-[#190701] placeholder:text-[#A79C93] transition-colors duration-200 outline-none focus:border-[#190701] focus-visible:ring-2 focus-visible:ring-[#B4532A]/40`;

function FieldShell({
  id,
  label,
  hint,
  error,
  optional,
  children,
}: {
  id: string;
  label: string;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className={`${t.title4} mb-2 flex items-baseline gap-2 text-[#190701]`}>
        {label}
        {optional && <span className={`${t.caption4} text-[#7A6E66]`}>opcional</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-msg`} role="alert" className={`${t.body6} mt-2 text-[#A23A1B]`}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className={`${t.body6} mt-2 text-[#7A6E66]`}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default function SpaceRequestForm() {
  const uid = useId();
  const [values, setValues] = useState<SpaceRequest>(EMPTY);
  const [errors, setErrors] = useState<SpaceRequestErrors>({});
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [slugStatus, setSlugStatus] = useState<SlugStatus>({ state: "idle" });
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState("");
  const [done, setDone] = useState<{ slug: string; email: string } | null>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const doneRef = useRef<HTMLDivElement>(null);

  const id = (f: Field) => `${uid}-${f}`;

  // Availability check for the address, debounced.
  useEffect(() => {
    const slug = values.slug.replace(/-+$/, "");
    if (!slug) return setSlugStatus({ state: "idle" });
    const problem = slugProblem(slug);
    if (problem) return setSlugStatus({ state: "bad", message: problem });
    setSlugStatus({ state: "checking" });
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/espaco/pedido?endereco=${encodeURIComponent(slug)}`, { signal: ctrl.signal });
        const json = (await res.json()) as { ok: boolean; error?: string };
        setSlugStatus(json.ok ? { state: "ok" } : { state: "bad", message: json.error });
      } catch {
        if (!ctrl.signal.aborted) setSlugStatus({ state: "idle" });
      }
    }, 400);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [values.slug]);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  function set(field: Field, raw: string) {
    const value =
      field === "slug" ? toSlug(raw) : field === "phone" ? formatPhone(raw) : field === "document" ? formatDocument(raw) : raw;
    const next = { ...values, [field]: value };
    setValues(next);
    if (touched[field]) setErrors(parseSpaceRequest(next).errors);
  }

  function blur(field: Field) {
    setTouched(prev => ({ ...prev, [field]: true }));
    setErrors(parseSpaceRequest(values).errors);
  }

  const shown = (f: Field) => (touched[f] ? errors[f] : undefined);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    const { errors: found } = parseSpaceRequest(values);
    const slugBad = slugStatus.state === "bad" ? slugStatus.message : undefined;
    const all: SpaceRequestErrors = { ...found, ...(slugBad && !found.slug ? { slug: slugBad } : {}) };
    setErrors(all);
    setTouched(Object.fromEntries(Object.keys(EMPTY).map(k => [k, true])) as Partial<Record<Field, boolean>>);
    const first = (Object.keys(EMPTY) as Field[]).find(f => all[f]);
    if (first) {
      document.getElementById(id(first))?.focus();
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/espaco/pedido", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, website: honeypot.current?.value ?? "" }),
      });
      const json = (await res.json().catch(() => ({}))) as { ok?: boolean; slug?: string; email?: string; error?: string; errors?: SpaceRequestErrors };
      if (res.ok && json.ok) {
        setDone({ slug: json.slug ?? values.slug, email: json.email ?? values.email });
        return;
      }
      if (json.errors) {
        setErrors(json.errors);
        const f = (Object.keys(EMPTY) as Field[]).find(k => json.errors![k]);
        if (f) document.getElementById(id(f))?.focus();
        if (json.errors.slug) setSlugStatus({ state: "bad", message: json.errors.slug });
      } else {
        setFormError(json.error ?? "Não conseguimos enviar seu pedido agora. Tente de novo em alguns minutos.");
      }
    } catch {
      setFormError("Sem conexão. Confira sua internet e tente de novo.");
    } finally {
      setSending(false);
    }
  }

  if (done) {
    return (
      <div
        ref={doneRef}
        tabIndex={-1}
        className="rounded-3xl border border-[#E2DCD2] bg-white p-8 outline-none md:p-10"
        aria-live="polite"
      >
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#E4F2EA] text-xl text-[#1F7A55]" aria-hidden>
          ✓
        </span>
        <h2 className={`${t.heading5} mt-5 mb-0`}>Pedido enviado</h2>
        <p className={`${t.body3} mt-3 text-[#4A3F38]`}>
          Recebemos o pedido de <strong className="text-[#190701]">{SPACE_HOST}/{done.slug}</strong>. A aprovação leva até{" "}
          {APPROVAL_DAYS} dias, e avisamos em <strong className="text-[#190701]">{done.email}</strong> quando o espaço estiver pronto.
        </p>
        <Link href="/" className={`${t.buttonSm} mt-6 inline-block rounded-full text-[#B4532A] underline underline-offset-4 ${focus}`}>
          Voltar para a página inicial
        </Link>
      </div>
    );
  }

  const slugMsg =
    shown("slug") ??
    (slugStatus.state === "bad" ? slugStatus.message : undefined);
  const slugHint =
    slugStatus.state === "checking" ? (
      "Conferindo se está livre…"
    ) : slugStatus.state === "ok" ? (
      <span className="text-[#1F7A55]">✓ Disponível</span>
    ) : (
      "É o endereço do seu site e do seu espaço. Letras minúsculas, números e hífens."
    );

  const socialGroupError =
    shown("instagram") === REQUIRED_SOCIAL_MESSAGE || shown("tiktok") === REQUIRED_SOCIAL_MESSAGE ? REQUIRED_SOCIAL_MESSAGE : undefined;

  const border = (f: Field, extra?: string) => (shown(f) || (f === "slug" && slugMsg) ? "border-[#C9623F]" : extra ?? "border-[#D5CDC2]");

  return (
    <form noValidate onSubmit={submit} className="rounded-3xl border border-[#E2DCD2] bg-white p-6 md:p-10">
      <div className="grid gap-6">
        <FieldShell id={id("slug")} label="Endereço do seu espaço" hint={slugHint} error={slugMsg}>
          <div
            className={`flex items-stretch overflow-hidden rounded-xl border bg-white transition-colors duration-200 focus-within:border-[#190701] focus-within:ring-2 focus-within:ring-[#B4532A]/40 ${border("slug")}`}
          >
            <span className={`${t.body3} flex items-center border-r border-[#E2DCD2] bg-[#F7F6F2] px-3 text-[#7A6E66] select-none`} aria-hidden>
              {SPACE_HOST}/
            </span>
            <input
              id={id("slug")}
              name="slug"
              value={values.slug}
              onChange={e => set("slug", e.target.value)}
              onBlur={() => blur("slug")}
              placeholder="sua-marca"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(slugMsg)}
              aria-describedby={`${id("slug")}-msg`}
              className={`${t.body3} min-w-0 flex-1 bg-transparent px-3 py-3 text-[#190701] placeholder:text-[#A79C93] outline-none`}
            />
          </div>
        </FieldShell>

        <div className="grid gap-6 md:grid-cols-2">
          <FieldShell id={id("name")} label="Nome completo" error={shown("name")}>
            <input
              id={id("name")}
              name="name"
              value={values.name}
              onChange={e => set("name", e.target.value)}
              onBlur={() => blur("name")}
              autoComplete="name"
              aria-invalid={Boolean(shown("name"))}
              aria-describedby={`${id("name")}-msg`}
              className={`${inputBase} ${border("name")}`}
            />
          </FieldShell>
          <FieldShell id={id("email")} label="E-mail" hint="É com ele que você vai entrar." error={shown("email")}>
            <input
              id={id("email")}
              name="email"
              type="email"
              inputMode="email"
              value={values.email}
              onChange={e => set("email", e.target.value)}
              onBlur={() => blur("email")}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={Boolean(shown("email"))}
              aria-describedby={`${id("email")}-msg`}
              className={`${inputBase} ${border("email")}`}
            />
          </FieldShell>
          <FieldShell id={id("phone")} label="Telefone" error={shown("phone")}>
            <input
              id={id("phone")}
              name="phone"
              type="tel"
              inputMode="tel"
              value={values.phone}
              onChange={e => set("phone", e.target.value)}
              onBlur={() => blur("phone")}
              placeholder="(11) 91234-5678"
              autoComplete="tel-national"
              aria-invalid={Boolean(shown("phone"))}
              aria-describedby={`${id("phone")}-msg`}
              className={`${inputBase} ${border("phone")}`}
            />
          </FieldShell>
          <FieldShell id={id("document")} label="CPF ou CNPJ" error={shown("document")}>
            <input
              id={id("document")}
              name="document"
              inputMode="numeric"
              value={values.document}
              onChange={e => set("document", e.target.value)}
              onBlur={() => blur("document")}
              autoComplete="off"
              aria-invalid={Boolean(shown("document"))}
              aria-describedby={`${id("document")}-msg`}
              className={`${inputBase} ${border("document")}`}
            />
          </FieldShell>
          <div className="md:col-span-2">
          <FieldShell id={id("address")} label="Endereço" optional error={shown("address")}>
            <input
              id={id("address")}
              name="address"
              value={values.address}
              onChange={e => set("address", e.target.value)}
              onBlur={() => blur("address")}
              autoComplete="street-address"
              placeholder="Rua, número, cidade e estado"
              aria-describedby={`${id("address")}-msg`}
              className={`${inputBase} ${border("address")}`}
            />
          </FieldShell>
          </div>
        </div>

        <fieldset className="m-0 grid gap-4 border-0 p-0" aria-describedby={`${uid}-social-msg`}>
          <legend className={`${t.title4} mb-1 p-0 text-[#190701]`}>Redes sociais</legend>
          {socialGroupError ? (
            <p id={`${uid}-social-msg`} role="alert" className={`${t.body6} m-0 -mt-1 text-[#A23A1B]`}>
              {socialGroupError}
            </p>
          ) : (
            <p id={`${uid}-social-msg`} className={`${t.body6} m-0 -mt-1 text-[#7A6E66]`}>
              {REQUIRED_SOCIAL_MESSAGE} As outras são opcionais.
            </p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            {SOCIAL_FIELDS.map(f => {
              const ownError = shown(f.key) && shown(f.key) !== REQUIRED_SOCIAL_MESSAGE ? shown(f.key) : undefined;
              return (
                <div key={f.key}>
                  <label htmlFor={id(f.key)} className={`${t.caption4} mb-1.5 block text-[#4A3F38]`}>
                    {f.label}
                  </label>
                  <div
                    className={`flex items-stretch overflow-hidden rounded-xl border bg-white transition-colors duration-200 focus-within:border-[#190701] focus-within:ring-2 focus-within:ring-[#B4532A]/40 ${border(f.key)}`}
                  >
                    {f.kind === "handle" && (
                      <span className={`${t.body3} flex items-center pl-4 text-[#7A6E66] select-none`} aria-hidden>
                        @
                      </span>
                    )}
                    <input
                      id={id(f.key)}
                      name={f.key}
                      value={values[f.key]}
                      onChange={e => set(f.key, f.kind === "handle" ? e.target.value.replace(/^@+/, "") : e.target.value)}
                      onBlur={() => blur(f.key)}
                      placeholder={"placeholder" in f ? f.placeholder : undefined}
                      inputMode={f.kind === "url" ? "url" : undefined}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={Boolean(shown(f.key))}
                      aria-describedby={ownError ? `${id(f.key)}-msg` : `${uid}-social-msg`}
                      className={`${t.body3} min-w-0 flex-1 bg-transparent py-3 pr-4 ${f.kind === "handle" ? "pl-1" : "pl-4"} text-[#190701] placeholder:text-[#A79C93] outline-none`}
                    />
                  </div>
                  {ownError && (
                    <p id={`${id(f.key)}-msg`} role="alert" className={`${t.body6} mt-1.5 mb-0 text-[#A23A1B]`}>
                      {ownError}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        {/* Honeypot: hidden from people and assistive tech. */}
        <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Site
            <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        {formError && (
          <p role="alert" className={`${t.body6} m-0 rounded-xl bg-[#F3E2D6] px-4 py-3 text-[#7A2E14]`}>
            {formError}
          </p>
        )}

        <div className="flex flex-col gap-4 border-t border-[#E2DCD2] pt-6 md:flex-row md:items-center md:justify-between">
          <p className={`${t.body6} m-0 max-w-md text-[#7A6E66]`}>
            Ao enviar, você concorda com os{" "}
            <Link href="/termos" className={`rounded text-[#4A3F38] underline underline-offset-2 ${focus}`}>
              termos de uso
            </Link>{" "}
            e a{" "}
            <Link href="/privacidade" className={`rounded text-[#4A3F38] underline underline-offset-2 ${focus}`}>
              política de privacidade
            </Link>
            .
          </p>
          <button type="submit" disabled={sending} className={`${primaryButton} shrink-0 disabled:cursor-wait disabled:opacity-70`}>
            {sending ? "Enviando…" : "Enviar pedido"}
          </button>
        </div>
      </div>
    </form>
  );
}
