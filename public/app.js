const socket=io();
const $=id=>document.getElementById(id);
let selectedAvatar="🦊",roomCode=null,isHost=false,ready=false,currentGame="reaction",memoryInput=[],memorySequence=[];
const screens=["home","shop","lobby","game","results","finished"];
const avatarNames={"🦊":"NEON FOX","🐼":"CYBER PANDA","🐸":"FROG BYTE","🐱":"PIXEL CAT","🐯":"TIGER NOVA","🐰":"MOON BUNNY","🐻":"BEAR BOLT","🐵":"MONKEY-X","🐧":"ICE PENGUIN","🦄":"STAR UNICORN","🐲":"DRAGON CORE","🐙":"OCTO-BOT"};
const cosmetics=[
 {id:"halo",name:"Neon Halo",icon:"💫",price:35,desc:"วงแหวนพลังงาน"},
 {id:"crown",name:"Pixel Crown",icon:"👑",price:60,desc:"มงกุฎแชมป์"},
 {id:"wings",name:"Cyber Wings",icon:"🪽",price:90,desc:"ปีกนีออน"},
 {id:"glasses",name:"Laser Shades",icon:"🕶️",price:45,desc:"แว่นเลเซอร์"},
 {id:"crown2",name:"Royal Aura",icon:"🔮",price:120,desc:"ออร่าราชวงศ์"},
 {id:"spark",name:"Star Spark",icon:"✨",price:25,desc:"ประกายดาว"}
];
let soundOn=true,audioCtx=null;
let progression=JSON.parse(localStorage.getItem("fvProgress")||'{"xp":0,"coins":0,"owned":[],"equipped":""}');
function saveProgress(){localStorage.setItem("fvProgress",JSON.stringify(progression));renderProgress();}
function renderProgress(){
 const level=Math.floor(progression.xp/100)+1,into=progression.xp%100;
 if($("levelValue"))$("levelValue").textContent=level;
 if($("xpLabel"))$("xpLabel").textContent=`${into} / 100 XP`;
 if($("xpBar"))$("xpBar").style.width=into+"%";
 if($("coinLabel"))$("coinLabel").textContent="🪙 "+progression.coins;
 if($("shopCoins"))$("shopCoins").textContent="🪙 "+progression.coins;
}
function tone(freq=440,duration=.12,type="sine",volume=.035){
 if(!soundOn)return;
 try{audioCtx=audioCtx||new(window.AudioContext||window.webkitAudioContext)();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(volume,audioCtx.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioCtx.currentTime+duration);o.connect(g);g.connect(audioCtx.destination);o.start();o.stop(audioCtx.currentTime+duration);}catch(e){}
}
function sfx(kind){if(kind==="win"){tone(523,.12);setTimeout(()=>tone(659,.14),100);setTimeout(()=>tone(784,.22),210);}else if(kind==="click")tone(620,.06,"triangle",.018);else if(kind==="start"){tone(392,.09);setTimeout(()=>tone(587,.15),110);}else tone(330,.1,"sine",.02);}
function burst(count=28){const layer=$("fxLayer");if(!layer)return;for(let i=0;i<count;i++){const p=document.createElement("i");p.className="particle";p.style.left=(Math.random()*100)+"%";p.style.setProperty("--drift",(Math.random()*240-120)+"px");p.style.setProperty("--delay",(Math.random()*.35)+"s");p.style.setProperty("--hue",Math.floor(Math.random()*360));layer.appendChild(p);setTimeout(()=>p.remove(),1600);}}
function updateAvatarStage(){
 if($("emojiHero"))$("emojiHero").textContent=selectedAvatar;
 if($("avatarName"))$("avatarName").textContent=avatarNames[selectedAvatar]||"NEON HERO";
 const item=cosmetics.find(c=>c.id===progression.equipped);
 if($("avatarTitle"))$("avatarTitle").textContent=item?item.name.toUpperCase():"STARTER HERO";
 
}
function renderShop(){
 if(!$("shopItems"))return;
 $("shopItems").innerHTML=cosmetics.map(c=>{const owned=progression.owned.includes(c.id),equipped=progression.equipped===c.id;return `<article class="shop-item"><div class="shop-item-icon">${c.icon}</div><b>${c.name}</b><small>${c.desc}</small><button class="${equipped?"equipped":owned?"secondary":"primary"}" data-buy="${c.id}" ${!owned&&progression.coins<c.price?"disabled":""}>${equipped?"สวมใส่อยู่":owned?"สวมใส่":`🪙 ${c.price} ซื้อ`}</button></article>`;}).join("");
}
function awardProgress(points){
 const xp=Math.max(20,Math.min(120,Math.round(points||35)));
 progression.xp+=xp;progression.coins+=Math.max(5,Math.round(xp/5));saveProgress();toast(`ได้รับ +${xp} XP และเหรียญโบนัส!`);sfx("win");burst(36);
}
function show(id){screens.forEach(s=>$(s).classList.toggle("hidden",s!==id));if(id==="shop")renderShop();}
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2400);}
function profile(){return{name:$("playerName").value.trim()||"Player",avatar:selectedAvatar};}
function emitAck(event,payload){return new Promise(resolve=>{const ack=res=>resolve(res||{ok:false,error:"เกิดข้อผิดพลาด"});if(payload===undefined)socket.emit(event,ack);else socket.emit(event,payload,ack);});}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function setGameTitle(title){$("gameTitle").textContent=title;}
document.querySelectorAll(".avatar-choice").forEach(b=>b.onclick=()=>{selectedAvatar=b.dataset.avatar;document.querySelectorAll(".avatar-choice").forEach(x=>x.classList.toggle("selected",x===b));$("selectedAvatar").textContent=selectedAvatar;updateAvatarStage();sfx("click");});
$("openShop").onclick=()=>{show("shop");sfx("click");};
$("closeShop").onclick=()=>show("home");
$("shopItems").onclick=e=>{const b=e.target.closest("[data-buy]");if(!b)return;const c=cosmetics.find(x=>x.id===b.dataset.buy);if(!c)return;if(progression.owned.includes(c.id)){progression.equipped=c.id;}else{if(progression.coins<c.price)return toast("เหรียญไม่พอ ลองเล่นเกมเพื่อสะสมเหรียญนะ");progression.coins-=c.price;progression.owned.push(c.id);progression.equipped=c.id;}saveProgress();renderShop();updateAvatarStage();sfx("win");burst(18);};
$("soundToggle").onclick=()=>{soundOn=!soundOn;$("soundToggle").textContent=soundOn?"🔊 เสียงเปิด":"🔇 เสียงปิด";$("soundToggle").setAttribute("aria-pressed",String(soundOn));if(soundOn)sfx("click");};
document.addEventListener("click",e=>{if(e.target.closest("button")&&!e.target.closest("#soundToggle"))sfx("click");});
renderProgress();updateAvatarStage();
async function create(isPublic){const r=await emitAck("room:create",{...profile(),roomName:$("roomName").value,isPublic});if(!r.ok)return toast(r.error);roomCode=r.code;isHost=true;ready=true;show("lobby");}
async function join(code){const r=await emitAck("room:join",{...profile(),code});if(!r.ok)return toast(r.error);roomCode=r.code;isHost=false;ready=false;show("lobby");}
$("createPrivate").onclick=()=>create(false);$("createPublic").onclick=()=>create(true);$("joinRoom").onclick=()=>join($("roomCode").value);$("refreshRooms").onclick=()=>socket.emit("rooms:list:request");
$("publicRooms").onclick=e=>{const b=e.target.closest("[data-code]");if(b)join(b.dataset.code);};
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);toast("คัดลอกรหัสห้องแล้ว");}catch{toast("รหัสห้อง: "+roomCode);}};
$("readyButton").onclick=()=>{ready=!ready;socket.emit("player:ready",ready);$("readyButton").textContent=ready?"ยกเลิกพร้อม":"พร้อมแล้ว";};
$("startEvent").onclick=async()=>{currentGame=$("gameSelect").value;const r=await emitAck("event:start",{gameId:currentGame,durationMinutes:Number($("durationSelect").value)});if(!r.ok)toast(r.error);};
$("leaveRoom").onclick=()=>location.reload();$("backHome").onclick=()=>location.reload();
$("backLobby").onclick=()=>{toast("เกมจบแล้ว กลับหน้าแรกเพื่อสร้างห้องใหม่ได้เลย");setTimeout(()=>location.reload(),900);};
socket.on("rooms:list",rooms=>{$("publicRooms").innerHTML=rooms.length?rooms.map(r=>`<div class="room-item"><div><b>${escapeHtml(r.name)}</b><small>${r.code} • ${r.count}/${r.maxPlayers} คน</small></div><button class="tiny" data-code="${r.code}">เข้าร่วม</button></div>`).join(""):'<p class="muted">ยังไม่มีห้องสาธารณะ</p>';});
socket.on("room:update",r=>{
 roomCode=r.code;isHost=r.hostId===socket.id;$("codeLabel").textContent=r.code;$("lobbyTitle").textContent=r.name;$("playerCount").textContent=r.count;
 $("players").innerHTML=r.players.map(p=>`<div class="player-card"><div class="player-avatar">${p.avatar}</div><div><b>${escapeHtml(p.name)}</b><small>${p.id===r.hostId?"เจ้าของห้อง":"ผู้เข้าแข่งขัน"}</small></div><span class="tag ${p.ready?"ready":""}">${p.ready?"พร้อม":"รอ"}</span></div>`).join("");
 $("startEvent").classList.toggle("hidden",!isHost);$("gameSelect").disabled=!isHost;$("readyButton").classList.toggle("hidden",isHost);
 $("lobbyMessage").textContent=`${r.count} คนในห้อง • ${isHost?"เลือกเกมแล้วกดเริ่ม":"กดพร้อมแล้วเพื่อรอเริ่ม"}`;
 $("gamePlayers").innerHTML=r.players.map(p=>`<span class="mini-player">${p.avatar} ${escapeHtml(p.name)}</span>`).join("");
 if(r.status==="lobby")show("lobby");
});
function gameShell(eyebrow,title,round=""){show("game");$("gameEyebrow").textContent=eyebrow;$("gameTitle").textContent=title;$("roundLabel").textContent=round?`รอบ ${round}`:"MINI GAME";}
socket.on("game:reaction:prepare",d=>{sfx("start");burst(12);gameShell("REACTION RUSH","Reaction Rush",d.round);$("gameContent").innerHTML='<p class="game-instruction">รอสัญญาณให้ดี อย่าเพิ่งกด!</p><div class="big-signal waiting">เตรียมตัว...</div><button id="reactionButton" class="reaction-button" disabled>รอสัญญาณ</button><p class="muted">เมื่อเห็น GO ให้กดปุ่มทันที</p>';});
socket.on("game:reaction:go",()=>{$(".big-signal")?.classList.remove("waiting");const s=document.querySelector(".big-signal");if(s){s.textContent="GO!";s.classList.add("go");}const b=$("reactionButton");if(b){b.disabled=false;b.textContent="กดเลย!";b.onclick=()=>{b.disabled=true;b.textContent="ส่งผลแล้ว";socket.emit("game:reaction:click");};}});
socket.on("game:reaction:progress",d=>{const s=document.querySelector(".game-instruction");if(s)s.textContent=`ตอบแล้ว ${d.completed}/${d.total} คน`;});
socket.on("game:quiz:question",d=>{sfx("start");gameShell("QUIZ BATTLE","Quiz Battle",`${d.index}/${d.total}`);$("gameContent").innerHTML=`<p class="game-instruction">เลือกคำตอบที่ถูกต้องก่อนหมดเวลา</p><h2>${escapeHtml(d.question)}</h2><div class="option-grid">${d.options.map((o,i)=>`<button class="option-button" data-choice="${i}">${escapeHtml(o)}</button>`).join("")}</div><p class="muted" id="answerStatus">เลือกคำตอบของคุณ</p>`;document.querySelectorAll("[data-choice]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-choice]").forEach(x=>x.disabled=true);b.classList.add("selected");$("answerStatus").textContent="ส่งคำตอบแล้ว รอเฉลย...";socket.emit("game:quiz:answer",Number(b.dataset.choice));});});
socket.on("game:quiz:reveal",d=>{const status=$("answerStatus");if(status)status.textContent=`เฉลย: ${d.correctText} • ตอบแล้ว ${d.answered}/${d.total} คน`;document.querySelectorAll("[data-choice]").forEach((b,i)=>{b.disabled=true;if(i===d.correct)b.classList.add("correct");});});
socket.on("game:memory:show",d=>{sfx("start");gameShell("MEMORY RUSH","Memory Rush");memorySequence=d.sequence;memoryInput=[];$("gameContent").innerHTML=`<p class="game-instruction">จำลำดับสีนี้ให้ได้! จะซ่อนในอีก 5 วินาที</p><div class="memory-seq">${d.sequence.join(" ")}</div><div class="muted">เตรียมความจำของคุณ...</div>`;setTimeout(()=>{if(!$("game")||$("game").classList.contains("hidden"))return;$("gameContent").innerHTML='<p class="game-instruction">แตะสีตามลำดับที่เห็น</p><div class="memory-seq" id="memoryInputView">_ _ _ _ _</div><div class="memory-buttons">'+["🔴","🔵","🟢","🟡"].map((c,i)=>`<button data-color="${i}">${c}</button>`).join("")+'</div><button id="memorySubmit" class="primary" disabled>ส่งคำตอบ</button><p class="muted" id="memoryHint">เลือกให้ครบ 5 สี</p>';document.querySelectorAll("[data-color]").forEach(b=>b.onclick=()=>{if(memoryInput.length>=5)return;memoryInput.push(Number(b.dataset.color));$("memoryInputView").textContent=memoryInput.map(i=>["🔴","🔵","🟢","🟡"][i]).join(" ")+" "+ "_ ".repeat(5-memoryInput.length);$("memorySubmit").disabled=memoryInput.length!==5;});$("memorySubmit").onclick=()=>{socket.emit("game:memory:answer",memoryInput);$("memorySubmit").disabled=true;$("memoryHint").textContent="ส่งคำตอบแล้ว รอผล...";};},5000);});
socket.on("game:memory:progress",d=>{const h=$("memoryHint");if(h)h.textContent=`ส่งคำตอบแล้ว ${d.completed}/${d.total} คน`;});
socket.on("game:maze:question",d=>{sfx("start");gameShell("MAZE ESCAPE","Maze Escape",`${d.index}/${d.total}`);$("gameContent").innerHTML=`<div class="big-signal">🗝️</div><p class="game-instruction">หาทางออกจากห้องนี้ให้เจอ</p><h2>${escapeHtml(d.question)}</h2><div class="option-grid">${d.options.map((o,i)=>`<button class="option-button" data-maze="${i}">${escapeHtml(o)}</button>`).join("")}</div><p class="muted" id="mazeStatus">เลือกประตูหนึ่งบาน</p>`;document.querySelectorAll("[data-maze]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-maze]").forEach(x=>x.disabled=true);$("mazeStatus").textContent="เลือกแล้ว! รอผู้เล่นคนอื่น...";socket.emit("game:maze:answer",Number(b.dataset.maze));});});
socket.on("game:maze:reveal",d=>{const h=$("mazeStatus");if(h)h.textContent=`ผ่านห้องแล้ว ${d.answered}/${d.total} คนตอบ`;});
socket.on("game:dash:start",d=>{sfx("start");burst(20);gameShell("PIXEL DASH","Pixel Dash");$("gameContent").innerHTML=`<p class="game-instruction">กดปุ่มให้เร็วที่สุดเพื่อพาตัวละครวิ่งเข้าเส้นชัย!</p><div class="big-signal">🏃‍♂️💨</div><div class="progress"><span id="dashProgress"></span></div><p id="dashCount">0 / ${d.goal} ก้าว</p><button id="dashButton" class="dash-button">แตะเพื่อวิ่ง! 🏁</button><p class="muted">เวลา 15 วินาที หรือครบ ${d.goal} ก้าวก่อน</p>`;let count=0;$("dashButton").onclick=()=>{socket.emit("game:dash:tap");count++;$("dashCount").textContent=`${count} / ${d.goal} ก้าว`;};});
socket.on("game:dash:progress",d=>{const me=d.players.find(p=>p.name===($("playerName").value.trim()||"Player"));if(me&&$("dashProgress"))$("dashProgress").style.width=(me.count/30*100)+"%";});
socket.on("game:dash:results",d=>{if($("gameContent"))$("gameContent").innerHTML=`<h2>🏁 เข้าเส้นชัย!</h2><div class="result-list">${d.ranked.map((p,i)=>`<div class="result-row"><b>#${i+1}</b><span>${escapeHtml(p.name)}</span><strong>${p.count} ก้าว • +${p.points}</strong></div>`).join("")}</div>`;});
socket.on("game:reaction:results",d=>{$("roundResults").innerHTML=d.results.length?d.results.map((r,i)=>`<div class="result-row"><b>#${i+1}</b><span>${escapeHtml(r.name)}</span><strong>${(r.timeMs/1000).toFixed(3)} วิ • +${r.points}</strong></div>`).join(""):'<p class="muted">ไม่มีผู้เล่นกดทันเวลา</p>';});
socket.on("game:party:challenge",d=>{sfx("start");gameShell("PARTY MIX • "+d.kind,"🎉 "+d.kind,""+d.round);$("partyTimer").classList.remove("hidden");$("gameContent").innerHTML=`<p class="game-instruction">ตอบให้ไว! คำตอบถูกได้ 100 คะแนน</p><h2>${escapeHtml(d.question)}</h2><div class="option-grid">${d.options.map((o,i)=>`<button class="option-button" data-party-choice="${i}">${escapeHtml(o)}</button>`).join("")}</div><p class="muted" id="partyStatus">เลือกคำตอบของคุณ</p>`;document.querySelectorAll("[data-party-choice]").forEach(b=>b.onclick=()=>{document.querySelectorAll("[data-party-choice]").forEach(x=>x.disabled=true);b.classList.add("selected");$("partyStatus").textContent="ส่งคำตอบแล้ว!";socket.emit("game:party:answer",Number(b.dataset.partyChoice));});});
socket.on("game:party:clock",d=>{if($("partyTime"))$("partyTime").textContent=String(Math.floor(d.remaining/60)).padStart(2,"0")+":"+String(d.remaining%60).padStart(2,"0");});
socket.on("game:party:feedback",d=>{const h=$("partyStatus");if(h)h.textContent=d.correct?"✅ ถูกต้อง! +100 คะแนน":"ยังไม่ถูก รอบหน้าลองใหม่!";});
socket.on("game:party:progress",d=>{const h=$("partyStatus");if(h)h.textContent+=` • ตอบแล้ว ${d.answered}/${d.total} คน`;});
socket.on("game:finished",d=>{$("partyTimer")?.classList.add("hidden");awardProgress(d.leaderboard?.find(p=>p.id===socket.id)?.score||35);show("results");$("resultMessage").textContent=d.title;$("roundResults").innerHTML=$("roundResults").innerHTML||'<p class="muted">คะแนนรวมอัปเดตแล้ว</p>';$("finalBoard").innerHTML=d.leaderboard.map((p,i)=>`<div class="board-row"><span class="rank">#${i+1}</span><span>${p.avatar||"🎮"} ${escapeHtml(p.name)}</span><strong>${p.score} แต้ม</strong></div>`).join("");});
socket.on("room:update",r=>{if(r.status==="results"){/* results are displayed by game:finished */}if(r.status==="finished"){show("finished");}});
