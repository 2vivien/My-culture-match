import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Info, ChevronRight } from 'lucide-react';

interface OnboardingStepTermsProps {
  acceptedTerms: boolean;
  setAcceptedTerms: (accepted: boolean) => void;
}

export const OnboardingStepTerms: React.FC<OnboardingStepTermsProps> = ({
  acceptedTerms,
  setAcceptedTerms,
}) => {
  const [readToEnd, setReadToEnd] = useState(false);
  const textRef = useRef<HTMLDivElement>(null);

  // Lire jusqu'en bas fait office d'acceptation : texte court = déjà lu.
  useEffect(() => {
    const el = textRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 1) setReadToEnd(true);
  }, [acceptedTerms]);

  const onTextScroll = () => {
    const el = textRef.current;
    if (!el) return;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 4) setReadToEnd(true);
  };

  return (
    <AnimatePresence>
      {!acceptedTerms && (
        <div className="fixed inset-0 bg-white flex items-start justify-center z-50 p-4 overflow-y-auto">
          <motion.div
            initial={{ y: -200, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -200, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 120 }}
            className="bg-white border border-zinc-200 rounded-[10px] w-full max-w-lg shadow-[0_2px_4px_rgba(0,0,0,0.08),0_16px_40px_rgba(0,0,0,0.16),0_36px_80px_rgba(0,0,0,0.14)] p-6 sm:p-8 flex flex-col gap-6 mt-12 mb-12"
          >
            <div className="text-center">
              <div className="w-12 h-12 bg-primary/10 text-primary rounded-[8px] flex items-center justify-center mx-auto mb-3 shadow-inner">
                <Info className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-xl text-zinc-900">
                Conditions Générales d'Utilisation
              </h3>
              <p className="text-xs text-zinc-400 mt-1 uppercase font-bold tracking-wider">
                Contrat de communauté MyCultureMatch
              </p>
            </div>

            <div
              ref={textRef}
              onScroll={onTextScroll}
              className="space-y-4 max-h-[320px] overflow-y-auto border border-zinc-200 p-4 rounded-[8px] bg-zinc-50 scrollbar-thin text-xs sm:text-sm text-zinc-600 leading-relaxed font-medium"
            >
              <div>
                <h4 className="font-bold text-zinc-900 text-xs uppercase tracking-wider mb-1">1. Respect de l'Héritage Culturel</h4>
                <p>Notre communauté est un espace sacré dédié au partage sincère des posts. Tout comportement offensant, harcèlement ou dénigrement culturel entraînera un bannissement immédiat et définitif.</p>
              </div>
              <div>
                <h4 className="font-bold text-zinc-900 text-xs uppercase tracking-wider mb-1">2. Authenticité des données</h4>
                <p>Vous vous engagez à fournir des informations véridiques concernant votre identité, vos origines et votre biographie. L'usurpation d'identité est formellement interdite.</p>
              </div>
              <div>
                <h4 className="font-bold text-zinc-900 text-xs uppercase tracking-wider mb-1">3. Confidentialité et Matchmaking</h4>
                <p>Les informations collectées lors de cet onboarding servent uniquement à affiner notre algorithme pour vous proposer vos Trios Hebdos et suggestions. Elles ne seront jamais revendues.</p>
              </div>
              <div>
                <h4 className="font-bold text-zinc-900 text-xs uppercase tracking-wider mb-1">4. Conditions d'Accès</h4>
                <p>L'accès à l'application est réservé aux personnes de 16 ans et plus. En continuant, vous confirmez remplir cette condition essentielle.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAcceptedTerms(true)}
              disabled={!readToEnd}
              className={`w-full py-4 text-white font-extrabold text-sm rounded-[8px] transition-all active:scale-[0.98] flex items-center justify-center gap-2 ${
                readToEnd
                  ? 'bg-primary cursor-pointer hover:bg-opacity-95 shadow-[0_6px_20px_rgba(0,0,0,0.20)]'
                  : 'bg-zinc-300 opacity-60 pointer-events-none'
              }`}
            >
              <span>Accepter et Continuer</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
