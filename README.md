# Field Visits

Log shop visits on Android and iOS even without signal. Saving writes to SQLite on the phone. The Today screen shows local visits in reverse chronological order with a sync badge on each one.

## Run locally

Use Node 24, npm and Expo Go for SDK 58. Start an Android emulator or iOS simulator first. From a fresh checkout, run `npm ci && npm run dev` to start Metro and the persistent Node API together. Open the project in Expo Go. To launch directly on a running simulator, use `npm run dev:ios` or `npm run dev:android` after installing dependencies.

For separate terminals, use `npm run server` and `npm start`. Press `a` for Android or `i` for iOS in the Metro terminal. Separate terminals make it easy to stop and restart only the server.

The API listens on the host's loopback interface on port 3030. The iOS simulator uses `127.0.0.1` and the Android emulator uses `10.0.2.2`. For a different host, set `EXPO_PUBLIC_VISITS_API` to a reachable API origin and restart Metro. Use fictional data with this local demo.

## Try the field workflow

1. Allow foreground location on the first screen. If denied, existing visits remain readable. Use **Allow location** or **Open settings** to enable logging.
2. After the app has loaded, disconnect the device. Log a shop name and outcome. Only **Other** requires a note. Saving waits up to 12 seconds for a location fix. If unavailable, retry or save without coordinates.
3. Confirm the visit appears as **Pending sync**. Reconnect with the API running. The badge should change to **Synced** without another tap.
4. Stop the API but leave the device connected. Save another visit. Restart the API and tap **Sync now** to bypass the retry delay, or wait for the automatic retry.
5. Pull down on Today to upload pending visits and retrieve missing visits from all devices on the shared demo account. Restart the app to check persistence. Expo Go may need Metro to reload its development bundle.

## Sync design

- The visit UUID, timestamps, coordinates and retry state are stored locally. Redux Toolkit reads from SQLite after launch, save and sync. Today uses local day boundaries. Uploads include older days.
- NetInfo triggers a sync on reconnect. Launch and foreground resume check for due uploads and fetch missing visits. Saving also triggers an upload check. Transient failures retry with exponential backoff starting at five seconds, capped at five minutes, with up to 20% jitter. Retry deadlines survive restarts. Offline time does not consume attempts.
- **Sync now**, pull-to-refresh and reconnect retry pending uploads immediately and then download the shared visit list. Only missing UUIDs are inserted. Refresh never replaces an existing local visit. Permanent rejections show **Needs attention** and stay on the phone.
- A single worker handles foreground and background uploads. Expo Background Task requests a 15-minute minimum interval. The OS controls actual timing. Expo Go supports the foreground flow. A native build is required to exercise scheduled tasks, including a physical iPhone for iOS.
- Location is requested only during save, with no background tracking. The app accepts a fix up to 30 seconds old. Expo Go supplies its own permission text.

## Local server

Node's built-in SQLite stores the database at `~/.field-visits/server.sqlite`. Set `VISITS_DATA_DIR` to change the directory. Restarting the API preserves visits and shop ownership.

`PUT /api/v1/visits/:id` adds an immutable visit. Identical retries return the original acknowledgement and timestamp. Reusing an ID with different content returns HTTP 409. Each return trip gets a fresh UUID. `GET /api/v1/visits` returns all visits in this single-account demo without exposing installation IDs.

Android and iOS share read access to one demo account. The first successful upload claims a shop using its trimmed, case-insensitive name. The same device can visit many shops and record multiple visits per shop. The backend rejects a different device claiming the same shop. Installation IDs are a demo identity mechanism, with no account authentication. Reinstalling may create a new identity.

## Checks and next steps

Run `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. Jest currently covers the badge component. The build exports both mobile bundles.

Before deployment, I would use authenticated accounts and stable shop IDs so shops with identical names remain distinct and agents can replace phones. I would also add incremental downloads and an interface for reviewing rejected visits.
