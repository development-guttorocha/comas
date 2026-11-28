"use client";

import { useState } from "react";

export default function ConnectButton() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function connect() {
    setLoading(true);
    setMessage("");
    try {
      const response = await fetch("/api/social/zernio/connect", { method: "POST", cache: "no-store" });
      const data = await response.json();
      if (response.ok && typeof data.authUrl === "string") {
        window.location.assign(data.authUrl);
        return;
      }
      setMessage(response.status === 402
        ? "A Zernio exige habilitação de faturamento neste workspace."
        : "Não foi possível iniciar a conexão. Recarregue a página e tente de novo.");
    } catch {
      setMessage("Não foi possível iniciar a conexão. Tente de novo.");
    }
    setLoading(false);
  }

  return (
    <>
      <button type="button" onClick={connect} disabled={loading} className="rounded-lg border px-4 py-2 font-medium">
        {loading ? "Abrindo autorização…" : "Conectar Instagram"}
      </button>
      {message && <p role="alert">{message}</p>}
    </>
  );
}
