const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');

function env(name) {
  const v = process.env[name];
  return v != null ? String(v).trim() : '';
}

function isR2Configured() {
  return !!(env('R2_ENDPOINT') && env('R2_ACCESS_KEY_ID') && env('R2_SECRET_ACCESS_KEY') && env('R2_BUCKET'));
}

function getR2Bucket() {
  return env('R2_BUCKET');
}

function toAmzDate(d) {
  return d.toISOString().replace(/[:-]|\.\d{3}/g, '');
}

function toDateStamp(amzDate) {
  return amzDate.slice(0, 8);
}

function hmac(key, data, encoding) {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest(encoding);
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function sha256FileHex(filePath) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const s = fs.createReadStream(filePath);
    s.on('error', reject);
    s.on('data', (d) => h.update(d));
    s.on('end', () => resolve(h.digest('hex')));
  });
}

function getSigningKey(secretAccessKey, dateStamp, region, service) {
  const kDate = hmac('AWS4' + secretAccessKey, dateStamp);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, service);
  return hmac(kService, 'aws4_request');
}

function encodePathSegments(key) {
  return String(key || '')
    .split('/')
    .map(s => encodeURIComponent(s).replace(/[!'()*]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()))
    .join('/');
}

function buildSignedHeaders({ method, url, contentType, bodyHash, contentLength }) {
  const accessKeyId = env('R2_ACCESS_KEY_ID');
  const secretAccessKey = env('R2_SECRET_ACCESS_KEY');
  const region = 'auto';
  const service = 's3';

  const now = new Date();
  const amzDate = toAmzDate(now);
  const dateStamp = toDateStamp(amzDate);

  const u = new URL(url);
  const host = u.host;
  const canonicalUri = u.pathname;
  const canonicalQuery = u.search ? u.search.slice(1) : '';

  const headers = {
    host,
    'content-type': contentType || 'application/pdf',
    'x-amz-date': amzDate,
    'x-amz-content-sha256': bodyHash,
  };
  if (contentLength != null) headers['content-length'] = String(contentLength);

  const signedHeaderKeys = Object.keys(headers).sort();
  const canonicalHeaders = signedHeaderKeys.map(k => `${k}:${String(headers[k]).trim()}\n`).join('');
  const signedHeaders = signedHeaderKeys.join(';');

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    bodyHash,
  ].join('\n');

  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest, 'utf8').digest('hex'),
  ].join('\n');

  const signingKey = getSigningKey(secretAccessKey, dateStamp, region, service);
  const signature = crypto.createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  return {
    'Content-Type': headers['content-type'],
    ...(contentLength != null ? { 'Content-Length': String(contentLength) } : {}),
    'x-amz-date': amzDate,
    'x-amz-content-sha256': bodyHash,
    Authorization: authorization,
  };
}

async function uploadPdfFromPath({ key, filePath, contentType }) {
  if (!isR2Configured()) throw new Error('R2 is not configured.');
  const endpoint = env('R2_ENDPOINT').replace(/\/+$/, '');
  const bucket = getR2Bucket();
  const url = `${endpoint}/${encodeURIComponent(bucket)}/${encodePathSegments(key)}`;
  const stat = fs.statSync(filePath);
  const contentLength = stat.size;
  const bodyHash = await sha256FileHex(filePath);
  const headers = buildSignedHeaders({ method: 'PUT', url, contentType: contentType || 'application/pdf', bodyHash, contentLength });
  const res = await fetch(url, { method: 'PUT', headers, body: fs.createReadStream(filePath), duplex: 'half' });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`R2 upload failed (${res.status}): ${text || 'unknown'}`);
  }
  return { bucket, key };
}

async function getObjectStream({ key }) {
  if (!isR2Configured()) throw new Error('R2 is not configured.');
  const endpoint = env('R2_ENDPOINT').replace(/\/+$/, '');
  const bucket = getR2Bucket();
  const url = `${endpoint}/${encodeURIComponent(bucket)}/${encodePathSegments(key)}`;
  const bodyHash = 'UNSIGNED-PAYLOAD';
  const headers = buildSignedHeaders({ method: 'GET', url, contentType: 'application/pdf', bodyHash });
  const res = await fetch(url, { method: 'GET', headers });
  if (!res.ok) return null;
  if (!res.body) return null;
  return Readable.fromWeb(res.body);
}

function makePdfKey({ userId, documentId, originalName }) {
  const safeName = String(originalName || 'document.pdf')
    .replace(/[^\w.\- ()]/g, '_')
    .slice(0, 140) || 'document.pdf';
  const ext = path.extname(safeName) || '.pdf';
  const base = path.basename(safeName, ext);
  return `users/${String(userId || 'anonymous')}/pdfs/${String(documentId)}/${base}${ext}`;
}

module.exports = {
  isR2Configured,
  getR2Bucket,
  uploadPdfFromPath,
  getObjectStream,
  makePdfKey,
};
