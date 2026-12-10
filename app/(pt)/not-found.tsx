import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f7f5f3] px-6 py-16 text-center text-[#1a1816]">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7a726a]">
        Erro 404
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
        Página não encontrada
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#5c554e]">
        Este endereço não existe ou foi movido.
      </p>
      <div className="mt-7 flex items-center gap-3">
        <Link
          href="/"
          className="rounded-full bg-[#1a1816] px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          Voltar ao início
        </Link>
        <Link
          href="/admin"
          className="rounded-full border border-[#d9d3cc] bg-white px-5 py-2.5 text-sm font-medium text-[#1a1816] transition hover:bg-[#f1ede9]"
        >
          Abrir estúdio
        </Link>
      </div>
    </main>
  );
}
