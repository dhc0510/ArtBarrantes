document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector("[data-header]");
  if (!header) return;

  let lastScrollY = window.scrollY;

  function syncHeader() {
    const current = window.scrollY;
    const menuOpen = header.classList.contains("is-menu-open");
    header.classList.toggle("is-scrolled", current > 18);

    if (menuOpen || current < 24 || current < lastScrollY) {
      header.classList.remove("is-hidden");
    } else if (current > 180) {
      header.classList.add("is-hidden");
    }

    lastScrollY = current;
  }

  syncHeader();
  window.addEventListener("scroll", syncHeader, { passive: true });

  const revealItems = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    revealItems.forEach((item) => item.classList.add("is-visible"));
    return;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  revealItems.forEach((item) => observer.observe(item));
});
