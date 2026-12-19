# Local registration prototype

Run `npm run dev` from the project root to start Angular and JSON Server together. `npm run start` starts only Angular; `npm run server` starts JSON Server on port 3000 using the root `db.json`.

Registration uses `GET /users` to check for case-insensitive username and email duplicates, then `POST /users` to persist the new record. The browser derives a salted PBKDF2-SHA-256 value (`passwordHash`, 120,000 iterations) with Web Crypto before sending the record. The database stores the hash, never the plaintext password or confirmation field.

This is strictly a local development prototype, not production authentication. The client verifies PBKDF2 hashes and stores a minimal `{ id, username, email }` session in localStorage; both client-side verification and localStorage state can be inspected or modified by the user. JSON Server has no authentication or authorization, duplicate checks can race, and its users endpoint exposes password hashes. UI guards are convenience checks, not security controls. Do not use real credentials or expose this server to an untrusted network. A production API must verify credentials and enforce authorization on the server, hash passwords server-side with a current password-hashing scheme, use HTTPS, protect user records, enforce uniqueness atomically, and implement abuse protection and account lifecycle controls.
