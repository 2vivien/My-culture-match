import React from 'react';
import type { SituationDetails } from '@/src/lib/relationship-status';
import {
  RELATIONSHIP_STATUS_OPTIONS,
  situationAllowsLink,
  situationNeedsPartner,
} from '@/src/lib/relationship-status';
import type { UpdateField } from '@/src/lib/onboarding.schemas';

interface StepRelationshipStatusProps {
  situation: string;
  situationDetails: SituationDetails;
  updateField: UpdateField;
}

const inputClass =
  'w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-white outline-none focus:border-primary';

export const StepRelationshipStatus: React.FC<StepRelationshipStatusProps> = ({
  situation,
  situationDetails,
  updateField,
}) => {
  const setDetail = (field: keyof SituationDetails, value: string) => {
    updateField('situationDetails', { ...situationDetails, [field]: value });
  };

  return (
    <div className="mt-8 border-t border-zinc-200 dark:border-zinc-800 pt-6 space-y-4">
      <div>
        <h3 className="text-sm font-black uppercase tracking-wide text-zinc-700 dark:text-zinc-200">
          Situation amoureuse
        </h3>
        <p className="text-xs text-zinc-500 mt-1">
          Facultatif. Vous pourrez choisir qui la voit dans vos paramètres.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2" role="group" aria-label="Situation amoureuse">
        {RELATIONSHIP_STATUS_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            aria-pressed={situation === option.id}
            onClick={() => updateField('situation', option.id)}
            className={`rounded-lg border px-3 py-2 text-left text-xs font-bold transition-colors cursor-pointer ${
              situation === option.id
                ? 'border-primary bg-primary-light/30 dark:bg-primary/10 text-primary'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:border-zinc-300'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {situationNeedsPartner(situation) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300">
            Nom du partenaire
            <input
              type="text"
              value={situationDetails.partnerName ?? ''}
              onChange={(event) => setDetail('partnerName', event.target.value)}
              maxLength={80}
              placeholder="Optionnel"
              className={`${inputClass} mt-1 font-normal`}
            />
          </label>
          <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300">
            Date de début
            <input
              type="date"
              value={situationDetails.partnerSince ?? ''}
              onChange={(event) => setDetail('partnerSince', event.target.value)}
              className={`${inputClass} mt-1 font-normal`}
            />
          </label>
        </div>
      )}

      {situationAllowsLink(situation) && (
        <label className="block text-xs font-bold text-zinc-600 dark:text-zinc-300">
          Pseudo du profil à lier
          <input
            type="text"
            value={situationDetails.partnerHandle ?? ''}
            onChange={(event) => setDetail('partnerHandle', event.target.value)}
            maxLength={30}
            placeholder="Optionnel, aucune date requise"
            className={`${inputClass} mt-1 font-normal`}
          />
        </label>
      )}
    </div>
  );
};
