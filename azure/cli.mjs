import fs from 'node:fs';
import path from 'node:path';
import {readWorkItem} from './boards.mjs';
import {checkedDirectory,readJson,writeNew,makeRequest,executeRequest} from './execute.mjs';

try {
  const command = process.argv[2];
  const env = process.env;
  if (command === 'prepare') {
    const directory = path.resolve(env.EAK_PRIVATE_DIRECTORY ?? '');
    if (!env.EAK_PRIVATE_DIRECTORY || fs.existsSync(directory)) throw new Error('NEW_PRIVATE_DIRECTORY_REQUIRED');
    checkedDirectory(path.dirname(directory));
    fs.mkdirSync(directory, {mode:0o700});
    const task = await readWorkItem({
      collection:env.EAK_COLLECTION_URI,project:env.EAK_BOARDS_PROJECT,
      id:env.EAK_WORK_ITEM_ID,token:env.SYSTEM_ACCESSTOKEN
    });
    writeNew(path.join(directory,'task.json'),task);
    process.stdout.write('Boards task prepared; content omitted from log.\n');
  } else if (command === 'run') {
    const directory = checkedDirectory(env.EAK_PRIVATE_DIRECTORY);
    const task = readJson(path.join(directory,'task.json'));
    if (!env.EAK_SOURCE_REVISION) throw new Error('MISSING_SOURCE_REVISION');
    const request = makeRequest(env.EAK_PROJECT_ROOT,task,env.EAK_RUN_ID,env.EAK_SOURCE_REVISION);
    const report = await executeRequest({
      request, launcher:env.ENGINEERING_AGENT_LAUNCHER,
      outputRoot:directory, timeoutMs:Number(env.EAK_TIMEOUT_MS ?? 600000)
    });
    const reports = path.resolve(env.EAK_REPORT_DIRECTORY ?? '');
    if (!env.EAK_REPORT_DIRECTORY || fs.existsSync(reports)) throw new Error('NEW_REPORT_DIRECTORY_REQUIRED');
    checkedDirectory(path.dirname(reports));
    fs.mkdirSync(reports,{mode:0o700});
    writeNew(path.join(reports,'report.json'),report);
    process.stdout.write('Agent result recorded; human acceptance remains pending.\n');
    if (report.status === 'blocked') process.exitCode = 2;
  } else throw new Error('USE_PREPARE_OR_RUN');
} catch (error) {
  // Only emit internal error codes, never arbitrary exception/server/launcher text.
  const code = /^[A-Z][A-Z0-9_]{2,80}$/.test(error.message) ? error.message : 'AZURE_EXECUTION_FAILED';
  process.stderr.write(code + '\n');
  process.exitCode = 1;
}
