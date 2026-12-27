// Partes fijas del libro de Excel institucional (B52, etapa 6). Letra, tamaños, colores, bordes y
// alturas son los de la plantilla oficial PLANTILLA_FORMATO_EXCEL_ARZA_TECH.

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const OFFICE = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006';

export const SHEET_OPEN = `${XML}<worksheet xmlns="${MAIN}" xmlns:r="${OFFICE}">`;

/** Posición de cada estilo en cellXfs, en el mismo orden de `XFS`. */
export const STYLE = {
  plain: 0,
  title: 1,
  label: 2,
  code: 3,
  identity: 4,
  header: 5,
  text: 6,
  date: 7,
  datetime: 8,
  money: 9,
  number: 10,
  percent: 11,
  totalLabel: 12,
  totalMoney: 13,
  totalNumber: 14,
  note: 15,
  signHeader: 16,
  signCell: 17,
  legal: 18,
  frame: 19,
  position: 20,
} as const;

function font(size: number, color: string, mark = ''): string {
  return `<font>${mark}<sz val="${String(size)}"/><color rgb="FF${color}"/><name val="Arial"/></font>`;
}

const FONTS = [
  font(9, '1E293B'),
  font(12, '0D1B2A', '<b/>'),
  font(9, '6B7280'),
  font(9, '0066FF', '<b/>'),
  font(11, '0066FF', '<b/>'),
  font(9, 'FFFFFF', '<b/>'),
  font(9, '6B7280', '<i/>'),
  font(9, '0D1B2A', '<b/>'),
  font(10, '1E293B'),
  font(7, '6B7280'),
];

function fill(color: string): string {
  return `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor rgb="FF${color}"/></patternFill></fill>`;
}

function border(color: string): string {
  const side = (name: string) => `<${name} style="thin"><color rgb="FF${color}"/></${name}>`;
  return `<border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border>`;
}

/** Formatos propios. Excel cambia los separadores según la configuración regional del equipo. */
const NUMBER_FORMATS = [
  '<numFmt numFmtId="164" formatCode="dd/mm/yyyy"/>',
  '<numFmt numFmtId="165" formatCode="dd/mm/yyyy\\ hh:mm"/>',
  '<numFmt numFmtId="166" formatCode="&quot;$&quot;\\ #,##0.00"/>',
  '<numFmt numFmtId="167" formatCode="#,##0.##"/>',
  '<numFmt numFmtId="168" formatCode="0.00&quot; %&quot;"/>',
];

function xf(format: number, fontId: number, fillId: number, borderId: number, align: string) {
  return `<xf numFmtId="${String(format)}" fontId="${String(fontId)}" fillId="${String(fillId)}" borderId="${String(borderId)}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" ${align}/></xf>`;
}

const CENTER = 'horizontal="center" wrapText="1"';
const LEFT = 'horizontal="left" wrapText="1" indent="1"';
const RIGHT = 'horizontal="right"';

const XFS = [
  xf(0, 0, 0, 0, LEFT),
  xf(0, 1, 0, 1, CENTER),
  xf(0, 2, 2, 1, CENTER),
  xf(0, 4, 2, 1, CENTER),
  xf(0, 3, 0, 1, LEFT),
  xf(0, 5, 3, 1, CENTER),
  xf(0, 0, 0, 2, LEFT),
  xf(164, 0, 0, 2, CENTER),
  xf(165, 0, 0, 2, CENTER),
  xf(166, 0, 0, 2, RIGHT),
  xf(167, 0, 0, 2, RIGHT),
  xf(168, 0, 0, 2, RIGHT),
  xf(0, 7, 2, 2, LEFT),
  xf(166, 7, 2, 2, RIGHT),
  xf(167, 7, 2, 2, RIGHT),
  xf(0, 6, 0, 0, LEFT),
  xf(0, 5, 3, 1, CENTER),
  xf(0, 8, 0, 1, CENTER),
  xf(0, 9, 0, 0, CENTER),
  xf(0, 0, 0, 1, CENTER),
  xf(0, 0, 0, 2, CENTER),
];

function group(name: string, items: readonly string[]): string {
  return `<${name} count="${String(items.length)}">${items.join('')}</${name}>`;
}

export const STYLES_XML = [
  XML,
  `<styleSheet xmlns="${MAIN}">`,
  group('numFmts', NUMBER_FORMATS),
  group('fonts', FONTS),
  group('fills', [
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    fill('F1F5F9'),
    fill('0D1B2A'),
  ]),
  group('borders', [
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    border('94A3B8'),
    border('CBD5E1'),
  ]),
  group('cellStyleXfs', ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>']),
  group('cellXfs', XFS),
  '</styleSheet>',
].join('');

const SPREADSHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml';

export const CONTENT_TYPES_XML = [
  XML,
  `<Types xmlns="${PACKAGE}/content-types">`,
  '<Default Extension="png" ContentType="image/png"/>',
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
  '<Default Extension="xml" ContentType="application/xml"/>',
  `<Override PartName="/xl/workbook.xml" ContentType="${SPREADSHEET}.sheet.main+xml"/>`,
  `<Override PartName="/xl/worksheets/sheet1.xml" ContentType="${SPREADSHEET}.worksheet+xml"/>`,
  `<Override PartName="/xl/styles.xml" ContentType="${SPREADSHEET}.styles+xml"/>`,
  '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>',
  '</Types>',
].join('');

function relations(items: readonly (readonly [id: string, type: string, target: string])[]) {
  const lines = items.map(
    ([id, type, target]) =>
      `<Relationship Id="${id}" Type="${OFFICE}/${type}" Target="${target}"/>`,
  );
  return `${XML}<Relationships xmlns="${PACKAGE}/relationships">${lines.join('')}</Relationships>`;
}

export const ROOT_RELATIONS_XML = relations([['rId1', 'officeDocument', 'xl/workbook.xml']]);
export const BOOK_RELATIONS_XML = relations([
  ['rId1', 'worksheet', 'worksheets/sheet1.xml'],
  ['rId2', 'styles', 'styles.xml'],
]);
export const SHEET_RELATIONS_XML = relations([['rId1', 'drawing', '../drawings/drawing1.xml']]);
export const DRAWING_RELATIONS_XML = relations([['rId1', 'image', '../media/logo.png']]);

/** El libro con su única hoja; las seis primeras filas se repiten en cada página impresa. */
export function workbookXml(lastColumn: string, lastRow: number, headerRow: number): string {
  const name = (key: string, range: string) =>
    `<definedName name="_xlnm.${key}" localSheetId="0">REPORTE!${range}</definedName>`;
  return [
    XML,
    `<workbook xmlns="${MAIN}" xmlns:r="${OFFICE}">`,
    '<sheets><sheet name="REPORTE" sheetId="1" r:id="rId1"/></sheets><definedNames>',
    name('Print_Area', `$A$1:$${lastColumn}$${String(lastRow)}`),
    name('Print_Titles', `$1:$${String(headerRow)}`),
    '</definedNames></workbook>',
  ].join('');
}

/** El logo en la esquina, con el tamaño de la plantilla. */
export const DRAWING_XML = [
  XML,
  `<xdr:wsDr xmlns:xdr="${DRAWING}/spreadsheetDrawing" xmlns:a="${DRAWING}/main"><xdr:oneCellAnchor>`,
  '<xdr:from><xdr:col>0</xdr:col><xdr:colOff>133350</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>95250</xdr:rowOff></xdr:from>',
  '<xdr:ext cx="1581150" cy="1028700"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="Logo de la empresa"/>',
  '<xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill>',
  `<a:blip xmlns:r="${OFFICE}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`,
  '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1581150" cy="1028700"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>',
  '</xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>',
].join('');
