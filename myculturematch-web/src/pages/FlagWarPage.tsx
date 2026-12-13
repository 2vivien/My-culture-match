import { useEffect, useRef, useState } from 'react';
import { useFlagWar } from '@/src/hooks/useFlagWar';
import { formatNumber, gapToOvertake, sortCountries } from '@/src/services/flagWar';
import type { CosmeticId } from '@/src/services/flagWar';
import { ActionDock } from '@/src/components/games/flag-war/ActionDock';
import { FlagWarHeader } from '@/src/components/games/flag-war/FlagWarHeader';
import { FlagWarMap } from '@/src/components/games/flag-war/FlagWarMap';
import type { CenterSignal } from '@/src/components/games/flag-war/useFlagWarMap';
import { FlagWarToastView } from '@/src/components/games/flag-war/FlagWarToast';
import { FlagWarModals } from '@/src/components/games/flag-war/FlagWarModals';
import type { FlagWarModalKind } from '@/src/components/games/flag-war/FlagWarModals';
import { LiveFeed } from '@/src/components/games/flag-war/LiveFeed';
import { LoadingSkeleton } from '@/src/components/games/flag-war/LoadingSkeleton';
import { MapToolbar } from '@/src/components/games/flag-war/MapToolbar';
import { RivalBubble } from '@/src/components/games/flag-war/RivalBubble';
import { SideRanking } from '@/src/components/games/flag-war/SideRanking';

/** Page Flag Wars : assemblage uniquement — état et règles vivent dans les hooks et le service mock. */
export default function FlagWarPage() {
  const game = useFlagWar();
  const [modal, setModal] = useState<FlagWarModalKind>(null);
  const [centerSignal, setCenterSignal] = useState<CenterSignal | null>(null);
  const nonceRef = useRef(0);
  const centeredRef = useRef(false);

  const sorted = sortCountries(game.countries, 'weekly');
  const player = game.countries.find((c) => c.iso === game.me?.countryIso) ?? null;
  const playerRank = player ? sorted.findIndex((c) => c.iso === player.iso) + 1 : 0;
  const above = playerRank > 1 ? sorted[playerRank - 2] : undefined;
  const gap = player ? gapToOvertake(above?.weekly, player.weekly) : 0;

  const centerCountry = (iso: string, scale = 4) => {
    nonceRef.current += 1;
    setCenterSignal({ iso, scale, nonce: nonceRef.current });
  };
  const centerPlayer = () => { if (game.me) centerCountry(game.me.countryIso, 4); };

  useEffect(() => {
    if (!game.loading && game.me && !centeredRef.current) {
      centeredRef.current = true;
      const t = window.setTimeout(() => centerCountry(game.me?.countryIso ?? 'ES', 2.3), 250);
      return () => window.clearTimeout(t);
    }
    return undefined;
  }, [game.loading, game.me]);

  const inspectCountry = (iso: string) => {
    const c = game.countries.find((x) => x.iso === iso);
    if (!c) return;
    const rank = sorted.findIndex((x) => x.iso === iso) + 1;
    game.showToast(`${c.name} (${c.iso}) · n°${rank} mondial · ${formatNumber(c.weekly)} drapeaux cette coupe`, 'info');
  };
  const centerAndToast = (iso: string, scale = 4) => { centerCountry(iso, scale); inspectCountry(iso); };

  const previewCosmetic = (id: CosmeticId) => {
    setModal(null);
    if (!game.me) return;
    centerPlayer();
    game.addEffect({ iso: game.me.countryIso, kind: 'grand', delta: 0, comboBonus: 0, cosmetic: id });
    game.showToast('Aperçu de l’effet sur ton pays — 100 % visuel, 0 point.', 'gold');
  };
  const applyCountryChange = (iso: string) => {
    const ok = game.applyCountryChange(iso);
    if (ok) centerCountry(iso, 4);
    return ok;
  };
  const launchNewCup = () => {
    const result = game.startNewCup();
    setModal(null);
    game.showToast(`${result.name} lancée : scores hebdo remis à zéro, À vie conservé.`, 'gold');
  };

  if (game.loading || !game.me) return <LoadingSkeleton />;

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0B1220] font-sans text-[#EEF3FA]">
      <FlagWarHeader top3={sorted.slice(0, 3)} cup={game.cup} now={game.now} player={player} playerRank={playerRank}
        onOpenRules={() => setModal('rules')} onCenterPlayer={centerPlayer}
        onSelectCountry={(iso) => centerAndToast(iso, 3.5)} />
      <p role="note" className="shrink-0 border-b border-[#263750] bg-[#16233A] px-4 py-1.5 text-xs text-[#9AA9BE]">
        Prototype : partie entièrement simulée dans ton navigateur. Les scores, le portefeuille et les récompenses
        ne sont pas enregistrés sur un serveur et disparaissent au rechargement de la page.
      </p>

      <div className="flex min-h-0 flex-1">
        <div className="relative flex min-w-0 flex-1 flex-col">
          <FlagWarMap countries={game.countries} playerIso={game.me.countryIso} effects={game.effects}
            inventory={game.inventory} now={game.now} centerSignal={centerSignal}
            onSelectCountry={(iso) => centerAndToast(iso, iso === game.me?.countryIso ? 4 : 5)}
            onInspectCountry={inspectCountry} onCenterPlayer={centerPlayer} />
          <MapToolbar countries={game.countries} player={player} daily={game.daily} now={game.now}
            onSelectCountry={(iso) => centerAndToast(iso, 5.5)} onClaimChest={game.claimChest} />
          {player && <RivalBubble gap={gap} aboveName={above?.name ?? null} playerRank={playerRank} playerName={player.name} />}
        </div>
        <aside className="hidden w-[350px] shrink-0 flex-col border-l border-[#263750] bg-[#111C2E] lg:flex">
          <SideRanking countries={game.countries} playerIso={game.me.countryIso}
            onSelectCountry={(iso) => centerAndToast(iso, 3.8)} onOpenLeaderboard={() => setModal('leaderboard')} />
          <LiveFeed items={game.liveFeed} variant="panel" />
        </aside>
      </div>

      <LiveFeed items={game.liveFeed} variant="ticker" />
      <ActionDock stock={game.stock} now={game.now} comboStep={game.comboStep}
        flashPacks={game.inventory?.flashPacks ?? 0} grandFlags={game.inventory?.grandFlags ?? 0}
        placing={game.placing} player={player} playerRank={playerRank}
        onPlace={(k) => void game.place(k)} onOpenShop={() => setModal('shop')}
        onOpenShare={() => setModal('share')} onOpenLeaderboard={() => setModal('leaderboard')} onCenterPlayer={centerPlayer} />

      <FlagWarModals modal={modal} game={game} player={player} playerRank={playerRank} podium={sorted.slice(0, 3)}
        onClose={() => setModal(null)} onSelectCountry={(iso) => centerAndToast(iso, 3.8)}
        onPreviewCosmetic={previewCosmetic} onChangeCountry={applyCountryChange}
        onSimulateEnd={() => setModal('cupEnded')} onStartNewCup={launchNewCup} />
      <FlagWarToastView toast={game.toast} />
    </div>
  );
}
