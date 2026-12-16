(() => {
  const init = () => {
    const root = document.getElementById("modelPicker");
    if (!root || root.dataset.ready) return;
    root.dataset.ready = "1";
    const select = document.getElementById("flowModel");
    const trigger = document.getElementById("modelPickerTrigger");
    const label = document.getElementById("modelPickerLabel");
    const panel = document.getElementById("modelPickerPanel");
    const close = document.getElementById("modelPickerClose");
    const options = [...panel.querySelectorAll("[data-model]")];
    const names = new Map(options.map(el => [el.dataset.model, el.querySelector("b").textContent]));
    const setOpen = open => {
      panel.hidden = !open;
      trigger.setAttribute("aria-expanded", String(open));
      trigger.classList.toggle("is-open", open);
    };
    const sync = () => {
      const value = select.value;
      label.textContent = value ? (names.get(value) || "Selected model") : "Auto select";
      options.forEach(el => el.classList.toggle("selected", el.dataset.model === value));
    };
    trigger.addEventListener("click", () => setOpen(panel.hidden));
    close.addEventListener("click", () => setOpen(false));
    options.forEach(el => el.addEventListener("click", () => {
      select.value = el.dataset.model;
      select.dispatchEvent(new Event("change", {bubbles:true}));
      sync();
      setOpen(false);
    }));
    document.addEventListener("click", event => {
      if (!root.contains(event.target) && !panel.contains(event.target)) setOpen(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !panel.hidden) { setOpen(false); trigger.focus(); }
    });
    select.addEventListener("change", sync);
    sync();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();