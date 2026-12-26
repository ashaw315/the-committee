// The Committee kit: legend sticker, visit flags, gates, narrator, hidden layer. Shared by every skin.
window.KIT = (() => {
const store = (() => { try { const k="__t"; sessionStorage.setItem(k,"1"); sessionStorage.removeItem(k); return sessionStorage } catch(e){ const m={}; return {getItem:k=>m[k]??null,setItem:(k,v)=>{m[k]=String(v)}} } })();
const get = k => { try { return JSON.parse(store.getItem("tc_"+k)) } catch(e){ return null } };
const set = (k,v) => { try { store.setItem("tc_"+k, JSON.stringify(v)) } catch(e){} };
const seen = () => get("seen") || [];
function mark(id){ const s=seen(); if(!s.includes(id)){ s.push(id); set("seen",s) } }
const absencesSeen = () => seen().filter(x=>/^A\d/.test(x)).length;
const RULES = [
 {n:1,text:"Open three absences before the critic will speak.",ok:()=>absencesSeen()>=3},
 {n:2,text:"Find the other Hillsdale before the institution decides.",ok:()=>seen().includes("C1")},
 {n:3,text:"Visit the page that was deleted before the curator will talk.",ok:()=>seen().includes("18F-page")}
];
function legend(where){ const el=document.createElement("div"); el.className="tc-legend"; el.setAttribute("aria-label","Legend");
 el.innerHTML='<b>Legend</b><span><i class="d"></i>documented</span><span><i class="c"></i>coincidence</span><span><i class="m"></i>made</span><span><i class="a"></i>absence</span>';
 (where||document.body).append(el); return el }
const css = `.tc-legend{position:fixed;z-index:2147483000;right:10px;top:10px;display:grid;gap:2px;font:12px/1.35 system-ui,sans-serif;padding:8px 10px;background:#fff;color:#111;border:1px solid #111;transform:rotate(1.5deg);box-shadow:2px 2px 0 #111;pointer-events:none}
@media (max-width:720px){.tc-legend{position:static;transform:none;box-shadow:none;margin:12px auto;width:max-content;max-width:calc(100% - 24px)}}
.tc-legend b{font-weight:700}.tc-legend i{display:inline-block;width:22px;vertical-align:middle;margin-right:5px;border-top:2px solid #111}
.tc-legend i.c{border-top:3px dotted #111}.tc-legend i.m{border-color:#c42d1c}.tc-legend i.a{border-top:2px dashed #888}
.tc-narr{position:fixed;z-index:2147483001;left:12px;bottom:64px;max-width:min(330px,80vw);background:#fffbe0;color:#111;border:1px solid #111;padding:10px 32px 10px 12px;font:14px/1.4 system-ui,sans-serif;box-shadow:3px 3px 0 #111}
.tc-narr b{display:block;font-size:12px;margin-bottom:2px}.tc-narr button{position:absolute;right:4px;top:4px;border:0;background:none;font-size:18px;cursor:pointer;min-width:28px;min-height:28px;color:#111}
@media(max-width:600px){.tc-legend{top:auto;bottom:10px;right:10px}}
@media(prefers-reduced-motion:reduce){.tc-legend{transform:none}}`;
const st=document.createElement("style"); st.textContent=css; document.head.append(st);
let narrTimer=null;
function narrate(line){ document.querySelectorAll(".tc-narr").forEach(n=>n.remove()); const n=document.createElement("div"); n.className="tc-narr"; n.setAttribute("role","status");
 n.innerHTML='<b>The gallerist\'s assistant</b><span></span><button aria-label="Close">×</button>'; n.querySelector("span").textContent=line; n.querySelector("button").onclick=()=>n.remove(); document.body.append(n);
 clearTimeout(narrTimer); narrTimer=setTimeout(()=>n.remove(),11000) }
// hidden layer: the tab title answers when you look away
function titleFlip(away){ const t=document.title; document.addEventListener("visibilitychange",()=>{ document.title=document.hidden?(away||"n/a"):t }) }
console.log("%cContact: n/a","font:800 24px sans-serif","\nYou found the console. The artist left nothing here but this: the record had eleven authors and listed none.");
return {get,set,mark,seen,absencesSeen,RULES,legend,narrate,titleFlip};
})();
