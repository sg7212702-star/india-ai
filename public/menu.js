const $ = (id) => document.getElementById(id);
const menu = $("appMenu");
const backdrop = $("menuBackdrop");
const message = $("menuMessage");
let messageTimer;

function openMenu(){
  menu.classList.add("open");
  menu.setAttribute("aria-hidden","false");
  backdrop.hidden=false;
  document.body.classList.add("menu-open");
}
function closeMenu(){
  menu.classList.remove("open");
  menu.setAttribute("aria-hidden","true");
  backdrop.hidden=true;
  document.body.classList.remove("menu-open");
}
function notice(text){
  message.textContent=text;
  message.hidden=false;
  window.clearTimeout(messageTimer);
  messageTimer=window.setTimeout(()=>{message.hidden=true;},3600);
}
$("historyButton")?.addEventListener("click",openMenu);
$("closeAppMenu")?.addEventListener("click",closeMenu);
backdrop?.addEventListener("click",closeMenu);
document.addEventListener("keydown",(event)=>{
  if(event.key==="Escape" && menu?.classList.contains("open")) closeMenu();
});
menu?.addEventListener("click",(event)=>{
  const item=event.target.closest("[data-menu-action]");
  if(!item)return;
  const action=item.dataset.menuAction;
  if(action==="new-chat"){
    const messages=$("chatMessages");
    if(messages)messages.replaceChildren();
    const welcome=$("chatWelcome");
    if(welcome)welcome.hidden=false;
    const prompt=$("flowPrompt");
    if(prompt){prompt.value="";prompt.focus();}
    closeMenu();
    notice("A fresh chat is ready. Your saved projects have not been changed.");
    return;
  }
  if(action==="settings"){
    closeMenu();
    const panel=$("settingsSheet");
    if(panel)panel.hidden=!panel.hidden;
    return;
  }
  closeMenu();
  const notices={
    history:"Chat History will be available when conversation saving is connected.",
    creations:"My Creations will show your generated projects after the generation service is connected.",
    media:"Your Images & Videos library will be enabled when generated media storage is connected.",
    account:"Account sign-in and profile management are not yet connected to this chat workspace.",
    help:"Help & Support: generation services and account support will appear here when connected.",
    about:"INDIA AI · CREATE STUDIO — a workspace for AI image and cinematic video creation."
  };
  notice(notices[action]||"This section is not available yet.");
});
