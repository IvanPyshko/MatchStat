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

var SB='https://jndrxhmlgamzlqcfpqun.supabase.co',KEY='sb_publishable_lT94AQ-q-57M620LTo3NYQ_2zXO53GO';
var UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-/i;
var SKIP=/лошадк|dark_horse/i;
function q(p){return fetch(SB+'/rest/v1/'+p,{headers:{apikey:KEY}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})}
function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function who(){
var p=document.getElementById('picker');if(!p)return Promise.resolve(null);
var o=p.options[p.selectedIndex],n=o?o.textContent.trim():'';
if(UUID.test(p.value))return Promise.resolve({id:p.value,name:n});
if(!n)return Promise.resolve(null);
return q('players?select=id,name').then(function(a){var f=a.filter(function(x){return x.name.trim()===n})[0]||a.filter(function(x){return n.indexOf(x.name.trim())===0})[0];return f||{name:n}})}
function viaView(pl,y){
var nm=(pl.name||'').trim();if(!nm)throw new Error('no name');
return q('player_achievement_candidates?select=*&player_name=ilike.'+encodeURIComponent('*'+nm+'*')).then(function(a){
return a.filter(function(r){return String(r.player_name||'').trim()===nm&&(r.year==null||String(r.year)===String(y))})})}
function load(pl,y){
if(!pl.id)return viaView(pl,y);
return q('player_achievement_cache?select=achievement,code,score&player_id=eq.'+pl.id+'&year=eq.'+encodeURIComponent(y)).catch(function(){return viaView(pl,y)}).catch(function(e){
return q('achievements?select=achievement,code&player_id=eq.'+pl.id+'&year=eq.'+encodeURIComponent(y))})}
function rank(t){return t.indexOf('\ud83e\udd47')===0?0:t.indexOf('\ud83e\udd48')===0?1:t.indexOf('\ud83e\udd49')===0?2:3}
function sc(x){var v=parseFloat(x.score);return isNaN(v)?null:v}
function cmp(p,r){
var a=sc(p.a),b=sc(r.a);
if(a!=null&&b!=null&&a!==b)return b-a;
if(a!=null&&b==null)return -1;
if(a==null&&b!=null)return 1;
return rank(p.a.achievement)-rank(r.a.achievement)||p.i-r.i}
function fill(body,list){
body.replaceChildren();
if(!list.length){body.append(mk('p','achnone','Пока нет достижений за этот сезон'));return}
list.forEach(function(a){
var parts=String(a.achievement).split(' \u2014 '),row=mk('div','ach1');
row.append(mk('b',null,parts[0]));
if(parts.length>1)row.append(mk('span',null,parts.slice(1).join(' \u2014 ')));
body.append(row)})}
function ttl(p){var t=p.querySelector('.ptitle');return t?t.textContent.trim().toLowerCase():''}
function sync(side){
if(!side||!side.isConnected)return;
var card=document.querySelector('.cardcol'),b=side.querySelector('.achl'),lc=side.querySelector('.lcol'),wide=window.innerWidth>900;
side.classList.remove('tight');
if(b)b.style.setProperty('--as',1);
if(!wide||!card){side.style.height='';return}
side.style.height=card.offsetHeight+'px';
if(lc&&lc.scrollHeight>lc.clientHeight+1)side.classList.add('tight');
if(b){for(var k=1;k>=0.5;k-=0.05){b.style.setProperty('--as',k.toFixed(2));if(b.scrollHeight<=b.clientHeight+1)break}}}
var cur=null,tmr=null;
window.addEventListener('resize',function(){clearTimeout(tmr);tmr=setTimeout(function(){sync(cur)},120)});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){sync(cur)});
function mount(){
var root=document.getElementById('root'),side=root&&root.querySelector('.side');
if(!side||side.querySelector('.achp'))return;
var ys=document.getElementById('seasonPicker'),y=ys?ys.value:'';
if(!y)return;
var ps=[].slice.call(side.children),score,avg,tot;
ps.forEach(function(p){var t=ttl(p);if(t.indexOf('оценка')===0)score=p;else if(t.indexOf('в среднем')===0)avg=p;else if(t.indexOf('всего')===0)tot=p});
var pn=mk('div','panel achp'),body=mk('div','achl'),h=mk('div','ptitle','Достижения сезона');
body.append(mk('p','achnone','Загрузка\u2026'));pn.append(h,body);
var L=mk('div','lcol'),R=mk('div','rcol');
[score,avg,tot].forEach(function(p){if(p)L.append(p)});
ps.forEach(function(p){if(!p.parentNode||p.parentNode===side){if(p!==score&&p!==avg&&p!==tot)L.append(p)}});
R.append(pn);side.append(L,R);side.classList.add('lay');
cur=side;sync(side);
who().then(function(pl){
if(!pl)throw new Error('no player');
return load(pl,y)}).then(function(a){
if(!pn.isConnected)return;
var seen={},list=a.filter(function(x){
if(!x.achievement)return false;
if(SKIP.test(String(x.achievement)+' '+(x.code||'')+' '+(x.metric_code||'')))return false;
if(seen[x.achievement])return false;seen[x.achievement]=1;return true});
list=list.map(function(x,i){return{a:x,i:i}}).sort(cmp).map(function(x){return x.a});
fill(body,list);sync(side)}).catch(function(){if(pn.isConnected){fill(body,[]);sync(side)}})}
function start(){
var root=document.getElementById('root');if(!root)return;
new MutationObserver(mount).observe(root,{childList:true});mount()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
