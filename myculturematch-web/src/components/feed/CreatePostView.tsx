import React from 'react';
import { motion } from 'framer-motion';
import { useCreatePost } from '@/src/hooks/useCreatePost';
import { isStructuredPostType } from '@/src/types/createPost';
import { CreatePostHeader } from '../create-post/CreatePostHeader';
import { TribuSelector } from '../create-post/TribuSelector';
import { FlairSelector } from '../create-post/FlairSelector';
import { CreatePostTabs } from '../create-post/CreatePostTabs';
import { CreatePostTextForm } from '../create-post/CreatePostTextForm';
import { CreatePostMediaForm } from '../create-post/CreatePostMediaForm';
import { CreatePostLinkForm } from '../create-post/CreatePostLinkForm';
import { CreatePostStructuredForm } from '../create-post/CreatePostStructuredForm';
import { CreatePostPollForm } from '../create-post/CreatePostPollForm';

export const CreatePostView: React.FC = () => {
  const {
    tribes,
    selectedTribe,
    lockedTribe,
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
  } = useCreatePost();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      className="flex-1 max-w-3xl w-full h-full mx-auto pb-12 pt-4 overflow-y-auto hide-scrollbar pr-2"
    >
      <CreatePostHeader />

      <div className="bg-white dark:bg-zinc-950 rounded-[20px] p-6 border border-app-border dark:border-zinc-800 shadow-sm">
        <TribuSelector
          tribes={tribes}
          selectedTribe={selectedTribe}
          isOpen={tribuDropdownOpen}
          setIsOpen={setTribuDropdownOpen}
          onSelect={selectTribe}
          locked={lockedTribe}
        />

        {selectedTribe && (
          <FlairSelector
            flairs={flairs}
            loading={flairsLoading}
            selectedFlairId={selectedFlairId}
            onSelect={setSelectedFlairId}
          />
        )}

        <CreatePostTabs
          activeTab={activeSubTab} 
          setActiveTab={setActiveSubTab} 
        />

        {activeSubTab === 'Text' && (
          <CreatePostTextForm
            title={title}
            setTitle={setTitle}
            body={body}
            setBody={setBody}
            formats={formats}
            toggleFormat={toggleFormat}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
          />
        )}

        {activeSubTab === 'Images' && (
          <CreatePostMediaForm
            mediaPreview={mediaPreview}
            onMediaChange={handleMediaChange}
            onClearMedia={clearMedia}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        )}

        {activeSubTab === 'Link' && (
          <CreatePostLinkForm
            linkUrl={linkUrl}
            setLinkUrl={setLinkUrl}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        )}

        {isStructuredPostType(activeSubTab) && (
          <CreatePostStructuredForm
            type={activeSubTab}
            title={title}
            setTitle={setTitle}
            body={body}
            setBody={setBody}
            linkUrl={linkUrl}
            setLinkUrl={setLinkUrl}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        )}

        {activeSubTab === 'poll' && (
          <CreatePostPollForm
            pollQuestion={pollQuestion}
            setPollQuestion={setPollQuestion}
            pollOptions={pollOptions}
            updatePollOption={updatePollOption}
            addPollOption={addPollOption}
            removePollOption={removePollOption}
            pollClosesAt={pollClosesAt}
            setPollClosesAt={setPollClosesAt}
            selectedTags={selectedTags}
            onToggleTag={toggleTag}
            isSubmitting={isSubmitting}
            onSubmit={handleSubmit}
          />
        )}
      </div>
    </motion.div>
  );
};
