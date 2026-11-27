# Rapid cross-tab popup preference evidence

The existing [0m`runCrossTabNotificationCheck` runner completed in the authenticated browser notebook using a fresh disposable identity and context. No API responses, storage events, visibility, timers, or authentication were mocked.

| Check | Result |
| --- | --- |
| Rapid UI sequence | Tab A off → Tab B on → Tab A off in 385 ms (< 3000 ms). |
| Native storage events | Tab A received [on]; Tab B received [off, off]. All events were trusted native localStorage events. |
| Final preference | Both mounted checkboxes and both saved preferences were asserted off; pages remained mounted without reload. |
| Later recipient event | Each tab consumed the event in 3 completed successful live polls; 0 toast insertions in either tab. |
| Live polls before rapid phase | Tab A: 8; Tab B: 9 successful responses. |
| Cleanup | Exact owned notification rows and disposable user's notification state were reviewed and removed; zero scoped rows remained. Runner cleanup: true. |

No account identifiers, fixture titles, credentials, or auth data are recorded.

## Inverse rapid sequence ending enabled

The extended runner completed in a new authenticated browser context with a
fresh disposable customer identity. It ran as a background notebook job and
awaited the full result, including cleanup. Successful responses, storage
events, authentication, timers, and visibility were not mocked.

| Check | Result |
| --- | --- |
| Inverse UI sequence | Tab A on → Tab B off → Tab A on in 401 ms (< 3000 ms), without intermediate convergence/poll waits. |
| Native changed events | A received [off] with on→off; B received [on, on], each off→on. All events were trusted native localStorage events. |
| Final preference | Both mounted checkboxes and both saved values were on; document markers remained unchanged. |
| Muted history | 0 toast insertions in either tab after re-enabling and completing live polls containing muted history. |
| Later recipient-only event | Exactly 1 matching toast per tab, with no duplicate on a further successful poll. |
| Successful live polls | 4 per tab during the enabled phase. |
| Earlier rapid-off phase | Passed in the same run. |
| Cleanup | Runner reported `cleanup: true` after exact owned-fixture and disposable notification-state cleanup, with zero scoped rows remaining. |

The runner closed its context in `finally`; no final-state screenshot was
captured. This verifies live polling with pages brought forward, not native
background-tab throttling.
