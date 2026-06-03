# Ekos ERP Frontend

This folder is the restored latest frontend snapshot of the Ekos ERP UI. It is set up as a standalone Next.js frontend that other users can extract, run, and review without needing the older parent workspace.

## What Is Included

- Latest KPI dashboard direction
- Main dashboard with section dropdown
- Section-specific dashboard views for Production, Quality, Accounts, HR, Stores, Maintenance, Supplier, and Vendor
- Enhanced dashboard search for `WO`, `PO`, and `GRN`
- Live search suggestions by company or party name
- Built-in mock API routes for demo usage

## Quick Start

### Windows

Run:

```cmd
start.cmd
```

The launcher will:

- install dependencies if needed
- start the Next.js dev server
- open the correct localhost URL automatically

### Manual Start

```bash
npm install
npm run dev
```

If port `3005` is busy, the app will automatically move to the next free port.

## Demo Login

Use these demo credentials in the restored frontend:

- Username: `admin`
- Password: `admin`
- Company ID: `1`

## Project Notes

- This package is frontend-focused and uses mock API data under `app/api/[...path]/route.js`.
- Dashboard lifecycle tracing is demo-enabled for:
  - Work Orders
  - Supplier Purchase Orders
  - Vendor Purchase Orders
  - Supplier GRNs
  - Vendor GRNs
- Search suggestions prioritize open documents and company-name matches.

## Publish To GitHub

If you want to push this folder as its own GitHub repo, use:

```powershell
powershell -ExecutionPolicy Bypass -File .\publish-to-github.ps1
```

Or follow the step-by-step guide in [PUBLISH_TO_GITHUB.md](./PUBLISH_TO_GITHUB.md).

## Main Files

- App entry: `app/page.js`
- Dashboard: `components/dashboard/Dashboard.jsx`
- KPI Dashboard: `components/reports/KpiDashboard.jsx`
- Search/Lifecycle mock data: `app/api/[...path]/dashboard-search.js`
- Launcher: `start.cmd`

## Recommended Folder To Run

Run this project from this exact folder:

`frontend-latest-2026-06-03`
