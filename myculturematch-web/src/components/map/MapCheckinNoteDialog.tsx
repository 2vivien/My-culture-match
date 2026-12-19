import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { CHECKIN_NOTE_MAX } from '@/src/services/locationCheckinsService';

interface MapCheckinNoteDialogProps {
  value: string;
  onChange: (value: string) => void;
  onClose: () => void;
}

/** Popup centré d'édition de la note de présence : 100 caractères maximum, note valable 24 heures. */
export const MapCheckinNoteDialog: React.FC<MapCheckinNoteDialogProps> = ({ value, onChange, onClose }) => (
  <Dialog onClose={onClose} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-[62] flex items-center justify-center bg-black/50 p-4" label="Ma note">
    <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} className="w-full max-w-sm rounded-[16px] bg-white p-5 shadow-2xl dark:bg-zinc-950">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-black">Ma note</h3>
          <p className="mt-1 text-xs text-zinc-500">Ta note dure 24 heures, même si ta position dure plus longtemps.</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-zinc-100 dark:bg-zinc-900"><X className="h-4 w-4" /></button>
      </div>
      <label htmlFor="checkin-note-dialog" className="mt-4 block text-xs font-black">Ton mot (facultatif)</label>
      <textarea id="checkin-note-dialog" maxLength={CHECKIN_NOTE_MAX} rows={3} value={value} onChange={(e) => onChange(e.target.value)} placeholder="Un mot pour ta présence…" className="mt-2 w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none dark:border-zinc-800 dark:bg-zinc-900" />
      <div className="mt-1 text-right text-[11px] text-zinc-400">{value.length}/{CHECKIN_NOTE_MAX}</div>
      <button type="button" onClick={onClose} className="mt-3 w-full rounded-2xl bg-zinc-950 py-3 text-sm font-black text-white dark:bg-white dark:text-black">Terminé</button>
    </motion.div>
  </Dialog>
);
