/* APAI Field Assistant - Local Intelligence v19.1 + Inspector Learning
   No paid/cloud AI required. Uses only data and functions already available in the field app.
*/
(() => {
  'use strict';
  const KEY='apai_local_watson_v19';
  const MEMORY_KEY='apai_watson_learning_v19_1';
  const LEARNED_KEY='apai_watson_learned_records_v19_1';
  const prefs=Object.assign({callSign:'Watson',cloud:false,voice:true,style:'concise'},safeJSON(localStorage.getItem(KEY))||{});
  function safeJSON(v){try{return JSON.parse(v)}catch{return null}}
  function savePrefs(){localStorage.setItem(KEY,JSON.stringify(prefs));}
  function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));}
  function db(){return safeJSON(localStorage.getItem('apaInspectV6'))||{jobs:[],settings:{}};}
  function activeJob(){const d=db(),id=localStorage.getItem('apaActiveV6');return d.jobs.find(j=>j.id===id)||d.jobs[0]||null;}
  function currentRoom(j){if(!j)return null; const id=(typeof window.activeRoom==='string'?window.activeRoom:''); return j.rooms?.find(r=>r.id===id)||j.rooms?.[0]||null;}

  function blankMemory(){return {version:1,enabled:true,updatedAt:null,stats:{approvedFindings:0,photosLinked:0,notesLearned:0,customIssues:0},phrases:{},titles:{},recommendations:{},classifications:{},contexts:{},records:[]};}
  function memory(){return Object.assign(blankMemory(),safeJSON(localStorage.getItem(MEMORY_KEY))||{});}
  function saveMemory(m){m.updatedAt=new Date().toISOString();m.records=(m.records||[]).slice(-600);localStorage.setItem(MEMORY_KEY,JSON.stringify(m));}
  function bump(obj,key){key=String(key||'').trim();if(!key)return;obj[key]=(obj[key]||0)+1;}
  function normalizeText(v){return String(v||'').replace(/\s+/g,' ').trim();}
  function finalNarrative(f){return normalizeText(f.finalDescription||f.approvedDescription||f.narrative||f.description||f.observation||'');}
  function approvedFinding(f){return Boolean(f.approved||f.inspectorApproved||f.status==='Approved'||f.finalDescription||f.approvedDescription||f.narrative||f.description);}
  function learnFromDatabase(){
    const d=db(),m=memory(); if(!m.enabled)return m;
    const learned=safeJSON(localStorage.getItem(LEARNED_KEY))||{};
    for(const j of (d.jobs||[])){
      const mediaById=Object.fromEntries((j.media||[]).map(x=>[x.id,x]));
      for(const f of (j.findings||[])){
        if(!approvedFinding(f))continue;
        const signature=[j.id,f.id||'',f.updatedAt||f.createdAt||'',finalNarrative(f),f.title||'',f.classification||f.severity||''].join('|');
        if(learned[signature])continue;
        const narrative=finalNarrative(f),title=normalizeText(f.title),rec=normalizeText(f.recommendation),cls=normalizeText(f.classification||f.severity),room=normalizeText(f.room||f.area),component=normalizeText(f.component||f.itemKey);
        bump(m.phrases,narrative);bump(m.titles,title);bump(m.recommendations,rec);bump(m.classifications,cls);bump(m.contexts,[room,component,title].filter(Boolean).join(' · '));
        const photoIds=[...(f.mediaIds||[]),...(f.photoIds||[])].filter(Boolean);
        const photos=photoIds.map(id=>mediaById[id]).filter(Boolean);
        m.records.push({id:signature,jobId:j.id,room,component,title,narrative,recommendation:rec,classification:cls,photoCount:photos.length,custom:Boolean(f.custom),learnedAt:new Date().toISOString()});
        m.stats.approvedFindings++;m.stats.photosLinked+=photos.length;if(f.custom)m.stats.customIssues++;
        learned[signature]=Date.now();
      }
      for(const r of (j.rooms||[])){
        const note=normalizeText(r.notes||r.note);
        if(!note)continue;
        const sig=[j.id,r.id||r.name,'note',note].join('|');
        if(learned[sig])continue;
        bump(m.phrases,note);m.records.push({id:sig,jobId:j.id,room:r.name||'',component:'Area Notes',title:'Inspector Note',narrative:note,recommendation:'',classification:'',photoCount:0,custom:false,learnedAt:new Date().toISOString()});m.stats.notesLearned++;learned[sig]=Date.now();
      }
    }
    localStorage.setItem(LEARNED_KEY,JSON.stringify(learned));saveMemory(m);return m;
  }
  function topEntries(obj,limit=5){return Object.entries(obj||{}).sort((a,b)=>b[1]-a[1]).slice(0,limit);}
  function memorySummary(){const m=learnFromDatabase();const top=topEntries(m.titles,4).map(([x,n])=>`${x} (${n})`).join(' · ');return `Local learning is ${m.enabled?'on':'off'}. I have learned from ${m.stats.approvedFindings||0} approved findings, ${m.stats.photosLinked||0} linked photos, ${m.stats.notesLearned||0} area notes, and ${m.stats.customIssues||0} custom issues.${top?` Most-used issues: ${top}.`:''}`;}
  function relevantSuggestions(j,r,limit=5){const m=learnFromDatabase(),room=normalizeText(r?.name).toLowerCase(),rows=(m.records||[]).map(x=>{let score=0;if(room&&String(x.room).toLowerCase()===room)score+=5;if(room&&String(x.room).toLowerCase().includes(room.split(' ')[0]))score+=2;score+=(m.titles[x.title]||0)*0.25;return {x,score};}).filter(v=>v.x.title||v.x.narrative).sort((a,b)=>b.score-a.score);const seen=new Set(),out=[];for(const {x} of rows){const k=(x.title+'|'+x.narrative).toLowerCase();if(seen.has(k))continue;seen.add(k);out.push(x);if(out.length>=limit)break;}return out;}
  function suggestFromMemory(){const j=activeJob(),r=currentRoom(j),hits=relevantSuggestions(j,r);if(!hits.length)return 'I do not have enough inspector-approved history yet. Keep approving final findings and linked photos, and I will build local suggestions.';return `Based on your approved inspection history${r?` for ${r.name}`:''}: `+hits.map(x=>`${x.title||'Finding'}${x.narrative?`: ${x.narrative}`:''}`).join(' • ');}
  function exportMemory(){const m=memory(),blob=new Blob([JSON.stringify(m,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`apai-watson-memory-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return 'Watson Memory exported.';}
  function setLearning(on){const m=memory();m.enabled=Boolean(on);saveMemory(m);return `Local learning is now ${m.enabled?'on':'off'}.`;}
  function resetMemory(){localStorage.removeItem(MEMORY_KEY);localStorage.removeItem(LEARNED_KEY);return 'Watson Memory was reset. Existing inspection records were not changed.';}
  function problems(j){
    if(!j)return ['No inspection is currently selected.'];
    const out=[];
    (j.rooms||[]).forEach(r=>{
      const entries=Object.entries(r.items||{});
      const ni=entries.filter(([,v])=>v==='Not Inspected').length;
      if(ni)out.push(`${r.name}: ${ni} checklist item${ni===1?'':'s'} not inspected`);
      entries.forEach(([k,v])=>{if(['Repair','Monitor','Safety'].includes(v)&&!(j.findings||[]).some(f=>f.roomId===r.id&&f.itemKey===k))out.push(`${r.name}: ${k.replace('|',' · ')} is ${v} but has no linked issue`);});
      if(!r.complete)out.push(`${r.name}: area not complete`);
    });
    (j.findings||[]).forEach(f=>{
      if(!String(f.location||'').trim())out.push(`${f.room}: ${f.title||'Issue'} needs an exact location`);
      if((f.photoRequired||f.custom)&&!(f.mediaIds||[]).length)out.push(`${f.room}: ${f.title||'Issue'} needs a required photo`);
    });
    return [...new Set(out)];
  }
  function summary(){
    const j=activeJob(); if(!j)return 'No inspection is selected. Open or create an inspection first.';
    const p=problems(j), rooms=j.rooms?.length||0, findings=j.findings?.length||0, photos=(j.media||[]).filter(m=>m.kind==='photo').length;
    return `${j.address||'Current inspection'} has ${rooms} area${rooms===1?'':'s'}, ${findings} finding${findings===1?'':'s'}, and ${photos} photo${photos===1?'':'s'}. ${p.length?`${p.length} item${p.length===1?'':'s'} still need attention.`:'Nothing currently appears outstanding in the local readiness check.'}`;
  }
  function navigate(target){
    const map={home:'home',projects:'projects',project:'projects',inspect:'inspect',inspection:'inspect',settings:'settings'};
    const id=map[target]; if(id&&typeof window.go==='function'){window.go(id);return true;}
    if(target==='report'&&typeof window.previewReport==='function'){window.previewReport();return true;}
    return false;
  }
  function addArea(type,label){
    const j=activeJob(); if(!j)return 'Open an inspection first.';
    if(typeof window.quickAddWalkArea==='function'){window.quickAddWalkArea(type,label);return `${label} added and opened.`;}
    if(typeof window.addNextArea==='function'){window.addNextArea();return 'Area picker opened.';}
    return 'The area tool is not available on this screen.';
  }
  function localAnswer(raw){
    const q=String(raw||'').trim(), low=q.toLowerCase(), j=activeJob(), r=currentRoom(j);
    if(!q)return `Ask ${prefs.callSign} a question about this inspection or the app.`;

    if(/(what.*learn|memory summary|what do you remember|learning status)/.test(low))return memorySummary();
    if(/(suggest|recommend).*(description|wording|issue)|use my (wording|history)/.test(low))return suggestFromMemory();
    if(/turn (off|disable).*learning|stop learning/.test(low))return setLearning(false);
    if(/turn (on|enable).*learning|start learning/.test(low))return setLearning(true);
    if(/export.*memory/.test(low))return exportMemory();
    if(/reset|clear|delete/.test(low)&&/memory|learning/.test(low))return 'To prevent accidental loss, use InspectAI.resetLocalMemory() from Settings or the browser console. This deletes learned suggestions only, not inspection records.';
    if(/what.*(missing|left|incomplete)|nothing gets missed|what.*need/.test(low)){
      const p=problems(j); return p.length?`I found ${p.length} item${p.length===1?'':'s'} needing attention. ${p.slice(0,7).join(' • ')}${p.length>7?' • Open Nothing Gets Missed for the rest.':''}`:'I do not see any outstanding items in the local readiness check.';
    }
    if(/summar/.test(low))return summary();
    if(/where am i|current (area|room)/.test(low))return r?`You are working in ${r.name}.`:'No inspection area is currently selected.';
    if(/add (a )?(bedroom|bed room)/.test(low))return addArea('Bedroom','Bedroom');
    if(/add (a )?bath(room)?/.test(low))return addArea('Bathroom','Bathroom');
    if(/add (a )?kitchen/.test(low))return addArea('Kitchen','Kitchen');
    if(/add (an )?office/.test(low))return addArea('Office','Office');
    if(/open|go to|show/.test(low)){
      if(/report/.test(low)&&navigate('report'))return 'Report Preview opened.';
      for(const x of ['home','projects','inspect','settings'])if(low.includes(x)&&navigate(x))return `${x[0].toUpperCase()+x.slice(1)} opened.`;
    }
    if(/photo/.test(low)&&/(missing|need|without)/.test(low)){
      if(!j)return 'Open an inspection first.';
      const f=(j.findings||[]).filter(x=>(x.photoRequired||x.custom)&&!(x.mediaIds||[]).length);
      return f.length?`${f.length} finding${f.length===1?'':'s'} need a required photo: ${f.slice(0,6).map(x=>`${x.room} · ${x.title}`).join(' • ')}`:'No required finding photos appear to be missing.';
    }
    if(/repair/.test(low)&&/(without|missing|issue)/.test(low)){
      const p=problems(j).filter(x=>/Repair.*no linked issue/i.test(x)); return p.length?p.join(' • '):'I do not see any Repair items without a linked issue.';
    }
    if(/how.*(add|create).*area|walked into/.test(low))return 'Use + I Just Walked Into… or + Add Next Area. Choose the area you entered and the app loads its checklist.';
    if(/how.*(photo|camera)/.test(low))return 'Use Camera on the issue to capture a photo directly, or Upload for an existing image. Custom issues require at least one supporting photo.';
    if(/how.*complete|why.*complete/.test(low))return r?`This area can complete only when all applicable checklist items are addressed. Repair, Monitor, and Safety statuses require linked issues; inaccessible items require a documented limitation.`:'Open an inspection area and I can review what is preventing completion.';
    return `I can help locally with completion checks, inspection summaries, missing photos/issues, app navigation, adding common areas, and basic workflow guidance. Cloud Intelligence is off, so I will not pretend to know anything that is not in this app or the current inspection.`;
  }
  function ensureUI(){
    if(document.getElementById('apaiWatsonLauncher'))return;
    const style=document.createElement('style'); style.id='apaiLocalWatsonStyle'; style.textContent=`
      #apaiWatsonLauncher{position:fixed;right:max(16px,env(safe-area-inset-right));bottom:calc(18px + env(safe-area-inset-bottom));z-index:2147483600;border:1px solid #4fd0ff;border-radius:999px;padding:13px 18px;background:linear-gradient(145deg,#176da3,#0a3454);color:#fff;font-weight:900;box-shadow:0 0 22px #19a8ff66,0 9px 25px #0009;cursor:pointer}
      #apaiWatsonPanel{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(78px + env(safe-area-inset-bottom));z-index:2147483601;width:min(430px,calc(100vw - 24px));max-height:72vh;display:none;flex-direction:column;background:linear-gradient(160deg,#0e1d2d,#07111c);border:1px solid #4fc8ff66;border-radius:22px;box-shadow:0 24px 65px #000c;overflow:hidden;color:#fff}
      #apaiWatsonPanel.open{display:flex}.awHead{padding:14px 16px;border-bottom:1px solid #ffffff12;display:flex;gap:9px;align-items:center}.awHead b{font-size:18px}.awMode{font-size:11px;color:#7ee0ff;font-weight:800}.awClose{margin-left:auto;border:0;border-radius:12px;padding:9px 12px;background:#16283a;color:#fff}.awChat{padding:12px;overflow:auto;min-height:170px;max-height:45vh}.awMsg{padding:11px 13px;border-radius:14px;margin:7px 0;line-height:1.38}.awMsg.you{background:#124467;margin-left:36px}.awMsg.agent{background:#13283a;margin-right:20px}.awInput{display:grid;grid-template-columns:auto 1fr auto;gap:7px;padding:11px;border-top:1px solid #ffffff12}.awInput input{min-width:0;background:#07121d;color:#fff;border:1px solid #36536c;border-radius:14px;padding:11px}.awBtn{border:1px solid #4c7494;border-radius:14px;background:#142a3e;color:#fff;font-weight:850;padding:10px}.awQuick{display:flex;gap:6px;overflow:auto;padding:0 11px 10px}.awQuick button{white-space:nowrap;border:1px solid #37536c;border-radius:999px;background:#0d1b29;color:#dceeff;padding:7px 9px}.awSettings{padding:0 11px 11px;font-size:12px;color:#9eb4c6}.awSettings input{background:#07121d;color:#fff;border:1px solid #36536c;border-radius:8px;padding:5px 7px;width:110px}
      @media(max-width:600px){#apaiWatsonPanel{left:8px;right:8px;bottom:calc(76px + env(safe-area-inset-bottom));width:auto;max-height:78vh}#apaiWatsonLauncher{right:12px}}
    `; document.head.appendChild(style);
    const launch=document.createElement('button');launch.id='apaiWatsonLauncher';launch.type='button';launch.textContent=`Ask ${prefs.callSign}`;launch.onclick=()=>toggle(true);document.body.appendChild(launch);
    const panel=document.createElement('section');panel.id='apaiWatsonPanel';panel.innerHTML=`<div class="awHead"><div><b id="awName"></b><div class="awMode">APAI On-Device Assistant · Learning</div></div><button class="awClose" id="awClose">Close</button></div><div class="awChat" id="awChat"></div><div class="awQuick"><button data-q="What am I missing?">What am I missing?</button><button data-q="Summarize this inspection">Summarize</button><button data-q="Add a bedroom">Add bedroom</button><button data-q="Open report preview">Report</button></div><div class="awInput"><button class="awBtn" id="awTalk">Talk</button><input id="awPrompt" placeholder="Ask ${esc(prefs.callSign)}…"><button class="awBtn" id="awSend">Send</button></div><div class="awSettings">Call sign: <input id="awCall" value="${esc(prefs.callSign)}"> · Cloud Intelligence: <b>Off</b></div>`;document.body.appendChild(panel);
    document.getElementById('awClose').onclick=()=>toggle(false);document.getElementById('awSend').onclick=send;document.getElementById('awPrompt').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();send();}};
    document.querySelectorAll('.awQuick button').forEach(b=>b.onclick=()=>{document.getElementById('awPrompt').value=b.dataset.q;send();});
    document.getElementById('awCall').onchange=e=>{const v=e.target.value.trim().slice(0,24);if(v){prefs.callSign=v;savePrefs();document.getElementById('awName').textContent=v;launch.textContent=`Ask ${v}`;document.getElementById('awPrompt').placeholder=`Ask ${v}…`;}};
    document.getElementById('awTalk').onclick=startTalk; document.getElementById('awName').textContent=prefs.callSign;
    say(`I am ready in Local Intelligence mode. I can help with this inspection and APAI Inspect without using paid cloud AI.`,'agent');
  }
  function toggle(open){document.getElementById('apaiWatsonPanel')?.classList.toggle('open',open);if(open)setTimeout(()=>document.getElementById('awPrompt')?.focus(),60);}
  function say(text,who='agent'){const c=document.getElementById('awChat');if(!c)return;const d=document.createElement('div');d.className=`awMsg ${who}`;d.innerHTML=who==='agent'?`<b>${esc(prefs.callSign)}</b><br>${esc(text)}`:esc(text);c.appendChild(d);c.scrollTop=c.scrollHeight;}
  function send(){const i=document.getElementById('awPrompt'),q=i?.value.trim();if(!q)return;say(q,'you');i.value='';setTimeout(()=>say(localAnswer(q),'agent'),40);}
  let recognition=null;
  function startTalk(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){say('Voice recognition is not available here. Use the keyboard microphone or type your question.','agent');return;}try{recognition?.abort();}catch{} recognition=new SR();recognition.lang='en-US';recognition.interimResults=false;const b=document.getElementById('awTalk');b.textContent='Listening…';recognition.onresult=e=>{const t=e.results?.[0]?.[0]?.transcript||'';document.getElementById('awPrompt').value=t;send();};recognition.onerror=e=>{if(!['aborted','no-speech'].includes(e.error))say(`Microphone issue: ${e.error}. You can still type your question.`,'agent');};recognition.onend=()=>{b.textContent='Talk';};recognition.start();}
  function disableOldCloudUI(){
    document.querySelectorAll('button').forEach(b=>{if(/Reconnect Intelligence/i.test(b.textContent)){b.style.display='none';}});
    const status=document.getElementById('aiConnectionStatus');if(status)status.innerHTML='<b>APAI Local Intelligence · Ready</b><p class="muted small">Cloud Intelligence is off. Inspection work and local assistant functions remain available.</p>';
  }
  window.InspectAI=Object.assign(window.InspectAI||{}, {mode:'local-learning',cloudEnabled:false,ask:q=>localAnswer(q),openAssistant:()=>toggle(true),localMemory:()=>memory(),learnNow:()=>learnFromDatabase(),exportLocalMemory:()=>exportMemory(),setLocalLearning:on=>setLearning(on),resetLocalMemory:()=>resetMemory()});
  const boot=()=>{learnFromDatabase();ensureUI();disableOldCloudUI();setInterval(learnFromDatabase,3000);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
  new MutationObserver(()=>{if(document.body&&!document.getElementById('apaiWatsonLauncher'))ensureUI();disableOldCloudUI();}).observe(document.documentElement,{childList:true,subtree:true});
})();
