import { CAUSES, causeTexts } from "./manifestos";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { applyLookToCanvas, canvasFromCompiled, CANVAS_PALETTES, lookOf, readLook, rebuildSlide, stripMarks, type CanvasTextEl } from "./canvas";
import { compileDocToSlides } from "./compileDoc";
import { measuredWidth } from "./fontMetrics";
import { mixedWidth } from "./textMix";
import { NICHE_OBJECTS, OBJECT_PHOTOS, objectsFor } from "./nicheObjects";
import { GENERAL_NICHE, NICHES, nicheById, nicheStyle, readNicheKit, templateForNiche } from "./niches";
import { CUTOUTS, PAINTINGS, cutsAndScenes, cutUrls } from "./cutouts";
import { IDEA_COVERS, IDEAS, IDEA_SCENES, ideaUrls } from "./ideias";
import { sceneUrls, scenesOf } from "./scenePhotos";
import { STARTER_TEMPLATES } from "./starterTemplates";
import { TYPE_SETS } from "./typeSets";
import { cleanFamily } from "./webFonts";

const KITS = [GENERAL_NICHE, ...NICHES];
/** Os nichos de ensino reaproveitam a paleta de outro nicho. */
const BASE_PALETTES = new Set(NICHES.map(k => k.paletteId)).size;
const canvasOf = (t: (typeof STARTER_TEMPLATES)[number]) =>
  canvasFromCompiled(compileDocToSlides(t.blocks), t.aspect, t.paletteId, 0, t.family, t.layouts, t.look);

test("cada nicho aponta para paleta, fontes e objetos que existem", () => {
  assert.equal(new Set(KITS.map(k => k.id)).size, KITS.length);
  for (const kit of KITS) {
    assert.ok(CANVAS_PALETTES.some(p => p.id === kit.paletteId), kit.id);
    assert.ok(TYPE_SETS.some(t => t.id === kit.typeSet), kit.id);
    for (const id of kit.objects) assert.ok(NICHE_OBJECTS.some(o => o.id === id), `${kit.id}: ${id}`);
    for (const list of kit.lists) assert.ok(list[1].length >= 3, kit.id);
  }
  for (const set of TYPE_SETS) for (const f of Object.values(set.fonts)) assert.equal(cleanFamily(f.family), f.family);
});

test("qualquer modelo, de qualquer pacote, é refeito para qualquer nicho sem sobrar texto do original", () => {
  for (const kit of KITS) {
    for (const base of STARTER_TEMPLATES) {
      const t = templateForNiche(base, kit);
      const canvas = canvasOf(t);
      assert.equal(canvas.slides.length, canvasOf(base).slides.length, `${kit.id} ${base.id}`);
      const own = kit.id === "manifesto" && base.cause ? causeTexts(base.cause.id)! : kit;
      canvas.slides.forEach(s => assert.equal(s.content.art, own.objects.join(",")));
      if (base.layouts) assert.deepEqual(canvas.slides.map(s => s.layoutId), base.layouts);
      const words = canvas.slides.flatMap(s => s.elements.filter((e): e is CanvasTextEl => e.type === "text").map(e => stripMarks(e.text))).join(" ");
      if (kit.photosFrom !== "estudo") assert.doesNotMatch(words, /reda[çc][aã]o|vestib|Fuvest|Vunesp|\bENEM\b|colet[âa]nea|\bProf?\b/i, `${kit.id} ${base.id}`);
    }
  }
});

test("só os pacotes desenhados para isso trocam de paleta e fontes com o nicho; sem nicho nada muda", () => {
  const kit = nicheById("nutricao")!;
  const mesa = STARTER_TEMPLATES.find(t => t.family === "mesa")!;
  const rosa = STARTER_TEMPLATES.find(t => t.family === "rosa")!;
  assert.equal(templateForNiche(mesa, kit).paletteId, kit.paletteId);
  assert.equal(templateForNiche(mesa, kit).look?.typeSet, kit.typeSet);
  const ensaio = templateForNiche(STARTER_TEMPLATES.find(t => t.family === "ensaio")!, kit);
  assert.equal(ensaio.paletteId, "ens_feira");
  assert.equal(ensaio.look?.typeSet, "feira");
  assert.equal(templateForNiche(rosa, kit).paletteId, rosa.paletteId);
  assert.equal(templateForNiche(rosa, kit).look?.typeSet, undefined);
  assert.equal(templateForNiche(rosa, null), rosa);
});

test("objetos e fontes sobrevivem à troca de layout e podem ser trocados no post inteiro", () => {
  const t = STARTER_TEMPLATES.find(x => x.family === "mesa")!;
  const canvas = canvasOf(t);
  const other = rebuildSlide(canvas.slides[0]!, { layoutId: "mesa-selo", fromAspect: "carousel", toAspect: "story" });
  assert.equal(other.content.art, t.look?.art);
  assert.ok(other.elements.some(e => e.type === "text" && e.webFont));
  const next = applyLookToCanvas(canvas, { art: "patinha", typeSet: "" }, "carousel");
  assert.deepEqual(lookOf(next), { art: "patinha" });
  assert.ok(next.slides.every(s => s.elements.every(e => e.type !== "text" || !e.webFont)));
  assert.ok(next.slides.some(s => s.elements.some(e => e.type === "shape" && e.shape === "sticker" && e.glyph === "patinha")));
  assert.deepEqual(readLook({ art: "patinha,nada,<b>", typeSet: "x" }), { art: "patinha" });
});

test("objetos: usa os do nicho, senão os que combinam com o texto, e sempre completa a quantidade", () => {
  assert.deepEqual(objectsFor("casa,vaso", "qualquer", 3), ["casa", "vaso", "casa"]);
  assert.equal(objectsFor(undefined, "Como cuidar do seu cachorro", 1)[0], "patinha");
  assert.equal(objectsFor(undefined, "", 4).length, 4);
});

test("nicho da IA: campos inválidos caem no padrão e resposta sem capas é recusada", () => {
  const raw = {
    tag: "Foto {com} afeto", paletteId: "nao-existe", typeSet: "vogue", objects: ["camera", "drone"],
    covers: [["Fotos com luz de janela", "Um guia curto"], ["só um"]],
    steps: [["Abra a cortina", "Luz suave valoriza o rosto.", "Teste de manhã"]],
    lists: [["Mala do dia", ["Câmera", "Bateria", "Cartão"], "Salve"]],
  };
  const kit = readNicheKit(raw, "fotógrafa")!;
  assert.deepEqual(kit.objects, ["camera"]);
  assert.equal(kit.covers.length, 1);
  assert.equal(kit.tag, "Foto com afeto");
  assert.ok(CANVAS_PALETTES.some(p => p.id === kit.paletteId));
  for (const t of STARTER_TEMPLATES) assert.ok(canvasOf(templateForNiche(t, kit)).slides.length);
  assert.deepEqual(readNicheKit(kit, kit.label), kit);
  assert.equal(readNicheKit({ covers: [] }, "x"), null);
});

test("Ateliê e Anos 70 vêm com as fontes do pacote e aceitam outra combinação", () => {
  for (const family of ["costura", "setenta"] as const) {
    const t = STARTER_TEMPLATES.find(x => x.family === family)!;
    const fonts = (c: ReturnType<typeof canvasOf>) => new Set(c.slides.flatMap(s => s.elements.flatMap(e => (e.type === "text" && e.webFont ? [e.webFont] : []))));
    const own = TYPE_SETS.find(s => s.id === family)!;
    const canvas = canvasOf(templateForNiche(t, nicheById("pet")));
    assert.ok([...fonts(canvas)].every(f => Object.values(own.fonts).some(x => x.family === f)));
    assert.equal(templateForNiche(t, nicheById("pet")).paletteId, t.paletteId);
    assert.ok([...fonts(applyLookToCanvas(canvas, { typeSet: "bordado" }, "carousel"))].includes("Jersey 10") || family === "costura");
  }
});

test("Ensaio: todo objeto de nicho tem foto e cada nicho tem a sua paleta com a sua combinação de fontes", () => {
  for (const id of [...NICHE_OBJECTS.map(o => o.id), ...OBJECT_PHOTOS]) for (const dir of ["objetos", "reticula", "xilogravura"]) assert.ok(existsSync(`public/studio-resources/${dir}/${id}.webp`), `${dir}/${id}`);
  const styles = NICHES.map(kit => nicheStyle(kit, "ensaio")!);
  assert.equal(new Set(styles.map(s => s.paletteId)).size, BASE_PALETTES);
  assert.equal(new Set(styles.map(s => s.typeSet)).size, BASE_PALETTES);
  for (const s of styles) {
    assert.ok(CANVAS_PALETTES.some(p => p.id === s.paletteId), s.paletteId);
    assert.ok(TYPE_SETS.some(t => t.id === s.typeSet && t.voices), s.typeSet);
  }
});

test("Tiragem e Revista: cada nicho tem a sua paleta e uma combinação de fontes com voz de manchete", () => {
  for (const family of ["tiragem", "revista"]) {
    const styles = NICHES.map(kit => nicheStyle(kit, family)!);
    assert.equal(new Set(styles.map(s => s.paletteId)).size, BASE_PALETTES);
    assert.equal(new Set(styles.map(s => s.typeSet)).size, 6);
    for (const s of styles) {
      assert.ok(CANVAS_PALETTES.some(p => p.id === s.paletteId), s.paletteId);
      assert.ok(TYPE_SETS.some(t => t.id === s.typeSet && t.voices), s.typeSet);
    }
  }
});

test("Pacotes com manchete medida: cada linha da manchete cabe na caixa pela largura real da fonte, em todos os nichos", () => {
  for (const kit of KITS) {
    for (const base of STARTER_TEMPLATES.filter(t => ["entre", "ensaio", "tiragem", "revista", "cena", "respiro", "letra", "rasgo", "mural", "ideia", "dentro", "gente"].includes(t.family))) {
      for (const slide of canvasOf(templateForNiche(base, kit)).slides) {
        const lines = slide.elements.filter((e): e is CanvasTextEl => e.type === "text" && Boolean(e.measured));
        assert.ok(lines.length, `${base.id} ${slide.layoutId}`);
        for (const l of lines) {
          const em = l.mix || l.swash ? mixedWidth(l, l.text) : measuredWidth(l.webFont, l.weight, Boolean(l.italic), l.upper ? l.text.toUpperCase() : l.text, l.letterSpacing ?? 0);
          assert.ok(em !== null && em * l.size <= l.w * 1.02, `${kit.id} ${slide.layoutId}: ${l.text}`);
        }
      }
    }
  }
});

test("Cena: cada nicho tem ao menos cinco fotos, próprias ou do grupo dele, com o arquivo no projeto", () => {
  for (const id of KITS.map(k => k.photosFrom ?? k.id)) {
    const photos = scenesOf(id);
    assert.ok(photos.length >= 5, id);
    assert.ok(photos.every(p => p.startsWith(`cena-${id}-`)), id);
    for (const url of sceneUrls(photos.join(","))) assert.ok(existsSync(`public${url}`), url);
  }
  assert.deepEqual(scenesOf("nicho-que-nao-existe"), scenesOf("geral"));
  assert.deepEqual(sceneUrls("cena-pet-1,inventada"), sceneUrls("cena-pet-1"));
});

test("Letra à Mão, Papel Rasgado e Mural: todo nicho tem recortes, cenas, paleta e fontes que existem", () => {
  for (const id of CUTOUTS) assert.ok(existsSync(`public/studio-resources/recortes/${id}.webp`), id);
  for (const id of PAINTINGS) {
    assert.ok(!CUTOUTS.includes(id), id);
    assert.deepEqual(cutUrls(`corte-${id}`), [`/studio-resources/pinturas/${id}.webp`]);
    assert.ok(existsSync(`public/studio-resources/pinturas/${id}.webp`), id);
  }
  for (const kit of KITS) {
    const ids = cutsAndScenes(kit.id, kit.photosFrom).join(",");
    assert.ok(cutUrls(ids).length >= 2 && sceneUrls(ids).length >= 5, kit.id);
    for (const family of ["letra", "rasgo", "mural"]) {
      const s = nicheStyle(kit, family)!;
      assert.ok(CANVAS_PALETTES.some(p => p.id === s.paletteId), s.paletteId);
      assert.ok(TYPE_SETS.some(t => t.id === s.typeSet), s.typeSet);
      const t = STARTER_TEMPLATES.find(x => x.family === family && x.format === "carousel")!;
      assert.equal(templateForNiche(t, kit).paletteId, s.paletteId);
    }
  }
});

test("Ideia em Cena: toda cena existe, todo nicho tem a sua frase e a cor fica com a história", () => {
  for (const url of ideaUrls(IDEA_SCENES.join(","))) assert.ok(existsSync(`public${url}`), url);
  for (const idea of IDEAS) {
    assert.ok(CANVAS_PALETTES.some(p => p.id === idea.paletteId), idea.paletteId);
    assert.ok(TYPE_SETS.some(t => t.id === idea.typeSet && t.voices), idea.typeSet);
    assert.deepEqual(Object.keys(IDEA_COVERS[idea.id]).sort(), KITS.map(k => k.id).sort(), idea.id);
  }
  for (const base of STARTER_TEMPLATES.filter(t => Boolean(t.idea))) {
    const pet = templateForNiche(base, nicheById("pet"));
    assert.equal(pet.paletteId, base.paletteId);
    // Dia Bom: alguns nichos trocam a foto da história pela do próprio dia a dia.
    // Preço Bom e Mesma Tecla: a pessoa da capa também troca pela do nicho.
    if (base.family !== "dia" && base.family !== "preco" && base.family !== "prazer" && base.family !== "tecla" && base.family !== "achado" && base.family !== "museu" && base.family !== "meia") assert.equal(pet.look?.photos, base.look?.photos);
    // História de retrato: o recorte existe e a pessoa é a mesma em todas as páginas.
    if (base.family === "interf" || base.family === "figura" || base.family === "voz" || base.family === "dia" || base.family === "preco" || base.family === "prazer" || base.family === "tecla") { assert.equal(cutUrls(pet.look!.photos).length, 1, base.id); continue; }
    // Metáfora e Natureza-morta não usam foto: o objeto faz parte da página.
    if (base.family === "metafora" || base.family === "natureza") { assert.ok(!canvasOf(pet).slides.some(s => s.content.image), base.id); continue; }
    // Achados: até oito cenas do próprio nicho, e a página pega a da vez.
    if (base.family === "achado" || base.family === "museu" || base.family === "meia") { const own = pet.look!.photos!.split(",").filter(id => !id.startsWith("corte-")); assert.ok(own.length > 1 && own.every(id => scenesOf("pet").includes(id)), base.id); continue; }
    // Uma cena por página, na ordem da história.
    assert.deepEqual(canvasOf(pet).slides.map(s => s.content.image), ideaUrls(pet.look!.photos).slice(0, pet.blocks.length), base.id);
  }
});

test("Palavra de Ordem: cada modelo defende uma causa só no manifesto e recebe cor, letra e texto do nicho nos outros", () => {
  const own = STARTER_TEMPLATES.filter(t => t.family === "ordem");
  assert.equal(own.length, 22);
  for (const t of own) {
    const cause = causeTexts(t.cause!.id)!;
    const again = templateForNiche(t, nicheById("manifesto"));
    assert.deepEqual([again.paletteId, again.look?.typeSet], [t.cause!.paletteId, t.cause!.typeSet], t.id);
    const canvas = canvasOf(again);
    const known = JSON.stringify(cause);
    for (const s of canvas.slides) assert.ok(known.includes(s.content.title || s.content.quote || "?"), `${t.id}: ${s.content.title}`);
    // Um carrossel não repete o mesmo passo.
    const titles = canvas.slides.map(s => s.content.title || s.content.quote);
    assert.equal(new Set(titles).size, titles.length, t.id);
    const pet = templateForNiche(t, nicheById("pet"));
    assert.equal(pet.paletteId, "ord_sol");
    assert.ok(CANVAS_PALETTES.some(p => p.id === t.paletteId) && TYPE_SETS.some(x => x.id === t.cause!.typeSet));
  }
  for (const c of CAUSES) for (const id of c.objects) assert.ok(OBJECT_PHOTOS.includes(id as (typeof OBJECT_PHOTOS)[number]), id);
});
