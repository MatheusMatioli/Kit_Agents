#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createInterface} from 'node:readline/promises';
import {
  rootAt, under, exists, bytes, profileAt, verify, discover,
  inspectReadiness, initialSettings, initialize
} from './tooling/kit.mjs';
import {generate} from './adapters/generate.mjs';

const help = 'Uso: node .agents/prepare.mjs [--check | --apply] [--adapter codex|claude|all]\n' +
  'No terminal, confira a proposta e confirme para preparar o projeto.\n' +
  '--check exibe a proposta. --apply aplica a preparação. Sem terminal, o padrão é --check.\n';
const hash = input => createHash('sha256').update(input).digest('hex');

function options(args) {
  let mode;
  let adapter;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (['--check', '--apply'].includes(arg) && !mode) mode = arg.slice(2);
    else if (arg === '--adapter' && !adapter && ['all', 'claude', 'codex'].includes(args[i + 1])) adapter = args[++i];
    else throw Error(help);
  }
  return {mode:mode ?? (process.stdin.isTTY && process.stdout.isTTY ? 'interactive' : 'check'), adapter:adapter ?? 'all'};
}

function plan(root, adapter) {
  const integrity = verify(root);
  const {stack, kitVersion} = integrity;
  const entry = under(root, 'AGENTS.md');
  const profileFile = under(root, 'agent-project.json');
  const existing = exists(profileFile);
  if (existing !== exists(entry)) {
    throw Error('Configuração parcial. Preserve os arquivos atuais. Gere sugestões com node .agents/tooling/kit.mjs init --stack ' +
      stack + ' --propose, reconcilie AGENTS.md e agent-project.json e repita a preparação.');
  }
  const settings = existing ? null : initialSettings(root, {stack});
  const active = existing ? profileAt(root) : settings.profile;
  const discovery = settings?.discovery ?? discover(root, stack);
  const {readinessIssues} = inspectReadiness(root, integrity, active, discovery);
  const instructions = existing ? bytes(entry).toString('utf8') : settings.template;
  if (!instructions.trim()) throw Error('AGENTS.md está vazio. Reconcilie sua entrada com .agents/templates/AGENTS.md.');
  if (!/(?:^|[^A-Za-z0-9_.-])\.agents[\\/]/m.test(instructions)) {
    readinessIssues.push('Revise a integração de AGENTS.md com o kit. Registre ali a referência .agents/ usada pelo seu projeto, inclusive quando as instruções passam por outro documento.');
  }
  const adapterPlan = generate(root, adapter, {check:true, previewBeforeInit:!existing});
  const files = [
    {path:'AGENTS.md', action:existing ? 'preserve' : 'create'},
    {path:'agent-project.json', action:existing ? 'preserve' : 'create'},
    ...adapterPlan.files, adapterPlan.lock
  ];
  const {projectId, contextFiles, sourceOfTruth, paths, validation, policy} = active;
  const profile = {projectId, stack, contextFiles, sourceOfTruth, paths, validation, policy};

  // Bind confirmation to the reviewed inputs, including custom entrypoints and managed files.
  const inputHashes = ['.agents/manifest.json', ...files.map(file => file.path)].map(name => {
    const file = under(root, name);
    return exists(file) ? hash(bytes(file)) : null;
  });
  const details = {root, stack, kitVersion, adapter, profile, files, readinessIssues};
  return {
    details, existing, fingerprint:hash(JSON.stringify([details, inputHashes])),
    adapterFingerprint:hash(JSON.stringify(inputHashes.slice(3))),
    entryFingerprint:hash(JSON.stringify(inputHashes.slice(0, 3)))
  };
}

function print(result) {
  process.stdout.write(JSON.stringify(result, null, 2) + '\n');
}

function lines(values) { return values.length ? values.join(', ') : 'a conferir'; }

async function confirm(details) {
  const {stack, adapter, profile, files, readinessIssues} = details;
  console.log('\nProjeto:', details.root, '\nPacote:', stack, details.kitVersion, '\nAdaptador:', adapter);
  console.log('Código:', lines(profile.paths.source), '\nTestes:', lines(profile.paths.tests),
    '\nContexto:', lines(profile.contextFiles), '\nRequisitos:', lines(profile.sourceOfTruth.requirements),
    '\nDecisões:', lines(profile.sourceOfTruth.decisions));
  console.log('Comandos configurados (somente apresentação):');
  for (const check of profile.validation) {
    console.log(' ', JSON.stringify(check.command), JSON.stringify(check.args), 'em', check.cwd);
  }
  if (!profile.validation.length) console.log('  Nenhum comando identificado.');
  const p = profile.policy;
  const gates = [[p.functionalGate, 'funcional'], [p.technicalGate, 'técnico'], [p.finalGate, 'final']]
    .filter(([enabled]) => enabled).map(([, label]) => label);
  console.log('Gates ativos:', gates.join(', ') || 'nenhum', '| Aceites humanos:', p.requiredHumanApprovals,
    '| Revisão independente:', p.independentReview ? 'exigida' : 'opcional', '| Rodadas de correção:', p.maxCorrectionRounds);
  console.log('Dados reais:', p.realDataAllowed ? 'permitidos pelo perfil' : 'vedados pelo perfil',
    '| Git: humano | Escrita externa: autorização explícita');
  const actionLabels = {create:'criar', update:'atualizar', preserve:'preservar', unchanged:'manter'};
  console.log('Arquivos:\n' + files.map(file => '  ' + actionLabels[file.action] + '  ' + file.path).join('\n'));
  if (readinessIssues.length) console.log('Pendências locais:\n' + readinessIssues.join('\n'));
  const terminal = createInterface({input:process.stdin, output:process.stdout});
  try {
    const answer = await terminal.question('Aplicar esta preparação? [s/N] ');
    return ['s', 'sim'].includes(answer.trim().toLowerCase());
  } finally {
    terminal.close();
  }
}

function prepare(root, adapter, reviewed) {
  const lock = under(root, '.agent-kit-install.lock');
  try {
    fs.mkdirSync(lock);
  } catch (error) {
    if (error.code === 'EEXIST') throw Error('Há um bloqueio de preparação ou instalação. Confira se há outro processo ativo. Após interrupção, confira o perfil e os adaptadores antes de reconciliar o bloqueio.');
    throw error;
  }
  const identity = fs.lstatSync(lock);
  const completed = [];
  try {
    const current = plan(root, adapter);
    if (current.fingerprint !== reviewed.fingerprint) throw Error('A proposta mudou. Execute novamente e confira as alterações.');
    if (!current.existing) {
      initialize(root, {stack:current.details.stack});
      completed.push('Perfil e AGENTS.md criados');
    }
    const active = plan(root, adapter);
    const reviewedAdapters = current.details.files.slice(2);
    if (current.adapterFingerprint !== active.adapterFingerprint ||
        (current.existing && current.entryFingerprint !== active.entryFingerprint) ||
        JSON.stringify(active.details.profile) !== JSON.stringify(current.details.profile) ||
        JSON.stringify(active.details.files.slice(2)) !== JSON.stringify(reviewedAdapters)) {
      throw Error('A configuração mudou antes da geração dos adaptadores.');
    }
    generate(root, adapter);
    completed.push('Adaptadores conferidos');
    const final = plan(root, adapter);
    if (final.entryFingerprint !== active.entryFingerprint) {
      throw Error('O perfil, AGENTS.md ou o manifesto mudou durante a geração. Confira o resultado vigente.');
    }
    if (final.details.files.some(file => !['preserve', 'unchanged'].includes(file.action))) {
      throw Error('Os adaptadores ainda apresentam divergências.');
    }
    const ready = final.details.readinessIssues.length === 0;
    return {
      ...final.details, files:reviewed.details.files, status:ready ? 'prepared' : 'needs-attention',
      ready, readinessScope:'Configuração local e ferramentas encontradas.', nativeDelegation:'not-tested',
      next:ready ? 'Abra esta raiz no executor em uma nova sessão e envie uma consulta em leitura.' :
        'Revise readinessIssues, ajuste o perfil ou os pré-requisitos e repita a preparação.'
    };
  } catch (error) {
    if (completed.length) error.message += ' Etapas concluídas: ' + completed.join(', ') +
      '. Confira os arquivos indicados, reconcilie a divergência e repita a preparação.';
    throw error;
  } finally {
    const current = fs.lstatSync(lock, {throwIfNoEntry:false});
    if (current?.isDirectory() && current.dev === identity.dev && current.ino === identity.ino) fs.rmdirSync(lock);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--help') { process.stdout.write(help); return; }
  const {mode, adapter} = options(args);
  const kit = path.dirname(fileURLToPath(import.meta.url));
  if (path.basename(kit) !== '.agents') throw Error('Copie a pasta .agents do pacote para a raiz do projeto antes de preparar.');
  const root = rootAt(path.dirname(kit));
  const reviewed = plan(root, adapter);
  if (mode === 'check') {
    print({...reviewed.details, status:'preview', ready:false, nativeDelegation:'not-tested',
      next:'Confira o perfil e os arquivos. Use --apply com o mesmo adaptador para aplicar.'});
    return;
  }
  if (mode === 'interactive' && !await confirm(reviewed.details)) {
    console.log('Preparação cancelada.'); return;
  }
  const result = prepare(root, adapter, reviewed);
  if (mode === 'interactive') {
    console.log(result.ready ? 'Preparação local concluída.' : 'Preparação concluída com pendências.');
    for (const issue of result.readinessIssues) console.log('  •', issue);
    console.log(result.next);
    if (result.ready) console.log('Exemplo de consulta: Onde estão o código e os testes deste projeto? Cite os arquivos encontrados.');
  } else print(result);
  if (!result.ready) process.exitCode = 2;
}

main().catch(error => {
  process.stderr.write(JSON.stringify({status:'blocked', ready:false, error:error.message}) + '\n');
  process.exitCode = 1;
});
