# Clarity Water Technologies Website

This project has a static frontend and a lightweight Node.js backend with SQLite-backed storage. It uses Node's built-in HTTP and SQLite APIs, so it has no third-party runtime dependencies.

## Run

Install Node.js 22.5 or newer, then run:

```bash
npm install
npm start
```

Open:

```text
http://localhost:3000
```

## Share the development site with ngrok

The project includes a local copy of the ngrok agent at `tools/ngrok/ngrok.exe`.
It is ignored by Git, so each developer configures their own account locally.

First, copy your ngrok authtoken from the [ngrok dashboard](https://dashboard.ngrok.com/get-started/your-authtoken) and run this once:

```powershell
.\tools\ngrok\ngrok.exe config add-authtoken "YOUR_NGROK_AUTHTOKEN" --config .\tools\ngrok\ngrok.yml
```

Before sharing an ngrok link, set production credentials. The default development login must never be exposed through a public tunnel.

```powershell
$env:NODE_ENV="production"
$env:ADMIN_USERNAME="your-admin-user"
$env:ADMIN_PASSWORD="a-long-unique-password"
```

Start the website in the same terminal:

```bash
npm start
```

Then start the public HTTPS tunnel in a second terminal:

```bash
npm run tunnel
```

Ngrok prints a forwarding URL such as `https://example.ngrok-free.app`. Share that URL while the two commands are running. To verify the local ngrok configuration, run `npm run tunnel:check`.

## Backend API

- `GET /api/health` checks that the backend is running.
- `GET /api/content` returns products, services, news, and about content from `data/content.json`.
- `POST /api/quotes` saves quote/contact requests into `data/quotes.json`.
- `POST /api/admin/login` signs in an admin user and sets a secure HttpOnly session cookie.
- `POST /api/admin/logout` signs out the current admin session.
- `GET /api/admin/session` checks whether the current browser has an active admin session.
- `GET /api/quotes` returns saved quote requests for signed-in admin users.
- `GET /api/admin/summary` returns admin dashboard totals.
- `GET /api/admin/content` returns editable website content for admin users.
- `POST /api/admin/content/products` adds a website product.
- `POST /api/admin/content/projects` adds a project card.
- `POST /api/admin/content/shopItems` adds a shop item.
- `DELETE /api/admin/content/:collection/:id` removes an editable website content item.
- `GET /api/stock` returns stock items for admin users.
- `POST /api/stock` creates a stock item.
- `PUT /api/stock/:id` updates stock quantity, reorder level and pricing.
- `GET /api/quotations` and `POST /api/quotations` list and create quotations.
- `GET /api/invoices` and `POST /api/invoices` list and create invoices. Creating an invoice deducts linked stock quantities.

## Admin

Open:

```text
http://localhost:3000/admin.html
```

Default development login (local use only; never share it through ngrok):

```text
Username: admin
Password: clarity-admin
```

For production, set stronger credentials before starting:

```bash
set NODE_ENV=production
set ADMIN_USERNAME=your-admin-user
set ADMIN_PASSWORD=your-strong-password
npm start
```

You can also set `ADMIN_PASSWORD_HASH` instead of `ADMIN_PASSWORD`. It should use this format:

```text
scrypt:salt:hash
```

When `NODE_ENV=production`, the server refuses to start with the default admin username or password. Admin write requests also require a per-session CSRF token, and active sessions are stored in SQLite so they survive a server restart.

## Quality Checks

Run a syntax check across the backend and browser scripts:

```bash
npm run check
```

Run regression checks for the health endpoint, security headers, static-file protection, CSRF enforcement, and MP4 serving:

```bash
npm test
```

The server adds baseline security headers including a Content Security Policy, blocks direct access to `data/`, and limits static routes to `GET`/`HEAD`. Public quote submissions are rate-limited to help reduce spam, CSV exports are protected from spreadsheet-formula injection, and invoices reject negative prices or stock quantities that are unavailable.

## Content

Use the admin dashboard to add products, project cards, shop items, and career posters. Public pages load their cards from `/api/content` through `page-content.js`; the HTML pages keep only loading and empty-state placeholders.

## Storage

Runtime data is stored in `data/clarity.sqlite`. On first start, the server seeds SQLite from the existing JSON files in `data/` if the database is empty. After migration, admin changes are written to SQLite, not back to the JSON files.

SQLite runtime files are ignored by Git. Back them up securely as part of your normal operations.
