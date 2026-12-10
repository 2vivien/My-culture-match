import React from 'react';
import { RELATIONSHIP_STATUS_OPTIONS } from '@/src/lib/relationship-status';
import type { UpdateField } from '@/src/lib/onboarding.schemas';

interface StepRelationshipStatusProps {
  situation: string;
  updateField: UpdateField;
}

export const StepRelationshipStatus: React.FC<StepRelationshipStatusProps> = ({
  situation,
  updateField,
}) => {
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
    </div>
  );
};
