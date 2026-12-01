export function sortNotifications(items) {
  const time = item => Date.parse(item.createdAt || '') || 0;
  return [...items].sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned))
    || (Number(b.pinOrder) || 0) - (Number(a.pinOrder) || 0)
    || time(b) - time(a));
}
