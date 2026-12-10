(function(){
var S=window.SEASON||{};var cards=S.cards||[];var trail=S.trail||[];
function byId(id){for(var i=0;i<cards.length;i++)if(cards[i].id===id)return cards[i];return null}
function findQ(q){var p=q.split('&');for(var i=0;i<cards.length;i++){var c=cards[i],t=(c.title||'')+' '+(c.fact||'');var ok=true;for(var j=0;j<p.length;j++){if(!new RegExp(p[j],'i').test(t)){ok=false;break}}if(ok)return c}return null}
function srcUrl(c){if(!c)return 'roll.html';var s=c.source;if(s&&typeof s==='object')s=s.url||s.href||'';if(typeof s==='string'){var m=s.match(/https?:\/\/[^\s)]+/);if(m)return m[0]}return 'roll.html'}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(ch){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]})}
var d=S.dates||{};
document.querySelectorAll('[data-date]').forEach(function(el){var k=el.getAttribute('data-date');if(d[k])el.textContent=d[k]});
document.querySelectorAll('a.src').forEach(function(a){var c=a.dataset.card?byId(a.dataset.card):findQ(a.dataset.q||'^$');a.href=srcUrl(c);a.textContent=c?c.id:'roll';if(c)a.title=(c.title||'')+' (opens the source)';else a.title='No card matched; see the plain roll'});
var btn=document.getElementById('sortbtn'),rowv=document.getElementById('rowview'),sortv=document.getElementById('sortview');
if(btn){btn.addEventListener('click',function(){var on=btn.getAttribute('aria-pressed')!=='true';btn.setAttribute('aria-pressed',on);rowv.hidden=on;sortv.hidden=!on;var v=on?sortv:rowv;v.classList.remove('fade');void v.offsetWidth;v.classList.add('fade');btn.textContent=on?'Put the row back in checklist order':'Sort the row by who supplied each part'})}
var minis=document.querySelectorAll('.mini [data-f]');
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){var f=e.target.id;minis.forEach(function(m){m.classList.toggle('on',m.getAttribute('data-f')===f)})}})},{rootMargin:'-40% 0px -55% 0px'});document.querySelectorAll('.note').forEach(function(n){io.observe(n)})}
var pl=document.getElementById('provlog');
if(pl){var hits=trail.filter(function(t){return /provenance/i.test(t.text||'')});
 pl.innerHTML=hits.length?hits.map(function(t){var tx=t.text||'';return '<li>Day '+esc(t.day)+' · '+esc(t.kind||'')+' · '+esc(tx.slice(0,150))+(tx.length>150?'…':'')+(t.url?' <a href="'+esc(t.url)+'">page</a>':'')+'</li>'}).join(''):'<li>No trail entry mentions the tab; see the roll.</li>';
 var n=document.getElementById('provn');if(n)n.textContent=hits.length}
var hl=document.getElementById('hyps'),H=S.hypotheses||[];
if(hl){hl.innerHTML=H.map(function(h){if(typeof h==='string')return '<li>'+esc(h)+'</li>';var t=h.text||h.hypothesis||h.claim||h.title||JSON.stringify(h);var st=String(h.status||h.state||'');var broken=h.broken||h.struck||/broken|struck|reject|false|fail/i.test(st);return '<li>'+(broken?'<s>'+esc(t)+'</s>':esc(t))+(st?' <span class="lab">'+esc(st)+'</span>':'')+'</li>'}).join('')||'<li>No hypotheses in the data.</li>'}
var cc=document.getElementById('ncards');if(cc)cc.textContent=cards.length;
var tc=document.getElementById('ntrail');if(tc)tc.textContent=trail.length;
})();
