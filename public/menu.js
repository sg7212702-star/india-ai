(() => {
  const $ = (id) => document.getElementById(id);
  function initMenu() {
    const menu = $("appMenu"), backdrop = $("menuBackdrop"), trigger = $("historyButton");
    const close = $("closeAppMenu");
    if (!menu || !backdrop || !trigger || menu.dataset.ready === "1") return;
    menu.dataset.ready = "1";
    const original = menu.innerHTML;
    const notice = (msg) => {
      let node = $("menuMessage");
      if (!node) return;
      node.textContent = msg; node.hidden = false;
      clearTimeout(notice.timer);
      notice.timer = setTimeout(() => node.hidden = true, 3200);
    };
    const open = () => {
      menu.hidden = false; backdrop.hidden = false;
      menu.classList.add("open"); menu.setAttribute("aria-hidden","false");
      document.body.classList.add("menu-open");
    };
    const shut = () => {
      menu.classList.remove("open"); menu.setAttribute("aria-hidden","true");
      backdrop.hidden = true; document.body.classList.remove("menu-open");
    };
    const showRoot = () => { menu.innerHTML = original; };
    const showPage = (key) => {
      const pages = {
        history: ["◷","Chat History","आपकी पिछली बातचीत यहाँ दिखाई देगी।","अभी इस वेबसाइट में चैट हिस्ट्री सेव करने की सुविधा कनेक्ट नहीं है।","Start New Chat","new-chat"],
        creations: ["▣","My Creations","आपके बनाए हुए प्रोजेक्ट और रिज़ल्ट","अभी कोई सेव किया हुआ क्रिएशन उपलब्ध नहीं है। जनरेशन और प्रोजेक्ट सेविंग कनेक्ट होने पर यहाँ दिखाई देंगे।","Create Video","go-create"],
        media: ["▧","My Images & Videos","आपकी मीडिया लाइब्रेरी","इमेज और वीडियो की स्थायी लाइब्रेरी अभी कनेक्ट नहीं है। इस स्क्रीन पर कोई नकली फाइल नहीं दिखाई जाएगी।","Create Image","go-image"],
        account: ["◉","My Account","प्रोफ़ाइल और साइन-इन","अकाउंट / Firebase साइन-इन को इस नए चैट इंटरफ़ेस से जोड़ना अभी बाकी है।","Back to Studio","back"],
        help: ["?","Help & Support","INDIA AI इस्तेमाल करने में मदद","1. Image या Video मोड चुनें। 2. अपना प्रॉम्प्ट लिखें। 3. मॉडल चुनें और Generate दबाएँ।\n\nवीडियो की अवधि Settings में 2 मिनट तक चुनी जा सकती है। वास्तविक जनरेशन के लिए मॉडल/API कनेक्शन आवश्यक है।","Back to Studio","back"],
        about: ["ⓘ","About INDIA AI","CREATE STUDIO","INDIA AI एक AI image और cinematic video creation workspace है। यह इंटरफ़ेस प्रीव्यू में है; वास्तविक जनरेशन के लिए समर्थित मॉडल और backend कनेक्शन चाहिए।","Back to Studio","back"]
      };
      const p = pages[key]; if (!p) return;
      menu.innerHTML = `
        <div class="menu-head"><button class="menu-back" type="button" data-menu-action="back">‹ <span>MENU</span></button>
          <button class="menu-close" type="button" data-menu-action="close" aria-label="Close menu">×</button></div>
        <section class="menu-page">
          <div class="menu-page-icon">${p[0]}</div>
          <h2>${p[1]}</h2><p class="menu-page-sub">${p[2]}</p>
          <div class="menu-page-note">${p[3].replace(/\n/g,"<br>")}</div>
          <button class="menu-page-action" type="button" data-menu-action="${p[5]}">${p[4]} <span>→</span></button>
        </section>
        <div class="menu-version"><span class="version-dot"></span> INDIA AI <span>CREATE STUDIO</span><b>PREVIEW</b></div>`;
    };
    trigger.addEventListener("click", e => { e.preventDefault(); e.stopPropagation(); showRoot(); open(); });
    close?.addEventListener("click", shut);
    backdrop.addEventListener("click", shut);
    document.addEventListener("keydown", e => { if(e.key==="Escape" && menu.classList.contains("open")) shut(); });
    menu.addEventListener("click", e => {
      const item = e.target.closest("[data-menu-action]"); if (!item) return;
      const action = item.dataset.menuAction;
      if (action === "close") { shut(); return; }
      if (action === "back") { showRoot(); return; }
      if (action === "new-chat") {
        $("chatMessages")?.replaceChildren();
        const welcome=$("chatWelcome"); if(welcome) welcome.hidden=false;
        const prompt=$("flowPrompt"); if(prompt){prompt.value="";prompt.focus();}
        shut(); return;
      }
      if (action === "settings") {
        shut(); const panel=$("settingsSheet");
        if(panel){panel.hidden=false; panel.scrollIntoView({block:"nearest",behavior:"smooth"});}
        return;
      }
      if (action === "go-create" || action === "go-image") {
        shut();
        const mode = action === "go-image" ? "image" : "video";
        document.querySelector('[data-mode="'+mode+'"]')?.click();
        $("flowPrompt")?.focus(); return;
      }
      showPage(action);
    });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",initMenu,{once:true});
  else initMenu();
})();