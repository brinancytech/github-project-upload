(() => {
  const addSiteUtilities = () => {
    document.querySelectorAll(".site-nav").forEach((nav) => {
      if (nav.querySelector("[data-quote-cta]")) return;
      const quoteLink = document.createElement("a");
      quoteLink.href = "contact.html#quote";
      quoteLink.className = "nav-quote-cta";
      quoteLink.dataset.quoteCta = "true";
      quoteLink.textContent = "Get a quote";
      const basket = nav.querySelector(".basket-nav");
      nav.insertBefore(quoteLink, basket || null);
    });

    if (!document.querySelector(".floating-whatsapp")) {
      document.body.insertAdjacentHTML("beforeend", '<a class="floating-whatsapp" href="https://wa.me/254733289272?text=Hello%20Clarity%20Water%2C%20I%20would%20like%20to%20discuss%20a%20water%20or%20energy%20project." target="_blank" rel="noopener" aria-label="Chat with Clarity Water on WhatsApp"><span aria-hidden="true">◔</span><span>WhatsApp</span></a>');
    }

    if (!document.querySelector(".site-footer")) {
      document.body.insertAdjacentHTML("beforeend", `
        <footer class="site-footer site-footer-compact">
          <div class="footer-inner">
            <div class="footer-contact"><img src="assets/clarity-letterhead.jpeg" alt="Clarity Water Technologies Limited"><p>Practical water, solar and storage systems for homes, farms and businesses.</p><a href="tel:+254733289272">0733 289 272</a></div>
            <nav aria-label="Explore"><h2>Explore</h2><a href="products.html">Solutions</a><a href="projects.html">Projects</a><a href="shop.html">Shop</a></nav>
            <nav aria-label="Support"><h2>Support</h2><a href="contact.html">Request a quote</a><a href="https://wa.me/254733289272" target="_blank" rel="noopener">WhatsApp</a><a href="careers.html">Careers</a></nav>
          </div>
          <div class="footer-bottom"><span>© Clarity Water Technologies Limited 2026</span><span>Water systems made practical.</span></div>
        </footer>`);
    }
  };

  addSiteUtilities();

  const hideLoader = () => {
    const loader = document.querySelector(".page-loader");
    if (!loader) return;
    loader.classList.add("is-hidden");
    window.setTimeout(() => loader.remove(), 400);
  };

  window.addEventListener("load", hideLoader, { once: true });
  window.setTimeout(hideLoader, 5000);
})();
