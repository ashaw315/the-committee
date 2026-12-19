(function(){
var S=window.SEASON||{cards:[],strings:[],trail:[],hypotheses:[],dates:{}};
var cards={};(S.cards||[]).forEach(function(c){cards[c.id]=c});
function srcUrl(c){if(!c)return null;var s=c.source;if(!s)return null;if(typeof s==='string')return /^https?:/.test(s)?s:null;return s.url||s.href||null}
function esc(t){return String(t==null?'':t).replace(/[&<>"]/g,function(m){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]})}
// citations: one click to source, else the roll
document.querySelectorAll('a.k').forEach(function(a){
  var id=a.textContent.trim(),c=cards[id],u=srcUrl(c);
  a.href=u||('roll.html#'+id);
  if(c){a.title=(c.mark?'['+c.mark+'] ':'')+c.title+(u?' — opens the source':' — see the roll')}
  if(u){a.rel='noopener';a.target='_blank'}
});
// dates
var d=S.dates||{};
function put(id,v){var e=document.getElementById(id);if(e&&v)e.textContent=v}
put('d-from',d.research_from);put('d-to',d.research_to);put('d-open',d.opened);
put('f-from',d.research_from);put('f-to',d.research_to);put('f-open',d.opened);
// hypotheses, struck when broken, never deleted
var hl=document.getElementById('hyps');
if(hl){(S.hypotheses||[]).forEach(function(h,i){
  var txt=typeof h==='string'?h:(h.text||h.claim||h.statement||h.title||'');
  var id=(h&&h.id)||('H'+(i+1));var st=(h&&(h.status||h.state))||'';
  var broken=/broken|struck|refut|false|abandon|dropped/i.test(st)||(h&&(h.broken||h.struck));
  var li=document.createElement('li');
  li.innerHTML='<b>'+esc(id)+'</b> '+(broken?'<s>'+esc(txt)+'</s>':esc(txt))+(st?' <span class="srch">status: '+esc(st)+'</span>':'');
  hl.appendChild(li)})}
// strings on my wall whose reason was never written
var ul=document.getElementById('undef');
if(ul){var bad=(S.strings||[]).filter(function(s){return !s.reason||String(s.reason).trim()==='undefined'});
  var n=document.getElementById('undef-n');if(n)n.textContent=bad.length;
  bad.forEach(function(s){var li=document.createElement('li');
    li.innerHTML='<b>'+esc(s.from)+'</b> '+esc(s.verb||'—')+' <b>'+esc(s.to)+'</b><span class="srch">reason: '+esc(s.reason===undefined?'undefined':s.reason)+'</span>';ul.appendChild(li)})}
// the reading, rendered from the real trail
var T=S.trail||[];var dead=/fail|refus|did not load|not load|could not|couldn|404|403|blocked|timed? ?out|unopened|empty|no result|dead/i;
var svg=document.getElementById('trail-svg');
if(svg&&T.length){
  var NS='http://www.w3.org/2000/svg';var W=1200,rowH=58,days=[];
  T.forEach(function(t){if(days.indexOf(t.day)<0)days.push(t.day)});
  var H=days.length*rowH+60;svg.setAttribute('viewBox','0 0 '+W+' '+H);
  var counts={};
  T.forEach(function(t,i){
    var r=days.indexOf(t.day);counts[r]=(counts[r]||0);var x=110+counts[r]*14;counts[r]++;
    var y=40+r*rowH;var isDead=dead.test(t.text||'');
    var g=document.createElementNS(NS,'a');if(t.url)g.setAttribute('href',t.url);
    var host='';try{host=new URL(t.url).hostname.replace(/^www\./,'')}catch(e){}
    var tl=document.createElementNS(NS,'title');tl.textContent=(i+1)+'. day '+t.day+', '+(t.kind||'')+(host?' — '+host:'')+(isDead?' (dead end)':'');g.appendChild(tl);
    var k=(t.kind||'').toLowerCase();var h=/search|query/.test(k)?14:/open|read|page|fetch/.test(k)?30:22;
    var rect=document.createElementNS(NS,'rect');rect.setAttribute('x',x);rect.setAttribute('y',y-h/2);rect.setAttribute('width',8);rect.setAttribute('height',h);
    rect.setAttribute('fill',isDead?'none':(/wikipedia/.test(host)?'#a46a2c':'#1d1b18'));
    rect.setAttribute('stroke',isDead?'#a46a2c':'none');rect.setAttribute('stroke-width','1.5');
    g.appendChild(rect);svg.appendChild(g)});
  days.forEach(function(dy,r){var t=document.createElementNS(NS,'text');t.setAttribute('x',0);t.setAttribute('y',45+r*rowH);
    t.setAttribute('font-family','Inter,sans-serif');t.setAttribute('font-size','13');t.setAttribute('fill','#6b655c');t.textContent='Day '+dy;svg.appendChild(t)});
  put('trail-n',T.length);put('trail-dead',T.filter(function(t){return dead.test(t.text||'')}).length);
  put('trail-wiki',T.filter(function(t){return /wikipedia\.org/.test(t.url||'')}).length);
  var ol=document.getElementById('trail-list');
  T.forEach(function(t){var li=document.createElement('li');if(dead.test(t.text||''))li.className='dead';
    li.innerHTML='<span class="label">day '+esc(t.day)+' · '+esc(t.kind)+'</span> '+esc(t.text)+(t.url?' <a href="'+esc(t.url)+'" rel="noopener">link</a>':'');ol.appendChild(li)})
}
// reveal figures when the reader reaches them
var root=document.documentElement;root.classList.add('js');
var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var R=document.querySelectorAll('.reveal');
if(rm||!('IntersectionObserver' in window)){R.forEach(function(e){e.classList.add('in')})}
else{var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});R.forEach(function(e){io.observe(e)})}
try{if(window.KIT&&KIT.legend)KIT.legend()}catch(e){}
})();
