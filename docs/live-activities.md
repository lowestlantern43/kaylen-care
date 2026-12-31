# Food and drink Live Activities

Food and drink reminders can display their final 30 minutes as an ActivityKit
countdown in the Dynamic Island and on the Lock Screen. The visible content is
generic (food or drink); it does not copy names, care notes or diagnoses into the
Live Activity. Normal notification previews still follow the existing reminder
content and iPhone notification settings.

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
