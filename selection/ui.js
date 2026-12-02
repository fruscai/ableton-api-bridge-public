'use strict';
const el=id=>document.getElementById(id);
let inventory=[],binding=null,plan=[],inventoryHash=null;
function element(tag,text){const e=document.createElement(tag);e.textContent=text;return e;}
for(const c of ['All',...categories]){const l=element('label',c),b=document.createElement('input');b.type='checkbox';b.value=c;l.prepend(b);el('checks').append(l);}
el('file').onchange=async e=>{
 try{
 const bytes=await e.target.files[0].arrayBuffer();
 const input=JSON.parse(new TextDecoder().decode(bytes));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 if(!input.binding?.master||!input.binding?.thread||!input.binding?.model||!Array.isArray(input.tracks))throw Error('Missing project binding or track inventory');
 if(binding&&JSON.stringify(binding)!==JSON.stringify(input.binding))throw Error('Open a separate preview for a different binding');
 if(plan.length)throw Error('Queued actions already use this inventory');
 inventory=input.tracks;binding=input.binding;inventoryHash=digest;el('mapping').replaceChildren();
 for(const t of inventory.filter(x=>x.kind==='audio')){
 const row=element('article',t.name),s=document.createElement('select');
 for(const c of categories)s.append(element('option',c));if(!categories.includes(t.category)){t.category=suggestCategory(t.name);t.confirmed=false;}s.value=t.category;t.confirmed=t.confirmed===true;
 const b=document.createElement('input');b.type='checkbox';b.checked=t.confirmed===true;const label=element('label','Confirmed');label.prepend(b);
 s.onchange=()=>{t.category=s.value;t.confirmed=false;b.checked=false};b.onchange=()=>{t.category=s.value;t.confirmed=b.checked};const alias=document.createElement('input');alias.setAttribute('aria-label','Preview name for '+t.name);alias.value=t.label??t.name;alias.oninput=()=>{t.label=alias.value;t.confirmed=false;b.checked=false;};row.append(alias,s,label);el('mapping').append(row);
 }el('status').textContent='Loaded '+binding.master;
 }catch(err){el('status').textContent=err.message;}
};
for(const name of actions){const b=element('button',name);b.onclick=()=>{if(!binding)return;const chosen=[...el('checks').querySelectorAll('input:checked')].map(x=>x.value);let entry;try{entry=proposalAction(inventory,chosen,name)}catch(err){el('status').textContent=err.message;return;}const a=entry.resolved;if(!a.tracks.length){el('status').textContent='No confirmed tracks selected';return;}plan.push(entry);el('queue').append(element('li',a.operation+' — '+a.tracks.map(t=>entry.overrides.find(o=>o.id===t.id).label+' (source: '+t.name+', ID '+t.id+')'+(name===actions[2]?'':': '+(t.devices.map(d=>d.name+' ['+d.id+']').join(', ')||'no approved devices'))).join(' / ')));};el('actions').append(b);}
el('download').onclick=()=>{if(!binding||!plan.length)return;const url=URL.createObjectURL(new Blob([JSON.stringify({version:2,binding,inventory_sha256:inventoryHash,actions:plan},null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='export-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
