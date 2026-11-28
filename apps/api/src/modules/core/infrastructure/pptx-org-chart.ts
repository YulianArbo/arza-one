import { ORG_CHART_ICONS, type OrgChartEdge, type OrgChartNode } from '@arza/contracts';
import PizZip from 'pizzip';

// Lectura del organigrama DC-SGC-001 en PowerPoint (B49, E4): cada diapositiva es una vista. De
// cada caja toma su ubicación, tamaño, colores, borde, textos y el icono que tiene encima; de cada
// conector, las dos cajas que une y si es punteado (relación funcional). El encabezado y la
// leyenda de la diapositiva no son parte del diagrama. Los nombres de personas no se toman.

/** PowerPoint mide en EMU: 9525 por píxel a 96 ppp. */
const EMU_PER_PX = 9525;
const ICONS: ReadonlySet<string> = new Set(ORG_CHART_ICONS);

export interface PptxView {
  readonly key: string;
  readonly title: string;
  readonly sortOrder: number;
  /** Código del proceso de la vista (TEC, CAL…); null en la vista general. */
  readonly processCode: string | null;
  readonly nodes: readonly OrgChartNode[];
  readonly edges: readonly OrgChartEdge[];
}

interface Box {
  readonly id: string;
  readonly geometry: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly fill: string | null;
  readonly border: string | null;
  readonly dashed: boolean;
  readonly paragraphs: readonly string[];
}

interface Picture {
  readonly icon: string;
  readonly cx: number;
  readonly cy: number;
}

interface Connector {
  readonly from: string;
  readonly to: string;
  readonly dashed: boolean;
}

const decode = (text: string): string =>
  text
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'");

function px(value: string | undefined): number {
  return Math.round(Number(value ?? '0') / EMU_PER_PX);
}

function color(block: string, pattern: RegExp): string | null {
  const found = pattern.exec(block)?.[1];
  return found === undefined ? null : `#${found.toUpperCase()}`;
}

function boxOf(block: string): Box | null {
  const id = /<p:cNvPr id="(\d+)"/u.exec(block)?.[1];
  const frame = /<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/u.exec(block);
  if (id === undefined || frame === null) return null;
  const paragraphs = [...block.matchAll(/<a:p>(.*?)<\/a:p>/gsu)]
    .map(([, p = '']) => decode([...p.matchAll(/<a:t>([^<]*)<\/a:t>/gu)].map((t) => t[1]).join('')))
    .map((text) => text.replace(/\s+/gu, ' ').trim())
    .filter((text) => text !== '');
  return {
    id,
    geometry: /prst="(\w+)"/u.exec(block)?.[1] ?? 'rect',
    x: px(frame[1]),
    y: px(frame[2]),
    width: px(frame[3]),
    height: px(frame[4]),
    fill: color(block, /<p:spPr>.*?<a:solidFill><a:srgbClr val="(\w{6})"/su),
    border: color(block, /<a:ln[^>]*>.*?<a:srgbClr val="(\w{6})"/su),
    dashed: /prstDash val="(?!solid)\w+"/u.test(block),
    paragraphs,
  };
}

function pictureOf(block: string): Picture | null {
  const descr = /descr="([a-z0-9-]+)_[0-9A-Fa-f]{6}\.png"/u.exec(block)?.[1];
  const frame = /<a:off x="(-?\d+)" y="(-?\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"/u.exec(block);
  if (descr === undefined || frame === null || !ICONS.has(descr)) return null;
  return {
    icon: descr,
    cx: px(frame[1]) + px(frame[3]) / 2,
    cy: px(frame[2]) + px(frame[4]) / 2,
  };
}

function connectorOf(block: string): Connector | null {
  const from = /<a:stCxn id="(\d+)"/u.exec(block)?.[1];
  const to = /<a:endCxn id="(\d+)"/u.exec(block)?.[1];
  if (from === undefined || to === undefined) return null;
  return { from, to, dashed: /prstDash val="(?!solid)\w+"/u.test(block) };
}

const FT_CODE = /^FT-[A-Z]{2,4}-\d{3}$/u;
const UNIT_CODE = /^([A-Z]{2,4}-\d{1,2})(?: · (.*))?$/u;
const PROCESS_HEAD = /^([A-Z]{2,4}) · \d+ CARGOS$/iu;

type Classified = Omit<OrgChartNode, 'key' | 'x' | 'y' | 'width' | 'height'>;
type Texts = Pick<Classified, 'kind' | 'title' | 'subtitle' | 'code' | 'manual'>;

const texts = (
  kind: Classified['kind'],
  title: string,
  subtitle: string | null,
  code: string | null,
): Texts => ({ kind, title, subtitle, code, manual: null });

/** Gerencia («TEC · 16 CARGOS») o unidad («TEC-1»), si la caja es una de ellas. */
function structureTexts(paragraphs: readonly string[]): Texts | null {
  const [first = '', second = '', ...rest] = paragraphs;
  const process = PROCESS_HEAD.exec(first);
  if (process !== null) {
    const manager = rest.filter((text) => !FT_CODE.test(text)).join(' · ');
    return texts('process', second, manager || null, process[1] ?? null);
  }
  const unitFirst = UNIT_CODE.exec(first);
  if (unitFirst !== null && paragraphs.length === 2) {
    return texts('unit', second, null, unitFirst[1] ?? null);
  }
  const unitSecond = UNIT_CODE.exec(second);
  if (unitSecond !== null)
    return texts('unit', first, unitSecond[2] ?? null, unitSecond[1] ?? null);
  return null;
}

/** Órgano sin cargo: de gobierno, externo o de participación, según su texto. */
function organTexts(paragraphs: readonly string[]): Texts {
  const [first = '', ...rest] = paragraphs;
  const text = paragraphs.join(' ').toLowerCase();
  const external = text.includes('xterno') ? 'external' : 'participation';
  const kind = text.includes('asamblea') || text.includes('gobierno') ? 'governance' : external;
  return texts(kind, first, rest.join(' · ') || null, null);
}

/** Tipo, textos y código de una caja, según lo que dice (ver la leyenda del original). */
export function classify(box: Box): Classified {
  const style = {
    icon: null,
    fill_color: box.fill,
    border_color: box.border,
    border_dashed: box.dashed,
    position_id: null,
    org_unit_id: null,
  };
  const first = box.paragraphs[0] ?? '';
  const last = box.paragraphs.at(-1) ?? '';
  const structure = structureTexts(box.paragraphs);
  if (structure !== null) return { ...style, ...structure };
  if (box.geometry === 'rect') return { ...style, ...texts('label', first, null, null) };
  if (FT_CODE.test(last)) {
    // El original no lleva nombres de personas, salvo la caja de la Dirección: se omite.
    const manual = box.dashed && box.border === '#9CA3AF' ? 'pending' : 'ready';
    return { ...style, ...texts('position', first, null, last), manual };
  }
  return { ...style, ...organTexts(box.paragraphs) };
}

/** El icono que cae dentro de la caja; el de la caja más pequeña si hay varias. */
function iconFor(box: Box, pictures: readonly Picture[]): string | null {
  const inside = pictures.filter(
    (p) =>
      p.cx >= box.x && p.cx <= box.x + box.width && p.cy >= box.y && p.cy <= box.y + box.height,
  );
  return inside[0]?.icon ?? null;
}

interface Slide {
  readonly boxes: readonly Box[];
  readonly pictures: readonly Picture[];
  readonly connectors: readonly Connector[];
  readonly header: readonly string[];
}

/** Línea suelta y ancha (sin cajas): separa el diagrama de la leyenda. Devuelve su altura. */
function separatorY(block: string, slideWidth: number): number | null {
  if (block.includes('stCxn')) return null;
  const frame = /<a:off x="-?\d+" y="(\d+)"\/><a:ext cx="(\d+)"/u.exec(block);
  if (frame === null || px(frame[2]) <= slideWidth * 0.8) return null;
  return px(frame[1]);
}

function slideOf(xml: string, slideWidth: number): Slide {
  const blocks = [...xml.matchAll(/<p:(sp|pic|cxnSp)>(.*?)<\/p:\1>/gsu)].map(
    ([, kind = '', block = '']) => ({ kind, block }),
  );
  const boxes = blocks.flatMap((b) => (b.kind === 'sp' ? [boxOf(b.block)] : []));
  const all = boxes.filter((b): b is Box => b !== null);
  const rule = all.find((b) => b.height <= 6 && b.width > slideWidth * 0.8);
  const top = rule === undefined ? 0 : rule.y + rule.height;
  const separators = blocks
    .flatMap((b) => (b.kind === 'cxnSp' ? [separatorY(b.block, slideWidth)] : []))
    .filter((y): y is number => y !== null && y > top);
  const bottom = separators.length === 0 ? Number.MAX_SAFE_INTEGER : Math.min(...separators);
  const pictures = blocks.flatMap((b) => (b.kind === 'pic' ? [pictureOf(b.block)] : []));
  const connectors = blocks.flatMap((b) => (b.kind === 'cxnSp' ? [connectorOf(b.block)] : []));
  return {
    boxes: all.filter((b) => b.y >= top && b.y < bottom && b.paragraphs.length > 0),
    pictures: pictures.filter((p): p is Picture => p !== null),
    connectors: connectors.filter((c): c is Connector => c !== null),
    header: all.filter((b) => b.y < top).flatMap((b) => b.paragraphs),
  };
}

function viewOf(slide: Slide, index: number): PptxView {
  const nodes: OrgChartNode[] = slide.boxes.map((box) => ({
    key: `n${box.id}`,
    x: box.x,
    y: box.y,
    width: Math.max(40, box.width),
    height: Math.max(16, box.height),
    ...classify(box),
    icon: (iconFor(box, slide.pictures) as OrgChartNode['icon']) ?? null,
  }));
  const keys = new Set(nodes.map((node) => node.key));
  const edges: OrgChartEdge[] = slide.connectors
    .map(
      (c) =>
        ({
          source: `n${c.from}`,
          target: `n${c.to}`,
          kind: c.dashed ? 'functional' : 'hierarchical',
        }) as const,
    )
    .filter(
      (edge) => keys.has(edge.source) && keys.has(edge.target) && edge.source !== edge.target,
    );
  const title = slide.header[1] ?? slide.header[0] ?? `Vista ${String(index + 1)}`;
  const processCode = /\(([A-Z]{2,4})\)$/u.exec(title)?.[1] ?? null;
  return {
    key: index === 0 ? 'general' : (processCode?.toLowerCase() ?? `vista-${String(index + 1)}`),
    title: title.slice(0, 160),
    sortOrder: index,
    processCode,
    nodes,
    edges,
  };
}

/** Las vistas del PowerPoint, en el orden de sus diapositivas. */
export function readPptxOrgChart(content: Buffer): PptxView[] {
  const zip = new PizZip(content);
  const presentation = zip.file('ppt/presentation.xml')?.asText() ?? '';
  const slideWidth = px(/<p:sldSz cx="(\d+)"/u.exec(presentation)?.[1]);
  const slides = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/u.test(name))
    .sort((a, b) => Number(/\d+/u.exec(a)?.[0]) - Number(/\d+/u.exec(b)?.[0]));
  return slides.map((name, index) =>
    viewOf(slideOf(zip.file(name)?.asText() ?? '', slideWidth), index),
  );
}
