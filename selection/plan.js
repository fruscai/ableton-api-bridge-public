'use strict';
const categories=['Drums/Percussion','Bass','Melody/Harmony','Guitar','Vocals','Unknown'];
const actions=['Bypass Reverb & Delay','Bypass EQ & Compression','Trim Silence'];
const approvedClasses=[['Reverb','Delay','Echo'],['Eq8','Compressor2']];
function snapshot(inventory,checked,operation){
 const index=actions.indexOf(operation);
 if(index<0||checked.some(c=>c!=='All'&&!categories.includes(c)))throw Error('Unknown action or category');
 const tracks=inventory.filter(t=>t.kind==='audio'&&t.confirmed&&(checked.includes('All')||checked.includes(t.category)));
 const unique=new Set();
 return Object.freeze({operation,tracks:Object.freeze(tracks.map(t=>{
  if(!t.id||unique.has(t.id))throw Error('Ambiguous track');unique.add(t.id);
  return Object.freeze({id:t.id,name:t.name,devices:Object.freeze((index===2?[]:t.devices.filter(d=>approvedClasses[index].includes(d.className)&&d.scope==='track')).map(d=>Object.freeze({id:d.id,name:d.name,className:d.className})))});
 }))});
}
if(typeof module!=='undefined')module.exports={snapshot,categories,actions};

function proposalAction(tracks, checked, operation) {
  const allowed = ['All', ...categories];
  if (checked.some(c => !allowed.includes(c)) || new Set(checked).size !== checked.length) {
    throw Error('Invalid category selection');
  }
  const overrides = tracks.filter(t => t.kind === 'audio').map(t => {
    const label = t.label ?? t.name;
    if (typeof label !== 'string' || !label.trim() || label.length > 200 || /[\u0000-\u001f]/.test(label)) {
      throw Error('Invalid preview name');
    }
    if (!categories.includes(t.category) || typeof t.confirmed !== 'boolean') throw Error('Invalid track category');
    return Object.freeze({id:t.id, label, category:t.category, confirmed:t.confirmed});
  });
  return Object.freeze({
    checked: Object.freeze([...checked]),
    overrides: Object.freeze(overrides),
    resolved: snapshot(tracks, checked, operation)
  });
}
if (typeof module !== 'undefined') module.exports.proposalAction = proposalAction;
function suggestCategory(name) {
  const patterns = [
    ['Drums/Percussion', /\b(drums?|percussion|kick|snare)\b/i],
    ['Bass', /\bbass\b/i],
    ['Melody/Harmony', /\b(melody|harmony|keys|piano)\b/i],
    ['Guitar', /\bguitars?\b/i],
    ['Vocals', /\b(vocals?|vox)\b/i]
  ];
  const matches=patterns.filter(([,pattern])=>pattern.test(String(name).replace(/[_-]/g,' ')));
  return matches.length===1?matches[0][0]:'Unknown';
}
if(typeof module!=='undefined')module.exports.suggestCategory=suggestCategory;
