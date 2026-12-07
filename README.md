# Marble Finances

### Visual personal finance & portfolio tracker featuring a zoomable marble-stack canvas, portfolio analysis charts, month-to-month comparisons, and local-first persistence.

[![Deploy to GitHub Pages](https://github.com/zelenia-labs/marble-finances/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/zelenia-labs/marble-finances/actions/workflows/deploy-pages.yml)
[![Angular](https://img.shields.io/badge/Angular-22.x-DD0031.svg?style=flat-square&logo=angular)](https://angular.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6.svg?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![NgRx Signals](https://img.shields.io/badge/State-NgRx%20Signals-orange.svg?style=flat-square)](https://ngrx.io/guide/signals)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

## The Concept

Inspired by our original FigJam board, Marble Finances represents your portfolio as physical **marble stacks** on an infinite, zoomable canvas. This physical metaphor gives you an immediate visual sense of asset distribution, scale, and net worth evolution over time.

## Key Features

| Feature | Description |
| :--- | :--- |
| **SVG Marble Visualization** | High-performance SVG marble stacks grouped into hierarchical blocks (**Viginti** 20×, **Deca** 10×, **Penta** 5×, and single marbles) with configurable marble scale (`$`) and threshold rounding. |
| **Zoomable Canvas & Floating Dock** | Pan and zoom across month boards with auto-hiding zoom controls, unified top navigation, a Timeline drawer, and a quick-read Floating Dock for the focused month. |
| **Month Boards & Past-Month Locking** | Track asset categories, monthly cash flow, net worth summaries, and per-month **Action Items**. Past months are automatically locked to prevent accidental edits and can be unlocked/locked on demand. |
| **Comparison Engine** | Compare any two months side-by-side to inspect category changes, Month-to-Month (MtM), and Year-to-Date (YtD) performance. |
| **Portfolio Analysis & Projections** | Full-screen Portfolio Analysis view with a stacked **Composition Area Chart** and a **Value & Projections** chart featuring configurable low/high growth bounds, projection horizon, and custom HTML tooltips. |
| **History & Revert** | Persistent change history feed with save-status tracking and one-click revert to previous portfolio states. |
| **Local-First Persistence & Backups** | Automatic `localStorage` persistence, schema-validated JSON import with an interactive Import Guide, `YYYYMMDD`-prefixed JSON backup exports, demo data mode, and unsaved-changes confirmation on unload. |

## Tech Stack

- **Framework**: [Angular 22](https://angular.dev) (Standalone components, Zoneless change detection, `@defer` lazy-loaded modals and panels)
- **State Management**: [@ngrx/signals](https://ngrx.io/guide/signals) & Angular Signals
- **Styling**: [Tailwind CSS 4](https://tailwindcss.com)
- **Charts**: [Chart.js 4](https://www.chartjs.org/) via [ng2-charts](https://valor-software.com/ng2-charts/)
- **Testing**: [Vitest](https://vitest.dev/) (Unit & Coverage) + [Playwright](https://playwright.dev/) & [axe-core](https://github.com/dequelabs/axe-core) (E2E & Accessibility)
- **Security**: Angular `autoCsp` and Subresource Integrity (SRI) enabled for production builds

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v24 LTS or later)
- [pnpm](https://pnpm.io/) (v12+)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/zelenia-labs/marble-finances.git
   cd marble-finances
   ```

2. **Install dependencies**
   ```bash
   pnpm install
   ```

3. **Start the development server**
   ```bash
   pnpm run start
   ```

Navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Deployment (GitHub Pages)

The repository includes a GitHub Actions workflow ([`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)) that automatically builds and deploys the application to GitHub Pages on every push to `main`.

To generate a GitHub Pages build locally with the `/marble-finances/` base path:

```bash
pnpm run build:gh-pages
```

The compiled static bundle is output to `dist/marble-finances/browser`.

> **Repository Setup**: In GitHub under **Settings → Pages**, set **Source** to **GitHub Actions** to enable automated deployments.

## Design Philosophy

Marble Finances follows a **Warm Minimalism** approach defined in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md):
- **Physical Metaphor**: Assets rendered as tactile, color-coded marble stacks.
- **Deep Shadows**: Soft, diffused shadows for layers and hierarchy.
- **Rounded Aesthetics**: From pill-shaped navigation controls to heavily rounded month boards.

## Testing & Quality

We maintain code quality and accessibility through automated checks:

- **Linting**: `pnpm run lint` (ESLint & Angular ESLint)
- **Unit Tests**: `pnpm run test` / `pnpm run test:ci` (Vitest)
- **Coverage Report**: `pnpm run test:coverage`
- **E2E & Accessibility Tests**: `pnpm run test:e2e` (Playwright + axe-core)
- **Production Build**: `pnpm run build`
- **Full Verification**: `pnpm run verify`

## Authors

- **Yolanda Santa Cruz**
- **Alejandro Cuba Ruiz**

---

<p align="center">
  Built by Zelenia Labs
</p>
