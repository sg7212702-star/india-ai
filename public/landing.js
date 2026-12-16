/* Landing page entry and studio handoff */
(() => {
  const landing=document.getElementById("indiaLanding");
  const studio=document.getElementById("flowApp");
  if(!landing||!studio)return;
  const openStudio=()=>{
    landing.classList.add("landing-exit");
    window.setTimeout(()=>{
      landing.hidden=true;
      studio.hidden=false;
      document.body.classList.add("studio-entered");
      const thread=document.getElementById("chatThread");
      if(thread)thread.scrollTop=thread.scrollHeight;
    },260);
  };
  document.getElementById("landingStart")?.addEventListener("click",openStudio);
  document.getElementById("landingStartBottom")?.addEventListener("click",openStudio);
  landing.querySelectorAll('a[href^="#"]').forEach(link=>{
    link.addEventListener("click",event=>{
      const target=document.querySelector(link.getAttribute("href"));
      if(target){event.preventDefault();target.scrollIntoView({behavior:"smooth",block:"start"});}
    });
  });
})();
