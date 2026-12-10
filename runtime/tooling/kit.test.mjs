import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./kit.mjs', import.meta.url));
const digest = data => crypto.createHash('sha256').update(data).digest('hex');
const fixtures = [];
test.after(() => {
  for (const root of fixtures) {
    const relative = path.relative(os.tmpdir(), root);
    assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative) && path.basename(root).startsWith('agent-kit-test-'));
    fs.rmSync(root, { recursive: true, force: true });
  }
});

function put(root, name, data) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'object' ? `${JSON.stringify(data, null, 2)}\n` : data);
}
function json(root, name) { return JSON.parse(fs.readFileSync(path.join(root, name), 'utf8')); }
function seal(root, stack = 'react-typescript') {
  const files = {};
  function visit(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) visit(full);
      else if (entry.name !== 'manifest.json') files[path.relative(path.join(root, '.agents'), full).split(path.sep).join('/')] = digest(fs.readFileSync(full));
    }
  }
  visit(path.join(root, '.agents'));
  put(root, '.agents/manifest.json', { schemaVersion: '1.0', kitVersion: '1.1.0', stack, files });
}
function fixture(stack = 'react-typescript') {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-test-')); fixtures.push(root);
  for (const name of ['README.md', 'core/workflow.md', 'core/worker.md', 'core/handoff.md', 'core/evidence.md', 'core/policy.md', ...['orchestrator', 'analyst', 'architect', 'implementer', 'reviewer'].map(x => `core/roles/${x}.md`), 'skills/develop/SKILL.md', `stacks/${stack}/README.md`]) put(root, `.agents/${name}`, '# Synthetic test kit\n');
  put(root, '.agents/skills/develop/SKILL.md', '---\nname: develop\ndescription: Handle synthetic development tasks.\n---\n# Development\n');
  put(root, '.agents/templates/AGENTS.md', '# {{projectId}}\nRead .agents/core/workflow.md and agent-project.json. Stack: {{stack}}.\n');
  put(root, '.agents/tooling/kit.mjs', fs.readFileSync(script, 'utf8'));
  put(root, '.agents/tooling/validation-runner.mjs', fs.readFileSync(new URL('./validation-runner.mjs', import.meta.url), 'utf8'));
  put(root, '.agents/policies/corporate.json', {functionalGate:true, technicalGate:true, finalGate:true, requiredHumanApprovals:1, independentReview:true, realDataAllowed:false, gitActions:'human-only', externalWrites:'explicit-authorization', maxCorrectionRounds:2});
  put(root, 'README.md', '# Synthetic fixture\n');
  put(root, 'src/example.txt', 'original source\n');
  if (stack === 'react-typescript') put(root, 'package.json', { name: 'synthetic-fixture', packageManager: 'npm@10.0.0', scripts: { lint: 'eslint .', test: 'vitest', build: 'vite build' }, dependencies: { react: '*' } });
  else {
    put(root, 'Example.sln', 'Synthetic solution marker\n');
    put(root, 'src/Api/Api.csproj', '<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
    put(root, 'tests/Api.Tests/Api.Tests.csproj', '<Project><PropertyGroup><IsTestProject>true</IsTestProject></PropertyGroup></Project>');
    put(root, 'global.json', { sdk: { version: '10.0.100', rollForward: 'latestPatch' } });
  }
  seal(root, stack);
  return root;
}
function cli(root, args, options = {}) {
  const result = spawnSync(process.execPath, [path.join(root, '.agents/tooling/kit.mjs'), ...args], { cwd: os.tmpdir(), encoding: 'utf8', ...options });
  return { ...result, body: result.stdout?.trim().startsWith('{') ? JSON.parse(result.stdout) : null };
}
function good(root, args) { const result = cli(root, args); assert.equal(result.status, 0, result.stderr || result.stdout); return result.body; }
function bad(root, args, pattern) { const result = cli(root, args); assert.notEqual(result.status, 0); assert.match(result.stderr + result.stdout, pattern); return result; }
function initialized(stack = 'react-typescript') { const root = fixture(stack); good(root, ['init', '--stack', stack]); return root; }

test('portable root derives from kit location and verify detects changed/extra/missing files', () => {
  const root = fixture();
  assert.equal(good(root, ['verify']).checkedFiles, 17);
  put(root, '.agents/core/policy.md', 'changed');
  bad(root, ['verify'], /hash mismatch/);
  seal(root);
  put(root, '.agents/unmanaged.md', 'unexpected');
  bad(root, ['verify'], /inventory differs/);
  fs.unlinkSync(path.join(root, '.agents/unmanaged.md'));
  fs.unlinkSync(path.join(root, '.agents/core/policy.md'));
  bad(root, ['verify'], /file missing/);
});

test('verify rejects broken links and manifests with escaping paths', () => {
  const root = fixture();
  put(root, '.agents/core/workflow.md', '[Missing](missing.md)\n'); seal(root);
  bad(root, ['verify'], /Broken kit link/);
  put(root, '.agents/core/workflow.md', '[Outside](../../../README.md)\n'); seal(root);
  bad(root, ['verify'], /escapes managed kit/);
  const manifest = json(root, '.agents/manifest.json'); manifest.files['../outside'] = 'a'.repeat(64); put(root, '.agents/manifest.json', manifest);
  bad(root, ['verify'], /Invalid path segment/);
});

test('npm init uses discovered scripts without executing them, and keeps conservative defaults', () => {
  const root = fixture();
  const result = good(root, ['init', '--stack', 'react-typescript', '--project-id', 'test-project']);
  assert.deepEqual(result.created, ['agent-project.json', 'AGENTS.md']);
  const profile = json(root, 'agent-project.json');
  assert.equal(profile.policy.requiredHumanApprovals, 1); assert.equal(profile.policy.realDataAllowed, false);
  assert.equal(profile.policy.gitActions, 'human-only');
  assert.deepEqual(profile.paths.protected, ['.agents', 'AGENTS.md', 'CLAUDE.md', 'agent-project.json', '.codex', '.claude', 'agent-adapters.lock.json']);
  assert.deepEqual(profile.validation.find(x => x.id === 'test').args, ['run', 'test', '--', '--run']);
  assert.match(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), /test-project/);
});

test('pnpm discovery retains package manager and doctor does not execute malicious package scripts', () => {
  const root = fixture();
  put(root, 'package.json', { packageManager: 'pnpm@10.0.0', scripts: { build: 'node -e "require(\'fs\').writeFileSync(\'executed.txt\',\'no\')"', test: 'vitest' }, dependencies: { react: '*' } });
  put(root, 'pnpm-lock.yaml', 'lockfileVersion: 9\n');
  good(root, ['init', '--stack', 'react-typescript']);
  const profile = json(root, 'agent-project.json');
  assert.equal(profile.validation[0].command, 'pnpm');
  assert.deepEqual(profile.validation.find(x => x.id === 'test').args, ['run', 'test', '--run']);
  const result = cli(root, ['doctor']);
  assert(result.body); assert.equal(fs.existsSync(path.join(root, 'executed.txt')), false);
  assert.match(result.body.note, /No package script/);
});

test('.NET discovery reads solution, tests and SDK without corporate template assumptions', () => {
  const root = initialized('dotnet'); const profile = json(root, 'agent-project.json');
  assert.deepEqual(profile.validation.map(x => x.id), ['restore', 'build', 'test']);
  assert.deepEqual(profile.validation[0].args, ['restore', 'Example.sln']);
  const result = cli(root, ['doctor']);
  assert.equal(result.body.discovery.observations[0].sdk.version, '10.0.100');
  assert.deepEqual(Object.keys(profile.sourceOfTruth), ['requirements', 'decisions']);
});

test('ambiguous package manager and .NET target remain pending instead of invented commands', () => {
  const react = fixture(); put(react, 'pnpm-lock.yaml', 'test');
  const result = good(react, ['init', '--stack', 'react-typescript']);
  assert.equal(json(react, 'agent-project.json').validation.length, 0); assert(result.discovery.pending.length);
  const diagnostic = cli(react, ['doctor']).body;
  assert.equal(diagnostic.ready, false);
  assert(diagnostic.readinessIssues.some(issue => /lockfiles conflict/.test(issue)));
  const dotnet = fixture('dotnet'); put(dotnet, 'Other.sln', 'test');
  good(dotnet, ['init', '--stack', 'dotnet']); assert.equal(json(dotnet, 'agent-project.json').validation.length, 0);
});

test('init refuses all writes on existing AGENTS/profile and supports separate proposals', () => {
  const root = fixture(); put(root, 'AGENTS.md', 'existing agreements');
  bad(root, ['init', '--stack', 'react-typescript'], /Refusing to overwrite/);
  assert.equal(fs.existsSync(path.join(root, 'agent-project.json')), false);
  good(root, ['init', '--stack', 'react-typescript', '--propose']);
  assert.equal(fs.readFileSync(path.join(root, 'AGENTS.md'), 'utf8'), 'existing agreements');
  bad(root, ['init', '--stack', 'react-typescript', '--propose'], /Refusing to overwrite/);
});

test('snapshot binds files, additions, deletions and explicit absence, without overwriting', () => {
  const root = fixture(); const output = 'docs/agent-work/TEST/result.json';
  good(root, ['snapshot', '--path', 'src', '--absent', 'removed.txt', '--output', output]);
  good(root, ['check-snapshot', '--snapshot', output]);
  bad(root, ['snapshot', '--path', 'src', '--output', output], /overwrite/);
  put(root, 'src/added.txt', 'added'); bad(root, ['check-snapshot', '--snapshot', output], /stale/);
  fs.unlinkSync(path.join(root, 'src/added.txt')); put(root, 'src/example.txt', 'changed'); bad(root, ['check-snapshot', '--snapshot', output], /stale/);
  put(root, 'src/example.txt', 'original source\n'); put(root, 'removed.txt', 'restored'); bad(root, ['check-snapshot', '--snapshot', output], /absent path exists/);
  fs.unlinkSync(path.join(root, 'removed.txt')); fs.unlinkSync(path.join(root, 'src/example.txt')); bad(root, ['check-snapshot', '--snapshot', output], /stale/);
});

test('snapshot rejects unexpected absence, escaping paths, self inclusion and tampered inventories', () => {
  const root = fixture();
  bad(root, ['snapshot', '--path', 'missing', '--output', 'result.json'], /Unexpected missing/);
  for (const name of ['../outside', 'src/../example', 'C:/outside', 'src\\example.txt', 'CON', 'src./file']) bad(root, ['snapshot', '--path', name, '--output', 'result.json'], /Invalid/);
  bad(root, ['snapshot', '--path', 'src', '--output', 'src/result.json'], /outside every/);
  bad(root, ['snapshot', '--absent', 'missing', '--output', 'missing/result.json'], /outside every/);
  bad(root, ['snapshot', '--absent', 'Missing', '--output', 'missing/result.json'], /outside every/);
  good(root, ['snapshot', '--path', 'src', '--output', 'result.json']);
  const record = json(root, 'result.json'); record.files[0].sha256 = 'a'.repeat(64); put(root, 'result.json', record);
  bad(root, ['check-snapshot', '--snapshot', 'result.json'], /inventory was altered/);
});

test('snapshot rejects secret locations/content and omits secret values from diagnostics', () => {
  const root = fixture(); put(root, '.env', 'API_KEY=synthetic');
  bad(root, ['snapshot', '--path', '.env', '--output', 'result.json'], /Sensitive\/reserved/);
  const sensitiveValue = ['live', 'sensitive', 'value', '123456'].join('-');
  put(root, 'src/config.json', { password: sensitiveValue });
  const result = bad(root, ['snapshot', '--path', 'src', '--output', 'result.json'], /Potential credential/);
  assert(!result.stderr.includes(sensitiveValue)); assert.equal(fs.existsSync(path.join(root, 'result.json')), false);
});

test('snapshot refuses directory links and links in output ancestors', t => {
  const root = fixture(); const other = fixture();
  try { fs.symlinkSync(path.join(other, 'src'), path.join(root, 'src/link'), process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (e) { if (['EPERM', 'EACCES', 'ENOTSUP'].includes(e.code)) { t.skip(`Symlink unavailable: ${e.code}`); return; } throw e; }
  bad(root, ['snapshot', '--path', 'src', '--output', 'result.json'], /Links\/junctions/);
  fs.unlinkSync(path.join(root, 'src/link'));
  fs.symlinkSync(path.join(other, 'src'), path.join(root, 'evidence-link'), process.platform === 'win32' ? 'junction' : 'dir');
  bad(root, ['snapshot', '--path', 'src', '--output', 'evidence-link/result.json'], /Links\/junctions/);
  fs.unlinkSync(path.join(root, 'evidence-link'));
});

test('start creates an unapproved run, check-run rejects fabricated advancement and profile drift', () => {
  const root = initialized(); good(root, ['start', '--id', 'DEMO-001', '--objective', 'Add a synthetic filter']);
  const output = 'docs/agent-work/DEMO-001/run.json';
  assert.equal(good(root, ['check-run', '--id', 'DEMO-001']).authentication, 'not-verified');
  bad(root, ['start', '--id', 'DEMO-001', '--objective', 'Again'], /overwrite/);
  const run = json(root, output); run.status = 'implementing'; run.riskTier = 'R1'; put(root, output, run);
  bad(root, ['check-run', '--id', 'DEMO-001'], /gate requires/);
  run.status = 'intake'; put(root, output, run);
  const profile = json(root, 'agent-project.json'); profile.policy.requiredHumanApprovals = 2; put(root, 'agent-project.json', profile);
  bad(root, ['check-run', '--id', 'DEMO-001'], /different kit version or profile/);
});

test('start rejects reserved and protected work item paths regardless of letter casing', () => {
  const root = initialized(); const profile = json(root, 'agent-project.json');
  profile.paths.protected.push('docs/protected');
  for (const workItems of ['.agents', '.AGENTS', '.AGENTS/work', '.AgEnTs/work', '.GIT/work', '.CoDeX/work', '.CLAUDE/work', '.AWS/work', 'DOCS/PROTECTED/work']) {
    profile.paths.workItems = workItems; put(root, 'agent-project.json', profile);
    bad(root, ['start', '--id', 'UNSAFE-1', '--objective', 'Synthetic path boundary check'], /outside reserved and protected paths/);
    assert.equal(fs.existsSync(path.join(root, workItems, 'UNSAFE-1', 'run.json')), false);
  }
  profile.paths.workItems = 'docs'; put(root, 'agent-project.json', profile);
  bad(root, ['start', '--id', 'PROTECTED', '--objective', 'Synthetic path boundary check'], /outside reserved and protected paths/);
});

test('snapshot refuses case-colliding inventory when the filesystem supports distinct names', t => {
  const root = fixture(); put(root, 'src/Foo.ts', 'export const upper = true;'); put(root, 'src/foo.ts', 'export const lower = true;');
  const names = fs.readdirSync(path.join(root, 'src'));
  if (!names.includes('Foo.ts') || !names.includes('foo.ts')) { t.skip('This filesystem does not allow distinct names differing only by case.'); return; }
  bad(root, ['snapshot', '--path', 'src', '--output', 'snapshot.json'], /Duplicate snapshot inventory paths/);
  assert.equal(fs.existsSync(path.join(root, 'snapshot.json')), false);
});

test('completion requires independent review, required evidence and distinct final decisions', () => {
  const root = initialized(); const profile = json(root, 'agent-project.json');
  profile.policy.requiredHumanApprovals = 2; profile.validation = [{ id: 'build', command: 'npm', args: ['run', 'build'], cwd: '.', requiredFor: ['change'] }]; put(root, 'agent-project.json', profile);
  good(root, ['start', '--id', 'DEMO-002', '--objective', 'Synthetic workflow evaluation']);
  const dir = 'docs/agent-work/DEMO-002'; const output = `${dir}/run.json`;
  put(root, `${dir}/requirements.md`, 'Synthetic requirements'); put(root, `${dir}/plan.md`, 'Synthetic plan'); put(root, `${dir}/build.txt`, 'Synthetic fixture; no real build was executed.');
  put(root, `${dir}/validation-plan.json`, { schemaVersion: '1.0', requiredValidationIds: ['scenario-filter'] });
  good(root, ['snapshot', '--path', `${dir}/requirements.md`, '--output', `${dir}/requirements.json`]);
  good(root, ['snapshot', '--path', `${dir}/plan.md`, '--path', `${dir}/validation-plan.json`, '--output', `${dir}/plan.json`]);
  good(root, ['snapshot', '--path', 'src', '--path', `${dir}/build.txt`, '--output', `${dir}/result.json`]);
  const run = json(root, output); run.status = 'accepted'; run.riskTier = 'R1';
  run.validationPlan = `${dir}/validation-plan.json`;
  run.snapshots = { requirements: `${dir}/requirements.json`, plan: `${dir}/plan.json`, result: `${dir}/result.json` };
  const req = json(root, run.snapshots.requirements).snapshotId; const plan = json(root, run.snapshots.plan).snapshotId; const result = json(root, run.snapshots.result).snapshotId;
  const decision = (gate, snapshotId, approver) => ({ gate, snapshotId, approver, sourceRef: 'synthetic fixture only', decidedAt: new Date().toISOString(), conditions: [], decision: 'approved' });
  run.decisions = [decision('functional', req, 'human-1'), decision('technical', plan, 'human-1'), decision('final', result, 'human-1')];
  run.validations = [{ id: 'build', result: 'passed', execution: 'observed', evidenceRef: `${dir}/build.txt`, command: 'npm', args: ['run', 'build'], exitCode: 0 }];
  run.review = { mode: 'independent_agent', reviewer: 'synthetic-reviewer', sourceRef: 'synthetic review', snapshotId: result, result: 'PASS' }; put(root, output, run);
  bad(root, ['check-run', '--id', 'DEMO-002'], /not passed: scenario-filter/);
  run.validations.push({ id: 'scenario-filter', result: 'passed', execution: 'observed', evidenceRef: `${dir}/build.txt`, command: null, args: [], exitCode: null }); put(root, output, run);
  bad(root, ['check-run', '--id', 'DEMO-002'], /2 distinct/);
  run.decisions.push(decision('final', result, 'human-2')); put(root, output, run);
  good(root, ['check-run', '--id', 'DEMO-002']);
  const keep = run.validations; run.validations = [keep[1]]; put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /not passed: build/); run.validations = keep;
  put(root, `${dir}/validation-plan.json`, { schemaVersion: '1.0', requiredValidationIds: [] }); put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /Snapshot is stale/);
  put(root, `${dir}/validation-plan.json`, { schemaVersion: '1.0', requiredValidationIds: ['scenario-filter'] });
  const historical = { ...decision('technical', 'a'.repeat(64), 'previous-human'), decidedAt: new Date(Date.now() - 120000).toISOString(), expiresAt: new Date(Date.now() - 60000).toISOString() };
  run.decisions.push(historical); put(root, output, run); good(root, ['check-run', '--id', 'DEMO-002']);
  historical.expiresAt = 'invalid-date'; put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /invalid expiry interval/); historical.expiresAt = new Date(Date.now() - 60000).toISOString();
  const functionalTime = run.decisions[0].decidedAt;
  run.decisions[0].decidedAt = new Date(Date.now() - 120000).toISOString(); run.decisions[0].expiresAt = new Date(Date.now() - 60000).toISOString(); put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /expired/); delete run.decisions[0].expiresAt; run.decisions[0].decidedAt = functionalTime;
  run.review.mode = 'self_review'; put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /Self review/);
  run.review.mode = 'independent_agent'; run.validations[0].execution = 'reported'; put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /cannot pass/);
  run.validations[0].execution = 'observed'; run.findings = [{ id: 'F1', severity: 'P1', blocking: true, status: 'accepted', summary: 'synthetic unresolved defect' }]; put(root, output, run); bad(root, ['check-run', '--id', 'DEMO-002'], /blocking findings/);
});

test('question route can complete with a snapshotted answer without change gates', () => {
  const root = initialized(); good(root, ['start', '--id', 'Q-1', '--objective', 'Explain this code', '--type', 'question']);
  put(root, 'docs/agent-work/Q-1/answer.md', 'Synthetic answer with references.');
  good(root, ['snapshot', '--path', 'docs/agent-work/Q-1/answer.md', '--output', 'docs/agent-work/Q-1/result.json']);
  const name = 'docs/agent-work/Q-1/run.json'; const run = json(root, name);
  run.status = 'completed'; run.riskTier = 'R0'; run.snapshots.result = 'docs/agent-work/Q-1/result.json'; put(root, name, run);
  good(root, ['check-run', '--id', 'Q-1']);
  run.status = 'accepted'; put(root, name, run); bad(root, ['check-run', '--id', 'Q-1'], /reserved for changes/);
  run.status = 'implementing'; put(root, name, run); bad(root, ['check-run', '--id', 'Q-1'], /read-only route/);
});

test('verify requires skill frontmatter matching the directory', () => {
  const root = fixture(); put(root, '.agents/skills/develop/SKILL.md', '---\nname: other\ndescription: Synthetic description.\n---\n'); seal(root);
  bad(root, ['verify'], /name must match/);
});
