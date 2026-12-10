import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {pack} from './distribute.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const product = JSON.parse(fs.readFileSync(path.join(root, 'product.json'), 'utf8'));
const args=process.argv.slice(2);
if(args.length && (args.length!==2||args[0]!=='--output'))throw Error('Usage: node tooling/ci.mjs [--output <new-directory>]');
const output=args.length?path.resolve(args[1]):fs.mkdtempSync(path.join(os.tmpdir(),'eak-ci-'));
if(args.length){if(fs.existsSync(output))throw Error('Output directory already exists');fs.mkdirSync(output,{recursive:true});}
const summaries=[];
function run(label,argv,cwd=root) {
  const r=spawnSync(process.execPath,argv,{cwd,encoding:'utf8',maxBuffer:16*1024*1024,timeout:180000});
  fs.writeFileSync(path.join(output,label+'.log'),(r.stdout??'')+(r.stderr??''),{flag:'wx'});
  const lines=(r.stdout??'').split(/\r?\n/).filter(x=>/^# (tests|pass|fail|skipped) /.test(x));
  const entry={label,exitCode:r.status,error:r.error?.code??null,summary:lines};summaries.push(entry);process.stdout.write(JSON.stringify(entry)+'\n');
  if(r.status!==0)throw Error(label+' failed; inspect '+path.join(output,label+'.log'));
}
try {
  const tests = ['tooling', 'azure'].flatMap(directory =>
    fs.readdirSync(path.join(root, directory))
      .filter(name => name.endsWith('.test.mjs'))
      .sort()
      .map(name => directory + '/' + name)
  );
  run('product-tests',['--test','--test-reporter=tap',...tests]);
  for(const stack of ['dotnet','react-typescript'])for(const extensions of [[],['legacy-analysis']]) {
    const name=stack+(extensions.length?'-legacy-analysis':''),dest=path.join(output,name,'.agents');
    pack({stack,extensions,output:dest});
    run(name+'-verify',[path.join(dest,'tooling/kit.mjs'),'verify']);
    if(extensions.length)run(name+'-runtime-tests',['--test','--test-reporter=tap',...['tooling/kit.test.mjs','tooling/validate.test.mjs','tooling/portability.test.mjs','adapters/generate.test.mjs'].map(x=>path.join(dest,x))]);
  }
} finally {fs.writeFileSync(path.join(output,'results.json'),JSON.stringify({product:product.name,version:product.version,summaries,nativeExecutorHomologation:'not-run',azureExecution:'not-run'},null,2)+'\n');}
process.stdout.write('Artifacts: '+output+'\n');
