import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, Plus, Share2, Trophy, X } from 'lucide-react';
import { ProfileAvatar } from '@/src/components/ui/ProfileAvatar';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { useCities, useCountries, useStates } from '@/src/services/geo.service';
import { getEthnicities } from '@/src/lib/ethnic';
import { getAllLanguageOptions, POPULAR_LANGUAGES } from '@/src/lib/languages';
import { userService } from '@/src/services/userService';
import { uploadService } from '@/src/services/uploadService';
import { mediaUrl } from '@/src/lib/media';
import { useAppStore } from '@/src/stores/useAppStore';
import { SocialLinksModal } from './SocialLinksModal';
import { ProfileShareModal } from './ProfileShareModal';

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
  'w-full px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-900 outline-none focus:border-zinc-400';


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

  const [username, setUsername] = useState(user.username ?? '');
  const [name, setName] = useState(user.name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [gender, setGender] = useState(user.gender ?? '');
  const [birthdate, setBirthdate] = useState(user.birthdate ?? '');
  const [country, setCountry] = useState(user.country ?? '');
  const [region, setRegion] = useState(user.region ?? '');
  const [village, setVillage] = useState(user.village ?? '');
  const [ethnicity, setEthnicity] = useState(user.ethnicity ?? '');
  const [languages, setLanguages] = useState<string[]>(Array.isArray(user.languages) ? user.languages : []);
  const [avatar, setAvatar] = useState<string>(user.avatar ?? '');
  const [socials, setSocials] = useState<Record<string, string>>(user.socialLinks ?? {});

  // Resynchronise le formulaire quand les données réelles du profil arrivent.
  useEffect(() => {
    setUsername(user.username ?? '');
    setName(user.name ?? '');
    setBio(user.bio ?? '');
    setGender(user.gender ?? '');
    setBirthdate(user.birthdate ?? '');
    setCountry(user.country ?? '');
    setRegion(user.region ?? '');
    setVillage(user.village ?? '');
    setEthnicity(user.ethnicity ?? '');
    setLanguages(Array.isArray(user.languages) ? user.languages : []);
    setAvatar(user.avatar ?? '');
    setSocials(user.socialLinks ?? {});
  }, [user.id, user.username, user.name, user.bio, user.gender, user.birthdate, user.avatar, user.country, user.region, user.village, user.ethnicity, user.languages, user.socialLinks]);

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
      const result = await uploadService.uploadFile(file, 'avatar');
      if (result?.objectKey) setAvatar(mediaUrl(result.objectKey));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload impossible.');
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const patch: Record<string, unknown> = {
        username: username.trim(), name: name.trim(), socialLinks: socials,
        ...(bio.trim() ? { bio: bio.trim() } : {}),
        ...(gender ? { gender } : {}),
        ...(birthdate ? { birthdate } : {}),
      };
      if (bio.trim().length >= 10) patch.bio = bio.trim();
      if (avatar) patch.avatar = avatar;
      if (country.trim()) patch.country = country.trim();
      if (region.trim()) patch.region = region.trim();
      if (village.trim()) patch.village = village.trim();
      if (ethnicity.trim()) patch.ethnicity = ethnicity.trim();
      if (languages.length > 0) patch.languages = languages;
      const updated = await userService.updateProfile(patch);
      loginUser({
        name: updated.name, username: updated.username,
        avatar: updated.avatar ?? undefined, country: updated.country ?? '',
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
        className="fixed right-0 top-1/2 z-40 w-7 h-14 -translate-y-1/2 rounded-l-xl bg-zinc-100 dark:bg-zinc-800 border border-r-0 border-zinc-200 dark:border-zinc-700 shadow-md flex items-center justify-center cursor-pointer text-zinc-500"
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
              <div className="bg-white dark:bg-zinc-950 px-5 py-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center gap-4">
                <button type="button" onClick={() => fileRef.current?.click()} aria-label="Changer l'avatar" className="relative cursor-pointer shrink-0">
                  <ProfileAvatar src={avatar || user.avatar} alt={user.name} size="lg" shape="circle" glow="none" />
                  <span className="absolute bottom-0 right-0 w-6 h-6 rounded-full bg-zinc-100 border-2 border-white flex items-center justify-center">
                    <ImageIcon className="w-3 h-3 text-zinc-600" />
                  </span>
                </button>
                <p className="text-xs text-zinc-500">Clique sur l’avatar pour en changer.</p>
                <p className="ml-auto text-sm font-bold text-zinc-600">{user.followersCount ?? 0} followers</p>
              </div>
            ) : (
              <div className="bg-white dark:bg-zinc-950 px-5 py-6 text-center border-b border-zinc-200 dark:border-zinc-800">
                <div className="flex justify-center">
                  <ProfileAvatar src={user.avatar} alt={user.name} size="lg" shape="circle" glow="none" />
                </div>
                <h2 className="mt-3 text-lg font-black text-zinc-900 dark:text-white">{user.name}</h2>
                <p className="text-xs text-zinc-500">@{user.username}</p>
                <div className="mt-4 flex items-center justify-center gap-10">
                  <div><p className="text-base font-black text-zinc-900 dark:text-white">{user.followersCount ?? 0}</p><p className="text-[11px] text-zinc-500">followers</p></div>
                  <div><p className="text-base font-black text-zinc-900 dark:text-white">{user.followingCount ?? 0}</p><p className="text-[11px] text-zinc-500">following</p></div>
                </div>
              </div>
            )}

            {!isOwn && (
              <section className="border-b border-zinc-200 bg-white/60 px-5 py-5 dark:border-zinc-800 dark:bg-zinc-950/40">
                <h3 className="mb-3 text-xs font-black uppercase tracking-wider text-zinc-500">À propos</h3>
                {user.bio && <p className="mb-3 rounded-xl bg-white p-3 text-xs leading-relaxed text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">{user.bio}</p>}
                <div className="grid grid-cols-2 gap-2">
                  {([
                    ['Date de naissance', user.birthdate ? new Date(user.birthdate).toLocaleDateString('fr-FR') : user.age ? `${user.age} ans` : null],
                    ['Genre', user.gender],
                    ['Pays', countryName(user.country)],
                    ['Région', user.region],
                    ['Ville', user.village ?? user.location],
                    ['Ethnie', user.ethnicity],
                    ['Je cherche', user.seeking],
                  ] as Array<[string, unknown]>).filter(([, value]) => value).map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-white px-3 py-2 dark:bg-zinc-800">
                      <p className="text-[10px] font-black uppercase tracking-wide text-zinc-400">{label}</p>
                      <p className="truncate text-xs font-bold text-zinc-800 dark:text-zinc-100">{value ? String(value) : '—'}</p>
                    </div>
                  ))}
                </div>
                {Array.isArray(user.languages) && user.languages.length > 0 && (
                  <div className="mt-3">
                    <p className="mb-2 text-[10px] font-black uppercase tracking-wide text-zinc-400">Langues</p>
                    <div className="flex flex-wrap gap-1.5">
                      {user.languages.map((lang: string) => <span key={lang} className="rounded-full bg-zinc-200/80 px-2.5 py-1 text-[11px] font-bold text-zinc-700 dark:bg-zinc-700 dark:text-zinc-100">{lang}</span>)}
                    </div>
                  </div>
                )}
              </section>
            )}

            <div className="px-5 pt-5">
              {isOwn && (
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-black text-zinc-900 dark:text-white truncate">{user.username || user.name}</h2>
                  <button type="button" onClick={() => setShareOpen(true)} className="flex items-center gap-1.5 rounded-full bg-zinc-200/80 px-4 py-2 text-xs font-bold text-zinc-800 cursor-pointer">
                    <Share2 className="w-4 h-4" /> Share
                  </button>
                </div>
              )}

              {/* Achievements : propre profil uniquement */}
              {isOwn && (
              <section className="py-5 border-b border-zinc-200">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Achievements</h3>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex -space-x-2 text-2xl"><span>🥇</span><span>🥈</span><span>🥉</span></div>
                  <p className="flex-1 text-xs text-zinc-600 leading-tight">Banana Enthusiast, Banana Beginner, Banana Baby, +5 more</p>
                  <button className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold cursor-pointer">View All</button>
                </div>
                <p className="mt-3 text-xs text-zinc-500">8 unlocked</p>
              </section>
              )}


              {/* Édition en ligne, réservée au propre profil */}
              {isOwn && (
                <section className="py-5 border-b border-zinc-200 space-y-3">
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Nom public</label><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pseudo</label><input className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Bio</label><textarea className={`${inputClass} h-20 resize-none`} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Genre</label><SearchableSelect options={[{ value: "Homme", label: "Homme" }, { value: "Femme", label: "Femme" }, { value: "Autre", label: "Autre" }]} value={gender} onChange={(v) => setGender(v as string)} placeholder="Choisir…" /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Date de naissance</label><input type="date" className={inputClass} value={birthdate} onChange={(e) => setBirthdate(e.target.value)} /></div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pays</label><SearchableSelect options={(countries ?? []).map((c) => ({ value: c.name, label: c.name, flag: c.emoji }))} value={country} onChange={(v) => { setCountry(v as string); setRegion(''); setVillage(''); setEthnicity(''); }} placeholder="Pays…" showFlag /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Région</label><SearchableSelect options={(states ?? []).map((s) => ({ value: s.name, label: s.name }))} value={region} onChange={(v) => { setRegion(v as string); setVillage(''); }} placeholder="Région…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ville</label><SearchableSelect options={(cities ?? []).map((c) => ({ value: c.name, label: c.name }))} value={village} onChange={(v) => setVillage(v as string)} placeholder="Ville…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ethnie</label><SearchableSelect options={ethnicOptions} value={ethnicity} onChange={(v) => setEthnicity(v as string)} placeholder="Ethnie…" disabled={!selectedCountry} /></div>
                  </div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Langues (1–5)</label><SearchableSelect options={languageOptions} defaultOptions={POPULAR_LANGUAGES} minQueryLength={2} multiple max={5} value={languages} onChange={(v) => setLanguages(v as string[])} placeholder="Langues…" /></div>
                  {error && <p role="alert" className="text-xs font-bold text-red-500">{error}</p>}
                  <button onClick={() => void save()} disabled={saving} className="w-full rounded-full bg-zinc-200/80 hover:bg-zinc-300 py-2.5 text-xs font-black text-zinc-800 cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Update
                  </button>
                </section>
              )}

              {/* Aperçu des demandes Love, propre profil uniquement */}
              {isOwn && (
              <section className="py-5 border-b border-zinc-200">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Demandes Love</h3>
                <div className="mt-3 space-y-2">
                  {[{ name: 'Amina Diallo', age: 26, score: 88 }, { name: 'Kofi Mensah', age: 29, score: 91 }].map((p) => (
                    <div key={p.name} className="flex items-center gap-2 rounded-xl border border-zinc-200 bg-white p-2.5">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-200 text-xs font-black text-zinc-700">{p.name.split(' ').map((x) => x[0]).join('')}</span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-zinc-900">{p.name}, {p.age}</span><span className="block text-[10px] text-zinc-500">{p.score}% d’affinité</span></span>
                      <button type="button" aria-label={`Accepter ${p.name}`} className="grid h-7 w-7 place-items-center rounded-full bg-zinc-200/80 text-zinc-800"><Check className="h-3.5 w-3.5" /></button>
                      <button type="button" aria-label={`Refuser ${p.name}`} className="grid h-7 w-7 place-items-center rounded-full bg-zinc-100 text-zinc-600"><X className="h-3.5 w-3.5" /></button>
                    </div>
                  ))}
                </div>
              </section>

              )}
              {/* Social links */}
              <section className="py-5 border-b border-zinc-200">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Social Links</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {Object.entries(socials).filter(([, v]) => v).map(([key, value]) => (
                    <span key={key} className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-zinc-700">{key}: {value}</span>
                  ))}
                  {isOwn && <button className="flex items-center gap-2 rounded-full bg-zinc-200/80 hover:bg-zinc-300 px-4 py-2 text-xs font-bold text-zinc-800 cursor-pointer transition-colors" onClick={() => setLinksOpen(true)}><Plus className="w-4 h-4" /> Add Social Link</button>}
                </div>
              </section>

              {/* Trophy case : propre profil uniquement */}
              {isOwn && (
              <section className="py-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Trophy Case</h3>
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3"><span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center"><Trophy className="w-5 h-5" /></span><span className="text-sm font-bold text-zinc-900">Four-Year Club</span></div>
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
        onClose={() => setLinksOpen(false)}
        onSave={(next) => { setSocials(next); void userService.updateProfile({ socialLinks: next }).catch(() => undefined); }}
      />
    </>
  );
};
