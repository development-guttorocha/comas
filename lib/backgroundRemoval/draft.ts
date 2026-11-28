export type BackgroundDraft = { original: File; png: Blob };

export async function readBackgroundDraft(): Promise<BackgroundDraft | undefined> {
  return withStore("readonly", store => store.get("latest"));
}

export async function writeBackgroundDraft(draft: BackgroundDraft | undefined): Promise<void> {
  if (draft) await withStore("readwrite", store => store.put(draft, "latest"));
  else await withStore("readwrite", store => store.delete("latest"));
}

async function withStore<T>(mode: IDBTransactionMode, operation: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("comas-background-removal", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("draft");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction("draft", mode);
      const request = operation(transaction.objectStore("draft"));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}
