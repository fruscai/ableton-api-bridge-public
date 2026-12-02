'use strict';
const assert=require('node:assert/strict'),{actions,snapshot}=require('./plan');
const tracks=['Vocals','Bass','Melody/Harmony','Unknown'].map((category,i)=>({id:i+1,name:'Track '+(i+1),kind:'audio',category,confirmed:i!==3,devices:[{id:10*i+1,className:'Delay',scope:'track',name:'Delay'},{id:10*i+2,className:'Eq8',scope:'track',name:'EQ Eight'},{id:10*i+3,className:'Unknown',scope:'track'},{id:10*i+4,className:'Delay',scope:'shared'}]}));
tracks.push({...tracks[0],kind:'return',id:5},{...tracks[0],kind:'group',id:6});
const selected=['Vocals','Bass'],a=snapshot(tracks,selected,actions[0]);selected.splice(0,2,'Melody/Harmony');const b=snapshot(tracks,selected,actions[1]);selected.splice(0,1,'All');const c=snapshot(tracks,selected,actions[2]);tracks[0].name='Changed';tracks[0].devices[0].name='Changed';
assert.deepEqual(a.tracks.map(t=>t.id),[1,2]);assert.equal(a.tracks[0].name,'Track 1');assert.equal(a.tracks[0].devices[0].name,'Delay');assert.deepEqual(a.tracks.flatMap(t=>t.devices.map(d=>d.id)),[1,11]);assert.deepEqual(b.tracks.flatMap(t=>t.devices.map(d=>d.id)),[22]);assert.deepEqual(c.tracks.map(t=>t.id),[1,2,3]);console.log('PASS immutable scopes, exact device IDs, excluded shared and unconfirmed targets');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{bind}=require('./binding');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'binding-test-'));
try{
 fs.writeFileSync(path.join(temp,'Home.als'),'synthetic stand-in');
 const original=bind(temp,'Home.als','thread-a','model-a');
 assert.deepEqual(bind(temp,'Home.als','thread-a','model-a'),original);
 assert.throws(()=>bind(temp,'Home.als','thread-b','model-a'));
 assert.throws(()=>bind(temp,'Home.als','thread-a','model-b'));
 fs.writeFileSync(path.join(temp,'Home.als'),'changed');assert.throws(()=>bind(temp,'Home.als','thread-a','model-a'));
 console.log('PASS persistent project binding, thread/model switch and master revision refusal');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
