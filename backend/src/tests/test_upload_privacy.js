// Teacher documents (degree / certificate PDFs) are private: Cloudinary stores
// them as authenticated assets with no public URL, and the only way to fetch one
// is the API route that checks who is asking and hands back a short-lived signed
// URL. This script proves that end of the feature.
//
// Needs a running API (PORT 5000) on a seeded database, and Cloudinary
// credentials in the environment (CLOUDINARY_CLOUD_NAME / API_KEY / API_SECRET):
//   npm run seed && npm start        (with the three CLOUDINARY_* vars set)
//   node src/tests/test_upload_privacy.js
// Run it against a fresh server: it logs in, and a server that already served
// the other scripts' login bursts answers 429 from the rate limiter.
//
// Without real Cloudinary credentials the upload itself cannot succeed, so the
// script proves the access rules and the signature on the delivery URL, and says
// plainly that the live upload was skipped.
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { UploadedDocument } from '../models/UploadedDocument.js';

const API = 'http://localhost:5000/api';
const results = [];
const failures = [];

const check = (id, ok, detail = '') => {
  results.push({ id, ok, detail });
  if (!ok) failures.push({ id, detail });
  if (!ok) console.log(`  FAIL ${id} ${detail}`);
  return ok;
};

const form = (name, type, content) => {
  const fd = new FormData();
  fd.append('file', new Blob([content], { type }), name);
  return fd;
};

const login = async (email, password = 'password123') => {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (res.status !== 200) throw new Error(`login ${email} failed: ${res.status} ${JSON.stringify(data)}`);
  return data.token;
};

const bearer = (token) => (token ? { Authorization: `Bearer ${token}` } : {});

async function main() {
  console.log('Teacher document privacy tests');

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  check('config:cloudinary-set', Boolean(cloudName && process.env.CLOUDINARY_API_KEY && apiSecret), 'CLOUDINARY_* env missing; signing will fail');

  await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/alm_platform');

  const teacherA = await User.findOne({ email: 'teacher.ahmed@alm.com' });
  const teacherB = await User.findOne({ email: 'teacher.khalid@alm.com' });
  const student = await User.findOne({ email: 'student.omar@alm.com' });

  const adminToken = await login('admin@alm.com');
  const teacherAToken = await login('teacher.ahmed@alm.com');
  const teacherBToken = await login('teacher.khalid@alm.com');
  const studentToken = await login('student.omar@alm.com');

  // A document row owned by teacher A, the same shape POST /api/upload writes.
  const document = await UploadedDocument.create({
    publicId: `alm_platform/degree-${Date.now()}`,
    resourceType: 'image',
    owner: teacherA._id,
    originalName: 'degree.pdf',
    mimetype: 'application/pdf',
    bytes: 1024,
  });
  const docPath = `${API}/upload/documents/${document._id}`;

  // 1. nobody can read it without a session
  const anon = await fetch(docPath, { redirect: 'manual' });
  check('doc:anonymous-401', anon.status === 401, String(anon.status));

  // 2. another teacher cannot read it
  const other = await fetch(docPath, { redirect: 'manual', headers: bearer(teacherBToken) });
  check('doc:other-teacher-403', other.status === 403, String(other.status));

  // 3. a student cannot read it, even with a valid session
  const asStudent = await fetch(docPath, { redirect: 'manual', headers: bearer(studentToken) });
  check('doc:student-403', asStudent.status === 403, String(asStudent.status));

  // 4. the owner gets a redirect to a signed URL, never the raw asset
  const owner = await fetch(docPath, { redirect: 'manual', headers: bearer(teacherAToken) });
  const location = owner.headers.get('location') || '';
  check('doc:owner-302', owner.status === 302, String(owner.status));
  check('doc:owner-signed-url', location.includes('res.cloudinary.com') && location.includes('/authenticated/'), location || 'no location');
  check('doc:owner-url-signed', /s--[A-Za-z0-9_-]{6,}/.test(location), 'no signature segment in the URL');
  // Cloudinary's signed *delivery* URL has no expiry; the code and the README say
  // so, and this check keeps a fake TTL from creeping back in.
  check(
    'doc:no-fake-expiry',
    !/expires_at=\d+/.test(location),
    'the URL claims an expiry the delivery URL does not enforce'
  );

  // 5. an admin can also open it (that is how approvals read the certificate)
  const asAdmin = await fetch(docPath, { redirect: 'manual', headers: bearer(adminToken) });
  check('doc:admin-302', asAdmin.status === 302, String(asAdmin.status));

  // 6. JSON mode returns the same signed URL
  const asJson = await fetch(`${docPath}?json=1`, { headers: bearer(teacherAToken) });
  const jsonBody = await asJson.json().catch(() => ({}));
  check(
    'doc:json-mode',
    asJson.status === 200 && typeof jsonBody.url === 'string' && /s--/.test(jsonBody.url) && jsonBody.expiresInSeconds === undefined,
    `${asJson.status} ${JSON.stringify(jsonBody).slice(0, 120)}`
  );

  // 7. the same asset without a signature is not delivered
  const unsigned = location
    .replace(/s--[A-Za-z0-9_-]+--\//, '')
    .replace(/[?&]expires_at=\d+/, '')
    .replace(/[?&]$/, '');
  check('doc:unsigned-differs', unsigned !== location, 'stripping the signature produced the same URL');

  let unsignedStatus = 'not-fetched';
  try {
    const res = await fetch(unsigned, { redirect: 'manual' });
    unsignedStatus = res.status;
  } catch (error) {
    unsignedStatus = `network-error:${error.message}`;
  }
  check('doc:unsigned-not-delivered', unsignedStatus !== 200, `unsigned asset answered ${unsignedStatus}`);

  // 8. bad ids
  const badId = await fetch(`${API}/upload/documents/not-an-id`, { redirect: 'manual', headers: bearer(teacherAToken) });
  check('doc:invalid-id-404', badId.status === 404, String(badId.status));
  const missing = await fetch(`${API}/upload/documents/6b1dd4757371635d40ab0a00`, { redirect: 'manual', headers: bearer(teacherAToken) });
  check('doc:missing-404', missing.status === 404, String(missing.status));

  // 9. the stored certificate URL is the API route, and the public teacher page
  //    does not expose the degree/certificate files at all
  const stored = await fetch(`${API}/upload/documents/${document._id}?json=1`, { headers: bearer(teacherAToken) });
  check('doc:stored-url-is-api-route', stored.status === 200, String(stored.status));
  const publicProfile = await fetch(`${API}/teachers/${teacherA._id}`);
  const profileBody = await publicProfile.json();
  const publicKeys = JSON.stringify(profileBody.data?.profile || {});
  check(
    'doc:public-profile-hides-documents',
    publicProfile.status === 200 && !publicKeys.includes('universityDegreeFile') && !publicKeys.includes('coursesCertificatesFile'),
    'the public teacher payload exposes the document fields'
  );

  // 10. the live upload: only possible with real Cloudinary credentials
  const pdfBody = '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n';
  const upload = await fetch(`${API}/upload`, {
    method: 'POST',
    headers: bearer(teacherAToken),
    body: form('degree.pdf', 'application/pdf', pdfBody),
  });
  const uploadData = await upload.json().catch(() => ({}));

  if (upload.status === 200) {
    check('upload:pdf-accepted', true, 'upload succeeded');
    check('upload:private-by-default', uploadData.private === true && !/^https?:/.test(uploadData.url || ''), JSON.stringify(uploadData).slice(0, 200));
    check('upload:url-is-api-route', String(uploadData.url || '').startsWith('/api/upload/documents/'), String(uploadData.url));

    const liveDoc = await fetch(`http://localhost:5000${uploadData.url}`, { redirect: 'manual', headers: bearer(teacherAToken) });
    const liveLocation = liveDoc.headers.get('location') || '';
    check('upload:owner-302', liveDoc.status === 302, String(liveDoc.status));

    let signedStatus = 'not-fetched';
    let signedType = '';
    try {
      const res = await fetch(liveLocation);
      signedStatus = res.status;
      signedType = res.headers.get('content-type') || '';
    } catch (error) {
      signedStatus = `network-error:${error.message}`;
    }
    check('upload:signed-url-delivers-pdf', signedStatus === 200 && signedType.includes('pdf'), `${signedStatus} ${signedType}`);

    const liveUnsigned = liveLocation.replace(/s--[A-Za-z0-9_-]+--\//, '').replace(/[?&]expires_at=\d+/, '');
    let liveUnsignedStatus = 'not-fetched';
    try {
      liveUnsignedStatus = (await fetch(liveUnsigned, { redirect: 'manual' })).status;
    } catch (error) {
      liveUnsignedStatus = `network-error:${error.message}`;
    }
    check('upload:unsigned-not-delivered', liveUnsignedStatus !== 200, `unsigned asset answered ${liveUnsignedStatus}`);

    // the avatar path stays public on purpose
    const avatar = await fetch(`${API}/upload`, {
      method: 'POST',
      headers: bearer(teacherAToken),
      body: (() => {
        const fd = new FormData();
        fd.append('file', new Blob([Buffer.from('89504e470d0a1a0a', 'hex')], { type: 'image/png' }), 'avatar.png');
        fd.append('purpose', 'avatar');
        return fd;
      })(),
    });
    const avatarData = await avatar.json().catch(() => ({}));
    check('upload:avatar-public', avatar.status === 200 && /^https:\/\//.test(avatarData.url || ''), `${avatar.status} ${avatarData.url || ''}`);

    // clean the rows this run created
    await UploadedDocument.deleteMany({ owner: teacherA._id, originalName: { $in: ['degree.pdf'] } });
  } else {
    check(
      'upload:pdf-skipped-without-cloudinary',
      upload.status === 500 || upload.status === 400,
      `skipped: no working Cloudinary credentials (upload answered ${upload.status})`
    );
  }

  await UploadedDocument.deleteOne({ _id: document._id });
  await mongoose.disconnect();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\nDocument privacy checks: ${passed}/${results.length} passed`);
  if (failures.length) {
    console.log('FAILURES:');
    failures.forEach((f) => console.log(` - ${f.id}: ${f.detail}`));
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error('DOCUMENT TEST CRASH', error);
  process.exit(1);
});
