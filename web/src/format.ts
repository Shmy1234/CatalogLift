const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(value: number): string {
  return money.format(value);
}

export function formatScore(value: number): string {
  return value.toFixed(4);
}

export function formatMetric(value: number): string {
  return value.toFixed(4);
}

export function stockLabel(stock: number): string {
  return stock > 0 ? `In stock (${String(stock)})` : "Out of stock";
}

export function pluralize(count: number, noun: string): string {
  return `${count.toLocaleString("en-US")} ${noun}${count === 1 ? "" : "s"}`;
}
