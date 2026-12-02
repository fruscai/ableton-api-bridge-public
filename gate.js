const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const project = path.join(os.homedir(), 'Music/Ableton/Bridge Probe Project');
const set = path.join(project, 'Bridge Probe.als');
const wav = path.join(project, 'bridge-probe.wav');
const { fixtureBytes } = require('./fixture');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function regular(p) {
    if (fs.realpathSync(p) !== p || !fs.lstatSync(p).isFile()) throw Error('Unexpected path: ' + p);
}
function validate() {
    regular(set);
    regular(wav);
    if (hash(fs.readFileSync(wav)) !== hash(fixtureBytes())) throw Error('Fixture mismatch');
}
function claim() {
    validate();
    fs.writeFileSync(path.join(project, '.bridge-probe-attempt'), new Date().toISOString(), {flag:'wx',mode:0o600});
    return [set,wav];
}
if (process.argv[2] === 'prepare') {
    regular(set);
    fs.writeFileSync(wav, fixtureBytes(), { flag: 'wx', mode: 0o600 });
    validate();
    console.log(wav);
} else if (require.main === module) {
    const max = require('max-api');
    max.addHandler('enable', async (...args) => {
        try {
            if (args.length) throw Error('enable takes no arguments');
            await max.outlet('permit', ...claim());
        } catch (error) { await max.post(String(error)); }
    });
}
module.exports = {claim};
