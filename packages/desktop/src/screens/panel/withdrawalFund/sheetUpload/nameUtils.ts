export const stripMsme = (value: string) =>
  String(value || "")
    .replace(/\s*MSME\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * PDF name repair for IndusInd/Aura:
 * "SIDDE SHA DMSME" → "SIDDESHA D"
 * "Mr Sa nyam KawadkarMSME" → "Mr Sanyam Kawadkar"
 * "Arju un" → "Arjuun" (no overlap trim)
 */
export const repairIndusBankName = (value: string) => {
  let s = String(value || "")
    .replace(/\s+/g, " ")
    .trim();

  s = s.replace(/MSME\s*$/i, "").replace(/\s+/g, " ").trim();
  s = stripMsme(s);

  for (let i = 0; i < 3; i++) {
    const next = s.replace(/\b([A-Z]{2,8})\s+([A-Z]{2,8})\b/g, "$1$2");
    if (next === s) break;
    s = next;
  }

  s = s.replace(/\b([A-Z][a-z]+)\s+([a-z]{2,5})\b/g, "$1$2");
  return s.replace(/\s+/g, " ").trim();
};

/** Mid-word PDF join only: "SIDDE\\nSHA" → "SIDDESHA" */
export const joinPdfBrokenWords = (text: string) =>
  String(text || "").replace(/([A-Za-z])\n([A-Za-z])/g, "$1$2");

/**
 * Match-API name parts:
 * - "IFT-RAJESH-FCM-..." → userName
 * - "basavaraj/ubinx7772" → userName + ifscFirst4 + accountNoLast4
 */
/**
 * Shyam/Kotak sheet names are often spaced ("VANTELA PEER BASHA") while
 * match-withdrawal stores compact tokens ("vantelapeerbasha").
 * Also drop trailing single-letter initials ("NARAYANAPPA H" → "narayanappa").
 */
export const compactShyamMatchName = (raw: string) => {
  const spaced = String(raw || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "";
  const withoutInitials = spaced
    .replace(/\b[A-Za-z]\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const compact = (withoutInitials || spaced).replace(/\s+/g, "");
  return compact.toLowerCase();
};

export const parseSlashBankName = (rawName: string) => {
  let full = String(rawName || "").trim();
  const tagged = full.match(/^(?:IFT|IMPS)-([A-Za-z0-9]+)-FCM(?:-|$)/i);
  if (tagged?.[1]) full = tagged[1];
  full = full.toLowerCase();

  if (!full.includes("/")) return { userName: full };

  const [before, after = ""] = full.split("/");
  const userName = before.trim();
  const code = after.replace(/\s+/g, "");
  const letters = code.replace(/[^a-z]/gi, "");
  const digits = code.replace(/\D/g, "");

  return {
    userName,
    ...(letters.length >= 4
      ? { ifscFirst4: letters.slice(0, 4).toUpperCase() }
      : {}),
    ...(digits.length >= 4 ? { accountNoLast4: digits.slice(-4) } : {}),
  };
};
