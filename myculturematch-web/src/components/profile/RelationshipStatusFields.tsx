import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { navigate } from '@/src/lib/router';
import {
  RELATIONSHIP_STATUS_OPTIONS,
  relationshipStatusLabel,
  situationAllowsLink,
  situationNeedsPartner,
  type SituationDetails,
} from '@/src/lib/relationship-status';
import { followService, type FollowUser } from '@/src/services/followService';

const inputClass =
  'w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-400';

interface EditorProps {
  meId: string;
  situation: string;
  details: SituationDetails;
  onSituationChange: (value: string) => void;
  onDetailsChange: (value: SituationDetails) => void;
}

export const RelationshipStatusEditor: React.FC<EditorProps> = ({
  meId,
  situation,
  details,
  onSituationChange,
  onDetailsChange,
}) => {
  const { data } = useQuery({
    queryKey: ['follows', 'list', 'following', meId],
    queryFn: () => followService.getFollowing(meId),
    enabled: Boolean(meId),
  });
  const following: FollowUser[] = data?.items ?? [];
  const setDetail = (field: keyof SituationDetails, value: string) => {
    onDetailsChange({ ...details, [field]: value });
  };

  return (
    <div className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3">
      <label className="block text-[11px] font-bold text-zinc-500 uppercase">
        Situation amoureuse
        <SearchableSelect
          options={RELATIONSHIP_STATUS_OPTIONS.map((option) => ({ value: option.id, label: option.label }))}
          value={situation}
          onChange={(value) => onSituationChange(String(value))}
          placeholder="Choisir…"
        />
      </label>
      {situationNeedsPartner(situation) && (
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block text-[11px] font-bold text-zinc-500 uppercase">
            Nom du partenaire
            <input
              className={`${inputClass} mt-1 font-normal`}
              value={details.partnerName ?? ''}
              maxLength={80}
              onChange={(event) => setDetail('partnerName', event.target.value)}
              placeholder="Optionnel"
            />
          </label>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase">
            Date de début
            <input
              type="date"
              className={`${inputClass} mt-1 font-normal`}
              value={details.partnerSince ?? ''}
              onChange={(event) => setDetail('partnerSince', event.target.value)}
            />
          </label>
        </div>
      )}
      {situationAllowsLink(situation) && (
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-zinc-500 uppercase">
            Lier un profil suivi
            <SearchableSelect
              options={following.map((user) => ({ value: user.id, label: `@${user.username}` }))}
              value={details.partnerId ?? ''}
              onChange={(value) => {
                const selected = following.find((user) => user.id === value);
                onDetailsChange({
                  ...details,
                  partnerId: selected?.id ?? null,
                  partnerHandle: selected?.username ?? null,
                });
              }}
              placeholder="Optionnel"
            />
          </label>
          <label className="block text-[11px] font-bold text-zinc-500 uppercase">
            OU pseudo d’une personne
            <input
              className={`${inputClass} mt-1 font-normal`}
              value={details.partnerHandle ?? ''}
              maxLength={30}
              onChange={(event) => setDetail('partnerHandle', event.target.value)}
              placeholder="Sans date"
            />
          </label>
        </div>
      )}
    </div>
  );
};

interface SummaryProps {
  situation?: string | null;
  details?: SituationDetails | null;
}

export const RelationshipStatusSummary: React.FC<SummaryProps> = ({ situation, details }) => {
  const label = relationshipStatusLabel(situation);
  if (!label) return null;
  const name = details?.partnerName?.trim();
  const since = details?.partnerSince?.trim();
  const handle = details?.partnerHandle?.trim();
  const partnerId = details?.partnerId?.trim();

  return (
    <div className="mt-3 text-xs text-zinc-600 dark:text-zinc-300">
      <span className="font-bold">{label}</span>
      {name && <span> · {name}</span>}
      {since && <span> depuis {since}</span>}
      {handle && !name && (
        <span>
          {' · '}
          {partnerId ? (
            <button
              type="button"
              onClick={() => navigate('Profil', partnerId)}
              className="font-bold text-primary hover:underline cursor-pointer"
            >
              @{handle}
            </button>
          ) : (
            `@${handle}`
          )}
        </span>
      )}
    </div>
  );
};
