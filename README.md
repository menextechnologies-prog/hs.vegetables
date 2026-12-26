# H.S. Vegetable — Wholesale Billing & Khata Management

A full-stack Next.js 14 application for wholesale vegetable mandi billing, client Khata (Hisab), crate/bardana tracking, daily vegetable rates, expense tracking, and A4/A5 English + Gujarati invoice printing/PDF/WhatsApp sharing.

## Tech Stack
- **Framework:** Next.js 14 (App Router, TypeScript, Route Handlers)
- **Styling:** Tailwind CSS + Lucide React Icons
- **Database:** SQLite (`better-sqlite3`, WAL mode, foreign keys enabled)
- **ORM:** Drizzle ORM (`drizzle-orm/better-sqlite3` + `drizzle-kit`)
- **PDF & Fonts:** Bundled `Inter` + `Noto Sans Gujarati` (`public/fonts/`) rendered at high resolution (`3×`) to exact A4 / A5 PDFs and true vector `@media print` pages

## Features
- **Dashboard (`Aaj Ka Hisab`):** Today's Total Sales (Cash vs. Baki split), Jama Collected, Expenses, Net Cash in Hand (`Cash Sales + Jama - Expenses`), and Item-Wise Sales Breakdown.
- **Wholesale Billing:** Searchable customer dropdown (with quick `+ New Client` modal), sequential bill numbering, Sabzi Master autocomplete with editable today's rate, `Weight × Rate` auto-calculation, Commission (`₹` or `%` toggle), Tolai, Cash / Baki / Partial status, and crate given/returned tracking.
- **Exact Traditional Mandi Invoice PDF & Print:** Crisp black-framed A4 & A5 layout with English and Gujarati (`ગુજરાતી`) label toggle, `<CustomerName>_<BillNo>.pdf` download, direct vector A4/A5 printing, and WhatsApp sharing (Web Share API PDF attach on mobile, download + `wa.me/91...` fallback on desktop).
- **Clients, Khata & Crates:** Auto-recorded Udhar for Baki/Partial bills, Cash/UPI Jama collection tracking (`Last Jama`), live `Aagla Baki` / `Kul Baki`, pending crate balances, and date-range Khata Statement PDFs with WhatsApp sharing.
- **Sabzi Master List:** Maintain saved vegetables (English + Gujarati names) and inline-editable daily default rates (`₹/kg`).
- **Bill History & Shop Settings:** Search/filter bills, edit/delete bills (auto-recalculating Khata & crates), and customize Shop Name, Subtitle, Address, Mobile Numbers, Bill Prefix, Default Language, and Paper Size.
- **Expenses:** Track daily shop expenses (`Transport/Bhada`, `Labour/Majdoori`, `Tea/Snacks`, `Rent`, `Other`) with Today & Monthly totals.

## Local Development

```bash
npm install
npm run dev
```

Open http://localhost:3000.

By default, the SQLite database file is created automatically at `./data/hs_vegetable.db` on first request, along with all tables, default Shop Settings (`H.S. Vegetable`), and starter Sabzi Master vegetables.

### Optional Environment Variables
Copy `.env.example` to `.env`:

```env
DATABASE_PATH=./data/hs_vegetable.db
```

### Drizzle Commands
```bash
npm run db:generate   # Generate SQL migrations from src/db/schema.ts
npm run db:push       # Push schema changes directly to SQLite DB
npm run db:studio     # Open Drizzle Studio
```

## Deploying to Railway (Persistent SQLite)

> **Important:** Railway container filesystems are ephemeral. Attach a **Persistent Volume** so your SQLite database, bills, and Khata records survive redeployments and restarts.

1. **Push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: H.S. Vegetable Billing & Khata"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. **Create a New Project on Railway:**
   - Choose **Deploy from GitHub repo** and select this repository.
   - Railway detects Next.js automatically (and uses `railway.json` for build/start/healthcheck).
3. **Attach a Persistent Volume:**
   - Open your service in Railway → **Volumes** (or right-click canvas → **Add Volume**).
   - Set **Mount Path** to:
     ```
     /data
     ```
4. **Set Environment Variable:**
   - Go to **Variables** and add:
     ```
     DATABASE_PATH=/data/hs_vegetable.db
     ```
   - *(Note: The app initializes the DB lazily at runtime, so `next build` will never touch `/data` before the volume is mounted.)*
5. **Redeploy & Verify:**
   - Open `https://<your-railway-domain>/api/health` — it should return `{"status":"ok"}`.
   - Open **Shop Settings** in the app to enter your exact shop address and mobile numbers.

## Backups
Because all data lives in a single SQLite file (`hs_vegetable.db` with WAL companion files), you can back up your Railway volume via Railway CLI or periodic snapshots directly from the `/data` volume.
