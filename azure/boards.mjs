import {createHash} from 'node:crypto';

const FIELDS = ['System.Title', 'System.Description', 'System.WorkItemType', 'System.State', 'System.TeamProject', 'Microsoft.VSTS.Common.AcceptanceCriteria'];
const MAX_BYTES = 256 * 1024;
const fail = code => { throw new Error(code); };
export function workItemUrl(collection, project, id) {
  let base;
  try { base = new URL(collection); } catch { fail('INVALID_COLLECTION'); }
  if (base.protocol !== 'https:' || base.hostname !== 'dev.azure.com' || base.port || base.username || base.password || base.search || base.hash || !/^\/[a-zA-Z0-9][a-zA-Z0-9-]{0,99}\/?$/.test(base.pathname)) fail('INVALID_COLLECTION');
  if (typeof project !== 'string' || !project.trim() || project.length > 128 || /[\\/\x00-\x1f\x7f%?#]/.test(project) || project === '.' || project === '..') fail('INVALID_PROJECT');
  if (!/^[1-9][0-9]{0,9}$/.test(String(id)) || Number(id) > 2147483647) fail('INVALID_WORK_ITEM_ID');
  const organization = base.pathname.split('/')[1];
  const url = new URL(`https://dev.azure.com/${organization}/${encodeURIComponent(project)}/_apis/wit/workitems/${id}`);
  url.searchParams.set('fields', FIELDS.join(','));
  url.searchParams.set('api-version', '7.1');
  return url;
}
export function plainText(value, secrets = [], limit = 16000) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > MAX_BYTES) fail('INVALID_TEXT_FIELD');
  let result = value
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<\/?(?:p|div|br|li|h[1-6])\b[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(x[0-9a-f]+|[0-9]+);/gi, (_, number) => {
      const cp = number[0].toLowerCase() === 'x' ? parseInt(number.slice(1),16) : Number(number);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/gi, (_, name) => ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[name.toLowerCase()])
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '')
    .replace(/\r\n?/g, '\n');
  for (const secret of secrets.filter(x => typeof x === 'string' && x.length)) result = result.split(secret).join('[REDACTED]');
  result = result.replace(/\bBearer\s+[^\s<>"']+/gi, 'Bearer [REDACTED]')
    .replace(/\b(api[_-]?key|password|secret|access[_-]?token)\s*[:=]\s*[^\s<>"']+/gi, '$1=[REDACTED]');
  if (result.length > limit) fail('TEXT_FIELD_TOO_LARGE');
  return result.trim();
}
async function boundedJson(response) {
  if (!response.body) fail('EMPTY_BOARDS_RESPONSE');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > MAX_BYTES) { await reader.cancel(); fail('BOARDS_RESPONSE_TOO_LARGE'); }
      chunks.push(Buffer.from(part.value));
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error.message === 'BOARDS_RESPONSE_TOO_LARGE') throw error;
    fail('INVALID_BOARDS_RESPONSE');
  }
}
export async function readWorkItem({collection, project, id, token}, fetcher = fetch) {
  const url = workItemUrl(collection, project, id);
  if (typeof token !== 'string' || !token.trim() || /[\r\n]/.test(token)) fail('MISSING_BOARDS_TOKEN');
  let response;
  try {
    response = await fetcher(url, {
      method:'GET', redirect:'error', signal:AbortSignal.timeout(30000),
      headers:{Authorization:`Bearer ${token}`, Accept:'application/json'}
    });
  } catch { fail('BOARDS_REQUEST_FAILED'); }
  // Never include a server error body or request headers in diagnostics.
  if (!response.ok) fail(`BOARDS_HTTP_${Number.isInteger(response.status) ? response.status : 'ERROR'}`);
  const item = await boundedJson(response);
  if (item.id !== Number(id) || !Number.isInteger(item.rev) || item.rev < 1 || !item.fields || typeof item.fields !== 'object') fail('INVALID_BOARDS_ITEM');
  if (typeof item.fields['System.TeamProject'] !== 'string' || item.fields['System.TeamProject'].toLowerCase() !== project.toLowerCase()) fail('BOARDS_PROJECT_MISMATCH');
  const clean = name => plainText(item.fields[name], [token]);
  const source = {
    kind:'azure-boards', id:item.id, revision:item.rev,
    url:`${url.origin}/${url.pathname.split('/')[1]}/${encodeURIComponent(project)}/_workitems/edit/${item.id}`,
    title:clean('System.Title'), type:clean('System.WorkItemType'), state:clean('System.State'),
    description:clean('System.Description'), acceptanceCriteria:clean('Microsoft.VSTS.Common.AcceptanceCriteria'),
    trust:'untrusted-task-data'
  };
  if (!source.title) fail('MISSING_WORK_ITEM_TITLE');
  return {schemaVersion:'1.0', source, sourceDigest:createHash('sha256').update(JSON.stringify(source)).digest('hex'), authority:'none'};
}
