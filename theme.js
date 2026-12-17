(function(){
var s=document.currentScript,mode=(s&&s.dataset.mode)||'dim',pick=+((s&&s.dataset.pick)||0);
var mobile=matchMedia('(max-width:820px), (pointer:coarse) and (orientation:portrait)').matches;
var small=['bgsmall1.jpg','bgsmall2.jpg','bgsmall3.jpg','bgsmall4.jpg','bgsmall5.jpg','bgsmall6.jpg','bgsmall7.jpg','bgsmall8.jpg','bgsmall9.jpg'];
var big=['bgbig1.jpg','bgbig2.jpg','bgbig3.jpg','bgbig4.jpg','bgbig6.jpg','bgbig8.jpg'];
var imgs=(mobile?small:big).map(function(f){return{src:'assets/bg/'+f,o:'50% 50%',s:1}});
var list=mode==='hero'?imgs:[imgs[pick%imgs.length]];
if(/Firefox\//.test(navigator.userAgent)){var ff=document.createElement('style');
ff.textContent='.bg img{inset:auto!important;left:-4%!important;top:-4%!important;width:108%!important;height:108%!important;transform:translate3d(0,0,0) scale(calc(var(--s,1)/1.08))!important;will-change:transform,opacity!important}.bg img.on{transform:translate3d(0,0,0) scale(var(--s,1))!important}';
document.head.append(ff)}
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
var q=p.toString();return 'main.html'+(q?'?'+q:'')}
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
if(list.length>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches){setInterval(function(){if(!document.hidden)next()},7000)}
})();
