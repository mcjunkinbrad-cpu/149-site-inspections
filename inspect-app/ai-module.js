/* APAI Inspect Visual Intelligence v16
   Drop-in upgrade for the existing InspectAI/APAI Inspect field app.
   Product intelligence: APAI Visual Intelligence
   User-selected agent call sign: default "Watson"
*/
(function(){
  'use strict';
  const UPGRADE_VERSION='16.0.0';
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
  const V='17.0';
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
  `;document.head.appendChild(s)}
  function addMsg(role,text){const l=document.getElementById('apaiAgent17Log');if(!l)return;l.insertAdjacentHTML('beforeend',`<div class="apaiMsg ${role}"><b>${role==='agent'?esc(name()):'You'}</b><br>${esc(text)}</div>`);l.scrollTop=l.scrollHeight}
  function open(q=''){styles();let m=document.getElementById('apaiAgent17');if(!m){m=document.createElement('div');m.id='apaiAgent17';m.className='apaiAgent17';m.innerHTML=`<div class="apaiAgent17Card"><div class="apaiAgent17Head"><div><div class="apaiAgent17Name">${esc(name())}</div><small>APAI Intelligence · Second set of eyes</small></div><button id="apaiAgentClose">Close</button></div><div id="apaiAgent17Log" class="apaiAgent17Log"></div><div id="apaiFillReview"></div><div class="apaiAgent17Composer"><textarea id="apaiAgentPrompt" spellcheck="true" placeholder="Ask ${esc(name())} anything about this inspection or APAI Inspect..."></textarea><button id="apaiTalk">🎙 Talk</button><button id="apaiSend">Send</button></div><div class="apaiAgent17Actions"><button data-q="What is incomplete in the current area?">What am I missing?</button><button data-q="Find every Repair or Safety item missing a linked issue or photo.">Quality check</button><button data-q="Fill fields on this screen using only verified project data. Propose changes for approval.">Fill this screen</button><button data-q="Explain how to use the current screen.">Help with this screen</button></div></div>`;document.body.appendChild(m);m.querySelector('#apaiAgentClose').onclick=()=>m.remove();m.querySelector('#apaiSend').onclick=send;m.querySelector('#apaiTalk').onclick=listen;m.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{m.querySelector('#apaiAgentPrompt').value=b.dataset.q;send()});addMsg('agent',`Ready. Ask me about this inspection, the report, missing work, app functions, or fields I can help complete.`)}if(q){m.querySelector('#apaiAgentPrompt').value=q;send()}}
  async function send(){const box=document.getElementById('apaiAgentPrompt'),q=box?.value.trim();if(!q)return;box.value='';addMsg('user',q);addMsg('agent','Working…');const log=document.getElementById('apaiAgent17Log');const temp=log?.lastElementChild;try{const r=await fetch('/api/agent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,context:context(),allowedActions:['navigate','propose_field_values','open_report_preview','list_incomplete','create_draft_finding','none']})});const data=await r.json();if(!r.ok)throw new Error(data.error||'Agent service unavailable');temp?.remove();addMsg('agent',data.answer||'I do not have enough verified information.');if(data.proposedFields?.length)reviewFields(data.proposedFields);if(data.action?.type)handleAction(data.action)}catch(e){temp?.remove();addMsg('agent',navigator.onLine?`I could not complete that request: ${e.message}`:'You are offline. I can still save inspection work; this request is queued until service returns.');queue(q)}}
  function queue(q){const d=getDB();d.agentQueue=d.agentQueue||[];d.agentQueue.push({id:'aq'+Date.now(),question:q,context:context(),createdAt:new Date().toISOString()});save()}
  function eligibleFields(){return [...document.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=button]),textarea,select')].filter(el=>!el.disabled&&!el.readOnly&&el.offsetParent!==null).map((el,i)=>({key:el.id||el.name||`field_${i}`,label:document.querySelector(`label[for="${CSS.escape(el.id||'')}"]`)?.textContent?.trim()||el.getAttribute('aria-label')||el.placeholder||el.name||`Field ${i+1}`,type:el.tagName.toLowerCase(),value:el.value||''}))}
  function reviewFields(items){const valid=items.filter(x=>x.key&&x.value!==undefined);if(!valid.length)return;const box=document.getElementById('apaiFillReview');box.className='apaiFillReview';box.innerHTML=`<b>${esc(name())} can fill ${valid.length} field${valid.length===1?'':'s'}.</b><div>${valid.map((x,i)=>`<label class="apaiFillRow"><span>${esc(x.label||x.key)}</span><input data-fi="${i}" value="${esc(x.value)}"></label>`).join('')}</div><div class="apaiAgent17Actions"><button id="apaiApplyFill">Review & Apply</button><button id="apaiRejectFill" class="danger">Reject</button></div>`;box.querySelector('#apaiRejectFill').onclick=()=>box.replaceChildren();box.querySelector('#apaiApplyFill').onclick=()=>{const fields=eligibleFields(),changes=[];valid.forEach((x,i)=>{const f=fields.find(y=>y.key===x.key||y.label===x.label);const el=f&&[...document.querySelectorAll('input,textarea,select')].find((z,j)=>(z.id||z.name||`field_${j}`)===f.key);if(el){const v=box.querySelector(`[data-fi="${i}"]`).value;changes.push({field:f.label,from:el.value,to:v});el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}});save();addMsg('agent',`Applied ${changes.length} approved field value${changes.length===1?'':'s'}.`);box.replaceChildren()}}
  function handleAction(a){if(a.type==='open_report_preview')window.openReportPreview?.();if(a.type==='navigate'&&a.target){const el=[...document.querySelectorAll('button,a,[data-tab]')].find(x=>x.textContent.trim().toLowerCase().includes(String(a.target).toLowerCase()));el?.click()}}
  function listen(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){addMsg('agent','Voice recognition is not available in this browser. Use the iPhone keyboard microphone or type your request.');return}const b=document.getElementById('apaiTalk');const r=new SR();r.lang='en-US';r.interimResults=false;r.continuous=false;b?.classList.add('apaiListening');r.onresult=e=>{document.getElementById('apaiAgentPrompt').value=e.results[0][0].transcript;send()};r.onerror=e=>addMsg('agent',`Voice input stopped: ${e.error}`);r.onend=()=>b?.classList.remove('apaiListening');r.start()}
  function startWake(){if(!cfg().wakeEnabled)return;const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR)return;let r;const begin=()=>{try{r=new SR();r.lang='en-US';r.continuous=true;r.interimResults=true;r.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript.toLowerCase();if(t.includes(`hey ${name().toLowerCase()}`)){r.stop();open();setTimeout(()=>listen(),250);break}}};r.onend=()=>{if(cfg().wakeEnabled&&document.visibilityState==='visible')setTimeout(begin,900)};r.onerror=()=>{};r.start()}catch{}};begin()}
  function boot(){styles();if(!document.getElementById('apaiAskOrb')){const b=document.createElement('button');b.id='apaiAskOrb';b.className='apaiAskOrb';b.textContent=`Ask ${name()}`;b.onclick=()=>open();document.body.appendChild(b)}window.APAIAgent={version:V,open,listen,startWake,context,eligibleFields,setCallSign:n=>{cfg().agentCallSign=(n||'Watson').trim();save();document.getElementById('apaiAskOrb').textContent=`Ask ${name()}`}};}
  document.readyState==='loading'?document.addEventListener('DOMContentLoaded',()=>{boot();setTimeout(startWake,1500)}):setTimeout(()=>{boot();startWake()},0)
})();
