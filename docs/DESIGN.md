# Dynamic Campaign Platform — Design

Single deployment (Vercel frontend + Render backend + MongoDB Atlas) reused for
multiple brands (ISKCON Ujjain, INSPIRE Help, future orgs). Everything that used
to be hardcoded is now configured per campaign in the admin panel. Campaigns are
shared via their direct link (`/campaign/:id`), which renders with that
campaign's brand.

Payments are QR/UPI only. A donation is recorded as **pending** and is added to
the target (and shown publicly) **only after an admin approves** it.

## Goal types

A campaign has a `goalType`:

- `amount` (default, legacy): target is a rupee amount.
- `quantity`: target is a count of units (e.g. "Gita") with a price per unit.
  - `unitLabel`, `unitPrice`, `targetUnits`.
  - `targetAmount` is auto-derived as `targetUnits * unitPrice`.
  - Donor buys N units, or (when `allowCustomAmount`) pays any amount.
  - On approval both `collectedAmount` and `collectedUnits` increase.
  - Progress is shown in units for quantity campaigns, rupees otherwise.

## Branding (per-campaign override, default = global brand)

A global default brand is stored in `Settings` under key `brandDefault`
(seed = ISKCON Ujjain). Each campaign may override any of:
`name`, `logo`, `email`, `phone`, `address`. Blank falls back to the default.
Colors, quotes and the marquee stay fixed.

The resolved brand threads through the page header/footer **and every
donor-facing message**: the share text, the QR/WhatsApp message, the email
receipt (from name, footer, contact), and the thank-you page.

## Donor photo

- Optional photo uploaded by the donor when submitting a QR donation
  (public `POST /upload`, image-only, size-limited).
- Admin can upload/replace/delete a photo in the Pending list and in a per
  campaign **View Donors** list.
- The campaign page donor wall shows name + photo for **approved** donations
  only, deduped by name (latest non-empty photo per name).

## Backward compatibility

Every new field has a safe default. Existing campaigns are `goalType: amount`
with empty `branding`, so they behave exactly as before.

## Data model additions

- `Campaign`: `goalType`, `unitLabel`, `unitPrice`, `targetUnits`,
  `collectedUnits`, `allowCustomAmount`, `branding { name, logo, email, phone,
  address }`.
- `Donation`: `units`, `photoUrl`.
- `Settings`: `brandDefault` value object.
