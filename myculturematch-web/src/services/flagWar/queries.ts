import { gapToOvertake, rankOf, sortCountries } from './engine';
import { getCurrentCup, playerCountry, state, tickEngine } from './store';
import type { AroundMe, CupResult, LeaderboardEntry, LeaderboardMode } from './types';

const DAY_MS = 86_400_000;

export function getLeaderboard(mode: LeaderboardMode, region?: string): LeaderboardEntry[] {
  tickEngine();
  const sorted = sortCountries(state.countries, mode);
  return sorted
    .filter((c) => (region ? c.region === region : true))
    .map((c) => ({
      rank: sorted.findIndex((x) => x.iso === c.iso) + 1, country: { ...c },
      score: mode === 'weekly' ? c.weekly : c.lifetime, isPlayer: c.iso === state.me.countryIso,
    }));
}

/** Rivaux directs : 2 pays au-dessus, le joueur, 2 en dessous, avec l'écart exact (§12.3). */
export function getAroundMe(mode: LeaderboardMode = 'weekly'): AroundMe {
  const entries = getLeaderboard(mode);
  const idx = entries.findIndex((e) => e.isPlayer);
  const above = idx > 0 ? entries[idx - 1] : undefined;
  return {
    entries: entries.slice(Math.max(0, idx - 2), idx + 3),
    playerRank: entries[idx]?.rank ?? 0,
    gap: gapToOvertake(above?.score, entries[idx]?.score ?? 0),
    aboveName: above?.country.name ?? null,
  };
}

export function playerRank(mode: LeaderboardMode = 'weekly'): number {
  tickEngine();
  return rankOf(state.countries, state.me.countryIso, mode);
}

/** Fin de coupe : archive le podium, remise à zéro intégrale des scores hebdo (§13/§22), À vie intact. */
export function startNewCup(): CupResult {
  tickEngine();
  const cup = getCurrentCup();
  const sorted = sortCountries(state.countries, 'weekly');
  const result: CupResult = {
    cupId: cup.id, name: cup.name, endedAt: Date.now(),
    podium: sorted.slice(0, 3).map((c) => ({ iso: c.iso, name: c.name, weekly: c.weekly })),
    playerRank: sorted.findIndex((c) => c.iso === state.me.countryIso) + 1,
    playerWeekly: playerCountry().weekly, playerContribution: state.cupContribution,
  };
  state.cupHistory = [result, ...state.cupHistory];
  state.countries = state.countries.map((c) => ({ ...c, weekly: 0, flashPts: 0, flashExpiresAt: 0 }));
  state.cup = { id: cup.id + 1, name: `Coupe #${cup.id + 1}`, startedAt: Date.now(), endsAt: Date.now() + 7 * DAY_MS };
  state.sessionContribution = 0; state.cupContribution = 0;
  return result;
}
