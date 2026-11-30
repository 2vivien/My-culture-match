import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronLeft, ChevronRight, Image as ImageIcon, Loader2, Plus, Share2, ShieldCheck, Trophy, X } from 'lucide-react';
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

interface ProfileSidePanelProps {
  open: boolean;
  onToggle: () => void;
  initialEditing: boolean;
  onEditHandled: () => void;
  user: any;
  isOwn: boolean;
  onUpdated: () => void;
}

const inputClass =
  'w-full px-3 py-2.5 rounded-xl border border-zinc-200 bg-white text-sm font-semibold text-zinc-900 outline-none focus:border-zinc-400';


/** Panneau droit du profil, gris doux, façon capture Reddit. Aucune popup. */
export const ProfileSidePanel: React.FC<ProfileSidePanelProps> = ({
  open, onToggle, initialEditing, onEditHandled, user, isOwn, onUpdated,
}) => {
  const { loginUser } = useAppStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [linksOpen, setLinksOpen] = useState(false);
  useEffect(() => { if (initialEditing) { setEditing(true); onEditHandled(); } }, [initialEditing, onEditHandled]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [username, setUsername] = useState(user.username ?? '');
  const [name, setName] = useState(user.name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [country, setCountry] = useState(user.country ?? '');
  const [region, setRegion] = useState(user.region ?? '');
  const [village, setVillage] = useState(user.village ?? '');
  const [ethnicity, setEthnicity] = useState(user.ethnicity ?? '');
  const [languages, setLanguages] = useState<string[]>(Array.isArray(user.languages) ? user.languages : []);
  const [avatar, setAvatar] = useState<string>(user.avatar ?? '');
  const [socials, setSocials] = useState<Record<string, string>>(user.socialLinks ?? {});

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

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profil/${user.id}`);
    } catch { /* copie indisponible */ }
  };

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
      setEditing(false);
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sauvegarde impossible.');
    } finally { setSaving(false); }
  };

  const settingsRows = [
    { icon: ProfileAvatar, title: 'Profile', sub: 'Customize your profile', action: () => setEditing(true) },
    { icon: Check, title: 'Curate your profile', sub: 'Manage what people see when they visit your profile', action: () => setEditing(true) },
    { icon: ImageIcon, title: 'Avatar', sub: 'Style your avatar', action: () => fileRef.current?.click() },
    { icon: ShieldCheck, title: 'Mod Tools', sub: 'Moderate your profile', action: () => setEditing(true) },
  ];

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
            className="fixed right-0 top-0 z-30 h-full w-[400px] max-w-[92vw] overflow-y-auto bg-[#f6f7f8] dark:bg-zinc-900 border-l border-zinc-200 dark:border-zinc-800 shadow-2xl pb-16 select-none"
          >
            {/* Bannière noire */}
            <div className="h-32 bg-black relative">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={!isOwn} aria-label="Changer la bannière" className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center cursor-pointer disabled:opacity-60">
                <ImageIcon className="w-5 h-5 text-zinc-700" />
              </button>
              <div className="absolute -bottom-8 left-5">
                <ProfileAvatar src={avatar || user.avatar} alt={user.name} size="lg" shape="circle" glow="none" />
              </div>
            </div>

            <div className="px-5 pt-11">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-zinc-900 dark:text-white truncate">{user.username || user.name}</h2>
                <button type="button" onClick={() => void share()} className="flex items-center gap-1.5 rounded-full bg-zinc-200/80 px-4 py-2 text-xs font-bold text-zinc-800 cursor-pointer">
                  <Share2 className="w-4 h-4" /> Share
                </button>
              </div>
              <p className="mt-3 text-sm font-bold text-zinc-600">{user.followersCount ?? 0} followers</p>

              <div className="mt-5 grid grid-cols-2 gap-y-5 gap-x-4 border-b border-zinc-200 pb-6">
                {[
                  ['Karma', '1'], ['Contributions', '0'], ['Reddit Age', '4 y'],
                  ['Active in >', '0'], ['Gold earned', '0'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-base font-black text-zinc-900">{value}</p>
                    <p className="text-xs text-zinc-500">{label}</p>
                  </div>
                ))}
              </div>

              {/* Achievements */}
              <section className="py-5 border-b border-zinc-200">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Achievements</h3>
                <div className="mt-3 flex items-center gap-3">
                  <div className="flex -space-x-2 text-2xl"><span>🥇</span><span>🥈</span><span>🥉</span></div>
                  <p className="flex-1 text-xs text-zinc-600 leading-tight">Banana Enthusiast, Banana Beginner, Banana Baby, +5 more</p>
                  <button className="rounded-full bg-white px-3 py-1.5 text-[11px] font-bold cursor-pointer">View All</button>
                </div>
                <p className="mt-3 text-xs text-zinc-500">8 unlocked</p>
              </section>

              {/* Édition en ligne (pas de popup) */}
              {isOwn && editing && (
                <section className="py-5 border-b border-zinc-200 space-y-3">
                  <div className="flex items-center justify-between"><h3 className="text-sm font-black">Customize your profile</h3><button onClick={() => setEditing(false)} aria-label="Fermer l'édition" className="cursor-pointer"><X className="w-4 h-4" /></button></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Nom public</label><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pseudo</label><input className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} /></div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Bio</label><textarea className={`${inputClass} h-20 resize-none`} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Pays</label><SearchableSelect options={(countries ?? []).map((c) => ({ value: c.name, label: c.name, flag: c.emoji }))} value={country} onChange={(v) => { setCountry(v as string); setRegion(''); setVillage(''); setEthnicity(''); }} placeholder="Pays…" showFlag /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Région</label><SearchableSelect options={(states ?? []).map((s) => ({ value: s.name, label: s.name }))} value={region} onChange={(v) => { setRegion(v as string); setVillage(''); }} placeholder="Région…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ville</label><SearchableSelect options={(cities ?? []).map((c) => ({ value: c.name, label: c.name }))} value={village} onChange={(v) => setVillage(v as string)} placeholder="Ville…" disabled={!selectedCountry} /></div>
                    <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Ethnie</label><SearchableSelect options={ethnicOptions} value={ethnicity} onChange={(v) => setEthnicity(v as string)} placeholder="Ethnie…" disabled={!selectedCountry} /></div>
                  </div>
                  <div className="space-y-1.5"><label className="text-[11px] font-bold text-zinc-500 uppercase">Langues (1–5)</label><SearchableSelect options={languageOptions} defaultOptions={POPULAR_LANGUAGES} minQueryLength={2} multiple max={5} value={languages} onChange={(v) => setLanguages(v as string[])} placeholder="Langues…" /></div>
                  {error && <p role="alert" className="text-xs font-bold text-red-500">{error}</p>}
                  <button onClick={() => void save()} disabled={saving} className="w-full rounded-full bg-zinc-900 py-2.5 text-xs font-black text-white cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2">
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />} Save
                  </button>
                </section>
              )}

              {/* Settings */}
              {isOwn && (
                <section className="py-5 border-b border-zinc-200">
                  <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Settings</h3>
                  <div className="mt-3 space-y-2">
                    {settingsRows.map(({ icon: Icon, title, sub, action }) => (
                      <div key={title} className="flex items-center gap-3 rounded-xl bg-white p-3">
                        <span className="w-9 h-9 rounded-full bg-zinc-100 flex items-center justify-center shrink-0 text-zinc-600"><Icon className="w-5 h-5" /></span>
                        <div className="min-w-0 flex-1"><p className="text-sm font-bold text-zinc-900">{title}</p><p className="text-[11px] text-zinc-500 leading-tight">{sub}</p></div>
                        <button onClick={action} className="rounded-full bg-zinc-200/80 px-3 py-1.5 text-[11px] font-bold cursor-pointer">Update</button>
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
                  {isOwn && <button className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-zinc-700 cursor-pointer" onClick={() => setLinksOpen(true)}><Plus className="w-3.5 h-3.5" /> Add Social Link</button>}
                </div>
              </section>

              {/* Trophy case */}
              <section className="py-5">
                <h3 className="text-xs font-black uppercase tracking-wider text-zinc-500">Trophy Case</h3>
                <div className="mt-3 flex items-center gap-3 rounded-xl bg-white p-3"><span className="w-9 h-9 rounded-xl bg-red-50 text-red-600 flex items-center justify-center"><Trophy className="w-5 h-5" /></span><span className="text-sm font-bold text-zinc-900">Four-Year Club</span></div>
              </section>

              <p className="pb-6 text-[11px] text-zinc-500">Reddit Rules · Privacy Policy · User Agreement · Accessibility</p>
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void uploadAvatar(e.target.files?.[0])} />
          </motion.aside>
        )}
      </AnimatePresence>

      <SocialLinksModal
        open={linksOpen}
        socials={socials}
        onClose={() => setLinksOpen(false)}
        onSave={(next) => { setSocials(next); void userService.updateProfile({ socialLinks: next }).catch(() => undefined); }}
      />
    </>
  );
};
