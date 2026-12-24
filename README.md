# DAYFORM

A mobile-first, offline-first personal life and performance management PWA.

## Run locally
Because this app uses JavaScript modules, IndexedDB and a service worker, serve it over localhost or HTTPS. For example:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Included in this first release
- Home dashboard and workspace filter (All / Work / Personal)
- Task create, edit and complete
- Habit creation and daily check-ins
- Weekly planning view, events and notes
- Journal and mood check-in
- Finance transaction tracking in IDR
- Athlete Mode: training sessions and recovery check-ins
- Insights based on locally recorded data
- JSON export and validated full restore
- IndexedDB persistence and basic service-worker caching
- Four-item pill bottom navigation: Home, Routine (Athlete Mode), Journal and Plan
- Consistent offline-ready Lucide-style inline SVG icon set with aligned 20px navigation geometry
- Custom animated workspace dropdown (All spaces / Work / Personal)
- Subtle interaction and page-transition animations, with reduced-motion support
- Responsive dark interface, keyboard focus, skip link and semantic labels

## Important limitations
- The calendar view is a lightweight 7-day overview, not a full month/week/day calendar yet.
- Recurrence, projects, advanced analytics, drag-and-drop dashboard customization and reminders are not implemented in this initial build.
- The Google Fonts import is optional; system fonts are used if it is unavailable.
- Data is stored in this browser on this device. Browser storage can be cleared or evicted. Export backups regularly.
- Service workers require localhost or HTTPS. Opening `index.html` directly from the filesystem will not enable full PWA behavior.

## Data and privacy
No account, cloud sync, bank connection or external data submission is included. All records are stored locally in IndexedDB.

## Daily content update
- Home now tracks daily water intake in 250 ml increments, manual activity minutes, today's planned activities, and important reminders.
- Routine includes the morning bodyweight session (06:00–06:35) and afternoon badminton session (16:00–17:00), with daily completion checklists.
- Journal saves notes locally and lists saved entries below the editor.
- Plan supports calendar date selection or typed dates in MM/DD/YYYY format, with activities saved against the selected date.
- IndexedDB schema version 2 adds local stores for water, activity logs, important items, and routine check-ins.


Content update: Home includes water and activity tracking; Routine now includes a day-specific weekly training schedule, stretching, meal rhythm, sleep and three-month goals; Journal and Plan use local IndexedDB storage.
