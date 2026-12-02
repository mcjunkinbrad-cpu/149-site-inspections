(() => {
  'use strict';
  const LOCAL_KEY = 'apai_frontoffice_intake_v1';
  const SUPABASE_URL = 'https://vldwvrwyhltfawmmzgfx.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_bhmmYzNxdhEXk8AbFmIwsQ_H5Y_hQoF';
  const q = (form, names) => {
    for (const n of names) {
      const el = form.elements?.namedItem?.(n) || form.querySelector(`[name="${n}"],#${n}`);
      if (el && String(el.value || '').trim()) return String(el.value).trim();
    }
    return '';
  };
  const intakeFrom = form => ({
    intake_id: crypto.randomUUID(),
    source: 'Front Office',
    full_name: q(form,['name','full_name','customer','customer_name']),
    phone: q(form,['phone','customer_phone']),
    email: q(form,['email','customer_email']),
    property_address: q(form,['address','property_address','property']),
    inspection_type: q(form,['inspection_type','service','type']),
    preferred_date: q(form,['preferred_date','date']),
    preferred_time: q(form,['preferred_time','time']),
    details: q(form,['details','additional_details','notes','message','concerns']),
    bedrooms: q(form,['bedrooms','beds']),
    bathrooms: q(form,['bathrooms','baths']),
    stories: q(form,['stories']),
    square_feet: q(form,['square_feet','sqft']),
    year_built: q(form,['year_built','yearBuilt']),
    created_at: new Date().toISOString(),
    status: 'New Lead'
  });
  function saveLocal(item){
    const list = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    if (!list.some(x => x.intake_id === item.intake_id)) list.unshift(item);
    localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
    try { new BroadcastChannel('apai-data-pipeline').postMessage({type:'front-intake', item}); } catch {}
  }
  async function saveCloud(item){
    const row = {
      full_name:item.full_name, phone:item.phone, email:item.email,
      property_address:item.property_address,
      inspection_type:item.inspection_type || 'Inspection Request',
      lead_type:'inspection_request',
      preferred_date:item.preferred_date || null,
      preferred_time:item.preferred_time || null,
      notes:item.details || '',
      source:'front_office'
    };
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/leads`, {
        method:'POST', headers:{apikey:SUPABASE_KEY,'Content-Type':'application/json',Prefer:'return=minimal'}, body:JSON.stringify(row)
      });
      if(!r.ok) throw new Error(await r.text());
      return true;
    } catch (e) { console.warn('APAI cloud intake unavailable; local intake preserved.', e); return false; }
  }
  function install(){
    document.querySelectorAll('form').forEach(form => {
      if(form.dataset.apaiPipelineInstalled) return;
      const text=(form.innerText||'').toLowerCase();
      const hasAddress=form.querySelector('[name*="address" i],#propertyAddress,#address');
      const looksInspection=hasAddress && (text.includes('inspection') || form.querySelector('[name*="inspection" i],[name="service"]'));
      if(!looksInspection) return;
      form.dataset.apaiPipelineInstalled='1';
      form.addEventListener('submit', ev => {
        const intake=intakeFrom(form);
        if(!intake.full_name || !intake.property_address) return;
        saveLocal(intake);
        saveCloud(intake);
      }, true);
    });
  }
  install();
  new MutationObserver(install).observe(document.documentElement,{subtree:true,childList:true});
  window.APAIFrontOfficePipeline={install};
})();
