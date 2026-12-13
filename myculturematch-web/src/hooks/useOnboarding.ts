import { useState, useEffect } from 'react';
import { useAppStore } from '@/src/stores/useAppStore';
import {
  generateUsernameSuggestions,
  calculateAge,
  submitProfile,
} from '@/src/services/onboarding.service';
import { agentService, type AgentProposal } from '@/src/services/agentService';
import { currentValue, isEmpty, proposalToPatch, type ProposalPatch } from '@/src/lib/onboardingProposals';
import {
  validateStep,
  type OnboardingData,
  type UpdateField,
} from '@/src/lib/onboarding.schemas';

export function useOnboarding() {
  const { loginUser, email, setProfileDetails } = useAppStore();
  const [step, setStep] = useState(1);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [checkedTermsCheckbox, setCheckedTermsCheckbox] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [usernameSuggestions, setUsernameSuggestions] = useState<string[]>([]);
  const [formData, setFormData] = useState<OnboardingData>({
    intention: '', gender: '', seeking: '', name: '', username: '', birthdate: '', age: 0, avatarSeed: '',
    roots: { country: '', region: '', ethnicity: '', village: '' },
    occupation: { domain: '', title: '' },
    values: [], languages: [], preference: '', diaspora: '', familyQuiz: '', situation: '', criteria: [], bio: ''
  });

  useEffect(() => {
    if (formData.username && !formData.avatarSeed) {
      setFormData(prev => ({ ...prev, avatarSeed: prev.username }));
    } else if (formData.name && !formData.avatarSeed) {
      setFormData(prev => ({ ...prev, avatarSeed: prev.name }));
    }
  }, [formData.name, formData.username]);

  useEffect(() => {
    if (formData.name) {
      setUsernameSuggestions(generateUsernameSuggestions(formData.name));
    } else {
      setUsernameSuggestions([]);
    }
  }, [formData.name]);

  useEffect(() => {
    if (formData.birthdate) {
      const calculatedAge = calculateAge(formData.birthdate);
      setFormData(prev => {
        if (prev.age === calculatedAge) return prev;
        return { ...prev, age: calculatedAge };
      });
    }
  }, [formData.birthdate]);

  const updateField: UpdateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // #349-b : valeurs proposées par l'assistant, préremplies seulement dans les champs vides.
  // Rien n'est enregistré avant « Valider » : c'est la route d'onboarding qui écrit le profil.
  const [proposals, setProposals] = useState<Array<AgentProposal & { patch: ProposalPatch }>>([]);
  const applyPatch = (patch: ProposalPatch, value: ProposalPatch['value'] | '' | []) => setFormData(prev => (
    patch.field === 'roots.country' ? { ...prev, roots: { ...prev.roots, country: value as string } } : { ...prev, [patch.field]: value }
  ));
  const applyProposals = (incoming: AgentProposal[]) => {
    const usable = incoming.flatMap((p) => { const patch = proposalToPatch(p); return patch ? [{ ...p, patch }] : []; });
    usable.forEach((p) => { if (isEmpty(currentValue(formData, p.patch.field))) applyPatch(p.patch, p.patch.value); });
    setProposals(usable);
  };
  useEffect(() => {
    agentService.pendingProposals('onboarding').then(applyProposals).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /** Refus : le signal passe « rejected » et le champ est vidé s'il porte encore la valeur proposée. */
  const rejectProposal = async (signalId: string) => {
    const p = proposals.find((x) => x.signalId === signalId);
    if (!p) return;
    await agentService.rejectProposal(signalId);
    if (JSON.stringify(currentValue(formData, p.patch.field)) === JSON.stringify(p.patch.value)) applyPatch(p.patch, Array.isArray(p.patch.value) ? [] : '');
    setProposals((list) => list.filter((x) => x.signalId !== signalId));
  };

  const toggleList = (field: 'values' | 'languages' | 'criteria', item: string, max?: number) => {
    const list = [...formData[field]];
    if (list.includes(item)) {
      updateField(field, list.filter(i => i !== item));
    } else {
      if (max && list.length >= max) return;
      updateField(field, [...list, item]);
    }
  };

  const handleNext = async () => {
    if (step < 6) {
      setStep(step + 1);
      return;
    }
    if (isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const result = await submitProfile({
        ...formData,
        email: email || undefined,
        acceptedTermsAt: acceptedTerms ? new Date().toISOString() : null,
      });
      // Le backend est la source de vérité : on restitue ses valeurs, sans
      // reconstruire la résidence depuis les origines ni utiliser le store local.
      const onboarded = result?.user;
      const occupation = onboarded?.occupation
        ? {
            domain: typeof onboarded.occupation.domain === 'string' ? onboarded.occupation.domain : '',
            title: typeof onboarded.occupation.title === 'string' ? onboarded.occupation.title : '',
          }
        : { domain: '', title: '' };
      loginUser({
        id: onboarded?.id,
        name: onboarded?.name ?? (formData.name || 'Anonyme'),
        username: onboarded?.username ?? formData.username,
        avatar: onboarded?.avatar ?? '',
        location: onboarded?.location ?? '',
        residenceCountry: onboarded?.residenceCountry ?? null,
        residenceRegion: onboarded?.residenceRegion ?? null,
        residenceCity: onboarded?.residenceCity ?? null,
        residenceSource: onboarded?.residenceCountry ? 'ip' : null,
        country: onboarded?.country ?? '',
        birthdate: formData.birthdate || null,
        gender: onboarded?.gender ?? null,
        seeking: onboarded?.seeking ?? null,
        intention: onboarded?.intention ?? null,
        roots: onboarded?.roots ?? null,
        bio: onboarded?.bio ?? null,
        occupation,
        values: onboarded?.values ?? null,
        preference: onboarded?.preference ?? null,
        diaspora: onboarded?.diaspora ?? null,
        familyQuiz: onboarded?.familyQuiz ?? null,
        situation: onboarded?.situation ?? null,
        criteria: onboarded?.criteria ?? null,
        tribes: [formData.roots.region, formData.roots.ethnicity].filter(Boolean),
      });
      setProfileDetails({
        occupation,
        values: onboarded?.values ?? [],
        preference: onboarded?.preference ?? '',
        diaspora: onboarded?.diaspora ?? '',
        familyQuiz: onboarded?.familyQuiz ?? '',
        situation: onboarded?.situation ?? '',
        criteria: onboarded?.criteria ?? [],
        bio: onboarded?.bio ?? '',
      });
      useAppStore.getState().setOnboarded(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Une erreur est survenue. Veuillez réessayer.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => setStep(s => Math.max(s - 1, 1));

  const isStepValid = () => validateStep(step, formData);

  return {
    step,
    acceptedTerms,
    setAcceptedTerms,
    checkedTermsCheckbox,
    setCheckedTermsCheckbox,
    usernameSuggestions,
    formData,
    updateField,
    toggleList,
    handleNext,
    handleBack,
    isStepValid,
    isSubmitting,
    submitError,
    proposals,
    applyProposals,
    rejectProposal,
  };
}
