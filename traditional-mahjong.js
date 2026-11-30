(()=>{"use strict";
const $=id=>document.getElementById(id), suits=["m","p","s"], honors=["E","S","W","N","Wh","G","R"], faces=[...suits.flatMap(s=>Array.from({length:9},(_,i)=>s+(i+1))),...honors], names=["You","East AI","South AI","West AI"];
const label=t=>({E:"East",S:"South",W:"West",N:"North",Wh:"White dragon",G:"Green dragon",R:"Red dragon"})[t]||({m:"Characters",p:"Dots",s:"Bamboo"})[t[0]]+" "+(t.length===2?t[1]:"");
const face=t=>({E:"東",S:"南",W:"西",N:"北",Wh:"白",G:"發",R:"中"})[t]||({m:["","一","二","三","四","五","六","七","八","九"],p:["","①","②","③","④","⑤","⑥","⑦","⑧","⑨"],s:["","1","2","3","4","5","6","7","8","9"]})[t[0]][+t[1]]+({m:"萬",p:"",s:"索"})[t[0]];
const sort=h=>h.sort((a,b)=>faces.indexOf(a)-faces.indexOf(b)), count=(h,t)=>h.filter(x=>x===t).length;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function meldable(c,n){if(!n)return Object.values(c).every(v=>!v);let t=faces.find(x=>c[x]>0);if(!t)return false;if(c[t]>=3){c[t]-=3;if(meldable(c,n-1)){c[t]+=3;return true}c[t]+=3}if(suits.includes(t[0])&&+t[1]<=7){let a=t[0]+(+t[1]+1),b=t[0]+(+t[1]+2);if(c[a]&&c[b]){c[t]--;c[a]--;c[b]--;if(meldable(c,n-1)){c[t]++;c[a]++;c[b]++;return true}c[t]++;c[a]++;c[b]++}}return false}
function win(h,openMelds=0){
 if(!Number.isInteger(openMelds)||openMelds<0||openMelds>4||h.length!==14-openMelds*3)return false;
 const c={};h.forEach(t=>c[t]=(c[t]||0)+1);
 if(openMelds===0&&Object.values(c).filter(v=>v===2).length===7)return true;
 const needed=4-openMelds;
 for(const t of faces)if((c[t]||0)>=2){c[t]-=2;const ok=meldable(c,needed);c[t]+=2;if(ok)return true}
 return false
}
function tenpai(h,openMelds=0){return h.length===13-openMelds*3&&faces.some(t=>win([...h,t],openMelds))}
function hasYaku(h,player,openMelds=0){
 if(player.riichi)return true;
 const all=[...h,...player.melds.flat()];
 if(all.every(t=>suits.includes(t[0])&&+t[1]>=2&&+t[1]<=8))return true;
 for(const t of ["Wh","G","R"])if(count(all,t)>=3)return true;
 return false
}
function aiDiscardIndex(hand){
 let best=Infinity,index=0;
 const value=t=>{
  const n=count(hand,t),suited=suits.includes(t[0]),rank=suited?+t[1]:0;
  let support=0;
  if(suited)for(const d of [-2,-1,1,2]){const r=rank+d;if(r>=1&&r<=9&&hand.includes(t[0]+r))support+=Math.abs(d)===1?2.4:1.1}
  const isolated=suited&&!hand.some(x=>x[0]===t[0]&&Math.abs(+x[1]-rank)<=2);
  return (n>1?5:0)+support+(suited?(rank===1||rank===9?-.6:0):-.8)+(isolated?-1.8:0)+Math.random()*.15;
 };
 hand.forEach((t,i)=>{const v=value(t);if(v<best){best=v;index=i}});
 return index
}
function yaku(h){return h.every(t=>suits.includes(t[0])&&+t[1]>=2&&+t[1]<=8)||honors.slice(4).some(t=>count(h,t)>=3)||honors.slice(0,4).some(t=>count(h,t)>=3)}
let g=null;
function say(s){$("tmMessage").textContent=s}
function note(s){g.log.unshift(s);g.log=g.log.slice(0,7);$("tmLog").innerHTML=g.log.map(x=>"<li>"+x+"</li>").join("")}
function deal(rule){let wall=shuffle(faces.flatMap(t=>[t,t,t,t])),players=Array.from({length:4},()=>({hand:[],river:[],melds:[],score:25000,riichi:false}));for(let i=0;i<13;i++)players.forEach(p=>p.hand.push(wall.pop()));players[0].hand.push(wall.pop());players.forEach(p=>sort(p.hand));g={rule,wall,players,turn:0,phase:"discard",last:null,finished:false,sticks:0,log:[],riichiPending:false};note("New "+rule+" hand dealt.");render();say("Your turn. Discard one tile.");}
function render(){if(!g)return;$("tmRuleName").textContent=({chinese:"Chinese Mahjong",hk:"Hong Kong Mahjong",riichi:"Japanese Riichi"})[g.rule];$("tmWall").textContent=g.wall.length+" tiles";$("tmTurn").textContent=names[g.turn]+(g.turn===0?" · your turn":" · AI turn");$("tmScores").innerHTML=g.players.map((p,i)=>"<span><b>"+names[i]+"</b> "+p.score.toLocaleString()+(p.riichi?" · Riichi":"")+"</span>").join("");$("tmHand").innerHTML=g.players[0].hand.map((t,i)=>'<button class="tm-tile" data-i="'+i+'" aria-label="'+label(t)+'">'+face(t)+'</button>').join("");$("tmHand").querySelectorAll("button").forEach(b=>b.onclick=()=>discard(+b.dataset.i));$("tmDiscards").innerHTML=g.players.map((p,i)=>'<div class="tm-river"><b>'+names[i]+'</b><div>'+p.river.map(t=>'<span>'+face(t)+'</span>').join("")+'</div></div>').join("");$("tmMelds").textContent=g.players[0].melds.map(m=>m.map(face).join(" ")).join(" · ")||"None";$("tmDraw").disabled=g.finished||g.turn!==0||g.phase!=="draw";$("tmRiichi").disabled=g.finished||g.rule!=="riichi"||g.turn!==0||g.players[0].riichi||g.players[0].melds.length>0||!(g.players[0].hand.length===14&&g.players[0].hand.some((_,i)=>tenpai(g.players[0].hand.filter((_,j)=>j!==i))));$("tmTsumo").disabled=g.finished||g.turn!==0||!win(g.players[0].hand,g.players[0].melds.length)||(g.rule==="riichi"&&!hasYaku(g.players[0].hand,g.players[0],g.players[0].melds.length));window.JadeMahjong3D?.sync(g)}
function discard(i){if(!g||g.finished||g.turn!==0||g.phase!=="discard")return;let p=g.players[0],t=p.hand.splice(i,1)[0];p.river.push(t);if(g.riichiPending){if(tenpai(p.hand,p.melds.length)){p.riichi=true;p.score-=1000;g.sticks++;note("You declared Riichi and placed 1,000 points.");}else{say("That discard does not leave a tenpai hand; Riichi was not declared.");}g.riichiPending=false}g.last={tile:t,from:0};g.phase="draw";note("You discarded "+label(t)+".");render();afterDiscard()}
function afterDiscard(){if(!g||g.finished)return;const hand=g;let d=g.last;for(let step=1;step<=3;step++){let idx=(d.from+step)%4;if(win([...g.players[idx].hand,d.tile],g.players[idx].melds.length)&&(g.rule!=="riichi"||hasYaku([...g.players[idx].hand,d.tile],g.players[idx],g.players[idx].melds.length))){finish(names[idx]+" wins by discard!",idx);return}}
 if(d.from!==0){
  const p=g.players[0],h=p.hand,t=d.tile,pon=count(h,t)>=2;
  const chi=d.from===3&&suits.includes(t[0])&&[[+t[1]-2,+t[1]-1],[+t[1]-1,+t[1]+1],[+t[1]+1,+t[1]+2]].some(a=>a.every(n=>n>=1&&n<=9&&h.includes(t[0]+n)));
  const ron=win([...h,t],p.melds.length)&&(g.rule!=="riichi"||hasYaku([...h,t],p,p.melds.length));
  if(pon||chi||ron){$("tmClaim").classList.remove("hidden");$("tmPon").disabled=!pon;$("tmChi").disabled=!chi;$("tmRon").disabled=!ron;$("tmClaimText").textContent="Claim "+label(t)+"?";return}
 }
 for(let step=1;step<=3;step++){
  const idx=(d.from+step)%4;if(idx===0)continue;
  const p=g.players[idx],t=d.tile,pon=count(p.hand,t)>=2;
  let sequence=null;
  if(step===1&&suits.includes(t[0])){const n=+t[1],s=t[0];sequence=[[n-2,n-1],[n-1,n+1],[n+1,n+2]].find(a=>a.every(x=>x>0&&x<10&&p.hand.includes(s+x)))||null}
  if(pon||sequence){
   if(pon){p.hand.splice(p.hand.indexOf(t),1);p.hand.splice(p.hand.indexOf(t),1);p.melds.push([t,t,t])}
   else{sequence.forEach(x=>p.hand.splice(p.hand.indexOf(t[0]+x),1));p.melds.push([t[0]+sequence[0],t,t[0]+sequence[1]].sort((a,b)=>faces.indexOf(a)-faces.indexOf(b)))}
   g.turn=idx;g.phase="discard";g.last=null;note(names[idx]+" claimed "+(pon?"Pon":"Chi")+" on "+label(t)+".");
   setTimeout(()=>{if(g!==hand||hand.finished)return;const q=hand.players[idx],pick=aiDiscardIndex(q.hand),tile=q.hand.splice(pick,1)[0];q.river.push(tile);hand.last={tile,from:idx};hand.phase="draw";note(names[idx]+" discarded "+label(tile)+".");render();setTimeout(()=>{if(g===hand)afterDiscard()},220)},250);
   return
  }
 }
 next()}
function next(){if(!g||g.finished)return;const hand=g;if(!hand.wall.length){finish("Draw — the wall is empty.",-1);return}hand.turn=(hand.last.from+1)%4;hand.last=null;hand.phase="draw";const idx=hand.turn;if(idx===0){draw(0);return}setTimeout(()=>{if(g===hand&&!hand.finished)draw(idx)},350)}
function draw(i){if(!g||g.finished)return;const hand=g;if(!g.wall.length){finish("Draw — the wall is empty.",-1);return}let p=g.players[i];p.hand.push(g.wall.pop());sort(p.hand);g.turn=i;g.phase="discard";if(i===0){render();say("Drawn. Choose a tile to discard.");return}if(win(p.hand,p.melds.length)&&(g.rule!=="riichi"||hasYaku(p.hand,p,p.melds.length))){finish(names[i]+" wins by self-draw!",i);return}let pick=aiDiscardIndex(p.hand);let t=p.hand.splice(pick,1)[0];p.river.push(t);g.last={tile:t,from:i};g.phase="draw";note(names[i]+" discarded "+label(t)+".");render();setTimeout(()=>{if(g===hand)afterDiscard()},220)}
function claim(k){if(!g||g.finished||!g.last)return;$("tmClaim").classList.add("hidden");if(k==="pass"){next();return}let p=g.players[0],t=g.last.tile;if(k==="ron"){if(!win([...p.hand,t],p.melds.length)||(g.rule==="riichi"&&!hasYaku([...p.hand,t],p,p.melds.length))){say("Ron is not a legal win for this hand.");return}finish("You win by Ron!",0);return}if(k==="pon"){for(let i=0;i<2;i++)p.hand.splice(p.hand.indexOf(t),1);p.melds.push([t,t,t])}if(k==="chi"){let n=+t[1],s=t[0],pair=[[n-2,n-1],[n-1,n+1],[n+1,n+2]].find(a=>a.every(x=>x>0&&x<10&&p.hand.includes(s+x)));if(!pair){next();return}pair.forEach(x=>p.hand.splice(p.hand.indexOf(s+x),1));p.melds.push([s+pair[0],t,s+pair[1]].sort((a,b)=>faces.indexOf(a)-faces.indexOf(b)))}sort(p.hand);g.turn=0;g.phase="discard";g.last=null;render();say("Claim made. Discard one tile.")}
function finish(msg,w){if(!g||g.finished)return;g.finished=true;if(w>=0){let base=g.rule==="riichi"?8000:g.rule==="hk"?4000:3000;g.players[w].score+=base+g.sticks*1000;g.sticks=0}render();say(msg+" Select New hand to continue.");}
function riichi(){if(!g||g.finished||g.rule!=="riichi"||g.players[0].riichi||g.players[0].melds.length)return;let can=g.players[0].hand.length===14&&g.players[0].hand.some((_,i)=>tenpai(g.players[0].hand.filter((_,j)=>j!==i),g.players[0].melds.length));if(!can)return;g.riichiPending=true;say("Riichi selected. Discard a tile that leaves your hand in tenpai.");}
function tsumo(){if(!g||g.finished)return;const p=g.players[0];if(!win(p.hand,p.melds.length))return;if(g.rule==="riichi"&&!hasYaku(p.hand,p,p.melds.length)){say("Riichi requires a valid yaku. Declare Riichi or complete a yaku hand.");return}finish("You win by Tsumo!",0)}
window.JadeMahjong3DGame={discard:i=>discard(i),getState:()=>g};
function mount(){if($("traditionalScreen"))return;let s=document.createElement("section");s.id="traditionalScreen";s.className="tm-screen hidden";s.innerHTML='<header class="tm-top"><button class="tool-button" id="tmBack">← Game menu</button><div><p class="eyebrow">JADE DYNASTY · FOUR SEATS</p><h2>Traditional Mahjong</h2></div><button class="tool-button" id="tmNew">New hand</button></header><div class="tm-controls"><label>RULE SET <select id="tmRule"><option value="chinese">Chinese Mahjong</option><option value="hk">Hong Kong Mahjong</option><option value="riichi">Japanese Riichi</option></select></label><button class="landing-primary" id="tmStart">Start table</button><b id="tmRuleName">Choose a rule set</b></div><main class="tm-table"><div class="tm-table-head"><span>East round</span><span id="tmWall">136 tiles</span><span id="tmTurn">Waiting</span></div><section class="tm3d-stage" id="tm3dStage" aria-label="Interactive three-dimensional Mahjong table"><div class="tm3d-heading"><span>THREE-DIMENSIONAL TABLE</span><small id="tm3dStatus">Preparing the table…</small></div><div id="tm3dCanvas" class="tm3d-canvas"></div><div class="tm3d-help">Select one of your raised tiles in the 3D table to discard it. The tile controls below remain available as an accessible alternative.</div></section><div id="tmScores" class="tm-scores"></div><div id="tmDiscards" class="tm-rivers"></div><div class="tm-centre">JADE DYNASTY<small>Four seats · three local AI opponents</small></div><div class="tm-meld-area"><b>Your exposed melds</b><div id="tmMelds">None</div></div><p id="tmMessage" class="tm-message" aria-live="polite">Choose a rule set and start a table.</p><div id="tmClaim" class="tm-claim hidden"><b id="tmClaimText">Claim tile?</b><button id="tmRon">Ron</button><button id="tmPon">Pon</button><button id="tmChi">Chi</button><button id="tmPass">Pass</button></div><div class="tm-hand-label">YOUR HAND <span>Choose a tile to discard</span></div><div id="tmHand" class="tm-hand"></div><div class="tm-actions"><button id="tmDraw" class="tool-button">Draw tile</button><button id="tmRiichi" class="tool-button">Declare Riichi</button><button id="tmTsumo" class="landing-primary">Tsumo · Win</button></div></main><aside class="tm-history"><b>Recent table events</b><ol id="tmLog"></ol></aside><p class="tm-footnote">Playable local practice implementation. Core dealing, drawing, discarding, hand-completion, Pon/Chi/Ron and Riichi declaration are included. Full tournament scoring, complete yaku/fan tables, kans, flowers and seat rotation are not yet implemented.</p>';document.querySelector(".app-shell").appendChild(s);$("tmBack").onclick=()=>{s.classList.add("hidden");$("landingScreen").classList.remove("hidden");g=null};$("tmStart").onclick=()=>deal($("tmRule").value);$("tmNew").onclick=()=>deal(g?.rule||$("tmRule").value);$("tmDraw").onclick=()=>{if(g&&g.turn===0&&g.phase==="draw")draw(0)};$("tmRiichi").onclick=riichi;$("tmTsumo").onclick=tsumo;$("tmRon").onclick=()=>claim("ron");$("tmPon").onclick=()=>claim("pon");$("tmChi").onclick=()=>claim("chi");$("tmPass").onclick=()=>claim("pass")}
function open(){mount();$("landingScreen").classList.add("hidden");$("gameScreen").classList.add("hidden");$("traditionalScreen").classList.remove("hidden");window.JadeMahjong3D?.mount()}
function add(){let host=$("landingMore")||$("landingScreen");if(!host||$("traditionalModeButton"))return;let b=document.createElement("button");b.id="traditionalModeButton";b.className="feature-card tm-entry";b.innerHTML='<span class="feature-symbol">麻</span><span><strong>Traditional Mahjong</strong><small>Chinese · Hong Kong · Japanese Riichi · 4 seats</small></span><b>↗</b>';b.onclick=open;host.appendChild(b)}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",add);else add();
})();