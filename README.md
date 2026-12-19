# MoneyWise — Pocket Money and Savings Tracker

MoneyWise is a simple, browser-based personal finance tracker that helps students record pocket money received and daily expenses, see where their money goes, and plan how much to save each day for a dated goal.

No login, sign-up, or backend server is required. All entries, goals, and budget settings are saved locally in the browser using `localStorage`.

## Features

### Required Features (F1–F6)
- **F1 — Add an entry**: Record date, money in (received) or money out (spent), category, amount in rupees (`₹`), and an optional short note. Rejects blank required fields, negative or zero amounts, malformed numbers, impossible calendar dates (such as February 30), and future transaction dates.
- **F2 — Saved history**: Displays all recorded transactions newest first, persisted in `localStorage` across refreshes and restarts. First-time visitors start with fictional sample data for Kabir and can switch to a blank tracker anytime.
- **F3 — Edit and delete**: Edit any entry or delete it with inline confirmation and a brief undo toast. Dashboard totals, charts, progress bars, and smart alerts recalculate immediately.
- **F4 — Filter and search**: Search across notes, categories, dates, and amounts; filter by money in/out, category, or date range (`All time`, `This week` = last 7 days including today and the 6 days before it, `This month`, or custom `From` / `To` dates).
- **F5 — Goal and dashboard**: Shows total money received, total money spent, current balance, spent this week, an interactive spending-by-category donut chart and breakdown (click any category to filter history), a 7-day spending chart, and a savings goal progress bar with an editable target amount and date.
- **F6 — Smart alerts**: Automatically calculates dynamic messages including daily savings needed to reach the dated goal (e.g., *"Save ₹55 a day to reach your goal in 20 days."*), top spending category share (e.g., *"Food and snacks are 45% of your spending."*), monthly budget pacing, negative balance warnings, and inactivity checks.

### Optional Extras
- **Monthly spending budget**: Set an optional calendar-month spending limit with remaining balance, status indicator (`On track`, `Near limit`, `Over budget`), and daily allowance left.
- **No-spend streak**: Tracks consecutive completed days without expenses, best streak, and a 14-day activity strip.
- **Savings milestones**: Six milestones unlocked automatically from recorded entries, goal progress, and streak history.
- **CSV export**: Download the current filtered transaction history as a CSV file.

## Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Libraries and Tools Used

- **React 19** — UI library
- **TypeScript** — Static typing
- **Vite** — Build tool and dev server
- **Tailwind CSS v4** — Utility-first styling
- **Lucide React** — Interface icons
- **Google Fonts** — `Plus Jakarta Sans` and `DM Sans`
- **Browser `localStorage` API** — Client-side persistence (no external database or API keys)
- **Googl AI Studio for building the app

## Privacy & Sample Data

All default records belong to a fictional student ("Kabir"). Do not enter real sensitive financial credentials.
