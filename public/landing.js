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

/* INDIA AI landing: delegated, mobile-safe start action */
(() => {
  const openStudio = (event) => {
    const button = event.target.closest("#landingStart, #landingStartBottom");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    const landing = document.getElementById("indiaLanding");
    const studio = document.getElementById("flowApp");
    if (!landing || !studio || landing.dataset.opening === "true") return;
    landing.dataset.opening = "true";
    landing.classList.add("landing-exit");
    window.setTimeout(() => {
      landing.hidden = true;
      studio.hidden = false;
      studio.classList.remove("studio-entering");
      void studio.offsetWidth;
      studio.classList.add("studio-entering");
      document.body.classList.add("studio-entered");
      const thread = document.getElementById("chatThread");
      if (thread) thread.scrollTop = thread.scrollHeight;
    }, 180);
  };
  document.addEventListener("click", openStudio, true);
})();