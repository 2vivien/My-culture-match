import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, Plus } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { useCities, useCountries, useStates } from '@/src/services/geo.service';
import { getEthnicities } from '@/src/lib/ethnic';
import { getAllLanguageOptions, POPULAR_LANGUAGES } from '@/src/lib/languages';
import { userService } from '@/src/services/userService';
import { useUpload } from '@/src/hooks/useUpload';
import { mediaUrl } from '@/src/lib/media';
import { useAppStore } from '@/src/stores/useAppStore';
import { SocialLinksModal, socialHref } from './SocialLinksModal';
import { ProfileShareModal } from './ProfileShareModal';
import { RelationshipStatusEditor, RelationshipStatusSummary } from './RelationshipStatusFields';
import type { SituationDetails } from '@/src/lib/relationship-status';

interface ProfileSidePanelProps {
  open: boolean;
  onToggle: () => void;
  initialEditing: boolean;
  onEditHandled: () => void;
  user: any;
  isOwn: boolean;
  onUpdated: () => void;
}

/** « JP » -> « Japon » pour afficher le nom entier du pays. */
const countryName = (value?: string | null): string | null => {
  if (!value) return null;
  if (value.length !== 2) return value;
  try {
    return new Intl.DisplayNames(['fr'], { type: 'region' }).of(value.toUpperCase()) ?? value;
  } catch {
    return value;
  }
};

const inputClass =
  'w-full px-3 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-sm font-semibold text-zinc-900 dark:text-zinc-100 outline-none focus:border-zinc-400 dark:focus:border-zinc-500';


/** Panneau droit du profil, gris doux, façon capture Reddit. Aucune popup. */
export const ProfileSidePanel: React.FC<ProfileSidePanelProps> = ({
  open, onToggle, initialEditing, onEditHandled, user, isOwn, onUpdated,
}) => {
  const { loginUser } = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [linksOpen, setLinksOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  useEffect(() => { if (initialEditing) onEditHandled(); }, [initialEditing, onEditHandled]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { uploadAndWait, isProcessing } = useUpload();

  const [username, setUsername] = useState(user.username ?? '');
  const [name, setName] = useState(user.name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [gender, setGender] = useState(user.gender ?? '');
  const [situation, setSituation] = useState(user.situation ?? '');
  const [situationDetails, setSituationDetails] = useState<SituationDetails>(user.situationDetails ?? {});
  const [birthdate, setBirthdate] = useState(user.birthdate ?? '');
  const [country, setCountry] = useState(user.country ?? '');
  const [region, setRegion] = useState(user.region ?? '');
  const [village, setVillage] = useState(user.village ?? '');
  const [ethnicity, setEthnicity] = useState(user.ethnicity ?? '');
  const [residenceCountry, setResidenceCountry] = useState(user.residenceCountry ?? '');
  const [residenceRegion, setResidenceRegion] = useState(user.residenceRegion ?? '');
  const [residenceCity, setResidenceCity] = useState(user.residenceCity ?? '');
  const [languages, setLanguages] = useState<string[]>(Array.isArray(user.languages) ? user.languages : []);
  const [avatar, setAvatar] = useState<string>(user.avatar ?? '');
  const [focalPoint, setFocalPoint] = useState({ x: 0.5, y: 0.5 });
  const [socials, setSocials] = useState<Record<string, string>>(user.socialLinks ?? {});
  const [socialSaving, setSocialSaving] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);

  // Resynchronise le formulaire quand les données réelles du profil arrivent.
  useEffect(() => {
    setUsername(user.username ?? '');
    setName(user.name ?? '');
    setBio(user.bio ?? '');
    setGender(user.gender ?? '');
    setSituation(user.situation ?? '');
    setSituationDetails(user.situationDetails ?? {});
    setBirthdate(user.birthdate ?? '');
    setCountry(user.country ?? '');
    setRegion(user.region ?? '');
    setVillage(user.village ?? '');
    setEthnicity(user.ethnicity ?? '');
    setResidenceCountry(user.residenceCountry ?? '');
    setResidenceRegion(user.residenceRegion ?? '');
    setResidenceCity(user.residenceCity ?? '');
    setLanguages(Array.isArray(user.languages) ? user.languages : []);
    setAvatar(user.avatar ?? '');
    setSocials(user.socialLinks ?? {});
  }, [user.id, user.username, user.name, user.bio, user.gender, user.situation, user.situationDetails, user.birthdate, user.avatar, user.country, user.region, user.village, user.ethnicity, user.residenceCountry, user.residenceRegion, user.residenceCity, user.languages, user.socialLinks]);

  const { data: countries } = useCountries();
  const selectedCountry = countries?.find((c) => c.name === country);
  const { data: states } = useStates(selectedCountry?.iso2 ?? null);
  const selectedState = states?.find((s) => s.name === region);
  const { data: cities } = useCities(selectedCountry?.iso2 ?? null, selectedState?.state_code ?? null);
  const ethnicOptions = useMemo(
    () => getEthnicities(selectedCountry?.iso2 ?? null).map((v) => ({ value: v, label: v })),
    [selectedCountry?.iso2],
  );
  const languageOptions = useMemo(() => getAllLanguageOptions(), []);

  const uploadAvatar = async (file: File | undefined) => {
    if (!file) return;
    try {
      const uploaded = await uploadAndWait(file, 'avatar', focalPoint);
      if (!uploaded) return;
      const key = uploaded.status.avatarKey ?? uploaded.status.mainKey ?? uploaded.result.objectKey;
      setAvatar(mediaUrl(key));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload impossible.');
    }
  };

  const removeAvatar = () => {
    setAvatar('');
    setError(null);
  };

  const saveSocials = async (next: Record<string, string>): Promise<boolean> => {
    const previous = socials;
    setSocialSaving(true);
    setSocialError(null);
    try {
      await userService.updateProfile({ socialLinks: next });
      setSocials(next);
      onUpdated();
      return true;
    } catch (err) {
      setSocials(previous);
      setSocialError(err instanceof Error ? err.message : 'Sauvegarde impossible.');
      return false;
    } finally {
      setSocialSaving(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const patch: Record<string, unknown> = {
        username: username.trim(), name: name.trim(), socialLinks: socials,
        ...(birthdate ? { birthdate } : {}),
      };
      if (bio.trim() !== (user.bio ?? '')) patch.bio = bio.trim().length >= 10 ? bio.trim() : null;
      if (gender !== (user.gender ?? '')) patch.gender = gender || null;
      if (situation !== (user.situation ?? '')) patch.situation = situation || null;
      if (JSON.stringify(situationDetails) !== JSON.stringify(user.situationDetails ?? {})) {
        patch.situationDetails = situationDetails;
      }
      if (avatar !== (user.avatar ?? '')) patch.avatar = avatar || null;
      if (country.trim() !== (user.country ?? '')) patch.country = country.trim() || null;
      if (region.trim() !== (user.region ?? '')) patch.region = region.trim() || null;
      if (village.trim() !== (user.village ?? '')) patch.village = village.trim() || null;
      if (ethnicity.trim() !== (user.ethnicity ?? '')) patch.ethnicity = ethnicity.trim() || null;
      // Résidence : champs dédiés, sans jamais réécrire les origines ci-dessus.
      if (residenceCountry.trim() !== (user.residenceCountry ?? '')) patch.residenceCountry = residenceCountry.trim() || null;
      if (residenceRegion.trim() !== (user.residenceRegion ?? '')) patch.residenceRegion = residenceRegion.trim() || null;
      if (residenceCity.trim() !== (user.residenceCity ?? '')) patch.residenceCity = residenceCity.trim() || null;
      // null = effacer la liste ; on envoie toujours l'état courant du formulaire.
      patch.languages = languages.length > 0 ? languages : null;
      const updated = await userService.updateProfile(patch);
      loginUser({
        name: updated.name, username: updated.username,
        avatar: updated.avatar ?? undefined, country: updated.country ?? '',
        situation: updated.situation ?? null,
        situationDetails: updated.situationDetails ?? {},
      });
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sauvegarde impossible.');
    } finally { setSaving(false); }
  };

  return (
    <>
      {/* Poignée d'ouverture/fermeture */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={open ? 'Fermer le panneau profil' : 'Ouvrir le panneau profil'}
        className="fixed right-0 top-1/2 z-40 w-7 h-14 -translate-y-1/2 rounded-l-xl bg-zinc-100 dark:bg-zinc-800 border border-r-0 border-zinc-200 dark:border-zinc-800 dark:border-zinc-700 shadow-md flex items-center justify-center cursor-pointer text-zinc-500"
      >
        {open ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.aside
            initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 320 }}
            className="fixed right-0 top-0 z-30 h-full w-[400px] max-w-[92vw] overflow-y-auto bg-[#f6f7f8] dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl pt-[92px] pb-16"
          >
            {isOwn ? (
              <div className="bg-white dark:bg-zinc-800 dark:bg-zinc-950 px-5 py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-4">
                <button type="button" onClick={() => fileRef.current?.click()} aria-label="Changer l'avatar" className="relative cursor-pointer shrink-0">
                  <ProfileAvatar src={avatar || user.avatar} alt={user.name} size="lg" shape="cloud" glow="none" />
                  <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-zinc-100 border-2 border-white flex items-center justify-center">
                    <ImageIcon className="w-3 h-3 text-zinc-600 dark:text-zinc-400" />
                  </span>
                </button>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500">Clique sur l’avatar pour en changer.</p>
                  {isProcessing && <p className="text-xs font-bold text-primary">Traitement de l’image…</p>}
                  {avatar && (
                    <button type="button" onClick={removeAvatar} className="text-xs font-bold text-red-500 cursor-pointer">
                      Retirer la photo
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-zinc-800 dark:bg-zinc-950 px-5 py-6 text-center border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex justify-center">
                  <ProfileAvatar src={user.avatar} alt={user.name} size="lg" shape="cloud" glow="none" />
                </div>
                <h2 className="mt-3 text-lg font-black text-zinc-900 dark:text-zinc-100 dark:text-white">{user.name}</h2>
                <p className="text-xs text-zinc-500">@{user.username}</p>
                <div className="mt-4 flex items-center justify-center gap-10">
                  <div><p className="text-base font-black text-zinc-900 dark:text-zinc-100 dark:text-white">{user.followersCount ?? 0}</p><p className="text-[11px] text-zinc-500">followers</p></div>
                  <div><p className="text-base font-black text-zinc-900 dark:text-zinc-100 dark:text-white">{user.followingCount ?? 0}</p><p className="text-[11px] text-zinc-500">following</p></div>
                </div>
              </div>
            )}

            {!isOwn && (
              <section className="border-b border-zinc-200 bg-white/60 px-5 py-5 dark:border-zinc-800 dark:bg-zinc-950/40">
                <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-zinc-500">À propos</h3>
                {user.bio && <p className="mb-3 rounded-xl bg-white p-3 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300 dark:bg-zinc-800 dark:text-zinc-200">{user.bio}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['Date de naissance', user.birthdate ? new Date(user.birthdate).toLocaleDateString('fr-FR') : user.age ? `${user.age} ans` : null],
                    ['Genre', user.gender],
                    ['Pays', countryName(user.country)],
                    ['Région', user.region],
                    ['Ville', user.village ?? user.location],
                    ['Ethnie', user.ethnicity],
                  ] as Array<[string, unknown]>).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-white px-3 py-2 dark:bg-zinc-800">
                      <p className="text-[10px] font-black uppercase tracking-wide text-zinc-400">{label}</p>
                      <p className="truncate text-xs font-bold text-zinc-800 dark:text-zinc-200 dark:text-zinc-100">{value ? String(value) : '—'}</p>
                    </div>
                  ))}
                </div>
                {Array.isArray(user.languages) && user.languages.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-zinc-400">Langues</p>
                    <div className="flex flex-wrap gap-1.5">
                      {user.languages.map((lang: string) => <span key={lang} className="rounded-full bg-zinc-200/80 dark:bg-zinc-700/80 px-2.5 py-1 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 dark:bg-zinc-700 dark:text-zinc-100">{lang}</span>)}
                    </div>
                  </div>
                )}
                <RelationshipStatusSummary situation={user.situation} details={user.situationDetails} />
              </section>
            )}

            <div className="px-5 pt-5">
              {/* Achievements : aucune récompense validée côté serveur → état vide honnête. */}
              {isOwn && (
              <section className="py-5 border-b border-zinc-200 dark:border-zinc-800">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Achievements</h3>
                <p className="mt-3 text-xs text-zinc-500">Aucun achievement attribué pour le moment.</p>
              </section>
              )}


              {/* Édition en ligne, réservée au propre profil */}
              {isOwn && (
                <section className="py-5 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Nom public</label><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pseudo</label><input className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Bio</label><textarea className={`${inputClass} h-20 resize-none`} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Genre</label><SearchableSelect options={[{ value: "Homme", label: "Homme" }, { value: "Femme", label: "Femme" }, { value: "Autre", label: "Autre" }]} value={gender} onChange={(v) => setGender(v as string)} placeholder="Choisir…" /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Date de naissance</label><input type="date" className={inputClass} value={birthdate} onChange={(e) => setBirthdate(e.target.value)} /></div>
                  </div>
                  <RelationshipStatusEditor
                    meId={user.id}
                    situation={situation}
                    details={situationDetails}
                    onSituationChange={setSituation}
                    onDetailsChange={setSituationDetails}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pays</label><SearchableSelect options={(countries ?? []).map((c) => ({ value: c.name, label: c.name, flag: c.emoji }))} value={country} onChange={(v) => { setCountry(v as string); setRegion(''); setVillage(''); setEthnicity(''); }} placeholder="Pays…" showFlag /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Région</label><SearchableSelect options={(states ?? []).map((s) => ({ value: s.name, label: s.name }))} value={region} onChange={(v) => { setRegion(v as string); setVillage(''); }} placeholder="Région…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ville</label><SearchableSelect options={(cities ?? []).map((c) => ({ value: c.name, label: c.name }))} value={village} onChange={(v) => setVillage(v as string)} placeholder="Ville…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ethnie</label><SearchableSelect options={ethnicOptions} value={ethnicity} onChange={(v) => setEthnicity(v as string)} placeholder="Ethnie…" disabled={!selectedCountry} /></div>
                  </div>
                  <div className="pt-2">
                    <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500">Résidence (distincte des origines)</p>
                    <div className="mt-2 grid grid-cols-1 gap-2">
                      <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pays de résidence</label><input className={inputClass} value={residenceCountry} onChange={(e) => setResidenceCountry(e.target.value)} placeholder="Pays où vous habitez" /></div>
                      <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Région de résidence</label><input className={inputClass} value={residenceRegion} onChange={(e) => setResidenceRegion(e.target.value)} placeholder="Région" /></div>
                      <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ville de résidence</label><input className={inputClass} value={residenceCity} onChange={(e) => setResidenceCity(e.target.value)} placeholder="Ville" /></div>
                    </div>
                  </div>
                  <div className="space-y-2 rounded-xl border border-zinc-200 dark:border-zinc-700 p-3">
                    <p className="text-[11px] font-black uppercase tracking-wider text-zinc-500">Cadrage de l’avatar</p>
                    <label className="flex items-center gap-2 text-[11px]">
                      Horizontal
                      <input type="range" min={0} max={1} step={0.05} value={focalPoint.x}
                        onChange={(e) => setFocalPoint((p) => ({ ...p, x: Number(e.target.value) }))} className="flex-1" />
                    </label>
                    <label className="flex items-center gap-2 text-[11px]">
                      Vertical
                      <input type="range" min={0} max={1} step={0.05} value={focalPoint.y}
                        onChange={(e) => setFocalPoint((p) => ({ ...p, y: Number(e.target.value) }))} className="flex-1" />
                    </label>
                  </div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Langues (1–5)</label><SearchableSelect options={languageOptions} defaultOptions={POPULAR_LANGUAGES} minQueryLength={2} multiple max={5} value={languages} onChange={(v) => setLanguages(v as string[])} placeholder="Langues…" /></div>
                  {error && <p role="alert" className="text-xs font-bold text-red-500">{error}</p>}
                  <button onClick={() => void save()} disabled={saving} className="w-full rounded-full bg-zinc-200/80 dark:bg-zinc-700/80 hover:bg-zinc-300 dark:hover:bg-zinc-600 py-2.5 text-xs font-black text-zinc-800 dark:text-zinc-200 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Update
                  </button>
                </section>
              )}

              {/* Social links */}
              <section className="py-5 border-b border-zinc-200 dark:border-zinc-800">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Social Links</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(socials).filter(([, v]) => v).map(([key, value]) => (
                    <a
                      key={key}
                      href={socialHref(key, String(value))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full bg-white dark:bg-zinc-800 px-3 py-1.5 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 hover:underline"
                    >
                      {key}: {value}
                    </a>
                  ))}
                  {isOwn && <button className="flex items-center gap-2 rounded-full bg-zinc-200/80 dark:bg-zinc-700/80 hover:bg-zinc-300 dark:hover:bg-zinc-600 px-4 py-2 text-xs font-bold text-zinc-800 dark:text-zinc-200 cursor-pointer transition-colors" onClick={() => setLinksOpen(true)}><Plus className="w-4 h-4" /> Add Social Link</button>}
                </div>
              </section>

              {/* Trophy case : état vide tant qu'aucun trophée n'est attribué par le backend. */}
              {isOwn && (
              <section className="py-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Trophy Case</h3>
                <p className="mt-3 text-xs text-zinc-500">Aucun trophée débloqué pour le moment.</p>
              </section>
              )}


              <p className="pb-6 text-[11px] text-zinc-500">MyCultureMatch Rules · Privacy Policy · User Agreement · Accessibility</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void uploadAvatar(e.target.files?.[0])} />
          </motion.aside>
        )}
      </AnimatePresence>

      <ProfileShareModal
        open={shareOpen}
        profileId={user.id}
        profileName={user.name}
        onClose={() => setShareOpen(false)}
      />

      <SocialLinksModal
        open={linksOpen}
        socials={socials}
        saving={socialSaving}
        error={socialError}
        onClose={() => setLinksOpen(false)}
        onSave={saveSocials}
      />
    </>
  );
};
