import { describe, expect, it } from 'vitest';
import { ProfilePhotoService } from './profile-photo.service';

describe('ProfilePhotoService', () => {
  const service = new ProfilePhotoService();

  it('rejects unsupported file types before image decoding', async () => {
    const file = new File(['not an image'], 'avatar.gif', { type: 'image/gif' });
    await expect(service.resizeAndCompress(file)).rejects.toThrow('JPEG, PNG, or WebP');
  });

  it('rejects oversized source images before decoding', async () => {
    const file = new File([new Uint8Array(8 * 1024 * 1024 + 1)], 'large.jpg', { type: 'image/jpeg' });
    await expect(service.resizeAndCompress(file)).rejects.toThrow('smaller than 8 MB');
  });
});
