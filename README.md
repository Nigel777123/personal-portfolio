# #19 Nigel Fernandes — Personal Portfolio

An F1-inspired, dark-mode-first developer portfolio engineered for high-performance interfaces. Built with React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, and Lenis smooth scrolling.

## Features

- **Formula 1 Telemetry UI:** Interactive `SpeedometerHUD`, `RpmShiftLights`, custom `TelemetryCursor`, and `SideNavRail` synchronized to scroll velocity and position via `F1ScrollContext`.
- **Scroll-Driven Atmosphere:** WebP frame-scrubbed `HeroVideoBackdrop` (with toggleable playback and HUD visibility controls in the navbar), `RaceAtmosphereBackdrop`, and `F1DataDustBackground`.
- **Fluid Smooth Scrolling:** Powered by `lenis/react` synchronized directly with Framer Motion's `frame.update` loop, with full `prefers-reduced-motion` support.
- **Code-Split Sections:** Lazy-loaded `About`, `Projects`, `Experience`, and `Contact` sections with scroll-linked transitions.
- **Built-In Admin Panel (`/admin`):** Dedicated admin interface (`AdminApp`) for managing Projects, Experience, and Contact Transmissions.
- **Production Caching & SPA Routing:** Pre-configured `vercel.json` with SPA rewrites and immutable cache headers for frame sequences and static assets.

## Tech Stack

- **Framework:** [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vite.dev/)
- **Styling:** [Tailwind CSS v4](https://tailwindcss.com/)
- **Animation & Scroll:** [Framer Motion](https://www.framer.com/motion/) + [Lenis](https://lenis.darkroom.engineering/)
- **Icons:** [Lucide React](https://lucide.dev/)
- **Linting:** ESLint + `typescript-eslint`

## Project Structure

```text
├── public/
│   ├── frames/           # Desktop & mobile WebP frame sequences
│   └── F1.webp           # Site icon & visual assets
├── src/
│   ├── admin/            # /admin dashboard (login, projects, experience, transmissions)
│   ├── components/
│   │   ├── hud/          # SpeedometerHUD, RpmShiftLights
│   │   ├── layout/       # Navbar, Footer, SideNavRail, video & atmosphere backdrops
│   │   ├── sections/     # Hero, About, Projects, Experience, Contact
│   │   └── ui/           # TelemetryCursor, TelemetryGauge, MagneticButton, TrackMapLogo
│   ├── config/           # Lenis scroll configuration
│   ├── context/          # F1ScrollContext
│   ├── data/             # Portfolio content (projects, experience, skills, social, navigation)
│   ├── hooks/            # Custom hooks (scroll metrics, active section, typing effect, magnetic)
│   └── providers/        # SmoothScrollProvider
└── vercel.json           # Vercel SPA rewrites & immutable asset caching
```

## Quick Start

### Prerequisites

- Node.js 20+ and npm

### Local Development

```bash
git clone https://github.com/Nigel777123/personal-portfolio.git
cd personal-portfolio
npm install
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build for production |
| `npm run lint` | Run ESLint across the codebase |
| `npm run preview` | Preview the production build locally |

## Customization

- **Identity & Metadata:** Update `index.html`, `src/components/sections/Hero.tsx`, and `src/components/layout/Footer.tsx`.
- **Portfolio Content:** Edit `src/data/projects.ts`, `src/data/experience.ts`, `src/data/skills.ts`, `src/data/social.ts`, and `src/data/navigation.ts`.
- **Theme & Tokens:** Adjust typography, colors, and utility tokens in `src/index.css`.

## Deployment

This project is ready for zero-config deployment on [Vercel](https://vercel.com/):

1. Import the repository in Vercel.
2. Build command: `npm run build` · Output directory: `dist`.
3. `vercel.json` automatically configures SPA routing (including `/admin`) and immutable caching for `/frames/*` and `/assets/*`.
