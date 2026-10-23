import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

/** Un CSV de historial pesa pocos MB; esto evita leer en memoria un archivo cualquiera. */
export const MAX_IMPORT_FILE_BYTES = 25 * 1024 * 1024;

export class ImportFileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportFileError';
  }
}

export interface PickedCsv {
  name: string;
  text: string;
}

/** Lo que el selector devuelve (o el nombre del archivo) tiene pinta de ser un CSV. */
export const looksLikeCsv = (name: string): boolean => /\.(csv|txt)$/i.test(name.trim());

/**
 * Deja elegir un archivo y devuelve su texto. null si el usuario cancela.
 * No se filtra por tipo MIME: en Android muchos CSV llegan como "octet-stream" y el selector los ocultaría.
 * @throws ImportFileError si no parece un CSV, es muy grande o no se puede leer.
 */
export async function pickCsvFile(): Promise<PickedCsv | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', multiple: false, copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) return null;

  if (!looksLikeCsv(asset.name)) {
    throw new ImportFileError(`"${asset.name}" no es un archivo CSV. Elegí el que exportaste desde la app.`);
  }
  if ((asset.size ?? 0) > MAX_IMPORT_FILE_BYTES) {
    throw new ImportFileError('El archivo es demasiado grande (más de 25 MB).');
  }
  try {
    return { name: asset.name, text: await new File(asset.uri).text() };
  } catch {
    throw new ImportFileError('No pudimos leer el archivo. Probá de nuevo o exportalo otra vez.');
  }
}
