# Interview Atlas

A local-first, dark-mode technical interview preparation dashboard. The generic
curriculum contains 100 LeetCode problems across 14 ordered topics.

## Features

- Separate completion, mastery, independence, and assistance tracking.
- Editable problem details, notes, mistakes, complexity, attempts, and dates.
- Adaptive spaced repetition and a complete review history.
- Daily plans, per-day budgets, actual study logs, and unfinished-session carry-over.
- Topic schedules, ordering, prerequisites, search, filtering, and sorting.
- Dynamic statistics, dated completion charts, and actual study activity.
- JSON backup/restore and spreadsheet-safe CSV export.
- Responsive tablet/mobile layout, no external fonts, analytics, or runtime dependencies.

## Your data

Progress is saved in the browser's local storage. It is **not automatically synced**
to other devices or GitHub. Export JSON regularly and import it on another device.
Import replaces the destination browser's workspace after confirmation.

The repository includes only a generic curriculum in plaintext. An optional
`bootstrap.json` is an AES-GCM-encrypted initial progress snapshot. The personal
setup link supplies its random key through a URL fragment; that fragment is not
sent in the HTTP request. The browser decrypts the snapshot locally, saves progress,
and removes the fragment from the address bar. **Keep the full setup link private.**
It is not a cloud account or a live synchronization mechanism.

Anyone without that link can use the generic curriculum with their own local data.
Local browser storage itself is not encrypted; use a trusted device. Clearing
browser data or private browsing can remove progress.

Initial unknown dates, durations, attempts, assistance levels, and mastery are
not inferred. An unscheduled review is shown separately from an overdue review.
Mastery requires completion plus four explicit self-assessment checks.

## Development

Requires Node.js 20+.

```text
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

Serve `site` with any static HTTP server to use it locally; opening `index.html`
as a `file:` URL is not supported because the app uses JavaScript modules.
The GitHub Actions workflow publishes only `site` to GitHub Pages.

Problem statements and solutions are not copied into the app. Direct links open
LeetCode. Per-problem patterns and notes remain hidden until an attempt is started.
