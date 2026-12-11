export function centsToUsd(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function usdToCents(dollars: number): number {
  return Math.round(Number(dollars) * 100);
}

export function formatUsd(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(centsToUsd(cents));
}