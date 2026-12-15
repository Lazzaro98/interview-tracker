# Interview Atlas

A local-first, dark-mode technical interview preparation dashboard. The generic
curriculum contains 100 LeetCode problems across 14 ordered topics.

## Features

- A focused overview and simple problem editor: status, optional notes, and a
  LeetCode link. Dates, complexity, mastery checks, and other metadata are kept
  under **More details**, without removing existing data. Charts and additional
  metrics are available under **More stats**.
- Separate completion, mastery, independence, and assistance tracking.
- Editable problem details, notes, mistakes, complexity, attempts, and dates.
- Adaptive spaced repetition and a complete review history.
- Daily plans, per-day budgets, actual study logs, and unfinished-session carry-over.
- Topic schedules, ordering, prerequisites, search, filtering, and sorting.
- Dynamic statistics, dated completion charts, and actual study activity.
- JSON backup/restore and spreadsheet-safe CSV export.
- Responsive tablet/mobile layout, no external fonts, analytics, or runtime dependencies.
- A searchable **Study notes** library, grouped by topic, with exact section links
  from problems, a table of contents, C++ code blocks, tables, and Markdown downloads.
  Short topic references come first, followed by problem notes. Original detailed
  guides and personal reminders are tucked away, but remain searchable.
  Readers open one section at a time; deep links reveal their target automatically.
  Guides containing solutions remain locked until their linked problems are attempted.
- **Company Interview Prep** separates our interviews, internet reports, and suggested
  practice. Profiles include interview rounds, dates, research sources, experiences,
  Markdown notes, preparation plans and readiness summaries. Mobile navigation uses
  a compact current-page button and an accessible dropdown, without sideways scrolling.
- **Practice** (the existing `#curriculum` link remains valid) shows topic progress on
  phones too. Neutral difficulty labels are visually separate from colored status
  badges. Each built-in problem has an original, spoiler-free restatement, not a
  copied LeetCode statement; exact limits remain available through the original link.
  User-edited descriptions take precedence and stay in the normal private backup/sync.

## Company preparation

Company information lives in the optional `companyPrep` field of the same private,
synced workspace. Public site assets contain no company research or interview history.
LeetCode questions already in the curriculum reference that exact progress record;
other company questions use shared custom tasks. Removing a company only removes its
context. Removing a linked curriculum problem preserves its work as a custom task.
Adding that LeetCode task back to the curriculum promotes its existing progress.
Completion/mastery, attempts, time, solutions and review intervals use the same rules.

Multi-part problems have independent task records grouped under a parent title.
Company notes, wording, sources and provenance stay separate from shared progress.
Reliability labels are explicit assessments, not automatic vote counts. Reposts can
share an original report ID; adding another URL never upgrades reliability.
Suggested practice is excluded from reported-question counts. Readiness is a
completion measure, not a prediction of interview performance.

Use **Import research** to download a JSON template, paste an AI research result,
or upload a company export. Questions accept `parts` for multi-part exercises.
A plain `summary` or **Import research summary** saves Markdown as internet research;
it does not invent questions or turn research into a firsthand interview.
Dates, roles and source URLs can remain blank.

Company JSON exports include custom tasks, linked curriculum snapshots, time logs,
and attached Markdown guides. Imports keep existing shared progress rather than
overwriting it; importing an already-present company ID is rejected. Use the main
JSON backup/restore for an exact full-workspace restore. Legacy backups without
companies retain the current company workspace. Company notes also export as Markdown.

Logos and architecture diagrams accept PNG/JPEG/WebP uploads up to 100 KB each.
They stay in the private workspace; missing logos use clearly labeled initials.
The existing 900 KB total sync limit still applies. Prefer small diagrams or links
in Markdown. No external image hosts receive private data.

## System Design

**System Design** (`#design`) adds a beginner-first curriculum: an overview with a
diagram, a six-phase roadmap, Low-Level Design (OOD, principles, design patterns,
concurrency), High-Level Design (building blocks, distributed systems, reliability,
interview methodology), an AI Infrastructure specialization, 28 practical LLD/HLD
problems, resources and notes. Topics and problems are content stubs; lessons and
solutions are added while learning. Everything starts as Not Started / Not Learned.

Progress lives in the optional `systemDesign` field of the same synced workspace.
Each topic tracks status, understanding level, dates, time, notes, resources and
reviews; patterns and distributed concepts have extra structured note fields.
Completed is separate from Mastered, which requires the explicit mastery checks.
Phases never lock topics; order, priority, planned minutes and dates are editable.
Topics and problems appear in the Review queue and Daily planner. A company System
Design question can link to a practical problem, sharing its progress.
Legacy backups without `systemDesign` keep the current System Design workspace.

## Updating the study library

The Markdown references, problem notes, and original guides (including interview preparation) are stored
inside `progress.json` in the **private data repository**, not in the public site.
Connected devices receive them through normal sync and keep a local offline copy.
JSON exports include the library; Markdown downloads retain each original document.
Importing an older backup without a library retains the device's current guides.
The initial encrypted setup snapshot predates the library; connect sync to get the guides.

From this project's directory, verify or publish the source Markdown files:

```text
node scripts/publish-notes.mjs --dry-run
node scripts/publish-notes.mjs
```

The default source is the parent Interviews folder; `--source` accepts another
location. The publisher verifies section anchors, reads the latest cloud progress,
updates only the library, and uses a SHA-checked write. A concurrent update fails
safely: rerun rather than force-overwriting progress. Personal preparation stays private.

## Your data

Progress is saved locally first. Optional automatic GitHub sync is available in
**Data & settings**. Connect each device with a fine-grained personal access token:
select only `Lazzaro98/interview-tracker-data`, grant **Contents: Read and write**,
and set an expiration. Never use a broad classic token or commit credentials.

Edits upload after a short debounce; connected pages poll every 30 seconds and
refresh when brought to the foreground or back online. This requires an open page;
mobile browsers may suspend background tabs. Network failures retry with backoff,
without discarding local changes. Reconnect when the token expires.

The token stays in session storage unless you explicitly choose **Remember on this
trusted device**. Remember uses unencrypted local storage, accessible to scripts on
the same origin (including other GitHub Pages projects under the same account).
Restrict the token to the data repository. It is sent only to `api.github.com`,
never embedded in the application, URLs, JSON backups, or the synced workspace.
Disconnect removes the token from this browser; revoke it in GitHub settings to
invalidate it everywhere.

Progress is stored as `progress.json` in a separate **private** repository, with
GitHub's commit history as an additional recovery layer. No client encryption key
is necessary; repository access controls protect the cloud copy. The public site
contains no plaintext personal progress. GitHub is the storage provider.

SHA-checked writes and three-way merging preserve independent edits to different
problems/fields. Concurrent edits to the same field or incompatible histories/plans
pause sync and show an explicit copy choice, with a download of both workspaces.
An existing unsynced device also requires a choice on first connection if copies
differ. Finish an open edit before remote changes are applied. Stale browser tabs
must be reloaded before editing/syncing.

Export JSON regularly as an independent backup. Import replaces the device's
workspace after confirmation and is also synced when connected.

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
