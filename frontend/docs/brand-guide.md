# Qubira V4 brand guide

## Identity

The Qubira mark is an angular, open-loop Q built from a measured octagonal frame and a single diagonal tail. The geometric silhouette signals technical precision and forward progress without relying on common AI, education, or competition pictograms.

## Palette

| Token | Value | Use |
| --- | --- | --- |
| Violet | `#8B7CFF` | Primary mark and primary actions |
| Blue | `#5B8CFF` | Midpoint of the brand gradient |
| Cyan | `#45D6E8` | Gradient highlight and focused accent |
| Canvas | `#090B10` | Primary dark background |
| Surface | `#121824` | Panels and cards |
| Text | `#F4F6FC` | Primary dark-background wordmark |

Use the violet-to-blue-to-cyan gradient only for the primary mark. The white and dark logo files are single-color alternatives for constrained contexts.

## Typography

- Wordmark: bold uppercase sans-serif, with approximately `0.16em` tracking. The SVG asset uses a system sans fallback for broad compatibility.
- Product headings: Geist Sans, semibold or bold, with compact tracking.
- Body: Geist Sans, regular weight and readable line-height.
- Code and technical identifiers: Geist Mono.

## Variations and placement

- `public/brand/logo-primary.svg`: primary horizontal logo for dark surfaces.
- `public/brand/logo-symbol.svg`: transparent standalone mark.
- `public/brand/logo-white.svg`: monochrome white logo for dark/high-contrast surfaces.
- `public/brand/logo-dark.svg`: gradient mark with dark wordmark for light surfaces.
- `public/brand/app-icon.svg`: square application tile.
- `public/favicon.svg`: compact browser mark; the app-router icon is kept in sync.
- `QubiraLogo` and `QubiraIcon`: centralized responsive React brand components.

Keep clear space around the mark at least equal to one quarter of its displayed width. Use the complete horizontal logo at 120px or wider; use the standalone symbol below that width. The symbol should not be displayed below 20px.

## Do

- Preserve the SVG aspect ratio and use the provided variants.
- Use the gradient logo on neutral dark or light surfaces.
- Use the white logo when a monochrome mark is needed on dark surfaces.
- Use the dark logo when a monochrome wordmark is needed on light surfaces.

## Avoid

- Recoloring, stretching, rotating, outlining, or adding effects to the mark.
- Placing the dark wordmark on a dark background or the white wordmark on a light background.
- Adding a new symbol beside the official Q mark.
- Reconstructing the mark with plain text or a generic icon.
