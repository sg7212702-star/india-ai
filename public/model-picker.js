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
    const groups = [...panel.querySelectorAll("[data-model-group]")];
    const selectOptions = [...select.options];
    const names = new Map(options.map(el => [el.dataset.model, el.querySelector("b").textContent]));
    let activeMode = document.querySelector('.mode-chip.active[data-mode]')?.dataset.mode || "video";
    const imageModelIds = new Set([
      "cloudflare-flux-1-schnell",
      "cloudflare-flux-2-klein-4b",
      "cloudflare-flux-2-klein-9b",
      "cloudflare-flux-2-dev",
      "cloudflare-leonardo-phoenix",
      "cloudflare-leonardo-lucid",
      "grexlabs-free-image"
    ]);
    let lastVideoModel = select.value && !imageModelIds.has(select.value) ? select.value : "";
    let lastImageModel = "cloudflare-flux-1-schnell";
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
    const syncMode = nextMode => {
      if (!["image", "video", "agent"].includes(nextMode)) return;
      if (activeMode === "video" && nextMode !== "video" && !imageModelIds.has(select.value) && select.value !== "gemini-agent") {
        lastVideoModel = select.value;
      }
      if (activeMode === "image" && nextMode !== "image" && imageModelIds.has(select.value)) {
        lastImageModel = select.value;
      }
      activeMode = nextMode;
      groups.forEach(group => { group.hidden = group.dataset.modelGroup !== activeMode; });
      options.forEach(option => {
        const optionMode = option.dataset.modelMode || "video";
        option.hidden = optionMode !== activeMode;
      });
      selectOptions.forEach(option => {
        const optionMode = option.dataset.modelMode || "video";
        option.hidden = optionMode !== activeMode;
      });
      if (activeMode === "image") {
        select.value = lastImageModel;
        trigger.setAttribute("aria-label", "Image model");
      } else if (activeMode === "agent") {
        select.value = "gemini-agent";
        trigger.setAttribute("aria-label", "Agent model");
      } else {
        select.value = lastVideoModel || "";
        trigger.setAttribute("aria-label", "Video model");
      }
      sync();
      setOpen(false);
    };
    trigger.addEventListener("click", () => setOpen(panel.hidden));
    close.addEventListener("click", () => setOpen(false));
    options.forEach(el => el.addEventListener("click", () => {
      const optionMode = el.dataset.modelMode || "video";
      if (optionMode !== activeMode) return;
      select.value = el.dataset.model;
      if (activeMode === "video") lastVideoModel = select.value;
      if (activeMode === "image") lastImageModel = select.value;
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
    document.addEventListener("india-ai:modechange", event => syncMode(event.detail?.mode));
    syncMode(activeMode);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once:true});
  else init();
})();
