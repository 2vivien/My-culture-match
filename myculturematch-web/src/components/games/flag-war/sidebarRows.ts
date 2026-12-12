import { sortCountries } from '@/src/services/flagWar';
import type { CountryScore, LeaderboardEntry, SidebarTab } from '@/src/services/flagWar';

export type SidebarRow = LeaderboardEntry | 'separator';

/** Lignes du panneau latéral : top 3 + voisins (Mondial), même région (Régional), ±2 rivaux (Rivaux). */
export function sidebarRows(countries: CountryScore[], playerIso: string, tab: SidebarTab): SidebarRow[] {
  const sorted = sortCountries(countries, 'weekly');
  const toEntry = (c: CountryScore): LeaderboardEntry => ({
    rank: sorted.findIndex((x) => x.iso === c.iso) + 1, country: c, score: c.weekly, isPlayer: c.iso === playerIso,
  });
  const playerIdx = sorted.findIndex((c) => c.iso === playerIso);
  const player = sorted[playerIdx];
  if (tab === 'regional' && player) return sorted.filter((c) => c.region === player.region).map(toEntry);
  if (tab === 'rivals') return sorted.slice(Math.max(0, playerIdx - 2), playerIdx + 3).map(toEntry);
  const head = sorted.slice(0, 3).map(toEntry);
  const tail = sorted.slice(Math.max(3, playerIdx - 2), playerIdx + 3).map(toEntry);
  return playerIdx > 3 ? [...head, 'separator' as const, ...tail] : [...head, ...tail];
}
