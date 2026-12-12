import { useFlagWarActions } from './useFlagWarActions';
import { useFlagWarState } from './useFlagWarState';

export type { FlagWarToast } from './useFlagWarState';

/** État Flag Wars complet : état/synchronisation (useFlagWarState) + actions joueur (useFlagWarActions). */
export function useFlagWar() {
  const state = useFlagWarState();
  const actions = useFlagWarActions(state);
  return { ...state, ...actions };
}

export type FlagWarGame = ReturnType<typeof useFlagWar>;
