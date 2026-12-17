# Prototype screen checklist ? 2026-12-17

This is a working comparison, not a claim of visual parity. Each row needs final 360px and 390px screenshots after implementation. Existing routes, API contracts, permissions, and status transitions remain authoritative.

| # | Prototype screen/state | Existing route or component | Visual verification |
|---|---|---|---|
| 01 | Landing — Local services | Auth/Landing | Pending final comparison |
| 02 | Landing — Equipment rentals | Auth/Landing | Pending final comparison |
| 03 | Landing — Simple requests | Auth/Landing | Pending final comparison |
| 04 | Log in | Auth/Login | Pending final comparison |
| 05 | Customer registration | Auth/Register (customer) | Pending final comparison |
| 06 | Provider registration | Auth/Register (provider) | Pending final comparison |
| 07 | Provider service picker | Auth/Register / ServicePicker | Pending final comparison |
| 08 | Provider approval pending | AccountGate | Pending final comparison |
| 09 | Suspended account | AccountGate | Pending final comparison |
| 10 | Admin mobile restriction | AccountGate | Pending final comparison |
| 11 | Explore | CustomerApp/Home | Pending final comparison |
| 12 | All service categories | Home / AllServicesModal | Pending final comparison |
| 13 | Service request — Task details | CustomerApp/CreateRequest | Pending final comparison |
| 14 | Service request — Location and time | CustomerApp/CreateRequest | Pending final comparison |
| 15 | Service request — Review | CustomerApp/CreateRequest | Pending final comparison |
| 16 | Edit service request | CustomerApp/CreateRequest | Pending final comparison |
| 17 | AI analysis | CustomerApp/AIResult | Pending final comparison |
| 18 | Provider matches | MatchingProviders | Pending final comparison |
| 19 | Public provider profile | PublicProviderProfile | Pending final comparison |
| 20 | Compare quotations | QuotationComparison | Pending final comparison |
| 21 | Accept quotation sheet | QuotationComparison / acceptance modal | Pending final comparison |
| 22 | Booking confirmation | BookingConfirmation | Pending final comparison |
| 23 | Bookings | CustomerTabs/Jobs | Pending final comparison |
| 24 | Service job details | JobDetail | Pending final comparison |
| 25 | Customer account | CustomerTabs/Profile | Pending final comparison |
| 26 | Rentals marketplace | CustomerTabs/Rentals | Pending final comparison |
| 27 | Rental filters | EquipmentCatalog / filter controls | Pending final comparison |
| 28 | Equipment details | EquipmentDetail | Pending final comparison |
| 29 | Rental request — Dates | EquipmentDetail | Pending final comparison |
| 30 | Rental request — Handover | EquipmentDetail | Pending final comparison |
| 31 | Rental request — Review | EquipmentDetail | Pending final comparison |
| 32 | Rental request sent | EquipmentDetail | Pending final comparison |
| 33 | Customer reservations | Reservations | Pending final comparison |
| 34 | Customer reservation details | Reservations / selected rental | Pending final comparison |
| 35 | Provider Home | ProviderTabs/Home | Pending final comparison |
| 36 | Find jobs | ProviderTabs/Jobs / Find jobs | Pending final comparison |
| 37 | My jobs | ProviderTabs/Jobs / My jobs | Pending final comparison |
| 38 | Available job details | JobDetail | Pending final comparison |
| 39 | Create quotation | QuotationSubmission | Pending final comparison |
| 40 | Review quotation | QuotationSubmission | Pending final comparison |
| 41 | Quotation submitted | QuotationSubmission | Pending final comparison |
| 42 | Active job workspace | ActiveJob | Pending final comparison |
| 43 | Your equipment | ProviderTabs/Equipment | Pending final comparison |
| 44 | Provider equipment details | EquipmentDetail | Pending final comparison |
| 45 | Add/edit equipment — Basics | EquipmentForm | Pending final comparison |
| 46 | Add/edit equipment — Pricing | EquipmentForm | Pending final comparison |
| 47 | Add/edit equipment — Handover | EquipmentForm | Pending final comparison |
| 48 | Fleet reservations | Reservations | Pending final comparison |
| 49 | Provider reservation details | Reservations / selected rental | Pending final comparison |
| 50 | Reservation action sheets | Reservations / ConfirmationSheet | Pending final comparison |
| 51 | Provider profile | ProviderTabs/Profile | Pending final comparison |
| 52 | Approved service scope | Profile / Services | Pending final comparison |
| 53 | Propose a service category | Profile / CategoryProposalForm | Pending final comparison |
| 54 | Inbox / Messages | CustomerTabs/Messages; ProviderTabs/Messages | Pending final comparison |
| 55 | Conversation | Chat | Pending final comparison |
| 56 | Notifications | Notifications | Pending final comparison |
| 57 | Edit personal details | Profile / Account | Pending final comparison |
| 58 | Edit provider details | Profile / Services | Pending final comparison |
| 59 | Notification preferences | Profile / NotificationPreferences | Pending final comparison |
| 60 | Service job review | Reviews (requestId) | Pending final comparison |
| 61 | Equipment rental review | Reviews (reservationId) | Pending final comparison |
| 62 | Location picker | Header location picker ? gap | Pending final comparison |
| 63 | Cancellation and sign-out confirmations | Profile; JobDetail; Reservations / ConfirmationSheet | Pending final comparison |

## Current limitations

- Native iOS verification needs an iOS runtime; this workspace currently has Android emulators.
- Hosted backend schema is behind current auth models; verification must use the isolated local fixture API.
- Header city/suburb selection needs a defined effect on existing API filtering before presenting it as a functional location filter.
- Backend suites and type checks do not demonstrate visual equivalence.
