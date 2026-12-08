export const normalizeGateway = (gateway: string) =>
  String(gateway || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

export const isKotakGateway = (gateway: string) =>
  normalizeGateway(gateway) === "kotak";

export const isAxisGateway = (gateway: string) =>
  normalizeGateway(gateway) === "axis";

/** Shyam Trading Kotak FCM statement */
export const isShyamTradingGateway = (gateway: string) => {
  const g = normalizeGateway(gateway);
  return g === "shyamtrading" || g.includes("shyam");
};

/** Payshack / Payhunt / PSK payout sheets */
export const isPayshakLikeGateway = (gateway: string) => {
  const g = normalizeGateway(gateway);
  return (
    g.includes("payshack") ||
    g.includes("payshak") ||
    g.includes("payhunt") ||
    g.includes("pskpayout") ||
    g === "psk" ||
    g.startsWith("psk")
  );
};

export const pickPayshakOrderId = (value: unknown): string => {
  const raw = String(value ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim();
  if (!raw) return "";
  const psk = raw.match(/PSKPAYOUT[A-Z0-9]{8,64}/i);
  if (psk?.[0]) return psk[0].toUpperCase();
  if (/^[A-Z0-9]{12,64}$/i.test(raw) && /[A-Za-z]/.test(raw)) return raw;
  return "";
};

export const rowsLookLikePayshak = (rows: any[] = []) =>
  (rows || []).some((row) => {
    if (String(row?.orderId || row?.["Order Id"] || "").trim()) return true;
    if (pickPayshakOrderId(row?.transactionId)) return true;
    return Object.values(row || {}).some((v) => !!pickPayshakOrderId(v));
  });
