/**
 * Lector de CSV sin dependencias. Tolera lo que producen las apps de entrenamiento:
 * separador coma, punto y coma o tabulación (se detecta en la primera línea), valores entre
 * comillas con comillas escapadas (""), saltos de línea dentro de comillas, BOM y CRLF.
 */

const DELIMITERS = [',', ';', '\t'] as const;
export type CsvDelimiter = (typeof DELIMITERS)[number];

/** El separador que más aparece en la primera línea, fuera de comillas. Empata → coma. */
export function detectDelimiter(text: string): CsvDelimiter {
  const counts = new Map<CsvDelimiter, number>(DELIMITERS.map((d) => [d, 0]));
  let quoted = false;
  for (const char of text) {
    if (char === '"') quoted = !quoted;
    else if (!quoted && (char === '\n' || char === '\r')) break;
    else if (!quoted && counts.has(char as CsvDelimiter)) counts.set(char as CsvDelimiter, (counts.get(char as CsvDelimiter) ?? 0) + 1);
  }
  let best: CsvDelimiter = ',';
  for (const d of DELIMITERS) if ((counts.get(d) ?? 0) > (counts.get(best) ?? 0)) best = d;
  return best;
}

/** Filas de valores. Las líneas totalmente vacías se descartan. */
export function parseCsv(input: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input;
  const delimiter = detectDelimiter(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  const endField = () => {
    row.push(field);
    field = '';
  };
  const endRow = () => {
    endField();
    if (row.some((value) => value.trim() !== '')) rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i] as string;
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) endField();
    else if (char === '\n') endRow();
    else if (char === '\r') {
      if (text[i + 1] === '\n') i++;
      endRow();
    } else field += char;
  }
  if (field !== '' || row.length > 0) endRow();
  return rows;
}

export interface CsvTable {
  /** Encabezados en minúsculas y sin espacios en los bordes. */
  headers: string[];
  /** Una fila por registro, indexada por encabezado. Los valores se recortan. */
  records: Record<string, string>[];
}

/** La primera fila son los encabezados. Las filas más cortas se completan con vacío. */
export function parseCsvTable(text: string): CsvTable {
  const [headerRow, ...body] = parseCsv(text);
  const headers = (headerRow ?? []).map((h) => h.trim().toLowerCase());
  const records = body.map((values) =>
    Object.fromEntries(headers.map((header, i) => [header, (values[i] ?? '').trim()] as const)),
  );
  return { headers, records };
}
