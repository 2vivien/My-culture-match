import React, { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';

interface PostTagPickerProps {
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  max?: number;
  idPrefix?: string;
  className?: string;
}

function normalizeTag(value: string): string {
  const cleaned = value.trim().replace(/^#+/, '').replace(/\s+/g, '-').toLowerCase();
  return cleaned ? `#${cleaned}` : '';
}

/** Sélecteur de tags accessible et contrôlé (Entrée ou bouton Add). */
export const PostTagPicker: React.FC<PostTagPickerProps> = ({
  selectedTags,
  onToggleTag,
  max = 5,
  idPrefix,
  className,
}) => {
  const generatedId = useId();
  const inputId = `${idPrefix ?? 'post'}-tags-${generatedId}`;
  const helpId = `${inputId}-help`;
  const errorId = `${inputId}-error`;
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const atLimit = selectedTags.length >= max;

  const addTag = () => {
    const tag = normalizeTag(value);
    if (!tag) return;
    if (selectedTags.includes(tag)) {
      setValue('');
      setError('');
      return;
    }
    if (atLimit) {
      setError(`Maximum ${max} tags allowed.`);
      return;
    }
    onToggleTag(tag);
    setValue('');
    setError('');
  };

  return (
    <div className={cn('flex flex-col gap-2 select-none', className)}>
      <label
        htmlFor={inputId}
        className="text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500"
      >
        Tags (optional)
      </label>
      <div className="flex gap-2">
        <input
          id={inputId}
          type="text"
          value={value}
          maxLength={24}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError('');
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addTag();
            }
          }}
          placeholder="e.g. Fon, Kintsugi, Ceremony"
          aria-describedby={`${helpId}${error ? ` ${errorId}` : ''}`}
          aria-invalid={Boolean(error)}
          className="flex-1 min-w-0 px-4 py-2.5 text-xs font-semibold rounded-2xl border border-app-border dark:border-zinc-800 bg-transparent text-app-black dark:text-white focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors placeholder:text-app-gray/60"
        />
        <button
          type="button"
          onClick={addTag}
          disabled={!value.trim() || atLimit}
          className="px-4 py-2.5 rounded-2xl bg-[#e77259] hover:bg-[#cf6349] disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs cursor-pointer transition-all flex items-center justify-center gap-1 border-none shrink-0"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden />
          Add
        </button>
      </div>
      <p id={helpId} className="text-[10px] font-medium text-app-gray dark:text-zinc-500">
        Add up to {max} tags. Press Enter or click Add.
      </p>
      {error && (
        <p id={errorId} role="alert" className="text-[10px] font-bold text-red-500">
          {error}
        </p>
      )}

      {selectedTags.length > 0 && (
        <ul className="flex flex-wrap gap-2 mt-0.5" aria-label="Selected tags">
          {selectedTags.map((tag) => (
            <li
              key={tag}
              className="px-3 py-1 rounded-full bg-[#e77259]/10 text-[#e77259] text-xs font-bold flex items-center gap-1 border border-[#e77259]/10"
            >
              <span>{tag}</span>
              <button
                type="button"
                onClick={() => onToggleTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="hover:text-red-500 font-extrabold text-[10px] ml-1 cursor-pointer bg-transparent border-none p-0 flex items-center justify-center leading-none"
              >
                <X className="w-3 h-3" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
