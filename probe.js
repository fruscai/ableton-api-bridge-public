inlets = 1;
outlets = 1;
var attempted = false;
var verifyTask;
function check(ok, message) { if (!ok) throw Error(message); }
function api(path) {
    var obj = new LiveAPI(null, path);
    check(Number(obj.id) > 0, 'Unavailable: ' + path);
    return obj;
}
function value(obj, prop) {
    var v = obj.get(prop);
    if (v instanceof Array) { check(v.length === 1, 'Ambiguous ' + prop); return v[0]; }
    check(v !== null && v !== undefined, 'Missing ' + prop);
    return v;
}
function clean(track) {
    var n = track.getcount('devices');
    var mixer = api(track.unquotedpath + ' mixer_device');
    check(n === 0 || (n === 1 && Number(api(track.unquotedpath + ' devices 0').id) === Number(mixer.id)), 'Created track has an inserted device');
}
function result(obj) { outlet(0, JSON.stringify(obj)); }
function permit(setPath, wavPath) {
    try {
        check(!attempted, 'Attempt already issued');
        attempted = true;
        var root = typeof jsarguments !== 'undefined' && jsarguments.length === 2 ? String(jsarguments[1]) : '';
        check(/^\/(?:[^/]+\/)*Bridge Probe Project$/.test(root) && !/(?:^|\/)\.\.?($|\/)/.test(root), 'Configure the exact disposable Bridge Probe Project directory in the js object');
        var expected = root + '/';
        check(setPath === expected + 'Bridge Probe.als' && wavPath === expected + 'bridge-probe.wav', 'Outside disposable project');
        var song = api('live_set');
        function scoped() {
            check(String(value(song,'file_path')) === setPath && Number(value(song,'is_playing')) === 0, 'Set changed or transport running');
        }
        scoped();
        var host = api('live_set tracks 0');
        check(song.getcount('tracks') === 1 && String(value(host,'name')) === 'Bridge Host', 'Expected only Bridge Host');
        song.call('create_audio_track', -1);
        scoped();
        check(song.getcount('tracks') === 2 && Number(api('live_set tracks 0').id) === Number(host.id), 'Unexpected track list');
        var track = api('live_set tracks 1');
        check(Number(value(track,'has_audio_input')) === 1 && track.getcount('arrangement_clips') === 0, 'Unexpected new track');
        clean(track);
        track.call('create_audio_clip',wavPath,0);
        check(track.getcount('arrangement_clips') === 1, 'Clip creation unconfirmed');
        var clip = api('live_set tracks 1 arrangement_clips 0');
        check(String(value(clip,'file_path')) === wavPath, 'Clip file mismatch');
        clip.set('warping',0);
        var reads = 0;
        function verify() {
            try {
                scoped();
                check(song.getcount('tracks') === 2 && Number(api('live_set tracks 1').id) === Number(track.id), 'Track changed');
                check(track.getcount('arrangement_clips') === 1 && Number(api('live_set tracks 1 arrangement_clips 0').id) === Number(clip.id), 'Clip changed');
                if (Number(value(clip,'warping')) !== 0 && ++reads < 20) { verifyTask.schedule(100); return; }
                var start = Number(value(clip,'start_time'));
                check(Number(value(clip,'warping')) === 0 && start === 0 && String(value(clip,'file_path')) === wavPath, 'Clip readback mismatch');
                clean(track);
                var volume = api('live_set tracks 1 mixer_device volume');
                var raw = Number(value(volume,'value')), tempo = Number(value(song,'tempo'));
                check(isFinite(raw) && isFinite(tempo) && tempo > 0,'Invalid mixer readback');
                var display = String(volume.call('str_for_value',raw));
                check(display.length && display !== 'null' && display !== 'undefined','Missing fader display');
                result({status:'readback',set:setPath,track_id:track.id,clip_id:clip.id,file:wavPath,start_beats:start,warp:false,inserted_devices:0,tempo_bpm:tempo,fader_raw:raw,fader_display:display});
            } catch (e) { result({status:'incomplete',reason:String(e)}); }
        }
        verifyTask = new Task(verify,this);
        verifyTask.schedule(100);
    } catch (e) { result({status:'incomplete',reason:String(e)}); }
}
