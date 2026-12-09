# WadaLink UI Design Guide

## Purpose

This guide defines the visual language and reusable UI rules for the WadaLink mobile application and admin interface. All team members should follow these standards when creating or modifying screens.

Last reviewed against the local implementation: **3 December 2026**.

The shared tokens below apply to both interfaces. React Native component names and authentication layouts refer to the mobile app. The app uses the supplied brand and AI symbols through `BrandSymbol` and `AISearchSymbol`; general interface icons still use Material Icons through the shared `Icon` component.

## Color palette

| Purpose | Color |
|---|---|
| Primary blue | `#004AC6` |
| Dark primary | `#003EA8` |
| Light primary | `#DBE1FF` |
| Secondary teal | `#006A63` |
| Light teal | `#99EFE5` |
| AI cyan | `#06B6D4` |
| Dark navy | `#0F172A` |
| App background | `#F4F8FC` |
| Card surface | `#FFFFFF` |
| Light surface | `#F1F6FA` |
| Primary text | `#131B2E` |
| Secondary text | `#434655` |
| Muted text | `#737686` |
| Border | `#E2E8F0` |
| Success | `#16A34A` |
| Warning | `#F59E0B` |
| Danger | `#DC2626` |

### Color usage

- Use blue for main actions such as Continue, Submit, Book, and Save.
- Use teal for verified providers, trusted accounts, and completed states.
- Use cyan only for AI features, smart matching, and recommendations.
- Use orange for urgent requests and warnings.
- Use green for available equipment and successful actions.
- Use red for errors, destructive actions, and cancelled states.
- Use navy for important information panels and highlighted areas.
- Avoid random colors and avoid using multiple strong accents in one component.

## Typography

Use Inter throughout the application.

| Style | Size | Usage |
|---|---:|---|
| Display | 32–40px | Landing-page hero headings |
| Large heading | 28px | Main screen titles |
| Medium heading | 22px | Section headings |
| Small heading | 18px | Card headings |
| Body large | 16px | Important descriptions |
| Body medium | 14px | Normal content |
| Body small | 12px | Helper text |
| Labels | 11–14px | Form labels and badges |

Use bold or semibold headings and regular-weight body text. Keep line height comfortable and avoid long unbroken paragraphs on mobile screens.

On mobile, use the semantic variants in the shared `Text` component and the `typography` tokens in `theme.ts`. For custom text, use the weight-specific `fontFamily` tokens (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, and `Inter_700Bold`) rather than relying on `fontWeight` alone. Admin typography is configured in `admin/src/index.css`.

## Spacing system

Use a 4/8-point spacing system:

- `4px`: tiny gaps
- `8px`: icon and label spacing
- `12px`: compact spacing
- `16px`: normal screen padding
- `20px`: section spacing
- `24px`: major component spacing
- `32px`: large separation
- `48px`: page-level spacing

Use approximately `16px` horizontal padding on mobile screens.

## Reusable components

Use the shared components before creating new ones:

- `Button`
- `Card`
- `Text`
- `Input`
- `FormInput`
- `ScreenHeader`
- `StatusBadge`
- `Avatar`
- `SectionHeader`
- `LoadingState`
- `ErrorState`
- `Icon`
- `Chip`
- `Stepper`
- `Rating`
- `BottomSheet`
- `FormError`
- `ImageAttachmentsPicker`
- `FeaturePage`

Use the authentication-specific `AuthLayout` and `AuthActions` components for the shared authentication presentation and paired Login/Register controls. These live in `mobile/src/features/auth/components/`.

Do not create custom buttons or text styles inside individual screens unless there is a documented reason.

## Button rules

- Primary: blue fill with white text.
- Secondary: light blue fill with blue text.
- Outline: transparent fill with a visible border.
- Ghost: transparent fill with blue text.
- Danger: light red fill with red text.
- AI: teal-to-cyan gradient.
- Minimum touch height: `48px`.
- Shared `Button` sizes `sm`, `md`, and `lg` all retain the `48px` minimum height; padding and label/icon sizes change their visual emphasis.
- Standard radius: `12px`.
- Login and Register buttons must have identical dimensions.
- The paired authentication actions use translucent treatments over photography through `AuthActions`; this is an intentional exception to the standard solid button fills.
- Use one visually dominant primary action per screen.

## Card rules

- Use a white card surface on the light blue app background.
- Use a light gray-blue border.
- Standard radius: `16px`.
- The shared `Card` uses the subtle `shadow.sm` elevation by default; selected cards use `shadow.md`. Avoid adding stronger one-off shadows to ordinary content cards.
- Selected cards use a `2px` blue border. Add a clear selected-state icon or label in the card content; the shared component does not supply one automatically.
- Dark cards use navy backgrounds with white or light text.
- AI cards use a faint cyan tint and a `4px` cyan left edge through `variant="ai"`.

## Image guidance

Images should communicate a function or scenario, not fill empty space.

- Landing page: three photographic slides covering local services, equipment rentals, and service requests, with readable overlay copy and shared authentication actions.
- Equipment screens: actual equipment photos.
- Provider cards: profile photos or initials fallback.
- Equipment details: larger equipment gallery image.
- Empty states: small meaningful illustrations where useful.

Login and registration use the photographic authentication background with translucent controls. Keep the subject visible and ensure forms remain readable and scrollable with the keyboard open. Avoid decorative images on settings and data-heavy screens.

`AuthLayout` uses a transparent glass panel over the supplied technician photograph: a subtle dark blur, low-opacity surface highlights, a fine translucent border, and white text. Inputs, account choices, and buttons use transparent fills through `GlassFormContext`. Preserve readable labels, validation, and selected states over the photo; do not restore an opaque white form card. Android blur uses a shared `BlurTargetView`, with a translucent fallback on older devices. `photographic={false}` retains a plain app-background presentation.

Registration shows **Customer** and **Provider** account choices directly above the fields. Explain each role, show the selected state with a radio indicator as well as color, allow the choices to wrap on small screens, and preserve entered fields when the user changes role. Provider service selection appears only for Provider accounts.

## Mobile usability

- Minimum touch target: `44–48px`.
- Keep paragraphs short and scannable.
- Avoid placing more than two primary actions together.
- Show form errors directly below the related field.
- Use pressable information buttons instead of hover-only interactions.
- Ensure text and icons have sufficient contrast.
- Test on small and large Android screens.
- Support keyboard visibility and scrolling on all forms.
- Do not rely on color alone to communicate status; include text or icons.

## Recommended screen structure

```text
Screen background
 ├── Header
 ├── Page title and short description
 ├── Main content cards
 ├── Primary action
 └── Bottom spacing
```

## Feature-specific accents

| Feature | Recommended accent |
|---|---|
| Service request | Primary blue |
| Verified provider | Teal |
| AI classification and matching | Cyan |
| Available equipment | Green |
| Urgent request | Orange |
| Error or destructive action | Red |
| Account/profile information | Navy and teal |

## Implementation checklist

Before submitting a new screen, confirm:

- Shared theme colors are used instead of arbitrary hex values.
- Shared typography components are used.
- Buttons have consistent dimensions and accessible labels.
- Cards use the standard radius and border treatment.
- Empty, loading, error, and success states are included.
- All text fits on small screens without clipping.
- Images have a meaningful purpose and a fallback.
- The screen works with the keyboard open.
- The screen has been tested on an Android emulator.

## Source of truth

The implementation source of truth is:

```text
mobile/src/constants/theme.ts
mobile/src/components/ui/
mobile/src/components/common/
mobile/src/features/auth/components/
admin/src/index.css
```

Use the mobile theme or admin CSS variables before adding a new one-off color.

For the current onboarding composition and slide assets, consult `mobile/src/features/auth/screens/LandingScreen.tsx`. For icon names and rendering, consult `mobile/src/components/ui/Icon.tsx`.

Landing slides use a 600ms eased crossfade between mounted local images when a slide indicator is selected. Rapid selections interrupt the previous transition; reduced-motion preferences disable the fade. Login and registration controls remain stationary and usable during the transition.

The service and booking SVGs supplied in `WadaLink-Service-and-Booking-Icons.zip` are preserved in `mobile/assets/icons/`. Their exact paths are mapped in `suppliedIconPaths.ts` and rendered by `CustomLineIcon` with semantic theme colors. These cover service categories, request cards, booking calendars, equipment reservations, location, the customer navigation tabs, and the add action. Prefer these supplied drawings over the earlier hand-drawn equivalents for the same concepts.

## Current image generation guide

Use this section when creating or replacing WedaLink visual assets. Any supplied UI examples are inspiration only. Do not copy, trace, reuse, or upload their images, people, logos, screenshots, or watermarks. Generate original commercial photography-style images that support the task and work well behind a mobile interface. The prompts are creation guidance, not evidence of how each existing asset was produced.

### Assets currently used by onboarding and authentication

| Placement | Local asset |
|---|---|
| Local-services onboarding slide | `mobile/assets/generated-service-connection.jpg` |
| Equipment-rental onboarding slide | `mobile/assets/generated-rental-tools.png` |
| Service-request onboarding slide | `mobile/assets/generated-cleaning-service.png` |
| Photographic authentication background | `mobile/assets/generated-login-technician.png` |

Preserve asset references deliberately when replacing images. Superseded landing and marketplace artwork has been removed; use the active assets listed above.

The supplied `WadaLink-Complete-Visual-Assets.zip` also provides:

- `mobile/assets/categories/`: category artwork used by rental browsing, including Transport.
- `mobile/assets/states/`: illustrations for empty results, bookings, messages, submission confirmation, and errors. `StateArtwork` keeps their sizing consistent; accompanying text carries their accessible meaning.
- Unused example product photography is not bundled. Live equipment images come from the listing, with a clear missing-photo fallback; do not substitute sample imagery for an owner's actual equipment.
- `mobile/assets/vectors/`: supplied SVG originals. `BrandSymbol` and `AISearchSymbol` render the symbol paths with `react-native-svg`; adjacent text remains native Inter text for readability and scaling. Unused saved-item and offline illustrations have been removed. The bell artwork in `states/urgent.png` is used by the shared `Icon` wrapper for notification bells, retaining its original colors; unread notification rows keep their distinct unread indicator.

### Master image prompt

Use this prompt as the base for every new WedaLink image:

```text
Create an original, high-end commercial lifestyle photograph for the WedaLink mobile rental marketplace. Show a believable home-service or equipment-rental moment with natural people, authentic tools, realistic materials, and a clean contemporary home or workshop. The mood is trustworthy, calm, helpful, and modern. Use soft daylight, subtle blue and teal accents with restrained warm highlights, realistic skin and hands, accurate tools, and premium editorial composition. Design for a 9:16 mobile screen: keep the main subject clear, leave intentional copy-safe negative space, use a strong focal point, and make the crop work in both cover and card layouts. No text, no UI, no app screens, no logos, no brand marks, no watermark, no copied composition, no distorted hands, no extra fingers, no unsafe behavior, no exaggerated glamour, no cartoon style, no artificial plastic surfaces.
```

### Required image prompts

Use the master prompt plus one of these scene directions. Generate each asset as a separate original image.

**Landing / service connection — current asset: `mobile/assets/generated-service-connection.jpg`**

```text
Show a friendly uniformed technician meeting a homeowner at a bright contemporary home entrance, with a compact tool case visible but not dominant. Portrait 9:16 composition, subject placed slightly to the lower-right, clean negative space in the upper-left for the WedaLink logo and short headline, natural eye contact, warm trustworthy interaction, realistic commercial photography.
```

**Service discovery — `mobile/assets/generated-cleaning-service.png`**

```text
Show a professional home-service worker carefully completing a helpful household task in a tidy modern room, with the homeowner nearby or represented through the lived-in environment. Portrait 9:16 composition, clear service action, copy-safe space near the top, realistic tools and surfaces, welcoming natural daylight, premium marketplace photography.
```

**Equipment rental — `mobile/assets/generated-rental-tools.png`**

```text
Show a clean rental-store workbench with well-maintained drills, pressure washers, ladders, safety gear, and hand tools arranged in a realistic, organized way. Include one provider handover moment only if it improves the story. Portrait 9:16 composition, visible equipment variety, clear availability-friendly layout, neutral workshop background, realistic materials and soft daylight.
```

**Login and registration background — `mobile/assets/generated-login-technician.png`**

```text
Show a skilled home-repair technician kneeling beside an open tool case in a real residential interior, photographed from a respectful medium distance. Portrait 9:16 full-screen background, keep the center and upper-middle calm enough for a translucent glass login or registration panel, subject positioned toward the lower-right or side, darker edge contrast for readable white controls, realistic commercial photography, no text or logos.
```

### Current icons and custom-icon goal

The current shared `Icon` component wraps `MaterialIcons` from `@expo/vector-icons`. Use that wrapper and its `IconName` type for general interface controls. Use the supplied `BrandSymbol` for authentication branding and `AISearchSymbol` for the home screen's task prompt. Do not introduce another general icon family or use emoji as interface icons.

`CustomLineIcon.tsx` now provides original SVG service-category, information, and location symbols through the shared `Icon` wrapper. These use a transparent 24-unit canvas, 2-unit strokes, rounded caps and joins, and the caller's semantic theme color. Category tiles, request cards, and service-selection forms share the mappings in `categoryIcon.ts`; add explicit mappings for new services rather than reusing a generic wrench. Unmapped services use a neutral service-toolbox symbol. Category and request icon containers use white or light neutral surfaces with subtle borders, keeping blue for the symbol itself. Other general interface controls still use Material Icons until migrated.

Use the following prompt as direction when extending the custom family, preserving semantic names, accessible labels on controls, and legibility at small sizes.

Icons must be original vector-style UI symbols, not emoji and not copied brand icons:

```text
Design a cohesive custom icon family for the WedaLink mobile rental marketplace: service request, AI search, verified provider, equipment rental, calendar booking, secure payment, location, chat, quote, repair tools, return equipment, and account. Use a simple rounded geometric line style with 2px strokes, consistent optical weight, rounded joins, and compact silhouettes that remain clear at 20–24px. Primary color #004AC6, trusted state #006A63, AI state #06B6D4, warning #F59E0B, error #DC2626. Provide monochrome and accent variants on transparent background. No emoji, no text, no gradients inside icons, no shadows, no watermark, no platform-specific glyphs.
```

### Image and icon implementation rules

- Use generated assets from `mobile/assets/` and never use the supplied example screenshots as production assets.
- Keep login and registration controls above the image using translucent glass surfaces, readable contrast, and no opaque white card blocking the background.
- Use images to explain a service, build trust, or identify equipment; do not decorate dense forms.
- Keep key copy and controls out of the image focal point and apply a subtle gradient overlay when needed.
- Use `accessibilityLabel` for meaningful images and mark decorative images appropriately.
- Provide loading, error, and local fallback states for remote images.
- Use the shared `Icon` wrapper consistently; never use emoji as interface icons. Adopt custom icons only through a coordinated update to the shared icon system.
- Never generate text, logos, watermarks, false certifications, unsafe service behavior, or unverified claims inside images.
- Review every generated image for hands, tools, cropping, contrast, accessibility, and cultural appropriateness before adding it to a screen.
