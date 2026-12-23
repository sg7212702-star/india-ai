/* INDIA AI brand intro: reveal the landing page after the logo animation */
(() => {
  const intro = document.getElementById("indiaBrandIntro");
  const landing = document.getElementById("indiaLanding");
  if (!intro || !landing) return;
  let finished = false;
  let timer = 0;
  const finish = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(timer);
    intro.classList.add("is-leaving");
    landing.hidden = false;
    window.setTimeout(() => intro.remove(), 680);
  };
  const skip = document.getElementById("introSkip");
  if (typeof window.__indiaAiFinishIntro === "function") {
    if (skip) skip.addEventListener("click", () => window.__indiaAiFinishIntro(), { once: true });
    return;
  }
  if (skip) skip.addEventListener("click", finish, { once: true });
  timer = window.setTimeout(finish, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 250 : 3400);
})();

/* INDIA AI landing: mobile-safe Studio navigation with browser Back support */
(() => {
  const landing = document.getElementById("indiaLanding");
  const studio = document.getElementById("flowApp");
  if (!landing || !studio) return;

  let openingTimer = 0;

  const showStudio = () => {
    landing.hidden = true;
    studio.hidden = false;
    studio.classList.remove("studio-entering");
    void studio.offsetWidth;
    studio.classList.add("studio-entering");
    document.body.classList.add("studio-entered");
    const thread = document.getElementById("chatThread");
    if (thread) thread.scrollTop = thread.scrollHeight;
  };

  const showLanding = () => {
    window.clearTimeout(openingTimer);
    delete landing.dataset.opening;
    landing.hidden = false;
    landing.classList.remove("landing-exit");
    studio.hidden = true;
    studio.classList.remove("studio-entering");
    document.body.classList.remove("studio-entered");
  };

  const openStudio = (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target && target.closest("#landingStart, #landingStartBottom");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    if (landing.dataset.opening === "true" || !studio.hidden) return;

    landing.dataset.opening = "true";
    const currentState = history.state && typeof history.state === "object" ? history.state : {};
    history.pushState({ ...currentState, indiaAiView: "studio" }, "", location.href);
    landing.classList.add("landing-exit");

    openingTimer = window.setTimeout(() => {
      delete landing.dataset.opening;
      showStudio();
    }, 180);
  };

  [document.getElementById("landingStart"), document.getElementById("landingStartBottom")]
    .filter(Boolean)
    .forEach((button) => button.addEventListener("click", openStudio, true));

  window.addEventListener("popstate", (event) => {
    // The landing-page listener is registered before menu.js. Handle the
    // drawer here first so Android Back cannot navigate out of Studio.
    const menu = document.getElementById("appMenu");
    if (menu && menu.classList.contains("open")) {
      event.stopImmediatePropagation();
      event.preventDefault();
      const state = history.state && typeof history.state === "object" ? history.state : {};
      history.pushState({ ...state, indiaAiView: "studio" }, "", location.href);
      const closeButton = document.getElementById("closeAppMenu");
      if (closeButton) closeButton.click();
      else {
        menu.classList.remove("open");
        menu.setAttribute("aria-hidden", "true");
        const backdrop = document.getElementById("menuBackdrop");
        if (backdrop) backdrop.hidden = true;
        document.body.classList.remove("menu-open");
      }
      return;
    }
    if (landing.dataset.opening === "true") {
      showLanding();
      return;
    }
    if (!studio.hidden) {
      showLanding();
      return;
    }
    if (event.state && event.state.indiaAiView === "studio") {
      showStudio();
    }
  });
})();
