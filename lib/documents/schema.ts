import { BlockNoteSchema, defaultStyleSpecs } from "@blocknote/core";
import { writingBlocks, writingStyles } from "@/lib/admin/blockEditorSchema";

export const documentSchema = BlockNoteSchema.create({
  blockSpecs: writingBlocks,
  styleSpecs: { ...writingStyles, underline: defaultStyleSpecs.underline },
});
