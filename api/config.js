import crypto from 'crypto';

function safePasswordEquals(inputPw, expectedPw) {
  const a = crypto.createHash('sha256').update(String(inputPw || '')).digest();
  const b = crypto.createHash('sha256').update(String(expectedPw || '')).digest();
  return crypto.timingSafeEqual(a, b);
}

export default function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Admin-Password');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  const expectedPw = (process.env.ADMIN_PASSWORD || 'choi!!@@').trim();
  const githubToken = (process.env.GITHUB_TOKEN || '').trim();

  if (req.method === 'GET') {
    // Never expose github_token or admin_password on unauthenticated GET requests
    return res.status(200).json({
      authRequired: true,
      configured: Boolean(githubToken)
    });
  }

  if (req.method === 'POST') {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }
    const provided = String((body && body.password) || req.headers['x-admin-password'] || '').trim();
    if (!provided || !safePasswordEquals(provided, expectedPw)) {
      return res.status(401).json({
        authenticated: false,
        error: '비밀번호가 올바르지 않습니다.'
      });
    }
    return res.status(200).json({
      authenticated: true,
      github_token: githubToken
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
