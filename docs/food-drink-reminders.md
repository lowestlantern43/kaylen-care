# Optional food and drink reminders

In the mobile app, open Settings > Notifications to choose separate default
intervals for food and drinks. These are personal preferences, initially three
hours for food and two hours for drinks; saving a default never starts a reminder.

When logging food or a drink, select “Remind me before the next food/drink” and
optionally change the interval. The next time is calculated from the entry's
date and time. The notification is scheduled 30 minutes before that time;
the form rejects reminders whose notification time has already passed.

The dashboard shows the remaining time. People with permission to edit logs can
open the entry using “View or cancel reminder”, untick “Keep food / drink
reminder” and save. A newer entry of the same kind for the child supersedes the
old reminder, even when the new entry has reminders switched off. Food and drink
are independent. Clinical feeding entries are excluded.

The notification goes to the person who saved the entry, subject to their
notification preferences and current family access and privacy consent.
Delivery uses the existing backend reminder scan, which runs every five minutes;
this is not an exact alarm. Push requires configured native push credentials,
notifications enabled on a device, connectivity, and the reminder scheduler
enabled on the backend. Existing email fallback preferences are respected.
Unsent reminders expire at the next food/drink time rather than arriving late.

The app and backend both need to be released for this feature. Automated checks
cover reminder timing, invalid/cancelled reminders, ownership, notification
preferences and duplicate suppression. Real-device delivery remains a release
check.
