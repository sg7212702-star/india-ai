(() => {
  const byId = (id) => document.getElementById(id);
  function initMenu() {
    const menu = byId("appMenu");
    const backdrop = byId("menuBackdrop");
    const trigger = byId("historyButton");
    const close = byId("closeAppMenu");
    const message = byId("menuMessage");
    if (!menu || !backdrop || !trigger) return;

    const open = () => {
      menu.hidden = false;
      backdrop.hidden = false;
      menu.classList.add("open");
      menu.setAttribute("aria-hidden", "false");
      document.body.classList.add("menu-open");
    };
    const shut = () => {
      menu.classList.remove("open");
      menu.setAttribute("aria-hidden", "true");
      backdrop.hidden = true;
      document.body.classList.remove("menu-open");
    };
    let toastTimer;
    const notice = (value) => {
      if (!message) return;
      message.textContent = value;
      message.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => { message.hidden = true; }, 3600);
    };

    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      open();
    });
    close?.addEventListener("click", shut);
    backdrop.addEventListener("click", shut);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.classList.contains("open")) shut();
    });

    menu.addEventListener("click", (event) => {
      const item = event.target.closest("[data-menu-action]");
      if (!item) return;
      const action = item.dataset.menuAction;
      if (action === "new-chat") {
        byId("chatMessages")?.replaceChildren();
        const welcome = byId("chatWelcome");
        if (welcome) welcome.hidden = false;
        const prompt = byId("flowPrompt");
        if (prompt) { prompt.value = ""; prompt.focus(); }
        shut();
        notice("New chat ready. Your saved projects are unchanged.");
        return;
      }
      if (action === "settings") {
        shut();
        const panel = byId("settingsSheet");
        if (panel) panel.hidden = !panel.hidden;
        return;
      }
      shut();
      const messages = {
        history: "Chat History will appear here when conversation saving is connected.",
        creations: "My Creations will appear here after real generation and project storage are connected.",
        media: "Your Images & Videos library will be available when media storage is connected.",
        account: "Account and profile management are not connected to this workspace yet.",
        help: "Help & Support will be available here soon.",
        about: "INDIA AI · CREATE STUDIO — AI image and cinematic video creation workspace."
      };
      notice(messages[action] || "This section is not available yet.");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initMenu, { once: true });
  else initMenu();
})();
