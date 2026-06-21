---
name: High-Performance Kinetic
colors:
  surface: '#051424'
  surface-dim: '#051424'
  surface-bright: '#2c3a4c'
  surface-container-lowest: '#010f1f'
  surface-container-low: '#0d1c2d'
  surface-container: '#122131'
  surface-container-high: '#1c2b3c'
  surface-container-highest: '#273647'
  on-surface: '#d4e4fa'
  on-surface-variant: '#c7c4d8'
  inverse-surface: '#d4e4fa'
  inverse-on-surface: '#233143'
  outline: '#918fa1'
  outline-variant: '#464555'
  surface-tint: '#c3c0ff'
  primary: '#c3c0ff'
  on-primary: '#1d00a5'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#4d44e3'
  secondary: '#4ae176'
  on-secondary: '#003915'
  secondary-container: '#00b954'
  on-secondary-container: '#004119'
  tertiary: '#ffb95f'
  on-tertiary: '#472a00'
  tertiary-container: '#885500'
  on-tertiary-container: '#ffd4a4'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#6bff8f'
  secondary-fixed-dim: '#4ae176'
  on-secondary-fixed: '#002109'
  on-secondary-fixed-variant: '#005321'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#051424'
  on-background: '#d4e4fa'
  surface-variant: '#273647'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-lg-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  label-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  stats-num:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 24px
    letterSpacing: -0.02em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  container-margin: 20px
  gutter: 12px
---

## Brand & Style
The design system focuses on a high-performance, professional fitness aesthetic. The personality is disciplined, energetic, and precise, targeting dedicated athletes and fitness enthusiasts who value data-driven progress. 

The style is a fusion of **Modern Minimalism** and **Glassmorphism**, utilizing deep obsidian surfaces punctuated by vibrant, high-contrast interactive elements. The interface should feel like a premium cockpit for the body—uncluttered, legible, and fast. Movement and momentum are conveyed through sleek gradients and substantial rounded corners that soften the technical edge of the data.

## Colors
The palette is engineered for high legibility in low-light environments, such as gyms or early morning runs. 

- **Primary (Indigo):** Used for primary actions, active states, and brand-heavy components like progress rings.
- **Secondary (Green):** Specifically reserved for success states, completed goals, and positive performance indicators.
- **Surface Strategy:** Backgrounds utilize a deep navy-black to provide infinite depth, while cards use a slightly lighter slate to create clear container boundaries without the need for heavy borders.
- **Status Colors:** Use Tertiary (Amber) for warnings or "streak at risk" notifications.

## Typography
This design system employs **Inter** for its exceptional legibility and neutral, systematic character. 

- **Weight Strategy:** Use Bold (700) and ExtraBold (800) for numeric data and headlines to create a strong visual hierarchy against the dark background.
- **Data Display:** For metrics (steps, heart rate, weights), use the `stats-num` style to ensure immediate recognition.
- **Labels:** Small caps or all-caps with increased letter spacing should be used for category headers to provide a structural "grid" feel to the content.

## Layout & Spacing
The system follows a strict **8px linear grid** to maintain mathematical harmony. 

- **Mobile First:** A fluid column system is used with a standard 20px side margin. 
- **Vertical Rhythm:** Use 24px (lg) spacing between distinct content sections and 8px (sm) between related elements within a card.
- **Touch Targets:** All interactive elements must maintain a minimum hit area of 44x44px, regardless of their visual size.

## Elevation & Depth
Depth is created through **Tonal Layering** and subtle **Inner Glows** rather than traditional heavy shadows.

- **Level 0 (Background):** #0F172A. The base canvas.
- **Level 1 (Cards):** #1E293B. Floating 1px subtle border (#334155) to define edges.
- **Level 2 (Modals/Popovers):** Slightly lighter slate with a 20% opacity drop shadow (Black, 40px blur, 0px offset) to simulate height.
- **Glassmorphism:** Use a 12px backdrop blur on navigation bars and top headers to maintain context of the scrollable content beneath.

## Shapes
The shape language is defined by extreme "squircle" roundedness to evoke a friendly yet modern feel.

- **Standard Radius:** 8px for small components like checkboxes or tags.
- **Container/Card Radius:** 24px (2xl) for all main content modules to create a soft, approachable framing for complex data.
- **Button Radius:** Fully rounded (Pill-shaped) for primary actions to maximize touch-friendliness and contrast with rectangular layout grids.

## Components
- **Buttons:** Primary buttons use a linear gradient from `#4F46E5` to `#7C3AED`. They should have a subtle inner glow on the top edge to appear slightly tactile.
- **Input Fields:** Semi-transparent backgrounds (Surface color at 50%) with a 1.5px border that highlights in Primary Indigo upon focus. 
- **Progress Rings:** Use a thick stroke (8-12px) with rounded caps. The track should be a dark neutral (#334155), and the progress indicator should be a vibrant gradient.
- **Charts:** Use "Sleek" Bezier curves for line charts. Avoid area fills unless they use a very low-opacity gradient (10% to 0%) to keep the UI clean.
- **Chips/Badges:** Small, high-contrast capsules with bold labels for "Workout Type" or "Intensity Level."
- **Cards:** Always use the 24px corner radius. Group related data points within cards using thin separators (#334155) rather than creating nested cards.