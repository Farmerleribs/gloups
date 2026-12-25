// node render.js <reel> <sortie.mp4> <audio> [--stills]   (dossier de travail : scenes.js, reels.js, police et badge à côté)
const {chromium}=require("playwright"),{spawn}=require("child_process"),fs=require("fs"),http=require("http"),path=require("path");
const [name,out,audio,st]=process.argv.slice(2),R=process.cwd();
(async()=>{const srv=http.createServer((q,r)=>{const f=path.join(R,path.basename(q.url));if(q.url==="/"){r.setHeader("content-type","text/html");return r.end(`<meta charset=utf-8><style>@font-face{font-family:"Google Sans Flex";src:url(google-sans-flex.woff2);font-weight:100 900}</style><canvas id=c width=1080 height=1920></canvas><script src=scenes.js></script><script src=reels.js></script>`)}
 if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader("content-type",{".js":"text/javascript",".svg":"image/svg+xml",".woff2":"font/woff2"}[path.extname(f)]||"");r.end(fs.readFileSync(f))}).listen(0);
 const b=await chromium.launch(),p=await b.newPage();p.on("pageerror",e=>console.log("ERREUR",e.message));await p.goto("http://localhost:"+srv.address().port);await p.evaluate(()=>Promise.all([document.fonts.load('700 40px "Google Sans Flex"'),badge.decode()]));
 const D=await p.evaluate(n=>REELS[n].fin,name),shot=t=>p.evaluate(([n,t])=>{draw(n,t);return cv.toDataURL("image/jpeg",.93).slice(23)},[name,t]);
 if(st){for(const t of st.split(","))fs.writeFileSync(`${name}-${t.padStart(5,"0")}.jpg`,Buffer.from(await shot(+t),"base64"))}
 else{const ff=spawn("ffmpeg",["-v","error","-y","-f","image2pipe","-c:v","mjpeg","-r","30","-i","-","-ss",process.env.SS||"0","-i",audio,"-map","0:v","-map","1:a","-t",String(D),"-af",`afade=t=out:st=${D-1}:d=1`,"-vf","scale=out_color_matrix=bt709:out_range=tv,format=yuv420p","-colorspace","bt709","-color_primaries","bt709","-color_trc","bt709","-c:v","libx264","-crf","19","-preset","medium","-c:a","aac","-b:a","160k","-movflags","+faststart",out],{stdio:["pipe","inherit","inherit"]});
  for(let i=0;i<Math.round(D*30);i++)if(!ff.stdin.write(Buffer.from(await shot(i/30),"base64")))await new Promise(r=>ff.stdin.once("drain",r));ff.stdin.end();await new Promise(r=>ff.on("close",r))}
 await b.close();srv.close()})();
