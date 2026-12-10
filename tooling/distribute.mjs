#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const DEFAULT_SOURCE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n');
const assert = (condition, message) => { if (!condition) throw Error(message); };
const stat = name => { try { return fs.lstatSync(name); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const plain = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const hashPattern = /^[a-f0-9]{64}$/;
function noLinks(name) {
  for (let cursor = path.resolve(name);;) {
    const entry = stat(cursor);
    assert(!entry?.isSymbolicLink(), 'Links/junctions are not supported: ' + cursor);
    const parent = path.dirname(cursor); if (parent === cursor) return; cursor = parent;
  }
}
function relative(name) {
  assert(typeof name === 'string' && name.length && !path.isAbsolute(name) && !/[\\:\x00-\x1f*?"<>|]/.test(name), 'Invalid relative path');
  for (const part of name.split('/')) assert(part && part !== '.' && part !== '..' && !/[. ]$/.test(part) && !/^(CON|PRN|AUX|NUL|CLOCK\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(part), 'Invalid path segment: ' + name);
  return name;
}
function under(root, name) { const dest = path.resolve(root, relative(name)); noLinks(dest); return dest; }
function directory(name) {
  const root = path.resolve(name); noLinks(root);
  assert(root !== path.parse(root).root && stat(root)?.isDirectory(), 'Expected an existing non-volume directory: ' + root); return root;
}
function bytes(name) {
  noLinks(name); const entry = stat(name);
  assert(entry?.isFile() && entry.size <= 16 * 1024 * 1024 && entry.nlink <= 1, 'Expected a regular, unlinked file <=16MiB: ' + name);
  return fs.readFileSync(name);
}
function readJson(name) { return JSON.parse(bytes(name).toString('utf8').replace(/^\uFEFF/, '')); }
function inventory(root, at = root, result = []) {
  noLinks(at);
  for (const entry of fs.readdirSync(at, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name, 'en'))) {
    const file = path.join(at, entry.name); noLinks(file);
    if (entry.isDirectory()) inventory(root, file, result);
    else { assert(entry.isFile(), 'Non-regular entry: ' + file); result.push(path.relative(root, file).split(path.sep).join('/')); }
    assert(result.length <= 1000, 'Package exceeds 1000 files');
  }
  return result.sort();
}
function normalized(file) { return Buffer.from(new TextDecoder('utf-8', {fatal:true}).decode(bytes(file)).replace(/\r\n/g, '\n')); }
function unique(values, label) { assert(new Set(values.map(x=>x.toLowerCase())).size === values.length, 'Duplicate ' + label); }
function addTree(result, from, prefix = '') {
  for (const name of inventory(directory(from))) {
    const target = relative(prefix + name);
    assert(!Object.keys(result).some(x=>x.toLowerCase() === target.toLowerCase()), 'Module file collision: ' + target);
    result[target] = normalized(under(from, name));
  }
}
function sortedObject(value) { return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a<b?-1:a>b?1:0)); }
function hashes(files) { return sortedObject(Object.fromEntries(Object.entries(files).map(([name, content])=>[name, digest(content)]))); }
function treeHash(files) { return digest(json(hashes(files))); }
function readTree(root) { return Object.fromEntries(inventory(root).map(name=>[name, bytes(under(root,name))])); }
function semver(value) { assert(typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value), 'Expected stable semantic version'); return value.split('.').map(Number); }
function compareVersion(a,b) { const x=semver(a),y=semver(b); for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i]; return 0; }
function validateRoles(roles, files) {
  assert(Array.isArray(roles) && roles.length >= 4 && roles.length <= 32, 'Invalid role catalog');
  for (const role of roles) {
    assert(plain(role) && Object.keys(role).every(x=>['id','description','instruction'].includes(x)), 'Invalid role fields');
    assert(typeof role.id==='string' && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(role.id) && role.id.length<=64 && role.id!=='orchestrator', 'Invalid worker role');
    assert(typeof role.description==='string' && role.description.trim() && !/[\r\n]/.test(role.description), 'Invalid role description');
    assert(role.instruction===undefined || typeof role.instruction==='string', 'Invalid role instruction');
    assert(Object.hasOwn(files,'core/roles/'+role.id+'.md'), 'Missing role source: '+role.id);
  }
  unique(roles.map(x=>x.id),'roles');
  for(const id of ['analyst','architect','implementer','reviewer'])assert(roles.some(x=>x.id===id),'Missing base role: '+id);
}
export function compose({source=DEFAULT_SOURCE, stack, extensions=[]}) {
  source=directory(source);
  const product=readJson(under(source,'product.json'));
  assert(product.schemaVersion==='1.0' && product.name==='engineering-agent-kit' && Array.isArray(product.stacks) && Array.isArray(product.extensions), 'Invalid product catalog');
  semver(product.version);
  assert(product.stacks.includes(stack) && ['dotnet','react-typescript'].includes(stack), 'Unsupported stack');
  assert(Array.isArray(extensions) && extensions.every(id=>typeof id==='string' && product.extensions.includes(id)), 'Unsupported extension');
  unique(extensions,'extensions'); extensions=[...extensions].sort();
  const files={};
  addTree(files, under(source,'runtime'));
  assert(!Object.hasOwn(files,'manifest.json') && !Object.keys(files).some(x=>x.startsWith('stacks/')), 'Runtime must not contain generated manifest or stack copies');
  addTree(files, under(source,'stacks/'+stack),'stacks/'+stack+'/');
  let roles=readJson(under(source,'roles.json'));
  assert(Array.isArray(roles),'Invalid base role catalog');
  const selected=[];
  for(const id of extensions) {
    relative(id); assert(!id.includes('/'),'Invalid extension ID');
    const module=readJson(under(source,'extensions/'+id+'/module.json'));
    assert(module.id===id && typeof module.description==='string' && !/[\r\n]/.test(module.description) && Array.isArray(module.roles), 'Invalid extension metadata');
    addTree(files, under(source,'extensions/'+id+'/files'));
    roles=[...roles,...module.roles]; selected.push(module);
  }
  validateRoles(roles, files);
  files['roles.json']=json(roles);
  files['policies/corporate.json']=normalized(under(source,'policies/corporate.json'));
  files['extensions.md']=Buffer.from('# Capacidades opcionais instaladas\n\n'+(selected.length ? selected.map(m=>'## '+m.id+'\n\n'+m.description+'\n\n'+m.roles.map(r=>'- ['+r.id+'](core/roles/'+r.id+'.md): '+r.description).join('\n')).join('\n\n') : 'Nenhuma extensão opcional está instalada. Use os papéis base; uma capacidade adicional requer composição explícita do pacote.')+'\n');
  const manifest={schemaVersion:'1.0',kitVersion:product.version,stack,product:product.name,extensions,files:hashes(files)};
  files['manifest.json']=json(manifest);
  return {source,stack,extensions,version:product.version,files:sortedObject(files),fingerprint:treeHash(files)};
}
function installed(target) {
  const kit=under(target,'.agents');
  if(!stat(kit))return null;
  assert(stat(kit).isDirectory(),'Installed .agents must be a directory');
  const files=readTree(kit),manifest=readJson(under(kit,'manifest.json'));
  assert(manifest.schemaVersion==='1.0' && plain(manifest.files), 'Invalid installed manifest');
  semver(manifest.kitVersion);
  const names=Object.keys(manifest.files); unique(names,'installed manifest paths');
  for(const name of names) {
    relative(name); assert(name!=='manifest.json' && hashPattern.test(manifest.files[name]), 'Invalid installed manifest entry');
    assert(files[name] && digest(files[name])===manifest.files[name], 'Local modification or missing file: '+name);
  }
  assert(Object.keys(files).length===names.length+1 && Object.keys(files).every(x=>x==='manifest.json'||Object.hasOwn(manifest.files,x)), 'Unmanaged files found in .agents; reconcile them before updating');
  return {files,manifest,fingerprint:treeHash(files)};
}
function profileStamp(target, stack) {
  const file=under(target,'agent-project.json');
  if(!stat(file)) return null;
  const value=readJson(file); assert(value.stack===stack,'Profile stack differs; stack migration requires a separate decision'); return digest(bytes(file));
}
export function makePlan({source=DEFAULT_SOURCE,stack,extensions=[],target}) {
  target=directory(target);
  const next=compose({source,stack,extensions}),previous=installed(target);
  assert(target!==next.source && !next.source.startsWith(target+path.sep), 'Target cannot contain the distribution source');
  if(previous) {
    assert(previous.manifest.stack===stack,'Installed stack differs');
    assert(compareVersion(next.version,previous.manifest.kitVersion)>=0,'Automatic downgrade is not supported; use the retained backup and a reviewed recovery');
    const previousExtensions=previous.manifest.extensions ?? (previous.files['core/roles/legacy-analyst.md']?['legacy-analysis']:[]);
    assert(Array.isArray(previousExtensions) && previousExtensions.every(id=>next.extensions.includes(id)), 'Removing extensions requires explicit reconciliation of entries and adapters; no automatic removal');
  }
  const before=previous?.files??{};
  const changes=[...new Set([...Object.keys(before),...Object.keys(next.files)])].sort().flatMap(name=>{
    const old=before[name]?digest(before[name]):null,newHash=next.files[name]?digest(next.files[name]):null;
    return old===newHash?[]:[{path:'.agents/'+name,action:old===null?'create':newHash===null?'remove':'update',before:old,after:newHash}];
  });
  return {schemaVersion:'1.0',product:'engineering-agent-kit',source:next.source,target,stack,extensions:next.extensions,fromVersion:previous?.manifest.kitVersion??null,toVersion:next.version,before:previous?.fingerprint??null,after:next.fingerprint,profileHash:profileStamp(target,stack),changes,scope:'.agents only; profile, context, adapters and history are preserved'};
}
function writeNew(file, content) { noLinks(file); fs.mkdirSync(path.dirname(file),{recursive:true}); noLinks(file); fs.writeFileSync(file,content,{flag:'wx'}); }
function materialize(destination, files) {
  noLinks(destination); assert(!stat(destination),'Refusing to overwrite output: '+destination);
  fs.mkdirSync(destination);
  for(const [name,content] of Object.entries(files))writeNew(under(destination,name),content);
}
export function pack({output,...options}) {
  const next=compose(options),destination=path.resolve(output);
  noLinks(destination); assert(!stat(destination),'Output already exists');
  noLinks(path.dirname(destination)); fs.mkdirSync(path.dirname(destination),{recursive:true});
  materialize(destination,next.files);
  assert(treeHash(readTree(destination))===next.fingerprint,'Package changed during creation');
  return {stack:next.stack,extensions:next.extensions,version:next.version,output:destination,fingerprint:next.fingerprint};
}
function samePlan(plan) {
  assert(plain(plan) && plan.schemaVersion==='1.0' && plan.product==='engineering-agent-kit','Invalid update plan');
  const current=makePlan(plan);
  assert(JSON.stringify(current)===JSON.stringify(plan),'Plan is stale or modified; regenerate and inspect the plan');
  return current;
}
export function applyPlan(plan) {
  samePlan(plan);
  if(!plan.changes.length)return {status:'unchanged',version:plan.toVersion,target:plan.target};
  const target=directory(plan.target),lock=under(target,'.agent-kit-install.lock');
  const run=crypto.randomUUID(),history=under(target,'.agent-kit-history/'+run);
  fs.mkdirSync(lock); // exclusive ownership; an existing lock is an interruption to reconcile
  let moved=false,committed=false;
  try {
    writeNew(path.join(lock,'owner.json'),json({run}));
    noLinks(history); fs.mkdirSync(history,{recursive:true});
    writeNew(path.join(history,'plan.json'),json(plan));
    const next=compose(plan),prepared=path.join(history,'prepared'),backup=path.join(history,'previous');
    materialize(prepared,next.files);
    assert(treeHash(readTree(prepared))===plan.after,'Prepared package integrity failed');
    samePlan(plan); // checks source, current kit and profile immediately before the directory exchange
    const live=under(target,'.agents');
    if(plan.before!==null) { noLinks(backup); assert(!stat(backup),'Backup path occupied'); fs.renameSync(live,backup); moved=true; }
    assert(!stat(live),'Destination appeared concurrently; preserve it and reconcile');
    noLinks(live); noLinks(prepared);
    fs.renameSync(prepared,live); committed=true;
    assert(installed(target)?.fingerprint===plan.after,'Installed package changed during update');
    const profilePreserved=profileStamp(target,plan.stack)===plan.profileHash;
    const receipt={schemaVersion:'1.0',status:profilePreserved?'applied':'reconciliation-required',run,target,fromVersion:plan.fromVersion,toVersion:plan.toVersion,before:plan.before,after:plan.after,backup:moved?backup:null,profilePreserved,adapters:'not-modified',runtimeValidation:'not-run'};
    writeNew(path.join(history,'receipt.json'),json(receipt));
    assert(profilePreserved,'Profile changed after package activation; preserve concurrent changes and reconcile the active package before continuing');
    return receipt;
  } catch(error) {
    // Do not overwrite a concurrent destination. Preserve all prepared/previous data for recovery.
    if(moved && !committed) {
      const live=under(target,'.agents'),backup=under(history,'previous');
      if(!stat(live) && treeHash(readTree(backup))===plan.before)fs.renameSync(backup,live);
      else error.message+='; previous package preserved at '+backup+'; manual reconciliation required';
    }
    error.message+='; transaction evidence: '+history;
    throw error;
  } finally {
    try {
      noLinks(lock);
      const owner=path.join(lock,'owner.json');
      if(readJson(owner).run===run) { fs.unlinkSync(owner); fs.rmdirSync(lock); }
    } catch { /* preserve an unfamiliar/incomplete lock; never recursively delete it */ }
  }
}
function options(args) {
  const output={extensions:[]};
  while(args.length) {
    const key=args.shift(),value=args.shift();
    assert(value && ['--stack','--extension','--output','--target','--plan'].includes(key),'Usage: pack|plan|apply with explicit named options');
    if(key==='--extension')output.extensions.push(value);
    else { const name=key.slice(2); assert(output[name]===undefined,'Duplicate option: '+key); output[name]=value; }
  }
  return output;
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {
    const [command,...args]=process.argv.slice(2),opts=options(args); let result;
    if(command==='pack') { assert(opts.stack&&opts.output&&!opts.target&&!opts.plan,'pack requires --stack and --output'); result=pack(opts); }
    else if(command==='plan') {
      assert(opts.stack&&opts.target&&opts.output&&!opts.plan,'plan requires --stack, --target and --output');
      result=makePlan(opts);
      const output=path.resolve(opts.output); assert(!output.startsWith(path.join(result.target,'.agents')+path.sep),'Plan must be outside the managed package');
      writeNew(output,json(result));
    } else if(command==='apply') { assert(opts.plan&&!opts.stack&&!opts.target&&!opts.output&&!opts.extensions.length,'apply accepts only --plan'); result=applyPlan(readJson(path.resolve(opts.plan))); }
    else throw Error('Commands: pack, plan, apply. See docs/distribution.md.');
    process.stdout.write(JSON.stringify(result,null,2)+'\n');
  } catch(error) { process.stderr.write(error.message+'\n'); process.exitCode=1; }
}
