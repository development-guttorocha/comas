import { defaultBlockSpecs, defaultStyleSpecs } from "@blocknote/core";

export const writingBlocks = {
  paragraph: defaultBlockSpecs.paragraph,
  heading: defaultBlockSpecs.heading,
  bulletListItem: defaultBlockSpecs.bulletListItem,
  numberedListItem: defaultBlockSpecs.numberedListItem,
  image: defaultBlockSpecs.image,
};

export const writingStyles = {
  bold: defaultStyleSpecs.bold,
  italic: defaultStyleSpecs.italic,
  strike: defaultStyleSpecs.strike,
  code: defaultStyleSpecs.code,
};
