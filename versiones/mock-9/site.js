const WHATSAPP_URL = "https://wa.me/?text=";
const PLAN_MESSAGE = "Hola LIKKEN, quiero suscribirme al plan ";
const CONTACT_MESSAGE = "Hola LIKKEN, quiero saber más sobre la comunidad";
const REVEAL_THRESHOLD = 0.18;
const REVEAL_ROOT_MARGIN = "0px 0px -8% 0px";
const REVEAL_STAGGER_MS = 120;
const SHOWN_CLASS = "is-shown";

document.querySelectorAll("[data-plan]").forEach((link) => {
  link.href = `${WHATSAPP_URL}${encodeURIComponent(PLAN_MESSAGE + link.dataset.plan)}`;
  link.rel = "noopener noreferrer";
});
document.querySelectorAll("[data-whatsapp]").forEach((link) => {
  link.href = `${WHATSAPP_URL}${encodeURIComponent(CONTACT_MESSAGE)}`;
  link.rel = "noopener noreferrer";
});

const observer =
  "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) =>
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }),
        { threshold: REVEAL_THRESHOLD, rootMargin: REVEAL_ROOT_MARGIN },
      )
    : null;

const watchReveal = (element) => {
  const siblings = [...element.parentElement.children].filter((child) => child.classList.contains("reveal"));
  element.style.setProperty("--reveal-delay", `${(siblings.indexOf(element) % 2) * REVEAL_STAGGER_MS}ms`);
  if (observer) observer.observe(element);
  else element.classList.add("is-visible");
};

const stickyHeader = document.querySelector("[data-sticky-header]");
const hero = document.querySelector(".hero");
if (stickyHeader && hero) {
  const showHeader = (shown) => {
    stickyHeader.classList.toggle(SHOWN_CLASS, shown);
    stickyHeader.inert = !shown;
  };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => showHeader(!entry.isIntersecting)).observe(hero);
  } else {
    showHeader(true);
  }
}

document.querySelectorAll(".reveal").forEach(watchReveal);
new MutationObserver((mutations) =>
  mutations.forEach((mutation) =>
    mutation.addedNodes.forEach((node) => {
      if (node instanceof Element && node.matches(".reveal:not(.is-visible)")) watchReveal(node);
    }),
  ),
).observe(document.body, { childList: true, subtree: true });

document.querySelectorAll("[data-video-toggle]").forEach((button) => {
  const target = document.getElementById(button.dataset.videoToggle);
  if (!target || target.tagName !== "VIDEO") {
    button.hidden = true;
    return;
  }
  const setLabel = () => {
    button.textContent = target.paused ? "Reproducir video" : "Pausar video";
  };
  target.addEventListener("play", setLabel);
  target.addEventListener("pause", setLabel);
  button.addEventListener("click", () => (target.paused ? target.play() : target.pause()));
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) target.play().catch(setLabel);
  setLabel();
});
