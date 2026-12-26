(function(){
var S=window.SEASON||{cards:[],trail:[],dates:{},hypotheses:[]};
var $=function(q,r){return (r||document).querySelector(q)};
var $$=function(q,r){return Array.prototype.slice.call((r||document).querySelectorAll(q))};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
var d=S.dates||{};
$$('[data-date]').forEach(function(el){el.textContent=d[el.dataset.date]||'—'});
var byId={};(S.cards||[]).forEach(function(c){byId[c.id]=c});
function srcOf(c){var s=c&&c.source;if(!s)return 'roll.html#'+(c?c.id:'');if(typeof s==='string')return /^https?:/.test(s)?s:'roll.html#'+c.id;return s.url||s.href||('roll.html#'+c.id)}
$$('a.k').forEach(function(a){var id=a.dataset.k,c=byId[id];a.textContent=id;
 if(c){a.href=srcOf(c);a.title=c.title+' ('+c.mark+')';a.classList.add(c.mark);a.rel='noopener'}else{a.href='roll.html'}});
var T=(S.trail||[]).map(function(t,i){var s=((t.kind||'')+' '+(t.text||'')).toLowerCase(),k;
 if(/fail|error|could not|couldn't|did not open|not open|404|403|timeout|timed out|blocked|unreachable|refused|empty result|no result/.test(s))k='fail';
 else if(/search|snippet|result/.test(s))k='search';
 else if(/jump/.test(s))k='jump';
 else if(t.url)k='open';else k='note';
 return {day:t.day,kind:t.kind,text:t.text||'',url:t.url||'',i:i,k:k}});
var tc=$('#trail-count');if(tc)tc.textContent=T.length;
var counts={open:0,search:0,fail:0,jump:0,note:0};T.forEach(function(t){counts[t.k]++});
$$('[data-count]').forEach(function(el){el.textContent=counts[el.dataset.count]});
var days=[];T.forEach(function(t){var dd=t.day||0;if(days.indexOf(dd)<0)days.push(dd)});days.sort(function(a,b){return a-b});
var W=1000,cols=25,cw=36,ch=30,x0=90,y=26,pos=[],parts=[];
days.forEach(function(dd){var list=T.filter(function(t){return (t.day||0)===dd});
 parts.push('<text x="0" y="'+(y+4)+'" font-size="13" fill="#5d554a">DAY '+esc(dd)+'</text><line x1="'+(x0-14)+'" y1="'+(y-14)+'" x2="'+W+'" y2="'+(y-14)+'" stroke="#c9bda6"/>');
 list.forEach(function(t,j){pos[t.i]=[x0+(j%cols)*cw+8,y+Math.floor(j/cols)*ch]});
 y+=Math.ceil(list.length/cols)*ch+22});
var H=y;
var thread=T.length?'M'+T.map(function(t){return pos[t.i].join(',')}).join(' L'):'';
var nodes=T.map(function(t){var p=pos[t.i],sh;
 if(t.k==='open')sh='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="6" fill="#1c1813" stroke="#1c1813"/>';
 else if(t.k==='search')sh='<circle cx="'+p[0]+'" cy="'+p[1]+'" r="6" fill="#f2ead9" stroke="#1c1813" stroke-width="1.5"/>';
 else if(t.k==='fail')sh='<rect x="'+(p[0]-7)+'" y="'+(p[1]-7)+'" width="14" height="14" fill="#f2ead9" stroke="#5d554a" stroke-width="1.4" stroke-dasharray="3 2"/>';
 else if(t.k==='jump')sh='<path class="d" d="M'+p[0]+' '+(p[1]-8)+' l8 8 l-8 8 l-8 -8z" fill="#1c1813" stroke="#1c1813"/>';
 else sh='<path class="d" d="M'+(p[0]-6)+' '+p[1]+' h12" stroke="#1c1813" stroke-width="2"/>';
 var inner='<g class="n" data-i="'+t.i+'"><rect x="'+(p[0]-16)+'" y="'+(p[1]-14)+'" width="32" height="28" fill="transparent" stroke="none"/>'+sh+'</g>';
 return t.url?'<a href="'+esc(t.url)+'" tabindex="-1" rel="noopener">'+inner+'</a>':inner}).join('');
var svg=$('#trail');
if(svg){svg.setAttribute('viewBox','0 0 '+W+' '+H);
 svg.innerHTML=parts.join('')+'<path d="'+thread+'" fill="none" stroke="#1c1813" stroke-width=".8" opacity=".35"/>'+nodes;}
var KN={open:'page opened',search:'search result only',fail:'did not open',jump:'jump',note:'note'};
var ro=$('#readout'),cur=-1;
function show(i){var t=T[i];if(!t)return;cur=i;$$('#trail .n.cur').forEach(function(n){n.classList.remove('cur')});
 var n=$('#trail .n[data-i="'+i+'"]');if(n)n.classList.add('cur');
 ro.innerHTML='<span class="lab">'+(i+1)+' / '+T.length+' · day '+esc(t.day)+' · '+KN[t.k]+'</span>'+esc(t.text)+(t.url?' <a href="'+esc(t.url)+'" rel="noopener">source</a>':'')}
if(svg){svg.addEventListener('mouseover',function(e){var g=e.target.closest&&e.target.closest('.n');if(g)show(+g.dataset.i)});
 svg.addEventListener('focus',function(){if(cur<0)show(0)});
 svg.addEventListener('keydown',function(e){var k=e.key;
  if(k==='ArrowRight'||k==='ArrowDown'){show(Math.min(T.length-1,cur+1));e.preventDefault()}
  else if(k==='ArrowLeft'||k==='ArrowUp'){show(Math.max(0,cur-1));e.preventDefault()}
  else if(k==='Home'){show(0);e.preventDefault()}else if(k==='End'){show(T.length-1);e.preventDefault()}
  else if(k==='Enter'&&T[cur]&&T[cur].url){window.open(T[cur].url,'_blank','noopener')}});}
var RX={
 record:/63064|1948\.264|auti/i,
 tepo:/te po|1948\.253|stratis|lichtenhan/i,
 study:/daher|oleoresin|table 1|ftir|2018/i,
 pine:/pine|sanguinet|landes|rosin|r[ée]sine|turpent|gemm/i,
 pola:/pola|1921|copenhag|cato|nga\.gov|1924\.1197/i,
 against:/59\.2|59\.1|1948\.261|figure list|snippet/i};
function hi(key){if(!svg)return;var n=0;
 $$('#trail .n').forEach(function(g){var t=T[+g.dataset.i],on=false;
  if(key==='fail')on=t.k==='fail';else if(RX[key])on=RX[key].test(t.text+' '+t.url);
  g.classList.toggle('hi',on);if(on)n++});
 svg.classList.toggle('dim',key!=='all');
 var hc=$('#hi-count');if(hc)hc.textContent=key==='all'?('All '+T.length+' steps of the log, in the order met.'):(n+' of '+T.length+' steps touch the passage beside it (my count, made).')}
var steps=$$('.step');
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)hi(e.target.dataset.hl)})},{rootMargin:'-45% 0px -45% 0px'});steps.forEach(function(s){io.observe(s)})}
hi('all');
var ol=$('#trail-list');if(ol)ol.innerHTML=T.map(function(t){return '<li>Day '+esc(t.day)+' · '+KN[t.k]+' · '+esc(t.text)+(t.url?' <a href="'+esc(t.url)+'" rel="noopener">source</a>':'')+'</li>'}).join('');
var lg=$('#hyp');if(lg){lg.innerHTML=(S.hypotheses||[]).map(function(h){if(typeof h==='string')h={text:h};
 var txt=h.text||h.statement||h.claim||h.title||JSON.stringify(h),st=String(h.status||h.state||'');
 var broken=/broken|struck|reject|false|abandon|dropped|withdrawn|refuted/i.test(st)||h.broken||h.struck;
 return '<li><span class="lab">'+esc(h.id||'')+' '+esc(st)+(h.day?' · day '+esc(h.day):'')+'</span><br>'+(broken?'<s>'+esc(txt)+'</s>':esc(txt))+'</li>'}).join('')}
})();
