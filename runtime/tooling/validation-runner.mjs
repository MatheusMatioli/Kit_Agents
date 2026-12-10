import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const regular = file => { try { return fs.statSync(file).isFile(); } catch { return false; } };

// Resolve a binary without evaluating shell text. Windows command shims cannot
// be executed with shell:false; npm has a known JavaScript entry point instead.
export function resolveValidationCommand(command, args, { platform = process.platform, env = process.env, node = process.execPath } = {}) {
  if (command === 'node') return { executable: node, args };
  const directories = (env.PATH ?? env.Path ?? '').split(path.delimiter).filter(dir => dir && path.isAbsolute(dir));
  const suffixes = platform === 'win32' ? ['.exe', '.com', '', '.cmd', '.bat'] : [''];
  let binary;
  for (const dir of directories) {
    binary = suffixes.map(suffix => path.join(dir, command + suffix)).find(regular);
    if (binary) break;
  }
  if (platform === 'win32' && command === 'npm') {
    const bases = [...new Set([...(binary ? [path.dirname(binary)] : []), path.dirname(node)])];
    const cli = bases.flatMap(base => [path.join(base, 'node_modules/npm/bin/npm-cli.js'), path.join(base, '../node_modules/npm/bin/npm-cli.js'), path.join(base, '../lib/node_modules/npm/bin/npm-cli.js')]).find(regular);
    if (cli) return { executable: node, args: [cli, ...args] };
  }
  if (!binary) throw Object.assign(Error('Validation binary unavailable'), { code: 'BINARY_UNAVAILABLE' });
  if (platform === 'win32' && !/\.(?:exe|com)$/i.test(binary)) throw Object.assign(Error('Windows wrapper is unsupported without a known direct entry point'), { code: 'UNSUPPORTED_WRAPPER' });
  return { executable: binary, args };
}

export async function executeCheck(check, { cwd, timeoutMs, maxOutputBytes, signal }) {
  const startedAt = new Date().toISOString();
  let resolved;
  try { resolved = resolveValidationCommand(check.command, check.args); }
  catch (error) { return { execution: 'not-run', result: 'not-run', exitCode: null, signal: null, reason: error.code, startedAt, finishedAt: new Date().toISOString(), output: Buffer.alloc(0) }; }
  if (signal.aborted) return { execution: 'not-run', result: 'not-run', exitCode: null, signal: null, reason: 'cancelled', startedAt, finishedAt: new Date().toISOString(), output: Buffer.alloc(0) };
  return new Promise(resolve => {
    const chunks = [];
    let count = 0, reason = null, started = false, finished = false, forcedClose;
    const child = spawn(resolved.executable, resolved.args, { cwd, shell: false, windowsHide: true, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] });
    function finish(exitCode, exitSignal) {
      if (finished) return;
      finished = true;
      clearTimeout(timer); clearTimeout(forcedClose); signal.removeEventListener('abort', cancel);
      child.stdout.destroy(); child.stderr.destroy(); child.unref();
      resolve({ execution: started ? 'executed' : 'not-run', result: started ? (exitCode === 0 && !reason ? 'passed' : 'failed') : 'not-run', exitCode, signal: exitSignal, reason, startedAt, finishedAt: new Date().toISOString(), output: Buffer.concat(chunks) });
    }
    function stop(why) {
      if (reason || finished) return;
      reason = why;
      if (child.pid) {
        if (process.platform === 'win32') {
          // Kill only this child tree; never compose a shell command. Bounded
          // cleanup is best effort and cannot undo command side effects.
          const taskkill = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32/taskkill.exe');
          try { spawnSync(taskkill, ['/PID', String(child.pid), '/T', '/F'], { shell: false, windowsHide: true, stdio: 'ignore', timeout: 2000 }); } catch { /* fallback below */ }
        } else {
          try { process.kill(-child.pid, 'SIGKILL'); } catch { /* fallback below */ }
        }
        try { child.kill('SIGKILL'); } catch { /* close/error still recorded */ }
      }
      forcedClose = setTimeout(() => finish(null, null), 2500);
    }
    function collect(data) {
      const available = Math.max(0, maxOutputBytes - count);
      if (available) chunks.push(data.subarray(0, available));
      count += data.length;
      if (count > maxOutputBytes) stop('output-limit');
    }
    const cancel = () => stop('cancelled');
    const timer = setTimeout(() => stop('timeout'), timeoutMs);
    signal.addEventListener('abort', cancel, { once: true });
    child.once('spawn', () => { started = true; if (signal.aborted) cancel(); });
    child.stdout.on('data', collect); child.stderr.on('data', collect);
    child.once('error', error => { reason = error.code ?? 'SPAWN_ERROR'; finish(null, null); });
    child.once('close', finish);
  });
}
