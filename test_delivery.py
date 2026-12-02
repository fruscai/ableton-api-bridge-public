import csv
import hashlib
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

here = Path(__file__).resolve().parent
digest = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    files = root/'wav'
    files.mkdir()
    source = root/'synthetic-source.txt'
    source.write_text('synthetic provenance only')
    tone = files/'tone.wav'
    subprocess.run(['node',str(here/'fixture.js'),str(tone)],check=True)
    (files/'same.wav').write_bytes(tone.read_bytes())
    with wave.open(str(files/'silence.wav'),'wb') as w:
        w.setparams((2,3,48000,0,'NONE','')); w.writeframes(bytes(4800*6))
    stems=[dict(stem_id=p.stem,file=p.name) for p in sorted(files.iterdir())]
    config=dict(source_set=str(source),source_sha256=digest(source),peak_ceiling_dbfs=-6,stems=stems)
    def run(label,expected):
        manifest=root/'input.json'
        manifest.write_text(json.dumps(config))
        out=root/(label+'.csv')
        result=subprocess.run([sys.executable,str(here/'delivery.py'),str(files),str(manifest),str(out),'--loudness'],capture_output=True)
        assert result.returncode==expected,(label,result.stderr)
        return list(csv.DictReader(out.open())) if out.exists() else []
    rows=run('unknown',2)
    assert all(r['common_render_start']=='unknown' and r['frames']=='4800' and not r['credits'] for r in rows)
    assert sum(bool(r['duplicate_of']) for r in rows)==1
    silent=next(r for r in rows if r['stem_id']=='silence')
    assert silent['digitally_silent']=='True' and silent['integrated_lufs']=='below measurement gate'
    for s in stems:
        s['timing_receipt']=dict(source_sha256=digest(source),wav_sha256=digest(files/s['file']),clip_id=s['stem_id'],track_id=s['stem_id'],clip_readback_ref='synthetic clip observation',render_settings_ref='synthetic export observation',clip_start_beats=0,render_start_beats=0)
    assert all(r['format_pass']=='True' and r['peak_pass']=='True' for r in run('aligned',0))
    stems[0]['timing_receipt']['render_start_beats']=1
    assert run('offset',2)[0]['common_render_start']=='no'
    stems[0].pop('timing_receipt')
    with wave.open(str(files/stems[0]['file']),'wb') as w:
        w.setparams((1,2,44100,0,'NONE',''));w.writeframes(b'\xff\x7f'*44100)
    r=run('different',2)[0]
    assert r['matching_frame_lengths']=='False' and r['peak_pass']=='False' and r['format_pass']=='False'
    assert float(r['sample_peak_dbfs'])>-.01
    config['source_sha256']='invalid'
    run('bad-version',1)
print('PASS: synthetic delivery inventory, format, duration, peak, silence, duplicates, timing receipts, provenance and loudness gate.')
