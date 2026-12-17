import { useState } from 'react';
import { Mail } from 'lucide-react';
import logoMyCultureMatch from '@/assets/logo-myculturematch.png';
import { useUIStore } from '@/src/stores/useUIStore';
import { openDocsSection } from '@/src/lib/router';
import slide1 from '@/assets/screensplash/img-u7532529069045057930-1-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide2 from '@/assets/screensplash/img-u7532529069045057930-2-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide3 from '@/assets/screensplash/img-u7532529069045057930-3-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide4 from '@/assets/screensplash/img-u7532529069045057930-4-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide5 from '@/assets/screensplash/img-u7532529069045057930-5-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide6 from '@/assets/screensplash/img-u7532529069045057930-6-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide7 from '@/assets/screensplash/img-u7532529069045057930-7-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';
import slide8 from '@/assets/screensplash/img-u7532529069045057930-8-non-916-oui-mais-je-veux-n-fond-comme-sa-stp-pas-trop-biza.jpg';

type Line = { text: string; color: string };

const SLIDES: Array<{
  image: string;
  bg: string;
  brand: string;
  lines: Line[];
  subtitle: string;
  subtitleColor: string;
}> = [
  {
    image: slide1, bg: '#3f8f6f', brand: '#ffffff',
    lines: [
      { text: 'WHERE', color: '#efb3c6' },
      { text: 'CULTURE', color: '#111111' },
      { text: 'MEETS', color: '#efb3c6' },
      { text: 'CONNECTION', color: '#efb3c6' },
    ],
    subtitle: 'CONNECT WITH PEOPLE WHO TRULY UNDERSTAND YOU.', subtitleColor: '#ffffff',
  },
  {
    image: slide2, bg: '#6a7bc4', brand: '#ffffff',
    lines: [
      { text: 'DIFFERENT', color: '#ffffff' },
      { text: 'CULTURES', color: '#f2d7a0' },
      { text: 'ONE CONNECTION', color: '#ffffff' },
    ],
    subtitle: 'FIND LOVE, FRIENDSHIP & MEANINGFUL BONDS.', subtitleColor: '#ffffff',
  },
  {
    image: slide3, bg: '#e6b0c6', brand: '#111111',
    lines: [
      { text: 'SAME', color: '#c1443b' },
      { text: 'CULTURE', color: '#c1443b' },
      { text: 'REAL STORIES', color: '#111111' },
    ],
    subtitle: 'DISCOVER RELATIONSHIPS BUILT ON RESPECT & VALUES.', subtitleColor: '#c1443b',
  },
  {
    image: slide4, bg: '#6a6dbf', brand: '#ffffff',
    lines: [
      { text: 'FRIENDSHIP', color: '#e8b93b' },
      { text: 'LOVE', color: '#111111' },
      { text: 'EVERYTHING', color: '#e8b93b' },
      { text: 'IN BETWEEN', color: '#e8b93b' },
    ],
    subtitle: "MORE THAN DATING. IT'S ABOUT REAL CONNECTION.", subtitleColor: '#e8b93b',
  },
  {
    image: slide5, bg: '#e6e3f2', brand: '#0f1f4f',
    lines: [
      { text: 'YOUR CULTURE', color: '#2b7f96' },
      { text: 'YOUR', color: '#0f1f4f' },
      { text: 'MATCH', color: '#2b7f96' },
    ],
    subtitle: 'MATCH WITH PEOPLE WHO SHARE YOUR VALUES.', subtitleColor: '#0f1f4f',
  },
  {
    image: slide6, bg: '#2b7f96', brand: '#ffffff',
    lines: [
      { text: 'UNITED', color: '#d9713f' },
      { text: 'BY RESPECT', color: '#ffffff' },
      { text: 'CONNECTED', color: '#0f1f4f' },
      { text: 'BY HEART', color: '#ffffff' },
    ],
    subtitle: 'CULTURES MAY DIFFER, BUT HEARTS SPEAK THE SAME LANGUAGE.', subtitleColor: '#ffffff',
  },
  {
    image: slide7, bg: '#202a4a', brand: '#ffffff',
    lines: [
      { text: 'FROM', color: '#ffffff' },
      { text: 'FRIENDSHIP', color: '#efb3c6' },
      { text: 'TO', color: '#ffffff' },
      { text: 'FOREVER', color: '#efb3c6' },
    ],
    subtitle: 'BUILD FRIENDSHIPS TODAY, CREATE MEMORIES FOR LIFE.', subtitleColor: '#ffffff',
  },
  {
    image: slide8, bg: '#c98a70', brand: '#ffffff',
    lines: [
      { text: 'ONE WORLD', color: '#ffffff' },
      { text: 'MANY CULTURES', color: '#0f1f4f' },
      { text: 'ENDLESS', color: '#ffffff' },
      { text: 'POSSIBILITIES', color: '#0f1f4f' },
    ],
    subtitle: 'YOUR JOURNEY TO LOVE, FRIENDSHIP & BELONGING STARTS HERE.', subtitleColor: '#ffffff',
  },
];

const GoogleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
);

const AppleIcon = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2.77 0-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 4.17c.66-.81 1.11-1.93.99-3.06-1 .04-2.21.67-2.93 1.49-.62.69-1.16 1.84-1.01 2.96 1.12.09 2.27-.57 2.95-1.39z" />
  </svg>
);

/** Panneau d'accueil visiteur : titres géants colorés façon splash screen. */
export const GuestSidebarPanel = () => {
  const [index, setIndex] = useState(0);
  const { openAuthModal } = useUIStore();
  const slide = SLIDES[index]!;

  return (
    <div className="flex h-full w-full flex-col justify-between rounded-[20px] border border-app-border p-4 shadow-sm" style={{ backgroundColor: slide.bg }}>
      <div className="mb-4 flex items-center gap-2">
        <img src={logoMyCultureMatch} alt="MyCultureMatch" className="h-6 w-6 rounded-lg object-contain" />
        <span className="text-[10px] font-black uppercase tracking-wider" style={{ color: slide.brand }}>MyCultureMatch</span>
      </div>

      <h3 className="text-[28px] sm:text-[32px] font-black uppercase leading-[0.88] tracking-tight">
        {slide.lines.map((line, i) => (
          <span key={i} className="block" style={{ color: line.color }}>{line.text}</span>
        ))}
      </h3>

      <div className="mt-5 space-y-2.5">
        <button type="button" onClick={openAuthModal} className="w-full py-2 px-3 rounded-xl border border-white/40 bg-white text-xs font-bold text-app-black hover:bg-zinc-50 transition-colors cursor-pointer flex items-center justify-center gap-2">
          <GoogleIcon /> Continuer avec Google
        </button>
        <button type="button" onClick={openAuthModal} className="w-full py-2 px-3 rounded-xl border border-white/40 bg-white text-xs font-bold text-app-black hover:bg-zinc-50 transition-colors cursor-pointer flex items-center justify-center gap-2">
          <AppleIcon /> Continuer avec Apple
        </button>
        <button type="button" onClick={openAuthModal} className="w-full py-2 px-3 rounded-xl border border-white/40 bg-white text-xs font-bold text-app-black hover:bg-zinc-50 transition-colors cursor-pointer flex items-center justify-center gap-2">
          <Mail className="w-4 h-4" /> Utiliser une adresse email
        </button>
      </div>

      <p className="mt-3 text-[9px] leading-snug text-center" style={{ color: slide.brand }}>
        En continuant, tu acceptes notre{" "}
        <a href="/conditions" onClick={(e) => { e.preventDefault(); openDocsSection('conditions'); }} className="underline cursor-pointer">Contrat d&apos;utilisation</a>{" "}
        et reconnais que tu comprends notre{" "}
        <a href="/confidentialite" onClick={(e) => { e.preventDefault(); openDocsSection('confidentialite'); }} className="underline cursor-pointer">Politique de confidentialité</a>{" "}
        et nos{" "}
        <a href="/regles" onClick={(e) => { e.preventDefault(); openDocsSection('regles'); }} className="underline cursor-pointer">Règles de la communauté</a>.
      </p>

      <div className="mt-4 h-px bg-white/30" />

      <div className="relative mt-3 h-60 w-full shrink-0 overflow-hidden rounded-2xl">
        <img src={slide.image} alt={slide.lines.map((l) => l.text).join(' ')} className="h-full w-full object-cover object-center" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-10" style={{ background: `linear-gradient(to bottom, ${slide.bg}, transparent)` }} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-10" style={{ background: `linear-gradient(to top, ${slide.bg}, transparent)` }} />
      </div>

      <p className="mt-3 text-sm font-black uppercase leading-tight" style={{ color: slide.subtitleColor }}>
        {slide.subtitle}
      </p>

      <div className="mt-3 flex items-center justify-center gap-1.5">
        {SLIDES.map((item, dot) => (
          <button
            key={dot}
            type="button"
            onClick={() => setIndex(dot)}
            aria-label={`Voir l'écran ${dot + 1}`}
            className={`h-2.5 rounded-full cursor-pointer transition-all ${dot === index ? 'w-5 bg-[#e77259]' : 'w-2.5 bg-white/50 hover:bg-white'}`}
          />
        ))}
      </div>
    </div>
  );
};
