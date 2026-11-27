# Notification connection recovery — evidence

## Initial-load failure regression

The runner now also includes an isolated aborted-GET initial-load case.
The recorded browser evidence below covers only the earlier HTTP 500 case,
not the newly added transport-error case. The extension was syntax-checked;
its live authenticated-browser assertions have not been rerun.

On 2026-10-28, `runInitialNotificationRecoveryChecks` completed successfully
in a background authenticated-browser notebook job, using its own fresh
context and programmatic Clerk sign-in. The failure route was installed before
sign-in navigation; no application source changes were needed.

| Case | Result | Observed assertions |
| --- | --- | --- |
| Initial GET failures | Pass | Two initial notification GETs returned injected HTTP 500 responses; no successful response or session watermark existed before recovery. |
| First successful baseline | Pass | Real fetching returned both scoped historical rows and persisted the response's maximum ID as the watermark. |
| Silent history | Pass | Both history titles and the grouped “2 new notifications” title had zero toast insertions, including after another completed poll. |
| Later fresh alert | Pass | The later event appeared exactly once and remained at one insertion across two additional completed polls. Five successful polls were observed after recovery overall. |
| Cleanup | Pass | All three recorded recipient-scoped, non-broadcast notification rows were reviewed, deleted and asserted absent; the fresh identity's notification state was also asserted absent. The context was closed. |

The existing post-baseline suite below was not rerun for this addition.
Successful responses were not mocked. No screenshot attachment was available
from this notebook run.

## Earlier post-baseline recovery run

Authenticated browser verification on 2026-10-28, against the running website
and API. Two fresh Clerk identities used separate browser contexts and
programmatic sign-in. No app source changes were needed.

| Case | Result | Observed assertions |
| --- | --- | --- |
| Successful baseline | Pass | Real API responses established both baselines; a control event was received and displayed before outage testing. |
| Native offline/online | Pass | `context.setOffline(true)` made `navigator.onLine` false and a transport probe fail. A had no successful polls during the outage. B received its own event while A was offline. Restoring online mode delivered A's fresh event once. |
| Failed HTTP GET | Pass | One notification GET was intercepted with HTTP 500. Removing the route restored a successful real response and one fresh A toast. |
| Aborted GET | Pass | One notification GET was aborted; browser recorded `net::ERR_FAILED`. Removing the route restored real fetching and one fresh A toast. |
| Repeated polls | Pass | After recovery, both accounts completed another successful poll. For each mode A's toast counts were history=0, A-event=1, B-event=0; B's counts were history=0, A-event=0, B-event=1. |
| Account isolation | Pass | Every observed A success excluded the corresponding B row; every B success excluded A's new row and historical control. |
| Reload after recovery | Pass | An observer installed before page scripts found no test-event toast replay across the reload fetch and a subsequent successful poll. |
| Cleanup | Pass | Seven owned rows (643–649) were reviewed and removed; follow-up queries found 0/7 remaining and zero notification-state rows for both identities. |

## Evidence references

- `19j63n`: recovered offline-phase A toast; paired observation recorded B's
  receipt during A's outage. This toast is evidence **after restoration**, not
  a claim that A received data while offline.
- `mku0at`: HTTP-500-phase A toast and observed GET failure.
- `rkzyql`: rendered app during aborted-GET phase; browser observation recorded
  the transport failure.
- `33tk0i`: final app state, no test toast visible.

The complete runner returned successfully with `done: true`, `error: null`.
Successful API responses were never mocked; only GET failure responses were
injected. Native offline support was available, so no online-event simulation
was substituted.

## Harness limitation and cleanup

An initial foreground invocation hit the notebook's 45-second limit during the
offline phase. Its three exact owned rows (640–642) were inspected and manually
removed, with zero rows remaining and zero state rows. The full runner then
completed in a background notebook job. This was one incomplete invocation and
one completed invocation, not two full runs.

State cleanup asserts absence rather than reporting a deletion count. The tests
do not delete Clerk identities, create orders, send external notifications, or
insert broadcasts. This run covers simultaneous account isolation, not an
account switch with a delayed in-flight response.
