import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {generate} from './generate.mjs';
function temporary(t,prefix){const root=fs.mkdtempSync(path.join(os.tmpdir(),prefix));t.after(()=>{const relative=path.relative(path.resolve(os.tmpdir()),path.resolve(root));assert(relative&&!relative.startsWith('..')&&!path.isAbsolute(relative)&&path.basename(root).startsWith(prefix));fs.rmSync(root,{recursive:true,force:true});});return root;}
const baseRoles = [{"id":"analyst","description":"Esclarece requisito ambíguo ou investiga defeito; devolve critérios ou diagnóstico sem alterar o produto."},{"id":"architect","description":"Planeja mudança com decisão técnica material, contrato ou risco; não implementa."},{"id":"implementer","description":"Executa alteração delimitada com critérios, plano e autorização vigentes."},{"id":"reviewer","description":"Avalia diff e evidências de uma mudança ou revisão solicitada; devolve achados sem corrigir a fonte."}];
const legacyRole = {"id":"legacy-analyst","description":"Investiga comportamento legado a partir de fontes autorizadas e devolve especificação ou cards locais com evidências e lacunas, sem alterar o produto.","instruction":"Aplique .agents/skills/analyze-legacy/SKILL.md; o orquestrador persiste os artefatos locais autorizados."};
function fixture(t,{legacy=true}={}){const root=temporary(t,'portable-adapter-');fs.mkdirSync(path.join(root,'.agents/core/roles'),{recursive:true});fs.writeFileSync(path.join(root,'.agents/core/workflow.md'),'fixture');fs.writeFileSync(path.join(root,'agent-project.json'),'{}');const roles=legacy?[...baseRoles,legacyRole]:baseRoles;fs.writeFileSync(path.join(root,'.agents/roles.json'),JSON.stringify(roles));for(const role of roles)fs.writeFileSync(path.join(root,`.agents/core/roles/${role.id}.md`),'fixture');return root;}
function onOpen(target, flag, action, run) {
  const original = fs.openSync;
  let intercepted = false;
  fs.openSync = function(file, flags, ...args) {
    if (!intercepted && typeof file === 'string' && path.resolve(file) === path.resolve(target) && flags === flag) {
      intercepted = true;
      action(original);
    }
    return original.call(fs,file,flags,...args);
  };
  try { run(); } finally { fs.openSync = original; }
  assert.equal(intercepted,true,'The intended open race must be exercised');
}
function writeThrough(open, target, content, flag='w') {
  const fd = open(target,flag);
  try { fs.writeFileSync(fd,content); } finally { fs.closeSync(fd); }
}
function withDanglingLink(link, run) {
  // Model the filesystem's dangling-link contract without requiring symlink
  // privileges: exists follows the absent target; lstat sees the directory entry.
  const originalExists=fs.existsSync,originalLstat=fs.lstatSync;
  const matches=file=>typeof file==='string'&&path.resolve(file)===path.resolve(link);
  fs.existsSync=function(file){return matches(file)?false:originalExists.call(fs,file);};
  fs.lstatSync=function(file,...args){return matches(file)?{isSymbolicLink:()=>true,isFile:()=>false,isDirectory:()=>false}:originalLstat.call(fs,file,...args);};
  try { run(); } finally { fs.existsSync=originalExists;fs.lstatSync=originalLstat; }
}
test('gera dois adaptadores sem preferências de modelo e é idempotente',t=>{const root=fixture(t);const preview=generate(root,'all',{check:true});assert.equal(preview.files.length,12);assert.equal(fs.existsSync(path.join(root,'.codex')),false);generate(root,'all');const again=generate(root,'all');assert.ok(again.files.every(f=>f.action==='unchanged'));for(const f of again.files){const text=fs.readFileSync(path.join(root,f.path),'utf8');assert.doesNotMatch(text,/^\s*(model|model_reasoning_effort|effort|permissionMode|sandbox_mode)\s*[:=]/m);}});
test('perfis limitam ferramentas de inspeção sem configurar modelo ou ampliar o sandbox',t=>{
  const root=fixture(t);generate(root,'all');
  for(const role of ['analyst','legacy-analyst','architect','reviewer','implementer']){
    const claude=fs.readFileSync(path.join(root,`.claude/agents/kit-${role}.md`),'utf8');
    const allowed=/^tools:\s*(.+)$/m.exec(claude)[1].split(',').map(x=>x.trim());
    assert.deepEqual(allowed,role==='implementer'?['Read','Grep','Glob','Edit','Write','Bash']:['Read','Grep','Glob']);
    assert(!allowed.includes('Agent')&&!allowed.some(x=>x.startsWith('mcp__')));
    const codex=fs.readFileSync(path.join(root,`.codex/agents/kit-${role}.toml`),'utf8');
    assert.doesNotMatch(codex,/^\s*(sandbox_mode|approval_policy|model_provider|model|model_reasoning_effort|shell_tool)\s*=/m);
    const features=Object.fromEntries([...codex.matchAll(/^(apps|plugins|memories|request_permissions_tool)\s*=\s*(true|false)$/gm)].map(m=>[m[1],m[2]==='true']));
    assert.deepEqual(features,role==='implementer'?{}:{apps:false,plugins:false,memories:false,request_permissions_tool:false});
  }
});
test('especialista legado recebe skill e identificadores compatíveis, sem ampliar capacidades',t=>{
  const root=fixture(t);generate(root,'all');
  const codex=fs.readFileSync(path.join(root,'.codex/agents/kit-legacy-analyst.toml'),'utf8');
  const claude=fs.readFileSync(path.join(root,'.claude/agents/kit-legacy-analyst.md'),'utf8');
  assert.match(codex,/^name = "kit_legacy_analyst"$/m);
  assert.match(claude,/^name: kit-legacy-analyst$/m);
  for(const text of [codex,claude])assert(text.includes('.agents/skills/analyze-legacy/SKILL.md'));
});
test('preserva configuração existente e recusa lote inteiro antes de escrever',t=>{const root=fixture(t);fs.mkdirSync(path.join(root,'.claude/agents'),{recursive:true});fs.writeFileSync(path.join(root,'.claude/agents/kit-reviewer.md'),'custom');assert.throws(()=>generate(root,'all'),/Conflito local/);assert.equal(fs.existsSync(path.join(root,'.codex/config.toml')),false);assert.equal(fs.readFileSync(path.join(root,'.claude/agents/kit-reviewer.md'),'utf8'),'custom');});
test('recusa customização posterior sem sobrescrever outros arquivos',t=>{const root=fixture(t);generate(root,'codex');fs.appendFileSync(path.join(root,'.codex/config.toml'),'# local\n');assert.throws(()=>generate(root,'all'),/Conflito local/);assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);});
test('checkout CRLF permanece unchanged e preserva os bytes dos arquivos gerados',t=>{
  const root=fixture(t),first=generate(root,'all'),before=new Map();
  for(const file of first.files){const absolute=path.join(root,file.path);const crlf=Buffer.from(fs.readFileSync(absolute,'utf8').replace(/\r\n/g,'\n').replace(/\n/g,'\r\n'));fs.writeFileSync(absolute,crlf);before.set(file.path,crlf);}
  const again=generate(root,'all');assert.ok(again.files.every(file=>file.action==='unchanged'));
  for(const file of again.files)assert.deepEqual(fs.readFileSync(path.join(root,file.path)),before.get(file.path),file.path);
});
test('recusa destino de adaptador redirecionado por link',t=>{const root=fixture(t),outside=temporary(t,'portable-outside-');try{fs.symlinkSync(outside,path.join(root,'.codex'),process.platform==='win32'?'junction':'dir');}catch(e){if(['EPERM','EACCES'].includes(e.code))return t.skip('Host não permite criar link para este ensaio');throw e;}assert.throws(()=>generate(root,'codex'),/Link/);assert.equal(fs.readdirSync(outside).length,0);});
test('EEXIST em destino preserva arquivo concorrente e desfaz somente criações próprias',t=>{
  const root=fixture(t),target=path.join(root,'.codex/agents/kit-analyst.toml');
  onOpen(target,'wx',open=>writeThrough(open,target,'foreign-destination','wx'),()=>{
    assert.throws(()=>generate(root,'codex'),error=>error.code==='EEXIST');
  });
  assert.equal(fs.readFileSync(target,'utf8'),'foreign-destination');
  assert.equal(fs.existsSync(path.join(root,'.codex/config.toml')),false);
  assert.equal(fs.existsSync(path.join(root,'agent-adapters.lock.json')),false);
});
test('EEXIST em lock preserva lock concorrente e desfaz todos os destinos próprios',t=>{
  const root=fixture(t),target=path.join(root,'agent-adapters.lock.json');
  const expected=generate(root,'all',{check:true}).files;
  onOpen(target,'wx',open=>writeThrough(open,target,'foreign-lock','wx'),()=>{
    assert.throws(()=>generate(root,'all'),error=>error.code==='EEXIST');
  });
  assert.equal(fs.readFileSync(target,'utf8'),'foreign-lock');
  for(const file of expected)assert.equal(fs.existsSync(path.join(root,file.path)),false,file.path);
});
test('reconfere bytes de update após abrir sem truncar e recupera updates próprios anteriores',t=>{
  const root=fixture(t);generate(root,'codex');
  const config=path.join(root,'.codex/config.toml'),target=path.join(root,'.codex/agents/kit-analyst.toml'),lockPath=path.join(root,'agent-adapters.lock.json');
  const previousConfig='previous-managed-config',previousAnalyst='previous-managed-analyst';
  fs.writeFileSync(config,previousConfig);fs.writeFileSync(target,previousAnalyst);
  const lock=JSON.parse(fs.readFileSync(lockPath,'utf8'));
  lock.files['.codex/config.toml']=crypto.createHash('sha256').update(previousConfig).digest('hex');
  lock.files['.codex/agents/kit-analyst.toml']=crypto.createHash('sha256').update(previousAnalyst).digest('hex');
  fs.writeFileSync(lockPath,JSON.stringify(lock));const previousLock=fs.readFileSync(lockPath);
  onOpen(target,'r+',open=>writeThrough(open,target,'foreign-update'),()=>assert.throws(()=>generate(root,'all'),/Destino mudou/));
  assert.equal(fs.readFileSync(target,'utf8'),'foreign-update');
  assert.equal(fs.readFileSync(config,'utf8'),previousConfig);
  assert.deepEqual(fs.readFileSync(lockPath),previousLock);
  assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);
});
test('update do lock não sobrescreve conteúdo concorrente observado depois da abertura',t=>{
  const root=fixture(t);generate(root,'codex');
  const target=path.join(root,'agent-adapters.lock.json'),config=fs.readFileSync(path.join(root,'.codex/config.toml'));
  onOpen(target,'r+',open=>writeThrough(open,target,'foreign-lock-update'),()=>assert.throws(()=>generate(root,'all'),/Destino mudou/));
  assert.equal(fs.readFileSync(target,'utf8'),'foreign-lock-update');
  assert.deepEqual(fs.readFileSync(path.join(root,'.codex/config.toml')),config);
  assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);
  assert.equal(fs.existsSync(path.join(root,'.claude/agents/kit-reviewer.md')),false);
});
test('rollback preserva destino próprio que outro escritor substituiu antes da recuperação',t=>{
  const root=fixture(t),lock=path.join(root,'agent-adapters.lock.json'),config=path.join(root,'.codex/config.toml');
  onOpen(lock,'wx',open=>{
    fs.unlinkSync(config);writeThrough(open,config,'foreign-replacement','wx');
    writeThrough(open,lock,'foreign-lock','wx');
  },()=>assert.throws(()=>generate(root,'codex'),/Recuperação incompleta/));
  assert.equal(fs.readFileSync(config,'utf8'),'foreign-replacement');
  assert.equal(fs.readFileSync(lock,'utf8'),'foreign-lock');
  assert.equal(fs.existsSync(path.join(root,'.codex/agents/kit-analyst.toml')),false);
});
test('recusa diretório de destino que é link pendente (lstat simulado)',t=>{
  const root=fixture(t),link=path.join(root,'.codex');
  withDanglingLink(link,()=>{
    assert.equal(fs.existsSync(link),false);assert.equal(fs.lstatSync(link).isSymbolicLink(),true);
    assert.throws(()=>generate(root,'all'),/Link não permitido/);
  });
  assert.equal(fs.existsSync(link),false);assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);
});
test('recusa lock que é link pendente (lstat simulado)',t=>{
  const root=fixture(t),link=path.join(root,'agent-adapters.lock.json');
  withDanglingLink(link,()=>assert.throws(()=>generate(root,'all'),/Link não permitido/));
  assert.equal(fs.existsSync(path.join(root,'.codex')),false);assert.equal(fs.existsSync(link),false);
});
test('recusa raiz que é link pendente (lstat simulado)',t=>{
  const parent=temporary(t,'portable-root-'),link=path.join(parent,'root-link');
  withDanglingLink(link,()=>assert.throws(()=>generate(link,'codex'),/Link não permitido/));
  assert.equal(fs.existsSync(link),false);
});


test('pacote base gera somente quatro trabalhadores, sem adaptador de extensão ausente',t=>{
  const root=fixture(t,{legacy:false});const preview=generate(root,'all',{check:true});
  assert.equal(preview.files.length,10);assert(preview.files.every(file=>!file.path.includes('legacy')));
  generate(root,'all');
  for(const directory of ['.codex/agents','.claude/agents'])assert.equal(fs.readdirSync(path.join(root,directory)).length,4);
  assert.equal(fs.existsSync(path.join(root,'.codex/agents/kit-legacy-analyst.toml')),false);
  assert.equal(fs.existsSync(path.join(root,'.claude/agents/kit-legacy-analyst.md')),false);
});

test('catálogos inválidos e identificadores escapando caminhos falham antes de qualquer escrita',t=>{
  const invalid=[{},[],null,[...baseRoles,{id:'../outside',description:'invalid'}],[...baseRoles,{id:'C:/outside',description:'invalid'}],[...baseRoles,{id:'legacy_analyst',description:'invalid'}],[...baseRoles,{id:'reviewer',description:'duplicate'}],[...baseRoles,{id:'orchestrator',description:'invalid'}],baseRoles.slice(0,3),baseRoles.map(role=>role.id==='analyst'?{...role,description:'bad\nmodel: selected'}:role),baseRoles.map(role=>role.id==='analyst'?{...role,instruction:42}:role),baseRoles.map(role=>role.id==='analyst'?{...role,tools:['Write']}:role)];
  for(const value of invalid){const root=fixture(t);fs.writeFileSync(path.join(root,'.agents/roles.json'),JSON.stringify(value));assert.throws(()=>generate(root,'all'),/Catálogo de papéis inválido/);assert.equal(fs.existsSync(path.join(root,'.codex')),false);assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);assert.equal(fs.existsSync(path.join(root,'agent-adapters.lock.json')),false);}
});

test('catálogo ausente, JSON inválido e arquivo de papel ausente falham antes de gerar',t=>{
  for(const mode of ['missing','invalid','role']){const root=fixture(t),catalog=path.join(root,'.agents/roles.json');if(mode==='missing')fs.unlinkSync(catalog);else if(mode==='invalid')fs.writeFileSync(catalog,'{');else fs.unlinkSync(path.join(root,'.agents/core/roles/reviewer.md'));assert.throws(()=>generate(root,'all'),/Catálogo de papéis|Arquivo de papel ausente/);assert.equal(fs.existsSync(path.join(root,'.codex')),false);}
});

test('remoção de extensão exige reconciliação manual e preserva todos os adaptadores e lock',t=>{
  const root=fixture(t);const files=generate(root,'all').files.map(file=>file.path).concat('agent-adapters.lock.json');const before=new Map(files.map(file=>[file,fs.readFileSync(path.join(root,file))]));
  fs.writeFileSync(path.join(root,'.agents/roles.json'),JSON.stringify(baseRoles));
  for(const adapter of ['codex','claude','all'])for(const check of [false,true])assert.throws(()=>generate(root,adapter,{check}),/papel ausente do catálogo.*reconcilie manualmente/);
  for(const [file,bytes] of before)assert.deepEqual(fs.readFileSync(path.join(root,file)),bytes,file);
});

test('adaptador de papel retirado sem lock também impede geração e não é apagado',t=>{
  const root=fixture(t,{legacy:false}),legacy=path.join(root,'.claude/agents/kit-legacy-analyst.md');fs.mkdirSync(path.dirname(legacy),{recursive:true});fs.writeFileSync(legacy,'old-local-adapter');
  assert.throws(()=>generate(root,'codex'),/papel ausente do catálogo/);assert.equal(fs.readFileSync(legacy,'utf8'),'old-local-adapter');assert.equal(fs.existsSync(path.join(root,'.codex')),false);
});

test('mudança concorrente do catálogo cancela geração e recupera somente arquivos próprios',t=>{
  const root=fixture(t),target=path.join(root,'.codex/agents/kit-analyst.toml'),catalog=path.join(root,'.agents/roles.json');
  onOpen(target,'wx',()=>fs.writeFileSync(catalog,JSON.stringify(baseRoles)),()=>assert.throws(()=>generate(root,'all'),/Destino mudou durante a geração/));
  assert.equal(fs.existsSync(path.join(root,'.codex/config.toml')),false);assert.equal(fs.existsSync(path.join(root,'CLAUDE.md')),false);assert.equal(fs.existsSync(path.join(root,'agent-adapters.lock.json')),false);assert.deepEqual(JSON.parse(fs.readFileSync(catalog,'utf8')),baseRoles);
});
