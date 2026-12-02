import { useState, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { postService } from '@/src/services/postService';
import { uploadService } from '@/src/services/uploadService';
import { tribuService } from '@/src/services/tribuService';
import type { Flair } from '@/src/lib/tribeAccess';
import { mediaUrl } from '@/src/lib/media';
import type { TribeOption, PostSubmission, ComposerPostType } from '@/src/types/createPost';
import { useUIStore } from '@/src/stores/useUIStore';
import { useAppStore } from '@/src/stores/useAppStore';
import { useEffect } from 'react';

export function useCreatePost() {
  const { setActiveTab } = useUIStore();
  const { selectedTribeId } = useAppStore();
  const queryClient = useQueryClient();

  const { data: tribes = [] } = useQuery<TribeOption[]>({
    queryKey: ['tribe-options'],
    queryFn: postService.getTribes,
    staleTime: 1000 * 60 * 10,
  });

  const [selectedTribe, setSelectedTribe] = useState<TribeOption | null>(null);
  const lockedTribe = Boolean(selectedTribeId);
  useEffect(() => {
    if (selectedTribeId && tribes.length > 0 && !selectedTribe) {
      const match = tribes.find((t) => t.id === selectedTribeId);
      if (match) setSelectedTribe(match);
    }
  }, [selectedTribeId, tribes, selectedTribe]);
  const [tribuDropdownOpen, setTribuDropdownOpen] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<ComposerPostType>('Text');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);

  // Sondage (Community V2) : question, options dynamiques, clôture facultative.
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollClosesAt, setPollClosesAt] = useState('');

  const updatePollOption = (index: number, value: string) => {
    setPollOptions((prev) => prev.map((option, i) => (i === index ? value.slice(0, 100) : option)));
  };

  const addPollOption = () => {
    setPollOptions((prev) => (prev.length >= 6 ? prev : [...prev, '']));
  };

  const removePollOption = (index: number) => {
    setPollOptions((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));
  };

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const [formats, setFormats] = useState<Record<string, boolean>>({
    bold: false,
    italic: false,
    strikethrough: false,
    superscript: false,
    list: false,
    orderedList: false,
    quote: false,
    code: false,
  });

  const toggleFormat = (format: string) => {
    setFormats((prev) => ({ ...prev, [format]: !prev[format] }));
  };

  // Flairs de la tribu choisie ; un 403 (tribu privée non rejointe) donne simplement « aucun flair ».
  const { data: flairs = [], isLoading: flairsLoading } = useQuery<Flair[]>({
    queryKey: ['tribu-flairs', selectedTribe?.id],
    queryFn: () => tribuService.getFlairs(selectedTribe!.id).catch(() => []),
    enabled: !!selectedTribe,
    staleTime: 1000 * 60 * 5,
  });
  const [selectedFlairId, setSelectedFlairId] = useState<string | null>(null);

  const selectTribe = (tribe: TribeOption) => {
    setSelectedTribe(tribe);
    setSelectedFlairId(null);
    setTribuDropdownOpen(false);
  };

  const handleMediaChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setMediaFile(file);
      setMediaPreview(URL.createObjectURL(file));
    }
  };

  const clearMedia = () => {
    setMediaFile(null);
    setMediaPreview(null);
  };

  const handleSubmit = async () => {
    const titleTrimmed = title.trim();
    const bodyTrimmed = body.trim();
    const cleanPollOptions = pollOptions.map((option) => option.trim()).filter(Boolean);
    const isPoll = activeSubTab === 'poll';

    // Garde-fous identiques aux validations backend (zod) pour éviter un 400.
    if (activeSubTab === 'Text' && (!titleTrimmed || !bodyTrimmed)) return;
    if (activeSubTab === 'Images' && !mediaPreview) return;
    if (activeSubTab === 'Link' && !linkUrl.trim()) return;
    if (activeSubTab === 'announcement' && titleTrimmed.length < 3) return;
    if (activeSubTab === 'resource' && !linkUrl.trim() && !bodyTrimmed) return;
    if (activeSubTab === 'question' && !bodyTrimmed) return;
    if (activeSubTab === 'discussion' && !bodyTrimmed) return;
    if (activeSubTab === 'story' && !bodyTrimmed) return;
    if (activeSubTab === 'recommendation' && !bodyTrimmed) return;
    if (isPoll && (pollQuestion.trim().length < 3 || cleanPollOptions.length < 2)) return;

    setIsSubmitting(true);

    let resolvedMediaUrl = mediaPreview ?? undefined;
    if (activeSubTab === 'Images' && mediaFile) {
      const uploaded = await uploadService.uploadFile(mediaFile, 'post');
      if (uploaded?.objectKey) {
        resolvedMediaUrl = mediaUrl(uploaded.objectKey);
      }
    }

    // Le backend exige un titre de 3 caractères minimum s'il est fourni.
    const fallbackTitle = isPoll
      ? pollQuestion.trim().slice(0, 200)
      : activeSubTab === 'Link'
        ? 'Partage de lien'
        : bodyTrimmed.slice(0, 60) || 'Ma tradition';
    const resolvedTitle = titleTrimmed.length >= 3 ? titleTrimmed : fallbackTitle;

    const pollCloseIso = (() => {
      if (!isPoll || !pollClosesAt) return undefined;
      const date = new Date(pollClosesAt);
      return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
    })();

    const submission: PostSubmission = {
      title: resolvedTitle,
      body:
        activeSubTab === 'Text' ||
        activeSubTab === 'discussion' ||
        activeSubTab === 'question' ||
        activeSubTab === 'story' ||
        activeSubTab === 'recommendation' ||
        activeSubTab === 'announcement' ||
        activeSubTab === 'resource'
          ? bodyTrimmed || undefined
          : undefined,
      mediaUrl: activeSubTab === 'Images' ? resolvedMediaUrl : undefined,
      linkUrl:
        activeSubTab === 'Link' || activeSubTab === 'resource' || activeSubTab === 'recommendation'
          ? linkUrl.trim() || undefined
          : undefined,
      tribeId: selectedTribe?.id,
      // Le flair n'a de sens que dans une tribu, et doit appartenir à cette tribu.
      flairId: selectedTribe && flairs.some((f) => f.id === selectedFlairId) ? (selectedFlairId ?? undefined) : undefined,
      type: activeSubTab,
      tags: selectedTags.length > 0 ? selectedTags : undefined,
      pollQuestion: isPoll ? pollQuestion.trim() : undefined,
      pollOptions: isPoll ? cleanPollOptions.slice(0, 6) : undefined,
      pollClosesAt: isPoll ? pollCloseIso : undefined,
    };

    try {
      await postService.submitPost(submission);
      // Le feed et les posts de tribu doivent montrer la nouvelle publication.
      await queryClient.invalidateQueries({ queryKey: ['feed'] });
      await queryClient.invalidateQueries({ queryKey: ['tribu-posts'] });
      setActiveTab('Home');
    } catch (err) {
      console.error('Error submitting tradition:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    lockedTribe,
    tribes,
    selectedTribe,
    tribuDropdownOpen,
    setTribuDropdownOpen,
    activeSubTab,
    setActiveSubTab,
    title,
    setTitle,
    body,
    setBody,
    linkUrl,
    setLinkUrl,
    mediaPreview,
    handleMediaChange,
    clearMedia,
    formats,
    toggleFormat,
    isSubmitting,
    selectTribe,
    handleSubmit,
    selectedTags,
    toggleTag,
    flairs,
    flairsLoading,
    selectedFlairId,
    setSelectedFlairId,
    pollQuestion,
    setPollQuestion,
    pollOptions,
    updatePollOption,
    addPollOption,
    removePollOption,
    pollClosesAt,
    setPollClosesAt,
  };
}
