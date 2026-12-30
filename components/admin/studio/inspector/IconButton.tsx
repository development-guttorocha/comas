"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";
import st from "../studioEditor.module.css";

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "title"> & {
  /** Nome lido pelo leitor de tela; precisa ser único no painel. */
  label: string;
  /** Texto do balão de ajuda (hover e foco). Sem ele, o balão repete o `label`. */
  tip?: string;
  /** Liga `aria-pressed` (botão de ligar/desligar). */
  pressed?: boolean;
  /** Mantém o foco no campo de texto ao clicar (a seleção da palavra não se perde). */
  keepFocus?: boolean;
  tone?: "danger";
  children: ReactNode;
};

/** Botão só com ícone do painel de texto: `aria-label` único, balão de ajuda e estado por `aria-pressed`. */
export function IconButton({ label, tip, pressed, keepFocus, tone, children, className, onMouseDown, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      className={`${st.iconBtn}${className ? ` ${className}` : ""}`}
      aria-label={label}
      aria-pressed={pressed}
      data-tip={tip ?? label}
      data-tone={tone}
      onMouseDown={event => {
        if (keepFocus) event.preventDefault();
        onMouseDown?.(event);
      }}
    >
      {children}
    </button>
  );
}
