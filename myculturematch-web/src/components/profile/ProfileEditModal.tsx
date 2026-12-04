import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Camera, Check, Loader2, X } from 'lucide-react';
import { userService } from '@/src/services/userService';
import { useUpload } from '@/src/hooks/useUpload';
import { mediaUrl } from '@/src/lib/media';
import { useAppStore } from '@/src/stores/useAppStore';
import { resolveCountryFlag } from '@/src/components/ui/ProfileAvatar';
import { SearchableSelect } from '@/src/components/ui/SearchableSelect';
import { useCities, useCountries, useStates } from '@/src/services/geo.service';
import { getEthnicities } from '@/src/lib/ethnic';
import { getAllLanguageOptions, POPULAR_LANGUAGES } from '@/src/lib/languages';

interface ProfileEditModalProps {
  user: any;
  onClose: () => void;
}

const inputClass =
  'w-full px-4 py-3 rounded-xl border border-app-border dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 text-app-black dark:text-white text-sm font-semibold focus:outline-none focus:border-zinc-400 transition-colors';

const labelClass = 'text-xs font-black uppercase tracking-wider text-app-gray';

const SOCIAL_FIELDS = [
  { key: 'instagram', label: 'Instagram', placeholder: '@pseudo' },
  { key: 'x', label: 'X / Twitter', placeholder: '@pseudo' },
  { key: 'tiktok', label: 'TikTok', placeholder: '@pseudo' },
  { key: 'youtube', label: 'YouTube', placeholder: 'https://…' },
  { key: 'facebook', label: 'Facebook', placeholder: 'https://…' },
  { key: 'linkedin', label: 'LinkedIn', placeholder: 'https://…' },
  { key: 'website', label: 'Site web', placeholder: 'https://…' },
];

/** Popup « Modifier le profil » : tout l'onboarding sauf l'intention (étape 6). */
export const ProfileEditModal: React.FC<ProfileEditModalProps> = ({ user, onClose }) => {
  const { loginUser } = useAppStore();
  const { uploadAndWait, isProcessing } = useUpload();
  const fileRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(user.username ?? '');
  const [name, setName] = useState(user.name ?? '');
  const [bio, setBio] = useState(user.bio ?? '');
  const [avatar, setAvatar] = useState<string>(user.avatar ?? '');
  const [focalPoint, setFocalPoint] = useState({ x: 0.5, y: 0.5 });
  const [gender, setGender] = useState(user.gender ?? '');
  const [birthdate, setBirthdate] = useState(
    user.birthdate ? new Date(user.birthdate).toISOString().slice(0, 10) : '',
  );
  const [country, setCountry] = useState(user.country ?? '');
  const [region, setRegion] = useState(user.region ?? '');
  const [village, setVillage] = useState(user.village ?? (user.location ?? '').split(',')[0]?.trim() ?? '');
  const [ethnicity, setEthnicity] = useState(user.ethnicity ?? '');
  const [languages, setLanguages] = useState<string[]>(
    Array.isArray(user.languages) ? user.languages : [],
  );
  const [socials, setSocials] = useState<Record<string, string>>(
    user.socialLinks && typeof user.socialLinks === 'object' ? user.socialLinks : {},
  );

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const { data: countries } = useCountries();
  const selectedCountry = countries?.find((c) => c.name === country);
  const { data: states } = useStates(selectedCountry?.iso2 ?? null);
  const selectedState = states?.find((s) => s.name === region);
  const { data: cities } = useCities(selectedCountry?.iso2 ?? null, selectedState?.state_code ?? null);

  const ethnicOptions = useMemo(
    () => getEthnicities(selectedCountry?.iso2 ?? null).map((value) => ({ value, label: value })),
    [selectedCountry?.iso2],
  );
  const languageOptions = useMemo(() => getAllLanguageOptions(), []);

  const handleAvatar = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await uploadAndWait(file, 'avatar', focalPoint);
      if (!uploaded) return;
      // On n'associe que la variante produite par un traitement réussi.
      const key = uploaded.status.avatarKey ?? uploaded.status.mainKey ?? uploaded.result.objectKey;
      setAvatar(mediaUrl(key));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload impossible.');
    } finally {
      setUploading(false);
    }
  };

  const removeAvatar = () => {
    setAvatar('');
    setError(null);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const patch: Record<string, unknown> = {};
      if (username.trim() && username.trim() !== user.username) patch.username = username.trim();
      if (name.trim() && name.trim() !== user.name) patch.name = name.trim();
      if (bio.trim() !== (user.bio ?? '')) patch.bio = bio.trim().length >= 10 ? bio.trim() : null;
      if (avatar !== (user.avatar ?? '')) patch.avatar = avatar || null;
      if (gender !== (user.gender ?? '')) patch.gender = gender || null;
      if (birthdate) patch.birthdate = new Date(`${birthdate}T00:00:00.000Z`).toISOString();
      if (country.trim() !== (user.country ?? '')) patch.country = country.trim() || null;
      if (region.trim() !== (user.region ?? '')) patch.region = region.trim() || null;
      if (village.trim() !== (user.village ?? '')) patch.village = village.trim() || null;
      if (ethnicity.trim() !== (user.ethnicity ?? '')) patch.ethnicity = ethnicity.trim() || null;
      // null = effacer la liste ; on envoie toujours l'état courant du formulaire.
      patch.languages = languages.length > 0 ? languages : null;
      patch.socialLinks = socials;
      if (Object.keys(patch).length === 0) { onClose(); return; }

      const updated = await userService.updateProfile(patch);
      loginUser({
        name: updated.name,
        username: updated.username,
        avatar: updated.avatar ?? undefined,
        location: updated.location ?? '',
        country: updated.country ?? '',
      });
      setSaved(true);
      window.setTimeout(onClose, 800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 16 }}
        transition={{ type: 'spring', damping: 26, stiffness: 340 }}
        className="bg-white dark:bg-zinc-900 border border-app-border dark:border-zinc-800 rounded-[28px] w-full max-w-3xl max-h-[90vh] overflow-hidden shadow-2xl flex flex-col text-app-black dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-app-border dark:border-zinc-800 shrink-0">
          <h3 className="font-extrabold text-lg">Modifier le profil</h3>
          <button onClick={onClose} aria-label="Fermer" className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>

        <div className="overflow-y-auto grow px-6 py-5 space-y-6">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => fileRef.current?.click()} className="relative w-20 h-20 rounded-full overflow-hidden border-2 border-app-border cursor-pointer">
              {avatar ? <img src={avatar} alt="Avatar" className="w-full h-full object-cover" /> : <Camera className="w-8 h-8 m-6 text-zinc-400" />}
              <span className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"><Camera className="w-6 h-6 text-white" /></span>
            </button>
            <div>
              <p className="font-black">Photo de profil</p>
              <p className="text-xs text-app-gray">Clique sur l’avatar pour en changer.</p>
              {(uploading || isProcessing) && <p className="text-xs font-bold text-primary mt-1">Traitement de l’image en cours…</p>}
              {avatar && (
                <button type="button" onClick={removeAvatar} className="mt-1 text-xs font-bold text-red-500 cursor-pointer">
                  Retirer la photo
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void handleAvatar(e.target.files?.[0])} />
          </div>
          <div className="space-y-2 rounded-xl border border-app-border p-3">
            <p className="text-xs font-bold">Cadrage de l’avatar</p>
            <label className="flex items-center gap-2 text-xs">
              Horizontal
              <input type="range" min={0} max={1} step={0.05} value={focalPoint.x}
                onChange={(e) => setFocalPoint((p) => ({ ...p, x: Number(e.target.value) }))} className="flex-1" />
            </label>
            <label className="flex items-center gap-2 text-xs">
              Vertical
              <input type="range" min={0} max={1} step={0.05} value={focalPoint.y}
                onChange={(e) => setFocalPoint((p) => ({ ...p, y: Number(e.target.value) }))} className="flex-1" />
            </label>
            <p className="text-[11px] text-app-gray">Le cadrage est appliqué lors du traitement, puis conservé.</p>
          </div>

          {/* Identité */}
          <section className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5"><label className={labelClass}>Nom public</label><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div className="space-y-1.5"><label className={labelClass}>Pseudo</label><input className={inputClass} value={username} onChange={(e) => setUsername(e.target.value)} /></div>
            <div className="space-y-1.5 sm:col-span-2"><label className={labelClass}>Bio</label><textarea className={`${inputClass} h-24 resize-none`} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
          </section>

          {/* Étape 2 & 3 */}
          <section className="space-y-3 border-t border-app-border/60 pt-4">
            <p className="text-sm font-black">Identité & naissance</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><label className={labelClass}>Je suis</label><SearchableSelect options={['Homme', 'Femme', 'Autre'].map((v) => ({ value: v, label: v }))} value={gender} onChange={(v) => setGender(v as string)} placeholder="Choisir…" /></div>
              <div className="space-y-1.5 sm:col-span-2"><label className={labelClass}>Date de naissance</label><input type="date" className={inputClass} value={birthdate} onChange={(e) => setBirthdate(e.target.value)} /></div>
            </div>
          </section>

          {/* Étape 4 */}
          <section className="space-y-3 border-t border-app-border/60 pt-4">
            <p className="text-sm font-black">Origines</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><label className={labelClass}>Pays</label><SearchableSelect options={(countries ?? []).map((c) => ({ value: c.name, label: c.name, flag: c.emoji }))} value={country} onChange={(v) => { setCountry(v as string); setRegion(''); setVillage(''); setEthnicity(''); }} placeholder="Choisir un pays…" showFlag /></div>
              <div className="space-y-1.5"><label className={labelClass}>Région</label><SearchableSelect options={(states ?? []).map((s) => ({ value: s.name, label: s.name }))} value={region} onChange={(v) => { setRegion(v as string); setVillage(''); }} placeholder="Choisir une région…" disabled={!selectedCountry} /></div>
              <div className="space-y-1.5"><label className={labelClass}>Ville / village</label><SearchableSelect options={(cities ?? []).map((c) => ({ value: c.name, label: c.name }))} value={village} onChange={(v) => setVillage(v as string)} placeholder="Choisir une ville…" disabled={!selectedCountry} /></div>
              <div className="space-y-1.5"><label className={labelClass}>Ethnie</label><SearchableSelect options={ethnicOptions} value={ethnicity} onChange={(v) => setEthnicity(v as string)} placeholder="Choisir une ethnie…" disabled={!selectedCountry} /></div>
            </div>
          </section>

          {/* Étape 5 */}
          <section className="space-y-3 border-t border-app-border/60 pt-4">
            <p className="text-sm font-black">Langues (1 à 5)</p>
            <SearchableSelect options={languageOptions} defaultOptions={POPULAR_LANGUAGES} minQueryLength={2} multiple max={5} value={languages} onChange={(v) => setLanguages(v as string[])} placeholder="Choisir vos langues…" />
          </section>

          {/* Réseaux sociaux */}
          <section className="space-y-3 border-t border-app-border/60 pt-4">
            <p className="text-sm font-black">Réseaux sociaux</p>
            <div className="grid sm:grid-cols-2 gap-4">
              {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
                <div key={key} className="space-y-1.5">
                  <label className={labelClass}>{label}</label>
                  <input className={inputClass} value={socials[key] ?? ''} placeholder={placeholder} onChange={(e) => setSocials((prev) => ({ ...prev, [key]: e.target.value }))} />
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="px-6 py-4 border-t border-app-border dark:border-zinc-800 flex items-center gap-3 shrink-0">
          {error && <p role="alert" className="text-xs font-bold text-red-500 flex-1">{error}</p>}
          <div className="flex gap-3 flex-1 justify-end">
            <button type="button" onClick={onClose} className="px-6 py-3 text-sm font-black rounded-xl border border-app-border text-app-gray cursor-pointer">Annuler</button>
            <button type="button" disabled={saving || uploading} onClick={() => void handleSave()} className="px-6 py-3 text-sm font-black bg-zinc-800 hover:bg-zinc-700 disabled:opacity-60 text-white rounded-xl cursor-pointer flex items-center gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : null}
              {saving ? 'Sauvegarde…' : saved ? 'Enregistré !' : 'Enregistrer'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
