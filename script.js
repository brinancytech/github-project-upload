const menuToggle = document.querySelector(".menu-toggle");
const nav = document.querySelector(".site-nav");
const searchToggle = document.querySelector(".search-toggle");
const searchBar = document.querySelector(".search-bar");
const panels = [...document.querySelectorAll(".hero-panel")];
const dots = [...document.querySelectorAll(".hero-dots button")];
const productGrid = document.querySelector("#product-grid");
const productSearch = document.querySelector("#product-search");
const productFilters = document.querySelector("#product-filters");
const plannerTabs = document.querySelector("#planner-tabs");
const plannerCard = document.querySelector("#planner-card");
const newsGrid = document.querySelector("#news-grid");
const aboutGrid = document.querySelector("#about-grid");
const quoteForm = document.querySelector("#quote-form");
const formMessage = document.querySelector("#form-message");
let activeSlide = 0;
let activeCategory = "All";
let activeService = 0;

let products = [
  {
    title: "Borehole Drilling",
    category: "Water",
    description: "Site assessment, drilling support, casing, pump selection and water access planning.",
    image: "images/solarpumping.jpeg"
  },
  {
    title: "Water Pumps",
    category: "Water",
    description: "Surface, booster, submersible and solar pump solutions for homes, farms and commercial sites.",
    image: "images/s2.jpeg"
  },
  {
    title: "Solar Panels & Backups",
    category: "Energy",
    description: "Solar panels, inverters, batteries and backup systems for dependable power.",
    image: "images/d2.jpeg"
  },
  {
    title: "Water Treatment",
    category: "Treatment",
    description: "Filtration, softening, reverse osmosis and treatment units for safer water.",
    image: "images/t6.jpeg"
  },
  {
    title: "Water Tower Structures",
    category: "Storage",
    description: "Elevated storage and tower structures designed around site needs and capacity.",
    image: "images/t4.jpg"
  },
  {
    title: "Irrigation Accessories",
    category: "Water",
    description: "Pressure tanks, water meters, fittings and practical accessories for water distribution.",
    image: "images/t7.jpeg"
  },
  {
    title: "Generators & Backup",
    category: "Energy",
    description: "Generator and backup equipment options for sites that need extra resilience.",
    image: "images/d3.jpeg"
  },
  {
    title: "Chemicals & Media",
    category: "Treatment",
    description: "Water treatment chemicals, media and support items for maintenance plans.",
    image: "images/t8.jpeg"
  }
];

let services = [
  {
    title: "Borehole Drilling",
    summary: "Plan, drill and equip boreholes for domestic, agricultural and commercial water supply.",
    points: ["Site review and drilling guidance", "Pump sizing and installation support", "Post-drilling water handling recommendations"]
  },
  {
    title: "Solar Backup",
    summary: "Reduce downtime with solar panels, batteries and inverter backup systems.",
    points: ["Load assessment", "Panel and battery matching", "Backup planning for pumps and buildings"]
  },
  {
    title: "Water Treatment",
    summary: "Improve water quality with practical filtration and treatment systems.",
    points: ["Water quality review", "Filtration and purification equipment", "Maintenance and media guidance"]
  },
  {
    title: "Tower Structures",
    summary: "Support reliable storage and pressure using elevated water tower structures.",
    points: ["Capacity planning", "Structure recommendations", "Pump and tank integration"]
  }
];

let newsItems = [
  {
    title: "Borehole planning for reliable water access",
    date: "Service Update",
    image: "images/solarpumping.jpeg"
  },
  {
    title: "Solar backup systems for homes and businesses",
    date: "Energy Solutions",
    image: "images/d2.jpeg"
  },
  {
    title: "Water treatment support for safer supply",
    date: "Treatment Services",
    image: "images/t6.jpeg"
  },
  {
    title: "Pumps and tanks sized around your site",
    date: "Water Systems",
    image: "images/t4.jpg"
  }
];

let aboutItems = [
  {
    title: "Technical Team",
    text: "Focused on practical water and energy systems.",
    image: "images/s1.jpeg"
  },
  {
    title: "Company History",
    text: "Built around water access, treatment and power reliability.",
    image: "images/t1.jpeg"
  },
  {
    title: "Consultations",
    text: "Project conversations for homes, institutions and farms.",
    image: "images/s3.jpeg"
  },
  {
    title: "Service Area",
    text: "Located along Postal Lane, Kibiro House.",
    image: "images/t7.jpeg"
  }
];

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#039;"
  }[char]));
}

menuToggle.addEventListener("click", () => {
  const isOpen = nav.classList.toggle("is-open");
  menuToggle.setAttribute("aria-expanded", String(isOpen));
});

searchToggle.addEventListener("click", () => {
  searchBar.classList.toggle("is-open");
  searchBar.querySelector("input").focus();
});

searchBar.addEventListener("submit", (event) => {
  event.preventDefault();
  productSearch.value = searchBar.querySelector("input").value;
  activeCategory = "All";
  renderFilters();
  renderProducts();
  productGrid.scrollIntoView({ behavior: "smooth", block: "start" });
});

function showSlide(index) {
  if (panels.length < 2 || !dots.length) return;
  panels[activeSlide].classList.remove("is-active");
  dots[activeSlide].classList.remove("is-active");
  activeSlide = index;
  panels[activeSlide].classList.add("is-active");
  dots[activeSlide].classList.add("is-active");
}

function renderFilters() {
  const categories = ["All", ...new Set(products.map((product) => product.category))];
  productFilters.innerHTML = categories.map((category) => (
    `<button class="${category === activeCategory ? "is-active" : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>`
  )).join("");
}

function renderProducts() {
  const query = productSearch.value.trim().toLowerCase();
  const visibleProducts = products.filter((product) => {
    const matchesCategory = activeCategory === "All" || product.category === activeCategory;
    const matchesQuery = [product.title, product.category, product.description].join(" ").toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  productGrid.innerHTML = visibleProducts.length
    ? visibleProducts.map((product) => (
      `<article>
        <img src="${escapeHtml(product.image)}" alt="">
        <h3>${escapeHtml(product.title)}</h3>
        <p>${escapeHtml(product.description)}</p>
        <span class="tag">${escapeHtml(product.category)}</span>
      </article>`
    )).join("")
    : `<p class="empty-state">No matching products found. Try another service or category.</p>`;
}

function renderPlanner() {
  plannerTabs.innerHTML = services.map((service, index) => (
    `<button class="${index === activeService ? "is-active" : ""}" type="button" data-service="${index}">${escapeHtml(service.title)}</button>`
  )).join("");

  const service = services[activeService];
  plannerCard.innerHTML = `
    <h3>${escapeHtml(service.title)}</h3>
    <p>${escapeHtml(service.summary)}</p>
    <ul>${service.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}</ul>
  `;
}

function renderSimpleCards(target, items) {
  target.innerHTML = items.map((item) => (
    `<article>
      <img src="${escapeHtml(item.image)}" alt="">
      <h3>${escapeHtml(item.title)}</h3>
      ${item.date ? `<time>${escapeHtml(item.date)}</time>` : ""}
      ${item.text ? `<p>${escapeHtml(item.text)}</p>` : ""}
    </article>`
  )).join("");
}

dots.forEach((dot, index) => {
  dot.addEventListener("click", () => showSlide(index));
});

productFilters.addEventListener("click", (event) => {
  if (!event.target.matches("button")) return;
  activeCategory = event.target.dataset.category;
  renderFilters();
  renderProducts();
});

productSearch.addEventListener("input", renderProducts);

plannerTabs.addEventListener("click", (event) => {
  if (!event.target.matches("button")) return;
  activeService = Number(event.target.dataset.service);
  renderPlanner();
});

async function loadContent() {
  try {
    const response = await fetch("/api/content");
    if (!response.ok) return;

    const content = await response.json();
    products = content.products?.length ? content.products : products;
    services = content.services?.length ? content.services : services;
    newsItems = content.newsItems?.length ? content.newsItems : newsItems;
    aboutItems = content.aboutItems?.length ? content.aboutItems : aboutItems;
  } catch (error) {
    // Opening the HTML file directly has no API, so the fallback data stays active.
  }
}

quoteForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(quoteForm));

  try {
    const response = await fetch("/api/quotes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const result = await response.json();

    if (!response.ok) {
      formMessage.textContent = result.error || "Please check the form and try again.";
      return;
    }

    formMessage.textContent = `Thank you, ${data.name}. Your request has been saved. Reference: ${result.quote.id}.`;
    quoteForm.reset();
  } catch (error) {
    formMessage.textContent = `Thank you, ${data.name}. Your ${data.service.toLowerCase()} request is ready. Clarity Water can contact you on ${data.phone}.`;
    quoteForm.reset();
  }
});

async function init() {
  await loadContent();
  renderFilters();
  renderProducts();
  renderPlanner();
  renderSimpleCards(newsGrid, newsItems);
  renderSimpleCards(aboutGrid, aboutItems);
}

init();

if (panels.length > 1) {
  setInterval(() => {
    showSlide((activeSlide + 1) % panels.length);
  }, 6000);
}
