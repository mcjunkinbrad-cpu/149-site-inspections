/* APAI Inspect Visual Intelligence v16
   Drop-in upgrade for the existing InspectAI/APAI Inspect field app.
   Product intelligence: APAI Visual Intelligence
   User-selected agent call sign: default "Watson"
*/
(function(){
  'use strict';
  const UPGRADE_VERSION='17.4.0';
  const state={activeToast:null};
  const $=id=>document.getElementById(id);
  const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const uuid=()=>crypto.randomUUID?.()||('id-'+Date.now()+'-'+Math.random().toString(16).slice(2));

  function settings(){
    window.db=window.db||{jobs:[],settings:{}};
    db.settings=db.settings||{};
    if(!db.settings.agentCallSign) db.settings.agentCallSign='Watson';
    if(!db.settings.agentStyle) db.settings.agentStyle='Concise';
    return db.settings;
  }
  function agent(){return settings().agentCallSign||'Watson';}
  function agentEndpoint(){
    const raw=(settings().agentEndpoint||'').trim();
    if(!raw) return '/api/agent';
    return raw.replace(/\/$/,'') + (raw.endsWith('/api/agent')?'':'/api/agent');
  }
  async function checkAgentService(){
    const base=agentEndpoint().replace(/\/api\/agent$/,'');
    try{const r=await fetch(base+'/api/health',{cache:'no-store'});return r.ok;}catch{return false;}
  }
  function persist(){
    try{localStorage.setItem('apaInspectV6',JSON.stringify(db));}catch(e){console.warn('APAI local save failed',e);}
  }
  function currentJob(){return typeof cur==='function'?cur():null;}
  function showToast(message,type='info',hold=2600){
    let t=$('apaiAgentToast');
    if(!t){t=document.createElement('div');t.id='apaiAgentToast';t.className='apaiAgentToast';document.body.appendChild(t);}
    t.className='apaiAgentToast '+type;t.innerHTML=`<b>${esc(agent())}</b><span>${esc(message)}</span>`;
    requestAnimationFrame(()=>t.classList.add('on'));
    clearTimeout(state.activeToast);
    if(hold)state.activeToast=setTimeout(()=>t.classList.remove('on'),hold);
  }
  function injectStyles(){
    if($('apai-ai-v16-styles'))return;
    const s=document.createElement('style');s.id='apai-ai-v16-styles';s.textContent=`
      .apaiAgentToast{position:fixed;left:50%;top:calc(82px + env(safe-area-inset-top));z-index:500;transform:translate(-50%,-18px);opacity:0;pointer-events:none;min-width:min(92vw,360px);max-width:min(92vw,620px);padding:12px 15px;border-radius:17px;background:linear-gradient(145deg,#13263b,#08121e);border:1px solid #65d8ff88;box-shadow:0 16px 42px #000b,0 0 25px #21a5ff44;color:#eaf8ff;transition:opacity .16s ease,transform .16s ease}.apaiAgentToast.on{opacity:1;transform:translate(-50%,0)}.apaiAgentToast b{display:block;color:#6ed7ff;letter-spacing:.08em;text-transform:uppercase;font-size:11px}.apaiAgentToast span{display:block;margin-top:3px;font-weight:780}.apaiAgentToast.warn{border-color:#ffbd5688;box-shadow:0 16px 42px #000b,0 0 25px #ff9a2c3d}.apaiAgentToast.warn b{color:#ffd47d}.apaiAgentToast.good{border-color:#4fe0a688}.apaiAgentToast.good b{color:#7df0bd}
      .agentPanel{background:linear-gradient(145deg,#13263b,#09131f);border:1px solid #43bfff55;box-shadow:inset 1px 1px 0 #ffffff12,0 12px 28px #0007;border-radius:22px;padding:15px}.agentPanel .agentName{font-size:20px;font-weight:950;color:#6bd3ff;text-shadow:0 0 16px #2db9ff66}.agentWorking{display:flex;gap:6px;align-items:center;color:#b9daef}.agentWorking i{width:7px;height:7px;border-radius:50%;background:#56cbff;box-shadow:0 0 12px #4fc7ff;animation:agentPulse 1s infinite}.agentWorking i:nth-child(2){animation-delay:.15s}.agentWorking i:nth-child(3){animation-delay:.3s}@keyframes agentPulse{50%{opacity:.25;transform:scale(.7)}}
      .agentSuggestion{border:1px solid #34536c;border-radius:17px;padding:12px;margin:9px 0;background:linear-gradient(145deg,#101d2b,#0a131e)}.agentSuggestion.selected{border-color:#69d3ff;box-shadow:0 0 18px #25baff55}.agentSuggestion h3{margin:0 0 5px;color:#f5fbff}.agentConfidence{display:inline-block;border-radius:999px;padding:4px 8px;background:#102e45;color:#8fddff;font-size:11px;font-weight:900}.agentQuality{border-left:4px solid #42bfff;background:#0b1c2a;border-radius:10px;padding:9px 11px;margin:10px 0}.agentQuality.warn{border-left-color:#ffae3d;background:#2c200d}.agentSafety{border-left:4px solid #ff6760;background:#2b1111;border-radius:10px;padding:9px 11px;margin:10px 0}.agentActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.agentActions .btn{width:100%}.agentManual{margin-top:12px;border-top:1px solid #2c4052;padding-top:12px}.agentCallSignPreview{font-size:12px;color:#9eb4c7;margin-top:5px}
      .top b{letter-spacing:.02em}.apaiPowered{font-size:10px!important;color:#79cfff!important;letter-spacing:.08em;text-transform:uppercase}
      @media(max-width:620px){.agentActions{grid-template-columns:1fr}.apaiAgentToast{top:calc(72px + env(safe-area-inset-top))}}
    `;document.head.appendChild(s);
  }
  function brandUI(){
    document.title='APAI Inspect';
    const title=document.querySelector('.top b');if(title)title.textContent='APAI Inspect';
    const sub=document.querySelector('.top small');if(sub){sub.textContent='Property intelligence for the field';sub.classList.add('apaiPowered');}
    document.querySelectorAll('h2').forEach(h=>{if(h.textContent.trim()==='InspectAI Vision')h.textContent='APAI Visual Intelligence';if(h.textContent.trim()==='InspectAI Memory')h.textContent='Agent Memory';});
    document.querySelectorAll('*').forEach(el=>{if(el.children.length===0&&el.textContent){el.textContent=el.textContent.replace(/InspectAI Photo Suggestion/g,`${agent()} Photo Review`).replace(/InspectAI Memory/g,'Agent Memory');}});
  }
  function addAgentSettings(){
    const panel=$('settings');if(!panel||$('apaiAgentSettings'))return;
    const wrap=document.createElement('section');wrap.id='apaiAgentSettings';wrap.innerHTML=`
      <h2>APAI Visual Intelligence</h2>
      <div class="agentPanel">
        <div class="agentName">Name Your Agent</div>
        <p class="muted">APAI is the intelligence. The call sign is the field assistant speaking to the inspector.</p>
        <div class="field"><label>Agent call sign</label><input id="agentCallSign" value="${esc(agent())}" maxlength="28" autocapitalize="words" spellcheck="true"></div>
        <div class="field"><label>Prompt style</label><select id="agentStyle"><option>Concise</option><option>Professional</option><option>Coach</option></select></div>
        <div class="agentCallSignPreview" id="agentPreview">${esc(agent())}: I’m ready to review inspection photos.</div>
        <button class="btn gold full" id="saveAgentSettings">Save Agent</button>
      </div>`;
    panel.prepend(wrap);
    $('agentStyle').value=settings().agentStyle||'Concise';
    $('agentCallSign').addEventListener('input',e=>$('agentPreview').textContent=`${e.target.value||'Agent'}: I’m ready to review inspection photos.`);
    $('saveAgentSettings').onclick=()=>{settings().agentCallSign=$('agentCallSign').value.trim()||'Watson';settings().agentStyle=$('agentStyle').value;persist();brandUI();showToast('Call sign saved. I’m ready to help.','good');};
  }
  function contextFor(m){
    const j=currentJob(),r=j?.rooms?.find(x=>x.id===m.roomId),f=j?.findings?.find(x=>x.id===m.findingId);
    const memory=(settings().aiMemory||[]).filter(x=>!x.hidden&&(x.component===f?.component||x.areaType===r?.type)).slice(-10);
    return {project:{address:j?.address||'',inspectionType:j?.type||''},area:r?.name||m.room||'Unassigned',areaType:r?.type||'',component:f?.component||m.component||'General photo',checklistItem:f?.itemKey||'',existingIssue:f?.title||'',caption:m.caption||'',gps:m.gps||null,homePin:m.homePin||null,approvedExamples:memory.map(x=>({title:x.title,narrative:x.narrative,recommendation:x.recommendation,classification:x.classification}))};
  }
  async function analyze(mediaId,{autoOpen=true}={}){
    const j=currentJob(),m=j?.media?.find(x=>x.id===mediaId);if(!m||m.kind!=='photo')return;
    m.ai={status:'analyzing',stage:'Saved locally',requested:new Date().toISOString()};persist();
    showToast('Photo secured. Reviewing image quality and visible conditions…','info',0);
    const stages=['Checking image quality…','Reviewing visible components…','Looking for damage, defects, and safety concerns…','Drafting inspector-ready descriptions…'];
    let stage=0;const timer=setInterval(()=>{if(stage<stages.length)showToast(stages[stage++],'info',0)},1050);
    try{
      const res=await fetch('/api/analyze-photo',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({image:m.data,context:contextFor(m),agentName:agent(),style:settings().agentStyle||'Concise'})});
      if(!res.ok){let detail='';try{detail=(await res.json()).error||''}catch{}throw new Error(detail||'APAI intelligence service unavailable');}
      const data=await res.json();
      m.ai={status:'ready',suggestion:data,completed:new Date().toISOString()};persist();
      clearInterval(timer);
      if(data.photoQuality?.usable===false)showToast(data.photoQuality.feedback||'Take another photo for a clearer review.','warn',5000);
      else showToast(data.issueDetected?`I found ${data.suggestions?.length||1} item${(data.suggestions?.length||1)===1?'':'s'} worth reviewing.`:'No clear defect identified. Review the photo before continuing.','good',3600);
      if(autoOpen)review(mediaId);
    }catch(err){
      clearInterval(timer);m.ai={status:'queued',error:'Photo saved. Analysis queued until a connection is available.',requested:new Date().toISOString()};persist();showToast('I’m offline. The photo is safe and queued for review.','warn',4500);
    }
  }
  function suggestionCard(s,i){
    return `<label class="agentSuggestion ${i===0?'selected':''}" data-suggestion="${i}"><div class="row"><input type="radio" name="agentChoice" value="${i}" ${i===0?'checked':''}><h3 class="grow">${esc(s.title||'Visible condition')}</h3><span class="agentConfidence">${Math.round(Number(s.confidence||0)*100)}% confidence</span></div><p>${esc(s.narrative||'')}</p><p class="small muted"><b>Suggested classification:</b> ${esc(s.classification||'Information')}</p></label>`;
  }
  function review(mediaId){
    const j=currentJob(),m=j?.media?.find(x=>x.id===mediaId),a=m?.ai?.suggestion;if(!m||!a)return;
    const suggestions=(a.suggestions?.length?a.suggestions:[{title:a.title,narrative:a.narrative,recommendation:a.recommendation,classification:a.classification,confidence:a.confidence??0.6}]).filter(x=>x&&x.title);
    const quality=a.photoQuality||{};
    window.__apaiReviewMedia=mediaId;
    show(`<h2>${esc(agent())} Photo Review</h2><div class="shot"><img src="${m.data}" alt="Inspection photo under review"></div>
      <div class="agentQuality ${quality.usable===false?'warn':''}"><b>Photo quality:</b> ${esc(quality.feedback||'Usable for inspector review.')}${quality.captureTip?`<br><span class="small">Next photo: ${esc(quality.captureTip)}</span>`:''}</div>
      ${a.safetyEscalation?`<div class="agentSafety"><b>Inspector attention:</b> ${esc(a.safetyEscalation)}</div>`:''}
      <div class="notice"><b>Inspector approval required.</b> ${esc(agent())} identifies visible conditions only and never replaces professional judgment.</div>
      <div id="agentSuggestions">${suggestions.map(suggestionCard).join('')||'<div class="card muted">No clear defect suggestion. Add your own description if needed.</div>'}</div>
      <div class="agentActions"><button class="btn gold" onclick="window.APAIVisual.useSelected('${mediaId}')">Use Selected Description</button><button class="btn soft" onclick="window.APAIVisual.manual('${mediaId}')">Type My Own</button><button class="btn soft" onclick="window.APAIVisual.voice('${mediaId}')">🎙 Speak My Own</button><button class="btn dark" onclick="window.APAIVisual.reanalyze('${mediaId}')">Analyze Again</button><button class="btn soft" onclick="openPhotoEditor('${mediaId}')">✎ Mark Up Photo</button><button class="btn dark" onclick="closeModal()">Keep Photo Only</button></div>`);
    document.querySelectorAll('.agentSuggestion').forEach(x=>x.addEventListener('click',()=>{document.querySelectorAll('.agentSuggestion').forEach(y=>y.classList.toggle('selected',y===x));}));
  }
  function selectedSuggestion(m){const a=m.ai?.suggestion;const i=Number(document.querySelector('input[name="agentChoice"]:checked')?.value||0);return (a?.suggestions?.[i])||a||{};}
  function issueEditor(mediaId,s,manual=false){
    const j=currentJob(),m=j.media.find(x=>x.id===mediaId),r=j.rooms.find(x=>x.id===m.roomId);
    show(`<h2>${manual?'Create Your Own Description':`Review ${esc(agent())}'s Draft`}</h2><div class="shot"><img src="${m.data}" alt="Inspection photo"></div>
      <div class="field"><label>Issue title</label><input id="apaiTitle" value="${manual?'':esc(s.title||'')}" spellcheck="true" autocorrect="on"></div>
      <div class="field"><label>Classification</label><select id="apaiClass">${['Repair','Monitor','Safety','Information','Limitation'].map(x=>`<option ${x===(s.classification||'Repair')?'selected':''}>${x}</option>`).join('')}</select></div>
      <div class="field"><label>Description</label><textarea id="apaiNarrative" spellcheck="true" autocorrect="on">${manual?'':esc(s.narrative||'')}</textarea></div>
      <div class="field"><label>Recommendation</label><textarea id="apaiRecommendation" spellcheck="true" autocorrect="on">${manual?'':esc(s.recommendation||'')}</textarea></div>
      <div class="field"><label>Exact location</label><input id="apaiLocation" value="${esc(s.locationSuggestion||m.caption||'')}" spellcheck="true"></div>
      <div class="row"><button class="btn soft voiceBtn" onclick="startVoice('apaiNarrative',this)">🎙 Voice Description</button><button class="btn soft" onclick="openPhotoEditor('${mediaId}')">✎ Mark Up</button><button class="btn gold grow" onclick="window.APAIVisual.approve('${mediaId}')">✓ Approve & Create Issue</button></div>`);
  }
  function approve(mediaId){
    const j=currentJob(),m=j.media.find(x=>x.id===mediaId),r=j.rooms.find(x=>x.id===m.roomId);let f=j.findings.find(x=>x.id===m.findingId);
    const data={title:$('apaiTitle').value.trim(),classification:$('apaiClass').value,narrative:$('apaiNarrative').value.trim(),recommendation:$('apaiRecommendation').value.trim(),location:$('apaiLocation').value.trim()};
    if(!data.title||!data.narrative)return alert('Enter an issue title and description.');
    if(f){Object.assign(f,{title:data.title,level:data.classification,narrative:data.narrative,recommendation:data.recommendation,location:data.location,aiAssisted:true,agentCallSign:agent()});}
    else{const id=uuid();f={id,roomId:r?.id||'',room:r?.name||m.room||'Unassigned',component:m.component||'Photo Observation',itemKey:'',level:data.classification,title:data.title,location:data.location,narrative:data.narrative,recommendation:data.recommendation,custom:false,photoRequired:false,mediaIds:[m.id],aiAssisted:true,agentCallSign:agent(),created:new Date().toISOString()};j.findings.push(f);m.findingId=id;}
    m.ai.status='approved';m.ai.approvedFindingId=f.id;
    if(settings().aiLearning!==false){const memory=settings().aiMemory||[];memory.push({id:uuid(),areaType:r?.type||'',component:f.component||'',title:f.title,narrative:f.narrative,recommendation:f.recommendation,classification:f.level,agentCallSign:agent(),approved:new Date().toISOString()});settings().aiMemory=memory.slice(-750);}
    persist();closeModal();if(typeof save==='function')save();showToast('Approved description saved to the inspection.','good');
  }
  function retryQueue(){const j=currentJob();(j?.media||[]).filter(m=>m.kind==='photo'&&(!m.ai||m.ai.status==='queued')).forEach(m=>analyze(m.id,{autoOpen:false}));}
  function patchGlobalFunctions(){
    window.analyzeMediaAI=analyze;
    window.reviewAISuggestion=review;
    if(typeof renderAIStatus==='function')window.renderAIStatus=function(m){if(!m.ai)return `<span class="badge aiTag">${esc(agent())} pending</span>`;if(m.ai.status==='analyzing')return `<span class="badge aiTag aiWorking">${esc(agent())} analyzing…</span>`;if(m.ai.status==='queued')return `<button class="btn soft" onclick="window.APAIVisual.reanalyze('${m.id}')">${esc(agent())} queued · Retry</button>`;if(m.ai.status==='ready')return `<button class="btn soft" onclick="window.APAIVisual.review('${m.id}')">✨ Review ${esc(agent())}</button>`;if(m.ai.status==='approved')return `<span class="badge done">${esc(agent())} approved</span>`;return '';};
    window.InspectAI={...(window.InspectAI||{}),retryQueue};
    window.APAIVisual={version:UPGRADE_VERSION,analyze,review,reanalyze:id=>analyze(id,{autoOpen:true}),useSelected:id=>{const m=currentJob().media.find(x=>x.id===id);issueEditor(id,selectedSuggestion(m),false);},manual:id=>issueEditor(id,{},true),voice:id=>{issueEditor(id,{},true);setTimeout(()=>startVoice('apaiNarrative',document.querySelector('.voiceBtn')),100);},approve,retryQueue};
  }
  function initialize(){injectStyles();settings();brandUI();addAgentSettings();patchGlobalFunctions();window.addEventListener('online',retryQueue);showToast('APAI Visual Intelligence is ready.','good',2200);}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(initialize,0));else setTimeout(initialize,0);
})();

/* APAI Intelligence v17: app-wide assistant, voice wake phrase, contextual Q&A and safe field fill */
(()=>{
  const V='18.0';
  const getDB=()=>window.db||{};
  const cfg=()=>{const d=getDB();d.settings=d.settings||{};d.settings.agentCallSign=d.settings.agentCallSign||'Watson';d.settings.agentStyle=d.settings.agentStyle||'Concise';d.settings.wakeEnabled=d.settings.wakeEnabled!==false;return d.settings};
  const name=()=>cfg().agentCallSign||'Watson';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const save=()=>{try{window.saveDB?.()}catch{}}
  function context(){
    const d=getDB(), job=window.currentJob?.()||d.jobs?.find?.(j=>j.id===d.currentJobId)||null;
    const area=job?.areas?.find?.(a=>a.id===job.currentAreaId)||null;
    return {app:'APAI Inspect',version:V,screen:document.querySelector('.tab.active,.nav.active,[aria-current="page"]')?.textContent?.trim()||document.title,project:job?{id:job.id,address:job.address||job.propertyAddress||'',client:job.client||job.clientName||'',template:job.template||'Standard',areas:(job.areas||[]).map(a=>({id:a.id,name:a.name,type:a.type,progress:a.progress,status:a.status,items:a.items?.map(i=>({id:i.id,label:i.label,status:i.status,issueCount:i.issues?.length||0}))})) ,findings:(job.findings||[]).map(f=>({id:f.id,area:f.area||f.areaName,title:f.title,class:f.classification,location:f.location,narrative:f.narrative,photoCount:f.mediaIds?.length||0})),media:(job.media||[]).map(m=>({id:m.id,areaId:m.areaId,caption:m.caption,aiStatus:m.ai?.status}))}:null,currentArea:area?{id:area.id,name:area.name,type:area.type}:null,settings:{agentCallSign:name(),agentStyle:cfg().agentStyle}};
  }
  function styles(){if(document.getElementById('apaiAgent17Style'))return;const s=document.createElement('style');s.id='apaiAgent17Style';s.textContent=`
  .apaiAskOrb{position:fixed;right:18px;bottom:calc(18px + env(safe-area-inset-bottom));z-index:9000;border:1px solid #65d8ff88;background:linear-gradient(145deg,#173b58,#07131f);color:#fff;border-radius:999px;padding:13px 17px;font-weight:950;box-shadow:0 10px 28px #000b,0 0 24px #31c6ff55;cursor:pointer}.apaiAskOrb:active{box-shadow:inset 0 3px 8px #000c,0 0 30px #43cbff88}.apaiAgent17{position:fixed;inset:0;z-index:9999;background:#02070dcc;backdrop-filter:blur(8px);display:flex;align-items:flex-start;justify-content:center;padding:7vh 12px 20px}.apaiAgent17Card{width:min(720px,100%);max-height:86vh;overflow:auto;background:linear-gradient(145deg,#12273b,#07111c);border:1px solid #54cfff99;border-radius:24px;padding:16px;box-shadow:0 24px 70px #000,0 0 42px #28bfff44}.apaiAgent17Head{display:flex;align-items:center;justify-content:space-between;gap:12px}.apaiAgent17Name{font-size:24px;font-weight:1000;color:#7adfff;text-shadow:0 0 18px #3bcaff77}.apaiAgent17Log{min-height:180px;max-height:45vh;overflow:auto;margin:12px 0;padding:10px;border-radius:16px;background:#06101a;border:1px solid #20384d}.apaiMsg{padding:10px 12px;border-radius:14px;margin:8px 0;white-space:pre-wrap}.apaiMsg.user{background:#153851;margin-left:12%}.apaiMsg.agent{background:#101f2d;border-left:3px solid #55d0ff;margin-right:8%}.apaiAgent17Composer{display:grid;grid-template-columns:1fr auto auto;gap:8px}.apaiAgent17Composer textarea{min-height:54px;background:#071522;color:#fff;border:1px solid #37546b;border-radius:14px;padding:10px;font:inherit}.apaiAgent17Actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.apaiAgent17 button{border:1px solid #4fcfff66;background:linear-gradient(145deg,#173850,#0a1a28);color:#fff;border-radius:13px;padding:10px 12px;font-weight:900}.apaiAgent17 button.danger{border-color:#ff6b6b99}.apaiFillReview{margin-top:12px;border:1px solid #f6b84a88;background:#281d08;border-radius:16px;padding:12px}.apaiFillRow{display:grid;grid-template-columns:1fr 1.2fr;gap:8px;margin:7px 0}.apaiListening{animation:apaiPulse 1s infinite}@keyframes apaiPulse{50%{box-shadow:0 0 38px #43d5ff}}

  /* v17.1 voice and panel stability */
  .apaiAgent17,.apaiAgent17 *{-webkit-user-select:none;user-select:none}
  .apaiAgent17 textarea,.apaiAgent17 input{-webkit-user-select:text;user-select:text}
  .apaiAgent17Card{width:min(760px,94vw)!important;max-height:min(78vh,680px)!important;padding:14px!important}
  .apaiAgent17Log{min-height:110px!important;max-height:250px!important}
  .apaiAgent17Head{position:sticky;top:0;z-index:2;background:#091622;padding-bottom:8px}
  #apaiTalk.apaiListening{color:#fff!important;border-color:#3cffb0!important;box-shadow:0 0 0 2px #3cffb033,0 0 24px #3cffb077!important;background:linear-gradient(145deg,#12664e,#08271f)!important}
  #apaiTalk.apaiListening::after{content:'Listening...';margin-left:7px;font-size:12px;letter-spacing:.04em}
  .apaiAgent17Actions button,.apaiAgent17Composer button,#apaiAgentClose{transition:box-shadow .16s ease,border-color .16s ease,background .16s ease!important;transform:none!important}
  @media(max-width:640px){.apaiAgent17{align-items:flex-start!important;padding-top:calc(10px + env(safe-area-inset-top))!important}.apaiAgent17Card{max-height:86vh!important}.apaiAgent17Composer{grid-template-columns:1fr 78px 68px!important}.apaiAgent17Actions{grid-template-columns:1fr 1fr!important}}
  `;document.head.appendChild(s)}
  function addMsg(role,text){const l=document.getElementById('apaiAgent17Log');if(!l)return;l.insertAdjacentHTML('beforeend',`<div class="apaiMsg ${role}"><b>${role==='agent'?esc(name()):'You'}</b><br>${esc(text)}</div>`);l.scrollTop=l.scrollHeight}
  function open(q=''){styles();let m=document.getElementById('apaiAgent17');if(!m){m=document.createElement('div');m.id='apaiAgent17';m.className='apaiAgent17';m.innerHTML=`<div class="apaiAgent17Card"><div class="apaiAgent17Head"><div><div class="apaiAgent17Name">${esc(name())}</div><small>APAI Intelligence · Second set of eyes</small></div><button id="apaiAgentClose">Close</button></div><div id="apaiAgent17Log" class="apaiAgent17Log"></div><div id="apaiFillReview"></div><div class="apaiAgent17Composer"><textarea id="apaiAgentPrompt" spellcheck="true" placeholder="Ask ${esc(name())} anything about this inspection or APAI Inspect..."></textarea><button id="apaiTalk">🎙 Talk</button><button id="apaiSend">Send</button></div><div class="apaiAgent17Actions"><button data-q="What is incomplete in the current area?">What am I missing?</button><button data-q="Find every Repair or Safety item missing a linked issue or photo.">Quality check</button><button data-q="Fill fields on this screen using only verified project data. Propose changes for approval.">Fill this screen</button><button data-q="Explain how to use the current screen.">Help with this screen</button></div></div>`;document.body.appendChild(m);m.querySelector('#apaiAgentClose').onclick=()=>m.remove();m.querySelector('#apaiSend').onclick=send;m.querySelector('#apaiTalk').onclick=listen;m.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{m.querySelector('#apaiAgentPrompt').value=b.dataset.q;send()});addMsg('agent',`Ready. Ask me about this inspection, the report, missing work, app functions, or fields I can help complete.`)}if(q){m.querySelector('#apaiAgentPrompt').value=q;send()}}
  function inspectionSnapshot(){
    const j=typeof cur==='function'?cur():null;
    if(!j)return {job:null,unanswered:0,flaggedWithoutIssue:0,missingPhotos:0,incompleteAreas:0,queuedPhotos:0};
    let unanswered=0,flaggedWithoutIssue=0,missingPhotos=0,incompleteAreas=0,queuedPhotos=0;
    (j.rooms||[]).forEach(r=>{let areaOpen=0;(r.groups||[]).forEach(g=>(g.items||[]).forEach(i=>{if(!i.status||i.status==='Not Inspected'){unanswered++;areaOpen++}if(['Repair','Monitor','Safety'].includes(i.status)&&!(j.findings||[]).some(f=>f.roomId===r.id&&(f.itemKey===i.key||f.item===i.name))){flaggedWithoutIssue++;areaOpen++}}));if(areaOpen)incompleteAreas++});
    (j.findings||[]).forEach(f=>{if(f.photoRequired&&!(f.mediaIds||[]).length)missingPhotos++});
    (j.media||[]).forEach(m=>{if(['queued','pending','error'].includes(m.ai?.status))queuedPhotos++});
    return {job:j,unanswered,flaggedWithoutIssue,missingPhotos,incompleteAreas,queuedPhotos};
  }
  function localNavigate(label){
    const q=String(label||'').toLowerCase();
    const map=[['settings','settings'],['home','home'],['projects','projects'],['inspect','inspect'],['findings','findings'],['media','media'],['photos','media'],['export','export']];
    const hit=map.find(([k])=>q.includes(k));if(hit&&typeof go==='function'){go(hit[1]);return true}
    if((q.includes('report')||q.includes('preview'))&&typeof previewReport==='function'){previewReport();return true}
    return false;
  }
  function addAreaLocally(type){
    const j=typeof cur==='function'?cur():null;if(!j)return 'Open a project first, then ask me to add the area.';
    const clean=type.replace(/\b(room|area)\b/ig,'').trim();
    const allowed={'bed':'Bedroom','bedroom':'Bedroom','bath':'Bathroom','bathroom':'Bathroom','kitchen':'Kitchen','office':'Office','garage':'Garage','attic':'Attic','crawlspace':'Crawlspace','basement':'Basement','laundry':'Laundry / Mudroom','mudroom':'Laundry / Mudroom','living':'Living Room','dining':'Dining Room','entry':'Entry / Living Room','hall':'Hallway'};
    const key=Object.keys(allowed).find(k=>clean.toLowerCase().includes(k));const areaType=key?allowed[key]:'';
    if(!areaType)return 'Tell me the area type, such as bedroom, bathroom, kitchen, garage, attic, crawlspace, or office.';
    if(!confirm(`${name()} can add a new ${areaType} to this inspection. Add it now?`))return `Okay. I did not add the ${areaType}.`;
    if(typeof quickAddWalkArea==='function'){quickAddWalkArea(areaType,areaType);return `${areaType} added and opened.`}
    if(typeof addRoom==='function'){addRoom();return `The Add Area screen is open. ${areaType} is ready for inspector confirmation.`}
    return 'I could not access the area-creation control on this screen.';
  }
  function localAnswer(q){
    const text=String(q||'').trim(),low=text.toLowerCase(),snap=inspectionSnapshot(),j=snap.job;
    if(/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(low))return `Ready. I can review this inspection, navigate the app, add areas with confirmation, open the report, explain this screen, and identify missing work.`;
    if(/what.*missing|incomplete|quality check|nothing gets missed|what.*left/.test(low)){
      if(!j)return 'Open a project and I can review what is incomplete.';
      return `Local quality review: ${snap.unanswered} checklist items remain unanswered, ${snap.flaggedWithoutIssue} Repair/Monitor/Safety items need linked issues, ${snap.missingPhotos} required photos are missing, and ${snap.incompleteAreas} areas remain incomplete.${snap.queuedPhotos?` ${snap.queuedPhotos} photos are waiting for AI analysis.`:''}`;
    }
    if(/summari[sz]e.*inspection|project summary|status.*inspection/.test(low)){
      if(!j)return 'Open a project and I can summarize it.';
      return `${j.address||'Current project'} has ${(j.rooms||[]).length} areas, ${(j.findings||[]).length} findings, and ${(j.media||[]).length} media items. ${snap.incompleteAreas} areas remain incomplete.`;
    }
    if(/help.*screen|how.*use|what.*screen|what can you do/.test(low))return 'I can review incomplete work, navigate Home, Projects, Inspect, Settings, Findings, Media, and Report Preview, add common areas with confirmation, explain completion rules, and help prepare inspection findings. Remote intelligence adds deeper questions, product research, photo analysis, and field autofill.';
    if(/open|go to|take me to|show/.test(low)&&localNavigate(low))return `Opening ${text.replace(/^(open|go to|take me to|show)\s*/i,'')}.`;
    const add=low.match(/add(?: a| an)?\s+(.+)/);if(add)return addAreaLocally(add[1]);
    if(/why.*complete|can.?t.*complete|completion rule/.test(low))return 'An area cannot complete until every applicable item has a status. Repair, Monitor, and Safety require a linked issue; Inaccessible requires a limitation; and custom issues require a supporting photo.';
    if(/photos?.*(queued|waiting|analy)/.test(low))return `${snap.queuedPhotos} photo${snap.queuedPhotos===1?' is':'s are'} waiting for AI analysis.`;
    if(/findings?|issues?/.test(low)&&j)return `This inspection currently has ${(j.findings||[]).length} findings. ${snap.flaggedWithoutIssue} flagged checklist items still need a linked issue and ${snap.missingPhotos} required photos are missing.`;
    return '';
  }
  async function send(){const box=document.getElementById('apaiAgentPrompt'),q=box?.value.trim();if(!q)return;box.value='';addMsg('user',q);addMsg('agent','Working…');const log=document.getElementById('apaiAgent17Log');const temp=log?.lastElementChild;try{const r=await fetch(agentEndpoint(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,context:context(),allowedActions:['navigate','propose_field_values','open_report_preview','list_incomplete','create_draft_finding','add_area','open_settings','open_media','open_findings','none']})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Agent service unavailable');temp?.remove();addMsg('agent',data.answer||'I do not have enough verified information.');if(data.proposedFields?.length)reviewFields(data.proposedFields);if(data.action?.type)handleAction(data.action)}catch(e){temp?.remove();const local=localAnswer(q);if(local){addMsg('agent',local);return}addMsg('agent',navigator.onLine?'APAI Intelligence is not connected yet. Your inspection still works normally. Open Settings > Voice & Agent to test or configure the secure service.':'You are offline. I can still save inspection work; this request is queued until service returns.');queue(q)}}
  function queue(q){const d=getDB();d.agentQueue=d.agentQueue||[];d.agentQueue.push({id:'aq'+Date.now(),question:q,context:context(),createdAt:new Date().toISOString()});save()}
  function eligibleFields(){return [...document.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=button]),textarea,select')].filter(el=>!el.disabled&&!el.readOnly&&el.offsetParent!==null).map((el,i)=>({key:el.id||el.name||`field_${i}`,label:document.querySelector(`label[for="${CSS.escape(el.id||'')}"]`)?.textContent?.trim()||el.getAttribute('aria-label')||el.placeholder||el.name||`Field ${i+1}`,type:el.tagName.toLowerCase(),value:el.value||''}))}
  function reviewFields(items){const valid=items.filter(x=>x.key&&x.value!==undefined);if(!valid.length)return;const box=document.getElementById('apaiFillReview');box.className='apaiFillReview';box.innerHTML=`<b>${esc(name())} can fill ${valid.length} field${valid.length===1?'':'s'}.</b><div>${valid.map((x,i)=>`<label class="apaiFillRow"><span>${esc(x.label||x.key)}</span><input data-fi="${i}" value="${esc(x.value)}"></label>`).join('')}</div><div class="apaiAgent17Actions"><button id="apaiApplyFill">Review & Apply</button><button id="apaiRejectFill" class="danger">Reject</button></div>`;box.querySelector('#apaiRejectFill').onclick=()=>box.replaceChildren();box.querySelector('#apaiApplyFill').onclick=()=>{const fields=eligibleFields(),changes=[];valid.forEach((x,i)=>{const f=fields.find(y=>y.key===x.key||y.label===x.label);const el=f&&[...document.querySelectorAll('input,textarea,select')].find((z,j)=>(z.id||z.name||`field_${j}`)===f.key);if(el){const v=box.querySelector(`[data-fi="${i}"]`).value;changes.push({field:f.label,from:el.value,to:v});el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}});save();addMsg('agent',`Applied ${changes.length} approved field value${changes.length===1?'':'s'}.`);box.replaceChildren()}}
  function handleAction(a){if(!a||!a.type)return;if(a.type==='open_report_preview'){if(typeof previewReport==='function')previewReport();return}if(a.type==='add_area'&&a.target){addAreaLocally(String(a.target));return}if(a.type==='open_settings'){localNavigate('settings');return}if(a.type==='open_media'){localNavigate('media');return}if(a.type==='open_findings'){localNavigate('findings');return}if(a.type==='navigate'&&a.target){if(localNavigate(String(a.target)))return;const el=[...document.querySelectorAll('button,a,[data-tab]')].find(x=>x.textContent.trim().toLowerCase().includes(String(a.target).toLowerCase()));el?.click()}}
  let activeVoiceRecognition=null,voiceStarted=false,wakeRecognition=null,wakeRestartTimer=null;
  function stopVoice(silent=true){if(!activeVoiceRecognition)return;try{activeVoiceRecognition.onend=null;activeVoiceRecognition.onerror=null;activeVoiceRecognition.abort()}catch{}activeVoiceRecognition=null;voiceStarted=false;const b=document.getElementById('apaiTalk');b?.classList.remove('apaiListening');if(!silent)addMsg('agent','Voice input stopped.')}
  function listen(){
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SR){addMsg('agent','Voice recognition is not available in this browser. Use the iPhone keyboard microphone or type your request.');return}
    stopVoice(true);
    if(wakeRecognition){try{wakeRecognition.abort()}catch{}wakeRecognition=null}
    const b=document.getElementById('apaiTalk'),r=new SR();activeVoiceRecognition=r;voiceStarted=false;
    r.lang='en-US';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;b?.classList.add('apaiListening');b?.setAttribute('aria-label',`${name()} is listening`);
    r.onstart=()=>{voiceStarted=true};
    r.onresult=e=>{let text='';for(let i=e.resultIndex;i<e.results.length;i++)text+=e.results[i][0].transcript;const box=document.getElementById('apaiAgentPrompt');if(box)box.value=text.trim();if(e.results[e.results.length-1]?.isFinal&&text.trim()){activeVoiceRecognition=null;b?.classList.remove('apaiListening');send()}};
    r.onerror=e=>{const code=e?.error||'unknown';activeVoiceRecognition=null;b?.classList.remove('apaiListening');if(['aborted','no-speech'].includes(code))return;const msg=code==='not-allowed'||code==='service-not-allowed'?'Microphone access is blocked. Allow microphone access in browser settings, then try Talk again.':code==='audio-capture'?'No microphone was detected. Check the device microphone and try again.':code==='network'?'Voice service is temporarily unavailable. Type the request or try again when connected.':`Voice input could not start (${code}).`;addMsg('agent',msg)};
    r.onend=()=>{activeVoiceRecognition=null;b?.classList.remove('apaiListening');b?.setAttribute('aria-label','Talk to '+name())};
    try{r.start()}catch{activeVoiceRecognition=null;b?.classList.remove('apaiListening');if(voiceStarted)addMsg('agent','Voice input ended. Tap Talk to try again.')}
  }
  function startWake(){
    if(!cfg().wakeEnabled||activeVoiceRecognition)return;
    const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;
    clearTimeout(wakeRestartTimer);if(wakeRecognition){try{wakeRecognition.abort()}catch{}}
    const begin=()=>{if(!cfg().wakeEnabled||activeVoiceRecognition||document.visibilityState!=='visible')return;try{const r=new SR();wakeRecognition=r;r.lang='en-US';r.continuous=true;r.interimResults=true;r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript.toLowerCase();if(t.includes(`hey ${name().toLowerCase()}`)){wakeRecognition=null;try{r.abort()}catch{}open();setTimeout(()=>listen(),300);return}}};r.onerror=e=>{if(!['aborted','no-speech'].includes(e?.error||''))console.warn('Wake phrase unavailable:',e?.error)};r.onend=()=>{if(wakeRecognition===r)wakeRecognition=null;if(cfg().wakeEnabled&&!activeVoiceRecognition&&document.visibilityState==='visible')wakeRestartTimer=setTimeout(begin,1600)};r.start()}catch{wakeRestartTimer=setTimeout(begin,2000)}};begin()
  }
  function addEquipmentSettings(){
    const panel=document.getElementById('settings');if(!panel||document.getElementById('apaiVoiceEquipment'))return;
    const section=document.createElement('section');section.id='apaiVoiceEquipment';section.innerHTML=`
      <h2>Voice & Agent</h2>
      <div class="card">
        <div class="field"><label>Agent Call Sign</label><input id="apaiCallSignSetting" value="${esc(agent())}" autocapitalize="words"></div>
        <div class="field"><label>Secure AI Service URL</label><input id="apaiAgentEndpoint" value="${esc(settings().agentEndpoint||'')}" placeholder="Leave blank for same-site /api"></div>
        <div class="grid two">
          <div class="statusbox"><b>Microphone</b><div id="apaiMicStatus" class="muted small">Not checked</div></div>
          <div class="statusbox"><b>APAI Intelligence</b><div id="apaiServiceStatus" class="muted small">Not checked</div></div>
        </div>
        <div class="actions">
          <button class="btn gold" id="apaiGrantMic">Grant Microphone Access</button>
          <button class="btn" id="apaiTestMic">Test Microphone</button>
          <button class="btn soft" id="apaiTestService">Test AI Connection</button>
        </div>
        <label class="row"><input type="checkbox" id="apaiWakeToggle" ${settings().wakeEnabled?'checked':''}> Enable “Hey ${esc(agent())}” where supported</label>
        <label class="row"><input type="checkbox" id="apaiSpokenToggle" ${settings().spokenResponses?'checked':''}> Spoken responses</label>
        <p class="muted small">Voice permission must be granted by a direct tap. On iPhone, wake listening may be limited by Safari/PWA behavior; Talk and typed Ask ${esc(agent())} remain available.</p>
        <button class="btn full" id="apaiSaveVoiceAgent">Save Voice & Agent Settings</button>
      </div>
      <h2>Equipment Check</h2>
      <div class="card" id="apaiEquipmentCheck">
        <div class="row"><span>Camera / microphone APIs</span><b id="eqMedia">Checking…</b></div>
        <div class="row"><span>Location / GPS</span><b id="eqGeo">Checking…</b></div>
        <div class="row"><span>Offline storage</span><b id="eqStore">Checking…</b></div>
        <div class="row"><span>Speech recognition</span><b id="eqSpeech">Checking…</b></div>
        <div class="row"><span>Secure AI connection</span><b id="eqAI">Checking…</b></div>
        <button class="btn soft full" id="apaiRunEquipment">Run Equipment Check</button>
      </div>`;
    panel.appendChild(section);
    const micStatus=document.getElementById('apaiMicStatus'), svc=document.getElementById('apaiServiceStatus');
    async function requestMic(test=false){
      if(!navigator.mediaDevices?.getUserMedia){micStatus.textContent='Unavailable in this browser';return false}
      try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});micStatus.textContent='Granted ✓ Ready';micStatus.style.color='#7dffb2';if(test){const tr=stream.getAudioTracks()[0];micStatus.textContent=`Granted ✓ ${tr?.label||'Microphone ready'}`;}stream.getTracks().forEach(t=>t.stop());return true}
      catch(e){const n=e?.name||'';micStatus.textContent=n==='NotAllowedError'?'Blocked — allow microphone in browser/site settings':n==='NotFoundError'?'No microphone detected':`Unavailable (${n||'error'})`;micStatus.style.color='#ff9f9f';return false}
    }
    async function serviceTest(){svc.textContent='Checking…';const ok=await checkAgentService();svc.textContent=ok?'Connected ✓':'Not connected — set secure service URL';svc.style.color=ok?'#7dffb2':'#ffb56b';return ok}
    async function runEquipment(){
      document.getElementById('eqMedia').textContent=navigator.mediaDevices?.getUserMedia?'Ready':'Unavailable';
      document.getElementById('eqGeo').textContent=navigator.geolocation?'Ready':'Unavailable';
      try{localStorage.setItem('apai-eq-test','1');localStorage.removeItem('apai-eq-test');document.getElementById('eqStore').textContent='Ready'}catch{document.getElementById('eqStore').textContent='Blocked'}
      document.getElementById('eqSpeech').textContent=(window.SpeechRecognition||window.webkitSpeechRecognition)?'Available':'Use keyboard dictation';
      document.getElementById('eqAI').textContent=(await serviceTest())?'Connected':'Setup needed';
    }
    document.getElementById('apaiGrantMic').onclick=()=>requestMic(false);
    document.getElementById('apaiTestMic').onclick=()=>requestMic(true);
    document.getElementById('apaiTestService').onclick=serviceTest;
    document.getElementById('apaiRunEquipment').onclick=runEquipment;
    document.getElementById('apaiSaveVoiceAgent').onclick=()=>{
      settings().agentCallSign=document.getElementById('apaiCallSignSetting').value.trim()||'Watson';
      settings().agentEndpoint=document.getElementById('apaiAgentEndpoint').value.trim();
      settings().wakeEnabled=document.getElementById('apaiWakeToggle').checked;
      settings().spokenResponses=document.getElementById('apaiSpokenToggle').checked;persist();brandUI();showToast('Voice and agent settings saved.','good');
    };
    runEquipment();
  }
  function boot(){styles();addEquipmentSettings();if(!document.getElementById('apaiAskOrb')){const b=document.createElement('button');b.id='apaiAskOrb';b.className='apaiAskOrb';b.textContent=`Ask ${name()}`;b.onclick=()=>open();document.body.appendChild(b)}window.APAIAgent={version:V,open,listen,startWake,context,eligibleFields,setCallSign:n=>{cfg().agentCallSign=(n||'Watson').trim();save();document.getElementById('apaiAskOrb').textContent=`Ask ${name()}`}};}
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>{boot();setTimeout(startWake,1500)}):setTimeout(()=>{boot();startWake()},0)
})();


/* APAI Inspect v17.4 - reliable application-shell Watson launcher */
(function(){
  'use strict';
  const LAUNCHER_ID='apaiWatsonGlobalLauncher';
  const STYLE_ID='apaiWatsonGlobalLauncherStyles';
  let observer=null;
  let openLock=0;

  function callSign(){
    try{
      if(window.db?.settings?.agentCallSign) return String(window.db.settings.agentCallSign).trim()||'Watson';
      const raw=localStorage.getItem('apaInspectV6');
      const data=raw?JSON.parse(raw):null;
      return String(data?.settings?.agentCallSign||'Watson').trim()||'Watson';
    }catch{return 'Watson';}
  }
  function addStyles(){
    if(document.getElementById(STYLE_ID)) return;
    const st=document.createElement('style');st.id=STYLE_ID;
    st.textContent=`
      #${LAUNCHER_ID}{position:fixed!important;right:max(16px,env(safe-area-inset-right))!important;bottom:max(18px,calc(env(safe-area-inset-bottom) + 14px))!important;z-index:2147483640!important;display:flex!important;align-items:center!important;gap:9px!important;min-height:54px!important;padding:10px 17px!important;border:1px solid #6bddff!important;border-radius:999px!important;background:linear-gradient(145deg,#164366 0%,#0a1f31 52%,#06101a 100%)!important;color:#fff!important;font:900 15px/1.1 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif!important;letter-spacing:.01em!important;box-shadow:inset 1px 1px 0 #ffffff35,inset -2px -3px 5px #0009,0 12px 30px #000b,0 0 24px #31c7ff75!important;cursor:pointer!important;opacity:1!important;visibility:visible!important;pointer-events:auto!important;transform:none!important;user-select:none!important;-webkit-user-select:none!important;-webkit-tap-highlight-color:transparent!important;touch-action:manipulation!important;isolation:isolate!important}
      #${LAUNCHER_ID},#${LAUNCHER_ID} *{pointer-events:auto!important}
      #${LAUNCHER_ID}:hover,#${LAUNCHER_ID}:focus-visible{border-color:#b9f4ff!important;box-shadow:inset 1px 1px 0 #ffffff50,inset -2px -3px 5px #0009,0 12px 30px #000b,0 0 32px #31c7ffbb!important;outline:none!important}
      #${LAUNCHER_ID}:active{background:linear-gradient(145deg,#0a2236,#123a57)!important;box-shadow:inset 2px 3px 8px #000b,0 0 22px #31c7ffaa!important}
      #${LAUNCHER_ID} .apaiWatsonMark{display:grid!important;place-items:center!important;width:32px!important;height:32px!important;border-radius:50%!important;background:linear-gradient(145deg,#82e7ff,#159bd3 55%,#08618d)!important;color:#03101a!important;font-weight:1000!important;font-size:19px!important;box-shadow:inset 1px 1px 0 #fff9,0 0 18px #3dccffbb!important}
      #${LAUNCHER_ID} .apaiWatsonWords{display:flex!important;flex-direction:column!important;align-items:flex-start!important;gap:1px!important;white-space:nowrap!important}
      #${LAUNCHER_ID} .apaiWatsonWords small{font-size:10px!important;color:#9edcf5!important;font-weight:800!important;letter-spacing:.08em!important;text-transform:uppercase!important}
      @media(max-width:620px){#${LAUNCHER_ID}{right:12px!important;bottom:max(12px,calc(env(safe-area-inset-bottom) + 10px))!important;min-height:50px!important;padding:8px 13px!important}#${LAUNCHER_ID} .apaiWatsonMark{width:30px!important;height:30px!important}#${LAUNCHER_ID} .apaiWatsonWords small{display:none!important}}
      @media print{#${LAUNCHER_ID}{display:none!important}}
    `;
    document.head.appendChild(st);
  }
  function fallbackPanel(){
    let panel=document.getElementById('apaiWatsonFallbackPanel');
    if(panel){panel.hidden=false;return panel;}
    panel=document.createElement('div');
    panel.id='apaiWatsonFallbackPanel';
    panel.style.cssText='position:fixed;inset:0;z-index:2147483641;background:#02070ddd;backdrop-filter:blur(8px);display:flex;align-items:flex-start;justify-content:center;padding:7vh 12px 20px';
    panel.innerHTML=`<div style="width:min(720px,100%);max-height:86vh;overflow:auto;background:linear-gradient(145deg,#12273b,#07111c);border:1px solid #54cfff99;border-radius:24px;padding:16px;box-shadow:0 24px 70px #000,0 0 42px #28bfff44;color:#fff;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px"><div><div style="font-size:24px;font-weight:1000;color:#7adfff;text-shadow:0 0 18px #3bcaff77">${callSign()}</div><small style="color:#9fc7df">APAI Intelligence · Local mode ready</small></div><button id="apaiFallbackClose" style="border:1px solid #4fcfff66;background:#10283a;color:#fff;border-radius:13px;padding:10px 12px;font-weight:900">Close</button></div>
      <div style="margin:14px 0;padding:12px;border-radius:16px;background:#06101a;border:1px solid #20384d"><b>I'm ready to help locally.</b><p style="margin:7px 0;color:#b8cedd">The full intelligence service is still initializing or is unavailable. Your inspection remains fully usable. I can reconnect without closing this panel.</p><div id="apaiFallbackStatus" style="color:#ffd477;font-size:13px">Checking APAI Intelligence…</div></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button id="apaiFallbackRetry" style="border:1px solid #55d0ff;background:linear-gradient(145deg,#1f789f,#0a3650);color:#fff;border-radius:14px;padding:11px 14px;font-weight:900">Reconnect Intelligence</button><button id="apaiFallbackSettings" style="border:1px solid #39576c;background:#10202e;color:#fff;border-radius:14px;padding:11px 14px;font-weight:900">Open Settings</button></div>
    </div>`;
    document.body.appendChild(panel);
    panel.querySelector('#apaiFallbackClose').onclick=()=>panel.remove();
    panel.querySelector('#apaiFallbackSettings').onclick=()=>{panel.remove();try{if(typeof go==='function')go('settings')}catch(_){}};
    panel.querySelector('#apaiFallbackRetry').onclick=()=>retryAgent(panel);
    return panel;
  }
  function retryAgent(panel){
    const status=panel?.querySelector('#apaiFallbackStatus');
    if(status)status.textContent='Reconnecting APAI Intelligence…';
    if(window.APAIAgent && typeof window.APAIAgent.open==='function'){
      panel?.remove();window.APAIAgent.open();return true;
    }
    const legacy=document.getElementById('apaiAskOrb');
    if(legacy && typeof legacy.onclick==='function'){
      try{legacy.onclick();setTimeout(()=>{if(document.getElementById('apaiAgent17'))panel?.remove();},80);return true}catch(_){ }
    }
    if(status)status.textContent='Full intelligence is not connected yet. Local inspection functions remain available.';
    return false;
  }
  function openAgent(){
    const now=Date.now();
    if(now-openLock<300) return;
    openLock=now;
    if(window.APAIAgent && typeof window.APAIAgent.open==='function'){
      try{window.APAIAgent.open();}
      catch(err){console.error('APAI agent open failed',err);fallbackPanel();}
    }else{
      const panel=fallbackPanel();
      retryAgent(panel);
    }
    setTimeout(()=>{
      const panel=document.getElementById('apaiAgent17');
      if(panel){
        panel.style.setProperty('z-index','2147483641','important');
        const prompt=panel.querySelector('#apaiAgentPrompt');
        if(prompt && matchMedia('(pointer:fine)').matches) prompt.focus({preventScroll:true});
      }
    },0);
  }
  function bind(b){
    if(b.dataset.watsonBound==='1') return;
    b.dataset.watsonBound='1';
    b.onclick=openAgent;
    b.addEventListener('pointerup',e=>{e.preventDefault();e.stopPropagation();openAgent();},{passive:false});
    b.addEventListener('touchend',e=>{e.preventDefault();e.stopPropagation();openAgent();},{passive:false});
    b.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openAgent();}});
  }
  function ensure(){
    addStyles();
    let b=document.getElementById(LAUNCHER_ID);
    const n=callSign();
    if(!b){
      b=document.createElement('button');b.type='button';b.id=LAUNCHER_ID;
      b.setAttribute('aria-label','Ask '+n);
      document.body.appendChild(b);
    }
    b.innerHTML=`<span class="apaiWatsonMark" aria-hidden="true">W</span><span class="apaiWatsonWords"><span>Ask ${n}</span><small>APAI Intelligence</small></span>`;
    b.setAttribute('aria-label','Ask '+n);
    bind(b);
    const original=document.getElementById('apaiAskOrb');
    if(original && original!==b){original.style.setProperty('display','none','important'); original.setAttribute('aria-hidden','true');}
    document.body.appendChild(b); // keep launcher last in body stacking order
    return b;
  }
  function activate(){ensure();
    document.addEventListener('click',e=>{const b=e.target?.closest?.('#'+LAUNCHER_ID);if(b){e.preventDefault();e.stopPropagation();openAgent();}},true);
    window.addEventListener('pageshow',ensure);window.addEventListener('hashchange',ensure);window.addEventListener('popstate',ensure);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)ensure()});
    observer=new MutationObserver(()=>{const b=document.getElementById(LAUNCHER_ID);if(!b) ensure();});
    observer.observe(document.documentElement,{childList:true,subtree:true});
    setInterval(ensure,1800);
    window.APAIWatsonLauncher={version:'18.0.0',ensure,open:openAgent,retry:()=>retryAgent(document.getElementById('apaiWatsonFallbackPanel'))};
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',activate,{once:true});else activate();
})();

