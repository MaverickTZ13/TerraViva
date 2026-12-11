/**
 * Generador profesional de archivos Microsoft Excel (.xlsx / OOXML) 100% en navegador,
 * sin dependencias pesadas ni polyfills de Node.
 *
 * Características incluidas en cada libro generado:
 * - Múltiples hojas con formato visual hotelero (cabeceras oscuras/terracota, filas cebra, bordes).
 * - Fórmulas reales de Excel (=SUM, =COUNTA, =IFERROR) con valor precalculado y recálculo al abrir.
 * - AutoFilter interactivo activado en las tablas de datos (permite filtrar y ordenar en Excel).
 * - Paneles inmovilizados (Freeze Panes) para mantener visibles los encabezados al desplazarse.
 * - Formato de moneda peruana ("S/ "#,##0.00), porcentajes y anchos de columna autoajustados.
 */

export type ExcelStyleId =
  | 0 // Default
  | 1 // Title banner (white bold 14pt on charcoal)
  | 2 // Subtitle banner (charcoal italic on soft sand)
  | 3 // Table header (white bold on terracotta)
  | 4 // Cell normal left
  | 5 // Cell zebra left (soft sand)
  | 6 // Cell currency PEN ("S/ "#,##0.00)
  | 7 // Cell currency PEN zebra
  | 8 // Total row label (bold on charcoal/sand)
  | 9 // Total row currency (bold "S/ "#,##0.00 on sand)
  | 10 // Badge OK (green text on light olive)
  | 11 // Badge WARN (amber/dark text on light amber)
  | 12 // Badge DANGER (red bold on light red)
  | 13 // Section header (white bold on olive)
  | 14 // Percentage (0.0%)
  | 15; // Center normal

export interface ExcelCell {
  value: string | number;
  formula?: string;
  style?: ExcelStyleId;
}

export interface ExcelMerge {
  startCol: number; // 1-based
  startRow: number; // 1-based
  endCol: number;
  endRow: number;
}

export interface ExcelSheetSpec {
  name: string;
  rows: Array<Array<ExcelCell | string | number | null>>;
  colWidths?: number[];
  merges?: ExcelMerge[];
  freezeRow?: number; // Congela filas 1..freezeRow
  autoFilter?: {
    startCol: number;
    startRow: number;
    endCol: number;
    endRow: number;
  };
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function colIndexToLetter(col1Based: number): string {
  let n = col1Based;
  let result = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

function sanitizeSheetName(name: string, index: number): string {
  const cleaned = name.replace(/[\\/*?:\[\]]/g, '').trim().slice(0, 31);
  return cleaned || `Hoja${index + 1}`;
}

function buildStylesXml(): string {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="2">
    <numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/>
    <numFmt numFmtId="165" formatCode="0.0%"/>
  </numFmts>
  <fonts count="8">
    <font><sz val="10"/><color rgb="FF262626"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF525252"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF1F2421"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF2D5A27"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF92400E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFB91C1C"/><name val="Calibri"/></font>
  </fonts>
  <fills count="9">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1F2421"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF6F1E9"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFB8502C"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF556B45"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEAF3EC"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEF3C7"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE2D9CC"/></left>
      <right style="thin"><color rgb="FFE2D9CC"/></right>
      <top style="thin"><color rgb="FFE2D9CC"/></top>
      <bottom style="thin"><color rgb="FFE2D9CC"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF1F2421"/></left>
      <right style="thin"><color rgb="FF1F2421"/></right>
      <top style="medium"><color rgb="FF1F2421"/></top>
      <bottom style="double"><color rgb="FF1F2421"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="16">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="3" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="4" fillId="3" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="8" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="3" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;
}

function buildWorksheetXml(sheet: ExcelSheetSpec, isFirstSheet: boolean): string {
  // Calcular anchos automáticos si no fueron provistos
  const maxCols = sheet.rows.reduce((m, r) => Math.max(m, r.length), 1);
  const autoWidths = new Array<number>(maxCols).fill(12);

  for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
    const row = sheet.rows[rIdx];
    // Ignorar filas de título fusionadas al calcular ancho individual
    const isMergedTitle =
      sheet.merges?.some(
        (m) => rIdx + 1 >= m.startRow && rIdx + 1 <= m.endRow && m.endCol > m.startCol
      ) ?? false;
    if (isMergedTitle) continue;

    for (let cIdx = 0; cIdx < row.length; cIdx++) {
      const cell = row[cIdx];
      if (cell === null || cell === undefined) continue;
      const val = typeof cell === 'object' ? cell.value : cell;
      const strLen = String(val).length;
      autoWidths[cIdx] = Math.min(44, Math.max(autoWidths[cIdx], strLen + 4));
    }
  }

  const widths = sheet.colWidths
    ? sheet.colWidths.map((w, i) => w || autoWidths[i] || 14)
    : autoWidths;

  const colsXml = `<cols>${widths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w}" customWidth="1"/>`
    )
    .join('')}</cols>`;

  const freezeXml =
    sheet.freezeRow && sheet.freezeRow > 0
      ? `<pane ySplit="${sheet.freezeRow}" topLeftCell="A${sheet.freezeRow + 1}" activePane="bottomLeft" state="frozen"/>`
      : '';

  const rowsXml = sheet.rows
    .map((row, rIdx) => {
      const rowNum = rIdx + 1;
      const heightAttr = rowNum === 1 ? ' ht="28" customHeight="1"' : rowNum === 2 ? ' ht="20" customHeight="1"' : ' ht="20" customHeight="1"';
      const cellsXml = row
        .map((rawCell, cIdx) => {
          if (rawCell === null || rawCell === undefined) return '';
          const colRef = `${colIndexToLetter(cIdx + 1)}${rowNum}`;
          const cellObj: ExcelCell =
            typeof rawCell === 'object' ? rawCell : { value: rawCell, style: 4 };
          const styleAttr = cellObj.style !== undefined ? ` s="${cellObj.style}"` : '';

          if (cellObj.formula) {
            const cachedVal =
              typeof cellObj.value === 'number' && Number.isFinite(cellObj.value)
                ? `<v>${cellObj.value}</v>`
                : '';
            return `<c r="${colRef}"${styleAttr}><f>${escapeXml(cellObj.formula)}</f>${cachedVal}</c>`;
          }

          if (typeof cellObj.value === 'number' && Number.isFinite(cellObj.value)) {
            return `<c r="${colRef}"${styleAttr}><v>${cellObj.value}</v></c>`;
          }

          return `<c r="${colRef}" t="inlineStr"${styleAttr}><is><t>${escapeXml(
            String(cellObj.value)
          )}</t></is></c>`;
        })
        .join('');
      return `<row r="${rowNum}"${heightAttr}>${cellsXml}</row>`;
    })
    .join('');

  const autoFilterXml = sheet.autoFilter
    ? `<autoFilter ref="${colIndexToLetter(sheet.autoFilter.startCol)}${sheet.autoFilter.startRow}:${colIndexToLetter(sheet.autoFilter.endCol)}${sheet.autoFilter.endRow}"/>`
    : '';

  const mergesXml =
    sheet.merges && sheet.merges.length > 0
      ? `<mergeCells count="${sheet.merges.length}">${sheet.merges
          .map(
            (m) =>
              `<mergeCell ref="${colIndexToLetter(m.startCol)}${m.startRow}:${colIndexToLetter(m.endCol)}${m.endRow}"/>`
          )
          .join('')}</mergeCells>`
      : '';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView${isFirstSheet ? ' tabSelected="1"' : ''} workbookViewId="0">${freezeXml}</sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="20"/>
  ${colsXml}
  <sheetData>${rowsXml}</sheetData>
  ${autoFilterXml}
  ${mergesXml}
</worksheet>`;
}

// ======================== GENERADOR ZIP PURO (STORED, RFC PKWARE) ========================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC32_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZipBuffer(entries: Array<{ path: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  const now = new Date();
  const dosTime =
    ((now.getHours() & 0x1f) << 11) |
    ((now.getMinutes() & 0x3f) << 5) |
    ((now.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((Math.max(1980, now.getFullYear()) - 1980) & 0x7f) << 9) |
    (((now.getMonth() + 1) & 0x0f) << 5) |
    (now.getDate() & 0x1f);

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.path);
    const dataBytes = encoder.encode(entry.content);
    const checksum = crc32(dataBytes);
    const size = dataBytes.length;

    // Local file header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed 2.0
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // method 0 = STORED
    lv.setUint16(10, dosTime, true);
    lv.setUint16(12, dosDate, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0x0800, true); // UTF-8 flag
    cv.setUint16(10, 0, true); // method 0 = STORED
    cv.setUint16(12, dosTime, true);
    cv.setUint16(14, dosDate, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra len
    cv.setUint16(32, 0, true); // comment len
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attrs
    cv.setUint32(38, 0, true); // external attrs
    cv.setUint32(42, offset, true); // local header offset
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, p) => acc + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLength = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalLength);
  let cursor = 0;
  for (const part of localParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  output.set(eocd, cursor);
  return output;
}

/**
 * Construye el binario completo de un libro Excel (.xlsx) válido.
 */
export function buildXlsxWorkbook(sheets: ExcelSheetSpec[]): Uint8Array {
  if (sheets.length === 0) {
    throw new Error('Debe incluir al menos una hoja en el libro Excel.');
  }

  const sanitizedSheets = sheets.map((s, i) => ({
    ...s,
    name: sanitizeSheetName(s.name, i),
  }));

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sanitizedSheets
    .map(
      (_s, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sanitizedSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
  <calcPr calcId="191029" fullCalcOnLoad="1"/>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${sanitizedSheets
    .map(
      (_s, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rId${sanitizedSheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const entries: Array<{ path: string; content: string }> = [
    { path: '[Content_Types].xml', content: contentTypesXml },
    { path: '_rels/.rels', content: rootRelsXml },
    { path: 'xl/workbook.xml', content: workbookXml },
    { path: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { path: 'xl/styles.xml', content: buildStylesXml() },
    ...sanitizedSheets.map((s, i) => ({
      path: `xl/worksheets/sheet${i + 1}.xml`,
      content: buildWorksheetXml(s, i === 0),
    })),
  ];

  return buildZipBuffer(entries);
}

/**
 * Dispara la descarga inmediata de un archivo .xlsx en el navegador.
 */
export function downloadXlsxFile(sheets: ExcelSheetSpec[], filename: string): void {
  const bytes = buildXlsxWorkbook(sheets);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
