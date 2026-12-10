import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

// Exercise the actual released package, including its manifest, in a fresh project.
// These fixtures test configuration discovery; no application command is executed.
const kit = fileURLToPath(new URL('../', import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(kit, 'manifest.json'), 'utf8'));
function put(root, name, value) {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, typeof value === 'object' ? JSON.stringify(value, null, 2) + '\n' : value);
}
function invoke(root, script, args, expected = 0) {
  const result = spawnSync(process.execPath, [path.join(root, '.agents', script), ...args], {cwd:os.tmpdir(), encoding:'utf8'});
  assert.equal(result.status, expected, result.stderr || result.stdout);
  return expected === 0 ? JSON.parse(result.stdout) : result;
}
for (const variant of manifest.stack === 'react-typescript' ? ['npm', 'pnpm'] : ['single-project', 'solution-with-tests']) {
  test(`copies the complete ${manifest.stack} kit into ${variant}`, t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-kit-portability-'));
    t.after(() => {
      const relative = path.relative(path.resolve(os.tmpdir()), path.resolve(root));
      assert(relative && !relative.startsWith('..') && !path.isAbsolute(relative) && path.basename(root).startsWith('agent-kit-portability-'));
      fs.rmSync(root, {recursive:true, force:true});
    });
    fs.cpSync(kit, path.join(root, '.agents'), {recursive:true, errorOnExist:true, force:false});
    put(root, 'README.md', '# Synthetic portability fixture\n');
    if (manifest.stack === 'react-typescript') {
      put(root, 'src/App.tsx', 'export const App = () => null;\n');
      put(root, 'package.json', {name:'portable-example', packageManager:`${variant}@10.0.0`, dependencies:{react:'*'}, scripts:{lint:'eslint .', typecheck:'tsc --noEmit', test:'vitest', build:'vite build'}});
      put(root, variant === 'npm' ? 'package-lock.json' : 'pnpm-lock.yaml', variant === 'npm' ? '{}' : 'lockfileVersion: 9\n');
    } else {
      put(root, 'global.json', {sdk:{version:'10.0.100', rollForward:'latestPatch'}});
      put(root, 'src/Example.Api/Example.Api.csproj', '<Project Sdk="Microsoft.NET.Sdk.Web"><PropertyGroup><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>');
      if (variant === 'solution-with-tests') {
        put(root, 'Example.sln', 'Synthetic marker for discovery only\n');
        put(root, 'tests/Example.Tests/Example.Tests.csproj', '<Project><PropertyGroup><IsTestProject>true</IsTestProject></PropertyGroup></Project>');
      }
    }
    assert.equal(invoke(root, 'tooling/kit.mjs', ['verify']).stack, manifest.stack);
    invoke(root, 'tooling/kit.mjs', ['init', '--stack', manifest.stack, '--project-id', 'portable-example']);
    const profileBytes = fs.readFileSync(path.join(root, 'agent-project.json'));
    const profile = JSON.parse(profileBytes);
    assert.equal(profile.projectId, 'portable-example');
    assert.deepEqual(profile.sourceOfTruth, {requirements:[], decisions:[]});
    assert.deepEqual(profile.contextFiles, ['README.md']);
    assert.equal(profile.policy.requiredHumanApprovals, 1);
    if (manifest.stack === 'react-typescript') assert(profile.validation.every(x => x.command === variant));
    else assert.equal(profile.validation[0].args[1], variant === 'single-project' ? 'src/Example.Api/Example.Api.csproj' : 'Example.sln');
    invoke(root, 'tooling/kit.mjs', ['init', '--stack', manifest.stack], 1);
    assert.deepEqual(fs.readFileSync(path.join(root, 'agent-project.json')), profileBytes);
    const preview = invoke(root, 'adapters/generate.mjs', ['all', '--check']);
    assert(preview.files.every(x => x.action === 'create'));
    invoke(root, 'adapters/generate.mjs', ['all']);
    assert(invoke(root, 'adapters/generate.mjs', ['all', '--check']).files.every(x => x.action === 'unchanged'));
    invoke(root, 'tooling/kit.mjs', ['start', '--id', 'EXAMPLE-001', '--objective', 'Inspect synthetic source', '--type', 'question']);
    assert.equal(invoke(root, 'tooling/kit.mjs', ['check-run', '--id', 'EXAMPLE-001']).status, 'intake');
    invoke(root, 'tooling/kit.mjs', ['verify']);
  });
}
