"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { templateForBrand } from "@/lib/social/brandLook";
import { familyTemplates, PACK_FAMILIES, PACK_INFO, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { templateForNiche } from "@/lib/social/niches";
import { postFromTemplate } from "@/lib/social/postFromTemplate";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { StarterTemplate, TemplateFormatKind } from "@/lib/social/starterTemplates";
import type { SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import { BrandSwitch } from "../brand/BrandSwitch";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import NichePicker from "./NichePicker";
import { TemplateThumb } from "./SlideThumb";
import TemplateQuickView from "./TemplateQuickView";
import { useNiche } from "./useNiche";
import styles from "../admin.module.css";
import m from "./templatePacks.module.css";

const FORMATS: Array<{ id: TemplateFormatKind; label: string }> = [
  { id: "carousel", label: "Carrossel 4:5" },
  { id: "single", label: "Post único" },
  { id: "story", label: "Story 9:16" },
];

const ROW = 5;

/**
 * Modelos: um pacote por linha (tipografia, cores e jeito de tratar a foto próprios),
 * e todas as prévias com o título que a pessoa escrever no topo, para comparar estilos
 * com o próprio assunto em vez de com textos de exemplo. Tocar numa capa abre a visualização rápida
 * com todas as páginas; o post só é criado quando a pessoa escolhe usar o modelo.
 */
export default function AdminTemplatePacks() {
  const router = useRouter();
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [brandReady, setBrandReady] = useState(false);
  const [format, setFormat] = useState<TemplateFormatKind>("carousel");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [viewing, setViewing] = useState<StarterTemplate | null>(null);
  const [busy, setBusy] = useState("");
  const { toast, show, clear } = useToast();
  const niche = useNiche(theme.handle, theme.niche);
  const previewTitle = useDeferredValue(title.trim());

  useEffect(() => {
    api<{ theme?: SocialTheme }>("/api/social/posts?view=theme")
      .then(data => { if (data.theme) { setTheme(data.theme); setBrandReady(data.theme.useInPosts === true); } })
      .catch(() => {})
      .finally(() => setThemeLoaded(true));
  }, []);

  /** O modelo aberto, com o nicho, o título e a marca: a visualização mostra o mesmo que vira post. */
  const ready = useMemo(
    () => viewing && templateForBrand(templateWithTitle(templateForNiche(viewing, niche.kit), title), theme),
    [viewing, niche.kit, title, theme],
  );

  async function use(template: StarterTemplate) {
    clear();
    setBusy(`Preparando ${template.name.toLowerCase()}…`);
    try {
      const post = postFromTemplate(template, title);
      const res = await fetch("/api/social/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post }),
      });
      if (!res.ok) throw new Error("Não foi possível criar o post a partir do modelo.");
      router.push(`/admin/estudio/${encodeURIComponent(post.id)}`);
    } catch (err) {
      show(err);
      setBusy("");
    }
  }

  return (
    <AdminShell crumbs={[{ label: "Modelos" }]}>
      <div className={styles.sheet}>
        <div className={`${styles.page} ${m.page}`} data-wide>
          <header className={m.header}>
            <div className={m.intro}>
              <h1 className={styles.title}>Modelos</h1>
              <p>{PACK_FAMILIES.length} pacotes, cada um com a sua tipografia e o seu jeito de tratar a foto. Escolha o seu nicho, escreva o título do post e veja como ele fica em cada um.</p>
            </div>
            <div className={m.segmented} role="radiogroup" aria-label="Formato">
              {FORMATS.map(f => (
                <button key={f.id} type="button" role="radio" aria-checked={format === f.id} onClick={() => setFormat(f.id)}>{f.label}</button>
              ))}
            </div>
          </header>

          <NichePicker niche={niche} onError={show} />
          <BrandSwitch theme={theme} ready={brandReady} onChange={setTheme} />

          <label className={m.titleField}>
            <span>Seu título</span>
            <input value={title} onChange={event => setTitle(event.target.value)} placeholder={`Ex.: ${niche.kit?.covers[0]?.[0] ?? "Uma troca que deixa sua frase mais clara"}`} />
          </label>

          {PACK_FAMILIES.map(family => {
            const list = familyTemplates(family).filter(t => t.format === format);
            if (!list.length) return null;
            const expanded = open[family] ?? false;
            const shown = expanded ? list : list.slice(0, ROW);
            return (
              <section key={family} id={`pacote-${family}`} className={m.pack} aria-labelledby={`pack-${family}`}>
                <div className={m.packInfo}>
                  <h2 id={`pack-${family}`} className={m.packName}>{packName(family)}</h2>
                  <p>{PACK_INFO[family]?.blurb}</p>
                  <span className={m.count}>{list.length} {list.length === 1 ? "modelo" : "modelos"} neste formato</span>
                  {list.length > ROW ? (
                    <button type="button" className={`${styles.button} ${styles.small}`} aria-expanded={expanded} aria-controls={`pack-grid-${family}`}
                      onClick={() => setOpen(prev => ({ ...prev, [family]: !expanded }))}>
                      {expanded ? "Mostrar menos" : `Ver os ${list.length}`}
                    </button>
                  ) : null}
                </div>
                <ul id={`pack-grid-${family}`} className={m.grid} data-story={format === "story" || undefined}>
                  {shown.map(template => (
                    <li key={template.id}>
                      <button type="button" className={m.card} aria-label={`Ver o modelo ${template.name}`} aria-haspopup="dialog" onClick={() => { clear(); setViewing(template); }} disabled={Boolean(busy)}>
                        <span className={m.art}><TemplateThumb template={template} theme={theme} title={previewTitle || undefined} niche={niche.kit} wait={!themeLoaded} /></span>
                        <span className={m.cardName}>{template.name}</span>
                        <span className={m.cardMeta}>{template.blocks.length} {template.blocks.length === 1 ? "página" : "páginas"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      {viewing && ready ? (
        <TemplateQuickView
          base={viewing}
          template={ready}
          theme={theme}
          niche={niche.kit}
          title={title.trim() || undefined}
          busy={Boolean(busy)}
          error={toast?.tone === "bad" ? toast.text : undefined}
          onPick={next => { clear(); setViewing(next); }}
          onUse={() => void use(ready)}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <BusyOverlay label={busy} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
