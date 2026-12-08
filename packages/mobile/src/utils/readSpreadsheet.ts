/**
 * Read .xlsx / .csv into row objects.
 * CSV parses without SheetJS; xlsx is loaded lazily to avoid Hermes startup crashes.
 */
import * as FileSystem from 'expo-file-system/legacy';
import type { PickedSpreadsheet } from './pickSpreadsheet';

const MAX_SPREADSHEET_ROWS = 100_000;

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(field);
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((values) => values.some((value) => value.trim()));
}

function rowsFromMatrix(matrix: unknown[][]): Record<string, unknown>[] {
  if (!matrix.length) return [];
  const headers = (matrix[0] || []).map((value, index) => {
    const header = String(value ?? '').trim();
    return header || `Column ${index + 1}`;
  });
  return matrix
    .slice(1)
    .filter((row) => row.some((cell) => String(cell ?? '').trim()))
    .map((row) =>
      Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ''])),
    );
}

function decodeBase64ToUtf8(base64: string): string {
  // Prefer browser atob; fall back to global Buffer when present.
  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    try {
      return new TextDecoder('utf-8').decode(bytes);
    } catch {
      return binary;
    }
  }
  const Buf = (globalThis as { Buffer?: { from: (s: string, enc: string) => { toString: (e: string) => string } } }).Buffer;
  if (Buf) return Buf.from(base64, 'base64').toString('utf8');
  throw new Error('Cannot decode CSV on this platform');
}

async function parseXlsxBase64(
  base64: string,
  options?: { allSheets?: boolean },
): Promise<Record<string, unknown>[]> {
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(base64, { type: 'base64', raw: false });
  const sheetNames = options?.allSheets
    ? workbook.SheetNames
    : workbook.SheetNames.slice(0, 1);
  return sheetNames.flatMap((name) => {
    const sheet = workbook.Sheets[name];
    if (!sheet) return [];
    const matrix = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    }) as unknown[][];
    return rowsFromMatrix(matrix);
  });
}

async function resolveBase64(pick: PickedSpreadsheet): Promise<string> {
  if (pick.base64) return pick.base64;
  if (!pick.uri) throw new Error('No file data');
  return FileSystem.readAsStringAsync(pick.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
}

/** Read a picked spreadsheet into header→value rows. */
export async function readSpreadsheetFromPick(
  pick: PickedSpreadsheet,
  options?: { allSheets?: boolean; maxRows?: number },
): Promise<Record<string, unknown>[]> {
  const name = String(pick.name || '').toLowerCase();
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls') && !name.endsWith('.csv')) {
    throw new Error('Only .xlsx, .xls, or .csv files are supported');
  }

  const maxRows = Math.min(options?.maxRows || MAX_SPREADSHEET_ROWS, MAX_SPREADSHEET_ROWS);
  const base64 = await resolveBase64(pick);

  let rows: Record<string, unknown>[];
  if (name.endsWith('.csv')) {
    rows = rowsFromMatrix(csvRows(decodeBase64ToUtf8(base64)));
  } else {
    rows = await parseXlsxBase64(base64, options);
  }

  if (rows.length > maxRows) {
    throw new Error(`Spreadsheet exceeds max ${maxRows} rows`);
  }
  return rows;
}

/** @deprecated Use readSpreadsheetFromPick */
export async function readSpreadsheetFromUri(
  pick: { name: string; uri: string; mimeType?: string | null },
  options?: { allSheets?: boolean; maxRows?: number },
): Promise<Record<string, unknown>[]> {
  return readSpreadsheetFromPick(pick, options);
}
