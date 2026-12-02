'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const {bind}=require('./binding'),{actions,proposalAction,suggestCategory}=require('./plan');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'vocal-proposal-'));
function run(p) {
 const file=path.join(root,'download.json');fs.writeFileSync(file,JSON.stringify(p));
 return spawnSync(process.execPath,[path.join(__dirname,'check-proposal.js'),root,file],{encoding:'utf8'});
}
try {
 fs.writeFileSync(path.join(root,'Fixture.als'),'offline placeholder');
 const binding=bind(root,'Fixture.als','fixture-thread','fixture-model');
 const tracks=[
  {id:1,name:'Lead Vocal',category:'Vocals',kind:'audio',confirmed:true,devices:[{id:10,name:'Lead Slap',className:'Delay',scope:'track'},{id:11,name:'Lead Dynamics',className:'Compressor2',scope:'track'},{id:12,name:'Unknown Dynamics',className:'Other',scope:'track'}]},
  {id:2,name:'Bass',category:'Bass',kind:'audio',confirmed:true,devices:[]},
  {id:3,name:'Keys',category:'Melody/Harmony',kind:'audio',confirmed:true,devices:[{id:13,name:'Keys Dynamics',className:'Compressor2',scope:'track'}]},
  {id:4,name:'Shared echo',kind:'return',devices:[{id:14,name:'Shared Delay',className:'Delay',scope:'shared'}]}
 ];
 assert.equal(suggestCategory('Lead_Vocal'),'Vocals');assert.equal(suggestCategory('Vocal Guitar'),'Unknown');
 const bytes=JSON.stringify({binding,tracks});fs.writeFileSync(path.join(root,'inventory.json'),bytes);
 const a=proposalAction(tracks,['Vocals','Bass'],actions[0]);tracks[0].category='Melody/Harmony';tracks[0].label='Lead Double';
 const b=proposalAction(tracks,['Melody/Harmony'],actions[1]);const c=proposalAction(tracks,['All'],actions[2]);
 assert.deepEqual(a.resolved.tracks.flatMap(t=>t.devices.map(d=>d.id)),[10]);assert.equal(a.overrides[0].label,'Lead Vocal');assert.equal(b.overrides[0].label,'Lead Double');
 assert.deepEqual(b.resolved.tracks.flatMap(t=>t.devices.map(d=>d.id)),[11,13]);assert.equal(c.resolved.tracks.length,3);
 const proposal={version:2,binding,inventory_sha256:crypto.createHash('sha256').update(bytes).digest('hex'),actions:[a,b,c]};
 const valid=run(proposal);assert.equal(valid.status,0,valid.stderr);
 for(const mutate of [
  p=>{p.binding.thread='wrong'},p=>{p.binding.model='wrong'},p=>{p.inventory_sha256='stale'},
  p=>{p.actions[0].resolved.tracks[0].devices[0].id=14},p=>{p.actions[0].resolved.tracks[0].devices[0].id=12},
  p=>{p.actions[0].resolved.tracks[0].id=2},p=>{p.execute=true}
 ]){const bad=structuredClone(proposal);mutate(bad);assert.notEqual(run(bad).status,0);}
 fs.appendFileSync(path.join(root,'Fixture.als'),'revision');assert.notEqual(run(proposal).status,0);
 console.log('PASS vocal Delay and Compressor scopes, source name vs override, CLI proposal acceptance and eight rejection cases');
} finally {fs.rmSync(root,{recursive:true,force:true});}
