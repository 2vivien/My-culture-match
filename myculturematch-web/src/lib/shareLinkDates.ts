/** Formatage des échéances des liens privés (données fournies par le serveur). */

const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

export function formatShareExpiry(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? 'date inconnue' : fullDate.format(date);
}

export function formatShareRemaining(iso: string, now = Date.now()): string {
  const remaining = new Date(iso).getTime() - now;
  if (!Number.isFinite(remaining) || remaining <= 0) return 'Expiré';
  const minutes = Math.ceil(remaining / 60_000);
  if (minutes < 60) return `Encore ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours < 24) return `Encore ${hours} h${rest ? ` ${rest} min` : ''}`;
  return `Encore ${Math.floor(hours / 24)} j`;
}
