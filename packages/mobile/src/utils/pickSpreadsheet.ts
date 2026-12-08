/**
 * Crash-safe spreadsheet picker.
 * Never statically imports `expo-document-picker` (missing native module hard-crashes OTA builds).
 */
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';

export type PickedSpreadsheet = {
  name: string;
  uri?: string;
  /** Raw base64 (no data: prefix). */
  base64?: string;
  mimeType?: string | null;
};

type NativeDocPicker = {
  getDocumentAsync: (options: {
    type: string | string[];
    copyToCacheDirectory?: boolean;
    multiple?: boolean;
    base64?: boolean;
  }) => Promise<{
    canceled: boolean;
    assets?: Array<{
      uri?: string;
      name?: string;
      mimeType?: string | null;
      base64?: string;
    }> | null;
  }>;
};

function stripDataUrlBase64(value: string): string {
  const idx = value.indexOf('base64,');
  return idx >= 0 ? value.slice(idx + 'base64,'.length) : value;
}

function pickViaHtmlInput(): Promise<PickedSpreadsheet | null> {
  type DomDoc = {
    createElement: (tag: string) => DomInput;
    body: { appendChild: (node: DomInput) => void };
  };
  type DomInput = {
    type: string;
    accept: string;
    style: { display: string };
    files?: Array<{ name: string; type: string }> | null;
    remove: () => void;
    click: () => void;
    addEventListener: (event: string, cb: () => void) => void;
  };
  type DomFileReader = {
    result?: string | null;
    onerror: (() => void) | null;
    onload: (() => void) | null;
    readAsDataURL: (file: { name: string; type: string }) => void;
  };

  const g = globalThis as unknown as {
    document?: DomDoc;
    FileReader?: new () => DomFileReader;
    URL?: { createObjectURL: (f: unknown) => string };
  };
  const doc = g.document;
  const FileReaderCtor = g.FileReader;
  const UrlApi = g.URL;
  if (!doc?.createElement || !FileReaderCtor) {
    return Promise.resolve(null);
  }
  return new Promise((resolve, reject) => {
    const input = doc.createElement('input');
    input.type = 'file';
    input.accept =
      '.xlsx,.xls,.csv,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    input.style.display = 'none';
    doc.body.appendChild(input);

    const cleanup = () => {
      input.remove();
    };

    input.addEventListener('cancel', () => {
      cleanup();
      resolve(null);
    });

    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        cleanup();
        resolve(null);
        return;
      }
      const reader = new FileReaderCtor();
      reader.onerror = () => {
        cleanup();
        reject(new Error('Failed to read selected file'));
      };
      reader.onload = () => {
        const result = String(reader.result || '');
        cleanup();
        resolve({
          name: file.name,
          mimeType: file.type || null,
          base64: stripDataUrlBase64(result),
          uri: UrlApi ? UrlApi.createObjectURL(file) : undefined,
        });
      };
      reader.readAsDataURL(file);
    });

    input.click();
  });
}

/**
 * Open system file picker for .xlsx / .csv.
 * Returns null if user cancels.
 * Throws with code UPDATE_REQUIRED when native picker is not in this binary.
 */
export async function pickSpreadsheetFile(): Promise<PickedSpreadsheet | null> {
  if (Platform.OS === 'web') {
    return pickViaHtmlInput();
  }

  const native = requireOptionalNativeModule<NativeDocPicker>('ExpoDocumentPicker');
  if (!native?.getDocumentAsync) {
    const err = new Error(
      'File upload needs a newer app install (native update). OTA alone cannot enable document picker.',
    );
    (err as Error & { code?: string }).code = 'UPDATE_REQUIRED';
    throw err;
  }

  const result = await native.getDocumentAsync({
    type: [
      'text/csv',
      'text/comma-separated-values',
      'application/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '*/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
    base64: true,
  });

  if (result.canceled || !result.assets?.length) return null;
  const asset = result.assets[0];
  return {
    name: asset.name || 'sheet.xlsx',
    uri: asset.uri,
    mimeType: asset.mimeType,
    base64: asset.base64 ? stripDataUrlBase64(asset.base64) : undefined,
  };
}
