# Cross-tab popup preferences — 2026-10-28

`runCrossTabNotificationCheck` passed in the authenticated browser notebook,
using two pages in one fresh context and one disposable Clerk customer.
Application source was unchanged.

| Check | Observed result |
| --- | --- |
| Successful baselines | Both tabs established their own live notification baseline before preference changes. |
| Native mute propagation | Tab A's UI changed the mounted tab B checkbox to off without reload. B received a trusted localStorage event with `newValue: "off"`. |
| Muted delivery | The later recipient-only event arrived in real successful polls and advanced each tab's watermark. Zero toast insertions in both tabs, including a subsequent completed poll. |
| Native re-enable propagation | Tab A's UI changed B's checkbox to on without reload. B received a trusted localStorage event with `newValue: "on"`. |
| No muted history replay | Neither tab inserted a toast after re-enabling and a further completed live poll. |
| Fresh delivery restored | One later notification produced exactly one toast per tab, still one after another completed poll. |
| Live responses | Tab A: 8 successful polls; tab B: 9 successful polls. |
| Cleanup | Both owned recipient-only notifications were reviewed and deleted; scoped notification and notification-state queries returned zero rows. Context closed. |

The notebook ran the runner as a background job and awaited cleanup. Successful
API responses, storage events, and visibility were not mocked. Authentication
used the programmatic Clerk test helper, without saved auth state. The observer
counted transient toast insertions, including grouped notifications. No
screenshots were captured; evidence comes from the completed response, storage
event, checkbox, watermark, DOM-insertion, and cleanup assertions.

Tabs were brought forward for polling. This verifies native cross-tab preference
events, not native hidden-tab polling or throttling. Disposable Clerk identities
are retained by the existing test convention; no credentials or identity details
are recorded here.
