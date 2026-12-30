// Rapport du mois en PDF, fabrique sur le telephone : marche sans internet, rien a installer.
import { historyStart } from "./offline";
import type { Debt, Product, Sale, Shop } from "./offline";

// ── PETIT GENERATEUR DE PDF ───────────────────────────────────────
// Largeur des lettres Helvetica (code 32 a 126), pour aligner les montants a droite
const W=[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const WB=[278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const SPECIAL:Record<string,number>={"€":128,"…":133,"Œ":140,"‘":145,"’":146,"“":147,"”":148,"•":149,"–":150,"—":151,"œ":156};
const PH=842, LEFT=40, RIGHT=555, BOTTOM=790; // page A4

function encode(s:string):string {
  let out="";
  for(const c of s.replace(/[\u202f\u2009]/g,"\u00a0").replace(/ŋ/g,"n").replace(/Ŋ/g,"N")){
    const n=c.codePointAt(0)!;
    if(SPECIAL[c]) out+=String.fromCharCode(SPECIAL[c]);
    else if((n>=32&&n<127)||(n>=160&&n<256)) out+=c;
    else { const base=c.normalize("NFD")[0]; if(base.charCodeAt(0)<127&&base.charCodeAt(0)>=32) out+=base; } // emojis : ignores
  }
  return out.replace(/ {2,}/g," ").trimEnd();
}
function widthOf(s:string,size:number,bold:boolean):number {
  let w=0;
  for(const c of encode(s)){
    const n=c.charCodeAt(0);
    const b=n===160?32:n<127?n:n>=192?c.normalize("NFD").charCodeAt(0):0;
    w+=b>=32&&b<127?(bold?WB:W)[b-32]:n===183?278:n===156||n===140?944:n===146||n===145?(bold?278:222):n===215?584:556;
  }
  return w*size/1000;
}
type Style={size?:number;bold?:boolean;color?:string;align?:"right"|"center"};
const rgb=(hex:string)=>[1,3,5].map(i=>(parseInt(hex.slice(i,i+2),16)/255).toFixed(3)).join(" ");

class Pdf {
  pages:string[][]=[[]]; y=0;
  private put(s:string){this.pages[this.pages.length-1].push(s);}
  text(x:number,y:number,s:string,{size=10,bold=false,color="#11231D",align}:Style={}){
    if(align) x-=widthOf(s,size,bold)/(align==="center"?2:1);
    this.put(`BT /${bold?"F2":"F1"} ${size} Tf ${rgb(color)} rg ${x.toFixed(2)} ${(PH-y).toFixed(2)} Td (${encode(s).replace(/[\\()]/g,"\\$&")}) Tj ET`);
  }
  rect(x:number,y:number,w:number,h:number,color:string){this.put(`${rgb(color)} rg ${x} ${(PH-y-h).toFixed(2)} ${w.toFixed(2)} ${h} re f`);}
  line(y:number,color="#DDE5E1"){this.put(`${rgb(color)} RG 0.6 w ${LEFT} ${(PH-y).toFixed(2)} m ${RIGHT} ${(PH-y).toFixed(2)} l S`);}
  // Logo : auvent de boutique et barres qui montent (dessin de 276 x 256)
  logo(x:number,y:number,h:number){
    const k=h/256, X=(v:number)=>(x+(v-118)*k).toFixed(2), Y=(v:number)=>(PH-y-(v-132)*k).toFixed(2), white="1 1 1 rg", mint=`${rgb("#5FF0CC")} rg`;
    const poly=(c:string,pts:number[][])=>this.put(`${c} ${pts.map(([a,b],i)=>`${X(a)} ${Y(b)} ${i?"l":"m"}`).join(" ")} h f`);
    const scallop=(c:string,a:number)=>{const q=46*.5523;this.put(`${c} ${X(a)} ${Y(213)} m ${X(a)} ${Y(222)} l ${X(a)} ${Y(222+q)} ${X(a+46-q)} ${Y(268)} ${X(a+46)} ${Y(268)} c ${X(a+46+q)} ${Y(268)} ${X(a+92)} ${Y(222+q)} ${X(a+92)} ${Y(222)} c ${X(a+92)} ${Y(213)} l h f`);};
    poly(white,[[150,132],[362,132],[394,214],[118,214]]); poly(mint,[[227,132],[285,132],[302,214],[210,214]]);
    scallop(white,118); scallop(mint,210); scallop(white,302);
    ([[white,150,334],[white,230,308],[mint,310,282]] as [string,number,number][]).forEach(([c,a,t])=>poly(c,[[a,t],[a+52,t],[a+52,388],[a,388]]));
  }
  newPage(){this.pages.push([]);this.y=50;}
  room(h:number):boolean {if(this.y+h<=BOTTOM)return false;this.newPage();return true;}
  wrap(s:string,max:number,size:number,bold=false):string[] {
    const lines:string[]=[]; let cur="";
    for(let word of s.split(/ +/)){
      while(widthOf(word,size,bold)>max){ // mot trop long pour la colonne
        let i=word.length-1; while(i>1&&widthOf(word.slice(0,i),size,bold)>max) i--;
        if(cur){lines.push(cur);cur="";} lines.push(word.slice(0,i)); word=word.slice(i);
      }
      const next=cur?cur+" "+word:word;
      if(widthOf(next,size,bold)>max){lines.push(cur);cur=word;} else cur=next;
    }
    lines.push(cur); return lines;
  }
  blob(footer:string):Blob {
    this.pages.forEach((p,i)=>{const keep=this.pages;this.pages=[p];this.line(806);this.text(LEFT,820,footer,{size:8,color:"#55685F"});this.text(RIGHT,820,`Page ${i+1} sur ${keep.length}`,{size:8,color:"#55685F",align:"right"});this.pages=keep;});
    const n=this.pages.length, objs:string[]=[
      "<< /Type /Catalog /Pages 2 0 R /Lang (fr) >>",
      `<< /Type /Pages /Count ${n} /Kids [${this.pages.map((_,i)=>`${5+i*2} 0 R`).join(" ")}] >>`,
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>"];
    this.pages.forEach((p,i)=>{const body=p.join("\n");
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${PH}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6+i*2} 0 R >>`,`<< /Length ${body.length} >>\nstream\n${body}\nendstream`);});
    let out="%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n"; const at:number[]=[];
    objs.forEach((o,i)=>{at.push(out.length);out+=`${i+1} 0 obj\n${o}\nendobj\n`;});
    const xref=out.length;
    out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n${at.map(a=>String(a).padStart(10,"0")+" 00000 n \n").join("")}trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    const bytes=new Uint8Array(out.length); for(let i=0;i<out.length;i++) bytes[i]=out.charCodeAt(i);
    return new Blob([bytes],{type:"application/pdf"});
  }
}

// ── CALCULS DU MOIS ───────────────────────────────────────────────
const num=(n:number)=>new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/\s/g,"\u00a0");
const fmt=(n:number)=>num(n)+"\u00a0F";
const PAY:Record<string,string>={Wave:"Wave",Cash:"Espèces",Orange:"Orange Money",Credit:"À crédit"};
const dayText=(d:Date)=>d.toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"});
const shortDay=(s?:string|null)=>s?new Date(s.length===10?s+"T12:00:00":s).toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric"}):"-";
export const monthName=(d:Date)=>d.toLocaleDateString("fr-FR",{month:"long",year:"numeric"}).replace(/^./,c=>c.toUpperCase());

export interface MonthData { sales:Sale[]; debts:Debt[]; ca:number; profit:number; disc:number; credit:number; }
export function monthData(sales:Sale[],debts:Debt[],month:Date,until?:Date):MonthData {
  const a=new Date(month.getFullYear(),month.getMonth(),1), b=new Date(month.getFullYear(),month.getMonth()+1,1), end=until&&until<b?until:b;
  const inside=(s?:string)=>{if(!s)return false;const d=new Date(s);return d>=a&&d<end;};
  const l=sales.filter(s=>inside(s.created_at)).sort((x,y)=>new Date(x.created_at).getTime()-new Date(y.created_at).getTime());
  const sum=(f:(s:Sale)=>number)=>l.reduce((t,s)=>t+f(s),0);
  return {sales:l,debts:debts.filter(d=>inside(d.created_at)).reverse(),ca:sum(s=>s.total),profit:sum(s=>s.profit),disc:sum(s=>s.disc||0),credit:sum(s=>s.payment==="Credit"?s.total:0)};
}

// ── MISE EN PAGE ──────────────────────────────────────────────────
type Col={title:string;x:number;right?:boolean};
export function buildReport(shop:Shop,products:Product[],allDebts:Debt[],allSales:Sale[],data:MonthData,month:Date,now:Date):File {
  const p=new Pdf(), grey="#55685F", green="#0A6B52";
  const current=month.getFullYear()===now.getFullYear()&&month.getMonth()===now.getMonth();
  // Mois d'avant. Mois en cours : meme nombre de jours, sinon la comparaison serait fausse.
  const before=new Date(month.getFullYear(),month.getMonth()-1,1);
  const until=current?new Date(before.getFullYear(),before.getMonth(),now.getDate(),now.getHours(),now.getMinutes()):undefined;
  const prev=before>=historyStart()?monthData(allSales,[],before,until):null;
  const head=(cols:Col[])=>{p.rect(LEFT,p.y,RIGHT-LEFT,20,"#E6F2ED");cols.forEach(c=>p.text(c.x,p.y+13.5,c.title,{size:9,bold:true,color:green,align:c.right?"right":undefined}));p.y+=20;};
  const section=(title:string,sub="")=>{p.y+=26;p.room(80);p.text(LEFT,p.y+4,title,{size:14,bold:true});p.y+=sub?18:12;if(sub){p.text(LEFT,p.y+2,sub,{size:9,color:grey});p.y+=12;}};
  const row=(cols:Col[],cells:string[],bold=false)=>{if(p.room(20))head(cols);cells.forEach((c,i)=>p.text(cols[i].x,p.y+13.5,c,{size:9.5,bold,align:cols[i].right?"right":undefined}));p.y+=20;p.line(p.y);};

  // En-tete
  p.rect(0,0,595,104,"#0B3B30");
  p.text(LEFT,42,"Rapport du mois",{size:11,color:"#B5D0C6"});
  p.text(LEFT,68,monthName(month),{size:24,bold:true,color:"#FFFFFF"});
  p.text(RIGHT,42,"Sen Business",{size:11,bold:true,color:"#5FF0CC",align:"right"});
  p.logo(RIGHT-widthOf("Sen Business",11,true)-30,25,21);
  const name=p.wrap(shop.name||"Ma boutique",240,13,true)[0];
  p.text(RIGHT,66,name,{size:13,bold:true,color:"#FFFFFF",align:"right"});
  if(shop.owner_name) p.text(RIGHT,82,p.wrap(shop.owner_name,240,10)[0],{size:10,color:"#B5D0C6",align:"right"});
  p.text(LEFT,88,current?`Mois en cours, chiffres au ${dayText(now)}`:`Établi le ${dayText(now)}`,{size:9.5,color:"#B5D0C6"});

  // Resume
  p.y=128;
  const box=(RIGHT-LEFT)/4;
  [["Vendu",fmt(data.ca)],["Bénéfice",fmt(data.profit)],["Nombre de ventes",num(data.sales.length)],["Vente moyenne",data.sales.length?fmt(data.ca/data.sales.length):"-"]].forEach(([l,v],i)=>{
    p.text(LEFT+i*box,p.y,l,{size:9.5,color:grey}); p.text(LEFT+i*box,p.y+20,v,{size:i===0?17:15,bold:true,color:i===1?green:undefined});
  });
  if(prev&&prev.sales.length>0){
    const beforeName=before.toLocaleDateString("fr-FR",{month:"long"});
    const diff=(a:number,b:number):[string,string]=>{if(b<=0)return ["",grey];const d=Math.round((a-b)/b*100);return [d===0?"stable":`${d>0?"+":"-"}${num(Math.abs(d))} %`,d>0?green:d<0?"#A4480A":grey];};
    const avg=(d:MonthData)=>d.sales.length?d.ca/d.sales.length:0;
    ([[data.ca,prev.ca],[data.profit,prev.profit],[data.sales.length,prev.sales.length],[avg(data),avg(prev)]] as [number,number][]).forEach(([a,b],i)=>{const [t,c]=diff(a,b);p.text(LEFT+i*box,p.y+35,t,{size:10,bold:true,color:c});});
    p.y+=52;
    p.text(LEFT,p.y,until&&until.getMonth()===before.getMonth()?`Les pourcentages comparent avec la même période de ${beforeName} (${fmt(prev.ca)} vendus).`:`Les pourcentages comparent avec ${beforeName} (${fmt(prev.ca)} vendus).`,{size:8.5,color:grey});
    p.y+=13;
  } else p.y+=36;
  p.text(LEFT,p.y,"Bénéfice = prix de vente moins prix d'achat et remises. Le loyer, le transport et les autres dépenses ne sont pas déduits.",{size:8.5,color:grey});
  p.y+=4;

  // Graphique : ventes de chaque jour
  if(data.sales.length>0){
    const n=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(), perDay=Array<number>(n).fill(0);
    for(const s of data.sales) perDay[new Date(s.created_at).getDate()-1]+=s.total;
    const best=perDay.indexOf(Math.max(...perDay)), max=Math.max(...perDay,1), H=64, step=(RIGHT-LEFT)/n;
    section("Ventes de chaque jour",`Meilleur jour : ${new Date(month.getFullYear(),month.getMonth(),best+1).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}, avec ${fmt(perDay[best])}.`);
    p.y+=6;
    perDay.forEach((v,i)=>{
      const h=v>0?Math.max(2,v/max*H):0;
      if(h) p.rect(LEFT+i*step+1.5,p.y+H-h,step-3,+h.toFixed(2),i===best?green:"#9CC7B8");
      if(i===0||(i+1)%5===0) p.text(LEFT+(i+.5)*step,p.y+H+12,String(i+1),{size:8,color:grey,align:"center"});
    });
    p.line(p.y+H); p.y+=H+14;
  }

  // Paiements
  const pay=new Map<string,{n:number;ca:number}>();
  for(const s of data.sales){const k=PAY[s.payment]||s.payment||"Autre";const v=pay.get(k)||{n:0,ca:0};v.n++;v.ca+=s.total;pay.set(k,v);}
  section("Comment vos clients ont payé");
  const c1:Col[]=[{title:"Paiement",x:LEFT+8},{title:"Ventes",x:360,right:true},{title:"Montant",x:RIGHT-8,right:true}];
  head(c1); [...pay].sort((a,b)=>b[1].ca-a[1].ca).forEach(([k,v])=>row(c1,[k,num(v.n),fmt(v.ca)]));
  row(c1,["Total",num(data.sales.length),fmt(data.ca)],true);
  if(data.disc>0){p.y+=14;p.text(LEFT,p.y,`Remises accordées dans le mois : ${fmt(data.disc)}`,{size:9.5,color:grey});}

  // Produits
  const byId=new Map(products.map(x=>[x.id,x])), byName=new Map(products.map(x=>[x.name,x]));
  const prod=new Map<string,{name:string;qty:number;ca:number;profit:number;known:boolean}>();
  const other={n:0,ca:0,profit:0}; // anciennes ventes, enregistrees sans le detail des produits
  for(const s of data.sales){
    if(!Array.isArray(s.items)||s.items.length===0){other.n++;other.ca+=s.total;other.profit+=s.profit;continue;}
    const gross=s.items.reduce((a,i)=>a+i.price*i.qty,0), keep=gross>0?1-(s.disc||0)/gross:1;
    for(const i of s.items){
      const x=(i.product_id&&byId.get(i.product_id))||byName.get(i.name), k=x?.id||i.product_id||i.name;
      const v=prod.get(k)||{name:x?.name||i.name,qty:0,ca:0,profit:0,known:true}, r=i.price*i.qty*keep, buy=i.buy??x?.buy_price;
      v.qty+=i.qty;v.ca+=r;if(buy==null)v.known=false;else v.profit+=r-buy*i.qty;prod.set(k,v); // produit supprime : prix d'achat inconnu
    }
  }
  section("Produits vendus","Du plus rentable au moins rentable, remises déduites.");
  const c2:Col[]=[{title:"Produit",x:LEFT+8},{title:"Quantité",x:345,right:true},{title:"Vendu",x:450,right:true},{title:"Bénéfice",x:RIGHT-8,right:true}];
  head(c2);
  [...prod.values()].sort((a,b)=>b.profit-a.profit).forEach(v=>row(c2,[p.wrap(v.name,230,9.5)[0],num(v.qty),fmt(v.ca),v.known?fmt(v.profit):"inconnu"]));
  if(other.n>0) row(c2,["Ventes sans détail des produits","-",fmt(other.ca),fmt(other.profit)]);

  // Dettes
  const owed=allDebts.reduce((a,d)=>a+Math.max(0,d.total-d.paid),0);
  section("Dettes notées ce mois",`Au ${dayText(now)}, tous vos clients vous doivent ${fmt(owed)} au total, anciens mois compris.`);
  if(data.debts.length===0){p.y+=10;p.text(LEFT,p.y,"Aucune nouvelle dette ce mois.",{size:10});}
  else{
    const c3:Col[]=[{title:"Client",x:LEFT+8},{title:"Date",x:205},{title:"À payer le",x:275},{title:"Dette",x:400,right:true},{title:"Déjà payé",x:475,right:true},{title:"Reste",x:RIGHT-8,right:true}];
    head(c3);
    data.debts.forEach(d=>row(c3,[p.wrap(d.client_name,150,9.5)[0],shortDay(d.created_at),shortDay(d.due_date?.slice(0,10)),fmt(d.total),fmt(d.paid),fmt(Math.max(0,d.total-d.paid))]));
    const t=(f:(d:Debt)=>number)=>fmt(data.debts.reduce((a,d)=>a+f(d),0));
    row(c3,["Total","","",t(d=>d.total),t(d=>d.paid),t(d=>Math.max(0,d.total-d.paid))],true);
  }

  // Toutes les ventes, jour par jour
  section("Toutes les ventes, jour par jour");
  const days=new Map<string,Sale[]>();
  for(const s of data.sales){const k=new Date(s.created_at).toDateString();days.set(k,[...(days.get(k)||[]),s]);}
  for(const [k,list] of days){
    const title=new Date(k).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}).replace(/^./,c=>c.toUpperCase());
    const band=(suite="")=>{p.rect(LEFT,p.y,RIGHT-LEFT,20,"#E6F2ED");p.text(LEFT+8,p.y+13.5,title+suite,{size:9.5,bold:true,color:green});p.text(RIGHT-8,p.y+13.5,fmt(list.reduce((a,s)=>a+s.total,0)),{size:9.5,bold:true,color:green,align:"right"});p.y+=20;};
    p.y+=8; p.room(56); band();
    for(const s of list){
      const items=Array.isArray(s.items)&&s.items.length>0?s.items.map(i=>`${i.name.replace(/(\d) (?=\S{1,2}\b)/g,"$1\u00a0")}\u00a0×\u00a0${i.qty}`).join(", "):s.label||"Vente";
      const lines=p.wrap(items,255,9.5), extra=[s.client_name,s.disc>0?`remise ${fmt(s.disc)}`:""].filter(Boolean).join(", ");
      if(extra) lines.push(...p.wrap(extra,255,9.5));
      const itemLines=lines.length-(extra?p.wrap(extra,255,9.5).length:0), h=8+lines.length*12;
      if(p.room(h)) band(" (suite)");
      p.text(LEFT+8,p.y+13,new Date(s.created_at).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}),{size:9.5,color:grey});
      lines.forEach((l,i)=>p.text(90,p.y+13+i*12,l,{size:9.5,color:i>=itemLines?grey:undefined}));
      p.text(365,p.y+13,PAY[s.payment]||s.payment||"-",{size:9.5,color:grey});
      p.text(RIGHT-8,p.y+13,fmt(s.total),{size:9.5,align:"right"});
      p.y+=h; p.line(p.y);
    }
  }
  const slug=encode(shop.name||"boutique").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9]+/g,"-").replace(/^-|-$/g,"").toLowerCase()||"boutique";
  const file=`rapport-${slug}-${month.getFullYear()}-${String(month.getMonth()+1).padStart(2,"0")}.pdf`;
  return new File([p.blob(`Sen Business, ${shop.name||"Ma boutique"}, ${monthName(month)}`)],file,{type:"application/pdf"});
}
