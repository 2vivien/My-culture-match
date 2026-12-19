/** « Now » si moins de 5 min, sinon « 18m », « 3h », « 2 j » (depuis un ISO). */
export const formatRelativeTime = (iso: string): string => {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return 'Now';
  const diff = Date.now() - then;
  if (diff < 5 * 60_000) return 'Now';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)} j`;
};
