const pageCollections = [
  { selector: "[data-content-key]" }
];

let activeShopItems = [];
let basket = JSON.parse(localStorage.getItem("clarityShopBasket") || "[]");

const fallbackContent = {
  products: [
    {
      id: "products-borehole-drilling",
      title: "Borehole Drilling",
      category: "Water",
      description: "Site review, drilling guidance, casing, pump sizing and commissioning support.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/water-pumps_kenya.webp"
    },
    {
      id: "products-pumps",
      title: "Pumps",
      category: "Water",
      description: "Submersible, booster, surface and solar pumping solutions for domestic, agricultural and commercial use.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/water-pumps_kenya.webp"
    },
    {
      id: "products-solar-backup",
      title: "Solar Panels & Backups",
      category: "Energy",
      description: "Panels, inverters and battery backup systems for dependable water and power operations.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/solar-solutions_1122667480.webp"
    }
  ],
  projects: [
    {
      id: "project-borehole-supply",
      title: "Borehole Supply",
      category: "Water Access",
      description: "Planning and equipment support for reliable groundwater access.",
      image: "images/solarpumping.jpeg",
      details: "A complete water-access approach, from site planning and drilling support to pump selection and dependable distribution."
    },
    {
      id: "project-solar-pumping",
      title: "Solar Pumping",
      category: "Solar Energy",
      description: "Power-efficient pumping systems for remote or high-demand sites.",
      image: "images/d2.jpeg",
      details: "Solar-powered pumping and control equipment designed to reduce running costs while keeping water moving when it matters."
    },
    {
      id: "project-water-storage",
      title: "Water Storage",
      category: "Storage Systems",
      description: "Tank and tower structures integrated with pumps and pressure needs.",
      image: "images/t4.jpg",
      details: "Elevated tanks, tower structures and pumping systems planned together for reliable storage, pressure and supply."
    }
  ],
  shopItems: [
    {
      id: "shop-pumps",
      title: "Submersible Borehole Pump",
      category: "Pumps",
      price: 45000,
      description: "Reliable borehole pump for domestic, farm and light commercial water supply.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/water-pumps_kenya.webp"
    },
    {
      id: "shop-solar-equipment",
      title: "Solar Backup Kit",
      category: "Solar",
      price: 85000,
      description: "Panel, inverter and battery backup package for keeping water systems running.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/solar-solutions_1122667480.webp"
    },
    {
      id: "shop-tanks-treatment",
      title: "Water Treatment Filter",
      category: "Treatment",
      price: 18500,
      description: "Compact filtration unit for improving water clarity and everyday usability.",
      image: "https://www.davisandshirtliff.com/images/com_hikashop/upload/thumbnails/215x300/water-treatment_1927183718.jpg"
    }
  ],
  careers: [],
  impactItems: [
    {
      id: "impact-water-access",
      title: "Water Access",
      description: "Boreholes, storage and pumping systems that help communities and sites stay supplied."
    },
    {
      id: "impact-clean-water",
      title: "Clean Water",
      description: "Treatment services that help make water safer for daily use."
    },
    {
      id: "impact-reliable-power",
      title: "Reliable Power",
      description: "Solar and backup systems that keep water infrastructure running."
    }
  ]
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

function basketQuantity() {
  return basket.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function basketItemQuantity(id) {
  const item = basket.find((basketItem) => basketItem.id === id);
  return Number(item?.quantity || 0);
}

function updateBasketCount() {
  document.querySelectorAll(".basket-count").forEach((count) => {
    count.textContent = String(basketQuantity());
  });
}

function saveBasket() {
  basket = basket.filter((item) => Number(item.quantity || 0) > 0);
  localStorage.setItem("clarityShopBasket", JSON.stringify(basket));
  updateBasketCount();
}

function renderCards(target, items) {
  if (!items.length) {
    renderEmptyState(target);
    return;
  }

  if (target.id === "shop-grid") {
    renderShopCards(target, items);
    return;
  }

  if (target.id === "projects-grid") {
    renderProjectCards(target, items);
    return;
  }

  target.innerHTML = items.map((item) => `
    <article class="content-card">
      ${item.image ? `<img src="${escapeHtml(item.image)}" alt="">` : ""}
      <h2>${escapeHtml(item.title)}</h2>
      ${item.category ? `<p class="content-tag">${escapeHtml(item.category)}</p>` : ""}
      <p>${escapeHtml(item.description || item.text || "")}</p>
    </article>
  `).join("");
}

function renderProjectCards(target, items) {
  const projectImages = {
    "project-borehole-supply": "images/solarpumping.jpeg",
    "project-solar-pumping": "images/d2.jpeg",
    "project-water-storage": "images/t4.jpg"
  };

  target.innerHTML = items.map((item) => {
    const image = item.image || projectImages[item.id] || "images/t4.jpg";
    const description = item.description || item.text || "";
    const details = item.details || description;
    const category = item.category || "Featured Project";
    return `
      <article class="content-card project-card" data-project-title="${escapeHtml(item.title)}" data-project-category="${escapeHtml(category)}" data-project-image="${escapeHtml(image)}" data-project-description="${escapeHtml(details)}" tabindex="0">
        <img src="${escapeHtml(image)}" alt="${escapeHtml(item.title)} project">
        <div class="project-card-body">
          <p class="content-tag">${escapeHtml(category)}</p>
          <h2>${escapeHtml(item.title)}</h2>
          <p>${escapeHtml(description)}</p>
          <button type="button" class="project-card-button">View project <span aria-hidden="true">&rarr;</span></button>
        </div>
      </article>
    `;
  }).join("");
}

function initProjectDialog() {
  const grid = document.querySelector("#projects-grid");
  const dialog = document.querySelector("#project-dialog");
  if (!grid || !dialog) return;

  const image = dialog.querySelector("#project-dialog-image");
  const category = dialog.querySelector("#project-dialog-category");
  const title = dialog.querySelector("#project-dialog-title");
  const description = dialog.querySelector("#project-dialog-description");
  const openProject = (card) => {
    image.src = card.dataset.projectImage;
    image.alt = `${card.dataset.projectTitle} project`;
    category.textContent = card.dataset.projectCategory;
    title.textContent = card.dataset.projectTitle;
    description.textContent = card.dataset.projectDescription;
    dialog.showModal();
  };

  grid.addEventListener("click", (event) => {
    const card = event.target.closest(".project-card");
    if (card && grid.contains(card)) openProject(card);
  });
  grid.addEventListener("keydown", (event) => {
    const card = event.target.closest(".project-card");
    if (!card || !grid.contains(card) || !["Enter", " "].includes(event.key)) return;
    event.preventDefault();
    openProject(card);
  });
  dialog.querySelector(".project-dialog-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

function initProjectSlider() {
  const slider = document.querySelector("#project-slider");
  if (!slider) return;

  const slides = [...slider.querySelectorAll(".project-slide")];
  const dots = slider.querySelector(".project-slider-dots");
  if (slides.length < 2 || !dots) return;

  let activeIndex = 0;
  let timer;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  dots.innerHTML = slides.map((_, index) => `<button type="button" aria-label="Show project image ${index + 1}" aria-current="${index === 0 ? "true" : "false"}"></button>`).join("");
  const dotButtons = [...dots.querySelectorAll("button")];

  const showSlide = (index) => {
    activeIndex = (index + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => slide.classList.toggle("is-active", slideIndex === activeIndex));
    dotButtons.forEach((dot, dotIndex) => dot.setAttribute("aria-current", String(dotIndex === activeIndex)));
  };
  const restart = () => {
    window.clearInterval(timer);
    if (reduceMotion) return;
    timer = window.setInterval(() => showSlide(activeIndex + 1), 6000);
  };

  slider.querySelector(".previous").addEventListener("click", () => { showSlide(activeIndex - 1); restart(); });
  slider.querySelector(".next").addEventListener("click", () => { showSlide(activeIndex + 1); restart(); });
  dotButtons.forEach((dot, index) => dot.addEventListener("click", () => { showSlide(index); restart(); }));
  slider.addEventListener("mouseenter", () => window.clearInterval(timer));
  slider.addEventListener("mouseleave", restart);
  slider.addEventListener("focusin", () => window.clearInterval(timer));
  slider.addEventListener("focusout", (event) => { if (!slider.contains(event.relatedTarget)) restart(); });
  restart();
}

function renderEmptyState(target) {
  const message = target.dataset.emptyMessage || "No content has been published yet.";
  const title = target.id === "careers-grid" ? "No current job opportunities" : "Nothing published yet";

  target.innerHTML = `
    <article class="career-empty">
      <h2>${escapeHtml(title)}</h2>
      <p>${escapeHtml(message)}</p>
    </article>
  `;
}

function renderShopCards(target, items) {
  activeShopItems = items.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category || "Equipment",
    description: item.description || item.text || "",
    image: item.image || "",
    price: Number(item.price || 0)
  }));

  target.innerHTML = activeShopItems.map((item) => `
    <article class="content-card shop-card" data-shop-id="${escapeHtml(item.id)}" role="button" tabindex="0" aria-label="Add ${escapeHtml(item.title)} to basket">
      ${item.image ? `<img src="${escapeHtml(item.image)}" alt="">` : ""}
      <h2>${escapeHtml(item.title)}</h2>
      <p class="content-tag">${escapeHtml(item.category)}</p>
      <p>${escapeHtml(item.description)}</p>
      <strong>${money(item.price)}</strong>
      <button type="button" data-add-shop="${escapeHtml(item.id)}">${shopButtonLabel(item.id)}</button>
    </article>
  `).join("");
}

function shopButtonLabel(id) {
  const quantity = basketItemQuantity(id);
  return quantity ? `Added (${quantity})` : "Add to Basket";
}

function syncShopCard(id) {
  document.querySelectorAll("[data-add-shop]").forEach((button) => {
    if (button.dataset.addShop !== id) return;
    button.textContent = shopButtonLabel(id);
    button.classList.toggle("is-added", basketItemQuantity(id) > 0);
  });
}

function renderBasket() {
  const basketItems = document.querySelector("#basket-items");
  const basketTotal = document.querySelector("#basket-total");
  const checkout = document.querySelector("#basket-checkout");
  const whatsappCheckout = document.querySelector("#basket-whatsapp-checkout");
  if (!basketItems || !basketTotal || !checkout) return;

  basketItems.innerHTML = basket.length ? basket.map((item) => `
    <article class="basket-item">
      <div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(money(item.price))} each</p>
      </div>
      <div class="basket-actions">
        <button type="button" data-basket-minus="${escapeHtml(item.id)}" aria-label="Remove one ${escapeHtml(item.title)}">-</button>
        <span class="basket-quantity" aria-label="${escapeHtml(item.quantity)} selected">${escapeHtml(item.quantity)}</span>
        <button type="button" data-basket-plus="${escapeHtml(item.id)}" aria-label="Add one ${escapeHtml(item.title)}">+</button>
        <button type="button" data-basket-remove="${escapeHtml(item.id)}">Remove</button>
      </div>
    </article>
  `).join("") : `
    <article class="career-empty">
      <h2>Your basket is empty</h2>
      <p>Add equipment from the shop to prepare a quote request.</p>
    </article>
  `;

  const total = basket.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const summary = basket.map((item) => `${item.title} x${item.quantity}`).join(", ");
  basketTotal.textContent = money(total);
  checkout.href = summary
    ? `contact.html?items=${encodeURIComponent(summary)}&total=${encodeURIComponent(money(total))}`
    : "contact.html";
  checkout.setAttribute("aria-disabled", basket.length ? "false" : "true");
  checkout.classList.toggle("is-disabled", !basket.length);
  checkout.tabIndex = basket.length ? 0 : -1;

  if (whatsappCheckout) {
    const whatsappMessage = [
      "Hello Clarity Water Technologies, I would like to request a quote for:",
      ...basket.map((item) => `- ${item.title} x${item.quantity} (${money(item.price * item.quantity)})`),
      "",
      `Estimated total: ${money(total)}`
    ].join("\n");
    whatsappCheckout.href = basket.length
      ? `https://wa.me/254733289272?text=${encodeURIComponent(whatsappMessage)}`
      : "https://wa.me/254733289272";
    whatsappCheckout.setAttribute("aria-disabled", basket.length ? "false" : "true");
    whatsappCheckout.classList.toggle("is-disabled", !basket.length);
    whatsappCheckout.tabIndex = basket.length ? 0 : -1;
  }

  const clearButton = document.querySelector("#basket-clear");
  if (clearButton) clearButton.disabled = !basket.length;

  updateBasketCount();
}

function addToBasket(id) {
  const item = activeShopItems.find((shopItem) => shopItem.id === id);
  if (!item) return;

  const existing = basket.find((basketItem) => basketItem.id === id);
  if (existing) {
    existing.quantity += 1;
  } else {
    basket.push({ id: item.id, title: item.title, price: item.price, quantity: 1 });
  }

  saveBasket();
  syncShopCard(id);
}

function updateBasket(id, change) {
  const item = basket.find((basketItem) => basketItem.id === id);
  if (!item) return;

  item.quantity += change;
  if (item.quantity <= 0) basket = basket.filter((basketItem) => basketItem.id !== id);
  saveBasket();
  renderBasket();
}

function initShopBasket() {
  const shopGrid = document.querySelector("#shop-grid");
  if (!shopGrid) return;

  shopGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-shop-id]");
    if (!card || !shopGrid.contains(card)) return;
    addToBasket(card.dataset.shopId);
  });

  shopGrid.addEventListener("keydown", (event) => {
    if (!["Enter", " "].includes(event.key)) return;
    const card = event.target.closest("[data-shop-id]");
    if (!card || !shopGrid.contains(card)) return;
    event.preventDefault();
    addToBasket(card.dataset.shopId);
  });
}

function initBasketPage() {
  const basketItems = document.querySelector("#basket-items");
  const clearButton = document.querySelector("#basket-clear");
  if (!basketItems) return;

  basketItems.addEventListener("click", (event) => {
    const plus = event.target.dataset.basketPlus;
    const minus = event.target.dataset.basketMinus;
    const remove = event.target.dataset.basketRemove;
    if (plus) {
      updateBasket(plus, 1);
      return;
    }
    if (minus) {
      updateBasket(minus, -1);
      return;
    }
    if (remove) {
      basket = basket.filter((item) => item.id !== remove);
      saveBasket();
      renderBasket();
    }
  });

  clearButton?.addEventListener("click", () => {
    basket = [];
    saveBasket();
    renderBasket();
  });

  renderBasket();
}

async function loadPageContent() {
  const targets = pageCollections.flatMap((collection) => [...document.querySelectorAll(collection.selector)]);
  let content = fallbackContent;

  try {
    const response = await fetch("/api/content");
    if (response.ok) {
      const apiContent = await response.json();
      content = { ...fallbackContent, ...apiContent };
    }
  } catch (error) {
    // Static file previews and API downtime use fallback content.
  }

  targets.forEach((target) => {
    const key = target.dataset.contentKey;
    const items = Array.isArray(content[key]) ? content[key] : [];
    renderCards(target, items);
  });

  initShopBasket();
  initBasketPage();
  initProjectDialog();
  initProjectSlider();
  updateBasketCount();
}

loadPageContent();
updateBasketCount();
