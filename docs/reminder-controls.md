# Snooze and cancel reminders

Expand the Dynamic Island, or use its Lock Screen card, and choose **Snooze
15 min** or **Cancel reminder**. The link opens the correct profile in FamilyTrack;
confirm the action there. The home screen also has **Snooze or cancel reminders**.
Saving requires a connection. Errors stay visible so an unsaved action is never
shown as complete.

Controls are personal to the signed-in account and apply across that account's
notification devices. They silence alerts, not care: no food entry is changed,
and medication is never recorded as given/skipped or removed from its schedule.
Cancelling a medication alert affects that specific dated dose, not future doses.
A new food/drink entry supersedes the old reminder as before.

Snooze delays the next alert by 15 minutes from confirmation. The scheduler
checks every five minutes, so delivery may be a few minutes later. A snoozed
food/drink reminder keeps its original chosen care time; if that time has passed,
the re-alert is an ordinary notification. Medication re-alerts still check logs
from all carers and remain silent for given/skipped doses. Repeated snoozes use
distinct deduplication keys. Yesterday's medication doses are checked only when
a personal snooze remains due, so a snooze can cross midnight.

The saved controls expire after 48 hours. Controls are scoped by account,
family, profile and reminder ID and merged atomically to preserve concurrent
changes. Saving updates the current profile's Island activities; activities on
another device reconcile when that app next syncs. This does not remotely remove
an already delivered notification or an activity on another device.

Checks cover the fixed 15-minute interval, membership, account/profile isolation,
cancellation, repeated snoozes, midnight, given/skipped suppression and frontend
activity reconciliation. Native compilation runs in the iOS release workflow.
