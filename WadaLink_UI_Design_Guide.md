# WadaLink UI Design Guide

## Purpose

This guide defines the visual language and reusable UI rules for the WadaLink mobile application and admin interface. All team members should follow these standards when creating or modifying screens.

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

Do not create custom buttons or text styles inside individual screens unless there is a documented reason.

## Button rules

- Primary: blue fill with white text.
- Secondary: light blue fill with blue text.
- Outline: transparent fill with a visible border.
- Danger: light red fill with red text.
- AI: teal-to-cyan gradient.
- Minimum touch height: `48px`.
- Standard radius: `12px`.
- Login and Register buttons must have identical dimensions.
- Use one visually dominant primary action per screen.

## Card rules

- Use a white card surface on the light blue app background.
- Use a light gray-blue border.
- Standard radius: `16px`.
- Use subtle shadows only for important or interactive cards.
- Selected cards use a blue border and clear selected-state icon.
- Dark cards use navy backgrounds with white or light text.

## Image guidance

Images should communicate a function or scenario, not fill empty space.

- Landing page: service connection illustration.
- Equipment screens: actual equipment photos.
- Provider cards: profile photos or initials fallback.
- Equipment details: larger equipment gallery image.
- Empty states: small meaningful illustrations where useful.

Avoid decorative images on login, registration, settings, and data-heavy screens.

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
admin/src/index.css
```

<<<<<<< HEAD
Update the shared theme or reusable component before adding a new one-off style.
<<<<<<< HEAD
=======
=======
Use the mobile theme or admin CSS variables before adding a new one-off color.
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1

## Current image generation guide

This is the current source of truth for WedaLink visual assets. The attached UI examples are inspiration only. Do not copy, trace, reuse, or upload the example images, people, logos, screenshots, or watermarks. Generate original commercial photography-style images that support the task and work well behind a mobile interface.

### Master image prompt

Use this prompt as the base for every new WedaLink image:

```text
Create an original, high-end commercial lifestyle photograph for the WedaLink mobile rental marketplace. Show a believable home-service or equipment-rental moment with natural people, authentic tools, realistic materials, and a clean contemporary home or workshop. The mood is trustworthy, calm, helpful, and modern. Use soft daylight, subtle blue and teal accents with restrained warm highlights, realistic skin and hands, accurate tools, and premium editorial composition. Design for a 9:16 mobile screen: keep the main subject clear, leave intentional copy-safe negative space, use a strong focal point, and make the crop work in both cover and card layouts. No text, no UI, no app screens, no logos, no brand marks, no watermark, no copied composition, no distorted hands, no extra fingers, no unsafe behavior, no exaggerated glamour, no cartoon style, no artificial plastic surfaces.
```

### Required image prompts

Use the master prompt plus one of these scene directions. Generate each asset as a separate original image.

**Landing / service connection — `mobile/assets/generated-service-hero.png`**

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

### Custom icon prompt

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
<<<<<<< HEAD
- Use a purposeful crop, readable contrast overlay, and a fallback asset when remote media is unavailable.
- Store generated assets in `mobile/assets/` with descriptive names such as `service-visit.png`.
- Never include generated text, logos, watermarks, unsafe service behavior, or unverified claims inside an image.
>>>>>>> origin/develop
=======
- Provide loading, error, and local fallback states for remote images.
- Use custom vector icons consistently; never use emoji as interface icons.
- Never generate text, logos, watermarks, false certifications, unsafe service behavior, or unverified claims inside images.
- Review every generated image for hands, tools, cropping, contrast, accessibility, and cultural appropriateness before adding it to a screen.
>>>>>>> eeb98bc74357ba3417ed9613d8c9dad6a0e13af1
