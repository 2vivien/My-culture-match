import React from 'react';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import {
  RELATIONSHIP_STATUS_OPTIONS,
  relationshipStatusLabel,
} from '@/src/lib/relationship-status';

interface EditorProps {
  situation: string;
  onSituationChange: (value: string) => void;
}

export const RelationshipStatusEditor: React.FC<EditorProps> = ({
  situation,
  onSituationChange,
}) => (
  <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-3">
    <label className="block text-[11px] font-bold text-zinc-500 uppercase">
      Situation amoureuse
      <SearchableSelect
        options={RELATIONSHIP_STATUS_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
        value={situation}
        onChange={(value) => onSituationChange(String(value))}
        placeholder="Choisir…"
      />
    </label>
  </div>
);

interface SummaryProps {
  situation?: string | null;
}

export const RelationshipStatusSummary: React.FC<SummaryProps> = ({ situation }) => {
  const label = relationshipStatusLabel(situation);
  if (!label) return null;

  return <div className="mt-3 text-xs font-bold text-zinc-600 dark:text-zinc-300">{label}</div>;
};
