import type { SiteDocumentV2 } from "./schema";

export type SiteMutationAction = "save_draft" | "publish" | "unpublish" | "discard_draft";

export type ReconcileServerMutationInput = {
  action: SiteMutationAction;
  currentDoc: SiteDocumentV2;
  serverDoc: SiteDocumentV2;
  dirtyAtStart: boolean;
  currentDirty: boolean;
  editVersionAtStart?: number;
  currentEditVersion: number;
  forceSyncDoc?: boolean;
};

export type ReconcileServerMutationResult = {
  doc: SiteDocumentV2;
  dirty: boolean;
  syncedWithServer: boolean;
};

/**
 * Reconciles a completed server mutation with local editor edits.
 * Specifically ensures `unpublish` never discards unsaved dirty edits or in-flight typing.
 */
export function reconcileServerMutationState(
  input: ReconcileServerMutationInput,
): ReconcileServerMutationResult {
  if (input.forceSyncDoc) {
    return {
      doc: input.serverDoc,
      dirty: false,
      syncedWithServer: true,
    };
  }

  const hadInFlightEdits =
    input.editVersionAtStart !== undefined && input.currentEditVersion !== input.editVersionAtStart;

  if (input.action === "unpublish") {
    if (input.dirtyAtStart || input.currentDirty || hadInFlightEdits) {
      return {
        doc: input.currentDoc,
        dirty: true,
        syncedWithServer: false,
      };
    }
    return {
      doc: input.serverDoc,
      dirty: false,
      syncedWithServer: true,
    };
  }

  if (hadInFlightEdits) {
    return {
      doc: input.currentDoc,
      dirty: true,
      syncedWithServer: false,
    };
  }

  return {
    doc: input.serverDoc,
    dirty: false,
    syncedWithServer: true,
  };
}
