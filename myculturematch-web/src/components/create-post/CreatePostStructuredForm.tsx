import React, { useId } from 'react';
import { AlertCircle, Link2, Send } from 'lucide-react';
import type { StructuredPostType } from '@/src/types/createPost';
import { getStructuredPostMeta } from '@/src/lib/postTypeMeta';
import { cn } from '@/src/lib/utils';
import { PostTagPicker } from './PostTagPicker';

interface CreatePostStructuredFormProps {
  type: StructuredPostType;
  title: string;
  setTitle: (title: string) => void;
  body: string;
  setBody: (body: string) => void;
  linkUrl: string;
  setLinkUrl: (url: string) => void;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  isSubmitting: boolean;
  onSubmit: () => void;
}

const TITLE_LABEL: Record<StructuredPostType, string> = {
  discussion: 'Discussion title',
  question: 'Question title',
  story: 'Story title',
  recommendation: 'Recommendation title',
  resource: 'Resource title',
  announcement: 'Announcement title',
};

const TITLE_PLACEHOLDER: Record<StructuredPostType, string> = {
  discussion: 'What should the community talk about?',
  question: 'Ask a clear, specific question',
  story: 'Give your story a title',
  recommendation: 'What are you recommending?',
  resource: 'Name this resource',
  announcement: 'Title of the announcement',
};

const BODY_LABEL: Record<StructuredPostType, string> = {
  discussion: 'Context',
  question: 'Details',
  story: 'Your story',
  recommendation: 'Why it matters',
  resource: 'Description',
  announcement: 'Message',
};

const BODY_PLACEHOLDER: Record<StructuredPostType, string> = {
  discussion: 'Add context so everyone can join the conversation…',
  question: 'Share details that will help people answer…',
  story: 'Tell the story in your own words…',
  recommendation: 'Explain what makes it worth discovering…',
  resource: 'What will people find here?',
  announcement: 'Share the details of your announcement…',
};

function isValidHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Formulaire des types structurés : seuls les champs utiles au type choisi
 * sont affichés. Les règles reproduisent les validations backend.
 */
export const CreatePostStructuredForm: React.FC<CreatePostStructuredFormProps> = ({
  type,
  title,
  setTitle,
  body,
  setBody,
  linkUrl,
  setLinkUrl,
  selectedTags,
  onToggleTag,
  isSubmitting,
  onSubmit,
}) => {
  const uid = useId();
  const titleId = `${type}-title-${uid}`;
  const bodyId = `${type}-body-${uid}`;
  const linkId = `${type}-link-${uid}`;
  const titleHelpId = `${titleId}-help`;
  const bodyHelpId = `${bodyId}-help`;
  const linkHelpId = `${linkId}-help`;

  const meta = getStructuredPostMeta(type);
  const showLink = type === 'resource' || type === 'recommendation';
  const titleRequired = type === 'announcement';
  const bodyRequired = type !== 'announcement' && type !== 'resource';
  const trimmedTitle = title.trim();
  const titleTooShort = trimmedTitle.length > 0 && trimmedTitle.length < 3;
  const linkProvided = linkUrl.trim().length > 0;
  const linkInvalid = showLink && linkProvided && !isValidHttpUrl(linkUrl.trim());
  const hasBody = body.trim().length > 0;

  const requirementsMet = (() => {
    if (titleTooShort || linkInvalid) return false;
    if (titleRequired && trimmedTitle.length < 3) return false;
    if (type === 'resource') return (linkProvided && !linkInvalid) || hasBody;
    if (bodyRequired) return hasBody;
    return true;
  })();

  const canSubmit = requirementsMet && !isSubmitting;

  const requirementHint = (() => {
    if (titleTooShort) return 'The title must contain at least 3 characters.';
    if (linkInvalid) return 'Enter a valid public URL starting with http:// or https://.';
    if (titleRequired && trimmedTitle.length === 0) return 'A title is required for an announcement.';
    if (type === 'resource') return 'Add a valid link or a description.';
    if (bodyRequired) return `Add ${BODY_LABEL[type].toLowerCase()} before publishing.`;
    return '';
  })();

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      <div className={cn('rounded-2xl border border-app-border dark:border-zinc-800 px-4 py-3', meta?.surfaceClass)}>
        <p className="text-[11px] font-bold text-app-black dark:text-zinc-200">
          {meta?.hint}
        </p>
      </div>

      {/* Title */}
      <div className="relative">
        <label htmlFor={titleId} className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
          {TITLE_LABEL[type]}
          {titleRequired ? (
            <span className="ml-1 text-[#e77259]" aria-hidden>*</span>
          ) : (
            <span className="ml-1 font-bold normal-case tracking-normal text-app-gray/70">(optional)</span>
          )}
        </label>
        <input
          id={titleId}
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value.slice(0, 1000))}
          placeholder={TITLE_PLACEHOLDER[type]}
          aria-required={titleRequired}
          aria-invalid={titleTooShort}
          aria-describedby={`${titleHelpId}${titleTooShort ? ` ${titleId}-error` : ''}`}
          className={cn(
            'w-full px-4 py-3 rounded-2xl border bg-transparent text-app-black dark:text-white font-semibold text-base focus:outline-none transition-colors',
            titleTooShort
              ? 'border-red-400 focus:border-red-500'
              : 'border-app-border dark:border-zinc-800 focus:border-zinc-400 dark:focus:border-zinc-600',
          )}
        />
        <div className="mt-1 flex items-center justify-between gap-3">
          <span id={titleHelpId} className="text-[10px] font-medium text-app-gray dark:text-zinc-500">
            {titleRequired ? 'Between 3 and 1000 characters.' : 'Leave empty or use at least 3 characters.'}
          </span>
          <span className="text-[10px] font-bold text-app-gray dark:text-zinc-500">{title.length}/1000</span>
        </div>
        {titleTooShort && (
          <p id={`${titleId}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
            <AlertCircle className="w-3 h-3" aria-hidden />
            At least 3 characters required.
          </p>
        )}
      </div>

      {/* Body */}
      <div>
        <label htmlFor={bodyId} className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
          {BODY_LABEL[type]}
          {bodyRequired && <span className="ml-1 text-[#e77259]" aria-hidden>*</span>}
          {!bodyRequired && <span className="ml-1 font-bold normal-case tracking-normal text-app-gray/70">(optional)</span>}
        </label>
        <textarea
          id={bodyId}
          value={body}
          onChange={(event) => setBody(event.target.value.slice(0, 5000))}
          placeholder={BODY_PLACEHOLDER[type]}
          aria-required={bodyRequired}
          aria-describedby={bodyHelpId}
          className="w-full min-h-[180px] p-4 rounded-2xl border border-app-border dark:border-zinc-800 bg-transparent text-app-black dark:text-zinc-200 text-sm font-semibold resize-y focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors whitespace-pre-wrap"
        />
        <div className="mt-1 flex items-center justify-between gap-3">
          <span id={bodyHelpId} className="text-[10px] font-medium text-app-gray dark:text-zinc-500">
            {bodyRequired ? 'Required.' : 'Add context if it helps readers.'} Max 5000 characters.
          </span>
          <span className="text-[10px] font-bold text-app-gray dark:text-zinc-500">{body.length}/5000</span>
        </div>
      </div>

      {/* Link (ressource / recommandation) */}
      {showLink && (
        <div>
          <label htmlFor={linkId} className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
            <Link2 className="w-3.5 h-3.5" aria-hidden />
            Link {type === 'resource' ? '(recommended)' : '(optional)'}
          </label>
          <input
            id={linkId}
            type="url"
            inputMode="url"
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder="https://example.com"
            aria-invalid={linkInvalid}
            aria-describedby={`${linkHelpId}${linkInvalid ? ` ${linkId}-error` : ''}`}
            className={cn(
              'w-full px-4 py-3 rounded-2xl border bg-transparent text-app-black dark:text-white font-semibold text-sm focus:outline-none transition-colors',
              linkInvalid
                ? 'border-red-400 focus:border-red-500'
                : 'border-app-border dark:border-zinc-800 focus:border-zinc-400 dark:focus:border-zinc-600',
            )}
          />
          <p id={linkHelpId} className="mt-1 text-[10px] font-medium text-app-gray dark:text-zinc-500">
            {type === 'resource'
              ? 'A resource needs a valid public link or a description.'
              : 'Add a link if it helps people discover your recommendation.'}
          </p>
          {linkInvalid && (
            <p id={`${linkId}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
              <AlertCircle className="w-3 h-3" aria-hidden />
              Enter a valid http(s) URL.
            </p>
          )}
        </div>
      )}

      <PostTagPicker
        selectedTags={selectedTags}
        onToggleTag={onToggleTag}
        idPrefix={`${type}-post`}
      />

      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 mt-2">
        <p className="text-[10px] font-bold text-app-gray dark:text-zinc-500" aria-live="polite">
          {requirementHint}
        </p>
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canSubmit}
          className={cn(
            'px-8 py-2.5 rounded-full font-black text-sm tracking-wider transition-all cursor-pointer flex items-center justify-center gap-2 border-none',
            canSubmit
              ? 'bg-[#e77259] hover:bg-[#cf6349] text-white'
              : 'bg-zinc-200 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-600 cursor-not-allowed',
          )}
        >
          <Send className="w-4 h-4" aria-hidden />
          {isSubmitting ? 'Publishing…' : `Publish ${meta?.label ?? 'Post'}`}
        </button>
      </div>
    </div>
  );
};
