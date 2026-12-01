import React, { useId, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { X, Save, Plus, Trash2 } from 'lucide-react';
import { Dialog } from '@/src/components/ui/Dialog';
import { postService, type UpdatePostPayload } from '@/src/services/postService';
import { slugifyTag } from '@/src/lib/slug';

/** Champs nécessaires à l'édition — satisfait à la fois `Post` (feed global) et `PostItem` (feed de tribu). */
export interface EditablePost {
  id: string;
  type?: string;
  title?: string;
  text?: string;
  linkUrl?: string;
  tags?: string[];
  pollQuestion?: string;
  pollOptions?: string[];
  pollClosesAt?: string;
}

interface EditPostModalProps {
  post: EditablePost;
  onClose: () => void;
}

/** Convertit un ISO backend en valeur `datetime-local` (heure locale). */
function toLocalInput(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (v: number) => String(v).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Édition d'un post par son auteur (PATCH /api/posts/:id).
 * Sondage : question / options / clôture. Le backend refuse de réduire les options
 * une fois des votes enregistrés (400 POLL_OPTION_LOCKED).
 */
export const EditPostModal: React.FC<EditPostModalProps> = ({ post, onClose }) => {
  const qc = useQueryClient();
  const uid = useId();
  const isPoll = post.type === 'poll';
  const showBody = !isPoll;
  const showLink = post.type === 'Link' || post.type === 'resource' || post.type === 'recommendation';
  const showTitle = !isPoll;

  const [title, setTitle] = useState(post.title ?? '');
  const [body, setBody] = useState(post.text ?? '');
  const [linkUrl, setLinkUrl] = useState(post.linkUrl ?? '');
  const [tagInput, setTagInput] = useState((post.tags ?? []).join(', '));
  const [pollQuestion, setPollQuestion] = useState(post.pollQuestion ?? '');
  const [pollOptions, setPollOptions] = useState<string[]>(
    post.pollOptions && post.pollOptions.length >= 2 ? post.pollOptions : ['', ''],
  );
  const [closesAt, setClosesAt] = useState(toLocalInput(post.pollClosesAt));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateOption = (index: number, value: string) =>
    setPollOptions((prev) => prev.map((o, i) => (i === index ? value : o)));
  const addOption = () => setPollOptions((prev) => (prev.length >= 6 ? prev : [...prev, '']));
  const removeOption = (index: number) =>
    setPollOptions((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    const payload: UpdatePostPayload = {
      tags: tagInput
        .split(',')
        .map((t) => slugifyTag(t))
        .filter(Boolean)
        .slice(0, 5),
    };

    if (showTitle && title.trim().length >= 3) payload.title = title.trim();
    if (showBody) payload.body = body.trim().slice(0, 5000);
    if (showLink && linkUrl.trim()) payload.linkUrl = linkUrl.trim();

    if (isPoll) {
      if (pollQuestion.trim().length >= 3) payload.pollQuestion = pollQuestion.trim();
      const options = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (options.length >= 2) payload.pollOptions = options;
      payload.pollClosesAt = closesAt ? new Date(closesAt).toISOString() : null;
    }

    setSaving(true);
    try {
      await postService.updatePost(post.id, payload);
      await qc.invalidateQueries();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Édition impossible');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      onClose={onClose}
      label="Modifier la publication"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
    >
      <form
        onSubmit={submit}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl dark:bg-zinc-950 sm:rounded-3xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-black text-app-black dark:text-zinc-100">Modifier la publication</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="grid h-8 w-8 place-items-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-900 dark:text-zinc-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {showTitle && (
          <label className="mb-3 block">
            <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Titre</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value.slice(0, 200))}
              placeholder="Titre"
              className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
            />
          </label>
        )}

        {showBody && (
          <label className="mb-3 block">
            <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Contenu</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, 5000))}
              rows={4}
              placeholder="Contenu"
              className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
            />
          </label>
        )}

        {showLink && (
          <label className="mb-3 block">
            <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Lien</span>
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
            />
          </label>
        )}

        {isPoll && (
          <>
            <label className="mb-3 block">
              <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Question du sondage</span>
              <input
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value.slice(0, 300))}
                placeholder="Question"
                className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
              />
            </label>

            <fieldset className="mb-3 rounded-xl border border-app-border p-3 dark:border-zinc-800">
              <legend className="px-1 text-[10px] font-black uppercase tracking-wider text-app-gray">Options (2 à 6)</legend>
              <div className="mt-2 flex flex-col gap-2">
                {pollOptions.map((option, index) => (
                  <div key={`${uid}-opt-${index}`} className="flex items-center gap-2">
                    <input
                      value={option}
                      onChange={(e) => updateOption(index, e.target.value.slice(0, 100))}
                      placeholder={`Option ${index + 1}`}
                      aria-label={`Option ${index + 1}`}
                      className="min-w-0 flex-1 rounded-xl border border-app-border bg-transparent px-3 py-2 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
                    />
                    <button
                      type="button"
                      onClick={() => removeOption(index)}
                      disabled={pollOptions.length <= 2}
                      aria-label={`Retirer l'option ${index + 1}`}
                      className="rounded-xl p-2 text-app-gray hover:text-red-500 disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={addOption}
                disabled={pollOptions.length >= 6}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 px-3 py-1.5 text-xs font-black text-indigo-700 disabled:opacity-40 dark:text-indigo-300"
              >
                <Plus className="h-3.5 w-3.5" /> Ajouter une option
              </button>
            </fieldset>

            <label className="mb-3 block">
              <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Date de clôture (optionnelle)</span>
              <input
                type="datetime-local"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800 sm:w-auto"
              />
            </label>
          </>
        )}

        <label className="mb-4 block">
          <span className="mb-1 block text-[10px] font-black uppercase tracking-wider text-app-gray">Tags (séparés par des virgules)</span>
          <input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            placeholder="ex. fon, kintsugi"
            className="w-full rounded-xl border border-app-border bg-transparent px-4 py-2.5 text-sm font-semibold outline-none focus:border-zinc-400 dark:border-zinc-800"
          />
        </label>

        {error && (
          <p role="alert" className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-red-600 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-xs font-black text-app-gray hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            Annuler
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#e77259] px-5 py-2 text-xs font-black text-white disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" /> {saving ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>
      </form>
    </Dialog>
  );
};
