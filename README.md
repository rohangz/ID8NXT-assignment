# Field Visits

Field agents can log shop visits on Android or iOS without a network connection. SQLite saves each visit on the device. Today’s list shows the newest first and refreshes at local midnight and when the app returns to the foreground.

## Run

Use Node 24 and npm. From a fresh checkout, run `npm ci && npm start`. Press `a` for an Android emulator or `i` for an iOS simulator on macOS. Use Expo Go for SDK 58.

After installation, `npm start` starts Metro. To open both running devices together, use `npm start -- --android --ios`.

## Check

- `npm run lint` checks the source with ESLint.
- `npm run typecheck` checks strict TypeScript.
- `npm test` checks sync badge labels with Jest and React Native Testing Library.
- `npm run build` exports the Android and iOS JavaScript bundles to `dist/`.

## Try it offline

1. Open the app in Expo Go and let Metro finish loading the JavaScript bundle.
2. Disconnect from the network. Tap **Log a visit**, enter a shop name, choose an outcome and save. Only **Other** requires a note.
3. Check that the visit appears with **Pending sync**. Reload the app and confirm the visit remains. Expo Go may need Metro to reload the development bundle. A standalone build would remove that runtime dependency.

## Storage

The repository uses parameterized SQLite queries. A Redux Toolkit thunk waits for the local insert before the form closes. The phone generates the UUID and stores timestamps in milliseconds since the Unix epoch. Latitude and longitude must be supplied together or both left null. The schema tracks retry attempts and sync status for future uploads.


## Next

Add a server that accepts repeated uploads by visit ID, then retry transient failures with exponential backoff while online. All visits currently stay pending. Location capture is deferred. The app requests no location permission.
