// Lecteur Saekhmis — extrait de app.html (aucune modification de logique).
(function(){
  const EX = window.SEKHMET_EXERCISES || [];
  const $ = s => document.querySelector(s);
  const KEY="sekhmet.journal", CKEY="sekhmet.completed", AKEY="sekhmet.audio";
  const load=k=>{try{return JSON.parse(localStorage.getItem(k))||[]}catch(e){return[]}};
  const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  const completed=()=>new Set(load(CKEY));
  // Échappe tout texte issu du stockage local avant de l'injecter dans le HTML
  const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let audioOn = localStorage.getItem(AKEY)!=="off";

  // ---- Home + parcours (déblocage progressif) ----
  function unlockedIdx(){ const c=completed(); const u=[]; for(let i=0;i<EX.length;i++){ u[i]= i===0 || c.has(EX[i-1].id); } return u; }
  function renderHome(){
    const u=unlockedIdx(), c=completed();
    $("#cards").innerHTML = EX.map((e,i)=>`
      <div class="card ${u[i]?'':'locked'}" data-i="${i}">
        ${c.has(e.id)?'<div class="done">✦ accompli</div>': (u[i]?'':'<div class="lock">🔒 verrouillé</div>')}
        <div class="cat">${e.category}</div>
        <h3><button type="button" class="card-btn"${u[i]?'':` aria-disabled="true" aria-describedby="lock-${i}"`}>${e.title}</button></h3>
        <div class="sub">${e.subtitle}</div>
        <div class="meta"><span>Niveau <b>${e.level}</b></span><span><b>${e.minutes}</b> min</span><span><b>${e.steps.length}</b> étapes</span></div>
        ${u[i]?'':`<div class="meta"><span id="lock-${i}">Termine « ${EX[i-1].title} » pour débloquer</span></div>`}
      </div>`).join("");
    document.querySelectorAll(".card").forEach(card=>{ const i=+card.dataset.i;
      if(u[i]) card.onclick=()=>startExercise(EX[i]); });
    renderHistory();
  }
  // Intensité bornée à 0..5 : une valeur négative ou énorme dans le stockage ne doit pas casser l'affichage
  const dots=v=>Math.max(0,Math.min(5,Math.trunc(Number(v))||0));
  function renderHistory(){ const h=load(KEY);
    $("#hist").innerHTML = h.length ? h.slice(-8).reverse().map(r=>`
      <div class="row"><span>${esc(r.date)} · ${esc(r.title)}</span><span class="dots" role="img" aria-label="intensité ${dots(r.intensity)} sur 5">${"◆".repeat(dots(r.intensity))}</span></div>`).join("")
      : `<div class="empty">Aucune séance pour l'instant. Choisis un exercice ci-dessus.</div>`;
  }

  // ---- Audio : voix guidée (TTS) + cloche (Web Audio) ----
  let actx;
  function bell(){ if(!audioOn) return; try{
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    const o=actx.createOscillator(), g=actx.createGain();
    o.type="sine"; o.frequency.value=528; o.connect(g); g.connect(actx.destination);
    g.gain.setValueAtTime(0.0001, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.22, actx.currentTime+0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime+1.6);
    o.start(); o.stop(actx.currentTime+1.7);
  }catch(e){} }
  function speak(t){ if(!audioOn||!window.speechSynthesis) return;
    try{ speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(t); u.lang="fr-FR"; u.rate=.9; speechSynthesis.speak(u);}catch(e){} }
  function stopSpeak(){ try{ if(window.speechSynthesis) speechSynthesis.cancel(); }catch(e){} }
  $("#btnAudio").onclick=()=>{ audioOn=!audioOn; localStorage.setItem(AKEY, audioOn?"on":"off");
    $("#btnAudio").textContent=audioOn?"🔊":"🔇"; if(!audioOn) stopSpeak(); };
  $("#btnAudio").textContent = audioOn?"🔊":"🔇";

  // ---- Player ----
  let cur=null, idx=0, remaining=0, tick=null, paused=false;
  function startExercise(e){ cur=e; idx=0; paused=false;
    $("#end").classList.remove("show"); $("#pControls").style.display="flex"; $("#btnPlay").textContent="Pause";
    $("#pCat").textContent=e.category; $("#pTitle").textContent=e.title;
    $("#player").classList.add("show"); loadStep(); }
  function loadStep(){ const s=cur.steps[idx];
    $("#pStep").textContent=s.text;
    $("#pDisc").classList.toggle("breathe", s.type==="respiration");
    remaining=s.seconds; updateTimer(); updateBar();
    bell(); setTimeout(()=>speak(s.text),450);
    startTick(); }
  function startTick(){ clearInterval(tick); if(paused) return;
    tick=setInterval(()=>{ remaining--; updateTimer(); if(remaining<=0) next(); },1000); }
  function updateTimer(){ const m=Math.max(0,remaining);
    $("#pTimer").textContent=String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0"); }
  function updateBar(){ $("#pBar").style.width=(idx/cur.steps.length*100)+"%"; }
  function next(){ if(idx<cur.steps.length-1){ idx++; loadStep(); } else finish(); }
  function prev(){ if(idx>0){ idx--; loadStep(); } }
  function finish(){ clearInterval(tick); stopSpeak(); $("#pBar").style.width="100%";
    $("#pControls").style.display="none"; $("#end").classList.add("show"); renderIntensity();
    const c=completed(); c.add(cur.id); save(CKEY,[...c]); }

  $("#btnPlay").onclick=()=>{ paused=!paused; $("#btnPlay").textContent=paused?"Reprendre":"Pause";
    if(paused){ clearInterval(tick); stopSpeak(); } else startTick(); };
  $("#btnNext").onclick=next; $("#btnPrev").onclick=prev;
  $("#btnQuit").onclick=()=>{ clearInterval(tick); stopSpeak(); $("#player").classList.remove("show"); renderHome(); };

  // ---- Journal ----
  let intensity=0;
  function renderIntensity(){ intensity=0;
    $("#intensity").innerHTML=[1,2,3,4,5].map(n=>`<label><input type="radio" name="intensity" value="${n}"><span data-n="${n}">${n}</span></label>`).join("");
    document.querySelectorAll("#intensity input").forEach(r=>r.onchange=()=>{ intensity=+r.value;
      document.querySelectorAll("#intensity span").forEach(x=>x.classList.toggle("on",+x.dataset.n<=intensity)); });
    $("#note").value=""; }
  function todayStr(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); }
  $("#btnSaveJournal").onclick=()=>{ const h=load(KEY);
    h.push({date:todayStr(), title:cur.title, intensity, note:$("#note").value.trim()}); save(KEY,h);
    $("#player").classList.remove("show"); renderHome(); };
  $("#btnSkipJournal").onclick=()=>{ $("#player").classList.remove("show"); renderHome(); };

  renderHome();
  // Démo : ?play=<id> ouvre directement un exercice (pour aperçu)
  const pid=new URLSearchParams(location.search).get("play");
  if(pid){ const e=EX.find(x=>x.id===pid); if(e){ audioOn=false; startExercise(e); } }
})();

// Service worker (hors-ligne). Enregistré ici plutôt qu'en script inline : permet une CSP stricte (script-src 'self').
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});}
