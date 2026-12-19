# Field Visits

A React Native starter for logging shop visits on Android and iOS. This checkpoint opens an empty daily list. Tap **Log a visit** to try the form. Save is disabled and going back discards the preview. Redux Toolkit, React Redux and Expo SQLite are installed for the offline implementation.

## Run

Use Node 24 and npm. From a fresh checkout, run `npm ci && npm start`. Press `a` for an Android emulator or `i` for an iOS simulator on macOS. Use Expo Go for SDK 58.

After installation, `npm start` starts Metro. To open both running devices together, use `npm start -- --android --ios`.

## Check

- `npm run lint` checks the source with ESLint.
- `npm run typecheck` checks strict TypeScript.
- `npm test` tests navigation, form controls and sync badges with Jest and React Native Testing Library.
- `npm run build` exports the Android and iOS JavaScript bundles to `dist/`.

## Next

Write each visit to SQLite with a pending sync status before confirming the save. Load saved visits into Redux on launch. Later, sync by stable visit ID and retry transient failures with exponential backoff while online.
