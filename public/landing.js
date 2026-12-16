/* Landing page entry and studio handoff — resilient click handling */
(() => {
  const init = () => {
    const landing=document.getElementById("indiaLanding");
    const studio=document.getElementById("flowApp");
    if(!landing||!studio)return;
    let opening=false;
    const openStudio=(event)=>{
      if(event)event.preventDefault();
      if(opening)return;
      opening=true;
      landing.classList.add("landing-exit");
      window.setTimeout(()=>{
        landing.hidden=true;
        studio.hidden=false;
        studio.classList.remove("studio-entering");
        void studio.offsetWidth;
        studio.classList.add("studio-entering");
        document.body.classList.add("studio-entered");
        const thread=document.getElementById("chatThread");
        if(thread)thread.scrollTop=thread.scrollHeight;
      },240);
    };
    ["landingStart","landingStartBottom"].forEach(id=>{
      const button=document.getElementById(id);
      if(button){button.type="button";button.addEventListener("click",openStudio);}
    });
    landing.querySelectorAll('a[href^="#"]').forEach(link=>{
      link.addEventListener("click",event=>{
        const selector=link.getAttribute("href");
        if(!selector||selector==="#")return;
        const target=document.querySelector(selector);
        if(target){event.preventDefault();target.scrollIntoView({behavior:"smooth",block:"start"});}
      });
    });
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();
