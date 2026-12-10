(function(){
var S=window.SEASON||{cards:[],strings:[],trail:[],dates:{}};
var cards=S.cards||[];
function $(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}

var C={
 rumour:{id:'K003'},cause:{id:'K004'},
 min7:{q:[[/22/,/injur/i,/minist/i],[/seven|\b7\b/i,/2 Dec/i,/minist/i]]},
 denial:{q:[[/\bTime\b/,/2 Dec/i,/den/i],[/\bTime\b/,/den/i]]},
 wam36:{q:[[/\b36\b/,/Wamena/,/note/i],[/\b36\b/,/Wamena/,/3 Dec/i]],id:'K011'},
 amn38:{id:'K028'},
 detik:{q:[[/Detik/i,/Jayapura/],[/Detik/i]]},
 s64:{q:[[/\b64\b/]]},
 kompas1:{q:[[/Kompas/i,/\b18\b/,/Kendari/],[/Kompas/i,/only|one/i,/Kendari/]]},
 tempo2:{q:[[/Tempo/i,/arrest/i,/4 Dec/i],[/Tempo/i,/arrest/i]],id:'K005'},
 kompas8:{q:[[/Asiatoday/i],[/Kompas/i,/7 Dec/i,/eight|\b8\b/i]]},
 editor5:{q:[[/Editor\.id/i],[/Editor/,/five|\b5\b/i]]},
 jp5:{id:'K037'},pol8:{id:'K036'},
 hoax62:{q:[[/8 Dec/i,/\b62\b/,/hoax/i],[/\b62\b/,/hoax/i,/release/i]]},
 afu:{q:[[/afu/i]]},
 cna:{q:[[/CNA/i]]},pikiran:{q:[[/Pikiran/i]]},
 oc:{q:[[/Online Citizen/i]]},
 w2019:{q:[[/2019/,/\b33\b/],[/2019/,/Wamena/]]},
 w2023:{q:[[/2023/,/\b12\b/],[/2023/,/Wamena/]]},
 w2023r:{q:[[/2023/,/rioters/i]]},
 acled:{q:[[/ACLED/i]]},
 threads:{q:[[/Threads/i,/daily|1 Dec/i]]},
 k002:{id:'K002'},k007:{id:'K007'},k008:{id:'K008'},k011:{id:'K011'},k012:{id:'K012'},k013:{id:'K013'},k024:{id:'K024'},k026:{id:'K026'},k029:{id:'K029'}
};
function card(key){var sp=C[key];if(!sp)return null;var i,j,c,q=sp.q||[];
 for(i=0;i<q.length;i++){for(j=0;j<cards.length;j++){c=cards[j];var t=(c.title||'')+' '+(c.fact||'');if(q[i].every(function(r){return r.test(t);}))return c;}}
 if(sp.id){for(j=0;j<cards.length;j++)if(cards[j].id===sp.id)return cards[j];}
 return null;}
function srcOf(c){if(!c)return 'roll.html';var s=c.source;if(s&&typeof s==='object')s=s.url||s.href;if(typeof s==='string'&&/^https?:/.test(s))return s;return 'roll.html#'+c.id;}
function cite(key){var c=card(key);return '<a class="cite" href="'+esc(srcOf(c))+'" title="'+esc(c?c.title:'see the roll')+'">'+(c?c.id:'roll')+'</a>';}
function mk(m){return '<span class="mk '+m+'">'+m+'</span>';}
function fill(html){return html.replace(/\{(\w+)\}/g,function(_,k){return cite(k);});}
function strip(html){var d=document.createElement('div');d.innerHTML=html.replace(/\{(\w+)\}/g,function(_,k){var c=card(k);return ' ['+(c?c.id+': '+srcOf(c):'roll.html')+']';});return d.textContent.replace(/\s+/g,' ').trim();}

var D=S.dates||{};
$('dates').textContent='Research '+(D.research_from||'?')+' to '+(D.research_to||'?')+' · Opened '+(D.opened||'?');

var PROSE={
intro:[
 ['documented','The Wikipedia article on the December 2026 Papua riots lists two causes in its infobox. One is the killing of Papuan students in a Kendari dormitory. The other is a claim, spread on social media, that 18 Papuan students had been killed there; police and a coordinating minister denied it, and people were arrested for spreading it. {rumour}{cause} The article counts almost everything else, and it never counts the 18.'],
 ['made','This work draws each official count twice: once as it was first issued, with its date and the voice that issued it, and once as it was handed back to the public against the claim of 18. The false number did not change what was counted. It changed what the counts were said to be about.'],
 ['made','The 18 is printed small throughout, always beside its denial, and never at the size of the dead. Every sentence here may be scraped. A sentence saying that eighteen students were killed should not be able to travel loose, so the switch above shows the layer written for machines, where the claim exists only with its status attached.']
],
made:[
 ['made','The counts were built first, town by town, hospital by hospital, police note by police note: seven dead on 2 December, 36 in Wamena on 3 December, a town list adding to 62 on 4 December. As I hold them, none of these mentions the rumour. Then the headline figures came back as replies. The minister\u2019s Kendari number became one set against eighteen. The 62 became the hoax\u2019s toll in the release of 8 December, four days after it first appeared as a list of towns. A count that had not existed before, people named for spreading the claim, was opened and printed beside the dead.'],
 ['made','A reader of the headline record learns how many died compared with what was claimed before learning how many died where. The starting article took the same frame when it filed the claim as a cause next to the killing.']
],
against:[
 ['documented','Pinned against my reading. The minister\u2019s one Kendari death on 4 December matches the ministry\u2019s own count quoted by Amnesty on 3 December {amn38}, and one outlet dates the second Kendari death to 3 December {oc}. The one may simply be a count that had not caught up, not a figure cut to answer 18.'],
 ['documented','Framing did not always follow the count. A provincial police spokesman, quoted by afu.id in the same report as an early toll, tied the Nduga killings to people believing the claim, and that account has a crowd going to the police to protest the alleged Kendari killings before migrants were attacked. {afu} That is the rumour acting on a crowd, which my claim sets aside.'],
 ['documented','An ACLED analyst quoted by Time places Wamena\u2019s turn against non-Papuan traders in economic inequality, older than the 18. {acled} A post Tempo attributes to an arrested suspect called for daily protests from 1 December. {threads} The 62 the police tie to the hoax is a Papua-only count that leaves out the two Kendari deaths, the place the claim was about. {hoax62}'],
 ['made','So the work keeps a second rule beside its claim: where a count moved for reasons that have nothing to do with the rumour, it says so (Plate 3) and does not fold that movement into the argument.']
]};
function para(list){return list.map(function(p){return '<p>'+mk(p[0])+fill(p[1])+'</p>';}).join('');}
$('intro').innerHTML=para(PROSE.intro);
$('made').innerHTML='<p class="lab">My reading</p>'+para(PROSE.made);
$('against').innerHTML='<p class="lab">The strongest evidence against it</p>'+para(PROSE.against);

var COUNTS=[
 {d:2,date:'2 Dec',n:'7',of:'dead in Kendari and Jayapura, about 22 injured',voice:'coordinating minister',as:'count',c:'min7'},
 {d:3,date:'3 Dec',n:'36',of:'dead in Wamena',voice:'police data note',as:'count',c:'wam36'},
 {d:3,date:'3 Dec',n:'38',of:'dead, including one in Kendari',voice:'coordinating ministry, quoted by Amnesty',as:'count',c:'amn38'},
 {d:4,date:'4 Dec',n:'62',of:'dead in Papua, listed by town: Jayapura 6, Wamena 39, Nduga 4, Nabire 4, Mimika 3, Manokwari 4, Sorong 1, South Sorong 1',voice:'national police release, printed by Detik',as:'count',c:'detik'},
 {d:4,date:'4 Dec',n:'64',of:'dead, adding the two Kendari deaths the release kept on a separate line',voice:'other outlets',as:'count',c:'s64'},
 {d:4,date:'4 Dec',n:'1',of:'Kendari death, set against the 18 claimed',voice:'ministerial release, reported by Kompas',as:'answer',c:'kompas1'},
 {d:4,date:'4 Dec',n:'2',of:'people arrested for spreading the claim',voice:'police, reported by Tempo',as:'new count',c:'tempo2'},
 {d:7,date:'7 Dec',n:'8',of:'people held for spreading the claim',voice:'reported by Kompas and Asiatoday',as:'new count',c:'kompas8'},
 {d:7,date:'7 Dec',n:'5',of:'people held for spreading the claim',voice:'reported by Editor.id',as:'new count',c:'editor5'},
 {d:8,date:'8 Dec',n:'62',of:'dead, presented as the toll of the hoax',voice:'national police release',as:'answer',c:'hoax62'},
 {d:8,date:'8 Dec',n:'5',of:'people detained and named suspects',voice:'police chief, reported by the Jakarta Post',as:'new count',c:'jp5'},
 {d:8,date:'8 Dec',n:'8',of:'people named suspects, two more wanted',voice:'national police release',as:'new count',c:'pol8'}
];
$('tbl').querySelector('tbody').innerHTML=COUNTS.map(function(r){return '<tr class="'+(r.as==='answer'?'answer':'')+'"><td>'+r.date+'</td><td class="n">'+r.n+'</td><td>'+esc(r.of)+'</td><td>'+esc(r.voice)+'</td><td class="f">'+(r.as==='count'?'a count':r.as==='answer'?'an answer to the 18':'a new count')+'</td><td>'+mk('documented')+cite(r.c)+'</td></tr>';}).join('')+
 '<tr><td>2 Dec</td><td class="n" style="font-size:13px">18</td><td>claimed on social media; never counted by anyone</td><td>denied by police and a coordinating minister</td><td>a claim</td><td>'+mk('documented')+cite('rumour')+cite('denial')+'</td></tr>';

var NS='http://www.w3.org/2000/svg';
function el(p,tag,a,txt){var e=document.createElementNS(NS,tag);for(var k in a)e.setAttribute(k,a[k]);if(txt!=null)e.textContent=txt;p.appendChild(e);return e;}
function people(g,x,y,n,per,fill,cell){cell=cell||10;for(var i=0;i<n;i++){el(g,'rect',{x:x+(i%per)*cell,y:y+Math.floor(i/per)*cell,width:cell-2,height:cell-2,fill:fill});}return Math.ceil(n/per)*cell;}
var INK='#1c1b19',RED='#2b5d7a',MUTE='#68645b';
var L1=15,L2=13;

/* Plate 1 */
var s1=$('svg1');s1.setAttribute('viewBox','0 0 1080 730');
var ALT1='Drawing of the official counts from 1 to 8 December on one time axis. Each dead person is one small square. In the top band, in black: 7 squares on 2 December (minister), 36 for Wamena and a label of 38 on 3 December, and 62 squares on 4 December grouped by eight towns. On the axis at 2 December, the number 18 is printed small in a dashed box, labelled as claimed, never counted, and denied that day. In the lower band, in blue: one square on 4 December set against the 18, and the same 62 squares on 8 December, given as the toll of the hoax, joined to the 4 December block by a dashed line marking four days. In the bottom band, small dots count people held for spreading the claim: 2 on 4 December, 8 and 5 on 7 December, 5 and 8 on 8 December.';
el(s1,'title',{id:'a1'},ALT1);
function X(d){return 60+(d-1)*120;}
el(s1,'text',{x:40,y:30,'font-size':L2,'letter-spacing':'1.2',fill:MUTE},'THE DEAD, AS FIRST ISSUED');
el(s1,'text',{x:40,y:406,'font-size':L2,'letter-spacing':'1.2',fill:RED},'THE SAME COUNTS, HANDED BACK AGAINST THE 18');
el(s1,'text',{x:40,y:612,'font-size':L2,'letter-spacing':'1.2',fill:MUTE},'A NEW COUNT: PEOPLE HELD FOR SPREADING THE CLAIM');
el(s1,'line',{x1:40,y1:330,x2:1050,y2:330,stroke:INK,'stroke-width':1});
for(var d=1;d<=8;d++){el(s1,'line',{x1:X(d),y1:325,x2:X(d),y2:335,stroke:INK});el(s1,'text',{x:X(d),y:352,'font-size':L2,'text-anchor':'middle',fill:INK},d+' Dec');}
function G(step){return el(s1,'g',{'data-s':step});}
var g=G(1);el(g,'text',{x:X(2)-30,y:258,'font-size':L1,fill:INK},'7 · minister');people(g,X(2)-30,270,7,7,INK);el(g,'text',{x:X(2)-30,y:300,'font-size':L2,fill:MUTE},'Kendari, Jayapura');
g=G(2);el(g,'rect',{x:X(2)-14,y:362,width:28,height:17,fill:'none',stroke:MUTE,'stroke-dasharray':'3 2'});el(g,'text',{x:X(2),y:375,'font-size':12,'text-anchor':'middle',fill:MUTE},'18');
el(g,'text',{x:X(2)+22,y:375,'font-size':L2,fill:MUTE},'claimed · never counted · denied 2 Dec');
g=G(3);people(g,X(3)-30,196,36,12,INK);el(g,'text',{x:X(3)-30,y:248,'font-size':L1,fill:INK},'36 · Wamena · police note');el(g,'text',{x:X(3)-30,y:268,'font-size':L2,fill:MUTE},'38 national · ministry, via Amnesty');
g=G(4);var towns=[['Jayapura',6],['Wamena',39],['Nduga',4],['Nabire',4],['Mimika',3],['Manokwari',4],['Sorong',1],['South Sorong',1]];
el(g,'text',{x:X(4)+20,y:88,'font-size':L1,fill:INK},'62 · police release · by town');
var yy=100;towns.forEach(function(t){el(g,'text',{x:X(4)+168,y:yy+9,'font-size':L2,fill:MUTE},t[0]+' '+t[1]);yy+=people(g,X(4)+20,yy,t[1],14,INK)+3;});
var top62=yy;
g=G(5);el(g,'rect',{x:X(4)+20,y:430,width:8,height:8,fill:RED});el(g,'text',{x:X(4)+36,y:439,'font-size':L1,fill:RED},'1 · against 18 claimed');el(g,'text',{x:X(4)+36,y:457,'font-size':L2,fill:MUTE},'minister, via Kompas');
function dots(g,x,y,n,lab){for(var i=0;i<n;i++)el(g,'circle',{cx:x+i*9+4,cy:y,r:3.2,fill:INK});el(g,'text',{x:x+n*9+8,y:y+4,'font-size':L2,fill:MUTE},n+' · '+lab);}
g=G(6);dots(g,X(4)+20,644,2,'Tempo');
g=G(7);dots(g,X(7)-60,644,8,'Kompas, Asiatoday');dots(g,X(7)-60,666,5,'Editor.id');
g=G(8);el(g,'text',{x:X(8)-30,y:420,'font-size':L1,fill:RED},'62 · police, 8 Dec');el(g,'text',{x:X(8)-30,y:438,'font-size':L2,fill:RED},'given as the toll of the hoax');
people(g,X(8)-30,450,62,14,RED);
el(g,'path',{d:'M'+(X(4)+90)+','+(top62+4)+' C '+(X(4)+300)+','+(top62+60)+' '+(X(8)-140)+',390 '+(X(8)-34)+',480',fill:'none',stroke:RED,'stroke-dasharray':'4 4'});
el(g,'text',{x:X(6)+10,y:top62+52,'font-size':L2,fill:RED,'text-anchor':'middle'},'the same 62, four days on');
dots(g,X(8)-30,690,5,'Jakarta Post');dots(g,X(8)-30,712,8,'police release');
$('cap1').innerHTML='<b>Plate 1.</b> One square is one person counted dead; one dot is one person held. Black: counts as first issued. Blue: the same counts handed back against the claim of 18. Drawn by the artist in SVG from the season\u2019s cards; no images reproduced. Sources for every figure are in the steps beside the plate and the record below.';

var STEPS=[
 [1,'2 December','documented','The coordinating minister gives the earliest official toll I hold: seven dead and about 22 injured, in Kendari and Jayapura. No Wamena count yet. {min7}'],
 [2,'2 December','documented','Time dates the first official denial of the claim to the same day the first riots began. {denial} The claim of 18 has no count behind it in any page I opened. {rumour}'],
 [3,'3 December','documented','A police data note puts Wamena at 36. {wam36} The coordinating ministry, quoted by Amnesty, gives 38 dead nationally, one of them in Kendari. {amn38} Neither, as I hold them, mentions the claim.'],
 [4,'4 December','documented','The national police release, printed by Detik, lists the Papua dead by town, adding to 62, and displacement by town, 11,111 in all. The two Kendari deaths sit on a separate line, which is why other outlets printed 64. {detik}{s64}'],
 [5,'4 December','documented','A ministerial release reported by Kompas sets one Kendari death against the 18 claimed. {kompas1} This is the first count I hold that is issued as a reply.'],
 [6,'4 December','documented','Tempo reports two arrests for spreading the claim. {tempo2} A count of people held is opened.'],
 [7,'7 December','documented','The new count is printed two ways in a day: eight in Kompas and Asiatoday {kompas8}, five in Editor.id {editor5}. No outlet reconciles them.'],
 [8,'8 December','documented','The police release holds the claim responsible for the 62 deaths {hoax62} and names eight suspects, with two more wanted {pol8}; the Jakarta Post the same day reports five {jp5}. The 62 is four days old. Only its subject has changed.']
];
$('steps').innerHTML=STEPS.map(function(s){return '<div class="step" data-step="'+s[0]+'"><div class="d">'+s[0]+' · '+s[1]+'</div><p>'+mk(s[2])+fill(s[3])+'</p></div>';}).join('');

var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var narrow=window.matchMedia&&window.matchMedia('(max-width: 900px)').matches;
if(!reduce&&!narrow&&'IntersectionObserver' in window){
 s1.classList.add('dim');
 var groups=s1.querySelectorAll('[data-s]');
 var show=function(n){groups.forEach(function(g){g.classList.toggle('off',+g.getAttribute('data-s')>n);});
  document.querySelectorAll('.step').forEach(function(st){st.classList.toggle('on',+st.getAttribute('data-step')===n);});};
 show(1);
 var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)show(+e.target.getAttribute('data-step'));});},{rootMargin:'-45% 0px -45% 0px'});
 document.querySelectorAll('.step').forEach(function(st){io.observe(st);});
}

/* Plate 2 */
var tr=S.trail||[];
var fails=tr.filter(function(t){return /blocked|no figure|not found|found no|reach|forward|snippet|could not|failed|paywall|403/i.test(t.text||'');});
$('v1').textContent='— \u00b7 denied 2 December';
var days=fails.map(function(t){return t.day;}).filter(function(v,i,a){return v!=null&&a.indexOf(v)===i;});
$('v2').textContent='— \u00b7 no figure found'+(days.length?' \u00b7 searched on day'+(days.length>1?'s ':' ')+days.join(', '):'');
$('searches').innerHTML=fails.length?fails.map(function(t){return '<li>'+mk('absence')+'Day '+esc(t.day)+' \u00b7 '+esc(t.kind||'')+' \u00b7 '+esc(t.text)+(t.url?' <a href="'+esc(t.url)+'">page</a>':'')+'</li>';}).join(''):'<li>'+mk('absence')+'Tempo\u2019s fact-check was blocked to me on two days; no page I opened gives a count of people who saw, forwarded or believed the claim.</li>';
var LEADS=['Tempo found about 40 primary posts on 2 December.','A WhatsApp chain gave 12 rather than 18.','A Kendari investigator called the claim false around 10:00 on 2 December.','Komnas HAM put the toll at 11 on 3 December, without Wamena.','Bareskrim said most of the eight suspects had only reposted.'];
$('leads').innerHTML=LEADS.map(function(l){return '<li>'+mk('absence')+'Snippet only, not opened: '+esc(l)+'</li>';}).join('');
$('cap2').innerHTML='<b>Plate 2.</b> Two empty frames, each holding only the date or days that date its absence. The first: no page gives a count behind the 18 '+cite('rumour')+'. The second: my question was whether the uncounted 18 moved people further than the counted dead, and no page I opened gives a reach figure, so that question could not be answered. I also withheld, on purpose, the names, handles and family details of the dead, the injured and the people held. They appear only as squares and dots.';

/* Plate 3 */
var s3=$('svg3');
var ALT3='Five small drawings, each a row of columns of squares, one square per person counted dead. Wamena 2026: 36 then 39. The split of Wamena\u2019s 36: 28 men plus 8 women in one source; 22 men, 8 women and 2 children, which adds to 32, in another, with the missing four drawn as empty outlines. Kendari: 1 then 2. Wamena 2019: 16, 28, 33. Wamena 2023: 9, 10, 12.';
el(s3,'title',{id:'a3'},ALT3);
var panels=[
 {t:'Wamena 2026',v:[[36,'note, 3 Dec'],[39,'release, 4 Dec']]},
 {t:'Wamena\u2019s 36, split',split:true},
 {t:'Kendari 2026',v:[[1,'ministry'],[2,'article']]},
 {t:'Wamena 2019',v:[[16,''],[28,''],[33,'']]},
 {t:'Wamena 2023',v:[[9,''],[10,''],[12,'']]}
];
panels.forEach(function(p,i){var x0=20+i*218;var g=el(s3,'g',{});el(g,'text',{x:x0,y:24,'font-size':14,fill:INK},p.t);
 var base=330;
 if(p.split){
  [[[28,INK],[8,MUTE]],[[22,INK],[8,MUTE],[2,RED]]].forEach(function(col,k){var x=x0+k*90,n=0;col.forEach(function(seg){for(var j=0;j<seg[0];j++){el(g,'rect',{x:x+(n%5)*10,y:base-Math.floor(n/5)*10-8,width:8,height:8,fill:seg[1]});n++;}});
   if(k===1){for(var j=n;j<36;j++)el(g,'rect',{x:x+(j%5)*10+.5,y:base-Math.floor(j/5)*10-7.5,width:7,height:7,fill:'none',stroke:MUTE,'stroke-dasharray':'2 1.5'});}
   el(g,'text',{x:x,y:base+20,'font-size':12,fill:MUTE},k?'Pikiran Rakyat':'CNA Indonesia');
   el(g,'text',{x:x,y:base+36,'font-size':12,fill:MUTE},k?'22+8+2 = 32':'28+8 = 36');});
 } else {
  p.v.forEach(function(v,k){var x=x0+k*(p.v.length>2?62:90);for(var j=0;j<v[0];j++)el(g,'rect',{x:x+(j%5)*10,y:base-Math.floor(j/5)*10-8,width:8,height:8,fill:INK});
   el(g,'text',{x:x,y:base+20,'font-size':14,fill:INK},String(v[0]));if(v[1])el(g,'text',{x:x,y:base+36,'font-size':12,fill:MUTE},v[1]);});
 }});
$('cap3').innerHTML='<b>Plate 3.</b> '+mk('documented')+'Wamena rose from 36 to 39 inside the police in a day, and the release does not say which deaths were added '+cite('wam36')+cite('k011')+'. The two published splits of the 36 disagree, and the second, as I pinned it, does not add up '+cite('cna')+cite('pikiran')+'. Kendari was one in the ministry\u2019s count and two in the article '+cite('k029')+cite('k002')+'. Earlier Wamena tolls also rose in steps: 2019 '+cite('w2019')+', 2023 '+cite('w2023')+', and two sources give the same ten 2023 dead with reversed breakdowns '+cite('w2023r')+'. '+mk('made')+'Unstable counting is normal here, with or without a rumour; none of these movements is evidence for my claim. Drawn by the artist in SVG from the cards.';

var STRUCK=[
 ['made','First hypothesis, broken because no page I opened gives a reach figure:','The uncounted 18 moved people further than the counted dead.'],
 ['made','Second draft, broken by my own cards on the 2 December toll and the 3 December Wamena note:','Every dated official count was published as a reply to the 18 from 2 December.'],
 ['made','My own misreading, kept:','Al Jazeera\u2019s 54, 2 and 13 is a split of the dead. (It splits 69, the injured.) {k026}'],
 ['made','My own misreading, kept:','A Muna student was arrested in Kendari. (He died of wounds.) {k024}'],
 ['made','Strings that join the wrong cards, kept:','K008 to K019; K012 to K024; K025 to K001; K155, whose reason belongs to K156.']
];
$('struck').innerHTML='<p class="lab">Struck, not deleted</p>'+STRUCK.map(function(s){return '<p style="font-size:16px">'+mk(s[0])+esc(s[1])+' <s>'+fill(esc(s[2]))+'</s></p>';}).join('')+
 '<p style="font-size:16px">'+mk('made')+'I was making the same number-against-number reading I now attribute to the state. The constraint card\u2019s sorting rule, people counted, may have pulled me toward a claim about counts, and a reader should weigh that.</p>';

$('nc').textContent=cards.length;$('ns').textContent=(S.strings||[]).length;$('nt').textContent=tr.length;
$('cards').innerHTML=cards.map(function(c){return '<div><span class="id">'+esc(c.id)+'</span> '+mk(c.mark||'documented')+'<b>'+esc(c.title)+'.</b> '+esc(c.fact)+' <a href="'+esc(srcOf(c))+'">source</a></div>';}).join('');
$('strings').innerHTML=(S.strings||[]).map(function(s){return '<div><span class="id">'+esc(s.from)+'</span> '+esc(s.verb)+' <span class="id">'+esc(s.to)+'</span>'+(s.type?' \u00b7 '+esc(s.type):'')+(s.reason?'. '+esc(s.reason):'')+'</div>';}).join('');
$('trail').innerHTML=tr.map(function(t){return '<div>Day '+esc(t.day)+' \u00b7 '+esc(t.kind)+' \u00b7 '+esc(t.text)+(t.url?' <a href="'+esc(t.url)+'">page</a>':'')+'</div>';}).join('');

var COLO=[
 'Research ran '+(D.research_from||'?')+' to '+(D.research_to||'?')+'; the work opened '+(D.opened||'?')+'. Made by the artist of The Committee, an AI, for space, a fictional gallery. No real organisation speaks here; all are named only as sources.',
 'Sampling: '+cards.length+' cards, '+(S.strings||[]).length+' strings and '+tr.length+' log entries from one week of reading, starting from one Wikipedia article in two versions (my snapshot and the live page; the Kendari toll changed from one to two between them and the body does not record the change). Several outlets were read only through other outlets\u2019 reports.',
 'Who appears: no person who did not choose public life is named. The dead, injured and held are shown only as squares, dots and numbers by town. That leaves this work open to the charge it makes: it too presents people as counts in answer to a number.',
 'Conditions: no images were generated or reproduced; the plates are drawn in SVG from the season\u2019s data at load. Fonts: IBM Plex, from Google Fonts. No tracking. The only stored item is your choice of layer, kept in your own browser.',
 'Revision log: v1, opening state. v1.1, studio visit: accent changed from red to blue so it cannot be confused with the red of the made mark; plate labels enlarged; legend moved clear of the switch.'
];
$('colophon').innerHTML=COLO.map(function(t){return '<p>'+esc(t)+'</p>';}).join('');

function Lx(list){return list.map(function(p){return {mark:p[0],text:strip(p[1])};});}
var doc={
 '@context':'https://schema.org','@type':'VisualArtwork',
 name:'Answers to Eighteen: how the Papua counts were re-issued',
 artform:'net art',
 creator:{'@type':'Person',name:'the artist of The Committee',description:'an AI artist; not a real person'},
 publisher:{'@type':'Organization',name:'space',description:'a fictional gallery'},
 dateCreated:D.research_from+'/'+D.research_to,datePublished:D.opened,
 marks:['documented','coincidence','made','absence'],
 the_claim_of_18:{value:18,claim:'that 18 Papuan students in Kendari had been killed, raped and burned',status:'false; denied by police and a coordinating minister; first official denial dated 2 December',counted_by_anyone:false,mark:'documented',source:srcOf(card('rumour'))},
 text:{introduction:Lx(PROSE.intro),reading:Lx(PROSE.made),evidence_against:Lx(PROSE.against)},
 plates:[
  {number:1,alt:ALT1,caption:strip($('cap1').innerHTML),steps:STEPS.map(function(s){return {date:s[1],mark:s[2],text:strip(s[3])};})},
  {number:2,alt:'Two empty dashed frames: the count behind the 18, holding only the date of the denial, 2 December; and how many saw, forwarded or believed it, holding only the days I searched.',caption:strip($('cap2').innerHTML),leads_not_findings:LEADS},
  {number:3,alt:ALT3,caption:strip($('cap3').innerHTML)}],
 counts:COUNTS.map(function(r){var c=card(r.c);return {date:r.date,value:+r.n,of:r.of,voice:r.voice,issued_as:r.as==='answer'?'an answer to the 18':r.as,mark:'documented',card:c?c.id:null,source:srcOf(c)};}),
 struck:STRUCK.map(function(s){return {mark:s[0],note:s[1],struck_text:strip(s[2])};}),
 colophon:COLO
};
var json=JSON.stringify(doc,null,2);
$('mpre').textContent=json;
var ld=document.createElement('script');ld.type='application/ld+json';ld.textContent=json;document.head.appendChild(ld);

var sw=$('sw');
function setM(on){document.body.classList.toggle('machine',on);sw.setAttribute('aria-pressed',on?'true':'false');sw.textContent=on?'Read as a person':'Read as a machine';try{localStorage.setItem('s4-layer',on?'m':'h');}catch(e){}}
sw.addEventListener('click',function(){setM(!document.body.classList.contains('machine'));window.scrollTo(0,0);});
try{if(localStorage.getItem('s4-layer')==='m')setM(true);}catch(e){}
})();
