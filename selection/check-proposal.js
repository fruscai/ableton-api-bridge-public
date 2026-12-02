'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {isDeepStrictEqual: same} = require('node:util');
const {proposalAction} = require('./plan');

function requireMatch(condition, message) {
  if (!condition) throw Error(message);
}
function pinnedFile(root, name) {
  requireMatch(typeof name === 'string' && name === path.basename(name), 'Invalid local filename');
  const file = path.join(root, name);
  requireMatch(fs.realpathSync(file) === file && fs.statSync(file).isFile(), 'Unexpected project file');
  return fs.readFileSync(file);
}
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function checkProposal(root, proposal) {
  root = fs.realpathSync(root);
  const lock = JSON.parse(pinnedFile(root, 'selection-binding.json'));
  const bytes = pinnedFile(root, 'inventory.json');
  const inventory = JSON.parse(bytes);
  requireMatch(lock.version === 1 && lock.master.endsWith('.als') && lock.thread && lock.model, 'Invalid project lock');
  requireMatch(digest(pinnedFile(root, lock.master)) === lock.master_sha256, 'Master revision mismatch');
  for (const k of ['master','master_sha256','thread','model']) {
    requireMatch(inventory.binding[k] === lock[k], 'Inventory and project lock differ');
  }
  requireMatch(proposal.version === 2 && same(proposal.binding,inventory.binding) && proposal.inventory_sha256 === digest(bytes), 'Proposal does not match this inventory');
  requireMatch(Array.isArray(proposal.actions) && proposal.actions.length>0, 'Empty proposal');
  const tracks = inventory.tracks;
  const ids = tracks.flatMap(t=>[t.id,...t.devices.map(d=>d.id)]);
  requireMatch(ids.every(id=>Number.isSafeInteger(id)&&id>0) && new Set(ids).size===ids.length,'Ambiguous inventory IDs');
  for (const action of proposal.actions) {
    const overrides = new Map(action.overrides.map(o=>[o.id,o]));
    const mapped = tracks.map(t=>{
      if(t.kind!=='audio')return t;
      const o=overrides.get(t.id);
      requireMatch(o,'Missing track confirmation');
      return {...t,label:o.label,category:o.category,confirmed:o.confirmed};
    });
    const expected = proposalAction(mapped,action.checked,action.resolved.operation);
    requireMatch(expected.resolved.tracks.length>0 && same(action,expected), 'Resolved track or device targets changed');
  }
  requireMatch(same(Object.keys(proposal).sort(),['actions','binding','inventory_sha256','version']), 'Unexpected proposal fields');
  return {status:'validated proposal only',actions:proposal.actions.length,sha256:digest(JSON.stringify(proposal))};
}
if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: node check-proposal.js PROJECT_FOLDER PLAN_FILE');
    console.log(JSON.stringify(checkProposal(process.argv[2], JSON.parse(fs.readFileSync(process.argv[3])))));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { checkProposal };
