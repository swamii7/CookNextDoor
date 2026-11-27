# Visible alert mute regression

Executed the committed `runMuteVisibleNotificationCheck` in the authenticated
browser notebook against the development web/API services. A fresh disposable
Clerk account was used; successful responses, authentication state, timers, and
visibility were not mocked.

## Result: passed

| Assertion | Observed |
| --- | --- |
| Fresh successful baseline before recipient-only event | Passed |
| Seeded event received from real API and visibly open | One opening |
| Bell → Pop-up alerts off closes and visually removes popup | 1771.6 ms from before the UI action, including exit animation |
| Dismissal precedes normal 9000 ms expiration | Total popup lifetime 2596.9 ms |
| Saved off preference and reopened bell | Passed |
| Same-document re-enable through a completed natural poll | No second opening |
| Off preference survives reload | Passed |
| Re-enable after reload, followed by two natural polls | Zero replay openings |
| Successful real notification responses | 8 |
| Exact owned notification row and fresh account notification state removed | Cleanup verified |

The observer tracks `data-state` open transitions as well as new nodes, and is
installed before React mounts on reload. This prevents a transient replay or
reopening of an existing toast element from passing unnoticed.

The helper closed its own browser context in `finally`. No screenshot of the
popup was retained: capturing one during the short display window could delay
the timing-sensitive mute action. Evidence above is from the browser runner's
actual assertions and returned measurements, not a screenshot inference.

No application code changes were needed. Generated account details and browser
authentication state are not stored in this repository.
