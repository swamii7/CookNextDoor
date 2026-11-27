# Notification popup lifecycle — evidence matrix

## Muted connection recovery — 2026-10-28

`runMutedNotificationRecoveryChecks` passed in the authenticated browser
notebook using a fresh disposable Clerk customer and live successful API
responses. Only GET failures were injected. Application code was unchanged.

| Check | Result |
| --- | --- |
| Outage established while preference is off | Pass: 2 intercepted HTTP 500 GETs; saved preference and UI both off. |
| Recovery while muted | Pass: both scoped outage rows arrived without individual or grouped popup insertions; watermark advanced. |
| Re-enable without replay | Pass: outage titles and grouped titles remained at zero across a completed poll. |
| Later fresh event | Pass: exactly one popup insertion, still one after two further completed polls. |
| Live fetching | Pass: 8 successful real notification polls in the completed run. |
| Cleanup | Pass: all 3 owned notifications removed; zero scoped notification and notification-state rows remained; context closed. |

An earlier interrupted notebook attempt left two scoped rows; the tester
reviewed and deleted those exact rows and its state before the completed
background run. No fixtures remained from either attempt. Screenshot `8ya07j`
shows the authenticated homepage from that earlier attempt, not evidence of
the completed run's transient popup assertions. Those assertions are supported
by the completed response and DOM-insertion observations above.

For the later native offline/online, failed GET, and account-isolated recovery
run, see [`recovery-evidence.md`](./recovery-evidence.md).

Authenticated browser run against Cook Next Door (`/`) and API (`/api`). Three fresh Clerk identities were generated at runtime; no sign-in UI, API response mocks, broadcasts, or real orders were used. Every new notification was inserted as a non-broadcast row scoped to a customer Clerk ID or the approved test chef ID.

| Case | Result | Evidence / observation |
| --- | --- | --- |
| Initial history baseline | Pass | A loaded two pre-existing broadcast history items without a popup; later customer/chef initial panels also showed history without an initial toast. Screenshots `5c8jyw`, `cb18ov`. |
| Fresh customer event and View | Pass | A-targeted event arrived on a real `GET /api/notifications`; toast title/body and View appeared; View navigated to `/orders`. Screenshots `6hkurn`, `riex1g`. |
| Repeated polls and reload dedupe | Pass | Additional real polls did not produce another insertion; reload at `/orders` showed no replay. Screenshot `axswt9`. |
| Customer preference off/persist/suppress | Pass | A unchecked Pop-up alerts; after reload checkbox remained off; fresh A event appeared in history with no toast; re-enable did not replay it. Screenshots `hd01zb`, `e0wpjg`, `1at7t4`, `2nbmbq`. |
| Sign-out with active toast | Pass | With A's fresh toast active (`ri3dbd`), programmatic Clerk sign-out cleared identity and removed View/toast; no Clerk UI was used. Screenshot `c9td5t`. |
| Customer B isolation and preferences | Pass | B had a distinct Clerk ID, defaulted on while A was off, and did not see A's title on its real poll; B was set off, remained off after reload, and switching back to A restored A's on preference. Screenshots `vqp6vv`, `b4snng`, `x0k36o`, `hv6nfb`, `4nhzod`, `khfobb`, `tzt6q7`. |
| Same-account two tabs | Pass | A post-baseline event created exactly one toast insertion in each tab (`hits=1`, `hits=1`); one further real GET per tab left both counts at 1. Screenshots `afw6om`, `r3pb3h`, `ruzt11`, `jtrzl6`. |
| Cross-tab preference and suppression | Pass | Unchecking A in tab1 mirrored off in tab2; a fresh event appeared in both histories without a live toast; tab2 remained off after reload. Screenshots `1i3hf1`, `l39zij`, `tfeapa`, `0gpr2a`, `2936w1`. |
| Simultaneous account scoping | Pass | A's tabs remained signed in while a separate chef context was active; chef history showed chef rows 647/648 and omitted A row IDs 642, 643, 645. Screenshot `edavi6`. |
| Hidden-tab return | Simulated pass; genuine hidden state unavailable | `bringToFront()` left both pages reporting `document.visibilityState === "visible"`. A test-only visibility override on tab2 (native `document.hidden` remained false) paused its GET; restoring `visible` produced a real GET and exactly one toast insertion, with a later poll leaving count 1. Screenshots `zjdwzh`, `l0tf6v`, `mbqulh`. This is not a genuine hidden browser tab. |
| Chef bell toggle and legacy link | Pass | Approved chef row 24 toggled off/on; chef-only event IDs 647/648 arrived on real polls; the popup View action for `/chef/orders` navigated to `/chef-portal/orders`. Screenshot `v1z9o9` shows the popup; `zwvqiu` shows the resolved route; `edavi6` shows chef-scoped history. |
| Polling evidence | Pass | Actual GET requests were observed throughout. Examples: A suppression poll count 7→8; B while A-only data existed 11→12; same-user tabs advanced 20→21 and 6→7 on subsequent polls; simulated return tab2 advanced 20→21→22; chef event poll occurred after five captured GETs. No notification GET was mocked. |
| Cleanup | Pass | Deleted only the ten test notification IDs 640–649, three generated-user `notification_state` rows, and the exact approved test chef row 24. Follow-up queries returned zero remaining rows. |

## Notes and limitations

- Event 644 was visible in tab2 history but its transient toast was not observed; it may have arrived during tab2's initial query/baseline. A strictly post-baseline event 645 was then verified with per-tab insertion observers and passed.
- The first chef toast's 9-second View action expired before a separate click attempt. A second chef-only event was inserted, and its View action was clicked immediately; route resolution passed.
- `bringToFront()` did not create a genuinely hidden page in this browser harness. The documented visibility override is a simulation only.
- Browser screenshots were automatically attached to observations by the testing tool. The tool did not expose a supported file-export path to `generated-artifacts/`; screenshot IDs above are the available evidence references.
- No app source files were changed. Only test helpers and this evidence matrix were added.

## Blocked-storage authenticated regression — 2026-10-28

One fresh programmatically authenticated Clerk customer was used on `/`, with
real `/api/notifications` responses and recipient-only, non-broadcast fixtures.
The feature-scoped `Storage` method shim threw `SecurityError` for the exact
notification keys; Clerk and other storage remained available. These results
verify application error handling, not a browser-wide privacy policy.

| Case | Result | Evidence / observation |
| --- | --- | --- |
| Blocked local preference read/write | Pass | Click produced “Couldn't save your preference” / “Your browser is blocking local storage.” Checkbox remained checked; blocked get/set counters reached 9/1; underlying preference remained absent (`null`). Screenshot `n7srnc`. |
| Reopen after failed save | Pass | Bell still showed checked while read fault was active; no false off confirmation. Screenshot `96gqu8`. |
| Storage recovery | Pass | Restoring methods allowed off then on to save (`off`, `on`) with matching checkbox state. Original absent key restored after test. Screenshots `w02zlx`, `9wdqoz`. |
| Blocked session initialization | Pass | Fresh authenticated page installed persistent shim before app load. Watermark absent; both get/set failure paths executed. Initial real GET returned 200 without a history popup. |
| In-memory deduplication | Pass | Fresh recipient-only event produced exactly one insertion. Two more completed real 200 polls left count at 1 despite failed watermark writes. Screenshot `2djo78` shows initial toast. |
| SPA navigation | Pass | App navigation to `/orders` retained dedupe; a further completed 200 poll did not replay the event. |
| Full reload baseline | Pass | Persistent fault still active after reload; pre-init DOM observer recorded zero replay insertions on the successful baseline GET. Screenshot `1i2jmx`. |
| New event after reload | Pass | A second fresh event produced exactly one insertion; another completed 200 poll kept count at 1. Screenshot `tlgywk`. |
| Requests / runtime health | Pass | Eight captured notification GET responses, all 200; no observed page errors. |
| Cleanup | Pass | SELECT reviewed exact fixture IDs 640/641, both scoped to the fresh user, without chef recipients and with broadcast=false. Deleted both plus the user's one notification_state row; verification found zero remaining reviewed rows. Context closed. |

### Scope and reproducibility

- The committed helpers were adapted inline in the authenticated browser notebook;
  direct `.mjs` imports are unavailable there. No helper behavior was changed.
- The responsive header exposed two bell test IDs; the run selected the visible
  header bell with `.first()`.
- No app source, account-scoping logic, real orders, or notification responses
  were changed. No authentication state is committed.
- Reload success does not imply durable dedupe when session storage is blocked:
  the new listener baselines the first successful response. Events arriving
  between mounts can therefore remain history-only. See the README for the
  full reload/remount limitations.
- Browser-native storage denial, quota-only write failure, and malformed saved
  values were not part of this scoped SecurityError run.
