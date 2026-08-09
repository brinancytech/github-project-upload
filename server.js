const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 3000);
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "clarity-admin";
const ADMIN_PASSWORD_HASH = process.env.ADMIN_PASSWORD_HASH || "";
const NODE_ENV = process.env.NODE_ENV || "development";
const SESSION_TTL_MS = 1000 * 60 * 60 * 8;
const SESSION_COOKIE = "clarity_admin_session";
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");
const QUOTES_FILE = path.join(DATA_DIR, "quotes.json");
const STOCK_FILE = path.join(DATA_DIR, "stock.json");
const QUOTATIONS_FILE = path.join(DATA_DIR, "quotations.json");
const INVOICES_FILE = path.join(DATA_DIR, "invoices.json");
const DB_FILE = path.join(DATA_DIR, "clarity.sqlite");
const CONTENT_COLLECTIONS = new Set(["products", "projects", "shopItems", "careers"]);
const DATA_FILE_KEYS = new Map([
  [CONTENT_FILE, "content"],
  [QUOTES_FILE, "quotes"],
  [STOCK_FILE, "stock"],
  [QUOTATIONS_FILE, "quotations"],
  [INVOICES_FILE, "invoices"]
]);

let db;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon"
};

const loginAttempts = new Map();
const quoteAttempts = new Map();

function assertProductionConfig() {
  if (NODE_ENV !== "production") return;

  if (ADMIN_USERNAME === "admin") {
    throw new Error("Set ADMIN_USERNAME before running in production.");
  }

  if (!ADMIN_PASSWORD_HASH && ADMIN_PASSWORD === "clarity-admin") {
    throw new Error("Set ADMIN_PASSWORD_HASH or a strong ADMIN_PASSWORD before running in production.");
  }
}

function ensureStorage() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  database();

  for (const [filePath, key] of DATA_FILE_KEYS) {
    const existing = db.prepare("SELECT 1 FROM app_data WHERE key = ?").get(key);
    if (!existing) writeJsonFile(filePath, readSeedData(filePath, key));
  }
}

function database() {
  if (db) return db;

  db = new DatabaseSync(DB_FILE);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS app_data (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      csrf_token TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_sessions_expires_at ON admin_sessions(expires_at)
  `);
  return db;
}

function fallbackForKey(key) {
  return key === "content" ? {} : [];
}

function readSeedData(filePath, key) {
  try {
    if (!fs.existsSync(filePath)) return fallbackForKey(key);
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    return fallbackForKey(key);
  }
}

function sendJson(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...securityHeaders()
  });
  res.end(JSON.stringify(body, null, 2));
}

function sendJsonWithHeaders(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...securityHeaders(),
    ...headers
  });
  res.end(JSON.stringify(body, null, 2));
}

function sendCsv(res, filename, headings, rows) {
  const safeCell = (value) => {
    const text = String(value ?? "");
    return /^[=+\-@]/.test(text) ? `'${text}` : text;
  };
  const quote = (value) => `"${safeCell(value).replaceAll('"', '""')}"`;
  const csv = [headings, ...rows].map((row) => row.map(quote).join(",")).join("\r\n");
  res.writeHead(200, {
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
    ...securityHeaders()
  });
  res.end(`\uFEFF${csv}`);
}

function readJsonFile(filePath, fallback) {
  const key = DATA_FILE_KEYS.get(filePath);
  if (key) {
    try {
      const row = database().prepare("SELECT value FROM app_data WHERE key = ?").get(key);
      if (!row) return fallback;
      return JSON.parse(row.value);
    } catch (error) {
      return fallback;
    }
  }

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    return fallback;
  }
}

function writeJsonFile(filePath, value) {
  const key = DATA_FILE_KEYS.get(filePath);
  if (key) {
    database().prepare(`
      INSERT INTO app_data (key, value, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_at = CURRENT_TIMESTAMP
    `).run(key, JSON.stringify(value));
    return;
  }

  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`);
}

function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

function normalizeContentItem(collection, input) {
  const title = String(input.title || "").trim();
  const description = String(input.description || input.text || "").trim();
  const category = String(input.category || "").trim();
  const image = String(input.image || "").trim();
  const price = Number(input.price || 0);

  if (title.length < 2) return { error: "Title is required." };
  if (description.length < 5) return { error: "Description is required." };
  if (collection === "products" && category.length < 2) return { error: "Product category is required." };
  if (collection === "shopItems" && price < 0) return { error: "Price cannot be negative." };

  return {
    value: {
      id: crypto.randomUUID(),
      title,
      description,
      ...(["products", "shopItems"].includes(collection) && category ? { category } : {}),
      ...(collection === "shopItems" ? { price } : {}),
      ...(image ? { image } : {})
    }
  };
}

function contentWithIds(content) {
  let changed = false;
  const next = { ...content };

  for (const collection of CONTENT_COLLECTIONS) {
    const items = Array.isArray(next[collection]) ? next[collection] : [];
    next[collection] = items.map((item, index) => {
      if (item.id) return item;
      changed = true;
      return {
        id: `${collection}-${slugify(item.title) || index + 1}`,
        ...item
      };
    });
  }

  if (changed) writeJsonFile(CONTENT_FILE, next);
  return next;
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 5_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function readJsonBody(req) {
  const rawBody = await readRequestBody(req);
  if (!rawBody) return {};

  try {
    return JSON.parse(rawBody);
  } catch (error) {
    const invalidJson = new Error("Invalid JSON request.");
    invalidJson.statusCode = 400;
    throw invalidJson;
  }
}

function validateQuote(input) {
  const name = String(input.name || "").trim();
  const phone = String(input.phone || "").trim();
  const service = String(input.service || "").trim();
  const details = String(input.details || "").trim();

  if (name.length < 2) return { error: "Please provide your name." };
  if (!/^[+()\d\s-]{7,20}$/.test(phone)) return { error: "Please provide a valid phone number." };
  if (service.length < 2) return { error: "Please select a service." };
  if (details.length < 10) return { error: "Please add a few more project details." };

  return { value: { name, phone, service, details } };
}

function parseCookies(req) {
  return String(req.headers.cookie || "")
    .split(";")
    .map((cookie) => cookie.trim())
    .filter(Boolean)
    .reduce((cookies, cookie) => {
      const index = cookie.indexOf("=");
      if (index === -1) return cookies;
      cookies[decodeURIComponent(cookie.slice(0, index))] = decodeURIComponent(cookie.slice(index + 1));
      return cookies;
    }, {});
}

function cookieHeader(name, value, options = {}) {
  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict"
  ];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

function timingSafeEqualText(a, b) {
  const first = Buffer.from(String(a));
  const second = Buffer.from(String(b));
  if (first.length !== second.length) {
    crypto.timingSafeEqual(first, first);
    return false;
  }
  return crypto.timingSafeEqual(first, second);
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString("hex");
}

function verifyPassword(password) {
  if (!ADMIN_PASSWORD_HASH) return timingSafeEqualText(password, ADMIN_PASSWORD);

  const [scheme, salt, expected] = ADMIN_PASSWORD_HASH.split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  return timingSafeEqualText(hashPassword(password, salt), expected);
}

function clientKey(req) {
  return String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "local").split(",")[0].trim();
}

function isRateLimited(req) {
  const key = clientKey(req);
  const now = Date.now();
  const attempt = loginAttempts.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };

  if (now > attempt.resetAt) {
    loginAttempts.set(key, { count: 0, resetAt: now + 15 * 60 * 1000 });
    return false;
  }

  return attempt.count >= 5;
}

function recordLoginAttempt(req, success) {
  const key = clientKey(req);
  if (success) {
    loginAttempts.delete(key);
    return;
  }

  const now = Date.now();
  const attempt = loginAttempts.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  attempt.count += 1;
  loginAttempts.set(key, attempt);
}

function isQuoteRateLimited(req) {
  const key = clientKey(req);
  const now = Date.now();
  const attempt = quoteAttempts.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  if (now > attempt.resetAt) {
    quoteAttempts.set(key, { count: 0, resetAt: now + 15 * 60 * 1000 });
    return false;
  }
  return attempt.count >= 8;
}

function recordQuoteAttempt(req) {
  const key = clientKey(req);
  const now = Date.now();
  const attempt = quoteAttempts.get(key) || { count: 0, resetAt: now + 15 * 60 * 1000 };
  attempt.count += 1;
  quoteAttempts.set(key, attempt);
}

function createSession(username) {
  const id = crypto.randomBytes(32).toString("hex");
  const csrfToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  database().prepare("DELETE FROM admin_sessions WHERE expires_at < ?").run(Date.now());
  database().prepare("INSERT INTO admin_sessions (id, username, csrf_token, expires_at) VALUES (?, ?, ?, ?)").run(id, username, csrfToken, expiresAt);
  return { id, csrfToken };
}

function getSession(req) {
  const sessionId = parseCookies(req)[SESSION_COOKIE];
  if (!sessionId) return null;

  const session = database().prepare("SELECT username, csrf_token AS csrfToken, expires_at AS expiresAt FROM admin_sessions WHERE id = ?").get(sessionId);
  if (!session || session.expiresAt < Date.now()) {
    database().prepare("DELETE FROM admin_sessions WHERE id = ?").run(sessionId);
    return null;
  }

  const expiresAt = Date.now() + SESSION_TTL_MS;
  database().prepare("UPDATE admin_sessions SET expires_at = ? WHERE id = ?").run(expiresAt, sessionId);
  session.expiresAt = expiresAt;
  return { id: sessionId, ...session };
}

function requireAdmin(req, res) {
  const session = getSession(req);
  if (!session) {
    sendJson(res, 401, { ok: false, error: "Please sign in to continue." });
    return false;
  }
  if (!["GET", "HEAD"].includes(req.method)) {
    const csrfToken = String(req.headers["x-csrf-token"] || "");
    if (!timingSafeEqualText(csrfToken, session.csrfToken)) {
      sendJson(res, 403, { ok: false, error: "Your admin session could not be verified. Please refresh and try again." });
      return false;
    }
  }
  return session;
}

function money(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function nonNegativeMoney(value) {
  return Math.max(0, money(value));
}

function documentNumber(prefix, count) {
  const year = new Date().getFullYear();
  return `${prefix}-${year}-${String(count + 1).padStart(4, "0")}`;
}

function normalizeLineItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: "Add at least one line item." };
  }

  const normalized = items.map((item) => {
    const quantity = Math.max(1, Math.floor(money(item.quantity)));
    const unitPrice = nonNegativeMoney(item.unitPrice);
    return {
      stockId: String(item.stockId || "").trim(),
      description: String(item.description || "").trim(),
      quantity,
      unitPrice,
      lineTotal: quantity * unitPrice
    };
  }).filter((item) => item.description.length > 1);

  if (normalized.length === 0) return { error: "Line items need descriptions." };
  return { value: normalized };
}

function buildDocument(type, input, existingCount) {
  const customerName = String(input.customerName || "").trim();
  const customerPhone = String(input.customerPhone || input.phone || "").trim();
  const customerEmail = String(input.customerEmail || input.email || "").trim();
  const notes = String(input.notes || "").trim();
  const taxRate = Math.min(100, nonNegativeMoney(input.taxRate));
  const lineItems = normalizeLineItems(input.items);

  if (customerName.length < 2) return { error: "Customer name is required." };
  if (lineItems.error) return lineItems;

  const subtotal = lineItems.value.reduce((sum, item) => sum + item.lineTotal, 0);
  const tax = subtotal * (taxRate / 100);
  const total = subtotal + tax;
  const prefix = type === "invoice" ? "INV" : "QTN";

  return {
    value: {
      id: crypto.randomUUID(),
      number: documentNumber(prefix, existingCount),
      type,
      status: type === "invoice" ? "unpaid" : "draft",
      createdAt: new Date().toISOString(),
      customerName,
      customerPhone,
      customerEmail,
      notes,
      taxRate,
      items: lineItems.value,
      subtotal,
      tax,
      total
    }
  };
}

function reduceStockForInvoice(invoice) {
  const stock = readJsonFile(STOCK_FILE, []);
  const requested = new Map();
  for (const line of invoice.items) {
    if (!line.stockId) continue;
    requested.set(line.stockId, (requested.get(line.stockId) || 0) + line.quantity);
  }

  for (const [stockId, quantity] of requested) {
    const item = stock.find((candidate) => candidate.id === stockId);
    if (!item) return { error: "An invoice line references a stock item that no longer exists." };
    if (Number(item.quantity || 0) < quantity) {
      return { error: `Insufficient stock for ${item.name}. Available: ${item.quantity}.` };
    }
  }

  let changed = false;
  const updated = stock.map((item) => {
    const quantity = requested.get(item.id);
    if (!quantity) return item;
    changed = true;
    return {
      ...item,
      quantity: Number(item.quantity || 0) - quantity,
      updatedAt: new Date().toISOString()
    };
  });
  if (changed) writeJsonFile(STOCK_FILE, updated);
  return { ok: true };
}

function operationalAnalytics() {
  const stock = readJsonFile(STOCK_FILE, []);
  const requests = readJsonFile(QUOTES_FILE, []);
  const quotations = readJsonFile(QUOTATIONS_FILE, []);
  const invoices = readJsonFile(INVOICES_FILE, []);
  const content = contentWithIds(readJsonFile(CONTENT_FILE, {}));
  const lowStockItems = stock.filter((item) => Number(item.quantity) <= Number(item.reorderLevel || 0));
  const invoiceValue = invoices.reduce((sum, invoice) => sum + money(invoice.total), 0);
  const quotationValue = quotations.reduce((sum, quotation) => sum + money(quotation.total), 0);

  return {
    generatedAt: new Date().toISOString(),
    inventory: {
      totalItems: stock.length,
      lowStock: lowStockItems.length,
      healthyStock: Math.max(stock.length - lowStockItems.length, 0),
      stockValue: stock.reduce((sum, item) => sum + money(item.quantity) * money(item.unitPrice), 0),
      lowStockItems
    },
    activity: {
      requests: requests.length,
      quotations: quotations.length,
      invoices: invoices.length,
      invoiceValue,
      quotationValue
    },
    content: {
      products: content.products?.length || 0,
      projects: content.projects?.length || 0,
      shopItems: content.shopItems?.length || 0,
      careers: content.careers?.length || 0
    }
  };
}

function safeStaticPath(urlPath) {
  let cleanPath;
  try {
    cleanPath = urlPath === "/" ? "/index.html" : decodeURIComponent(urlPath);
  } catch (e) {
    // Malformed percent-encoding in URL
    return null;
  }
  const filePath = path.normalize(path.join(ROOT, cleanPath));
  const relativePath = path.relative(ROOT, filePath);
  if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) return null;
  return filePath;
}

function securityHeaders() {
  return {
    "Content-Security-Policy": "default-src 'self'; base-uri 'self'; connect-src 'self'; font-src 'self'; form-action 'self'; frame-ancestors 'none'; img-src 'self' data: https:; object-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
  };
}

function staticHeaders(ext) {
  const isAsset = [".css", ".js", ".jpeg", ".jpg", ".png", ".gif", ".webp", ".ico", ".mp4"].includes(ext);
  return {
    "Content-Type": mimeTypes[ext] || "application/octet-stream",
    "Cache-Control": isAsset ? "public, max-age=86400" : "no-cache",
    ...securityHeaders()
  };
}

async function handleApi(req, res, url) {
  if (req.method === "GET" && url.pathname === "/api/health") {
    sendJson(res, 200, { ok: true, service: "clarity-water-backend" });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/content") {
    sendJson(res, 200, readJsonFile(CONTENT_FILE, {}));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/login") {
    if (isRateLimited(req)) {
      sendJson(res, 429, { ok: false, error: "Too many login attempts. Please try again later." });
      return;
    }

    const parsed = await readJsonBody(req);
    const username = String(parsed.username || "").trim();
    const password = String(parsed.password || "");
    const valid = timingSafeEqualText(username, ADMIN_USERNAME) && verifyPassword(password);

    recordLoginAttempt(req, valid);

    if (!valid) {
      sendJson(res, 401, { ok: false, error: "Invalid username or password." });
      return;
    }

    const session = createSession(username);
    const secure = req.headers["x-forwarded-proto"] === "https";
    sendJsonWithHeaders(res, 200, { ok: true, user: { username }, csrfToken: session.csrfToken }, {
      "Set-Cookie": cookieHeader(SESSION_COOKIE, session.id, {
        maxAge: Math.floor(SESSION_TTL_MS / 1000),
        secure
      })
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/admin/logout") {
    const session = requireAdmin(req, res);
    if (!session) return;
    database().prepare("DELETE FROM admin_sessions WHERE id = ?").run(session.id);
    sendJsonWithHeaders(res, 200, { ok: true }, {
      "Set-Cookie": cookieHeader(SESSION_COOKIE, "", { maxAge: 0 })
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/session") {
    const session = getSession(req);
    if (!session) {
      sendJson(res, 401, { ok: false, error: "Please sign in to continue." });
      return;
    }
    sendJson(res, 200, { ok: true, user: { username: session.username }, csrfToken: session.csrfToken });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/content") {
    if (!requireAdmin(req, res)) return;
    sendJson(res, 200, contentWithIds(readJsonFile(CONTENT_FILE, {})));
    return;
  }

  if (req.method === "POST" && url.pathname.startsWith("/api/admin/content/")) {
    if (!requireAdmin(req, res)) return;
    const collection = url.pathname.split("/").pop();

    if (!CONTENT_COLLECTIONS.has(collection)) {
      sendJson(res, 404, { ok: false, error: "Content collection not found." });
      return;
    }

    const parsed = await readJsonBody(req);
    const result = normalizeContentItem(collection, parsed);

    if (result.error) {
      sendJson(res, 400, { ok: false, error: result.error });
      return;
    }

    const content = contentWithIds(readJsonFile(CONTENT_FILE, {}));
    content[collection].unshift(result.value);
    writeJsonFile(CONTENT_FILE, content);
    sendJson(res, 201, { ok: true, item: result.value });
    return;
  }

  if (req.method === "DELETE" && url.pathname.startsWith("/api/admin/content/")) {
    if (!requireAdmin(req, res)) return;
    const [, , , , collection, id] = url.pathname.split("/");

    if (!CONTENT_COLLECTIONS.has(collection) || !id) {
      sendJson(res, 404, { ok: false, error: "Content item not found." });
      return;
    }

    const content = contentWithIds(readJsonFile(CONTENT_FILE, {}));
    const before = content[collection].length;
    content[collection] = content[collection].filter((item) => item.id !== id);

    if (content[collection].length === before) {
      sendJson(res, 404, { ok: false, error: "Content item not found." });
      return;
    }

    writeJsonFile(CONTENT_FILE, content);
    sendJson(res, 200, { ok: true });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/quotes") {
    if (!requireAdmin(req, res)) return;

    sendJson(res, 200, readJsonFile(QUOTES_FILE, []));
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/summary") {
    if (!requireAdmin(req, res)) return;
    const stock = readJsonFile(STOCK_FILE, []);
    const requests = readJsonFile(QUOTES_FILE, []);
    const quotations = readJsonFile(QUOTATIONS_FILE, []);
    const invoices = readJsonFile(INVOICES_FILE, []);
    sendJson(res, 200, {
      stockItems: stock.length,
      lowStock: stock.filter((item) => Number(item.quantity) <= Number(item.reorderLevel || 0)).length,
      requests: requests.length,
      quotations: quotations.length,
      invoices: invoices.length,
      invoiceValue: invoices.reduce((sum, invoice) => sum + Number(invoice.total || 0), 0)
    });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/analytics") {
    if (!requireAdmin(req, res)) return;
    sendJson(res, 200, operationalAnalytics());
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/admin/reports") {
    if (!requireAdmin(req, res)) return;
    const type = url.searchParams.get("type");
    const analytics = operationalAnalytics();
    if (type === "inventory") {
      const stock = readJsonFile(STOCK_FILE, []);
      sendCsv(res, "clarity-inventory-report.csv", ["Item", "Category", "SKU", "Quantity", "Reorder level", "Unit price", "Stock value", "Status"], stock.map((item) => [item.name, item.category, item.sku, item.quantity, item.reorderLevel, item.unitPrice, money(item.quantity) * money(item.unitPrice), Number(item.quantity) <= Number(item.reorderLevel || 0) ? "Reorder" : "Healthy"]));
      return;
    }
    if (type === "content") {
      const content = contentWithIds(readJsonFile(CONTENT_FILE, {}));
      const rows = Object.entries({ Products: content.products, Projects: content.projects, "Shop items": content.shopItems, Careers: content.careers }).flatMap(([collection, items]) => (items || []).map((item) => [collection, item.title, item.category || "", item.price || "", item.description || item.text || ""]));
      sendCsv(res, "clarity-content-report.csv", ["Collection", "Title", "Category", "Price", "Description"], rows);
      return;
    }
    if (type === "activity") {
      const quotations = readJsonFile(QUOTATIONS_FILE, []);
      const invoices = readJsonFile(INVOICES_FILE, []);
      const requests = readJsonFile(QUOTES_FILE, []);
      const rows = [
        ...quotations.map((item) => ["Quotation", item.number, item.customerName, item.customerPhone, item.total, item.status, item.createdAt]),
        ...invoices.map((item) => ["Invoice", item.number, item.customerName, item.customerPhone, item.total, item.status, item.createdAt]),
        ...requests.map((item) => ["Request", item.service, item.name, item.phone, "", "", item.createdAt || ""])
      ];
      sendCsv(res, "clarity-activity-report.csv", ["Type", "Reference / Service", "Customer", "Contact", "Value", "Status", "Created"], rows);
      return;
    }
    sendJson(res, 400, { ok: false, error: "Choose inventory, activity or content report." });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/stock") {
    if (!requireAdmin(req, res)) return;
    sendJson(res, 200, readJsonFile(STOCK_FILE, []));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/stock") {
    if (!requireAdmin(req, res)) return;
    const parsed = await readJsonBody(req);
    const item = {
      id: crypto.randomUUID(),
      name: String(parsed.name || "").trim(),
      category: String(parsed.category || "").trim(),
      sku: String(parsed.sku || "").trim(),
      quantity: Math.max(0, Math.floor(money(parsed.quantity))),
      reorderLevel: Math.max(0, Math.floor(money(parsed.reorderLevel))),
      unitPrice: money(parsed.unitPrice),
      updatedAt: new Date().toISOString()
    };

    if (item.name.length < 2) {
      sendJson(res, 400, { ok: false, error: "Stock item name is required." });
      return;
    }

    const stock = readJsonFile(STOCK_FILE, []);
    stock.unshift(item);
    writeJsonFile(STOCK_FILE, stock);
    sendJson(res, 201, { ok: true, item });
    return;
  }

  if (req.method === "PUT" && url.pathname.startsWith("/api/stock/")) {
    if (!requireAdmin(req, res)) return;
    const id = url.pathname.split("/").pop();
    const parsed = await readJsonBody(req);
    const stock = readJsonFile(STOCK_FILE, []);
    const index = stock.findIndex((item) => item.id === id);

    if (index === -1) {
      sendJson(res, 404, { ok: false, error: "Stock item not found." });
      return;
    }

    stock[index] = {
      ...stock[index],
      name: String(parsed.name || stock[index].name).trim(),
      category: String(parsed.category || stock[index].category || "").trim(),
      sku: String(parsed.sku || stock[index].sku || "").trim(),
      quantity: parsed.quantity === undefined ? stock[index].quantity : Math.max(0, Math.floor(money(parsed.quantity))),
      reorderLevel: parsed.reorderLevel === undefined ? stock[index].reorderLevel : Math.max(0, Math.floor(money(parsed.reorderLevel))),
      unitPrice: parsed.unitPrice === undefined ? stock[index].unitPrice : money(parsed.unitPrice),
      updatedAt: new Date().toISOString()
    };

    writeJsonFile(STOCK_FILE, stock);
    sendJson(res, 200, { ok: true, item: stock[index] });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/quotations") {
    if (!requireAdmin(req, res)) return;
    sendJson(res, 200, readJsonFile(QUOTATIONS_FILE, []));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/quotations") {
    if (!requireAdmin(req, res)) return;
    const parsed = await readJsonBody(req);
    const quotations = readJsonFile(QUOTATIONS_FILE, []);
    const result = buildDocument("quotation", parsed, quotations.length);
    if (result.error) {
      sendJson(res, 400, { ok: false, error: result.error });
      return;
    }
    quotations.unshift(result.value);
    writeJsonFile(QUOTATIONS_FILE, quotations);
    sendJson(res, 201, { ok: true, quotation: result.value });
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/invoices") {
    if (!requireAdmin(req, res)) return;
    sendJson(res, 200, readJsonFile(INVOICES_FILE, []));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/invoices") {
    if (!requireAdmin(req, res)) return;
    const parsed = await readJsonBody(req);
    const invoices = readJsonFile(INVOICES_FILE, []);
    const result = buildDocument("invoice", parsed, invoices.length);
    if (result.error) {
      sendJson(res, 400, { ok: false, error: result.error });
      return;
    }
    const stockResult = reduceStockForInvoice(result.value);
    if (stockResult.error) {
      sendJson(res, 400, { ok: false, error: stockResult.error });
      return;
    }
    invoices.unshift(result.value);
    writeJsonFile(INVOICES_FILE, invoices);
    sendJson(res, 201, { ok: true, invoice: result.value });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/quotes") {
    try {
      if (isQuoteRateLimited(req)) {
        sendJson(res, 429, { ok: false, error: "Too many quote requests. Please try again in a few minutes." });
        return;
      }
      recordQuoteAttempt(req);
      const parsed = await readJsonBody(req);
      const result = validateQuote(parsed);

      if (result.error) {
        sendJson(res, 400, { ok: false, error: result.error });
        return;
      }

      const quote = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        status: "new",
        ...result.value
      };
      const quotes = readJsonFile(QUOTES_FILE, []);
      quotes.unshift(quote);
      writeJsonFile(QUOTES_FILE, quotes);

      sendJson(res, 201, {
        ok: true,
        message: "Quote request received.",
        quote
      });
    } catch (error) {
      sendJson(res, 400, { ok: false, error: "Invalid JSON request." });
    }
    return;
  }

  sendJson(res, 404, { ok: false, error: "API route not found." });
}

function serveStatic(req, res, url) {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405, {
      "Content-Type": "text/plain; charset=utf-8",
      "Allow": "GET, HEAD",
      ...securityHeaders()
    });
    res.end("Method not allowed");
    return;
  }

  const filePath = safeStaticPath(url.pathname);
  const dataDir = `${DATA_DIR}${path.sep}`;
  if (
    !filePath ||
    filePath === DATA_DIR ||
    filePath.startsWith(dataDir) ||
    !fs.existsSync(filePath) ||
    fs.statSync(filePath).isDirectory()
  ) {
    res.writeHead(404, {
      "Content-Type": "text/plain; charset=utf-8",
      ...securityHeaders()
    });
    res.end("Not found");
    return;
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, staticHeaders(ext));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  const stream = fs.createReadStream(filePath);
  stream.on("error", (err) => {
    // Log and return a 500 so the request does not hang or crash the server
    console.error("Error streaming static file:", err);
    if (!res.headersSent) {
      res.writeHead(500, {
        "Content-Type": "text/plain; charset=utf-8",
        ...securityHeaders()
      });
    }
    res.end("Server error");
  });
  stream.pipe(res);
}

assertProductionConfig();
ensureStorage();

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname.startsWith("/api/")) {
    try {
      await handleApi(req, res, url);
    } catch (error) {
      sendJson(res, error.statusCode || 400, { ok: false, error: error.message || "Bad request." });
    }
    return;
  }

  serveStatic(req, res, url);
});

server.listen(PORT, () => {
  console.log(`Clarity Water website running at http://localhost:${PORT}`);
});
