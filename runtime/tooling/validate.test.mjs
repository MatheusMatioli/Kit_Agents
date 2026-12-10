import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { executeCheck, resolveValidationCommand } from './validation-runner.mjs';

const kit = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(kit, 'manifest.json'), 'utf8'));
function put(root, name, value) {
  const file = path.join(root, name); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof value === 'object' ? JSON.stringify(value, null, 2) + '\n' : value);
}
function read(root, name) { return JSON.parse(fs.readFileSync(path.join(root, name), 'utf8')); }
function cli(root, args, options = {}) {
  const result = spawnSync(process.execPath, [path.join(root, '.agents/tooling/kit.mjs'), ...args], { cwd: os.tmpdir(), encoding: 'utf8', timeout: 15000, ...options });
  return { ...result, body: result.stdout?.trim().startsWith('{') ? JSON.parse(result.stdout) : null };
}
function fixture(t, scripts) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-validate-'));
  t.after(() => {
    const relative = path.relative(path.resolve(os.tmpdir()), path.resolve(root));
    assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative) && path.basename(root).startsWith('agent-kit-validate-'));
    fs.rmSync(root, { recursive: true, force: true });
  });
  fs.cpSync(kit, path.join(root, '.agents'), { recursive: true, errorOnExist: true, force: false });
  put(root, 'README.md', '# Synthetic runner fixture\n');
  const initialized = cli(root, ['init', '--stack', manifest.stack, '--project-id', 'runner-fixture']);
  assert.equal(initialized.status, 0, initialized.stderr);
  const profile = read(root, 'agent-project.json');
  profile.validation = scripts.map((code, index) => {
    put(root, `checks/check-${index}.cjs`, code);
    return { id: `check-${index}`, command: 'node', args: [`check-${index}.cjs`], cwd: 'checks', requiredFor: ['change'] };
  });
  put(root, 'agent-project.json', profile);
  return root;
}
const output = 'docs/agent-work/TEST/validation';
const run = (root, extra = []) => cli(root, ['validate', '--type', 'change', '--output', output, ...extra]);

test('runs every required profile command in order with explicit cwd and real exits', t => {
  const root = fixture(t, ["require('fs').writeFileSync('first.txt','synthetic'); console.log('first');", "if(!require('fs').existsSync('first.txt'))process.exit(4); console.log(process.cwd());"]);
  const result = run(root);
  assert.equal(result.status, 0, result.stderr); assert.equal(result.body.ok, true);
  assert.deepEqual(result.body.validations.map(x => [x.result, x.execution, x.exitCode, x.cwd]), [['passed', 'executed', 0, 'checks'], ['passed', 'executed', 0, 'checks']]);
  assert.equal(read(root, `${output}/result.json`).mode, 'executed');
  assert.match(fs.readFileSync(path.join(root, output, '02.log'), 'utf8'), /checks/);
  assert.equal(fs.existsSync(path.join(root, 'checks/first.txt')), true);
});

test('preview creates no output or validation evidence and runs no commands', t => {
  const root = fixture(t, ["require('fs').writeFileSync('must-not-run.txt','synthetic');"]);
  const result = run(root, ['--preview']);
  assert.equal(result.status, 0, result.stderr); assert.equal(result.body.mode, 'preview');
  assert.equal(result.body.execution, 'not-run'); assert.equal(result.body.validations, undefined);
  assert.equal(fs.existsSync(path.join(root, output)), false);
  assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
  assert(!JSON.stringify(result.body.checks).includes('passed'));
});

test('failure preserves actual exit and skips subsequent checks', t => {
  const root = fixture(t, ["console.error('synthetic failure');process.exit(7);", "require('fs').writeFileSync('must-not-run.txt','synthetic');"]);
  const result = run(root);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.validations[0].exitCode, 7); assert.equal(result.body.validations[0].result, 'failed');
  assert.equal(result.body.validations[1].result, 'not-run');
  assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
});

test('timeout kills a synthetic child and cannot become passed', t => {
  const root = fixture(t, ["setInterval(()=>{},1000);"]);
  const result = run(root, ['--timeout-ms', '200']);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.validations[0].reason, 'timeout');
  assert.equal(result.body.validations[0].result, 'failed');
  assert.equal(result.body.ok, false);
});

test('output limit fails and logs stay bounded', t => {
  const root = fixture(t, ["process.stdout.write('x'.repeat(5000));"]);
  const result = run(root, ['--max-output-bytes', '256']);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.validations[0].reason, 'output-limit');
  assert(fs.statSync(path.join(root, output, '01.log')).size <= 256);
});

test('invalid UTF8 output stays byte-bounded on disk without replacement expansion', t => {
  const root = fixture(t, ["process.stdout.write(Buffer.alloc(5000,255));"]);
  const result = run(root, ['--max-output-bytes', '256']);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.validations[0].reason, 'output-limit');
  assert.equal(fs.statSync(path.join(root, output, '01.log')).size, 256);
});

test('profile mutation during execution makes the complete report fail', t => {
  const root = fixture(t, ["const fs=require('fs');const p=JSON.parse(fs.readFileSync('../agent-project.json'));p.projectId='changed-fixture';fs.writeFileSync('../agent-project.json',JSON.stringify(p));"]);
  const originalHash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'agent-project.json'))).digest('hex');
  const result = run(root);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.profileChanged, true); assert.equal(result.body.ok, false);
  assert.equal(result.body.validations[0].exitCode, 0);
  assert.equal(result.body.profileHash, originalHash);
  assert.notEqual(result.body.profileHash, crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'agent-project.json'))).digest('hex'));
});

test('cancels a running real child and leaves a later command not-run', async t => {
  const root = fixture(t, ["require('fs').writeFileSync('started.txt',String(process.pid));setInterval(()=>{},1000);", "require('fs').writeFileSync('must-not-run.txt','synthetic');"]);
  const profile = read(root, 'agent-project.json'); const controller = new AbortController();
  const options = { cwd: path.join(root, 'checks'), timeoutMs: 10000, maxOutputBytes: 1024, signal: controller.signal };
  const running = executeCheck(profile.validation[0], options);
  const marker = path.join(root, 'checks/started.txt'); const deadline = Date.now() + 5000;
  while (!fs.existsSync(marker) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 20));
  controller.abort();
  const result = await running;
  assert.equal(fs.existsSync(marker), true, 'The child must be running before cancellation');
  assert.equal(result.reason, 'cancelled'); assert.equal(result.result, 'failed'); assert.equal(result.execution, 'executed');
  const pid = Number(fs.readFileSync(marker, 'utf8'));
  assert.throws(() => process.kill(pid, 0), 'The cancelled child must no longer be running');
  const later = await executeCheck(profile.validation[1], options);
  assert.equal(later.result, 'not-run'); assert.equal(later.execution, 'not-run');
  assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
});

test('rejects redirected cwd and output ancestors before execution', t => {
  const root = fixture(t, ["require('fs').writeFileSync('must-not-run.txt','synthetic');"]);
  const external = fixture(t, ["console.log('separate synthetic root');"]);
  const link = path.join(root, 'redirected');
  try { fs.symlinkSync(path.join(external, 'checks'), link, process.platform === 'win32' ? 'junction' : 'dir'); }
  catch (error) { if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) return t.skip(`Host does not allow link creation: ${error.code}`); throw error; }
  const profile = read(root, 'agent-project.json'); profile.validation[0].cwd = 'redirected'; put(root, 'agent-project.json', profile);
  const redirectedCwd = run(root); assert.equal(redirectedCwd.status, 1); assert.match(redirectedCwd.stderr, /Links\/junctions/);
  profile.validation[0].cwd = 'checks'; put(root, 'agent-project.json', profile);
  const redirectedOutput = cli(root, ['validate', '--output', 'redirected/output']);
  assert.equal(redirectedOutput.status, 1); assert.match(redirectedOutput.stderr, /Links\/junctions/);
  assert.equal(fs.existsSync(path.join(external, 'checks/output')), false);
  assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
});

test('potential secret output is omitted before persistence', t => {
  const fake = 'TEST_ONLY_FAKE_CREDENTIAL_123456';
  const root = fixture(t, [`console.log('password="${fake}"');`]);
  const result = run(root);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.body.validations[0].reason, 'sensitive-output-omitted');
  const log = fs.readFileSync(path.join(root, output, '01.log'), 'utf8');
  assert(!log.includes(fake)); assert(!result.stdout.includes(fake));
});

test('rejects escape, protected destinations and preexisting output before executing', t => {
  const root = fixture(t, ["require('fs').writeFileSync('must-not-run.txt','synthetic');"]);
  for (const destination of ['../escape', '.agents/logs', '.CoDeX/logs', '.env/logs']) {
    const result = cli(root, ['validate', '--output', destination]);
    assert.equal(result.status, 1, result.stderr); assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
  }
  put(root, `${output}/keep.txt`, 'preserved');
  const result = run(root); assert.equal(result.status, 1);
  assert.match(result.stderr, /overwrite/); assert.equal(fs.readFileSync(path.join(root, output, 'keep.txt'), 'utf8'), 'preserved');
  assert.equal(fs.existsSync(path.join(root, 'checks/must-not-run.txt')), false);
});

test('missing binary is not-run and arguments are passed literally without a shell', t => {
  const root = fixture(t, ["console.log(JSON.stringify(process.argv.slice(2)));"]);
  const profile = read(root, 'agent-project.json');
  profile.validation[0].args.push('space value', 'x&y', '$(synthetic)', 'x;y'); put(root, 'agent-project.json', profile);
  const result = run(root); assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, output, '01.log'), 'utf8')), ['space value', 'x&y', '$(synthetic)', 'x;y']);
  profile.validation[0].command = 'synthetic-binary-that-does-not-exist'; put(root, 'agent-project.json', profile);
  const unavailable = cli(root, ['validate', '--output', 'docs/agent-work/TEST/missing']);
  assert.equal(unavailable.status, 1, unavailable.stderr); assert.equal(unavailable.body.validations[0].execution, 'not-run');
});

test('Windows npm shim resolves a direct JavaScript CLI; unknown wrappers fail closed', t => {
  const root = fixture(t, ["console.log('synthetic');"]);
  put(root, 'bin/npm.cmd', '@echo synthetic'); put(root, 'bin/node_modules/npm/bin/npm-cli.js', '// synthetic CLI');
  put(root, 'bin/unknown.cmd', '@echo synthetic');
  const options = { platform: 'win32', env: { PATH: path.join(root, 'bin') }, node: process.execPath };
  const resolved = resolveValidationCommand('npm', ['run', 'test'], options);
  assert.equal(resolved.executable, process.execPath);
  assert.equal(resolved.args[0], path.join(root, 'bin/node_modules/npm/bin/npm-cli.js'));
  assert.deepEqual(resolved.args.slice(1), ['run', 'test']);
  assert.throws(() => resolveValidationCommand('unknown', [], options), /wrapper/);
});

test('real Windows npm executes only a synthetic package script when available', t => {
  if (process.platform !== 'win32') return t.skip('Windows-specific path');
  try { resolveValidationCommand('npm', []); } catch { return t.skip('npm direct CLI unavailable on this host'); }
  const root = fixture(t, ["console.log('synthetic npm success');"]);
  put(root, 'checks/package.json', { private: true, scripts: { test: 'node check-0.cjs' } });
  const profile = read(root, 'agent-project.json'); profile.validation[0].command = 'npm'; profile.validation[0].args = ['run', 'test']; put(root, 'agent-project.json', profile);
  const result = run(root); assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(fs.readFileSync(path.join(root, output, '01.log'), 'utf8'), /synthetic npm success/);
});
