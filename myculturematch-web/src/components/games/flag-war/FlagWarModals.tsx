import type { FlagWarGame } from '@/src/hooks/useFlagWar';
import { getShareCard, getShopCatalog } from '@/src/services/flagWar';
import type { CountryScore } from '@/src/services/flagWar';
import { CupEndedModal } from './CupEndedModal';
import { LeaderboardModal } from './LeaderboardModal';
import { RulesModal } from './RulesModal';
import { ShareModal } from './ShareModal';
import { ShopModal } from './ShopModal';

export type FlagWarModalKind = 'leaderboard' | 'shop' | 'share' | 'rules' | 'cupEnded' | null;

interface ModalsProps {
  modal: FlagWarModalKind; game: FlagWarGame; player: CountryScore | null; playerRank: number;
  podium: CountryScore[]; onClose: () => void; onSelectCountry: (iso: string) => void;
  onPreviewCosmetic: (id: 'golden_mast' | 'shockwave' | 'sparks') => void;
  onChangeCountry: (iso: string) => boolean; onSimulateEnd: () => void; onStartNewCup: () => void;
}

export function FlagWarModals(p: ModalsProps) {
  const { game, modal } = p;
  if (modal === null || !game.me) return null;
  if (modal === 'leaderboard') {
    return <LeaderboardModal countries={game.countries} playerIso={game.me.countryIso} cup={game.cup} now={game.now}
      onClose={p.onClose} onSelectCountry={p.onSelectCountry} />;
  }
  if (modal === 'shop' && game.inventory) {
    return <ShopModal catalog={getShopCatalog()} inventory={game.inventory} playerName={p.player?.name ?? ''}
      playerIso={game.me.countryIso} playerRank={p.playerRank} onClose={p.onClose} onBuy={game.buy}
      onToggleCosmetic={game.toggleCosmetic} onPreviewCosmetic={p.onPreviewCosmetic} />;
  }
  if (modal === 'share') {
    return <ShareModal data={getShareCard()} onClose={p.onClose} notify={(m) => game.showToast(m, 'success')} />;
  }
  if (modal === 'rules') {
    return <RulesModal me={game.me} countries={game.countries} history={game.cupHistory} onClose={p.onClose}
      onChangeCountry={p.onChangeCountry} onSimulateEnd={p.onSimulateEnd} />;
  }
  return <CupEndedModal cupName={game.cup?.name ?? 'Coupe'} podium={p.podium} player={p.player} playerRank={p.playerRank}
    sessionContribution={game.sessionContribution} onClose={p.onClose} onStartNewCup={p.onStartNewCup} />;
}
