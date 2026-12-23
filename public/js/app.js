/* LikhDenge frontend. Plain browser JS, no build step. */
(function(){
"use strict";
var FONTS=[["Caveat","Caveat"],["Kalam","Kalam"],["Patrick Hand","Patrick Hand"],["Indie Flower","Indie Flower"],["Shadows Into Light","Shadows Into Light"],["Reenie Beanie","Reenie Beanie"],["Homemade Apple","Homemade Apple"],["Nanum Pen Script","Nanum Pen"],["Gaegu","Gaegu"],["Covered By Your Grace","Covered By Your Grace"],["Rock Salt","Rock Salt"],["Gloria Hallelujah","Gloria Hallelujah"],["Architects Daughter","Architects Daughter"],["Handlee","Handlee"],["La Belle Aurore","La Belle Aurore"],["Over the Rainbow","Over the Rainbow"],["Just Another Hand","Just Another Hand"],["Zeyada","Zeyada"],["Sue Ellen Francisco","Sue Ellen Francisco"],["Waiting for the Sunrise","Waiting for the Sunrise"]];
var INKS=["#1a2f9e","#111111","#c62828","#1b6b2f","#6a1b9a","#0b6b7a"];
var $=function(id){return document.getElementById(id)};
var ink=INKS[0], text="", timer=null, editMode=false, SERVER=false;
fetch("/api/health").then(function(r){return r.ok?r.json():null}).then(function(d){SERVER=!!(d&&d.ok)}).catch(function(){});

try{pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"}catch(e){}

var fs=$("font");
var SCALE={"LikhDenge Hand":1.12,"Nothing You Could Do":1.1,"Cedarville Cursive":1.05,"Playwrite US Trad":0.8,"Playwrite GB S":0.8,"Playwrite IN":0.8,"Kristi":1.2,"Give You Glory":1.1,"Dawning of a New Day":1.1,"Oooh Baby":1.2,"Square Peg":1.2,"Grape Nuts":1.1,"Marck Script":0.95,"Mynerve":1.05};
var GROUPS=[
 ["Your handwriting",["LikhDenge Hand"]],
 ["Cursive (joined-up)",["Cedarville Cursive","Nothing You Could Do","Playwrite US Trad","Playwrite GB S","Playwrite IN","Marck Script","Kristi","Loved by the King","Give You Glory","Dawning of a New Day","Oooh Baby","Square Peg"]],
 ["Everyday print",["Schoolbell","Dekko","Mansalva","Gochi Hand","Annie Use Your Telescope","Sedgwick Ave","Delicious Handrawn","Mynerve","Swanky and Moo Moo","Grape Nuts"]],
 ["More styles",FONTS.map(function(f){return f[0]})]
];
GROUPS.forEach(function(g){var og=document.createElement("optgroup");og.label=g[0];g[1].forEach(function(n){var o=document.createElement("option");o.value=n;o.textContent=n;og.appendChild(o)});fs.appendChild(og)});
fs.value="LikhDenge Hand";

// ================= LikhDenge app logic =================
var pages=[],curPage=0,lastO=null,dirty=false,rt=null,rid=0,MARK="\uE000";
var SIZES={a4:[794,1123],a5:[559,794],b5:[665,945],letter:[816,1056],legal:[816,1344]};
var FILT={scanner:{g:0,c:1.08,b:1.02},photo:{g:0,c:.94,b:1},bw:{g:1,c:1.3,b:1.06}};
var TAGS={qa:["Q.","A."],qs:["Ques-","Ans-"],qw:["Question:","Answer:"],qp:["Q)","A)"]};
var NUM=["size","lh","ls","ws","rand","bold","mt","ml","lineoff","shade","symsize","real","inkvar","tilt","wander"];
var SEL=["font","engine","boldc","tagstyle","tagc","boldq","autoqa","mtags","ptype","pcol","mline","pnum","scan","psize","rmq","rmb","rms","rmd","rmu","rmc"];
var IDS=NUM.concat(SEL,["view","zoom"]);
var LREX=/^\s*([-*•●▪]|\d{1,3}[.)])\s+/;
var TOK=/(\*\*|(?<!_)__(?!_)|~~|\{c:#[0-9a-fA-F]{6}\}|\{\/c\}|\{z:[\d.]+\}|\{\/z\})/;

// ---- ink swatches ----
var sw=$("inks");
INKS.forEach(function(c){var b=document.createElement("button");b.className="sw"+(c===ink?" on":"");b.style.background=c;b.setAttribute("aria-label","Ink "+c);b.onclick=function(){setInk(c)};sw.appendChild(b)});
var cp=document.createElement("input");cp.type="color";cp.value=ink;cp.setAttribute("aria-label","Custom ink colour");cp.oninput=function(){setInk(cp.value)};sw.appendChild(cp);
function setInk(c){ink=c;[].forEach.call(sw.querySelectorAll(".sw"),function(b){b.classList.toggle("on",rgb2hex(b.style.background)===c.toLowerCase())});schedule()}
function rgb2hex(s){var m=s.match(/\d+/g);return m?"#"+m.slice(0,3).map(function(n){return("0"+(+n).toString(16)).slice(-2)}).join(""):s}
// per-selection pen colours in the format bar
var pens=$("pens");
INKS.forEach(function(c){var b=document.createElement("button");b.className="sw";b.style.background=c;b.dataset.f="c:"+c;b.title="Pen colour for selected text";b.setAttribute("aria-label","Colour selection "+c);pens.appendChild(b)});
var pd=document.createElement("button");pd.textContent="Ink";pd.dataset.f="c:";pd.title="Back to the page ink colour";pens.appendChild(pd);

function rng(seed){var s=seed>>>0;return function(){s=(s*1664525+1013904223)>>>0;return s/4294967296}}
var NOISE=(function(){var c=document.createElement("canvas");c.width=c.height=96;var x=c.getContext("2d"),d=x.createImageData(96,96);for(var i=0;i<d.data.length;i+=4){var v=Math.random()*255|0;d.data[i]=d.data[i+1]=d.data[i+2]=v;d.data[i+3]=Math.random()*8|0}x.putImageData(d,0,0);return c.toDataURL()})();
function status(s){$("status").textContent=s}

// ---- inputs ----
NUM.forEach(function(id){$(id).addEventListener("input",schedule)});
SEL.forEach(function(id){$(id).addEventListener("input",schedule)});
$("txt").addEventListener("input",function(){text=$("txt").value;dirty=false;schedule()});
function schedule(){clearTimeout(timer);timer=setTimeout(function(){dirty?reflow(false):render()},250);save()}

// ---- PDF import ----
var drop=$("drop"),file=$("file");
drop.onclick=function(){file.click()};
drop.onkeydown=function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();file.click()}};
drop.ondragover=function(e){e.preventDefault();drop.classList.add("over")};
drop.ondragleave=function(){drop.classList.remove("over")};
drop.ondrop=function(e){e.preventDefault();drop.classList.remove("over");if(e.dataTransfer.files[0])loadPdf(e.dataTransfer.files[0])};
file.onchange=function(){if(file.files[0])loadPdf(file.files[0]);file.value=""};
function setText(t,msg){text=t;dirty=false;$("txt").value=t;status(msg);render();save()}
function loadPdf(f){
  if(f.type!=="application/pdf"&&!/\.pdf$/i.test(f.name)){status("That file isn’t a PDF. Choose a .pdf file.");return}
  if(!SERVER){clientPdf(f);return}
  status("Uploading "+f.name+"…");
  var fd=new FormData();fd.append("file",f);
  fetch("/api/extract",{method:"POST",body:fd}).then(function(r){return r.json().then(function(d){if(!r.ok)throw new Error(d.error||r.status);return d})})
  .then(function(d){setText(d.text,"Imported "+d.pages+" PDF page(s).")})
  .catch(function(e){if(e instanceof TypeError)clientPdf(f);else status(e.message)});
}
function clientPdf(f){
  if(typeof pdfjsLib==="undefined"){status("The PDF reader could not load. Check your internet connection.");return}
  status("Reading "+f.name+"…");
  var r=new FileReader();
  r.onload=function(){
    pdfjsLib.getDocument({data:new Uint8Array(r.result)}).promise.then(function(pdf){
      var out=[],chain=Promise.resolve();
      for(var n=1;n<=pdf.numPages;n++){(function(n){chain=chain.then(function(){return pdf.getPage(n)}).then(function(p){return p.getTextContent()}).then(function(tc){out.push(pageText(tc))})})(n)}
      return chain.then(function(){
        var t=out.join("\n\n").trim();
        if(!t){status("No selectable text found. This PDF may be scanned images and needs OCR first.");return}
        setText(t,"Imported "+pdf.numPages+" PDF page(s).");
      });
    }).catch(function(e){status("Couldn’t read that PDF: "+(e&&e.message||e))});
  };
  r.readAsArrayBuffer(f);
}
function pageText(tc){
  var lines=[],cur="",lastY=null,lastH=12;
  tc.items.forEach(function(it){
    if(!it.str&&!it.hasEOL)return;
    var y=it.transform[5],h=Math.abs(it.transform[3])||12;
    if(lastY!==null&&Math.abs(y-lastY)>h*0.5){lines.push({t:cur.trim(),gap:lastY-y,h:lastH});cur=""}
    cur+=it.str;lastY=y;lastH=h;
  });
  if(cur.trim())lines.push({t:cur.trim(),gap:0,h:lastH});
  var s="";
  lines.forEach(function(l,i){
    s+=l.t;
    if(i<lines.length-1){if(l.gap>l.h*1.9)s+="\n\n";else if(/[A-Za-z]-$/.test(l.t))s=s.slice(0,-1);else s+=" "}
  });
  return s.replace(/ {2,}/g," ");
}

// ---- options ----
function opts(){
  var n=function(id){var e=$(id),v=parseFloat(e.value);if(isNaN(v))v=+e.defaultValue;return Math.min(+e.max,Math.max(+e.min,v))};
  var sz=SIZES[$("psize").value]||SIZES.a4;
  return{font:$("font").value,size:n("size"),lh:n("lh"),ls:n("ls"),ws:n("ws"),rand:n("rand"),bold:n("bold"),boldc:$("boldc").value,
    tagstyle:$("tagstyle").value,tagc:$("tagc").value,boldq:$("boldq").checked,autoqa:$("autoqa").checked,mtags:$("mtags").checked,
    ptype:$("ptype").value,pcol:$("pcol").value,mt:n("mt"),ml:n("ml"),lineoff:n("lineoff"),mline:$("mline").checked,pnum:$("pnum").checked,
    scan:$("scan").value,shade:n("shade"),symsize:n("symsize"),engine:$("engine").value,real:n("real"),inkvar:n("inkvar"),tilt:n("tilt"),wander:n("wander"),W:sz[0],H:sz[1],
    rmq:$("rmq").checked,rmb:$("rmb").checked,rms:$("rms").checked,rmd:$("rmd").checked,rmu:$("rmu").checked,rmc:$("rmc").checked};
}

// ---- rendering ----
function render(cb,override){
  var stage=$("stage"),my=++rid,t=(override||text||"").trim();
  stage.innerHTML="";pages=[];
  if(!t){$("pcount").textContent="No pages yet";stage.innerHTML='<p style="color:var(--muted)">Import a PDF or type some text to see your notes here.</p>';return}
  var o=lastO=opts();
  var go=function(){if(my!==rid)return;build(t,o);if(cb)cb()};
  var fl=[o.font];if(o.font==="LikhDenge Hand")fl=fl.concat(["LikhDenge Hand 1","LikhDenge Hand 2","LikhDenge Hand 3","LikhDenge Hand 4"]);
  Promise.all(fl.map(function(f){return document.fonts.load(o.size+'px "'+f+'"')}).concat([BANK.ready])).then(go,go);
}
function paper(o,G){
  var lh=o.lh,c=document.createElement("div");c.className="page";
  c.style.width=o.W+"px";c.style.height=o.H+"px";c.style.background=o.pcol;
  var line="rgba(60,90,170,.28)",bg="",h="repeating-linear-gradient(to bottom,transparent 0,transparent "+(lh-1)+"px,"+line+" "+(lh-1)+"px,"+line+" "+lh+"px)";
  if(o.ptype==="ruled")bg=h;
  if(o.ptype==="grid")bg=h+",repeating-linear-gradient(to right,transparent 0,transparent "+(lh-1)+"px,"+line+" "+(lh-1)+"px,"+line+" "+lh+"px)";
  if(o.ptype==="dots")bg="radial-gradient(circle,rgba(60,90,170,.45) 1px,transparent 1.5px)";
  if(bg){var g=document.createElement("div");g.style.cssText="position:absolute;left:0;right:0;top:"+o.mt+"px;bottom:0;background:"+bg+(o.ptype==="dots"?";background-size:"+lh+"px "+lh+"px":"");c.appendChild(g)}
  if(o.mline){var m=document.createElement("div");m.style.cssText="position:absolute;top:0;bottom:0;width:2px;background:rgba(200,50,50,.45);left:"+(o.ml-(o.mtags?6:14))+"px";c.appendChild(m)}
  var top=o.mt+o.lineoff,ct=document.createElement("div");ct.className="content";
  ct.style.cssText="left:"+(o.ml-G)+"px;right:"+(o.ml*0.6)+"px;top:"+top+"px;height:"+(Math.floor((o.H-top-(o.pnum?44:30))/lh)*lh)+"px;--lh:"+lh+"px;font-family:'"+o.font+"',cursive;font-size:"+(o.size*(SCALE[o.font]||1)).toFixed(1)+"px;line-height:"+lh+"px;color:"+ink+";letter-spacing:"+o.ls+"px";
  ct.spellcheck=false;ct.setAttribute("spellcheck","false");ct.setAttribute("autocorrect","off");
  if(editMode){ct.contentEditable="true";ct.classList.add("editing");ct.style.whiteSpace="pre-wrap"}
  c.appendChild(ct);
  return{el:c,ct:ct};
}
function items(t){
  var out=[],blank=0;
  t.split("\n").forEach(function(l){
    if(!l.trim()){blank++;return}
    var m=l.match(LREX),it=m?{t:l.slice(m[0].length).trim(),raw:m[1]}:{t:l.trim()};
    it.before=out.length?blank:0;blank=0;out.push(it);
  });
  return out;
}
function mkP(it,o,G,cont){
  var p=document.createElement("p");
  if(it.head)p.className="hd";
  if(cont)p.dataset.cont="1";
  if(it.al){p.style.textAlign={l:"left",c:"center",r:"right",j:"justify"}[it.al];if(!cont)p.dataset.al=it.al}
  var pad=G+(it.raw?26:0);if(pad)p.style.paddingLeft=pad+"px";
  if(!cont){
    if(it.tag){p.dataset.tag=it.tag;p.appendChild(tagSpan(it.tag,o))}
    if(it.raw){p.dataset.raw=it.raw;var lb=document.createElement("span");lb.className="lb";lb.contentEditable="false";lb.style.left=G+"px";lb.textContent=/^\d/.test(it.raw)?it.raw:"•";p.appendChild(lb)}
  }
  return p;
}
function tagSpan(t,o){var s=document.createElement("span");s.className="tag"+(o.mtags?" m":"");s.contentEditable="false";s.textContent=(TAGS[o.tagstyle]||TAGS.qa)[t==="Q"?0:1];if(o.tagc)s.style.color=o.tagc;return s}
function build(t,o){
  var stage=$("stage"),rnd=rng(12345),made=[],cur,guard=0,G=o.mtags?Math.max(0,o.ml-30):0;
  function newPage(){cur=paper(o,G);made.push(cur);cur.ct.style.visibility="hidden";stage.appendChild(cur.el)}
  newPage();
  var its=items(t.replace(/\s*¶\s*/g,"\n\n"));
  var pix=0;its.forEach(function(it){pix++;
    var b=it.t,head=false;
    if(/^#+\s*/.test(b)){head=true;b=b.replace(/^#+\s*/,"")}
    var am0=b.match(/^\{al:([lcrj])\}\s*/);if(am0){it.al=am0[1];b=b.slice(am0[0].length)}
    var tm=b.match(/^\[(Q|A)\]\s*/);if(tm){it.tag=tm[1];b=b.slice(tm[0].length)}
    if(!it.tag&&o.autoqa){var qm=b.match(/^(?:Q|Ques|Question)\s*\d*\s*[.:)\-\u2013]\s*/i),am=b.match(/^(?:A|Ans|Answer)\s*\d*\s*[.:)\-\u2013]\s*/i);if(qm){it.tag="Q";b=b.slice(qm[0].length)}else if(am){it.tag="A";b=b.slice(am[0].length)}}
    it.head=head;
    for(var g=0;g<it.before&&cur.ct.children.length;g++){var gp=document.createElement("div");gp.className="gap";gp.contentEditable="false";gp.style.height=o.lh+"px";cur.ct.appendChild(gp)}
    var p=mkP(it,o,G,false);cur.ct.appendChild(p);
    var words=parseWords(b,o);
    for(var i=0;i<words.length;i++){
      if(++guard>80000)return;
      var sp=makeWord(words[i],o,pix,i,head,it.tag==="Q"&&o.boldq);
      p.appendChild(sp);p.appendChild(document.createTextNode(" "));
      if(cur.ct.scrollHeight>cur.ct.clientHeight+1){
        p.removeChild(p.lastChild);p.removeChild(sp);
        if(!p.querySelector(".w")&&!p.dataset.cont){p.remove();newPage();p=mkP(it,o,G,false)}  // keep a tag with its first word
        else{newPage();p=mkP(it,o,G,true)}
        cur.ct.appendChild(p);p.appendChild(sp);p.appendChild(document.createTextNode(" "));
      }
    }
  });
  var last=made[made.length-1];
  if(made.length>1&&!last.ct.textContent.replace(MARK,"").trim()){last.el.remove();made.pop()}
  made.forEach(function(pg,i){
    // positions first (read), then transforms (write): line tilt and wander make lines drift like real writing
    var ws=[].slice.call(pg.ct.querySelectorAll(".w")),lines={},pos=ws.map(function(w){var q=w.offsetParent||pg.ct;return[(q.offsetLeft||0)+w.offsetLeft,(q.offsetTop||0)+w.offsetTop]});
    ws.forEach(function(w,j){
      var ln=Math.round(pos[j][1]/o.lh);
      if(!lines[ln]){var lr=mkr("L"+i+","+ln);lines[ln]={dx:(lr()-.5)*2*3.5*o.real/10,dy:(lr()-.5)*2*o.wander*1.1,sl:(lr()-.5)*2*o.wander*0.25}}
      var L=lines[ln],deg=o.tilt+L.sl;
      var dy=(+w.dataset.dy||0)+L.dy-pos[j][0]*Math.tan(deg*Math.PI/180),rot=(+w.dataset.rot||0)-deg;
      w.style.transform="translate("+L.dx.toFixed(2)+"px,"+dy.toFixed(2)+"px) rotate("+rot.toFixed(2)+"deg) scale("+(w.dataset.sc||1)+")";
      [].forEach.call(w.querySelectorAll(".l"),function(l){l.style.transform=l.dataset.t});
    });
    pg.ct.style.visibility="visible";
    if(o.pnum){var n=document.createElement("div");n.className="pn";n.style.fontFamily="'"+o.font+"',cursive";n.style.color=ink;n.textContent=String(i+1);pg.el.appendChild(n)}
    addScan(pg.el,o);
  });
  pages=made.map(function(m){return m.el});
  wrapPages(o);showPage();
}
function clean(seg,o){
  if(o.rmq)seg=seg.replace(/["“”„‟]/g,"").replace(/(^|\s)['‘’‚]+|['‘’‚]+(?=\s|$)/g,"$1");
  if(o.rmb)seg=seg.replace(/[()\[\]{}]/g,"");
  if(o.rms)seg=seg.replace(/[\/\\]/g," ");
  if(o.rmd)seg=seg.replace(/\s*[\u2010-\u2015-]+\s*/g," ");
  if(o.rmu)seg=seg.replace(/[•●▪◦‣·■□▶►]/g,"");
  if(o.rmc)seg=seg.replace(/[,،;]/g,"");
  return seg;
}
function parseWords(b,o){
  var res=[],st={b:false,u:false,i:false,c:"",z:""};
  b.split(TOK).forEach(function(seg){
    if(seg==="**"){st.b=!st.b;return}
    if(seg==="__"){st.u=!st.u;return}
    if(seg==="~~"){st.i=!st.i;return}
    if(seg==="{/z}"){st.z="";return}
    if(/^\{z:/.test(seg)){st.z=seg.slice(3,-1);return}
    if(seg==="{/c}"){st.c="";return}
    if(/^\{c:#/.test(seg)){st.c=seg.slice(3,-1);return}
    clean(seg,o).split(/\s+/).forEach(function(w){if(w)res.push({t:w,b:st.b,u:st.u,i:st.i,c:st.c,z:st.z})});
  });
  return res;
}
// seeded randomness: a word keeps its own wobble when you edit text elsewhere
function hash(t){var h=2166136261;for(var i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}h^=h>>>15;h=Math.imul(h,2246822519);h^=h>>>13;return h>>>0}
function mkr(t){var r=rng(hash(t));r();r();r();return r}
function vnoise(x,seed){var i=Math.floor(x),f=x-i,a=hash(seed+"|"+i)/4294967296,b=hash(seed+"|"+(i+1))/4294967296;f=f*f*(3-2*f);return a+(b-a)*f}
var VARIANTS=["LikhDenge Hand 1","LikhDenge Hand 2","LikhDenge Hand 3","LikhDenge Hand 4"];

// ================= glyph engine =================
// Every letter is its own picture: either drawn from your scanned handwriting, or from the chosen font
// with a fresh warp, slant, pressure and height each time, so no two letters are the same.
var BANK={map:{},list:[],ready:Promise.resolve()},GCACHE={},GID=0;
function tint(img,color){var c=document.createElement("canvas");c.width=img.naturalWidth;c.height=img.naturalHeight;var x=c.getContext("2d");x.drawImage(img,0,0);x.globalCompositeOperation="source-in";x.fillStyle=color;x.fillRect(0,0,c.width,c.height);return c}
function bankInfo(o,ch,wr,color,mul,bold){
  var list=BANK.map[ch];if(!list||!list.length)return null;
  var t=bold?1:(wr()<.5?0:1),pool=list.filter(function(g){return g.t===t});if(!pool.length)pool=list;
  var g=pool[Math.floor(wr()*pool.length)],f=o.size*0.5*mul/g.xh,key="b|"+g.id+"|"+color+"|"+f.toFixed(3);
  return GCACHE[key]||(GCACHE[key]={url:"url("+tint(g.img,color).toDataURL()+")",w:g.w*f,h:g.h*f,ox:0,asc:g.asc*f,adv:g.w*f+o.size*0.05});
}
var RGBC=document.createElement("canvas").getContext("2d");
function rgbOf(c){RGBC.fillStyle="#000";RGBC.fillStyle=c;var h=RGBC.fillStyle;return[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]}
// smooth random field: the same trick is used for shape bends, pen pressure and ink density
function nfield(w,h,cell,rn){
  var gw=Math.ceil(w/cell)+2,gh=Math.ceil(h/cell)+2,g=new Float32Array(gw*gh),i;
  for(i=0;i<g.length;i++)g[i]=rn()*2-1;
  return function(x,y){var fx=x/cell,fy=y/cell,ix=Math.floor(fx),iy=Math.floor(fy),tx=fx-ix,ty=fy-iy;tx=tx*tx*(3-2*tx);ty=ty*ty*(3-2*ty);
    var a=g[iy*gw+ix],b=g[iy*gw+ix+1],c=g[(iy+1)*gw+ix],d=g[(iy+1)*gw+ix+1];return(a+(b-a)*tx)*(1-ty)+(c+(d-c)*tx)*ty};
}
function blur1(src,w,h,r){
  var tmp=new Float32Array(w*h),out=new Float32Array(w*h),n=2*r+1,x,y,s;
  for(y=0;y<h;y++){s=0;for(x=-r;x<=r;x++)s+=src[y*w+Math.min(w-1,Math.max(0,x))];
    for(x=0;x<w;x++){tmp[y*w+x]=s/n;s+=src[y*w+Math.min(w-1,x+r+1)]-src[y*w+Math.max(0,x-r)]}}
  for(x=0;x<w;x++){s=0;for(y=-r;y<=r;y++)s+=tmp[Math.min(h-1,Math.max(0,y))*w+x];
    for(y=0;y<h;y++){out[y*w+x]=s/n;s+=tmp[Math.min(h-1,y+r+1)*w+x]-tmp[Math.max(0,y-r)*w+x]}}
  return out;
}
function synthInfo(o,ch,wr,color,mul,bold){
  var fam=o.font,v=Math.floor(wr()*4),nv=Math.floor(wr()*4),fv=fam==="LikhDenge Hand"?VARIANTS[v]:fam,fs=o.size*(SCALE[fam]||1)*mul;
  var key="s|"+fv+"|"+ch+"|"+v+"|"+nv+"|"+color+"|"+fs.toFixed(1)+"|"+(bold?1:0)+"|"+o.real+"|"+o.inkvar+"|"+o.bold;
  if(GCACHE[key])return GCACHE[key];
  var R=3,f=fs*R,c=document.createElement("canvas"),x=c.getContext("2d",{willReadFrequently:true});
  x.font=f+'px "'+fv+'"';
  var wid=x.measureText(ch).width,padx=Math.ceil(f*.3),H=Math.ceil(f*1.9),base=Math.round(f*1.3),W=Math.ceil(wid*1.15+padx*2);
  c.width=W;c.height=H;x=c.getContext("2d",{willReadFrequently:true});
  var rn=mkr("g|"+fv+ch+v+"|"+nv),k=o.real/10,ki=o.inkvar/10,i,j,px,py;
  // 1. this drawing's own proportions and slant
  var sx=1+(rn()-.5)*.2*(.3+k),sy=1+(rn()-.5)*.22*(.3+k),sk=(rn()-.5)*.32*(.3+k);
  x.font=f+'px "'+fv+'"';x.textBaseline="alphabetic";x.fillStyle="#000";
  x.translate(padx,base);x.transform(sx,0,sk,sy,0,0);x.fillText(ch,0,0);
  var d=x.getImageData(0,0,W,H).data,A=new Float32Array(W*H);
  for(i=0;i<A.length;i++)A[i]=d[i*4+3]/255;
  // 2. bend the shape with smooth 2D noise (different for every variant)
  var amp=f*.055*(.25+k),fx=nfield(W,H,f*.4,rn),fy=nfield(W,H,f*.4,rn),B=new Float32Array(W*H);
  for(py=0;py<H;py++)for(px=0;px<W;px++){
    var u=px+amp*fx(px,py),w2=py+amp*fy(px,py),x0=Math.floor(u),y0=Math.floor(w2),tx=u-x0,ty=w2-y0;
    if(x0<0||y0<0||x0>=W-1||y0>=H-1){B[py*W+px]=0;continue}
    var q=y0*W+x0;B[py*W+px]=(A[q]*(1-tx)+A[q+1]*tx)*(1-ty)+(A[q+W]*(1-tx)+A[q+W+1]*tx)*ty;
  }
  var rb=Math.max(1,Math.round(f*.015));B=blur1(blur1(B,W,H,rb),W,H,rb);
  // 3. pen pressure: the edge threshold wanders, so strokes swell and thin along their length; rough edges; uneven ink
  var pn=nfield(W,H,f*.55,rn),en=nfield(W,H,f*.07,rn),dn=nfield(W,H,f*.45,rn),rgb=rgbOf(color),out=x.createImageData(W,H);
  var t0=.5-(bold?.1:0)-o.bold*.09,P=.07+.17*ki,E=.02+.03*ki;
  for(py=0;py<H;py++)for(px=0;px<W;px++){
    var t=t0+P*pn(px,py)+E*en(px,py),a=(B[py*W+px]-t)/.16;a=a<0?0:a>1?1:a;
    a*=1-ki*.25*(.5+.5*dn(px,py));
    j=(py*W+px)*4;out.data[j]=rgb[0];out.data[j+1]=rgb[1];out.data[j+2]=rgb[2];out.data[j+3]=Math.round(a*255);
  }
  var c2=document.createElement("canvas");c2.width=W;c2.height=H;c2.getContext("2d").putImageData(out,0,0);
  return GCACHE[key]={url:"url("+c2.toDataURL()+")",w:W/R,h:H/R,ox:-padx/R,asc:base/R,adv:wid*sx/R};
}
function glyphFor(o,ch,wr,color,mul,bold){return(o.engine==="bank"?bankInfo(o,ch,wr,color,mul,bold):null)||synthInfo(o,ch,wr,color,mul,bold)}

function makeWord(wd,o,pix,wi,head,qb){
  var w=wd.t,s=document.createElement("span");s.className="w";
  var wr=mkr(w+"|"+pix+"|"+wi),k=o.real/10,ki=o.inkvar/10,r=o.rand,glyph=o.engine!=="text";
  if(wd.b)s.classList.add("b");if(wd.u)s.classList.add("u");if(wd.i)s.classList.add("i");
  if(wd.c){s.dataset.c=wd.c;s.style.color=wd.c}
  if(wd.z){s.dataset.z=wd.z;s.style.fontSize=wd.z+"em"}
  if(head){s.classList.add("hd");if(o.boldc&&!wd.c)s.style.color=o.boldc}
  var col=wd.c||(head&&o.boldc)||ink,bold=!!(wd.b||qb||head);
  s.dataset.dy=((wr()-.5)*(r*0.35+1.6*k)).toFixed(2);
  s.dataset.rot=((wr()-.5)*(r*0.2+1.4*k)).toFixed(2);                      // gentle: about a degree at most
  s.dataset.sc=(1+(wr()-.5)*(r*0.01+k*0.05)).toFixed(3);
  // word gaps: mostly near the set gap, sometimes tighter, now and then a wider pause (also makes lines end raggedly)
  var gap=o.ws+(wr()-.5)*(r*0.6+k*5)+(wr()<0.12*k?4+wr()*10*k:0);
  s.style.marginRight=gap.toFixed(1)+"px";
  var sb=o.bold+(head?0.5:0)+((wd.b||qb)?0.7:0);
  if(!glyph&&k===0&&ki===0){s.style.opacity=(1-wr()*r*0.025).toFixed(2);if(sb>0)s.style.webkitTextStroke=sb+"px currentColor";s.textContent=w;return s}
  var dens=1-ki*0.28*vnoise(wi*0.3,"ink"+pix);                              // the pen runs fuller, then drier
  var fam=o.font==="LikhDenge Hand",chars=Array.from(w),n=chars.length,BASE=o.lh-6;
  var slant0=(wr()-.5)*5*k,drift=(wr()-.5)*3.5*k,bpl=(wr()-.5)*2.4*k,bdr=(wr()-.5)*2.2*k;
  chars.forEach(function(ch,ci){
    var l=document.createElement("span");l.className="l";l.textContent=ch;
    var t=ci/Math.max(1,n-1),small=o.symsize!==100&&/[^\p{L}\p{N}]/u.test(ch);
    var dy=bpl+bdr*t+(wr()-.5)*2.4*k,rot=(wr()-.5)*5*k;
    var skew=slant0+drift*t+(wr()-.5)*7*k+(wd.i?10:0);                      // slant changes along the word
    var sx=1+(wr()-.5)*.12*k,sy=1+(wr()-.5)*.16*k;                          // letter height and width vary
    l.dataset.t="translateY("+dy.toFixed(2)+"px) rotate("+rot.toFixed(2)+"deg) skewX("+skew.toFixed(2)+"deg) scale("+sx.toFixed(3)+","+sy.toFixed(3)+")";
    l.style.marginRight=((wr()-.5)*2.6*k).toFixed(2)+"px";
    var op=dens*(1-ki*0.14*wr());if(wr()<0.03*ki)op*=0.72;                  // some strokes lighter or darker
    l.style.opacity=op.toFixed(2);
    if(glyph){
      var gi=glyphFor(o,ch,wr,col,(wd.z||1)*(small?o.symsize/100:1),bold);
      l.className="l g";l.style.width=Math.max(1,gi.adv).toFixed(2)+"px";
      var im=document.createElement("i");im.className="gi";im.contentEditable="false";
      im.style.cssText="left:"+gi.ox.toFixed(2)+"px;top:"+(BASE-gi.asc).toFixed(2)+"px;width:"+gi.w.toFixed(2)+"px;height:"+gi.h.toFixed(2)+"px;background-image:"+gi.url;
      l.appendChild(im);
    }else{
      if(fam&&k>0)l.style.fontFamily="'"+VARIANTS[Math.floor(wr()*4)]+"',cursive";
      l.style.webkitTextStroke=Math.max(0,sb+(wr()-.5)*0.9*ki).toFixed(2)+"px currentColor";
      if(small)l.style.fontSize=o.symsize+"%";
    }
    s.appendChild(l);
  });
  return s;
}

// ================= your own handwriting: template, scan, glyph bank =================
var TP={W:1240,H:1754,cols:8,rows:11,cell:125,x0:120,y0:200,S:200};
var SLOTS=(function(){var a=[];function add(set,n){set.split("").forEach(function(c){for(var v=0;v<n;v++)a.push({ch:c,v:v})})}
  add("abcdefghijklmnopqrstuvwxyz",3);add("ABCDEFGHIJKLMNOPQRSTUVWXYZ",2);add("0123456789",2);add(".,!?:;-'\"()/&+=*",1);return a})();
var PER=TP.cols*TP.rows,NPAGES=Math.ceil(SLOTS.length/PER);
function corners(){return[[60,60],[TP.W-60,60],[60,TP.H-60],[TP.W-60,TP.H-60]]}
function renderTemplate(pg){
  var c=document.createElement("canvas");c.width=TP.W;c.height=TP.H;var x=c.getContext("2d"),cs=TP.cell;
  x.fillStyle="#fff";x.fillRect(0,0,TP.W,TP.H);x.fillStyle="#000";
  corners().forEach(function(p){x.fillRect(p[0]-28,p[1]-28,56,56)});
  x.fillStyle="#555";x.textAlign="center";x.font="22px sans-serif";x.fillText("LikhDenge handwriting template, page "+(pg+1)+" of "+NPAGES,TP.W/2,100);
  x.font="16px sans-serif";x.fillText("Write each character inside its box, with small letters sitting on the solid line. Use a dark pen. Print at 100%.",TP.W/2,130);
  x.fillText("Keep the page flat and upright when you photograph or scan it, with all four black squares visible.",TP.W/2,152);
  x.textAlign="left";
  for(var i=0;i<PER;i++){
    var s=SLOTS[pg*PER+i];if(!s)break;
    var cx=TP.x0+(i%TP.cols)*cs,cy=TP.y0+Math.floor(i/TP.cols)*cs;
    x.strokeStyle="#d4d4d4";x.lineWidth=1;x.strokeRect(cx+.5,cy+.5,cs-1,cs-1);
    x.strokeStyle="#c8c8c8";x.beginPath();x.moveTo(cx+4,cy+.72*cs);x.lineTo(cx+cs-4,cy+.72*cs);x.stroke();
    x.strokeStyle="#e0e0e0";x.setLineDash([4,4]);x.beginPath();x.moveTo(cx+4,cy+.45*cs);x.lineTo(cx+cs-4,cy+.45*cs);x.stroke();x.setLineDash([]);
    x.fillStyle="#b4b4b4";x.font="13px sans-serif";x.fillText(s.ch+" "+(s.v+1),cx+5,cy+14);
  }
  return c;
}
function loadImg(file){return new Promise(function(res,rej){var u=URL.createObjectURL(file),im=new Image();im.onload=function(){URL.revokeObjectURL(u);res(im)};im.onerror=function(){rej(new Error("That image could not be opened."))};im.src=u})}
// flatten uneven lighting: every pixel is compared with the paper around it
function prep(im){
  var sc=Math.min(1,2000/Math.max(im.naturalWidth,im.naturalHeight)),W=Math.round(im.naturalWidth*sc),H=Math.round(im.naturalHeight*sc);
  var c=document.createElement("canvas");c.width=W;c.height=H;var x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,W,H);x.drawImage(im,0,0,W,H);
  var d=x.getImageData(0,0,W,H).data,g=new Float32Array(W*H),i,j,X,Y;
  for(i=0,j=0;i<g.length;i++,j+=4)g[i]=(0.299*d[j]+0.587*d[j+1]+0.114*d[j+2])/255;
  var I=new Float64Array((W+1)*(H+1)),W1=W+1;
  for(Y=0;Y<H;Y++){var row=0;for(X=0;X<W;X++){row+=g[Y*W+X];I[(Y+1)*W1+X+1]=I[Y*W1+X+1]+row}}
  var R=Math.round(Math.max(W,H)*0.05),rat=new Float32Array(W*H);
  for(Y=0;Y<H;Y++){var y0=Math.max(0,Y-R),y1=Math.min(H,Y+R+1);
    for(X=0;X<W;X++){var x0=Math.max(0,X-R),x1=Math.min(W,X+R+1);
      var bg=(I[y1*W1+x1]-I[y0*W1+x1]-I[y1*W1+x0]+I[y0*W1+x0])/((x1-x0)*(y1-y0));
      rat[Y*W+X]=Math.min(1.3,g[Y*W+X]/Math.max(.05,bg));}}
  return{W:W,H:H,rat:rat};
}
function findMarker(P,x0,y0,x1,y1){
  var W=P.W,ww=x1-x0,seen=new Uint8Array(ww*(y1-y0)),best=null,st=[];
  for(var y=y0;y<y1;y++)for(var x=x0;x<x1;x++){
    var si=(y-y0)*ww+(x-x0);if(seen[si]||P.rat[y*W+x]>=0.45)continue;
    var mnx=x,mxx=x,mny=y,mxy=y,area=0;st.length=0;st.push(x,y);seen[si]=1;
    while(st.length){
      var yy=st.pop(),xx=st.pop();area++;
      if(xx<mnx)mnx=xx;if(xx>mxx)mxx=xx;if(yy<mny)mny=yy;if(yy>mxy)mxy=yy;
      var nb=[xx+1,yy,xx-1,yy,xx,yy+1,xx,yy-1];
      for(var q=0;q<8;q+=2){var nx=nb[q],ny=nb[q+1];if(nx<x0||nx>=x1||ny<y0||ny>=y1)continue;var ni=(ny-y0)*ww+(nx-x0);if(seen[ni]||P.rat[ny*W+nx]>=0.45)continue;seen[ni]=1;st.push(nx,ny)}
    }
    var bw=mxx-mnx+1,bh=mxy-mny+1,as=bw/bh;
    if(area>150&&area/(bw*bh)>0.75&&as>.7&&as<1.43&&(!best||area>best.area))best={cx:(mnx+mxx)/2,cy:(mny+mxy)/2,area:area};
  }
  return best;
}
function solve8(A,b){
  var n=8,i,j,k;
  for(i=0;i<n;i++){
    var p=i;for(j=i+1;j<n;j++)if(Math.abs(A[j][i])>Math.abs(A[p][i]))p=j;
    var t=A[i];A[i]=A[p];A[p]=t;var tb=b[i];b[i]=b[p];b[p]=tb;
    for(j=i+1;j<n;j++){var f=A[j][i]/A[i][i];for(k=i;k<n;k++)A[j][k]-=f*A[i][k];b[j]-=f*b[i]}
  }
  var h=new Array(n);
  for(i=n-1;i>=0;i--){var s=b[i];for(j=i+1;j<n;j++)s-=A[i][j]*h[j];h[i]=s/A[i][i]}
  return h;
}
function homography(src,dst){
  var A=[],b=[];
  for(var i=0;i<4;i++){var x=src[i][0],y=src[i][1],u=dst[i][0],v=dst[i][1];
    A.push([x,y,1,0,0,0,-u*x,-u*y]);b.push(u);A.push([0,0,0,x,y,1,-v*x,-v*y]);b.push(v)}
  return solve8(A,b);
}
function sampleCell(P,h,rx,ry){
  var S=TP.S,cs=TP.cell,out=new Float32Array(S*S),W=P.W,H=P.H;
  for(var j=0;j<S;j++){var ty=ry+(j+.5)/S*cs;
    for(var i=0;i<S;i++){
      var tx=rx+(i+.5)/S*cs,den=h[6]*tx+h[7]*ty+1,u=(h[0]*tx+h[1]*ty+h[2])/den-.5,v=(h[3]*tx+h[4]*ty+h[5])/den-.5;
      var x0=Math.floor(u),y0=Math.floor(v),fx=u-x0,fy=v-y0;
      x0=Math.max(0,Math.min(W-2,x0));y0=Math.max(0,Math.min(H-2,y0));
      var a=P.rat[y0*W+x0],b=P.rat[y0*W+x0+1],c=P.rat[(y0+1)*W+x0],d=P.rat[(y0+1)*W+x0+1];
      out[j*S+i]=(a*(1-fx)+b*fx)*(1-fy)+(c*(1-fx)+d*fx)*fy;
    }}
  return out;
}
// turn one cell into a transparent ink mask, thin or thick depending on the threshold
function extractGlyph(r,th){
  var S=TP.S,m=Math.round(S*0.07),soft=0.22,al=new Float32Array(S*S),x,y,mnx=S,mxx=-1,mny=S,mxy=-1,cnt=0;
  for(y=m;y<S-m;y++)for(x=m;x<S-m;x++)al[y*S+x]=Math.max(0,Math.min(1,(th-r[y*S+x])/soft));
  for(y=m+1;y<S-m-1;y++)for(x=m+1;x<S-m-1;x++){
    if(al[y*S+x]<.4)continue;
    var nb=0;for(var dy=-1;dy<=1;dy++)for(var dx=-1;dx<=1;dx++)if((dx||dy)&&al[(y+dy)*S+x+dx]>.4)nb++;
    if(nb<3)continue;                                   // ignore dust
    cnt++;if(x<mnx)mnx=x;if(x>mxx)mxx=x;if(y<mny)mny=y;if(y>mxy)mxy=y;
  }
  if(cnt<30)return null;
  var pad=3,x0=Math.max(0,mnx-pad),x1=Math.min(S-1,mxx+pad),y0=Math.max(0,mny-pad),y1=Math.min(S-1,mxy+pad),w=x1-x0+1,h=y1-y0+1;
  var c=document.createElement("canvas");c.width=w;c.height=h;var cx=c.getContext("2d"),id=cx.createImageData(w,h);
  for(y=0;y<h;y++)for(x=0;x<w;x++)id.data[(y*w+x)*4+3]=Math.round(al[(y0+y)*S+x0+x]*255);
  cx.putImageData(id,0,0);
  var bl=Math.round(S*0.72);
  return{canvas:c,w:w,h:h,asc:bl-y0,xh:S*(0.72-0.45)};
}
function processPage(im,pg){
  var P=prep(im),W=P.W,H=P.H,fw=Math.floor(W*.3),fh=Math.floor(H*.3);
  var m=[findMarker(P,0,0,fw,fh),findMarker(P,W-fw,0,W,fh),findMarker(P,0,H-fh,fw,H),findMarker(P,W-fw,H-fh,W,H)];
  if(m.some(function(q){return!q}))throw new Error("I couldn’t find the four black squares. Photograph the whole page flat, upright and well lit.");
  var h=homography(corners(),m.map(function(q){return[q.cx,q.cy]})),recs=[];
  for(var i=0;i<PER;i++){
    var s=SLOTS[pg*PER+i];if(!s)break;
    var r=sampleCell(P,h,TP.x0+(i%TP.cols)*TP.cell,TP.y0+Math.floor(i/TP.cols)*TP.cell);
    [[0,.50],[1,.68]].forEach(function(tt){var g=extractGlyph(r,tt[1]);if(g){g.ch=s.ch;g.t=tt[0];g.pg=pg;recs.push(g)}});
  }
  return recs;
}
function rebuildBank(){
  BANK.map={};BANK.list.forEach(function(g){(BANK.map[g.ch]=BANK.map[g.ch]||[]).push(g)});
  var n=BANK.list.length,chars=Object.keys(BANK.map).length;
  $("bstat").textContent=n?"Captured "+n+" glyph drawings for "+chars+" characters.":"No handwriting captured yet.";
}
function persistBank(){
  try{localStorage.setItem("LikhDenge:bank",JSON.stringify(BANK.list.map(function(g){return{ch:g.ch,t:g.t,pg:g.pg,w:g.w,h:g.h,asc:g.asc,xh:g.xh,png:g.png}})))}
  catch(e){status("Your handwriting is captured but the browser has no room to keep it. Use Save glyphs.")}
}
function decodeRecs(recs){
  return Promise.all(recs.map(function(g){return new Promise(function(res){
    g.id=++GID;if(!g.png)g.png=g.canvas.toDataURL();
    var im=new Image();im.onload=im.onerror=function(){res()};im.src=g.png;g.img=im})}));
}
function setBank(recs){BANK.list=recs;BANK.ready=decodeRecs(recs).then(rebuildBank);return BANK.ready}
function takeScan(file,pg){
  if(!file)return;
  status("Reading page "+(pg+1)+"…");
  loadImg(file).then(function(im){return new Promise(function(res){setTimeout(function(){res(processPage(im,pg))},30)})})
  .then(function(recs){
    if(!recs.length)throw new Error("No writing was found in the boxes.");
    var keep=BANK.list.filter(function(g){return g.pg!==pg});
    return setBank(keep.concat(recs)).then(function(){
      persistBank();$("engine").value="bank";schedule();
      status("Captured "+recs.length+" glyph drawings from page "+(pg+1)+". Now using your handwriting.");
    });
  }).catch(function(e){status(e.message||String(e))});
}
$("scan1").onchange=function(){takeScan(this.files[0],0);this.value=""};
$("scan2").onchange=function(){takeScan(this.files[0],1);this.value=""};
$("tpl").onclick=function(){
  var J=window.jspdf&&window.jspdf.jsPDF;
  if(!J){status("The PDF library could not load. Check your internet connection.");return}
  var doc=new J({unit:"mm",format:"a4"});
  for(var p=0;p<NPAGES;p++){if(p)doc.addPage();doc.addImage(renderTemplate(p).toDataURL("image/jpeg",.95),"JPEG",0,0,210,297)}
  doc.save("LikhDenge-handwriting-template.pdf");
};
$("bsave").onclick=function(){
  if(!BANK.list.length){status("Nothing to save yet.");return}
  var a=document.createElement("a");a.download="my-handwriting.json";
  a.href=URL.createObjectURL(new Blob([JSON.stringify(BANK.list.map(function(g){return{ch:g.ch,t:g.t,pg:g.pg,w:g.w,h:g.h,asc:g.asc,xh:g.xh,png:g.png}}))],{type:"application/json"}));a.click();
};
$("bload").onclick=function(){$("bfile").click()};
$("bfile").onchange=function(){
  var f=this.files[0];this.value="";if(!f)return;
  f.text().then(function(t){var a=JSON.parse(t);if(!Array.isArray(a)||!a[0]||!a[0].png)throw 0;return setBank(a)})
  .then(function(){persistBank();$("engine").value="bank";schedule();status("Loaded your handwriting.")}).catch(function(){status("That file isn’t a handwriting file from LikhDenge.")});
};
$("bclear").onclick=function(){setBank([]);try{localStorage.removeItem("LikhDenge:bank")}catch(e){}$("engine").value="synth";schedule();status("Removed your captured handwriting.")};
try{var braw=localStorage.getItem("LikhDenge:bank");if(braw)setBank(JSON.parse(braw))}catch(e){}
window.LikhDenge={renderTemplate:renderTemplate,SLOTS:SLOTS,TP:TP,bank:BANK};

// ---- scan look ----
function scanBg(m,s){
  var n="url("+NOISE+")",k=function(a){return(a*s).toFixed(3)};
  if(m==="scanner")return"linear-gradient(90deg,rgba(0,0,0,"+k(.34)+") 0,transparent 7%,transparent 93%,rgba(0,0,0,"+k(.24)+") 100%),linear-gradient(180deg,rgba(0,0,0,"+k(.2)+") 0,transparent 4%,transparent 96%,rgba(0,0,0,"+k(.28)+") 100%),"+n;
  if(m==="photo")return"radial-gradient(ellipse at 28% 18%,rgba(255,255,255,"+k(.22)+"),transparent 55%),linear-gradient(115deg,rgba(0,0,0,"+k(.3)+") 0,transparent 40%,transparent 60%,rgba(0,0,0,"+k(.36)+") 100%),radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,"+k(.4)+") 100%),linear-gradient(rgba(255,214,150,.1),rgba(255,214,150,.1)),"+n;
  return"linear-gradient(90deg,rgba(0,0,0,"+k(.22)+") 0,transparent 5%,transparent 95%,rgba(0,0,0,"+k(.22)+") 100%),"+n;
}
function addScan(el,o){
  var f=FILT[o.scan];if(!f)return;
  var d=document.createElement("div");d.className="scan";
  d.style.cssText="position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;background:"+scanBg(o.scan,o.shade/100);
  el.appendChild(d);
  el.style.filter="grayscale("+f.g+") contrast("+f.c+") brightness("+f.b+")";
}
function post(c,f){
  if(!f)return c;
  var x=c.getContext("2d"),d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(var i=0;i<p.length;i+=4){
    var r=p[i],g=p[i+1],b=p[i+2];
    if(f.g){var l=.299*r+.587*g+.114*b;r+=(l-r)*f.g;g+=(l-g)*f.g;b+=(l-b)*f.g}
    p[i]=((r-128)*f.c+128)*f.b;p[i+1]=((g-128)*f.c+128)*f.b;p[i+2]=((b-128)*f.c+128)*f.b;
  }
  x.putImageData(d,0,0);return c;
}

// ---- page layout, zoom, viewer ----
function wrapPages(o){
  var root=document.documentElement.style;root.setProperty("--pw",o.W+"px");root.setProperty("--ph",o.H+"px");
  $("pgstyle").textContent="@page{size:"+o.W+"px "+o.H+"px;margin:0}";
  pages.forEach(function(p){var w=document.createElement("div");w.className="pwrap";p.parentNode.insertBefore(w,p);w.appendChild(p)});
  rescale();
}
function rescale(){
  var o=lastO;if(!o||!pages.length)return;
  var st=$("stage"),z=$("zoom").value,cs=getComputedStyle(st),one=$("view").value==="one";
  var pw=st.clientWidth-parseFloat(cs.paddingLeft)-parseFloat(cs.paddingRight),ph=st.clientHeight-parseFloat(cs.paddingTop)-parseFloat(cs.paddingBottom);
  var k=z==="fit"?Math.max(.15,Math.min(1,pw/o.W,one?ph/o.H:9)):+z;   // Fit shows the whole page in the preview
  pages.forEach(function(p){var w=p.parentNode;w.style.width=(o.W*k)+"px";w.style.height=(o.H*k)+"px";p.style.transform="scale("+k+")";p.dataset.k=k});
}
function showPage(){
  var one=$("view").value==="one",n=pages.length;
  curPage=Math.max(0,Math.min(curPage,n-1));
  pages.forEach(function(p,i){p.parentNode.style.display=(one&&i!==curPage)?"none":""});
  $("pcount").textContent=!n?"No pages yet":one?"Page "+(curPage+1)+" of "+n:n+" page"+(n===1?"":"s");
  $("prev").disabled=!one||curPage<=0;$("next").disabled=!one||curPage>=n-1;
}
function go(d){curPage+=d;showPage();$("stage").scrollIntoView({block:"nearest"})}
$("prev").onclick=function(){go(-1)};$("next").onclick=function(){go(1)};
$("view").onchange=function(){showPage();rescale();save()};
$("zoom").onchange=function(){rescale();save()};
window.addEventListener("resize",function(){rescale()});
document.addEventListener("keydown",function(e){
  if(editMode||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||$("view").value!=="one")return;
  if(e.key==="ArrowLeft")go(-1);if(e.key==="ArrowRight")go(1);
});

// ---- editing on the pages ----
function readPages(){
  var out="",pend=0;
  function cl(s){return s.replace(/\s+/g," ").trim()}
  function put(t,cont){if(cont&&out&&!pend){out+=" "+t;return}if(out)out+="\n"+"\n".repeat(pend);out+=t;pend=0}
  pages.forEach(function(pg){
    [].forEach.call(pg.querySelector(".content").childNodes,function(n){
      if(n.nodeType===3){var t0=cl(n.textContent);if(t0)put(t0);return}
      if(n.classList&&n.classList.contains("gap")){pend++;return}
      var isP=n.tagName==="P",t=cl(isP?ser(n):n.textContent);if(!t)return;
      put((isP&&n.classList.contains("hd")&&!n.dataset.cont?"# ":"")+t,isP&&n.dataset.cont);
    });
  });
  return out.replace(/(\*\*|__|~~)\s*\1/g," ").trim();
}
function ser(p){
  var s=p.dataset.raw&&!p.dataset.cont?p.dataset.raw+" ":"";
  if(p.dataset.al&&!p.dataset.cont)s+="{al:"+p.dataset.al+"} ";
  if(p.dataset.tag&&!p.dataset.cont)s+="["+p.dataset.tag+"] ";
  [].forEach.call(p.childNodes,function(c){
    if(c.nodeType===3){s+=c.textContent;return}
    if(c.classList&&(c.classList.contains("tag")||c.classList.contains("lb")))return;
    var t=c.textContent;
    if(c.classList&&c.classList.contains("w")&&t.trim()){
      t=t.trim();
      if(c.dataset.c)t="{c:"+c.dataset.c+"}"+t+"{/c}";
      if(c.dataset.z)t="{z:"+c.dataset.z+"}"+t+"{/z}";
      if(c.classList.contains("i"))t="~~"+t+"~~";
      if(c.classList.contains("u"))t="__"+t+"__";
      if(c.classList.contains("b"))t="**"+t+"**";
    }
    s+=t;
  });
  return s;
}
function syncFromPages(){text=readPages().replace(/\uE000/g,"");$("txt").value=text;dirty=false}
// re-paginate from the edited pages and put the caret back where it was
function reflow(keep,cb){
  clearTimeout(rt);
  var s=window.getSelection(),inside=false;
  if(keep&&s.rangeCount){
    var r=s.getRangeAt(0),n=r.startContainer;n=n.nodeType===3?n.parentNode:n;
    if(n.closest&&n.closest(".content")){r.insertNode(document.createTextNode(MARK));inside=true}
  }
  var withMark=readPages();
  text=withMark.replace(/\uE000/g,"");$("txt").value=text;dirty=false;save();
  render(function(){if(inside)restoreCaret();if(cb)cb()},inside?withMark:null);
}
function restoreCaret(){
  var w=document.createTreeWalker($("stage"),NodeFilter.SHOW_TEXT),n,hit=null;
  while((n=w.nextNode())){if(n.nodeValue.indexOf(MARK)>-1){hit=n;break}}
  if(!hit)return;
  var i=hit.nodeValue.indexOf(MARK);hit.nodeValue=hit.nodeValue.replace(MARK,"");
  var el=hit.parentNode,ct=el.closest&&el.closest(".content");
  if(ct){ct.focus({preventScroll:true});var pw=ct.closest(".pwrap");curPage=Math.max(0,pages.indexOf(ct.parentNode));showPage()}
  var r=document.createRange();r.setStart(hit,Math.min(i,hit.nodeValue.length));r.collapse(true);
  var s=window.getSelection();s.removeAllRanges();s.addRange(r);
  if(el.scrollIntoView)el.scrollIntoView({block:"nearest"});
}
function ready(cb){if(dirty)reflow(false,cb);else cb()}
function splitPara(){
  var s=window.getSelection();if(!s.rangeCount)return;
  var r=s.getRangeAt(0);r.deleteContents();
  var n=r.startContainer;n=n.nodeType===3?n.parentNode:n;
  var p=n.closest&&n.closest(".content p");if(!p)return;
  var tail=document.createRange();tail.setStart(r.startContainer,r.startOffset);tail.setEnd(p,p.childNodes.length);
  var p2=document.createElement("p");p2.appendChild(tail.extractContents());
  if(p.dataset.al)p2.dataset.al=p.dataset.al;
  p.after(p2);
  if(!p2.querySelector(".w")&&!p2.textContent.trim())p2.appendChild(document.createTextNode(""));
  var nr=document.createRange();nr.setStart(p2,0);nr.collapse(true);s.removeAllRanges();s.addRange(nr);
}
function emptyP(p){var t="";[].forEach.call(p.childNodes,function(c){if(!(c.classList&&(c.classList.contains("tag")||c.classList.contains("lb"))))t+=c.textContent});return!t.replace(/[\s\uE000]/g,"")}
function atStart(p,s){
  var r=document.createRange();r.setStart(p,0);r.setEnd(s.anchorNode,s.anchorOffset);
  var f=r.cloneContents();[].forEach.call(f.querySelectorAll(".tag,.lb"),function(x){x.remove()});
  return!f.textContent.replace(/\s/g,"");
}
function curP(s){var n=s.anchorNode;n=n.nodeType===3?n.parentNode:n;return n.closest&&n.closest(".content p")}
// Enter: next line. On an empty line, or at the start of a line, it adds a blank line instead.
// Home/End by hand: nested letter boxes confuse the browser's own line-edge movement
function lineEdge(e,toEnd){
  var s=window.getSelection();if(!s.rangeCount)return false;
  var p=curP(s);if(!p)return false;
  var n=s.anchorNode;n=n.nodeType===3?n.parentNode:n;
  var ws=[].slice.call(p.querySelectorAll(".w"));if(!ws.length)return false;
  var cur=(n.closest&&n.closest(".w"))||(toEnd?ws[ws.length-1]:ws[0]),top=cur.offsetTop;
  var line=ws.filter(function(x){return Math.abs(x.offsetTop-top)<4}),target=toEnd?line[line.length-1]:line[0];
  var r=document.createRange();r.selectNodeContents(target);r.collapse(!toEnd);
  e.preventDefault();s.removeAllRanges();s.addRange(r);return true;
}
function enterKey(){
  var s=window.getSelection();if(!s.rangeCount)return;
  if(!s.isCollapsed)s.getRangeAt(0).deleteContents();
  var p=curP(s);if(!p)return;
  if(emptyP(p)||atStart(p,s)){var gap=document.createElement("div");gap.className="gap";gap.contentEditable="false";gap.style.height=getComputedStyle(p).lineHeight;p.before(gap)}
  else splitPara();
}
// Backspace at the start of a line: remove the blank line above, or join with the line above.
function joinPrev(e){
  var s=window.getSelection();if(!s.rangeCount||!s.isCollapsed)return false;
  var p=curP(s);if(!p||!atStart(p,s))return false;
  var prev=p.previousElementSibling;
  if(prev&&prev.classList.contains("gap")){e.preventDefault();prev.remove();dirty=true;reflow(true);return true}
  if(!prev||prev.tagName!=="P")return false;
  e.preventDefault();
  var mid=document.createRange();mid.selectNodeContents(prev);mid.collapse(false);
  prev.appendChild(document.createTextNode(" "));
  while(p.firstChild){var c=p.firstChild;if(c.classList&&(c.classList.contains("tag")||c.classList.contains("lb")))p.removeChild(c);else prev.appendChild(c)}
  p.remove();s.removeAllRanges();s.addRange(mid);
  dirty=true;reflow(true);return true;
}
$("edit").onchange=function(){
  if(editMode&&dirty)syncFromPages();
  editMode=$("edit").checked;
  status(editMode?"Click a page to type. Enter starts a new paragraph, and text flows onto the next page by itself.":"");
  render();
};
var stg=$("stage");
function inCt(e){return e.target.closest&&e.target.closest(".content")}
stg.addEventListener("keydown",function(e){
  if(!editMode||!inCt(e))return;
  var mod=e.ctrlKey||e.metaKey;
  if(mod&&/^[biu]$/i.test(e.key)){e.preventDefault();doFmt(e.key.toLowerCase());return}
  if(e.key==="Enter"){e.preventDefault();enterKey();dirty=true;reflow(true);return}
  if(e.key==="Backspace"&&joinPrev(e))return;
  if((e.key==="Home"||e.key==="End")&&!e.shiftKey&&!mod&&lineEdge(e,e.key==="End"))return;
  if(e.key===" "&&!mod&&!e.altKey){e.preventDefault();document.execCommand("insertText",false," ")}
});
stg.addEventListener("input",function(e){
  if(!editMode||e.isComposing||!inCt(e))return;
  dirty=true;clearTimeout(rt);rt=setTimeout(function(){reflow(true)},450);
});
stg.addEventListener("paste",function(e){
  if(!editMode||!inCt(e))return;
  e.preventDefault();
  document.execCommand("insertText",false,(e.clipboardData.getData("text/plain")||"").replace(/\s*\n+\s*/g," "));
});
stg.addEventListener("focusout",function(e){
  if(!editMode||!dirty||!e.target.isConnected)return;
  var rtg=e.relatedTarget;if(rtg&&rtg.closest&&rtg.closest(".content"))return;
  setTimeout(function(){if(dirty&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest(".content")))reflow(false)},0);
});

// ---- format selection ----
function pageRange(needText){
  var s=window.getSelection();
  if(!s||!s.rangeCount||(needText&&s.isCollapsed))return null;
  var r=s.getRangeAt(0),c=r.commonAncestorContainer;c=c.nodeType===3?c.parentNode:c;
  return(c.closest&&c.closest("#stage"))?r:null;
}
function wordsIn(r){return[].filter.call($("stage").querySelectorAll(".w"),function(s){return r.intersectsNode(s)})}
function parasIn(r){return[].filter.call($("stage").querySelectorAll(".content p"),function(p){return r.intersectsNode(p)})}
function startP(p){
  while(p.dataset.cont){
    var q=p.previousElementSibling;while(q&&q.tagName!=="P")q=q.previousElementSibling;
    if(!q){var pg=p.closest(".pwrap").previousElementSibling;if(!pg)break;var ps=pg.querySelectorAll(".content p");q=ps[ps.length-1];if(!q)break}
    p=q;
  }
  return p;
}
var ALLTOK=/\*\*|(?<!_)__(?!_)|~~|\{c:#[0-9a-fA-F]{6}\}|\{\/c\}|\{z:[\d.]+\}|\{\/z\}/g;
var ZS=[.7,.85,1,1.25,1.5,1.8];
function stepZ(cur,d){var i=0;ZS.forEach(function(z,k){if(Math.abs(z-cur)<Math.abs(ZS[i]-cur))i=k});return ZS[Math.max(0,Math.min(ZS.length-1,i+d))]}
var LPRE="((?:#+\\s*)?(?:(?:[-*•●▪]|\\d{1,3}[.)])\\s+)?)";
function eachLine(v,a,b,fn){
  var s=a>0?v.lastIndexOf("\n",a-1)+1:0,e=v.indexOf("\n",b);if(e<0)e=v.length;
  return v.slice(0,s)+v.slice(s,e).split("\n").map(fn).join("\n")+v.slice(e);
}
function fmtText(kind){
  var ta=$("txt"),a=ta.selectionStart,b=ta.selectionEnd,v=ta.value;
  if(kind==="Q"||kind==="A"){
    var re=new RegExp("^"+LPRE+"(\\{al:[lcrj]\\}\\s*)?(?:\\[(Q|A)\\]\\s*)?");
    v=eachLine(v,a,b,function(l){if(!l.trim())return l;var m=l.match(re);return m[1]+(m[2]||"")+(m[3]===kind?"":"["+kind+"] ")+l.slice(m[0].length)});
  }else if(kind.indexOf("al:")===0){
    var c0=kind.slice(3),re2=new RegExp("^"+LPRE+"(?:\\{al:[lcrj]\\}\\s*)?");
    v=eachLine(v,a,b,function(l){if(!l.trim())return l;var m=l.match(re2);return m[1]+(c0==="l"?"":"{al:"+c0+"} ")+l.slice(m[0].length)});
  }else{
    if(a===b){status("Select some text on a page or in the text box first.");return}
    var sel=v.slice(a,b);
    if(kind==="clear")sel=sel.replace(ALLTOK,"").replace(/\{al:[lcrj]\}\s*/g,"").replace(/(^|\n)\[(Q|A)\]\s*/g,"$1");
    else if(kind.indexOf("c:")===0){var c=kind.slice(2);sel=sel.replace(/\{c:#[0-9a-fA-F]{6}\}|\{\/c\}/g,"");if(c)sel="{c:"+c+"}"+sel+"{/c}"}
    else if(kind.indexOf("z:")===0){var zm=sel.match(/^\{z:([\d.]+)\}([\s\S]*)\{\/z\}$/),nz=stepZ(zm?+zm[1]:1,kind==="z:+"?1:-1),body=zm?zm[2]:sel;sel=nz===1?body:"{z:"+nz+"}"+body+"{/z}"}
    else{var m2=kind==="b"?"**":kind==="u"?"__":"~~";if(sel.length>4&&sel.slice(0,2)===m2&&sel.slice(-2)===m2)sel=sel.slice(2,-2);else sel=m2+sel+m2}
    v=v.slice(0,a)+sel+v.slice(b);
  }
  ta.value=v;text=v;dirty=false;render();save();
}
function uniqP(r){return parasIn(r).map(startP).filter(function(p,i,a){return a.indexOf(p)===i})}
function doFmt(k){
  var r=pageRange(k!=="Q"&&k!=="A"&&k.indexOf("al:")!==0);
  if(!r){fmtText(k);return}
  if(/^[biu]$/.test(k)){
    var sp=wordsIn(r);if(!sp.length){status("Select some words on the page first.");return}
    var on=sp.every(function(s){return s.classList.contains(k)});
    sp.forEach(function(s){s.classList.toggle(k,!on)});
  }else if(k.indexOf("c:")===0){
    var w=wordsIn(r);if(!w.length){status("Select some words on the page first.");return}
    w.forEach(function(s){if(k.length>2)s.dataset.c=k.slice(2);else delete s.dataset.c});
  }else if(k.indexOf("z:")===0){
    var zw=wordsIn(r);if(!zw.length){status("Select some words on the page first.");return}
    var nz=stepZ(+(zw[0].dataset.z||1),k==="z:+"?1:-1);
    zw.forEach(function(s){if(nz===1)delete s.dataset.z;else s.dataset.z=nz});
  }else if(k.indexOf("al:")===0){
    var ap=uniqP(r);if(!ap.length){status("Click inside a paragraph first.");return}
    ap.forEach(function(p){if(k==="al:l")delete p.dataset.al;else p.dataset.al=k.slice(3)});
  }else if(k==="clear"){
    wordsIn(r).forEach(function(s){s.classList.remove("b","u","i");delete s.dataset.c;delete s.dataset.z});
    uniqP(r).forEach(function(p){delete p.dataset.tag;delete p.dataset.al});
  }else{
    var ps=uniqP(r);if(!ps.length){status("Click inside a paragraph first.");return}
    var all=ps.every(function(p){return p.dataset.tag===k});
    ps.forEach(function(p){if(all)delete p.dataset.tag;else p.dataset.tag=k});
  }
  reflow(false);
}
// size and align buttons, shared by the format bar and the floating bar
var AL={l:"M2 3h12M2 7h8M2 11h12M2 15h8",c:"M2 3h12M4 7h8M2 11h12M4 15h8",r:"M2 3h12M6 7h8M2 11h12M6 15h8",j:"M2 3h12M2 7h12M2 11h12M2 15h12"},ALN={l:"left",c:"centre",r:"right",j:"justify"};
function tbtn(f,html,title){var b=document.createElement("button");b.dataset.f=f;b.title=title;b.setAttribute("aria-label",title);b.innerHTML=html;return b}
function addTools(box){
  box.appendChild(tbtn("z:-","A<small>−</small>","Smaller text"));box.appendChild(tbtn("z:+","A<small>+</small>","Bigger text"));
  Object.keys(AL).forEach(function(k){box.appendChild(tbtn("al:"+k,'<svg width="16" height="18" viewBox="0 0 16 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="'+AL[k]+'"/></svg>',"Align "+ALN[k]))});
}
addTools($("tools2"));
var ftb=$("ftb");
ftb.appendChild(tbtn("b","<b>B</b>","Bold"));ftb.appendChild(tbtn("i","<i>I</i>","Italic"));ftb.appendChild(tbtn("u","<u>U</u>","Underline"));addTools(ftb);
document.addEventListener("mousedown",function(e){if(e.target.closest&&e.target.closest("#fmtbar button,#ftb button"))e.preventDefault()});
document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("#fmtbar button[data-f],#ftb button[data-f]");if(b)doFmt(b.dataset.f)});
function placeFtb(){
  var s=window.getSelection();
  if(!s.rangeCount||s.isCollapsed){ftb.hidden=true;return}
  var r=s.getRangeAt(0),c=r.commonAncestorContainer;c=c.nodeType===3?c.parentNode:c;
  if(!(c.closest&&c.closest("#stage"))){ftb.hidden=true;return}
  var b=r.getBoundingClientRect();ftb.hidden=false;
  var w=ftb.offsetWidth,h=ftb.offsetHeight;
  ftb.style.left=Math.max(8,Math.min(innerWidth-w-8,b.left+b.width/2-w/2))+"px";
  ftb.style.top=Math.max(8,b.top-h-8)+"px";
}
var ftt;document.addEventListener("selectionchange",function(){clearTimeout(ftt);ftt=setTimeout(placeFtb,120)});
window.addEventListener("scroll",function(){if(!ftb.hidden)placeFtb()},true);

// ---- find and replace ----
$("repall").onclick=function(){
  ready(function(){
    var f=$("fnd").value;
    if(!f){status("Enter the text to find.");return}
    var n=text.split(f).length-1;
    if(!n){status("No matches for “"+f+"”.");return}
    text=text.split(f).join($("rep").value);$("txt").value=text;
    status("Replaced "+n+" match"+(n===1?"":"es")+".");render();save();
  });
};

// ---- export (clean copy of each page: no edit mode, no spell-check marks) ----
function snap(el,o){
  var box=document.createElement("div");box.style.cssText="position:fixed;left:-99999px;top:0;width:"+o.W+"px;height:"+o.H+"px";
  var cl=el.cloneNode(true);cl.style.transform="none";cl.style.filter="none";
  [].forEach.call(cl.querySelectorAll("[contenteditable]"),function(n){n.removeAttribute("contenteditable")});
  [].forEach.call(cl.querySelectorAll("*"),function(n){n.setAttribute("spellcheck","false")});
  // html2canvas ignores text-stroke, so draw the pen weight as a tight shadow instead
  [].forEach.call(cl.querySelectorAll(".w,.l,.tag"),function(n){
    var m=(n.style.webkitTextStroke||"").match(/[\d.]+/),w=m?+m[0]/2:(n.classList.contains("tag")?.3:0);
    if(w){n.style.webkitTextStroke="0";n.style.textShadow=w+"px 0 currentColor,-"+w+"px 0 currentColor"}
  });
  box.appendChild(cl);document.body.appendChild(box);
  return html2canvas(cl,{scale:2,backgroundColor:null,useCORS:true}).then(function(c){box.remove();return post(c,FILT[o.scan])},function(e){box.remove();throw e});
}
function each(fn){
  var o=lastO,chain=Promise.resolve();
  pages.forEach(function(p,i){chain=chain.then(function(){status("Rendering page "+(i+1)+" of "+pages.length+"…");return snap(p,o)}).then(function(c){return fn(c,i)})});
  return chain.then(function(){status("Done.")}).catch(function(e){status("Export failed: "+(e&&e.message||e))});
}
$("dlpdf").onclick=function(){ready(function(){
  if(!pages.length){status("Nothing to export yet.");return}
  var o=lastO,mm=function(px){return px*25.4/96},J=window.jspdf.jsPDF,doc=new J({unit:"mm",format:[mm(o.W),mm(o.H)],orientation:o.H>=o.W?"p":"l"});
  each(function(c,i){if(i)doc.addPage([mm(o.W),mm(o.H)]);doc.addImage(c.toDataURL("image/jpeg",.92),"JPEG",0,0,mm(o.W),mm(o.H))})
  .then(function(){try{doc.save("handwritten-notes.pdf")}catch(e){status("Your browser blocked the download. Try Print, then Save as PDF.")}});
})};
$("dlpng").onclick=function(){ready(function(){
  if(!pages.length){status("Nothing to export yet.");return}
  each(function(c,i){var a=document.createElement("a");a.download="notes-page-"+(i+1)+".png";a.href=c.toDataURL("image/png");a.click()});
})};
$("print").onclick=function(){ready(function(){try{window.print()}catch(e){status("Printing is blocked here. Download the PDF instead.")}})};
$("theme").onclick=function(){
  var r=document.documentElement,dark=r.getAttribute("data-theme")==="dark"||(r.getAttribute("data-theme")!=="light"&&matchMedia("(prefers-color-scheme:dark)").matches);
  r.setAttribute("data-theme",dark?"light":"dark");
};

// ---- sidebar polish ----
var UN={real:"0 to 10",inkvar:"0 to 10",tilt:"°, + rises",wander:"0 to 10",size:"px",lh:"px",ls:"px",ws:"px",rand:"0 to 10",bold:"px",mt:"px",ml:"px",lineoff:"px",shade:"0 to 100",symsize:"%"};
Object.keys(UN).forEach(function(k){var l=document.querySelector('label[for="'+k+'"]');if(l){var u=document.createElement("span");u.className="unit";u.textContent=" ("+UN[k]+")";l.appendChild(u)}});
[].forEach.call(document.querySelectorAll("aside fieldset"),function(f){
  var l=f.querySelector("legend");l.tabIndex=0;l.setAttribute("role","button");l.setAttribute("aria-expanded",String(!f.classList.contains("closed")));
  function t(){var c=f.classList.toggle("closed");l.setAttribute("aria-expanded",String(!c))}
  l.addEventListener("click",t);
  l.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();t()}});
});
$("txt").spellcheck=false;

// ---- settings, auto-save and drafts ----
function getS(){var s={ink:ink};IDS.forEach(function(i){var e=$(i);s[i]=e.type==="checkbox"?e.checked:e.value});return s}
function applyS(s){IDS.forEach(function(i){var e=$(i);if(e&&s[i]!==undefined){if(e.type==="checkbox")e.checked=s[i];else e.value=s[i]}});if(s.ink)setInk(s.ink)}
function save(){try{localStorage.setItem("LikhDenge:v2",JSON.stringify(getS()));localStorage.setItem("LikhDenge:text",text)}catch(e){}}
function drafts(){try{return JSON.parse(localStorage.getItem("LikhDenge:drafts")||"{}")}catch(e){return{}}}
function putDrafts(d){try{localStorage.setItem("LikhDenge:drafts",JSON.stringify(d))}catch(e){status("Couldn’t save the draft: browser storage is full or blocked.")}}
function listDrafts(sel){
  var d=drafts(),s=$("dsel");s.innerHTML="";
  Object.keys(d).sort(function(a,b){return d[b].ts-d[a].ts}).forEach(function(k){var o=document.createElement("option");o.value=k;o.textContent=k+" · "+new Date(d[k].ts).toLocaleDateString();s.appendChild(o)});
  if(sel)s.value=sel;
}
$("dsave").onclick=function(){ready(function(){
  var n=$("dname").value.trim()||"Untitled",d=drafts();
  d[n]={text:text,s:getS(),ts:Date.now()};putDrafts(d);listDrafts(n);status("Saved draft “"+n+"”.");
})};
$("dopen").onclick=function(){
  var k=$("dsel").value,d=drafts()[k];if(!d){status("No saved draft selected.");return}
  applyS(d.s||{});$("dname").value=k;setText(d.text,"Opened draft “"+k+"”.");
};
$("ddel").onclick=function(){
  var k=$("dsel").value,d=drafts();if(!d[k]){status("No saved draft selected.");return}
  delete d[k];putDrafts(d);listDrafts();status("Deleted draft “"+k+"”.");
};
$("reset").onclick=function(){try{localStorage.removeItem("LikhDenge:v2")}catch(e){}location.reload()};

text="Macroeconomics\n\n[Q] How does the knowledge of macroeconomics benefit the economic reality?\n\n[A] Macroeconomics is the **branch of economics** that studies the economy as a whole. It deals with ~~important issues~~ such as:\n\n- national income and inflation\n- unemployment and {c:#c62828}economic growth{/c}\n- __interest rates__ and international trade";
try{var s0=JSON.parse(localStorage.getItem("LikhDenge:v2")||"null");if(s0)applyS(s0);var t0=localStorage.getItem("LikhDenge:text");if(t0!==null)text=t0}catch(e){}
listDrafts();
$("txt").value=text;render();
})();
