import { useState } from 'react';
import {
  uploadService,
  type FocalPoint,
  type UploadPurpose,
  type UploadCompleteResult,
  type UploadStatusResult,
} from '@/src/services/uploadService';

export function useUpload() {
  const [isUploading, setIsUploading] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFile = async (file: File, purpose: UploadPurpose): Promise<UploadCompleteResult | null> => {
    setIsUploading(true);
    setError(null);
    try {
      return await uploadService.uploadFile(file, purpose);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  /** Upload puis attente du worker : le résultat n'est renvoyé que si le traitement a réussi. */
  const uploadAndWait = async (
    file: File,
    purpose: UploadPurpose,
    focalPoint?: FocalPoint,
  ): Promise<{ result: UploadCompleteResult; status: UploadStatusResult } | null> => {
    setIsUploading(true);
    setIsProcessing(true);
    setError(null);
    try {
      const result = await uploadService.uploadFile(file, purpose, focalPoint);
      const status = await uploadService.waitForProcessing(result.uploadId);
      if (status.status === 'failed') {
        throw new Error(status.message ?? 'Le traitement de l’image a échoué.');
      }
      return { result, status };
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      return null;
    } finally {
      setIsUploading(false);
      setIsProcessing(false);
    }
  };

  return { uploadFile, uploadAndWait, isUploading, isProcessing, error };
}
