import { useState, useEffect, useCallback } from "react";
import { doc, getDoc, setDoc, onSnapshot } from "firebase/firestore";
import { db } from "./firebase.js";

// ─── Card data ────────────────────────────────────────────────────────────────
const RANK_ROWS = [["A","2","3","4","5","6","7"],["8","9","10","J","Q","K"]];
const SUIT_SYMS = ["♠","♥","♦","♣"];
const SUIT_CLR  = ["#1a1a1a","#c41e3a","#c41e3a","#1a1a1a"];
const SUIT_BG   = ["#e8e8f0","#fce8ea","#fce8ea","#e8e8f0"];
const HOLES     = 9;

function rankValue(r) {
  if (r==="K") return 0; if (r==="A") return 1; if (r==="2") return -1;
  if (r==="J"||r==="Q") return 10; return parseInt(r,10);
}
function calcHand(slots) {
  let total=0; const pairedCols=[];
  for (let col=0;col<3;col++){
    const t=slots[col],b=slots[col+3];
    if(t&&b&&t.rank===b.rank){pairedCols.push(col);}
    else{if(t)total+=rankValue(t.rank);if(b)total+=rankValue(b.rank);}
  }
  return {total,pairedCols};
}

// ─── Palette ──────────────────────────────────────────────────────────────────
const C={felt:"#1b3d28",feltDk:"#122619",feltLt:"#254d36",card:"#FAFAF7",
  cream:"#F4EFE3",gold:"#C8A84B",goldLt:"#F0D980",red:"#C41E3A",
  ink:"#1A1A1A",muted:"#888",border:"#DDD8C8",green:"#1a6e3a"};
const sf="Georgia,'Times New Roman',serif";
const ss="'Helvetica Neue',system-ui,sans-serif";
const TH={padding:"8px 6px",fontSize:11,color:C.muted,textAlign:"center",
  borderBottom:`2px solid ${C.border}`,fontFamily:ss,fontWeight:600,
  letterSpacing:.5,textTransform:"uppercase"};
const TD={padding:"9px 6px",fontSize:14,textAlign:"center",
  borderBottom:`1px solid ${C.border}`,fontFamily:sf};

// ─── Name / ID generators ─────────────────────────────────────────────────────
const ADJ=["Silver","Swift","Brave","Golden","Wild","Cool","Sharp","Bold","Lucky","Calm"];
const ANI=["Panda","Tiger","Eagle","Fox","Bear","Wolf","Hawk","Lynx","Deer","Otter"];
const randomName=()=>ADJ[Math.floor(Math.random()*ADJ.length)]+ANI[Math.floor(Math.random()*ANI.length)];
const randomId=()=>Math.random().toString(36).slice(2,10);
const randomCode=()=>{const ch="ABCDEFGHJKLMNPQRSTUVWXYZ";return Array.from({length:4},()=>ch[Math.floor(Math.random()*ch.length)]).join("");};

// ─── Firestore helpers ────────────────────────────────────────────────────────
async function readGame(code) {
  try {
    const snap = await getDoc(doc(db,"games",code));
    return snap.exists() ? snap.data() : null;
  } catch { return null; }
}
async function writeGame(code, state) {
  try {
    await setDoc(doc(db,"games",code), state);
    return true;
  } catch { return false; }
}

// ─── Pip ──────────────────────────────────────────────────────────────────────
function Pip({label,sub,color,flip}){
  return <div style={{position:"absolute",...(flip?{bottom:6,right:10,transform:"rotate(180deg)"}:{top:6,left:10}),lineHeight:1.1,textAlign:"center",color,userSelect:"none"}}>
    <div style={{fontFamily:sf,fontWeight:700,fontSize:13}}>{label}</div>
    <div style={{fontSize:11}}>{sub}</div>
  </div>;
}

// ─── Hand Builder ─────────────────────────────────────────────────────────────
function HandBuilder({holeName,onApply,onClose}){
  const [slots,setSlots]=useState(Array(6).fill(null));
  const [activeSlot,setActiveSlot]=useState(0);
  const [selRank,setSelRank]=useState(null);
  const {total,pairedCols}=calcHand(slots);
  const filled=slots.filter(Boolean).length;
  const allFilled=filled===6;
  const usedCards=new Set(slots.filter((c,i)=>c&&i!==activeSlot).map(c=>`${c.rank}-${c.suit}`));
  const suitTaken=(rank,s)=>usedCards.has(`${rank}-${s}`);
  const rankGone=rank=>SUIT_SYMS.every(s=>usedCards.has(`${rank}-${s}`));
  function pickSuit(suit){
    const next=[...slots];next[activeSlot]={rank:selRank,suit};setSlots(next);setSelRank(null);
    const ne=next.findIndex(s=>s===null);setActiveSlot(ne!==-1?ne:null);
  }
  function openSlot(idx){setActiveSlot(idx);setSelRank(null);}
  function clearSlot(idx,e){e.stopPropagation();const n=[...slots];n[idx]=null;setSlots(n);setActiveSlot(idx);setSelRank(null);}
  function vc(v){return v<=0?C.green:v>=10?C.red:C.ink;}
  function rc(r){return(r==="K"||r==="2")?C.green:(r==="J"||r==="Q")?C.red:C.ink;}
  return(
    <div style={{position:"fixed",inset:0,zIndex:1000,background:"rgba(18,38,25,0.88)",display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div style={{background:C.card,borderRadius:"20px 20px 0 0",width:"100%",maxWidth:480,boxShadow:"0 -12px 48px rgba(0,0,0,0.5)",position:"relative",display:"flex",flexDirection:"column",maxHeight:"92vh",overflowY:"auto"}}>
        <Pip label="H" sub="🃏" color="#ccc"/><Pip label="H" sub="🃏" color="#ccc" flip/>
        <div style={{padding:"20px 20px 12px",display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
          <div><div style={{fontSize:9,letterSpacing:2.5,textTransform:"uppercase",color:C.muted,fontFamily:ss}}>Hand Builder · Hole {holeName}</div>
            <div style={{fontSize:18,fontWeight:700,color:C.ink,fontFamily:sf}}>Build Your Hand</div></div>
          <button onClick={onClose} style={{background:"transparent",border:`1.5px solid ${C.border}`,color:C.muted,borderRadius:8,padding:"5px 12px",fontSize:11,fontFamily:ss,cursor:"pointer"}}>Cancel ×</button>
        </div>
        <div style={{padding:"0 16px 10px"}}>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginBottom:4}}>
            {["Col 1","Col 2","Col 3"].map((l,col)=>(
              <div key={col} style={{fontSize:9,textAlign:"center",textTransform:"uppercase",letterSpacing:1.5,fontFamily:ss,fontWeight:600,color:pairedCols.includes(col)?C.green:C.muted}}>
                {l}{pairedCols.includes(col)?" ★":""}
              </div>
            ))}
          </div>
          {[0,1].map(row=>(
            <div key={row} style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6,marginBottom:6}}>
              {[0,1,2].map(col=>{
                const idx=row*3+col,card=slots[idx],isActive=activeSlot===idx,
                  isPaired=pairedCols.includes(col),isRed=card&&(card.suit==="♥"||card.suit==="♦");
                return(
                  <div key={col} onClick={()=>openSlot(idx)} style={{height:64,borderRadius:10,position:"relative",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
                    background:card?"#fff":isActive?`${C.gold}14`:C.cream,
                    border:isActive?`2px solid ${C.gold}`:isPaired?`2px solid ${C.green}`:card?`1.5px solid ${C.border}`:`2px dashed ${C.border}`,
                    boxShadow:card?"0 2px 8px rgba(0,0,0,0.1)":"none"}}>
                    {card?(<>
                      <button onClick={e=>clearSlot(idx,e)} style={{position:"absolute",top:2,right:4,background:"none",border:"none",fontSize:9,color:C.muted,cursor:"pointer",padding:0}}>✕</button>
                      <div style={{position:"absolute",top:4,left:6,color:isRed?C.red:C.ink,lineHeight:1.1}}>
                        <div style={{fontSize:11,fontWeight:700,fontFamily:sf}}>{card.rank}</div>
                        <div style={{fontSize:10,fontFamily:sf}}>{card.suit}</div>
                      </div>
                      <div style={{fontSize:18,color:isRed?C.red:C.ink,fontFamily:sf}}>{card.suit}</div>
                      <div style={{position:"absolute",bottom:3,right:5,fontSize:9,fontFamily:ss,fontWeight:700,color:isPaired?C.green:vc(rankValue(card.rank))}}>
                        {isPaired?"0★":rankValue(card.rank)}
                      </div>
                    </>):(<div style={{fontSize:isActive?22:18,color:isActive?C.gold:C.border,fontFamily:sf,fontWeight:700}}>+</div>)}
                  </div>
                );
              })}
            </div>
          ))}
          <div style={{padding:"9px 14px",background:allFilled?C.feltDk:C.cream,borderRadius:8,display:"flex",alignItems:"center",justifyContent:"space-between",border:`1px solid ${allFilled?`${C.gold}55`:C.border}`}}>
            <div style={{color:allFilled?"#5a8a6a":C.muted,fontSize:10,fontFamily:ss,letterSpacing:1,textTransform:"uppercase"}}>{allFilled?"Hand Score":`${filled} / 6 cards`}</div>
            <div style={{fontFamily:sf,fontWeight:700,fontSize:allFilled?26:16,color:allFilled?C.gold:C.muted}}>{allFilled?total:"—"}</div>
          </div>
        </div>
        <div style={{height:1,background:C.border,margin:"0 16px"}}/>
        {activeSlot!==null&&(
          <div style={{padding:"12px 16px"}}>
            <div style={{fontSize:9,letterSpacing:2.5,textTransform:"uppercase",color:C.muted,fontFamily:ss,marginBottom:10,display:"flex",alignItems:"center",gap:8}}>
              {selRank?(<><button onClick={()=>setSelRank(null)} style={{background:"transparent",border:`1px solid ${C.border}`,color:C.muted,borderRadius:6,padding:"2px 8px",fontSize:9,fontFamily:ss,cursor:"pointer"}}>← Rank</button><span>{selRank} · Pick Suit</span></>):(<span>Slot {activeSlot+1} · Pick Rank</span>)}
            </div>
            {!selRank?(
              <div style={{display:"flex",flexDirection:"column",gap:6}}>
                {RANK_ROWS.map((row,ri)=>(
                  <div key={ri} style={{display:"flex",gap:5}}>
                    {row.map(rank=>{const gone=rankGone(rank);return(
                      <button key={rank} onClick={()=>!gone&&setSelRank(rank)} style={{flex:1,height:40,borderRadius:8,background:gone?"#f0ece4":C.cream,border:`1.5px solid ${C.border}`,fontSize:rank==="10"?12:14,fontWeight:700,fontFamily:sf,color:gone?"#ccc":rc(rank),cursor:gone?"default":"pointer",opacity:gone?.45:1,textDecoration:gone?"line-through":"none",display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column"}}>
                        <span>{rank}</span>
                        <span style={{fontSize:8,fontWeight:400,fontFamily:ss,color:gone?"#ccc":C.muted,lineHeight:1.2}}>{rankValue(rank)===0?"0":rankValue(rank)>0?`+${rankValue(rank)}`:rankValue(rank)}</span>
                      </button>
                    );})}
                  </div>
                ))}
              </div>
            ):(
              <div style={{display:"flex",gap:8}}>
                {SUIT_SYMS.map((s,si)=>{const taken=suitTaken(selRank,s);return(
                  <button key={s} onClick={()=>!taken&&pickSuit(s)} style={{flex:1,height:60,borderRadius:10,background:taken?"#f0ece4":SUIT_BG[si],border:`2px solid ${taken?"#ddd":SUIT_CLR[si]+"33"}`,cursor:taken?"default":"pointer",opacity:taken?.4:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:2}}>
                    <span style={{fontSize:26,fontFamily:sf,lineHeight:1,color:taken?"#bbb":SUIT_CLR[si],textDecoration:taken?"line-through":"none"}}>{s}</span>
                    <span style={{fontSize:10,fontFamily:ss,color:taken?"#bbb":SUIT_CLR[si],opacity:.7}}>{["Spades","Hearts","Diamonds","Clubs"][si]}</span>
                  </button>
                );})}
              </div>
            )}
          </div>
        )}
        <div style={{padding:"10px 16px 32px",display:"flex",gap:8}}>
          <button onClick={()=>{setSlots(Array(6).fill(null));setActiveSlot(0);setSelRank(null);}} style={{flex:1,padding:"10px",background:"transparent",border:`1.5px solid ${C.border}`,borderRadius:10,fontSize:12,fontFamily:sf,color:C.muted,cursor:"pointer"}}>Clear</button>
          <button disabled={!allFilled} onClick={()=>onApply(total)} style={{flex:2,padding:"10px",background:allFilled?`linear-gradient(150deg,${C.feltDk},${C.felt})`:C.cream,border:`1.5px solid ${allFilled?C.gold:C.border}`,borderRadius:10,fontSize:14,fontFamily:sf,fontWeight:700,color:allFilled?C.gold:C.muted,cursor:allFilled?"pointer":"default",boxShadow:allFilled?`0 4px 16px rgba(200,168,75,0.25)`:"none"}}>
            {allFilled?`Apply: ${total}`:`${6-filled} more card${6-filled===1?"":"s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Home Screen ──────────────────────────────────────────────────────────────
function HomeScreen({onCreate,onJoin}){
  const [name,setName]=useState(randomName);
  const [joining,setJoining]=useState(false);
  const [code,setCode]=useState("");
  const [err,setErr]=useState("");
  const [busy,setBusy]=useState(false);
  async function handleCreate(){setBusy(true);await onCreate(name);setBusy(false);}
  async function handleJoin(){
    if(code.trim().length!==4){setErr("Enter the 4-letter game code");return;}
    setBusy(true);const e=await onJoin(code.trim().toUpperCase(),name);
    if(e)setErr(e);setBusy(false);
  }
  return(
    <div style={{minHeight:"100vh",background:C.felt,display:"flex",alignItems:"center",justifyContent:"center",padding:24,fontFamily:sf,position:"relative",overflow:"hidden"}}>
      {["♠","♥","♦","♣"].map((s,i)=>(
        <div key={s} style={{position:"absolute",fontSize:160,opacity:.05,color:i%2===0?C.gold:C.red,top:i<2?-30:"auto",bottom:i>=2?-30:"auto",left:i%2===0?-30:"auto",right:i%2!==0?-30:"auto",userSelect:"none",pointerEvents:"none",lineHeight:1}}>{s}</div>
      ))}
      <div style={{background:C.card,borderRadius:18,boxShadow:"0 20px 60px rgba(0,0,0,0.6)",padding:"40px 28px 32px",width:"100%",maxWidth:380,position:"relative",zIndex:1}}>
        <Pip label="G" sub="⛳" color={C.gold}/><Pip label="G" sub="⛳" color={C.gold} flip/>
        <div style={{textAlign:"center",marginBottom:28}}>
          <div style={{fontSize:48,lineHeight:1,marginBottom:8}}>🃏</div>
          <div style={{fontSize:28,fontWeight:700,color:C.ink,letterSpacing:-.5}}>Golf</div>
          <div style={{fontSize:11,color:C.muted,fontFamily:ss,marginTop:4,letterSpacing:2,textTransform:"uppercase"}}>Multiplayer · 9 Holes</div>
        </div>
        <div style={{marginBottom:24}}>
          <div style={{fontSize:10,letterSpacing:2,textTransform:"uppercase",color:C.muted,fontFamily:ss,marginBottom:8}}>Your Name</div>
          <div style={{display:"flex",gap:8}}>
            <input value={name} onChange={e=>setName(e.target.value)} style={{flex:1,padding:"10px 12px",border:`1.5px solid ${C.border}`,borderRadius:10,fontSize:15,fontFamily:sf,color:C.ink,background:C.cream,outline:"none"}}/>
            <button onClick={()=>setName(randomName())} title="Random name" style={{padding:"10px 12px",background:C.cream,border:`1.5px solid ${C.border}`,borderRadius:10,fontSize:16,cursor:"pointer"}}>🎲</button>
          </div>
        </div>
        {!joining?(
          <div style={{display:"flex",flexDirection:"column",gap:10}}>
            <button onClick={handleCreate} disabled={busy||!name.trim()} style={{padding:"14px",background:`linear-gradient(150deg,${C.feltDk},${C.felt})`,color:C.gold,border:`1.5px solid ${C.gold}`,borderRadius:12,fontSize:16,fontFamily:sf,fontWeight:700,cursor:"pointer",letterSpacing:.5,opacity:busy?.7:1}}>
              {busy?"Creating…":"Create Game ♠"}
            </button>
            <button onClick={()=>setJoining(true)} style={{padding:"14px",background:"transparent",color:C.ink,border:`1.5px solid ${C.border}`,borderRadius:12,fontSize:16,fontFamily:sf,fontWeight:600,cursor:"pointer"}}>
              Join Game ♣
            </button>
          </div>
        ):(
          <div>
            <div style={{fontSize:10,letterSpacing:2,textTransform:"uppercase",color:C.muted,fontFamily:ss,marginBottom:8}}>Game Code</div>
            <div style={{display:"flex",gap:8,marginBottom:12}}>
              <input value={code} onChange={e=>{setCode(e.target.value.toUpperCase().slice(0,4));setErr("");}} placeholder="ABCD" style={{flex:1,padding:"10px 12px",border:`1.5px solid ${err?C.red:C.border}`,borderRadius:10,fontSize:22,fontFamily:sf,fontWeight:700,color:C.ink,background:C.cream,outline:"none",textAlign:"center",letterSpacing:6}}/>
            </div>
            {err&&<div style={{color:C.red,fontSize:12,fontFamily:ss,marginBottom:10,textAlign:"center"}}>{err}</div>}
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>{setJoining(false);setErr("");}} style={{flex:1,padding:"12px",background:"transparent",border:`1.5px solid ${C.border}`,borderRadius:10,fontSize:14,fontFamily:sf,color:C.muted,cursor:"pointer"}}>Back</button>
              <button onClick={handleJoin} disabled={busy||!name.trim()} style={{flex:2,padding:"12px",background:`linear-gradient(150deg,${C.feltDk},${C.felt})`,color:C.gold,border:`1.5px solid ${C.gold}`,borderRadius:10,fontSize:14,fontFamily:sf,fontWeight:700,cursor:"pointer",opacity:busy?.7:1}}>
                {busy?"Joining…":"Join ♣"}
              </button>
            </div>
          </div>
        )}
        <div style={{marginTop:20,fontSize:10,color:C.muted,fontFamily:ss,textAlign:"center",lineHeight:1.6}}>
          Scores are shared with all players in the same game.
        </div>
      </div>
    </div>
  );
}

// ─── Lobby Screen ─────────────────────────────────────────────────────────────
function LobbyScreen({gameCode,players,myId,onStart,onLeave}){
  const isHost=players[0]?.id===myId;
  const [copied,setCopied]=useState(false);
  function copyCode(){
    navigator.clipboard?.writeText(gameCode).then(()=>{setCopied(true);setTimeout(()=>setCopied(false),2000);}).catch(()=>{});
  }
  return(
    <div style={{minHeight:"100vh",background:C.felt,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",padding:24,fontFamily:sf}}>
      <div style={{background:C.card,borderRadius:18,boxShadow:"0 20px 60px rgba(0,0,0,0.6)",padding:"32px 28px",width:"100%",maxWidth:380,position:"relative"}}>
        <Pip label="W" sub="⏳" color="#ccc"/><Pip label="W" sub="⏳" color="#ccc" flip/>
        <div style={{textAlign:"center",marginBottom:24}}>
          <div style={{fontSize:10,letterSpacing:3,textTransform:"uppercase",color:C.muted,fontFamily:ss,marginBottom:6}}>Share this code</div>
          <div style={{fontSize:52,fontWeight:700,color:C.ink,fontFamily:sf,letterSpacing:8,lineHeight:1}}>{gameCode}</div>
          <button onClick={copyCode} style={{marginTop:10,padding:"6px 20px",background:copied?`${C.green}18`:C.cream,border:`1.5px solid ${copied?C.green:C.border}`,borderRadius:8,fontSize:12,fontFamily:ss,color:copied?C.green:C.muted,cursor:"pointer",transition:"all .2s"}}>
            {copied?"✓ Copied!":"Copy Code"}
          </button>
        </div>
        <div style={{marginBottom:20}}>
          <div style={{fontSize:10,letterSpacing:2,textTransform:"uppercase",color:C.muted,fontFamily:ss,marginBottom:10}}>Players Joined ({players.length})</div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {players.map((p,i)=>(
              <div key={p.id} style={{display:"flex",alignItems:"center",gap:10,padding:"10px 12px",background:C.cream,borderRadius:10,border:`1px solid ${C.border}`}}>
                <span style={{fontSize:18,color:SUIT_CLR[i%4],fontFamily:sf}}>{SUIT_SYMS[i%4]}</span>
                <span style={{flex:1,fontSize:14,color:C.ink,fontFamily:sf}}>{p.name}</span>
                {p.id===myId&&<span style={{fontSize:10,color:C.muted,fontFamily:ss,background:C.card,padding:"2px 8px",borderRadius:6,border:`1px solid ${C.border}`}}>You</span>}
                {i===0&&<span style={{fontSize:10,color:C.gold,fontFamily:ss}}>Host</span>}
              </div>
            ))}
          </div>
          {players.length<2&&<div style={{fontSize:12,color:C.muted,fontFamily:ss,textAlign:"center",marginTop:12}}>Waiting for more players…</div>}
        </div>
        {isHost?(
          <button onClick={onStart} disabled={players.length<2} style={{width:"100%",padding:"14px",background:players.length>=2?`linear-gradient(150deg,${C.feltDk},${C.felt})`:C.cream,color:players.length>=2?C.gold:C.muted,border:`1.5px solid ${players.length>=2?C.gold:C.border}`,borderRadius:12,fontSize:16,fontFamily:sf,fontWeight:700,cursor:players.length>=2?"pointer":"default",marginBottom:10}}>
            Start Game ⛳
          </button>
        ):(
          <div style={{textAlign:"center",padding:"14px",color:C.muted,fontSize:13,fontFamily:ss,marginBottom:10}}>Waiting for host to start…</div>
        )}
        <button onClick={onLeave} style={{width:"100%",padding:"10px",background:"transparent",border:`1.5px solid ${C.border}`,borderRadius:10,fontSize:13,fontFamily:sf,color:C.muted,cursor:"pointer"}}>Leave Game</button>
      </div>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────
export default function Golf(){
  const [myId]=useState(randomId);
  const [phase,setPhase]=useState("home");
  const [gameCode,setGameCode]=useState("");
  const [gameState,setGameState]=useState(null);
  const [activeHole,setActiveHole]=useState(0);
  const [handBuilderOpen,setHandBuilderOpen]=useState(false);
  const [syncing,setSyncing]=useState(false);
  const [connected,setConnected]=useState(false);

  // ── Real-time listener ────────────────────────────────────────────────────
  useEffect(()=>{
    if(phase==="home"||!gameCode)return;
    const unsub=onSnapshot(doc(db,"games",gameCode),(snap)=>{
      if(!snap.exists())return;
      const gs=snap.data();
      setGameState(gs);
      setConnected(true);
      if(gs.status==="active"&&phase==="lobby")setPhase("game");
    });
    return unsub;
  },[gameCode,phase]);

  // ── Create game ───────────────────────────────────────────────────────────
  async function createGame(name){
    const code=randomCode();
    const gs={
      code,status:"waiting",createdAt:Date.now(),
      players:[{id:myId,name}],
      scores:{[myId]:Array(HOLES).fill(null)},
    };
    await writeGame(code,gs);
    setGameCode(code);setGameState(gs);setPhase("lobby");
  }

  // ── Join game ─────────────────────────────────────────────────────────────
  async function joinGame(code,name){
    const gs=await readGame(code);
    if(!gs)return "Game not found — check the code";
    if(gs.status==="complete")return "That game has already finished";
    const existing=gs.players.find(p=>p.name===name);
    if(existing){
      setGameCode(code);setGameState(gs);
      setPhase(gs.status==="active"?"game":"lobby");return null;
    }
    if(gs.players.length>=8)return "Game is full (8 players max)";
    gs.players.push({id:myId,name});
    gs.scores[myId]=Array(HOLES).fill(null);
    await writeGame(code,gs);
    setGameCode(code);setGameState(gs);
    setPhase(gs.status==="active"?"game":"lobby");
    return null;
  }

  // ── Start game ────────────────────────────────────────────────────────────
  async function startGame(){
    const gs=await readGame(gameCode);if(!gs)return;
    gs.status="active";await writeGame(gameCode,gs);
    setGameState(gs);setPhase("game");
  }

  // ── Submit score ──────────────────────────────────────────────────────────
  async function submitScore(hole,score){
    const gs=await readGame(gameCode);if(!gs)return;
    gs.scores[myId][hole]=score;
    await writeGame(gameCode,gs);
    setSyncing(true);
    setTimeout(()=>setSyncing(false),600);
  }

  // ── Leave game ────────────────────────────────────────────────────────────
  function leaveGame(){setPhase("home");setGameCode("");setGameState(null);setConnected(false);}

  // ── Derived ───────────────────────────────────────────────────────────────
  const players=gameState?.players||[];
  const scores=gameState?.scores||{};
  const me=players.find(p=>p.id===myId)||players[0];
  const myScores=scores[myId]||Array(HOLES).fill(null);
  const holeDone=Array.from({length:HOLES},(_,h)=>players.every(p=>scores[p?.id]?.[h]!=null));
  const doneCount=holeDone.filter(Boolean).length;
  const totals=Object.fromEntries(players.map(p=>[p.id,(scores[p.id]||[]).reduce((s,v)=>s+(v==null?0:v),0)]));
  const low=Math.min(...players.map(p=>totals[p.id]));
  const rankOf=Object.fromEntries([...players].sort((a,b)=>totals[a.id]-totals[b.id]).map(({id},r)=>[id,r+1]));
  const complete=doneCount===HOLES&&players.length>0;

  if(phase==="home") return <HomeScreen onCreate={createGame} onJoin={joinGame}/>;
  if(phase==="lobby") return <LobbyScreen gameCode={gameCode} players={players} myId={myId} onStart={startGame} onLeave={leaveGame}/>;

  // ── Game ──────────────────────────────────────────────────────────────────
  return(
    <div style={{minHeight:"100vh",background:C.felt,fontFamily:sf,paddingBottom:56}}>

      {/* Header */}
      <div style={{background:C.feltDk,borderBottom:`1px solid ${C.gold}44`,padding:"12px 16px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <div style={{color:C.gold,fontSize:18,fontWeight:700}}>⛳ Golf</div>
            <div style={{background:`${C.gold}22`,border:`1px solid ${C.gold}44`,borderRadius:6,padding:"2px 8px",color:C.gold,fontSize:11,fontFamily:ss,letterSpacing:2}}>{gameCode}</div>
          </div>
          <div style={{color:"#5a8a6a",fontSize:10,fontFamily:ss,letterSpacing:1,marginTop:2,display:"flex",alignItems:"center",gap:6}}>
            <span style={{width:6,height:6,borderRadius:"50%",background:syncing?C.gold:connected?"#3a8a5a":"#888",display:"inline-block",transition:"background .3s"}}/>
            {syncing?"Syncing…":connected?`Live · ${players.length} players`:"Connecting…"}
          </div>
        </div>
        <div style={{display:"flex",gap:8,alignItems:"center"}}>
          <div style={{textAlign:"right"}}>
            <div style={{color:C.gold,fontSize:18,fontWeight:700}}>{doneCount}<span style={{fontSize:11,color:"#5a8a6a"}}>/9</span></div>
            <div style={{color:"#5a8a6a",fontSize:10,fontFamily:ss}}>done</div>
          </div>
          <button onClick={leaveGame} style={{background:"transparent",border:"1px solid #3a5a46",color:"#5a8a6a",borderRadius:8,padding:"6px 10px",fontSize:11,fontFamily:ss,cursor:"pointer"}}>Leave</button>
        </div>
      </div>

      {/* Player cards */}
      <div style={{padding:"14px 14px 0",overflowX:"auto"}}>
        <div style={{display:"flex",gap:8,minWidth:"max-content",paddingBottom:4}}>
          {players.map((p,i)=>{
            const isMe=p.id===myId,isLead=doneCount>0&&totals[p.id]===low,rank=rankOf[p.id];
            return(
              <div key={p.id} style={{background:C.card,borderRadius:14,width:94,flexShrink:0,paddingTop:26,paddingBottom:26,paddingLeft:8,paddingRight:8,boxShadow:isLead?`0 0 0 2px ${C.gold},0 8px 20px rgba(200,168,75,0.3)`:"0 4px 16px rgba(0,0,0,0.4)",position:"relative",textAlign:"center",border:isMe?`2px solid ${C.gold}22`:"2px solid transparent"}}>
                <div style={{position:"absolute",top:5,left:7,lineHeight:1.1,color:SUIT_CLR[i%4],textAlign:"center"}}>
                  <div style={{fontFamily:sf,fontWeight:700,fontSize:11}}>{rank}</div>
                  <div style={{fontSize:10}}>{SUIT_SYMS[i%4]}</div>
                </div>
                <div style={{position:"absolute",bottom:5,right:7,transform:"rotate(180deg)",lineHeight:1.1,color:SUIT_CLR[i%4],textAlign:"center"}}>
                  <div style={{fontFamily:sf,fontWeight:700,fontSize:11}}>{rank}</div>
                  <div style={{fontSize:10}}>{SUIT_SYMS[i%4]}</div>
                </div>
                <div style={{fontSize:22,color:SUIT_CLR[i%4],lineHeight:1,marginBottom:3}}>{SUIT_SYMS[i%4]}</div>
                <div style={{fontSize:9,color:C.muted,fontFamily:ss,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",marginBottom:3}}>{isMe?"You":p.name}</div>
                <div style={{fontSize:26,fontWeight:700,color:isLead?C.gold:C.ink,lineHeight:1}}>{totals[p.id]}</div>
                {isLead&&doneCount>0&&<div style={{fontSize:8,color:C.gold,fontFamily:ss,marginTop:2}}>LEADS</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* Hole selector */}
      <div style={{padding:"14px 14px 0"}}>
        <div style={{fontSize:9,letterSpacing:3,textTransform:"uppercase",color:"#5a8a6a",fontFamily:ss,marginBottom:8}}>Hole</div>
        <div style={{display:"flex",gap:7,flexWrap:"wrap"}}>
          {Array.from({length:HOLES},(_,h)=>{
            const done=holeDone[h],active=activeHole===h;
            return(
              <button key={h} onClick={()=>setActiveHole(h)} style={{width:40,height:40,borderRadius:"50%",background:active?`radial-gradient(circle,${C.goldLt},${C.gold})`:done?"rgba(255,255,255,0.12)":"rgba(255,255,255,0.06)",border:active?`2px solid ${C.gold}`:done?"2px solid rgba(255,255,255,0.3)":"2px solid rgba(255,255,255,0.1)",color:active?C.feltDk:done?"#aadabc":"#6aaa7a",fontSize:14,fontWeight:active?700:500,fontFamily:sf,cursor:"pointer",boxShadow:active?`0 0 10px ${C.gold}88`:"none"}}>
                {h+1}
              </button>
            );
          })}
        </div>
      </div>

      {/* My score entry */}
      <div style={{margin:"14px 14px 0",background:C.card,borderRadius:16,boxShadow:"0 8px 32px rgba(0,0,0,0.4)",padding:"18px 16px",position:"relative"}}>
        <Pip label={activeHole+1} sub="⛳" color="#ccc"/><Pip label={activeHole+1} sub="⛳" color="#ccc" flip/>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
          <div>
            <div style={{fontSize:9,letterSpacing:2.5,textTransform:"uppercase",color:C.muted,fontFamily:ss}}>Your Score · Hole {activeHole+1}</div>
            <div style={{fontSize:16,fontWeight:700,color:C.ink,fontFamily:sf}}>{me?.name}</div>
          </div>
          <div style={{display:"flex",gap:5,alignItems:"center"}}>
            <button onClick={()=>submitScore(activeHole,(myScores[activeHole]??0)-1)} style={{width:32,height:32,borderRadius:8,background:C.cream,border:`1.5px solid ${C.border}`,cursor:"pointer",fontSize:18,color:C.ink,display:"flex",alignItems:"center",justifyContent:"center"}}>−</button>
            <input type="text" inputMode="numeric" value={myScores[activeHole]??""} onChange={e=>{const v=parseInt(e.target.value);if(!isNaN(v))submitScore(activeHole,v);else if(e.target.value==="")submitScore(activeHole,null);}}
              placeholder="—" style={{width:48,height:32,textAlign:"center",border:`1.5px solid ${C.border}`,borderRadius:8,fontSize:17,fontWeight:700,fontFamily:sf,color:(myScores[activeHole]==null)?C.ink:myScores[activeHole]<=0?C.green:myScores[activeHole]>=10?C.red:C.ink,outline:"none",background:C.card}}/>
            <button onClick={()=>submitScore(activeHole,(myScores[activeHole]??0)+1)} style={{width:32,height:32,borderRadius:8,background:C.cream,border:`1.5px solid ${C.border}`,cursor:"pointer",fontSize:18,color:C.ink,display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
            <button onClick={()=>setHandBuilderOpen(true)} title="Build hand" style={{width:32,height:32,borderRadius:8,background:C.cream,border:`1.5px solid ${C.border}`,cursor:"pointer",fontSize:14,display:"flex",alignItems:"center",justifyContent:"center"}}>🃏</button>
          </div>
        </div>
        <div style={{padding:"8px 10px",background:C.cream,borderRadius:8,border:`1px solid ${C.border}`}}>
          <div style={{display:"flex",flexWrap:"wrap",gap:"5px 14px"}}>
            {[["K","0"],["A","1"],["2","−1"],["3–10","face"],["J/Q","10"],["Pair","0"]].map(([c,v])=>(
              <div key={c} style={{display:"flex",alignItems:"baseline",gap:2}}>
                <span style={{fontFamily:sf,fontWeight:700,fontSize:12,color:C.ink}}>{c}</span>
                <span style={{fontSize:9,color:C.muted}}>=</span>
                <span style={{fontSize:11,fontFamily:sf,color:v==="0"||v==="−1"?C.green:v==="10"?C.red:C.ink}}>{v}</span>
              </div>
            ))}
          </div>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginTop:12}}>
          <button disabled={activeHole===0} onClick={()=>setActiveHole(h=>h-1)} style={{padding:"5px 14px",background:"transparent",border:`1.5px solid ${C.border}`,borderRadius:8,fontSize:11,fontFamily:ss,cursor:activeHole===0?"default":"pointer",color:activeHole===0?"#ccc":C.muted}}>← Hole {activeHole}</button>
          <button disabled={activeHole===HOLES-1} onClick={()=>setActiveHole(h=>h+1)} style={{padding:"5px 14px",background:"transparent",border:`1.5px solid ${C.border}`,borderRadius:8,fontSize:11,fontFamily:ss,cursor:activeHole===HOLES-1?"default":"pointer",color:activeHole===HOLES-1?"#ccc":C.muted}}>Hole {activeHole+2} →</button>
        </div>
      </div>

      {/* All players scorecard */}
      <div style={{margin:"14px 14px 0"}}>
        <div style={{fontSize:9,letterSpacing:3,textTransform:"uppercase",color:"#5a8a6a",fontFamily:ss,marginBottom:8}}>Scorecard</div>
        <div style={{background:C.card,borderRadius:16,boxShadow:"0 8px 32px rgba(0,0,0,0.4)",overflow:"hidden"}}>
          <div style={{overflowX:"auto"}}>
            <table style={{width:"100%",borderCollapse:"collapse",minWidth:Math.max(320,players.length*58+80)}}>
              <thead>
                <tr style={{background:C.cream}}>
                  <th style={{...TH,textAlign:"left",paddingLeft:12,width:48}}>Hole</th>
                  {players.map((p,i)=>(
                    <th key={p.id} style={TH}>
                      <span style={{color:SUIT_CLR[i%4],fontFamily:sf,fontSize:13}}>{SUIT_SYMS[i%4]}</span><br/>
                      <span style={{fontSize:9,color:p.id===myId?C.gold:C.muted,fontFamily:ss}}>{p.id===myId?"You":p.name.split(" ")[0].slice(0,6)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {Array.from({length:HOLES},(_,h)=>(
                  <tr key={h} onClick={()=>setActiveHole(h)} style={{cursor:"pointer",background:activeHole===h?`${C.gold}18`:h%2===0?C.card:C.cream+"99"}}>
                    <td style={{...TD,paddingLeft:12,color:holeDone[h]?"#2a7a4a":C.muted,fontWeight:700,fontSize:12}}>{h+1}{holeDone[h]?" ✓":""}</td>
                    {players.map(p=>{
                      const v=scores[p.id]?.[h];
                      return(
                        <td key={p.id} style={{...TD,color:v==null?"#ccc":v<=0?C.green:v>=10?C.red:C.ink,fontWeight:v!=null&&v<=0?700:400}}>
                          {v==null?"·":v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr style={{background:C.feltDk}}>
                  <td style={{...TD,paddingLeft:12,color:C.gold,fontFamily:ss,fontSize:9,letterSpacing:2,textTransform:"uppercase",borderBottom:"none"}}>Total</td>
                  {players.map((p)=>(
                    <td key={p.id} style={{...TD,color:doneCount>0&&totals[p.id]===low?C.gold:"#aadabc",fontWeight:700,fontSize:15,borderBottom:"none"}}>
                      {totals[p.id]}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Winner */}
      {complete&&(
        <div style={{margin:"14px 14px 0",background:C.card,borderRadius:16,border:`2px solid ${C.gold}`,boxShadow:`0 0 40px ${C.gold}55`,padding:"24px 20px",textAlign:"center",position:"relative"}}>
          <Pip label="1" sub="♠" color={C.gold}/><Pip label="1" sub="♠" color={C.gold} flip/>
          <div style={{fontSize:9,letterSpacing:3,textTransform:"uppercase",color:C.gold,fontFamily:ss,marginBottom:6}}>🏁 Game Complete</div>
          <div style={{fontSize:22,fontWeight:700,color:C.ink,fontFamily:sf,marginBottom:4}}>
            {players.filter(p=>totals[p.id]===low).map(p=>p.name).join(" & ")} Wins!
          </div>
          <div style={{color:C.muted,fontFamily:ss,fontSize:13,marginBottom:16}}>Score: {low}</div>
          <div style={{display:"flex",justifyContent:"center",gap:16,flexWrap:"wrap"}}>
            {[...players].sort((a,b)=>totals[a.id]-totals[b.id]).map(({id,name},r)=>{
              const i=players.findIndex(p=>p.id===id);
              return(
                <div key={id} style={{textAlign:"center"}}>
                  <div style={{fontSize:26}}>{r===0?"🥇":r===1?"🥈":r===2?"🥉":"🎴"}</div>
                  <div style={{color:SUIT_CLR[i%4],fontFamily:sf,fontSize:14,marginTop:2}}>{SUIT_SYMS[i%4]}</div>
                  <div style={{fontFamily:sf,fontSize:12,color:C.ink}}>{name}</div>
                  <div style={{color:C.muted,fontSize:11,fontFamily:ss}}>{totals[id]}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Hand Builder */}
      {handBuilderOpen&&(
        <HandBuilder holeName={activeHole+1} onApply={score=>{submitScore(activeHole,score);setHandBuilderOpen(false);}} onClose={()=>setHandBuilderOpen(false)}/>
      )}
    </div>
  );
}
