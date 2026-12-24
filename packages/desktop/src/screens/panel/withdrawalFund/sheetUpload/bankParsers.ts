import { cleanName, formatAmount } from './utils';
import {
  compactShyamMatchName,
  joinPdfBrokenWords,
  repairIndusBankName,
} from './nameUtils';

const NAUTICS_FEE = 5.9;

/**
 * Kotak credits failed IMPS as IMPS-RTN / AMOUNT LIMIT EXCEEDED.
 * We do NOT parse RTN as a sheet row — only collect its amount so the
 * original debit (same amount) can be removed from results.
 */
export const collectImpsRtnAmounts = (text: string): number[] => {
  const flat = String(text || "").replace(/\s+/g, " ");
  const amounts: number[] = [];
  const push = (raw: string | undefined) => {
    const amt = formatAmount(raw);
    // Ignore tiny noise amounts from footer fee text
    if (amt >= 1) amounts.push(amt);
  };

  // 1) IMPS-RTN … first money amount within ~250 chars
  for (const m of flat.matchAll(/IMPS\s*[-–—]?\s*RTN[\s\S]{0,250}?([\d,]+\.\d{2})/gi)) {
    push(m[1]);
  }

  // 2) AMOUNT LIMIT EXCEEDED … amount (same Kotak return narration)
  if (!amounts.length) {
    for (const m of flat.matchAll(
      /AMOUNT\s+LIMIT\s+EXCEEDED[\s\S]{0,250}?([\d,]+\.\d{2})/gi,
    )) {
      push(m[1]);
    }
  }

  // 3) Line-wise with deep look-ahead (PDF wraps RTN / FCM / amount)
  if (!amounts.length) {
    const lines = String(text || "").split(/\r?\n/);
    for (let i = 0; i < lines.length; i += 1) {
      if (!/IMPS\s*[-–—]?\s*RTN|AMOUNT\s+LIMIT\s+EXCEEDED/i.test(lines[i] || "")) {
        continue;
      }
      const window = lines.slice(i, i + 10).join(" ");
      const match = window.match(/([\d,]+\.\d{2})/);
      push(match?.[1]);
    }
  }

  return amounts;
};

/** Drop one sheet payout per IMPS-RTN amount (same value). */
export const dropImpsRtnMatchedRows = <T extends Record<string, any>>(
  rows: T[],
  rtnAmounts: number[],
): T[] => {
  if (!rtnAmounts.length || !rows?.length) return rows;
  const pending = [...rtnAmounts];
  return rows.filter((row) => {
    const amt = Number(row?.Amount ?? row?.amount);
    if (!Number.isFinite(amt) || amt <= 0) return true;
    const idx = pending.findIndex((r) => Math.abs(r - amt) < 0.001);
    if (idx < 0) return true;
    pending.splice(idx, 1);
    return false;
  });
};

/**
 * Ashok Enterprises — HDFC statement
 * Narration: IMPS-{ref}-{NAME}-{BANK4}-XXXX{last4}-WDL
 * PDF wraps mid-token (CN|RB, XXXX|XX2460, name|ISHOR), so rejoin lines first.
 */
const joinAshokImpsLines = (text: string) => {
  const out: string[] = [];
  for (const line of String(text || "").split(/\r?\n/)) {
    const raw = String(line || "").replace(/\s+$/g, "");
    if (!raw.trim()) {
      out.push(raw);
      continue;
    }
    const prev = out[out.length - 1] || "";
    if (
      /IMPS-\d+/i.test(prev) &&
      !/^\s*\d{2}\/\d{2}\/\d{2}\b/.test(raw) &&
      !/STATEMENT\s+SUMMARY/i.test(raw)
    ) {
      out[out.length - 1] = prev.replace(/\s+$/g, "") + raw.trim();
      continue;
    }
    out.push(raw);
  }
  return out.join("\n");
};

const parseAshokHdfc = (text: string, _cleanText: string) => {
  const isAshok =
    /ASHOK\s+ENTERPRISES/i.test(text) ||
    (/HDFC\s+BANK/i.test(text) &&
      /IMPS-\d+-[\s\S]*?X+\d{3,4}-WDL\b/i.test(text));
  if (!isAshok) return [] as any[];

  const joined = joinAshokImpsLines(text);
  const results: any[] = [];
  const seen = new Set<string>();

  for (const line of joined.split(/\r?\n/)) {
    if (!/IMPS-\d+/i.test(line) || !/WDL/i.test(line)) continue;

    const start = line.match(/(\d{2}\/\d{2}\/\d{2})\s+(IMPS-\d+-.+)/i);
    if (!start) continue;
    const rest = start[2];

    // Value date + withdrawal + closing sit between broken narration pieces
    const amtMatch = rest.match(
      /(\d{2}\/\d{2}\/\d{2})\s+([\d,]+\.\d{2})\s+([\d,]+\.\d{2})/,
    );
    if (!amtMatch || amtMatch.index == null) continue;

    const dateRaw = amtMatch[1] || start[1] || "";
    const amountRaw = amtMatch[2];
    let before = rest.slice(0, amtMatch.index).trim();
    const after = rest.slice(amtMatch.index + amtMatch[0].length).trim();
    // drop cheque/ref no. stuck at end of before
    before = before.replace(/\s+0*\d{10,}\s*$/g, "").trim();

    let narration = before;
    if (after) {
      const afterClean = after.split(/STATEMENT\s+SUMMARY/i)[0].trim();
      if (
        /[A-Za-z0-9]$/.test(before) &&
        /^[A-Za-z0-9X-]/.test(afterClean)
      ) {
        narration = before + afterClean;
      } else {
        narration = `${before} ${afterClean}`.trim();
      }
    }

    narration = narration
      .replace(/\s*-\s*/g, "-")
      .replace(/\s+/g, " ")
      .trim();
    // Keep only through first -WDL
    const wdlAt = narration.toUpperCase().indexOf("-WDL");
    if (wdlAt >= 0) narration = narration.slice(0, wdlAt + 4);

    const parsed = narration.match(
      /IMPS-(\d+)-(.+?)-([A-Z]{4})-(X+\d{3,4})-WDL/i,
    );
    if (!parsed) continue;

    const impsNo = parsed[1];
    const nameRaw = String(parsed[2] || "")
      .replace(/-/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const bankCode = String(parsed[3] || "").toUpperCase();
    const last4 = String(parsed[4] || "").replace(/\D/g, "").slice(-4);
    if (!nameRaw || !amountRaw || !last4) continue;

    const key = `${impsNo}|${last4}|${amountRaw}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const amount = formatAmount(amountRaw);
    results.push({
      date: dateRaw,
      name: nameRaw,
      userName: cleanName(nameRaw),
      IMPS: impsNo,
      bankCode,
      ifscFirst4: bankCode,
      accountNoLast4: last4,
      enrichMode: "accountNoLast4",
      amount,
      Name: cleanName(nameRaw),
      Amount: amount,
      "Ac No": "",
      IFSC: "",
      Number: "",
    });
  }
  return results;
};

/**
 * Nautics (Axis) statement
 * - IMPS/P2A/…/X{acct}/BANK(/wdrl)? {amt} DR → amount - 5.90, match by accountNoLast4
 * - INB/IFT/{Name}/… {amt} DR → amount as-is, match by getAllTransaction(userBankName)
 */
const parseNauticsAxis = (text: string) => {
  if (!/NAUTICS/i.test(text) && !/Axis Account/i.test(text)) return [] as any[];

  const axisText = String(text || "")
    .replace(/([A-Za-z])\n([A-Za-z])/g, "$1$2")
    .replace(/\s+/g, " ")
    .replace(/\b(BANK)\s+(LTD)\b/gi, "$1$2");

  const results: any[] = [];
  const seen = new Set<string>();
  const add = (key: string, row: Record<string, any>) => {
    if (seen.has(key)) return;
    seen.add(key);
    results.push(row);
  };

  const dateAmt =
    /(?:(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4})\s+\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}\s+)?/;

  let m: RegExpExecArray | null;
  const impsRe = new RegExp(
    String(dateAmt.source) +
      String.raw`IMPS\/P2A\/(\d+)\/([^/]*)\/(X\d+)\/([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)*)(?:\/(?:wdr|wdrl))?\s+([\d,]+\.\d{2})\s+DR`,
    "gi",
  );
  while ((m = impsRe.exec(axisText)) !== null) {
    const maskedAc = m[4];
    const last4 = maskedAc.replace(/\D/g, "").slice(-4);
    const amountRaw = m[6];
    if (!amountRaw || last4.length < 4) continue;
    const sheetAmount = formatAmount(amountRaw);
    const amount = Math.max(0, Number((sheetAmount - NAUTICS_FEE).toFixed(2)));
    const name =
      String(m[3] || "")
        .replace(/\s+/g, " ")
        .trim() || maskedAc;
    add(`imps|${m[2]}|${last4}|${amountRaw}`, {
      date: m[1] || "",
      Name: cleanName(name),
      Amount: amount,
      accountNoLast4: last4,
      enrichMode: "accountNoLast4",
    });
  }

  const iftRe = new RegExp(
    String(dateAmt.source) +
      String.raw`INB\/IFT\/([^/]+)\/[^\d]*?([\d,]+\.\d{2})\s+DR`,
    "gi",
  );
  while ((m = iftRe.exec(axisText)) !== null) {
    const userBankName = String(m[2] || "")
      .replace(/\s+/g, " ")
      .trim();
    const amount = formatAmount(m[3]);
    if (!userBankName || !amount) continue;
    add(`ift|${cleanName(userBankName)}|${amount}|${m[1] || ""}`, {
      date: m[1] || "",
      Name: userBankName,
      Amount: amount,
      userBankName,
      enrichMode: "userBankName",
    });
  }

  return results;
};

/**
 * Pixel Astrology — IDFC First Bank statement
 * Particulars: IMPS-OPW/{ref}/{NAME}/{IFSC}/{last4}/
 * Example: IMPS-OPW/633515442478/ASHWINI/KARB0000140/7301/
 */
const preprocessPixelIdfcText = (text: string) => {
  let t = String(text || "");
  // Join IFSC broken across lines: /P\nUNB0124510/ or /\nCNRB0011821/
  t = t.replace(
    /\/([A-Za-z]{1,3})\n([A-Za-z]{1,3}0[A-Za-z0-9]{6})\//g,
    "/$1$2/",
  );
  t = t.replace(/\/\n([A-Za-z]{4}0[A-Za-z0-9]{6})\//g, "/$1/");
  // Join last4 split across lines: /318\n8/
  t = t.replace(/\/(\d{1,3})\n(\d{1,3})\//g, (_m, a: string, b: string) =>
    a.length + b.length >= 3 && a.length + b.length <= 4
      ? `/${a}${b}/`
      : `/${a}\n${b}/`,
  );
  t = t.replace(/\n/g, " ").replace(/[ \t]+/g, " ");
  // Same fixes after newline→space
  t = t.replace(
    /\/([A-Za-z]{1,3})\s+([A-Za-z]{1,3}0[A-Za-z0-9]{6})\//gi,
    "/$1$2/",
  );
  t = t.replace(/\/\s+([A-Za-z]{4}0[A-Za-z0-9]{6})\//gi, "/$1/");
  t = t.replace(/\/(\d{1,3})\s+(\d{1,3})\//g, (_m, a: string, b: string) =>
    a.length + b.length >= 3 && a.length + b.length <= 4
      ? `/${a}${b}/`
      : `/${a} ${b}/`,
  );
  return t.replace(/\s+/g, " ").trim();
};

const parsePixelIdfc = (text: string) => {
  const isPixelIdfc =
    /PIXEL\s+ASTRO/i.test(text) ||
    (/IDFC\s+FIRST\s+BANK/i.test(text) && /IMPS-OPW\//i.test(text)) ||
    /IMPS-OPW\/\d+\//i.test(text);
  if (!isPixelIdfc) return [] as any[];

  const cleanText = preprocessPixelIdfcText(text);
  const regex =
    /(?:(\d{1,2}-[A-Za-z]{3}-\d{4})\s+\d{1,2}-[A-Za-z]{3}-\d{4}\s+)?IMPS-OPW\/(\d+)\/(.+?)\/([A-Z]{4}0[A-Z0-9]{6})\/(\d{3,4})\//gi;

  const results: any[] = [];
  const seen = new Set<string>();
  let match;
  while ((match = regex.exec(cleanText)) !== null) {
    const dateRaw = match[1] || "";
    const impsNo = String(match[2] || "").trim();
    let nameRaw = String(match[3] || "")
      .replace(/\s+/g, " ")
      .trim();
    // If non-greedy ate a previous broken row, keep the trailing name segment
    if (/IMPS-OPW/i.test(nameRaw)) {
      nameRaw = nameRaw.split(/IMPS-OPW\/\d+\//i).pop() || nameRaw;
      nameRaw = nameRaw.replace(/\s+/g, " ").trim();
    }
    const ifsc = String(match[4] || "")
      .trim()
      .toUpperCase();
    const accountNoLast4 = String(match[5] || "").trim();
    const after = cleanText.slice(
      match.index + match[0].length,
      match.index + match[0].length + 60,
    );
    const amountRaw = after.match(/([\d,]+\.\d{2})/)?.[1] || "";
    if (!nameRaw || !impsNo || !ifsc || !accountNoLast4 || !amountRaw) continue;

    const key = `${impsNo}|${accountNoLast4}|${amountRaw}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const amount = formatAmount(amountRaw);
    results.push({
      date: dateRaw,
      name: nameRaw,
      userName: cleanName(nameRaw),
      IMPS: impsNo,
      IFSC: ifsc,
      ifscFirst4: ifsc.slice(0, 4),
      accountNoLast4,
      enrichMode: "accountNoLast4",
      amount,
      Name: cleanName(nameRaw),
      Amount: amount,
      "Ac No": "",
      Number: "",
    });
  }
  return results;
};

const parseAuraIndus = (text: string, cleanTextJoined: string) => {
  const isAura =
    /IndusInd\s+Bank/i.test(text) ||
    /AURA\s+ASTRO/i.test(text) ||
    /IMPS\/P2A\/\d+\/[A-Z]{4}\/.+?\/\d{6,}/i.test(cleanTextJoined);
  if (!isAura) return [] as any[];

  const regex =
    /(?:(\d{4}\/\d{2}\/\d{2})\s+)?IMPS\/P2A\/(\d+)\/([A-Z]{4})\/(.+?)\/(\d{6,})\s+\S+\s+-\s+([\d,]+\.\d{2})\s+-/gi;

  const results: any[] = [];
  let match;
  while ((match = regex.exec(cleanTextJoined)) !== null) {
    const nameRaw = repairIndusBankName(
      String(match[4] || "")
        .replace(/\s+/g, " ")
        .trim(),
    );
    const amountRaw = match[6];
    if (!nameRaw || !amountRaw) continue;
    const amount = formatAmount(amountRaw);
    results.push({
      date: match[1] || "",
      name: nameRaw,
      userBankName: nameRaw,
      userName: cleanName(nameRaw),
      IMPS: match[2],
      bankCode: String(match[3] || "").trim(),
      sheetAccountNo: String(match[5] || "").trim(),
      enrichMode: "userBankName",
      amount,
      Name: cleanName(nameRaw),
      Amount: amount,
      "Ac No": "",
      IFSC: "",
      Number: "",
    });
  }
  return results;
};

/** Bank-statement PDF → normalized sheet rows */
export const parseAllBanks = async (
  text: string,
  _options?: { onBusy?: (busy: boolean) => void },
) => {
  let results: any[] = [];
  const cleanText = text.replace(/\s+/g, " ");
  const cleanTextJoined = joinPdfBrokenWords(text).replace(/\s+/g, " ");

  const isShyam =
    /SHYAM\s+TRADING/i.test(text) ||
    /IFT-[A-Za-z0-9]+-FCM-/i.test(text) ||
    (/Account Statement/i.test(text) &&
      /(?:IMPS|IFT)-[A-Za-z0-9]+.*FCM-/i.test(text));

  const isSentImpsWdrl =
    /SentIMPS\d+/i.test(text) && /IB\s*WDRL/i.test(cleanText);

  const isGravity =
    !isShyam &&
    !isSentImpsWdrl &&
    (text.includes("Beneficary Name") ||
      (text.includes("IMPS") && !text.includes("IMPS-")));

  /** Legacy Pixel marker (older sheets); IDFC Pixel uses IMPS-OPW parser below */
  const isPixelWdrl =
    !isShyam && !isSentImpsWdrl && text.toLowerCase().includes("wdrl");

  const rtnAmounts = collectImpsRtnAmounts(text);
  const finish = (rows: any[]) => dropImpsRtnMatchedRows(rows, rtnAmounts);

  results = parseAshokHdfc(text, cleanText);
  if (results.length) return finish(results);

  results = parseNauticsAxis(text);
  if (results.length) return finish(results);

  results = parsePixelIdfc(text);
  if (results.length) return finish(results);

  results = parseAuraIndus(text, cleanTextJoined);
  if (results.length) return finish(results);

  if (isGravity) {
    const regex =
      /([A-Za-z]+?)\s*(\d{6,})\s*IMPS\s*([\d,]+(?:\.\d+)?)\s*([A-Z0-9]{8,11})\s*(\d{10})/gi;
    let match;
    while ((match = regex.exec(cleanText)) !== null) {
      results.push({
        Name: match[1],
        "Ac No": match[2],
        Amount: formatAmount(match[3]),
        IFSC: match[4],
        Number: match[5],
      });
    }
  }

  if (isShyam) {
    // Same name + same amount on the same date can be two real payouts.
    // Uniqueness is the Kotak FCM ref, not name/amount/date.
    const seenFcm = new Set<string>();
    const pushFcmRow = (
      date: string,
      nameRaw: string,
      amountRaw: any,
      fcmRaw?: string,
    ) => {
      const amount = formatAmount(amountRaw);
      // Keep sheet spaces (e.g. "VANTELA PEER BASHA") for display + getAllTransaction
      const name = String(nameRaw || "")
        .replace(/\s+/g, " ")
        .trim();
      if (!name || !amount) return;
      // Never treat IMPS-RTN / return narrations as payout rows
      if (/^(UPI|NEFT|PCD|PCI|ATL|ATW|RTN)\b/i.test(name)) return;
      if (/\bRTN\b/i.test(name)) return;
      if (/AMOUNT\s+LIMIT\s+EXCEEDED/i.test(name)) return;
      const matchName = compactShyamMatchName(name);
      if (!matchName) return;
      const fcmRef = String(fcmRaw || "")
        .trim()
        .toUpperCase();
      if (fcmRef) {
        if (seenFcm.has(fcmRef)) return;
        seenFcm.add(fcmRef);
      }
      results.push({
        date: date || "",
        Name: name,
        Amount: amount,
        userName: matchName,
        userBankName: name,
        enrichMode: "shyamFcm",
        ...(fcmRef ? { fcmRef } : {}),
      });
    };

    const pickNearbyDate = (beforeText: string) => {
      const dates = [
        ...beforeText.matchAll(/(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})/g),
      ].map((m) => m[1]);
      return dates.length ? dates[dates.length - 1] : "";
    };

    // New Kotak format: IMPS-JAYA YOGESH SATRAMWAR E FCM-261201QOOT55 43,599.00
    // Old format: IMPS-NAME FCM-xxxxx amount (single-token name)
    const impsRegex =
      /(?:(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})\s+)?IMPS-([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)*)\s+FCM-([A-Za-z0-9]+)\s+([\d,]+\.\d{2})/gi;
    let match;
    while ((match = impsRegex.exec(cleanText)) !== null) {
      pushFcmRow(match[1] || "", match[2], match[4], match[3]);
    }

    // NEFT-BANDARIRADHIKA-CMS3382656644848 FCM-261204QR6NIZ 10,780.00
    const neftRegex =
      /(?:(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})\s+)?NEFT-([A-Za-z0-9]+(?:\s+[A-Za-z0-9]+)*)-CMS[A-Za-z0-9]+\s+FCM-([A-Za-z0-9]+)\s+([\d,]+\.\d{2})/gi;
    while ((match = neftRegex.exec(cleanText)) !== null) {
      pushFcmRow(match[1] || "", match[2], match[4], match[3]);
    }

    const iftTokenRegex =
      /IFT\s*-\s*([A-Za-z0-9]+)\s*-\s*FCM\s*-\s*([A-Za-z0-9]+)/gi;
    while ((match = iftTokenRegex.exec(cleanText)) !== null) {
      const nameRaw = match[1];
      const before = cleanText.slice(Math.max(0, match.index - 80), match.index);
      const after = cleanText.slice(
        match.index + match[0].length,
        match.index + match[0].length + 100,
      );
      const date = pickNearbyDate(before);
      const amountRaw =
        after.match(/-?\s*([\d,]+\.\d{2})/)?.[1] ||
        before.match(/-?\s*([\d,]+\.\d{2})\s*$/)?.[1];
      if (amountRaw) pushFcmRow(date, nameRaw, amountRaw, match[2]);
    }

    // Drop original debit whose IMPS was returned (IMPS-RTN same amount)
    results = finish(results);

    if (results.length > 0) return results;

    // Legacy IMPS-NAME-ID (no searchUsers — FCM path above is primary)
    const legacyRegex =
      /IMPS-([A-Z0-9-]+)\s+FCM-\s*\w+\s+-(\d{1,3}(?:,\d{3})*\.\d{2})/gi;
    while ((match = legacyRegex.exec(cleanText)) !== null) {
      const cleanedName = cleanName(match[1]);
      const amount = formatAmount(match[2]);
      const matchName = compactShyamMatchName(cleanedName.replace(/-/g, ' '));
      results.push({
        date: '',
        Name: cleanedName,
        Amount: amount,
        userName: matchName || cleanedName,
        userBankName: cleanedName.replace(/-/g, ' ').trim(),
        enrichMode: 'shyamFcm',
      });
    }
    return finish(results);
  }

  if (isSentImpsWdrl) {
    const regex =
      /(\d{1,2}\s+[A-Za-z]{3}\s+\d{4})\s+SentIMPS\d+([A-Za-z][\w]*)\/([A-Z0-9]+(?:\s+\d+)?)\s*\/?\s*I\s*B(?:\s+(?:WDRL|IB))?\s+IMPS-\d+\s+([\d,]+\.\d{2})/gi;
    let match;
    while ((match = regex.exec(cleanText)) !== null) {
      const fullName = `${match[2]}/${String(match[3] || "").replace(/\s+/g, "")}`;
      const amount = formatAmount(match[4]);
      results.push({
        date: match[1],
        name: fullName,
        amount,
        Name: cleanName(fullName),
        Amount: amount,
        "Ac No": "",
        IFSC: String(match[3] || "").replace(/\s+/g, ""),
      });
    }
    return finish(results);
  }

  if (isPixelWdrl) {
    const regex = /wdrl.*?(-?\d{1,3}(,\d{3})*(\.\d+)?)/gi;
    let match;
    while ((match = regex.exec(text)) !== null) {
      results.push({
        Name: "NA",
        "Ac No": "NA",
        Amount: formatAmount(match[1]),
        IFSC: "NA",
        Number: "NA",
      });
    }
  }

  const filtered = results.filter(
    (item) => item.Name && String(item.Name).toLowerCase() !== "na",
  );
  return finish(filtered);
};

export const parsePayshakPdfText = (text: string) => {
  const results: any[] = [];
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  const dateRe =
    /(\d{4}-\d{2}-\d{2}|\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})/;
  const amountRe = /(?:₹\s*)?([\d,]+\.\d{2})/;
  const pskRe = /\b(PSKPAYOUT[A-Z0-9]{8,64})\b/i;
  const txnRe = /\b([A-Z0-9]{10,64})\b/i;

  for (const line of lines) {
    const dateMatch = line.match(dateRe);
    const amountMatch = line.match(amountRe);
    const pskMatch = line.match(pskRe);
    const txnCandidates = line.match(new RegExp(txnRe, "gi")) || [];
    const transactionId =
      pskMatch?.[1] ||
      txnCandidates.find((token) => {
        const t = String(token || "");
        if (/^\d{1,2}[\/\-]\d{1,2}/.test(t)) return false;
        if (/^\d{4}-\d{2}-\d{2}/.test(t)) return false;
        if (/^\d+\.\d{2}$/.test(t)) return false;
        return /[A-Za-z]/.test(t) || t.length >= 12;
      });

    if (!transactionId) continue;
    results.push({
      date: dateMatch?.[1] || "",
      transactionId: String(transactionId).trim(),
      Amount: amountMatch ? formatAmount(amountMatch[1]) : 0,
      Name: "",
      "Ac No": "",
      IFSC: "",
      Number: "",
    });
  }

  const seen = new Set<string>();
  return results.filter((row) => {
    const key = String(row.transactionId || "");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};
