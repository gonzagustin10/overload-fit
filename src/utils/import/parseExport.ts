import { parseCsvTable } from '../csv';
import { isHevyExport, parseHevy } from './hevy';
import { isStrongExport, parseStrong, strongWeightUnit } from './strong';
import { ImportFormatError, type ImportSource, type ParseOptions, type ParsedExport } from './types';

/** Qué app generó el archivo, según sus encabezados. null si no se reconoce. */
export function detectSource(headers: readonly string[]): ImportSource | null {
  if (isHevyExport(headers)) return 'hevy';
  if (isStrongExport(headers)) return 'strong';
  return null;
}

/**
 * Lee un CSV exportado de Hevy o Strong. Detecta la app por los encabezados; si `expected` no
 * coincide con lo detectado, falla para no importar un archivo equivocado.
 * @throws ImportFormatError si el archivo está vacío, no se reconoce o no trae sesiones.
 */
export function parseExport(text: string, options: ParseOptions, expected?: ImportSource): ParsedExport {
  const { headers, records } = parseCsvTable(text);
  if (headers.length === 0 || records.length === 0) {
    throw new ImportFormatError('empty', 'El archivo está vacío.');
  }

  const source = detectSource(headers);
  if (!source || (expected && source !== expected)) {
    throw new ImportFormatError(
      'unknown_format',
      expected
        ? `Este archivo no parece una exportación de ${expected === 'hevy' ? 'Hevy' : 'Strong'}.`
        : 'No reconocemos este archivo: tiene que ser el CSV que exporta Hevy o Strong.',
    );
  }

  const parsed =
    source === 'hevy'
      ? parseHevy(records)
      : parseStrong(records, headers, strongWeightUnit(headers), options.weightUnit);
  if (parsed.workouts.length === 0) {
    throw new ImportFormatError('no_workouts', 'El archivo no tiene entrenamientos con series para importar.');
  }
  return parsed;
}
