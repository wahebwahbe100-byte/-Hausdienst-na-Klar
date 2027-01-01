(()=>{
"use strict";
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const firm=window.FIRMA||{};
let controller;
function init(params){
  controller?.abort();
  controller=new AbortController();
  const on=(el,event,handler,options={})=>el?.addEventListener(event,handler,{...options,signal:controller.signal});
  const page=$("main").dataset.page;
  // Leave wheel, touch and keyboard scrolling to the browser. Prepare only
  // content below the first viewport, before it can come into view.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width:760px)");
  const targets = [
    ".section-top, .cards > .card, .rest-list > a, .catalog-action",
    ".about-photo, .copy > *, #ablauf .center, .step",
    ".promise-intro, .promises > li, .scope-head, .scope-columns > div",
    ".questions > div:first-child, .questions details, .cta .wrap, .foot-grid > div, footer .base",
    ".service-main > div:first-child > p, .checks > li, .service-main > div:first-child > .btn, .service-pic",
    ".contact-img, .form-area, .legal > h2, .legal > p"
  ].join(",");
  const pending = new Set(), running = new Map();
  let revealObserver, setup;
  function showNow(el) {
    if(pending.delete(el)){
      revealObserver.unobserve(el);
      el.classList.remove("reveal-wait");
    }
    running.get(el)?.cancel();
    running.delete(el);
  }
  function stopReveals(){
    cancelAnimationFrame(setup);
    revealObserver?.disconnect();
    pending.forEach(showNow);
    running.forEach((effect,el)=>showNow(el));
  }
  function reveal(entries) {
    const rows = new Map();
    const mobile = narrow.matches;
    const viewport = document.documentElement.clientHeight;
    for(const entry of entries){
      const el=entry.target;
      if(!entry.isIntersecting || !pending.has(el))continue;
      const top=entry.boundingClientRect.top;
      showNow(el);
      // A quick swipe or anchor jump can skip the entrance zone.
      if(top<viewport*.67 || reduced.matches || el.matches(":focus-within"))continue;
      const media=el.matches(".card,.about-photo,.contact-img,.service-pic");
      const prev=rows.get(el.parentElement);
      const column=prev && Math.abs(prev.top-top)<8 ? prev.column+1 : 0;
      rows.set(el.parentElement,{top,column});
      const delay=mobile ? 0 : Math.min(column,2)*65;
      // The picture and its clipping edge stay fixed together.
      const frames=media ? [{opacity:.48},{opacity:1}] : [
        {opacity:.22,transform:"translateY("+(mobile?7:12)+"px)"},
        {opacity:1,transform:"translateY(0)"}
      ];
      const effect=el.animate(frames,{
        duration:mobile ? 440 : 590, delay, fill:"backwards", easing:"cubic-bezier(.22,.68,.32,1)"
      });
      running.set(el,effect);
      effect.onfinish=effect.oncancel=()=>running.delete(el);
    }
  }
  function initReveals(){
    stopReveals();
    if(reduced.matches || !("IntersectionObserver" in window) || !Element.prototype.animate)return;
    revealObserver=new IntersectionObserver(reveal,{rootMargin:"0px 0px 36px 0px"});
    setup=requestAnimationFrame(()=>{
      const bottom=Math.max(innerHeight,document.documentElement.clientHeight);
      const below=$$(targets).filter(el=>{
        const box=el.getBoundingClientRect();
        return box.height>0 && box.top>=bottom && !el.matches(":focus-within");
      });
      for(const el of below){
        pending.add(el);
        el.classList.add("reveal-wait");
        revealObserver.observe(el);
      }
    });
  }
  initReveals();
  controller.signal.addEventListener("abort",stopReveals,{once:true});
  on(reduced,"change",initReveals);
  on(window,"pagehide",stopReveals);
  on(document,"focusin",event=>{
    const item=event.target.closest(targets);
    if(item)showNow(item);
  });

  const nav=$("#nav"), toggle=$("#hamburger"), drop=$(".navdrop"), menu=$("#service-menu");
  const services=drop.closest(".nav-services");
  const compact=matchMedia("(max-width:940px)");
  let hoverTimer, openedByHover=false;
  const cancelHover=()=>clearTimeout(hoverTimer);
  controller.signal.addEventListener("abort",cancelHover,{once:true});
  const servicesOpen=(show,hover=false)=>{
    cancelHover();
    openedByHover=show && hover;
    menu.hidden=!show;
    drop.setAttribute("aria-expanded",String(show));
  };
  const navOpen=show=>{
    nav.classList.toggle("open",show);
    toggle.setAttribute("aria-expanded",String(show));
    toggle.setAttribute("aria-label",show?"Menü schließen":"Menü öffnen");
    if(!show) servicesOpen(false);
  };
  on(toggle,"click",e=>{
    const show=!nav.classList.contains("open");
    navOpen(show);
    if(show && !e.detail) nav.querySelector("a").focus();
  });
  // A short delay keeps the menu stable when crossing between the button and links.
  on(services,"pointerenter",e=>{
    if(compact.matches || e.pointerType!=="mouse")return;
    cancelHover();
    if(menu.hidden)hoverTimer=setTimeout(()=>servicesOpen(true,true),90);
  });
  on(services,"pointerleave",e=>{
    if(compact.matches || e.pointerType!=="mouse")return;
    cancelHover();
    if(!menu.hidden && !menu.contains(document.activeElement))
      hoverTimer=setTimeout(()=>servicesOpen(false),180);
  });
  on(drop,"click",e=>servicesOpen(menu.hidden || (openedByHover && e.detail>0)));
  on(drop,"keydown",e=>{
    if(e.key!=="ArrowDown")return;
    e.preventDefault();
    servicesOpen(true);
    menu.querySelector("a").focus();
  });
  on(document,"click",e=>{
    if(!services.contains(e.target)) servicesOpen(false);
    if(!e.target.closest("#site-header")||e.target.closest("a")) navOpen(false);
  });
  on(document,"focusin",e=>{
    if(!services.contains(e.target)) servicesOpen(false);
    if(!e.target.closest("#site-header")) navOpen(false);
  });
  on(document,"keydown",e=>{
    if(e.key!=="Escape")return;
    cancelHover();
    if(!menu.hidden){servicesOpen(false);drop.focus();}
    else if(nav.classList.contains("open")){navOpen(false);toggle.focus();}
  });
  on(compact,"change",()=>navOpen(false));
  const links=$$("[data-nav]");
  const activate=id=>links.forEach(link=>{
    const active=link.dataset.nav===id;
    link.classList.toggle("active",active);
    if(active)link.setAttribute("aria-current",id==="start"?"page":"location");
    else link.removeAttribute("aria-current");
  });
  if(page==="index"){
    activate("start");
    const images=$$(".scene"), copies=$$(".slide-copy"), dots=$$(".dots button"), hero=$(".hero");
    const count=$(".hero-number b");
    let index=0, start=null;
    // Keep a single four-second clock and restart it after a manual selection.
    const slideDelay=4000;
    const caption=copies[0].parentElement;
    const rotation=document.createElement("button");
    rotation.type="button";
    rotation.className="rotate-slides";
    $(".next").before(rotation);
    let timer,paused=reduced.matches, inView=true;
    const cancelNext=()=>clearTimeout(timer);
    const schedule=()=>{
      cancelNext();
      if(paused || !inView || document.hidden || !hero.isConnected || start ||
          caption.contains(document.activeElement))return;
      timer=setTimeout(()=>slide(index+1),slideDelay);
    };
    const setPaused=state=>{
      paused=state;
      const label=paused?"Diashow starten":"Diashow pausieren";
      rotation.setAttribute("aria-label",label);
      rotation.title=label;
      const shape=paused?'<path d="M8 5 19 12 8 19Z"/>':'<path d="M9 5v14M15 5v14"/>';
      rotation.innerHTML='<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">'+shape+'</svg>';
      caption.setAttribute("aria-live",paused?"polite":"off");
      schedule();
    };
    on(rotation,"click",()=>setPaused(!paused));
    on(document,"visibilitychange",schedule);
    on(window,"pagehide",cancelNext);
    on(window,"pageshow",schedule);
    on(reduced,"change",()=>{
      if(reduced.matches)fade?.finish();
      setPaused(reduced.matches);
    });
    if("IntersectionObserver" in window){
      const visibility=new IntersectionObserver(([entry])=>{
        const visible=entry.isIntersecting && entry.intersectionRatio>=.5;
        if(inView===visible)return;
        inView=visible;
        schedule();
      },{threshold:[0,.5]});
      visibility.observe(hero);
      controller.signal.addEventListener("abort",()=>visibility.disconnect(),{once:true});
    }
    on(caption,"focusin",cancelNext);
    on(caption,"focusout",()=>queueMicrotask(schedule));
    on(hero,"touchcancel",()=>{start=null;schedule();},{passive:true});
    controller.signal.addEventListener("abort",()=>{
      ++revision;
      cancelNext();
      fade?.cancel();
    },{once:true});
    // Keep an opaque photograph behind each incoming frame. The old
    // image stays in place until the next one has loaded and decoded.
    let requested=0, revision=0, fade;
    const slide=i=>{
      cancelNext();
      const id=++revision;
      requested=(i+images.length)%images.length;
      const next=requested;
      const incoming=images[next];
      const display=()=>{
        if(id!==revision || !hero.isConnected)return;
        if(!incoming.naturalWidth && next!==index){
          requested=index;
          schedule();
          return;
        }
        const previous=images[index];
        const changing=index!==next;
        if(changing)fade?.cancel();
        index=next;
        if(count)count.textContent=String(index+1).padStart(2,"0");
        images.forEach((img,n)=>{
          const visible=n===index;
          if(changing)img.classList.remove("is-under");
          img.classList.toggle("is-active",visible);
          img.setAttribute("aria-hidden",String(!visible));
          copies[n].hidden=!visible;
          dots[n].setAttribute("aria-pressed",String(visible));
        });
        if(changing && !reduced.matches && incoming.animate){
          previous.classList.add("is-under");
          const transition=incoming.animate([{opacity:0},{opacity:1}],{
            duration:650,easing:"cubic-bezier(.35,0,.25,1)"
          });
          fade=transition;
          transition.onfinish=transition.oncancel=()=>{
            if(fade===transition){
              previous.classList.remove("is-under");
              fade=null;
            }
          };
        }
        schedule();
      };
      if(next===index)display();
      else if(incoming.decode)incoming.decode().then(display,display);
      else if(incoming.complete)display();
      else {
        on(incoming,"load",display,{once:true});
        on(incoming,"error",display,{once:true});
      }
    };
    dots.forEach((dot,i)=>on(dot,"click",()=>slide(i)));
    on($(".prev"),"click",()=>slide(requested-1));on($(".next"),"click",()=>slide(requested+1));
    on(hero,"keydown",e=>{
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();slide(requested+(e.key==="ArrowLeft"?-1:1));
        if(e.target.closest(".slide-copy")) dots[requested].focus();
      }
    });
    on(hero,"touchstart",e=>{cancelNext();start=e.touches.length===1?e.touches[0]:null;},{passive:true});
    on(hero,"touchend",e=>{
      if(!start){schedule();return;}
      const dx=e.changedTouches[0].clientX-start.clientX;
      const dy=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.8)slide(requested+(dx<0?1:-1));
      start=null;schedule();
    },{passive:true});
    setPaused(paused);
    slide(0);
  } else if(!["impressum","datenschutz","kontakt"].includes(page))activate("leistungen");
  const filters=$$("[data-category]");
  filters.forEach(btn=>on(btn,"click",()=>{
    $$(".cards.catalog .card").forEach(showNow);
    filters.forEach(b=>b.setAttribute("aria-pressed",String(b===btn)));
    $$("[data-group]").forEach(card=>{card.hidden=btn.dataset.category!=="Alle"&&card.dataset.group!==btn.dataset.category;});
  }));
  function add(container,text,url){
    if(!text)return;
    const el=document.createElement(url?"a":"span");
    if(url)el.href=url;
    el.textContent=text;container.appendChild(el);
  }
  $$("[data-contact]").forEach(el=>{
    add(el,firm.telefon,firm.telefon?"tel:"+firm.telefon.replace(/[^\d+]/g,""):"");
    add(el,firm.email,"mailto:"+firm.email);
    add(el,firm.gebiet);
  });
  $$("[data-owner]").forEach(el=>[firm.anbieter,firm.anschrift,firm.weitereAngaben].forEach(t=>add(el,t)));
  if(firm.anbieter&&firm.anschrift&&firm.email&&firm.telefon)$$("[data-missing]").forEach(el=>el.hidden=true);
  const form=$("#request");
  if(!form)return;
  const choice=$("#leistung"),contact=form.elements.rueck,draft=$("#draft"),review=$("#review"),feedback=$("#feedback"),mail=$("#send-mail");
  const wanted=params.get("leistung");
  if(wanted&&Array.from(choice.options).some(opt=>opt.value===wanted))choice.value=wanted;
  const change=()=>{
    $("#sensitive").hidden=choice.value!=="tatortreinigung";
    form.elements.info.placeholder=choice.value==="tatortreinigung"?"Bitte rufen Sie mich zurück.":"Umfang, gewünschter Zeitraum, Besonderheiten …";
  };
  change();on(choice,"change",change);
  on(contact,"input",()=>contact.setCustomValidity(""));
  if(firm.email)$("#form-intro").textContent="Prüfen Sie Ihren Entwurf und öffnen Sie ihn anschließend in Ihrem E-Mail-Programm.";
  on(form,"submit",e=>{
    e.preventDefault();
    const value=contact.value.trim();
    const ok=/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)||(/^\+?[\d ()\/.-]+$/.test(value)&&value.replace(/\D/g,"").length>=6);
    contact.setCustomValidity(ok?"":"Bitte geben Sie eine E-Mail-Adresse oder eine Telefonnummer ein.");
    if(!form.reportValidity())return;
    const selected=choice.selectedOptions[0].textContent;
    const val=key=>form.elements[key].value.trim();
    const subject=choice.value==="tatortreinigung"?"Bitte um Rückruf":"Anfrage – "+selected;
    draft.value=["Guten Tag,","","ich interessiere mich für Ihr Angebot.","Leistung: "+selected,"Einsatzort: "+val("ort"),"",val("info"),"","Sie erreichen mich unter "+value+".","","Freundliche Grüße",val("name")].join("\n").replace(/\n{3,}/g,"\n\n");
    if(firm.email){
      mail.hidden=false;
      mail.href="mailto:"+firm.email+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(draft.value);
      $("#review-msg").textContent="Bitte senden Sie den Entwurf in Ihrem E-Mail-Programm an "+firm.email+".";
    }
    form.hidden=true;review.hidden=false;feedback.textContent="";
    $("#review h2").focus({preventScroll:true});review.scrollIntoView({block:"start"});
  });
  on($("#edit"),"click",()=>{review.hidden=true;form.hidden=false;choice.focus({preventScroll:true});form.scrollIntoView({block:"start"});});
  on($("#copy"),"click",async()=>{
    try{await navigator.clipboard.writeText(draft.value);feedback.textContent="Anfrage kopiert.";}
    catch{
      draft.focus();draft.select();let ok=false;
      try{ok=document.execCommand("copy");}catch{}
      feedback.textContent=ok?"Anfrage kopiert.":"Der Text ist markiert. Bitte kopieren Sie ihn über das Menü Ihres Geräts.";
    }
  });
  on($("#save"),"click",()=>{
    const blob=new Blob(["\uFEFF",draft.value],{type:"text/plain;charset=utf-8"});
    const link=document.createElement("a");link.href=URL.createObjectURL(blob);link.download="Anfrage-Hausdienst-na-Klar.txt";
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
}
if(window.naklarPreview)window.naklarPreview(init);
else init(new URLSearchParams(location.search));
})();
