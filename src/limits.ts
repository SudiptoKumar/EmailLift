export interface LimitPresentation {
  visible: boolean;
  label: string;
}

export function getLimitPresentation(
  total: number,
  limit: number,
  noun: 'results' | 'domains',
  expanded = false,
): LimitPresentation {
  if (!Number.isFinite(total) || total <= limit) {
    return { visible: false, label: '' };
  }

  const formattedTotal = total.toLocaleString('en-US');
  const formattedLimit = limit.toLocaleString('en-US');

  return {
    visible: true,
    label: expanded
      ? `Showing all ${formattedTotal} ${noun}`
      : `Showing first ${formattedLimit} of ${formattedTotal} ${noun}`,
  };
}
