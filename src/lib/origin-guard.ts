/**
 * Browsers set Sec-Fetch-Site themselves; page scripts cannot override it.
 * It is present on every fetch/XHR, including simple no-cors POSTs that skip
 * the CORS preflight. An absent header means a non-browser caller (curl,
 * server-to-server, or an older browser), which we deliberately allow.
 */
export function isCrossSiteBrowserRequest(headers: Headers): boolean {
  const site = headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (!site) return false;
  return site !== "same-origin" && site !== "same-site" && site !== "none";
}
