# NAKAMA Cloudinary prototype setup

Cloudinary handles new and replacement product covers through its unsigned image upload endpoint. The cloud name and unsigned preset are public browser configuration values, not secrets.

## Angular configuration

The application uses one configuration file: `src/environments/environment.ts`. It contains the JSON Server API URL and the Cloudinary cloud name and unsigned upload preset. `npm.cmd run dev` starts Angular and JSON Server using this same configuration. No local environment file or Angular file replacement is required.

Cloud name and unsigned preset are public browser values. Never add a Cloudinary API key, API secret, private token, password, or access token to this file. Uploads are blocked with a clear error when the public configuration is blank or still contains placeholders.

## Existing upload behavior

The client sends a `File` or remote image URL plus `upload_preset` in `FormData` to `https://api.cloudinary.com/v1_1/<cloudName>/image/upload`. It does not generate public IDs, add API credentials, or store Base64, `File`, `FormData`, or blob URLs in product state. It persists Cloudinary's returned `secure_url` and `public_id` only after response validation. Remote imports ask Cloudinary to store an independent asset; the original source URL is not saved as the permanent cover.

The product editor retains the selected file and complete form on an upload failure. If upload succeeds but JSON Server save fails, it retains the completed upload reference and retries product persistence without re-uploading. When editing unrelated fields, the current image reference remains unchanged. Replacing an image does not automatically delete its previous asset.

## Prototype limits

- Unsigned presets and browser configuration are discoverable by users; client-side checks can be bypassed.
- Admin route guards do not secure the Cloudinary endpoint. Cloudinary quotas still apply and remote imports can be refused.
- Cloudinary and JSON Server are not transactional. A failed/abandoned product save can leave an unused Cloudinary asset.
- This prototype does not delete old assets. Signed uploads and secure asset cleanup require a trusted backend.
- Automated tests mock Cloudinary responses and do not upload assets or spend Cloudinary credits.
