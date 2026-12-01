"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { ArrowIcon, CalendarIcon, CloseIcon, GearIcon, GridIcon, ImageIcon, KeyIcon, LogoMark, MessageIcon, MoreIcon, PagesIcon, PlayIcon } from "./icons";
import AdminAuthGate, { getCachedEmail, logoutAdminSession } from "./AdminAuthGate";
import AdminLock, { LockButton } from "./AdminLock";
import CreatorFeedbackDialog from "./CreatorFeedbackDialog";
import styles from "./admin.module.css";

export type Crumb = { label: string; href?: string };

const NAV: Array<{ href: string; label: string; icon: ReactNode; match: string[] }> = [
  { href: "/admin/estudio", label: "Meus posts", icon: <PagesIcon />, match: ["/admin/estudio"] },
  { href: "/admin/calendario", label: "Calendário", icon: <CalendarIcon />, match: ["/admin/calendario"] },
  { href: "/admin/documentos", label: "Documentos", icon: <PagesIcon />, match: ["/admin/documentos"] },
  { href: "/admin/reels", label: "Vídeos", icon: <PlayIcon />, match: ["/admin/reels"] },
  { href: "/admin/midia", label: "Fotos", icon: <ImageIcon />, match: ["/admin/midia", "/admin/galeria"] },
  { href: "/admin/marca", label: "Identidade", icon: <GearIcon />, match: ["/admin/marca"] },
];

const within = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);
const currentArea = (pathname: string) => NAV.find(item => item.match.some(href => within(pathname, href)))?.href;

const compactNavigation = "(max-width: 760px)";

// Some mobile browsers resize only the visual viewport when the keyboard opens.
function useVisualViewport(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const frame = ref.current;
    const viewport = window.visualViewport;
    if (!frame || !viewport) return;

    const update = () => {
      if (viewport.scale !== 1) {
        frame.style.removeProperty("--admin-height");
        frame.style.removeProperty("--admin-offset");
        return;
      }
      frame.style.setProperty("--admin-height", `${viewport.height}px`);
      frame.style.setProperty("--admin-offset", `${viewport.offsetTop}px`);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [ref]);
}

/** The admin frame: simple navigation on the left, or full-bleed immersive mode inside the Studio editor. */
export default function AdminShell({
  crumbs,
  actions,
  immersive = false,
  children,
}: {
  crumbs: Crumb[];
  actions?: ReactNode;
  immersive?: boolean;
  children: ReactNode;
}) {
  return (
    <AdminAuthGate>
      <AdminFrame crumbs={crumbs} actions={actions} immersive={immersive}>{children}</AdminFrame>
    </AdminAuthGate>
  );
}

function AdminFrame({ crumbs, actions, immersive, children }: Parameters<typeof AdminShell>[0]) {
  const pathname = usePathname() ?? "";
  const current = currentArea(pathname);
  const [signingOut, setSigningOut] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const navigationRef = useRef<HTMLDialogElement>(null);
  const email = getCachedEmail();

  useVisualViewport(frameRef);

  useEffect(() => {
    const dialog = navigationRef.current;
    const compact = window.matchMedia(compactNavigation);
    const closeOnWide = () => {
      if (!compact.matches) dialog?.close();
    };
    compact.addEventListener("change", closeOnWide);
    return () => compact.removeEventListener("change", closeOnWide);
  }, []);

  useEffect(() => {
    navigationRef.current?.close();
  }, [pathname]);

  if (immersive) {
    return (
        <div ref={frameRef} className={`${styles.app} ${styles.immersiveApp}`}>
          <main id="admin-main" tabIndex={-1} className={`${styles.main} ${styles.immersiveMain}`}>
            {children}
          </main>
          <AdminLock />
        </div>
    );
  }

  const closeNavigation = () => navigationRef.current?.close();
  const navigation = (
    <>
          <Link href="/admin/estudio" className={styles.brand} onNavigate={closeNavigation}><span className={styles.logo}><LogoMark /></span><span className={styles.navLabel}>Dot Comas</span></Link>
          {NAV.map(item => (
            <Link key={item.href} href={item.href} className={styles.railButton} onNavigate={closeNavigation} aria-current={current === item.href ? "page" : undefined}>
              {item.icon}<span className={styles.navLabel}>{item.label}</span>
            </Link>
          ))}
          <span className={styles.railSpacer} />
          <button
            type="button"
            className={styles.railButton}
            title="Falar com o criador · Feedback ou ajuda"
            onClick={() => {
              closeNavigation();
              setFeedbackOpen(true);
            }}
          >
            <MessageIcon /><span className={styles.navLabel}>Feedback</span>
          </button>
          <Link href="/admin/carrosseis" className={styles.railButton} onNavigate={closeNavigation} aria-current={within(pathname, "/admin/carrosseis") ? "page" : undefined}>
            <GridIcon /><span className={styles.navLabel}>Modo formulário</span>
          </Link>
          <Link href="/admin/chaves" className={styles.railButton} onNavigate={closeNavigation} aria-current={within(pathname, "/admin/chaves") ? "page" : undefined}><KeyIcon /><span className={styles.navLabel}>Conexões</span></Link>
          <LockButton onLock={closeNavigation} />
          <button
            type="button"
            className={styles.railButton}
            title={email ? `Sair (${email})` : "Sair da sessão"}
            disabled={signingOut}
            aria-busy={signingOut || undefined}
            onClick={() => {
              setSigningOut(true);
              void logoutAdminSession();
            }}
          >
            <CloseIcon /><span className={styles.navLabel}>{signingOut ? "Saindo…" : "Sair"}</span>
          </button>
    </>
  );

  return (
      <div ref={frameRef} className={styles.app}>
        <a href="#admin-main" className={styles.skipLink}>Pular para o conteúdo</a>
        <nav className={styles.rail} aria-label="Menu principal">{navigation}</nav>
        <header className={styles.top}>
          <button
            type="button"
            className={styles.navToggle}
            aria-controls="admin-navigation"
            aria-expanded={navigationOpen}
            onClick={() => {
              navigationRef.current?.showModal();
              setNavigationOpen(true);
            }}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            Menu
          </button>
          <nav className={styles.crumbs} aria-label="Você está em">
            {crumbs.map((crumb, i) => (
              <span key={i} className={styles.crumbs}>
                {i > 0 ? <span className={styles.crumbSep} aria-hidden>›</span> : null}
                {crumb.href && i < crumbs.length - 1 ? <Link href={crumb.href}>{crumb.label}</Link> : <span aria-current="page">{crumb.label}</span>}
              </span>
            ))}
          </nav>
          {actions ? <TopActions key={pathname}>{actions}</TopActions> : null}
        </header>
        <dialog ref={navigationRef} id="admin-navigation" className={styles.navDialog} aria-labelledby="admin-navigation-title" onClose={() => setNavigationOpen(false)} onClick={event => {
          if (event.target === event.currentTarget) closeNavigation();
        }}>
          <div className={styles.navDialogContent}>
            <div className={styles.navDialogHeader}>
              <h2 id="admin-navigation-title">Menu principal</h2>
              <button type="button" className={styles.navToggle} aria-label="Fechar menu principal" onClick={closeNavigation}><CloseIcon /></button>
            </div>
            <nav aria-label="Menu principal">{navigation}</nav>
          </div>
        </dialog>
        <main id="admin-main" tabIndex={-1} className={styles.main}>{children}</main>
        <AdminLock />
        <CreatorFeedbackDialog open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
      </div>
  );
}

/**
 * The page's actions. On a narrow screen (≤900px) they fold behind one "⋯" button and open as a menu,
 * which stays open while one of its dialogs (Publicar o site) is open.
 */
function TopActions({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const dialogOpen = () => !!box.current?.querySelector("dialog[open]");
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (dialogOpen() || box.current?.contains(target) || toggle.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || dialogOpen()) return;
      setOpen(false);
      toggle.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open]);

  return (
    <>
      <button ref={toggle} type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton} ${styles.moreActions}`} aria-label="Ações da página" aria-expanded={open} aria-controls="admin-top-actions" onClick={() => setOpen(v => !v)}><MoreIcon /></button>
      <div ref={box} id="admin-top-actions" className={styles.topActions} data-open={open || undefined}>{children}</div>
    </>
  );
}

/** Mídia: the files, and Figma, the way screens come in. */
export const MEDIA_TABS = [{ href: "/admin/midia", label: "Arquivos" }, { href: "/admin/midia/figma", label: "Figma" }];

/** Tabs between the screens of one area (Home: texts and the belt), as links. */
export function AreaTabs({ tabs }: { tabs: Array<{ href: string; label: string }> }) {
  const pathname = usePathname() ?? "";
  return (
    <nav className={styles.tabs} aria-label="Seções desta área">
      {tabs.map(tab => <Link key={tab.href} href={tab.href} className={styles.tab} aria-selected={pathname === tab.href}>{tab.label}</Link>)}
    </nav>
  );
}

/** An area's list of screens (Site): one row per screen, the whole row a link, in titled groups. */
export function AreaIndex({ title, subtitle, sections }: { title: string; subtitle: string; sections: Array<{ title: string; id?: string; items: Array<{ href: string; label: string; description: string; meta?: string }> }> }) {
  return (
    <AdminShell crumbs={[{ label: title }]}>
      <div className={styles.sheet}>
        <div className={styles.page}>
          <div className={styles.screenHead}>
            <div>
              <h1 className={styles.title}>{title}</h1>
              <p className={styles.subtitle}>{subtitle}</p>
            </div>
          </div>
          {sections.map(section => (
            <section key={section.title} id={section.id} className={styles.pendingSection} aria-label={section.title}>
              <h2 className={styles.pendingTitle}>{section.title}</h2>
              <ul className={styles.areaIndex}>
                {section.items.map(item => (
                  <li key={item.href}>
                    <Link href={item.href} className={styles.areaIndexItem}>
                      <span>
                        <strong>{item.label}{item.meta ? <span className={styles.areaIndexMeta}>{item.meta}</span> : null}</strong>
                        <span>{item.description}</span>
                      </span>
                      <span className={styles.go} aria-hidden><ArrowIcon /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </AdminShell>
  );
}
