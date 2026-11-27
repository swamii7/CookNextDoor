---
name: Notification browser testing
description: Visibility limitations of the authenticated browser test environment.
---

The browser testing environment may keep both pages visible even after `bringToFront()`. A visibility-state override tests the application's visibility handling, not native background-tab behavior.

**Why:** In authenticated notification testing, both pages continued reporting `visibilityState === "visible"`; overriding that property did not change native `document.hidden`.

**How to apply:** Record actual visibility values before asserting hidden-tab coverage. Label simulated checks explicitly and use a browser environment that supports real tab hiding when native throttling behavior matters.

Run natural-polling notification scenarios as background browser-notebook jobs.

**Why:** The notebook's 45-second foreground execution limit can interrupt a multi-poll scenario before its cleanup finishes; the app's natural polling interval makes these runs longer than that limit.

**How to apply:** Wait for the background result before closing contexts. If a notebook invocation is interrupted, inspect and clean only its explicitly recorded owned rows before proceeding.

Account-switch races must retain the document and distinguish cancellation from
late-body delivery. Keep exact assertion errors in notebook job results.

**Why:** Navigation discards the in-flight request, while React Query can cancel
it on listener unmount even without navigation. A generic error label once hid
that the check stopped before the new account's alert was even seeded.

**How to apply:** Use real Clerk session transitions without redirect, assert a
stable document marker, track cancellation by exact request identity, and report
which path was exercised. A cancelled-request pass is not evidence for the
uncancellable-response path.
