import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Clock, MapPin, Users, X } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { MapAvatar } from './friends/MapAvatar';

interface MapWelcomeDialogProps { avatars: { name: string; avatar: string | null }[]; onClose: () => void }

/** Écrans d'explication affichés à la première visite sur la carte (inspiré des écrans Instagram). */
export const MapWelcomeDialog: React.FC<MapWelcomeDialogProps> = ({ avatars, onClose }) => {
  const [step, setStep] = useState(1);
  const bullets = step === 1 ? [
    { icon: MapPin, text: "Tu ne partages pas ta position tant que tu ne l'actives pas." },
    { icon: Users, text: 'Retrouve tes amis et vois ce qui se passe près de chez toi.' },
    { icon: Clock, text: 'Les personnes qui te suivent peuvent voir ton contenu aux endroits où tu le publies.' },
  ] : [
    { icon: Users, text: 'Retrouve tes amis et vois ce qui se passe autour de toi.' },
    { icon: MapPin, text: 'Partage avec les personnes en qui tu as confiance. Celles avec qui tu partages peuvent voir ta position sur la carte, le fil et les discussions.' },
    { icon: Clock, text: 'Choisis quand tu partages. Tu peux changer tes réglages à tout moment.' },
  ];
  return (
    <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[66] flex items-center justify-center bg-black/50 p-4" label="Bienvenue sur la carte">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-2xl dark:bg-zinc-950">
        <div className="flex items-start justify-between">
          <div>{avatars.length > 0 && <div className="mb-4 flex -space-x-2">{avatars.map((a) => <span key={a.name} className="rounded-full ring-2 ring-emerald-400 ring-offset-2 dark:ring-offset-zinc-950"><MapAvatar name={a.name} avatar={a.avatar} /></span>)}</div>}</div>
          <button type="button" onClick={onClose} aria-label="Fermer" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"><X className="h-4 w-4" /></button>
        </div>
        <h2 className="text-xl font-black text-zinc-950 dark:text-white">{step === 1 ? 'Voici la carte' : 'Vois ce que font les gens autour de toi'}</h2>
        <ul className="mt-5 space-y-4">
          {bullets.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"><Icon className="h-4 w-4" /></span>
              <p className="text-sm leading-6 text-zinc-700 dark:text-zinc-200">{text}</p>
            </li>
          ))}
        </ul>
        <button type="button" onClick={() => (step === 1 ? setStep(2) : onClose())} className="mt-6 w-full rounded-2xl bg-zinc-950 py-3 text-sm font-black text-white dark:bg-white dark:text-black">{step === 1 ? 'Découvrir la carte' : 'Suivant'}</button>
      </motion.div>
    </Dialog>
  );
};
