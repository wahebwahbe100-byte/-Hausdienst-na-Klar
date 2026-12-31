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
  // Keep the initial view intact. Reveal each remaining item just once.
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const running = new Set();
  let observer, frame = 0, target = 0, position = 0, last = 0;
  function cancelGlide() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function stopMotion() {
    cancelGlide();
    observer?.disconnect();
    for (const effect of running) effect.cancel();
    running.clear();
  }
  controller.signal.addEventListener("abort", stopMotion, {once:true});
  on(reduced, "change", stopMotion);
  if (!reduced.matches && "IntersectionObserver" in window && Element.prototype.animate) {
    const groups = [
      ".section-top > *, .cards > .card, .rest-list > a",
      ".about-photo, .copy > *, #ablauf .center > *, .step",
      ".promise-intro > *, .promises > li",
      ".scope-head, .scope-columns > div, .questions > div:first-child > *, .questions details",
      ".cta .wrap > *, .foot-grid > div, footer .base",
      ".service-main > div:first-child > p, .checks > li, .service-main > div:first-child > .btn, .service-pic > div",
      ".contact-img, .form-area, .legal > h2, .legal > p"
    ];
    observer = new IntersectionObserver(entries => {
      const sequence = new Map();
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        observer.unobserve(el);
        const box = entry.boundingClientRect;
        if (reduced.matches || box.top < innerHeight * .42 || el.matches(":focus-within")) continue;
        const group = el.parentElement;
        const previous = sequence.get(group);
        const order = previous ? previous.order + 1 : 0;
        sequence.set(group, {order, top:box.top});
        const isRow = previous && Math.abs(box.top - previous.top) < 12;
        const delay = Math.min(3, order) * (isRow ? 85 : 55);
        const photo = el.matches(".about-photo,.contact-img");
        const distance = innerWidth <= 760 ? 18 : 28;
        const start = {opacity:0,translate:"0 "+distance+"px"};
        const end = {opacity:1,translate:"0 0"};
        if (photo) { start.scale = "0.98"; end.scale = "1"; }
        const effect = el.animate([start, end], {
          duration:photo ? 880 : (el.matches(".card,.step") ? 760 : 640),
          delay, fill:"backwards", easing:"cubic-bezier(.2,.8,.25,1)"
        });
        running.add(effect);
        effect.onfinish = effect.oncancel = () => running.delete(effect);
      }
    }, {rootMargin:"0px 0px 6px 0px"});
    // The local preview restores its scroll position as each page opens.
    const setup = requestAnimationFrame(() => {
      if (reduced.matches) return;
      const visibleBottom = innerHeight;
      for (const el of $$(groups.join(","))) {
        if (el.getBoundingClientRect().top >= visibleBottom) observer.observe(el);
      }
    });
    controller.signal.addEventListener("abort", () => cancelAnimationFrame(setup), {once:true});
    on(document,"focusin",event=>{
      for (const effect of running) {
        if (effect.effect.target.contains(event.target)) effect.finish();
      }
    });
  }

  // Ease discrete wheel notches and arrow keys. Leave touch, trackpad,
  // native scroll areas, shortcuts and form controls to the browser.
  function glide(now) {
    if (Math.abs(scrollY - position) > 2 || reduced.matches) {
      cancelGlide();
      return;
    }
    const dt = Math.min(50, Math.max(1, now - last));
    last = now;
    position += (target - position) * (1 - Math.exp(-dt / 90));
    if (Math.abs(target - position) < .6) position = target;
    window.scrollTo({top: position, behavior:"instant"});
    frame = position === target ? 0 : requestAnimationFrame(glide);
  }
  function move(event, amount) {
    if (reduced.matches || event.defaultPrevented || !event.cancelable ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        event.target.closest?.('input,textarea,select,[contenteditable],dialog,#service-menu,#nav.open,[role="slider"]')) {
      cancelGlide();
      return;
    }
    const y = scrollY;
    const maxY = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const base = frame && (target - y) * amount > 0 ? target : y;
    const next = Math.max(0, Math.min(maxY, base + amount));
    if (next === y) { cancelGlide(); return; }
    event.preventDefault();
    target = next;
    if (!frame) {
      position = y;
      last = performance.now() - 8;
      frame = requestAnimationFrame(glide);
    }
  }
  on(window, "wheel", event => {
    const mode = event.deltaMode, dy = event.deltaY;
    const notch = mode === 1 || (mode === 0 && Math.abs(dy) >= 80 &&
        Number.isInteger(dy) && (dy % 100 === 0 || dy % 120 === 0));
    if (!notch || !dy || event.deltaX) { cancelGlide(); return; }
    move(event, mode === 1 ? dy * 32 : dy);
  }, {passive:false});
  on(window, "keydown", event => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const pixels = event.repeat ? 34 : 68;
      move(event, event.key === "ArrowDown" ? pixels : -pixels);
    } else cancelGlide();
  });
  for (const type of ["pointerdown","touchstart","hashchange","resize","pagehide","blur"]) {
    on(window, type, cancelGlide, {passive:true});
  }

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
    let timer,paused=reduced.matches;
    const cancelNext=()=>clearTimeout(timer);
    const schedule=()=>{
      cancelNext();
      if(paused || document.hidden || !hero.isConnected || start ||
          caption.contains(document.activeElement))return;
      timer=setTimeout(()=>slide(index+1),slideDelay);
    };
    const setPaused=state=>{
      paused=state;
      hero.classList.toggle("motion-paused",paused);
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
    on(reduced,"change",()=>setPaused(reduced.matches));
    on(caption,"focusin",cancelNext);
    on(caption,"focusout",()=>queueMicrotask(schedule));
    on(hero,"touchcancel",()=>{start=null;schedule();},{passive:true});
    controller.signal.addEventListener("abort",cancelNext,{once:true});
    const slide=i=>{
      index=(i+images.length)%images.length;
      if(count)count.textContent=String(index+1).padStart(2,"0");
      images.forEach((img,n)=>{
        const visible=n===index;
        img.classList.toggle("is-active",visible);
        img.setAttribute("aria-hidden",String(!visible));
        copies[n].hidden=!visible;
        dots[n].setAttribute("aria-pressed",String(visible));
      });
      schedule();
    };
    dots.forEach((dot,i)=>on(dot,"click",()=>slide(i)));
    on($(".prev"),"click",()=>slide(index-1));on($(".next"),"click",()=>slide(index+1));
    on(hero,"keydown",e=>{
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();slide(index+(e.key==="ArrowLeft"?-1:1));
        if(e.target.closest(".slide-copy")) dots[index].focus();
      }
    });
    on(hero,"touchstart",e=>{cancelNext();start=e.touches.length===1?e.touches[0]:null;},{passive:true});
    on(hero,"touchend",e=>{
      if(!start){schedule();return;}
      const dx=e.changedTouches[0].clientX-start.clientX;
      const dy=e.changedTouches[0].clientY-start.clientY;
      if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.8)slide(index+(dx<0?1:-1));
      start=null;schedule();
    },{passive:true});
    setPaused(paused);
    slide(0);
  } else if(!["impressum","datenschutz","kontakt"].includes(page))activate("leistungen");
  const filters=$$("[data-category]");
  filters.forEach(btn=>on(btn,"click",()=>{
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
