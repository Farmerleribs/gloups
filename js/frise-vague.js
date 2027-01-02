/* Essai TestFlight (maquette 102, sur vert nuit : 113) : la journée de l'accueil en vague. Un sommeil = une vague, les repas dedans,
   les couches en gouttes dessous, puis en pâle ce qui se passe d'habitude. Dessin seul : aucune donnée n'est lue ici. */
(function(){
"use strict";
function dessin(D,W,PIC,sc){
 const H=99.5,B=60,now=D.now,MG=12,X=m=>MG+m/1440*(W-2*MG),xn=X(now),porte=true,nu=false,CAL=6;
 const el=document.createElement('div');el.className='vague-in';
 const cv=document.createElement('canvas');cv.width=W*sc;cv.height=Math.round(H*sc);cv.style.cssText=`position:absolute;left:0;top:0;width:${W}px;height:${cv.height/sc}px`;
 const sv=document.createElement('div');sv.style.cssText='position:absolute;inset:0';el.append(cv,sv);const cx=cv.getContext('2d'),im=cx.createImageData(cv.width,cv.height);
 const cl=x=>Math.max(0,Math.min(1,x)),eio=k=>{k=cl(k);return k*k*(3-2*k)},spring=u=>u<=0?0:1-Math.exp(-5.2*u)*(Math.cos(8*u)+.65*Math.sin(8*u)),f=n=>n.toFixed(2);
 const R=D.r.length>9?9:10.3,Rc=D.c.length>9?6.8:7.6,RG=nu?1.2:2.4;
 const pose=(l,w,max)=>{l=l.map(q=>({x:Math.max(R+2,X(q[0])),q,m:q[0]}));for(let n=0;n<60;n++){for(let i=1;i<l.length;i++){const k=w-(l[i].x-l[i-1].x);if(k>0){l[i].x+=k/2;l[i-1].x-=k/2}}for(const p of l)p.x=Math.max(w/2+1,Math.min(max,p.x))}return l};
 const rep=pose(D.r,2*R+1.2,xn-R-RG-1),cou=pose(D.c,2*Rc+1.2,xn-Rc-RG),hab=pose(D.rh.filter(q=>q[0]>now+40&&q[0]<1395),2*R+2,W-R-3).map(p=>(p.x=Math.max(p.x,xn+R+4),p));
 // moment d'apparition : la vague avance de gauche à droite, chaque pictogramme suit le front
 const T0=.15,TW=1.5,at=x=>T0+x/xn*TW;rep.forEach(p=>p.t=p.q.neuf!=null?p.q.neuf:at(p.x)+.28);cou.forEach(p=>p.t=p.q.neuf!=null?p.q.neuf:at(p.x)+.42);hab.forEach((p,i)=>p.t=T0+TW+.55+i*.07);
 const amp=z=>{const e=(z[3]||z[1])-(z[2]==null?z[0]:z[2]);return 19+Math.pow(Math.min(240,e)/240,.8)*31};
 const som=D.s.map(z=>[z,z[2]!=null?-65:z[0]]).map(([z,a])=>({z,c:(a+z[1])/2,E:(z[1]-a)/2+19,a:amp(z),p:1.05-Math.min(.35,(z[1]-z[0])/700),t:at(X(Math.max(0,z[0])))}));
 const on=D.s.find(z=>z[1]>=now),xo=on?X(on[0])-2:1e9;
 const C={w:[178,169,231],on:[244,239,228],hab:[50,96,79]},d=m=>{m=Math.round(m);return m<60?m+' min':Math.floor(m/60)+'h'+(m%60?String(m%60).padStart(2,'0'):'')};
 const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4};
 const N=Math.round(W*sc),hp=new Float32Array(N),hf=new Float32Array(N),hpB=new Float32Array(N);
 const mix=(a,b,k)=>a+(b-a)*k;
 // Saisie sous le doigt : le pictogramme touché, sinon le sommeil de la vague, sinon le pictogramme le plus proche
 const sous=(x,y)=>{let p=null,dp=1e9;for(const q of[...rep,...cou]){const k=Math.hypot(x-q.x,y-q.y);if(k<dp){dp=k;p=q}}
  let z=null,dz=1e9;if(y<B+5)for(const s of D.s){const a=X(s[0]),b=X(s[1]),k=x<a?a-x:x>b?x-b:0;if(k<dz){dz=k;z=s}}
  return p&&dp<=R+4?p.q.e:z&&dz<=4?z.e:p&&dp<=26?p.q.e:z&&dz<=14?z.e:null};
 return{el,sous,fin:T0+TW+2.2,draw(t){
  const sea=t*.9,houle=m=>(Math.sin(m/38-sea*1.5)*1.1+Math.sin(m/17+sea)*.5),front=mix(0,1,eio((t-T0)/TW));
  const S=som.map(s=>spring((t-s.t)*.8)*s.a);
  const Hs=m=>{let a=0;for(let i=0;i<som.length;i++){const s=som[i],q=Math.abs((m-s.c)/s.E);if(q<1)a+=Math.pow(S[i]*Math.pow(Math.cos(q*Math.PI/2),s.p),3)}return Math.cbrt(a)};
  // petites ondes à l'arrivée d'un pictogramme
  const ond=[...rep,...cou].filter(p=>t>p.t+(p.q.neuf!=null&&!cou.includes(p)?.43:0)&&t<p.t+2.2).map(p=>({x:p.x,u:t-p.t-(p.q.neuf!=null&&!cou.includes(p)?.43:0),a:p.q.neuf!=null?7:3}));
  const onde=x=>{let a=0;for(const o of ond){const dx=Math.abs(x-o.x);a+=o.a*Math.exp(-o.u*3)*Math.exp(-dx*dx/900)*Math.cos(o.u*11-dx/5)}return a};
  const lev=CAL*eio((t-T0)/.5),hv=eio((t-T0-TW-.1)/.8),s0=Hs(now);
  for(let i=0;i<N;i++){const x=i/sc,m=(x-MG)/(W-2*MG)*1440;hp[i]=lev+Hs(m)+(houle(m)+onde(x))*cl(lev/CAL);if(front<1)hp[i]*=eio((xn*front*1.08-x)/26);const u=m-now;hf[i]=u<0?0:CAL*hv+houle(m)*hv+Math.max((D.hab?D.hab(m):0)*(porte?40:32)*hv*(1-Math.exp(-u*u/1100)),s0*Math.exp(-u*u/700)*hv)}
  for(const h of[hp,hf]){const w=Math.round(1.6*sc);for(let n=0;n<2;n++){let a=0;const src=h.slice();const g=i=>src[Math.max(0,Math.min(N-1,i))],deb=h===hf?Math.ceil(xn*sc):0;for(let k=-w;k<=w;k++)a+=g(Math.max(deb,deb+k));for(let i=deb;i<N;i++){h[i]=a/(2*w+1);a+=g(i+w+1)-g(Math.max(deb,i-w))}}}
  const lis=(x,w)=>{let a=0,n=0;for(let k=-w;k<=w;k++){const i=Math.round((x+k)*sc);if(i>=0&&i<N){a+=(x<=xn?hp:hf)[i];n++}}return a/n};
  // centres et rayons : un repas monte de l'eau, une couche perle dessous
  const po=(p,bas,fut)=>{const u=t-p.t,k=u<=0?0:spring(u*.85),r=(bas?Rc:R);p.k=k;p.r=r*Math.min(1.12,Math.max(0,cl(u/.35)*(.7+.3*k)));const s=lis(p.x,5);
   if(bas)p.y=B+(porte?mix(-9,7.8,k):mix(12,2.5,k))+Math.sin(sea*1.6+p.x)*.5;
   else{const haut=porte?4.5:1.5,y1=B-s-haut;p.y=mix(B+2,B-R-RG+.6,k)+Math.sin(sea*1.3+p.x*.05)*.7}p.a=bas?Math.sin(sea*1.5+p.x)*4:Math.max(-9,Math.min(9,(lis(p.x-4,2)-lis(p.x+4,2))*-1.6))+Math.sin(sea*1.8+p.x)*3;
   if(p.q.neuf!=null&&!bas&&u>=0){const v=cl(u/.45);p.y=mix(-14,p.y,v*v);p.r=r}};
  rep.forEach(p=>po(p,0));cou.forEach(p=>po(p,1));hab.forEach(p=>po(p,0));
  const px=im.data;px.fill(0);const Hh=cv.height,KG=7;
  const champ=(x,y,i,h,L)=>{const a=h[Math.max(0,i-1)],b=h[Math.min(N-1,i+1)],s=(b-a)*sc/2;let v=Math.max((B-h[i]-y)/Math.sqrt(1+s*s),y-B);
   for(const p of L){const dx=x-p.x;if(dx>28||dx<-28||p.r<.4)continue;const c=Math.sqrt(dx*dx+(y-p.y)*(y-p.y))-p.r-RG;v=porte?smin(v,c,KG*cl(p.r/6)):-smin(-v,c,KG*cl(p.r/6))}return v};
  const passe=[...rep,...cou];
  for(let i=0;i<N;i++){const x=(i+.5)/sc,fr=x<=xn;if(fr&&front<1&&x>xn*front*1.08)continue;const LP=passe.filter(p=>Math.abs(p.x-x)<29),LF=hab.filter(p=>Math.abs(p.x-x)<29),h=fr?hp:hf,L=fr?LP:LF,ko=fr?cl((x-xo)*sc*.5+.5):0,c=fr?[0,1,2].map(j=>mix(C.w[j],C.on[j],ko)):C.hab;
   if(!fr&&hv<=0)continue;
   for(let j=0;j<Hh;j++){const y=(j+.5)/sc,v=champ(x,y,i,h,L),a=cl(.5-v*sc);if(a>0){const o=(j*N+i)*4;px[o]=c[0];px[o+1]=c[1];px[o+2]=c[2];px[o+3]=a*255}}}
  cx.putImageData(im,0,0);
  let o='';const tx=(s,x,y,z,w,c,an='middle',op=1)=>`<text x="${f(x)}" y="${f(y)}" text-anchor="${an}" font-size="${z}" font-weight="${w}" fill="${c}" opacity="${f(op)}">${s}</text>`;
  const pas=(p,bas,op)=>{if(p.r<.5)return;const k=bas?(p.q[1]):(p.q[1]?'drop':'bib'),b=k==='bib',z=(nu?(bas?1.9:1.95):(bas?1.5:1.62))*p.r;
   o+=(nu?'':`<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(p.r)}" fill="${op<1?'#456F5E':bas?'#D6ECE4':'#F5E4C8'}"/>`)+`<g transform="translate(${f(p.x)} ${f(p.y)}) rotate(${f(p.a-(b?4:0))}) scale(${(z/(b||k==='drop'?40:36)).toFixed(4)}) translate(-24 -24)" opacity="${op}">${PIC[k]}</g>`};
  hab.forEach(p=>pas(p,0,.62));o+=`<rect x="${f(xn-1)}" y="${f(mix(B-2,6,eio((t-T0-TW+.3)/.5)))}" width="2" height="${f((B-6)*eio((t-T0-TW+.3)/.5))}" rx="1" fill="#FFFDF8"/>`;cou.forEach(p=>pas(p,1,1));rep.forEach(p=>pas(p,0,1));
  D.s.forEach((z,i)=>{const s=(z[3]||Math.min(now,z[1]))-(z[2]==null?z[0]:z[2]),l=d(s);let a=Math.max(5,X(Math.max(0,z[0]))+2),b=X(Math.min(now,z[1]))-2;[...rep,...cou.filter(()=>!porte)].forEach(p=>{const q=p.r0||(p.r0=(cou.includes(p)?Rc:R)+RG);if(cou.includes(p))return;if(p.x<(a+b)/2)a=Math.max(a,p.x+q);else b=Math.min(b,p.x-q)});if(b-a>l.length*6.3)o+=tx(l,(a+b)/2,B-10-(porte?0:3),11.5,750,'#1F1A45','middle',eio((t-som[i].t-.5)/.4))});
  const saut=W<300?3:2;for(let k=0;k<=24;k+=saut){const q=k%6===0;o+=tx(k+'h',X(k*60),H-3.5,10.5,q?700:450,q?'#FFFDF8':'#C3D1C9')}
  if(now<1130&&D.hab)o+=tx("d'habitude",W-16,11,11,600,'#C3D1C9','end',hv);
  sv.innerHTML=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible">${o}</svg>`;
 }}}
 // Anime l'arrivée, laisse la vague bouger 20 s, puis s'arrête. Sans animation : un seul dessin.
 window.GLOUPS_VAGUE=function(hote,D,PIC,o){
  const W=Math.round(hote.clientWidth)||354,calme=o.calme||matchMedia('(prefers-reduced-motion: reduce)').matches,v=dessin(D,W,PIC,Math.min(3,window.devicePixelRatio||2));
  hote.append(v.el);
  if(o.toucher)hote.addEventListener('click',ev=>{const r=hote.getBoundingClientRect(),k=W/r.width,x=(ev.clientX-r.left)*k,y=(ev.clientY-r.top)*k,e=v.sous(x,y);if(!e)return;
   const a=document.createElement('i');a.className='touche';a.style.left=x+'px';a.style.top=y+'px';hote.append(a);setTimeout(()=>a.remove(),450);o.toucher(e)});
if(calme){v.draw(12);return}
  const t0=performance.now()-o.t*1000;let der=0;v.draw(o.t);
  const tour=n=>{if(!hote.isConnected)return;const t=(n-t0)/1000;if(t>o.t+20)return;requestAnimationFrame(tour);if(document.hidden||n-der<(t<o.t+4?0:31))return;der=n;v.draw(t)};requestAnimationFrame(tour)};
})();
