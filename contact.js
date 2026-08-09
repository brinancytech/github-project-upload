const quoteForm = document.querySelector("#quote-form");
const formMessage = document.querySelector("#form-message");
const serviceSelect = document.querySelector("#service-select");
const params = new URLSearchParams(window.location.search);
const requestedItems = params.get("items");
const basketTotal = params.get("total");

const fallbackServices = [
  "Borehole Drilling",
  "Pumps",
  "Solar Panels & Backups",
  "Water Treatment",
  "Water Tower Structures"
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

function renderServices(services) {
  const serviceNames = services.length ? services : fallbackServices;
  serviceSelect.innerHTML = [
    `<option value="">Select service</option>`,
    ...serviceNames.map((service) => `<option>${escapeHtml(service)}</option>`)
  ].join("");

  if (requestedItems) {
    quoteForm.elements.service.value = serviceNames.includes("Pumps") ? "Pumps" : serviceNames[0];
    quoteForm.elements.details.value = `Shop basket request: ${requestedItems}${basketTotal ? ` | Estimated total: ${basketTotal}` : ""}`;
  }
}

async function loadServices() {
  try {
    const response = await fetch("/api/content");
    if (!response.ok) {
      renderServices([]);
      return;
    }

    const content = await response.json();
    const serviceNames = Array.isArray(content.services)
      ? content.services.map((service) => service.title).filter(Boolean)
      : [];
    renderServices(serviceNames);
  } catch (error) {
    renderServices([]);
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
    formMessage.textContent = "Request prepared. Start the backend server to save it for the admin team.";
  }
});

loadServices();
