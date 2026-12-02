'use strict';

const fs = require('node:fs');

function fixtureBytes() {
    const rate = 48000;
    const frames = 4800;
    const channels = 2;
    const bytesPerSample = 3;
    const blockAlign = channels * bytesPerSample;
    const n = frames * blockAlign;
    const out = Buffer.alloc(44 + n);
    out.write('RIFF', 0);
    out.writeUInt32LE(36 + n, 4);
    out.write('WAVEfmt ', 8);
    out.writeUInt32LE(16, 16);
    out.writeUInt16LE(1, 20);
    out.writeUInt16LE(channels, 22);
    out.writeUInt32LE(rate, 24);
    out.writeUInt32LE(rate * blockAlign, 28);
    out.writeUInt16LE(blockAlign, 32);
    out.writeUInt16LE(8 * bytesPerSample, 34);
    out.write('data', 36);
    out.writeUInt32LE(n, 40);
    // Rounded integer arithmetic yields the same bytes on every runtime.
    for (let i = 0; i < frames; i++) {
        const phase = i % 96;
        const value = ((phase < 48 ? phase : 96 - phase) - 24) * 40000;
        for (let ch = 0; ch < channels; ch++) {
            out.writeIntLE(value, 44 + i * blockAlign + ch * bytesPerSample, bytesPerSample);
        }
    }
    return out;
}

if (require.main === module) {
    if (process.argv.length !== 3) throw new Error('Usage: node fixture.js NEW_WAV');
    fs.writeFileSync(process.argv[2], fixtureBytes(), { flag: 'wx', mode: 0o600 });
}
module.exports = { fixtureBytes };
