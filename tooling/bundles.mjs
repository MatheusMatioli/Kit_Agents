import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {compose} from './distribute.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const product = JSON.parse(fs.readFileSync(path.join(root, 'product.json'), 'utf8'));
const fixedDosDate = 33; // 1980-01-01. Releases must rebuild identically across time zones.
const crcTable = Uint32Array.from({length: 256}, (_, n) => {
  for (let bit = 0; bit < 8; bit++) n = (n >>> 1) ^ ((n & 1) ? 0xedb88320 : 0);
  return n >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

// Classic ZIP, stored UTF-8 entries. Using stored bytes avoids a dependency on
// the compressor version and supports Node 20 on each platform.
function zipPackage(files) {
  const local = [];
  const central = [];
  let dataSize = 0;
  let centralSize = 0;
  const entries = Object.entries(files);
  if (entries.length >= 65535) throw Error('Too many entries for classic ZIP');
  for (const [relative, content] of entries) {
    const name = Buffer.from('.agents/' + relative, 'utf8');
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x0800, 6); // UTF-8 file names
    header.writeUInt16LE(fixedDosDate, 12);
    header.writeUInt32LE(crc32(content), 14);
    header.writeUInt32LE(content.length, 18);
    header.writeUInt32LE(content.length, 22);
    header.writeUInt16LE(name.length, 26);
    const directory = Buffer.alloc(46);
    directory.writeUInt32LE(0x02014b50, 0);
    directory.writeUInt16LE(20, 4);
    header.copy(directory, 6, 4, 30);
    directory.writeUInt32LE(dataSize, 42);
    local.push(header, name, content);
    central.push(directory, name);
    dataSize += header.length + name.length + content.length;
    centralSize += directory.length + name.length;
    if (dataSize + centralSize > 0xffffffff) throw Error('Package exceeds classic ZIP size');
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(dataSize, 16);
  return Buffer.concat([...local, ...central, end]);
}

function checkOutputPath(file) {
  for (let item = file;; item = path.dirname(item)) {
    const info = fs.lstatSync(item, {throwIfNoEntry: false});
    if (info?.isSymbolicLink()) throw Error('Output contains a symlink: ' + item);
    if (path.dirname(item) === item) break;
  }
}

export function buildBundles({output, extensions = [], check = false} = {}) {
  const destination = path.resolve(output ?? path.join(root, 'packages', product.version));
  if (extensions.length && !output) throw Error('Choose a separate --output for optional extensions');
  const bundles = product.stacks.map(stack => {
    const composition = compose({source: root, stack, extensions});
    if (!Object.hasOwn(composition.files, 'prepare.mjs')) throw Error('Missing preparation entry point');
    const filename = [product.name, stack, ...composition.extensions].join('-') + '.zip';
    return {file: path.join(destination, filename), bytes: zipPackage(composition.files)};
  });
  // Check both destinations before installing either archive. Existing released
  // bytes are immutable. A retry may complete an interrupted pair.
  for (const bundle of bundles) {
    checkOutputPath(bundle.file);
    const info = fs.lstatSync(bundle.file, {throwIfNoEntry: false});
    if (!info && check) throw Error('Missing bundle: ' + bundle.file);
    if (info && !(info.isFile() && info.size === bundle.bytes.length && fs.readFileSync(bundle.file).equals(bundle.bytes))) {
      throw Error('Bundle differs from source: ' + bundle.file + '. Review changes and use a new release version or output directory.');
    }
    bundle.exists = Boolean(info);
  }
  if (!check) {
    fs.mkdirSync(destination, {recursive: true});
    for (const bundle of bundles.filter(item => !item.exists)) {
      const staged = path.join(destination, '.bundle-' + randomUUID() + '.tmp');
      fs.writeFileSync(staged, bundle.bytes, {flag: 'wx'});
      try {
        // Atomic no-replace publication within one volume.
        fs.linkSync(staged, bundle.file);
      } finally {
        fs.unlinkSync(staged);
      }
    }
  }
  return bundles.map(bundle => bundle.file);
}

function parseArgs(argv) {
  const options = {extensions: []};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--check') options.check = true;
    else if (['--output', '--extension'].includes(arg) && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      const value = argv[++i];
      if (arg === '--output') options.output = value;
      else options.extensions.push(value);
    } else throw Error('Usage: node tooling/bundles.mjs [--check] [--output DIRECTORY] [--extension legacy-analysis]');
  }
  return options;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    for (const file of buildBundles(parseArgs(process.argv.slice(2)))) console.log(file);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
