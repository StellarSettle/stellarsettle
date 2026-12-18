export type SupportedCurrency = "USDC" | "EURC";

export const supportedCurrencies: Record<SupportedCurrency, { symbol: SupportedCurrency; decimals: number }> = {
  USDC: { symbol: "USDC", decimals: 7 },
  EURC: { symbol: "EURC", decimals: 7 },
};

export function currencySymbol(token: string | undefined): SupportedCurrency | "TOKEN" {
  const normalized = token?.trim().toUpperCase();
  return normalized === "USDC" || normalized === "EURC" ? normalized : "TOKEN";
}
