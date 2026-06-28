export function formatInrAmount(amount: number | string | null | undefined): string {
  const value = Number(amount);

  if (Number.isNaN(value)) {
    return '';
  }

  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}
