const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const crypto = require("crypto");

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;
const rooms = new Map();

app.use(express.static("public"));
app.get("/health", (_, res) => res.json({ ok: true, rooms: rooms.size }));

const makeCode = () => crypto.randomBytes(2).toString("hex").toUpperCase();
const clean = (v, fallback = "Player") => String(v || fallback).trim().replace(/[<>]/g, "").slice(0, 18) || fallback;
const avatars = new Set(["🦊","🐼","🐸","🐱","🐯","🐰","🐻","🐵","🐧","🦄","🐲","🐙"]);
const games = new Set(["reaction","quiz","memory","maze","dash","party"]);

const quizQuestions = [
  {q:"ดาวเคราะห์ดวงใดอยู่ใกล้ดวงอาทิตย์ที่สุด?", a:["โลก","ดาวพุธ","ดาวอังคาร","ดาวเสาร์"], c:1},
  {q:"สีใดเกิดจากการผสมสีน้ำเงินกับสีเหลือง?", a:["สีเขียว","สีม่วง","สีส้ม","สีชมพู"], c:0},
  {q:"1 ชั่วโมงมีกี่นาที?", a:["30 นาที","45 นาที","60 นาที","90 นาที"], c:2},
  {q:"สัตว์ชนิดใดเป็นสัตว์เลี้ยงลูกด้วยนม?", a:["ฉลาม","โลมา","ปลาทอง","เต่า"], c:1},
  {q:"ประเทศไทยมีเมืองหลวงชื่ออะไร?", a:["เชียงใหม่","ภูเก็ต","กรุงเทพมหานคร","ขอนแก่น"], c:2}
];
const mazeQuestions = [
  {q:"หน้าประตูมีรูปพระอาทิตย์กำกับ ทางที่ควรเลือกคือ?",a:["ประตูรูปพระอาทิตย์","ประตูรูปพระจันทร์","ประตูรูปเมฆ"],c:0},
  {q:"ป้ายบอกว่าให้ตามลูกศรสีเขียว คุณจะเลือกอะไร?",a:["ลูกศรแดง","ลูกศรเขียว","ลูกศรน้ำเงิน"],c:1},
  {q:"กุญแจมีสัญลักษณ์รูปดาว ควรเปิดประตูใด?",a:["ประตูรูปหัวใจ","ประตูรูปดาว","ประตูรูปวงกลม"],c:1},
  {q:"ทางออกอยู่ทางทิศเหนือ สัญลักษณ์ใดแทนทิศเหนือบนแผนที่?",a:["N","S","W"],c:0},
  {q:"สะพานที่ปลอดภัยมีไฟสว่าง ทางไหนควรไป?",a:["ทางมืด","ทางมีไฟสว่าง","ทางที่มีป้ายห้าม"],c:1}
];
const colors = ["🔴","🔵","🟢","🟡"];

function publicRoom(r) {
  return { code:r.code, name:r.name, isPublic:r.isPublic, status:r.status, count:r.players.size, maxPlayers:r.maxPlayers };
}
function snapshot(r) {
  return {
    ...publicRoom(r), hostId:r.hostId,
    players:[...r.players.values()].map(p=>({id:p.id,name:p.name,avatar:p.avatar,ready:p.ready,score:p.score})),
    game:r.gameId, round:r.round,
    leaderboard:[...r.players.values()].map(p=>({id:p.id,name:p.name,avatar:p.avatar,score:p.score})).sort((a,b)=>b.score-a.score)
  };
}
function update(r){ io.to(r.code).emit("room:update", snapshot(r)); }
function listRooms(){ io.emit("rooms:list", [...rooms.values()].filter(r=>r.isPublic && r.status==="lobby").map(publicRoom)); }
function ack(cb, data){ if(typeof cb==="function") cb(data); }
function leave(socket) {
  const code=socket.data.roomCode;
  if(!code || !rooms.has(code)) return;
  const r=rooms.get(code); r.players.delete(socket.id); socket.leave(code); socket.data.roomCode=null;
  if(!r.players.size) rooms.delete(code);
  else { if(r.hostId===socket.id) r.hostId=r.players.keys().next().value; update(r); }
  listRooms();
}
function finish(r, title="รอบการแข่งขันจบแล้ว") {
  if(!r || r.status!=="playing") return;
  r.status="results";
  if(r.partyInterval)clearInterval(r.partyInterval);if(r.partyClock)clearInterval(r.partyClock);
  const board=snapshot(r).leaderboard;
  io.to(r.code).emit("game:finished",{title,leaderboard:board,round:r.round});
  update(r); listRooms();
}
function startReaction(r) {
  r.round=1; r.reaction={phase:"waiting",results:new Map(),startsAt:null};
  io.to(r.code).emit("game:reaction:prepare",{round:r.round});
  const wait=1800+Math.floor(Math.random()*2200);
  setTimeout(()=>{
    if(r.status!=="playing" || r.gameId!=="reaction" || r.reaction.phase!=="waiting") return;
    r.reaction.phase="go"; r.reaction.startsAt=Date.now();
    io.to(r.code).emit("game:reaction:go",{startedAt:r.reaction.startsAt});
    setTimeout(()=>finishReaction(r),12000);
  },wait);
}
function finishReaction(r) {
  if(r.status!=="playing" || r.reaction.phase==="done") return;
  r.reaction.phase="done";
  const ranked=[...r.reaction.results.entries()].sort((a,b)=>a[1]-b[1]);
  const points=[100,90,80,70,60];
  ranked.forEach(([id],i)=>{const p=r.players.get(id); if(p)p.score+=points[i]||30;});
  r.status="results";
  const results=ranked.map(([id,ms],i)=>({id,name:r.players.get(id)?.name||"Player",timeMs:ms,points:points[i]||30}));
  io.to(r.code).emit("game:reaction:results",{results,leaderboard:snapshot(r).leaderboard,round:r.round});
  io.to(r.code).emit("game:finished",{title:"Reaction Rush จบแล้ว!",leaderboard:snapshot(r).leaderboard,round:r.round});
  update(r); listRooms();
}
function quizQuestion(r) {
  if(r.questionIndex>=quizQuestions.length) return finish(r,"Quiz Battle จบแล้ว!");
  const q=quizQuestions[r.questionIndex];
  r.answers=new Map();
  r.questionStarted=Date.now();
  io.to(r.code).emit("game:quiz:question",{index:r.questionIndex+1,total:quizQuestions.length,question:q.q,options:q.a});
  clearTimeout(r.timer);
  r.timer=setTimeout(()=>revealQuiz(r),12000);
}
function revealQuiz(r) {
  if(r.status!=="playing" || r.gameId!=="quiz") return;
  const q=quizQuestions[r.questionIndex];
  for(const [id,answer] of r.answers.entries()){
    const p=r.players.get(id); if(p && answer.choice===q.c) p.score += 100 + Math.max(0,Math.floor((12000-answer.ms)/300));
  }
  io.to(r.code).emit("game:quiz:reveal",{correct:q.c,correctText:q.a[q.c],answered:r.answers.size,total:r.players.size});
  clearTimeout(r.timer);
  r.timer=setTimeout(()=>{r.questionIndex++;quizQuestion(r);},2500);
}
function startQuiz(r){r.questionIndex=0;quizQuestion(r);}
function startMemory(r) {
  r.round=1;
  r.sequence=Array.from({length:5},()=>Math.floor(Math.random()*4));
  r.memoryDone=new Set();
  io.to(r.code).emit("game:memory:show",{sequence:r.sequence.map(i=>colors[i]),duration:5000});
  r.timer=setTimeout(()=>finishMemory(r),25000);
}
function finishMemory(r) {
  if(r.status!=="playing" || r.gameId!=="memory") return;
  finish(r,"Memory Rush จบแล้ว!");
}
function startMaze(r) {
  r.questionIndex=0; r.mazeAnswers=new Map();
  sendMazeQuestion(r);
}
function sendMazeQuestion(r) {
  if(r.questionIndex>=mazeQuestions.length) return finish(r,"Maze Escape จบแล้ว!");
  r.mazeAnswers.clear();
  const q=mazeQuestions[r.questionIndex];
  io.to(r.code).emit("game:maze:question",{index:r.questionIndex+1,total:mazeQuestions.length,question:q.q,options:q.a});
  clearTimeout(r.timer);
  r.timer=setTimeout(()=>revealMaze(r),12000);
}
function revealMaze(r) {
  if(r.status!=="playing" || r.gameId!=="maze") return;
  const q=mazeQuestions[r.questionIndex];
  for(const [id,choice] of r.mazeAnswers.entries()){
    const p=r.players.get(id); if(p && choice===q.c) p.score+=100;
  }
  io.to(r.code).emit("game:maze:reveal",{correct:q.c,answered:r.mazeAnswers.size,total:r.players.size});
  clearTimeout(r.timer);
  r.timer=setTimeout(()=>{r.questionIndex++;sendMazeQuestion(r);},2200);
}
function startDash(r) {
  r.dashCounts=new Map([...r.players.keys()].map(id=>[id,0]));
  io.to(r.code).emit("game:dash:start",{duration:15000,goal:30});
  clearTimeout(r.timer);
  r.timer=setTimeout(()=>finishDash(r),15000);
}
function finishDash(r) {
  if(r.status!=="playing" || r.gameId!=="dash") return;
  const ranked=[...r.dashCounts.entries()].sort((a,b)=>b[1]-a[1]);
  const points=[100,90,80,70,60];
  ranked.forEach(([id],i)=>{const p=r.players.get(id);if(p)p.score+=points[i]||30;});
  io.to(r.code).emit("game:dash:results",{ranked:ranked.map(([id,count])=>({name:r.players.get(id)?.name||"Player",count,points:points[ranked.findIndex(x=>x[0]===id)]||30}))});
  finish(r,"Pixel Dash จบแล้ว!");
}
function startPartyMix(r,durationMinutes) {
  const duration=Math.max(1,Math.min(10,Number(durationMinutes)||3))*60*1000;
  r.partyEndsAt=Date.now()+duration; r.partyRound=0; r.partyAnswers=new Set();
  const challenges=[
    ()=>{const a=2+Math.floor(Math.random()*18),b=2+Math.floor(Math.random()*18);return {kind:"คณิตคิดไว",q:`${a} + ${b} = ?`,opts:[String(a+b),String(a+b+2),String(Math.abs(a-b)),String(a+b+5)],correct:0};},
    ()=>{const e=["🍉","🍋","🍇","🍓"];const target=e[Math.floor(Math.random()*e.length)];return {kind:"Emoji Hunt",q:`หาอีโมจิ ${target}`,opts:[target,e.filter(x=>x!==target)[0],e.filter(x=>x!==target)[1],e.filter(x=>x!==target)[2]],correct:0};},
    ()=>{const e=["🐸","🐸","🐸","🐼"];for(let i=e.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[e[i],e[j]]=[e[j],e[i]];}return {kind:"ตัวไหนไม่เหมือนเพื่อน",q:"เลือกอีโมจิที่แตกต่าง",opts:e,correct:e.findIndex(x=>x!=="🐸")};},
    ()=>{const n=1+Math.floor(Math.random()*8);return {kind:"จำเลขให้แม่น",q:`จำเลขนี้: ${n}${n+2}${n+4} แล้วเลือกเลขตัวกลาง`,opts:[String(n),String(n+2),String(n+4),String(n+6)],correct:1};}
  ];
  const send=()=>{
    if(r.status!=="playing"||r.gameId!=="party")return;
    if(Date.now()>=r.partyEndsAt){clearInterval(r.partyInterval);return finish(r,"Party Mix จบการแข่งขัน!");}
    r.partyRound++;r.partyCurrent=challenges[Math.floor(Math.random()*challenges.length)]();r.partyAnswers.clear();
    io.to(r.code).emit("game:party:challenge",{round:r.partyRound,kind:r.partyCurrent.kind,question:r.partyCurrent.q,options:r.partyCurrent.opts,remaining:Math.ceil((r.partyEndsAt-Date.now())/1000)});
  };
  send();r.partyInterval=setInterval(send,12000);
  r.partyClock=setInterval(()=>{if(r.status!=="playing")return clearInterval(r.partyClock);io.to(r.code).emit("game:party:clock",{remaining:Math.max(0,Math.ceil((r.partyEndsAt-Date.now())/1000))});},1000);
}
function beginGame(r,gameId,durationMinutes=3) {
  r.gameId=gameId; r.status="playing"; r.round=1;
  for(const p of r.players.values()) p.ready=true;
  update(r);
  if(gameId==="reaction") startReaction(r);
  if(gameId==="quiz") startQuiz(r);
  if(gameId==="memory") startMemory(r);
  if(gameId==="maze") startMaze(r);
  if(gameId==="dash") startDash(r);
  if(gameId==="party") startPartyMix(r,durationMinutes);
}

io.on("connection",socket=>{
  socket.emit("rooms:list", [...rooms.values()].filter(r=>r.isPublic && r.status==="lobby").map(publicRoom));
  socket.on("rooms:list:request",()=>socket.emit("rooms:list",[...rooms.values()].filter(r=>r.isPublic && r.status==="lobby").map(publicRoom)));
  socket.on("room:create",(payload={},cb)=>{
    leave(socket); let code; do{code=makeCode();}while(rooms.has(code));
    const r={code,name:clean(payload.roomName,"FunVerse Party"),isPublic:!!payload.isPublic,maxPlayers:100,hostId:socket.id,status:"lobby",players:new Map(),gameId:"reaction",round:0};
    r.players.set(socket.id,{id:socket.id,name:clean(payload.name),avatar:avatars.has(payload.avatar)?payload.avatar:"🦊",ready:true,score:0});
    rooms.set(code,r);socket.join(code);socket.data.roomCode=code;ack(cb,{ok:true,code});update(r);listRooms();
  });
  socket.on("room:join",(payload={},cb)=>{
    leave(socket);const code=String(payload.code||"").toUpperCase().trim();const r=rooms.get(code);
    if(!r)return ack(cb,{ok:false,error:"ไม่พบห้องนี้"});
    if(r.status!=="lobby")return ack(cb,{ok:false,error:"ห้องเริ่มเกมแล้ว"});
    if(r.players.size>=r.maxPlayers)return ack(cb,{ok:false,error:"ห้องเต็มแล้ว"});
    r.players.set(socket.id,{id:socket.id,name:clean(payload.name),avatar:avatars.has(payload.avatar)?payload.avatar:"🐼",ready:false,score:0});
    socket.join(code);socket.data.roomCode=code;ack(cb,{ok:true,code});update(r);listRooms();
  });
  socket.on("player:ready",ready=>{
    const r=rooms.get(socket.data.roomCode),p=r?.players.get(socket.id);
    if(!p||r.status!=="lobby")return;p.ready=!!ready;update(r);
  });
  socket.on("event:start",(payload={},cb)=>{
    const r=rooms.get(socket.data.roomCode);
    if(!r||r.hostId!==socket.id)return ack(cb,{ok:false,error:"เฉพาะเจ้าของห้องเท่านั้น"});
    if(r.status!=="lobby")return ack(cb,{ok:false,error:"ห้องนี้เริ่มเกมไปแล้ว"});
    if([...r.players.values()].some(p=>!p.ready))return ack(cb,{ok:false,error:"ยังมีผู้เล่นที่ไม่พร้อม"});
    const gameId=games.has(payload.gameId)?payload.gameId:"reaction";
    beginGame(r,gameId,payload.durationMinutes);ack(cb,{ok:true});
  });
  socket.on("game:reaction:click",()=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="reaction"||r.reaction.phase!=="go"||r.reaction.results.has(socket.id))return;
    r.reaction.results.set(socket.id,Date.now()-r.reaction.startsAt);
    io.to(r.code).emit("game:reaction:progress",{completed:r.reaction.results.size,total:r.players.size});
    if(r.reaction.results.size===r.players.size)finishReaction(r);
  });
  socket.on("game:quiz:answer",choice=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="quiz"||r.answers.has(socket.id))return;
    r.answers.set(socket.id,{choice:Number(choice),ms:Date.now()-(r.questionStarted||Date.now())});
    if(r.answers.size===r.players.size)revealQuiz(r);
  });
  socket.on("game:maze:answer",choice=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="maze"||r.mazeAnswers.has(socket.id))return;
    r.mazeAnswers.set(socket.id,Number(choice));if(r.mazeAnswers.size===r.players.size)revealMaze(r);
  });
  socket.on("game:memory:answer",sequence=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="memory"||r.memoryDone.has(socket.id))return;
    const good=Array.isArray(sequence)&&sequence.length===r.sequence.length&&sequence.every((v,i)=>Number(v)===r.sequence[i]);
    const p=r.players.get(socket.id);if(p&&good)p.score+=150;
    r.memoryDone.add(socket.id);io.to(r.code).emit("game:memory:progress",{completed:r.memoryDone.size,total:r.players.size});
    if(r.memoryDone.size===r.players.size)finishMemory(r);
  });
  socket.on("game:party:answer",choice=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="party"||r.partyAnswers.has(socket.id))return;
    const correct=Number(choice)===r.partyCurrent.correct; r.partyAnswers.add(socket.id);
    const p=r.players.get(socket.id);if(p&&correct)p.score+=100;
    socket.emit("game:party:feedback",{correct,answer:r.partyCurrent.opts[r.partyCurrent.correct]});
    io.to(r.code).emit("game:party:progress",{answered:r.partyAnswers.size,total:r.players.size});
  });
  socket.on("game:dash:tap",()=>{
    const r=rooms.get(socket.data.roomCode);if(!r||r.status!=="playing"||r.gameId!=="dash")return;
    const n=r.dashCounts.get(socket.id)||0;if(n>=30)return;r.dashCounts.set(socket.id,n+1);
    io.to(r.code).emit("game:dash:progress",{players:[...r.dashCounts.entries()].map(([id,count])=>({name:r.players.get(id)?.name||"Player",count}))});
    if([...r.dashCounts.values()].every(v=>v>=30))finishDash(r);
  });
  socket.on("disconnect",()=>leave(socket));
});

server.listen(PORT,()=>console.log(`FunVerse Arena running on http://localhost:${PORT}`));
