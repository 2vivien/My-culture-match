import React, { useRef, useState } from 'react';
import { Camera } from 'lucide-react';
import { CommunitiesIcon } from '@/src/components/ui/CommunitiesIcon';
import { uploadService } from '@/src/services/uploadService';
import { mediaUrl, fallbackAvatar } from '@/src/lib/media';
import type { TribeType } from '@/src/types/createTribe';

interface CreateTribeDetailsStepProps {
  tribeName: string;
  setTribeName: (name: string) => void;
  tribeDescription: string;
  setTribeDescription: (desc: string) => void;
  tribeType: TribeType;
  tribeAvatar: string;
  setTribeAvatar: (v: string) => void;
}

export const CreateTribeDetailsStep: React.FC<CreateTribeDetailsStepProps> = ({
  tribeName,
  setTribeName,
  tribeDescription,
  setTribeDescription,
  tribeType,
  tribeAvatar,
  setTribeAvatar,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const preview = tribeAvatar || fallbackAvatar(tribeName.trim()) || '';

  const upload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const result = await uploadService.uploadFile(file, 'avatar');
      if (result?.objectKey) setTribeAvatar(mediaUrl(result.objectKey));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload impossible.');
    } finally { setUploading(false); }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
      <div className="flex flex-col gap-4">
        {/* Name input */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-bold text-app-gray dark:text-zinc-400 uppercase tracking-widest">
            Community name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            placeholder="v/communityname"
            value={tribeName}
            maxLength={300}
            onChange={(e) => {
              const val = e.target.value;
              if (!val.startsWith(' ')) {
                setTribeName(val);
              }
            }}
            className="w-full bg-[#FCFCFC] dark:bg-zinc-900 text-sm text-app-black dark:text-white border border-app-border dark:border-zinc-800 rounded-2xl py-3 px-4 outline-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-300 transition-all placeholder:text-app-gray/50"
          />
          <span className="text-[9px] text-app-gray dark:text-zinc-500 text-right font-black tracking-wider">
            {tribeName.length}/300
          </span>
        </div>

        {/* Description input */}
        <div className="flex flex-col gap-2">
          <label className="text-[10px] font-bold text-app-gray dark:text-zinc-400 uppercase tracking-widest">
            Description <span className="text-rose-500">*</span>
          </label>
          <textarea
            placeholder="Tell members what your community is all about..."
            value={tribeDescription}
            maxLength={1000}
            onChange={(e) => setTribeDescription(e.target.value)}
            rows={4}
            className="w-full bg-[#FCFCFC] dark:bg-zinc-900 text-sm text-app-black dark:text-white border border-app-border dark:border-zinc-800 rounded-2xl py-3 px-4 outline-none resize-none focus:border-zinc-500 focus:ring-1 focus:ring-zinc-300 transition-all placeholder:text-app-gray/50"
          />
          <span className="text-[9px] text-app-gray dark:text-zinc-500 text-right font-black tracking-wider">
            {tribeDescription.length}/1000 characters
          </span>
        </div>
      </div>

      {/* Card Preview */}
      <div className="flex flex-col gap-3">
        <span className="text-[10px] font-bold text-app-gray dark:text-zinc-400 uppercase tracking-widest">
          Live Preview
        </span>
        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-app-border dark:border-zinc-800 rounded-[24px] p-5 shadow-sm flex flex-col justify-between h-48 border-dashed">
          <div>
            <div className="flex items-center gap-3.5 mb-3.5">
              <button type="button" onClick={() => fileRef.current?.click()} title="Ajouter une image (facultatif)" className="relative w-12 h-12 rounded-2xl bg-zinc-200 dark:bg-zinc-800 flex items-center justify-center border border-app-border dark:border-zinc-700 cursor-pointer shrink-0 overflow-hidden">
                {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <CommunitiesIcon className="w-6 h-6 text-zinc-900 dark:text-zinc-100" />}
                <span className="absolute inset-0 bg-black/30 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"><Camera className="w-5 h-5 text-white" /></span>
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void upload(e.target.files?.[0])} />
              {uploading && <span className="text-[10px] text-zinc-500">Upload…</span>}
              {uploadError && <span className="text-[10px] font-bold text-red-500">{uploadError}</span>}
              <div className="min-w-0">
                <h4 className="font-extrabold text-sm text-app-black dark:text-zinc-100 truncate leading-tight">
                  {tribeName ? `v/${tribeName}` : 'v/communityname'}
                </h4>
                <p className="text-[10px] text-app-gray dark:text-zinc-400 font-bold uppercase tracking-wider mt-0.5">
                  1 member • 1 online
                </p>
              </div>
            </div>
            <p className="text-xs text-app-gray dark:text-zinc-400 leading-relaxed line-clamp-3">
              {tribeDescription || 'Your community description will appear here. Talk about heritage posts, arts, writing, or festivals.'}
            </p>
          </div>
          <div className="text-[9px] font-bold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
            {tribeType.toUpperCase()}
          </div>
        </div>
      </div>
    </div>
  );
};
