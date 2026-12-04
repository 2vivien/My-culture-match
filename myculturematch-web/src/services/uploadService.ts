import { api } from './api';

export type UploadPurpose = 'avatar' | 'story' | 'post' | 'voice' | 'file';

const MIME_WHITELIST: Record<string, { maxBytes: number }> = {
  'image/jpeg': { maxBytes: 10 * 1024 * 1024 },
  'image/png': { maxBytes: 10 * 1024 * 1024 },
  'image/webp': { maxBytes: 10 * 1024 * 1024 },
  'image/gif': { maxBytes: 15 * 1024 * 1024 },
  'image/heic': { maxBytes: 15 * 1024 * 1024 },
  'video/mp4': { maxBytes: 100 * 1024 * 1024 },
  'video/quicktime': { maxBytes: 100 * 1024 * 1024 },
  'video/webm': { maxBytes: 100 * 1024 * 1024 },
  'audio/mpeg': { maxBytes: 25 * 1024 * 1024 },
  'audio/wav': { maxBytes: 50 * 1024 * 1024 },
  'audio/ogg': { maxBytes: 25 * 1024 * 1024 },
} as const;

/** Position du cadrage, en proportions 0–1 de l'image source. */
export interface FocalPoint { x: number; y: number }

export interface UploadRequestResult {
  uploadId: string;
  objectKey: string;
  contentType: string;
  presignedUrl: string;
  expiresIn: number;
}

export interface UploadCompleteResult {
  uploadId: string;
  objectKey: string;
  contentType: string;
  status: 'processing' | 'done';
  thumbKey?: string | null;
  width?: number;
  height?: number;
}

export interface UploadStatusResult {
  status: 'pending' | 'done' | 'failed';
  message?: string;
  uploadId?: string;
  objectKey?: string;
  contentType?: string;
  thumbKey?: string | null;
  mainKey?: string | null;
  avatarKey?: string | null;
  width?: number;
  height?: number;
}

function assertSupported(file: File, purpose: UploadPurpose): void {
  const mime = MIME_WHITELIST[file.type];
  if (!mime) {
    throw new Error(`Type de fichier non supporté : ${file.type || 'inconnu'}`);
  }
  if (purpose === 'avatar' && file.size > 3 * 1024 * 1024) {
    throw new Error('Image trop volumineuse (max 3 Mo)');
  }
  if (file.size > mime.maxBytes) {
    const maxMb = Math.round(mime.maxBytes / 1024 / 1024);
    throw new Error(`Fichier trop volumineux (max ${maxMb} Mo)`);
  }
}

export const uploadService = {
  async requestUpload(
    contentType: string,
    size: number,
    purpose: UploadPurpose,
    focalPoint?: FocalPoint,
  ): Promise<UploadRequestResult> {
    return api.post<UploadRequestResult>('/api/uploads/request', {
      contentType,
      size,
      purpose,
      ...(focalPoint ? { focalPoint } : {}),
    });
  },

  async uploadToPresigned(presignedUrl: string, file: File): Promise<void> {
    const res = await fetch(presignedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type },
      body: file,
    });
    if (!res.ok) {
      throw new Error(`Upload du fichier échoué (${res.status})`);
    }
  },

  async completeUpload(uploadId: string): Promise<UploadCompleteResult> {
    return api.post<UploadCompleteResult>('/api/uploads/complete', { uploadId });
  },

  async getStatus(uploadId: string): Promise<UploadStatusResult> {
    return api.get<UploadStatusResult>(`/api/uploads/${uploadId}/status`);
  },

  /** Attend la fin du traitement ; ne renvoie un résultat exploitable que si le worker a réussi. */
  async waitForProcessing(
    uploadId: string,
    options: { intervalMs?: number; maxAttempts?: number } = {},
  ): Promise<UploadStatusResult> {
    const intervalMs = options.intervalMs ?? 500;
    const maxAttempts = options.maxAttempts ?? 40;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const status = await this.getStatus(uploadId);
      if (status.status === 'done' || status.status === 'failed') return status;
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
    throw new Error('Le traitement de l’image prend trop de temps. Réessayez.');
  },

  async uploadFile(
    file: File,
    purpose: UploadPurpose,
    focalPoint?: FocalPoint,
  ): Promise<UploadCompleteResult> {
    assertSupported(file, purpose);
    const request = await this.requestUpload(file.type, file.size, purpose, focalPoint);
    await this.uploadToPresigned(request.presignedUrl, file);
    return this.completeUpload(request.uploadId);
  },
};
