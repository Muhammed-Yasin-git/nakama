import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import type { CloudinaryImageReference, CloudinaryUploadResponse } from '../interfaces/cloudinary-upload.interface';
import { environment } from '../../../environments/environment';

export interface CloudinaryPublicConfig { cloudName: string; uploadPreset: string; }
export const CLOUDINARY_PUBLIC_CONFIG = new InjectionToken<CloudinaryPublicConfig>('CLOUDINARY_PUBLIC_CONFIG', {
  providedIn: 'root', factory: () => environment.cloudinary,
});

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;

/** Uses unsigned REST uploads only; account secrets and API keys never enter the browser code. */
@Injectable({ providedIn: 'root' })
export class CloudinaryService {
  private readonly http = inject(HttpClient);
  private readonly config = inject(CLOUDINARY_PUBLIC_CONFIG);

  uploadFile(file: File): Observable<CloudinaryImageReference> {
    const invalid = validateImageFile(file);
    if (invalid) return throwError(() => new Error(invalid));
    return this.upload(file);
  }

  importRemoteImage(imageUrl: string): Observable<CloudinaryImageReference> {
    const validated = validateRemoteImageUrl(imageUrl);
    if (!validated.valid) return throwError(() => new Error(validated.message));
    return this.upload(validated.url);
  }

  private upload(source: File | string): Observable<CloudinaryImageReference> {
    const cloudName = this.config.cloudName.trim();
    const uploadPreset = this.config.uploadPreset.trim();
    if (!isConfigured(cloudName, uploadPreset)) {
      return throwError(() => new Error('Cloudinary is not configured. Set the public cloudName and uploadPreset in src/environments/environment.ts.'));
    }

    const data = new FormData();
    data.append('file', source);
    data.append('upload_preset', uploadPreset);
    // No auth header or withCredentials flag is sent to Cloudinary; Angular's API URL is not involved.
    return this.http.post<CloudinaryUploadResponse>(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, data,
    ).pipe(
      map((response) => validateUploadResponse(response)),
      catchError((error: unknown) => throwError(() => error instanceof Error ? error : toUploadError(error))),
    );
  }
}

export function validateImageFile(file: File): string | null {
  if (!file || file.size <= 0) return 'Choose a non-empty image file.';
  if (file.size > MAX_PRODUCT_IMAGE_BYTES) return 'Images must be 5 MB or smaller.';
  if (!ALLOWED_TYPES.has(file.type.toLowerCase()) || !ALLOWED_EXTENSIONS.test(file.name)) {
    return 'Use a JPG, JPEG, PNG or WEBP image.';
  }
  return null;
}

export function validateRemoteImageUrl(value: string): { valid: true; url: string } | { valid: false; message: string } {
  try {
    const url = new URL(value.trim());
    const extension = url.pathname.match(/\.([^.\/]+)$/)?.[1]?.toLowerCase();
    if (url.protocol !== 'https:' || url.username || url.password || !url.hostname || (extension && !['jpg', 'jpeg', 'png', 'webp'].includes(extension))) {
      return { valid: false, message: 'Enter a direct public HTTPS image URL using JPG, PNG or WEBP.' };
    }
    return { valid: true, url: url.toString() };
  } catch { return { valid: false, message: 'Enter a valid HTTPS image URL.' }; }
}

function isConfigured(cloudName: string, preset: string): boolean {
  return !!cloudName && !!preset && !/^your[_ -]/i.test(cloudName) && !/^your[_ -]/i.test(preset);
}

function validateUploadResponse(response: CloudinaryUploadResponse): CloudinaryImageReference {
  const url = typeof response?.secure_url === 'string' ? new URL(response.secure_url) : null;
  if (!url || url.protocol !== 'https:' || url.hostname !== 'res.cloudinary.com' || typeof response.public_id !== 'string' || !response.public_id.trim()) {
    throw new Error('Cloudinary returned an invalid image response. The product was not saved.');
  }
  return { url: url.toString(), publicId: response.public_id };
}

function toUploadError(error: unknown): Error {
  if (error instanceof HttpErrorResponse) {
    const detail = typeof error.error?.error?.message === 'string' ? error.error.error.message : '';
    return new Error(detail || 'Cloudinary could not store this image. Choose another image or try again.');
  }
  return new Error('Cloudinary could not store this image. Choose another image or try again.');
}
