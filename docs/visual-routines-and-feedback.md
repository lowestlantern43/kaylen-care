# Visual routines and family feedback

The app dashboard has a Visual routine tile. Each care profile has its own
sequence of up to 12 picture cards, with custom words and built-in pictures for
food, drink, play, washing, dressing, school, home, bedtime, toileting, quiet time,
reading and outside. Carers, parents and owners with write access can save,
reorder, advance and restart the routine. Viewers can show the saved routine.
Progress is shared through the API; reopening the board loads the latest saved
state. Conflicting saves return a reload message instead of overwriting another
carer's changes. Card completion does not create diary entries.

Cancellation feedback is optional and appears when a signed-in subscription owner
next uses or returns to FamilyTrack after Stripe has synced a scheduled or
completed cancellation. It is also available when subscription access has ended.
The prompt asks for a reason and/or suggestions and can always be closed. A saved
decline or response prevents another prompt for the same cancellation period.
People who never return will not see it. This does not change Stripe's hosted
cancellation screens or send messages to former subscribers.

The owner website has an Admin > Feedback tab and Family feedback quick action.
An admin can publish an optional in-app question to all accounts or one account
by email, close a request, refresh responses and filter cancellation feedback
from requested suggestions. Requests expire after 30 days. General requests have
a seven-day cooldown per account after a response or decline. The newest
applicable request is used; older requests do not stack up. Feedback uses the
signed-in account and is visible to platform admins; it is not anonymous.

The admin controls have been added to FamilyTrack-Web-Owner; API changes and
migration 025 are also prepared in FamilyTrack-Privacy-Backend. These changes are
local and require the app, owner website and backend releases. No request has
been published to customers and no live database migration has been run.

Validation: iOS build and companion checks, owner website build, routine move
checks and API tests covering family membership, profile boundaries, roles,
view-only access, conflicting saves, feedback ownership, admin restrictions,
length validation, dismissal and repeat suppression. Database tests use mocked
queries; real database and device checks remain part of release verification.
