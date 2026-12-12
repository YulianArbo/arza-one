import PizZip from 'pizzip';

// PowerPoint mínimo con la forma del DC-SGC-001 (B49, E4), con datos ficticios: una vista general
// (Asamblea, Dirección con un nombre de persona que no debe cargarse, una gerencia y su unidad) y la
// vista de esa gerencia (gerente, unidad y un cargo con manual pendiente). Debajo de la línea
// separadora va una leyenda que no es parte del diagrama.

const EMU = 9525;
const NS =
  'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

interface BoxStyle {
  readonly geometry?: string;
  readonly fill?: string;
  readonly line?: string;
  readonly dashed?: boolean;
}

const frame = (x: number, y: number, w: number, h: number) =>
  `<a:xfrm><a:off x="${String(x * EMU)}" y="${String(y * EMU)}"/><a:ext cx="${String(w * EMU)}" cy="${String(h * EMU)}"/></a:xfrm>`;

function box(
  id: number,
  at: [number, number, number, number],
  texts: string[],
  style: BoxStyle = {},
) {
  const fill =
    style.fill === undefined ? '' : `<a:solidFill><a:srgbClr val="${style.fill}"/></a:solidFill>`;
  const dash = style.dashed === true ? '<a:prstDash val="dash"/>' : '';
  const line =
    style.line === undefined
      ? ''
      : `<a:ln w="19050"><a:solidFill><a:srgbClr val="${style.line}"/></a:solidFill>${dash}</a:ln>`;
  const paragraphs = texts.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('');
  return `<p:sp><p:nvSpPr><p:cNvPr id="${String(id)}" name="Box ${String(id)}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${frame(...at)}<a:prstGeom prst="${style.geometry ?? 'roundRect'}"><a:avLst/></a:prstGeom>${fill}${line}</p:spPr><p:txBody><a:bodyPr/>${paragraphs}</p:txBody></p:sp>`;
}

function icon(id: number, x: number, y: number, name: string) {
  return `<p:pic><p:nvPicPr><p:cNvPr id="${String(id)}" name="Picture ${String(id)}" descr="${name}_FFFFFF.png"/><p:cNvPicPr/><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/></p:blipFill><p:spPr>${frame(x, y, 24, 24)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}

function connector(id: number, from: number, to: number, dashed = false) {
  const dash = dashed ? '<a:prstDash val="dash"/>' : '';
  return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${String(id)}" name="Connector ${String(id)}"/><p:cNvCxnSpPr><a:stCxn id="${String(from)}" idx="0"/><a:endCxn id="${String(to)}" idx="0"/></p:cNvCxnSpPr><p:nvPr/></p:nvCxnSpPr><p:spPr>${frame(10, 10, 10, 10)}<a:prstGeom prst="bentConnector3"><a:avLst/></a:prstGeom><a:ln w="19050"><a:solidFill><a:srgbClr val="0D1B2A"/></a:solidFill>${dash}</a:ln></p:spPr></p:cxnSp>`;
}

function separator(id: number, y: number) {
  return `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${String(id)}" name="Line ${String(id)}"/><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${frame(48, y, 1491, 0)}<a:prstGeom prst="line"><a:avLst/></a:prstGeom></p:spPr></p:cxnSp>`;
}

function header(title: string) {
  return [
    box(5, [672, 34, 843, 28], ['ESTRUCTURA ORGANIZACIONAL · DC-SGC-001'], { geometry: 'rect' }),
    box(6, [480, 57, 1035, 43], [title], { geometry: 'rect' }),
    box(3, [48, 138, 1491, 4], [], { geometry: 'rect', fill: '0066FF' }),
  ].join('');
}

function legend() {
  return [
    separator(200, 1040),
    box(201, [355, 1054, 115, 21], ['Manual pendiente'], { line: '9CA3AF', dashed: true }),
  ].join('');
}

const slide = (content: string) =>
  `<?xml version="1.0" encoding="UTF-8"?><p:sld ${NS}><p:cSld><p:spTree>${content}</p:spTree></p:cSld></p:sld>`;

const GENERAL = slide(
  header('Organigrama general') +
    box(8, [621, 168, 345, 57], ['Asamblea General de Accionistas', 'Órgano de gobierno']) +
    box(
      15,
      [563, 264, 460, 81],
      [
        'Director General (CEO) — Representante Legal',
        'Persona Ficticia Uno · Nivel estratégico',
        'FT-GTH-002',
      ],
      { line: '0066FF' },
    ) +
    icon(17, 579, 292, 'crown') +
    box(
      41,
      [48, 436, 354, 96],
      ['TST · 2 CARGOS', 'Gerencia de Pruebas', 'Gerente de Pruebas', 'FT-GTH-900'],
      { fill: '0066FF' },
    ) +
    icon(42, 59, 468, 'cpu') +
    box(44, [69, 547, 333, 49], ['Unidad de Pruebas', 'TST-1 · 1 cargos · 1 con manual']) +
    connector(18, 8, 15) +
    connector(43, 15, 41) +
    connector(47, 41, 44) +
    legend(),
);

const PROCESS = slide(
  header('Gerencia de Pruebas (TST)') +
    box(8, [573, 165, 441, 67], ['Gerente de Pruebas', 'FT-GTH-900'], { line: '0066FF' }) +
    box(11, [48, 264, 283, 52], ['TST-1', 'Unidad de Pruebas'], { fill: '0066FF' }) +
    box(14, [65, 328, 265, 59], ['Analista de Pruebas', 'FT-GTH-901'], {
      line: '9CA3AF',
      dashed: true,
    }) +
    connector(13, 8, 11) +
    connector(17, 11, 14) +
    legend(),
);

const SUPPORT = slide(
  box(1, [48, 150, 190, 40], ['Accesos &amp; soporte'], { geometry: 'rect', fill: '0066FF' }) +
    box(2, [48, 225, 230, 40], ['Asesor externo', 'Apoyo']) +
    box(3, [310, 225, 230, 40], ['Comité de participación']) +
    connector(4, 2, 3, true) +
    connector(5, 2, 2) +
    connector(6, 2, 999) +
    connector(7, 999, 3) +
    icon(8, 50, 153, 'not-an-icon'),
);

/** El archivo .pptx con las vistas del ejemplo y, si se pide, una vista de apoyo sin encabezado. */
export function orgChartPptx(includeSupport = false): Buffer {
  const zip = new PizZip();
  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8"?><p:presentation ${NS}><p:sldSz cx="15124113" cy="10688638"/></p:presentation>`,
  );
  zip.file('ppt/slides/slide1.xml', GENERAL);
  zip.file('ppt/slides/slide2.xml', PROCESS);
  if (includeSupport) zip.file('ppt/slides/slide3.xml', SUPPORT);
  return zip.generate({ type: 'nodebuffer' });
}
