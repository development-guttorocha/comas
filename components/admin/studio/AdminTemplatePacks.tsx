"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useState } from "react";
import { canvasFromCompiled } from "@/lib/social/canvas";
import { compileDocToSlides } from "@/lib/social/compileDoc";
import { familyTemplates, PACK_FAMILIES, PACK_INFO, packName, templateWithTitle } from "@/lib/social/familyPreview";
import { templateForNiche } from "@/lib/social/niches";
import { DEFAULT_SOCIAL_THEME } from "@/lib/social/presets";
import type { StarterTemplate, TemplateFormatKind } from "@/lib/social/starterTemplates";
import type { SocialPost, SocialTheme } from "@/lib/social/types";
import AdminShell from "../AdminShell";
import BusyOverlay from "../BusyOverlay";
import { api, Toast, useToast } from "../client";
import NichePicker from "./NichePicker";
import { TemplateThumb } from "./SlideThumb";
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
 * com o próprio assunto em vez de com textos de exemplo.
 */
export default function AdminTemplatePacks() {
  const router = useRouter();
  const [theme, setTheme] = useState<SocialTheme>(DEFAULT_SOCIAL_THEME);
  const [format, setFormat] = useState<TemplateFormatKind>("carousel");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState("");
  const { toast, show, clear } = useToast();
  const niche = useNiche(theme.handle);
  const previewTitle = useDeferredValue(title.trim());

  useEffect(() => {
    api<{ theme?: SocialTheme }>("/api/social/posts")
      .then(data => { if (data.theme) setTheme(data.theme); })
      .catch(() => {});
  }, []);

  async function use(base: StarterTemplate) {
    const template = templateWithTitle(templateForNiche(base, niche.kit), title);
    setBusy(`Preparando ${base.name.toLowerCase()}…`);
    try {
      const now = new Date().toISOString();
      const aspect = template.aspect || "carousel";
      const post: SocialPost = {
        id: `studio_${Date.now().toString(36)}`,
        title: title.trim() || template.name,
        format: "studio_doc",
        status: "draft_ai",
        slides: [],
        studioDoc: {
          artDirection: "editorial",
          aspect,
          blocks: template.blocks,
          canvas: canvasFromCompiled(compileDocToSlides(template.blocks), aspect, template.paletteId, 0, template.family, template.layouts, template.look),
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
                      <button type="button" className={m.card} aria-label={`Usar o modelo ${template.name}`} onClick={() => void use(template)} disabled={Boolean(busy)}>
                        <span className={m.art}><TemplateThumb template={template} theme={theme} title={previewTitle || undefined} niche={niche.kit} /></span>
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
      <BusyOverlay label={busy} />
      <Toast toast={toast} onClose={clear} />
    </AdminShell>
  );
}
