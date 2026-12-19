import React from 'react';
import { AlertCircle } from 'lucide-react';
import type { UpdateField } from '@/src/lib/onboarding.schemas';

interface StepBirthdateProps {
  birthdate: string;
  age: number;
  updateField: UpdateField;
}

export const StepBirthdate: React.FC<StepBirthdateProps> = ({
  birthdate,
  age,
  updateField,
}) => {
  return (
    <div className="space-y-6">
      <div className="text-center md:text-left">
        <span className="px-3 py-1 bg-primary/10 text-primary text-xs font-bold uppercase rounded-full tracking-wider">
          Date de Naissance
        </span>
        <h2 className="text-2xl sm:text-3xl font-black mt-3 text-zinc-900 dark:text-white">
          Quelle est votre date de naissance ?
        </h2>
        <p className="text-sm text-zinc-500 mt-2">
          Vous devez avoir au moins 16 ans pour utiliser MyCultureMatch. Votre âge est calculé automatiquement.
        </p>
      </div>

      <div className="space-y-4 max-w-sm mx-auto">
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
            Date de naissance
          </label>
          <input
            type="date"
            value={birthdate}
            onChange={(e) => updateField('birthdate', e.target.value)}
            className="w-full p-5 bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 focus:border-primary dark:focus:border-primary rounded-2xl outline-none text-zinc-900 dark:text-white text-base transition-colors cursor-pointer"
            required
          />
        </div>

        {birthdate && age < 16 && (
          <div className="flex items-center justify-center gap-1.5 text-red-500 font-bold text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>Vous devez avoir au moins 16 ans.</span>
          </div>
        )}
      </div>
    </div>
  );
};
