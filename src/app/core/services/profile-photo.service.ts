import { Injectable } from '@angular/core';

const MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const MAX_DIMENSION = 512;
const MAX_COMPRESSED_BYTES = 64 * 1024;
const SUPPORTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

@Injectable({ providedIn: 'root' })
export class ProfilePhotoService {
  async resizeAndCompress(file: File): Promise<string> {
    if (!SUPPORTED_TYPES.has(file.type)) throw new Error('Choose a JPEG, PNG, or WebP image.');
    if (file.size > MAX_SOURCE_BYTES) throw new Error('Choose an image smaller than 8 MB.');
    if (!file.size) throw new Error('This image file is empty. Choose another image.');

    let bitmap: ImageBitmap | null = null;
    try {
      bitmap = await createImageBitmap(file);
      const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable in this browser.');
      context.drawImage(bitmap, 0, 0, width, height);
      let compressed = await encodeJpeg(canvas, 0.78);
      let quality = 0.68;
      while (compressed.size > MAX_COMPRESSED_BYTES && quality >= 0.4) {
        compressed = await encodeJpeg(canvas, quality);
        quality -= 0.1;
      }
      if (compressed.size > MAX_COMPRESSED_BYTES) {
        const scaleDown = Math.sqrt(MAX_COMPRESSED_BYTES / compressed.size) * 0.9;
        const maxDimension = Math.max(128, Math.round(Math.max(width, height) * scaleDown));
        const ratio = maxDimension / Math.max(width, height);
        canvas.width = Math.max(1, Math.round(width * ratio));
        canvas.height = Math.max(1, Math.round(height * ratio));
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        compressed = await encodeJpeg(canvas, 0.55);
      }
      if (compressed.size > MAX_COMPRESSED_BYTES) throw new Error('This image could not be compressed to a safe size. Choose another photo.');
      return await readAsDataUrl(compressed);
    } catch (error) {
      if (error instanceof Error) throw error;
      throw new Error('This image could not be processed. Choose another file.');
    } finally {
      bitmap?.close();
    }
  }
}

function encodeJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('This image could not be compressed.')), 'image/jpeg', quality);
  });
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string'
      ? resolve(reader.result)
      : reject(new Error('This image could not be prepared for saving.'));
    reader.onerror = () => reject(new Error('This image could not be prepared for saving.'));
    reader.readAsDataURL(blob);
  });
}
