export const toCents = (usd: number) => Math.round(usd * 100);

// tasa en puntos base: 1500 = 15 %

export const calcTax = (baseCents: number, rateBp: number) =>
  Math.round((baseCents * rateBp) / 10000);