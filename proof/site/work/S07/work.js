(function(){
"use strict";
var S=window.SEASON||{},cards=S.cards||[],trail=S.trail||[],ROWS=null;
var reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function fmt(n){return n==null?'':Number(n).toLocaleString('en-US',{maximumFractionDigits:2})}

var d=S.dates||{};
$$('[data-date]').forEach(function(e){var k=e.getAttribute('data-date');
 if(k==='research') e.textContent=(d.research_from||'?')+' to '+(d.research_to||'?');
 if(k==='opened') e.textContent=d.opened||'?';});
try{var ld=$('#ld'),o=JSON.parse(ld.textContent);o.dateCreated=d.opened;o.temporalCoverage=(d.research_from||'')+'/'+(d.research_to||'');ld.textContent=JSON.stringify(o)}catch(e){}

function srcUrl(c){if(!c)return'roll.html';var s=c.source;if(s&&typeof s==='object')s=s.url||s.href||'';
 if(typeof s==='string'){var m=s.match(/https?:\/\/[^\s)"']+/);if(m)return m[0].replace(/[.,;]+$/,'')}return'roll.html'}
function findCard(q){var w=q.toLowerCase().split('|');return cards.filter(function(c){var t=((c.title||'')+' '+(c.fact||'')).toLowerCase();return w.every(function(x){return t.indexOf(x)>-1})})[0]}
$$('a.src').forEach(function(a){
 if(a.getAttribute('href'))return;
 var id=a.getAttribute('data-card'),c=id?cards.filter(function(x){return x.id===id})[0]:findCard(a.getAttribute('data-find')||'');
 if(c){a.href=srcUrl(c);a.textContent=c.id;a.title=(c.title||'')+' (opens the source)'}
 else{a.href='roll.html';a.textContent='roll';a.title='Not matched to a card here; see the plain list of sources'}});

$$('.gap[data-trail]').forEach(function(g){
 var words=g.getAttribute('data-trail').toLowerCase().split('|'),box=$('.log',g);
 var hits=trail.filter(function(t){var s=((t.text||'')+' '+(t.url||'')).toLowerCase();return words.some(function(w){return s.indexOf(w)>-1})}).slice(0,3);
 if(!hits.length){box.innerHTML='No entry for this search was found in the trail log.';return}
 box.innerHTML='From the trail log:<br>'+hits.map(function(t){var tx=esc(String(t.text||'').slice(0,160));
  return 'Day '+esc(t.day)+' · '+esc(t.kind||'')+': '+(t.url?'<a href="'+esc(t.url)+'">'+tx+'</a>':tx)}).join('<br>')});

var hy=$('#hyps');
if(hy&&S.hypotheses){var H=Array.isArray(S.hypotheses)?S.hypotheses:Object.keys(S.hypotheses).map(function(k){return S.hypotheses[k]});
 hy.innerHTML=H.map(function(h){var t=typeof h==='string'?h:(h.text||h.hypothesis||h.claim||h.title||JSON.stringify(h));
  var st=typeof h==='object'?String(h.status||h.state||''):'';var broken=/broke|struck|reject|false|fail/i.test(st);
  return '<li>'+(broken?'<del>'+esc(t)+'</del>':esc(t))+(st?' <span style="color:var(--grey)">('+esc(st)+')</span>':'')+'</li>'}).join('')}
var ab=$('#abs');
if(ab){var A=cards.filter(function(c){return c.mark==='absence'});
 ab.innerHTML=A.map(function(c){return '<li><span class="m" data-m="absence">absence</span><a href="'+esc(srcUrl(c))+'">'+esc(c.id)+'</a> '+esc(c.title||'')+'</li>'}).join('')||'<li>None in the data.</li>';
 $('#abs-n').textContent=A.length;}
var nc=$('#card-n');if(nc)nc.textContent=cards.length;

function isNum(v){return v!==null&&v!==''&&typeof v!=='object'&&isFinite(Number(v))}
function isRow(x){return x&&typeof x==='object'&&!Array.isArray(x)&&('question' in x||'equipment_category' in x||'region' in x||'unit' in x)}
function findRows(x,depth){depth=depth||0;if(depth>5||x==null)return null;
 if(typeof x==='string'){var t=x.trim();
  if(t[0]==='['||t[0]==='{'){try{return findRows(JSON.parse(t),depth+1)}catch(e){}}
  var objs=t.match(/\{[^{}]*\}/g);if(objs){var out=[];objs.forEach(function(s){try{var o=JSON.parse(s);if(isRow(o))out.push(o)}catch(e){}});if(out.length)return out}
  return null}
 if(Array.isArray(x)){var r=x.filter(isRow);if(r.length&&r.length>=x.length/2)return r;
  for(var i=0;i<x.length;i++){var f=findRows(x[i],depth+1);if(f)return f}return null}
 if(typeof x==='object'){for(var k in x){var g=findRows(x[k],depth+1);if(g)return g}}
 return null}
function getText(u){return new Promise(function(res,rej){
 if(window.fetch){fetch(u).then(function(r){if(!r.ok)throw 0;return r.text()}).then(res).catch(function(){xhr()})}else xhr();
 function xhr(){try{var q=new XMLHttpRequest();q.open('GET',u);q.onload=function(){(q.status===200||q.status===0)&&q.responseText?res(q.responseText):rej()};q.onerror=rej;q.send()}catch(e){rej()}}})}
function load(){var alt=findRows(S.roll&&S.roll.primary)||findRows(S.roll)||null;
 return getText('https://pub-694ac2c4a8eb4f54a51142f7cbef7b32.r2.dev/S07/media/DT01.json').then(function(t){var r=findRows(t);if(!r)throw 0;return (alt&&alt.length>r.length)?alt:r}).catch(function(){return alt})}

load().then(function(rows){
 if(!rows||!rows.length){$$('.needrows').forEach(function(e){e.insertAdjacentHTML('afterbegin','<p class="unk">The exported rows could not be loaded in this browser. They are at <a href="https://pub-694ac2c4a8eb4f54a51142f7cbef7b32.r2.dev/S07/media/DT01.json">media/DT01.json</a>.</p>')});return}
 ROWS=rows;
 var keys=[];rows.forEach(function(r){Object.keys(r).forEach(function(k){if(keys.indexOf(k)<0)keys.push(k)})});
 var num=keys.filter(function(k){return rows.every(function(r){return !(k in r)||isNum(r[k])})});
 plate1(rows,num);plate2(rows,num);record(rows,keys);
 $$('.loadnote').forEach(function(e){e.textContent=rows.length===40?'':' Only '+rows.length+' of the 40 rows reached this browser; what is drawn and computed here covers those '+rows.length+' alone.'});
});

function plate1(rows,num){
 var cs=18,L=34,T=150,W=L+num.length*cs+120,Hh=T+rows.length*cs+8,o=[],cN=0,cZ=0,cM=0;
 o.push('<svg viewBox="0 0 '+W+' '+Hh+'" role="img" aria-labelledby="p1t p1d" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMin meet" overflow="hidden">');
 o.push('<title id="p1t">Plate 1: the numeric fields of the exported rows</title><desc id="p1d"></desc>');
 rows.forEach(function(r,i){var reg=String(r.region||'')+' '+String(r.segment||'');o.push('<rect class="band" data-r="'+esc(reg)+'" x="0" y="'+(T+i*cs)+'" width="'+(L+num.length*cs)+'" height="'+cs+'"/>');
  o.push('<text class="lab" x="'+(L-8)+'" y="'+(T+i*cs+cs/2+3)+'" text-anchor="end">'+(i+1)+'</text>')});
 num.forEach(function(k,j){var x=L+j*cs+cs/2;
  o.push('<g data-key="'+esc(k)+'"><text class="lab" x="'+x+'" y="'+(T-8)+'" transform="rotate(-60 '+x+' '+(T-8)+')">'+esc(k.replace(/_/g,' '))+'</text>');
  rows.forEach(function(r,i){var y=T+i*cs+cs/2;
   if(!(k in r)){cM++;o.push('<rect class="miss" x="'+(x-5)+'" y="'+(y-5)+'" width="10" height="10"><title>row '+(i+1)+', '+esc(k)+': key absent</title></rect>')}
   else if(Number(r[k])===0){cZ++;o.push('<circle class="zero" cx="'+x+'" cy="'+y+'" r="5"><title>row '+(i+1)+', '+esc(k)+': 0</title></circle>')}
   else{cN++;o.push('<circle class="num" cx="'+x+'" cy="'+y+'" r="4"><title>row '+(i+1)+', '+esc(k)+': '+esc(r[k])+'</title></circle>')}});
  o.push('</g>')});
 o.push('</svg>');
 var host=$('#p1svg');host.innerHTML=o.join('');
 var alt='A grid drawn from the export: '+rows.length+' rows down, '+num.length+' numeric fields across. Of '+(cN+cZ+cM)+' cells, '+cN+' are non-zero numbers (solid dots), '+cZ+' are zeros (red rings) and '+cM+' are keys missing from the row (dashed squares). The two respondent columns and most of the end-use columns are solid; the site, share, category and error columns are red rings from top to bottom; the dashed squares gather in a few rows.';
 $('#p1d').textContent=alt;$('#plate-1').setAttribute('data-alt',alt);
 var svg=$('svg',host);
 if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(e){if(!e.isIntersecting)return;
  var hl=e.target.getAttribute('data-hl'),row=e.target.getAttribute('data-row');
  svg.classList.toggle('hl',!!hl);
  $$('g[data-key]',svg).forEach(function(g){var k=g.getAttribute('data-key');g.classList.toggle('dim',!!hl&&!hl.split('|').some(function(w){return k.indexOf(w)>-1}))});
  $$('.band',svg).forEach(function(b){b.classList.toggle('on',!!row&&b.getAttribute('data-r').indexOf(row)>-1)})})},{rootMargin:'-45% 0px -45% 0px'});
  $$('.steps .step').forEach(function(s){io.observe(s)})}
}

function stats(rows,k){var s={present:0,zeros:0,sum:0,nz:0,nzSum:0};rows.forEach(function(r){if(!(k in r))return;s.present++;var v=Number(r[k]);s.sum+=v;if(v===0)s.zeros++;else{s.nz++;s.nzSum+=v}});
 s.mean=s.present?s.sum/s.present:null;s.nzMean=s.nz?s.nzSum/s.nz:null;return s}
function plate2(rows,num){
 var tb=$('#p2 tbody'),ST={};
 tb.innerHTML=num.map(function(k){var s=ST[k]=stats(rows,k);
  return '<tr><th scope="row">'+esc(k)+'</th><td class="n">'+s.present+'</td><td class="n">'+(rows.length-s.present)+'</td><td class="n z">'+s.zeros+'</td><td class="n nr a" data-k="'+esc(k)+'" data-f="sum">not run</td><td class="n nr a" data-k="'+esc(k)+'" data-f="mean">not run</td><td class="n nr b" data-k="'+esc(k)+'" data-f="nzSum">not run</td><td class="n nr b" data-k="'+esc(k)+'" data-f="nzMean">not run</td></tr>'}).join('');
 var ck=num.filter(function(k){return /widgets_in_enduse_c/.test(k)})[0]||num.filter(function(k){return /category/.test(k)})[0]||num[0];
 var big=$('#big'),cap=$('#bigcap');
 function run(which){
  $$('#p2 td.'+which).forEach(function(td){var s=ST[td.getAttribute('data-k')],v=s[td.getAttribute('data-f')];td.classList.remove('nr');
   if(v==null){td.textContent='no known value';td.classList.add('unk')}else{td.textContent=fmt(v)}});
  var s=ST[ck];
  if(which==='a'){big.textContent=fmt(s.sum);cap.textContent='widgets in the equipment category, summed over '+s.present+' rows, every 0 read as a measured none. Field: '+ck+'.'}
  else{big.textContent=s.nz?fmt(s.nzSum):'?';cap.textContent=s.nz?'widgets in the equipment category, summed over the '+s.nz+' non-zero rows; '+s.zeros+' zeros set aside as unknown.':'no known value: all '+s.zeros+' entries in '+ck+' are 0, and read as unknown none of them can be added.'}
  $$('.runs button').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-run')===which?'true':'false')});
 }
 $$('.runs button').forEach(function(b){b.addEventListener('click',function(){run(b.getAttribute('data-run'))})});
}

function record(rows,keys){
 $('#rec2').innerHTML='<caption class="sr">The exported rows</caption><thead><tr><th scope="col">#</th>'+keys.map(function(k){return '<th scope="col">'+esc(k)+'</th>'}).join('')+'</tr></thead><tbody>'+
 rows.map(function(r,i){return '<tr><td class="n">'+(i+1)+'</td>'+keys.map(function(k){
  if(!(k in r))return '<td class="miss"><span class="sr">key absent</span></td>';
  var v=r[k];if(isNum(v))return '<td class="n'+(Number(v)===0?' z':'')+'">'+esc(v)+'</td>';return '<td>'+esc(v)+'</td>'}).join('')+'</tr>'}).join('')+'</tbody>';
}

if('IntersectionObserver' in window&&!reduce){var ro=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');ro.unobserve(e.target)}})},{threshold:.08});
 $$('.reveal').forEach(function(e){ro.observe(e)})}else{$$('.reveal').forEach(function(e){e.classList.add('in')})}

function clean(n){return n.textContent.replace(/\s+/g,' ').trim()}
function line(n){var c=n.cloneNode(true),mk=n.getAttribute('data-mark')||'';
 $$('.m',c).forEach(function(m){if(!mk)mk=m.getAttribute('data-m');m.parentNode.removeChild(m)});
 $$('del',c).forEach(function(x){x.parentNode.replaceChild(document.createTextNode('~~'+clean(x)+'~~ (struck)'),x)});
 $$('a',c).forEach(function(a){var h=a.getAttribute('href')||'';a.parentNode.replaceChild(document.createTextNode(' '+clean(a)+(h?' <'+h+'>':'')),a)});
 return (mk?'['+mk+'] ':'')+clean(c)}
function tableText(t){return $$('tr',t).map(function(tr){return $$('th,td',tr).map(function(c){return c.classList.contains('miss')?'(key absent)':clean(c)}).join(' | ')}).join('\n')}
function machine(){var out=[];
 out.push('THIS PAGE AS A MACHINE READER RECEIVES IT','It says what the page for people says, in the same order. Images are replaced by their alt text. space is a fictional gallery.','');
 out.push('description: '+$('meta[name=description]').content,'');
 try{out.push('structured data (application/ld+json):',JSON.stringify(JSON.parse($('#ld').textContent),null,2))}catch(e){}
 (function walk(el){Array.prototype.forEach.call(el.children,function(n){
  if(n.matches('script,style,button,.runs,.key,.skip'))return;var t=n.tagName;
  if(/^H[1-4]$/.test(t)){out.push('','#'.repeat(+t[1])+' '+clean(n));return}
  if(t==='FIGURE'){out.push('','[figure'+(n.id?' #'+n.id:'')+']'+(n.getAttribute('data-alt')?' alt: '+n.getAttribute('data-alt'):''));
   var b=$('#big',n);if(b)out.push('figure text: '+clean(b)+' '+clean($('#bigcap',n)));
   var tb=$('table',n);if(tb&&n.id==='record-2'&&ROWS)out.push('rows as a parser receives them:',JSON.stringify(ROWS,null,1));else if(tb)out.push(tableText(tb));
   var fc=$('figcaption',n);if(fc)out.push('caption: '+line(fc));return}
  if(/^(P|LI|BLOCKQUOTE)$/.test(t)){out.push(line(n));return}
  walk(n)})})($('#human'));
 return out.join('\n')}
var btn=$('#mbtn');
function setM(on){$('#human').hidden=on;$('#machine').hidden=!on;btn.setAttribute('aria-pressed',on?'true':'false');
 if(on)$('#machine pre').textContent=machine();try{localStorage.setItem('s7-machine',on?'1':'0')}catch(e){}}
btn.addEventListener('click',function(){setM(btn.getAttribute('aria-pressed')!=='true')});
try{if(localStorage.getItem('s7-machine')==='1')setTimeout(function(){setM(true)},600)}catch(e){}
})();
