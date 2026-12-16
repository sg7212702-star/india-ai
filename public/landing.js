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