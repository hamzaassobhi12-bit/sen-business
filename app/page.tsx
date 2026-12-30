"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./lib/supabase";
import { useStore, uid, nowMs, expiryOf, explain, historyStart, loadCurrent, saveCurrent, clearCurrent, installOffline } from "./lib/offline";
import { buildReport, monthData, monthName } from "./lib/rapport";
import type { Product, Debt, Sale, SaleItem, Shop, Current, Store, Op } from "./lib/offline";

// ── STYLE ─────────────────────────────────────────────────────────
// Toutes les couleurs sont ici : changez-les une fois, toute l'application suit.
const appCSS = `
  @font-face{font-family:"Instrument Sans";src:url("/instrument-sans.woff2") format("woff2");font-weight:400 700;font-display:swap}
  :root{--fond:#F3F6F4;--carte:#FFFFFF;--texte:#11231D;--doux:#55685F;--ligne:#DDE5E1;--bord:#CAD6D0;--vert:#0A6B52;--vert-pale:#E6F2ED;--vert-moyen:#DCEDE6;--nuit:#0B3B30;--orange:#A4480A;--orange-pale:#FBEDE2;--rouge:#B3261E;--rouge-pale:#FBE9E7}
  body{margin:0;background:var(--fond)}
  .sb{min-height:100vh;min-height:100dvh;background:var(--fond);color:var(--texte);font-family:"Instrument Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums;font-size:15px;line-height:1.35}
  .sb *{box-sizing:border-box}
  .sb h1,.sb h2,.sb p{margin:0}
  .sb h1{font-size:22px;font-weight:700}
  .sb h2{font-size:16px;font-weight:700}
  .sb button,.sb input,.sb select{font-family:inherit;color:inherit}
  .sb button{cursor:pointer}
  .sb button:disabled{opacity:.45;cursor:default}
  .sb :focus-visible{outline:3px solid #5BAE95;outline-offset:2px}
  .col{max-width:560px;margin:0 auto}
  .page{padding-bottom:110px}
  .soft{color:var(--doux);font-size:13px}
  .row{display:flex;align-items:center;gap:12px}
  .between{display:flex;justify-content:space-between;align-items:center;gap:12px}
  .grow{flex:1;min-width:0}
  .right{text-align:right}
  .stack{display:flex;flex-direction:column}
  .strong{font-weight:600}
  .top{background:var(--carte);border-bottom:1px solid var(--ligne);padding:18px 16px 14px;display:flex;flex-direction:column;gap:14px}
  .list{padding:0 16px}
  .item{padding:14px 0;border:0;border-bottom:1px solid var(--ligne);width:100%;background:none;text-align:left;font-size:15px}
  .card{background:var(--carte);border:1px solid var(--ligne);border-radius:12px}
  .btn{min-height:46px;padding:0 16px;border-radius:10px;font-size:15px;font-weight:600;border:1px solid var(--bord);background:var(--carte);display:inline-flex;align-items:center;justify-content:center;gap:8px;text-decoration:none;color:var(--texte)}
  .sb .btn.main{background:var(--vert);border-color:var(--vert);color:#fff}
  .sb .btn.line{border-color:var(--vert);color:var(--vert)}
  .sb .btn.danger{color:var(--rouge);border-color:#E5BDB9}
  .btn.wide{width:100%}
  .btn.big{min-height:54px;font-size:17px;font-weight:700;border-radius:12px}
  .icon-btn{width:44px;height:44px;border:0;background:none;display:flex;align-items:center;justify-content:center;flex-shrink:0;padding:0}
  .qty{width:44px;height:44px;border-radius:10px;border:1px solid var(--bord);background:var(--carte);font-size:22px;flex-shrink:0;padding:0}
  .sb .qty.add{border:0;background:var(--vert-moyen);color:var(--vert);font-weight:600}
  .tabs{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}
  .tab{min-height:44px;padding:0 4px;border-radius:10px;border:1px solid var(--bord);background:var(--carte);font-size:14px;font-weight:600}
  .sb .tab[aria-pressed=true]{box-shadow:inset 0 0 0 1px var(--vert);border-color:var(--vert);background:var(--vert-pale);color:var(--vert)}
  .search{height:46px;display:flex;align-items:center;gap:10px;padding:0 12px;background:var(--fond);border:1px solid var(--bord);border-radius:10px;color:var(--doux)}
  .search:focus-within{border-color:var(--vert)}
  .search input{flex:1;min-width:0;border:0;outline:0;background:none;font-size:16px;color:var(--texte)}
  .field{display:block;margin-bottom:14px}
  .field span{display:block;font-size:14px;font-weight:500;margin-bottom:6px}
  .field input{width:100%;height:48px;padding:0 12px;font-size:16px;background:var(--carte);border:1px solid var(--bord);border-radius:10px}
  .sb input::placeholder{color:#6B7D75}
  .sb .note{padding:11px 14px;border-radius:10px;font-size:14px;margin-bottom:14px}
  .note.ok{background:var(--vert-pale);color:var(--vert)}
  .note.bad{background:var(--rouge-pale);color:var(--rouge)}
  .todo>:last-child,.menu>:last-child{border-bottom:0}
  .empty{padding:44px 20px;text-align:center;color:var(--doux)}
  .hero{background:var(--nuit);color:#fff;padding:22px 16px 20px;display:flex;flex-direction:column;gap:18px}
  .sb .hero .pale{color:#B5D0C6}
  .hero select{height:36px;border:1px solid #3B6A5D;border-radius:8px;background:var(--nuit);color:#fff;font-size:14px;padding:0 8px}
  .trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
  .bar{height:8px;border-radius:4px;background:var(--ligne);overflow:hidden}
  .bar i{display:block;height:100%;background:var(--vert);border-radius:4px}
  .nav{position:fixed;left:0;right:0;bottom:0;background:var(--carte);border-top:1px solid var(--ligne);z-index:100;padding:8px 8px max(14px,env(safe-area-inset-bottom))}
  .nav .col{display:grid;grid-template-columns:1fr 1fr 1.3fr 1fr 1fr;align-items:center}
  .nav button{border:0;background:none;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 0;font-size:12px;font-weight:500;color:var(--doux)}
  .sb .nav button[aria-current]{color:var(--vert);font-weight:700}
  .sb .nav button.sell{flex-direction:row;justify-content:center;gap:6px;height:50px;border-radius:12px;background:var(--vert);color:#fff;font-size:15px;font-weight:700}
  .sale{position:fixed;inset:0;z-index:300;background:var(--fond)}
  .sale .col{height:100%;display:flex;flex-direction:column}
  .foot{background:var(--carte);border-top:1px solid var(--ligne);padding:12px 16px max(18px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px}
  .veil{position:fixed;inset:0;z-index:500;background:rgba(9,28,22,.5);display:flex;align-items:flex-end;justify-content:center}
  .sheet{background:var(--carte);width:100%;max-width:560px;max-height:92vh;overflow-y:auto;border-radius:18px 18px 0 0;padding:14px 16px max(20px,env(safe-area-inset-bottom))}
  .toast{position:fixed;top:14px;left:16px;right:16px;margin:0 auto;width:fit-content;max-width:calc(100% - 32px);z-index:900;padding:13px 18px;border-radius:10px;color:#fff;font-weight:600;box-shadow:0 6px 20px rgba(9,28,22,.25)}
  .status{display:block;width:100%;border:0;padding:10px 16px;font-size:13px;font-weight:600;text-align:center}
  @media (min-width:700px){.veil{align-items:center}.sheet{border-radius:18px}}
  @media (prefers-reduced-motion:no-preference){.sheet{animation:up .22s ease-out}@keyframes up{from{transform:translateY(24px);opacity:0}}}
`;

const ICONS:Record<string,string> = {
  home:"M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  box:"M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8",
  book:"M6 3h11a2 2 0 012 2v16H6a2 2 0 01-2-2V5a2 2 0 012-2zM8 8h7M8 12h7M8 16h4",
  menu:"M4 7h16M4 12h16M4 17h16",
  plus:"M12 5v14M5 12h14",
  back:"M15 5l-7 7 7 7",
  next:"M9 6l6 6-6 6",
  down:"M6 9l6 6 6-6",
  close:"M6 6l12 12M18 6L6 18",
  search:"M17.5 11a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0zM16 16l4 4",
  clock:"M21 12a9 9 0 11-18 0 9 9 0 0118 0zM12 7v5l3 2",
  check:"M5 12.5l4.5 4.5L19 7.5",
  chart:"M5 20V11M12 20V4M19 20v-6",
  shop:"M4 9l1.5-5h13L20 9M4 9h16M5 9v11h14V9M10 20v-6h4v6",
  help:"M21 12a9 9 0 11-18 0 9 9 0 0118 0zM9.5 9.5a2.5 2.5 0 114 2c-.9.6-1.5 1.1-1.5 2.2M12 17v.01",
  file:"M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  chat:"M4 20l1.5-4.5A8 8 0 1112 20a8 8 0 01-4-1z",
  out:"M14 4H6v16h8M10 12h10M17 9l3 3-3 3",
};
const Icon = ({ n, size=22, w=1.8, color="currentColor" }:{ n:string; size?:number; w?:number; color?:string }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" style={{flexShrink:0}}><path d={ICONS[n]}/></svg>
);

// ── OUTILS ────────────────────────────────────────────────────────
const SUPPORT = "221786584622";
const PRIX = "3 000 F par mois";
const SAVE_ERROR = "Enregistrement impossible sur ce téléphone";
const NEED_NET = "Internet est requis pour cette action";
type ShowToast = (m:string,ok?:boolean)=>void;

const num = (n:number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\s/g,"\u00a0");
const fmt = (n:number) => num(n)+"\u00a0F";
const plural = (n:number,one:string,many=one+"s") => `${n} ${n>1?many:one}`;
const waLink = (phone:string,text:string) => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
// "77 123 45 67" ou "+221 77 123 45 67" -> "221771234567"
const cleanPhone = (p:string|null) => { const d=(p||"").replace(/\D/g,"").replace(/^00/,""); return /^[37]\d{8}$/.test(d)?`221${d}`:d; };
const isoDay = (d:Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const fromIso = (s:string) => { const [y,m,d]=s.slice(0,10).split("-").map(Number); return new Date(y,m-1,d); };
const addDays = (n:number) => { const d=new Date(nowMs()); d.setDate(d.getDate()+n); return isoDay(d); };
const monthEnd = () => { const d=new Date(nowMs()); return isoDay(new Date(d.getFullYear(),d.getMonth()+1,0)); };
const PAY_NAMES:Record<string,string> = { Wave:"Wave", Cash:"Espèces", Orange:"Orange Money", Credit:"À crédit" };

const restOf = (d:Debt) => Math.max(0,d.total-d.paid);
function lateDays(d:Debt):number { // 0 = pas en retard
  if(!d.due_date||restOf(d)===0) return 0;
  const today=fromIso(isoDay(new Date(nowMs())));
  return Math.max(0,Math.round((today.getTime()-fromIso(d.due_date).getTime())/86400000));
}
function whenText(d:Debt):string {
  if(restOf(d)===0) return "Réglée";
  const late=lateDays(d);
  if(late>0) return `En retard de ${plural(late,"jour")}`;
  if(!d.due_date) return "Pas de date prévue";
  if(d.due_date.slice(0,10)===isoDay(new Date(nowMs()))) return "À payer aujourd'hui";
  return `À payer le ${fromIso(d.due_date).toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}`;
}

function frError(message:string):string {
  const m=message.toLowerCase();
  if(m.includes("fetch")||m.includes("network")) return "Pas de connexion internet. Réessayez une fois connecté.";
  if(m.includes("invalid login")) return "Email ou mot de passe incorrect.";
  if(m.includes("not confirmed")) return "Confirmez d'abord votre email avec le lien reçu.";
  if(m.includes("already registered")) return "Cet email a déjà un compte. Connectez-vous.";
  if(m.includes("password")&&m.includes("6")) return "Le mot de passe doit avoir au moins 6 caractères.";
  if(m.includes("rate limit")) return "Trop d'essais. Patientez quelques minutes.";
  return message;
}

// ── PETITS COMPOSANTS ─────────────────────────────────────────────
function Sheet({ open, onClose, title, children }: { open:boolean; onClose:()=>void; title:string; children:React.ReactNode }) {
  const close=useRef(onClose); close.current=onClose;
  useEffect(()=>{
    if(!open) return;
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape")close.current();};
    window.addEventListener("keydown",esc);
    return()=>window.removeEventListener("keydown",esc);
  },[open]);
  if(!open) return null;
  return (
    <div className="veil" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={e=>e.stopPropagation()}>
        <div className="between" style={{marginBottom:14}}>
          <h2 style={{fontSize:19}}>{title}</h2>
          <button className="icon-btn" aria-label="Fermer" onClick={onClose} style={{marginRight:-10}}><Icon n="close"/></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, ...input }: { label:string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return <label className="field"><span>{label}</span><input {...input}/></label>;
}

function Tabs<K extends string>({ value, onChange, items }: { value:K; onChange:(k:K)=>void; items:[K,string][] }) {
  return <div className="tabs">{items.map(([k,l])=><button key={k} className="tab" aria-pressed={value===k} onClick={()=>onChange(k)}>{l}</button>)}</div>;
}

function Search({ value, onChange }: { value:string; onChange:(v:string)=>void }) {
  return <label className="search"><Icon n="search" size={20} w={2}/><input value={value} onChange={e=>onChange(e.target.value)} aria-label="Chercher un produit" placeholder="Chercher un produit"/></label>;
}

function DueDate({ value, onChange }: { value:string; onChange:(v:string)=>void }) {
  const quick:[string,string][]=[["1 semaine",addDays(7)],["2 semaines",addDays(14)],["Fin du mois",monthEnd()]];
  return (
    <div style={{marginBottom:14}}>
      <Field label="À payer avant le" type="date" value={value} onChange={e=>onChange(e.target.value)}/>
      <div className="tabs" style={{marginTop:-6}}>{quick.map(([l,v])=><button key={l} type="button" className="tab" aria-pressed={value===v} onClick={()=>onChange(v)}>{l}</button>)}</div>
    </div>
  );
}

// ── CONNEXION ─────────────────────────────────────────────────────
// Trouve la boutique du compte, ou la crée avec les infos données à l'inscription.
async function findShop(user:User,names?:{shop:string;owner:string}):Promise<{shop?:Shop;missing?:boolean;error?:string}> {
  const found=await supabase.from("shops").select("*").eq("user_id",user.id).limit(1).maybeSingle();
  if(found.error) return {error:frError(found.error.message)};
  if(found.data) return {shop:found.data as Shop};
  const name=(names?.shop||user.user_metadata?.shop_name||"").trim(), owner=(names?.owner||user.user_metadata?.owner_name||"").trim();
  if(!name) return {missing:true};
  const made=await supabase.from("shops").insert({user_id:user.id,name,owner_name:owner}).select().single();
  if(made.error) return {error:"Création de la boutique impossible : "+frError(made.error.message)};
  return {shop:made.data as Shop};
}

function Login({ onLogin }: { onLogin:(c:Current)=>void }) {
  const [mode,setMode]=useState<"login"|"register"|"shop">("login");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [shopName,setShopName]=useState("");
  const [ownerName,setOwnerName]=useState("");
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");
  const [info,setInfo]=useState("");

  const open=async(user:User,names?:{shop:string;owner:string})=>{
    const r=await findShop(user,names);
    if(r.shop) onLogin({shop:r.shop,userId:user.id,email:user.email||""});
    else if(r.missing){setMode("shop");setInfo("Dernière étape : donnez un nom à votre boutique.");}
    else setError(r.error||"Erreur");
  };
  const submit=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(loading) return;
    setError(""); setInfo("");
    if(mode!=="login"&&(!shopName.trim()||!ownerName.trim())){setError("Le nom de la boutique et votre nom sont requis.");return;}
    if(mode!=="shop"&&(!email.trim()||!password)){setError("L'email et le mot de passe sont requis.");return;}
    setLoading(true);
    try{
      const names={shop:shopName,owner:ownerName};
      if(mode==="login"){
        const {data,error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
        if(error) setError(frError(error.message)); else if(data.user) await open(data.user);
      }else if(mode==="register"){
        const {data,error}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{shop_name:shopName.trim(),owner_name:ownerName.trim()}}});
        if(error) setError(frError(error.message));
        else if(data.session&&data.user) await open(data.user,names);
        else if(data.user?.identities?.length===0) setError("Cet email a déjà un compte. Connectez-vous.");
        else{setMode("login");setInfo("Compte créé ! Ouvrez l'email reçu pour le confirmer, puis connectez-vous.");}
      }else{
        const {data}=await supabase.auth.getUser();
        if(data.user) await open(data.user,names); else{setMode("login");setError("Reconnectez-vous.");}
      }
    }catch(e){setError(frError(e instanceof Error?e.message:"Erreur"));}
    setLoading(false);
  };

  return (
    <div className="sb">
      <style>{appCSS}</style>
      <div className="hero" style={{padding:"52px 20px 44px"}}>
        <div className="col stack" style={{width:"100%",maxWidth:400,gap:6}}>
          <h1 style={{fontSize:32,letterSpacing:-.8}}>Sen Business</h1>
          <p className="pale" style={{fontSize:16}}>Vos ventes, votre stock et vos dettes, au même endroit.</p>
        </div>
      </div>
      <form className="col" onSubmit={submit} style={{maxWidth:440,padding:"24px 20px 40px"}}>
        {mode!=="shop"&&<div style={{marginBottom:20}}><Tabs value={mode} onChange={m=>{setMode(m);setError("");}} items={[["login","Connexion"],["register","Inscription"]]}/></div>}
        {info&&<p className="note ok">{info}</p>}
        {mode!=="login"&&<>
          <Field label="Nom de votre boutique" placeholder="Épicerie Centrale" value={shopName} onChange={e=>setShopName(e.target.value)}/>
          <Field label="Votre nom" placeholder="Amadou Diallo" autoComplete="name" value={ownerName} onChange={e=>setOwnerName(e.target.value)}/>
        </>}
        {mode!=="shop"&&<>
          <Field label="Email" type="email" placeholder="email@exemple.com" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)}/>
          <Field label="Mot de passe" type="password" autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)}/>
        </>}
        {error&&<p className="note bad" role="alert">{error}</p>}
        <button type="submit" className="btn main big wide" disabled={loading}>{loading?"Patientez...":mode==="login"?"Se connecter":mode==="shop"?"Créer ma boutique":"Créer mon compte"}</button>
        {mode==="register"&&<p className="soft" style={{textAlign:"center",marginTop:12}}>7 jours d&apos;essai gratuit, puis {PRIX}.</p>}
      </form>
    </div>
  );
}

// ── ACCUEIL ───────────────────────────────────────────────────────
type Period = "today"|"week"|"month";
const saleText = (s:Sale) => Array.isArray(s.items)&&s.items.length>0 ? s.items.map(i=>i.qty>1?`${i.name} × ${i.qty}`:i.name).join(", ") : s.label||"Vente";

function Accueil({ shop, store, status, go }: { shop:Shop; store:Store; status:React.ReactNode; go:(page:string,create?:boolean)=>void }) {
  const [period,setPeriod]=useState<Period>("today");
  const today=new Date().toDateString();
  const s=useMemo(()=>{
    const start=new Date(today);
    if(period==="week") start.setDate(start.getDate()-((start.getDay()+6)%7));
    else if(period==="month") start.setDate(1);
    const sales=store.sales.filter(x=>new Date(x.created_at)>=start);
    const sum=(l:Sale[],k:"total"|"profit")=>l.reduce((a,x)=>a+x[k],0);
    return {ca:sum(sales,"total"),profit:sum(sales,"profit"),count:sales.length,cash:sum(sales.filter(x=>x.payment==="Cash"),"total")};
  },[store.sales,period,today]);
  const late=store.debts.filter(d=>lateDays(d)>0);
  const low=store.products.filter(p=>p.stock<=p.min_stock).sort((a,b)=>a.stock-b.stock);
  const recent=store.sales.slice(0,5);
  const show=(v:string)=>store.ready?v:"...";

  const Todo=({icon,color,title,sub,onClick}:{icon:string;color:string;title:string;sub:string;onClick:()=>void})=>(
    <button className="item row" onClick={onClick} style={{padding:"13px 14px"}}>
      <Icon n={icon} color={color}/>
      <span className="grow stack"><span className="strong">{title}</span><span className="soft" style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{sub}</span></span>
      <Icon n="next" size={18} w={2} color="#6B7D75"/>
    </button>
  );
  const todos=[
    late.length>0&&<Todo key="d" icon="clock" color="var(--orange)" title={`Relancer ${plural(new Set(late.map(d=>d.client_name)).size,"client")}`} sub={`${fmt(late.reduce((a,d)=>a+restOf(d),0))} en retard`} onClick={()=>go("dettes")}/>,
    low.length>0&&<Todo key="s" icon="box" color="var(--rouge)" title={`Racheter ${plural(low.length,"produit")}`} sub={low.map(p=>p.name).join(", ")} onClick={()=>go("produits")}/>,
    store.ready&&store.products.length===0&&<Todo key="p" icon="plus" color="var(--vert)" title="Ajouter votre premier produit" sub="Il en faut un pour enregistrer une vente" onClick={()=>go("produits",true)}/>,
  ].filter(Boolean);

  return (
    <>
      <header className="hero"><div className="col stack" style={{width:"100%",gap:18}}>
        <div className="between">
          <div className="stack" style={{gap:2,minWidth:0}}>
            <span style={{fontSize:17,fontWeight:700}}>{shop.name}</span>
            <span className="soft pale">{new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}).replace(/^./,c=>c.toUpperCase())}</span>
          </div>
          {status}
        </div>
        <div className="stack" style={{gap:4}}>
          <div className="between">
            <h1 className="pale" style={{fontSize:14,fontWeight:500}}>Vendu</h1>
            <select aria-label="Période" value={period} onChange={e=>setPeriod(e.target.value as Period)}><option value="today">Aujourd&apos;hui</option><option value="week">Cette semaine</option><option value="month">Ce mois</option></select>
          </div>
          <div style={{display:"flex",alignItems:"baseline",gap:8,flexWrap:"wrap"}}><span style={{fontSize:s.ca>=1e8?36:46,lineHeight:1.05,fontWeight:700,letterSpacing:-1.4}}>{show(num(s.ca))}</span><span className="pale" style={{fontSize:17,fontWeight:500}}>FCFA</span></div>
        </div>
        <div className="trio" style={{borderTop:"1px solid #2A574B",paddingTop:14}}>
          {[["Bénéfice",fmt(s.profit),s.profit<0?"#FFB4A8":"#5FF0CC"],["Ventes",String(s.count),"#fff"],["En espèces",fmt(s.cash),"#fff"]].map(([l,v,c])=>(
            <div key={l} className="stack" style={{gap:2}}><span className="soft pale">{l}</span><span style={{fontSize:17,fontWeight:600,color:c}}>{show(v)}</span></div>
          ))}
        </div>
      </div></header>
      <main className="col stack page" style={{padding:"20px 16px 110px",gap:22}}>
        <section className="stack" style={{gap:10}}>
          <h2>À faire aujourd&apos;hui</h2>
          <div className="card todo">{todos.length>0?todos:<div className="row soft" style={{padding:14,fontSize:15}}><Icon n="check" color="var(--vert)" w={2.2}/>{store.ready?"Rien d'urgent. Bonne journée !":"Chargement..."}</div>}</div>
        </section>
        <section>
          <h2>Dernières ventes</h2>
          {recent.map(x=>{
            const d=new Date(x.created_at), same=d.toDateString()===today;
            return (
              <div key={x.id} className="item row" style={{padding:"11px 0"}}>
                <span className="soft" style={{width:46}}>{same?d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}):d.toLocaleDateString("fr-FR",{day:"numeric",month:"short"})}</span>
                <span className="grow stack"><span style={{fontWeight:500}}>{saleText(x)}</span><span className="soft">{PAY_NAMES[x.payment]||x.payment}{x.client_name?` · ${x.client_name}`:""}</span></span>
                <span className="strong">{fmt(x.total)}</span>
              </div>
            );
          })}
          {recent.length===0&&<p className="empty">{store.ready?"Aucune vente pour le moment.":"Chargement..."}</p>}
        </section>
      </main>
    </>
  );
}

// ── PRODUITS ──────────────────────────────────────────────────────
function Produits({ store, showToast, openNew }: { store:Store; showToast:ShowToast; openNew:boolean }) {
  const [query,setQuery]=useState("");
  const [tab,setTab]=useState<"all"|"low">("all");
  const [open,setOpen]=useState(openNew);
  const [edit,setEdit]=useState<Product|null>(null);
  const [f,setF]=useState({name:"",buy:"",sell:"",stock:"",min:"5"});
  const saving=useRef(false);

  const isLow=(p:Product)=>p.stock<=p.min_stock;
  const low=store.products.filter(isLow).length;
  const items=store.products.filter(p=>(tab==="all"||isLow(p))&&p.name.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Number(isLow(b))-Number(isLow(a)));

  const show=(p:Product|null)=>{setEdit(p);setF(p?{name:p.name,buy:String(p.buy_price),sell:String(p.sell_price),stock:String(p.stock),min:String(p.min_stock)}:{name:"",buy:"",sell:"",stock:"",min:"5"});setOpen(true);};
  const step=(d:number)=>setF(x=>({...x,stock:String(Math.max(0,(+x.stock||0)+d))}));
  const save=async()=>{
    const name=f.name.trim(), sell=+f.sell, buy=+f.buy||0, stock=+f.stock||0, min=f.min===""?5:+f.min;
    if(!name||!(sell>0)){showToast("Le nom et le prix de vente sont requis",false);return;}
    if(buy<0||stock<0||!(min>=0)){showToast("Les nombres doivent être positifs",false);return;}
    if(saving.current) return;
    saving.current=true;
    const d={name,emoji:edit?.emoji||"📦",buy_price:buy,sell_price:sell,min_stock:min};
    // On envoie la différence de stock, pas le total : les ventes faites entre-temps restent comptées.
    const ok=edit?await store.run("product_edit",{id:edit.id,...d,delta:stock-edit.stock}):await store.run("product_add",{id:uid(),...d,stock});
    saving.current=false;
    if(!ok){showToast(SAVE_ERROR,false);return;}
    showToast(edit?"Produit modifié":"Produit ajouté");
    setOpen(false);
  };
  const del=async()=>{
    if(!edit||!confirm(`Supprimer « ${edit.name} » ?`)) return;
    const ok=await store.run("product_delete",{id:edit.id});
    showToast(ok?"Produit supprimé":SAVE_ERROR,ok);
    if(ok) setOpen(false);
  };
  const gain=(+f.sell||0)-(+f.buy||0);

  return (
    <>
      <header className="top"><div className="col stack" style={{width:"100%",gap:14}}>
        <div className="between"><h1>Produits</h1><button className="btn line" onClick={()=>show(null)}>Ajouter</button></div>
        <Search value={query} onChange={setQuery}/>
        <Tabs<"all"|"low"> value={tab} onChange={setTab} items={[["all",`Tous (${store.products.length})`],["low",`À racheter (${low})`]]}/>
      </div></header>
      <main className="col list page">
        {items.map(p=>{
          const g=p.sell_price-p.buy_price;
          return (
            <button key={p.id} className="item row" onClick={()=>show(p)}>
              <span className="grow stack" style={{gap:3}}><span className="strong" style={{fontSize:16}}>{p.name}</span><span className="soft">{fmt(p.sell_price)}{p.buy_price>0&&(g>=0?` · vous gagnez ${fmt(g)}`:` · vous perdez ${fmt(-g)}`)}</span></span>
              <span className="stack right" style={{gap:2,color:isLow(p)?"var(--rouge)":undefined}}><span style={{fontSize:20,lineHeight:1.1,fontWeight:700}}>{num(p.stock)}</span><span className={isLow(p)?"":"soft"} style={{fontSize:13,fontWeight:500}}>{p.stock===0?"épuisé":isLow(p)?"à racheter":"en stock"}</span></span>
            </button>
          );
        })}
        {items.length===0&&<p className="empty">{!store.ready?"Chargement...":store.products.length===0?"Aucun produit. Ajoutez le premier !":tab==="low"&&!query?"Tous vos stocks sont bons.":"Aucun produit trouvé."}</p>}
      </main>
      <Sheet open={open} onClose={()=>setOpen(false)} title={edit?"Modifier le produit":"Nouveau produit"}>
        <Field label="Nom" placeholder="Riz 25 kg" value={f.name} onChange={e=>setF({...f,name:e.target.value})}/>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
          <Field label="Prix de vente (F)" type="number" inputMode="numeric" min={0} placeholder="14500" value={f.sell} onChange={e=>setF({...f,sell:e.target.value})}/>
          <Field label="Prix d'achat (F)" type="number" inputMode="numeric" min={0} placeholder="12000" value={f.buy} onChange={e=>setF({...f,buy:e.target.value})}/>
        </div>
        {+f.sell>0&&+f.buy>0&&<p className={`note ${gain>=0?"ok":"bad"}`}>{gain>=0?`Vous gagnez ${fmt(gain)} sur chaque vente.`:`Attention : vous perdez ${fmt(-gain)} sur chaque vente.`}</p>}
        <div className="row" style={{gap:8,alignItems:"flex-end",marginBottom:14}}>
          <button type="button" className="qty" aria-label="Retirer 1 du stock" style={{height:48}} onClick={()=>step(-1)}>−</button>
          <div className="grow" style={{marginBottom:-14}}><Field label={edit?"Stock actuel":"Stock de départ"} type="number" inputMode="numeric" min={0} placeholder="0" value={f.stock} onChange={e=>setF({...f,stock:e.target.value})}/></div>
          <button type="button" className="qty add" aria-label="Ajouter 1 au stock" style={{height:48}} onClick={()=>step(1)}>+</button>
        </div>
        <Field label="M'alerter quand il en reste" type="number" inputMode="numeric" min={0} placeholder="5" value={f.min} onChange={e=>setF({...f,min:e.target.value})}/>
        <button className="btn main big wide" onClick={save}>Enregistrer</button>
        {edit&&<button className="btn danger wide" style={{marginTop:10}} onClick={del}>Supprimer ce produit</button>}
      </Sheet>
    </>
  );
}

// ── VENTE ─────────────────────────────────────────────────────────
function Vente({ store, showToast, onClose }: { store:Store; showToast:ShowToast; onClose:()=>void }) {
  const [cart,setCart]=useState<Record<string,number>>({});
  const [query,setQuery]=useState("");
  const [payment,setPayment]=useState("Cash");
  const [client,setClient]=useState("");
  const [phone,setPhone]=useState("");
  const [disc,setDisc]=useState("");
  const [due,setDue]=useState(()=>addDays(7));
  const [deposit,setDeposit]=useState("");
  const [sheet,setSheet]=useState<""|"options"|"credit">("");
  const [saving,setSaving]=useState(false);

  const lines=store.products.filter(p=>cart[p.id]>0).map(p=>({p,qty:Math.min(cart[p.id],p.stock)})).filter(l=>l.qty>0);
  const count=lines.reduce((a,l)=>a+l.qty,0);
  const subtotal=lines.reduce((a,l)=>a+l.p.sell_price*l.qty,0);
  const remise=Math.min(Math.max(0,+disc||0),subtotal); // jamais plus que le total
  const total=subtotal-remise;
  const credit=payment==="Credit";
  const items=store.products.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const set=(p:Product,n:number)=>setCart(c=>({...c,[p.id]:Math.max(0,Math.min(p.stock,n))}));
  // Clients déjà connus, proposés pendant la saisie
  const known=useMemo(()=>new Map(store.debts.map(d=>[d.client_name,d.phone||""])),[store.debts]);

  const leave=()=>{if(count===0||confirm("Abandonner cette vente ?"))onClose();};
  const pay=async()=>{
    if(saving||count===0) return; // évite la double vente si on appuie deux fois
    const name=client.trim(), paid=Math.max(0,+deposit||0);
    if(credit&&!name){showToast("Le nom du client est requis",false);return;}
    if(credit&&!due){showToast("Choisissez une date de paiement",false);return;}
    if(credit&&paid>=total){showToast("Tout est payé : choisissez un autre paiement",false);return;}
    setSaving(true);
    // Le prix d'achat du jour est gardé avec la vente : le bénéfice passé ne change plus.
    const sold:SaleItem[]=lines.map(({p,qty})=>({name:p.name,qty,price:p.sell_price,product_id:p.id,buy:p.buy_price}));
    const profit=lines.reduce((a,{p,qty})=>a+(p.sell_price-p.buy_price)*qty,0)-remise;
    const label=name||sold.map(i=>i.qty>1?`${i.name} × ${i.qty}`:i.name).join(", ");
    const ok=await store.run("sale",{id:uid(),label,total,profit,payment,client_name:name,items:sold,disc:remise,...(credit?{debt:{id:uid(),client_name:name,phone:cleanPhone(phone),paid,due_date:due}}:{})});
    setSaving(false);
    if(!ok){showToast(SAVE_ERROR,false);return;}
    showToast(credit?`Vente à crédit enregistrée : ${name} doit ${fmt(total-paid)}`:`Vente enregistrée : ${fmt(total)}`);
    onClose();
  };

  return (
    <div className="sale"><div className="col">
      <header className="top" style={{padding:"12px 16px",gap:10}}>
        <div className="row" style={{gap:6}}>
          <button className="icon-btn" aria-label="Retour" style={{marginLeft:-10}} onClick={leave}><Icon n="back" size={24} w={2}/></button>
          <h1 className="grow" style={{fontSize:20}}>Nouvelle vente</h1>
          {count>0&&<button className="soft strong" style={{border:0,background:"none",height:44,fontSize:14}} onClick={()=>setCart({})}>Vider</button>}
        </div>
        <Search value={query} onChange={setQuery}/>
      </header>
      <main className="list grow" style={{overflowY:"auto"}}>
        {items.map(p=>{
          const q=Math.min(cart[p.id]||0,p.stock);
          return (
            <div key={p.id} className="item row" style={{gap:10,padding:"10px 0"}}>
              <span className="grow stack" style={{gap:2}}><span className="strong" style={{fontSize:16}}>{p.name}</span><span className="soft">{fmt(p.sell_price)} · {p.stock===0?<b style={{color:"var(--rouge)"}}>épuisé</b>:`reste ${num(p.stock-q)}`}</span></span>
              {q>0&&<><button className="qty" aria-label={`Retirer ${p.name}`} onClick={()=>set(p,q-1)}>−</button><span style={{minWidth:26,textAlign:"center",fontSize:18,fontWeight:700,color:"var(--vert)"}}>{q}</span></>}
              <button className="qty add" aria-label={`Ajouter ${p.name}`} disabled={q>=p.stock} onClick={()=>set(p,q+1)}>+</button>
            </div>
          );
        })}
        {items.length===0&&<p className="empty">{store.products.length===0?"Ajoutez d'abord vos produits.":"Aucun produit trouvé."}</p>}
      </main>
      <footer className="foot">
        <div className="between" style={{alignItems:"flex-end"}}>
          <div className="stack" style={{alignItems:"flex-start"}}>
            <span className="soft" style={{fontSize:15}}>{count} {count>1?"articles":"article"}</span>
            <button style={{border:0,background:"none",padding:"8px 0",fontSize:14,fontWeight:600,color:"var(--vert)",textAlign:"left"}} onClick={()=>setSheet("options")}>{remise>0?`Remise ${fmt(remise)}`:client.trim()&&!credit?client.trim():"Remise ou client"}</button>
          </div>
          <span style={{fontSize:28,fontWeight:700,letterSpacing:-.6}}>{fmt(total)}</span>
        </div>
        <Tabs value={payment} onChange={setPayment} items={[["Cash","Espèces"],["Wave","Wave"],["Orange","Orange"],["Credit","À crédit"]]}/>
        <button className="btn main big wide" disabled={saving||count===0} onClick={()=>credit?setSheet("credit"):pay()}>{credit?"Choisir le client":`Encaisser ${fmt(total)}`}</button>
      </footer>
    </div>
    <datalist id="clients">{[...known.keys()].map(n=><option key={n} value={n}/>)}</datalist>
    <Sheet open={sheet==="options"} onClose={()=>setSheet("")} title="Remise ou client">
      <Field label="Remise (F)" type="number" inputMode="numeric" min={0} placeholder="0" value={disc} onChange={e=>setDisc(e.target.value)}/>
      <Field label="Nom du client (facultatif)" list="clients" placeholder="Aminata" value={client} onChange={e=>setClient(e.target.value)}/>
      <button className="btn main big wide" onClick={()=>setSheet("")}>Valider</button>
    </Sheet>
    <Sheet open={sheet==="credit"} onClose={()=>setSheet("")} title={`Vente à crédit : ${fmt(total)}`}>
      <Field label="Nom du client" list="clients" placeholder="Aminata Diallo" value={client} onChange={e=>{const v=e.target.value;setClient(v);const k=known.get(v);if(k)setPhone(k);}}/>
      <Field label="Téléphone, pour le relancer (facultatif)" type="tel" placeholder="77 123 45 67" value={phone} onChange={e=>setPhone(e.target.value)}/>
      <DueDate value={due} onChange={setDue}/>
      <Field label="Déjà payé aujourd'hui (F)" type="number" inputMode="numeric" min={0} placeholder="0" value={deposit} onChange={e=>setDeposit(e.target.value)}/>
      <button className="btn main big wide" disabled={saving} onClick={pay}>Enregistrer la dette de {fmt(Math.max(0,total-(+deposit||0)))}</button>
    </Sheet>
    </div>
  );
}

// ── DETTES ────────────────────────────────────────────────────────
function Dettes({ store, showToast, shopName }: { store:Store; showToast:ShowToast; shopName:string }) {
  const [tab,setTab]=useState<"open"|"late"|"done">("open");
  const [openId,setOpenId]=useState("");
  const [sheet,setSheet]=useState<{kind:"new"}|{kind:"pay"|"due";debt:Debt}|null>(null);
  const [f,setF]=useState({client:"",phone:"",amount:"",due:""});
  const saving=useRef(false);

  const active=store.debts.filter(d=>restOf(d)>0), late=active.filter(d=>lateDays(d)>0), done=store.debts.filter(d=>restOf(d)===0);
  const list=(tab==="done"?done:tab==="late"?late:active).slice().sort((a,b)=>lateDays(b)-lateDays(a)||(a.due_date||"9999").localeCompare(b.due_date||"9999"));
  const sum=(l:Debt[])=>l.reduce((a,d)=>a+restOf(d),0);

  const submit=async()=>{
    if(!sheet||saving.current) return;
    const amount=+f.amount;
    let ok=false, msg="";
    if(sheet.kind==="new"&&(!f.client.trim()||!(amount>0))){showToast("Le client et le montant sont requis",false);return;}
    if(sheet.kind==="pay"&&!(amount>0)){showToast("Montant invalide",false);return;}
    if(sheet.kind==="due"&&!f.due){showToast("Choisissez une date",false);return;}
    saving.current=true;
    if(sheet.kind==="new"){ok=await store.run("debt_add",{id:uid(),client_name:f.client.trim(),phone:cleanPhone(f.phone),total:amount,due_date:f.due});msg="Dette ajoutée";}
    else if(sheet.kind==="pay"){const paid=Math.min(amount,restOf(sheet.debt));ok=await store.run("debt_payment",{id:sheet.debt.id,amount:paid});msg=`Paiement de ${fmt(paid)} noté`;}
    else{ok=await store.run("debt_due",{id:sheet.debt.id,due_date:f.due});msg="Date enregistrée";}
    saving.current=false;
    showToast(ok?msg:SAVE_ERROR,ok);
    if(ok) setSheet(null);
  };
  const start=(s:NonNullable<typeof sheet>)=>{setF({client:"",phone:"",amount:"",due:s.kind==="due"?s.debt.due_date?.slice(0,10)||addDays(7):s.kind==="new"?addDays(7):""});setSheet(s);};

  return (
    <>
      <header className="top"><div className="col stack" style={{width:"100%",gap:14}}>
        <div className="between"><h1>Dettes</h1><button className="btn line" onClick={()=>start({kind:"new"})}>Ajouter</button></div>
        <div className="between" style={{alignItems:"flex-end"}}>
          <div className="stack"><span className="soft" style={{fontSize:14}}>On vous doit</span><span style={{fontSize:34,lineHeight:1.1,fontWeight:700,letterSpacing:-.9}}>{fmt(sum(active))}</span></div>
          {late.length>0&&<div className="stack right"><span className="soft" style={{fontSize:14}}>Dont en retard</span><span style={{fontSize:18,fontWeight:700,color:"var(--orange)"}}>{fmt(sum(late))}</span></div>}
        </div>
        <Tabs<"open"|"late"|"done"> value={tab} onChange={setTab} items={[["open",`À payer (${active.length})`],["late",`En retard (${late.length})`],["done",`Réglées (${done.length})`]]}/>
      </div></header>
      <main className="col list page">
        {list.map(d=>{
          const isLate=lateDays(d)>0, rest=restOf(d), phone=cleanPhone(d.phone), opened=isLate||openId===d.id;
          const info=<>
            <span className="grow stack" style={{gap:2}}><span className="strong" style={{fontSize:16}}>{d.client_name}</span><span className="soft" style={isLate?{color:"var(--orange)",fontWeight:500}:undefined}>{whenText(d)}</span></span>
            <span className="stack right" style={{gap:2}}><span style={{fontSize:18,fontWeight:700}}>{fmt(rest||d.total)}</span><span className="soft">{rest===0?"tout est payé":d.paid>0?`${fmt(d.paid)} déjà payés`:"rien payé"}</span></span>
          </>;
          if(rest===0) return <div key={d.id} className="item row">{info}</div>;
          return (
            <div key={d.id} className="item stack" style={{gap:10}}>
              {isLate?<div className="row">{info}</div>:<button className="row" aria-expanded={opened} onClick={()=>setOpenId(opened?"":d.id)} style={{border:0,background:"none",padding:0,textAlign:"left",width:"100%",fontSize:15}}>{info}<Icon n="down" size={18} w={2} color="#6B7D75"/></button>}
              {opened&&<>
                <div style={{display:"grid",gridTemplateColumns:phone?"1fr 1fr":"1fr",gap:8}}>
                  {phone&&<a className="btn main" target="_blank" rel="noopener noreferrer" href={waLink(phone,`Bonjour ${d.client_name}, il vous reste ${fmt(rest)} à régler chez ${shopName}${isLate&&d.due_date?` (prévu le ${fromIso(d.due_date).toLocaleDateString("fr-FR",{day:"numeric",month:"long"})})`:""}. Merci !`)}>Relancer</a>}
                  <button className={`btn ${phone?"":"line"}`} onClick={()=>start({kind:"pay",debt:d})}>Noter un paiement</button>
                </div>
                <button style={{border:0,background:"none",padding:"6px 0",fontSize:14,fontWeight:600,color:"var(--vert)",alignSelf:"flex-start"}} onClick={()=>start({kind:"due",debt:d})}>{d.due_date?"Changer la date":"Fixer une date"}</button>
              </>}
            </div>
          );
        })}
        {list.length===0&&<p className="empty">{!store.ready?"Chargement...":tab==="late"?"Personne n'est en retard.":tab==="done"?"Aucune dette réglée pour le moment.":"Personne ne vous doit d'argent."}</p>}
      </main>
      <Sheet open={!!sheet} onClose={()=>setSheet(null)} title={sheet?.kind==="new"?"Nouvelle dette":sheet?.kind==="pay"?`Paiement de ${sheet.debt.client_name}`:"Date de paiement"}>
        {sheet?.kind==="new"&&<>
          <Field label="Nom du client" placeholder="Aminata Diallo" value={f.client} onChange={e=>setF({...f,client:e.target.value})}/>
          <Field label="Téléphone, pour le relancer (facultatif)" type="tel" placeholder="77 123 45 67" value={f.phone} onChange={e=>setF({...f,phone:e.target.value})}/>
          <Field label="Montant (F)" type="number" inputMode="numeric" min={0} placeholder="15000" value={f.amount} onChange={e=>setF({...f,amount:e.target.value})}/>
          <p className="soft" style={{margin:"-6px 0 14px"}}>Pour un produit du stock, passez plutôt par Vendre, puis À crédit.</p>
        </>}
        {sheet?.kind==="pay"&&<>
          <Field label={`Montant reçu (F), reste ${fmt(restOf(sheet.debt))}`} type="number" inputMode="numeric" min={0} autoFocus value={f.amount} onChange={e=>setF({...f,amount:e.target.value})}/>
          <button type="button" className="btn wide" style={{marginBottom:14}} onClick={()=>setF({...f,amount:String(restOf(sheet.debt))})}>Tout payé : {fmt(restOf(sheet.debt))}</button>
        </>}
        {(sheet?.kind==="new"||sheet?.kind==="due")&&<DueDate value={f.due} onChange={due=>setF({...f,due})}/>}
        <button className="btn main big wide" onClick={submit}>Enregistrer</button>
      </Sheet>
    </>
  );
}

// ── ANALYSES ──────────────────────────────────────────────────────
const MONTHS=["Janv.","Févr.","Mars","Avr.","Mai","Juin","Juil.","Août","Sept.","Oct.","Nov.","Déc."];
const short=(n:number)=>Math.abs(n)>=1e6?`${(n/1e6).toFixed(1).replace(".",",")}\u00a0M`:Math.abs(n)>=1000?`${Math.round(n/1000)}\u00a0k`:String(Math.round(n));

function BackTitle({ title, onBack }: { title:string; onBack:()=>void }) {
  return <header className="top" style={{padding:"12px 16px"}}><div className="col row" style={{width:"100%",gap:6}}><button className="icon-btn" aria-label="Retour" style={{marginLeft:-10}} onClick={onBack}><Icon n="back" size={24} w={2}/></button><h1>{title}</h1></div></header>;
}

function Analyses({ store, onBack }: { store:Store; onBack:()=>void }) {
  const {monthly,top,payments,sum}=useMemo(()=>{
    const start=historyStart();
    const sales=store.sales.filter(s=>new Date(s.created_at)>=start);
    const byId=new Map(store.products.map(p=>[p.id,p])), byName=new Map(store.products.map(p=>[p.name,p]));
    // Les 6 mois sont toujours affichés, même sans vente
    const monthly=Array.from({length:6},(_,i)=>{const d=new Date(start.getFullYear(),start.getMonth()+i,1);return {key:`${d.getFullYear()}-${d.getMonth()}`,name:MONTHS[d.getMonth()],ca:0};});
    const mMap=new Map(monthly.map(m=>[m.key,m]));
    const pMap:Record<string,{name:string;qty:number;profit:number}>={};
    const payMap:Record<string,number>={};
    const sum={ca:0,profit:0,count:sales.length};
    for(const s of sales){
      const d=new Date(s.created_at), m=mMap.get(`${d.getFullYear()}-${d.getMonth()}`);
      if(m) m.ca+=s.total;
      sum.ca+=s.total; sum.profit+=s.profit;
      const pm=s.payment||"Cash"; payMap[pm]=(payMap[pm]||0)+s.total;
      if(!Array.isArray(s.items)) continue;
      const gross=s.items.reduce((a,i)=>a+i.price*i.qty,0);
      const keep=gross>0?1-(s.disc||0)/gross:1; // la remise est répartie sur les produits
      for(const i of s.items){
        // Anciennes ventes : pas de prix d'achat gardé, on prend celui d'aujourd'hui.
        const prod=(i.product_id&&byId.get(i.product_id))||byName.get(i.name);
        const buy=i.buy??prod?.buy_price??0, key=prod?.id||i.product_id||i.name;
        pMap[key]??={name:prod?.name||i.name,qty:0,profit:0};
        pMap[key].qty+=i.qty; pMap[key].profit+=i.price*i.qty*keep-buy*i.qty;
      }
    }
    return {monthly,sum,
      top:Object.values(pMap).filter(p=>p.profit>0).sort((a,b)=>b.profit-a.profit).slice(0,5),
      payments:Object.entries(payMap).filter(([,ca])=>ca>0).map(([k,ca])=>({name:PAY_NAMES[k]||k,ca})).sort((a,b)=>b.ca-a.ca)};
  },[store.sales,store.products]);
  const max=Math.max(...monthly.map(m=>m.ca),1), maxTop=Math.max(...top.map(p=>p.profit),1);
  const given=store.debts.reduce((a,d)=>a+d.total,0), back=store.debts.reduce((a,d)=>a+d.paid,0), pct=given>0?Math.round(back/given*100):0;
  const stockValue=store.products.reduce((a,p)=>a+p.stock*p.buy_price,0);

  return (
    <>
      <BackTitle title="Analyses" onBack={onBack}/>
      {!store.ready||sum.count===0?<p className="empty">{store.ready?"Vos analyses apparaîtront après vos premières ventes.":"Calcul en cours..."}</p>:
      <main className="col stack page" style={{padding:"18px 16px 110px",gap:24}}>
        <section className="card" style={{padding:16}}>
          <h2>Ventes des 6 derniers mois</h2>
          <div role="img" aria-label={monthly.map(m=>`${m.name} ${fmt(m.ca)}`).join(", ")} style={{display:"grid",gridTemplateColumns:"repeat(6,minmax(0,1fr))",gap:8,alignItems:"end",margin:"18px 0 16px"}}>
            {monthly.map((m,i)=>(
              <div key={m.key} className="stack" style={{alignItems:"center",gap:6}}>
                <span style={{fontSize:12,fontWeight:600}}>{m.ca>0?short(m.ca):""}</span>
                <span style={{width:"100%",height:m.ca>0?Math.max(4,m.ca/max*110):2,borderRadius:"5px 5px 0 0",background:i===5?"var(--vert)":m.ca>0?"#9CC7B8":"var(--ligne)"}}/>
                <span className="soft" style={{fontSize:12,fontWeight:i===5?700:400}}>{m.name}</span>
              </div>
            ))}
          </div>
          <div className="trio" style={{borderTop:"1px solid var(--ligne)",paddingTop:14}}>
            {[["Vendu",fmt(sum.ca)],["Bénéfice",fmt(sum.profit)],["Ventes",num(sum.count)]].map(([l,v])=><div key={l} className="stack" style={{gap:2}}><span className="soft">{l}</span><span className="strong">{v}</span></div>)}
          </div>
        </section>
        {top.length>0&&<section>
          <h2>Ce qui vous rapporte le plus</h2>
          {top.map(p=><div key={p.name} className="item stack" style={{gap:8}}><div className="between"><span className="strong">{p.name} <span className="soft" style={{fontWeight:400}}>{num(p.qty)} vendus</span></span><span className="strong">+{fmt(p.profit)}</span></div><div className="bar"><i style={{width:`${p.profit/maxTop*100}%`}}/></div></div>)}
        </section>}
        <section>
          <h2>Comment vos clients paient</h2>
          {payments.map(p=>{const share=Math.round(p.ca/sum.ca*100);return <div key={p.name} className="item stack" style={{gap:8}}><div className="between"><span className="strong">{p.name}</span><span><b className="strong">{share} %</b> <span className="soft">{fmt(p.ca)}</span></span></div><div className="bar"><i style={{width:`${share}%`}}/></div></div>;})}
        </section>
        <section>
          <h2>Où est votre argent</h2>
          <div className="item between"><span>Dans le stock <span className="soft">(prix d&apos;achat)</span></span><span className="strong">{fmt(stockValue)}</span></div>
          <div className="item between"><span>Chez vos clients <span className="soft">{given>0?`(${pct} % déjà remboursés)`:""}</span></span><span className="strong">{fmt(given-back)}</span></div>
        </section>
      </main>}
    </>
  );
}

// ── PLUS ET PARAMETRES ────────────────────────────────────────────
const GUIDE = [
  ["Ajouter vos produits","Dans Produits, appuyez sur Ajouter. Le prix d'achat sert à calculer votre bénéfice."],
  ["Faire une vente","Appuyez sur Vendre, puis sur + pour chaque produit. Choisissez le paiement et encaissez. Le stock baisse tout seul."],
  ["Vendre à crédit","Choisissez À crédit : la dette du client est créée toute seule, avec sa date de paiement."],
  ["Récupérer votre argent","Les clients en retard sont en haut de la page Dettes. Relancer ouvre WhatsApp avec le message prêt."],
  ["Vendre sans internet","Continuez normalement. Tout est gardé sur ce téléphone et envoyé au retour du réseau."],
  ["Important","Tant que des opérations sont en attente, n'effacez pas les données du navigateur : elles seraient perdues."],
];

const MenuRow = ({ icon, label, sub, onClick, danger }: { icon:string; label:string; sub?:string; onClick:()=>void; danger?:boolean }) => (
  <button className="item row" onClick={onClick} style={{padding:"15px 14px",color:danger?"var(--rouge)":undefined}}>
    <Icon n={icon}/><span className="grow stack"><span className="strong">{label}</span>{sub&&<span className="soft">{sub}</span>}</span>{!danger&&<Icon n="next" size={18} w={2} color="#6B7D75"/>}
  </button>
);

function Rapport({ shop, store, showToast, open, onClose }: { shop:Shop; store:Store; showToast:ShowToast; open:boolean; onClose:()=>void }) {
  const [ago,setAgo]=useState(0); // 0 = ce mois, 1 = mois dernier...
  const now=new Date(nowMs()), month=new Date(now.getFullYear(),now.getMonth()-ago,1);
  if(!open) return null;
  const data=monthData(store.sales,store.debts,month), empty=data.sales.length===0&&data.debts.length===0;
  const make=()=>buildReport(shop,store.products,store.debts,store.sales,data,month,now);
  const canShare=typeof navigator.canShare==="function"&&navigator.canShare({files:[new File(["x"],"x.pdf",{type:"application/pdf"})]});
  const download=()=>{
    try{
      const file=make(), url=URL.createObjectURL(file), a=document.createElement("a");
      a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);
      showToast("Rapport téléchargé");
    }catch{showToast("Le rapport n'a pas pu être créé",false);}
  };
  const share=async()=>{
    try{const file=make();await navigator.share({files:[file],title:file.name});}
    catch(e){if((e as Error).name!=="AbortError")showToast("Envoi impossible, utilisez Télécharger",false);} // AbortError = annulé par l'utilisateur
  };
  return (
    <Sheet open onClose={onClose} title="Rapport du mois">
      <label className="field"><span>Mois</span><select value={ago} onChange={e=>setAgo(+e.target.value)} style={{width:"100%",height:48,padding:"0 10px",fontSize:16,background:"var(--carte)",border:"1px solid var(--bord)",borderRadius:10}}>{[0,1,2,3,4,5].map(i=><option key={i} value={i}>{monthName(new Date(now.getFullYear(),now.getMonth()-i,1))}{i===0?" (en cours)":""}</option>)}</select></label>
      {!store.ready?<p className="note ok">Chargement...</p>:empty?<p className="note ok">Aucune activité ce mois-là.</p>:<div className="trio" style={{margin:"4px 0 18px"}}>
        {[["Vendu",fmt(data.ca)],["Bénéfice",fmt(data.profit)],["Ventes",num(data.sales.length)]].map(([l,v])=><div key={l} className="stack" style={{gap:2}}><span className="soft">{l}</span><span className="strong">{v}</span></div>)}
      </div>}
      <p style={{color:"var(--doux)",lineHeight:1.5,marginBottom:14}}>Le PDF contient les totaux, les paiements, les produits vendus, les dettes et toutes les ventes du mois.</p>
      {!store.online&&<p className="note" style={{background:"var(--orange-pale)",color:"var(--orange)"}}>Hors ligne : les ventes récentes de vos autres téléphones peuvent manquer.</p>}
      {canShare&&<button className="btn main big wide" disabled={!store.ready||empty} onClick={share}>Envoyer le PDF</button>}
      <button className={`btn wide ${canShare?"":"main big"}`} style={{marginTop:canShare?10:0}} disabled={!store.ready||empty} onClick={download}>Télécharger le PDF</button>
    </Sheet>
  );
}

function Plus({ current, store, showToast, go, onLogout }: { current:Current; store:Store; showToast:ShowToast; go:(p:string)=>void; onLogout:()=>void }) {
  const [guide,setGuide]=useState(false);
  const [report,setReport]=useState(false);
  const { shop }=current, isPro=shop.plan==="pro", expiry=expiryOf(shop);
  const days=expiry?Math.max(0,Math.ceil((expiry.getTime()-nowMs())/86400000)):null;
  return (
    <>
      <header className="top"><div className="col" style={{width:"100%"}}><h1>{shop.name}</h1><p className="soft">{shop.owner_name}</p></div></header>
      <main className="col stack page" style={{padding:"18px 16px 110px",gap:18}}>
        <section className="card stack" style={{padding:16,gap:14}}>
          <div className="between"><div><h2>{isPro?"Abonnement Pro":"Essai gratuit"}</h2><p className="soft" style={{fontSize:14}}>{days===null?"Sans date de fin":`Encore ${plural(days,"jour")}`}</p></div><span className="strong">{PRIX}</span></div>
          {(!isPro||(days!==null&&days<=7))&&<a className="btn main wide" target="_blank" rel="noopener noreferrer" href={waLink(SUPPORT,`Bonjour, je veux ${isPro?"renouveler":"activer"} mon abonnement Sen Business pour la boutique : ${shop.name}`)}>{isPro?"Renouveler":"Passer à l'abonnement Pro"}</a>}
        </section>
        <div className="card menu">
          <MenuRow icon="chart" label="Analyses" sub="Ventes, bénéfices et meilleurs produits" onClick={()=>go("analyses")}/>
          <MenuRow icon="file" label="Rapport du mois" sub="Un PDF à garder ou à envoyer" onClick={()=>setReport(true)}/>
          <MenuRow icon="shop" label="Paramètres" sub="Boutique et mot de passe" onClick={()=>go("parametres")}/>
          <MenuRow icon="help" label="Mode d'emploi" onClick={()=>setGuide(true)}/>
          <MenuRow icon="chat" label="Contacter le support" sub="WhatsApp, +221 78 658 46 22" onClick={()=>window.open(waLink(SUPPORT,"Bonjour, j'ai besoin d'aide avec Sen Business"),"_blank")}/>
          <MenuRow icon="chat" label="Donner votre avis" onClick={()=>window.open(waLink(SUPPORT,"Bonjour, voici mon avis sur Sen Business : "),"_blank")}/>
          <MenuRow icon="out" label="Se déconnecter" danger onClick={onLogout}/>
        </div>
        <p className="soft" style={{textAlign:"center"}}>Sen Business, version 2.2. Fait pour les commerçants du Sénégal.</p>
      </main>
      <Rapport shop={shop} store={store} showToast={showToast} open={report} onClose={()=>setReport(false)}/>
      <Sheet open={guide} onClose={()=>setGuide(false)} title="Mode d'emploi">
        {GUIDE.map(([t,d])=><div key={t} style={{marginBottom:16}}><h2 style={{fontSize:15,marginBottom:3}}>{t}</h2><p style={{color:"var(--doux)",lineHeight:1.5}}>{d}</p></div>)}
      </Sheet>
    </>
  );
}

function Parametres({ current, onShop, showToast, onBack }: { current:Current; onShop:(s:Shop)=>void; showToast:ShowToast; onBack:()=>void }) {
  const { shop, email } = current;
  const [name,setName]=useState(shop.name);
  const [owner,setOwner]=useState(shop.owner_name||"");
  const [pwd,setPwd]=useState("");
  const [saving,setSaving]=useState(false);

  const saveShop=async()=>{
    if(!name.trim()){showToast("Le nom de la boutique est requis",false);return;}
    setSaving(true);
    const {data,error}=await supabase.from("shops").update({name:name.trim(),owner_name:owner.trim()}).eq("id",shop.id).select().single();
    setSaving(false);
    if(error){showToast(navigator.onLine?"Erreur lors de l'enregistrement":NEED_NET,false);return;}
    onShop(data as Shop); showToast("Informations mises à jour");
  };
  const savePassword=async()=>{
    if(pwd.length<6){showToast("Le mot de passe doit avoir au moins 6 caractères",false);return;}
    setSaving(true);
    const {error}=await supabase.auth.updateUser({password:pwd});
    setSaving(false);
    if(error){showToast(navigator.onLine?frError(error.message):NEED_NET,false);return;}
    setPwd(""); showToast("Mot de passe changé");
  };
  return (
    <>
      <BackTitle title="Paramètres" onBack={onBack}/>
      <main className="col stack page" style={{padding:"18px 16px 110px",gap:18}}>
        <section className="card" style={{padding:16}}>
          <h2 style={{marginBottom:14}}>Ma boutique</h2>
          <Field label="Nom de la boutique" value={name} onChange={e=>setName(e.target.value)}/>
          <Field label="Votre nom" value={owner} onChange={e=>setOwner(e.target.value)}/>
          <button className="btn main wide" disabled={saving} onClick={saveShop}>Enregistrer</button>
        </section>
        <section className="card" style={{padding:16}}>
          <h2>Compte</h2>
          <p className="soft" style={{margin:"2px 0 14px",fontSize:14}}>{email}</p>
          <Field label="Nouveau mot de passe" type="password" autoComplete="new-password" placeholder="6 caractères minimum" value={pwd} onChange={e=>setPwd(e.target.value)}/>
          <button className="btn wide" disabled={saving||!pwd} onClick={savePassword}>Changer le mot de passe</button>
        </section>
        <p className="soft" style={{textAlign:"center"}}>Boutique n° {shop.id.slice(0,8).toUpperCase()}</p>
      </main>
    </>
  );
}

// ── ETAT DE L'ENVOI ───────────────────────────────────────────────
function describeOp(op:Op):string {
  switch(op.kind){
    case "sale": return `${op.data.debt?"Vente à crédit":"Vente"}, ${fmt(op.data.total)}`;
    case "product_add": return `Nouveau produit, ${op.data.name}`;
    case "product_edit": return `Produit modifié, ${op.data.name}`;
    case "stock_adjust": return `Stock ${op.data.delta>0?"+":""}${op.data.delta}`;
    case "product_delete": return "Produit supprimé";
    case "debt_add": return `Dette de ${op.data.client_name}, ${fmt(op.data.total)}`;
    case "debt_due": return "Date de paiement d'une dette";
    case "debt_payment": return `Paiement d'une dette, ${fmt(op.data.amount)}`;
  }
}

function SyncBar({ store, onLogin }: { store:Store; onLogin:()=>void }) {
  const [open,setOpen]=useState(false);
  const n=store.pending.length, refused=store.pending.filter(o=>o.error).length;
  const wait=n>0?`${plural(n,"opération")} en attente`:"";
  let bad=true, text="";
  if(!store.online){bad=false;text=wait?`Hors ligne · ${wait}`:"Hors ligne · vous pouvez continuer à vendre";}
  else if(store.problem==="auth") text=`Session expirée${wait?` · ${wait}`:""} · Se reconnecter`;
  else if(store.problem==="setup") text="Mise à jour du serveur manquante. Contactez le support.";
  else if(refused>0) text=`${plural(refused,"opération refusée","opérations refusées")} · Voir`;
  else if(n>0){bad=false;text=wait;}
  if(!text&&!open) return null;
  return (
    <>
      {text&&<button className="status" onClick={()=>store.online&&store.problem==="auth"?onLogin():setOpen(true)} style={{background:bad?"var(--rouge-pale)":"var(--orange-pale)",color:bad?"var(--rouge)":"var(--orange)"}}>{text}</button>}
      <Sheet open={open} onClose={()=>setOpen(false)} title="Envoi des données">
        <p style={{color:"var(--doux)",lineHeight:1.5,marginBottom:10}}>{n===0?"Tout est envoyé.":"Ces opérations sont gardées sur ce téléphone. N'effacez pas les données du navigateur avant leur envoi."}</p>
        {store.pending.map(op=>(
          <div key={op.id} className="item row">
            <div className="grow"><div className="strong">{describeOp(op)}</div><div className="soft" style={op.error?{color:"var(--rouge)"}:undefined}>{new Date(op.at).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})} · {explain(op.error)}</div></div>
            {op.error&&<button className="btn danger" onClick={()=>{if(confirm("Abandonner cette opération ? Elle sera perdue."))void store.discard(op);}}>Abandonner</button>}
          </div>
        ))}
        <button className="btn main big wide" style={{marginTop:14}} disabled={store.syncing} onClick={()=>store.sync(true)}>{store.syncing?"Envoi...":"Envoyer maintenant"}</button>
      </Sheet>
    </>
  );
}

// ── APPLICATION ───────────────────────────────────────────────────
export default function SenBusiness() {
  const [screen,setScreen]=useState<"boot"|"login"|"app"|"bye">("boot");
  const [current,setCurrent]=useState<Current|null>(null);
  const [page,setPage]=useState("accueil");
  const [openNew,setOpenNew]=useState(false);
  const [selling,setSelling]=useState(false);
  const [toast,setToast]=useState<{msg:string;ok:boolean}|null>(null);
  const toastTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const shop=current?.shop;

  const showToast:ShowToast=(msg,ok=true)=>{clearTimeout(toastTimer.current);setToast({msg,ok});toastTimer.current=setTimeout(()=>setToast(null),3200);};
  const onShop=(s:Shop)=>setCurrent(c=>c&&c.shop.id===s.id?{...c,shop:s}:c);
  const store=useStore(current,onShop);
  const go=(id:string,create=false)=>{setPage(id);setOpenNew(create);window.scrollTo(0,0);};
  const enter=(c:Current)=>{setCurrent(c);go("accueil");setScreen("app");void store.sync(true);};

  useEffect(()=>{ if(current) void saveCurrent(current); },[current]);

  useEffect(()=>{
    installOffline();
    let done=false;
    const finish=(c?:Current|null)=>{if(done)return;done=true;if(c){setCurrent(c);setScreen("app");}else setScreen("login");};
    const timer=setTimeout(()=>finish(),8000); // réseau trop lent : on propose la connexion
    (async()=>{
      const saved=await loadCurrent(); // déjà connecté sur ce téléphone : ouverture immédiate, même hors ligne
      if(saved){finish(saved);return;}
      const {data:{session}}=await supabase.auth.getSession();
      if(!session){finish();return;}
      const r=await findShop(session.user);
      finish(r.shop?{shop:r.shop,userId:session.user.id,email:session.user.email||""}:null);
    })().catch(()=>finish()).finally(()=>clearTimeout(timer));
    return()=>clearTimeout(timer);
  },[]);

  const logout=async()=>{
    if(!current) return;
    if(!navigator.onLine){showToast(NEED_NET,false);return;}
    const n=store.pending.length;
    if(n>0&&!confirm(`${plural(n,"opération")} en attente d'envoi. Elles resteront sur ce téléphone et partiront à votre prochaine connexion. Se déconnecter ?`)) return;
    // "local" : ne déconnecte pas vos autres téléphones
    const {error}=await supabase.auth.signOut({scope:"local"});
    if(error){showToast("Déconnexion impossible, réessayez",false);return;}
    await clearCurrent(current.shop.id);
    setCurrent(null);setScreen("bye");
  };
  const toastView=toast&&<div className="toast" role="status" style={{background:toast.ok?"var(--nuit)":"var(--rouge)"}}>{toast.msg}</div>;

  if(screen==="boot") return <div className="sb"><style>{appCSS}</style><p className="empty" style={{paddingTop:"40vh"}}>Chargement...</p></div>;
  if(screen==="login") return <Login onLogin={enter}/>;
  if(screen==="bye") return (
    <div className="sb"><style>{appCSS}</style>
      <div className="col stack" style={{maxWidth:360,padding:"34vh 20px 0",textAlign:"center",gap:8}}>
        <h1>À bientôt !</h1>
        <p style={{color:"var(--doux)",marginBottom:16}}>Vous êtes déconnecté. Vous pouvez fermer l&apos;application.</p>
        <button className="btn wide" onClick={()=>setScreen("login")}>Se reconnecter</button>
      </div>
    </div>
  );
  if(!current||!shop) return null;

  const isPro=shop.plan==="pro", expiry=expiryOf(shop);
  if(expiry&&nowMs()>expiry.getTime()) return (
    <div className="sb"><style>{appCSS}</style>{toastView}
      {store.pending.length>0&&<SyncBar store={store} onLogin={()=>setScreen("login")}/>}
      <div className="col stack" style={{maxWidth:420,padding:"56px 20px 40px",gap:16}}>
        <div><h1 style={{fontSize:26}}>{isPro?"Abonnement terminé":"Essai gratuit terminé"}</h1><p style={{color:"var(--doux)",marginTop:6,fontSize:16}}>{isPro?"Renouvelez pour continuer.":"Prenez l'abonnement Pro pour continuer."} Vos données sont gardées.</p></div>
        <div className="card stack" style={{padding:18,gap:14}}>
          <span style={{fontSize:28,fontWeight:700,letterSpacing:-.6}}>{PRIX}</span>
          <div><p className="soft">Envoyez sur Wave au</p><p style={{fontSize:21,fontWeight:700}}>+221 78 658 46 22</p><p className="soft">Objet : SenBusiness + {shop.name}</p></div>
          <a className="btn main big wide" target="_blank" rel="noopener noreferrer" href={waLink(SUPPORT,`Bonjour, je veux ${isPro?"renouveler":"activer"} mon abonnement Sen Business pour la boutique : ${shop.name}`)}>Prévenir sur WhatsApp</a>
          <p className="soft">Votre compte est activé dans les 2 heures après le paiement.</p>
        </div>
        <button className="btn line wide" onClick={async()=>{if(!navigator.onLine){showToast(NEED_NET,false);return;}await store.sync(true);showToast("Abonnement vérifié");}}>J&apos;ai payé, vérifier</button>
        <button className="btn wide" onClick={logout}>Se déconnecter</button>
      </div>
    </div>
  );

  const allSent=store.ready&&store.online&&!store.problem&&store.pending.length===0;
  const status=allSent?<span className="row" style={{gap:7,fontSize:13,fontWeight:500,color:"#D6E8E1",flexShrink:0}}><span style={{width:8,height:8,borderRadius:"50%",background:"#00E5B0"}}/>Tout est envoyé</span>:null;
  const nav=(id:string,icon:string,label:string)=>{
    const on=page===id||(id==="plus"&&(page==="analyses"||page==="parametres"));
    return <button key={id} aria-current={on?"page":undefined} onClick={()=>go(id)}><Icon n={icon} w={on?2:1.8}/>{label}</button>;
  };

  return (
    <div className="sb">
      <style>{appCSS}</style>
      {toastView}
      <SyncBar store={store} onLogin={()=>setScreen("login")}/>
      {page==="accueil"&&<Accueil shop={shop} store={store} status={status} go={go}/>}
      {page==="produits"&&<Produits store={store} showToast={showToast} openNew={openNew}/>}
      {page==="dettes"&&<Dettes store={store} showToast={showToast} shopName={shop.name}/>}
      {page==="plus"&&<Plus current={current} store={store} showToast={showToast} go={go} onLogout={logout}/>}
      {page==="analyses"&&<Analyses store={store} onBack={()=>go("plus")}/>}
      {page==="parametres"&&<Parametres current={current} onShop={onShop} showToast={showToast} onBack={()=>go("plus")}/>}
      <nav className="nav" aria-label="Navigation"><div className="col">
        {nav("accueil","home","Accueil")}
        {nav("produits","box","Produits")}
        <button className="sell" onClick={()=>setSelling(true)}><Icon n="plus" size={18} w={2.6}/>Vendre</button>
        {nav("dettes","book","Dettes")}
        {nav("plus","menu","Plus")}
      </div></nav>
      {selling&&<Vente store={store} showToast={showToast} onClose={()=>setSelling(false)}/>}
    </div>
  );
}
