import type { DocumentContent, DocumentWrite } from "./model";

type Snapshot = { content: DocumentContent; revision: string };
export type SaveStatus = { state: "saving" | "saved" } | { state: "failed"; message: string; conflict: boolean };

export function createDocumentSaver({
  initial, read, send, onSaved, onStatus,
}: {
  initial: Snapshot;
  read: () => DocumentContent;
  send: (write: DocumentWrite) => Promise<unknown>;
  onSaved: (snapshot: Snapshot) => void;
  onStatus: (status: SaveStatus) => void;
}) {
  let saved = initial;
  let attempt: Snapshot | undefined;
  let inFlight: Promise<boolean> | undefined;

  async function flush() {
    onStatus({ state: "saving" });
    try {
      while (attempt || read() !== saved.content) {
        attempt ??= { content: read(), revision: crypto.randomUUID() };
        await send({ ...attempt.content, baseRevision: saved.revision, revision: attempt.revision });
        saved = attempt;
        attempt = undefined;
        onSaved(saved);
      }
      onStatus({ state: "saved" });
      return true;
    } catch (error) {
      const status = (error as { status?: number } | null)?.status;
      // Other failures may have happened after the write committed. Retry its revision before sending later edits.
      if (status && status < 500) attempt = undefined;
      onStatus({
        state: "failed",
        message: status && error instanceof Error ? error.message : "Confira a conexão e tente novamente.",
        conflict: status === 409,
      });
      return false;
    }
  }

  return () => {
    inFlight ??= flush().finally(() => { inFlight = undefined; });
    return inFlight;
  };
}
