(()=>{
'use strict';
const S={ready:false,pack:null,index:[],version:'2.0.0'};
const norm=s=>(s||'').toString().toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const toks=s=>new Set(norm(s).split(/\\s+/).filter(x=>x.length>1));
function score(q,r,ctx={}){const qt=toks(q), text=norm([r.title,r.category,r.component,r.condition,(r.prompts||[]).join(' '),r.answer,r.section_pointer,r.jurisdiction].join(' '));let n=0;qt.forEach(t=>{if(text.includes(t))n+=t.length>5?3:1});if(ctx.jurisdiction&&norm(r.jurisdiction).includes(norm(ctx.jurisdiction)))n+=5;if(ctx.component&&norm(r.component).includes(norm(ctx.component)))n+=4;if(ctx.category&&norm(r.category).includes(norm(ctx.category)))n+=3;return n;}
async function load(url='watson-knowledge-core-v2.json'){if(S.ready)return S.pack;const res=await fetch(url,{cache:'no-store'});if(!res.ok)throw new Error('Knowledge pack unavailable: '+res.status);S.pack=await res.json();S.index=S.pack.records||[];S.ready=true;window.dispatchEvent(new CustomEvent('apai-watson-knowledge-ready',{detail:{version:S.version,records:S.index.length}}));return S.pack;}
function sourceFor(r){return r.source_id&&S.pack?.source_registry?.[r.source_id]||null;}
function query(q,ctx={}){if(!S.ready)return {found:false,answer:'Watson knowledge is still loading.'};const ranked=S.index.map(r=>({r,s:score(q,r,ctx)})).filter(x=>x.s>0).sort((a,b)=>b.s-a.s);if(!ranked.length)return {found:false,answer:'I do not have enough verified offline information to answer that. Document the visible condition and verify the applicable authority.'};const r=ranked[0].r,src=sourceFor(r);return {found:true,title:r.title,answer:r.answer,why:r.why,wording:r.wording,recommendation:r.recommendation,confidence:r.confidence,authority:r.authority_class||r.source_type,sourceType:r.source_type,source:src,section:r.section_pointer,jurisdiction:r.jurisdiction,limitations:r.limitations,related:ranked.slice(1,4).map(x=>x.r.title)};}
function format(x){if(!x.found)return x.answer;const s=x.source;return [x.answer,x.why?'Why it matters: '+x.why:'',x.wording?'Suggested wording: '+x.wording:'',x.recommendation?'Next action: '+x.recommendation:'',x.authority?'Authority: '+x.authority:'',x.jurisdiction?'Jurisdiction: '+x.jurisdiction:'',x.section?'Section pointer: '+x.section:'',s?'Source: '+s.title+' — '+s.publisher:'',s?.url?'Source URL: '+s.url:'','Confidence: '+x.confidence,x.limitations?'Limitations: '+x.limitations:''].filter(Boolean).join('\
\
');}
function profile(id='US-ID'){return S.pack?.jurisdiction_profiles?.[id]||null;}
window.APAI_WATSON_KNOWLEDGE_ENGINE={load,query,format,profile,get ready(){return S.ready},get stats(){return {records:S.index.length,prompts:S.pack?.prompt_variants||0,version:S.version}}};
window.apaiWatsonKnowledgeAnswer=(q,c)=>format(query(q,c));
load().catch(e=>console.error('Watson knowledge load failed',e));
})();
