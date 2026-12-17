(function(){
var s=document.currentScript,mode=(s&&s.dataset.mode)||'dim',pick=+((s&&s.dataset.pick)||0);
var mobile=matchMedia('(max-width:820px), (pointer:coarse) and (orientation:portrait)').matches;
var small=['bgsmall1.jpg','bgsmall2.jpg','bgsmall3.jpg','bgsmall4.jpg','bgsmall5.jpg','bgsmall6.jpg','bgsmall7.jpg','bgsmall8.jpg','bgsmall9.jpg'];
var big=[
{src:'assets/bg/bg1.JPG',o:'50% 0%',s:1.05},
{src:'assets/bg/bg2.JPG',o:'50% 50%',s:1.12},
{src:'assets/bg/bg3.JPG',o:'50% 50%',s:1.12},
{src:'assets/bg/bg4.JPG',o:'50% 50%',s:1.12},
{src:'assets/bg/bg5.JPG',o:'50% 50%',s:1.12}];
var imgs=mobile?small.map(function(f){return{src:'assets/bg/'+f,o:'50% 50%',s:1}}):big;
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
document.body.prepend(bg,grain);
if(list.length>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches){setInterval(function(){if(!document.hidden)next()},7000)}
})();
