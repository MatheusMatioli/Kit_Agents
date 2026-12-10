import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const textHash = value => hash((typeof value === 'string' ? value : new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(value)).replace(/\r\n/g,'\n'));
function statEntry(file) {
  try { return fs.lstatSync(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}
function assertNoLinks(absolute) {
  let current = absolute;
  while (true) {
    if (statEntry(current)?.isSymbolicLink()) throw Error(`Link não permitido: ${current}`);
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
}
function readEntry(file) {
  const entry = statEntry(file);
  if (!entry) return null;
  if (entry.isSymbolicLink()) throw Error(`Link não permitido: ${file}`);
  if (!entry.isFile()) throw Error(`Destino não é arquivo regular: ${file}`);
  return fs.readFileSync(file);
}
function sameFile(left, right) {
  return left && right && !right.isSymbolicLink() && right.isFile() && left.dev === right.dev && left.ino === right.ino;
}
function assertExpected(file, expected) {
  assertNoLinks(file);
  const actual = readEntry(file);
  if ((actual === null) !== (expected === null) || (actual && !actual.equals(expected))) throw Error(`Destino mudou durante a geração: ${file}`);
}
function writeOwned(item, changed) {
  fs.mkdirSync(path.dirname(item.destination), {recursive:true});
  assertExpected(item.destination, item.previous);
  // wx establishes ownership of a new file. r+ leaves an existing file intact
  // until its identity and expected contents have been checked again.
  const fd = fs.openSync(item.destination, item.previous === null ? 'wx' : 'r+');
  try {
    const identity = fs.fstatSync(fd);
    assertNoLinks(item.destination);
    if (!sameFile(identity, statEntry(item.destination))) throw Error(`Destino substituído durante a geração: ${item.destination}`);
    if (item.previous !== null) assertExpected(item.destination, item.previous);
    const owned = {...item, identity, expectedHash:hash(item.previous ?? Buffer.alloc(0))};
    changed.push(owned);
    const content = Buffer.from(item.content);
    fs.writeFileSync(fd, content);
    // A shorter write retains the previous tail until ftruncate succeeds.
    owned.expectedHash = hash(item.previous && item.previous.length > content.length ? Buffer.concat([content,item.previous.subarray(content.length)]) : content);
    fs.ftruncateSync(fd, content.length);
    owned.expectedHash = hash(content);
  } finally { fs.closeSync(fd); }
}
function rollbackOwned(changed) {
  const conflicts = [];
  for (const item of changed.toReversed()) {
    try {
      assertNoLinks(item.destination);
      if (!sameFile(item.identity, statEntry(item.destination))) throw Error('identidade alterada');
      if (hash(readEntry(item.destination)) !== item.expectedHash) throw Error('conteúdo alterado');
      if (item.previous === null) fs.unlinkSync(item.destination);
      else {
        const fd = fs.openSync(item.destination, 'r+');
        try {
          assertNoLinks(item.destination);
          if (!sameFile(item.identity, fs.fstatSync(fd)) || !sameFile(item.identity, statEntry(item.destination)) || hash(readEntry(item.destination)) !== item.expectedHash) throw Error('destino alterado antes da recuperação');
          fs.writeFileSync(fd, item.previous);
          fs.ftruncateSync(fd, item.previous.length);
        } finally { fs.closeSync(fd); }
      }
    } catch (error) { conflicts.push(`${item.destination}: ${error.message}`); }
  }
  return conflicts;
}
function resolveLocal(root, relative) {
  if (path.isAbsolute(relative) || relative.split(/[\\/]/).some(p => p === '..') || /[\\:\x00]/.test(relative)) throw Error('Caminho de adaptador inválido');
  const absolute = path.resolve(root, relative);
  if (!absolute.startsWith(root + path.sep)) throw Error('Destino fora do projeto');
  assertNoLinks(absolute);
  return absolute;
}
function rolesAt(root) {
  const file = resolveLocal(root,'.agents/roles.json');
  const bytes = readEntry(file);
  if (bytes === null) throw Error('Catálogo de papéis ausente: .agents/roles.json');
  let roles;
  try { roles = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
  catch { throw Error('Catálogo de papéis inválido: JSON UTF-8 esperado'); }
  if (!Array.isArray(roles) || roles.length === 0) throw Error('Catálogo de papéis inválido: lista não vazia esperada');
  const ids = new Set();
  for (const role of roles) {
    if (!role || typeof role !== 'object' || Array.isArray(role) || Object.keys(role).some(key=>!['id','description','instruction'].includes(key)) || typeof role.id !== 'string' || role.id.length > 64 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(role.id) || role.id === 'orchestrator' || ids.has(role.id)) throw Error('Catálogo de papéis inválido: identificador, campos ou duplicação');
    if (typeof role.description !== 'string' || !role.description.trim() || /[\x00-\x1f\x7f]/.test(role.description) || (Object.hasOwn(role,'instruction') && (typeof role.instruction !== 'string' || !role.instruction.trim() || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(role.instruction)))) throw Error('Catálogo de papéis inválido: descrição/instrução');
    ids.add(role.id);
    if (readEntry(resolveLocal(root,`.agents/core/roles/${role.id}.md`)) === null) throw Error(`Arquivo de papel ausente: ${role.id}`);
  }
  if (['analyst','architect','implementer','reviewer'].some(id=>!ids.has(id))) throw Error('Catálogo de papéis inválido: papéis base obrigatórios');
  return {file,bytes,roles,ids};
}
function assertNoRetiredRoles(root, ids, lock) {
  const entries = new Set(Object.keys(lock.files));
  for (const directory of ['.codex/agents','.claude/agents']) {
    const absolute = resolveLocal(root,directory);
    const entry = statEntry(absolute);
    if (!entry) continue;
    if (!entry.isDirectory()) throw Error(`Destino não é diretório: ${directory}`);
    for (const name of fs.readdirSync(absolute)) entries.add(`${directory}/${name}`);
  }
  for (const name of entries) {
    const match = /^(?:\.codex\/agents\/kit-(.+)\.toml|\.claude\/agents\/kit-(.+)\.md)$/.exec(name);
    const id = match?.[1] ?? match?.[2];
    if (id && !ids.has(id)) throw Error(`Adaptador de papel ausente do catálogo: ${name}. Preserve os arquivos e reconcilie manualmente a retirada da extensão, suas referências e o lock; nenhum arquivo foi alterado.`);
  }
}
function prompt({id, instruction}) {
  const extra = instruction ? ' '+instruction : '';
  return `Você recebeu uma fase delegada. Aplique AGENTS.md e agent-project.json da raiz explícita; reutilize instruções já carregadas e atuais. Leia .agents/core/worker.md, .agents/core/policy.md e .agents/core/roles/${id}.md.${extra} Consulte o mapa local do perfil, quando houver, e a referência da stack pertinente. Devolva ao orquestrador conforme .agents/core/handoff.md. Não abra outros agentes. Formatos de estado/gates em .agents/core/evidence.md são consulta sob demanda, não leitura inicial obrigatória. Uma capacidade ausente deve ser informada ao orquestrador, sem ampliar permissões.`;
}
export function generate(rootInput, adapter, {check=false, previewBeforeInit=false}={}) {
  if (!['codex','claude','all'].includes(adapter)) throw Error('Escolha codex, claude ou all');
  const root = path.resolve(rootInput);
  assertNoLinks(root);
  const rootEntry = statEntry(root);
  if (root === path.parse(root).root || !rootEntry?.isDirectory()) throw Error('Raiz de projeto inválida ou indireta');
  if ((readEntry(resolveLocal(root,'agent-project.json')) === null && !(check && previewBeforeInit)) || readEntry(resolveLocal(root,'.agents/core/workflow.md')) === null) throw Error('Inicialize o kit e confira o perfil antes de gerar adaptadores');
  const catalog = rolesAt(root);
  const contents = {};
  if (adapter === 'codex' || adapter === 'all') {
    contents['.codex/config.toml'] = '# Gerado pelo kit portátil. Preferências pessoais pertencem ao ambiente.\n[agents]\nenabled = true\nmax_concurrent_threads_per_session = 3\n';
    for (const entry of catalog.roles) {
      const {id:role,description} = entry;
      // Custom agents inherit the parent's sandbox. Keep shell available for
      // local reads; these reductions do not enforce a read-only filesystem.
      const reduced = role === 'implementer' ? '' : '\n[features]\napps = false\nplugins = false\nmemories = false\nrequest_permissions_tool = false\n';
      contents[`.codex/agents/kit-${role}.toml`] = `# Gerado pelo kit portátil; fonte lógica: .agents/core/roles/${role}.md\nname = "kit_${role.replaceAll('-', '_')}"\ndescription = ${JSON.stringify(description)}\ndeveloper_instructions = ${JSON.stringify(prompt(entry))}\n${reduced}`;
    }
  }
  if (adapter === 'claude' || adapter === 'all') {
    contents['CLAUDE.md'] = '# Entrada do kit portátil\n\n@AGENTS.md\n\nUse as instruções comuns e o perfil local. Não mantenha políticas duplicadas neste arquivo.\n';
    for (const entry of catalog.roles) {
      const {id:role,description} = entry;
      const tools = role === 'implementer' ? 'Read, Grep, Glob, Edit, Write, Bash' : 'Read, Grep, Glob';
      contents[`.claude/agents/kit-${role}.md`] = `---\nname: kit-${role}\ndescription: ${JSON.stringify(description)}\ntools: ${tools}\n---\n\n${prompt(entry)}\n`;
    }
  }
  const lockPath = resolveLocal(root,'agent-adapters.lock.json');
  const previousLock = readEntry(lockPath);
  const oldLock = previousLock !== null ? JSON.parse(previousLock.toString('utf8')) : {schemaVersion:'1.0',files:{}};
  if (oldLock.schemaVersion !== '1.0' || typeof oldLock.files !== 'object' || !oldLock.files || Array.isArray(oldLock.files)) throw Error('Lock de adaptadores inválido');
  assertNoRetiredRoles(root,catalog.ids,oldLock);
  const plan = Object.entries(contents).map(([relative,content]) => {
    const destination = resolveLocal(root,relative);
    const previous = readEntry(destination);
    // Generated UTF-8 text uses a normalized digest so Git EOL conversion is
    // not mistaken for customization. Exact bytes still protect each write and
    // rollback. Accept the previous byte digest for locks from older releases.
    const previousHash = previous === null ? null : textHash(previous);
    if (previous && previousHash !== textHash(content) && oldLock.files[relative] !== previousHash && oldLock.files[relative] !== hash(previous)) throw Error(`Conflito local: ${relative}. Preserve e reconcilie as configurações existentes; nenhum arquivo foi alterado.`);
    return {relative,destination,content,previous,action:previous && previousHash===textHash(content)?'unchanged':previous?'update':'create'};
  });
  const output = {adapter,mode:check?'preview':'generated',files:plan.map(({relative,action})=>({path:relative,action})),modelConfiguration:'inherited',runtimeValidation:'not-run'};
  const nextLock = {...oldLock, files: {...oldLock.files}};
  for (const item of plan) nextLock.files[item.relative] = textHash(item.content);
  const lockContent = JSON.stringify(nextLock,null,2)+'\n';
  const lockAction = previousLock === null ? 'create' : previousLock.equals(Buffer.from(lockContent)) ? 'unchanged' : 'update';
  output.lock = {path:'agent-adapters.lock.json', action:lockAction};
  assertExpected(catalog.file,catalog.bytes);
  if (check) return output;
  const changed = [];
  // One writer per project remains required. These identity/content checks and
  // best-effort rollback do not constitute an atomic filesystem transaction.
  try {
    assertExpected(catalog.file,catalog.bytes);
    for (const item of plan) {
      if (item.action !== 'unchanged') writeOwned(item, changed);
      else assertExpected(item.destination,item.previous);
    }
    for (const item of plan) assertExpected(item.destination,item.action==='unchanged'?item.previous:Buffer.from(item.content));
    assertExpected(catalog.file,catalog.bytes);
    if (lockAction === 'unchanged') assertExpected(lockPath, previousLock);
    else writeOwned({destination:lockPath,previous:previousLock,content:lockContent},changed);
  } catch (error) {
    const conflicts = rollbackOwned(changed);
    if (conflicts.length) error.message += ` Recuperação incompleta; entradas divergentes preservadas: ${conflicts.join('; ')}`;
    throw error;
  }
  return output;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args=process.argv.slice(2), adapter=args.shift();
    let root=path.resolve(here,'../..'), check=false;
    while (args.length) { const arg=args.shift(); if(arg==='--check')check=true;else if(arg==='--root'&&args.length)root=args.shift();else throw Error('Uso: node .agents/adapters/generate.mjs codex|claude|all [--root <projeto>] [--check]'); }
    process.stdout.write(JSON.stringify(generate(root,adapter,{check}),null,2)+'\n');
  } catch(error) { process.stderr.write(error.message+'\n');process.exitCode=1; }
}
