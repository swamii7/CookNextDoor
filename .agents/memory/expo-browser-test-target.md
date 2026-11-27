---
name: Expo browser test target
description: How to avoid testing the separate web artifact when verifying the Expo app in a browser.
---

Browser automation for this project's Expo app must navigate to the direct `.expo.kirk.replit.dev` host and assert that origin before evaluating UI behavior. Do not use the shared `/mobile/` artifact route for development tests.

**Why:** The shared route has produced both a blank shell and the separate responsive CookNextDoor website, causing valid Expo behavior to be misreported as broken.

**How to apply:** At the start of every Expo browser test, assert the direct Expo origin and the five customer tabs (Discover, Community, Cart, Orders, Account) with no `Switch` tab. Abort the result if either check fails.

The documented Clerk browser testing helper can authenticate the website host without signing in the direct Expo host. A successful helper result is not proof of an authenticated mobile session.

**Why:** After the helper successfully rendered the website Discover screen, the same browser context still rendered the signed-out guard on the direct Expo chef portal.

**How to apply:** Verify the signed-in state on the Expo origin before testing protected flows. If it remains signed out, report the authentication limitation rather than bypassing the guard or counting website results as mobile coverage.