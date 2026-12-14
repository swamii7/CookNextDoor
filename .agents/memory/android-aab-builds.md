---
name: Android .aab builds via Expo cloud
description: How the mobile app's Android store bundle is built through the user's Expo integration and GitHub repo, and the failures already solved.
---

**Rule:** Android .aab builds run on Expo's cloud through the connected Expo integration (buildRun from GitHub main, baseDirectory artifacts/cooknextdoor-mobile, profile production). Never run EAS CLI locally.

**Why:** The user could not push from Replit's Git pane; code reaches GitHub (swamii7/CookNextDoor, public) via the GitHub connector's REST API (blobs/trees/commits). The connector proxy limits ~10 requests/sec, so throttle bulk uploads.

**How to apply:**
- Expo project slug is `cooknextdoor`; app.json slug must match the projectId's slug or the build fails in config resolution.
- Android build image must be `latest` (default image used Java 11; AGP needs 17).
- Clerk's Android library and jspecify both ship META-INF/versions/9/OSGI-INF/MANIFEST.MF; the expo-build-properties pickFirst setting resolves it.
- Each build needs a user-approved Expo usage budget; bump android.versionCode for every new store upload.
- Build points at the published backend domain; production sign-in is not configured (test login is dev-only), so store builds can browse but not sign in yet.
- Maps: react-native-maps closes the app on Android store builds unless a Google Maps API key is configured; the app uses an OpenStreetMap (Leaflet) map in a WebView instead, so no key is needed.
