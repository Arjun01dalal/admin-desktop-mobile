/**
 * PDF text extraction for bank statements (password-aware).
 * Uses pdfjs-dist; falls back to react-pdftotext for unprotected PDFs.
 */
import * as pdfjs from 'pdfjs-dist';

// Vite-friendly worker URL
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

/** MID-wise known PDF passwords */
export const pdfPasswordForMid = (mid: string) => {
  const key = String(mid || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (key.includes('ashok')) return '367677144';
  return '';
};

const isPasswordError = (err: unknown) => {
  const e = err as { name?: string; code?: number; message?: string };
  const name = String(e?.name || '');
  const msg = String(e?.message || '').toLowerCase();
  return (
    name === 'PasswordException' ||
    e?.code === 1 ||
    e?.code === 2 ||
    msg.includes('password')
  );
};

/**
 * Extract PDF text with optional passwords.
 * Clones the buffer per attempt — pdf.js worker detaches ArrayBuffers.
 */
export const extractPdfTextWithPassword = async (file: File, passwords: string[] = []) => {
  const source = new Uint8Array(await file.arrayBuffer());
  const knownPasswords = Array.from(
    new Set(passwords.map((p) => String(p || '').trim()).filter(Boolean)),
  );
  const tried = [...knownPasswords, ''];
  let lastError: unknown;
  let needsPassword = false;

  for (const password of tried) {
    try {
      const dataCopy = source.slice();
      const loadingTask = pdfjs.getDocument({
        data: dataCopy,
        ...(password ? { password } : {}),
      });
      const doc = await loadingTask.promise;
      let text = '';
      for (let pageNo = 1; pageNo <= doc.numPages; pageNo += 1) {
        const page = await doc.getPage(pageNo);
        const content = await page.getTextContent();
        let pageText = '';
        let lastY: number | null = null;
        for (const item of content.items as Array<{ str?: string; transform?: number[] }>) {
          const str = String(item?.str || '');
          if (!str) continue;
          const y = item?.transform?.[5];
          if (lastY != null && typeof y === 'number' && Math.abs(lastY - y) > 3) {
            pageText += '\n';
          } else if (pageText && !pageText.endsWith(' ') && !pageText.endsWith('\n')) {
            pageText += ' ';
          }
          pageText += str;
          if (typeof y === 'number') lastY = y;
        }
        text += `${pageText}\n`;
      }
      if (!String(text || '').trim() && knownPasswords.length === 0) {
        needsPassword = true;
      }
      return text;
    } catch (err) {
      lastError = err;
      if (isPasswordError(err)) needsPassword = true;
    }
  }

  if (!needsPassword) {
    try {
      const pdfToText = (await import('react-pdftotext')).default;
      return await pdfToText(file);
    } catch {
      /* fall through */
    }
  }

  throw (
    lastError ||
    new Error(
      needsPassword
        ? 'PDF password-protected hai — sahi password daalo aur dubara try karo'
        : 'PDF read fail — password galat ho sakta hai ya file corrupt hai',
    )
  );
};
