# Food and drink Live Activities

Food and drink reminders can display their final 30 minutes as an ActivityKit
countdown in the Dynamic Island and on the Lock Screen. The visible content is
labelled by profile: initials and a consistent colour in the compact Island,
and the profile name in the expanded Island and Lock Screen. Scheduled medication
reminders also show the saved medicine and dose, with a link to check the current
diary status. Care notes and diagnoses are not copied into the activity.

Medication activities use the existing scheduled-dose reminder checks, exclude
as-needed medicines, and clear on app sync when the matching dose is given or
skipped. They appear at the scheduled time, with a 20-minute delivery window.
The new native client registers ActivityKit capability version 2. Older clients
continue receiving ordinary medication notifications so their food/drink-only
layout cannot mislabel a medicine as food. Medication activities have higher
display relevance than food/drink timers.

Automatic start while FamilyTrack is closed requires iOS 17.2 or later, Live
Activities allowed in iPhone Settings, an ActivityKit push-to-start token,
configured APNs credentials, and the matching backend release. Dynamic Island
presentation is available only on supported iPhones; the Lock Screen layout
provides the other presentation. Existing notification permission and opt-out
choices remain in effect. ActivityKit uses its own token, not the normal APNs
device token. Invalid ActivityKit delivery falls back to an ordinary reminder.

The app also reconciles countdowns while in the foreground: within the final
30-minute window it can start a missing activity; updated, cancelled, logged-again
or elapsed reminders are ended when the app next syncs. Logout and widget-cache
clearing end all food/drink activities on that device. Food and drink remain
separate, with the system selecting the visible Island activity if both are
active.

The native timer updates without per-second server pushes. A stale date changes
the display to “Due now” at the chosen time. This implementation does not yet
register per-activity update tokens for remote end events: an activity whose
time passes or whose reminder is cancelled on another device is fully removed
on the next app sync, or can be dismissed by the person. It does not silently
pretend background cancellation has been delivered.

The existing reminder scan runs every five minutes, so its start push is not an
exact alarm. iOS may delay or suppress push delivery. Test on a signed physical
iPhone with the app foregrounded, backgrounded and terminated; verify permission
denial, logout, cancellation, new food/drink logs and failed network delivery.

Validation scripts: `npm run test:live-activities` and
`npm run test:notifications`. Native Swift compilation must run on the Mac CI
runner. The server changes must be deployed separately from the TestFlight app.
