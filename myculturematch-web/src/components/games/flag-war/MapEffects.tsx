import type { CountryScore, EffectEvent, FlagKind } from '@/src/services/flagWar';

const EFFECT_COLORS: Record<FlagKind, string> = { standard: '#38BDF8', flash: '#F97316', grand: '#E8A33D' };

interface EffectsProps {
  effects: EffectEvent[]; countries: CountryScore[]; shockwaveEquipped: boolean; sparksEquipped: boolean;
  project: (lon: number, lat: number) => [number, number] | null;
}

/** Ondes éphémères 0,6–0,8 s (§4.5), supprimées dès la fin ; désactivées si prefers-reduced-motion. */
export function MapEffects(p: EffectsProps) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <style>{`
        @keyframes fwRipple { from { transform: translate(-50%,-50%) scale(0.25); opacity: 0.9; } to { transform: translate(-50%,-50%) scale(2.4); opacity: 0; } }
        @keyframes fwFloat { from { transform: translate(-50%,0); opacity: 0; } 20% { opacity: 1; } to { transform: translate(-50%,-42px); opacity: 0; } }
        .fw-ripple { animation: fwRipple 0.72s ease-out forwards; }
        .fw-float { animation: fwFloat 0.78s ease-out forwards; }
        @media (prefers-reduced-motion: reduce) { .fw-ripple, .fw-float { animation: none; opacity: 0; } }
      `}</style>
      {p.effects.map((e) => {
        const country = p.countries.find((c) => c.iso === e.iso);
        if (!country) return null;
        const pt = p.project(country.lon, country.lat);
        if (!pt) return null;
        const color = e.comboBonus > 0 ? '#3FB68B' : EFFECT_COLORS[e.kind];
        const size = e.kind === 'grand' ? 96 : e.kind === 'flash' ? 70 : 50;
        const doubleRing = e.comboBonus > 0 || (e.cosmetic === 'shockwave') || (p.shockwaveEquipped && !e.cosmetic);
        return (
          <span key={e.id}>
            <span className="fw-ripple absolute rounded-full border-2" style={{
              left: pt[0], top: pt[1], width: size, height: size, borderColor: color }} />
            {doubleRing && (
              <span className="fw-ripple absolute rounded-full border-2 border-dashed" style={{
                left: pt[0], top: pt[1], width: size * 1.35, height: size * 1.35, borderColor: '#E8A33D', animationDelay: '0.1s' }} />
            )}
            {((p.sparksEquipped && !e.cosmetic) || e.cosmetic === 'sparks') && (
              <span className="absolute h-1.5 w-1.5 rounded-full bg-[#F2C14E]" style={{ left: pt[0] + 16, top: pt[1] - 18 }} />
            )}
            {!e.cosmetic && (
              <span className="fw-float absolute text-sm font-black tabular-nums" style={{ left: pt[0], top: pt[1] - 16, color }}>
                +{e.delta}{e.comboBonus > 0 ? ' (+2 série)' : ''}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}
