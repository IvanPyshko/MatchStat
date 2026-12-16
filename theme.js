(function(){
var s=document.currentScript,mode=(s&&s.dataset.mode)||'dim',pick=+((s&&s.dataset.pick)||0);
var imgs=[
{src:'assets/bg/bg1.jpg',o:'50% 0%',s:1.6},
{src:'assets/bg/bg2.jpg',o:'50% 100%',s:1.45},
{src:'assets/bg/bg3.jpg',o:'50% 100%',s:1.45},
{src:'assets/bg/bg4.jpg',o:'50% 0%',s:1.25},
{src:'assets/bg/bg5.jpg',o:'50% 100%',s:1.45}];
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
