import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Facebook, Instagram, Link as LinkIcon, Music2, Search, Twitch, Twitter, X, Youtube } from 'lucide-react';

interface SocialLinksModalProps {
  open: boolean;
  socials: Record<string, string>;
  onClose: () => void;
  onSave: (socials: Record<string, string>) => void;
}

type Platform = {
  id: string;
  label: string;
  placeholder: string;
  icon?: React.ReactNode;
  badge?: string;
  color?: string;
};

const badge = (letter: string, color: string) => ({ badge: letter, color });

const PLATFORMS: Platform[] = [
  { id: 'custom', label: 'Custom', placeholder: 'URL du lien*', icon: <LinkIcon className="w-5 h-5 text-zinc-400" /> },
  { id: 'reddit', label: 'Reddit', placeholder: 'Reddit username*', ...badge('r', '#ff4500') },
  { id: 'instagram', label: 'Instagram', placeholder: 'Instagram username*', icon: <Instagram className="w-5 h-5 text-[#e1306c]" /> },
  { id: 'twitter', label: 'Twitter', placeholder: 'Twitter username*', icon: <Twitter className="w-5 h-5 text-[#1d9bf0]" /> },
  { id: 'tiktok', label: 'TikTok', placeholder: 'TikTok username*', icon: <Music2 className="w-5 h-5 text-black" /> },
  { id: 'twitch', label: 'Twitch', placeholder: 'Twitch username*', icon: <Twitch className="w-5 h-5 text-[#9146ff]" /> },
  { id: 'facebook', label: 'Facebook', placeholder: 'Facebook profile*', icon: <Facebook className="w-5 h-5 text-[#1877f2]" /> },
  { id: 'youtube', label: 'Youtube', placeholder: 'Youtube channel*', icon: <Youtube className="w-5 h-5 text-[#ff0033]" /> },
  { id: 'linktree', label: 'Linktree', placeholder: 'Linktree username*', ...badge('L', '#43e660') },
  { id: 'discord', label: 'Discord', placeholder: 'Discord username*', ...badge('D', '#5865f2') },
  { id: 'venmo', label: 'Venmo', placeholder: 'Venmo username*', ...badge('V', '#008cff') },
  { id: 'cashapp', label: 'Cash App', placeholder: 'Cash App username*', ...badge('$', '#00d54b') },
  { id: 'patreon', label: 'Patreon', placeholder: 'Patreon username*', ...badge('P', '#ff424d') },
  { id: 'kofi', label: 'Kofi', placeholder: 'Kofi username*', ...badge('K', '#40c4ff') },
  { id: 'paypal', label: 'PayPal', placeholder: 'PayPal username*', ...badge('P', '#003087') },
  { id: 'cameo', label: 'Cameo', placeholder: 'Cameo username*', ...badge('C', '#ff3d7f') },
  { id: 'onlyfans', label: 'OnlyFans', placeholder: 'OnlyFans username*', ...badge('O', '#00aaff') },
  { id: 'substack', label: 'Substack', placeholder: 'Substack username*', ...badge('S', '#ff6719') },
  { id: 'kickstarter', label: 'Kickstarter', placeholder: 'Kickstarter username*', ...badge('K', '#05ce78') },
  { id: 'buymeacoffee', label: 'Buy Me a Coffee', placeholder: 'Buy Me a Coffee username*', ...badge('☕', '#ffdd00') },
  { id: 'shopify', label: 'Shopify', placeholder: 'Shopify store*', ...badge('S', '#95bf47') },
  { id: 'indiegogo', label: 'Indiegogo', placeholder: 'Indiegogo campaign*', ...badge('G', '#f04438') },
];

const PlatformIcon: React.FC<{ platform: Platform }> = ({ platform }) => {
  if (platform.icon) return <>{platform.icon}</>;
  return (
    <span
      className="w-5 h-5 rounded-[5px] flex items-center justify-center text-[11px] font-black text-white shrink-0"
      style={{ backgroundColor: platform.color ?? '#71717a' }}
    >
      {platform.badge}
    </span>
  );
};

/** Popup à deux étapes : choisir une plateforme, puis saisir le lien. */
export const SocialLinksModal: React.FC<SocialLinksModalProps> = ({ open, socials, onClose, onSave }) => {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Platform | null>(null);
  const [value, setValue] = useState('');

  const filtered = useMemo(
    () => PLATFORMS.filter((p) => p.label.toLowerCase().includes(query.trim().toLowerCase())),
    [query],
  );

  const close = () => {
    setQuery('');
    setSelected(null);
    setValue('');
    onClose();
  };

  const confirm = () => {
    if (!selected || !value.trim()) return;
    onSave({ ...socials, [selected.id]: value.trim() });
    close();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-zinc-500/40 p-4"
          onClick={close}
        >
          <motion.div
            initial={{ scale: 0.96, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 12 }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85vh] overflow-hidden rounded-3xl bg-white shadow-2xl flex flex-col text-zinc-900"
          >
            <div className="flex items-start justify-between gap-4 px-6 pt-6 pb-3 shrink-0">
              <div>
                <h3 className="text-xl font-extrabold tracking-tight">Social links</h3>
                {!selected && (
                  <p className="mt-1 text-sm text-zinc-500">Add up to five links to display on your profile.</p>
                )}
              </div>
              <button onClick={close} aria-label="Fermer" className="w-9 h-9 rounded-full bg-zinc-100 hover:bg-zinc-200 flex items-center justify-center cursor-pointer shrink-0">
                <X className="w-5 h-5 text-zinc-600" />
              </button>
            </div>

            {!selected ? (
              <>
                <div className="px-6 pb-3 shrink-0">
                  <div className="flex items-center gap-3 rounded-full bg-zinc-100 px-4 py-3">
                    <Search className="w-5 h-5 text-zinc-400" />
                    <input
                      autoFocus
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search"
                      className="bg-transparent outline-none text-sm font-semibold flex-1 placeholder:text-zinc-400"
                    />
                  </div>
                </div>
                <div className="flex-1 overflow-y-auto px-6 pb-2">
                  {filtered.map((platform) => (
                    <button
                      key={platform.id}
                      type="button"
                      onClick={() => setSelected(platform)}
                      className="w-full flex items-center gap-4 rounded-xl px-1 py-3 text-left hover:bg-zinc-50 cursor-pointer"
                    >
                      <PlatformIcon platform={platform} />
                      <span className="text-sm font-semibold">{platform.label}</span>
                    </button>
                  ))}
                  {filtered.length === 0 && (
                    <p className="py-6 text-center text-sm text-zinc-400">Aucune plateforme trouvée.</p>
                  )}
                </div>
                <div className="shrink-0 border-t border-zinc-100 px-6 py-4 flex items-center justify-end gap-3">
                  <button onClick={close} className="rounded-full bg-zinc-100 hover:bg-zinc-200 px-6 py-2.5 text-sm font-bold cursor-pointer">Cancel</button>
                  <button
                    disabled
                    className="rounded-full bg-zinc-200/80 hover:bg-zinc-300 px-6 py-2.5 text-sm font-bold text-zinc-800 cursor-pointer"
                  >
                    Update
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="px-6 py-6">
                  <div className="flex items-center gap-2 rounded-2xl bg-zinc-100 px-5 py-4">
                    <PlatformIcon platform={selected} />
                    <input
                      autoFocus
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') confirm(); }}
                      placeholder={selected.placeholder}
                      className="bg-transparent outline-none text-sm font-semibold flex-1 placeholder:text-zinc-400"
                    />
                  </div>
                </div>
                <div className="shrink-0 border-t border-zinc-100 px-6 py-4 flex items-center justify-end gap-3">
                  <button onClick={() => { setSelected(null); setValue(''); }} className="rounded-full bg-zinc-100 hover:bg-zinc-200 px-6 py-2.5 text-sm font-bold cursor-pointer">Cancel</button>
                  <button
                    onClick={confirm}
                    disabled={!value.trim()}
                    className="rounded-full bg-zinc-200/80 hover:bg-zinc-300 px-6 py-2.5 text-sm font-bold text-zinc-800 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Update
                  </button>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
