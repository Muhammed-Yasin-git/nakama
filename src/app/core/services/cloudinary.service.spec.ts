import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { environment } from '../../../environments/environment';
import { CLOUDINARY_PUBLIC_CONFIG, CloudinaryService, MAX_PRODUCT_IMAGE_BYTES, validateImageFile, validateRemoteImageUrl } from './cloudinary.service';

describe('CloudinaryService', () => {
  let service: CloudinaryService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: CLOUDINARY_PUBLIC_CONFIG, useValue: { cloudName: 'nakama-demo', uploadPreset: 'unsigned-products' } }] });
    service = TestBed.inject(CloudinaryService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => { http.verify(); TestBed.resetTestingModule(); });

  it('uploads a local File using the unsigned preset without unrelated auth headers', () => {
    const image = new File(['cover'], 'cover.jpg', { type: 'image/jpeg' });
    let result: unknown;
    service.uploadFile(image).subscribe((value) => result = value);
    const request = http.expectOne('https://api.cloudinary.com/v1_1/nakama-demo/image/upload');
    expect(request.request.method).toBe('POST');
    expect(request.request.body.get('file')).toBe(image);
    expect(request.request.body.get('upload_preset')).toBe('unsigned-products');
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ secure_url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/cover.jpg', public_id: 'products/cover', format: 'jpg' });
    expect(result).toEqual({ url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/cover.jpg', publicId: 'products/cover' });
  });

  it('imports a remote HTTPS image through upload rather than storing the source URL', () => {
    let result: unknown;
    service.importRemoteImage('https://images.example/cover.webp').subscribe((value) => result = value);
    const request = http.expectOne('https://api.cloudinary.com/v1_1/nakama-demo/image/upload');
    expect(request.request.body.get('file')).toBe('https://images.example/cover.webp');
    request.flush({ secure_url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/imported.webp', public_id: 'products/imported' });
    expect(result).toEqual({ url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/imported.webp', publicId: 'products/imported' });
  });

  it('rejects placeholder config before sending a network request', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: CLOUDINARY_PUBLIC_CONFIG, useValue: { cloudName: 'YOUR_CLOUD_NAME', uploadPreset: 'YOUR_UNSIGNED_UPLOAD_PRESET' } }] });
    const configuredService = TestBed.inject(CloudinaryService);
    const controller = TestBed.inject(HttpTestingController);
    let message = '';
    configuredService.importRemoteImage('https://images.example/cover.jpg').subscribe({ error: (error: Error) => message = error.message });
    controller.expectNone((request) => request.url.includes('cloudinary.com'));
    expect(message).toContain('not configured');
    expect(message).toContain('src/environments/environment.ts');
    controller.verify();
  });

  it('uses the single Angular environment for the API and public Cloudinary configuration', () => {
    expect(environment.apiUrl).toBe('http://localhost:3000');
    expect(environment.cloudinary.cloudName).not.toMatch(/^YOUR_/);
    expect(environment.cloudinary.uploadPreset).not.toMatch(/^YOUR_/);
    expect(CLOUDINARY_PUBLIC_CONFIG).toBeTruthy();
  });

  it('wires the single-file public configuration into both upload and remote import requests', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const configuredService = TestBed.inject(CloudinaryService);
    const controller = TestBed.inject(HttpTestingController);
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(environment.cloudinary.cloudName)}/image/upload`;

    configuredService.uploadFile(new File(['cover'], 'cover.jpg', { type: 'image/jpeg' })).subscribe();
    const upload = controller.expectOne(endpoint);
    expect(upload.request.body.get('upload_preset')).toBe(environment.cloudinary.uploadPreset);
    upload.flush({ secure_url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/cover.jpg', public_id: 'products/cover' });

    configuredService.importRemoteImage('https://images.example/remote.jpg').subscribe();
    const remoteImport = controller.expectOne(endpoint);
    expect(remoteImport.request.body.get('file')).toBe('https://images.example/remote.jpg');
    expect(remoteImport.request.body.get('upload_preset')).toBe(environment.cloudinary.uploadPreset);
    remoteImport.flush({ secure_url: 'https://res.cloudinary.com/nakama-demo/image/upload/v1/remote.jpg', public_id: 'products/remote' });
  });

  it('rejects missing configuration without posting to Cloudinary', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), { provide: CLOUDINARY_PUBLIC_CONFIG, useValue: { cloudName: '', uploadPreset: '' } }] });
    const configuredService = TestBed.inject(CloudinaryService);
    const controller = TestBed.inject(HttpTestingController);
    let message = '';
    configuredService.uploadFile(new File(['cover'], 'cover.jpg', { type: 'image/jpeg' })).subscribe({ error: (error: Error) => message = error.message });
    controller.expectNone((request) => request.url.includes('cloudinary.com'));
    expect(message).toContain('not configured');
    controller.verify();
  });

  it('rejects incomplete or non-Cloudinary responses', () => {
    let message = '';
    service.importRemoteImage('https://images.example/cover.jpg').subscribe({ error: (error: Error) => message = error.message });
    http.expectOne((request) => request.url.includes('cloudinary.com')).flush({ secure_url: 'https://images.example/cover.jpg', public_id: '' });
    expect(message).toContain('invalid image response');
  });

  it('surfaces upload failures and does not turn an external source into a stored image reference', () => {
    let message = '';
    service.importRemoteImage('https://images.example/cover.jpg').subscribe({ error: (error: Error) => message = error.message });
    http.expectOne((request) => request.url.includes('cloudinary.com')).flush({ error: { message: 'remote fetch denied' } }, { status: 400, statusText: 'Bad Request' });
    expect(message).toContain('remote fetch denied');
  });

  it('does not send invalid local files to Cloudinary', () => {
    let message = '';
    service.uploadFile(new File(['cover'], 'cover.gif', { type: 'image/gif' })).subscribe({ error: (error: Error) => message = error.message });
    http.expectNone((request) => request.url.includes('cloudinary.com'));
    expect(message).toContain('JPG');
  });
});

describe('Cloudinary client validation', () => {
  it('checks type, extension, empty file and 5 MB limit', () => {
    expect(validateImageFile(new File(['x'], 'cover.png', { type: 'image/png' }))).toBeNull();
    expect(validateImageFile(new File(['x'], 'cover.gif', { type: 'image/gif' }))).toContain('JPG');
    expect(validateImageFile(new File([], 'empty.jpg', { type: 'image/jpeg' }))).toContain('non-empty');
    expect(validateImageFile(new File([new Uint8Array(MAX_PRODUCT_IMAGE_BYTES + 1)], 'large.jpg', { type: 'image/jpeg' }))).toContain('5 MB');
  });
  it('rejects HTTP, credential-bearing, malformed and explicitly unsupported remote URLs', () => {
    expect(validateRemoteImageUrl('http://example.com/a.jpg').valid).toBe(false);
    expect(validateRemoteImageUrl('https://user:pass@example.com/a.jpg').valid).toBe(false);
    expect(validateRemoteImageUrl('https://example.com/image.gif').valid).toBe(false);
    expect(validateRemoteImageUrl('not a url').valid).toBe(false);
    expect(validateRemoteImageUrl('https://example.com/image?id=123').valid).toBe(true);
  });
});
