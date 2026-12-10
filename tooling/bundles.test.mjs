import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {buildBundles} from './bundles.mjs';

function scratch(t) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-bundle-test-'));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(folder)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(folder).startsWith('agent-bundle-test-'));
    fs.rmSync(folder, {recursive: true, force: true});
  });
  return folder;
}

// Use the platform's archive reader independently of the release writer.
function extract(archive, into) {
  if (process.platform === 'win32') {
    execFileSync('tar.exe', ['-xf', archive, '-C', into], {windowsHide: true});
  } else {
    execFileSync('unzip', ['-q', archive, '-d', into]);
  }
}

test('base archives in checkout match the reproducible composition', () => {
  assert.equal(buildBundles({check: true}).length, 2);
});

test('native extractor preserves the complete self-contained kit and manifest', t => {
  const folder = scratch(t);
  for (const file of buildBundles({output: path.join(folder, 'archives')})) {
    const target = path.join(folder, path.basename(file, '.zip'));
    fs.mkdirSync(target);
    extract(file, target);
    assert.deepEqual(fs.readdirSync(target), ['.agents']);
    const kit = path.join(target, '.agents');
    assert.ok(fs.statSync(path.join(kit, 'prepare.mjs')).isFile());
    const manifest = JSON.parse(fs.readFileSync(path.join(kit, 'manifest.json'), 'utf8'));
    assert.deepEqual(manifest.extensions, []);
    assert.equal(path.basename(file), 'engineering-agent-kit-' + manifest.stack + '.zip');
    const result = JSON.parse(execFileSync(process.execPath, [path.join(kit, 'tooling/kit.mjs'), 'verify'], {encoding: 'utf8'}));
    assert.equal(result.ok, true);
    assert.equal(result.stack, manifest.stack);
  }
});

test('a different existing archive blocks publication of either member of a pair', t => {
  const output = scratch(t);
  const existing = path.join(output, 'engineering-agent-kit-react-typescript.zip');
  fs.writeFileSync(existing, 'previous bytes');
  assert.throws(() => buildBundles({output}), /differs from source/);
  assert.equal(fs.readFileSync(existing, 'utf8'), 'previous bytes');
  assert.deepEqual(fs.readdirSync(output), [path.basename(existing)]);
});

test('legacy packages require explicit output and have separate names', t => {
  const output = scratch(t);
  const extensions = ['legacy-analysis'];
  assert.throws(() => buildBundles({extensions}), /separate --output/);
  const files = buildBundles({output, extensions});
  assert.ok(files.every(file => file.endsWith('-legacy-analysis.zip')));
  assert.deepEqual(buildBundles({output, extensions, check: true}), files);
  assert.deepEqual(buildBundles({output, extensions}), files);
});
