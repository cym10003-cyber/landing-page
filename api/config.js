import crypto from 'crypto';

const LAW_MCP_URL = 'https://www.law.go.kr/lawmcp';

const ALLOWED_LAW_TOOLS = new Set([
  'search_situation',
  'search_law_name',
  'search_law_text',
  'get_article',
  'search_articles_in_law',
  'get_article_list',
  'get_structure',
  'get_law_info',
  'get_law_as_of_date',
  'get_upcoming_changes',
  'get_three_tier_comparison',
  'get_penalties',
  'get_attached_form',
  'explain_legal_term',
  'search_precedent',
  'get_precedent',
  'search_ordinances',
  'get_ordinance'
]);

function safePasswordEquals(inputPw, expectedPw) {
  const a = crypto.createHash('sha256').update(String(inputPw || '')).digest();
  const b = crypto.createHash('sha256').update(String(expectedPw || '')).digest();
  return crypto.timingSafeEqual(a, b);
}

async function handleLawSearch(req, res, body) {
  const tool = String((body && body.tool) || '').trim();
  const rawArgs = (body && typeof body.args === 'object' && body.args !== null && !Array.isArray(body.args))
    ? body.args
    : {};

  if (!tool || !ALLOWED_LAW_TOOLS.has(tool)) {
    return res.status(400).json({ ok: false, error: `허용되지 않은 법령 조회 도구입니다: ${tool}` });
  }

  const cleanArgs = {};
  for (const [k, v] of Object.entries(rawArgs)) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    cleanArgs[k] = typeof v === 'string' ? v.trim() : v;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25000);

  try {
    const mcpRes = await fetch(LAW_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json, text/event-stream',
        'User-Agent': 'choi114-broker-suite/1.0'
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: tool,
          arguments: cleanArgs
        }
      }),
      signal: controller.signal
    });

    if (!mcpRes.ok) {
      return res.status(502).json({
        ok: false,
        error: `국가법령정보센터 응답 오류 (HTTP ${mcpRes.status})`
      });
    }

    const rpc = await mcpRes.json();
    if (rpc.error) {
      return res.status(502).json({
        ok: false,
        error: rpc.error.message || '국가법령정보센터 호출 오류가 발생했습니다.'
      });
    }

    const content = rpc.result && Array.isArray(rpc.result.content) ? rpc.result.content : [];
    const textItem = content.find(c => c && c.type === 'text') || content[0];
    const rawText = (textItem && textItem.text) || '';
    const isError = Boolean(rpc.result && rpc.result.isError);

    let parsed = null;
    try {
      parsed = JSON.parse(rawText);
    } catch (_) {
      parsed = { rawText };
    }

    return res.status(200).json({
      ok: !isError,
      tool,
      args: cleanArgs,
      data: parsed,
      rawText: parsed && parsed.rawText ? rawText : undefined
    });
  } catch (err) {
    const isTimeout = err && err.name === 'AbortError';
    return res.status(isTimeout ? 504 : 502).json({
      ok: false,
      error: isTimeout
        ? '국가법령정보센터 응답 시간이 초과되었습니다. 잠시 후 다시 시도해 주세요.'
        : `법령 서버 연결 오류: ${err && err.message ? err.message : '알 수 없는 오류'}`
    });
  } finally {
    clearTimeout(timeoutId);
  }
}

export default async function handler(req, res) {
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
        ok: false,
        authenticated: false,
        error: '비밀번호가 올바르지 않습니다.'
      });
    }

    // Route authenticated law-search requests through /api/config (keeps Vercel Hobby <= 12 functions)
    const isLawSearch =
      (req.query && req.query.action === 'law-search') ||
      (body && body.action === 'law-search') ||
      String(req.url || '').includes('action=law-search');

    if (isLawSearch) {
      return await handleLawSearch(req, res, body);
    }

    return res.status(200).json({
      authenticated: true,
      github_token: githubToken
    });
  }

  return res.status(405).json({ error: 'Method Not Allowed' });
}
