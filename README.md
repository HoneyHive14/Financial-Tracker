# Finance Tracker

## Run the standalone program

Unzip the download and open **Finance-Tracker-Offline.html** in a browser. It runs without internet access, a server, or a ChatGPT sign-in. Use the same file and browser to reopen its saved records. On phones, a file preview may block the interactive page. Use the installed web app below when your phone cannot open local HTML in a full browser.

The speaker button turns click sounds on or off. The standalone file keeps its own records. Use **Settings → Download backup** and **Restore backup** to transfer records between the file and the web app. Some browsers block storage for local HTML files. If the app shows **Backups only**, download a backup before closing and restore it on your next visit.

## Schedule bills and find paydays

- Use **Add expense** to schedule a one-time bill by its due date. Use **Repeat** for daily, weekly, every two weeks, monthly or yearly bills. An optional end date includes any occurrence on that date. A monthly or yearly bill falls on the last day of a shorter month and returns to its original day when available.
- Open **Overview → Recurring** to manage repeating bills. **Upcoming** shows the oldest unpaid occurrence for each schedule starting seven days before it’s due and keeps overdue bills visible. Marking one occurrence paid leaves later dates scheduled.
- **Overview → Paid** shows the latest paid period for each recurring bill. Each payment remains in **Calendar** on its scheduled date and counts toward the total paid.
- Open **Calendar** to browse every due date and payday. Select a day for its agenda or add an expense for that date. **Settings → Edit schedule** sets the first payday and how often it repeats.
- To update an existing standalone copy, download a backup from Settings, open the new HTML file, then restore the backup. Backups from previous versions still work.

## Plan your salary

**Expenses in your plan** uses the same unpaid list as **Overview → Upcoming**. Every bill in **Paid** is deducted automatically. The breakdown shows what’s available after payments and what would be left after the upcoming bills you select. Marking a selected bill as paid moves its amount from **Selected upcoming bills** to **Already paid**.

## Use the web app offline

1. Open [Finance Tracker](https://finance-tracker-6fe18b.plumpbeetle1.chatgpt.site) and sign in while online.
2. On a phone, you can add it to the home screen using your browser menu. Open the home-screen app once while online. On a computer, you can use the browser tab or the browser’s install option if offered.
3. Open **Settings** and wait for **Offline access is ready on this device**. Repeat this setup in each browser or installed app you use.
4. Reopen the app in the same browser when offline. Changes are stored there and synced when you reconnect and open the tracker. **Sync now** in Settings retries a pending upload. If two devices change the same field offline, **Review conflict** lets you choose which value to keep.

The web app stores a copy of your records in the browser for offline use. Clearing browser data also removes any edits that are still waiting to sync. Backups contain your tracker records and should be kept privately.

## Work with the source

The source needs Node.js 22 or newer and has no package dependencies. From the source folder, run:

```sh
npm run build
```

The build creates **dist/Finance-Tracker-Offline.html**, which you can open directly. It also creates **dist/server/index.js**, the web app’s Cloudflare Worker. To host that build privately, configure a D1 database as `DB`, apply **drizzle/0000_tracker.sql**, and use an authenticated gateway that provides the trusted `oai-authenticated-user-id` header. The deployed ChatGPT Site supplies that gateway.

- **public/** — layout, styles, calendar, scheduling, app behavior, button sounds, sync, service worker and install assets
- **shared/records.js** — validation used by the web app, standalone file and server
- **worker/index.js** — signed-in storage API and asset serving
- **build.mjs** — bundles the standalone HTML and the hosted worker
