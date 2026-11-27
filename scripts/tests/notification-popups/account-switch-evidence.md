# In-flight notification account switch — evidence

Verified 2026-10-28 against the running website and API with fresh disposable
Clerk identities. No application source changes were necessary.

| Assertion | Result |
| --- | --- |
| A establishes a successful real baseline | Pass |
| A's next natural GET contains its new recipient-only seed | Pass; upstream body fetched and held before browser delivery |
| Genuine A sign-out, then real B sign-in | Pass; signed-out state observed, B ID checked |
| Same page/context/document | Pass; document marker retained, no redirect/reload during switch |
| Held A response released after B baseline | Pass; exact original request had failed with `net::ERR_ABORTED` on unmount |
| A alerts in B session | Zero observed |
| B fresh alert after release | Exactly one observed |
| Further completed polls | Two, without leaks or duplicates |
| Cleanup | Exact notification IDs 642 and 643 absent; zero state rows for the two disposable identities; context closed |

Returned outcome: `cancelled-on-unmount`, `sameDocument: true`,
`aToastCount: 0`, `bToastCount: 1`, `subsequentPolls: 2`.

Screenshot reference `07s0ew` shows the rendered Discover page after transient
toasts expired. The helper's retained mutation counts and completed responses,
not that final screenshot alone, establish the assertions.

## Limits and incomplete attempts

React Query consumes the request's AbortSignal. This run proves cancellation
protects the session switch and B's listener remains functional; it does not
prove the separate path where an uncancellable old body reaches the client.
The test still fetches a real A body before switching and releases the held
route only afterward; no response body, credentials, or auth state is mocked.

The first invocation used an incorrect B ID in the notebook setup and stopped
at the identity check. Its exact seed (640) was removed. A second invocation
stopped before B was seeded because the original helper required late-body
delivery rather than allowing explicit cancellation. Its exception was not
retained, so the precise failure is unproven; seed 641 and state rows were
confirmed absent. That incomplete run's B=0 count is **not** an application
failure. After correcting the helper to recognize cancellation of the exact
held request, the same focused scenario completed with the results above.
