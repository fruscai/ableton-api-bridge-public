const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'bridge-test-')));
const local = path.join(tmp,'Music/Ableton/Bridge Probe Project');
const real = local;
fs.mkdirSync(local,{recursive:true});
fs.writeFileSync(path.join(local,'Bridge Probe.als'),'mock set');
try {
    const run = args => spawnSync(process.execPath,args,{cwd:__dirname,env:{...process.env,HOME:tmp},encoding:'utf8'});
    assert.equal(run(['gate.js','prepare']).status,0);
    assert.notEqual(run(['gate.js','prepare']).status,0);
    const claim = () => run(['-e',"require('./gate').claim()"]).status;
    const wav = path.join(local,'bridge-probe.wav');
    fs.writeFileSync(wav,'wrong');assert.notEqual(claim(),0);
    fs.unlinkSync(wav);fs.symlinkSync(path.join(local,'Bridge Probe.als'),wav);assert.notEqual(claim(),0);
    fs.unlinkSync(wav);assert.equal(run(['gate.js','prepare']).status,0);
    assert.equal(claim(),0);assert.notEqual(claim(),0);
    const patch=JSON.parse(fs.readFileSync(path.join(__dirname,'bridge-probe.maxpat'))).patcher;
    assert.deepEqual(patch.boxes.map(b=>b.box.text),['enable','node.script gate.js @autostart 1','deferlow','js probe.js','print BridgeProbe']);
    function simulate(mode) {
        let tracks=1,clips=0,warp=1,requests=0,clipRequests=0,reads=0;
        const reports=[], queue=[];
        const set=real+'/Bridge Probe.als', wav=real+'/bridge-probe.wav';
        function LiveAPI(_,p) {
            const parts=['live_set','live_set tracks 0','live_set tracks 1','live_set tracks 1 mixer_device','live_set tracks 1 arrangement_clips 0','live_set tracks 1 mixer_device volume'];
            this.id=parts.indexOf(p)+1;this.unquotedpath=p;
            this.getcount=k=>({tracks,devices:mode==='devices'?2:0,arrangement_clips:clips})[k];
            this.get=k=>({file_path:p==='live_set'?(mode==='wrong set'?'other.als':set):wav,name:'Bridge Host',is_playing:0,has_audio_input:1,warping:warp,start_time:mode==='offset'?1:0,tempo:97,value:0.6})[k];
            this.call=(method,...args)=>{
                if(method==='create_audio_track'){assert.deepEqual(args,[-1]);requests++;tracks++;if(mode==='uncertain')throw Error('lost response');}
                else if(method==='create_audio_clip'){assert.deepEqual(args,[wav,0]);clipRequests++;clips++;}
                else if(method==='str_for_value')return '-8.0 dB';
                else throw Error(method);
            };
            this.set=(key,v)=>{assert.equal(key,'warping');assert.equal(v,0)};
        }
        const ctx={jsarguments:mode==='unconfigured' ? ['probe.js'] : ['probe.js',real],LiveAPI,Task:function(fn){this.schedule=()=>queue.push(fn)},outlet:(_,s)=>reports.push(JSON.parse(s))};
        vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'probe.js'),'utf8'),ctx);
        ctx.permit(set,wav);
        while(queue.length){if(++reads===2 && mode!=='stuck warp')warp=0;queue.shift()();assert.ok(reads<=20);}
        const first=reports[0];ctx.permit(set,wav);
        assert.equal(reports.at(-1).status,'incomplete');
        assert.equal(requests,['wrong set','unconfigured'].includes(mode)?0:1);
        assert.equal(clipRequests,['devices','uncertain','wrong set','unconfigured'].includes(mode)?0:1);
        assert.equal(first.status,mode==='success'?'readback':'incomplete');
        if(mode==='success'){assert.equal(first.tempo_bpm,97);assert.equal(first.fader_display,'-8.0 dB');}
    }
    for(const m of ['success','wrong set','devices','uncertain','offset','stuck warp','unconfigured'])simulate(m);
    console.log('PASS: local preparation, exclusive claim, overwrite/content/symlink rejection, patch chain, seven simulated LiveAPI scenarios and repeat suppression.');
} finally {fs.rmSync(tmp,{recursive:true,force:true});}
