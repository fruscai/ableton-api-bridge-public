'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash,randomUUID}=require('node:crypto'),{isDeepStrictEqual}=require('node:util');
function bind(directory,master,thread,model){
 if(!master.endsWith('.als')||path.basename(master)!==master||!thread.trim()||!model.trim())throw Error('An explicit master, thread and model are required');
 const root=fs.realpathSync(directory),file=path.join(root,master);
 if(fs.realpathSync(file)!==file||!fs.statSync(file).isFile())throw Error('Master must be a local file in this project');
 const wanted={version:1,master,master_sha256:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),thread,model};
 const target=path.join(root,'selection-binding.json'),temp=path.join(root,'.binding-'+randomUUID());
 fs.writeFileSync(temp,JSON.stringify(wanted)+'\n',{flag:'wx',mode:0o600});
 try{try{fs.linkSync(temp,target);}catch(error){if(error.code!=='EEXIST')throw error;}}
 finally{fs.unlinkSync(temp);}
 if(fs.realpathSync(target)!==target||!isDeepStrictEqual(wanted,JSON.parse(fs.readFileSync(target))))throw Error('Binding or master revision differs; explicit reconciliation required');
 return wanted;
}
module.exports={bind};
