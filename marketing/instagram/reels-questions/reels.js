// Reels « une question, un chiffre » : chaque image est une fonction du temps, sur un canvas 1080 × 1920.
// Se charge après scenes.js (animations d'ouverture : bébé, étoiles, mot « Gloups »).
const W=1080,H=1920,cv=document.getElementById("c"),X=cv.getContext("2d");
const F=(s,w=800)=>`${w} ${s}px "Inter Display"`;
const G=kit(X,W,H,{});
function rr(x,y,w,h,r,col){X.fillStyle=col;X.beginPath();X.roundRect(x,y,w,h,r);X.fill()}
// texte centré ; *mot* = surligné miel
function line(s,y,size,o={}){const{col=C.nuit,a=1,dy=0,hl=C.miel,pop=1}=o;if(a<=0)return;X.save();X.globalAlpha=a;X.font=F(size);X.textBaseline="alphabetic";
 const P=s.split("*").map((t,i)=>({t,h:i%2})).filter(p=>p.t),pad=size*.2,ws=P.map(p=>X.measureText(p.t).width+(p.h?pad*2:0)),tw=ws.reduce((a,b)=>a+b,0);let x=(W-tw)/2;
 P.forEach((p,i)=>{if(p.h){X.save();X.translate(x,y+dy);rr(0,-size*.88,ws[i]*pop,size*1.18,size*.16,hl);X.restore()}X.fillStyle=p.h?C.nuit:col;X.fillText(p.t,x+(p.h?pad:0),y+dy);x+=ws[i]});X.restore()}
const ap=(t,at,d=.35)=>out(seg(t,at,at+d));
const up=(s,y,size,t,at,o={})=>{const k=ap(t,at);line(s,y,size,{...o,a:k,dy:(1-k)*36})};
function tag(col=C.nuit,txt=C.creme){X.font=F(34,700);X.textBaseline="alphabetic";const w=X.measureText("gloups").width;rr(70,150,w+52,62,31,col);X.fillStyle=txt;X.fillText("gloups",96,192)}
function pic(n,x,y,s,col,rot=0){X.save();X.translate(x,y);X.rotate(rot);X.scale(s/24,s/24);X.translate(-12,-12);X.fillStyle=col;X.fill(PIC[n]);X.restore()}
const babe=(y,s,t,o={})=>G.baby({x:W/2,y,s,col:C.nuit,ink:C.creme,sx:1+Math.sin(t*2.6)*.012,sy:1-Math.sin(t*2.6)*.012,hair:Math.sin(t*2.6)*.08,...o});
const badge=new Image();badge.src="app-store-fr.svg";
function fin(t){G.cam(1,()=>SCENES.find(s=>s.id==="tetee").draw(G,t,t,-1));const k=ap(t,1.75);if(k>0){X.globalAlpha=k;const w=430,h=w*badge.height/badge.width;X.drawImage(badge,(W-w)/2,1560+(1-k)*30,w,h);X.globalAlpha=1}}

const REELS={
couches:{fin:14.9,s:[
 [0,2.3,t=>{line("Il mouille assez",480,112);line("de *couches ?*",640,112,{pop:1});babe(1010,1.7,t);up("Le bon compte, jour par jour.",1350,58,t,.35)}],
 [2.3,7.2,t=>{line("Une de plus",400,108);line("*chaque jour.*",545,108);
  for(let d=0;d<5;d++){const x=172+d*184,at=.35+d*.62;const on=ap(t,at,.2);X.globalAlpha=.3+.7*on;X.font=F(44,700);X.fillStyle=C.nuit;const l="Jour "+(d+1);X.fillText(l,x-X.measureText(l).width/2,1420);X.globalAlpha=1;
   for(let i=0;i<=d;i++){const q=t-at-i*.07;if(q<=0)continue;const k=spr(q,7,7),y=1310-i*138;X.globalAlpha=cl(q*6);const yy=y-(1-k)*220;rr(x-74,yy-60,148,124,34,"#D6ECE4");pic("couche",x,yy+2,124,C.couche);X.globalAlpha=1}}
  }],
 [7.2,9.9,t=>{line("Après cinq jours ?",480,104);const k=spr(t-.15,7,7);X.save();X.translate(W/2,890);X.scale(Math.max(.001,k),Math.max(.001,k));rr(-210,-210,420,420,110,C.couche);X.font=F(340);X.fillStyle=C.creme;const w=X.measureText("6").width;X.fillText("6",-w/2,122);X.restore();up("*Au moins,* par 24 h.",1290,80,t,.55)}],
 [9.9,12.3,t=>{line("Nettement moins ?",560,104);babe(870,1.35,t,{eye:1});up("Appelez la",1230,96,t,.35);up("*sage-femme.*",1370,96,t,.5)}],
 [12.3,14.9,fin]]},
dodo:{fin:15.3,s:[
 [0,2.3,t=>{line("Un nouveau-né",480,112);line("dort *combien ?*",640,112);babe(1010,1.7,t);up("Plus que vous. Beaucoup plus.",1350,58,t,.35)}],
 [2.3,6.3,t=>{line("*16 à 17 h* par jour.",420,96);const cx=W/2,cy=890,R=300;X.lineWidth=96;X.strokeStyle="#E6E2F5";X.beginPath();X.arc(cx,cy,R,0,7);X.stroke();
  const go=io(seg(t,.2,2.6))*24;X.strokeStyle=C.dodo;X.lineCap="butt";for(let i=0;i<5;i++){const a=i*4.8,b=a+3.3,e=Math.min(b,go);if(e>a){X.beginPath();X.arc(cx,cy,R,a/24*6.2832-1.5708,e/24*6.2832-1.5708);X.stroke()}}
  pic("dodo",cx,cy,190,C.dodo,Math.sin(t*1.6)*.06);up("Par tranches de *3 à 4 h.*",1400,72,t,1.3)}],
 [6.3,9.4,t=>{line("Il s'agite ?",480,116);babe(800,1.35,t,{rot:Math.sin(t*3)*.07});up("Un cycle dure *50 à 60 min.*",1160,68,t,.35);up("Il change peut-être de cycle.",1290,60,t,.8)}],
 [9.4,12.7,t=>{line("Et les siestes ?",480,108);[["6 mois",3,.25],["1 an",2,.8],["2 à 3 ans",1,1.35]].forEach(([l,n,at],i)=>{const k=ap(t,at),y=690+i*250;X.globalAlpha=k;rr(110,y-(1-k)*-30,860,205,48,C.lait);X.font=F(66);X.fillStyle=C.nuit;X.fillText(l,165,y+126+(1-k)*30);for(let j=0;j<n;j++)pic("dodo",880-j*130,y+102+(1-k)*30,100,C.dodo);X.globalAlpha=1})}],
 [12.7,15.3,fin]]}};
function draw(name,T){X.setTransform(1,0,0,1,0,0);X.globalAlpha=1;const S=REELS[name].s,i=S.findIndex(([a,b])=>T<b),[a,b,f]=S[i<0?S.length-1:i];if(f!==fin){X.fillStyle=C.creme;X.fillRect(0,0,W,H);tag()}f(T-a)}
