import { flagEmoji } from '@/src/services/flagWar';

/** Drapeau pays (emoji régional ISO, rendu homogène) — décoration non sélectionnable. */
export function CountryFlag({ iso, className = 'text-base' }: { iso: string; className?: string }) {
  return (
    <span aria-hidden="true" className={`inline-block shrink-0 leading-none ${className}`}>
      {flagEmoji(iso)}
    </span>
  );
}
