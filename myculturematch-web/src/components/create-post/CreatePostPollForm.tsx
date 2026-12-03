import React, { useId, useState } from 'react';
import { AlertCircle, BarChart3, CalendarClock, Plus, Send, Trash2 } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { PostTagPicker } from './PostTagPicker';

interface CreatePostPollFormProps {
  pollQuestion: string;
  setPollQuestion: (question: string) => void;
  pollOptions: string[];
  updatePollOption: (index: number, value: string) => void;
  addPollOption: () => void;
  removePollOption: (index: number) => void;
  pollClosesAt: string;
  setPollClosesAt: (value: string) => void;
  selectedTags: string[];
  onToggleTag: (tag: string) => void;
  isSubmitting: boolean;
  onSubmit: () => void;
}

const MAX_OPTIONS = 6;
const MIN_OPTIONS = 2;

function toLocalInputValue(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Composeur de sondage : question, 2 à 6 options et date de clôture facultative. */
export const CreatePostPollForm: React.FC<CreatePostPollFormProps> = ({
  pollQuestion,
  setPollQuestion,
  pollOptions,
  updatePollOption,
  addPollOption,
  removePollOption,
  pollClosesAt,
  setPollClosesAt,
  selectedTags,
  onToggleTag,
  isSubmitting,
  onSubmit,
}) => {
  const uid = useId();
  const questionId = `poll-question-${uid}`;
  const questionHelpId = `${questionId}-help`;
  const closeId = `poll-close-${uid}`;
  const closeHelpId = `${closeId}-help`;
  const optionsLegendId = `poll-options-legend-${uid}`;
  const [minCloseDate] = useState(() => toLocalInputValue(new Date()));

  const trimmedQuestion = pollQuestion.trim();
  const questionTooShort = trimmedQuestion.length > 0 && trimmedQuestion.length < 3;
  const filledOptions = pollOptions.filter((option) => option.trim().length > 0);
  const enoughOptions = filledOptions.length >= MIN_OPTIONS;
  const closesAtInvalid = Boolean(pollClosesAt) && new Date(pollClosesAt).getTime() <= Date.now();
  const canSubmit =
    trimmedQuestion.length >= 3 &&
    enoughOptions &&
    !closesAtInvalid &&
    !isSubmitting;
  const sameOptions = new Set(filledOptions.map((option) => option.trim().toLowerCase())).size !== filledOptions.length;

  return (
    <div className="flex flex-col gap-4 animate-fade-in">
      <div className="rounded-2xl border border-indigo-500/25 bg-indigo-50/60 dark:bg-indigo-950/20 px-4 py-3 flex items-start gap-2.5">
        <BarChart3 className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0 mt-0.5" aria-hidden />
        <p className="text-[11px] font-bold text-indigo-800 dark:text-indigo-200">
          Ask one clear question, then add between 2 and 6 options. Optionally set a closing date.
        </p>
      </div>

      {/* Question */}
      <div>
        <label htmlFor={questionId} className="mb-1.5 block text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
          Poll question <span className="text-[#e77259]" aria-hidden>*</span>
        </label>
        <input
          id={questionId}
          type="text"
          value={pollQuestion}
          onChange={(event) => setPollQuestion(event.target.value.slice(0, 1000))}
          placeholder="Which cultural tradition should we explore next?"
          aria-required
          aria-invalid={questionTooShort}
          aria-describedby={`${questionHelpId}${questionTooShort ? ` ${questionId}-error` : ''}`}
          className={cn(
            'w-full px-4 py-3 rounded-2xl border bg-transparent text-app-black dark:text-white font-semibold text-base focus:outline-none transition-colors',
            questionTooShort
              ? 'border-red-400 focus:border-red-500'
              : 'border-app-border dark:border-zinc-800 focus:border-zinc-400 dark:focus:border-zinc-600',
          )}
        />
        <div className="mt-1 flex items-center justify-between gap-3">
          <span id={questionHelpId} className="text-[10px] font-medium text-app-gray dark:text-zinc-500">
            Between 3 and 1000 characters.
          </span>
          <span className="text-[10px] font-bold text-app-gray dark:text-zinc-500">{pollQuestion.length}/1000</span>
        </div>
        {questionTooShort && (
          <p id={`${questionId}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
            <AlertCircle className="w-3 h-3" aria-hidden />
            The question must contain at least 3 characters.
          </p>
        )}
      </div>

      {/* Options */}
      <fieldset className="rounded-2xl border border-app-border dark:border-zinc-800 p-4">
        <legend id={optionsLegendId} className="px-1 text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
          Options (2 to 6) <span className="text-[#e77259]" aria-hidden>*</span>
        </legend>
        <div className="mt-2 flex flex-col gap-2.5">
          {pollOptions.map((option, index) => {
            const inputId = `poll-option-${uid}-${index}`;
            return (
              <div key={index} className="flex items-center gap-2.5">
                <span
                  aria-hidden
                  className="w-7 h-7 shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800 text-app-gray dark:text-zinc-300 text-xs font-black flex items-center justify-center"
                >
                  {index + 1}
                </span>
                <input
                  id={inputId}
                  type="text"
                  value={option}
                  maxLength={100}
                  onChange={(event) => updatePollOption(index, event.target.value.slice(0, 100))}
                  placeholder={`Option ${index + 1}`}
                  aria-label={`Poll option ${index + 1}`}
                  aria-describedby={optionsLegendId}
                  className="flex-1 min-w-0 px-4 py-2.5 rounded-xl border border-app-border dark:border-zinc-800 bg-transparent text-app-black dark:text-white font-semibold text-sm focus:outline-none focus:border-zinc-400 dark:focus:border-zinc-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => removePollOption(index)}
                  disabled={pollOptions.length <= MIN_OPTIONS}
                  aria-label={`Remove option ${index + 1}`}
                  title={pollOptions.length <= MIN_OPTIONS ? 'A poll needs at least 2 options' : 'Remove option'}
                  className="p-2 rounded-xl text-app-gray hover:text-red-500 hover:bg-red-500/10 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer bg-transparent border-none transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden />
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={addPollOption}
            disabled={pollOptions.length >= MAX_OPTIONS}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 text-xs font-black hover:bg-indigo-500/10 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer bg-transparent transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden />
            Add option
          </button>
          <span className="text-[10px] font-bold text-app-gray dark:text-zinc-500">
            {pollOptions.length}/{MAX_OPTIONS} options
          </span>
        </div>
        {!enoughOptions && (
          <p className="mt-2 text-[10px] font-bold text-app-gray dark:text-zinc-500" aria-live="polite">
            Fill at least 2 options to publish.
          </p>
        )}
        {sameOptions && enoughOptions && (
          <p className="mt-2 text-[10px] font-bold text-amber-600 dark:text-amber-400" aria-live="polite">
            Options look duplicated — you can still publish, but distinct choices are clearer.
          </p>
        )}
      </fieldset>

      {/* Close date */}
      <div>
        <label htmlFor={closeId} className="mb-1.5 flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-app-gray dark:text-zinc-500">
          <CalendarClock className="w-3.5 h-3.5" aria-hidden />
          Close date (optional)
        </label>
        <input
          id={closeId}
          type="datetime-local"
          value={pollClosesAt}
          min={minCloseDate}
          onChange={(event) => setPollClosesAt(event.target.value)}
          aria-invalid={closesAtInvalid}
          aria-describedby={`${closeHelpId}${closesAtInvalid ? ` ${closeId}-error` : ''}`}
          className={cn(
            'w-full sm:w-auto px-4 py-2.5 rounded-xl border bg-transparent text-app-black dark:text-zinc-200 font-semibold text-sm focus:outline-none transition-colors',
            closesAtInvalid
              ? 'border-red-400 focus:border-red-500'
              : 'border-app-border dark:border-zinc-800 focus:border-zinc-400 dark:focus:border-zinc-600',
          )}
        />
        <p id={closeHelpId} className="mt-1 text-[10px] font-medium text-app-gray dark:text-zinc-500">
          Leave empty to keep the poll open. Dates in the past cannot be published.
        </p>
        {closesAtInvalid && (
          <p id={`${closeId}-error`} role="alert" className="mt-1 flex items-center gap-1 text-[10px] font-bold text-red-500">
            <AlertCircle className="w-3 h-3" aria-hidden />
            Choose a future closing date.
          </p>
        )}
      </div>

      <PostTagPicker selectedTags={selectedTags} onToggleTag={onToggleTag} idPrefix="poll-post" />

      <div className="flex justify-end items-center mt-2">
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
          {isSubmitting ? 'Publishing…' : 'Publish Poll'}
        </button>
      </div>
    </div>
  );
};
