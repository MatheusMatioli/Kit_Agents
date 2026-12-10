#!/usr/bin/env node
// Node >=20. Local consistency and explicit profile-command execution; no authority engine.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { executeCheck } from './validation-runner.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STACKS = ['react-typescript', 'dotnet'];
const TYPES = ['change', 'question', 'investigation', 'review'];
const STATES = ['intake', 'refined', 'planned', 'implementing', 'reviewing', 'ready_for_acceptance', 'accepted', 'blocked', 'completed'];
const LIMIT = 16 * 1024 * 1024;
const AUTH_NOTE = 'Local consistency only: identities, approval authority, independence, scope completeness and evidence origin are not authenticated. This result does not authorize implementation, Git actions or release.';
const hash = value => crypto.createHash('sha256').update(value).digest('hex');
const fail = message => { throw new Error(message); };
const assert = (condition, message) => { if (!condition) fail(message); };
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const string = value => typeof value === 'string' && value.trim().length > 0;
const validHash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const exists = file => { try { fs.lstatSync(file); return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; } };
const posix = file => file.split(path.sep).join('/');
const byPath = (a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0;

function noLinks(file) {
  let cursor = path.resolve(file);
  while (true) {
    if (exists(cursor)) assert(!fs.lstatSync(cursor).isSymbolicLink(), `Links/junctions are forbidden: ${cursor}`);
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
}

function relative(value, allowDot = false) {
  if (allowDot && value === '.') return value;
  assert(string(value) && !path.isAbsolute(value) && !/[\\:\x00-\x1f*?"<>|]/.test(value), `Invalid relative path: ${String(value)}`);
  for (const part of value.split('/')) {
    assert(part && part !== '.' && part !== '..' && !/[. ]$/.test(part) && !/^(?:CON|PRN|AUX|NUL|CLOCK\$|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)/i.test(part), `Invalid path segment in: ${value}`);
  }
  return value;
}

function under(root, name, allowDot = false) {
  relative(name, allowDot);
  const target = path.resolve(root, name);
  const relation = path.relative(root, target);
  assert((allowDot && relation === '') || (relation && relation !== '..' && !relation.startsWith(`..${path.sep}`) && !path.isAbsolute(relation)), `Path escapes root: ${name}`);
  noLinks(target);
  return target;
}

function rootAt(value) {
  const root = path.resolve(value ?? path.join(HERE, '../..'));
  noLinks(root);
  assert(fs.statSync(root).isDirectory() && root !== path.parse(root).root, 'Root must be an existing repository directory, not a volume root.');
  return root;
}

function bytes(file) {
  noLinks(file);
  const stat = fs.statSync(file);
  assert(stat.isFile(), `Expected a regular file: ${file}`);
  assert(stat.size <= LIMIT, `File exceeds the 16 MiB inspection limit: ${file}`);
  return fs.readFileSync(file);
}

function readJson(file) {
  try { return JSON.parse(bytes(file).toString('utf8').replace(/^\uFEFF/, '')); }
  catch (e) { if (e instanceof SyntaxError) fail(`Invalid JSON: ${file}`); throw e; }
}

function unique(values, label) {
  assert(new Set(values.map(x => String(x).toLowerCase())).size === values.length, `Duplicate ${label}.`);
}

function listFiles(root, dir = root, output = []) {
  noLinks(dir);
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    noLinks(full);
    if (entry.isDirectory()) listFiles(root, full, output);
    else { assert(entry.isFile(), `Non-regular file is forbidden: ${full}`); output.push(posix(path.relative(root, full))); }
  }
  return output.sort();
}

function writeNew(root, name, value) {
  const full = under(root, name);
  assert(!exists(full), `Refusing to overwrite: ${name}`);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  noLinks(full);
  fs.writeFileSync(full, typeof value === 'string' || Buffer.isBuffer(value) ? value : `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx', encoding: 'utf8' });
  return full;
}

function assertWorkPath(name, protectedPaths) {
  const candidate = name.toLowerCase();
  const reserved = ['.git', '.agents', '.codex', '.claude', '.aws'];
  for (const boundary of [...reserved, ...protectedPaths].map(value => value.toLowerCase())) {
    assert(candidate !== boundary && !candidate.startsWith(`${boundary}/`), 'Work items must be outside reserved and protected paths, including the managed kit.');
  }
}

function validatePolicy(policy) {
  assert(object(policy), 'Profile policy is required.');
  for (const key of ['functionalGate', 'technicalGate', 'finalGate', 'independentReview', 'realDataAllowed']) assert(typeof policy[key] === 'boolean', `Invalid policy.${key}.`);
  assert(Number.isInteger(policy.requiredHumanApprovals) && policy.requiredHumanApprovals >= 1, 'At least one human approval is required.');
  assert(Number.isInteger(policy.maxCorrectionRounds) && policy.maxCorrectionRounds >= 1, 'Invalid maxCorrectionRounds.');
  assert(policy.gitActions === 'human-only' && policy.externalWrites === 'explicit-authorization', 'Unsupported authority policy; this kit cannot authorize Git or external writes.');
  return policy;
}

function profileAt(root) {
  const profile = readJson(under(root, 'agent-project.json'));
  assert(object(profile) && profile.schemaVersion === '1.0' && STACKS.includes(profile.stack), 'Invalid profile schemaVersion or stack.');
  assert(string(profile.projectId) && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(profile.projectId), 'Invalid projectId.');
  assert(Array.isArray(profile.contextFiles) && object(profile.sourceOfTruth) && object(profile.paths), 'Profile requires contextFiles, sourceOfTruth and paths.');
  for (const [label, values] of Object.entries({ contextFiles: profile.contextFiles, requirements: profile.sourceOfTruth.requirements, decisions: profile.sourceOfTruth.decisions, source: profile.paths.source, tests: profile.paths.tests, protected: profile.paths.protected })) {
    assert(Array.isArray(values), `Profile ${label} must be an array.`);
    values.forEach(value => under(root, value)); unique(values, label);
  }
  under(root, profile.paths.workItems);
  // Reserve logical names on every host so copied profiles stay safe on case-insensitive filesystems.
  assertWorkPath(profile.paths.workItems, profile.paths.protected);
  assert(Array.isArray(profile.validation), 'Profile validation must be an array.');
  for (const check of profile.validation) {
    assert(object(check) && string(check.id) && string(check.command) && Array.isArray(check.args) && check.args.every(x => typeof x === 'string'), 'Invalid validation command entry.');
    assert(!/[\\/\s\x00-\x1f]/.test(check.command), `Validation command must name a binary, not a shell expression: ${check.id}`);
    under(root, check.cwd, true);
    assert(Array.isArray(check.requiredFor) && check.requiredFor.every(x => TYPES.includes(x)), `Invalid requiredFor: ${check.id}`);
  }
  unique(profile.validation.map(x => x.id), 'validation IDs');
  validatePolicy(profile.policy);
  return profile;
}

function verify(root) {
  const kit = under(root, '.agents');
  const manifest = readJson(under(kit, 'manifest.json'));
  assert(manifest.schemaVersion === '1.0' && string(manifest.kitVersion) && STACKS.includes(manifest.stack) && object(manifest.files), 'Invalid kit manifest.');
  const declared = Object.keys(manifest.files);
  unique(declared, 'manifest paths');
  const required = ['README.md', 'core/workflow.md', 'core/worker.md', 'core/handoff.md', 'core/evidence.md', 'core/policy.md', 'core/roles/orchestrator.md', 'core/roles/analyst.md', 'core/roles/architect.md', 'core/roles/implementer.md', 'core/roles/reviewer.md', 'skills/develop/SKILL.md', `stacks/${manifest.stack}/README.md`, 'templates/AGENTS.md', 'tooling/kit.mjs', 'policies/corporate.json'];
  for (const name of required) assert(Object.hasOwn(manifest.files, name), `Required kit entry missing: ${name}`);
  for (const name of declared) {
    assert(name !== 'manifest.json', 'Manifest cannot hash itself.');
    const file = under(kit, name);
    assert(validHash(manifest.files[name]), `Invalid hash for: ${name}`);
    assert(exists(file), `Manifest file missing: ${name}`);
    assert(hash(bytes(file)) === manifest.files[name], `Manifest hash mismatch: ${name}`);
  }
  const inventory = listFiles(kit).filter(x => x !== 'manifest.json');
  assert(inventory.length === declared.length && inventory.every(x => Object.hasOwn(manifest.files, x)), 'Managed kit inventory differs from manifest (undeclared file or missing entry).');
  for (const name of declared.filter(x => /\.md$/i.test(x))) {
    const content = bytes(under(kit, name)).toString('utf8');
    if (name.endsWith('/SKILL.md')) {
      const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content)?.[1];
      assert(frontmatter, `Skill frontmatter missing: ${name}`);
      const skillName = /^name:\s*([a-z0-9]+(?:-[a-z0-9]+)*)\s*$/m.exec(frontmatter)?.[1];
      assert(skillName === name.split('/').at(-2), `Skill name must match its directory: ${name}`);
      assert(/^description:\s*\S.+$/m.test(frontmatter), `Skill description missing: ${name}`);
    }
    // Fenced code is illustrative; Markdown links outside it are operational references.
    const prose = content.replace(/```[\s\S]*?```|~~~[\s\S]*?~~~/g, '');
    for (const match of prose.matchAll(/\[[^\]]*\]\((?:<([^>]+)>|([^\s)]+))(?:\s+"[^"]*")?\)/g)) {
      let target = match[1] ?? match[2];
      if (/^(?:[a-z][a-z0-9+.-]*:|#)/i.test(target)) continue;
      target = decodeURIComponent(target.split('#')[0].split('?')[0]);
      if (!target) continue;
      const resolved = path.resolve(path.dirname(under(kit, name)), target);
      const rel = posix(path.relative(kit, resolved));
      assert(rel && !rel.startsWith('../') && rel !== '..' && !path.isAbsolute(rel), `Kit link escapes managed kit: ${name}`);
      assert(exists(under(kit, rel)), `Broken kit link in ${name}: ${target}`);
    }
  }
  if (exists(under(root, 'agent-project.json'))) assert(profileAt(root).stack === manifest.stack, 'Project profile and kit stack differ.');
  return { ok: true, command: 'verify', kitVersion: manifest.kitVersion, stack: manifest.stack, checkedFiles: declared.length, authenticity: 'not-verified' };
}

function findBinary(command) {
  if (command === 'node') return process.execPath;
  const suffixes = process.platform === 'win32' ? ['', '.exe', '.cmd', '.bat'] : [''];
  for (const dir of (process.env.PATH ?? '').split(path.delimiter).filter(Boolean)) {
    for (const suffix of suffixes) {
      const candidate = path.join(dir, command + suffix);
      try { if (fs.statSync(candidate).isFile()) return candidate; } catch { /* optional binary discovery */ }
    }
  }
  return null;
}

function discover(root, stack) {
  const findings = { stack, source: [], tests: [], validation: [], observations: [], pending: [] };
  for (const dir of ['src', 'app', 'pages']) if (exists(under(root, dir)) && fs.statSync(under(root, dir)).isDirectory()) findings.source.push(dir);
  for (const dir of ['tests', 'test', '__tests__']) if (exists(under(root, dir)) && fs.statSync(under(root, dir)).isDirectory()) findings.tests.push(dir);
  if (stack === 'react-typescript') {
    if (!exists(under(root, 'package.json'))) { findings.pending.push('package.json missing; validation commands require project configuration.'); return findings; }
    const pkg = readJson(under(root, 'package.json'));
    const scripts = object(pkg.scripts) ? pkg.scripts : {};
    const locks = [['pnpm-lock.yaml', 'pnpm'], ['package-lock.json', 'npm'], ['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun']].filter(([name]) => exists(under(root, name)));
    const declaredManager = typeof pkg.packageManager === 'string' ? /^(npm|pnpm|yarn|bun)@/.exec(pkg.packageManager)?.[1] : undefined;
    const managers = [...new Set(locks.map(x => x[1]))];
    const manager = declaredManager ?? (managers.length === 1 ? managers[0] : managers.length === 0 ? 'npm' : null);
    if (!manager || managers.some(x => x !== manager)) findings.pending.push('Package manager or lockfiles conflict; choose the canonical manager before using validation commands.');
    else {
      findings.observations.push({ packageManager: manager, scripts: Object.keys(scripts).sort() });
      for (const id of ['lint', 'typecheck', 'test', 'build']) {
        if (!string(scripts[id])) continue;
        const args = ['run', id];
        if (id === 'test' && /(?:^|[\s;&])vitest(?:\s|$)/.test(scripts[id]) && !/\b(?:run|--run)\b/.test(scripts[id])) args.push(...(manager === 'npm' ? ['--', '--run'] : ['--run']));
        findings.validation.push({ id, command: manager, args, cwd: '.', requiredFor: ['change'] });
      }
    }
    if (!pkg.dependencies?.react && !pkg.devDependencies?.react) findings.pending.push('React dependency not found; confirm the selected stack.');
  } else {
    const solutions = fs.readdirSync(root).filter(x => /\.slnx?$/i.test(x));
    const projects = [];
    function visit(dir, depth = 0) {
      if (depth > 5) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || ['node_modules', 'bin', 'obj', 'packages'].includes(entry.name)) continue;
        const full = path.join(dir, entry.name);
        noLinks(full);
        if (entry.isDirectory()) visit(full, depth + 1);
        else if (/\.csproj$/i.test(entry.name)) projects.push(posix(path.relative(root, full)));
      }
    }
    visit(root);
    const target = solutions.length === 1 ? solutions[0] : solutions.length === 0 && projects.length === 1 ? projects[0] : null;
    const testProjects = projects.filter(name => /<IsTestProject>\s*true|Microsoft\.NET\.Test\.Sdk/i.test(bytes(under(root, name)).toString('utf8')));
    let sdk = null;
    if (exists(under(root, 'global.json'))) sdk = readJson(under(root, 'global.json')).sdk ?? null;
    findings.observations.push({ solutions, projects, testProjects, sdk });
    if (!sdk?.version) findings.pending.push('No SDK version pinned in global.json; confirm the supported SDK.');
    if (target) {
      findings.validation.push({ id: 'restore', command: 'dotnet', args: ['restore', target], cwd: '.', requiredFor: ['change'] }, { id: 'build', command: 'dotnet', args: ['build', target, '--no-restore'], cwd: '.', requiredFor: ['change'] });
      if (testProjects.length) findings.validation.push({ id: 'test', command: 'dotnet', args: ['test', target, '--no-restore'], cwd: '.', requiredFor: ['change'] });
      else findings.pending.push('No test project identified; select meaningful tests before approving a change.');
    } else findings.pending.push('Solution/project target is missing or ambiguous; configure validation commands explicitly.');
  }
  if (!findings.validation.length) findings.pending.push('No validation commands discovered.');
  return findings;
}

function doctor(root) {
  const integrity = verify(root);
  const profile = profileAt(root);
  return inspectReadiness(root, integrity, profile, discover(root, profile.stack));
}

function inspectReadiness(root, integrity, profile, discovery) {
  const issues = [];
  for (const name of [...profile.contextFiles, ...profile.sourceOfTruth.requirements, ...profile.sourceOfTruth.decisions, ...profile.paths.source, ...profile.paths.tests]) if (!exists(under(root, name))) issues.push(`Configured path missing: ${name}`);
  const binaries = [...new Set(['node', ...(profile.stack === 'dotnet' ? ['dotnet'] : []), ...profile.validation.map(x => x.command)])].map(command => ({ command, path: findBinary(command) }));
  for (const binary of binaries) if (!binary.path) issues.push(`Binary not found on PATH: ${binary.command}`);
  for (const check of profile.validation) {
    const cwd = under(root, check.cwd, true);
    if (!exists(cwd) || !fs.statSync(cwd).isDirectory()) { issues.push(`Validation cwd missing: ${check.id}`); continue; }
    if (['npm', 'pnpm', 'yarn', 'bun'].includes(check.command) && check.args[0] === 'run') {
      const packageFile = under(cwd, 'package.json');
      if (!exists(packageFile) || !string(readJson(packageFile).scripts?.[check.args[1]])) issues.push(`Configured package script missing: ${check.id}`);
    }
  }
  if (!profile.validation.some(x => x.requiredFor.includes('change'))) issues.push('No required validation configured for changes.');
  const readinessIssues = [...issues, ...discovery.pending];
  return { ok: issues.length === 0, ready: readinessIssues.length === 0, readinessScope: 'Local configuration and binary discovery only.', command: 'doctor', integrity, profile: profile.projectId, node: process.version, binaries, discovery, issues, readinessIssues, note: 'Read-only inspection. ok reports inspection consistency; ready additionally requires no pending discovery items. Neither grants authority or proves runtime permissions. No package script, build, restore, SDK command or installation was executed. PATH presence does not verify a tool version.' };
}

async function validate(root, opts) {
  const integrity = verify(root);
  const profile = profileAt(root);
  const taskType = opts.type ?? 'change';
  assert(TYPES.includes(taskType), 'Invalid --type.');
  const timeoutMs = Number(opts['timeout-ms'] ?? 600000);
  const maxOutputBytes = Number(opts['max-output-bytes'] ?? 1048576);
  assert(Number.isInteger(timeoutMs) && timeoutMs >= 10 && timeoutMs <= 3600000, '--timeout-ms must be 10..3600000.');
  assert(Number.isInteger(maxOutputBytes) && maxOutputBytes >= 256 && maxOutputBytes <= LIMIT, '--max-output-bytes must be 256..16777216.');
  const checks = profile.validation.filter(check => check.requiredFor.includes(taskType));
  assert(checks.length, `No profile validations configured for: ${taskType}`);
  for (const check of checks) {
    scanSecrets(Buffer.from(JSON.stringify(check)), 'validation command');
    assert(!check.args.some(arg => arg.includes('\0')), `Invalid null byte in validation args: ${check.id}`);
    const cwd = under(root, check.cwd, true);
    assert(exists(cwd) && fs.statSync(cwd).isDirectory(), `Validation cwd missing: ${check.id}`);
  }
  const profileHash = hash(bytes(under(root, 'agent-project.json')));
  const base = { schemaVersion: '1.0', kind: 'profile-validation', command: 'validate', taskType, kitVersion: integrity.kitVersion, profileHash, timeoutMs, maxOutputBytes };
  if (opts.preview) return { ...base, ok: true, mode: 'preview', execution: 'not-run', checks: checks.map(({ id, command, args, cwd }) => ({ id, command, args, cwd })), note: 'Plan only. No command or validation passed; no output files were created.' };
  assert(string(opts.output), 'validate requires --output <new-directory>, or --preview.');
  guardSnapshotPath(opts.output);
  assertWorkPath(opts.output, profile.paths.protected);
  const output = under(root, opts.output);
  assert(!exists(output), `Refusing to overwrite validation output: ${opts.output}`);
  fs.mkdirSync(path.dirname(output), { recursive: true }); noLinks(output);
  fs.mkdirSync(output);
  const controller = new AbortController();
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
  const validations = [];
  let stopped = false;
  try {
    for (const [index, check] of checks.entries()) {
      const entry = { id: check.id, command: check.command, args: check.args, cwd: check.cwd, result: 'not-run', execution: 'not-run', exitCode: null, evidenceRef: null };
      if (stopped || controller.signal.aborted) { validations.push({ ...entry, reason: 'previous-check-failed-or-cancelled' }); continue; }
      const result = await executeCheck(check, { cwd: under(root, check.cwd, true), timeoutMs, maxOutputBytes, signal: controller.signal });
      let log = result.output;
      // Never persist a detected credential, including in an otherwise passing
      // command. This heuristic is deliberately not described as a DLP control.
      try { scanSecrets(log, 'validation output'); }
      catch { log = Buffer.from('[Output omitted: potential sensitive content detected.]\n'); result.result = 'failed'; result.reason = 'sensitive-output-omitted'; }
      delete result.output;
      const evidenceRef = `${opts.output}/${String(index + 1).padStart(2, '0')}.log`;
      writeNew(root, evidenceRef, log);
      validations.push({ ...entry, ...result, evidenceRef });
      stopped = result.result !== 'passed';
    }
  } finally { process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel); }
  const profileChanged = hash(bytes(under(root, 'agent-project.json'))) !== profileHash;
  const report = { ...base, mode: 'executed', ok: !profileChanged && validations.every(check => check.result === 'passed'), profileChanged, validations, note: 'Profile checks only; additional plan checks remain required. Review effects and authorization before execution. Logs use heuristic secret detection, not a confidentiality guarantee. This record does not approve gates, Git or release.' };
  writeNew(root, `${opts.output}/result.json`, report);
  return { ...report, output: `${opts.output}/result.json` };
}

function initialize(root, opts) {
  const integrity = verify(root);
  assert(STACKS.includes(opts.stack) && opts.stack === integrity.stack, 'Choose --stack matching the copied kit.');
  const { profile, template, discovery } = initialSettings(root, opts);
  const suffix = opts.propose ? '.proposed' : '';
  const targets = [`agent-project${suffix}.json`, `AGENTS${suffix}.md`];
  for (const name of targets) assert(!exists(under(root, name)), `Refusing to overwrite ${name}; use --propose for a separate proposal.`);
  const created = [];
  try { created.push(writeNew(root, targets[0], profile)); created.push(writeNew(root, targets[1], template)); }
  catch (e) { for (const file of created) fs.unlinkSync(file); throw e; }
  return { ok: true, command: 'init', created: targets, discovery, note: 'Review the discovered commands and add project sources. Defaults configure a conservative process; they do not approve any work or grant access. Existing project decisions remain authoritative.' };
}

function initialSettings(root, opts) {
  const projectId = opts['project-id'] ?? path.basename(root).replace(/[^a-zA-Z0-9_.-]/g, '-').replace(/^[^a-zA-Z0-9]+/, '').slice(0, 100);
  assert(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(projectId), 'Supply a valid --project-id.');
  const discovery = discover(root, opts.stack);
  const profile = { schemaVersion: '1.0', projectId, stack: opts.stack, contextFiles: exists(under(root, 'README.md')) ? ['README.md'] : [], sourceOfTruth: { requirements: [], decisions: [] }, paths: { source: discovery.source, tests: discovery.tests, workItems: 'docs/agent-work', protected: ['.agents', 'AGENTS.md', 'CLAUDE.md', 'agent-project.json', '.codex', '.claude', 'agent-adapters.lock.json'] }, validation: discovery.validation, policy: validatePolicy(readJson(under(root, '.agents/policies/corporate.json'))) };
  const template = bytes(under(root, '.agents/templates/AGENTS.md')).toString('utf8').replaceAll('{{projectId}}', projectId).replaceAll('{{stack}}', opts.stack);
  return {profile, template, discovery};
}

function guardSnapshotPath(name) {
  relative(name);
  for (const part of name.split('/')) {
    assert(!/^(?:\.git|\.aws|\.ssh|\.azure|\.npmrc|\.pypirc|\.env(?:\..*)?|credentials(?:\..*)?|secrets?(?:\..*)?|id_(?:rsa|dsa|ed25519)|node_modules)$/i.test(part) && !/\.(?:pem|key|pfx|p12|keystore)$/i.test(part), `Sensitive/reserved snapshot path rejected: ${name}`);
  }
}

function scanSecrets(data, name) {
  const text = data.toString('utf8');
  const highConfidence = /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----|\bAKIA[0-9A-Z]{16}\b|\b(?:ghp_|github_pat_)[a-zA-Z0-9_]{20,}|\beyJ[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}\.[a-zA-Z0-9_-]{8,}/;
  assert(!highConfidence.test(text), `Potential secret detected; value omitted: ${name}`);
  const assignments = /["']?(?:password|passwd|client_secret|clientSecret|api_key|apiKey|access_token|connectionString)["']?\s*[:=]\s*["']([^"'\r\n]{8,})["']/gi;
  for (const match of text.matchAll(assignments)) {
    const value = match[1];
    const placeholder = /^(?:<[^>]+>|\$\{[^}]+\}|\{\{[^}]+\}\}|(?:example|sample|dummy|synthetic|placeholder|changeme|redacted|your[-_ ]).*)$/i.test(value);
    assert(placeholder, `Potential credential assignment detected; value omitted: ${name}`);
  }
}

function snapshotDigest(scopes, files) {
  return hash(JSON.stringify({ scopes: [...scopes].sort(byPath), files: [...files].sort(byPath) }));
}

function capture(root, scopes) {
  assert(Array.isArray(scopes) && scopes.length, 'Snapshot needs at least one explicit --path or --absent.');
  unique(scopes.map(x => x.path), 'snapshot scopes');
  const inventory = new Map();
  for (const scope of scopes) {
    assert(object(scope) && ['file', 'directory', 'absent'].includes(scope.kind), 'Invalid snapshot scope.');
    guardSnapshotPath(scope.path);
    const full = under(root, scope.path);
    if (scope.kind === 'absent') {
      assert(!exists(full), `Declared absent path exists: ${scope.path}`);
      inventory.set(scope.path, { path: scope.path, sha256: null });
      continue;
    }
    assert(exists(full), `Unexpected missing path: ${scope.path}; intentional absence requires --absent.`);
    const stat = fs.statSync(full);
    assert(scope.kind === (stat.isDirectory() ? 'directory' : 'file'), `Snapshot scope type changed: ${scope.path}`);
    const names = scope.kind === 'directory' ? listFiles(root, full) : [scope.path];
    for (const name of names) {
      guardSnapshotPath(name);
      const data = bytes(under(root, name)); scanSecrets(data, name);
      inventory.set(name, { path: name, sha256: hash(data) });
    }
  }
  const files = [...inventory.values()].sort(byPath);
  unique(files.map(file => file.path), 'snapshot inventory paths (case-insensitive)');
  return { schemaVersion: '1.0', kind: 'artifact-snapshot', snapshotId: snapshotDigest(scopes, files), createdAt: new Date().toISOString(), scopes, files };
}

function createSnapshot(root, opts) {
  assert(string(opts.output), 'Snapshot requires --output.');
  under(root, opts.output);
  const scopes = [ ...(opts.path ?? []).map(name => {
    guardSnapshotPath(name); const full = under(root, name);
    assert(exists(full), `Unexpected missing path: ${name}; use --absent only for intentional absence.`);
    return { path: name, kind: fs.statSync(full).isDirectory() ? 'directory' : 'file' };
  }), ...(opts.absent ?? []).map(name => ({ path: name, kind: 'absent' })) ];
  for (const scope of scopes) {
    under(root, scope.path);
    const candidate = opts.output.toLowerCase();
    const boundary = scope.path.toLowerCase();
    assert(candidate !== boundary && !(scope.kind !== 'file' && candidate.startsWith(`${boundary}/`)), 'Snapshot output must be outside every captured scope.');
  }
  const snapshot = capture(root, scopes);
  // Detect edits during capture before publishing this local record.
  assert(capture(root, scopes).snapshotId === snapshot.snapshotId, 'Files changed during capture; stabilize the scope and retry.');
  writeNew(root, opts.output, snapshot);
  return { ok: true, command: 'snapshot', output: opts.output, snapshotId: snapshot.snapshotId, files: snapshot.files.length, note: 'Only explicit scopes are covered. Secret detection is heuristic, not data-loss prevention or permission enforcement.' };
}

function checkSnapshot(root, name) {
  const snapshot = readJson(under(root, name));
  assert(snapshot.schemaVersion === '1.0' && snapshot.kind === 'artifact-snapshot' && validHash(snapshot.snapshotId) && Array.isArray(snapshot.files), 'Invalid snapshot record.');
  assert(Number.isFinite(Date.parse(snapshot.createdAt)) && Date.parse(snapshot.createdAt) <= Date.now() + 300000, 'Invalid or future snapshot date.');
  unique(snapshot.files.map(x => x.path), 'snapshot inventory');
  for (const file of snapshot.files) { guardSnapshotPath(file.path); assert(file.sha256 === null || validHash(file.sha256), 'Invalid snapshot file digest.'); }
  assert(snapshotDigest(snapshot.scopes, snapshot.files) === snapshot.snapshotId, 'Snapshot inventory was altered.');
  const current = capture(root, snapshot.scopes);
  assert(current.snapshotId === snapshot.snapshotId, 'Snapshot is stale: changed, added, removed or unexpectedly present files.');
  return snapshot;
}

function itemPath(profile, id) {
  assert(typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(id), 'Supply a valid --id (letters, numbers, dash, underscore).');
  const name = `${profile.paths.workItems}/${id}/run.json`;
  assertWorkPath(name, profile.paths.protected);
  return name;
}

function start(root, opts) {
  const integrity = verify(root);
  const profile = profileAt(root);
  assert(string(opts.objective), 'Start requires --objective.');
  const taskType = opts.type ?? 'change'; assert(TYPES.includes(taskType), 'Invalid --type.');
  const output = itemPath(profile, opts.id);
  const record = { schemaVersion: '1.0', kind: 'agent-run', workItemId: opts.id, runId: crypto.randomUUID(), createdAt: new Date().toISOString(), taskType, status: 'intake', riskTier: 'unclassified', objective: opts.objective, kitVersion: integrity.kitVersion, profileHash: hash(bytes(under(root, 'agent-project.json'))), snapshots: { requirements: null, plan: null, result: null }, validationPlan: null, decisions: [], validations: [], findings: [], review: null, correctionRounds: 0, nextAction: 'Read project sources, classify risk and route the task. No work is approved by this record.' };
  scanSecrets(Buffer.from(opts.objective), 'objective');
  writeNew(root, output, record);
  return { ok: true, command: 'start', output, runId: record.runId, status: record.status, authentication: 'not-verified', note: AUTH_NOTE };
}

function checkRun(root, opts) {
  const integrity = verify(root);
  const profile = profileAt(root);
  const name = itemPath(profile, opts.id);
  const run = readJson(under(root, name));
  assert(run.schemaVersion === '1.0' && run.kind === 'agent-run' && run.workItemId === opts.id && string(run.runId) && TYPES.includes(run.taskType) && STATES.includes(run.status), 'Invalid run identity, type or status.');
  assert(run.kitVersion === integrity.kitVersion && run.profileHash === hash(bytes(under(root, 'agent-project.json'))), 'Run uses a different kit version or profile; reconcile explicitly.');
  assert(['unclassified', 'R0', 'R1', 'R2'].includes(run.riskTier) && string(run.objective) && string(run.nextAction), 'Invalid run risk/objective/nextAction.');
  assert(Number.isFinite(Date.parse(run.createdAt)) && Date.parse(run.createdAt) <= Date.now() + 300000, 'Invalid or future run creation date.');
  assert(Number.isInteger(run.correctionRounds) && run.correctionRounds >= 0, 'Invalid correctionRounds.');
  assert(object(run.snapshots) && ['requirements', 'plan', 'result'].every(key => Object.hasOwn(run.snapshots, key)), 'Run snapshots are required.');
  assert(Object.hasOwn(run, 'validationPlan') && (run.validationPlan === null || string(run.validationPlan)), 'Run validationPlan must be null or a relative JSON path.');
  assert(Array.isArray(run.decisions) && Array.isArray(run.validations) && Array.isArray(run.findings), 'Run record arrays are required.');
  const snapshots = {};
  for (const key of ['requirements', 'plan', 'result']) {
    if (run.snapshots[key] !== null) snapshots[key] = checkSnapshot(root, run.snapshots[key]);
  }
  let additionalChecks = [];
  if (run.validationPlan !== null) {
    assert(snapshots.plan?.files.some(file => file.path === run.validationPlan && file.sha256), 'validationPlan must be included in the current plan snapshot.');
    const plan = readJson(under(root, run.validationPlan));
    assert(plan.schemaVersion === '1.0' && Array.isArray(plan.requiredValidationIds) && plan.requiredValidationIds.every(id => typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(id)), 'Invalid validation plan schema or IDs.');
    unique(plan.requiredValidationIds, 'validation plan IDs');
    additionalChecks = plan.requiredValidationIds;
  }
  const stage = STATES.indexOf(run.status);
  const active = run.status !== 'blocked';
  const isChange = run.taskType === 'change';
  assert(isChange || run.status !== 'implementing', 'A read-only route cannot enter implementation; start an authorized change run.');
  assert(isChange || run.status !== 'accepted', 'accepted is reserved for changes; a read-only route finishes as completed.');
  assert(!isChange || run.status !== 'completed', 'Changes finish as accepted after applicable review and gates, never completed.');
  if (active && stage >= STATES.indexOf('refined')) assert(run.riskTier !== 'unclassified', 'Classify risk before leaving intake.');
  if (active && run.correctionRounds >= profile.policy.maxCorrectionRounds) fail('Correction limit reached; record blocked and obtain a human decision before a new run.');
  function gate(gateName, snapshotKey, count) {
    const snapshot = snapshots[snapshotKey]; assert(snapshot, `${gateName} gate requires the ${snapshotKey} snapshot.`);
    const approved = run.decisions.filter(x => x.gate === gateName && x.snapshotId === snapshot.snapshotId && x.decision === 'approved' && (x.expiresAt == null || Date.parse(x.expiresAt) > Date.now()));
    const rejected = run.decisions.some(x => x.gate === gateName && x.snapshotId === snapshot.snapshotId && x.decision === 'rejected');
    assert(!rejected, `${gateName} gate contains a rejection; reconcile it explicitly.`);
    assert(new Set(approved.map(x => x.approver.trim().toLowerCase())).size >= count, `${gateName} gate needs ${count} distinct recorded human decision(s); expired approvals do not count.`);
    assert(approved.every(x => x.conditions.length === 0), `${gateName} has unresolved conditions.`);
  }
  for (const decision of run.decisions) {
    assert(object(decision) && ['functional', 'technical', 'final'].includes(decision.gate) && ['approved', 'rejected'].includes(decision.decision) && validHash(decision.snapshotId) && string(decision.approver) && string(decision.sourceRef) && Array.isArray(decision.conditions) && decision.conditions.every(string), 'Invalid decision record.');
    const time = Date.parse(decision.decidedAt); assert(Number.isFinite(time) && time <= Date.now() + 300000, 'Invalid or future decision date.');
    if (decision.expiresAt != null) { const expiry = Date.parse(decision.expiresAt); assert(Number.isFinite(expiry) && expiry > time, 'Decision has an invalid expiry interval.'); }
  }
  if (isChange && active && stage >= STATES.indexOf('planned') && profile.policy.functionalGate) gate('functional', 'requirements', 1);
  if (isChange && active && stage >= STATES.indexOf('planned')) assert(snapshots.plan && run.validationPlan, 'A change plan requires a snapshotted validationPlan JSON.');
  if (isChange && active && stage >= STATES.indexOf('implementing')) {
    assert(snapshots.plan, 'Implementation requires a current plan snapshot.');
    if (profile.policy.technicalGate) gate('technical', 'plan', 1);
  }
  unique(run.validations.map(x => x.id), 'run validation IDs');
  for (const validation of run.validations) {
    assert(object(validation) && string(validation.id) && ['passed', 'failed', 'not-run'].includes(validation.result) && ['executed', 'observed', 'reported', 'not-run'].includes(validation.execution) && Array.isArray(validation.args) && validation.args.every(x => typeof x === 'string'), 'Invalid validation record.');
    if (validation.result === 'passed') {
      assert(['executed', 'observed'].includes(validation.execution), `Reported/unexecuted validation cannot pass: ${validation.id}`);
      assert(snapshots.result && string(validation.evidenceRef) && snapshots.result.files.some(x => x.path === validation.evidenceRef && x.sha256), `Passed validation lacks snapshotted evidence: ${validation.id}`);
      assert(validation.command === null || (string(validation.command) && validation.exitCode === 0), `Passed command requires exitCode zero: ${validation.id}`);
      if (validation.execution === 'executed') assert(string(validation.command) && validation.exitCode === 0, `Executed validation requires command and zero exit: ${validation.id}`);
    }
  }
  for (const finding of run.findings) assert(object(finding) && string(finding.id) && /^P[0-3]$/.test(finding.severity) && typeof finding.blocking === 'boolean' && ['open', 'resolved', 'accepted'].includes(finding.status) && string(finding.summary), 'Invalid finding.');
  unique(run.findings.map(x => x.id), 'finding IDs');
  if (active && stage >= STATES.indexOf('ready_for_acceptance')) {
    assert(snapshots.result, 'Completion requires the current result snapshot.');
    const profileChecks = profile.validation.filter(x => x.requiredFor.includes(run.taskType));
    const requiredIds = [...new Set([...profileChecks.map(x => x.id), ...additionalChecks])];
    assert(run.taskType !== 'change' || profileChecks.length > 0, 'Changes need required project validations.');
    for (const id of requiredIds) {
      const result = run.validations.find(x => x.id === id);
      assert(result?.result === 'passed', `Required validation missing or not passed: ${id}`);
      const check = profileChecks.find(x => x.id === id);
      if (check) assert(result.command === check.command && JSON.stringify(result.args) === JSON.stringify(check.args), `Validation command differs from the project profile: ${id}`);
    }
    if (isChange) {
      assert(!run.findings.some(x => (x.blocking || ['P0', 'P1'].includes(x.severity)) && x.status !== 'resolved'), 'Unresolved blocking findings.');
      const review = run.review;
      assert(object(review) && ['self_review', 'independent_agent', 'independent_human'].includes(review.mode) && string(review.reviewer) && string(review.sourceRef) && review.snapshotId === snapshots.result.snapshotId && ['PASS', 'PASS_WITH_NOTES'].includes(review.result), 'Current passing review is required.');
      if (profile.policy.independentReview || run.riskTier === 'R2') assert(review.mode !== 'self_review', 'Self review does not satisfy the independent-review requirement.');
    }
  }
  if (isChange && run.status === 'accepted' && profile.policy.finalGate) gate('final', 'result', profile.policy.requiredHumanApprovals);
  return { ok: true, command: 'check-run', status: run.status, workItemId: run.workItemId, authentication: 'not-verified', note: AUTH_NOTE };
}

const USAGE = `Agent kit (Node >=20)\nAll commands accept --root <repository>; default derives from this script, never the shell cwd.\nverify\ndoctor\nvalidate [--type change|question|investigation|review] --output NEW_DIRECTORY [--timeout-ms 600000] [--max-output-bytes 1048576]\nvalidate [--type change|question|investigation|review] --preview\ninit --stack react-typescript|dotnet [--project-id ID] [--propose]\nstart --id ITEM --objective TEXT [--type change|question|investigation|review]\ncheck-run --id ITEM\nsnapshot --path PATH [--path PATH...] [--absent PATH...] --output PATH\ncheck-snapshot --snapshot PATH\nPaths except --root are repository-relative, using forward slashes. Only validate executes project commands; inspect their effects and authorization first. No command authorizes Git or release.\n`;

function parse(argv) {
  const command = argv.shift() ?? 'help'; const opts = {};
  const allowed = { help: [], verify: [], doctor: [], validate: ['type', 'output', 'preview', 'timeout-ms', 'max-output-bytes'], init: ['stack', 'project-id', 'propose'], start: ['id', 'objective', 'type'], 'check-run': ['id'], snapshot: ['path', 'absent', 'output'], 'check-snapshot': ['snapshot'] };
  assert(Object.hasOwn(allowed, command), `Unknown command: ${command}`);
  while (argv.length) {
    const option = argv.shift(); assert(option.startsWith('--'), `Unexpected argument: ${option}`);
    const key = option.slice(2); assert(key === 'root' || allowed[command].includes(key), `Unknown option for ${command}: ${option}`);
    const value = ['propose', 'preview'].includes(key) ? true : argv.shift(); assert(value === true || (string(value) && !value.startsWith('--')), `Missing value for ${option}`);
    if (['path', 'absent'].includes(key)) (opts[key] ??= []).push(value);
    else { assert(!Object.hasOwn(opts, key), `Repeated option: ${option}`); opts[key] = value; }
  }
  return { command, opts };
}

export { rootAt, under, exists, bytes, profileAt, verify, doctor, discover, inspectReadiness, initialSettings, initialize };

async function main() {
  assert(Number(process.versions.node.split('.')[0]) >= 20, 'Node >=20 is required.');
  const { command, opts } = parse(process.argv.slice(2));
  if (command === 'help') process.stdout.write(USAGE);
  else {
    const root = rootAt(opts.root);
    const dispatch = { verify, doctor, validate, init: initialize, snapshot: createSnapshot, start, 'check-run': checkRun, 'check-snapshot': (repo, args) => { const result = checkSnapshot(repo, args.snapshot); return { ok: true, command: 'check-snapshot', snapshotId: result.snapshotId, note: AUTH_NOTE }; } };
    const result = await dispatch[command](root, opts);
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    if (!result.ok) process.exitCode = 1;
  }
}

if (process.argv[1] && path.relative(fileURLToPath(import.meta.url), path.resolve(process.argv[1])) === '') {
  main().catch(error => {
    process.stderr.write(`${JSON.stringify({ ok: false, error: error.message })}\n`);
    process.exitCode = 1;
  });
}
