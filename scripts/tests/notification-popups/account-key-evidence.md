# Account-key isolation browser evidence

Executed `runAccountKeyIsolationCheck` in the authenticated browser notebook as
a background job on 2026-10-28. Only this scenario was run.

| Current saved preference | Other identity's write | Peer native event | Successful polls A / B | Toast insertions A / B |
| --- | --- | --- | --- | --- |
| off | on | null → on; trusted, localStorage | 3 / 3 | 0 / 0 |
| on | off | on → off; trusted, localStorage | 3 / 3 | 1 / 1 |

Both scenario pages remained in the same origin/context and signed in as the
same current fresh identity. The unrelated disposable identity was provisioned
in a separate setup context, closed before the scenario. No account switching
or late-request cancellation was tested.

Assertions passed for unchanged current-account checkboxes and saved preference
after each unrelated write and after live polls, unchanged document markers,
fixture consumption into each tab's watermark, and no muted-history replay or
duplicate enabled toast. Successful responses and storage events were not
mocked. Pages were brought forward for polling; this is not evidence of native
background-tab polling.

Cleanup returned true: contexts closed, exact owned notification rows were
reviewed and deleted, and both disposable identities' notification-state rows
were removed with zero remaining scoped rows verified. Disposable Clerk
identities were not deleted.

The notebook cannot import Node modules directly. It evaluated the runner and
local helper bodies with a strict assertion shim in place of `node:assert/strict`.
No application code was changed for this run. No screenshot is used as evidence
for these interaction-only assertions.
