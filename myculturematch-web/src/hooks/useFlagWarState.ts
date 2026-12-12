import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getCurrentCup, getCupHistory, getDaily, getInventory, getMe, getShareCard,
  getStock, getWorldSnapshot,
} from '@/src/services/flagWar';
import type {
  CountryScore, Cup, CupResult, DailyState, EffectEvent, Inventory,
  LiveFeedItem, PlayerMe, StockState,
} from '@/src/services/flagWar';

export interface FlagWarToast { id: number; message: string; tone: 'info' | 'success' | 'error' | 'gold'; }

export function useFlagWarState() {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<PlayerMe | null>(null);
  const [countries, setCountries] = useState<CountryScore[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveFeedItem[]>([]);
  const [stock, setStock] = useState<StockState>({ available: 0, max: 25, nextRechargeAt: 0 });
  const [daily, setDaily] = useState<DailyState>({ distinctHours: [], chestClaimed: false });
  const [inventory, setInventory] = useState<Inventory | null>(null);
  const [cup, setCup] = useState<Cup | null>(null);
  const [cupHistory, setCupHistory] = useState<CupResult[]>([]);
  const [comboStep, setComboStep] = useState(0);
  const [sessionContribution, setSessionContribution] = useState(0);
  const [effects, setEffects] = useState<EffectEvent[]>([]);
  const [toast, setToast] = useState<FlagWarToast | null>(null);
  const [networkDown, setNetworkDown] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = useCallback((message: string, tone: FlagWarToast['tone'] = 'info') => {
    window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const refresh = useCallback(() => {
    const snap = getWorldSnapshot();
    setCountries(snap.countries); setLiveFeed(snap.liveFeed);
    setStock(getStock()); setDaily(getDaily()); setInventory(getInventory());
    setCup(getCurrentCup()); setCupHistory(getCupHistory()); setMe(getMe());
  }, []);

  useEffect(() => {
    const boot = window.setTimeout(() => {
      refresh(); setSessionContribution(getShareCard().sessionContribution); setLoading(false);
    }, 450);
    return () => window.clearTimeout(boot);
  }, [refresh]);

  useEffect(() => {
    const snapshotTick = window.setInterval(() => { if (!networkDown) refresh(); }, 1500);
    const clockTick = window.setInterval(() => setNow(Date.now()), 1000);
    return () => { window.clearInterval(snapshotTick); window.clearInterval(clockTick); };
  }, [networkDown, refresh]);

  const addEffect = useCallback((effect: Omit<EffectEvent, 'id'>) => {
    const id = `${effect.iso}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setEffects((prev) => [...prev.slice(-5), { ...effect, id }]);
    window.setTimeout(() => setEffects((prev) => prev.filter((e) => e.id !== id)), 850);
  }, []);

  const setNetwork = useCallback((down: boolean) => {
    setNetworkDown(down);
    if (!down) { refresh(); showToast('Reconnexion réussie — snapshot resynchronisé.', 'success'); }
  }, [refresh, showToast]);

  return {
    loading, me, countries, liveFeed, stock, daily, inventory, cup, cupHistory,
    comboStep, setComboStep, sessionContribution, setSessionContribution,
    effects, toast, networkDown, now, showToast, refresh, addEffect, setNetwork,
  };
}

export type FlagWarState = ReturnType<typeof useFlagWarState>;
