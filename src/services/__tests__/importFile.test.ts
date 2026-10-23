import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

import { ImportFileError, looksLikeCsv, MAX_IMPORT_FILE_BYTES, pickCsvFile } from '../importFile';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ File: jest.fn() }));

const picked = (asset: { name: string; size?: number; uri?: string }) =>
  jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///cache/x.csv', lastModified: 0, ...asset }],
  } as DocumentPicker.DocumentPickerResult);

beforeEach(() => {
  jest.mocked(DocumentPicker.getDocumentAsync).mockReset();
  jest.mocked(File).mockReset();
});

describe('looksLikeCsv', () => {
  it('acepta .csv y .txt sin importar mayúsculas', () => {
    expect(['workouts.csv', 'STRONG.CSV', 'export.txt'].map(looksLikeCsv)).toEqual([true, true, true]);
    expect(['foto.png', 'datos.xlsx', 'csv'].map(looksLikeCsv)).toEqual([false, false, false]);
  });
});

describe('pickCsvFile', () => {
  it('devuelve null si se cancela', async () => {
    jest.mocked(DocumentPicker.getDocumentAsync).mockResolvedValue({ canceled: true, assets: null });
    expect(await pickCsvFile()).toBeNull();
  });

  it('lee el texto del archivo elegido', async () => {
    picked({ name: 'workouts.csv', size: 120, uri: 'file:///cache/workouts.csv' });
    jest.mocked(File).mockImplementation(() => ({ text: async () => 'a,b\n1,2' }) as unknown as File);

    expect(await pickCsvFile()).toEqual({ name: 'workouts.csv', text: 'a,b\n1,2' });
    expect(File).toHaveBeenCalledWith('file:///cache/workouts.csv');
  });

  it('rechaza lo que no es un CSV y los archivos enormes', async () => {
    picked({ name: 'foto.png', size: 10 });
    await expect(pickCsvFile()).rejects.toThrow('no es un archivo CSV');

    picked({ name: 'historial.csv', size: MAX_IMPORT_FILE_BYTES + 1 });
    await expect(pickCsvFile()).rejects.toBeInstanceOf(ImportFileError);
  });

  it('avisa si no se puede leer', async () => {
    picked({ name: 'historial.csv', size: 10 });
    jest.mocked(File).mockImplementation(() => ({ text: async () => Promise.reject(new Error('EACCES')) }) as unknown as File);
    await expect(pickCsvFile()).rejects.toThrow('No pudimos leer el archivo');
  });
});
