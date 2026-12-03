# anyforyou

A generative botanical artwork — a midnight bouquet of flowers that grows and blooms from darkness. A personal digital gift with no interface, no text, and no interaction required.

## Live website

https://iaintsurya.github.io/anyforyou/

## Technology stack

- **Vite** — build tool and dev server
- **React 19** — UI layer (renders the canvas container only)
- **TypeScript** — type-safe source
- **Three.js (r187)** — genuine 3D botanical rendering (WebGL)
- **GitHub Actions** — CI/CD: TypeScript check, production build, deploy to GitHub Pages
- **GitHub Pages** — production hosting (https://iaintsurya.github.io/anyforyou/)

## Flower-generation architecture

The artwork is built from small, focused modules under `src/`:

- `config.ts` — palette, deterministic RNG, easing functions, animation timeline, flower recipes (rose, daisy, blossom, star, cluster, bud) and desktop/mobile compositions
- `geometry/petal.ts` — tapered curled petal ribbons, leaf geometry, tapered curved stem tubes (all Three.js BufferGeometry)
- `flowers/Flower.ts` — InstancedMesh petals with per-instance colour, merged 3D centres (receptacle + stamens + anthers), per-flower bloom + idle breath
- `stems/stems.ts` — curved Bézier stems revealed from the ground up via `origPosition` vertex attribute, branches, unfolding leaves
- `artwork/Bouquet.tsx` — assembles stems/branches/leaves/buds/flowers, drives the full timeline (stars → stems → leaves → buds → blooms → idle sway)
- `atmosphere/Stars.ts` — sparse depth-twinkling star field (shader points behind the bouquet)
- `rendering/Scene3D.tsx` — Three.js renderer, soft three-point lighting, responsive desktop/mobile cameras, visibility-change pause/resume, disposal
- `fallback/SvgFallback.tsx` — static SVG bouquet for WebGL-unavailable browsers

Flowers use deterministic procedural parameters so the composition is consistent on every load. Six flower types are supported, each with variable petal count, length, width, curl, reach, elevation, colour and size.

## Animation overview

The animation begins automatically on page load:

1. **Atmosphere** — midnight background with sparse twinkling stars
2. **Stem growth** — curved stems grow upward from a shared base, each starting at a slightly different time
3. **Leaf emergence** — leaves unfold along stems and branches
4. **Bud formation** — buds appear at branch tips
5. **Blooming** — flowers open progressively, taller ones first, with organic easing
6. **Idle** — gentle stem sway, leaf movement, and petal breath continue indefinitely

Respects `prefers-reduced-motion` (static bouquet with gentle transitions). Falls back to SVG when WebGL is unavailable.

## Local development

```bash
npm install
npm run dev        # http://localhost:5173/
npm run build      # production build to dist/
npx tsc --noEmit   # type check
```

## Deployment

Push to `main` triggers the GitHub Actions workflow (`.github/workflows/deploy.yml`), which runs TypeScript checks, builds with Vite (`base: /anyforyou/`), and deploys to GitHub Pages.

Repository: https://github.com/iaintsurya/anyforyou (public)
Live site: https://iaintsurya.github.io/anyforyou/

## Design constraints

The only visible text in the deployed artwork is the tiny `with love` signature at the top centre. There is no landing page, navigation, buttons, paragraphs, or replay control. The bouquet remains on screen indefinitely with subtle natural movement.
