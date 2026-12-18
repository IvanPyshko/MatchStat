(function(){
var s=document.currentScript,mode=(s&&s.dataset.mode)||'dim',pick=+((s&&s.dataset.pick)||0);
var mobile=matchMedia('(max-width:820px), (pointer:coarse) and (orientation:portrait)').matches;
var small=['bgsmall1.jpg','bgsmall2.jpg','bgsmall3.jpg','bgsmall4.jpg','bgsmall5.jpg','bgsmall6.jpg','bgsmall7.jpg','bgsmall8.jpg','bgsmall9.jpg'];
var big=['bgbig1.jpg','bgbig2.jpg','bgbig3.jpg','bgbig4.jpg','bgbig6.jpg','bgbig8.jpg'];
var imgs=(mobile?small:big).map(function(f){return{src:'assets/bg/'+f,o:'50% 50%',s:1}});
var list=mode==='hero'?imgs:[imgs[pick%imgs.length]];
var bg=document.createElement('div');bg.className='bg '+mode;
var grain=document.createElement('div');grain.className='grain';
var els=list.map(function(m,i){var im=new Image();im.alt='';im.decoding='async';
im.style.setProperty('--o',m.o);im.style.setProperty('--s',m.s);
im.onerror=function(){im.remove()};
im.onload=function(){if(!bg.querySelector('.on'))next()};
if(i===0)im.src=m.src;else addEventListener('load',function(){im.src=m.src},{once:true});
bg.append(im);return im});
var k=-1;
function next(){var live=els.filter(function(e){return e.isConnected&&e.complete&&e.naturalWidth});if(!live.length)return;k=(k+1)%live.length;live.forEach(function(e,j){e.classList.toggle('on',j===k)})}

function homeLink(){
var qs=new URLSearchParams(location.search),p=new URLSearchParams();
var se=qs.get('season')||qs.get('year')||localStorage.getItem('season'),k=qs.get('k');
if(se)p.set('season',se);if(k)p.set('k',k);
var q=p.toString();return 'index.html'+(q?'?'+q:'')}
function wireLogo(){
if(document.getElementById('bRes'))return;
var el=document.querySelector('.brand-mark,.brand .logo,.logo');
if(!el||el.closest('a'))return;
el.style.cursor='pointer';el.setAttribute('role','link');el.setAttribute('tabindex','0');el.setAttribute('aria-label','На главную');
function go(){location.href=homeLink()}
el.addEventListener('click',go);
el.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wireLogo);else wireLogo();
document.body.prepend(bg,grain);
if(/Firefox\//.test(navigator.userAgent)){(function(){
var st=document.createElement('style');st.textContent='.bg img{display:none!important}.bg canvas{position:absolute;inset:0;width:100%;height:100%}';document.head.append(st);
var cv=document.createElement('canvas'),cx=cv.getContext('2d',{alpha:false});bg.prepend(cv);
var W=0,H=0,S=new Map(),FADE=1800,ZOOM=16000,still=matchMedia('(prefers-reduced-motion:reduce)').matches;
function size(){var d=window.devicePixelRatio||1;W=Math.round(innerWidth*d);H=Math.round(innerHeight*d);cv.width=W;cv.height=H}
size();addEventListener('resize',size);
function ease(x){return x<0?0:x>1?1:x}
function frame(t){
requestAnimationFrame(frame);if(document.hidden)return;
cx.fillStyle='#07120d';cx.fillRect(0,0,W,H);cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
els.forEach(function(im){
if(!im.complete||!im.naturalWidth)return;
var s=S.get(im);if(!s){s={on:false,start:0,off:-1e9,z:0,a:0};S.set(im,s)}
var on=im.classList.contains('on');
if(on&&!s.on){s.on=true;s.start=t;s.a0=s.a}
if(!on&&s.on){s.on=false;s.off=t;s.a0=s.a}
if(s.on){s.z=still?0:ease((t-s.start)/ZOOM);s.a=s.a0+(1-s.a0)*ease((t-s.start)/FADE)}
else if(s.off>-1e8){s.a=s.a0*(1-ease((t-s.off)/FADE))}
if(s.a<=0.001)return;
var sc=(+im.style.getPropertyValue('--s')||1)*(1+0.08*s.z);
var k=Math.max(W/im.naturalWidth,H/im.naturalHeight)*sc,dw=im.naturalWidth*k,dh=im.naturalHeight*k;
cx.globalAlpha=s.a;cx.drawImage(im,(W-dw)/2,(H-dh)/2,dw,dh)});
cx.globalAlpha=1}
requestAnimationFrame(frame)})()}

if(list.length>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches){setInterval(function(){if(!document.hidden)next()},7000)}
})();
