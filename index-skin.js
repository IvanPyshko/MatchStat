(function(){
var l=document.createElement('link');l.rel='stylesheet';l.href='index-skin.css';document.head.append(l);
var s=document.createElement('script');s.src='theme.js';s.dataset.mode='hero';document.body.append(s);
var st=document.createElement('style');
st.textContent='.hint .tip::after{left:var(--ax,50%)!important}.hint .tip[data-pos="down"]::after{top:auto!important;bottom:100%!important;border-top-color:transparent!important;border-bottom-color:rgba(10,24,17,.92)!important}';
document.head.append(st);
function place(h){
var t=h.querySelector('.tip');if(!t)return;
var m=10,vw=document.documentElement.clientWidth,x=t.style;
x.width='max-content';x.maxWidth=Math.min(260,vw-2*m)+'px';x.minWidth='0';x.transform='none';x.right='auto';x.bottom='auto';x.left='0px';x.top='0px';
var hr=h.getBoundingClientRect(),tw=t.offsetWidth,th=t.offsetHeight,cx=hr.left+hr.width/2;
var left=Math.max(m,Math.min(cx-tw/2,vw-tw-m));
var up=hr.top-th-10>=m;
x.left=(left-hr.left)+'px';
x.top=(up?-(th+8):(hr.height+8))+'px';
t.dataset.pos=up?'up':'down';
x.setProperty('--ax',Math.max(10,Math.min(tw-10,cx-left))+'px');
}
document.addEventListener('mouseover',function(e){var h=e.target.closest&&e.target.closest('.hint');if(h)place(h)});
document.addEventListener('click',function(e){var h=e.target.closest&&e.target.closest('.hint');if(h)setTimeout(function(){place(h)},0)});
})();
