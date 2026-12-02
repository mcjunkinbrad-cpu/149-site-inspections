(() => {
  'use strict';
  const INTAKE_KEY='apai_frontoffice_intake_v1';
  const HANDOFF_KEY='apai_field_handoffs_v1';
  const SUPABASE_URL='https://vldwvrwyhltfawmmzgfx.supabase.co';
  const SUPABASE_KEY='sb_publishable_bhmmYzNxdhEXk8AbFmIwsQ_H5Y_hQoF';
  const esc2=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const localIntakes=()=>JSON.parse(localStorage.getItem(INTAKE_KEY)||'[]');
  const handoffs=()=>JSON.parse(localStorage.getItem(HANDOFF_KEY)||'[]');
  const setHandoffs=x=>localStorage.setItem(HANDOFF_KEY,JSON.stringify(x));
  function normalize(x){return {
    officeJobId:x.id||x.intake_id||crypto.randomUUID(), source:x.source||'Front Office',
    customer:x.full_name||x.name||x.customer||'', phone:x.phone||'', email:x.email||'',
    address:x.property_address||x.address||'', service:x.inspection_type||x.type||x.service||'Buyer Inspection',
    date:x.preferred_date||x.date||'', time:x.preferred_time||x.time||'', price:x.price||'', status:x.status||'New Lead',
    notes:x.notes||x.details||x.additional_details||'', bedrooms:x.bedrooms||'', bathrooms:x.bathrooms||'',
    stories:x.stories||'', sqft:x.square_feet||x.sqft||'', yearBuilt:x.year_built||x.yearBuilt||'',
    occupancy:x.occupancy||'', utilities:x.utilities||'', agent:x.agent||'', customerConcerns:x.customer_concerns||x.details||'',
    officeVerified:false, created:x.created_at||x.created||new Date().toISOString(), updated:new Date().toISOString()
  }}
  function fillJobModal(job){
    if(typeof openModal==='function') openModal('jobModal');
    const f=document.getElementById('jobForm'); if(!f)return;
    const set=(n,v)=>{const e=f.elements.namedItem(n);if(e&&v!=null)e.value=v};
    set('name',job.customer);set('phone',job.phone);set('email',job.email);set('type',job.service);set('address',job.address);
    set('date',job.date);set('time',job.time);set('price',job.price);set('status',job.status);set('notes',job.notes);
    f.dataset.intakeId=job.officeJobId; f.dataset.pipelineSource=job.source;
  }
  function approve(job){
    fillJobModal(job);
    document.getElementById('jobModal')?.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function discard(id){
    const list=localIntakes().filter(x=>(x.intake_id||x.id)!==id);localStorage.setItem(INTAKE_KEY,JSON.stringify(list));renderIntake();
  }
  function renderIntake(){
    const host=document.getElementById('apaiIntakeQueue');if(!host)return;
    const cloud=Array.isArray(window.liveLeads)?window.liveLeads:[];
    const merged=[...localIntakes(),...cloud].map(normalize);
    const uniq=[...new Map(merged.map(x=>[x.officeJobId,x])).values()];
    host.innerHTML=uniq.length?uniq.map(j=>`<div class="listrow"><div class="row"><div class="grow"><b>${esc2(j.customer||'Unnamed request')}</b><div class="muted">${esc2(j.address||'Address not entered')} · ${esc2(j.service)}</div><div class="small muted">${esc2(j.phone)} ${j.email?'· '+esc2(j.email):''} ${j.date?'· '+esc2(j.date):''}</div></div><button class="btn primary" data-intake="${esc2(j.officeJobId)}">Review / Create Job</button></div>${j.customerConcerns?`<div class="notice" style="margin-top:8px"><b>Customer concerns:</b> ${esc2(j.customerConcerns)}</div>`:''}</div>`).join(''):'<div class="muted">No unprocessed website requests.</div>';
    host.querySelectorAll('[data-intake]').forEach(b=>b.onclick=()=>approve(uniq.find(x=>x.officeJobId===b.dataset.intake)));
  }
  function addUI(){
    const today=document.getElementById('today'); if(today&&!document.getElementById('apaiIntakeCard')){
      const card=document.createElement('section');card.className='card';card.id='apaiIntakeCard';card.style.marginBottom='16px';
      card.innerHTML='<div class="row"><div class="grow"><div class="label">Front Office Pipeline</div><h2 style="margin:4px 0">New Customer & Property Requests</h2><p class="muted">Review once, verify the information, then create the job and inspection without retyping.</p></div><button class="btn" id="refreshIntake">Refresh</button></div><div id="apaiIntakeQueue"></div>';
      const stats=today.querySelector('#stats');today.insertBefore(card,stats||today.firstChild);card.querySelector('#refreshIntake').onclick=renderIntake;
    }
    renderIntake();
  }
  function createHandoff(job){
    const h=normalize(job);h.officeVerified=true;h.status='Ready for Inspection';h.updated=new Date().toISOString();
    const list=handoffs().filter(x=>x.officeJobId!==h.officeJobId);list.unshift(h);setHandoffs(list);
    try{new BroadcastChannel('apai-data-pipeline').postMessage({type:'inspection-handoff',item:h})}catch{}
  }
  function hookJobForm(){
    const f=document.getElementById('jobForm');if(!f||f.dataset.apaiHandoffHook)return;f.dataset.apaiHandoffHook='1';
    f.addEventListener('submit',()=>{
      const fd=Object.fromEntries(new FormData(f));
      createHandoff({...fd,id:f.dataset.intakeId||crypto.randomUUID(),source:f.dataset.pipelineSource||'Back Office'});
      if(f.dataset.intakeId) discard(f.dataset.intakeId);
    },true);
  }
  async function syncCloudHandoffs(){
    const token=sessionStorage.getItem('apai_supabase_token'); if(!token)return;
    const list=handoffs().filter(x=>x.officeVerified);
    for(const h of list){
      try{await fetch(`${SUPABASE_URL}/rest/v1/apai_jobs?office_job_id=eq.${encodeURIComponent(h.officeJobId)}`,{method:'DELETE',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token}});
      await fetch(`${SUPABASE_URL}/rest/v1/apai_jobs`,{method:'POST',headers:{apikey:SUPABASE_KEY,Authorization:'Bearer '+token,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({office_job_id:h.officeJobId,customer_name:h.customer,phone:h.phone,email:h.email,property_address:h.address,service:h.service,scheduled_date:h.date||null,scheduled_time:h.time||null,price:h.price?Number(h.price):null,status:h.status,office_notes:h.notes,customer_concerns:h.customerConcerns,property_data:{bedrooms:h.bedrooms,bathrooms:h.bathrooms,stories:h.stories,sqft:h.sqft,yearBuilt:h.yearBuilt,occupancy:h.occupancy,utilities:h.utilities,agent:h.agent},updated_at:new Date().toISOString()})});}catch(e){console.warn('Cloud handoff pending',e)}
    }
  }
  function install(){addUI();hookJobForm();syncCloudHandoffs();}
  install();new MutationObserver(install).observe(document.documentElement,{subtree:true,childList:true});
  try{new BroadcastChannel('apai-data-pipeline').onmessage=()=>renderIntake()}catch{}
  window.APAIBackOfficePipeline={renderIntake,createHandoff,syncCloudHandoffs};
})();
