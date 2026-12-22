# Tab-scoped demo authentication

## Public seed accounts

The JSON Server seed data contains disposable demo credentials only. Administrator: `nakamaadmin@gmail.com` / `nakamaAdmin@123`. Customer seed accounts use `reader01@nakama.test` through `reader07@nakama.test` and the shared disposable password `NakamaDemoReader!2026`. Do not reuse these passwords outside this demo. JSON Server is not an authentication or authorization boundary.

The app stores only the authenticated identity tuple (`id`, username, email and role) in `sessionStorage`. It does not store the password or password hash. On application start, route guards wait for restoration to finish, then the identity is reloaded from JSON Server so role checks use the current record. A missing/unavailable user fails closed.

`sessionStorage` is isolated per tab and survives refreshes in that tab. Logging out removes only that tab's session. Closing the tab ends its browser-managed session; opening a new tab starts without a session unless the browser copies storage through an opener. For that case, a short `BroadcastChannel` probe detects a live tab with the copied scope and clears only the new tab's copied auth record. If the browser does not provide `BroadcastChannel`, opener-copy detection is unavailable; separate tabs still have independent storage after a distinct login, but a newly opened tab may initially inherit the opener's identity. This client-side mechanism is prototype isolation, not authentication security or server authorization.

The old unscoped `localStorage` auth key is neither read, migrated, overwritten nor removed. Existing theme and other non-auth preferences are unaffected.
