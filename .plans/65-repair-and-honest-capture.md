# Plan: Repair pass and honest role capture

## Overview

A repair pass over the current app before real AI workflows are added. A review of `main` at v0.5.0 found these problems:

- The GitHub Pages build fails without gateway environment variables.
- Every visitor would share one gateway client ID.
- The committed app metadata has a stale version.
- Lint fails on Windows checkouts because of line endings.
- Several data bugs make saved work look lost.
- Capture still invents data.
- Some AI buttons can only fail.

This plan fixes those problems without adding any new AI behavior. The first real AI workflow, role parsing, is a separate follow-up plan.

## Prerequisites

- `.plans/63-ai-config-prune-and-workflow-cutover.md`
- `.plans/64-ai-config-settings-surface.md`

## Deployment and Hosting Constraints

- The app is a Next.js static export served by GitHub Pages. There is no server runtime, so every page must prerender without secrets or a reachable gateway.
- Build-time `NEXT_PUBLIC_*` values are public and baked into the bundle. They may carry the gateway base URL, but they must not carry anything that is meant to differ per visitor.
- The gateway (`ai-gateway`, hosted separately) expects a stable, anonymous `clientId` per browser. It uses that ID for rate limiting and abuse prevention.
- Workspace data lives in IndexedDB in the user's browser. There are no users before the MVP, so storage changes need no migrations. Reads should still tolerate records written by earlier versions.

## Goals

1. The Pages build succeeds whether or not gateway settings are provided. AI settings show ai-config's own setup message when the gateway is not configured.
2. Each browser gets its own persisted gateway client ID.
3. The published app metadata always matches the package version.
4. Lint gives the same result on Windows and other platforms.
5. Saved application details, interview stages, and status history appear when a role is opened, and application fields can be cleared.
6. A captured role contains only what the user entered.
7. No visible control exists only to fail, and no unused transition-era files remain.

## Technical Design

### 1. Build, gateway identity, and tooling

Refactor direction:
- Build the hosted gateway options only when a gateway base URL is configured. Otherwise pass no hosted gateway, so ai-config shows its setup-required state instead of throwing during prerender.
- Replace the build-time shared client ID with an anonymous ID that each browser generates once and keeps in local storage. Use the same storage key as the `@evergraytech/ai-gateway/client` package so a later switch to that package keeps the same identity.
- Render the AI settings surface only in the browser, because the client ID is not available during prerender.
- Have the Pages workflow pass the gateway base URL from a repository variable. The build must still succeed when the variable is unset.
- Regenerate `public/app-metadata.json` whenever the package version changes, and commit the regenerated file.
- Make the repository's line endings LF on every platform through `.gitattributes`.

### 2. Data correctness

Refactor direction:
- When a role is opened, show its saved application details, interview stage timeline, and status history. Today these are hard-coded as empty.
- Record a status history entry whenever a role's status changes.
- Show stage and follow-up signals in the roles list from the same pipeline data.
- When saving application details, a field the user cleared must be stored as empty, not kept at its old value.
- Generate numeric IDs that cannot collide within the same millisecond.
- Rename the remaining `job-row` styles to the `role-row` classes the components use.

### 3. Honest capture

Refactor direction:
- Capture asks for role title and company (both required), plus an optional posting URL and an optional description.
- Stop inventing company names, guessing titles from the first line, and extracting skills by pattern-matching. Role parsing returns later through real inference.
- The posting URL is saved as a reference link and is not fetched. Remove the scraping progress text and `config/scraping.json`.

### 4. Remove dead and fail-only UI

Refactor direction:
- Delete unused components left over from earlier phases (`DesktopStatusCard`, `AISettingsModal`, `FactorSettingsModal`) and their tests.
- Keep the role detail AI sections explicitly unavailable, as Plan 63 requires, but present them as disabled with one clear notice instead of buttons that only return an error.

### 5. Version

Refactor direction:
- Changing capture's fields changes behavior users can see, so release this as a minor version.

## Implementation Steps

### 1. Build, gateway identity, and tooling
- [x] Make gateway options optional so pages prerender without gateway settings.
- [x] Generate and persist a per-browser anonymous gateway client ID.
- [x] Render the AI settings surface on the client only.
- [x] Pass the gateway base URL from a repository variable in the Pages workflow.
- [x] Keep `public/app-metadata.json` in sync with the package version.
- [x] Enforce LF line endings.
- [x] Update tests.

### 2. Data correctness
- [x] Load application details, stage timeline, and status history into role detail.
- [x] Record status history on status change.
- [x] Show pipeline signals in the roles list.
- [x] Allow clearing application detail fields.
- [x] Use collision-free numeric IDs.
- [x] Fix role row styles.
- [x] Update tests.

### 3. Honest capture
- [x] Replace the capture form fields with title, company, URL, and description.
- [x] Remove invented company, title, and skill data from capture.
- [x] Remove scraping text and `config/scraping.json`.
- [x] Update tests.

### 4. Remove dead and fail-only UI
- [x] Delete unused transition-era components and tests.
- [x] Present unavailable AI actions in role detail as disabled with a clear notice.
- [x] Update tests.

### 5. Version
- [x] Bump the minor version and regenerate the app metadata.

## Affected Areas

- `.github/workflows/deploy-pages.yml`, `.gitattributes`, `package.json`, `public/app-metadata.json`
- `src/lib/aiGatewayClient.ts`, `src/components/settings/AISettingsSurfaceClient.tsx`
- `src/lib/localRoles.ts`, `src/lib/localApplicationWorkflows.ts`, `src/lib/localData.ts`, `src/lib/api.ts`, `src/lib/dataModels.ts`
- `src/components/CaptureRoleForm.tsx`, `src/components/roles/*`, `src/app/globals.css`
- `config/scraping.json`
- related tests under `tests/`

## Success Criteria

- [x] `pnpm build:pages` succeeds with and without gateway settings.
- [x] Each browser uses its own persisted gateway client ID.
- [x] `public/app-metadata.json` matches the package version, and its tests pass.
- [x] Lint passes on a Windows checkout.
- [x] Opening a role shows its saved application details, stages, and status history, and cleared fields stay cleared.
- [x] Captured roles contain only user-entered data.
- [x] No unused transition-era components remain, and no visible AI control exists only to fail.
- [x] Lint, type check, and the full test suite pass.

## Progress Notes

- Two builds were verified locally: `pnpm build:pages` with and without `NEXT_PUBLIC_AI_GATEWAY_BASE_URL`. The deployed site gets a gateway URL only once the `AI_GATEWAY_BASE_URL` repository variable is set.
- A line-ending mismatch had been hiding a real Biome accessibility error in the desirability settings; it is now marked as intentional.
- Coverage now excludes the static export output (`out/`), which a local build had been adding to the totals.
- Skills now stay empty after capture. The Skills page will be empty until role parsing is implemented with real inference.
