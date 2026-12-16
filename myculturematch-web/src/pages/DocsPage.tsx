import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Database, FileText, HelpCircle, Scale, ShieldCheck, UserCheck, type LucideIcon } from 'lucide-react';
import { PUBLIC_DOC_SEGMENTS, getPublicDocsSection, navigate, type PublicDocSection } from '@/src/lib/router';
import { useUIStore } from '@/src/stores/useUIStore';
import { DOCS_MARKDOWN_SOURCES, DOCS_SECTIONS, DOCS_TITLES, DOCS_VERSION_LINE } from '@/src/components/docs/DocsSections';
import { extractDocHeadings } from '@/src/components/docs/MarkdownLegal';
import { cn } from '@/src/lib/utils';

/**
 * Pages documentaires publiques (DOC-002), présentation par document :
 * chaque section a son propre en-tête (icône, titre, accroche) et son propre
 * menu latéral — pas de barre d'onglets partagée entre les documents.
 * Accessible aux visiteurs (onglet autorisé par la garde) comme aux connectés.
 */
const DOCS_META: Record<PublicDocSection, { icon: LucideIcon; tagline: string }> = {
  confidentialite: {
    icon: ShieldCheck,
    tagline: 'Comment vos données personnelles sont collectées, utilisées et protégées.',
  },
  conditions: {
    icon: FileText,
    tagline: 'Les règles contractuelles du service MyCultureMatch.',
  },
  regles: {
    icon: Scale,
    tagline: 'Les règles de conduite de la communauté interculturelle MyCultureMatch.',
  },
  donnees: {
    icon: Database,
    tagline: 'Vos données personnelles, expliquées simplement.',
  },
  consentement: {
    icon: UserCheck,
    tagline: 'Vos choix de visibilité et de consentement, réglage par réglage.',
  },
  aide: {
    icon: HelpCircle,
    tagline: 'Réponses aux questions fréquentes.',
  },
};

export const DocsPage: React.FC = () => {
  const section = useUIStore((s) => s.docsSection);
  const setDocsSection = useUIStore((s) => s.setDocsSection);
  const Section = DOCS_SECTIONS[section];
  const scrollRef = useRef<HTMLDivElement>(null);
  const [activeHeadingId, setActiveHeadingId] = useState<string | null>(null);
  const markdownSource = DOCS_MARKDOWN_SOURCES[section];
  const toc = markdownSource ? extractDocHeadings(markdownSource) : [];
  const meta = DOCS_META[section];
  const MetaIcon = meta.icon;

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
    setActiveHeadingId(null);
  }, [section]);

  useEffect(() => {
    const sync = () => {
      const next = getPublicDocsSection();
      if (next) setDocsSection(next);
    };
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, [setDocsSection]);

  const select = (seg: PublicDocSection) => {
    setDocsSection(seg);
    if (window.location.pathname !== `/${seg}`) window.history.pushState(null, '', `/${seg}`);
  };

  const handleScroll = useCallback(() => {
    const container = scrollRef.current;
    if (!container || toc.length === 0) return;
    const containerTop = container.getBoundingClientRect().top;
    let current: string | null = null;
    for (const h of toc) {
      const el = document.getElementById(h.id);
      if (el && el.getBoundingClientRect().top - containerTop <= 140) current = h.id;
    }
    setActiveHeadingId((prev) => (prev === current ? prev : current));
  }, [toc]);

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden px-1">
      {/* En-tête propre au document courant */}
      <div className="shrink-0 mb-4 flex items-start gap-3 sm:gap-4">
        <span className="shrink-0 w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300" aria-hidden="true">
          <MetaIcon className="w-6 h-6" />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-black tracking-tight text-app-black dark:text-zinc-100">{DOCS_TITLES[section]}</h1>
          <p className="text-sm text-app-gray mt-0.5">{meta.tagline}</p>
          <p className="text-xs font-semibold text-app-gray mt-1">{DOCS_VERSION_LINE}</p>
        </div>
      </div>

      <div ref={scrollRef} onScroll={handleScroll} className="flex-1 overflow-y-auto pr-1 hide-scrollbar pb-10">
        <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] items-start pt-1">
          {/* Menu propre au document courant */}
          <div className="space-y-4 min-w-0 lg:sticky lg:top-4">
            {toc.length > 0 && (
              <nav aria-label="Sommaire du document" className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-soft p-5">
                <h2 className="text-sm font-black uppercase tracking-wider text-app-gray mb-3">Menu — {DOCS_TITLES[section]}</h2>
                <ul className="space-y-1 text-sm">
                  {toc.map((h) => {
                    const isActive = h.id === activeHeadingId;
                    return (
                      <li key={h.id}>
                        <button
                          type="button"
                          aria-current={isActive ? 'true' : undefined}
                          onClick={() => document.getElementById(h.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                          className={cn(
                            'w-full text-left font-semibold rounded-md px-2 py-1 cursor-pointer transition-colors',
                            isActive
                              ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                              : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:text-zinc-900 dark:hover:text-zinc-100',
                          )}
                        >
                          {h.title}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </nav>
            )}

            <section className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-soft p-5">
              <h2 className="text-sm font-black uppercase tracking-wider text-app-gray mb-3">Vos droits en pratique</h2>
              <ul className="space-y-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300 list-disc pl-5">
                <li>Exporter vos données (JSON) et supprimer votre compte : Paramètres → Compte → Données.</li>
                <li>Régler chaque visibilité : Paramètres → Confidentialité.</li>
                <li>Bloquer et signaler depuis les profils, messages et contenus.</li>
              </ul>
              <button type="button" onClick={() => navigate('Settings')} className="mt-3 text-sm font-bold underline cursor-pointer">Ouvrir mes paramètres</button>
            </section>
          </div>

          <div className="space-y-6 min-w-0">
            <AnimatePresence mode="wait">
              <motion.article
                key={section}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.18 }}
                className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-soft p-5 sm:p-7 min-w-0"
              >
                <Section />
              </motion.article>
            </AnimatePresence>

            <section className="rounded-2xl border border-app-border dark:border-zinc-800 bg-white dark:bg-zinc-950 shadow-soft p-5">
              <h2 className="text-sm font-black uppercase tracking-wider text-app-gray mb-3">Autres documents</h2>
              <ul className="flex flex-wrap gap-2 text-sm">
                {PUBLIC_DOC_SEGMENTS.filter((seg) => seg !== section && seg !== 'donnees' && seg !== 'consentement' && seg !== 'aide').map((seg) => (
                  <li key={seg}>
                    <button
                      type="button"
                      onClick={() => select(seg)}
                      className="font-semibold rounded-full border border-app-border dark:border-zinc-700 px-3 py-1.5 hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:underline cursor-pointer"
                    >
                      {DOCS_TITLES[seg]}
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-xs leading-relaxed text-app-gray mt-4">{DOCS_VERSION_LINE}</p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
