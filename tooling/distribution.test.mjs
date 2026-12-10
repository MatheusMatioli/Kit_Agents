import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {compose,pack,makePlan,applyPlan} from './distribute.mjs';
const source=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function temp(t) {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'eak-distribution-'));
  t.after(()=>{const rel=path.relative(os.tmpdir(),dir);assert(rel&&!rel.startsWith('..')&&!path.isAbsolute(rel)&&path.basename(dir).startsWith('eak-distribution-'));fs.rmSync(dir,{recursive:true,force:true});});
  return dir;
}
function put(root,name,value) { const dest=path.join(root,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,typeof value==='object'?JSON.stringify(value,null,2)+'\n':value); }
function invoke(root,script,args=[]) {
  const r=spawnSync(process.execPath,[path.join(root,'.agents',script),...args],{cwd:root,encoding:'utf8'});
  assert.equal(r.status,0,r.stderr||r.stdout);return JSON.parse(r.stdout);
}
function fixture(t,stack='dotnet',extensions=[]) {
  const target=temp(t);put(target,'README.md','# Synthetic\n');
  if(stack==='dotnet')put(target,'src/Api.csproj','<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
  else {put(target,'src/App.tsx','export const App = () => null;');put(target,'package.json',{name:'synthetic',scripts:{test:'vitest run',build:'vite build'},dependencies:{react:'*'}});}
  applyPlan(makePlan({source,target,stack,extensions}));
  return target;
}
test('composes deterministic standalone packages with equal shared core',()=>{
  const a=compose({stack:'dotnet'}),b=compose({stack:'react-typescript'});
  assert.equal(a.fingerprint,compose({stack:'dotnet'}).fingerprint);
  for(const name of Object.keys(a.files).filter(x=>x.startsWith('core/')))assert.deepEqual(a.files[name],b.files[name]);
  assert(!Object.hasOwn(a.files,'core/roles/legacy-analyst.md'));
  assert(!Object.hasOwn(b.files,'stacks/dotnet/README.md'));
  assert.equal(JSON.parse(a.files['roles.json']).length,4);
  assert.equal(compose({stack:'dotnet',extensions:['legacy-analysis']}).files['skills/analyze-legacy/SKILL.md']!==undefined,true);
});
for(const stack of ['dotnet','react-typescript'])test('base '+stack+' installs, initializes, verifies and generates four workers',t=>{
  const target=fixture(t,stack);
  invoke(target,'tooling/kit.mjs',['verify']);
  invoke(target,'tooling/kit.mjs',['init','--stack',stack]);
  const generated=invoke(target,'adapters/generate.mjs',['all']);
  assert.equal(generated.files.length,10);
  assert(!fs.existsSync(path.join(target,'.codex/agents/kit-legacy-analyst.toml')));
  assert.equal(JSON.parse(fs.readFileSync(path.join(target,'agent-project.json'))).policy.requiredHumanApprovals,1);
});
test('repeat installation is unchanged and local policy/context remain byte-identical',t=>{
  const target=fixture(t);invoke(target,'tooling/kit.mjs',['init','--stack','dotnet']);
  const profile=JSON.parse(fs.readFileSync(path.join(target,'agent-project.json')));profile.policy.requiredHumanApprovals=2;
  put(target,'agent-project.json',profile);put(target,'docs/agent-context/policy.md','Local policy');
  const before=fs.readFileSync(path.join(target,'agent-project.json'));
  assert.equal(applyPlan(makePlan({target,stack:'dotnet'})).status,'unchanged');
  assert.deepEqual(fs.readFileSync(path.join(target,'agent-project.json')),before);
  assert.equal(fs.readFileSync(path.join(target,'docs/agent-context/policy.md'),'utf8'),'Local policy');
});
test('extension addition preserves old package and does not silently generate adapters',t=>{
  const target=fixture(t);invoke(target,'tooling/kit.mjs',['init','--stack','dotnet']);invoke(target,'adapters/generate.mjs',['all']);
  const before=fs.readFileSync(path.join(target,'agent-adapters.lock.json'));
  const plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  assert(plan.changes.some(x=>x.path.endsWith('legacy-analyst.md')));
  const receipt=applyPlan(plan);
  assert(receipt.backup&&fs.existsSync(path.join(receipt.backup,'manifest.json')));
  assert.deepEqual(fs.readFileSync(path.join(target,'agent-adapters.lock.json')),before);
  assert.equal(invoke(target,'adapters/generate.mjs',['all','--check']).files.filter(x=>x.action==='create').length,2);
});
test('local modification, undeclared file and changed profile block updates',t=>{
  const target=fixture(t);const plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  fs.appendFileSync(path.join(target,'.agents/core/policy.md'),'local');
  assert.throws(()=>applyPlan(plan),/Local modification/);
  const other=fixture(t);put(other,'.agents/custom.md','custom');
  assert.throws(()=>makePlan({target:other,stack:'dotnet'}),/Unmanaged/);
  const third=fixture(t);const pending=makePlan({target:third,stack:'dotnet'});
  put(third,'agent-project.json',{stack:'dotnet'});
  assert.throws(()=>applyPlan(pending),/stale or modified/);
});
test('stale or tampered plan cannot apply a different composition',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  const tampered=structuredClone(plan);tampered.changes=[];
  assert.throws(()=>applyPlan(tampered),/stale or modified/);
  applyPlan(plan);
  assert.throws(()=>applyPlan(plan),/stale or modified/);
});
test('stack change and removal of legacy extension require a separate migration',t=>{
  const target=fixture(t,'dotnet',['legacy-analysis']);
  assert.throws(()=>makePlan({target,stack:'react-typescript',extensions:['legacy-analysis']}),/stack differs/);
  assert.throws(()=>makePlan({target,stack:'dotnet'}),/Removing extensions/);
});
test('refuses unsupported modules and traversal before producing output',t=>{
  const target=temp(t),output=path.join(target,'package');
  assert.throws(()=>pack({stack:'dotnet',extensions:['../../escape'],output}),/Unsupported extension/);
  assert(!fs.existsSync(output));
  assert.throws(()=>compose({stack:'dotnet',extensions:['legacy-analysis','legacy-analysis']}),/Duplicate/);
});
test('exclusive install lock blocks concurrent update without altering files',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  fs.mkdirSync(path.join(target,'.agent-kit-install.lock'));
  assert.throws(()=>applyPlan(plan),/EEXIST/);
  assert(!fs.existsSync(path.join(target,'.agents/core/roles/legacy-analyst.md')));
});
test('failed directory exchange restores the previous kit and retains evidence',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  const original=fs.renameSync;let failed=false;
  fs.renameSync=function(from,to,...args){if(path.basename(from)==='prepared'&&to===path.join(target,'.agents')){failed=true;throw Error('Synthetic exchange failure');}return original.call(fs,from,to,...args);};
  try {assert.throws(()=>applyPlan(plan),/Synthetic exchange failure/);}finally{fs.renameSync=original;}
  assert(failed);assert(!fs.existsSync(path.join(target,'.agents/core/roles/legacy-analyst.md')));
  assert.equal(makePlan({target,stack:'dotnet'}).changes.length,0);
  assert(!fs.existsSync(path.join(target,'.agent-kit-install.lock')));
});
test('concurrent destination is preserved when exchange fails',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  const original=fs.renameSync;let intercepted=false;
  fs.renameSync=function(from,to,...args){
    const result=original.call(fs,from,to,...args);
    if(path.basename(from)==='.agents'&&path.basename(to)==='previous'){intercepted=true;fs.mkdirSync(from);put(from,'foreign.txt','Concurrent writer');}
    return result;
  };
  try {assert.throws(()=>applyPlan(plan),/Destination appeared concurrently/);}finally{fs.renameSync=original;}
  assert(intercepted);assert.equal(fs.readFileSync(path.join(target,'.agents/foreign.txt'),'utf8'),'Concurrent writer');
});
test('pack refuses overwriting existing output',t=>{
  const target=temp(t),output=path.join(target,'package');pack({stack:'dotnet',output});
  assert.throws(()=>pack({stack:'dotnet',output}),/already exists/);
});
test('real junction cannot redirect a target into another directory',t=>{
  const target=temp(t),outside=temp(t),link=path.join(target,'linked');
  try{fs.symlinkSync(outside,link,process.platform==='win32'?'junction':'dir');}catch(e){if(['EPERM','EACCES'].includes(e.code))return t.skip('Host cannot create a link');throw e;}
  assert.throws(()=>makePlan({target:link,stack:'dotnet'}),/Links/);
  assert.equal(fs.readdirSync(outside).length,0);
});
test('installed manifest traversal is rejected before touching external files',t=>{
  const target=fixture(t),file=path.join(target,'.agents/manifest.json'),manifest=JSON.parse(fs.readFileSync(file));
  manifest.files['../outside']='a'.repeat(64);put(target,'.agents/manifest.json',manifest);
  assert.throws(()=>makePlan({target,stack:'dotnet'}),/Invalid path/);
});

test('profile change after activation is recorded as partial and fails without overwriting it',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  const original=fs.renameSync;
  fs.renameSync=function(from,to,...args){const value=original.call(fs,from,to,...args);if(path.basename(from)==='prepared'&&to===path.join(target,'.agents'))put(target,'agent-project.json',{stack:'dotnet',changedBy:'concurrent-writer'});return value;};
  try{assert.throws(()=>applyPlan(plan),/Profile changed after package activation/);}finally{fs.renameSync=original;}
  assert.equal(JSON.parse(fs.readFileSync(path.join(target,'agent-project.json'))).changedBy,'concurrent-writer');
  const receipts=fs.readdirSync(path.join(target,'.agent-kit-history')).map(id=>path.join(target,'.agent-kit-history',id,'receipt.json')).filter(x=>fs.existsSync(x)).map(x=>JSON.parse(fs.readFileSync(x)));
  assert(receipts.some(x=>x.status==='reconciliation-required'&&!x.profilePreserved&&x.backup));
});
test('rejected history link does not leave an install lock behind',t=>{
  const target=fixture(t),plan=makePlan({target,stack:'dotnet',extensions:['legacy-analysis']});
  const history=path.join(target,'.agent-kit-history'),original=fs.lstatSync;
  fs.lstatSync=function(file,...args){if(typeof file==='string'&&path.resolve(file)===history)return {isSymbolicLink:()=>true};return original.call(fs,file,...args);};
  try{assert.throws(()=>applyPlan(plan),/Links/);}finally{fs.lstatSync=original;}
  assert(!fs.existsSync(path.join(target,'.agent-kit-install.lock')));
});
