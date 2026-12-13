"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ease, PEDIR_ESPACO_HREF, PEDIR_ESPACO_LABEL, primaryButton, secondaryLink, t } from "./styles";

const LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#recursos", label: "Recursos" },
  { href: "#perguntas", label: "Perguntas" },
];

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-comas-ink";

/** Floating translucent bar; on phones a full height menu whose links arrive one after another (skill B7). */
export default function LandingNav() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className="fixed inset-x-0 top-4 z-40 flex justify-center px-4">
        <nav
          aria-label="Principal"
          className="flex w-full max-w-5xl items-center justify-between gap-4 rounded-full border border-comas-border bg-comas-bg/75 py-2 pr-2 pl-4 backdrop-blur-xl"
        >
          <Link href="/comas" aria-current="page" className={`flex items-center gap-2 rounded-full ${focus}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static brand mark */}
            <img src="/logo-mark.svg" alt="" width={24} height={24} className="size-6" />
            <span className={`${t.title3} whitespace-nowrap`}>Dot Comas</span>
          </Link>
          <ul className="m-0 hidden list-none items-center gap-1 p-0 md:flex">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className={secondaryLink}>
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <Link href="/admin/login" className={secondaryLink}>
                Entrar
              </Link>
            </li>
          </ul>
          <span className="hidden md:block">
            <a href={PEDIR_ESPACO_HREF} className={`${primaryButton} !px-4 !py-2 !text-sm`}>
              {PEDIR_ESPACO_LABEL}
            </a>
          </span>
          <button
            type="button"
            aria-label={open ? "Fechar menu" : "Abrir menu"}
            aria-expanded={open}
            aria-controls="menu-celular"
            onClick={() => setOpen((v) => !v)}
            className={`relative size-10 rounded-full bg-comas-ink text-comas-bg md:hidden ${focus}`}
          >
            <span
              className={`absolute top-1/2 left-1/2 h-0.5 w-4 -translate-x-1/2 bg-current transition-transform duration-500 ${ease} ${open ? "rotate-45" : "-translate-y-1"}`}
            />
            <span
              className={`absolute top-1/2 left-1/2 h-0.5 w-4 -translate-x-1/2 bg-current transition-transform duration-500 ${ease} ${open ? "-rotate-45" : "translate-y-1"}`}
            />
          </button>
        </nav>
      </header>

      <div
        id="menu-celular"
        hidden={!open}
        className="fixed inset-0 z-30 bg-comas-bg/95 px-6 pt-24 pb-10 backdrop-blur-2xl md:hidden"
      >
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {[...LINKS, { href: "/admin/login", label: "Entrar" }].map((l, i) => (
            <li
              key={l.href}
              style={{ animationDelay: `${Math.min(i * 60, 400)}ms` }}
              className="motion-safe:animate-[comas-menu-in_500ms_cubic-bezier(0.22,1,0.36,1)_both]"
            >
              <a href={l.href} onClick={() => setOpen(false)} className={`${t.heading3} block rounded-lg py-2 text-comas-ink ${focus}`}>
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <a
          href={PEDIR_ESPACO_HREF}
          onClick={() => setOpen(false)}
          className={`${primaryButton} mt-8 motion-safe:animate-[comas-menu-in_500ms_cubic-bezier(0.22,1,0.36,1)_both]`}
          style={{ animationDelay: "240ms" }}
        >
          {PEDIR_ESPACO_LABEL}
        </a>
      </div>
    </>
  );
}
