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
function q(p){return fetch(SB+'/rest/v1/'+p,{headers:{apikey:KEY}}).then(function(r){if(!r.ok)throw new Error(r.status);return r.json()})}
function mk(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function playerId(){
var p=document.getElementById('picker');if(!p)return Promise.resolve(null);
if(UUID.test(p.value))return Promise.resolve(p.value);
var o=p.options[p.selectedIndex],n=o?o.textContent.trim():'';if(!n)return Promise.resolve(null);
return q('players?select=id,name').then(function(a){var f=a.filter(function(x){return x.name.trim()===n})[0]||a.filter(function(x){return n.indexOf(x.name.trim())===0})[0];return f?f.id:null})}
function rank(t){return t.indexOf('\ud83e\udd47')===0?0:t.indexOf('\ud83e\udd48')===0?1:t.indexOf('\ud83e\udd49')===0?2:3}
function fill(body,list){
body.replaceChildren();
if(!list.length){body.append(mk('p','achnone','Пока нет достижений за этот сезон'));return}
list.forEach(function(a){
var parts=String(a.achievement).split(' \u2014 '),row=mk('div','ach1');
row.append(mk('b',null,parts[0]));
if(parts.length>1)row.append(mk('span',null,parts.slice(1).join(' \u2014 ')));
body.append(row)})}
function mount(){
var root=document.getElementById('root'),side=root&&root.querySelector('.side');
if(!side||side.querySelector('.achp'))return;
var ys=document.getElementById('seasonPicker'),y=ys?ys.value:'';
if(!y)return;
var pn=mk('div','panel achp'),body=mk('div','achl'),ttl=mk('div','ptitle','Достижения сезона');
body.append(mk('p','achnone','Загрузка\u2026'));pn.append(ttl,body);
side.insertBefore(pn,side.lastElementChild);side.classList.add('has-ach');
playerId().then(function(id){
if(!id)throw new Error('no id');
return q('achievements?select=achievement,code,created_at&player_id=eq.'+id+'&year=eq.'+encodeURIComponent(y)+'&order=created_at')}).then(function(a){
if(!pn.isConnected)return;
var list=a.filter(function(x){return x.achievement&&x.code!=='hero_match'&&String(x.achievement).indexOf('\u0413\u0435\u0440\u043e\u0439 \u043c\u0430\u0442\u0447\u0430')<0});
list=list.map(function(x,i){return{a:x,i:i}}).sort(function(p,r){return rank(p.a.achievement)-rank(r.a.achievement)||p.i-r.i}).map(function(x){return x.a});
fill(body,list)}).catch(function(){if(pn.isConnected)fill(body,[])})}
function start(){
var root=document.getElementById('root');if(!root)return;
new MutationObserver(mount).observe(root,{childList:true});mount()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
