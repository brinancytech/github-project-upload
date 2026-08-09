const loginPanel = document.querySelector("#login-panel");
const dashboard = document.querySelector("#dashboard");
const loginForm = document.querySelector("#login-form");
const usernameInput = document.querySelector("#admin-username");
const passwordInput = document.querySelector("#admin-password");
const loginMessage = document.querySelector("#login-message");
const logoutButton = document.querySelector("#logout-button");
const summaryGrid = document.querySelector("#summary-grid");
const stockForm = document.querySelector("#stock-form");
const stockTable = document.querySelector("#stock-table");
const documentForm = document.querySelector("#document-form");
const lineItems = document.querySelector("#line-items");
const addLineButton = document.querySelector("#add-line-button");
const documentMessage = document.querySelector("#document-message");
const requestList = document.querySelector("#request-list");
const documentList = document.querySelector("#document-list");
const contentForms = [...document.querySelectorAll("[data-content-form]")];
const contentMessage = document.querySelector("#content-message");
const adminProductsList = document.querySelector("#admin-products-list");
const adminProjectsList = document.querySelector("#admin-projects-list");
const adminShopList = document.querySelector("#admin-shop-list");
const adminCareersList = document.querySelector("#admin-careers-list");
const adminMenuLinks = [...document.querySelectorAll(".admin-menu a")];
const inventoryChart = document.querySelector("#inventory-chart");
const inventoryChartLabel = document.querySelector("#inventory-chart-label");
const inventoryChartTotal = document.querySelector("#inventory-chart-total");
const contentChart = document.querySelector("#content-chart");
const contentChartTotal = document.querySelector("#content-chart-total");
const printReportButton = document.querySelector("#print-report");
const requestInboxButton = document.querySelector("#request-inbox-button");
const requestInboxPanel = document.querySelector("#request-inbox-panel");
const requestInboxCount = document.querySelector("#request-inbox-count");
const requestInboxTotal = document.querySelector("#request-inbox-total");
const requestInboxList = document.querySelector("#request-inbox-list");

let requestRefreshTimer;
let csrfToken = "";

let state = {
  summary: {},
  analytics: { inventory: {}, activity: {}, content: {} },
  stock: [],
  requests: [],
  quotations: [],
  invoices: [],
  content: {
    products: [],
    projects: [],
    shopItems: [],
    careers: []
  }
};

function money(value) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0
  }).format(Number(value || 0));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => resolve(reader.result));
    reader.addEventListener("error", () => reject(new Error("Could not read the selected image.")));
    reader.readAsDataURL(file);
  });
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      ...(options.headers || {})
    }
  });

  const body = await response.text();
  let payload = {};

  if (body) {
    try {
      payload = JSON.parse(body);
    } catch (error) {
      throw new Error(`Unexpected response from ${path} (${response.status}).`);
    }
  }

  if (!response.ok) {
    throw new Error(payload.error || `Request failed (${response.status}).`);
  }

  return payload;
}

function showDashboard() {
  loginPanel.classList.add("is-hidden");
  dashboard.classList.remove("is-hidden");
  loginMessage.textContent = "";
}

function showLogin() {
  dashboard.classList.add("is-hidden");
  loginPanel.classList.remove("is-hidden");
  passwordInput.value = "";
  stopRequestPolling();
}

function setActiveAdminSection(hash) {
  adminMenuLinks.forEach((link) => {
    link.classList.toggle("is-active", link.getAttribute("href") === hash);
  });
}

async function loadAdminData() {
  const [summary, analytics, stock, requests, quotations, invoices, content] = await Promise.all([
    api("/api/admin/summary"),
    api("/api/admin/analytics"),
    api("/api/stock"),
    api("/api/quotes"),
    api("/api/quotations"),
    api("/api/invoices"),
    api("/api/admin/content")
  ]);

  state = { summary, analytics, stock, requests, quotations, invoices, content };
  renderDashboard();
}

function renderDashboard() {
  summaryGrid.innerHTML = [
    ["Stock Items", state.summary.stockItems],
    ["Low Stock", state.summary.lowStock],
    ["Requests", state.summary.requests],
    ["Quotations", state.summary.quotations],
    ["Invoice Value", money(state.summary.invoiceValue)]
  ].map(([label, value]) => `<article class="summary-card"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value)}</strong></article>`).join("");

  renderStock();
  renderRequests();
  renderRequestInbox();
  renderDocuments();
  renderContent();
  renderReports();
  if (!lineItems.children.length) addLine();
}

function renderReports() {
  const stockCount = Number(state.analytics.inventory.totalItems || 0);
  const lowStockCount = Number(state.analytics.inventory.lowStock || 0);
  const healthyStockCount = Number(state.analytics.inventory.healthyStock || 0);
  const healthyPercent = stockCount ? Math.round((healthyStockCount / stockCount) * 100) : 100;

  inventoryChart.style.setProperty("--healthy", `${healthyPercent}%`);
  inventoryChartLabel.innerHTML = `${healthyPercent}%<small>healthy</small>`;
  inventoryChartTotal.textContent = `${stockCount} items`;

  const contentCounts = [
    ["Products", state.analytics.content.products || 0],
    ["Projects", state.analytics.content.projects || 0],
    ["Shop", state.analytics.content.shopItems || 0],
    ["Careers", state.analytics.content.careers || 0]
  ];
  const contentTotal = contentCounts.reduce((total, [, count]) => total + count, 0);
  const highest = Math.max(...contentCounts.map(([, count]) => count), 1);
  contentChartTotal.textContent = `${contentTotal} published`;
  contentChart.innerHTML = contentCounts.map(([label, count]) => `
    <div class="bar-row"><span>${escapeHtml(label)}</span><div class="bar-track"><div class="bar-fill" style="width:${Math.round((count / highest) * 100)}%"></div></div><strong>${count}</strong></div>
  `).join("");
}

async function generateReport(type) {
  const response = await fetch(`/api/admin/reports?type=${encodeURIComponent(type)}`, { credentials: "same-origin" });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Could not generate this report.");
  }
  const file = await response.blob();
  const filename = response.headers.get("content-disposition")?.match(/filename="?([^";]+)"?/)?.[1] || `clarity-${type}-report.csv`;
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function printOperationsReport() {
  const lowStock = state.analytics.inventory.lowStockItems || [];
  const html = `<!doctype html><html><head><title>Clarity Operations Summary</title><style>body{font-family:Arial,sans-serif;margin:38px;color:#18242f}h1,h2{color:#034c84}table{width:100%;border-collapse:collapse;margin:12px 0 28px}th,td{border-bottom:1px solid #dce4ea;padding:9px;text-align:left}th{background:#f4f8fb}.stats{display:flex;gap:14px;flex-wrap:wrap}.stat{border:1px solid #dce4ea;padding:14px;min-width:130px}.stat b{display:block;font-size:25px;color:#034c84}</style></head><body><h1>Clarity Water Operations Summary</h1><p>Generated ${new Date(state.analytics.generatedAt || Date.now()).toLocaleString("en-KE")}</p><div class="stats"><div class="stat"><b>${state.analytics.inventory.totalItems || 0}</b>Stock items</div><div class="stat"><b>${state.analytics.inventory.lowStock || 0}</b>Low stock</div><div class="stat"><b>${state.analytics.activity.requests || 0}</b>Requests</div><div class="stat"><b>${state.analytics.activity.quotations + state.analytics.activity.invoices || 0}</b>Documents</div><div class="stat"><b>${escapeHtml(money(state.analytics.activity.invoiceValue))}</b>Invoice value</div></div><h2>Low-stock items</h2><table><tr><th>Item</th><th>Quantity</th><th>Reorder level</th></tr>${lowStock.map((item) => `<tr><td>${escapeHtml(item.name)}</td><td>${escapeHtml(item.quantity)}</td><td>${escapeHtml(item.reorderLevel)}</td></tr>`).join("") || "<tr><td colspan=\"3\">No low-stock items.</td></tr>"}</table><h2>Published website content</h2><table><tr><th>Collection</th><th>Items</th></tr><tr><td>Products</td><td>${state.analytics.content.products || 0}</td></tr><tr><td>Projects</td><td>${state.analytics.content.projects || 0}</td></tr><tr><td>Shop items</td><td>${state.analytics.content.shopItems || 0}</td></tr><tr><td>Career posters</td><td>${state.analytics.content.careers || 0}</td></tr></table></body></html>`;
  const reportWindow = window.open("", "_blank");
  reportWindow.document.write(html);
  reportWindow.document.close();
  reportWindow.focus();
  reportWindow.print();
}

function renderStock() {
  stockTable.innerHTML = state.stock.map((item) => {
    const lowStock = Number(item.quantity) <= Number(item.reorderLevel || 0);
    return `<tr class="${lowStock ? "low-stock" : ""}">
      <td><input class="stock-input" value="${escapeHtml(item.name)}" data-field="name" data-id="${escapeHtml(item.id)}"></td>
      <td><input class="stock-input" value="${escapeHtml(item.category || "")}" data-field="category" data-id="${escapeHtml(item.id)}"></td>
      <td><input class="stock-input" value="${escapeHtml(item.sku || "")}" data-field="sku" data-id="${escapeHtml(item.id)}"></td>
      <td><input class="stock-input" type="number" min="0" value="${escapeHtml(item.quantity)}" data-field="quantity" data-id="${escapeHtml(item.id)}"></td>
      <td><input class="stock-input" type="number" min="0" value="${escapeHtml(item.reorderLevel || 0)}" data-field="reorderLevel" data-id="${escapeHtml(item.id)}"></td>
      <td><input class="stock-input" type="number" min="0" value="${escapeHtml(item.unitPrice || 0)}" data-field="unitPrice" data-id="${escapeHtml(item.id)}"></td>
      <td><button type="button" data-save-stock="${escapeHtml(item.id)}">Save</button></td>
    </tr>`;
  }).join("");
}

function stockOptions() {
  return [`<option value="">Custom item</option>`, ...state.stock.map((item) => (
    `<option value="${escapeHtml(item.id)}" data-price="${escapeHtml(item.unitPrice)}" data-name="${escapeHtml(item.name)}">${escapeHtml(item.name)} (${escapeHtml(item.quantity)} in stock)</option>`
  ))].join("");
}

function addLine() {
  const row = document.createElement("div");
  row.className = "line-row";
  row.innerHTML = `
    <select class="line-stock">${stockOptions()}</select>
    <input class="line-description" type="text" placeholder="Description" required>
    <input class="line-quantity" type="number" min="1" value="1" required>
    <input class="line-price" type="number" min="0" step="0.01" placeholder="Unit price" required>
    <button class="remove-line" type="button">Remove</button>
  `;
  lineItems.appendChild(row);
}

function collectLineItems() {
  return [...lineItems.querySelectorAll(".line-row")].map((row) => ({
    stockId: row.querySelector(".line-stock").value,
    description: row.querySelector(".line-description").value,
    quantity: row.querySelector(".line-quantity").value,
    unitPrice: row.querySelector(".line-price").value
  }));
}

function renderRequests() {
  requestList.innerHTML = state.requests.length ? state.requests.map((request) => (
    `<article class="record-card">
      <h3>${escapeHtml(request.name)}</h3>
      <p>${escapeHtml(request.service)} | ${escapeHtml(request.phone)}</p>
      <p>${escapeHtml(request.details)}</p>
    </article>`
  )).join("") : `<p>No customer requests yet.</p>`;
}

function requestDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}

function renderRequestInbox() {
  const count = state.requests.length;
  requestInboxCount.textContent = count > 99 ? "99+" : count;
  requestInboxCount.classList.toggle("is-hidden", !count);
  requestInboxTotal.textContent = `${count} request${count === 1 ? "" : "s"}`;
  requestInboxList.innerHTML = count ? state.requests.map((request) => `
    <a class="request-inbox-item" href="#customer-requests">
      <strong>${escapeHtml(request.name)}</strong>
      <span>${escapeHtml(request.service || "Customer request")} · ${escapeHtml(requestDate(request.createdAt))}</span>
    </a>
  `).join("") : `<p class="request-inbox-empty">No customer requests yet.</p>`;
}

function setRequestInbox(open) {
  requestInboxButton.setAttribute("aria-expanded", String(open));
  requestInboxPanel.classList.toggle("is-hidden", !open);
}

function startRequestPolling() {
  stopRequestPolling();
  requestRefreshTimer = window.setInterval(() => {
    if (!document.hidden) loadAdminData().catch(() => {});
  }, 30000);
}

function stopRequestPolling() {
  if (requestRefreshTimer) window.clearInterval(requestRefreshTimer);
  requestRefreshTimer = undefined;
}

function renderDocuments() {
  const docs = [
    ...state.quotations.map((doc) => ({ ...doc, label: "Quotation" })),
    ...state.invoices.map((doc) => ({ ...doc, label: "Invoice" }))
  ].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  documentList.innerHTML = docs.length ? docs.map((doc) => (
    `<article class="record-card">
      <h3>${escapeHtml(doc.number)} - ${escapeHtml(doc.customerName)}</h3>
      <p>${escapeHtml(doc.label)} | ${escapeHtml(money(doc.total))} | ${escapeHtml(doc.status)}</p>
      <button type="button" data-print-document="${escapeHtml(doc.type)}:${escapeHtml(doc.id)}">Print</button>
    </article>`
  )).join("") : `<p>No quotations or invoices yet.</p>`;
}

function renderContentList(target, collection, items) {
  target.innerHTML = items.length ? items.map((item) => (
    `<article class="record-card">
      ${item.image ? `<img class="record-thumb" src="${escapeHtml(item.image)}" alt="">` : ""}
      <h3>${escapeHtml(item.title)}</h3>
      ${item.category ? `<p>${escapeHtml(item.category)}</p>` : ""}
      ${item.price ? `<p>${money(item.price)}</p>` : ""}
      <p>${escapeHtml(item.description || item.text || "")}</p>
      <button type="button" data-delete-content="${collection}:${escapeHtml(item.id)}">Remove</button>
    </article>`
  )).join("") : `<p>No items added yet.</p>`;
}

function renderContent() {
  renderContentList(adminProductsList, "products", state.content.products || []);
  renderContentList(adminProjectsList, "projects", state.content.projects || []);
  renderContentList(adminShopList, "shopItems", state.content.shopItems || []);
  renderContentList(adminCareersList, "careers", state.content.careers || []);
}

function printableDocument(doc) {
  const rows = doc.items.map((item) => `
    <tr>
      <td>${escapeHtml(item.description)}</td>
      <td>${escapeHtml(item.quantity)}</td>
      <td>${escapeHtml(money(item.unitPrice))}</td>
      <td>${escapeHtml(money(item.lineTotal))}</td>
    </tr>
  `).join("");

  const html = `<!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(doc.number)}</title>
        <style>
          body{font-family:Arial,sans-serif;margin:36px;color:#1f2a33}
          img{max-width:680px;width:100%;margin-bottom:24px}
          h1{color:#034c84}
          table{width:100%;border-collapse:collapse;margin-top:22px}
          th,td{border-bottom:1px solid #dce4ea;padding:10px;text-align:left}
          .totals{max-width:300px;margin-left:auto;margin-top:20px}
          .totals p{display:flex;justify-content:space-between}
        </style>
      </head>
      <body>
        <img src="assets/clarity-letterhead.jpeg" alt="Clarity Water Technologies Limited">
        <h1>${doc.type === "invoice" ? "Invoice" : "Quotation"} ${escapeHtml(doc.number)}</h1>
        <p><strong>Customer:</strong> ${escapeHtml(doc.customerName)}</p>
        <p><strong>Phone:</strong> ${escapeHtml(doc.customerPhone || "")}</p>
        <p><strong>Email:</strong> ${escapeHtml(doc.customerEmail || "")}</p>
        <table>
          <thead><tr><th>Description</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div class="totals">
          <p><span>Subtotal</span><strong>${escapeHtml(money(doc.subtotal))}</strong></p>
          <p><span>Tax</span><strong>${escapeHtml(money(doc.tax))}</strong></p>
          <p><span>Total</span><strong>${escapeHtml(money(doc.total))}</strong></p>
        </div>
        <p>${escapeHtml(doc.notes || "")}</p>
      </body>
    </html>`;

  const printWindow = window.open("", "_blank");
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginMessage.textContent = "Signing in...";
  const credentials = {
    username: usernameInput.value.trim(),
    password: passwordInput.value
  };

  try {
    const session = await api("/api/admin/login", {
      method: "POST",
      body: JSON.stringify(credentials)
    });
    csrfToken = session.csrfToken || "";
    await loadAdminData();
    showDashboard();
    startRequestPolling();
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

logoutButton.addEventListener("click", async () => {
  await api("/api/admin/logout", { method: "POST" }).catch(() => {});
  csrfToken = "";
  showLogin();
});

adminMenuLinks.forEach((link) => {
  link.addEventListener("click", () => {
    setActiveAdminSection(link.getAttribute("href"));
  });
});

requestInboxButton.addEventListener("click", () => {
  setRequestInbox(requestInboxButton.getAttribute("aria-expanded") !== "true");
});

requestInboxPanel.addEventListener("click", (event) => {
  if (event.target.closest("a")) setRequestInbox(false);
});

document.addEventListener("click", (event) => {
  if (!event.target.closest(".request-inbox")) setRequestInbox(false);
});

stockForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(stockForm));
  await api("/api/stock", { method: "POST", body: JSON.stringify(data) });
  stockForm.reset();
  await loadAdminData();
});

stockTable.addEventListener("click", async (event) => {
  const id = event.target.dataset.saveStock;
  if (!id) return;
  const inputs = [...stockTable.querySelectorAll(`[data-id="${id}"]`)];
  const data = Object.fromEntries(inputs.map((input) => [input.dataset.field, input.value]));
  await api(`/api/stock/${id}`, { method: "PUT", body: JSON.stringify(data) });
  await loadAdminData();
});

addLineButton.addEventListener("click", addLine);

lineItems.addEventListener("change", (event) => {
  if (!event.target.classList.contains("line-stock")) return;
  const option = event.target.selectedOptions[0];
  const row = event.target.closest(".line-row");
  row.querySelector(".line-description").value = option.dataset.name || "";
  row.querySelector(".line-price").value = option.dataset.price || "";
});

lineItems.addEventListener("click", (event) => {
  if (!event.target.classList.contains("remove-line")) return;
  if (lineItems.children.length > 1) event.target.closest(".line-row").remove();
});

documentForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(documentForm));
  const type = data.type;
  const payload = {
    ...data,
    items: collectLineItems()
  };
  const result = await api(type === "invoice" ? "/api/invoices" : "/api/quotations", {
    method: "POST",
    body: JSON.stringify(payload)
  });
  const doc = result.invoice || result.quotation;
  documentMessage.textContent = `${doc.number} generated successfully.`;
  documentForm.reset();
  lineItems.innerHTML = "";
  addLine();
  await loadAdminData();
});

documentList.addEventListener("click", (event) => {
  const value = event.target.dataset.printDocument;
  if (!value) return;
  const [type, id] = value.split(":");
  const source = type === "invoice" ? state.invoices : state.quotations;
  const doc = source.find((item) => item.id === id);
  if (doc) printableDocument(doc);
});

document.querySelectorAll("[data-report]").forEach((button) => {
  button.addEventListener("click", async () => {
    const originalLabel = button.textContent;
    button.disabled = true;
    button.textContent = "Generating...";
    try {
      await generateReport(button.dataset.report);
    } catch (error) {
      documentMessage.textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = originalLabel;
    }
  });
});

printReportButton.addEventListener("click", printOperationsReport);

contentForms.forEach((form) => {
  const imageInput = form.querySelector('input[type="file"][name="image"]');

  imageInput?.addEventListener("change", async () => {
    const imageFile = imageInput.files?.[0];
    form.querySelector(".image-preview")?.remove();
    if (!imageFile || !imageFile.type.startsWith("image/")) return;

    const preview = document.createElement("img");
    preview.className = "image-preview";
    preview.alt = "Selected upload preview";
    preview.src = await fileToDataUrl(imageFile);
    imageInput.closest(".file-field").after(preview);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const collection = form.dataset.contentForm;
    const data = Object.fromEntries(new FormData(form));
    const imageFile = imageInput?.files?.[0];

    if (imageFile) {
      if (!imageFile.type.startsWith("image/")) {
        contentMessage.textContent = "Please choose a valid image file.";
        return;
      }
      if (imageFile.size > 3_500_000) {
        contentMessage.textContent = "Please choose an image smaller than 3.5 MB.";
        return;
      }
      data.image = await fileToDataUrl(imageFile);
    } else {
      delete data.image;
    }

    try {
      await api(`/api/admin/content/${collection}`, {
        method: "POST",
        body: JSON.stringify(data)
      });
      contentMessage.textContent = "Website content updated.";
      form.reset();
      form.querySelector(".image-preview")?.remove();
      await loadAdminData();
    } catch (error) {
      contentMessage.textContent = error.message;
    }
  });
});

[adminProductsList, adminProjectsList, adminShopList, adminCareersList].forEach((list) => {
  list.addEventListener("click", async (event) => {
    const value = event.target.dataset.deleteContent;
    if (!value) return;
    const [collection, id] = value.split(":");
    await api(`/api/admin/content/${collection}/${encodeURIComponent(id)}`, { method: "DELETE" });
    contentMessage.textContent = "Website content removed.";
    await loadAdminData();
  });
});

api("/api/admin/session")
  .then((session) => {
    csrfToken = session.csrfToken || "";
    return loadAdminData();
  })
  .then(() => {
    showDashboard();
    startRequestPolling();
  })
  .catch(showLogin);
