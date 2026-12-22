export interface CloudinaryUploadResponse {
  secure_url: string;
  public_id: string;
  asset_id?: string;
  width?: number;
  height?: number;
  format?: string;
  bytes?: number;
}

export interface CloudinaryImageReference {
  url: string;
  publicId: string;
}
