# Sidekick AI web

React, TypeScript, Vite and Tailwind. `npm install`, then `npm run dev`. Tests: `npm test`.

## Laptop to laptop

`npm run share` builds the website and opens it to the Wi-Fi on port 5173 (stop `npm run dev` first). Then use Vault > Laptop to laptop.
Everyone on that Wi-Fi can open the login page, and plain `http` is not private, so use it on a network you trust and stop it afterwards.

## Code

- `src/app`: the page addresses (`App.tsx`), the menu bar and the logo
- `src/features`: one folder for each part: `auth`, `home`, `expenses`, `vault`, `nearby` (laptop to laptop), `trips`, `friends`, `profile`, `interview`, `notifications`. A folder holds that part's pages, its calls to the backend (`api.ts`), its types and its tests.
- `src/shared/ui`: what every page uses: alerts (`useAlert()`), dialogs, the calendar and clock, progress bars and the menu inside a section
- `src/shared/lib/http.ts`: the login, time limits, error messages and percentages of every call. A call may take 20 seconds, reading a file with Google 75, and a file transfer may not stand still for more than 30.
- `vite.config.ts`: `BACKEND` is the address of the backend. The app has the same one in `mobile/eas.json`; change both together.
- `src/shared/config.ts`: app name
- `src/test`: the pretend backend for the tests

Vault files are kept in this browser (IndexedDB, `features/vault/deviceFiles.ts`) and sent to the server only when shared, for 3 days. Clearing the browser's site data deletes them, and each browser has its own.
