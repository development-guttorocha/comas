"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  ArrowIcon,
  CalendarIcon,
  CloseIcon,
  GearIcon,
  GridIcon,
  HomeIcon,
  ImageIcon,
  ImagesIcon,
  KeyIcon,
  LogoMark,
  MessageIcon,
  MoreIcon,
  PagesIcon,
  PlayIcon,
  PlusIcon,
  SparkIcon,
} from "./icons";
import AdminAuthGate, { getCachedEmail, logoutAdminSession } from "./AdminAuthGate";
import AdminLock, { LockButton } from "./AdminLock";
import CreatorFeedbackDialog from "./CreatorFeedbackDialog";
import WorkspaceSwitcher from "./spaces/WorkspaceSwitcher";
import styles from "./admin.module.css";

export type Crumb = { label: string; href?: string };

const NAV: Array<{ href: string; label: string; icon: ReactNode; match: string[] }> = [
  { href: "/admin/inicio", label: "Início", icon: <HomeIcon />, match: ["/admin/inicio"] },
  { href: "/admin/estudio", label: "Meus posts", icon: <ImagesIcon />, match: ["/admin/estudio"] },
  { href: "/admin/modelos", label: "Modelos", icon: <PagesIcon />, match: ["/admin/modelos"] },
  { href: "/admin/calendario", label: "Calendário", icon: <CalendarIcon />, match: ["/admin/calendario"] },
  { href: "/admin/biblioteca", label: "Biblioteca", icon: <ImageIcon />, match: ["/admin/biblioteca", "/admin/midia", "/admin/galeria", "/admin/reels", "/admin/documentos"] },
  { href: "/admin/site", label: "Site", icon: <PagesIcon />, match: ["/admin/site", "/admin/paginas"] },
  { href: "/admin/marca", label: "Identidade", icon: <GearIcon />, match: ["/admin/marca"] },
];

const MORE_MATCHES = ["/admin/modelos", "/admin/biblioteca", "/admin/documentos", "/admin/reels", "/admin/midia", "/admin/galeria", "/admin/site", "/admin/paginas", "/admin/marca", "/admin/chaves", "/admin/integracoes", "/admin/espacos"];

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

/** The admin frame: desktop sidebar rail, mobile App-First Bottom Tab Bar + Create Action Sheet, or immersive Studio editor. */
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
  const router = useRouter();
  const current = currentArea(pathname);
  const [signingOut, setSigningOut] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [creatingBlank, setCreatingBlank] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const navigationRef = useRef<HTMLDialogElement>(null);
  const createRef = useRef<HTMLDialogElement>(null);
  const email = getCachedEmail();

  useVisualViewport(frameRef);

  useEffect(() => {
    const dialog = navigationRef.current;
    const cDialog = createRef.current;
    const compact = window.matchMedia(compactNavigation);
    const closeOnWide = () => {
      if (!compact.matches) {
        dialog?.close();
        cDialog?.close();
      }
    };
    compact.addEventListener("change", closeOnWide);
    return () => compact.removeEventListener("change", closeOnWide);
  }, []);

  useEffect(() => {
    navigationRef.current?.close();
    createRef.current?.close();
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
  const closeCreateSheet = () => createRef.current?.close();

  const openMoreSheet = () => {
    createRef.current?.close();
    navigationRef.current?.showModal();
    setNavigationOpen(true);
  };

  const openCreateSheet = () => {
    navigationRef.current?.close();
    createRef.current?.showModal();
    setCreateSheetOpen(true);
  };

  async function quickCreateBlankPost() {
    if (creatingBlank) return;
    setCreatingBlank(true);
    try {
      const now = new Date().toISOString();
      const post = {
        id: `studio_${Date.parse(now).toString(36)}`,
        title: "Novo post",
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect: "carousel",
          blocks: [],
          canvas: {
            version: 1,
            paletteId: "papel_tinta",
            slides: [
              {
                id: `s_${Date.parse(now).toString(36)}`,
                layoutId: "editorial-capa",
                background: "paper",
                texture: "paper",
                content: { kind: "free", title: "" },
                elements: [],
              },
            ],
          },
        },
        caption: "",
        createdAt: now,
        updatedAt: now,
      };
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (res.ok) {
        closeCreateSheet();
        router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
        return;
      }
    } catch {
      // fallback to studio list
    } finally {
      setCreatingBlank(false);
    }
    closeCreateSheet();
    router.push("/admin/estudio");
  }

  const navigation = (
    <>
      <Link href="/admin/inicio" className={styles.brand} onNavigate={closeNavigation}>
        <span className={styles.logo}><LogoMark /></span>
        <span className={styles.navLabel}>izibizi</span>
      </Link>
      <WorkspaceSwitcher onNavigate={closeNavigation} />
      {NAV.map(item => (
        <Link
          key={item.href}
          href={item.href}
          className={styles.railButton}
          onNavigate={closeNavigation}
          aria-current={current === item.href ? "page" : undefined}
        >
          {item.icon}
          <span className={styles.navLabel}>{item.label}</span>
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
        <MessageIcon />
        <span className={styles.navLabel}>Feedback</span>
      </button>
      <Link
        href="/admin/espacos"
        className={styles.railButton}
        onNavigate={closeNavigation}
        aria-current={within(pathname, "/admin/espacos") ? "page" : undefined}
      >
        <GridIcon />
        <span className={styles.navLabel}>Espaços</span>
      </Link>
      <Link
        href="/admin/chaves"
        className={styles.railButton}
        onNavigate={closeNavigation}
        aria-current={within(pathname, "/admin/chaves") || within(pathname, "/admin/integracoes") ? "page" : undefined}
      >
        <KeyIcon />
        <span className={styles.navLabel}>Conexões</span>
      </Link>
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
        <CloseIcon />
        <span className={styles.navLabel}>{signingOut ? "Saindo…" : "Sair"}</span>
      </button>
    </>
  );

  const inMore = MORE_MATCHES.some(prefix => within(pathname, prefix));

  return (
    <div ref={frameRef} className={styles.app}>
      <a href="#admin-main" className={styles.skipLink}>Pular para o conteúdo</a>
      <nav className={styles.rail} aria-label="Menu principal">{navigation}</nav>

      <header className={styles.top}>
        <Link href="/admin/inicio" className={styles.mobileBrand} aria-label="Ir para Início">
          <span className={styles.logo}><LogoMark /></span>
        </Link>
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

      {/* Mobile Bottom Tab Bar (App-First) */}
      <nav className={styles.mobileTabBar} aria-label="Navegação principal do aplicativo">
        <Link
          href="/admin/inicio"
          className={styles.mobileTab}
          aria-current={within(pathname, "/admin/inicio") ? "page" : undefined}
        >
          <HomeIcon />
          <span>Início</span>
        </Link>
        <Link
          href="/admin/estudio"
          className={styles.mobileTab}
          aria-current={within(pathname, "/admin/estudio") ? "page" : undefined}
        >
          <ImagesIcon />
          <span>Posts</span>
        </Link>
        <button
          type="button"
          className={styles.mobileCreateFab}
          aria-haspopup="dialog"
          aria-expanded={createSheetOpen}
          onClick={openCreateSheet}
        >
          <span className={styles.mobileCreateIcon}><PlusIcon /></span>
          <span>Criar</span>
        </button>
        <Link
          href="/admin/calendario"
          className={styles.mobileTab}
          aria-current={within(pathname, "/admin/calendario") ? "page" : undefined}
        >
          <CalendarIcon />
          <span>Calendário</span>
        </Link>
        <button
          type="button"
          className={styles.mobileTab}
          data-active={inMore || navigationOpen || undefined}
          aria-controls="admin-navigation"
          aria-expanded={navigationOpen}
          onClick={openMoreSheet}
        >
          <MoreIcon />
          <span>Mais</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet: + Criar */}
      <dialog
        ref={createRef}
        id="admin-create-sheet"
        className={styles.bottomSheetDialog}
        aria-labelledby="admin-create-sheet-title"
        onClose={() => setCreateSheetOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) closeCreateSheet();
        }}
      >
        <div className={styles.bottomSheetContent}>
          <div className={styles.bottomSheetHandle} aria-hidden />
          <div className={styles.navDialogHeader}>
            <h2 id="admin-create-sheet-title">O que você quer criar?</h2>
            <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar" onClick={closeCreateSheet}>
              <CloseIcon />
            </button>
          </div>
          <div className={styles.createActionGrid}>
            <Link href="/admin/estudio?criar=ia" className={styles.createActionCard} data-primary onClick={closeCreateSheet}>
              <span className={styles.createActionIcon}><SparkIcon /></span>
              <strong>Criar com IA</strong>
              <span>Texto, voz, foto de redação ou link</span>
            </Link>
            <Link href="/admin/modelos" className={styles.createActionCard} onClick={closeCreateSheet}>
              <span className={styles.createActionIcon}><ImagesIcon /></span>
              <strong>Usar modelo</strong>
              <span>Carrosséis, posts únicos e stories prontos</span>
            </Link>
            <button type="button" className={styles.createActionCard} disabled={creatingBlank} onClick={() => void quickCreateBlankPost()}>
              <span className={styles.createActionIcon}><PlusIcon /></span>
              <strong>{creatingBlank ? "Abrindo…" : "Post em branco"}</strong>
              <span>Começar direto na prancheta</span>
            </button>
            <Link href="/admin/reels?criar=novo" className={styles.createActionCard} onClick={closeCreateSheet}>
              <span className={styles.createActionIcon}><PlayIcon /></span>
              <strong>Novo vídeo</strong>
              <span>Reel ou Shorts com trilha</span>
            </Link>
            <Link href="/admin/documentos?criar=novo" className={styles.createActionCard} onClick={closeCreateSheet}>
              <span className={styles.createActionIcon}><PagesIcon /></span>
              <strong>Novo documento</strong>
              <span>Roteiro, aula ou repertório</span>
            </Link>
            <Link href="/admin/midia" className={styles.createActionCard} onClick={closeCreateSheet}>
              <span className={styles.createActionIcon}><ImageIcon /></span>
              <strong>Fotos & Recorte</strong>
              <span>Enviar foto ou remover fundo</span>
            </Link>
          </div>
        </div>
      </dialog>

      {/* Mobile Bottom Sheet: Mais / Menu Completo */}
      <dialog
        ref={navigationRef}
        id="admin-navigation"
        className={`${styles.navDialog} ${styles.bottomSheetDialog}`}
        aria-labelledby="admin-navigation-title"
        onClose={() => setNavigationOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) closeNavigation();
        }}
      >
        <div className={styles.bottomSheetContent}>
          <div className={styles.bottomSheetHandle} aria-hidden />
          <div className={styles.navDialogHeader}>
            <h2 id="admin-navigation-title">Mais áreas</h2>
            <button type="button" className={`${styles.button} ${styles.ghost} ${styles.iconButton}`} aria-label="Fechar menu" onClick={closeNavigation}>
              <CloseIcon />
            </button>
          </div>
          <nav aria-label="Menu completo" className={styles.moreNavList}>{navigation}</nav>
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
 * which auto-closes when an action button or link is clicked (unless it opens a nested dialog).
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
      <button
        ref={toggle}
        type="button"
        className={`${styles.button} ${styles.ghost} ${styles.iconButton} ${styles.moreActions}`}
        aria-label="Ações da página"
        aria-expanded={open}
        aria-controls="admin-top-actions"
        onClick={() => setOpen(v => !v)}
      >
        <MoreIcon />
      </button>
      <div
        ref={box}
        id="admin-top-actions"
        className={styles.topActions}
        data-open={open || undefined}
        onClick={event => {
          if (!open) return;
          const target = event.target as HTMLElement | null;
          if (!target?.closest("a, button")) return;
          window.setTimeout(() => {
            if (!box.current?.querySelector("dialog[open]")) setOpen(false);
          }, 0);
        }}
      >
        {children}
      </div>
    </>
  );
}

/** Mídia: arquivos e remoção de fundo. */
export const MEDIA_TABS = [
  { href: "/admin/midia", label: "Fotos" },
  { href: "/admin/midia/remover-fundo", label: "Remover fundo" },
];

/** Tabs between the screens of one area, as links. */
export function AreaTabs({ tabs }: { tabs: Array<{ href: string; label: string }> }) {
  const pathname = usePathname() ?? "";
  return (
    <nav className={styles.tabs} aria-label="Seções desta área">
      {tabs.map(tab => <Link key={tab.href} href={tab.href} className={styles.tab} aria-selected={pathname === tab.href}>{tab.label}</Link>)}
    </nav>
  );
}

/** An area's list of screens: one row per screen, the whole row a link, in titled groups. */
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
