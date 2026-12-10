import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {pack} from './distribute.mjs';

function write(root, name, content) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, content);
}

function inventory(root, timestamps = false) {
  const entries = {};
  function scan(directory) {
    for (const name of fs.readdirSync(directory).sort()) {
      const file = path.join(directory, name);
      const key = path.relative(root, file);
      if (fs.statSync(file).isDirectory()) {
        entries[key] = 'directory';
        scan(file);
      } else {
        const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
        entries[key] = timestamps ? [hash, fs.statSync(file).mtimeMs] : hash;
      }
    }
  }
  scan(root);
  return entries;
}

function addTool(root, name) {
  const windows = process.platform === 'win32';
  const file = path.join(root, 'tools', windows ? name + '.cmd' : name);
  const command = windows ? '@echo used>>"%PREPARE_TEST_MARKER%"\r\n@exit /b 1\r\n' :
    '#!/bin/sh\nprintf used >> "$PREPARE_TEST_MARKER"\nexit 1\n';
  fs.writeFileSync(file, command, {mode: 0o755});
}

function fixture(t, stack = 'react-typescript') {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'eak-prepare-'));
  t.after(() => {
    assert.equal(path.dirname(base), path.resolve(os.tmpdir()));
    assert(path.basename(base).startsWith('eak-prepare-'));
    fs.rmSync(base, {recursive: true, force: true});
  });
  const project = path.join(base, 'application with spaces');
  const build = path.join(base, 'distributor', '.agents');
  const home = path.join(base, 'user');
  fs.mkdirSync(project);
  fs.mkdirSync(home);
  fs.mkdirSync(path.join(base, 'tools'));
  write(project, 'README.md', '# Local project\n');
  write(project, 'src/fixture.txt', 'source fixture\n');
  write(project, 'tests/fixture.txt', 'test fixture\n');
  if (stack === 'dotnet') {
    write(project, 'global.json', JSON.stringify({sdk: {version: '10.0.100'}}));
    write(project, 'tests/Smoke.csproj', '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><IsTestProject>true</IsTestProject></PropertyGroup></Project>');
  } else {
    write(project, 'package.json', JSON.stringify({dependencies: {react: '*'}, scripts: {test: 'node should-not-run.mjs'}}));
    write(project, 'should-not-run.mjs', "import fs from 'node:fs';fs.writeFileSync(process.env.PREPARE_TEST_MARKER,'ran');\n");
  }
  pack({stack, output: build});
  fs.cpSync(build, path.join(project, '.agents'), {recursive: true});

  // Only the copied package is accessible at its deployed paths.
  fs.renameSync(path.join(base, 'distributor'), path.join(base, 'renamed distributor'));
  addTool(base, stack === 'dotnet' ? 'dotnet' : 'npm');
  const marker = path.join(base, 'unexpected-project-command');
  const help = {base, project};
  help.read = name => fs.readFileSync(path.join(project, name), 'utf8');
  help.has = name => fs.existsSync(path.join(project, name));
  help.run = (...args) => {
    const env = {};
    for (const key of ['SystemRoot', 'WINDIR', 'ComSpec', 'PATHEXT', 'TEMP', 'TMP', 'TMPDIR', 'LANG'])
      if (process.env[key]) env[key] = process.env[key];
    Object.assign(env, {
      PATH: path.join(base, 'tools'), HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex'),
      CLAUDE_CONFIG_DIR: path.join(home, '.claude'), PREPARE_TEST_MARKER: marker
    });
    const result = spawnSync(process.execPath, [path.join(project, '.agents', 'prepare.mjs'), ...args], {
      cwd: home, env, encoding: 'utf8', timeout: 15000, windowsHide: true
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    assert.equal(fs.existsSync(marker), false, 'Discovery must never execute project tools or scripts');
    assert.deepEqual(fs.readdirSync(home), [], 'No user-wide settings or trust entries');
    return result;
  };
  return help;
}

function report(result, expectedExit = 0) {
  assert.equal(result.status, expectedExit, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

for (const stack of ['react-typescript', 'dotnet']) {
  test('copied ' + stack + ' package previews, configures and safely repeats', t => {
    const app = fixture(t, stack);
    const before = inventory(app.project, true);
    for (const args of [[], ['--check']]) {
      const preview = report(app.run(...args));
      assert.equal(preview.status, 'preview');
      assert(JSON.stringify(preview).includes('agent-project.json'));
      assert(JSON.stringify(preview).includes(stack));
      assert(JSON.stringify(preview).includes('requiredHumanApprovals'));
      assert(JSON.stringify(preview).includes(stack === 'dotnet' ? 'restore' : 'npm'));
      assert.deepEqual(inventory(app.project, true), before, 'Preview changed project files');
    }
    const installed = report(app.run('--apply'));
    assert.equal(installed.ready, true);
    assert.equal(JSON.parse(app.read('agent-project.json')).stack, stack);
    for (const name of ['AGENTS.md', '.codex/agents/kit-analyst.toml', '.claude/agents/kit-analyst.md',
      'agent-adapters.lock.json']) assert(app.has(name), 'Missing ' + name);
    const prepared = inventory(app.project, true);
    report(app.run('--apply'));
    assert.deepEqual(inventory(app.project, true), prepared, 'Repeat changed a prepared project');
    assert.equal(app.read('src/fixture.txt'), 'source fixture\n');
  });
}

test('preserves existing project decisions and limits generation to the selected adapter', t => {
  const app = fixture(t);
  report(app.run('--apply', '--adapter', 'claude'));
  assert.equal(app.has('.codex'), false);
  const profile = JSON.parse(app.read('agent-project.json'));
  profile.policy.requiredHumanApprovals = 2;
  profile.contextFiles = ['docs/decisions.md'];
  const previous = JSON.stringify(profile, null, 4) + '\r\n';
  const instructions = app.read('AGENTS.md') + '\nConsulte docs/decisions.md.\n';
  write(app.project, 'agent-project.json', previous);
  write(app.project, 'docs/decisions.md', 'Local approval policy\n');
  write(app.project, 'AGENTS.md', instructions);
  const claudeConfig = app.read('.claude/agents/kit-reviewer.md');
  report(app.run('--apply', '--adapter', 'codex'));
  assert.equal(app.read('agent-project.json'), previous);
  assert.equal(app.read('AGENTS.md'), instructions);
  assert.equal(app.read('docs/decisions.md'), 'Local approval policy\n');
  assert.equal(app.read('.claude/agents/kit-reviewer.md'), claudeConfig);
  assert(app.has('.codex/agents/kit-reviewer.toml'));
});

test('preserves pre-existing instructions when profile is missing', t => {
  const app = fixture(t);
  write(app.project, 'AGENTS.md', 'Existing local guidance\n');
  const before = inventory(app.project);
  for (const mode of ['--check', '--apply']) {
    const run = app.run(mode);
    assert.notEqual(run.status, 0);
    assert.match(run.stderr + run.stdout, /AGENTS\.md|agent-project\.json/i);
    assert.deepEqual(inventory(app.project), before);
  }
});

test('resumes an initialized project after stopping before adapter generation', t => {
  const app = fixture(t);
  const profileTool = path.join(app.project, '.agents', 'tooling', 'kit.mjs');
  const init = spawnSync(process.execPath, [profileTool, 'init', '--stack', 'react-typescript'], {
    encoding: 'utf8', cwd: app.project, timeout: 15000, windowsHide: true
  });
  assert.ifError(init.error);
  assert.equal(init.status, 0, init.stderr);
  const inputs = new Map(['AGENTS.md', 'agent-project.json'].map(name => [name, app.read(name)]));
  const preview = report(app.run('--check'));
  assert.equal(preview.status, 'preview');
  assert.equal(app.has('agent-adapters.lock.json'), false);
  assert.equal(report(app.run('--apply')).ready, true);
  for (const [name, contents] of inputs) assert.equal(app.read(name), contents);
  assert(app.has('.claude/agents/kit-analyst.md'));
});

test('adapter conflict is reported before writing the project profile and can be reconciled', t => {
  const app = fixture(t);
  write(app.project, '.codex/config.toml', '# Local configuration\n');
  const before = inventory(app.project);
  const conflict = app.run('--apply');
  assert.notEqual(conflict.status, 0);
  assert.match(conflict.stderr + conflict.stdout, /config\.toml/i);
  assert.deepEqual(inventory(app.project), before);
  // The developer explicitly chooses a different adapter and retains the original file.
  report(app.run('--apply', '--adapter', 'claude'));
  assert(app.has('.claude/agents/kit-reviewer.md'));
  assert.equal(app.read('.codex/config.toml'), '# Local configuration\n');
  assert.equal(app.has('.codex/agents'), false);
});

test('a missing validation tool yields an actionable pending state and the next run recovers', t => {
  const app = fixture(t);
  fs.unlinkSync(path.join(app.base, 'tools', process.platform === 'win32' ? 'npm.cmd' : 'npm'));
  const blocked = report(app.run('--apply'), 2);
  assert.equal(blocked.ready, false);
  assert.match(blocked.readinessIssues.join(' '), /npm/i);
  addTool(app.base, 'npm');
  assert.equal(report(app.run('--apply')).ready, true);
  assert(app.has('.codex/agents/kit-reviewer.toml'));
});

test('a changed package is rejected without applying project configuration', t => {
  const app = fixture(t);
  write(app.project, '.agents/core/policy.md', 'Modified fixture\n');
  const before = inventory(app.project);
  const invalid = app.run('--apply');
  assert.notEqual(invalid.status, 0);
  assert.deepEqual(inventory(app.project), before);
});

test('an unrelated AGENTS.md is preserved and reported for reconciliation before claiming readiness', t => {
  const app = fixture(t);
  report(app.run('--apply'));
  const instructions = app.read('AGENTS.md');
  const custom = '# Team instructions\nConsult docs/team.md first.\n';
  write(app.project, 'AGENTS.md', custom);
  write(app.project, 'docs/team.md', 'Project-specific instructions\n');
  const pending = report(app.run('--apply'), 2);
  assert.equal(pending.ready, false);
  assert.match(pending.readinessIssues.join(' '), /AGENTS\.md/i);
  assert.equal(app.read('AGENTS.md'), custom);
  write(app.project, 'AGENTS.md', custom + instructions);
  assert.equal(report(app.run('--apply')).ready, true);
});

test('a concurrent installer lock stops apply and remains owned by its creator', t => {
  const app = fixture(t);
  write(app.project, '.agent-kit-install.lock/owner.txt', 'Concurrent installer fixture\n');
  const before = inventory(app.project);
  const blocked = app.run('--apply');
  assert.notEqual(blocked.status, 0);
  assert.deepEqual(inventory(app.project), before);
});
