/* INDIA AI navigation: one controller for the drawer and every menu action. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const ready = () => {
    const menu = byId("appMenu"), shade = byId("menuBackdrop"), trigger = byId("historyButton");
    if (!menu || !shade || !trigger || menu.dataset.controllerReady === "yes") return;
    menu.dataset.controllerReady = "yes";
    const rootMarkup = menu.innerHTML;
    const pages = {
      history:{icon:"◷",title:"Chat History",sub:"आपकी पिछली बातचीत",body:"अभी चैट को खाते में सेव और सिंक करने की सुविधा कनेक्ट नहीं है। इसीलिए यहाँ पुरानी चैट की सूची उपलब्ध नहीं है।",action:"नई चैट शुरू करें",next:"new-chat"},
      creations:{icon:"▣",title:"My Creations",sub:"आपकी AI Creations · नवीनतम पहले",body:"INDIA AI में बनाई गई आपकी सभी सेव की गई Creations यहाँ दिखाई देंगी।",action:"Video Studio खोलें",next:"go-create"},
      media:{icon:"▧",title:"My Images & Videos",sub:"फोटो और वीडियो की व्यवस्थित गैलरी",body:"यहाँ अपनी सेव की गई फोटो और वीडियो को All, Photos और Videos के अनुसार फ़िल्टर करें।",action:"Image Studio खोलें",next:"go-image"},
      account:{icon:"◉",title:"My Account",sub:"आपकी प्रोफ़ाइल",body:"अकाउंट स्क्रीन का Firebase authentication अभी इस नए चैट इंटरफ़ेस से जोड़ा नहीं गया है।",action:"Studio पर वापस जाएँ",next:"back"},
      help:{icon:"?",title:"Help & Support",sub:"INDIA AI का इस्तेमाल कैसे करें",body:"1. Image या Video मोड चुनें।\n2. अपना prompt लिखें।\n3. Reference फोटो जोड़ें या मॉडल चुनें।\n4. Settings में ratio, resolution और duration सेट करें।\n5. Generate दबाएँ।\n\nअसली generation के लिए secure model API और backend worker जरूरी हैं।",action:"मेनू पर वापस जाएँ",next:"back"},
      about:{icon:"ⓘ",title:"About INDIA AI",sub:"CREATE STUDIO",body:"INDIA AI एक cinematic image और video creation workspace है। मौजूदा वेबसाइट preview UI है; असली generation services अभी connect होनी बाकी हैं।",action:"मेनू पर वापस जाएँ",next:"back"}
    };
    const open = () => { menu.hidden=false; shade.hidden=false; menu.classList.add("open"); menu.style.visibility="visible"; menu.style.transform="translateX(0)"; menu.setAttribute("aria-hidden","false"); document.body.classList.add("menu-open"); };
    const close = () => { menu.classList.remove("open"); menu.style.visibility=""; menu.style.transform=""; menu.setAttribute("aria-hidden","true"); shade.hidden=true; document.body.classList.remove("menu-open"); };
    const showRoot = () => { menu.innerHTML=rootMarkup; };
    const showPage = key => {
      const p=pages[key]; if(!p)return;
      menu.innerHTML=`<div class="menu-head"><button class="menu-back" type="button" data-menu-action="back">‹ <span>MENU</span></button><button class="menu-close" type="button" data-menu-action="close" aria-label="Close menu">×</button></div><section class="menu-page"><div class="menu-page-icon">${p.icon}</div><h2>${p.title}</h2><p class="menu-page-sub">${p.sub}</p><div class="menu-page-note"></div><button class="menu-page-action" type="button" data-menu-action="${p.next}"><span>${p.action}</span><span>→</span></button></section><div class="menu-version"><span class="version-dot"></span> INDIA AI <span>CREATE STUDIO</span><b>PREVIEW</b></div>`;
      const note=menu.querySelector(".menu-page-note");note.textContent=p.body;
      if(key==="media"||key==="creations")document.dispatchEvent(new CustomEvent("india-ai:open-library",{detail:{kind:key,container:note}}));
    };
    trigger.addEventListener("click",e=>{e.preventDefault();showRoot();open();});
    shade.addEventListener("click",close);
    document.addEventListener("keydown",e=>{if(e.key==="Escape"&&menu.classList.contains("open"))close();});
    menu.addEventListener("click",e=>{
      const button=e.target.closest("button[data-menu-action],#closeAppMenu"); if(!button||!menu.contains(button))return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const action=button.id==="closeAppMenu"?"close":button.getAttribute("data-menu-action");
      if(action==="close"){close();return;}
      if(action==="back"){showRoot();return;}
      if(action==="new-chat"){
        const messages=byId("chatMessages");if(messages)messages.replaceChildren();
        const welcome=byId("chatWelcome");if(welcome)welcome.hidden=false;
        const prompt=byId("flowPrompt");close();if(prompt){prompt.value="";prompt.focus();}return;
      }
      if(action==="settings"){close();const panel=byId("settingsSheet");if(panel){panel.hidden=false;panel.scrollIntoView({block:"nearest",behavior:"smooth"});}return;}
      if(action==="go-create"||action==="go-image"){
        const mode=action==="go-image"?"image":"video";
        const modeButton=document.querySelector('#flowApp .mode-chip[data-mode="'+mode+'"]');
        close();if(modeButton)modeButton.click();const prompt=byId("flowPrompt");if(prompt)prompt.focus();return;
      }
      if(pages[action])showPage(action);
    }, true);
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",ready,{once:true});else ready();
})();