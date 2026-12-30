function revealFilm(option) {
  const queue=option.parentElement;
  const offset=option.getBoundingClientRect().top-queue.getBoundingClientRect().top;
  if(offset<0||offset+option.offsetHeight>queue.clientHeight)
    queue.scrollTop+=offset-(queue.clientHeight-option.offsetHeight)/2;
}
document.addEventListener('click',event=>{
  const control=event.target.closest('[data-page-films]');
  if(!control)return;
  const queue=document.getElementById(control.getAttribute('aria-controls'));
  const step=Number(control.dataset.pageFilms);
  const last=queue.scrollHeight-queue.clientHeight;
  const goal=queue.scrollTop+step*queue.clientHeight*0.85;
  const top=queue.getBoundingClientRect().top+queue.clientTop;
  const stops=[0,last,...Array.from(queue.children,el=>Math.min(last,Math.max(0,el.getBoundingClientRect().top-top+queue.scrollTop)))];
  const next=step>0 && queue.scrollTop>=last-2 ? 0 :
    step<0 && queue.scrollTop<=2 ? last : stops.reduce((a,b)=>Math.abs(a-goal)<=Math.abs(b-goal)?a:b);
  queue.scrollTo({top:next,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
});
document.addEventListener('click',event=>{
    const languageButton=event.target.closest('header [role=group] button');
    if(languageButton){
      const chosen=document.querySelector('[data-film-id][aria-pressed=true]');
      const oldPlayer=document.querySelector('#film-player');
      if(chosen && oldPlayer){
        requestAnimationFrame(()=>{
          const option=document.querySelector('[data-film-id="'+chosen.dataset.filmId+'"]');
          const player=document.querySelector('#film-player');
          if(!option||!player||oldPlayer===player)return;
          document.querySelectorAll('[data-film-id]').forEach(b=>b.setAttribute('aria-pressed',String(b===option)));
          revealFilm(option);
          player.dataset.selected=option.dataset.src;
          player.setAttribute('aria-label',option.querySelector('strong').textContent);
          player.poster=window.hvhaArt?.[option.dataset.cover]||option.dataset.cover;
          player.src=window.hvhaClips?.[option.dataset.src]||option.dataset.src;
        });
      }
    }
},true);
// Shared by the static site and its single-file offline copy.
(() => {
  document.addEventListener('click', event => {
    if(event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return;
    const zoom=event.target.closest('[data-enlarge]');
    const link=zoom?zoom.closest('figure').querySelector('[data-poster]'):event.target.closest('a[data-poster]');
    const trigger=event.target.closest('[data-watch],[data-film-id]');
    const film=trigger?.dataset.watch || trigger?.dataset.filmId || (!zoom && link?.dataset.film);
    if(film){
      const library=document.querySelector('[data-film-library]');
      const choice=library?.querySelector('[data-film-id="'+film+'"]');
      if(choice){
        event.preventDefault();
        const video=library.querySelector('video');
        const status=library.querySelector('[role=status]');
        const src=choice.dataset.src;
        library.querySelectorAll('[data-film-id]').forEach(b=>b.setAttribute('aria-pressed',String(b===choice)));
        revealFilm(choice);
        if(video.dataset.selected!==src){
          video.dataset.selected=src;
          video.src=window.hvhaClips?.[src] || src;
          video.removeAttribute('poster');
        }
        video.setAttribute('aria-label',choice.querySelector('strong').textContent);
        status.hidden=true;
        video.play().catch(err=>{if(err.name!=='AbortError')status.hidden=false});
        const frame=video.getBoundingClientRect();
        const nav=document.querySelector('header')?.offsetHeight||0;
        if(frame.top<nav||frame.bottom>window.innerHeight)video.closest('.film-frame').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
        return;
      }
    }
    if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const dialog = document.createElement('dialog');
    if (!dialog.showModal) return;
    event.preventDefault();
    const links = [...link.closest('[data-poster-grid]').querySelectorAll('a[data-poster]')];
    let index = links.indexOf(link);
    const zh = document.documentElement.lang.startsWith('zh');
    dialog.className = 'poster-viewer';
    dialog.setAttribute('aria-label', zh ? '海报浏览' : 'Poster viewer');
    const image = document.createElement('img');
    const controls = document.createElement('div');
    const count = document.createElement('span');
    count.setAttribute('aria-live', 'polite');
    const save = document.createElement('a');
    save.textContent = zh ? '保存' : 'Save';
    const render = delta => {
      index = (index + links.length + delta) % links.length;
      const current = links[index];
      const source = current.querySelector('img');
      image.alt = source.alt;
      image.src = current.href;
      save.href = image.src;
      save.download = current.dataset.filename || current.getAttribute('href').split('/').pop();
      count.textContent = (index + 1) + ' / ' + links.length;
    };
    function button(label, handler) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label;
      el.onclick = handler;
      return el;
    }
    controls.append(button(zh ? '上一张' : 'Prev', () => render(-1)), count,
      button(zh ? '下一张' : 'Next', () => render(1)), save,
      button(zh ? '关闭' : 'Close', () => dialog.close()));
    dialog.append(image, controls);
    dialog.onkeydown = e => {
      if (e.key === 'ArrowLeft') render(-1);
      if (e.key === 'ArrowRight') render(1);
    };
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
    dialog.onclose = () => {
      dialog.remove();
      link.closest('[data-poster-grid]')?.dispatchEvent(new CustomEvent('viewed',{detail:index}));
    };
    document.body.append(dialog);
    render(0);
    dialog.showModal();
  });
})();

// Shared behavior for the hydrated site and the self-contained offline review.
(() => {
let firstVisible=0, currentRail=null, cleanupRail=()=>{};
function mount(){
 const rail=document.getElementById('poster-rail');
 if(rail && !document.getElementById('site') && rail.dataset.ready!=='true')return;
 if(currentRail===rail)return;
 cleanupRail();
 currentRail=rail;
 if(!rail)return;
 const region=rail.closest('#knowledge');
 const meter=region.querySelector('.meter i'),out=region.querySelector('output');
 const [prev,next]=region.querySelectorAll('[data-step]');
 const cards=Array.from(rail.children),n=cards.length;
 const pad=k=>String(k).padStart(2,'0');
 const width=()=>cards[1].getBoundingClientRect().left-cards[0].getBoundingClientRect().left;
 const size=()=>Number(getComputedStyle(region).getPropertyValue('--visible'));
 const clamp=x=>Math.min(n-size(),Math.max(0,x));
 let pos=clamp(firstVisible),updateTimer=0;
 function sync(){
  const v=size(),x=clamp(rail.scrollLeft/width()),i=Math.round(x);
  meter.style.width=v/n*100+'%';meter.style.left=x/n*100+'%';
  const count=pad(i+1)+(v>1?' – '+pad(i+v):'');
  if(out.dataset.count!==count){out.innerHTML=count+' <small> / '+n+'</small>';out.dataset.count=count}

  firstVisible=i;
  cards.forEach((c,j)=>{const zoom=c.querySelector('[data-enlarge]');if(zoom)zoom.tabIndex=j>=i&&j<i+v?0:-1;c.firstElementChild.tabIndex=j>=i&&j<i+v?0:-1;c.classList.toggle('partial',v===1&&j!==i)});
 }
 const reduce=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 function go(i,instant=false){
   const last=n-size(),wrap=!instant&&(i<0||i>last);
   pos=wrap?(i<0?last:0):clamp(i);
   clearTimeout(updateTimer);
   const snap=instant||reduce()||wrap;
   rail.scrollTo({left:pos*width(),behavior:snap?'instant':'smooth'});
   if(snap)sync();
   if(wrap&&!reduce())rail.animate([{opacity:.6,transform:'translateX('+(i<0?-7:7)+'px)'},{opacity:1,transform:'none'}],{duration:190,easing:'ease-out'});

 }
 rail.addEventListener('scroll',()=>{sync();clearTimeout(updateTimer);updateTimer=setTimeout(()=>{pos=firstVisible},165)},{passive:true});
 prev.onclick=()=>go(pos-1);next.onclick=()=>go(pos+1);
 region.addEventListener('keydown',e=>{
  const jump={ArrowLeft:pos-1,ArrowRight:pos+1,Home:0,End:n-size()};
  if(!(e.key in jump)||e.metaKey||e.altKey||e.ctrlKey)return;
  e.preventDefault();if(e.target!==rail)rail.focus({preventScroll:true});go(jump[e.key]);
 });
 let drag=null,suppress=false,edgeTouch=null;
 rail.addEventListener('touchstart',e=>{
   const finger=e.touches[0],at=firstVisible;
   edgeTouch=e.touches.length===1&&(at===0||at===n-size())?{at,x:finger.clientX,y:finger.clientY}:null;
 },{passive:true});
 rail.addEventListener('touchmove',e=>{if(e.touches.length!==1)edgeTouch=null},{passive:true});
 rail.addEventListener('touchcancel',()=>{edgeTouch=null},{passive:true});
 rail.addEventListener('touchend',e=>{
   if(!edgeTouch)return;
   const start=edgeTouch,finish=e.changedTouches[0];edgeTouch=null;
   const dx=start.x-finish.clientX,dy=start.y-finish.clientY;
   if(Math.abs(dx)<45||Math.abs(dx)<1.5*Math.abs(dy)||firstVisible!==start.at)return;
   if((start.at===0&&dx<0)||(start.at===n-size()&&dx>0)){
     suppress=true;go(start.at+Math.sign(dx));setTimeout(()=>suppress=false,200)
   }
 },{passive:true});
 rail.onpointerdown=e=>{if(e.pointerType==='mouse'&&e.button===0){suppress=false;drag={x:e.clientX,left:rail.scrollLeft,id:e.pointerId}}};
 rail.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x;
  if(!suppress&&Math.abs(dx)>6){suppress=true;rail.setPointerCapture(e.pointerId);rail.classList.add('is-dragging')}
  if(suppress){e.preventDefault();rail.scrollLeft=drag.left-dx}
 };
 function end(e){
  if(!drag||drag.id!==e.pointerId)return;
  if(suppress){const offset=(drag.x-e.clientX)/width(),target=Math.round(drag.left/width())+Math.sign(offset)*Math.max(1,Math.round(Math.abs(offset)));
   rail.classList.remove('is-dragging');go(target);setTimeout(()=>suppress=false,150)}
  drag=null;
 }
 rail.onpointerup=rail.onpointercancel=end;
 rail.onpointerleave=e=>{if(!suppress)drag=null};
 rail.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopImmediatePropagation()}},true);
 rail.addEventListener('viewed',e=>{
  const i=e.detail;
  if(i<firstVisible||i>=firstVisible+size())go(i,true);
  cards[i].firstElementChild.focus({preventScroll:true});
 });
 function align(){
   const img=cards[0].querySelector('img').getBoundingClientRect();
   region.style.setProperty('--art-middle',(img.top+img.height/2-region.querySelector('.shelf-intro').getBoundingClientRect().bottom)+'px');
   go(firstVisible,true)
 }
 const ro=new ResizeObserver(align);
 align();ro.observe(rail);ro.observe(cards[0].querySelector('img'));
 cleanupRail=()=>{ro.disconnect();clearTimeout(updateTimer)};
}

 // A language change can replace the HTML in the offline file, while Next.js
 // can replace the section during client navigation.
 window.addEventListener('hvha-rail-ready',mount);
 new MutationObserver(mount).observe(document.body,{childList:true,subtree:true});
 mount();
})();
