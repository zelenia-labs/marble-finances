# Backlog & Ideas

## Backlog

- [ ] Redesign the wizard widget for importing a JSON file (how to import a JSON file).
- [ ] Populate the marbles with example data based on the data already in the application.
- [ ] Add all possible visualizations that might help with personal finance decisions and monitoring.
- [ ] Social media optimization (SEO / Open Graph / social sharing).

## Finished

- [x] Breakdown the app Angular component into smaller components (`AppHeaderComponent`, `TimelinePanelComponent`, `MonthBoardComponent`, `SummaryAddonComponent`, and `MonthlyCashFlowComponent`).
- [x] Improve the look and feel to avoid zooming too much on the months information (larger summary/cashflow/ratio typography, wider board spacing, bottom Active Month Summary dock with `Zoom In` focus action in `app.html` / `app.ts`, and updated `SummaryAddonComponent`, `MonthlyCashFlowComponent`, `MonthBoardComponent`).
- [x] Support editing month title inline (`MonthBoardComponent` editable heading) and deleting a month via a top-right corner button with confirmation dialog (`MonthBoardComponent`, `FinanceStore.promptDeleteMonth()` / `confirmDeleteMonth()`, and `Delete Month?` confirmation modal in `app.html`).
- [x] Provide a loading screen data conversion guide and explainable Marbles CSV / JSON validation engine (`PortfolioImportService`, `ImportGuideModalComponent`, and `FinancePersistenceService`).
- [x] Add Playwright E2E tests (`e2e/portfolio-workflows.spec.ts` and `playwright.config.ts`).
- [x] Add Vitest tests covering computed properties, calculations, mutations, import validation, and extracted/chart components (`finance.store.spec.ts`, `finance-calculator.service.spec.ts`, `finance-mutation.service.spec.ts`, `portfolio-import.service.spec.ts`, `import-guide-modal.component.spec.ts`, `month-board.component.spec.ts`, `portfolio-charts-modal.component.spec.ts`, and `app-header.component.spec.ts`).
- [x] Add undo functionality and sessionStorage-backed changelog with revert confirmation (`FinanceStore.undo()`, `HistoryPanelComponent`, `FinancePersistenceService`, and Revert Portfolio modal in `app.html`).
- [x] Create dummy demo data (`src/app/data/demo.data.ts` and `scripts/generate_demo.js`).
- [x] Fix the tooltip values on cashflow items.
- [x] Fix bug where hovering/clicking on a marble block to decrease/increase dollar value sometimes causes the rendered UI to stop working.
- [x] Clicking on certain asset titles doesn't work (suspected visual overlapping issue).
- [x] Optimize DOM Rendering for Visualizations. If each individual square in the "marble" visualizations is a separate DOM node, scaling up to larger net worths will create layout thrashing and performance bottlenecks. Migrating these charts to HTML5 Canvas or SVG will ensure smooth rendering and fast paint times when navigating between monthly views.

- [x] Enhance Data Visualization Interactivity. The marbles lack immediate context. Add hover or tap event listeners to trigger tooltips displaying the exact dollar amount represented by each block.

- [x] Reuse app-marble-stack component inside the monthly-cash-flow component.

- [x] Create a comparison tool to compare two different months. By default, the comparison should be between the latest month and the previous month.
  - The user should be able to select any two months to compare after click on the Compare action button.
  - Visualize the comparison on top of the most recent month selected. Use the same UI style of the canvas with a suitable layout to display the comparison.
  - Add an icon to dismiss the comparation results.
  - The comparison should show the differences between the two months in terms of the total value of the categories, and the rest of the computations.
  - The comparison should be done in a way that the user can easily see the differences between the two months.

- [x] Normalize the color palette using CSS custom properties. All hardcoded hex values have been moved to named tokens in the `@theme` block of `src/styles.css`. New semantic tokens were introduced for borders, surfaces, positive/negative indicators, the accent color, and action-item indicators. Chart.js colors use named class constants that mirror the tokens. The `TAILWIND_COLOR_MAP` in `color.util.ts` is documented as intentional chart-variant desaturation.

- [x] Cleanup the computed properties from the marbles.json database and any other property that is not needed. Removed 32 empty action items and 164 empty `note: ""` fields from assets.

- [x] Ensure frames of months have identical heights based on the tallest months of the year, preventing a vertical "snake effect".

- [x] Add a "new" button in the initial screen to start fresh.

- [x] Add a "unload" button in the interface to clear the session and go back to the initial screen.

- [x] Add a Sparkline in each month to show the relationship between the Cash and Investments categories.

- [x] Create a section in the UI that displays the following charts:
  - Portfolio Composition Overtime using an Area Chart.
  - Total Portfolio Value Overtime using a Line Chart.
  - Future months projections based on the historical data (editable bounds and length).

- [x] Add a section in each month to show the computed values like YTD, MTM, and others used in calculations to increase the explainability of the product.
