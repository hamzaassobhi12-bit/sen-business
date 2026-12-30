"use client";
// Mode hors ligne : tout est lu et ecrit sur le telephone, puis envoye a Supabase.
//  base   = derniere copie du serveur     outbox = operations pas encore envoyees
//  ce que l'ecran affiche = base + outbox
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "./supabase";

export interface Product { id:string; name:string; buy_price:number; sell_price:number; stock:number; min_stock:number; emoji:string; }
export interface Debt { id:string; client_name:string; phone:string; total:number; paid:number; created_at?:string; due_date?:string|null; }
export interface SaleItem { name:string; qty:number; price:number; product_id?:string; buy?:number; }
export interface Sale { id:string; label:string; total:number; profit:number; payment:string; client_name:string; created_at:string; items:SaleItem[]; disc:number; }
export interface Shop { id:string; name:string; owner_name:string; plan:string; trial_ends_at:string|null; subscription_ends_at:string|null; }
export interface Current { shop:Shop; userId:string; email:string; }

type OpData = {
  sale: Omit<Sale,"created_at"> & { debt?:{ id:string; client_name:string; phone:string; paid:number; due_date:string } };
  product_add: Product;
  product_edit: Omit<Product,"stock"> & { delta:number };
  stock_adjust: { id:string; delta:number };
  product_delete: { id:string };
  debt_add: { id:string; client_name:string; phone:string; total:number; due_date?:string };
  debt_due: { id:string; due_date:string };
  debt_payment: { id:string; amount:number };
};
export type OpKind = keyof OpData;
export type Op = { [K in OpKind]: { seq?:number; id:string; shopId:string; kind:K; data:OpData[K]; at:string; error?:string } }[OpKind];
interface Base { products:Product[]; debts:Debt[]; sales:Sale[]; cursor:string|null; }
const EMPTY:Base = { products:[], debts:[], sales:[], cursor:null };

export const uid = ():string => {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6]=(b[6]&15)|64; b[8]=(b[8]&63)|128;
  const h = Array.from(b, x=>x.toString(16).padStart(2,"0")).join("");
  return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
};

// ── STOCKAGE SUR LE TELEPHONE (IndexedDB) ─────────────────────────
let dbPromise:Promise<IDBDatabase>|null = null;
function openDb():Promise<IDBDatabase> {
  dbPromise ??= new Promise<IDBDatabase>((res,rej)=>{
    const r = indexedDB.open("sen-business",1);
    r.onupgradeneeded = ()=>{ r.result.createObjectStore("kv"); r.result.createObjectStore("outbox",{keyPath:"seq",autoIncrement:true}); };
    r.onsuccess = ()=>{ r.result.onversionchange=()=>{r.result.close();dbPromise=null;}; res(r.result); };
    r.onerror = ()=>{ dbPromise=null; rej(r.error); };
  });
  return dbPromise;
}
// Ne se termine que lorsque l'ecriture est vraiment faite.
async function tx<R>(mode:IDBTransactionMode, run:(kv:IDBObjectStore, outbox:IDBObjectStore)=>IDBRequest<R>|void):Promise<R> {
  const db = await openDb();
  return new Promise<R>((res,rej)=>{
    const t = db.transaction(["kv","outbox"],mode);
    const req = run(t.objectStore("kv"),t.objectStore("outbox"));
    t.oncomplete = ()=>res((req?req.result:undefined) as R);
    t.onerror = t.onabort = ()=>rej(t.error);
  });
}
const kvGet = <R,>(k:string)=>tx<R|undefined>("readonly",kv=>kv.get(k));
const kvSet = (k:string,v:unknown)=>tx<IDBValidKey>("readwrite",kv=>kv.put(v,k));
const readOutbox = async(shopId:string)=>(await tx<Op[]>("readonly",(_,o)=>o.getAll())).filter(o=>o.shopId===shopId);

export const loadCurrent = ()=>kvGet<Current>("current").catch(()=>undefined);
export const saveCurrent = (c:Current)=>kvSet("current",c).catch(()=>undefined);
// Les operations non envoyees sont volontairement conservees.
export const clearCurrent = (shopId:string)=>tx<undefined>("readwrite",kv=>{kv.delete("current");kv.delete(`base:${shopId}`);}).catch(()=>undefined);

// ── HEURE FIABLE ──────────────────────────────────────────────────
let clock = { offset:0, lastServer:0 };
export const nowMs = ()=>Math.max(Date.now()+clock.offset, clock.lastServer);

export function expiryOf(shop:Shop):Date|null {
  const d = shop.plan==="pro" ? shop.subscription_ends_at : shop.trial_ends_at;
  return d ? new Date(d) : null;
}

// ── APPLIQUER UNE OPERATION (meme calcul que sb_apply_op_v2 dans le SQL) ──
function applyOp(b:Base, op:Op):Base {
  const stock = (id:string,delta:number)=>b.products.map(p=>p.id===id?{...p,stock:Math.max(0,p.stock+delta)}:p);
  switch(op.kind){
    case "sale": {
      if(b.sales.some(s=>s.id===op.data.id)) return b;
      const sold=new Map<string,number>();
      for(const i of op.data.items) if(i.product_id) sold.set(i.product_id,(sold.get(i.product_id)||0)+i.qty);
      const {debt,...sale}=op.data;
      const debts=debt?[{...debt,total:sale.total,paid:Math.min(sale.total,debt.paid),created_at:op.at},...b.debts]:b.debts;
      return { ...b, debts, sales:[...b.sales,{...sale,created_at:op.at}], products:b.products.map(p=>sold.has(p.id)?{...p,stock:Math.max(0,p.stock-sold.get(p.id)!)}:p) };
    }
    case "product_add": return b.products.some(p=>p.id===op.data.id)?b:{ ...b, products:[...b.products,op.data] };
    case "product_edit": { const {delta,...f}=op.data; return { ...b, products:b.products.map(p=>p.id===f.id?{...p,...f,stock:Math.max(0,p.stock+delta)}:p) }; }
    case "stock_adjust": return { ...b, products:stock(op.data.id,op.data.delta) };
    case "product_delete": return { ...b, products:b.products.filter(p=>p.id!==op.data.id) };
    case "debt_add": return b.debts.some(d=>d.id===op.data.id)?b:{ ...b, debts:[{...op.data,paid:0,created_at:op.at},...b.debts] };
    case "debt_due": return { ...b, debts:b.debts.map(d=>d.id===op.data.id?{...d,due_date:op.data.due_date}:d) };
    case "debt_payment": return { ...b, debts:b.debts.map(d=>d.id===op.data.id?{...d,paid:Math.min(d.total,d.paid+op.data.amount)}:d) };
  }
}

// ── ERREURS ───────────────────────────────────────────────────────
type Problem = "network"|"auth"|"setup"|null;
interface ApiError { message:string; code?:string }
function classify(e:ApiError, status:number):Exclude<Problem,null>|"refused" {
  if(status===401||e.code==="PGRST301"||e.code==="PGRST303") return "auth";
  if(e.code==="PGRST202"||e.code==="42703"||e.code==="42883") return "setup";
  if(!status||status>=500||status===408||status===429) return "network";
  return "refused";
}
export function explain(msg?:string):string {
  if(!msg) return "En attente d'envoi";
  if(msg.includes("SUBSCRIPTION_EXPIRED")) return "Vente faite après la fin de l'abonnement";
  if(msg.includes("SHOP_FORBIDDEN")||msg.includes("row-level security")) return "Ce compte n'a pas accès à cette boutique";
  return "Refusé par le serveur : "+msg;
}
class Stop extends Error { constructor(public problem:Exclude<Problem,null>){super(problem);} }

const PAGE=1000; // Supabase renvoie 1000 lignes maximum par requete
type PageResult = PromiseLike<{data:unknown[]|null; error:ApiError|null; status:number}>;
async function fetchAll<R>(page:(from:number,to:number)=>PageResult):Promise<R[]> {
  const out:R[]=[];
  for(;;){
    const {data,error,status}=await page(out.length,out.length+PAGE-1);
    if(error){const c=classify(error,status);throw new Stop(c==="refused"?"setup":c);}
    out.push(...(data||[]) as R[]);
    if(!data||data.length<PAGE) return out;
  }
}
export function historyStart():Date {
  const d=new Date(nowMs()); d.setDate(1); d.setHours(0,0,0,0); d.setMonth(d.getMonth()-5); return d;
}

// ── MAGASIN DE DONNEES ────────────────────────────────────────────
export interface Store {
  products:Product[]; debts:Debt[]; sales:Sale[]; pending:Op[];
  ready:boolean; online:boolean; syncing:boolean; problem:Problem;
  run:<K extends OpKind>(kind:K,data:OpData[K])=>Promise<boolean>;
  sync:(full?:boolean)=>Promise<void>;
  discard:(op:Op)=>Promise<void>;
}

export function useStore(current:Current|null, onShop:(s:Shop)=>void):Store {
  const shopId=current?.shop.id, userId=current?.userId;
  const [base,setBase]=useState<Base>(EMPTY);
  const [pending,setPending]=useState<Op[]>([]);
  const [ready,setReady]=useState(false);
  const [online,setOnline]=useState(true);
  const [syncing,setSyncing]=useState(false);
  const [problem,setProblem]=useState<Problem>(null);
  const busy=useRef(false), again=useRef<null|boolean>(null), lastPull=useRef(0);
  const channel=useRef<BroadcastChannel|null>(null);
  const activeShop=useRef(shopId); activeShop.current=shopId;
  const onShopRef=useRef(onShop); onShopRef.current=onShop;

  const reload=useCallback(async()=>{
    if(!shopId) return;
    const [b,o]=await Promise.all([kvGet<Base>(`base:${shopId}`),readOutbox(shopId)]);
    if(activeShop.current!==shopId) return;
    setBase(b||EMPTY); setPending(o);
  },[shopId]);

  const push=useCallback(async()=>{
    for(const op of await readOutbox(shopId!)){
      const {error,status}=await supabase.rpc("sb_apply_op_v2",{p_op_id:op.id,p_shop_id:op.shopId,p_kind:op.kind,p_data:op.data,p_at:op.at});
      if(error){
        const c=classify(error,status);
        if(c!=="refused") throw new Stop(c);
        await tx<IDBValidKey>("readwrite",(_,o)=>o.put({...op,error:error.message}));
        continue; // refusee : on la garde et on passe a la suivante
      }
      // Dans la meme ecriture : on la retire de l'attente et on l'ajoute a la copie locale.
      await tx<undefined>("readwrite",(kv,o)=>{
        const g=kv.get(`base:${shopId}`);
        g.onsuccess=()=>{kv.put(applyOp((g.result as Base)||EMPTY,op),`base:${shopId}`);o.delete(op.seq!);};
      });
    }
  },[shopId]);

  const pull=useCallback(async()=>{
    const sent=Date.now();
    const t=await supabase.rpc("sb_now");
    if(t.error){const c=classify(t.error,t.status);throw new Stop(c==="refused"?"setup":c);}
    const server=new Date(t.data as string).getTime();
    clock={offset:server-(sent+Date.now())/2,lastServer:server};
    await kvSet("clock",clock);

    const old=(await kvGet<Base>(`base:${shopId}`))||EMPTY;
    const start=historyStart().toISOString();
    const [shopRes,products,debts,fresh]=await Promise.all([
      supabase.from("shops").select("*").eq("id",shopId!).maybeSingle(),
      fetchAll<Product>((a,b)=>supabase.from("products").select("*").eq("shop_id",shopId!).order("id").range(a,b)),
      fetchAll<Debt>((a,b)=>supabase.from("debts").select("*").eq("shop_id",shopId!).order("created_at",{ascending:false}).order("id").range(a,b)),
      fetchAll<Sale&{synced_at:string}>((a,b)=>{
        let q=supabase.from("sales").select("*").eq("shop_id",shopId!).gte("created_at",start);
        if(old.cursor) q=q.gte("synced_at",old.cursor); // seulement les nouvelles : economise les donnees mobiles
        return q.order("synced_at").order("id").range(a,b);
      }),
    ]);
    const sales=new Map(old.sales.filter(s=>new Date(s.created_at)>=new Date(start)).map(s=>[s.id,s]));
    for(const s of fresh) sales.set(s.id,s);
    const next:Base={products,debts,sales:[...sales.values()],cursor:new Date(server-10*60000).toISOString()};
    await kvSet(`base:${shopId}`,next);
    if(activeShop.current===shopId&&shopRes.data) onShopRef.current(shopRes.data as Shop);
    lastPull.current=Date.now();
  },[shopId]);

  const sync=useCallback(async(full=false)=>{
    if(!shopId||!userId) return;
    if(!navigator.onLine){setOnline(false);return;}
    if(busy.current){again.current=again.current||full;return;}
    busy.current=true; setSyncing(true);
    const work=async()=>{
      const {data:{session},error}=await supabase.auth.getSession();
      if(!session) throw new Stop(error&&!(error.status&&error.status<500)?"network":"auth");
      if(session.user.id!==userId) throw new Stop("auth");
      await push();
      if(full||Date.now()-lastPull.current>60000) await pull();
    };
    try{
      // Un seul onglet synchronise a la fois
      if(navigator.locks) await navigator.locks.request("sen-business-sync",work); else await work();
      setProblem(null); setOnline(true);
    }catch(e){
      const p=e instanceof Stop?e.problem:"network";
      setProblem(p); if(p==="network") setOnline(false);
    }finally{
      await reload().catch(()=>{});
      channel.current?.postMessage("changed");
      busy.current=false; setSyncing(false);
      if(again.current!==null){const f=again.current;again.current=null;void sync(f);}
    }
  },[shopId,userId,push,pull,reload]);

  useEffect(()=>{
    setReady(false); setBase(EMPTY); setPending([]); setProblem(null); lastPull.current=0;
    if(!shopId) return;
    let alive=true;
    setOnline(navigator.onLine);
    if("BroadcastChannel" in window){channel.current=new BroadcastChannel("sen-business");channel.current.onmessage=()=>{void reload();};}
    (async()=>{
      clock=(await kvGet<typeof clock>("clock").catch(()=>undefined))||clock;
      await reload().catch(()=>{});
      if(!alive) return;
      setReady(true);
      void navigator.storage?.persist?.().catch(()=>{});
      void sync(true);
    })();
    const up=()=>{setOnline(true);void sync(true);};
    const down=()=>setOnline(false);
    const visible=()=>{if(document.visibilityState==="visible") void sync();};
    window.addEventListener("online",up); window.addEventListener("offline",down); document.addEventListener("visibilitychange",visible);
    const timer=setInterval(visible,30000);
    return()=>{alive=false;clearInterval(timer);window.removeEventListener("online",up);window.removeEventListener("offline",down);document.removeEventListener("visibilitychange",visible);channel.current?.close();channel.current=null;};
  },[shopId,reload,sync]);

  const run=useCallback(async<K extends OpKind>(kind:K,data:OpData[K])=>{
    if(!shopId) return false;
    const op={id:uid(),shopId,kind,data,at:new Date(nowMs()).toISOString()} as unknown as Op;
    try{ await tx<IDBValidKey>("readwrite",(_,o)=>o.add(op)); }catch{ return false; }
    await reload().catch(()=>{});
    channel.current?.postMessage("changed");
    void sync();
    return true;
  },[shopId,reload,sync]);

  const discard=useCallback(async(op:Op)=>{
    await tx<undefined>("readwrite",(_,o)=>{o.delete(op.seq!);});
    await reload();
  },[reload]);

  const view=useMemo(()=>{
    const v=pending.reduce(applyOp,base);
    return { products:[...v.products].sort((a,b)=>a.name.localeCompare(b.name,"fr")), debts:v.debts, sales:[...v.sales].sort((a,b)=>b.created_at<a.created_at?-1:1) };
  },[base,pending]);

  // Premier chargement : on attend la reponse du serveur avant d'afficher "aucune vente".
  return { ...view, pending, ready:ready&&(base.cursor!==null||!syncing), online, syncing, problem, run, sync, discard };
}

// ── OUVERTURE SANS INTERNET ───────────────────────────────────────
export function installOffline() {
  if(process.env.NODE_ENV!=="production"||!("serviceWorker" in navigator)) return;
  const save=async()=>{
    try{
      await navigator.serviceWorker.register("/sw.js");
      const reg=await navigator.serviceWorker.ready;
      const files=performance.getEntriesByType("resource").map(r=>r.name).filter(u=>u.startsWith(location.origin+"/_next/static/")).concat("/instrument-sans.woff2");
      reg.active?.postMessage({type:"SAVE_APP",page:location.pathname,files});
    }catch{ /* pas de mode hors ligne sur ce navigateur */ }
  };
  if(document.readyState==="complete") void save(); else window.addEventListener("load",()=>void save(),{once:true});
}
