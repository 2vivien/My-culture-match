import React from 'react';
import { AlertCircle } from 'lucide-react';

interface CreatePostLinkFormProps {
  linkUrl: string;
  setLinkUrl: (url: string) => void;
  isSubmitting: boolean;
  onSubmit: () => void;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export const CreatePostLinkForm: React.FC<CreatePostLinkFormProps> = ({
  linkUrl,
  setLinkUrl,
  isSubmitting,
  onSubmit,
}) => {
  const trimmed = linkUrl.trim();
  const invalid = trimmed.length > 0 && !isValidHttpUrl(trimmed);
  const canSubmit = trimmed.length > 0 && !invalid && !isSubmitting;

  return (
    <div className="animate-fade-in">
      <label
        htmlFor="post-link-url"
        className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500"
      >
        Link URL <span className="text-[#e77259]" aria-hidden>*</span>
      </label>
      <textarea
        id="post-link-url"
        value={linkUrl}
        onChange={(e) => setLinkUrl(e.target.value)}
        placeholder="https://example.com"
        aria-required
        aria-invalid={invalid}
        aria-describedby={`post-link-help${invalid ? ' post-link-error' : ''}`}
        className={`w-full min-h-[100px] p-4 rounded-2xl border bg-transparent text-app-black dark:text-white font-semibold text-sm focus:outline-none transition-colors resize-y ${
          invalid
            ? 'border-red-400 focus:border-red-500'
            : 'border-app-border dark:border-zinc-800 focus:border-zinc-400 dark:focus:border-zinc-600'
        }`}
      />
      <p id="post-link-help" className="mt-1 text-[10px] font-medium text-app-gray dark:text-zinc-500">
        Public http(s) link only.
      </p>
      {invalid && (
        <p id="post-link-error" role="alert" className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
          <AlertCircle className="w-3 h-3" aria-hidden />
          Enter a valid URL starting with http:// or https://.
        </p>
      )}
      <div className="flex justify-end items-center mt-4">
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className={`px-8 py-2 rounded-full font-black text-sm tracking-wider transition-all cursor-pointer ${
            canSubmit
              ? 'bg-[#e77259] hover:bg-[#cf6349] text-white'
              : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-600 cursor-not-allowed'
          }`}
        >
          {isSubmitting ? 'Publishing...' : 'Publish Post'}
        </button>
      </div>
    </div>
  );
};
