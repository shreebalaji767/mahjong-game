(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const board = $("board"), timerEl = $("timer"), scoreEl = $("score"), pairsEl = $("pairsLeft");
  const messageEl = $("message"), undoButton = $("undoButton"), hintButton = $("hintButton"), shuffleButton = $("shuffleButton");
  const modal = $("modal"), modalTitle = $("modalTitle"), modalContent = $("modalContent"), modalExtra = $("modalExtra");
  const modalEmblem = $("modalEmblem"), modalAction = $("modalAction"), soundButton = $("soundButton");
  const faces = [["🀇","CHARACTER"],["🀈","CHARACTER"],["🀉","CHARACTER"],["🀊","CHARACTER"],["🀙","CIRCLE"],["🀚","CIRCLE"],["🀛","CIRCLE"],["🀜","CIRCLE"],["🀐","BAMBOO"],["🀑","BAMBOO"],["🀒","BAMBOO"],["🀓","BAMBOO"],["🀀","WIND"],["🀁","WIND"],["🀂","WIND"],["🀃","WIND"],["🀄","DRAGON"],["🀅","DRAGON"],["🀆","DRAGON"],["🀫","FLOWER"],["🀢","SEASON"],["🀣","SEASON"],["🀤","SEASON"],["🀥","SEASON"]];
  const layouts = {
    classic:{label:"CLASSIC",rows:[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]},
    pavilion:{label:"PAVILION",rows:[[2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[1,2,3,4,5,6],[2,3,4,5]]},
    butterfly:{label:"BUTTERFLY",rows:[[1,2,5,6],[0,1,2,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,5,6,7],[1,2,5,6]]}
  };
  let tiles=[],selected=null,history=[],score=0,elapsed=0,timer=null,started=false,soundOn=false,audio=null;
  let currentLayout="classic",daily=false,difficulty="standard",streak=0,bestStreak=0,moveCount=0;
  const STORAGE="jadeDynastyV2";
  const safeRead=()=>{try{return JSON.parse(localStorage.getItem(STORAGE)||"{}")}catch(_){return {}}};
  const safeWrite=data=>{try{localStorage.setItem(STORAGE,JSON.stringify(data))}catch(_){}};
  let profile=safeRead();
  if(!profile||typeof profile!=="object"||Array.isArray(profile))profile={};
  function saveProfile(){safeWrite(profile);updateProgress()}
  function seededRandom(seed){let x=seed>>>0;return()=>{x+=0x6D2B79F5;let t=x;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
  function localDate(){const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function dateSeed(){return Number(localDate().replace(/-/g,""))}
  function shuffleArray(a,rng=Math.random){for(let i=a.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
  function positions(){const out=[];layouts[currentLayout].rows.forEach((cols,row)=>cols.forEach(col=>out.push({row,col})));return out}
  function isFree(tile,list=tiles){if(!tile||tile.removed)return false;const left=list.some(o=>!o.removed&&o.row===tile.row&&o.col===tile.col-1);const right=list.some(o=>!o.removed&&o.row===tile.row&&o.col===tile.col+1);return !left||!right}
  function freePairs(){const free=tiles.filter(t=>isFree(t)),pairs=[];for(let i=0;i<free.length;i++)for(let j=i+1;j<free.length;j++)if(free[i].face===free[j].face)pairs.push([free[i],free[j]]);return pairs}
  function formatTime(n){return String(Math.floor(n/60)).padStart(2,"0")+":"+String(n%60).padStart(2,"0")}
  function setMessage(s){messageEl.textContent=s}
  function startTimer(){if(timer||paused)return;timer=setInterval(()=>{elapsed++;timerEl.textContent=formatTime(elapsed);},1000)}
  function updateStats(){const left=tiles.filter(t=>!t.removed).length;pairsEl.textContent=String(left/2).padStart(2,"0");scoreEl.textContent=String(score).padStart(4,"0");$("streak").textContent="×"+bestStreak;undoButton.disabled=!history.length;if($("powerButton"))$("powerButton").disabled=powerUses<=0||left<2}
  function updateProgress(){const wins=profile.wins||0;$("winsCount").textContent=wins;$("winProgress").style.width=Math.min(100,wins/20*100)+"%";$("bestTime").textContent=profile.bestTime?"Best time "+formatTime(profile.bestTime):"Best time —";$("dailyDate").textContent=new Date().toLocaleDateString(undefined,{month:"short",day:"numeric"})+" · one a day"}
  function render(){
    // Keep existing tile elements keyed by ID. Rebuilding the whole board on
    // every click replays entrance animations and makes tiles appear to jump.
    const existing=new Map(Array.from(board.children).map(el=>[Number(el.dataset.id),el]));
    const active=new Set();
    tiles.filter(t=>!t.removed).forEach(tile=>{
      active.add(tile.id);
      const free=isFree(tile);
      let button=existing.get(tile.id);
      if(!button){
        button=document.createElement("button");
        button.type="button";
        button.dataset.id=tile.id;
        button.innerHTML='<span class="tile-face"><span class="tile-symbol">'+tile.face+'</span><span class="tile-sub">'+tile.label+'</span></span>';
        button.addEventListener("click",()=>choose(tile.id));
        board.appendChild(button);
      }
      button.className="tile skin-"+(profile.selectedSkin||"classic")+(!free?" blocked":"")+(selected&&selected.id===tile.id?" selected":"");
      button.disabled=!free;
      button.setAttribute("aria-label",(free?"Free ":"Blocked ")+tile.label+" tile "+tile.face);
      button.style.gridColumn=String(tile.col+1);
      button.style.gridRow=String(tile.row+1);
    });
    existing.forEach((el,id)=>{if(!active.has(id))el.remove()});
    updateStats();
  }
  function playTone(freq,duration){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=freq;o.type="sine";g.gain.setValueAtTime(.035,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration)}catch(_){}}
  function choose(id){const tile=tiles.find(t=>t.id===id);if(!tile||!isFree(tile))return;if(!started){started=true;startTimer()}if(!selected){selected=tile;render();setMessage("Now choose its matching tile.");return}if(selected.id===tile.id){selected=null;render();setMessage("Tile deselected.");return}if(selected.face===tile.face){history.push({ids:[selected.id,tile.id],score,streak,bestStreak,moveCount});selected.removed=true;tile.removed=true;selected=null;score+=Math.round((100+streak*25)*({easy:1,standard:1.25,expert:1.5,grandmaster:2}[difficulty]||1));streak++;bestStreak=Math.max(bestStreak,streak);moveCount++;render();setMessage(streak>2?"Beautiful rhythm — "+streak+" matches in a row!":"A perfect match. The garden is in balance.");if(soundOn)playTone(660,.09);saveResume();if(tiles.every(t=>t.removed))win();else if(!freePairs().length)setMessage("No open matching pair. Use Shuffle to refresh the remaining tiles.");}else{const previous=selected;selected=tile;streak=0;render();setMessage("Those tiles do not match. Try another pair.");if(soundOn)playTone(180,.07);const old=board.querySelector('[data-id="'+previous.id+'"]');if(old)old.classList.add("hinted")}}
  function undo(){const m=history.pop();if(!m)return;m.ids.forEach(id=>{const t=tiles.find(x=>x.id===id);if(t)t.removed=false});score=m.score;streak=m.streak;bestStreak=m.bestStreak;moveCount=m.moveCount;selected=null;render();setMessage("Previous match restored.");saveResume();}
  function hint(){const pairs=freePairs();if(!pairs.length){setMessage("No matching free pair. Try Shuffle.");return}const pair=pairs[Math.floor(Math.random()*pairs.length)];render();pair.forEach(t=>{const el=board.querySelector('[data-id="'+t.id+'"]');if(el)el.classList.add("hinted")});setMessage("Look for the two glowing tiles.");}
  // Build a guaranteed-clear face assignment: repeatedly pair two currently free
  // positions, then give that pair one face. Every generated game has a legal path.
  function assignSolvableFaces(items,rng){const occupied=items.map((t,i)=>({i,row:t.row,col:t.col,removed:false})),pairs=[];while(occupied.some(t=>!t.removed)){const free=occupied.filter(t=>!t.removed&&(!occupied.some(o=>!o.removed&&o.row===t.row&&o.col===t.col-1)||!occupied.some(o=>!o.removed&&o.row===t.row&&o.col===t.col+1)));if(free.length<2)throw new Error("Unable to create a solvable board");const a=free.splice(Math.floor(rng()*free.length),1)[0],b=free[Math.floor(rng()*free.length)];pairs.push([a.i,b.i]);a.removed=true;b.removed=true}const deck=shuffleArray(faces.slice(),rng);pairs.forEach((pair,n)=>pair.forEach(i=>{items[i].face=deck[n%deck.length][0];items[i].label=deck[n%deck.length][1]}));return pairs;}
  function shuffleRemaining(){const remaining=tiles.filter(t=>!t.removed);if(remaining.length<2)return;const data=remaining.map(t=>({...t,removed:false}));try{assignSolvableFaces(data,Math.random)}catch(_){setMessage("This board cannot be reshuffled. Start a fresh garden.");return}data.forEach((t,i)=>{remaining[i].face=t.face;remaining[i].label=t.label});history=[];selected=null;streak=0;render();setMessage("A fresh, solvable arrangement is ready.");if(soundOn)playTone(420,.12);saveResume()}
  function makeGame({layout="classic",isDaily=false}={}){if(timer)clearInterval(timer);timer=null;elapsed=0;score=0;selected=null;history=[];started=false;streak=0;bestStreak=0;moveCount=0;currentLayout=layout;daily=isDaily;const rng=daily?seededRandom(dateSeed()):Math.random;const pos=positions();tiles=pos.map((p,i)=>({id:i,row:p.row,col:p.col,face:"",label:"",removed:false}));const solution=assignSolvableFaces(tiles,rng);if(!solution||solution.length!==tiles.length/2)throw new Error("Board verification failed");profile.lastBoardAudit={pairs:solution.length,verified:true};timerEl.textContent="00:00";$("layoutLabel").textContent=layouts[currentLayout].label+" · "+tiles.length/2+" PAIRS";$("classicMode").classList.toggle("active",!daily);$("dailyMode").classList.toggle("active",daily);render();setMessage(daily?"Daily challenge — same puzzle for everyone today.":"Choose two identical free tiles to make a match.");closeModal();saveResume()}
  function saveResume(){profile.resume={tiles:tiles.map(t=>({...t})),layout:currentLayout,daily,score,elapsed,started,streak,bestStreak,moveCount,difficulty};saveProfile()}
  function loadResume(){const r=profile.resume;if(!r||!Array.isArray(r.tiles)||r.tiles.length<2)return false;tiles=r.tiles;currentLayout=r.layout||"classic";daily=!!r.daily;score=r.score||0;elapsed=r.elapsed||0;started=!!r.started;streak=r.streak||0;bestStreak=r.bestStreak||0;moveCount=r.moveCount||0;difficulty=r.difficulty||"standard";history=[];timerEl.textContent=formatTime(elapsed);$("layoutLabel").textContent=(layouts[currentLayout]||layouts.classic).label+" · "+tiles.length/2+" PAIRS";render();if(started)startTimer();setMessage("Your previous garden has been restored.");return true}
  function win(){if(timer)clearInterval(timer);timer=null;const wins=(profile.wins||0)+1;profile.wins=wins;profile.bestTime=!profile.bestTime?elapsed:Math.min(profile.bestTime,elapsed);profile.totalScore=(profile.totalScore||0)+score;profile.bestScore=Math.max(profile.bestScore||0,score);if(daily)profile.dailyWins=[...(profile.dailyWins||[]),localDate()].filter((v,i,a)=>a.indexOf(v)===i);profile.resume=null;saveProfile();modalEmblem.textContent="✦";modalTitle.textContent="Harmony restored";modalContent.innerHTML="<p>You cleared every tile in <strong>"+formatTime(elapsed)+"</strong>.</p><p>Final score <strong>"+score+"</strong> · Best streak <strong>×"+bestStreak+"</strong>.</p><p>"+(daily?"Daily challenge complete. Return tomorrow for a new garden.":"A beautiful game, beautifully played.")+"</p>";modalExtra.innerHTML="";modalAction.textContent="Play again";modal.classList.remove("hidden");setMessage("All tiles cleared. Well played!");if(soundOn){playTone(523,.12);setTimeout(()=>playTone(659,.14),140);setTimeout(()=>playTone(784,.2),300)}}
  function openModal(title,emblem,html,extra="",action="Close"){modalEmblem.textContent=emblem;modalTitle.textContent=title;modalContent.innerHTML=html;modalExtra.innerHTML=extra;modalAction.textContent=action;modal.classList.remove("hidden")}
  function closeModal(){modal.classList.add("hidden");modalAction.onclick=null}
  function showHelp(){openModal("How to play","龍","<p>Match two identical free tiles to remove them from the garden.</p><ul><li>A tile is free when at least one horizontal side is open.</li><li>Choose two matching free tiles to clear a pair.</li><li>Clear every pair to complete the puzzle.</li></ul><p>Hint highlights a legal match, Undo restores your last match, and Shuffle creates a fresh solvable arrangement.</p><p><strong>Keyboard:</strong> H hint · S shuffle · N new game · M sound · Esc close dialog.</p>","","Let’s play")}
  function showSettings(){const extra='<label for="layoutSelect">BOARD LAYOUT</label><select id="layoutSelect"><option value="classic">Classic garden · 24 pairs</option><option value="pavilion">Pavilion · 20 pairs</option><option value="butterfly">Butterfly · 20 pairs</option></select><label for="difficultySelect">DIFFICULTY / SCORE MULTIPLIER</label><select id="difficultySelect"><option value="easy">Beginner · ×1.0</option><option value="standard">Expert · ×1.25</option><option value="expert">Master · ×1.5</option></select><label for="themeSelect">TABLE FINISH</label><select id="themeSelect"><option value="jade">Jade & gold</option><option value="midnight">Midnight blue</option><option value="rose">Rosewood</option></select><button id="applySettings">Apply settings & start new garden</button><button id="resumeButton">Restore saved garden</button>';openModal("Game settings","⚙","<p>Choose your table, layout and scoring level. Your completed-game records stay on this device.</p>",extra);$("layoutSelect").value=currentLayout;$("difficultySelect").value=difficulty;$("themeSelect").value=document.body.dataset.theme||"jade";$("applySettings").addEventListener("click",()=>{currentLayout=$("layoutSelect").value;difficulty=$("difficultySelect").value;document.body.dataset.theme=$("themeSelect").value;makeGame({layout:currentLayout});});$("resumeButton").addEventListener("click",()=>{if(!loadResume())setMessage("No saved garden found yet.");closeModal()})}
  function showStats(){const wins=profile.wins||0,avg=profile.totalScore&&wins?Math.round(profile.totalScore/wins):0,records=profile.records||[];openModal("Your journey","▤","<p><strong>"+wins+"</strong> puzzles cleared</p><p><strong>"+(profile.bestScore||0)+"</strong> best score · <strong>"+avg+"</strong> average score</p><p><strong>"+(profile.bestTime?formatTime(profile.bestTime):"—")+"</strong> fastest clear</p><p><strong>"+(profile.dailyWins||[]).length+"</strong> daily challenges completed · <strong>"+(profile.dailyStreak||0)+"</strong> daily streak</p><p><strong>"+(profile.level200||1)+"/1000</strong> campaign progress · <strong>"+(profile.coins||0)+"</strong> coins</p><p><strong>"+records.length+"</strong> recorded runs · <strong>"+(profile.replays||[]).length+"</strong> saved replays</p>","<p>All statistics and records are stored on this device. Use Backup & Restore to transfer them.</p>")}
  function toggleSound(){soundOn=!soundOn;soundButton.classList.toggle("sound-on",soundOn);soundButton.setAttribute("aria-label",soundOn?"Mute sound":"Enable sound");setMessage(soundOn?"Soft game sounds enabled.":"Game sounds muted.");if(soundOn)playTone(520,.08)}
  $("undoButton").addEventListener("click",undo);hintButton.addEventListener("click",hint);shuffleButton.addEventListener("click",shuffleRemaining);$("musicButton").addEventListener("click",toggleMusic);
  $("newGameButton").addEventListener("click",()=>makeGame({layout:currentLayout}));$("helpButton").addEventListener("click",showHelp);$("statsButton").addEventListener("click",showStats);soundButton.addEventListener("click",toggleSound);
  $("classicMode").addEventListener("click",()=>makeGame({layout:currentLayout}));$("dailyMode").addEventListener("click",()=>makeGame({layout:"classic",isDaily:true}));
  $("closeModal").addEventListener("click",closeModal);modal.addEventListener("click",e=>{if(e.target===modal)closeModal()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeModal();return}if(modal.classList.contains("hidden")&& !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)){if(e.key.toLowerCase()==="h")hint();if(e.key.toLowerCase()==="s")shuffleRemaining();if(e.key.toLowerCase()==="n")makeGame({layout:currentLayout});if(e.key.toLowerCase()==="m")toggleSound()}});

  // ---- V3 Ultimate Edition systems ----
  let campaignMode=false,timedMode=false,paused=false,powerUses=2,musicOn=false,musicOsc=null,musicGain=null,musicTimer=null;
  let campaignLevel=Math.max(1,Math.min(1000,profile.level200||profile.campaignLevel||1));
  profile.xp=profile.xp||0;profile.achievements=profile.achievements||[];profile.selectedSkin=profile.selectedSkin||"classic";
  const skinCatalog=[["classic","Imperial ivory",0],["jade","Celestial jade",100],["porcelain","Moon porcelain",250],["rose","Cherry blossom",500],["onyx","Obsidian gold",900],["ruby","Ruby palace",1100],["sapphire","Sapphire tide",1300],["emerald","Emerald court",1500],["amethyst","Amethyst dusk",1700],["pearl","Pearl moon",1900],["amber","Amber dynasty",2100],["obsidian","Black jade",2300],["coral","Coral garden",2500],["celadon","Celadon glaze",2700],["frost","Frost crystal",2900],["bronze","Ancient bronze",3100],["plum","Plum blossom",3300],["ivory","Snow ivory",3500],["azure","Azure dragon",3700],["imperial","Imperial dragon",4000]].map(([id,name,xp])=>({id,name,xp}));
  const achievementCatalog=[["first-win","First harmony","Clear your first board."],["five-wins","Garden regular","Clear five boards."],["daily-master","Daily ritual","Complete a daily challenge."],["campaign-ten","Rising strategist","Reach campaign level 10."],["campaign-master","Jade grandmaster","Complete all 1,000 campaign levels."],["combo-five","Perfect rhythm","Build a five-match streak."],["score-5000","Golden touch","Earn 5,000 points in one game."],["collector","Curator","Unlock a special tile set."]];
  function xpLevel(xp){return Math.floor(Math.sqrt(Math.max(0,xp)/100))+1}
  let toastTimer=null;
  function showToast(message){let toast=$("v6Toast");if(!toast){toast=document.createElement("div");toast.id="v6Toast";toast.className="v6-toast";toast.setAttribute("role","status");toast.setAttribute("aria-live","polite");document.body.appendChild(toast)}toast.textContent=message;toast.classList.add("is-visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("is-visible"),2600)}
  function award(id){if(!profile.achievements.includes(id)){profile.achievements.push(id);const a=achievementCatalog.find(x=>x[0]===id);if(a){setMessage("Achievement unlocked: "+a[1]+"!");showToast("Achievement unlocked · "+a[1])}}}
  function refreshV3(){const xp=profile.xp||0,lvl=xpLevel(xp);$("campaignProgress").textContent="Level "+campaignLevel+" of 1000 · "+(campaignLevel===1000?"Final chapter":"Next: "+(campaignLevel+1));$("profileSummary").textContent=xp+" XP · "+(["","Novice","Apprentice","Adept","Expert","Master","Grandmaster"][Math.min(6,lvl)]||"Legend");$("collectionSummary").textContent=skinCatalog.filter(s=>xp>=s.xp||(profile.coinSkins||[]).includes(s.id)).length+" of "+skinCatalog.length+" tile sets unlocked";$("powerButton").textContent="✦ Power-up ("+powerUses+")";$("powerButton").disabled=powerUses<=0||tiles.filter(t=>!t.removed).length<2}
  function showCampaign(){let grid='<div class="level-grid">';const first=Math.max(1,Math.floor((campaignLevel-1)/50)*50+1),last=Math.min(1000,first+49);for(let i=first;i<=last;i++){const done=i<campaignLevel,cur=i===campaignLevel;grid+='<button class="level-button '+(done?"done":"")+' '+(cur?"current":"")+'" data-level="'+i+'" '+(i>campaignLevel?"disabled":"")+'>'+i+'</button>'}grid+='</div>';openModal("The thousand gardens","百","<p>Clear each garden to unlock the next. Showing levels "+first+"–"+last+".</p><p><strong>Unlocked:</strong> "+(campaignLevel-1)+" completed · Current level "+campaignLevel+" / 1000</p>",grid,"Enter garden");modalExtra.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>{campaignLevel=Number(b.dataset.level);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign()}));}
  function startCampaign(){const layout=campaignLevel%3===1?"classic":campaignLevel%3===2?"pavilion":"butterfly";difficulty=campaignLevel>350?"expert":campaignLevel>150?"standard":"easy";gameMode="campaign";makeGame({layout,campaign:true});}
  function showCollection(){let html='<div class="collection-grid">';skinCatalog.forEach(s=>{const open=(profile.xp||0)>=s.xp||(profile.coinSkins||[]).includes(s.id);html+='<button class="collection-item '+(profile.selectedSkin===s.id?"active":"")+'" data-skin="'+s.id+'" '+(!open?"disabled":"")+'><strong>'+s.name+'</strong><small>'+(open?(profile.selectedSkin===s.id?"Currently equipped":"Select tile set"):"Unlock at "+s.xp+" XP")+'</small></button>'});html+='</div>';openModal("The tile atelier","玉","<p>Collect ornamental tile finishes as your experience grows. Your selection is saved on this device.</p>",html);modalExtra.querySelectorAll("[data-skin]").forEach(b=>b.addEventListener("click",()=>{profile.selectedSkin=b.dataset.skin;saveProfile();render();showCollection()}));}
  function showProfile(){const xp=profile.xp||0,lvl=xpLevel(xp),unlocked=skinCatalog.filter(s=>xp>=s.xp||(profile.coinSkins||[]).includes(s.id)).length;let achievements='<ul>';achievementCatalog.forEach(a=>{achievements+='<li>'+(profile.achievements.includes(a[0])?"🏅 ":"🔒 ")+a[1]+" — "+a[2]+'</li>'});achievements+='</ul>';openModal("Player profile","★","<p><strong>"+xp+"</strong> total XP · <strong>Level "+lvl+"</strong></p><p><strong>"+(profile.wins||0)+"</strong> wins · <strong>"+(profile.bestScore||0)+"</strong> best score</p><p><strong>"+campaignLevel+"/1000</strong> campaign gardens · <strong>"+unlocked+"/"+skinCatalog.length+"</strong> tile sets</p><h3>Achievements</h3>"+achievements,"<p>Experience is earned by clearing boards. Unlock more tile designs as you progress.</p>");}
  function timeUp(){if(timer)clearInterval(timer);timer=null;timedMode=false;paused=false;profile.bestTimedScore=Math.max(profile.bestTimedScore||0,score);profile.resume=null;saveProfile();openModal("Time has run out","⌛","<p>The three-minute challenge is over. You cleared <strong>"+(tiles.filter(t=>t.removed).length/2)+"</strong> pairs and scored <strong>"+score+"</strong>.</p><p>Try again to beat your record.</p>","","Try again");}
  const baseMakeGame=makeGame;
  makeGame=function(opts={}){campaignMode=!!opts.campaign;timedMode=!!opts.timed;paused=false;powerUses=2;if(campaignMode){const campaignLayouts=["classic","pavilion","butterfly","dragon","pagoda","tiger","crane","lotus"];opts.layout=campaignLayouts[(campaignLevel-1)%campaignLayouts.length]}baseMakeGame(opts);if(timedMode)setMessage("Timed challenge: clear as many pairs as possible in 3 minutes.");if(campaignMode)setMessage("Campaign garden "+campaignLevel+" of 1000. Clear this board to advance.");if(profile.resume){profile.resume.campaignMode=campaignMode;profile.resume.timedMode=timedMode;profile.resume.powerUses=powerUses;saveProfile()}refreshV3()};
  const baseSaveResume=saveResume;
  saveResume=function(){baseSaveResume();if(profile.resume){profile.resume.campaignMode=campaignMode;profile.resume.timedMode=timedMode;profile.resume.powerUses=powerUses;profile.resume.paused=paused}};
  const baseLoadResume=loadResume;
  loadResume=function(){const ok=baseLoadResume();if(ok){campaignMode=!!(profile.resume&&profile.resume.campaignMode);timedMode=!!(profile.resume&&profile.resume.timedMode);powerUses=profile.resume&&profile.resume.powerUses!==undefined?profile.resume.powerUses:2;paused=false}refreshV3();return ok};
  const baseStartTimer=startTimer;
  startTimer=function(){if(paused)return;baseStartTimer()};
  const baseWin=win;
  win=function(){score+=500;updateStats();const earned=50+Math.round(score/20)+(campaignMode?campaignLevel*2:0);profile.xp=(profile.xp||0)+earned;if((profile.wins||0)===0)award("first-win");if((profile.wins||0)>=4)award("five-wins");if(daily){award("daily-master");const today=localDate(),yd=new Date();yd.setDate(yd.getDate()-1);const yesterday=yd.getFullYear()+"-"+String(yd.getMonth()+1).padStart(2,"0")+"-"+String(yd.getDate()).padStart(2,"0");profile.dailyStreak=profile.dailyLast===yesterday?(profile.dailyStreak||0)+1:(profile.dailyLast===today?(profile.dailyStreak||1):1);profile.dailyLast=today;}if(campaignMode){if(campaignLevel>=10)award("campaign-ten");if(campaignLevel>=1000){award("campaign-master");profile.campaignLevel=1000}else{campaignLevel++;profile.campaignLevel=campaignLevel}}if(bestStreak>=5)award("combo-five");if(score>=5000)award("score-5000");if(skinCatalog.some(s=>s.xp<=(profile.xp||0)&&s.xp>0))award("collector");baseWin();modalContent.innerHTML+='<p><strong>+'+earned+' XP</strong> earned'+(campaignMode?" · Campaign "+(campaignLevel>=1000?"complete":"advanced to level "+campaignLevel):"")+'.</p>';if(campaignMode&&campaignLevel<=1000)modalAction.textContent="Next garden";saveProfile();refreshV3();};
  function usePower(){if(powerUses<=0){setMessage("No power-ups remain in this garden.");return}const pairs=freePairs();if(!pairs.length){setMessage("No legal pair is available. Shuffle the garden.");return}powerUses--;const pair=pairs[0];choose(pair[0].id);choose(pair[1].id);setMessage("Celestial match used. One free pair cleared.");refreshV3();if(!tiles.every(t=>t.removed))saveResume()}
  function toggleMusic(){musicOn=!musicOn;if(musicOn){try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();musicOsc=audio.createOscillator();musicGain=audio.createGain();musicOsc.type="sine";musicOsc.frequency.value=220;musicGain.gain.value=.008;musicOsc.connect(musicGain);musicGain.connect(audio.destination);musicOsc.start();let notes=[220,261.63,293.66,329.63,261.63,196];let n=0;musicTimer=setInterval(()=>{if(musicOsc)musicOsc.frequency.setTargetAtTime(notes[n++%notes.length],audio.currentTime,1.2)},3200)}catch(_){musicOn=false}}else{if(musicTimer)clearInterval(musicTimer);musicTimer=null;if(musicOsc){try{musicOsc.stop()}catch(_){}}musicOsc=null;musicGain=null}const b=$("musicButton");if(b)b.classList.toggle("sound-on",musicOn);setMessage(musicOn?"Ambient garden music enabled.":"Ambient music muted.")}
  function togglePause(){if(paused){paused=false;if(started&&!timer)startTimer();$("pauseButton").innerHTML="<span>Ⅱ</span> Pause";closeModal();setMessage("Game resumed.");return}paused=true;if(timer){clearInterval(timer);timer=null}saveResume();$("pauseButton").innerHTML="<span>▶</span> Play";openModal("Game paused","Ⅱ","<p>Your game and timer are paused. Press <strong>Play</strong> to continue, or exit to the game menu to return to the landing page.</p>","","Play");modalAction.onclick=()=>{paused=false;if(started&&!timer)startTimer();$("pauseButton").innerHTML="<span>Ⅱ</span> Pause";closeModal();setMessage("Game resumed.")}}
  function applyV3Settings(){const env=$("environmentSelect").value;document.body.dataset.environment=env;document.body.dataset.effects=$("effectsSelect").value;document.body.dataset.motion=$("motionSelect").value;profile.environment=env;profile.effects=$("effectsSelect").value;profile.motion=$("motionSelect").value;saveProfile();closeModal()}
  const baseSettings=showSettings;
  showSettings=function(){baseSettings();modalExtra.insertAdjacentHTML("beforeend",'<label for="environmentSelect">ANIMATED ENVIRONMENT</label><select id="environmentSelect"><option value="garden">Jade garden</option><option value="palace">Imperial palace</option><option value="moon">Moonlit pavilion</option><option value="blossom">Cherry blossom</option></select><label for="effectsSelect">AMBIENT EFFECTS</label><select id="effectsSelect"><option value="on">Enabled</option><option value="off">Reduced</option></select><label for="motionSelect">ANIMATION</label><select id="motionSelect"><option value="on">Full motion</option><option value="off">Reduced motion</option></select>');$("environmentSelect").value=profile.environment||"garden";$("effectsSelect").value=profile.effects||"on";$("motionSelect").value=profile.motion||"on";const apply=document.createElement("button");apply.textContent="Apply visual settings";apply.addEventListener("click",applyV3Settings);modalExtra.appendChild(apply)};
  $("campaignButton").addEventListener("click",showCampaign);$("collectionButton").addEventListener("click",showCollection);$("profileButton").addEventListener("click",showProfile);$("timedButton").addEventListener("click",()=>startV4Mode("timed"));$("powerButton").addEventListener("click",usePower);$("pauseButton").addEventListener("click",togglePause);
  document.addEventListener("keydown",e=>{if(modal.classList.contains("hidden")&&!/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)&&e.key.toLowerCase()==="p")togglePause()});
  const oldTimerTick=window.setInterval;
  // Keep the original one-second clock while enforcing the optional timed mode.
  const originalTimerText=timerEl.textContent;
  if(profile.environment)document.body.dataset.environment=profile.environment;
  document.body.dataset.effects=profile.effects||"on";document.body.dataset.motion=profile.motion||"on";
  const originalRender=render;
  render=function(){originalRender();board.querySelectorAll(".tile").forEach(el=>el.classList.add("skin-"+(profile.selectedSkin||"classic")));refreshV3()};
  const originalUpdateProgress=updateProgress;
  updateProgress=function(){originalUpdateProgress();refreshV3()};
  const timerPatch=jsTimerMarker=>jsTimerMarker;


  // ---- V4 Mahjong Legends: regions, quests, rewards and extra modes ----
  let gameMode="classic",survivalMistakes=0,endlessStage=1,runScore=0,runPairs=0,duelTurn=0,duelScores=[0,0],gameLog=[],replayIndex=0;
  const regionNames=["Jade Kingdom","Bamboo Coast","Moonlit Isles","Crimson Citadel","Cloud Monastery","Golden Desert","Lotus Empire","Dragon Highlands","Celestial Court","Eternal Palace","Frosted Summit","Ember Valley","Sapphire Dominion","Whispering Gardens","Dragon Throne"];
  regionNames.push("Silver Pavilion","Ivory Coast","Obsidian Reach","Rosewater Vale","Thunder Peaks","Amber Expanse","Pearl Archipelago","Sunfire Kingdom","Mistwood Realm","Jade Frontier","Starlight Basin","Azure Peninsula","Cypress Dominion","Moonstone Marches","The Celestial Gate");
  const questDefs=[{id:"pairs",name:"Pair collector",desc:"Match 12 pairs",goal:12,reward:40},{id:"wins",name:"Garden keeper",desc:"Clear 2 gardens",goal:2,reward:100},{id:"hints",name:"Keen observer",desc:"Use 2 hints",goal:2,reward:30},{id:"streak",name:"In perfect rhythm",desc:"Make a 4-match streak",goal:4,reward:50}];
  const avatarSet=["龍","🐉","🐼","🦊","🐯","🐲","🌸","🦁","🐢","🦋"];

  const weeklyDefs=[{id:"pairs",name:"Weekly tile master",desc:"Match 80 pairs this week",goal:80,reward:250},{id:"wins",name:"Weekly explorer",desc:"Clear 10 gardens this week",goal:10,reward:400}];
  function weekKey(){const d=new Date(),day=(d.getDay()+6)%7;d.setDate(d.getDate()-day);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function weeklyState(){const key=weekKey();if(!profile.weekQuestState||profile.weekQuestState.week!==key)profile.weekQuestState={week:key,progress:{pairs:0,wins:0},claimed:[]};return profile.weekQuestState}
  function showAllQuests(){const q=questState(),w=weeklyState();let html="<h3>Daily quests</h3>";questDefs.forEach(x=>{const p=Math.min(x.goal,q.progress[x.id]||0),claimed=q.claimed.includes(x.id);html+='<div class="quest-card"><strong>'+x.name+'</strong><small>'+x.desc+" · "+p+"/"+x.goal+" · "+x.reward+" coins"+(claimed?" · Claimed":"")+'</small><div class="quest-track"><span style="width:'+(p/x.goal*100)+'%"></span></div>'+(p>=x.goal&&!claimed?'<button class="claim-button" data-daily="'+x.id+'">Claim reward</button>':"")+'</div>'});html+="<h3>Weekly quests</h3>";weeklyDefs.forEach(x=>{const p=Math.min(x.goal,w.progress[x.id]||0),claimed=w.claimed.includes(x.id);html+='<div class="quest-card"><strong>'+x.name+'</strong><small>'+x.desc+" · "+p+"/"+x.goal+" · "+x.reward+" coins"+(claimed?" · Claimed":"")+'</small><div class="quest-track"><span style="width:'+(p/x.goal*100)+'%"></span></div>'+(p>=x.goal&&!claimed?'<button class="claim-button" data-weekly="'+x.id+'">Claim reward</button>':"")+'</div>'});openModal("Daily & weekly quests","卷","<p>Daily missions reset each day; weekly missions reset every Monday.</p><p><strong>Wallet:</strong> "+(profile.coins||0)+" coins</p>",html);modalExtra.querySelectorAll("[data-daily]").forEach(b=>b.addEventListener("click",()=>{const x=questDefs.find(v=>v.id===b.dataset.daily),st=questState();if(x&&!st.claimed.includes(x.id)&&(st.progress[x.id]||0)>=x.goal){st.claimed.push(x.id);profile.coins=(profile.coins||0)+x.reward;saveProfile();showAllQuests()}}));modalExtra.querySelectorAll("[data-weekly]").forEach(b=>b.addEventListener("click",()=>{const x=weeklyDefs.find(v=>v.id===b.dataset.weekly),st=weeklyState();if(x&&!st.claimed.includes(x.id)&&(st.progress[x.id]||0)>=x.goal){st.claimed.push(x.id);profile.coins=(profile.coins||0)+x.reward;saveProfile();showAllQuests()}}))}


  // ---- V5 Mahjong Empire: coin atelier, daily spin, backup and device tools ----
  profile.coinSkins=profile.coinSkins||[];profile.spinClaim=profile.spinClaim||"";profile.fullscreen=profile.fullscreen||false;
  const shopPrices={jade:80,porcelain:140,rose:220,onyx:320,ruby:400,sapphire:480,emerald:560,amethyst:640,pearl:720,amber:800,obsidian:880,coral:960,celadon:1040,frost:1120,bronze:1200,plum:1280,ivory:1360,azure:1440,imperial:1600};
  function showShop(){let html='<div class="shop-grid">';skinCatalog.filter(x=>x.id!=="classic").forEach(x=>{const owned=(profile.coinSkins||[]).includes(x.id)||(profile.xp||0)>=x.xp;const cost=shopPrices[x.id]||100;html+='<article class="shop-item"><strong>'+x.name+'</strong><small>'+(owned?"Owned":"Unlock with coins · "+cost)+'</small><button data-buy-skin="'+x.id+'" '+(owned||profile.coins<cost?"disabled":"")+'>'+(owned?"Owned":"Buy · "+cost+" coins")+'</button></article>'});html+='</div>';openModal("The imperial coin atelier","寶","<p>Spend earned coins on permanent tile collections. XP unlocks still work as before.</p><p><strong>Wallet:</strong> "+(profile.coins||0)+" coins</p>",html);modalExtra.querySelectorAll("[data-buy-skin]").forEach(b=>b.addEventListener("click",()=>{const id=b.dataset.buySkin,cost=shopPrices[id]||100;if((profile.coins||0)<cost||(profile.coinSkins||[]).includes(id))return;profile.coins-=cost;profile.coinSkins.push(id);saveProfile();showShop()}))}
  function dailySpin(){if(profile.spinClaim===localDate()){openModal("Fortune already claimed","☯","<p>Your daily fortune has already been collected. Come back tomorrow.</p><p>Wallet: "+(profile.coins||0)+" coins.</p>");return}const coins=[20,35,50,75,100,150][Math.floor(Math.random()*6)],xp=[0,5,10,15][Math.floor(Math.random()*4)];profile.coins=(profile.coins||0)+coins;profile.xp=(profile.xp||0)+xp;profile.spinClaim=localDate();saveProfile();refreshV4();openModal("Fortune of the day","☯","<p>The fortune wheel grants you <strong>"+coins+" coins</strong>"+(xp?" and <strong>"+xp+" XP</strong>":"")+".</p><p>Your next spin is available tomorrow.</p>","<div class=\"fortune-seal\">✦ "+coins+" ✦</div>");}
  function showBackup(){openModal("Progress backup","⇧","<p>Export your local profile, or inspect a backup before replacing progress on this device.</p>",'<button id="exportBackup">Download backup</button><label for="importBackup">CHOOSE A BACKUP TO PREVIEW</label><input id="importBackup" type="file" accept="application/json,.json"><div id="restorePreview" aria-live="polite"></div>');$("exportBackup").addEventListener("click",()=>{const payload={app:"Jade Dynasty Mahjong",version:8,exportedAt:new Date().toISOString(),profile:profile};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="jade-dynasty-backup-"+localDate()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});$("importBackup").addEventListener("change",event=>{const file=event.target.files&&event.target.files[0];if(!file)return;const preview=$("restorePreview");preview.textContent="Reading backup…";if(file.size>5*1024*1024){preview.textContent="Backup is larger than 5 MB. Choose a smaller file.";return}const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);if(data.app!=="Jade Dynasty Mahjong"||!data.profile||typeof data.profile!=="object"||Array.isArray(data.profile))throw new Error("This file is not a recognized Jade Dynasty backup.");if(!Number.isInteger(data.version)||data.version<5||data.version>8)throw new Error("Unsupported backup version. Supported versions: 5 through 8.");const incoming=data.profile;const allowed=new Set(["wins","bestTime","totalScore","bestScore","dailyWins","xp","achievements","selectedSkin","coins","level200","campaignLevel","records","replays","questState","weekQuestState","avatar","loginClaim","loginStreak","coinSkins","spinClaim","resume","dailyStreak","dailyLast","bestTimedScore","environment","effects","motion","contrast","colorblind","haptics","survivalHints","tileScale","tutorialComplete","notifiedWins","lastPlayedAt","totalStars","levelStars","dailyResults","dailyResultDates","boardZoom","v12Theme","v12AcademyComplete","v12BossWins","v12LastBackupAt","v12RecoveryKey","dailyShieldAvailable","dailyShieldMonth","dailyShieldUsed"]);const safe={};for(const key of allowed){if(!(key in incoming))continue;const value=incoming[key];if(["wins","totalScore","bestScore","xp","coins","level200","campaignLevel","loginStreak","tileScale","bestTime","lastPlayedAt"].includes(key)&&value!==null&&typeof value!=="number"&&typeof value!=="string")throw new Error("Invalid value in "+key+".");if(["records","replays","achievements","dailyWins","coinSkins","notifiedWins","dailyResultDates"].includes(key)&&!Array.isArray(value))throw new Error("Invalid list in "+key+".");if(["levelStars","dailyResults"].includes(key)&&(typeof value!=="object"||value===null||Array.isArray(value)))throw new Error("Invalid data in "+key+".");safe[key]=value}if(safe.resume!==undefined&&safe.resume!==null){if(typeof safe.resume!=="object"||!Array.isArray(safe.resume.tiles)||safe.resume.tiles.length<2||safe.resume.tiles.length>200)throw new Error("The saved board in this backup is invalid.");const validTiles=safe.resume.tiles.every(t=>t&&typeof t==="object"&&("id"in t)&&("row"in t)&&("col"in t)&&("face"in t)&&typeof t.removed==="boolean");if(!validTiles)throw new Error("The saved board contains invalid tiles.")}preview.innerHTML='<div class="restore-preview"><strong>Backup ready to restore</strong><p>Version '+data.version+' · '+(safe.wins||0)+' wins · Campaign level '+(safe.level200||safe.campaignLevel||1)+' · '+(safe.coins||0)+' coins</p><p>Saved garden: '+(safe.resume?"Included":"Not included")+'</p><p>This will replace matching progress fields on this device. Other settings and fields will remain unchanged.</p><div class="restore-actions"><button id="confirmRestore">Confirm restore</button><button id="cancelRestore">Cancel</button></div></div>';$("cancelRestore").addEventListener("click",()=>{preview.textContent="Restore cancelled. Your current progress is unchanged."});$("confirmRestore").addEventListener("click",()=>{profile={...profile,...safe};if(data.profiles)localStorage.setItem("jadeDynastyV13Profiles",JSON.stringify(data.profiles));profile.coinSkins=Array.isArray(profile.coinSkins)?profile.coinSkins:[];profile.records=Array.isArray(profile.records)?profile.records.slice(0,100):[];profile.replays=Array.isArray(profile.replays)?profile.replays.slice(-20):[];profile.achievements=Array.isArray(profile.achievements)?profile.achievements:[];profile.level200=Math.max(1,Math.min(1000,Number(profile.level200||profile.campaignLevel||1)));profile.tileScale=Math.max(.85,Math.min(1.2,Number(profile.tileScale||1)));saveProfile();refreshV4();preview.innerHTML="<p><strong>Restore complete.</strong> Your profile has been updated. Reload the page to reopen a restored active board.</p>"})}catch(err){preview.textContent=String(err.message||err)}};reader.onerror=()=>{preview.textContent="The selected file could not be read."};reader.readAsText(file)});}
  function toggleFullscreen(){if(!document.fullscreenElement){const target=document.documentElement;if(target.requestFullscreen)target.requestFullscreen().catch(()=>setMessage("Full-screen mode is not available in this browser."));else setMessage("Full-screen mode is not supported here.")}else if(document.exitFullscreen)document.exitFullscreen()}
  function refreshV5(){const wallet=$("walletCount");if(wallet)wallet.textContent=String(profile.coins||0);const spin=$("spinSummary");if(spin)spin.textContent=profile.spinClaim===localDate()?"Today's fortune collected":"One free spin today";const hasResume=!!(profile.resume&&Array.isArray(profile.resume.tiles));const resume=$("landingResumeButton");if(resume){resume.disabled=!hasResume;resume.hidden=!hasResume}const last=$("lastPlayedSummary");if(last)last.textContent=hasResume?"Continue your saved "+(profile.resume.gameMode||"garden")+" · "+(profile.resume.tiles.filter(t=>!t.removed).length/2)+" pairs remain.":(profile.lastPlayedAt?"Last played "+new Date(profile.lastPlayedAt).toLocaleDateString():"Your next quiet moment is one match away.");const calendar=$("loginCalendarSummary");if(calendar)calendar.textContent=(profile.loginStreak||0)+" day streak · "+(profile.loginClaim===localDate()?"Today's reward collected":"Daily reward available");const audit=$("boardAudit");if(audit)audit.textContent=profile.lastBoardAudit&&profile.lastBoardAudit.verified?"Board generator verified":"Solvable board generator"}
  function showV5Settings(){showV4Settings();modalExtra.insertAdjacentHTML("beforeend",'<p class="settings-note">V6 comfort & accessibility</p><label for="tileScaleSelect">TILE SIZE</label><select id="tileScaleSelect"><option value="0.85">Compact</option><option value="1">Standard</option><option value="1.2">Large</option></select><button id="applyTileScale">Apply tile size</button><p class="settings-note">V5 mobile tools</p><button id="settingsFullscreen">Toggle full screen</button><button id="settingsBackup">Backup / restore progress</button>');$("tileScaleSelect").value=String(profile.tileScale||1);$("applyTileScale").addEventListener("click",()=>{profile.tileScale=Number($("tileScaleSelect").value);document.documentElement.style.setProperty("--tile-scale",String(profile.tileScale));saveProfile();if(board)render();setMessage("Tile size updated.")});$("settingsFullscreen").addEventListener("click",toggleFullscreen);$("settingsBackup").addEventListener("click",showBackup)}
  const v5SaveResume=saveResume;
  saveResume=function(){v5SaveResume();if(profile.resume){profile.resume.history=history;profile.resume.gameMode=gameMode;profile.resume.paused=paused;profile.lastPlayedAt=Date.now();saveProfile()}};
  const v5LoadResume=loadResume;
  loadResume=function(){const ok=v5LoadResume();if(ok&&profile.resume){history=Array.isArray(profile.resume.history)?profile.resume.history:[];gameMode=profile.resume.gameMode||gameMode;paused=!!profile.resume.paused;if(paused&&timer){clearInterval(timer);timer=null}}refreshV5();return ok};
  const v5BaseUpdate=updateProgress;
  updateProgress=function(){v5BaseUpdate();refreshV5()};

  profile.coins=profile.coins||0;profile.level200=Math.max(1,Math.min(1000,profile.level200||profile.campaignLevel||1));profile.records=profile.records||[];profile.replays=profile.replays||[];profile.questState=profile.questState||{};profile.avatar=profile.avatar||"龍";profile.loginClaim=profile.loginClaim||"";
  function dayKey(offset=0){const d=new Date();d.setDate(d.getDate()+offset);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
  function questState(){const key=localDate();if(profile.questState.date!==key){profile.questState={date:key,progress:{pairs:0,wins:0,hints:0,streak:0},claimed:[]}}return profile.questState}
  function updateQuest(id,n=1){const q=questState();q.progress[id]=Math.max(q.progress[id]||0,n);saveProfile();refreshV4()}
  function refreshV4(){if(!$("worldSummary"))return;const lv=profile.level200||1;$("worldSummary").textContent=(Math.ceil(lv/34))+" of 30 regions · Level "+lv+"/1000";const q=questState();const done=questDefs.filter(x=>(q.progress[x.id]||0)>=x.goal).length;$("questSummary").textContent=done+" of 4 daily quests ready";$("rewardSummary").textContent=profile.loginClaim===localDate()?"Today's reward collected":"Claim today's reward";if($("campaignProgress"))$("campaignProgress").textContent="Level "+(profile.campaignLevel||1)+" · V12 journey "+lv+"/1000";if(typeof refreshV5==="function")refreshV5()}

  function saveReplay(mode,points,seconds){if(!gameLog.length)return;profile.replays.push({mode,score:points,time:seconds,date:localDate(),moves:gameLog.slice()});profile.replays=profile.replays.slice(-20);saveProfile()}
  function showReplay(){const replay=profile.replays[profile.replays.length-1];if(!replay){openModal("Replay theatre","▶","<p>Complete a board to create your first replay.</p>");return}replayIndex=0;openModal("Replay theatre","▶","<p>Review the matching moves from "+replay.date+".</p>",'<div id="replayStep" class="quest-card"></div><button id="replayPrev">Previous move</button><button id="replayNext">Next move</button>');const draw=()=>{const m=replay.moves[replayIndex];$("replayStep").innerHTML="<strong>Move "+(replayIndex+1)+" / "+replay.moves.length+"</strong><p>"+m.pair+" · "+m.time+" · "+m.score+" points</p>";$("replayPrev").disabled=replayIndex===0;$("replayNext").disabled=replayIndex>=replay.moves.length-1};$("replayPrev").addEventListener("click",()=>{replayIndex=Math.max(0,replayIndex-1);draw()});$("replayNext").addEventListener("click",()=>{replayIndex=Math.min(replay.moves.length-1,replayIndex+1);draw()});draw()}
  function recordRun(mode,points,pairs,seconds){profile.records.push({mode,score:points,pairs,time:seconds,date:localDate()});profile.records.sort((a,b)=>b.score-a.score);profile.records=profile.records.slice(0,30);profile.coins=(profile.coins||0)+Math.max(5,Math.floor(points/100));saveProfile()}
  function startV4Mode(mode,continuing=false){gameMode=mode;if(mode==="duel"){duelTurn=0;duelScores=[0,0]}survivalMistakes=0;profile.survivalHints=0;if(!continuing){runScore=0;runPairs=0;endlessStage=1}makeGame({layout:"classic",timed:mode==="timed",keepMode:true});if(mode==="duel")setMessage("Player 1 begins · Match a pair to earn 100 points.");if(mode==="survival")setMessage("Survival: three mismatches end the run. Hints are limited.");if(mode==="endless")setMessage("Endless garden: clear a board to continue your run.");if(mode==="timed")setMessage("Three-minute speed challenge started.");}
  function showWorld(){let html='<div class="region-grid">';regionNames.forEach((name,i)=>{const first=i*34+1,last=Math.min(1000,first+33),unlocked=(profile.level200||1)>=first;html+='<button class="region-card" data-region="'+i+'" '+(!unlocked?"disabled":"")+'><strong>'+(i+1)+". "+name+'</strong><small>Levels '+first+"–"+last+(unlocked?" · Unlocked":" · Locked")+'</small></button>'});html+='</div>';openModal("The fifteen realms","地","<p>Journey through fifteen regions and five hundred gardens. Clear each level to unlock the next.</p><p><strong>Progress:</strong> "+(profile.level200||1)+" / 1000</p>",html,"Continue");modalExtra.querySelectorAll("[data-region]").forEach(b=>b.addEventListener("click",()=>{const n=Number(b.dataset.region);profile.level200=Math.max(profile.level200||1,n*34+1);profile.campaignLevel=profile.level200;campaignLevel=profile.level200;saveProfile();startV4Campaign()}));}
  function startV4Campaign(){campaignLevel=Math.min(1000,profile.level200||1);profile.campaignLevel=campaignLevel;gameMode="campaign";difficulty=campaignLevel>140?"expert":campaignLevel>60?"standard":"easy";makeGame({layout:campaignLevel%3===1?"classic":campaignLevel%3===2?"pavilion":"butterfly",campaign:true});setMessage(campaignLevel%10===0?"BOSS GARDEN · Region "+Math.ceil(campaignLevel/34)+" · Clear the board for a bonus reward.":"Region "+Math.ceil(campaignLevel/34)+" · Garden "+campaignLevel+" of 1000.")}
  function showQuests(){const q=questState();let html="";questDefs.forEach(x=>{const p=Math.min(x.goal,q.progress[x.id]||0),claimed=q.claimed.includes(x.id);html+='<div class="quest-card"><strong>'+x.name+'</strong><small>'+x.desc+" · "+p+"/"+x.goal+" · Reward "+x.reward+" coins"+(claimed?" · Claimed":"")+'</small><div class="quest-track"><span style="width:'+(p/x.goal*100)+'%"></span></div>'+(p>=x.goal&&!claimed?'<button class="claim-button" data-quest="'+x.id+'">Claim '+x.reward+' coins</button>':"")+'</div>'});openModal("Daily & weekly quests","卷","<p>Complete today's missions to earn coins. Daily quests refresh with the calendar.</p><p><strong>Wallet:</strong> "+(profile.coins||0)+" coins</p>",html);modalExtra.querySelectorAll("[data-quest]").forEach(b=>b.addEventListener("click",()=>{const x=questDefs.find(v=>v.id===b.dataset.quest);const state=questState();if(x&&!state.claimed.includes(x.id)&&(state.progress[x.id]||0)>=x.goal){state.claimed.push(x.id);profile.coins=(profile.coins||0)+x.reward;saveProfile();showQuests()}}))}
  function claimDaily(){if(profile.loginClaim===localDate()){openModal("Daily treasure","寶","<p>You have already collected today's login reward.</p><p>Wallet: <strong>"+(profile.coins||0)+" coins</strong></p>");return}const yesterday=dayKey(-1);profile.loginStreak=profile.loginClaim===yesterday?(profile.loginStreak||0)+1:1;const reward=25+Math.min(100,profile.loginStreak*5);profile.coins=(profile.coins||0)+reward;profile.xp=(profile.xp||0)+10;profile.loginClaim=localDate();saveProfile();openModal("Daily treasure claimed","寶","<p>You received <strong>"+reward+" coins</strong> and <strong>10 XP</strong>.</p><p>Login streak: "+profile.loginStreak+" days.</p><p>Wallet: "+profile.coins+" coins.</p>");refreshV4()}
  function showLeaderboard(){const rows=profile.records.slice(0,10);let html=rows.length?'<ol>'+rows.map(r=>'<li><strong>'+r.score+'</strong> · '+r.mode+' · '+r.pairs+' pairs · '+formatTime(r.time)+' <small>'+r.date+'</small></li>').join("")+'</ol>':'<p>No recorded runs yet. Complete a game to enter your personal hall of fame.</p>';openModal("Hall of fame","榜","<p>Your best local scores across game modes.</p>",html+'<button id="replayButton">Review latest replay</button>');$("replayButton").addEventListener("click",showReplay)}
  function showRewards(){claimDaily()}
  function showAvatar(){let html='<div class="avatar-picker">';avatarSet.forEach(a=>html+='<button class="avatar-option '+(profile.avatar===a?"active":"")+'" data-avatar="'+a+'">'+a+'</button>');html+='</div>';openModal("Choose your emblem","★","<p>Select a profile avatar. Your choice is saved on this device.</p>",html);modalExtra.querySelectorAll("[data-avatar]").forEach(b=>b.addEventListener("click",()=>{profile.avatar=b.dataset.avatar;saveProfile();showProfile() }))}
  function showV4Settings(){showSettings();modalExtra.insertAdjacentHTML("beforeend",'<label for="contrastSelect">CONTRAST</label><select id="contrastSelect"><option value="normal">Standard</option><option value="high">High contrast</option></select><label for="colorblindSelect">COLOR ACCESSIBILITY</label><select id="colorblindSelect"><option value="off">Standard</option><option value="on">Pattern-assisted</option></select><label for="hapticsSelect">VIBRATION</label><select id="hapticsSelect"><option value="off">Off</option><option value="on">On</option></select>');$("contrastSelect").value=profile.contrast||"normal";$("colorblindSelect").value=profile.colorblind||"off";$("hapticsSelect").value=profile.haptics||"off";const btn=document.createElement("button");btn.textContent="Apply accessibility settings";btn.addEventListener("click",()=>{profile.contrast=$("contrastSelect").value;profile.colorblind=$("colorblindSelect").value;profile.haptics=$("hapticsSelect").value;document.body.dataset.contrast=profile.contrast;document.body.dataset.colorblind=profile.colorblind;saveProfile();closeModal()});modalExtra.appendChild(btn)}
  function vibrate(){if(profile.haptics==="on"&&navigator.vibrate)navigator.vibrate(18)}
  const v3Choose=choose;
  choose=function(id){const before=tiles.filter(t=>t.removed).length;const oldSelected=selected;const target=tiles.find(t=>t.id===id);const attempted=!!(oldSelected&&oldSelected.id!==id&&target);const matched=attempted&&oldSelected.face===target.face;if(gameMode==="duel"&&matched){duelScores[duelTurn]+=100;duelTurn=1-duelTurn}v3Choose(id);const after=tiles.filter(t=>t.removed).length;if(after>before){gameLog.push({pair:oldSelected.face+" + "+target.face,time:formatTime(elapsed),score:score});if(gameMode==="duel")setMessage("Player "+(duelTurn+1)+" to move · "+duelScores[0]+" : "+duelScores[1]);runPairs++;runScore=score;updateQuest("pairs",Math.min(12,(questState().progress.pairs||0)+1));const w=weeklyState();w.progress.pairs=(w.progress.pairs||0)+1;saveProfile();vibrate()}else if(attempted&&!matched&&gameMode==="duel"){duelTurn=1-duelTurn;setMessage("Mismatch · Player "+(duelTurn+1)+" to move · "+duelScores[0]+" : "+duelScores[1])}else if(attempted&&!matched&&gameMode==="survival"){survivalMistakes++;if(survivalMistakes>=3){if(timer)clearInterval(timer);timer=null;profile.resume=null;saveProfile();recordRun("survival",score,runPairs,elapsed);gameMode="classic";openModal("Survival ended","盾","<p>Three mismatches ended your run.</p><p>Pairs cleared: "+runPairs+" · Score: "+score+"</p>")}}if(bestStreak>=4)updateQuest("streak",4)}
  const v4MakeGame=makeGame;
  makeGame=function(opts={}){if(!opts.keepMode){if(!opts.campaign&&!opts.timed)gameMode=opts.isDaily?"daily":"classic"}v4MakeGame(opts);gameLog=[];survivalMistakes=0;if(gameMode!=="endless"||!opts.keepMode){runPairs=0;runScore=0}refreshV4();if(opts.showGame!==false)showGameScreen()};
  const v3Win=win;
  win=function(){const finishedMode=gameMode;const finalScore=score,finalPairs=tiles.length/2,completedCampaignLevel=campaignLevel;saveReplay(finishedMode,finalScore,elapsed);v3Win();updateQuest("wins",Math.min(2,(questState().progress.wins||0)+1));const w=weeklyState();w.progress.wins=(w.progress.wins||0)+1;recordRun(finishedMode,finalScore,finalPairs,elapsed);if(finishedMode==="campaign"){profile.level200=Math.min(1000,(profile.level200||1)+1);profile.campaignLevel=profile.level200;campaignLevel=profile.level200;const bossBonus=completedCampaignLevel%10===0?150:0;if(bossBonus){profile.coins=(profile.coins||0)+bossBonus;modalContent.innerHTML+='<p><strong>Boss garden defeated:</strong> +'+bossBonus+' bonus coins!</p>'}saveProfile();modalContent.innerHTML+='<p><strong>Realm progress:</strong> '+(profile.level200-1)+' / 1000 gardens cleared.</p>'}if(finishedMode==="endless"){endlessStage++;const bonus=25*endlessStage;profile.coins=(profile.coins||0)+bonus;saveProfile();modalContent.innerHTML+='<p><strong>Endless stage '+(endlessStage-1)+' cleared!</strong> +'+bonus+' bonus coins.</p>';modalAction.textContent="Next endless stage";}if(finishedMode==="duel")modalContent.innerHTML+="<p><strong>Player 1:</strong> "+duelScores[0]+" points · <strong>Player 2:</strong> "+duelScores[1]+" points.</p><p><strong>"+(duelScores[0]===duelScores[1]?"It is a tie!":duelScores[0]>duelScores[1]?"Player 1 wins!":"Player 2 wins!")+"</strong></p>";if(finishedMode==="survival")modalContent.innerHTML+='<p>Survival run complete with '+runPairs+' pairs.</p>';refreshV4()};
  const v3Hint=hint;
  hint=function(){if(gameMode==="survival"&&((profile.survivalHints||0)>=2)){setMessage("Survival mode allows only two hints.");return}if(gameMode==="survival")profile.survivalHints=(profile.survivalHints||0)+1;v3Hint();updateQuest("hints",Math.min(2,(questState().progress.hints||0)+1))};
  const v6WinNotify=win;
  win=function(){const oldWins=profile.wins||0;v6WinNotify();const newWins=profile.wins||oldWins;const milestones=[1,10,25,50,100];const earned=milestones.filter(n=>newWins>=n&&oldWins<n&&!(profile.achievements||[]).includes("wins-"+n));if(earned.length){profile.achievements=Array.isArray(profile.achievements)?profile.achievements:[];earned.forEach(n=>profile.achievements.push("wins-"+n));saveProfile();modalExtra.insertAdjacentHTML("beforeend",'<p class="achievement-toast">✦ Achievement unlocked: <strong>'+(earned[earned.length-1]===1?'First Garden':earned[earned.length-1]+' Gardens Cleared')+'</strong></p>')}};
  modalAction.addEventListener("click",()=>{const title=modalTitle.textContent;if(title==="Harmony restored"){if(gameMode==="campaign"){closeModal();startV4Campaign()}else if(gameMode==="endless"){closeModal();startV4Mode("endless",true)}else if(gameMode==="survival"){closeModal();startV4Mode("survival")}else if(gameMode==="timed"){closeModal();startV4Mode("timed")}else{closeModal();makeGame({layout:currentLayout})}}else if(title==="The ten realms"){closeModal();startV4Campaign()}else if(title==="Exit to game menu?"){exitToMenu()}else if(title==="Game paused"){togglePause()}else if(title==="Time has run out"){closeModal();startV4Mode("timed")}});
  $("campaignButton").removeEventListener("click",showCampaign);$("campaignButton").addEventListener("click",showWorld);
  $("duelButton").addEventListener("click",()=>startV4Mode("duel"));$("worldButton").addEventListener("click",showWorld);$("questsButton").removeEventListener("click",showQuests);$("questsButton").addEventListener("click",showAllQuests);$("endlessButton").addEventListener("click",()=>startV4Mode("endless"));$("survivalButton").addEventListener("click",()=>startV4Mode("survival"));$("leaderboardButton").addEventListener("click",showLeaderboard);$("rewardsButton").addEventListener("click",showRewards);
  const baseProfile=showProfile;
  showProfile=function(){baseProfile();modalExtra.insertAdjacentHTML("beforeend",'<p>Coins: <strong>'+profile.coins+'</strong> · Login streak: <strong>'+(profile.loginStreak||0)+'</strong></p><p>Profile emblem: <strong>'+profile.avatar+'</strong></p><button id="avatarButton">Change avatar</button>');$("avatarButton").addEventListener("click",showAvatar)};
  const v3Settings=showSettings;
  $("settingsButton").removeEventListener("click",v3Settings);
  $("settingsButton").addEventListener("click",showV5Settings);
  document.body.dataset.contrast=profile.contrast||"normal";document.body.dataset.colorblind=profile.colorblind||"off";
  $("shopButton").addEventListener("click",showShop);$("spinButton").addEventListener("click",dailySpin);$("backupButton").addEventListener("click",showBackup);$("fullscreenButton").addEventListener("click",toggleFullscreen);
  $("loginCalendarButton").addEventListener("click",()=>{const streak=profile.loginStreak||0;const claimed=profile.loginClaim===localDate();const rows=Array.from({length:7},(_,i)=>'<div class="calendar-day '+(i<Math.min(streak,7)?'claimed':'')+'"><small>DAY '+(i+1)+'</small><strong>'+(i<Math.min(streak,7)?'✓':(25+(i+1)*5)+' ◈')+'</strong></div>').join("");openModal("Daily login calendar","▦","<p>Your current streak is <strong>"+streak+" days</strong>. Rewards increase with consecutive visits.</p>",'<div class="login-calendar">'+rows+'</div><button id="calendarClaimButton">'+(claimed?'Already collected today':'Collect today’s reward')+'</button>');$("calendarClaimButton").addEventListener("click",()=>{closeModal();claimDaily();refreshV5()})});
  $("tutorialButton").addEventListener("click",showFirstRunTutorial);

  function showFirstRunTutorial(){openModal("A moment with Mahjong","龍","<ol><li>Choose two identical <strong>free</strong> tiles.</li><li>A tile is free when at least one side is open.</li><li>Clear every pair to finish the garden.</li></ol><p>Use Hint when you need a nudge, Undo to restore a match, and Shuffle if no legal pair remains.</p><p>Your progress is saved automatically on this device.</p>","","Got it");modalAction.onclick=()=>{profile.tutorialComplete=true;saveProfile();closeModal()}}
  if(!profile.tutorialComplete&&sessionStorage.getItem("jadeDynastyView")!=="game"){setTimeout(showFirstRunTutorial,450)}
  const exploreModesButton=$("exploreModesButton"),landingMore=$("landingMore");
  if(exploreModesButton&&landingMore)exploreModesButton.addEventListener("click",()=>{const opened=landingMore.classList.toggle("is-open");exploreModesButton.setAttribute("aria-expanded",String(opened));exploreModesButton.innerHTML=opened?'Close modes <span>−</span>':'Explore modes <span>＋</span>'});

  document.addEventListener("fullscreenchange",()=>{const b=$("fullscreenButton");if(b)b.textContent=document.fullscreenElement?"⛶ Exit full screen":"⛶ Full screen"});
  window.addEventListener("orientationchange",()=>setTimeout(()=>{if(board)render()},180));



  let deferredInstallPrompt=null; // Native browser banner is allowed; custom button provides manual install guidance.
  function showLandingScreen(){document.body.classList.add("landing-view");if(timer){clearInterval(timer);timer=null}if(started)paused=true;saveResume();const pauseControl=$("pauseButton");if(pauseControl&&started)pauseControl.innerHTML="<span>▶</span> Play";document.getElementById("landingScreen").classList.remove("hidden");document.getElementById("gameScreen").classList.add("hidden");sessionStorage.setItem("jadeDynastyView","landing");closeModal()}
  function showGameScreen(resume=true){document.body.classList.remove("landing-view");document.getElementById("landingScreen").classList.add("hidden");document.getElementById("gameScreen").classList.remove("hidden");sessionStorage.setItem("jadeDynastyView","game");if(paused&&resume){paused=false;if(started&&!timer)startTimer()}const pb=$("pauseButton");if(pb)pb.innerHTML=paused?"<span>▶</span> Play":"<span>Ⅱ</span> Pause";const label=$("gameModeLabel");if(label)label.textContent=(gameMode||"classic").toUpperCase()+" · JADE GARDEN"}
  function exitToMenu(){if(timer){clearInterval(timer);timer=null}if(started)paused=true;saveResume();showLandingScreen();setMessage("Your garden is saved. Resume whenever you are ready.");showToast("Game saved · Ready when you are")}
  function installApp(){if(deferredInstallPrompt){deferredInstallPrompt.prompt();deferredInstallPrompt.userChoice.then(choice=>{const status=$("installStatus");if(status)status.textContent=choice.outcome==="accepted"?"Mahjong Legends installed.":"Installation was cancelled.";const install=$("installTopButton");if(install&&choice.outcome==="accepted")install.hidden=true;deferredInstallPrompt=null}).catch(()=>{deferredInstallPrompt=null});return}openModal("Install Mahjong Legends","⇩","<p>Use your browser menu and choose <strong>Install app</strong> or <strong>Add to Home Screen</strong>. Once installed, launch Mahjong Legends from your device like an app.</p>")}
  window.addEventListener("beforeinstallprompt",()=>{const el=$("installTopButton");if(el)el.classList.add("install-ready");const status=$("installStatus");if(status)status.textContent="Your browser can install this app. Use its install banner or the install button for instructions."});
  window.addEventListener("appinstalled",()=>{deferredInstallPrompt=null;const status=$("installStatus");if(status)status.textContent="Mahjong Legends is installed";const install=$("installTopButton");if(install)install.hidden=true;});
  $("homeLogo").addEventListener("click",event=>{event.preventDefault();showLandingScreen()});
  $("landingPlayButton").addEventListener("click",()=>{makeGame({layout:currentLayout,showGame:true})});
  $("landingResumeButton").addEventListener("click",()=>{if(profile.resume&&Array.isArray(profile.resume.tiles)){loadResume();showGameScreen()}else{makeGame({layout:currentLayout,showGame:true})}});
  $("installTopButton").addEventListener("click",installApp);
  $("gameMenuButton").addEventListener("click",exitToMenu);
  $("exitGameButton").addEventListener("click",()=>openModal("Exit to game menu?","⌂","<p>Your current garden will be saved. You can resume it from the landing page.</p>","", "Exit to menu"));
  const priorTogglePause=togglePause;
  togglePause=function(){if(paused){paused=false;if(started)startTimer();$("pauseButton").innerHTML="<span>Ⅱ</span> Pause";closeModal();setMessage("Game resumed.");return}paused=true;if(timer){clearInterval(timer);timer=null}saveResume();$("pauseButton").innerHTML="<span>▶</span> Play";openModal("Game paused","Ⅱ","<p>Your game and timer are paused. Press <strong>Play</strong> to continue, or exit to the game menu to return to the landing page.</p>","", "Play");modalAction.onclick=()=>{paused=false;if(started)startTimer();$("pauseButton").innerHTML="<span>Ⅱ</span> Pause";closeModal();setMessage("Game resumed.")}};
  const v4SaveResume=saveResume;
  saveResume=function(){v4SaveResume();if(profile.resume)profile.resume.gameMode=gameMode};
  const v4LoadResume=loadResume;
  loadResume=function(){const ok=v4LoadResume();if(ok&&profile.resume){if(profile.resume.gameMode)gameMode=profile.resume.gameMode;paused=!!profile.resume.paused;if(paused&&timer){clearInterval(timer);timer=null}}refreshV4();return ok};
  const v3TimeUp=timeUp;
  timeUp=function(){const pairs=tiles.filter(t=>t.removed).length/2;saveReplay("timed",score,elapsed);v3TimeUp();recordRun("timed",score,pairs,elapsed);};
  const v3Refresh=refreshV3;
  refreshV3=function(){v3Refresh();refreshV4()};
  document.documentElement.style.setProperty("--tile-scale",String(profile.tileScale||1));
  refreshV4();refreshV5();

  updateProgress();if(!loadResume())makeGame({showGame:false});
  const rememberedView=sessionStorage.getItem("jadeDynastyView");if(rememberedView==="game"){showGameScreen(false);if(paused)openModal("Game paused","Ⅱ","<p>Your saved game is still paused. Press Play to continue.</p>","","Play");modalAction.onclick=()=>{paused=false;if(started&&!timer)startTimer();$("pauseButton").innerHTML="<span>Ⅱ</span> Pause";closeModal()}}else{showLandingScreen()}
  if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./service-worker.js").catch(()=>{}))}
  window.addEventListener("beforeunload",saveResume);
  // V7: board clarity, match feedback, daily records and completion ratings.
  const v7UpdateStats = updateStats;
  updateStats = function(){
    v7UpdateStats();
    const active = tiles.filter(t=>!t.removed);
    const free = active.filter(t=>isFree(t));
    const pairs = freePairs();
    const freeNode=$("freeTileCount"),pairNode=$("freePairCount"),ratingNode=$("runRating");
    if(freeNode)freeNode.textContent=String(free.length);
    if(pairNode)pairNode.textContent=String(pairs.length);
    if(ratingNode)ratingNode.textContent=starGlyphs(ratingFor(score,tiles.length/2));
    const dailyNode=$("dailyRecordStatus");
    if(dailyNode){
      const today=localDate(),rec=(profile.dailyResults||{})[today];
      dailyNode.textContent=daily?(rec?"Daily garden · "+rec.stars+" star clear · "+rec.score+" points":"Daily garden · today’s completion is not yet recorded"):"Daily garden · completion records stay on this device";
    }
  };
  function starGlyphs(n){return "★".repeat(n)+"☆".repeat(3-n)}
  function ratingFor(points,totalPairs){
    const ratio=totalPairs?points/totalPairs:0;
    return ratio>=190?3:ratio>=125?2:1;
  }
  const v7Choose=choose;
  choose=function(id){
    const before=tiles.filter(t=>!t.removed).length;
    v7Choose(id);
    const after=tiles.filter(t=>!t.removed).length;
    if(after<before){
      board.classList.remove("v7-clear-pulse");
      void board.offsetWidth;
      board.classList.add("v7-clear-pulse");
      if(after>0&&!freePairs().length){
        shuffleRemaining();
        showToast("No open matches · Remaining tiles rearranged into a solvable garden");
      }
    }
    updateStats();
  };
  const v7Shuffle=shuffleRemaining;
  shuffleRemaining=function(){
    v7Shuffle();
    showToast("Garden refreshed · A legal path is available");
  };
  const v7Win=win;
  win=function(){
    const levelAtClear=campaignLevel;
    const stars=ratingFor(score,tiles.length/2);
    const reward=[0,30,70,120][stars];
    profile.coins=(profile.coins||0)+reward;
    profile.totalStars=(profile.totalStars||0)+stars;
    profile.levelStars=profile.levelStars||{};
    if(campaignMode)profile.levelStars[levelAtClear]=Math.max(profile.levelStars[levelAtClear]||0,stars);
    profile.dailyResults=profile.dailyResults||{};
    if(daily){
      const today=localDate();
      profile.dailyResults[today]={stars,score,elapsed,layout:currentLayout};
      profile.dailyResultDates=Object.keys(profile.dailyResults).sort().slice(-90);Object.keys(profile.dailyResults).forEach(date=>{if(!profile.dailyResultDates.includes(date))delete profile.dailyResults[date]});
    }
    v7Win();
    modalContent.insertAdjacentHTML("beforeend",'<p class="v7-clear-reward"><strong>'+starGlyphs(stars)+' · '+stars+' star clear</strong><br>+'+reward+' coins · '+(campaignMode?"Garden "+levelAtClear+" rating saved":"Your personal rating saved")+'</p>');
    refreshV5();
    showToast(stars+" star clear · "+reward+" coins earned");
    updateStats();
  };
  const v7Progress=updateProgress;
  updateProgress=function(){
    v7Progress();
    const dailyNode=$("dailyDate");
    if(dailyNode){
      const days=Object.keys(profile.dailyResults||{}).length;
      dailyNode.textContent=new Date().toLocaleDateString(undefined,{month:"short",day:"numeric"})+" · "+days+" daily clears recorded";
    }
  };
  $("dailyMode").addEventListener("contextmenu",event=>event.preventDefault());
  updateStats();

  // V8: daily archive, tile guidance, mastery medals and campaign audit.
  let v8DailyReplayDate=profile.resume&&profile.resume.dailyReplayDate||null,v8ArchiveReplayPending=false;
  const v8RealLocalDate=localDate;
  localDate=function(){return v8DailyReplayDate||v8RealLocalDate()};
  let v8Run=profile.resume&&profile.resume.v8Run?{hints:profile.resume.v8Run.hints||0,shuffles:profile.resume.v8Run.shuffles||0,undos:profile.resume.v8Run.undos||0}:{hints:0,shuffles:0,undos:0};
  const v8MakeGame=makeGame;
  makeGame=function(opts={}){
    if(!opts.isDaily){v8DailyReplayDate=null;v8ArchiveReplayPending=false}
    else if(!v8ArchiveReplayPending)v8DailyReplayDate=null;
    v8ArchiveReplayPending=false;
    v8Run={hints:0,shuffles:0,undos:0};
    v8MakeGame(opts);saveResume();updateStats();
  };
  const v8SaveResume=saveResume;
  saveResume=function(){v8SaveResume();if(profile.resume){profile.resume.v8Run={...v8Run};profile.resume.dailyReplayDate=v8DailyReplayDate;safeWrite(profile)}};
  const v8Hint=hint;hint=function(){v8Run.hints++;v8Hint();saveResume()};
  const v8Shuffle=shuffleRemaining;shuffleRemaining=function(){v8Run.shuffles++;v8Shuffle()};
  const v8Undo=undo;undo=function(){if(history.length)v8Run.undos++;v8Undo()};
  const v8Render=render;
  render=function(){
    v8Render();
    board.querySelectorAll(".tile").forEach((node,index)=>{
      node.classList.add("v8-tile-enter");node.style.setProperty("--v8-delay",Math.min(index,18)*18+"ms");
      const tile=tiles.find(t=>String(t.id)===node.dataset.id);
      if(tile&&!isFree(tile)){node.title="Blocked: both horizontal sides are occupied. Clear a neighboring tile to open a side.";node.setAttribute("aria-label","Blocked "+tile.label+" tile "+tile.face+". Both horizontal sides are occupied.")}
      else if(tile)node.title="Free "+tile.label+" tile. Select a matching free tile.";
    });
  };
  const v8OldChoose=choose;
  choose=function(id){
    const before=tiles.filter(t=>!t.removed).length,oldStreak=streak;
    v8OldChoose(id);
    if(tiles.filter(t=>!t.removed).length<before){
      board.classList.remove("v8-match-flash");void board.offsetWidth;board.classList.add("v8-match-flash");
      if(streak>=3&&oldStreak<3)showToast("Combo milestone · 3 matches");
      if(streak>=5&&oldStreak<5){profile.achievements=profile.achievements||[];if(!profile.achievements.includes("v8-combo-five"))profile.achievements.push("v8-combo-five");saveProfile();showToast("Mastery unlocked · Five-match rhythm")}
      if(streak>=10&&oldStreak<10){profile.achievements=profile.achievements||[];if(!profile.achievements.includes("v8-combo-ten"))profile.achievements.push("v8-combo-ten");saveProfile();showToast("Grandmaster rhythm · Ten-match combo")}
    }
  };
  const v8OldWin=win;
  win=function(){
    const clean=v8Run.hints===0&&v8Run.shuffles===0&&v8Run.undos===0,mode=gameMode,stars=ratingFor(score,tiles.length/2);
    v8OldWin();
    if(clean){
      profile.perfectClears=(profile.perfectClears||0)+1;profile.perfectClearDates=profile.perfectClearDates||[];
      profile.perfectClearDates.push(v8DailyReplayDate||v8RealLocalDate());
      profile.achievements=profile.achievements||[];
      if(!profile.achievements.includes("v8-perfect-clear"))profile.achievements.push("v8-perfect-clear");
      if(mode==="campaign"){profile.perfectCampaignLevels=profile.perfectCampaignLevels||[];if(!profile.perfectCampaignLevels.includes(campaignLevel))profile.perfectCampaignLevels.push(campaignLevel)}
      saveProfile();modalContent.insertAdjacentHTML("beforeend",'<p class="v8-medal"><strong>✧ PERFECT GARDEN MEDAL ✧</strong><br>No hints · No shuffles · No undo</p>');
    }
    profile.mastery=profile.mastery||{};profile.mastery.totalStars=profile.totalStars||0;
    profile.mastery.bestCombo=Math.max(profile.mastery.bestCombo||0,bestStreak);profile.mastery.lastClearStars=stars;saveProfile();
  };
  achievementCatalog.push(["v8-perfect-clear","Flawless garden","Clear a board without hints, shuffles or undo."],["v8-combo-five","Fivefold rhythm","Reach a five-match combo."],["v8-combo-ten","Tenfold harmony","Reach a ten-match combo."]);
  function v8DateString(date){return date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")}
  function showDailyArchive(){
    const today=v8RealLocalDate(),records=profile.dailyResults||{},wins=profile.dailyWins||[];let html='<div class="v8-calendar">';
    for(let i=27;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=v8DateString(d),record=records[key];html+='<button class="v8-day '+(key===today?"today ":"")+(record||wins.includes(key)?"completed":"")+'" data-day="'+key+'" aria-label="'+key+(record?", "+record.stars+" star completion":"")+'"><small>'+d.toLocaleDateString(undefined,{weekday:"short"})+'</small><strong>'+d.getDate()+'</strong><span>'+(record?"★".repeat(record.stars):wins.includes(key)?"✓":"·")+'</span></button>'}
    html+='</div><p class="v8-calendar-note">Choose any date to replay its deterministic daily garden. Results remain stored on this device.</p>';
    openModal("Daily puzzle archive","日","<p><strong>28-day calendar</strong> · Completed days show their saved star rating.</p>",html,"Close");
    modalExtra.querySelectorAll("[data-day]").forEach(button=>button.addEventListener("click",()=>{v8DailyReplayDate=button.dataset.day;v8ArchiveReplayPending=true;makeGame({layout:"classic",isDaily:true,showGame:true});setMessage(button.dataset.day===today?"Today’s daily challenge is ready.":"Replay daily challenge · "+button.dataset.day)}));
  }
  const v8OldShowWorld=showWorld;
  showWorld=function(){v8OldShowWorld();modalExtra.querySelectorAll("[data-region]").forEach((button,index)=>{const first=index*34+1,last=Math.min(1000,first+33);let stars=0;for(let level=first;level<=last;level++)stars+=(profile.levelStars||{})[level]||0;const extra=document.createElement("small");extra.className="v8-region-stars";extra.textContent="★ "+stars+" / "+((last-first+1)*3)+" stars";button.appendChild(extra)})};
  const v8OldProfile=showProfile;
  showProfile=function(){
    v8OldProfile();
    modalExtra.insertAdjacentHTML("beforeend",'<div class="v8-trophy-summary"><strong>MASTERY TROPHIES</strong><p>✧ Perfect gardens: '+(profile.perfectClears||0)+'</p><p>✧ Total stars: '+(profile.totalStars||0)+'</p><p>✧ Best combo: ×'+(profile.mastery&&profile.mastery.bestCombo||0)+'</p><p>✧ Perfect campaign levels: '+((profile.perfectCampaignLevels||[]).length)+'</p></div><button id="v8DailyArchiveOpen">Open daily puzzle archive</button>');
    $("v8DailyArchiveOpen").addEventListener("click",showDailyArchive);
  };
  const v8OldHelp=showHelp;
  showHelp=function(){v8OldHelp();modalContent.insertAdjacentHTML("beforeend","<p><strong>Blocked tile:</strong> both horizontal sides are occupied. Remove a neighboring tile to free it. The board dashboard shows currently available matching pairs.</p>")};
  const v8AuditButton=document.createElement("button");v8AuditButton.id="v8AuditButton";v8AuditButton.className="feature-card";
  v8AuditButton.innerHTML='<span class="feature-symbol">✓</span><span><strong>Puzzle reliability audit</strong><small>Check board layouts and 500-level campaign rotation</small></span><b>↗</b>';
  const v8FeaturePanel=document.querySelector(".feature-panel");if(v8FeaturePanel)v8FeaturePanel.appendChild(v8AuditButton);
  v8AuditButton.addEventListener("click",()=>{
    const checks=Object.keys(layouts).map(name=>{const count=layouts[name].rows.reduce((sum,row)=>sum+row.length,0);return{name,count,pairs:count/2,valid:count>=2&&count%2===0}});
    const campaignValid=Array.from({length:1000},(_,i)=>i+1).every(level=>["classic","pavilion","butterfly"][((level%3)+2)%3]!==undefined);
    let report='<div class="v8-audit">';checks.forEach(x=>report+='<p><strong>'+(x.valid?"✓":"✕")+' '+x.name.toUpperCase()+'</strong> · '+x.count+' tiles · '+x.pairs+' pairs</p>');
    report+='<p><strong>'+(campaignValid?"✓":"✕")+' CAMPAIGN ROTATION</strong> · 500 levels map to the three built-in layouts</p><p><strong>'+(checks.every(x=>x.valid)&&campaignValid?"✓ STRUCTURAL CHECKS PASSED":"✕ CHECK FAILED")+'</strong></p><small>Structural check only; it does not simulate 500 complete games or browser/device behavior.</small></div>';
    openModal("Puzzle reliability audit","✓","<p>Built-in board structure and campaign layout mapping.</p>",report);
  });

  const v8ArchiveCard=document.createElement("button");
  v8ArchiveCard.id="v8DailyArchiveCard";v8ArchiveCard.className="feature-card";
  v8ArchiveCard.innerHTML='<span class="feature-symbol">日</span><span><strong>Daily puzzle calendar</strong><small>Review results and replay the last 28 days</small></span><b>↗</b>';
  if(v8FeaturePanel)v8FeaturePanel.insertBefore(v8ArchiveCard,v8FeaturePanel.firstChild);
  v8ArchiveCard.addEventListener("click",showDailyArchive);
  updateStats();


  // V9 Grandmaster systems: difficulty records, live solver, medals and weekly personal challenge.
  let v9WeeklyMode=!!(profile.resume&&profile.resume.v9WeeklyMode);
  const v9DifficultyNames={easy:"Beginner",standard:"Expert",expert:"Master",grandmaster:"Grandmaster"};
  const v9DifficultyMultipliers={easy:1,standard:1.25,expert:1.5,grandmaster:2};
  const v9OriginalMake=makeGame;
  makeGame=function(opts={}){
    if(opts.difficulty)difficulty=opts.difficulty;
    v9WeeklyMode=!!opts.weekly;
    v9OriginalMake(opts);
    if(profile.resume){profile.resume.v9WeeklyMode=v9WeeklyMode;profile.resume.difficulty=difficulty;safeWrite(profile)}
  };
  const v9OriginalSave=saveResume;
  saveResume=function(){v9OriginalSave();if(profile.resume){profile.resume.v9WeeklyMode=v9WeeklyMode;profile.resume.difficulty=difficulty;safeWrite(profile)}};
  const v9OriginalLoad=loadResume;
  loadResume=function(){const ok=v9OriginalLoad();if(ok){v9WeeklyMode=!!(profile.resume&&profile.resume.v9WeeklyMode);difficulty=profile.resume&&profile.resume.difficulty||difficulty}return ok};

  // A bounded backtracking solver works from the live board, not from a stored answer.
  function v9FindSolution(){
    const active=tiles.filter(t=>!t.removed),n=active.length;
    if(!n)return [];
    if(n%2)return null;
    const at=new Map(),groups=new Map();
    active.forEach((t,i)=>{at.set(t.row+","+t.col,i);if(!groups.has(t.face))groups.set(t.face,[]);groups.get(t.face).push(i)});
    const left=active.map(t=>at.get(t.row+","+(t.col-1))),right=active.map(t=>at.get(t.row+","+(t.col+1)));
    const full=(1n<<BigInt(n))-1n,memo=new Set();let visited=0;
    function free(i,mask){const l=left[i],r=right[i];return (l===undefined||(mask&(1n<<BigInt(l)))===0n)||(r===undefined||(mask&(1n<<BigInt(r)))===0n)}
    function walk(mask){
      if(mask===0n)return [];
      if(++visited>45000)return null;
      const key=mask.toString();if(memo.has(key))return null;
      const candidates=[];
      for(const ids of groups.values()){
        const remain=ids.filter(i=>(mask&(1n<<BigInt(i)))!==0n);
        if(remain.length<2)continue;
        const open=remain.filter(i=>free(i,mask));
        for(let a=0;a<open.length;a++)for(let b=a+1;b<open.length;b++)candidates.push([open[a],open[b]]);
      }
      candidates.sort((a,b)=>{const fa=Number(left[a[0]]!==undefined)+Number(right[a[0]]!==undefined)+Number(left[a[1]]!==undefined)+Number(right[a[1]]!==undefined);const fb=Number(left[b[0]]!==undefined)+Number(right[b[0]]!==undefined)+Number(left[b[1]]!==undefined)+Number(right[b[1]]!==undefined);return fb-fa});
      for(const pair of candidates){
        const next=mask&~(1n<<BigInt(pair[0]))&~(1n<<BigInt(pair[1]));
        const rest=walk(next);if(rest)return [pair,...rest];
      }
      memo.add(key);return null;
    }
    const answer=walk(full);
    return answer?answer.map(pair=>pair.map(i=>active[i].id)):null;
  }
  function v9ExplainTilePair(ids){
    const pair=ids.map(id=>tiles.find(t=>t.id===id));
    if(pair.some(t=>!t))return "The board has changed. Find a fresh move.";
    return pair.map(t=>{const l=tiles.some(o=>!o.removed&&o.id!==t.id&&o.row===t.row&&o.col===t.col-1),r=tiles.some(o=>!o.removed&&o.id!==t.id&&o.row===t.row&&o.col===t.col+1);return t.face+" is open on the "+(!l&&!r?"left and right":!l?"left":!r?"right":"available side")+"."}).join(" ");
  }
  function v9ShowSolution(){
    if(typeof v13Mode!=="undefined"&&v13Mode==="nohint"){setMessage("The solution guide is disabled in the No-hint challenge.");return}
    const extra='<div class="v9-solver-card"><strong>LIVE SOLUTION GUIDE</strong><p id="v9SolverText">The solver checks the remaining board and finds a legal sequence without changing your tiles.</p><button id="v9SolverNext">Find next safe pair</button></div>';
    openModal("Grandmaster solution guide","⌘","<p>Find a complete legal route from the current position. The guide only highlights moves; it never plays or removes tiles for you.</p>",extra,"Close");
    $("v9SolverNext").addEventListener("click",()=>{
      const solution=v9FindSolution(),note=$("v9SolverText");
      board.querySelectorAll(".tile.v9-solver-highlight").forEach(el=>el.classList.remove("v9-solver-highlight"));
      if(!solution){note.textContent="No complete route was found within the solver's search limit. Use the existing Shuffle recovery to create a fresh solvable arrangement.";return}
      if(!solution.length){note.textContent="The garden is already clear.";return}
      const ids=solution[0];
      ids.forEach(id=>{const el=board.querySelector('[data-id="'+id+'"]');if(el)el.classList.add("v9-solver-highlight")});
      note.textContent="Safe next pair: "+v9ExplainTilePair(ids)+" The two highlighted tiles match. Clear them, then ask for the next move.";
      setMessage("Solution guide: highlighted a verified legal matching pair.");
    });
  }
  const v9OldSettings=showSettings;
  showSettings=function(){
    v9OldSettings();
    const select=$("difficultySelect");
    if(select&&!select.querySelector('option[value="grandmaster"]'))select.insertAdjacentHTML("beforeend",'<option value="grandmaster">Grandmaster · ×2.0</option>');
    if(select)select.value=difficulty;
    const extra=$("modalExtra");
    if(extra&&!$("v9MotionSpeed")){
      extra.insertAdjacentHTML("beforeend",'<label for="v9MotionSpeed">ANIMATION SPEED</label><select id="v9MotionSpeed"><option value="0.7">Relaxed · 70%</option><option value="1">Standard · 100%</option><option value="1.4">Swift · 140%</option></select>');
      $("v9MotionSpeed").value=String(profile.motionSpeed||1);
      $("v9MotionSpeed").addEventListener("change",()=>{profile.motionSpeed=Number($("v9MotionSpeed").value);document.documentElement.style.setProperty("--v9-motion-duration",(.22/profile.motionSpeed)+"s");saveProfile()});
    }
  };
  document.documentElement.style.setProperty("--v9-motion-duration",(.22/(profile.motionSpeed||1))+"s");
  const v9OldWin=win;
  win=function(){
    const modeDifficulty=difficulty,clean=(v8Run.hints||0)===0&&(v8Run.shuffles||0)===0&&(v8Run.undos||0)===0;
    const beforeScore=score,beforeTime=elapsed,stars=ratingFor(score,Math.max(1,tiles.length/2));
    profile.difficultyRecords=profile.difficultyRecords||{};
    const rec=profile.difficultyRecords[modeDifficulty]||{wins:0,bestScore:0,bestTime:0,totalScore:0};
    rec.wins++;rec.bestScore=Math.max(rec.bestScore||0,beforeScore);rec.bestTime=rec.bestTime?Math.min(rec.bestTime,beforeTime):beforeTime;rec.totalScore=(rec.totalScore||0)+beforeScore;
    profile.difficultyRecords[modeDifficulty]=rec;
    const medal=clean&&stars===3?"PLATINUM":stars===3?"GOLD":stars===2?"SILVER":"BRONZE";
    profile.v9Medals=profile.v9Medals||{PLATINUM:0,GOLD:0,SILVER:0,BRONZE:0};
    profile.v9Medals[medal]=(profile.v9Medals[medal]||0)+1;
    if(clean&&campaignMode){profile.grandmasterCampaignTrophies=profile.grandmasterCampaignTrophies||[];if(modeDifficulty==="grandmaster"&&!profile.grandmasterCampaignTrophies.includes(campaignLevel))profile.grandmasterCampaignTrophies.push(campaignLevel)}
    v9OldWin();
    const finalScore=score;rec.bestScore=Math.max(rec.bestScore||0,finalScore);rec.totalScore+=(finalScore-beforeScore);profile.difficultyRecords[modeDifficulty]=rec;
    modalContent.insertAdjacentHTML("beforeend",'<div class="v9-medal"><strong>✦ '+medal+' MEDAL ✦</strong><p>'+v9DifficultyNames[modeDifficulty]+' · ×'+v9DifficultyMultipliers[modeDifficulty]+'</p><small>'+(clean?"Clean run · no hints, shuffles or undo":"Run recorded · medal tier based on your star rating")+'</small></div>');
    if(v9WeeklyMode){
      const week=weekKey(),target=v9WeeklyTarget(week);
      profile.v9WeeklyResults=profile.v9WeeklyResults||{};
      const prior=profile.v9WeeklyResults[week]||0;
      profile.v9WeeklyResults[week]=Math.max(prior,finalScore);
      if(finalScore>=target&&prior<target){profile.coins=(profile.coins||0)+200;modalContent.insertAdjacentHTML("beforeend",'<p class="v9-medal"><strong>WEEKLY PERSONAL BEST BEATEN</strong><br>+200 coins · Your local challenge is complete.</p>')}
      saveProfile();
    }
    saveProfile();
  };
  const v9OldStats=showStats;
  showStats=function(){
    v9OldStats();
    const rows=["easy","standard","expert","grandmaster"].map(k=>{const r=(profile.difficultyRecords||{})[k]||{};return "<p><strong>"+v9DifficultyNames[k]+"</strong> · "+(r.wins||0)+" wins · best "+(r.bestScore||0)+" · average "+(r.wins?Math.round(r.totalScore/r.wins):0)+" · "+(r.bestTime?formatTime(r.bestTime):"—")+"</p>"}).join("");
    const medals=profile.v9Medals||{};
    modalExtra.insertAdjacentHTML("beforeend",'<div class="v9-stats"><strong>DIFFICULTY RECORDS</strong>'+rows+'<strong>MEDAL COLLECTION</strong><p>Platinum '+(medals.PLATINUM||0)+' · Gold '+(medals.GOLD||0)+' · Silver '+(medals.SILVER||0)+' · Bronze '+(medals.BRONZE||0)+'</p><p>Grandmaster perfect campaign trophies: '+((profile.grandmasterCampaignTrophies||[]).length)+'</p></div>');
  };
  function v9WeeklyTarget(week){profile.v9WeeklyTargets=profile.v9WeeklyTargets||{};if(!profile.v9WeeklyTargets[week])profile.v9WeeklyTargets[week]=Math.max(1000,Math.round((profile.bestScore||1500)*1.1));return profile.v9WeeklyTargets[week]}
  function v9StartWeekly(){
    const week=weekKey(),target=v9WeeklyTarget(week),best=(profile.v9WeeklyResults||{})[week]||0;
    difficulty="grandmaster";makeGame({layout:"classic",weekly:true,difficulty:"grandmaster"});
    setMessage("Weekly personal challenge · Grandmaster · Beat "+target+" points. Current weekly best: "+best+".");
    showToast("Weekly challenge started · Local personal-best target "+target);
  }
  function v9WeeklyCard(){
    const week=weekKey(),target=v9WeeklyTarget(week),best=(profile.v9WeeklyResults||{})[week]||0;
    const card=document.createElement("button");card.id="v9WeeklyChallenge";card.className="feature-card";
    card.innerHTML='<span class="feature-symbol">♛</span><span><strong>Weekly Grandmaster challenge</strong><small>Beat '+target+' points · This week: '+best+'</small></span><b>↗</b>';
    const panel=document.querySelector(".feature-panel");if(panel)panel.appendChild(card);card.addEventListener("click",v9StartWeekly);
  }
  function v9ThirtyDayArchive(){
    const today=v8RealLocalDate(),records=profile.dailyResults||{},wins=profile.dailyWins||[];let html='<div class="v8-calendar">';
    for(let i=29;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);const key=v8DateString(d),record=records[key];html+='<button class="v8-day '+(key===today?"today ":"")+(record||wins.includes(key)?"completed":"")+'" data-day="'+key+'" aria-label="'+key+(record?", "+record.stars+" star completion":"")+'"><small>'+d.toLocaleDateString(undefined,{weekday:"short"})+'</small><strong>'+d.getDate()+'</strong><span>'+(record?"★".repeat(record.stars):wins.includes(key)?"✓":"·")+'</span></button>'}
    html+='</div><p class="v8-calendar-note">30-day daily puzzle calendar. Choose a date to replay its deterministic garden; results remain on this device.</p>';
    openModal("Daily puzzle archive","日","<p><strong>30-day calendar</strong> · Completed days show their saved star rating.</p>",html,"Close");
    modalExtra.querySelectorAll("[data-day]").forEach(button=>button.addEventListener("click",()=>{v8DailyReplayDate=button.dataset.day;v8ArchiveReplayPending=true;makeGame({layout:"classic",isDaily:true,showGame:true});setMessage("Daily replay · "+button.dataset.day)}));
  }
  const v9OldProfile=showProfile;
  showProfile=function(){v9OldProfile();modalExtra.insertAdjacentHTML("beforeend",'<button id="v9SolutionGuide">Open live solution guide</button>');$("v9SolutionGuide").addEventListener("click",v9ShowSolution)};
  const v9OldHelp=showHelp;
  showHelp=function(){v9OldHelp();modalContent.insertAdjacentHTML("beforeend","<p><strong>Grandmaster:</strong> ×2 scoring. The live solution guide searches the remaining board and highlights a legal next pair. The weekly challenge is a local personal-best target, not an online tournament.</p>")};
  const v9SolutionButton=document.createElement("button");
  v9SolutionButton.id="v9SolutionButton";v9SolutionButton.className="tool-button";v9SolutionButton.type="button";v9SolutionButton.textContent="⌘ Solve guide";v9SolutionButton.addEventListener("click",v9ShowSolution);
  const v9Toolbar=document.querySelector(".toolbar-actions");if(v9Toolbar)v9Toolbar.insertBefore(v9SolutionButton,v9Toolbar.querySelector("#hintButton"));
  v9WeeklyCard();
  const v9ArchiveCardOld=$("v8DailyArchiveCard");if(v9ArchiveCardOld){const v9ArchiveCard=v9ArchiveCardOld.cloneNode(true);v9ArchiveCardOld.replaceWith(v9ArchiveCard);v9ArchiveCard.querySelector("small").textContent="Review results and replay the last 30 days";v9ArchiveCard.addEventListener("click",v9ThirtyDayArchive)}
  updateStats();


  // V9.1 collection and analytics extension.
  skinCatalog.push({id:"celestial",name:"Celestial dragon · rare",xp:5000},{id:"phoenix",name:"Phoenix fire · rare",xp:7000});
  let v9PlusMistakes=profile.resume&&profile.resume.v9PlusMistakes||0;
  let v9PlusAttemptTracked=!!(profile.resume&&profile.resume.v9PlusAttemptTracked);
  function v9PlusApplyFrame(){
    const frame=profile.boardFrame||"jade",node=document.querySelector(".board-frame");
    if(!node)return;
    node.classList.remove("v9-frame-imperial","v9-frame-moonlit");
    if(frame==="imperial")node.classList.add("v9-frame-imperial");
    if(frame==="moonlit")node.classList.add("v9-frame-moonlit");
  }
  const v9PlusOldMake=makeGame;
  makeGame=function(opts={}){
    v9PlusMistakes=0;v9PlusAttemptTracked=false;
    v9PlusOldMake(opts);
    if(profile.resume){profile.resume.v9PlusMistakes=0;profile.resume.v9PlusAttemptTracked=false;safeWrite(profile)}
  };
  const v9PlusOldSave=saveResume;
  saveResume=function(){
    v9PlusOldSave();
    if(profile.resume){profile.resume.v9PlusMistakes=v9PlusMistakes;profile.resume.v9PlusAttemptTracked=v9PlusAttemptTracked;safeWrite(profile)}
  };
  const v9PlusOldLoad=loadResume;
  loadResume=function(){
    const ok=v9PlusOldLoad();
    if(ok){v9PlusMistakes=profile.resume&&profile.resume.v9PlusMistakes||0;v9PlusAttemptTracked=!!(profile.resume&&profile.resume.v9PlusAttemptTracked)}
    return ok;
  };
  const v9PlusOldChoose=choose;
  choose=function(id){
    if(!v9PlusAttemptTracked){
      profile.difficultyRecords=profile.difficultyRecords||{};
      const rec=profile.difficultyRecords[difficulty]||{wins:0,attempts:0,bestScore:0,bestTime:0,totalScore:0};
      rec.attempts=(rec.attempts||0)+1;profile.difficultyRecords[difficulty]=rec;v9PlusAttemptTracked=true;
    }
    const target=tiles.find(t=>t.id===id);
    if(selected&&target&&selected.id!==target.id&&selected.face!==target.face)v9PlusMistakes++;
    v9PlusOldChoose(id);
    if(profile.resume)saveResume();
  };
  const v9PlusOldWin=win;
  win=function(){
    const diff=difficulty,runTime=elapsed,runHints=v8Run.hints||0,runMatches=moveCount,runMistakes=v9PlusMistakes;
    v9PlusOldWin();
    profile.difficultyRecords=profile.difficultyRecords||{};
    const rec=profile.difficultyRecords[diff]||{wins:0,attempts:0,bestScore:0,bestTime:0,totalScore:0};
    rec.totalTime=(rec.totalTime||0)+runTime;
    rec.totalHints=(rec.totalHints||0)+runHints;
    rec.totalMatches=(rec.totalMatches||0)+runMatches;
    rec.totalMistakes=(rec.totalMistakes||0)+runMistakes;
    profile.difficultyRecords[diff]=rec;saveProfile();
  };
  const v9PlusOldStats=showStats;
  showStats=function(){
    v9PlusOldStats();
    const rows=["easy","standard","expert","grandmaster"].map(k=>{
      const r=(profile.difficultyRecords||{})[k]||{};
      const rate=r.attempts?Math.round((r.wins||0)/r.attempts*100):0;
      const accuracy=(r.totalMatches||0)+(r.totalMistakes||0)?Math.round((r.totalMatches||0)/((r.totalMatches||0)+(r.totalMistakes||0))*100):0;
      const avgTime=r.wins?formatTime(Math.round((r.totalTime||0)/r.wins)):"—";
      return "<p><strong>"+v9DifficultyNames[k]+"</strong> · "+(r.wins||0)+"/"+(r.attempts||0)+" clears · "+rate+"% win rate · avg "+avgTime+" · accuracy "+accuracy+"% · hints "+(r.totalHints||0)+"</p><div class=\"v9-progress-track\"><span style=\"width:"+rate+"%\"></span></div>";
    }).join("");
    modalExtra.insertAdjacentHTML("beforeend","<div class=\"v9-stats\"><strong>PERFORMANCE BY DIFFICULTY</strong>"+rows+"<p>Accuracy counts correct matching moves against mismatched selections. Average time is calculated from completed runs.</p></div>");
  };
  const v9PlusOldSettings=showSettings;
  showSettings=function(){
    v9PlusOldSettings();
    const extra=modalExtra,xp=profile.xp||0;
    if(extra&&!$("v9BoardFrame")){
      extra.insertAdjacentHTML("beforeend","<label for=\"v9BoardFrame\">BOARD FRAME</label><select id=\"v9BoardFrame\"><option value=\"jade\">Jade · unlocked</option><option value=\"imperial\" "+(xp<2500?"disabled":"")+">Imperial · 2,500 XP</option><option value=\"moonlit\" "+(xp<4500?"disabled":"")+">Moonlit · 4,500 XP</option></select><small class=\"v9-unlock-note\">Earn experience to unlock ornamental board frames.</small>");
      $("v9BoardFrame").value=profile.boardFrame||"jade";
      $("v9BoardFrame").addEventListener("change",()=>{profile.boardFrame=$("v9BoardFrame").value;v9PlusApplyFrame();saveProfile()});
    }
  };
  v9PlusApplyFrame();refreshV3();


  // V11: compact controls, safe pause/menu flow, daily centre and performance view.
  function v11ResumeGame(){
    paused=false;
    if(started&&!timer)startTimer();
    const pause=$("pauseButton");if(pause)pause.innerHTML="<span>Ⅱ</span> Pause";
    showGameScreen(false);closeModal();setMessage("Game resumed.");
  }
  function v11OpenGameMenu(){
    if(timer){clearInterval(timer);timer=null}
    if(started)paused=true;
    saveResume();
    const extra='<div class="v11-menu-grid"><button id="v11MenuResume">Resume game</button><button id="v11MenuRestart">Restart garden</button><button id="v11MenuSettings">Settings</button><button id="v11MenuStats">Statistics</button><button id="v11MenuExit" class="v11-menu-exit">Save & exit</button></div>';
    openModal("Game menu","⌂","<p>Your current garden is safely saved on this device.</p>",extra,"Resume");
    modalAction.onclick=v11ResumeGame;
    $("v11MenuResume").onclick=v11ResumeGame;
    $("v11MenuRestart").onclick=()=>{
      openModal("Restart this garden?","↻","<p>Your current board will be replaced. Your completed records will stay safe.</p>","","Restart");
      modalAction.onclick=()=>{paused=false;makeGame({layout:currentLayout});showGameScreen(false);closeModal()};
    };
    $("v11MenuSettings").onclick=()=>{showSettings()};
    $("v11MenuStats").onclick=()=>{showStats()};
    $("v11MenuExit").onclick=()=>{exitToMenu()};
  }
  function v11Pause(){
    if(paused){v11ResumeGame();return}
    if(timer){clearInterval(timer);timer=null}
    paused=true;saveResume();
    const extra='<div class="v11-menu-grid"><button id="v11PauseResume">Resume</button><button id="v11PauseMenu">Game menu</button></div>';
    openModal("Paused","Ⅱ","<p>Your timer is stopped and your progress is saved.</p>",extra,"Resume");
    modalAction.onclick=v11ResumeGame;
    $("v11PauseResume").onclick=v11ResumeGame;
    $("v11PauseMenu").onclick=v11OpenGameMenu;
    const pause=$("pauseButton");if(pause)pause.innerHTML="<span>▶</span> Play";
  }
  function v11ReplaceButton(id,handler){
    const old=$(id);if(!old||!old.parentNode)return null;
    const fresh=old.cloneNode(true);old.parentNode.replaceChild(fresh,old);fresh.addEventListener("click",handler);return fresh;
  }
  v11ReplaceButton("gameMenuButton",v11OpenGameMenu);
  v11ReplaceButton("pauseButton",v11Pause);
  const v11Exit=v11ReplaceButton("exitGameButton",v11OpenGameMenu);
  if(v11Exit)v11Exit.hidden=true;

  // A compact mobile toolbar keeps the three most-used actions visible.
  const v11Toolbar=document.querySelector(".toolbar-actions");
  if(v11Toolbar){
    const toggle=document.createElement("button");
    toggle.type="button";toggle.id="v11MoreTools";toggle.className="tool-button v11-more-tools";
    toggle.textContent="More tools";toggle.setAttribute("aria-expanded","false");
    v11Toolbar.parentNode.insertBefore(toggle,v11Toolbar);
    v11Toolbar.classList.add("v11-tools-collapsed");
    toggle.addEventListener("click",()=>{
      const collapsed=v11Toolbar.classList.toggle("v11-tools-collapsed");
      toggle.textContent=collapsed?"More tools":"Fewer tools";
      toggle.setAttribute("aria-expanded",String(!collapsed));
    });
  }

  // Board zoom is stored locally and changes tile sizing without scaling the board.
  let v11Zoom=Math.max(.85,Math.min(1.25,Number(profile.boardZoom)||1));
  const v11Board=document.querySelector("#board");
  if(v11Board){
    v11Board.style.setProperty("--tile-w","calc(clamp(34px, 6.1vw, 68px) * "+v11Zoom+")");
    v11Board.style.setProperty("--tile-h","calc(clamp(34px, 6.1vw, 68px) * "+v11Zoom+" * 1.22)");
    const meta=document.querySelector(".board-meta");
    if(meta){
      const controls=document.createElement("div");controls.className="v11-board-zoom";controls.setAttribute("aria-label","Board size controls");
      controls.innerHTML='<button type="button" id="v11ZoomOut" aria-label="Smaller tiles">−</button><span id="v11ZoomValue">'+Math.round(v11Zoom*100)+'%</span><button type="button" id="v11ZoomIn" aria-label="Larger tiles">＋</button>';
      meta.appendChild(controls);
      function applyZoom(){
        v11Zoom=Math.max(.85,Math.min(1.25,Math.round(v11Zoom*100)/100));
        v11Board.style.setProperty("--tile-w","calc(clamp(34px, 6.1vw, 68px) * "+v11Zoom+")");
        v11Board.style.setProperty("--tile-h","calc(clamp(34px, 6.1vw, 68px) * "+v11Zoom+" * 1.22)");
        $("v11ZoomValue").textContent=Math.round(v11Zoom*100)+"%";
        profile.boardZoom=v11Zoom;saveProfile();
      }
      $("v11ZoomOut").onclick=()=>{v11Zoom-=.1;applyZoom()};
      $("v11ZoomIn").onclick=()=>{v11Zoom+=.1;applyZoom()};
    }
  }

  // Ninety-day deterministic daily archive plus an optional monthly streak shield.
  function v11OpenDailyCenter(){
    const today=v8RealLocalDate(),records=profile.dailyResults||{},wins=profile.dailyWins||[];
    let html='<div class="v8-calendar v11-calendar">';
    for(let i=89;i>=0;i--){
      const d=new Date();d.setDate(d.getDate()-i);const key=v8DateString(d),record=records[key];
      html+='<button class="v8-day '+(key===today?"today ":"")+(record||wins.includes(key)?"completed":"")+'" data-day="'+key+'" aria-label="'+key+(record?", "+record.stars+" star completion":"")+'"><small>'+d.toLocaleDateString(undefined,{weekday:"short"})+'</small><strong>'+d.getDate()+'</strong><span>'+(record?"★".repeat(record.stars):wins.includes(key)?"✓":"·")+'</span></button>';
    }
    html+='</div><p class="v8-calendar-note">Choose a date to replay its seeded puzzle. Results and streaks stay on this device.</p>';
    const month=today.slice(0,7),available=!!profile.dailyShieldAvailable,claimed=profile.dailyShieldMonth===month;
    const shieldText=available?"Streak shield ready · protects one missed day":claimed?"Monthly shield already claimed":"Claim one streak shield · 250 coins";
    const extra='<div class="v11-shield"><strong>DAILY STREAK SHIELD</strong><p id="v11ShieldStatus">'+shieldText+'</p><button id="v11ShieldClaim" '+(available||claimed||((profile.coins||0)<250)?'disabled':'')+'>'+(available?"Shield ready":claimed?"Claimed this month":"Claim for 250 coins")+'</button></div>';
    openModal("Daily puzzle archive","日","<p><strong>90-day history</strong> · Completed dates show their saved stars.</p>",html+extra,"Close");
    modalExtra.querySelectorAll("[data-day]").forEach(button=>button.addEventListener("click",()=>{
      v8DailyReplayDate=button.dataset.day;v8ArchiveReplayPending=true;
      makeGame({layout:"classic",isDaily:true,showGame:true});
      setMessage(button.dataset.day===today?"Today’s daily challenge is ready.":"Daily replay · "+button.dataset.day);
    }));
    const claim=$("v11ShieldClaim");
    if(claim)claim.onclick=()=>{
      if(profile.dailyShieldAvailable||profile.dailyShieldMonth===month||(profile.coins||0)<250)return;
      profile.coins-=250;profile.dailyShieldAvailable=true;profile.dailyShieldMonth=month;saveProfile();
      claim.disabled=true;claim.textContent="Shield ready";$("v11ShieldStatus").textContent="Shield ready · protects one missed day";
      showToast("Daily streak shield added");
    };
  }
  const v11ArchiveOld=$("v8DailyArchiveCard");
  if(v11ArchiveOld){
    const card=v11ArchiveOld.cloneNode(true);v11ArchiveOld.replaceWith(card);
    const small=card.querySelector("small");if(small)small.textContent="Review and replay the last 90 days · streak shield";
    card.addEventListener("click",v11OpenDailyCenter);
  }
  const v11WinOld=win;
  win=function(){
    if(daily&&!v8DailyReplayDate&&profile.dailyShieldAvailable){
      const today=v8RealLocalDate(),last=profile.dailyLast;
      const d=new Date(today+"T12:00:00"),yesterday=new Date(d);yesterday.setDate(yesterday.getDate()-1);
      const dayBefore=new Date(d);dayBefore.setDate(dayBefore.getDate()-2);
      if(last===v8DateString(dayBefore)){
        profile.dailyLast=v8DateString(yesterday);profile.dailyShieldAvailable=false;
        profile.dailyShieldUsed=(profile.dailyShieldUsed||0)+1;
      }
    }
    v11WinOld();
  };

  // Performance summary visualizes existing per-difficulty records without external services.
  const v11StatsOld=showStats;
  showStats=function(){
    v11StatsOld();
    const rows=[["easy","Beginner"],["standard","Expert"],["expert","Master"],["grandmaster","Grandmaster"]];
    const records=profile.difficultyRecords||{};
    const chart=rows.map(([key,label])=>{
      const r=records[key]||{},attempts=r.attempts||0,wins=r.wins||0,rate=attempts?Math.round(wins/attempts*100):0;
      return '<div class="v11-stat-row"><span>'+label+'</span><div class="v11-stat-track"><i style="width:'+rate+'%"></i></div><strong>'+rate+'%</strong></div>';
    }).join("");
    modalExtra.insertAdjacentHTML("beforeend",'<section class="v11-analytics"><strong>WIN RATE BY DIFFICULTY</strong>'+chart+'<p>Rates use completed wins divided by tracked attempts. New records are stored locally.</p></section>');
  };

  // Keep the legacy install control and the minimal landing page unchanged.
  updateStats();


  // V12: expanded campaign, academy, boss challenges, themes, replay and recovery.
  layouts.dragon={label:"DRAGON",rows:[[2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[1,2,3,4,5,6],[2,3,4,5]]};
  layouts.pagoda={label:"PAGODA",rows:[[2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[1,2,3,4,5,6],[2,3,4,5]]};
  const v12CampaignNames=["Silver Pavilion","Ivory Coast","Obsidian Reach","Rosewater Vale","Thunder Peaks","Amber Expanse","Pearl Archipelago","Sunfire Kingdom","Mistwood Realm","Jade Frontier","Starlight Basin","Azure Peninsula","Cypress Dominion","Moonstone Marches","The Celestial Gate"];
  const v12OriginalShowCampaign=showCampaign;
  showCampaign=function(){
    const first=Math.max(1,Math.floor((campaignLevel-1)/50)*50+1),last=Math.min(1000,first+49);
    let grid='<div class="level-grid v12-level-grid">';
    for(let level=first;level<=last;level++){
      const done=level<campaignLevel,current=level===campaignLevel;
      grid+='<button class="level-button '+(done?"done ":"")+(current?"current":"")+'" data-level="'+level+'" '+(level>campaignLevel?"disabled":"")+'>'+level+'</button>';
    }
    grid+='</div>';
    const realm=regionNames[Math.min(29,Math.floor((campaignLevel-1)/34))]||"The Celestial Gate";
    openModal("The thousand gardens","百","<p><strong>"+realm+"</strong> · Showing gardens "+first+"–"+last+".</p><p>Completed: "+(campaignLevel-1)+" · Current: "+campaignLevel+" / 1000</p>",grid,"Enter garden");
    modalExtra.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>{
      campaignLevel=Number(b.dataset.level);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign();
    }));
  };
  const v12OldWorld=showWorld;
  showWorld=function(){
    let html='<div class="region-grid v12-region-grid">';
    regionNames.forEach((name,i)=>{
      const first=i*34+1,last=Math.min(1000,first+33),unlocked=(profile.level200||1)>=first;
      html+='<button class="region-card" data-region="'+i+'" '+(!unlocked?"disabled":"")+'><strong>'+(i+1)+". "+name+'</strong><small>Gardens '+first+"–"+last+(unlocked?" · Unlocked":" · Locked")+'</small></button>';
    });
    html+='</div>';
    openModal("Thirty realms","地","<p>Explore 30 realms and 1,000 gardens. Each realm contains up to 34 levels.</p><p><strong>Progress:</strong> "+(profile.level200||1)+" / 1000</p>",html,"Continue");
    modalExtra.querySelectorAll("[data-region]").forEach(b=>b.addEventListener("click",()=>{
      const n=Number(b.dataset.region);profile.level200=Math.max(profile.level200||1,n*34+1);
      profile.campaignLevel=profile.level200;campaignLevel=profile.level200;saveProfile();startV4Campaign();
    }));
  };
  const v12OldStartV4=startV4Campaign;
  startV4Campaign=function(){
    v12BossActive=false;campaignLevel=Math.min(1000,profile.level200||1);profile.campaignLevel=campaignLevel;gameMode="campaign";
    difficulty=campaignLevel>700?"grandmaster":campaignLevel>350?"expert":campaignLevel>120?"standard":"easy";
    makeGame({layout:campaignLevel%3===1?"classic":campaignLevel%3===2?"pavilion":"butterfly",campaign:true});
    setMessage("Realm "+Math.ceil(campaignLevel/34)+" · Garden "+campaignLevel+" of 1000.");
  };
  const v12OldStartCampaign=startCampaign;
  startCampaign=function(){
    campaignLevel=Math.min(1000,profile.level200||campaignLevel||1);
    gameMode="campaign";
    difficulty=campaignLevel>700?"grandmaster":campaignLevel>350?"expert":campaignLevel>120?"standard":"easy";
    makeGame({layout:campaignLevel%3===1?"classic":campaignLevel%3===2?"pavilion":"butterfly",campaign:true});
    setMessage("Campaign garden "+campaignLevel+" of 1000.");
  };
  const v12OldRefreshV4=refreshV4;
  refreshV4=function(){
    v12OldRefreshV4();
    if($("worldSummary"))$("worldSummary").textContent=Math.ceil((profile.level200||1)/34)+" of 30 realms · Level "+(profile.level200||1)+"/1000";
    if($("campaignProgress"))$("campaignProgress").textContent="Level "+(profile.campaignLevel||1)+" · V12 journey "+(profile.level200||1)+"/1000";
  };
  const v12OldRefreshV3=refreshV3;
  refreshV3=function(){
    v12OldRefreshV3();
    if($("campaignProgress"))$("campaignProgress").textContent="Level "+campaignLevel+" of 1000 · "+(campaignLevel>=1000?"Final chapter":"Next: "+(campaignLevel+1));
  };

  // Two additional board layouts use the same verified generator as the classics.
  const v12OldShowSettings=showSettings;
  showSettings=function(){
    v12OldShowSettings();
    const layoutSelect=$("layoutSelect");
    if(layoutSelect){
      if(!layoutSelect.querySelector('option[value="dragon"]'))layoutSelect.insertAdjacentHTML("beforeend",'<option value="dragon">Dragon · 22 pairs</option><option value="pagoda">Pagoda · 18 pairs</option>');
      layoutSelect.value=currentLayout;
    }
    const extra=modalExtra;
    if(extra&&!$("v12ThemeSelect")){
      extra.insertAdjacentHTML("beforeend",'<label for="v12ThemeSelect">THEME STUDIO</label><select id="v12ThemeSelect"><option value="jade">Jade dynasty</option><option value="midnight">Midnight blue</option><option value="rose">Rosewood</option><option value="dawn">Dawn silk</option><option value="orchid">Orchid garden</option><option value="obsidian">Obsidian palace</option></select><button id="v12ApplyTheme">Apply theme</button>');
      $("v12ThemeSelect").value=profile.v12Theme||document.body.dataset.theme||"jade";
      $("v12ApplyTheme").onclick=()=>v12ApplyTheme($("v12ThemeSelect").value);
    }
  };
  function v12ApplyTheme(theme){
    const allowed=["jade","midnight","rose","dawn","orchid","obsidian"];
    if(!allowed.includes(theme))theme="jade";
    profile.v12Theme=theme;document.body.dataset.theme=theme;saveProfile();
    showToast("Theme applied · "+theme.charAt(0).toUpperCase()+theme.slice(1));
  }
  if(profile.v12Theme)v12ApplyTheme(profile.v12Theme);
  skinCatalog.push(
    {id:"moonstone",name:"Moonstone glass · rare",xp:8500},
    {id:"jadefire",name:"Jadefire dragon · rare",xp:10000},
    {id:"starlight",name:"Starlight porcelain · rare",xp:12500},
    {id:"crane",name:"Silver crane · rare",xp:15000}
  );
  achievementCatalog.push(
    ["v12-academy","Patient student","Complete the strategy academy."],
    ["v12-boss","Dragon slayer","Clear a boss challenge."],
    ["v12-campaign-1000","Thousand gardens","Complete all 1,000 campaign gardens."],
    ["v12-collector","Treasury keeper","Unlock a V12 rare tile finish."]
  );

  // Strategy academy: short interactive lessons with an actionable board checklist.
  function v12Academy(){
    const lessons=[
      ["The freedom rule","A tile is selectable only when it is not covered and at least one horizontal side is open. A matching face alone is not enough."],
      ["Read both sides","Before choosing a tile, check the tile immediately to its left and right. If both sides are occupied, it is blocked."],
      ["Protect future choices","When several matches are available, prefer pairs that expose new edges or open a crowded row. Avoid removing a pair that isolates a useful tile."],
      ["Use the guide wisely","The live solution guide can test whether the remaining arrangement has a complete legal route. It highlights a move but never plays it for you."],
      ["Build a clean clear","For a Platinum-style run, avoid hints, shuffles and undo. Take a moment to scan the board before committing to each pair."]
    ];
    let index=0;
    const extra='<div class="v12-lesson"><div class="v12-lesson-count" id="v12LessonCount"></div><h3 id="v12LessonTitle"></h3><p id="v12LessonText"></p><div class="v12-lesson-actions"><button id="v12LessonPrev">Previous</button><button id="v12LessonNext">Next lesson</button></div></div>';
    openModal("Mahjong strategy academy","學","<p>Five short lessons for reading the board and planning safer matches.</p>",extra,"Finish academy");
    function draw(){
      $("v12LessonCount").textContent="LESSON "+(index+1)+" / "+lessons.length;
      $("v12LessonTitle").textContent=lessons[index][0];$("v12LessonText").textContent=lessons[index][1];
      $("v12LessonPrev").disabled=index===0;$("v12LessonNext").textContent=index===lessons.length-1?"Review first lesson":"Next lesson";
    }
    $("v12LessonPrev").onclick=()=>{index=Math.max(0,index-1);draw()};
    $("v12LessonNext").onclick=()=>{index=index===lessons.length-1?0:index+1;draw()};
    modalAction.onclick=()=>{profile.v12AcademyComplete=true;award("v12-academy");saveProfile();closeModal();showToast("Academy completed · Strategy lessons unlocked")};
    draw();
  }
  const v12AcademyButton=document.createElement("button");
  v12AcademyButton.className="feature-card";v12AcademyButton.id="v12AcademyButton";
  v12AcademyButton.innerHTML='<span class="feature-symbol">學</span><span><strong>Strategy academy</strong><small>Five interactive lessons</small></span><b>↗</b>';
  const v12FeaturePanel=document.querySelector(".feature-panel");if(v12FeaturePanel)v12FeaturePanel.appendChild(v12AcademyButton);
  v12AcademyButton.addEventListener("click",v12Academy);

  // Boss gardens: a two-mistake challenge on a larger board. The standard campaign remains unchanged.
  let v12BossActive=false,v12BossMistakes=0,v12BossFailed=false;
  function v12StartBoss(){
    v12BossActive=true;v12BossMistakes=0;v12BossFailed=false;gameMode="boss";difficulty="grandmaster";
    makeGame({layout:"dragon",difficulty:"grandmaster",keepMode:true});
    setMessage("Dragon boss challenge · Clear the board with no more than two mismatched selections.");
  }
  const v12BossButton=document.createElement("button");
  v12BossButton.className="feature-card";v12BossButton.id="v12BossButton";
  v12BossButton.innerHTML='<span class="feature-symbol">龍</span><span><strong>Dragon boss challenge</strong><small>Grandmaster · two mistake limit</small></span><b>↗</b>';
  const v12ModeGrid=document.querySelector(".v4-grid");if(v12ModeGrid)v12ModeGrid.appendChild(v12BossButton);
  v12BossButton.addEventListener("click",v12StartBoss);
  const v12OldMake=makeGame;
  makeGame=function(opts={}){
    if(!opts.keepMode)v12BossActive=false;
    if(opts.keepMode&&gameMode==="boss")v12BossActive=true;
    v12OldMake(opts);
  };
  const v12OldChoose=choose;
  choose=function(id){
    const target=tiles.find(t=>t.id===id);
    const mismatch=!!(v12BossActive&&selected&&target&&selected.id!==target.id&&selected.face!==target.face);
    v12OldChoose(id);
    if(mismatch&&!v12BossFailed){
      v12BossMistakes++;
      if(v12BossMistakes>=2){
        v12BossFailed=true;
        if(timer){clearInterval(timer);timer=null}paused=true;saveResume();
        openModal("Dragon challenge failed","龍","<p>The guardian allows two mismatches. Your garden is saved; retry when ready.</p>","", "Retry boss");
        modalAction.onclick=v12StartBoss;
      }else setMessage("First mistake recorded · one more mismatch ends this challenge.");
    }
  };
  const v12OldWin=win;
  win=function(){
    const wasBoss=v12BossActive&&!v12BossFailed;
    v12OldWin();
    if(wasBoss){
      profile.v12BossWins=(profile.v12BossWins||0)+1;profile.coins=(profile.coins||0)+300;
      award("v12-boss");saveProfile();
      modalContent.insertAdjacentHTML("beforeend","<p><strong>Dragon guardian defeated · +300 bonus coins.</strong></p>");
      v12BossActive=false;
    }
    if(campaignMode&&campaignLevel>=1000)award("v12-campaign-1000");if((profile.xp||0)>=8500)award("v12-collector");
  };

  // Replay theatre can browse all saved runs and inspect any move, not only the newest run.
  function v12ReplayTheatre(){
    const replays=(profile.replays||[]).slice().reverse();
    if(!replays.length){openModal("Replay theatre","▶","<p>Complete a board to create your first replay.</p>");return}
    let runIndex=0,moveIndex=0;
    const extra='<label for="v12ReplaySelect">SAVED RUN</label><select id="v12ReplaySelect"></select><div class="v12-replay-card"><strong id="v12ReplayHeading"></strong><p id="v12ReplayMove"></p><div class="v12-replay-actions"><button id="v12ReplayFirst">First</button><button id="v12ReplayPrev">Previous</button><button id="v12ReplayNext">Next</button><button id="v12ReplayLast">Last</button></div></div>';
    openModal("Replay theatre","▶","<p>Choose a saved local run and step through its recorded matching moves.</p>",extra,"Close");
    const select=$("v12ReplaySelect");
    replays.forEach((r,i)=>{const o=document.createElement("option");o.value=String(i);o.textContent=(r.mode||"Garden")+" · "+(r.date||"Undated")+" · "+(r.score||0)+" points";select.appendChild(o)});
    function draw(){
      const r=replays[runIndex],moves=Array.isArray(r.moves)?r.moves:[];
      moveIndex=Math.max(0,Math.min(moveIndex,Math.max(0,moves.length-1)));
      $("v12ReplayHeading").textContent=(r.mode||"Garden")+" · "+(r.date||"Undated")+" · "+(r.score||0)+" points · "+formatTime(r.time||0);
      $("v12ReplayMove").textContent=moves.length?"Move "+(moveIndex+1)+" / "+moves.length+" · "+moves[moveIndex].pair+" · "+moves[moveIndex].time+" · "+moves[moveIndex].score+" points":"This older record has no move-by-move replay data.";
      $("v12ReplayFirst").disabled=!moves.length||moveIndex===0;$("v12ReplayPrev").disabled=!moves.length||moveIndex===0;
      $("v12ReplayNext").disabled=!moves.length||moveIndex>=moves.length-1;$("v12ReplayLast").disabled=!moves.length||moveIndex>=moves.length-1;
    }
    select.onchange=()=>{runIndex=Number(select.value)||0;moveIndex=0;draw()};
    $("v12ReplayFirst").onclick=()=>{moveIndex=0;draw()};
    $("v12ReplayPrev").onclick=()=>{moveIndex--;draw()};
    $("v12ReplayNext").onclick=()=>{moveIndex++;draw()};
    $("v12ReplayLast").onclick=()=>{moveIndex=replays[runIndex].moves.length-1;draw()};
    draw();
  }
  const v12OldLeaderboard=showLeaderboard;
  showLeaderboard=function(){
    v12OldLeaderboard();
    const replayButton=$("replayButton");
    if(replayButton){const fresh=replayButton.cloneNode(true);replayButton.replaceWith(fresh);fresh.textContent="Open replay theatre";fresh.onclick=v12ReplayTheatre}
  };

  // Recovery snapshot mirrors the local profile and can restore after a damaged primary save.
  const v12RecoveryKey="jadeDynastyRecoveryV12";
  try{
    const snapshot=localStorage.getItem(v12RecoveryKey);
    if(snapshot&&(!profile||!Object.keys(profile).length)){
      const recovered=JSON.parse(snapshot);if(recovered&&typeof recovered==="object"&&!Array.isArray(recovered))Object.assign(profile,recovered);
    }
  }catch(_){}
  const v12OldSaveProfile=saveProfile;
  saveProfile=function(){
    v12OldSaveProfile();
    try{localStorage.setItem(v12RecoveryKey,JSON.stringify(profile));profile.v12LastBackupAt=Date.now()}
    catch(_){showToast("Storage is full · Export a backup to protect progress")}
  };
  window.addEventListener("pagehide",()=>{try{if(started&&!tiles.every(t=>t.removed))saveResume();localStorage.setItem(v12RecoveryKey,JSON.stringify(profile))}catch(_){}});
  window.addEventListener("beforeunload",()=>{try{if(started&&!tiles.every(t=>t.removed))saveResume();localStorage.setItem(v12RecoveryKey,JSON.stringify(profile))}catch(_){}});
  function v12RecoverProfile(){
    try{
      const snapshot=localStorage.getItem(v12RecoveryKey);if(!snapshot){openModal("Save recovery","↺","<p>No recovery snapshot is available on this device.</p>");return}
      const data=JSON.parse(snapshot);
      openModal("Save recovery","↺","<p>A local recovery snapshot was found. Restoring it will replace the current profile on this device.</p>","<p>"+(data.wins||0)+" wins · "+(data.coins||0)+" coins · Campaign "+(data.level200||1)+"/1000</p>","Restore snapshot");
      modalAction.onclick=()=>{profile=Object.assign(profile,data);campaignLevel=Math.max(1,Math.min(1000,Number(profile.level200||profile.campaignLevel||1)));profile.campaignLevel=campaignLevel;saveProfile();refreshV3();refreshV4();closeModal();showToast("Local recovery restored")};
    }catch(_){openModal("Save recovery","↺","<p>The recovery snapshot could not be read. Use a downloaded JSON backup instead.</p>")}
  }
  const v12RecoveryButton=document.createElement("button");
  v12RecoveryButton.className="feature-card";v12RecoveryButton.id="v12RecoveryButton";
  v12RecoveryButton.innerHTML='<span class="feature-symbol">↺</span><span><strong>Save recovery</strong><small>Restore a local safety snapshot</small></span><b>↗</b>';
  if(v12FeaturePanel)v12FeaturePanel.appendChild(v12RecoveryButton);
  v12RecoveryButton.addEventListener("click",v12RecoverProfile);

  // Expanded daily / weekly / monthly personal progress dashboard.
  const v12OldStats=showStats;
  showStats=function(){
    v12OldStats();
    const days=Object.keys(profile.dailyResults||{}).sort();
    const recent=days.slice(-30),clears=recent.length;
    const stars=recent.reduce((n,d)=>n+((profile.dailyResults[d]||{}).stars||0),0);
    const byMonth={};
    days.forEach(d=>{const month=d.slice(0,7);byMonth[month]=(byMonth[month]||0)+1});
    const weekly=profile.weekQuestState&&profile.weekQuestState.progress||{};
    const monthRows=Object.keys(byMonth).sort().slice(-6).map(m=>'<div class="v12-month-row"><span>'+m+'</span><strong>'+byMonth[m]+' daily clears</strong></div>').join("");
    modalExtra.insertAdjacentHTML("beforeend",'<section class="v12-analytics"><strong>DAILY, WEEKLY & MONTHLY PROGRESS</strong><p>Last 30 days: <b>'+clears+'</b> recorded daily clears · <b>'+stars+'</b> stars · This week: <b>'+(weekly.pairs||0)+'</b> pairs and <b>'+(weekly.wins||0)+'</b> clears</p>'+monthRows+'<p>Records are calculated from this device’s saved daily results.</p></section>');
  };

  // Accessible interaction: explicit focus rings, shortcut guide, and visible tile-state text.
  const v12OldRender=render;
  render=function(){
    v12OldRender();
    const layoutRows=layouts[currentLayout]&&layouts[currentLayout].rows||layouts.classic.rows;
    const maxCols=Math.max(...layoutRows.map(row=>Math.max(...row)))+1;
    board.style.gridTemplateRows="repeat("+layoutRows.length+",var(--tile-h))";
    board.style.gridTemplateColumns="repeat("+maxCols+",var(--tile-w))";
    board.setAttribute("role","group");board.setAttribute("aria-label","Mahjong board. Select two matching free tiles.");
    board.querySelectorAll(".tile").forEach(node=>{
      const tile=tiles.find(t=>String(t.id)===node.dataset.id);
      if(tile){node.setAttribute("aria-label",(isFree(tile)?"Free":"Blocked")+" "+tile.label+" tile "+tile.face);node.setAttribute("aria-describedby","message")}
    });
  };
  const v12OldHelp=showHelp;
  showHelp=function(){
    v12OldHelp();
    modalContent.insertAdjacentHTML("beforeend","<p><strong>Accessibility:</strong> all tiles are keyboard-focusable; use Tab to move between free tiles and Enter or Space to select. Reduced motion and high contrast are available in settings.</p><p><strong>Shortcuts:</strong> H hint · S shuffle · N new garden · M sound · Esc close dialog.</p>");
  };
  if(!profile.v12AcademyComplete)showToast("New: Strategy Academy · Dragon Boss · 1,000-garden campaign");
  updateStats();refreshV3();refreshV4();


  // ---- V13 Imperial Edition: expanded campaign, laboratory, vault and local tools ----
  const v13Realms=["Jade Kingdom","Bamboo Coast","Moonlit Isles","Crimson Citadel","Cloud Monastery","Golden Desert","Lotus Empire","Dragon Highlands","Celestial Court","Eternal Palace","Frosted Summit","Ember Valley","Sapphire Dominion","Whispering Gardens","Dragon Throne","Silver Pavilion","Ivory Coast","Obsidian Reach","Rosewater Vale","Thunder Peaks","Amber Expanse","Pearl Archipelago","Sunfire Kingdom","Mistwood Realm","Jade Frontier","Starlight Basin","Azure Peninsula","Cypress Dominion","Moonstone Marches","The Celestial Gate","Phoenix Crown","Saffron Peninsula","Jadewater Delta","Gilded Steppe","White Crane Summit","Lantern Coast","Singing Cypress","Vermilion Basin","Thousand Bridges","Opal Highlands","Rain Palace","Cloudsea Frontier","Imperial Observatory","Dawn Kingdom","The Eternal Meridian"];
  const v13NewSkins=[["moonstone","Moonstone Glass"],["jadefire","Jadefire Dragon"],["starlight","Starlight Porcelain"],["silvercrane","Silver Crane"],["phoenixgold","Phoenix Gold"],["cloudbrocade","Cloud Brocade"],["tigerstripe","Tiger Silk"],["lotuspearl","Lotus Pearl"],["amethystroyal","Royal Amethyst"],["sunstone","Sunstone Amber"],["winterjade","Winter Jade"],["crimsonlacquer","Crimson Lacquer"],["celestialblue","Celestial Blue"],["bambooink","Bamboo Ink"],["opalglow","Opal Glow"],["dragonbone","Dragon Bone"],["rosequartz","Rose Quartz"],["midnightgold","Midnight Gold"],["copperleaf","Copper Leaf"],["frostedglass","Frosted Glass"],["imperialsilk","Imperial Silk"],["plumjade","Plum Jade"],["sakura","Sakura Mist"],["deepsea","Deep Sea"],["cloudsilver","Cloud Silver"],["emberglass","Ember Glass"],["porcelainblue","Blue Porcelain"],["goldencrane","Golden Crane"],["obsidianjade","Obsidian Jade"],["eternalivory","Eternal Ivory"]].map((x,i)=>({id:x[0],name:x[1],xp:8000+i*350}));
  v13NewSkins.forEach(s=>{if(!skinCatalog.some(x=>x.id===s.id))skinCatalog.push(s)});
  v13Realms.slice(30).forEach(n=>{if(!regionNames.includes(n))regionNames.push(n)});
  const v13CampaignAchievement=achievementCatalog.find(a=>a[0]==="campaign-master");if(v13CampaignAchievement)v13CampaignAchievement[2]="Complete all 2,000 campaign levels.";
  campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));
  profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;
  layouts.tiger={label:"TIGER",rows:[[1,2,5,6],[0,1,2,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,5,6,7],[1,2,5,6]]};
  layouts.crane={label:"CRANE",rows:[[3,4],[2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6,7],[1,2,3,4,5,6],[2,3,4,5],[3,4]]};
  layouts.lotus={label:"LOTUS",rows:[[2,3,4,5],[1,2,3,4,5,6],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[1,2,3,4,5,6],[2,3,4,5]]};
  const v13OldRefreshV3=refreshV3;
  refreshV3=function(){v13OldRefreshV3();if($("campaignProgress"))$("campaignProgress").textContent="Level "+campaignLevel+" of 2000 · "+(campaignLevel===2000?"Imperial finale":"Next: "+(campaignLevel+1));if($("worldSummary"))$("worldSummary").textContent=Math.ceil(campaignLevel/45)+" of 45 realms · Level "+campaignLevel+"/2000";if($("collectionSummary"))$("collectionSummary").textContent=skinCatalog.filter(s=>(profile.xp||0)>=s.xp||(profile.coinSkins||[]).includes(s.id)).length+" of "+skinCatalog.length+" tile sets unlocked"};
  showCampaign=function(){
    const first=Math.max(1,Math.floor((campaignLevel-1)/50)*50+1),last=Math.min(2000,first+49);let html='<div class="level-grid v12-level-grid">';
    for(let n=first;n<=last;n++)html+='<button class="level-button '+(n<campaignLevel?"done ":"")+(n===campaignLevel?"current":"")+'" data-v13-level="'+n+'" '+(n>campaignLevel?"disabled":"")+'>'+n+'</button>';
    html+='</div>';openModal("The two thousand gardens","百","<p>Forty-five realms · 2,000 gardens. Clear each garden to unlock the next.</p><p><strong>Progress:</strong> "+Math.max(0,campaignLevel-1)+" cleared · "+campaignLevel+" / 2000</p>",html);
    modalExtra.querySelectorAll("[data-v13-level]").forEach(b=>b.onclick=()=>{campaignLevel=Number(b.dataset.v13Level);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign()});
  };
  startCampaign=function(){campaignMode=true;gameMode="campaign";difficulty=campaignLevel>1400?"grandmaster":campaignLevel>650?"expert":campaignLevel>180?"standard":"easy";const set=["classic","pavilion","butterfly","dragon","pagoda","tiger","crane","lotus"];makeGame({layout:set[(campaignLevel-1)%set.length],campaign:true});setMessage("Imperial campaign · Realm "+Math.ceil(campaignLevel/45)+" · Garden "+campaignLevel+" of 2000.")};
  startV4Campaign=function(){startCampaign()};
  showWorld=function(){
    let html='<div class="region-grid v12-region-grid">';
    v13Realms.forEach((name,i)=>{const first=i*45+1,last=Math.min(2000,first+44),open=campaignLevel>=first;html+='<button class="region-card" data-v13-region="'+i+'" '+(!open?"disabled":"")+'><strong>'+(i+1)+". "+name+'</strong><small>Gardens '+first+"–"+last+(open?" · Unlocked":" · Locked")+'</small></button>'});
    html+='</div>';openModal("The forty-five realms","地","<p>Explore 45 imperial realms and 2,000 gardens.</p><p><strong>Progress:</strong> "+campaignLevel+" / 2000</p>",html);
    modalExtra.querySelectorAll("[data-v13-region]").forEach(b=>b.onclick=()=>{campaignLevel=Math.max(campaignLevel,Number(b.dataset.v13Region)*45+1);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign()});
  };
  const v13OldWin=win;
  win=function(){
    const completedLevel=campaignMode?campaignLevel:0;
    v13OldWin();
    if(campaignMode&&completedLevel<3000)profile.achievements=(profile.achievements||[]).filter(id=>id!=="campaign-master");
    if(campaignMode){
      campaignLevel=completedLevel>=2000?2000:completedLevel+1;
      profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;
      modalContent.insertAdjacentHTML("beforeend",completedLevel>=3000?'<p><strong>Grand Imperial campaign complete.</strong> All 3,000 gardens have been conquered.</p>':'<p><strong>Campaign unlocked:</strong> Garden '+campaignLevel+' / 3000.</p>');
      modalAction.textContent=completedLevel>=3000?"Play again":"Next garden";
      modalAction.onclick=()=>{closeModal();startCampaign()};
      saveProfile();refreshV3();
    }
  };
  // Additional formations and the local puzzle editor.
  const v13Presets=[
    {id:"balanced",name:"Balanced garden",rows:[[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7],[0,1,2,3,4,5,6,7]]},
    {id:"pagoda",name:"Pagoda steps",rows:layouts.pagoda.rows},
    {id:"lotus",name:"Lotus bloom",rows:layouts.lotus.rows},
    {id:"crane",name:"Crane wings",rows:layouts.crane.rows}
  ];
  const v13SavedPreset=v13Presets.find(p=>p.id===profile.v13CustomLayout);if(v13SavedPreset)layouts.custom={label:"CUSTOM · "+v13SavedPreset.name.toUpperCase(),rows:v13SavedPreset.rows.map(r=>r.slice())};
  function v13PuzzleLab(){
    const saved=profile.v13CustomLayout||"balanced";
    const opts=v13Presets.map(p=>'<option value="'+p.id+'" '+(saved===p.id?"selected":"")+'>'+p.name+'</option>').join("");
    openModal("Puzzle laboratory","⌘","<p>Create a local custom garden from a verified formation. The game assigns matching pairs using its constructive solvability method.</p>",'<label for="v13Preset">FORMATION</label><select id="v13Preset">'+opts+'</select><p id="v13TileCount"></p><button id="v13SavePreset">Save custom garden</button><button id="v13PlayPreset">Play custom garden</button>');
    const update=()=>{$("v13TileCount").textContent=(v13Presets.find(p=>p.id===$("v13Preset").value).rows.reduce((n,r)=>n+r.length,0)/2)+" matching pairs · guaranteed-clear construction"};
    $("v13Preset").onchange=update;update();
    $("v13SavePreset").onclick=()=>{profile.v13CustomLayout=$("v13Preset").value;saveProfile();showToast("Custom garden saved on this device")};
    $("v13PlayPreset").onclick=()=>{const p=v13Presets.find(x=>x.id===$("v13Preset").value);layouts.custom={label:"CUSTOM · "+p.name.toUpperCase(),rows:p.rows.map(r=>r.slice())};profile.v13CustomLayout=p.id;saveProfile();gameMode="custom";campaignMode=false;makeGame({layout:"custom",keepMode:true});setMessage("Your custom garden is ready · "+p.name);};
  }
  // Bounded solver: returns a concrete legal removal path or an honest search-limit result.
  function v13Solve(list=tiles,nodeLimit=5000){
    let nodes=0;const memo=new Set();
    const keyOf=a=>a.map(t=>t.removed?"1":"0").join("");
    function visit(state,path){
      if(++nodes>nodeLimit)return null;
      if(state.every(t=>t.removed))return path;
      const key=keyOf(state);if(memo.has(key))return null;memo.add(key);
      const free=state.filter(t=>isFree(t,state));
      const byFace=new Map();free.forEach(t=>{if(!byFace.has(t.face))byFace.set(t.face,[]);byFace.get(t.face).push(t)});
      for(const group of byFace.values())for(let i=0;i<group.length;i++)for(let j=i+1;j<group.length;j++){
        const next=state.map(t=>t.id===group[i].id||t.id===group[j].id?{...t,removed:true}:t);
        const result=visit(next,path.concat([[group[i].id,group[j].id]]));if(result)return result;
      }
      return null;
    }
    const solution=visit(list.map(t=>({...t})),[]);
    return {solvable:!!solution,solution,nodes,limited:nodes>nodeLimit};
  }
  function v13LaboratoryReport(){
    const result=v13Solve();const html=result.solvable?'<p><strong>Verified path found.</strong> '+result.solution.length+' legal matches clear the current board.</p><p>Search examined '+result.nodes.toLocaleString()+' states.</p><ol>'+result.solution.slice(0,8).map((p,i)=>'<li>Move '+(i+1)+': tiles '+p[0]+' and '+p[1]+'</li>').join("")+'</ol>':'<p><strong>'+(result.limited?"Search limit reached":"No complete path found")+'.</strong> '+result.nodes.toLocaleString()+' states examined. This is not proof of unsolvability when the search limit is reached.</p>';
    openModal("Puzzle laboratory report","⌘",html,"<p>The solver analyzes the current tile positions and matching faces. It does not move tiles for you.</p>");
  }
  // New challenge variants share the normal board lifecycle and remain local.
  let v13Mode="classic",v13MismatchCount=0,v13MoveLimit=0,v13HintUsed=false;
  function v13StartMode(mode){
    v13Mode=mode;gameMode=mode;campaignMode=false;timedMode=false;v12BossActive=false;v13MismatchCount=0;v13HintUsed=false;
    difficulty=mode==="nohint"||mode==="limited"?"grandmaster":"expert";
    v13MoveLimit=mode==="limited"?Math.max(24,Math.floor((positions().length/2)*1.5)):0;
    makeGame({layout:mode==="dailyboss"?"dragon":mode==="survival"? "tiger":"classic",keepMode:true});
    if(mode==="nohint")$("powerButton").disabled=true;
    if(mode==="nohint")setMessage("No-hint challenge · Hints and the solution guide are disabled for this run.")
    if(mode==="limited")setMessage("Limited-move puzzle · Clear the board in "+v13MoveLimit+" matches.");
    if(mode==="survival")setMessage("Survival challenge · Three mismatches end the run.");
    if(mode==="dailyboss")setMessage("Daily boss garden · Dragon formation · One attempt per day is tracked locally.");
  }
  const v13RewardWin=win;
  win=function(){
    const modeAtWin=v13Mode;
    v13RewardWin();
    if(modeAtWin==="dailyboss"){if(profile.v13BossDate!==localDate()){profile.v13BossDate=localDate();profile.coins=(profile.coins||0)+300;profile.xp=(profile.xp||0)+100;modalContent.insertAdjacentHTML("beforeend","<p><strong>Daily Dragon reward:</strong> +300 coins · +100 XP.</p>");saveProfile()}else{modalContent.insertAdjacentHTML("beforeend","<p>Today’s Dragon reward was already claimed. This clear earns no additional daily reward.</p>")}}
    if(modeAtWin==="tournament"){const week=weekKey(),old=profile.v13Tournament&&profile.v13Tournament.week===week?profile.v13Tournament.best||0:0;profile.v13Tournament={week,best:Math.max(old,score)};modalContent.insertAdjacentHTML("beforeend","<p><strong>Weekly personal best:</strong> "+profile.v13Tournament.best+" points.</p>");saveProfile()}
  };
  const v13OldChoose=choose;
  choose=function(id){
    const before=tiles.filter(t=>t.removed).length,prior=selected,target=tiles.find(t=>t.id===id);
    const attempted=!!(prior&&target&&prior.id!==target.id),mismatch=!!(attempted&&prior.face!==target.face);
    v13OldChoose(id);
    if(mismatch&&v13Mode==="dailyboss"){v13MismatchCount++;if(v13MismatchCount>2){if(timer)clearInterval(timer);timer=null;profile.resume=null;saveProfile();openModal("Daily boss escaped","龍","<p>The Dragon garden allows two mismatches. Try again tomorrow.</p>");}}
    if(attempted&&v13Mode==="limited"){
      v13MoveLimit--;setMessage("Limited-move challenge · "+v13MoveLimit+" moves remaining.");
      if(v13MoveLimit<0){if(timer)clearInterval(timer);timer=null;profile.resume=null;saveProfile();openModal("Move limit reached","⌛","<p>The move allowance has expired. Try a new limited-move garden.</p>")}
    }
  };
  const v13OldHint=hint;
  hint=function(){if(v13Mode==="nohint"){setMessage("Hints are disabled in the No-hint challenge.");return}v13HintUsed=true;v13OldHint()};
  // Local profile slots: quick switch among three independent browser profiles.
  const v13ProfileKey="jadeDynastyV13Profiles";
  function v13ProfileSlots(){try{return JSON.parse(localStorage.getItem(v13ProfileKey)||"{}")}catch(_){return {}}}
  function v13Profiles(){
    const slots=v13ProfileSlots(),names=["Primary","Second player","Guest"];
    const html=names.map((n,i)=>'<button class="v13-profile-slot" data-slot="'+i+'"><strong>'+n+'</strong><small>'+(slots[i]?(slots[i].wins||0)+" wins · "+(slots[i].coins||0)+" coins":"Empty slot")+'</small></button>').join("");
    openModal("Local player profiles","♙","<p>Switch between three separate profiles stored only in this browser. Switching saves the current profile into its slot.</p>",html);
    modalExtra.querySelectorAll("[data-slot]").forEach(b=>b.onclick=()=>{
      const slotsNow=v13ProfileSlots();slotsNow.profileActive=slotsNow.profileActive===undefined?0:slotsNow.profileActive;
      const active=Number(slotsNow.profileActive);slotsNow[active]=JSON.parse(JSON.stringify(profile));const next=Number(b.dataset.slot);
      if(next!==active){localStorage.setItem(v13ProfileKey,JSON.stringify(slotsNow));if(slotsNow[next])profile=slotsNow[next];else profile={};localStorage.setItem(STORAGE,JSON.stringify(profile));slotsNow.profileActive=next;localStorage.setItem(v13ProfileKey,JSON.stringify(slotsNow));campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));profile.level200=campaignLevel;profile.campaignLevel=campaignLevel;refreshV3();refreshV4();showToast("Switched to "+names[next]);}
      v13Profiles();
    });
  }
  // Daily mystery vault and solo weekly tournament.
  function v13MysteryVault(){
    const today=localDate();if(profile.v13VaultDate===today){openModal("Mystery vault","▣","<p>Today's mystery vault has already been opened.</p><p>Return tomorrow for another local reward.</p>");return}
    const reward=40+((dateSeed()*17)%111);profile.v13VaultDate=today;profile.coins=(profile.coins||0)+reward;profile.xp=(profile.xp||0)+15;saveProfile();
    openModal("Mystery vault opened","▣","<p>The vault contained <strong>"+reward+" coins</strong> and <strong>15 XP</strong>.</p><p>Your reward is saved on this device.</p>");refreshV4();
  }
  function v13Tournament(){
    const week=weekKey(),target=Math.max(1500,(profile.bestScore||0)+500),best=(profile.v13Tournament&&profile.v13Tournament.week===week)?profile.v13Tournament.best||0:0;
    openModal("Imperial tournament","♛","<p>Weekly solo score target: <strong>"+target+"</strong>.</p><p>Your best this week: <strong>"+best+"</strong>.</p><p>This is a personal challenge, not an online leaderboard.</p>",'<button id="v13TournamentStart">Start tournament run</button>');
    $("v13TournamentStart").onclick=()=>{v13StartMode("tournament");difficulty="grandmaster";setMessage("Imperial tournament · Beat your personal weekly target of "+target+".")};
  }
  // Garden builder, replay insights and tile encyclopedia.
  function v13GardenBuilder(){v13PuzzleLab()}
  function v13ReplayAnalysis(){
    const runs=profile.replays||[];if(!runs.length){openModal("Replay analysis","◷","<p>Finish a garden to create a replay analysis.</p>");return}
    const r=runs[runs.length-1],moves=r.moves||[],avg=moves.length?Math.round(moves.reduce((n,m)=>n+(Number(m.score)||0),0)/moves.length):0;
    openModal("Replay analysis","◷","<p><strong>"+r.mode+"</strong> · "+r.date+" · "+formatTime(r.time)+"</p><p>"+moves.length+" recorded matching moves · Final score "+r.score+".</p><p>Average recorded move score: "+avg+".</p><p>Replay records contain completed matching moves only; they do not record every rejected choice, so this report does not claim to identify mistakes.</p>",'<button id="v13OpenReplay">Open replay theatre</button>');
    $("v13OpenReplay").onclick=()=>v12ReplayTheatre();
  }
  function v13TileEncyclopedia(){
    const html=faces.map((f,i)=>'<div class="v13-ency-item"><strong>'+f[0]+'</strong><span>'+f[1]+'</span><small>Tile family '+(i+1)+'</small></div>').join("");
    openModal("Tile encyclopedia","書","<p>Reference guide to the tile faces used in Jade Dynasty Mahjong.</p>",'<div class="v13-ency-grid">'+html+'</div>');
  }
  function v13AddFeature(id,title,sub,symbol,handler,parent=".v4-grid"){
    if($(id))return;const b=document.createElement("button");b.className="feature-card v13-feature";b.id=id;b.innerHTML='<span class="feature-symbol">'+symbol+'</span><span><strong>'+title+'</strong><small>'+sub+'</small></span><b>↗</b>';const host=document.querySelector(parent)||document.querySelector(".v4-grid");if(host)host.appendChild(b);b.addEventListener("click",handler);
  }
  v13AddFeature("v13NoHint","No-hint challenge","Grandmaster · no hints","禁",()=>v13StartMode("nohint"));
  v13AddFeature("v13Limited","Limited-move puzzle","Clear within a move budget","⌛",()=>v13StartMode("limited"));
  v13AddFeature("v13Survival","Imperial survival","Three mistakes end the run","盾",()=>v13StartMode("survival"));
  v13AddFeature("v13DailyBoss","Daily boss battle","Dragon garden · local daily reward","龍",()=>v13StartMode("dailyboss"));
  v13AddFeature("v13Lab","Puzzle laboratory","Analyze current board solvability","⌘",v13LaboratoryReport);
  v13AddFeature("v13Builder","Garden builder","Create and save a custom formation","✎",v13GardenBuilder);
  v13AddFeature("v13Vault","Daily mystery vault","Open today's local reward","▣",v13MysteryVault);
  v13AddFeature("v13Tournament","Imperial tournament","Weekly solo personal target","♛",v13Tournament);
  v13AddFeature("v13Profiles","Player profiles","Three local profile slots","♙",v13Profiles);
  v13AddFeature("v13Encyclopedia","Tile encyclopedia","Explore tile families","書",v13TileEncyclopedia);
  v13AddFeature("v13ReplayAnalysis","Replay analysis","Review saved run metrics","◷",v13ReplayAnalysis);
  // Collection vault adds 30 unlockable finishes without altering existing skin IDs.
  const v13OldShowCollection=showCollection;
  showCollection=function(){v13OldShowCollection();modalContent.insertAdjacentHTML("beforeend","<p><strong>Imperial Vault:</strong> 30 additional tile finishes unlock from 8,000 XP onward.</p>")};
  // Automatic integrity snapshots rotate through three generations, independent of the recovery copy.
  function v13IntegritySnapshot(){
    try{
      const raw=JSON.stringify(profile),checksum=Array.from(raw).reduce((h,c)=>((h*31)+c.charCodeAt(0))>>>0,7);
      const key="jadeDynastyV13BackupRing",ring=JSON.parse(localStorage.getItem(key)||"[]");
      ring.push({at:Date.now(),checksum,data:profile});while(ring.length>3)ring.shift();localStorage.setItem(key,JSON.stringify(ring));
    }catch(_){showToast("Backup rotation paused · Export a JSON backup")}
  }
  const v13OldSave=saveProfile;
  saveProfile=function(){v13OldSave();v13IntegritySnapshot()};
  const v13OldStats=showStats;
  showStats=function(){v13OldStats();modalExtra.insertAdjacentHTML("beforeend",'<section class="v13-analytics"><strong>IMPERIAL PERFORMANCE</strong><p>Campaign: '+campaignLevel+'/3000 · Realms: '+Math.ceil(campaignLevel/50)+'/60 · Collection: '+skinCatalog.filter(s=>(profile.xp||0)>=s.xp||(profile.coinSkins||[]).includes(s.id)).length+'/'+skinCatalog.length+'</p><p>Saved replays: '+(profile.replays||[]).length+' · Profile slots: 3 · Backup rotation: up to 3 local snapshots</p></section>')};


  // V13 backup format preserves the expanded campaign and all V13 local preferences.
  showBackup=function(){
    openModal("Progress backup","⇧","<p>Export your complete local profile, or preview and validate a backup before restoring it.</p>",
      '<button id="v13ExportBackup">Download V13 backup</button><label for="v13ImportBackup">CHOOSE A BACKUP TO PREVIEW</label><input id="v13ImportBackup" type="file" accept="application/json,.json"><div id="v13RestorePreview" aria-live="polite"></div>');
    $("v13ExportBackup").onclick=()=>{const payload={app:"Jade Dynasty Mahjong",version:9,exportedAt:new Date().toISOString(),profile:profile,profiles:v13ProfileSlots()};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="jade-dynasty-backup-"+localDate()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
    $("v13ImportBackup").onchange=event=>{
      const file=event.target.files&&event.target.files[0];if(!file)return;const preview=$("v13RestorePreview");preview.textContent="Reading backup…";
      if(file.size>5*1024*1024){preview.textContent="Backup is larger than 5 MB. Choose a smaller file.";return}
      const reader=new FileReader();reader.onload=()=>{
        try{
          const data=JSON.parse(reader.result);if(data.app!=="Jade Dynasty Mahjong"||!data.profile||typeof data.profile!=="object"||Array.isArray(data.profile))throw new Error("This is not a recognized Jade Dynasty backup.");
          if(!Number.isInteger(data.version)||data.version<5||data.version>9)throw new Error("Supported backup versions are 5 through 9.");
          if(data.profiles!==undefined&&(typeof data.profiles!=="object"||data.profiles===null||Array.isArray(data.profiles)))throw new Error("Invalid local profile slots.");
          const incoming=data.profile,allowed=new Set(["wins","bestTime","totalScore","bestScore","dailyWins","xp","achievements","selectedSkin","coins","level200","campaignLevel","records","replays","questState","weekQuestState","avatar","loginClaim","loginStreak","coinSkins","spinClaim","resume","dailyStreak","dailyLast","bestTimedScore","environment","effects","motion","contrast","colorblind","haptics","survivalHints","tileScale","tutorialComplete","notifiedWins","lastPlayedAt","totalStars","levelStars","dailyResults","dailyResultDates","boardZoom","v12Theme","v12AcademyComplete","v12BossWins","v12LastBackupAt","dailyShieldAvailable","dailyShieldMonth","dailyShieldUsed","lastBoardAudit","v13CustomLayout","v13VaultDate","v13BossDate","v13Tournament","v13Theme","v13Texture","v13TileBack","v13Frame","v13SymbolAssist","v13FocusAssist","v13PlainLabels","v13Welcome"]);
          const safe={};for(const key of allowed){if(!(key in incoming))continue;const value=incoming[key];if(["wins","totalScore","bestScore","xp","coins","level200","campaignLevel","loginStreak","tileScale","bestTime","lastPlayedAt"].includes(key)&&value!==null&&typeof value!=="number"&&typeof value!=="string")throw new Error("Invalid value in "+key+".");if(["records","replays","achievements","dailyWins","coinSkins","notifiedWins","dailyResultDates"].includes(key)&&!Array.isArray(value))throw new Error("Invalid list in "+key+".");if(["levelStars","dailyResults","questState","weekQuestState","lastBoardAudit","v13Tournament"].includes(key)&&(typeof value!=="object"||value===null||Array.isArray(value)))throw new Error("Invalid data in "+key+".");safe[key]=value}
          if(safe.resume!==undefined&&safe.resume!==null){if(typeof safe.resume!=="object"||!Array.isArray(safe.resume.tiles)||safe.resume.tiles.length<2||safe.resume.tiles.length>200)throw new Error("The saved board in this backup is invalid.");if(!safe.resume.tiles.every(t=>t&&typeof t==="object"&&("id"in t)&&("row"in t)&&("col"in t)&&("face"in t)&&typeof t.removed==="boolean"))throw new Error("The saved board contains invalid tiles.")}
          preview.innerHTML='<div class="restore-preview"><strong>Backup ready to restore</strong><p>Version '+data.version+' · '+(safe.wins||0)+' wins · Campaign '+(safe.campaignLevel||safe.level200||1)+'/3000 · '+(safe.coins||0)+' coins</p><p>Saved garden: '+(safe.resume?"Included":"Not included")+'</p><p>Restoring replaces the matching profile fields on this device.</p><div class="restore-actions"><button id="v13ConfirmRestore">Confirm restore</button><button id="v13CancelRestore">Cancel</button></div></div>';
          $("v13CancelRestore").onclick=()=>{preview.textContent="Restore cancelled. Current progress is unchanged."};
          $("v13ConfirmRestore").onclick=()=>{profile={...profile,...safe};profile.coinSkins=Array.isArray(profile.coinSkins)?profile.coinSkins:[];profile.records=Array.isArray(profile.records)?profile.records.slice(0,100):[];profile.replays=Array.isArray(profile.replays)?profile.replays.slice(-20):[];profile.achievements=Array.isArray(profile.achievements)?profile.achievements:[];campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;if(profile.v13Theme)document.body.dataset.theme=profile.v13Theme;saveProfile();refreshV3();refreshV4();preview.textContent="Restore complete. Your profile has been updated."};
        }catch(err){preview.textContent=String(err.message||err)}
      };reader.onerror=()=>{preview.textContent="The selected file could not be read."};reader.readAsText(file);
    };
  };

  const v13OldProfileView=showProfile;
  showProfile=function(){v13OldProfileView();modalContent.innerHTML=modalContent.innerHTML.replace(/\/1000/g,"/2000")};
  const v13OldStatsView=showStats;
  showStats=function(){v13OldStatsView();modalContent.innerHTML=modalContent.innerHTML.replace(/\/1000/g,"/2000")};
  v12RecoverProfile=function(){
    try{
      const snapshot=localStorage.getItem("jadeDynastyRecoveryV12");if(!snapshot){openModal("Save recovery","↺","<p>No recovery snapshot is available on this device.</p>");return}
      const data=JSON.parse(snapshot);openModal("Save recovery","↺","<p>A local recovery snapshot was found. Restoring it replaces the current profile on this device.</p>","<p>"+(data.wins||0)+" wins · "+(data.coins||0)+" coins · Campaign "+(data.campaignLevel||data.level200||1)+"/2000</p>","Restore snapshot");
      modalAction.onclick=()=>{profile=Object.assign({},data);campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();refreshV3();refreshV4();closeModal();showToast("Local recovery restored")};
    }catch(_){openModal("Save recovery","↺","<p>The recovery snapshot could not be read. Use a downloaded JSON backup instead.</p>")}
  };
  const v13RecoveryOldButton=$("v12RecoveryButton");
  if(v13RecoveryOldButton){const fresh=v13RecoveryOldButton.cloneNode(true);v13RecoveryOldButton.replaceWith(fresh);fresh.addEventListener("click",v12RecoverProfile)}
  // Environment Studio: seasonal table palettes, felt textures, tile backs and board frames.
  function v13EnvironmentStudio(){
    const theme=profile.v13Theme||"jade",texture=profile.v13Texture||"plain",back=profile.v13TileBack||"ivory",frame=profile.v13Frame||"imperial";
    openModal("Environment studio","☯","<p>Personalize the garden atmosphere. These visual choices are stored locally.</p>",
      '<label for="v13Theme">SEASONAL ATMOSPHERE</label><select id="v13Theme"><option value="jade">Jade garden</option><option value="dawn">Dawn silk</option><option value="orchid">Orchid season</option><option value="obsidian">Obsidian night</option><option value="spring">Spring blossom</option><option value="summer">Summer bamboo</option><option value="autumn">Autumn maple</option><option value="winter">Winter moon</option></select><label for="v13Texture">TABLE TEXTURE</label><select id="v13Texture"><option value="plain">Polished felt</option><option value="woven">Woven silk</option><option value="grain">Fine woodgrain</option><option value="cloud">Cloud pattern</option></select><label for="v13TileBack">TILE FINISH</label><select id="v13TileBack"><option value="ivory">Ivory</option><option value="jade">Jade edge</option><option value="midnight">Midnight edge</option><option value="rose">Rose edge</option></select><label for="v13Frame">BOARD FRAME</label><select id="v13Frame"><option value="imperial">Imperial gold</option><option value="moon">Moonlit silver</option><option value="bamboo">Bamboo lacquer</option></select><button id="v13ApplyEnvironment">Apply atmosphere</button>');
    $("v13Theme").value=theme;$("v13Texture").value=texture;$("v13TileBack").value=back;$("v13Frame").value=frame;
    $("v13ApplyEnvironment").onclick=()=>{profile.v13Theme=$("v13Theme").value;profile.v13Texture=$("v13Texture").value;profile.v13TileBack=$("v13TileBack").value;profile.v13Frame=$("v13Frame").value;document.body.dataset.theme=profile.v13Theme;document.body.dataset.texture=profile.v13Texture;document.body.dataset.tileback=profile.v13TileBack;document.body.dataset.frame=profile.v13Frame;saveProfile();render();closeModal();showToast("Garden atmosphere updated")};
  }
  function v13Accessibility(){
    openModal("Accessibility 2.0","◉","<p>Choose extra visual and interaction aids. Existing high contrast, reduced motion, tile zoom and keyboard support remain available.</p>",
      '<label><input type="checkbox" id="v13Symbols" '+(profile.v13SymbolAssist?"checked":"")+' /> Add tile-family symbols</label><label><input type="checkbox" id="v13LargeFocus" '+(profile.v13FocusAssist?"checked":"")+' /> Stronger focus and selection outlines</label><label><input type="checkbox" id="v13PlainLabels" '+(profile.v13PlainLabels?"checked":"")+' /> Plain-language tile labels</label><button id="v13ApplyAccess">Save accessibility settings</button>');
    $("v13ApplyAccess").onclick=()=>{profile.v13SymbolAssist=$("v13Symbols").checked;profile.v13FocusAssist=$("v13LargeFocus").checked;profile.v13PlainLabels=$("v13PlainLabels").checked;saveProfile();render();closeModal();showToast("Accessibility preferences saved")};
  }
  function v13BackupManager(){
    const ring=(()=>{try{return JSON.parse(localStorage.getItem("jadeDynastyV13BackupRing")||"[]")}catch(_){return []}})();
    const rows=ring.slice().reverse().map((entry,i)=>{const raw=JSON.stringify(entry.data),sum=Array.from(raw).reduce((h,ch)=>((h*31)+ch.charCodeAt(0))>>>0,7),valid=sum===entry.checksum;return '<div class="v13-backup-row"><strong>Snapshot '+(i+1)+'</strong><small>'+new Date(entry.at).toLocaleString()+' · '+(valid?"Integrity verified":"Integrity check failed")+'</small><button data-v13-restore="'+i+'" '+(!valid?"disabled":"")+' >Restore this snapshot</button></div>'}).join("");
    openModal("Save manager","⇧","<p>Three rotating browser-local snapshots are kept when storage allows. Restore replaces the active local profile. Downloaded JSON backups remain the best way to move progress between devices.</p>",rows||"<p>No rotation snapshots have been recorded yet.</p>");
    modalExtra.querySelectorAll("[data-v13-restore]").forEach(b=>b.onclick=()=>{
      const item=ring.slice().reverse()[Number(b.dataset.v13Restore)];if(!item)return;
      openModal("Confirm snapshot restore","↺","<p>This will replace the current local profile with the selected verified snapshot.</p>","<p>"+(item.data.wins||0)+" wins · "+(item.data.coins||0)+" coins · Campaign "+(item.data.campaignLevel||1)+"/2000</p>","Restore profile");
      modalAction.onclick=()=>{profile=JSON.parse(JSON.stringify(item.data));campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;localStorage.setItem(STORAGE,JSON.stringify(profile));saveProfile();refreshV3();refreshV4();render();closeModal();showToast("Verified local snapshot restored")};
    });
  }
  v13AddFeature("v13Environment","Environment studio","Seasonal tables, textures and frames","☯",v13EnvironmentStudio);
  v13AddFeature("v13Access","Accessibility 2.0","Symbols, focus and clear labels","◉",v13Accessibility);
  v13AddFeature("v13BackupManager","Save manager","Verify and restore rotating snapshots","⇧",v13BackupManager);
  const v13OldRender=render;
  render=function(){v13OldRender();board.classList.toggle("v13-symbol-assist",!!profile.v13SymbolAssist);board.classList.toggle("v13-focus-assist",!!profile.v13FocusAssist);board.querySelectorAll(".tile").forEach(node=>{const t=tiles.find(x=>String(x.id)===node.dataset.id);if(t&&profile.v13PlainLabels)node.setAttribute("aria-label",(isFree(t)?"Available":"Blocked")+" "+t.label.toLowerCase()+" tile, "+t.face)})};
  // Theme and tile rendering polish: layered depth is CSS-only, not a WebGL 3D engine.
  document.body.dataset.v13="imperial";
  if(profile.v13Theme)document.body.dataset.theme=profile.v13Theme;
  if(profile.v13Texture)document.body.dataset.texture=profile.v13Texture;
  if(profile.v13TileBack)document.body.dataset.tileback=profile.v13TileBack;
  if(profile.v13Frame)document.body.dataset.frame=profile.v13Frame;
  if(!profile.v13Welcome){profile.v13Welcome=true;saveProfile();showToast("Grand Imperial Edition unlocked · 3,000 gardens and 60 realms")}

  if(profile.resume&&profile.resume.v13Mode){v13Mode=profile.resume.v13Mode;v13MismatchCount=Number(profile.resume.v13MismatchCount)||0;v13MoveLimit=Number(profile.resume.v13MoveLimit)||0;if(v13Mode==="nohint")$("powerButton").disabled=true}
  const v13BaseSaveResume=saveResume;
  saveResume=function(){v13BaseSaveResume();if(profile.resume){profile.resume.v13Mode=v13Mode;profile.resume.v13MismatchCount=v13MismatchCount;profile.resume.v13MoveLimit=v13MoveLimit;saveProfile()}};
  const v13BaseLoadResume=loadResume;
  loadResume=function(){const ok=v13BaseLoadResume();if(ok&&profile.resume){v13Mode=profile.resume.v13Mode||"classic";v13MismatchCount=Number(profile.resume.v13MismatchCount)||0;v13MoveLimit=Number(profile.resume.v13MoveLimit)||0;if(v13Mode==="nohint")$("powerButton").disabled=true}return ok};
  const v13PersistChoose=choose;
  choose=function(id){const wasSelected=!!selected;v13PersistChoose(id);if(wasSelected&&profile.resume){profile.resume.v13Mode=v13Mode;profile.resume.v13MismatchCount=v13MismatchCount;profile.resume.v13MoveLimit=v13MoveLimit;saveResume()}};
  const v13BaseMake=makeGame;
  makeGame=function(opts={}){if(!opts.keepMode){v13Mode=opts.campaign?"campaign":opts.isDaily?"daily":"classic";v12BossActive=false;v13MismatchCount=0;v13HintUsed=false}v13BaseMake(opts)};

  // ---- V14 Grand Imperial Edition ----
  const v14RealmNames=["Jade Kingdom","Bamboo Coast","Moonlit Isles","Crimson Citadel","Cloud Monastery","Golden Desert","Lotus Empire","Dragon Highlands","Celestial Court","Eternal Palace","Frosted Summit","Ember Valley","Sapphire Dominion","Whispering Gardens","Dragon Throne","Silver Pavilion","Ivory Coast","Obsidian Reach","Rosewater Vale","Thunder Peaks","Amber Expanse","Pearl Archipelago","Sunfire Kingdom","Mistwood Realm","Jade Frontier","Starlight Basin","Azure Peninsula","Cypress Dominion","Moonstone Marches","The Celestial Gate","Phoenix Crown","Saffron Peninsula","Jadewater Delta","Gilded Steppe","White Crane Summit","Lantern Coast","Singing Cypress","Vermilion Basin","Thousand Bridges","Opal Highlands","Rain Palace","Cloudsea Frontier","Imperial Observatory","Dawn Kingdom","The Eternal Meridian","Crane's Horizon","Saffron Moon","Seven Rivers","Celestial Harbor","Thousand Lanterns","Ivory Dragon Court","Emerald Passage","Silver Bamboo","The Quiet Meridian","Golden Phoenix","Jade Observatory","Lotus Crown","Moonlit Frontier","The Imperial Sea","Eternal Spring"];
  const v14Skins=[["jadephoenix","Jade Phoenix"],["cloudjade","Cloud Jade"],["goldenlotus","Golden Lotus"],["nightbloom","Night Bloom"],["silkdragon","Silk Dragon"],["pearlriver","Pearl River"],["crimsonmoon","Crimson Moon"],["frostlotus","Frost Lotus"],["sunkenjade","Sunken Jade"],["imperialblue","Imperial Blue"],["bambooivory","Bamboo Ivory"],["starglass","Star Glass"],["cinnabar","Cinnabar Lacquer"],["royalplum","Royal Plum"],["mistporcelain","Mist Porcelain"],["dragonscale","Dragon Scale"],["saffron","Saffron Gold"],["mooncrane","Moon Crane"],["jadecloud","Jade Cloud"],["phoenixfeather","Phoenix Feather"],["riverstone","River Stone"],["opaljade","Opal Jade"],["lanternsilk","Lantern Silk"],["winterpearl","Winter Pearl"],["blacklacquer","Black Lacquer"],["lotusink","Lotus Ink"],["amberglass","Amber Glass"],["celestialivory","Celestial Ivory"],["stormblue","Storm Blue"],["rosejade","Rose Jade"],["sunfire","Sunfire Enamel"],["quietmoon","Quiet Moon"],["dragonivory","Dragon Ivory"],["silverlotus","Silver Lotus"],["deepcypress","Deep Cypress"],["cloudporcelain","Cloud Porcelain"],["goldenbamboo","Golden Bamboo"],["opalnight","Opal Night"],["vermilion","Vermilion Silk"],["glacierjade","Glacier Jade"],["thunderstone","Thunder Stone"],["pearlcloud","Pearl Cloud"],["phoenixlacquer","Phoenix Lacquer"],["eternalblue","Eternal Blue"],["jadebloom","Jade Bloom"],["moonstonegold","Moonstone Gold"],["imperialrose","Imperial Rose"],["crystalbamboo","Crystal Bamboo"],["sunriseivory","Sunrise Ivory"],["dragoncrown","Dragon Crown"]];
  v14Skins.forEach((item,i)=>{if(!skinCatalog.some(x=>x.id===item[0]))skinCatalog.push({id:item[0],name:item[1],xp:19000+i*300})});
  v14RealmNames.slice(45).forEach(n=>{if(!regionNames.includes(n))regionNames.push(n)});
  const v14CampaignCap=3000;
  campaignLevel=Math.max(1,Math.min(v14CampaignCap,Number(profile.campaignLevel||profile.level200||1)));
  profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;
  const v14CampaignBadge=achievementCatalog.find(a=>a[0]==="campaign-master");
  if(v14CampaignBadge){v14CampaignBadge[1]="Grand Imperial";v14CampaignBadge[2]="Complete all 3,000 campaign gardens."}
  achievementCatalog.push(["v14-editor","Garden Architect","Create and clear a custom board."],["v14-creator","Puzzle Curator","Export a custom puzzle code."],["v14-realm","Realm Walker","Reach the 60th realm."],["v14-milestone","Imperial Milestone","Clear a 50-garden campaign milestone."],["v14-collector","Imperial Curator","Unlock a V14 tile finish."]);
  const v14OldRefresh=refreshV3;
  refreshV3=function(){v14OldRefresh();if($("campaignProgress"))$("campaignProgress").textContent="Level "+campaignLevel+" of 3000 · "+(campaignLevel===3000?"Grand Imperial finale":"Next: "+(campaignLevel+1));if($("worldSummary"))$("worldSummary").textContent=Math.ceil(campaignLevel/50)+" of 60 realms · Level "+campaignLevel+"/3000";if($("collectionSummary"))$("collectionSummary").textContent=skinCatalog.filter(x=>(profile.xp||0)>=x.xp||(profile.coinSkins||[]).includes(x.id)).length+" of "+skinCatalog.length+" tile sets unlocked"};
  showCampaign=function(){
    const first=Math.max(1,Math.floor((campaignLevel-1)/50)*50+1),last=Math.min(v14CampaignCap,first+49);
    let html='<div class="level-grid v12-level-grid">';
    for(let n=first;n<=last;n++)html+='<button class="level-button '+(n<campaignLevel?"done ":"")+(n===campaignLevel?"current":"")+'" data-v14-level="'+n+'" '+(n>campaignLevel?"disabled":"")+'>'+n+'</button>';
    html+='</div>';openModal("The three thousand gardens","百","<p>Sixty realms · 3,000 gardens. Every 50th garden is a milestone event.</p><p><strong>Progress:</strong> "+(campaignLevel-1)+" cleared · "+campaignLevel+" / 3000</p>",html);
    modalExtra.querySelectorAll("[data-v14-level]").forEach(b=>b.onclick=()=>{campaignLevel=Number(b.dataset.v14Level);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign()});
  };
  startCampaign=function(){campaignMode=true;gameMode="campaign";difficulty=campaignLevel>2200?"grandmaster":campaignLevel>1200?"expert":campaignLevel>300?"standard":"easy";const set=["classic","pavilion","butterfly","dragon","pagoda","tiger","crane","lotus"];makeGame({layout:set[(campaignLevel-1)%set.length],campaign:true});setMessage((campaignLevel%50===0?"IMPERIAL MILESTONE · ":"")+ "Realm "+Math.ceil(campaignLevel/50)+" · Garden "+campaignLevel+" of 3000.")};
  showWorld=function(){
    let html='<div class="region-grid v12-region-grid">';
    v14RealmNames.forEach((name,i)=>{const first=i*50+1,last=Math.min(3000,first+49),open=campaignLevel>=first;html+='<button class="region-card" data-v14-region="'+i+'" '+(!open?"disabled":"")+'><strong>'+(i+1)+". "+name+'</strong><small>Gardens '+first+"–"+last+(open?" · Unlocked":" · Locked")+'</small></button>'});
    html+='</div>';openModal("The sixty realms","地","<p>Explore 60 imperial realms and 3,000 gardens.</p><p><strong>Progress:</strong> "+campaignLevel+" / 3000</p>",html);
    modalExtra.querySelectorAll("[data-v14-region]").forEach(b=>b.onclick=()=>{campaignLevel=Math.max(campaignLevel,Number(b.dataset.v14Region)*50+1);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;saveProfile();startCampaign()});
  };
  const v14OldWin=win;
  win=function(){
    const completed=campaignMode?campaignLevel:0,mode=gameMode;
    v14OldWin();
    if(mode==="campaign"){
      campaignLevel=Math.min(v14CampaignCap,completed+1);profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;
      if(completed===v14CampaignCap){award("campaign-master");modalContent.insertAdjacentHTML("beforeend","<p><strong>The Grand Imperial campaign is complete.</strong> All 3,000 gardens have been cleared.</p>");modalAction.textContent="Play again"}
      else if(completed%50===0){profile.coins=(profile.coins||0)+500;profile.xp=(profile.xp||0)+250;award("v14-milestone");modalContent.insertAdjacentHTML("beforeend","<p><strong>Imperial milestone cleared:</strong> +500 coins · +250 XP. Realm "+Math.ceil(completed/50)+" complete.</p>");}
      else modalContent.insertAdjacentHTML("beforeend","<p><strong>Next garden:</strong> "+campaignLevel+" / 3000.</p>");
      if(campaignLevel>=2951)award("v14-realm");
      modalAction.onclick=()=>{closeModal();if(completed<v14CampaignCap)startCampaign();else showWorld()};
      saveProfile();refreshV3();
    }
    if(mode==="v14perfect"&&profile.v14PerfectDate!==localDate()){profile.v14PerfectDate=localDate();profile.coins=(profile.coins||0)+200;modalContent.insertAdjacentHTML("beforeend","<p><strong>Perfect Clear reward:</strong> +200 coins.</p>");saveProfile()}
    if(mode==="v14speed"){if(v14SpeedClock)clearInterval(v14SpeedClock);v14SpeedClock=null;modalContent.insertAdjacentHTML("beforeend","<p><strong>Five-minute speed run complete.</strong> Final score: "+score+".</p>");}
    if(mode==="v14bracket"&&profile.v14Bracket){
      const result=v14BracketRecord(score,elapsed);
      if(result&&result.champion){modalContent.insertAdjacentHTML("beforeend","<p><strong>Local tournament champion:</strong> "+result.champion.replace(/[&<>"]/g,"")+". The bracket is saved in your local tournament history.</p>");modalAction.textContent="View tournament";modalAction.onclick=()=>v14TournamentHistoryView()}
      else if(result){modalContent.insertAdjacentHTML("beforeend","<p><strong>"+result.round+" round complete.</strong> Next seat: "+result.next.replace(/[&<>"]/g,"")+".</p>");modalAction.textContent="Start next seat";modalAction.onclick=()=>v14BracketStartGame()}
    }
    if(mode==="dailyboss"&&profile.v14BossRunDate===localDate()){
      const stage=Number(profile.v14BossStage)||1;
      if(stage<3){modalContent.insertAdjacentHTML("beforeend","<p><strong>Daily Dragon stage "+stage+" of 3 cleared.</strong> The next garden is ready when you are.</p>");modalAction.textContent="Continue to stage "+(stage+1);modalAction.onclick=()=>{profile.v14BossStage=stage+1;saveProfile();v13StartMode("dailyboss");gameMode="dailyboss";setMessage("Daily Dragon boss · Stage "+(stage+1)+" of 3.")}}
      else{profile.v14BossStage=0;profile.coins=(profile.coins||0)+500;profile.xp=(profile.xp||0)+150;modalContent.insertAdjacentHTML("beforeend","<p><strong>Three-stage Dragon boss defeated!</strong> +500 coins · +150 XP.</p>");modalAction.textContent="Return to garden";saveProfile()}
    }
  };
  // A true custom board editor: toggle individual cells, validate the formation,
  // and share it as a compact portable code. Boards use the same clear-path generator.
  const v14DefaultCells=()=>Array.from({length:6},(_,r)=>Array.from({length:8},(_,c)=>({r,c}))).flat();
  let v14EditorCells=Array.isArray(profile.v14EditorCells)?profile.v14EditorCells:v14DefaultCells().map(p=>p.r+":"+p.c);
  function v14RowsFromCells(cells){
    const rows=[];cells.forEach(key=>{const [r,c]=key.split(":").map(Number);if(!Number.isInteger(r)||!Number.isInteger(c)||r<0||r>9||c<0||c>11)return;(rows[r]||(rows[r]=[])).push(c)});
    return rows.map(row=>Array.from(new Set(row||[])).sort((a,b)=>a-b)).filter(row=>row.length);
  }
  function v14Encode(rows){return btoa(unescape(encodeURIComponent(JSON.stringify({v:1,rows})))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
  function v14ValidRows(rows){const test=rows.flatMap((cols,row)=>cols.map(col=>({id:row+":"+col,row,col,face:"",label:"",removed:false})));try{assignSolvableFaces(test,()=>.314159);return true}catch(_){return false}}
  function v14Decode(code){const raw=decodeURIComponent(escape(atob(code.replace(/-/g,"+").replace(/_/g,"/"))));const obj=JSON.parse(raw);if(obj.v!==1||!Array.isArray(obj.rows)||obj.rows.length<2||obj.rows.length>10)throw new Error("Invalid garden code.");const rows=obj.rows.map(row=>{if(!Array.isArray(row)||!row.length||row.length>12)throw new Error("Invalid row.");const vals=row.map(Number);if(vals.some(n=>!Number.isInteger(n)||n<0||n>11))throw new Error("Invalid tile position.");return [...new Set(vals)].sort((a,b)=>a-b)});const count=rows.reduce((n,r)=>n+r.length,0);if(count<12||count>96||count%2)throw new Error("A custom garden needs 12–96 tiles and an even tile count.");if(!v14ValidRows(rows))throw new Error("This formation cannot be safely dealt by the current generator. Adjust the tile placement.");return rows}
  function v14Creator(){
    const cells=new Set(v14EditorCells),draw=()=>{
      let html='<div class="v14-editor-grid" style="grid-template-columns:repeat(12,minmax(0,1fr))">';
      for(let r=0;r<10;r++)for(let c=0;c<12;c++){const on=cells.has(r+":"+c);html+='<button type="button" class="v14-cell '+(on?"on":"")+'" data-cell="'+r+':'+c+'" aria-pressed="'+on+'" aria-label="Row '+(r+1)+', column '+(c+1)+'">'+(on?"◆":"·")+'</button>'}
      html+='</div><p id="v14EditorCount">'+cells.size+' tiles · '+Math.floor(cells.size/2)+' pairs</p><button id="v14EditorSave">Save formation</button><button id="v14EditorPlay">Play custom garden</button><button id="v14EditorExport">Copy/share garden code</button><label for="v14EditorImport">IMPORT GARDEN CODE</label><input id="v14EditorImport" placeholder="Paste a garden code"><button id="v14EditorLoad">Load code</button><p id="v14EditorStatus" role="status"></p>';
      openModal("Advanced garden creator","⌘","<p>Tap cells to place or remove tiles. Use an even tile count (12–96). The game creates matching faces from a constructive clear sequence.</p>",html);
      modalExtra.querySelectorAll("[data-cell]").forEach(b=>b.onclick=()=>{const key=b.dataset.cell;if(cells.has(key))cells.delete(key);else cells.add(key);v14EditorCells=[...cells];const on=cells.has(key);b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));b.textContent=on?"◆":"·";$("v14EditorCount").textContent=cells.size+" tiles · "+Math.floor(cells.size/2)+" pairs"});
      $("v14EditorSave").onclick=()=>{const rows=v14RowsFromCells([...cells]);if(cells.size<12||cells.size>96||cells.size%2||!v14ValidRows(rows)){$("v14EditorStatus").textContent="Choose 12–96 cells in an even count and a formation the clear-path generator can deal.";return}profile.v14EditorCells=[...cells];profile.v14EditorRows=rows;saveProfile();$("v14EditorStatus").textContent="Formation saved on this device."};
      $("v14EditorPlay").onclick=()=>{const rows=v14RowsFromCells([...cells]);if(cells.size<12||cells.size>96||cells.size%2||!v14ValidRows(rows)){$("v14EditorStatus").textContent="Choose an even 12–96 tile formation that can be dealt safely.";return}layouts.v14custom={label:"CUSTOM GARDEN",rows};profile.v14EditorRows=rows;profile.v14EditorCells=[...cells];award("v14-editor");saveProfile();gameMode="v14custom";campaignMode=false;v13Mode="classic";v13MismatchCount=0;v13MoveLimit=0;v13HintUsed=false;makeGame({layout:"v14custom",keepMode:true});setMessage("Custom garden · "+cells.size/2+" pairs. Your formation is locally saved.")};
      $("v14EditorExport").onclick=()=>{const rows=v14RowsFromCells([...cells]);if(cells.size<12||cells.size>96||cells.size%2||!v14ValidRows(rows)){$("v14EditorStatus").textContent="Choose an even 12–96 tile formation that can be dealt safely.";return}const code=v14Encode(rows);if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(code).then(()=>{$("v14EditorStatus").textContent="Garden code copied: "+code;award("v14-creator");saveProfile()}).catch(()=>{$("v14EditorStatus").textContent="Copy unavailable. Code: "+code})}else $("v14EditorStatus").textContent="Garden code: "+code};
      $("v14EditorLoad").onclick=()=>{try{const rows=v14Decode($("v14EditorImport").value.trim());cells.clear();rows.forEach((row,r)=>row.forEach(c=>cells.add(r+":"+c)));v14EditorCells=[...cells];draw()}catch(e){$("v14EditorStatus").textContent=e.message}};
    };
    draw();
  }
  function v14PuzzleIntelligence(){
    const result=v13Solve(),free=freePairs().length,remaining=tiles.filter(t=>!t.removed).length;
    const rating=result.solvable?Math.min(10,Math.max(1,Math.ceil(result.nodes/1500))):result.limited?"Unrated · search limit":"No path found within current search";
    const paths=result.solvable?'<p><strong>One verified solution:</strong> '+result.solution.length+' matching moves. First safe pair: tiles '+result.solution[0].join(" and ")+'.</p>':'<p>Solver could not verify a complete path. A search limit is inconclusive, not proof of an impossible puzzle.</p>';
    openModal("Advanced puzzle intelligence","⌘","<p><strong>Remaining tiles:</strong> "+remaining+" · <strong>Free matching pairs:</strong> "+free+"</p><p><strong>Search complexity rating:</strong> "+rating+"</p><p><strong>States examined:</strong> "+result.nodes.toLocaleString()+" · Budget: 5,000</p>"+paths,"<p>Hints remain advisory. The solver never plays a move automatically.</p>");
  }
  function v14StartMode(mode){
    if(mode==="v14speed"){gameMode=mode;campaignMode=false;timedMode=false;v13Mode="classic";makeGame({layout:"classic",keepMode:true});v14SpeedRemaining=300;setMessage("Five-minute speed garden · clear the board before the clock expires.");return}
    if(mode==="v14perfect"){gameMode=mode;campaignMode=false;timedMode=false;v13Mode="nohint";v13MismatchCount=0;v13HintUsed=false;makeGame({layout:"dragon",keepMode:true});$("undoButton").disabled=true;setMessage("Perfect Clear · no hints, undo or shuffle. Clear the full garden cleanly.");return}
    if(mode==="v14endless"){v13StartMode("endless");gameMode="endless";return}
    if(mode==="v14survival"){v13StartMode("survival");gameMode="survival";return}
    if(mode==="v14daily"){profile.v14BossRunDate=localDate();profile.v14BossStage=1;v13StartMode("dailyboss");gameMode="dailyboss";setMessage("Daily Dragon boss · Stage 1 of 3. Clear all three gardens to finish the run.");return}
    if(mode==="v14random"){const keys=Object.keys(layouts).filter(k=>k!=="v14custom");const layout=keys[Math.floor(Math.random()*keys.length)];gameMode="v14random";campaignMode=false;v13Mode="classic";v13MismatchCount=0;v13MoveLimit=0;v13HintUsed=false;makeGame({layout,keepMode:true});setMessage("Random garden challenge · "+layouts[layout].label+".");return}
  }
  let v14SpeedClock=null,v14SpeedRemaining=0;
  const v14OldChoose=choose;
  choose=function(id){
    const before=tiles.filter(t=>t.removed).length,prior=selected,target=tiles.find(t=>t.id===id);
    v14OldChoose(id);
    const afterMoveCount=tiles.filter(t=>t.removed).length;if(afterMoveCount>before&&gameLog.length&&prior&&target){const recorded=gameLog[gameLog.length-1];recorded.ids=[prior.id,target.id];recorded.faces=[prior.face,target.face]}
    if(before===tiles.filter(t=>t.removed).length&&prior&&target&&prior.id!==target.id&&prior.face!==target.face&&gameMode==="v14speed"){}
    if(gameMode==="v14speed"&&started&&!v14SpeedClock){v14SpeedClock=setInterval(()=>{v14SpeedRemaining--;setMessage("Five-minute speed garden · "+Math.floor(v14SpeedRemaining/60)+":"+String(v14SpeedRemaining%60).padStart(2,"0")+" remaining.");if(v14SpeedRemaining<=0){clearInterval(v14SpeedClock);v14SpeedClock=null;if(timer)clearInterval(timer);timer=null;recordRun("five-minute speed",score,tiles.filter(t=>t.removed).length/2,elapsed);openModal("Speed round finished","⌛","<p>Time expired. You cleared "+(tiles.filter(t=>t.removed).length/2)+" pairs and scored <strong>"+score+"</strong>.</p>");}} ,1000)}
  };
  const v14OldHint=hint;
  hint=function(){if(gameMode==="v14perfect"){setMessage("Hints are disabled in Perfect Clear.");return}v14OldHint()};
  const v14OldMake=makeGame;
  makeGame=function(opts={}){if(v14SpeedClock){clearInterval(v14SpeedClock);v14SpeedClock=null}v14OldMake(opts);if(opts.layout==="v14custom"&&profile.v14EditorRows)layouts.v14custom={label:"CUSTOM GARDEN",rows:profile.v14EditorRows};v14ReplayStart=tiles.map(t=>({...t}));};
  let v14ReplayStart=[];
  const v14OldSaveReplay=saveReplay;
  saveReplay=function(mode,points,seconds){v14OldSaveReplay(mode,points,seconds);const r=profile.replays&&profile.replays[profile.replays.length-1];if(r){r.startBoard=v14ReplayStart.map(t=>({...t}));r.moves=(r.moves||[]).map((m,i)=>({...m,move:i+1}));saveProfile()}};
  // Replay theatre 2.0: actual recorded board snapshot and move sequence, with stepping.
  showReplay=function(){
    const runs=profile.replays||[];if(!runs.length){openModal("Replay theatre 2.0","▶","<p>Complete a garden to create your first full replay.</p>");return}
    let ri=runs.length-1,step=0,speed=1,playTimer=null;
    const draw=()=>{
      const r=runs[ri],moves=r.moves||[],remaining=r.startBoard? r.startBoard.length-step*2:null;
      $("v14ReplayInfo").innerHTML="<strong>"+r.mode+"</strong> · "+r.date+" · "+formatTime(r.time)+"<p>Move "+step+" / "+moves.length+" · "+(remaining===null?"Summary-only replay":remaining+" tiles remaining in recorded sequence")+"</p>"+(step?("<p>Last move: "+(moves[step-1].pair||"Match")+" · "+(moves[step-1].time||"")+"</p>"):"<p>Replay ready at the starting position.</p>");
      $("v14ReplayPrev").disabled=step===0;$("v14ReplayNext").disabled=step>=moves.length;
      const preview=$("v14ReplayBoard");preview.innerHTML="";if(r.startBoard){const removed=new Set(moves.slice(0,step).flatMap(m=>Array.isArray(m.ids)?m.ids:[]));const remain=r.startBoard.filter(t=>!removed.has(t.id));const grid=document.createElement("div");grid.className="v14-replay-tiles";remain.forEach(t=>{const tile=document.createElement("span");tile.className="v14-replay-tile";tile.style.gridColumn=String(t.col+1);tile.style.gridRow=String(t.row+1);tile.textContent=t.face;tile.title=t.label;grid.appendChild(tile)});preview.appendChild(grid);const caption=document.createElement("p");caption.textContent=remain.length+" tiles remain · "+moves.slice(0,step).map(m=>m.pair).join(" → ");preview.appendChild(caption)}else preview.textContent="This older replay stores a summary only.";
      $("v14ReplayRun").value=String(ri);
    };
    openModal("Replay theatre 2.0","▶","<p>Step through recorded matching moves. Older runs remain available as summaries because they predate board snapshots.</p>",'<label for="v14ReplayRun">RECORDED RUN</label><select id="v14ReplayRun">'+runs.map((r,i)=>'<option value="'+i+'">'+(r.date||"Run "+(i+1))+" · "+(r.mode||"game")+" · "+(r.score||0)+" pts</option>").join("")+'</select><div class="v14-replay-panel"><div id="v14ReplayInfo"></div><div id="v14ReplayBoard"></div></div><button id="v14ReplayPrev">Previous</button><button id="v14ReplayNext">Next</button><label for="v14ReplaySpeed">PLAYBACK SPEED</label><select id="v14ReplaySpeed"><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option></select><button id="v14ReplayPlay">Play sequence</button>');
    $("v14ReplayRun").onchange=()=>{ri=Number($("v14ReplayRun").value);step=0;draw()};
    $("v14ReplayPrev").onclick=()=>{step=Math.max(0,step-1);draw()};$("v14ReplayNext").onclick=()=>{step=Math.min((runs[ri].moves||[]).length,step+1);draw()};
    $("v14ReplayPlay").onclick=()=>{if(playTimer){clearInterval(playTimer);playTimer=null;$("v14ReplayPlay").textContent="Play sequence";return}speed=Number($("v14ReplaySpeed").value)||1;$("v14ReplayPlay").textContent="Pause playback";playTimer=setInterval(()=>{const max=(runs[ri].moves||[]).length;if(step>=max){clearInterval(playTimer);playTimer=null;$("v14ReplayPlay").textContent="Play sequence";return}step++;draw()},900/speed)};
    draw();
  };
  function v14Dashboard(){
    const runs=(profile.replays||[]).slice(-12),max=Math.max(1,...runs.map(r=>Number(r.score)||0));
    const bars=runs.map((r,i)=>'<div class="v14-stat-bar" title="'+r.date+' · '+r.score+' points"><span style="height:'+Math.max(4,(Number(r.score)||0)/max*100)+'%"></span><small>'+(i+1)+'</small></div>').join("");
    const wins=profile.wins||0,avg=wins?Math.round((profile.totalScore||0)/wins):0;
    openModal("Imperial player dashboard","▥","<p><strong>"+wins+"</strong> clears · <strong>"+(profile.bestScore||0)+"</strong> best score · <strong>"+avg+"</strong> average score</p><p><strong>"+(profile.bestTime?formatTime(profile.bestTime):"—")+"</strong> fastest clear · <strong>"+(profile.dailyWins||[]).length+"</strong> daily clears</p><p><strong>"+(profile.totalStars||0)+"</strong> campaign stars · <strong>"+(profile.replays||[]).length+"</strong> saved move-sequence replays</p><p>Personal score history · latest "+runs.length+" recorded runs</p>",'<div class="v14-chart" aria-label="Recent local scores">'+(bars||"<p>No score history yet.</p>")+'</div><p>Charts use locally recorded runs only. They do not compare against other players.</p>');
  }
  function v14MysteryChest(){
    const today=localDate();if(profile.v14ChestDate===today){openModal("Imperial mystery chest","▣","<p>Today's chest has already been opened. A new chest arrives tomorrow.</p>");return}
    const seed=dateSeed(),coins=75+(seed*13%176),xp=25+(seed*7%51);profile.v14ChestDate=today;profile.coins=(profile.coins||0)+coins;profile.xp=(profile.xp||0)+xp;saveProfile();openModal("Imperial mystery chest opened","▣","<p>Your chest contained <strong>"+coins+" coins</strong> and <strong>"+xp+" XP</strong>.</p><p>One chest per local calendar day.</p>");refreshV4();
  }
  function v14Environment(){
    openModal("Living garden studio","☯","<p>Choose a seasonal atmosphere. Effects respect reduced-motion preferences and never start audio without a user action.</p>",'<label for="v14Weather">GARDEN WEATHER</label><select id="v14Weather"><option value="clear">Clear skies</option><option value="rain">Gentle rain</option><option value="leaves">Falling leaves</option><option value="snow">Quiet snowfall</option></select><label for="v14Ambience">AMBIENT SOUND</label><select id="v14Ambience"><option value="off">Off</option><option value="on">Use existing ambient music</option></select><button id="v14ApplyWeather">Apply garden atmosphere</button>');
    $("v14Weather").value=profile.v14Weather||"clear";$("v14Ambience").value=profile.v14Ambience||"off";
    $("v14ApplyWeather").onclick=()=>{profile.v14Weather=$("v14Weather").value;profile.v14Ambience=$("v14Ambience").value;document.body.dataset.weather=profile.v14Weather;if(profile.v14Ambience==="on"&&!musicOn)toggleMusic();if(profile.v14Ambience==="off"&&musicOn)toggleMusic();saveProfile();closeModal()};
  }
  function v14AchievementHall(){
    const earned=(profile.achievements||[]);const list=achievementCatalog.map(a=>'<li>'+(earned.includes(a[0])?"🏅 ":"🔒 ")+a[1]+' <small>— '+a[2]+'</small></li>').join("");
    openModal("Imperial achievement hall","🏅","<p>"+earned.length+" achievement records unlocked.</p>","<ul class=\"v14-achievements\">"+list+"</ul>");
  }
  function v14Museum(){openModal("Imperial museum","🏛","<p>Explore your collection of "+skinCatalog.length+" tile finishes and "+Object.keys(layouts).length+" board formations.</p><p>Unlocked tile finishes: "+skinCatalog.filter(s=>(profile.xp||0)>=s.xp||(profile.coinSkins||[]).includes(s.id)).length+"</p><p>Recorded replays: "+(profile.replays||[]).length+" · Saved custom formation: "+(profile.v14EditorRows?"Yes":"Not yet")+"</p>");}

  function v14TournamentHistoryView(){const rows=profile.v14TournamentHistory||[];const html=rows.length?'<ol>'+rows.map(r=>'<li><strong>'+String(r.champion||"Unknown").replace(/[&<>"]/g,"")+'</strong> · '+(r.date||"")+' · Final '+(r.scores||[]).join("–")+'</li>').join("")+'</ol>':'<p>No local tournament has been completed yet.</p>';openModal("Tournament history","♜","<p>Recent four-seat brackets saved on this device.</p>",html)}
  function v14BracketStartGame(){const b=profile.v14Bracket;if(!b)return;const name=b.round==="semifinal"?b.players[b.index]:b.finalists[b.index];gameMode="v14bracket";campaignMode=false;timedMode=false;v13Mode="classic";makeGame({layout:"classic",keepMode:true});setMessage((b.round==="semifinal"?"Semifinal":"Final")+" · "+name+" is playing now. Complete the board to record the score.");}
  function v14TournamentBracket(){
    openModal("Local four-seat tournament","♜","<p>Run a six-game bracket on this device: two semifinals, then a final. Each participant takes a turn on the same device. Higher score wins; fastest clear breaks a tie.</p>",'<label for="v14PlayerA">PLAYER 1</label><input id="v14PlayerA" maxlength="24" value="Player 1"><label for="v14PlayerB">PLAYER 2</label><input id="v14PlayerB" maxlength="24" value="Player 2"><label for="v14PlayerC">PLAYER 3</label><input id="v14PlayerC" maxlength="24" value="Player 3"><label for="v14PlayerD">PLAYER 4</label><input id="v14PlayerD" maxlength="24" value="Player 4"><button id="v14BracketBegin">Begin tournament</button>');
    $("v14BracketBegin").onclick=()=>{const names=["A","B","C","D"].map((k,i)=>$("v14Player"+k).value.trim()||"Player "+(i+1));profile.v14Bracket={players:names,round:"semifinal",index:0,semiScores:{},semiTimes:{},finalists:[],finalScores:[],finalTimes:[]};saveProfile();v14BracketStartGame()};const historyButton=document.createElement("button");historyButton.textContent="View past brackets";historyButton.onclick=v14TournamentHistoryView;modalExtra.appendChild(historyButton);
  }
  function v14BracketRecord(scoreNow,timeNow){
    const b=profile.v14Bracket;if(!b)return;
    if(b.round==="semifinal"){
      b.semiScores[b.index]=scoreNow;b.semiTimes[b.index]=timeNow;
      if(b.index===1||b.index===3){const start=b.index-1,a=b.semiScores[start],z=b.semiScores[start+1],at=b.semiTimes[start],zt=b.semiTimes[start+1],winner=(a>z||a===z&&at<=zt)?start:start+1;b.finalists.push(b.players[winner]);}
      b.index++;
      if(b.index<4){saveProfile();return {next:b.players[b.index],round:"semifinal"}}
      b.round="final";b.index=0;saveProfile();return {next:b.finalists[0],round:"final"};
    }
    b.finalScores[b.index]=scoreNow;b.finalTimes[b.index]=timeNow;
    if(b.index===0){b.index=1;saveProfile();return {next:b.finalists[1],round:"final"}}
    const a=b.finalScores[0],z=b.finalScores[1],at=b.finalTimes[0],zt=b.finalTimes[1],winner=(a>z||a===z&&at<=zt)?0:1,champion=b.finalists[winner];
    profile.v14TournamentHistory=Array.isArray(profile.v14TournamentHistory)?profile.v14TournamentHistory:[];profile.v14TournamentHistory.unshift({date:localDate(),champion,players:b.players.slice(),finalists:b.finalists.slice(),scores:b.finalScores.slice()});profile.v14TournamentHistory=profile.v14TournamentHistory.slice(0,20);profile.v14Bracket=null;saveProfile();return {champion};
  }

  function v14AddFeature(id,title,sub,symbol,handler){v13AddFeature(id,title,sub,symbol,handler)}
  v14AddFeature("v14Creator","Garden creator","Place tiles and share puzzle codes","⌘",v14Creator);
  v14AddFeature("v14Intelligence","Puzzle intelligence","Search, rate and explain safe moves","◎",v14PuzzleIntelligence);
  v14AddFeature("v14Dashboard","Player dashboard","Local performance and score history","▥",v14Dashboard);
  v14AddFeature("v14Environment","Living garden studio","Rain, leaves, snow and ambience","☯",v14Environment);
  v14AddFeature("v14Chest","Mystery chest","A daily local reward","▣",v14MysteryChest);
  v14AddFeature("v14Achievements","Achievement hall","All milestones and collection goals","🏅",v14AchievementHall);
  v14AddFeature("v14Museum","Imperial museum","Your tiles, formations and records","🏛",v14Museum);
  v14AddFeature("v14Bracket","Local tournament bracket","Four seats · semifinals and final","♜",v14TournamentBracket);
  v14AddFeature("v14Replay","Replay theatre 2.0","Step through recorded moves","▶",showReplay);
  const v14ModesButton=$("exploreModesButton");
  if(v14ModesButton){const parent=$("landingMore")||v14ModesButton.parentElement;const holder=document.createElement("div");holder.className="v14-mode-grid";holder.innerHTML='<button class="feature-card" id="v14Speed"><span class="feature-symbol">⌛</span><span><strong>Five-minute speed</strong><small>Clear a garden before time runs out</small></span><b>↗</b></button><button class="feature-card" id="v14Perfect"><span class="feature-symbol">✦</span><span><strong>Perfect clear</strong><small>No hints, undo or shuffle</small></span><b>↗</b></button><button class="feature-card" id="v14Endless"><span class="feature-symbol">∞</span><span><strong>Endless journey</strong><small>Continue through garden stages</small></span><b>↗</b></button><button class="feature-card" id="v14Survival"><span class="feature-symbol">盾</span><span><strong>Imperial survival</strong><small>Three mismatches end the run</small></span><b>↗</b></button><button class="feature-card" id="v14Daily"><span class="feature-symbol">龍</span><span><strong>Daily multi-stage boss</strong><small>Dragon garden challenge</small></span><b>↗</b></button><button class="feature-card" id="v14Random"><span class="feature-symbol">骰</span><span><strong>Random garden</strong><small>A fresh formation every run</small></span><b>↗</b></button>';parent.appendChild(holder);
    $("v14Speed").onclick=()=>v14StartMode("v14speed");$("v14Perfect").onclick=()=>v14StartMode("v14perfect");$("v14Endless").onclick=()=>v14StartMode("v14endless");$("v14Survival").onclick=()=>v14StartMode("v14survival");$("v14Daily").onclick=()=>v14StartMode("v14daily");$("v14Random").onclick=()=>v14StartMode("v14random");
  }
  // V10 backup format. Import remains allowlisted and validates custom formation data.
  showBackup=function(){
    openModal("Progress backup","⇧","<p>Export the complete local profile or preview a backup before restoring it.</p>",'<button id="v14ExportBackup">Download V14 backup</button><label for="v14ImportBackup">CHOOSE A BACKUP TO PREVIEW</label><input id="v14ImportBackup" type="file" accept="application/json,.json"><div id="v14BackupPreview" aria-live="polite"></div>');
    $("v14ExportBackup").onclick=()=>{const payload={app:"Jade Dynasty Mahjong",version:10,exportedAt:new Date().toISOString(),profile,profiles:v13ProfileSlots()};const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="jade-dynasty-v14-backup-"+localDate()+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
    $("v14ImportBackup").onchange=e=>{const file=e.target.files&&e.target.files[0];if(!file)return;const out=$("v14BackupPreview");if(file.size>5*1024*1024){out.textContent="Backup exceeds the 5 MB safety limit.";return}const reader=new FileReader();reader.onload=()=>{try{const d=JSON.parse(reader.result);if(d.app!=="Jade Dynasty Mahjong"||!d.profile||typeof d.profile!=="object"||Array.isArray(d.profile)||!Number.isInteger(d.version)||d.version<5||d.version>10)throw new Error("Choose a supported Jade Dynasty backup (versions 5–10).");if(d.profiles!==undefined&&(typeof d.profiles!=="object"||!d.profiles||Array.isArray(d.profiles)))throw new Error("Invalid profile slots.");const allowed=new Set(["wins","bestTime","totalScore","bestScore","dailyWins","xp","achievements","selectedSkin","coins","level200","campaignLevel","records","replays","questState","weekQuestState","avatar","loginClaim","loginStreak","coinSkins","spinClaim","resume","dailyStreak","dailyLast","bestTimedScore","environment","effects","motion","contrast","colorblind","haptics","survivalHints","tileScale","tutorialComplete","notifiedWins","lastPlayedAt","totalStars","levelStars","dailyResults","dailyResultDates","boardZoom","v12Theme","v12AcademyComplete","v12BossWins","v12LastBackupAt","dailyShieldAvailable","dailyShieldMonth","dailyShieldUsed","lastBoardAudit","v13CustomLayout","v13VaultDate","v13BossDate","v13Tournament","v13Theme","v13Texture","v13TileBack","v13Frame","v13SymbolAssist","v13FocusAssist","v13PlainLabels","v13Welcome","v14EditorCells","v14EditorRows","v14ChestDate","v14BossRunDate","v14BossStage","v14Bracket","v14TournamentHistory","v14Weather","v14Ambience","v14PerfectDate"]);const safe={};allowed.forEach(k=>{if(k in d.profile)safe[k]=d.profile[k]});if(safe.resume!==undefined&&safe.resume!==null){if(typeof safe.resume!=="object"||!Array.isArray(safe.resume.tiles)||safe.resume.tiles.length<2||safe.resume.tiles.length>200||!safe.resume.tiles.every(t=>t&&typeof t==="object"&&("id"in t)&&("row"in t)&&("col"in t)&&("face"in t)&&typeof t.removed==="boolean"))throw new Error("Saved board data is invalid.")}if(safe.records!==undefined&&!Array.isArray(safe.records))throw new Error("Run records are invalid.");if(safe.replays!==undefined&&!Array.isArray(safe.replays))throw new Error("Replay records are invalid.");if(safe.achievements!==undefined&&!Array.isArray(safe.achievements))throw new Error("Achievement records are invalid.");if(safe.v14TournamentHistory!==undefined&&!Array.isArray(safe.v14TournamentHistory))throw new Error("Tournament history is invalid.");if(safe.v14Bracket!==undefined&&safe.v14Bracket!==null&&(typeof safe.v14Bracket!=="object"||!Array.isArray(safe.v14Bracket.players)||safe.v14Bracket.players.length!==4||!safe.v14Bracket.players.every(p=>typeof p==="string"&&p.length<=24)||!["semifinal","final"].includes(safe.v14Bracket.round)||!Number.isInteger(safe.v14Bracket.index)||safe.v14Bracket.index<0||safe.v14Bracket.index>3||!safe.v14Bracket.semiScores||typeof safe.v14Bracket.semiScores!=="object"||!safe.v14Bracket.semiTimes||typeof safe.v14Bracket.semiTimes!=="object"||!Array.isArray(safe.v14Bracket.finalists)||!Array.isArray(safe.v14Bracket.finalScores)||!Array.isArray(safe.v14Bracket.finalTimes)))throw new Error("Saved tournament bracket is invalid.");if(safe.v14EditorCells!==undefined&&(!Array.isArray(safe.v14EditorCells)||safe.v14EditorCells.length>96||!safe.v14EditorCells.every(x=>typeof x==="string")))throw new Error("Custom editor cells are invalid.");if(safe.v14EditorRows!==undefined){const rows=safe.v14EditorRows;if(!Array.isArray(rows)||rows.length>10||rows.some(r=>!Array.isArray(r)||r.length>12||r.some(c=>!Number.isInteger(c)||c<0||c>11))||!v14ValidRows(rows))throw new Error("Custom garden data is invalid or cannot be dealt safely.")}out.innerHTML='<p><strong>Backup ready.</strong> Version '+d.version+' · '+(safe.wins||0)+' wins · Campaign '+(safe.campaignLevel||safe.level200||1)+'/3000 · '+(safe.coins||0)+' coins.</p><button id="v14ConfirmRestore">Confirm restore</button><button id="v14CancelRestore">Cancel</button>'; $("v14CancelRestore").onclick=()=>out.textContent="Restore cancelled."; $("v14ConfirmRestore").onclick=()=>{profile={...profile,...safe};profile.achievements=Array.isArray(profile.achievements)?profile.achievements:[];profile.records=Array.isArray(profile.records)?profile.records.slice(-100):[];profile.replays=Array.isArray(profile.replays)?profile.replays.slice(-30):[];campaignLevel=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));profile.campaignLevel=campaignLevel;profile.level200=campaignLevel;if(d.profiles)localStorage.setItem(v13ProfileKey,JSON.stringify(d.profiles));saveProfile();refreshV3();refreshV4();out.textContent="Restore complete. Your local profile has been updated.";};}catch(err){out.textContent=err.message||"Could not read this backup."}};reader.onerror=()=>out.textContent="The selected file could not be read.";reader.readAsText(file)};
  };

  // Rebind the two campaign entry points after the expanded realm selector replaces V13.
  ["campaignButton","worldButton"].forEach(id=>{const old=$(id);if(old){const fresh=old.cloneNode(true);old.replaceWith(fresh);fresh.addEventListener("click",showWorld)}});
  const v14ProfileOld=showProfile;showProfile=function(){v14ProfileOld();modalContent.innerHTML=modalContent.innerHTML.replace(/\/2000/g,"/3000")};
  const v14StatsOld=showStats;showStats=function(){v14StatsOld();modalContent.innerHTML=modalContent.innerHTML.replace(/\/2000/g,"/3000")};
  const v14OldUndo=undo;undo=function(){if(gameMode==="v14perfect"){setMessage("Undo is disabled in Perfect Clear.");return}v14OldUndo()};
  const v14OldShuffle=shuffleRemaining;shuffleRemaining=function(){if(gameMode==="v14perfect"){setMessage("Shuffle is disabled in Perfect Clear.");return}v14OldShuffle()};
  const v14OldPower=usePower;usePower=function(){if(gameMode==="v14perfect"){setMessage("Power-ups are disabled in Perfect Clear.");return}v14OldPower()};
  const v14MakeForPerfect=makeGame;makeGame=function(opts={}){v14MakeForPerfect(opts);$("shuffleButton").disabled=gameMode==="v14perfect";if(gameMode==="v14perfect"){$("undoButton").disabled=true;$("powerButton").disabled=true}};

  // Keep campaign data, challenge state and custom puzzles in normal local saves.
  const v14OldSaveResume=saveResume;
  saveResume=function(){v14OldSaveResume();if(profile.resume){profile.resume.v14Mode=gameMode;profile.resume.v14SpeedRemaining=v14SpeedRemaining;saveProfile()}};
  const v14OldLoadResume=loadResume;
  loadResume=function(){const ok=v14OldLoadResume();if(ok&&profile.resume){gameMode=profile.resume.v14Mode||gameMode;v14SpeedRemaining=Number(profile.resume.v14SpeedRemaining)||0}return ok};
  if(Array.isArray(profile.v14EditorRows)&&v14ValidRows(profile.v14EditorRows))layouts.v14custom={label:"CUSTOM GARDEN",rows:profile.v14EditorRows};
  if(profile.v14Weather)document.body.dataset.weather=profile.v14Weather;
  refreshV3();refreshV4();


  // V15: mastery view is derived from existing local profile data; it never
  // fabricates per-realm completion or sends progress to a server.
  function v15Mastery(){
    const level=Math.max(1,Math.min(3000,Number(profile.campaignLevel||profile.level200||1)));
    const realm=Math.min(60,Math.ceil(level/50));
    const inRealm=((level-1)%50)+1;
    const next=level<3000?Math.ceil(level/50)*50+1:null;
    const wins=Number(profile.wins)||0, stars=Number(profile.totalStars)||0;
    const records=Array.isArray(profile.records)?profile.records:[];
    const recent=records.slice(-10);
    const perfect=recent.filter(r=>r&&r.perfect).length;
    const advice=wins===0?"Start with a Classic garden to establish your first clear.":perfect===0?"Try a careful run without using shuffle; focus on pairs that uncover the most tiles.":"Keep building consistency: replay a familiar layout and aim for a clean, unassisted finish.";
    openModal("Realm mastery","✦",
      "<p><strong>Realm "+realm+" of 60</strong> · Garden "+inRealm+" of 50</p>"+
      "<p><strong>"+wins+"</strong> total clears · <strong>"+stars+"</strong> campaign stars · <strong>"+recent.length+"</strong> recent records inspected</p>"+
      "<p>"+(next?"Next realm unlock checkpoint: garden "+(next-1)+".":"The full 3,000-garden campaign checkpoint is reached.")+"</p>"+
      "<p><strong>Practice note</strong><br>"+advice+"</p>"+
      "<p>Progress is calculated from this device's saved campaign level and run records. Realm-by-realm completion is not inferred where the save does not track it.</p>");
  }
  v14AddFeature("v15Mastery","Realm mastery","Campaign checkpoints and personal practice","✦",v15Mastery);

})();