import type { SVGProps } from "react";

/** Line icons for the admin, 24px grid, drawn with the current colour. */
function Icon({ children, style, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      style={{ flexShrink: 0, ...style }}
      {...props}
    >
      {children}
    </svg>
  );
}

export const GridIcon = () => <Icon><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></Icon>;
export const GlobeIcon = () => <Icon><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.4 2.5 3.5 5.3 3.5 8.5s-1.1 6-3.5 8.5c-2.4-2.5-3.5-5.3-3.5-8.5s1.1-6 3.5-8.5Z" /></Icon>;
export const ExternalIcon = () => <Icon><path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" /></Icon>;
export const PlusIcon = () => <Icon><path d="M12 5v14M5 12h14" /></Icon>;
export const UpIcon = () => <Icon><path d="m6 15 6-6 6 6" /></Icon>;
export const DownIcon = () => <Icon><path d="m6 9 6 6 6-6" /></Icon>;
export const TrashIcon = () => <Icon><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></Icon>;
export const CopyIcon = () => <Icon><rect x="8" y="8" width="11" height="11" rx="2" /><path d="M16 8V6a1 1 0 0 0-1-1H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h2" /></Icon>;
export const ArrowIcon = () => <Icon><path d="M5 12h14M13 6l6 6-6 6" /></Icon>;
export const SearchIcon = () => <Icon><circle cx="11" cy="11" r="6" /><path d="m20 20-4.5-4.5" /></Icon>;
export const CloseIcon = () => <Icon><path d="M6 6l12 12M18 6 6 18" /></Icon>;
export const UploadIcon = () => <Icon><path d="M12 16V4M7 9l5-5 5 5M5 20h14" /></Icon>;
export const AlertIcon = () => <Icon><path d="M12 9v4M12 17h.01" /><path d="M10.3 4.5 3 18a2 2 0 0 0 1.7 3h14.6a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" /></Icon>;
export const SparkIcon = () => <Icon><path d="M12 4v4M12 16v4M4 12h4M16 12h4M6.5 6.5l2.5 2.5M15 15l2.5 2.5M6.5 17.5 9 15M15 9l2.5-2.5" /></Icon>;
export const SectionIcon = () => <Icon><path d="M5 6h14M5 12h9M5 18h11" /></Icon>;
export const BlockIcon = () => <Icon><rect x="4" y="5" width="16" height="14" rx="2" /><path d="M9 5v14" /></Icon>;
export const TextIcon = () => <Icon><path d="M5 6h14M12 6v13" /></Icon>;
export const ImageIcon = () => <Icon><rect x="4" y="5" width="16" height="14" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m20 16-4.5-4.5L7 19" /></Icon>;
export const ImagesIcon = () => <Icon><rect x="3" y="6" width="8" height="12" rx="1.5" /><rect x="13" y="6" width="8" height="12" rx="1.5" /></Icon>;
export const EmbedIcon = () => <Icon><path d="m9 8-4 4 4 4M15 8l4 4-4 4" /></Icon>;
export const DividerIcon = () => <Icon><path d="M4 12h16" /></Icon>;
export const SpaceIcon = () => <Icon><path d="M6 9v6h12V9" /></Icon>;
export const CodeIcon = () => <Icon><path d="M8 4H6a1 1 0 0 0-1 1v5l-2 2 2 2v5a1 1 0 0 0 1 1h2M16 4h2a1 1 0 0 1 1 1v5l2 2-2 2v5a1 1 0 0 1-1 1h-2" /></Icon>;
export const PagesIcon = () => <Icon><path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20z" /><path d="M14 3.5V8h4M10 12h5M10 15.5h5" /></Icon>;
export const HomeIcon = () => <Icon><path d="M4 11.5 12 5l8 6.5" /><path d="M6.5 10v9h11v-9" /></Icon>;
export const ServicesIcon = () => <Icon><rect x="3.5" y="7.5" width="17" height="12" rx="2" /><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17" /></Icon>;
export const PlayIcon = () => <Icon><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="m10.5 9.5 4 2.5-4 2.5z" /></Icon>;
export const ClockIcon = () => <Icon><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></Icon>;
export const CalendarIcon = () => <Icon><rect x="4" y="6" width="16" height="14" rx="2" /><path d="M8 4v4m8-4v4M4 11h16m-12 4h3" /></Icon>;
export const GearIcon = () => <Icon><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6" /></Icon>;
export const InboxIcon = () => <Icon><path d="M4 13.5 6.2 6a1.5 1.5 0 0 1 1.4-1h8.8a1.5 1.5 0 0 1 1.4 1L20 13.5V18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z" /><path d="M4 13.5h4.5l1.2 2h4.6l1.2-2H20" /></Icon>;
export const KeyIcon = () => <Icon><circle cx="8" cy="15" r="3.5" /><path d="m10.5 12.5 8-8M15.5 7.5l2.5 2.5M17.5 5.5l2 2" /></Icon>;
export const CheckIcon =() => <Icon><path d="m5 12 5 5 9-10" /></Icon>;

export function LogoMark() {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static brand mark
    <img
      src="/brand/izibizi-icon.png"
      alt=""
      width={30}
      height={30}
      style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
    />
  );
}
export const StarIcon = ({ filled }: { filled?: boolean }) => <Icon fill={filled ? "currentColor" : "none"}><path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.3l-4.8 2.6.9-5.4-3.9-3.8 5.4-.8Z" /></Icon>;
export const MoreIcon = () => <Icon><path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={2.6} /></Icon>;
export const ArchiveIcon = () => <Icon><rect x="4" y="5" width="16" height="4" rx="1" /><path d="M5.5 9v9a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9M10 13h4" /></Icon>;
export const BarChartIcon = () => <Icon><path d="M4 20h16M7 16v-5M12 16V6M17 16v-8" /></Icon>;
export const MailIcon = () => <Icon><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="m4.5 7 7.5 5.5L19.5 7" /></Icon>;
export const MessageIcon = () => <Icon><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H10l-4.2 3.4A.5.5 0 0 1 5 18v-11.5Z" /><path d="M8.5 8.5h7M8.5 11.5h4.5" /></Icon>;
export const UndoIcon = () => <Icon><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></Icon>;
export const RedoIcon = () => <Icon><path d="m15 14 5-5-5-5" /><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" /></Icon>;
export const ArrowLeftIcon = () => <Icon><path d="M19 12H5M11 6l-6 6 6 6" /></Icon>;
export const ArrowRightIcon = () => <Icon><path d="M5 12h14M13 6l6 6-6 6" /></Icon>;
export const ChevronLeftIcon = () => <Icon><path d="m15 6-6 6 6 6" /></Icon>;
export const ChevronRightIcon = () => <Icon><path d="m9 6 6 6-6 6" /></Icon>;
export const MicIcon = () => <Icon><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5v3.5M9 21h6" /></Icon>;
export const LinkIcon = () => <Icon><path d="M10 13a4.5 4.5 0 0 0 6.4 0l2.1-2.1a4.5 4.5 0 0 0-6.4-6.4L10.8 5.8M14 11a4.5 4.5 0 0 0-6.4 0l-2.1 2.1a4.5 4.5 0 0 0 6.4 6.4l1.3-1.3" /></Icon>;
export const EyeIcon = () => <Icon><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.5" /></Icon>;
export const EyeOffIcon = () => <Icon><path d="M3 3l18 18M10.6 6.2A9.8 9.8 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-3 3.9M6.7 8.4A16.5 16.5 0 0 0 2.5 12s3.5 6 9.5 6a9.7 9.7 0 0 0 4.3-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></Icon>;
export const GripIcon = () => <Icon><circle cx="9" cy="6" r="1" fill="currentColor" /><circle cx="15" cy="6" r="1" fill="currentColor" /><circle cx="9" cy="12" r="1" fill="currentColor" /><circle cx="15" cy="12" r="1" fill="currentColor" /><circle cx="9" cy="18" r="1" fill="currentColor" /><circle cx="15" cy="18" r="1" fill="currentColor" /></Icon>;
export const PaletteIcon = () => <Icon><path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.4 0 2-.9 2-2 0-.6-.2-1.1-.6-1.5-.3-.4-.5-.9-.5-1.5 0-1.1.9-2 2-2h2.2a3.4 3.4 0 0 0 3.4-3.4C20.5 6.4 16.7 3.5 12 3.5Z" /><circle cx="7.5" cy="10.5" r="1" fill="currentColor" /><circle cx="10.5" cy="7.5" r="1" fill="currentColor" /><circle cx="14.5" cy="7.5" r="1" fill="currentColor" /></Icon>;

/*
 * Ícones do painel de texto do Estúdio. Desenhos do Lucide (lucide.dev, licença ISC),
 * com o traço e o tamanho dos outros ícones do admin.
 */
export const AlignLeftIcon = () => <Icon><path d="M21 6H3M15 12H3M17 18H3" /></Icon>;
export const AlignCenterIcon = () => <Icon><path d="M21 6H3M17 12H7M19 18H5" /></Icon>;
export const AlignRightIcon = () => <Icon><path d="M21 6H3M21 12H9M21 18H7" /></Icon>;
export const AlignJustifyIcon = () => <Icon><path d="M3 6h18M3 12h18M3 18h18" /></Icon>;
export const SpaceBetweenIcon = () => <Icon><rect width="6" height="14" x="3" y="5" rx="2" /><rect width="6" height="10" x="15" y="7" rx="2" /><path d="M3 2v20M21 2v20" /></Icon>;
export const BoldIcon = () => <Icon><path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" /></Icon>;
export const ItalicIcon = () => <Icon><path d="M19 4h-9M14 20H5M15 4 9 20" /></Icon>;
export const StrikethroughIcon = () => <Icon><path d="M16 4H9a3 3 0 0 0-2.83 4M14 12a4 4 0 0 1 0 8H6M4 12h16" /></Icon>;
export const HighlighterIcon = () => <Icon><path d="m9 11-6 6v3h9l3-3" /><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4" /></Icon>;
export const BaselineIcon = () => <Icon><path d="M4 20h16M6 16l6-12 6 12M8 12h8" /></Icon>;
export const CaseUpperIcon = () => <Icon><path d="m3 15 4-8 4 8M4 13h6M15 11h4.5a2 2 0 0 1 0 4H15V7h4a2 2 0 0 1 0 4" /></Icon>;
export const PenLineIcon = () => <Icon><path d="M12 20h9" /><path d="M16.38 3.62a1 1 0 0 1 3 3L7.37 18.64a2 2 0 0 1-.86.5l-2.87.84a.5.5 0 0 1-.62-.62l.84-2.87a2 2 0 0 1 .5-.85z" /></Icon>;
export const MinusIcon = () => <Icon><path d="M5 12h14" /></Icon>;
export const InfoIcon = () => <Icon><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></Icon>;
export const LineHeightIcon = () => <Icon><path d="m21 16-4 4-4-4M17 20V4M3 8l4-4 4 4M7 4v16" /></Icon>;
export const LetterSpacingIcon = () => <Icon><path d="m18 8 4 4-4 4M2 12h20M6 8l-4 4 4 4" /></Icon>;
export const ChevronDownIcon = () => <Icon><path d="m6 9 6 6 6-6" /></Icon>;
