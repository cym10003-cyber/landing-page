console.log("Antigravity db.js version: 20261208_v284");
// Force clear localStorage posts cache if version changes to flush stale client isPrivate cache
const APP_VERSION = "20261208_v284";
const ADMIN_SESSION_PW_KEY = 'choi_admin_pw_v1';
const ADMIN_SESSION_TOKEN_KEY = 'choi_admin_token_v1';

if (localStorage.getItem('app_version') !== APP_VERSION) {
  try {
    localStorage.removeItem('posts_cache');
    localStorage.removeItem('posts_lite_cache');
    localStorage.removeItem('choi_briefings_cache');
    localStorage.removeItem('isAdmin');
    localStorage.setItem('app_version', APP_VERSION);
  } catch (e) {}
}
let _config = null;
let _cachedPosts = null;
let _cachedPostsAt = 0;
let _postsInFlight = null;
let _cachedLitePosts = null;
let _cachedLitePostsAt = 0;
let _litePostsInFlight = null;

function safeWritePostsCache(postsArr) {
  _cachedPosts = postsArr;
  _cachedPostsAt = Date.now();
  try {
    localStorage.setItem('posts_cache', JSON.stringify(postsArr));
  } catch (e) {
    // Prevent QuotaExceededError (5MB localStorage limit) from ever aborting GitHub CRUD saves
    try { localStorage.removeItem('posts_cache'); } catch (_) {}
  }
}

function getStoredAdminPassword() {
  try { return sessionStorage.getItem(ADMIN_SESSION_PW_KEY) || ''; } catch (e) { return ''; }
}
window.getStoredAdminPassword = getStoredAdminPassword;

function hasVerifiedAdminSession() {
  try {
    return sessionStorage.getItem('isAdmin') === 'true' && Boolean(sessionStorage.getItem(ADMIN_SESSION_PW_KEY));
  } catch (e) {
    return false;
  }
}
window.hasVerifiedAdminSession = hasVerifiedAdminSession;

function getAdminAuthHeaders() {
  const pw = getStoredAdminPassword();
  return pw ? { 'X-Admin-Password': pw } : {};
}
window.getAdminAuthHeaders = getAdminAuthHeaders;

async function authenticateAdmin(password) {
  const cleanPw = String(password || '').trim();
  if (!cleanPw) return { ok: false, error: '비밀번호를 입력해 주세요.' };
  try {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: cleanPw }),
      cache: 'no-store'
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data && data.authenticated) {
      const tok = String(data.github_token || '').replace(/\s+/g, '').trim();
      try {
        sessionStorage.setItem('isAdmin', 'true');
        sessionStorage.setItem(ADMIN_SESSION_PW_KEY, cleanPw);
        if (tok) sessionStorage.setItem(ADMIN_SESSION_TOKEN_KEY, tok);
        localStorage.removeItem('isAdmin');
      } catch (e) {}
      _config = {
        github_token: tok,
        github_owner: 'cym10003-cyber',
        github_repo: 'landing-page-assets',
        data_file_path: 'data/posts.json'
      };
      return { ok: true };
    }
    return { ok: false, error: (data && data.error) || '비밀번호가 올바르지 않습니다.' };
  } catch (e) {
    return { ok: false, error: '인증 서버 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.' };
  }
}
window.authenticateAdmin = authenticateAdmin;

function logoutAdmin() {
  _config = null;
  try {
    sessionStorage.removeItem('isAdmin');
    sessionStorage.removeItem(ADMIN_SESSION_PW_KEY);
    sessionStorage.removeItem(ADMIN_SESSION_TOKEN_KEY);
    localStorage.removeItem('isAdmin');
  } catch (e) {}
}
window.logoutAdmin = logoutAdmin;

async function loadConfig() {
  if (_config && _config.github_token) return _config;
  let token = '';
  try { token = String(sessionStorage.getItem(ADMIN_SESSION_TOKEN_KEY) || '').trim(); } catch (e) {}

  // If password is verified in current session but token not cached yet, hydrate securely via POST /api/config
  if (!token) {
    const pw = getStoredAdminPassword();
    if (pw) {
      try {
        const r = await fetch('/api/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: pw }),
          cache: 'no-store'
        });
        if (r.ok) {
          const data = await r.json();
          if (data && data.authenticated && data.github_token) {
            token = String(data.github_token).replace(/\s+/g, '').trim();
            try { sessionStorage.setItem(ADMIN_SESSION_TOKEN_KEY, token); } catch (_) {}
          }
        }
      } catch (e) {}
    }
  }

  _config = {
    github_token: token.replace(/\s+/g, '').trim(),
    github_owner: 'cym10003-cyber',
    github_repo: 'landing-page-assets',
    data_file_path: 'data/posts.json'
  };
  return _config;
}

function isAdmin() {
  return hasVerifiedAdminSession();
}

// Shared helper: close mobile drawer cleanly whenever a modal (Calculator / Lead Form) opens from inside the drawer
function closePublicMobileDrawer() {
  try {
    const drawer = document.getElementById('mobile-drawer');
    if (drawer) drawer.classList.add('hidden');
    document.body.style.overflow = '';
  } catch (_) {}
}
window.closePublicMobileDrawer = closePublicMobileDrawer;

// Shared CORS-safe image DataURL loader (direct CORS first -> automatic /api/briefing?action=img_proxy fallback)
// Reused by briefing-pptx.js, reels-studio.js, and cardnews-generator.js with 0 extra serverless functions.
async function fetchCorsSafeImageDataUrl(url, maxPx = 1280) {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) return null;
  if (/^data:image\//i.test(cleanUrl)) return cleanUrl;

  const tryFetchBlobAsDataUrl = async (targetUrl) => {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 9000);
    try {
      const resp = await fetch(targetUrl, { mode: 'cors', cache: 'force-cache', signal: ctrl.signal });
      if (!resp.ok) return null;
      const blob = await resp.blob();
      if (!blob || !blob.size) return null;
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
      if (!dataUrl || !maxPx) return dataUrl;
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          try {
            const ratio = Math.min(1, maxPx / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            if (ratio >= 1 && /^data:image\/(jpeg|jpg|png|webp)/i.test(dataUrl)) {
              resolve(dataUrl);
              return;
            }
            const cw = Math.max(1, Math.round((img.naturalWidth || 1) * ratio));
            const ch = Math.max(1, Math.round((img.naturalHeight || 1) * ratio));
            const cv = document.createElement('canvas');
            cv.width = cw;
            cv.height = ch;
            const ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            resolve(cv.toDataURL('image/jpeg', 0.88));
          } catch (_) {
            resolve(dataUrl);
          }
        };
        img.onerror = () => resolve(dataUrl);
        img.src = dataUrl;
      });
    } catch (_) {
      return null;
    } finally {
      clearTimeout(tid);
    }
  };

  const direct = await tryFetchBlobAsDataUrl(cleanUrl);
  if (direct) return direct;
  if (/^https?:\/\//i.test(cleanUrl)) {
    return await tryFetchBlobAsDataUrl(`/api/briefing?action=img_proxy&url=${encodeURIComponent(cleanUrl)}`);
  }
  return null;
}
window.fetchCorsSafeImageDataUrl = fetchCorsSafeImageDataUrl;

function requireAdmin() {
  if (!hasVerifiedAdminSession()) {
    const nextUrl = (window.location.pathname || '') + (window.location.search || '');
    window.location.href = nextUrl && !nextUrl.includes('admin.html')
      ? `admin.html?next=${encodeURIComponent(nextUrl)}`
      : 'admin.html';
  }
}

function base64ToUtf8(b64Str) {
  try {
    const cleanB64 = b64Str.replace(/[\r\n\s]/g, '');
    const binary = atob(cleanB64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch (e) {
    return null;
  }
}

function parseKoreanPriceToWonClient(rawVal) {
  if (!rawVal) return 0;
  const s = String(rawVal).replace(/,/g, '').trim();
  if (/협의|문의|별도/.test(s) && !/\d/.test(s)) return 0;
  if (!/[억천만]/.test(s) && /원/.test(s)) {
    const mWon = s.match(/([0-9]+(?:\.[0-9]+)?)\s*원/);
    if (mWon) return Math.round(parseFloat(mWon[1]));
  }
  let totalManwon = 0;
  const eokMatch = s.match(/([0-9]+(?:\.[0-9]+)?)\s*억/);
  let rest = s;
  if (eokMatch) {
    totalManwon += parseFloat(eokMatch[1]) * 10000;
    rest = s.slice(s.indexOf(eokMatch[0]) + eokMatch[0].length);
  }
  const cheonMatch = rest.match(/([0-9]+(?:\.[0-9]+)?)\s*천/);
  if (cheonMatch) {
    totalManwon += parseFloat(cheonMatch[1]) * 1000;
    rest = rest.slice(rest.indexOf(cheonMatch[0]) + cheonMatch[0].length);
  }
  const manMatch = rest.match(/([0-9]+(?:\.[0-9]+)?)\s*만/);
  if (manMatch) {
    totalManwon += parseFloat(manMatch[1]);
  } else {
    const pureNum = rest.match(/([0-9]+(?:\.[0-9]+)?)/);
    if (pureNum) {
      const n = parseFloat(pureNum[1]);
      if (eokMatch && n > 0 && n < 10000) totalManwon += n;
      else if (!eokMatch && !cheonMatch) totalManwon += n;
    }
  }
  return Math.round(totalManwon * 10000);
}

function formatCompactPriceClient(v) {
  return String(v || '')
    .replace(/부가세\s*별도/gi, '')
    .replace(/부가세\s*포함/gi, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/만원/g, '만')
    .replace(/억원/g, '억')
    .replace(/원/g, '')
    .replace(/\b(\d+)0000만/g, '$1억')
    .replace(/\b(\d)000만/g, '$1천')
    .replace(/\s+/g, '')
    .trim();
}

function ensurePostMeta(post) {
  if (!post || typeof post !== 'object') return {};
  if (post._meta && post._meta._enriched) return post._meta;
  if (post._meta && (post._meta.rentWon > 0 || post._meta.saleWon > 0 || post._meta.priceText)) {
    return post._meta;
  }
  const rawContent = String(post.content || '').normalize('NFC').replace(/<style[\s\S]*?<\/style>/gi, '');
  const content = rawContent
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ');
  const specBlock = content.split(/주요\s*중개\s*이력|개업공인중개사/)[0] || content;
  const title = String(post.title || '').normalize('NFC').trim();
  const address = String(post.address || '').normalize('NFC').trim();
  const fullHint = `${address} ${title} ${specBlock.slice(0, 350)}`;

  const mDep = specBlock.match(/보증금\s*[:：]\s*([^\n]+)/);
  const deposit = mDep ? mDep[1].trim() : '';
  const mRent = specBlock.match(/월세\s*[:：]\s*([^\n]+)/);
  const rent = mRent ? mRent[1].trim() : '';
  const mSale = specBlock.match(/매매가(?:격)?\s*[:：]\s*([^\n]+)/);
  const sale = mSale ? mSale[1].trim() : '';
  const mMgmt = specBlock.match(/(?:공용)?관리비\s*[:：]\s*([^\n]+)/);
  const mgmt = mMgmt ? mMgmt[1].trim() : '';
  const mParking = specBlock.match(/주차\s*[:：]\s*([^\n]+)/);
  const parking = mParking ? mParking[1].trim() : '';
  const mFloor = specBlock.match(/해당\s*층수?\s*[:：]\s*([^\n]+)/);
  const floor = mFloor ? mFloor[1].trim() : '';

  const depositWon = parseKoreanPriceToWonClient(deposit);
  const rentWon = parseKoreanPriceToWonClient(rent);
  const saleWon = parseKoreanPriceToWonClient(sale);
  const isSale = Boolean(saleWon > 0 || sale || /거래형태\s*[:：]\s*매매/.test(specBlock) || (/매매/.test(title) && !rentWon));
  const isNoPremium = /무권리|권리금\s*(?:없음|0\b)/.test(`${title} ${specBlock}`);

  let pyeong = 0;
  const mArea = specBlock.match(/(?:전용면적|면적|평수|연면적|대지면적)\s*[:：]\s*([^\n]+)/);
  if (mArea) {
    const pm = mArea[1].match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
    const sm = mArea[1].match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
    if (pm) pyeong = parseFloat(pm[1]) || 0;
    else if (sm) pyeong = Math.round((parseFloat(sm[1]) / 3.30578) * 100) / 100;
  }
  if (!pyeong) {
    const tpm = title.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
    if (tpm) pyeong = parseFloat(tpm[1]) || 0;
  }

  const mGu = fullHint.match(/((?:수성|달서|중|동|서|남|북)구|(?:달성|군위|칠곡)군|경산시?)/);
  const gu = mGu ? (mGu[1] === '경산' ? '경산시' : mGu[1]) : '';
  const mDong = fullHint.match(/([가-힣]+(?:동\d가|로\d가|동|읍|면))/);
  const dong = mDong ? mDong[1] : '';

  const compactDep = formatCompactPriceClient(deposit);
  const compactRent = formatCompactPriceClient(rent);
  const compactSale = formatCompactPriceClient(sale);
  const priceParts = [];
  if (deposit && !isSale) priceParts.push(compactDep === '0' ? '무보증(0원)' : `보증금 ${compactDep}`);
  if (rent && !isSale) priceParts.push(`월 ${compactRent}`);
  if (sale) priceParts.push(`매매가 ${compactSale}`);
  const priceText = priceParts.join(' / ');

  const specParts = [];
  if (pyeong > 0) specParts.push(`약 ${Math.round(pyeong * 10) / 10}평`);
  if (floor) specParts.push(floor.replace(/지상\s*/g, '').trim());
  const specText = specParts.join(' · ');

  const mNo = `${title}\n${specBlock}`.match(/매물\s*번호\s*[:：]?\s*(\d+)/);
  const propNo = mNo ? mNo[1] : (typeof getPropertyDisplayNumber === 'function' ? String(getPropertyDisplayNumber(post)) : String(post.id || '').slice(-4));

  const built = Object.assign({}, post._meta || {}, {
    propNo,
    gu,
    dong,
    deposit,
    rent,
    salePrice: sale,
    mgmt,
    depositWon,
    rentWon,
    saleWon,
    pyeong,
    floor,
    isSale,
    isNoPremium,
    parking,
    priceText,
    specText,
    _enriched: true
  });
  post._meta = built;
  return built;
}
if (typeof window !== 'undefined') window.ensurePostMeta = ensurePostMeta;

async function getPosts(options = {}) {
  const force = Boolean(options && options.force);
  const lite = Boolean(options && options.lite);

  // Fast lightweight Edge-cached index (~90KB gzipped vs 2.54MB full posts.json) for public mobile listing & map pages
  if (lite && !hasVerifiedAdminSession()) {
    if (!force && Array.isArray(_cachedLitePosts) && _cachedLitePosts.length > 0 && (Date.now() - _cachedLitePostsAt < 15000)) {
      return _cachedLitePosts;
    }
    if (!force && _litePostsInFlight) {
      return _litePostsInFlight;
    }
    const runLiteFetch = async () => {
      try {
        const res = await fetch('/api/news-detail?mode=list', { cache: 'default' });
        if (res.ok) {
          const list = await res.json();
          if (Array.isArray(list) && list.length > 0) {
            _cachedLitePosts = list;
            _cachedLitePostsAt = Date.now();
            try { localStorage.setItem('posts_lite_cache', JSON.stringify(list)); } catch (_) {}
            return list;
          }
        }
      } catch (e) {}
      // Seamless fallback to full getPosts() if lightweight endpoint is unavailable
      return getPosts({ force });
    };
    _litePostsInFlight = runLiteFetch();
    try {
      return await _litePostsInFlight;
    } finally {
      _litePostsInFlight = null;
    }
  }

  // Deduplicate simultaneous calls (e.g., admin dashboard tabs loading together) & reuse fresh 5s memory cache
  if (!force && Array.isArray(_cachedPosts) && _cachedPosts.length > 0 && (Date.now() - _cachedPostsAt < 5000)) {
    return _cachedPosts;
  }
  if (!force && _postsInFlight) {
    return _postsInFlight;
  }

  const runFetch = async () => {
    const adminMode = hasVerifiedAdminSession();
    let githubOwner = 'cym10003-cyber';
    let githubRepo = 'landing-page-assets';
    let dataFilePath = 'data/posts.json';
    let githubToken = '';

    if (adminMode) {
      const config = await loadConfig();
      githubOwner = config.github_owner || githubOwner;
      githubRepo = config.github_repo || githubRepo;
      dataFilePath = config.data_file_path || dataFilePath;
      githubToken = config.github_token || '';
    }

    let cachedPosts = [];
    try {
      const cached = localStorage.getItem('posts_cache');
      if (cached) cachedPosts = JSON.parse(cached);
    } catch(e) {}

    let remotePosts = null;
    const candidateRepos = [...new Set([githubRepo, 'landing-page-assets', 'landing-page'].filter(Boolean))];

    // Tier 1 (Admin only): GitHub REST API with raw media type (supports up to 100MB, 0s CDN delay for admin edits)
    if (adminMode && githubToken && githubOwner) {
      for (const repoName of candidateRepos) {
        if (remotePosts) break;
        try {
          const url = `https://api.github.com/repos/${githubOwner}/${repoName}/contents/${dataFilePath}?t=${Date.now()}`;
          const headers = {
            'Accept': 'application/vnd.github.raw',
            'Authorization': `token ${githubToken}`
          };
          const res = await fetch(url, { headers, cache: 'no-store' });
          if (res.ok) {
            remotePosts = await res.json();
          }
        } catch (e) {
          console.warn(`GitHub REST raw API fetch failed (${repoName}), trying fallback:`, e);
        }
      }
    }

    // Tier 2 (All visitors, Googlebot, Naverbot — public repo requires NO token or /api/config call!)
    if (!remotePosts && githubOwner) {
      const cacheBust = adminMode ? `${Date.now()}&r=${Math.random()}` : `${Math.floor(Date.now() / 60000)}`;
      for (const repoName of candidateRepos) {
        if (remotePosts) break;
        try {
          const rawUrl = `https://raw.githubusercontent.com/${githubOwner}/${repoName}/main/${dataFilePath}?t=${cacheBust}`;
          const rawRes = await fetch(rawUrl, { cache: 'no-store' });
          if (rawRes.ok) {
            remotePosts = await rawRes.json();
          }
        } catch (e) {
          console.warn(`Raw GitHub fetch failed (${repoName}):`, e);
        }
      }
    }

    // Tier 3: Local file fallback
    if (!remotePosts) {
      try {
        const filePath = dataFilePath.startsWith('/') ? dataFilePath : '/' + dataFilePath;
        const res = await fetch(filePath + '?t=' + Date.now());
        if (res.ok) {
          remotePosts = await res.json();
        }
      } catch (e) {}
    }

    if (remotePosts && Array.isArray(remotePosts)) {
      // Exclude locally deleted posts in last 30 min
      try {
        let deletedList = JSON.parse(localStorage.getItem('deleted_post_ids') || '[]');
        const nowTime = Date.now();
        deletedList = deletedList.filter(item => nowTime - item.time < 1800000);
        const deletedSet = new Set(deletedList.map(item => String(item.id)));
        if (deletedSet.size > 0) {
          remotePosts = remotePosts.filter(rp => !deletedSet.has(String(rp.id)));
        }
      } catch(e) {}

      // Only merge very recent local admin edits (within 30 min) so CDN propagation never flickers for the broker,
      // while NEVER allowing stale localStorage caches on other devices/customers to overwrite server isPrivate/post truth!
      if (isAdmin()) {
        let latestSaved = null;
        try {
          const ls = localStorage.getItem('latest_saved_post');
          if (ls) latestSaved = JSON.parse(ls);
        } catch(e) {}

        const now = Date.now();
        const cachedMap = new Map();

        if (Array.isArray(cachedPosts)) {
          for (let cp of cachedPosts) {
            if (cp && cp.id) cachedMap.set(String(cp.id), cp);
          }
        }
        if (latestSaved && latestSaved.id) {
          cachedMap.set(String(latestSaved.id), latestSaved);
        }

        for (let [cpId, cp] of cachedMap.entries()) {
          const idx = remotePosts.findIndex(rp => String(rp.id) === cpId);
          if (idx !== -1) {
            const remoteUpdatedAt = Number(remotePosts[idx].updatedAt || 0);
            const localUpdatedAt = Number(cp.updatedAt || 0);
            if (latestSaved && String(latestSaved.id) === cpId && localUpdatedAt > remoteUpdatedAt && (now - localUpdatedAt < 1800000)) {
              remotePosts[idx] = { ...remotePosts[idx], ...latestSaved };
            } else if (localUpdatedAt > remoteUpdatedAt && (now - localUpdatedAt < 1800000)) {
              remotePosts[idx] = { ...remotePosts[idx], ...cp };
            }
          } else {
            // Brand new post created locally by admin in last 30 min
            const postAge = now - Number(cp.id);
            if (!isNaN(postAge) && postAge < 1800000) {
              remotePosts.unshift(cp);
            }
          }
        }
      }

      safeWritePostsCache(remotePosts);
      return remotePosts;
    }

    if (cachedPosts.length > 0) {
      _cachedPosts = cachedPosts;
      _cachedPostsAt = Date.now();
      return _cachedPosts;
    }

    _cachedPosts = [];
    return [];
  };

  _postsInFlight = runFetch();
  try {
    const result = await _postsInFlight;
    if (lite && Array.isArray(result)) {
      for (let i = 0; i < result.length; i++) ensurePostMeta(result[i]);
    }
    return result;
  } finally {
    _postsInFlight = null;
  }
}

function utf8ToBase64(str) {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i += 8192) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + 8192, len)));
    }
    return btoa(binary);
  } catch(e) {
    return btoa(unescape(encodeURIComponent(str)));
  }
}

async function commitPostsToGithub(config, mutatorFn, commitMessage) {
  const hasGit = config.github_token && config.github_owner && config.github_repo;
  if (!hasGit) {
    const localPosts = await getPosts({ force: true });
    const result = mutatorFn(Array.isArray(localPosts) ? localPosts.map(p => ({ ...p })) : []);
    safeWritePostsCache(result.posts);
    return { ...result, savedToGit: false };
  }

  const url = `https://api.github.com/repos/${config.github_owner}/${config.github_repo}/contents/${config.data_file_path}`;
  const metaHeaders = {
    'Accept': 'application/vnd.github.v3+json',
    'Authorization': `token ${config.github_token}`
  };
  const rawHeaders = {
    'Accept': 'application/vnd.github.raw',
    'Authorization': `token ${config.github_token}`
  };

  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      // Fetch fresh remote posts & file SHA on every attempt so concurrent edits from another device never overwrite each other
      let basePosts = null;
      try {
        const rawRes = await fetch(`${url}?t=${Date.now()}&a=${attempt}`, { headers: rawHeaders, cache: 'no-store' });
        if (rawRes.ok) {
          const parsed = await rawRes.json();
          if (Array.isArray(parsed)) basePosts = parsed;
        }
      } catch (_) {}
      if (!basePosts) {
        const fallback = await getPosts({ force: attempt > 1 });
        basePosts = Array.isArray(fallback) ? fallback.map(p => ({ ...p })) : [];
      }

      const result = mutatorFn(basePosts);
      if (result && result.skipCommit) {
        return { ...result, savedToGit: false };
      }
      const postsStr = JSON.stringify(result.posts, null, 2);

      let sha = null;
      const getRes = await fetch(`${url}?t=${Date.now()}&s=${attempt}`, { headers: metaHeaders, cache: 'no-store' });
      if (getRes.ok) {
        const getData = await getRes.json();
        if (!Array.isArray(getData) && getData.sha) sha = getData.sha;
      } else if (getRes.status !== 404) {
        throw new Error(`GitHub 메타데이터 조회 실패 (HTTP ${getRes.status})`);
      }

      const bodyObj = {
        message: commitMessage,
        content: utf8ToBase64(postsStr),
        branch: 'main'
      };
      if (sha) bodyObj.sha = sha;

      const putRes = await fetch(url, {
        method: 'PUT',
        headers: { ...metaHeaders, 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyObj)
      });

      if (putRes.ok) {
        safeWritePostsCache(result.posts);
        return { ...result, savedToGit: true };
      }

      const errorMsg = typeof putRes.text === 'function' ? await putRes.text().catch(() => '') : '';
      lastErr = new Error(`GitHub 저장 실패 (HTTP ${putRes.status}): ${errorMsg.slice(0, 180)}`);
      if ((putRes.status === 409 || putRes.status === 422 || putRes.status >= 500) && attempt < 3) {
        await new Promise(r => setTimeout(r, 450 * attempt));
        continue;
      }
      break;
    } catch (err) {
      lastErr = err;
      if (err && err.noRetry) break;
      if (attempt < 3) {
        await new Promise(r => setTimeout(r, 450 * attempt));
      }
    }
  }

  throw lastErr || new Error('GitHub 저장에 실패했습니다. 네트워크 상태를 확인 후 다시 시도해 주세요.');
}

// =========================================================================
// 📍 대구·경북 표준 행정주소 정규화 유틸 (시/도 + 구/군 + 법정동/읍/면)
// =========================================================================
const DAEGU_GU_SET = new Set(['중구', '동구', '서구', '남구', '북구', '수성구', '달서구', '달성군', '군위군']);
const GYEONGBUK_SIGUN_SET = new Set([
  '경산시', '칠곡군', '구미시', '포항시', '경주시', '영천시', '김천시', '안동시', '상주시', '문경시',
  '영주시', '청도군', '고령군', '성주군', '의성군', '영덕군', '울진군', '예천군', '봉화군', '청송군', '영양군', '울릉군'
]);

const DAEGU_GYEONGBUK_DONG_PREFIX = (() => {
  const map = {};
  const addList = (prefix, list) => {
    for (const item of list) map[item] = prefix;
  };
  addList('대구광역시 중구', [
    '동인동', '동인동1가', '동인동2가', '동인동3가', '동인동4가',
    '삼덕동', '삼덕동1가', '삼덕동2가', '삼덕동3가',
    '봉산동', '대봉동', '남산동', '덕산동', '계산동', '계산동1가', '계산동2가',
    '동산동', '교동', '공평동', '수동', '남일동', '문화동', '사일동', '상덕동', '상서동',
    '서내동', '서야동', '수창동', '완전동', '용덕동', '인교동', '장관동', '전동', '포정동',
    '하서동', '향촌동', '화전동', '달성동', '대신동', '대안동', '동일동', '북내동',
    '종로1가', '종로2가', '태평로1가', '태평로2가', '태평로3가',
    '북성로1가', '북성로2가', '서성로1가', '서성로2가', '서문로1가', '서문로2가',
    '동성로', '동성로1가', '동성로2가', '동성로3가', '시장북로', '남성로'
  ]);
  addList('대구광역시 동구', [
    '신천동', '효목동', '신암동', '방촌동', '검사동', '지저동', '불로동', '봉무동',
    '지묘동', '율하동', '용계동', '신서동', '동호동', '각산동', '대림동', '사복동',
    '숙천동', '괴전동', '금강동', '내곡동', '능성동', '덕곡동', '도동', '도학동',
    '둔산동', '매여동', '미곡동', '미대동', '백안동', '부동', '상매동', '서호동',
    '신용동', '신평동', '용수동', '율암동', '입석동', '중대동', '진인동', '평광동', '내동'
  ]);
  addList('대구광역시 서구', [
    '내당동', '비산동', '평리동', '중리동', '이현동', '원대동', '원대동1가', '원대동2가', '원대동3가', '상리동'
  ]);
  addList('대구광역시 남구', [
    '봉덕동', '대명동', '이천동'
  ]);
  addList('대구광역시 북구', [
    '침산동', '산격동', '복현동', '검단동', '대현동', '칠성동', '칠성동1가', '칠성동2가',
    '노원동', '노원동1가', '노원동2가', '노원동3가', '태전동', '구암동', '관음동', '읍내동',
    '동천동', '국우동', '동변동', '서변동', '연경동', '고성동', '고성동1가', '고성동2가', '고성동3가',
    '매천동', '팔달동', '학정동', '사수동', '금호동', '조야동', '노곡동', '도남동', '무태동'
  ]);
  addList('대구광역시 수성구', [
    '범어동', '만촌동', '수성동', '수성동1가', '수성동2가', '수성동3가', '수성동4가',
    '황금동', '중동', '상동', '파동', '두산동', '지산동', '범물동', '시지동', '신매동',
    '사월동', '욱수동', '매호동', '노변동', '연호동', '대흥동', '고모동', '가천동',
    '성동', '내환동', '고산동', '고산1동', '고산2동', '고산3동'
  ]);
  addList('대구광역시 달서구', [
    '대곡동', '상인동', '진천동', '월성동', '유천동', '도원동', '송현동', '성당동',
    '감삼동', '본리동', '본동', '장기동', '용산동', '이곡동', '신당동', '호산동',
    '파호동', '호림동', '갈산동', '죽전동', '두류동', '대천동', '월암동', '장동'
  ]);
  addList('대구광역시 달성군', [
    '다사읍', '화원읍', '옥포읍', '논공읍', '현풍읍', '유가읍', '구지면', '가창면', '하빈면'
  ]);
  addList('대구광역시 달성군 다사읍', ['세천리', '서재리', '매곡리', '죽곡리', '문양리', '방천리', '부곡리', '이천리', '박곡리', '입실리']);
  addList('대구광역시 달성군 화원읍', ['명곡리', '천내리', '설화리', '구라리', '성산리', '본리리']);
  addList('대구광역시 달성군 옥포읍', ['교항리', '강림리', '기세리', '신당리', '간경리', '김흥리']);
  addList('대구광역시 군위군', ['군위읍', '소보면', '효령면', '부계면', '우보면', '의흥면', '산성면', '삼국유사면']);
  addList('경상북도 경산시', [
    '옥산동', '정평동', '중방동', '중산동', '사정동', '사동', '임당동', '대동', '조영동',
    '압량읍', '하양읍', '진량읍', '와촌면', '자인면', '용성면', '남산면', '남천면',
    '계양동', '백천동', '옥곡동', '삼북동', '서상동', '대평동', '신교동', '상방동',
    '평산동', '유곡동', '여천동', '갑제동', '대정동', '남방동', '삼남동', '삼풍동', '압량면'
  ]);
  addList('경상북도 칠곡군', ['왜관읍', '북삼읍', '석적읍', '동명면', '가산면', '지천면', '약목면', '기산면']);
  addList('경상북도 구미시', ['원평동', '형곡동', '옥계동', '인동동', '진평동', '선산읍', '고아읍', '산동읍', '봉곡동', '도량동', '사곡동', '상모동']);
  addList('경상북도 영천시', ['금호읍', '청통면', '신녕면', '완산동', '야사동', '문내동', '문외동']);
  addList('경상북도 청도군', ['청도읍', '화양읍', '풍각면', '이서면', '각북면', '각남면']);
  addList('경상북도 고령군', ['대가야읍', '다산면', '성산면', '개진면', '우곡면']);
  addList('경상북도 성주군', ['성주읍', '선남면', '초전면', '용암면', '월항면']);
  return map;
})();

function isStandardListingAddress(addr) {
  const s = String(addr || '').trim();
  if (!s) return false;
  return /^(?:대구광역시\s+(?:중구|동구|서구|남구|북구|수성구|달서구|달성군|군위군)\s+\S+|(?:경상북도|경상남도|충청북도|충청남도|전라북도|전라남도|강원특별자치도|전북특별자치도|제주특별자치도|경기도)\s+\S+[시군]\s+\S+|(?:서울특별시|부산광역시|인천광역시|광주광역시|대전광역시|울산광역시)\s+\S+[구군]\s+\S+|세종특별자치시\s+\S+)/.test(s);
}

function normalizeDaeguGyeongbukAddress(rawAddr, options = {}) {
  let s = String(rawAddr || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';

  // Already standard full address — just clean minor redundant spaces
  if (isStandardListingAddress(s)) {
    return s;
  }

  // Normalize shorthand metro/province prefixes first
  s = s.replace(/^대구시\s+/, '대구광역시 ')
       .replace(/^대구직할시\s+/, '대구광역시 ')
       .replace(/^대구\s+/, '대구광역시 ')
       .replace(/^경북\s+/, '경상북도 ')
       .replace(/^경남\s+/, '경상남도 ');

  if (isStandardListingAddress(s)) {
    return s;
  }

  const coords = Array.isArray(options.coords) && options.coords.length === 2 ? options.coords : null;
  const titleHint = String(options.titleHint || '');

  // Case 1: Starts with a Daegu 구/군 (e.g. "수성구 대흥동", "달서구 죽전동", "중구 수동")
  const tokens = s.split(' ');
  if (DAEGU_GU_SET.has(tokens[0])) {
    return `대구광역시 ${s}`;
  }

  // Case 2: Starts with a Gyeongbuk 시/군 (e.g. "경산시 중방동", "칠곡군 왜관읍")
  if (GYEONGBUK_SIGUN_SET.has(tokens[0])) {
    return `경상북도 ${s}`;
  }

  // Case 3: "대구광역시 월성동" (has 시 but missing 구/군!)
  const strippedCity = s.replace(/^(?:대구광역시|경상북도)\s+/, '').trim();
  const strippedTokens = strippedCity.split(' ');
  const firstDong = strippedTokens[0];

  // Disambiguate rare shared 동 names using coordinates or titleHint
  let matchedPrefix = '';
  if (firstDong === '이천동') {
    if (titleHint.includes('수성구') || (coords && Number(coords[1]) >= 128.635)) {
      matchedPrefix = '대구광역시 수성구';
    } else {
      matchedPrefix = '대구광역시 남구';
    }
  } else if (firstDong === '삼덕동') {
    if (titleHint.includes('수성구') || (coords && Number(coords[1]) >= 128.66)) {
      matchedPrefix = '대구광역시 수성구';
    } else {
      matchedPrefix = '대구광역시 중구';
    }
  } else if (firstDong === '도원동') {
    if (titleHint.includes('중구') && !titleHint.includes('달서구')) {
      matchedPrefix = '대구광역시 중구';
    } else {
      matchedPrefix = '대구광역시 달서구';
    }
  } else if (DAEGU_GYEONGBUK_DONG_PREFIX[firstDong]) {
    matchedPrefix = DAEGU_GYEONGBUK_DONG_PREFIX[firstDong];
  } else {
    // Try base dong without 가 (e.g. "수성동2가" already in map, fallback for others)
    const baseDong = firstDong.replace(/[0-9]+가$/, '');
    if (baseDong !== firstDong && DAEGU_GYEONGBUK_DONG_PREFIX[baseDong]) {
      matchedPrefix = DAEGU_GYEONGBUK_DONG_PREFIX[baseDong];
    }
  }

  if (matchedPrefix) {
    // Prevent duplicate 읍/면 token (e.g. prefix "대구광역시 달성군 다사읍" + "다사읍 세천리")
    const prefixParts = matchedPrefix.split(' ');
    const lastPrefixToken = prefixParts[prefixParts.length - 1];
    if (strippedTokens[0] === lastPrefixToken) {
      return `${prefixParts.slice(0, -1).join(' ')} ${strippedCity}`;
    }
    return `${matchedPrefix} ${strippedCity}`;
  }

  // Case 4: Fallback — infer 구/시 from titleHint if rawAddr is a standalone 동/읍/면/리
  if (titleHint && /^[가-힣0-9]+(?:동|동[0-9]가|로[0-9]가|읍|면|리)(?:\s|$)/.test(strippedCity)) {
    const mGu = titleHint.match(/(수성구|달서구|달성군|군위군|중구|동구|서구|남구|북구|경산시|칠곡군|구미시|영천시|청도군|고령군|성주군)/);
    if (mGu) {
      const g = mGu[1];
      if (DAEGU_GU_SET.has(g)) return `대구광역시 ${g} ${strippedCity}`;
      if (GYEONGBUK_SIGUN_SET.has(g)) return `경상북도 ${g} ${strippedCity}`;
    }
  }

  return s;
}

/**
 * 공인중개사법 표시·광고 법정 필수 기재사항 전수 점검 (admin.html · news-write.html 공용)
 * - 마크다운(✅ 항목 : 값) 및 HTML(<p>✅ 항목 : 값</p>) 모두 지원
 * - 빈 값 / 미입력 플레이스홀더(약 평 (㎡), 층 / 층, 대, 만원 등) 및 과장·허위 금지어 검출
 */
function auditListingStatutoryCompliance(post) {
  const p = post || {};
  const category = String(p.category || '').trim();
  const isListing = !category || category === '매물리스트';
  if (!isListing) {
    return {
      ok: true,
      isListing: false,
      isLand: false,
      isSale: false,
      isJeonse: false,
      checks: [],
      missing: [],
      missingLines: [],
      emptySpecs: [],
      brokerMissing: [],
      forbiddenMatches: [],
      passedCount: 0,
      totalCount: 0
    };
  }

  const title = String(p.title || '').trim();
  const rawContent = String(p.content || '');
  const plainText = rawContent
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ');
  const lines = plainText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);

  const normKey = (k) => String(k || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/[\s:：✅✔☑️•▪▸\-]/g, '')
    .trim();

  const pairs = [];
  const emptySpecs = [];
  for (const line of lines) {
    if (/중개\s*$/.test(line) && !/[:：]/.test(line)) continue;
    const emptyChecked = line.match(/^[✅✔☑️]\s*([^:：]{1,28}?)\s*[:：]\s*$/);
    if (emptyChecked) {
      const ek = emptyChecked[1].trim();
      if (ek && !/^https?/i.test(ek)) emptySpecs.push(ek);
      continue;
    }
    const clean = line.replace(/^[✅✔☑️•▪▸\-\s]+/, '').trim();
    const m = clean.match(/^([^:：]{1,28}?)\s*[:：]\s*(.*)$/);
    if (!m) continue;
    const rawKey = m[1].trim();
    if (!rawKey || /^https?/i.test(rawKey) || rawKey.includes('//')) continue;
    const key = normKey(rawKey);
    if (!key) continue;
    pairs.push({ rawKey, key, value: m[2].trim(), raw: line });
  }

  const findAll = (re) => pairs.filter(x => re.test(x.key));
  const findOne = (re) => pairs.find(x => re.test(x.key));
  const isMeaningfulValue = (val, kind) => {
    const v = String(val || '').replace(/\s+/g, ' ').trim();
    if (!v) return false;
    if (/^(?:미정|미입력|확인\s*필요|입력\s*필요|\?|-|없음\s*\(확인\s*필요\))$/.test(v)) return false;
    if (kind === 'area') return /\d/.test(v);
    if (kind === 'price') return /\d|협의|문의|별도|없음|무보증|면제/.test(v) && !/^만원(?:\s*부가세별도)?(?:\s*\/\s*월세\s*[:：]?\s*만원.*)?$/.test(v);
    if (kind === 'mgmt') return !/^만원(?:\s*부가세별도)?(?:\s*\(.*\))?$/.test(v);
    if (kind === 'floor') return /\d|전층|단층|지상|지하|통건물/.test(v) && !/^층(?:\s*\/\s*층)?$/.test(v);
    if (kind === 'parking') return !/^대$/.test(v);
    return true;
  };
  const hasVal = (pair, kind) => Boolean(pair && isMeaningfulValue(pair.value, kind));

  const tradeP = findOne(/^거래형태$/);
  const saleP = findOne(/^(?:매매가|매매금액|분양가)$/);
  const isSale = Boolean(saleP) || Boolean(tradeP && /매매/.test(tradeP.value)) || (/매매/.test(title) && !/임대|월세|전세/.test(title));
  const isJeonse = Boolean(findOne(/^(?:전세금|전세가)$/)) || Boolean(tradeP && /전세/.test(tradeP.value));
  const isLand = !findOne(/^(?:건축물용도|총층수|해당층수|사용승인일|방수|욕실수)$/) && /(?:토지|나대지|임야|대지)/.test(title);

  const checks = [];
  const pushCheck = (id, label, ok, reason, stubLine, value) => {
    checks.push({ id, label, ok: Boolean(ok), reason: ok ? '' : (reason || `${label} 누락`), stubLine: stubLine || '', value: value || '' });
  };

  // 1. 위치(소재지)
  const locP = findOne(/^(?:위치|소재지)$/);
  pushCheck('location', '위치(소재지)', hasVal(locP), '위치(소재지) 누락', '✅ 위치 : 대구광역시 ', locP ? locP.value : '');

  // 2. 면적 + ㎡ 법정단위
  const areaPs = findAll(/^(?:전용면적|공급면적|계약면적|연면적|대지면적|토지면적|건축면적|임대면적|면적)$/);
  const validAreaPs = areaPs.filter(a => isMeaningfulValue(a.value, 'area'));
  const hasAnySqm = validAreaPs.some(a => /(?:㎡|m²|m2|제곱미터)/i.test(a.value));
  const anyPyeongMissingSqm = validAreaPs.some(a => /평/.test(a.value) && !/(?:㎡|m²|m2|제곱미터)/i.test(a.value));
  const areaOk = validAreaPs.length > 0 && hasAnySqm && !anyPyeongMissingSqm;
  const areaReason = validAreaPs.length === 0 ? '면적 누락' : '면적 ㎡ 단위 누락';
  pushCheck('area', '면적·㎡', areaOk, areaReason, '✅ 전용면적 : 약 평 (㎡)', validAreaPs[0] ? validAreaPs[0].value : '');

  // 3. 가격 (매매가 / 전세금 / 보증금+월세)
  if (isSale) {
    const sp = findOne(/^(?:매매가|매매금액|분양가|가격)$/);
    pushCheck('price', '매매가', hasVal(sp, 'price'), '매매가 누락', '✅ 매매가 : 억원', sp ? sp.value : '');
  } else if (isJeonse) {
    const jp = findOne(/^(?:전세금|전세가|보증금|가격)$/);
    pushCheck('price', '전세금', hasVal(jp, 'price'), '전세금 누락', '✅ 전세금 : 만원', jp ? jp.value : '');
  } else {
    const depP = findOne(/^(?:보증금|가격)$/);
    const rentP = findOne(/^(?:월세|임대료)$/);
    const depCombinedRent = depP && /월세\s*[:：]?\s*\S+/.test(depP.value) && !/월세\s*[:：]?\s*만원/.test(depP.value);
    const depOk = hasVal(depP, 'price');
    const rentOk = hasVal(rentP, 'price') || Boolean(depCombinedRent);
    const priceReason = !depOk && !rentOk ? '보증금·월세 누락' : (!depOk ? '보증금 누락' : '월세 누락');
    pushCheck('price', '가격(보증금·월세)', depOk && rentOk, priceReason, '✅ 보증금 : 만원 / 월세 : 만원 부가세별도', depP ? depP.value : '');
  }

  // 4. 거래형태
  pushCheck('tradeType', '거래형태', hasVal(tradeP), '거래형태 누락', isSale ? '✅ 거래형태 : 매매계약' : '✅ 거래형태 : 임대차계약 (월세)', tradeP ? tradeP.value : '');

  // 5. 중개대상물 종류(건축물용도)
  const usageP = findOne(/^(?:중개대상물종류|건축물용도|주용도|용도|지목|용도지역)$/);
  pushCheck('usage', '건축물용도', hasVal(usageP), '건축물용도 누락', '✅ 건축물용도 : 제2종근린생활시설', usageP ? usageP.value : '');

  if (!isLand) {
    // 6. 관리비
    const mgmtP = findOne(/^(?:공용관리비|관리비)$/);
    const indivP = findOne(/^개별관리비$/);
    const mgmtOk = hasVal(mgmtP, 'mgmt') || hasVal(indivP, 'mgmt');
    pushCheck('mgmtFee', '관리비', mgmtOk, '관리비 누락', '✅ 공용관리비 : 만원 부가세별도\n✅ 개별관리비 : 실비정산', mgmtP ? mgmtP.value : (indivP ? indivP.value : ''));

    // 7. 총 층수 & 해당 층수
    const combinedFloor = findOne(/^(?:총층수\/해당층수|총층\/해당층)$/);
    const totalFloorP = findOne(/^(?:총층수|총층|규모)$/);
    const targetFloorP = findOne(/^(?:해당층수|해당층|층수)$/);
    const tfOk = hasVal(totalFloorP, 'floor') || hasVal(combinedFloor, 'floor');
    const cfOk = hasVal(targetFloorP, 'floor') || hasVal(combinedFloor, 'floor');
    const floorReason = !tfOk && !cfOk ? '총·해당 층수 누락' : (!tfOk ? '총 층수 누락' : '해당 층수 누락');
    pushCheck('floor', '총·해당 층수', tfOk && cfOk, floorReason, '✅ 총 층수 : 층\n✅ 해당 층수 : 층', targetFloorP ? targetFloorP.value : (totalFloorP ? totalFloorP.value : ''));

    // 8. 입주가능일
    const moveInP = findOne(/^(?:입주가능일|입주시기|입주일|입주)$/);
    pushCheck('moveIn', '입주가능일', hasVal(moveInP), '입주가능일 누락', '✅ 입주가능일 : 즉시 입주 (협의 가능)', moveInP ? moveInP.value : '');

    // 9. 방 수 & 욕실 수
    const combinedRB = findOne(/^(?:방수\/욕실수|방\/욕실)$/);
    const roomsP = findOne(/^(?:방수|방갯수|방)$/);
    const bathsP = findOne(/^(?:욕실수|화장실|화장실수|욕실)$/);
    const roomsOk = hasVal(roomsP) || hasVal(combinedRB);
    const bathsOk = hasVal(bathsP) || hasVal(combinedRB);
    const rbReason = !roomsOk && !bathsOk ? '방·욕실 수 누락' : (!roomsOk ? '방 수 누락' : '욕실 수 누락');
    pushCheck('roomsBath', '방·욕실 수', roomsOk && bathsOk, rbReason, !roomsOk && !bathsOk ? '✅ 방 수 : 해당사항없음\n✅ 욕실 수 : 1개 (외부화장실)' : (!roomsOk ? '✅ 방 수 : 해당사항없음' : '✅ 욕실 수 : 1개 (외부화장실)'), bathsP ? bathsP.value : (roomsP ? roomsP.value : ''));

    // 10. 사용승인일
    const approvalP = findOne(/^(?:사용승인일|준공일|준공연도|사용승인)$/);
    pushCheck('approval', '사용승인일', hasVal(approvalP), '사용승인일 누락', '✅ 사용승인일 : ', approvalP ? approvalP.value : '');

    // 11. 주차대수
    const parkingP = findOne(/^(?:주차|주차대수|총주차|총주차대수)$/);
    pushCheck('parking', '주차대수', hasVal(parkingP, 'parking'), '주차대수 누락', '✅ 주차 : 대', parkingP ? parkingP.value : '');

    // 12. 방향 + 기준점
    const dirP = findOne(/^방향$/);
    const dirHasVal = hasVal(dirP);
    const dirHasRef = dirHasVal && /(?:기준|출입구|주출입구|전면|거실|안방|창호|창문|창|도로|정문|호실|베란다)/.test(dirP.value);
    const dirReason = !dirHasVal ? '방향 누락' : '방향 기준점 누락';
    pushCheck('direction', '방향+기준점', dirHasVal && dirHasRef, dirReason, '✅ 방향 : 남향 (건물 1층 주출입구 기준)', dirP ? dirP.value : '');
  }

  // 13. 개업공인중개사 법정 5요소 (본문 표기 기준)
  const brokerMissing = [];
  if (!/최가네부동산/.test(plainText)) brokerMissing.push('상호');
  if (!/최이명/.test(plainText)) brokerMissing.push('대표자성명');
  if (!/27260-2024-00085/.test(plainText)) brokerMissing.push('등록번호');
  if (!/(?:010-3548-4000|053-746-7114)/.test(plainText)) brokerMissing.push('연락처');
  if (!/수성동1가\s*72-3/.test(plainText)) brokerMissing.push('사무소소재지');
  const brokerOk = brokerMissing.length === 0;
  pushCheck(
    'broker5',
    '중개사 5요소',
    brokerOk,
    `중개사 5요소 누락(${brokerMissing.join('·')})`,
    '🏬개업공인중개사 정보🏬\n상호 : 최가네부동산공인중개사사무소\n대표 : 최이명\n등록번호 : 제27260-2024-00085호\n매수신청대리인 등록번호 : 12-25-21\n소재지 : 대구광역시 수성구 수성동1가 72-3번지\n연락처 : 010-3548-4000',
    brokerOk ? '완료' : ''
  );

  // 14. 표시·광고 과장·허위 금지어
  const fullText = `${title}\n${plainText}`;
  const forbiddenMatches = [...new Set(
    (fullText.match(/(?:무조건\s*대박|100%\s*(?:수익|보장|확정)|확정\s*수익|수익률\s*보장|최저가\s*보장|원금\s*보장|권리금\s*무조건|투자\s*성공\s*보장|절대\s*손해\s*없|최고급\s*보장|절대\s*안전|독점\s*보장|무조건\s*성공)/gi) || [])
  )];

  const missing = checks.filter(c => !c.ok);
  const missingLines = missing.map(c => c.stubLine).filter(Boolean);
  const passedCount = checks.length - missing.length;
  const ok = missing.length === 0 && emptySpecs.length === 0 && forbiddenMatches.length === 0;

  return {
    ok,
    isListing: true,
    isLand,
    isSale,
    isJeonse,
    checks,
    missing,
    missingLines,
    emptySpecs,
    brokerMissing,
    forbiddenMatches,
    passedCount,
    totalCount: checks.length
  };
}

async function savePost(postData) {
  const config = await loadConfig();
  const nowTs = Date.now();
  const isEdit = Boolean(postData.id);
  const newPostId = isEdit ? String(postData.id) : String(nowTs);
  const normalizedAddr = postData.address
    ? normalizeDaeguGyeongbukAddress(postData.address, { coords: postData.coordinates, titleHint: postData.title })
    : '';

  const commitMsg = isEdit
    ? `feat: update post ${postData.id} [skip ci] [skip vercel]`
    : `feat: add new post ${newPostId} [skip ci] [skip vercel]`;

  const { updatedPost } = await commitPostsToGithub(config, (posts) => {
    let target = null;
    if (isEdit) {
      let idx = posts.findIndex(p => String(p.id) === String(postData.id));
      if (idx === -1) {
        const cleanId = String(postData.id).replace(/[^0-9]/g, '');
        if (cleanId) {
          const exactPropRe = new RegExp(`(?:매물\\s*번호\\s*[:：]?\\s*|NO\\.?\\s*)${cleanId}(?![0-9])`, 'i');
          idx = posts.findIndex(p => String(p.id) === cleanId);
          if (idx === -1) idx = posts.findIndex(p => exactPropRe.test(`${p.title || ''} ${p.content || ''}`));
        }
      }
      if (idx === -1) {
        const e = new Error('수정할 게시글을 찾지 못했습니다.');
        e.noRetry = true;
        throw e;
      }

      posts[idx].title = postData.title;
      posts[idx].category = postData.category;
      posts[idx].content = postData.content;
      posts[idx].address = normalizedAddr;
      posts[idx].coordinates = postData.coordinates;
      if (postData.isPrivate !== undefined) posts[idx].isPrivate = postData.isPrivate === true;
      posts[idx].date = postData.date || posts[idx].date || new Date().toLocaleDateString('ko-KR').replace(/\.$/, '');
      posts[idx].updatedAt = nowTs;
      target = posts[idx];
    } else {
      const now = new Date();
      const dateStr = `${now.getFullYear()}. ${String(now.getMonth() + 1).padStart(2, '0')}. ${String(now.getDate()).padStart(2, '0')}`;
      target = {
        id: newPostId,
        title: postData.title,
        category: postData.category,
        content: postData.content,
        address: normalizedAddr,
        coordinates: postData.coordinates,
        isPrivate: postData.isPrivate === true,
        date: dateStr,
        updatedAt: nowTs
      };
      if (!posts.some(p => String(p.id) === newPostId)) {
        posts.unshift(target);
      }
    }
    return { posts, updatedPost: target };
  }, commitMsg);

  try {
    localStorage.setItem('latest_saved_post', JSON.stringify(updatedPost));
  } catch (e) {}

  // Notify Naver & Bing/ChatGPT immediately via IndexNow when a public listing is saved
  if (updatedPost && updatedPost.id && !updatedPost.isPrivate) {
    try {
      fetch('/api/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: updatedPost.id })
      }).catch(() => {});
    } catch (e) {}
  }

  // Auto-sync updated post conditions (보증금, 월세, 공용관리비, 권리금, 매매가, 면적, 층수 등) to existing briefings
  try {
    if (typeof syncUpdatedPostToBriefings === 'function' && updatedPost) {
      await syncUpdatedPostToBriefings(updatedPost);
    }
  } catch (e) {}

  return updatedPost;
}

async function deletePost(id) {
  const config = await loadConfig();

  await commitPostsToGithub(config, (posts) => {
    const filtered = posts.filter(p => String(p.id) !== String(id));
    if (filtered.length === posts.length) {
      const e = new Error('삭제할 게시글을 찾지 못했습니다.');
      e.noRetry = true;
      throw e;
    }
    return { posts: filtered };
  }, `feat: delete post ${id} [skip ci] [skip vercel]`);

  // Track deleted IDs in localStorage for 30 minutes to prevent resurrecting deleted posts from stale CDN cache
  try {
    let deletedList = JSON.parse(localStorage.getItem('deleted_post_ids') || '[]');
    deletedList = deletedList.filter(item => Date.now() - item.time < 1800000);
    deletedList.push({ id: String(id), time: Date.now() });
    localStorage.setItem('deleted_post_ids', JSON.stringify(deletedList));
  } catch (e) {}

  return true;
}

async function togglePostPrivate(id) {
  const config = await loadConfig();
  const nowTs = Date.now();

  const { isNowPrivate, targetPost } = await commitPostsToGithub(config, (posts) => {
    const idx = posts.findIndex(p => String(p.id) === String(id));
    if (idx === -1) {
      const e = new Error('게시글을 찾지 못했습니다.');
      e.noRetry = true;
      throw e;
    }
    posts[idx].isPrivate = !posts[idx].isPrivate;
    posts[idx].updatedAt = nowTs;
    return { posts, isNowPrivate: posts[idx].isPrivate, targetPost: posts[idx] };
  }, `feat: toggle private status for post ${id} [skip ci] [skip vercel]`);

  try {
    localStorage.setItem('latest_saved_post', JSON.stringify(targetPost));
  } catch (e) {}

  // When a listing is switched back to PUBLIC, immediately notify Naver & Bing/ChatGPT via IndexNow
  if (!isNowPrivate && targetPost && targetPost.id) {
    try {
      fetch('/api/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId: targetPost.id })
      }).catch(() => {});
    } catch (e) {}
  }

  return isNowPrivate;
}

async function bulkSetPostsPrivate(ids, makePrivate) {
  const idSet = new Set((ids || []).map(x => String(x)));
  if (idSet.size === 0) return { count: 0, changedIds: [] };
  const config = await loadConfig();
  const nowTs = Date.now();
  const privFlag = Boolean(makePrivate);

  const { changedIds } = await commitPostsToGithub(config, (posts) => {
    const changed = [];
    for (const p of posts) {
      if (p && idSet.has(String(p.id)) && Boolean(p.isPrivate) !== privFlag) {
        p.isPrivate = privFlag;
        p.updatedAt = nowTs;
        changed.push(String(p.id));
      }
    }
    if (changed.length === 0) {
      return { posts, changedIds: [], skipCommit: true };
    }
    return { posts, changedIds: changed };
  }, `feat: bulk set ${idSet.size} posts isPrivate=${privFlag} [skip ci] [skip vercel]`);

  if (!privFlag && changedIds.length > 0) {
    try {
      const urls = changedIds.slice(0, 50).map(pid => `https://www.choi114.com/news-detail?id=${encodeURIComponent(pid)}`);
      fetch('/api/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls })
      }).catch(() => {});
    } catch (e) {}
  }

  return { count: changedIds.length, changedIds };
}

async function bulkNormalizePostAddresses(ids = null) {
  const idSet = Array.isArray(ids) && ids.length > 0 ? new Set(ids.map(x => String(x))) : null;
  const config = await loadConfig();

  const { changedList } = await commitPostsToGithub(config, (posts) => {
    const changed = [];
    for (const p of posts) {
      if (!p) continue;
      if (idSet && !idSet.has(String(p.id))) continue;
      if (p.category && p.category !== '매물리스트') continue;
      const before = String(p.address || '').trim();
      if (!before) continue;
      const after = normalizeDaeguGyeongbukAddress(before, { coords: p.coordinates, titleHint: p.title });
      if (after && after !== before) {
        p.address = after;
        changed.push({ id: String(p.id), before, after });
      }
    }
    if (changed.length === 0) {
      return { posts, changedList: [], skipCommit: true };
    }
    return { posts, changedList: changed };
  }, `fix: normalize ${idSet ? idSet.size : 'all'} listing addresses [skip ci] [skip vercel]`);

  return { count: changedList.length, changedList };
}

function renderMarkdown(src) {
  if (!src) return '';
  
  // Convert GitHub raw URLs to high-speed jsDelivr CDN URLs for ultra-fast asset loading
  let convertedSrc = src.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');

  // If the text contains native HTML tags or uploaded HTML document markup, render HTML directly!
  const isHtml = /<\/?(div|p|span|table|tr|td|th|tbody|thead|style|img|iframe|h[1-6]|ul|ol|li|br|b|i|strong|em|u|a|section|article|header|footer|font|button|form|input|label)[\s>\/]/i.test(convertedSrc);

  if (isHtml) {
    let cleanHtml = convertedSrc;
    let styleBlocks = '';
    const styleMatches = cleanHtml.match(/<style[\s\S]*?>[\s\S]*?<\/style>/gi);
    if (styleMatches) {
      styleBlocks = styleMatches.join('\n');
    }

    if (/<body[\s\S]*?>([\s\S]*?)<\/body>/i.test(cleanHtml)) {
      const match = cleanHtml.match(/<body[\s\S]*?>([\s\S]*?)<\/body>/i);
      if (match) cleanHtml = match[1];
    }
    cleanHtml = cleanHtml
      .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
      .replace(/<\/?html[\s\S]*?>/gi, '')
      .replace(/<head[\s\S]*?>[\s\S]*?<\/head>/gi, '')
      .replace(/<\/?body[\s\S]*?>/gi, '')
      .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
      .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2')
      .trim();

    // Convert Markdown image syntax ![alt](url) to HTML <img> tags in HTML mode
    cleanHtml = cleanHtml.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
      const safeUrl = String(url || '').replace(/"/g, '&quot;');
      const safeAlt = String(alt || '매물 이미지').replace(/"/g, '&quot;').replace(/</g, '&lt;');
      return `<img src="${safeUrl}" onerror="if(typeof handlePostImgError==='function'){handlePostImgError(this);}else if(!this.dataset.retried){this.dataset.retried='1';this.src=this.src.replace('cdn.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main','raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main');}" alt="${safeAlt}" class="max-w-full h-auto rounded-xl shadow-card-soft border border-hairline my-md mx-auto block" loading="lazy">`;
    });

    // Format any raw unformatted plain text outside HTML tags into clean <p> blocks
    const lastTagIdx = cleanHtml.lastIndexOf('>');
    if (lastTagIdx !== -1 && lastTagIdx < cleanHtml.length - 1) {
      const htmlPart = cleanHtml.substring(0, lastTagIdx + 1);
      const rawTextPart = cleanHtml.substring(lastTagIdx + 1).trim();
      if (rawTextPart) {
        const formattedLines = rawTextPart.split('\n').map(line => {
          const t = line.trim();
          if (!t) return '';
          if (t.startsWith('<') || t.startsWith('!')) return t;
          return `<p style="margin-bottom: 12px; line-height: 1.6;">${t}</p>`;
        }).filter(Boolean).join('\n');
        cleanHtml = htmlPart + '\n\n' + formattedLines;
      }
    }

    const mobileFixStyle = `<style>
.html-post-container .container { max-width: 100% !important; padding: 0 !important; }
@media (max-width: 640px) {
  .blog-container { border-radius: 12px !important; margin: 0 auto !important; border: none !important; box-shadow: none !important; }
  .content-body { padding: 16px 10px !important; }
  .header-banner { padding: 24px 16px !important; }
  .main-title { font-size: 20px !important; }
  .highlight-grid, .hero-highlight-grid, .yield-grid { grid-template-columns: 1fr !important; gap: 10px !important; }
  .highlight-card { padding: 12px 10px !important; }
  .highlight-card .value { font-size: 17px !important; }
  .info-table, .spec-table { display: block !important; width: 100% !important; }
  .info-table tbody, .spec-table tbody { display: block !important; width: 100% !important; }
  .info-table tr, .spec-table tr { display: flex !important; flex-wrap: wrap !important; border-bottom: 1px solid #e2e8f0 !important; padding: 8px 4px !important; }
  .info-table th, .info-table td, .spec-table th, .spec-table td { display: block !important; box-sizing: border-box !important; border: none !important; padding: 4px 6px !important; word-break: keep-all !important; line-height: 1.5 !important; }
  .info-table th, .spec-table th { width: 32% !important; background: transparent !important; color: #475569 !important; font-weight: 700 !important; font-size: 13px !important; }
  .info-table td, .spec-table td { width: 68% !important; color: #0f172a !important; font-size: 13.5px !important; }
  .info-table td[colspan="3"], .spec-table td[colspan="3"] { width: 68% !important; }
  .hero-card { padding: 24px 16px !important; }
  .hero-title { font-size: 20px !important; }
  .section-card { padding: 16px 12px !important; }
  .broker-card { padding: 16px !important; }
  .broker-list li { display: flex !important; align-items: flex-start !important; margin-bottom: 8px !important; }
  .broker-list li strong { width: 72px !important; min-width: 72px !important; flex-shrink: 0 !important; }
  .broker-list li span, .broker-list li a { word-break: keep-all !important; flex: 1 !important; }
  .cta-box { padding: 20px 14px !important; }
  .cta-btn { display: inline-flex !important; align-items: center !important; justify-content: center !important; font-size: 14px !important; padding: 12px 14px !important; width: 100% !important; white-space: nowrap !important; box-sizing: border-box !important; }
}
</style>`;

    return `<div class="html-post-container overflow-x-auto text-ink leading-relaxed space-y-2">${mobileFixStyle}\n${styleBlocks}\n${cleanHtml}</div>`;
  }

  let html = convertedSrc
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

  // Restore safe <video> tags securely
  html = html.replace(/&lt;video\s+([\s\S]*?)&gt;&lt;\/video&gt;/gi, (match, attrsHtml) => {
    const srcMatch = attrsHtml.match(/src=&quot;([\s\S]*?)&quot;/i);
    const classMatch = attrsHtml.match(/class=&quot;([\s\S]*?)&quot;/i);
    
    if (srcMatch) {
      const src = srcMatch[1].trim();
      if (/^(https?:\/\/|\/)/i.test(src) && !/["'<>]/.test(src)) {
        const rawCls = classMatch ? classMatch[1] : 'w-full rounded-xl overflow-hidden shadow-card-soft border border-hairline my-lg';
        const cls = rawCls.replace(/[^a-zA-Z0-9_\-\s:\/\[\].]/g, '');
        let videoTag = `<video src="${src}" controls playsinline webkit-playsinline preload="metadata" class="${cls}" onerror="`;
        videoTag += `console.error('Video load error:', this.error); `;
        videoTag += `const errDiv = document.createElement('div'); `;
        videoTag += `errDiv.style.cssText = 'color: #ba1a1a; background-color: #ffdad6; padding: 12px; border-radius: 8px; font-size: 11px; margin-top: 8px; text-align: center; border: 1px solid #ffb4ab; line-height: 1.4;'; `;
        videoTag += `errDiv.innerText = '동영상 로딩 실패 (에러 코드: ' + (this.error ? this.error.code : '알수없음') + ') \\n주소: ' + this.src; `;
        videoTag += `this.parentNode.insertBefore(errDiv, this.nextSibling);`;
        videoTag += `"></video>`;
        return videoTag;
      }
    }
    return match;
  });

  const safeLink = (url, text) => {
    const cleanUrl = url.trim();
    if (/^(https?:\/\/|mailto:)/i.test(cleanUrl)) {
      return `<a href="${cleanUrl}" target="_blank" rel="noopener noreferrer" class="text-primary hover:underline">${text}</a>`;
    }
    return text;
  };

  let blocks = html.split(/\n\s*\n/);
  let processedBlocks = blocks.map(block => {
    block = block.trim();
    if (!block) return '';

    // Check if the block is a single clean URL on its own line
    const urlPattern = /^(https?:\/\/[^\s]+)$/i;
    if (urlPattern.test(block)) {
      const cleanUrl = block.replace(/&amp;/g, '&').trim();
      let ytVideoId = '';
      if (/youtube\.com/i.test(cleanUrl)) {
        if (cleanUrl.includes('/shorts/')) {
          const match = cleanUrl.match(/\/shorts\/([a-zA-Z0-9_-]{11})/i);
          if (match) ytVideoId = match[1];
        } else {
          const match = cleanUrl.match(/[?&]v=([a-zA-Z0-9_-]{11})/i);
          if (match) ytVideoId = match[1];
        }
      } else if (/youtu\.be/i.test(cleanUrl)) {
        const match = cleanUrl.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/i);
        if (match) ytVideoId = match[1];
      }

      if (ytVideoId) {
        return `<div class="relative w-full aspect-video rounded-xl overflow-hidden shadow-card-soft border border-hairline my-lg">
          <iframe class="absolute top-0 left-0 w-full h-full" src="https://www.youtube.com/embed/${ytVideoId}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>
        </div>`;
      }
      return `<div class="link-preview-card my-lg" data-url="${block.trim()}"></div>`;
    }

    if (block.startsWith('```')) {
      const match = block.match(/^```([a-zA-Z0-9_-]*)\n([\s\S]*?)\n?```$/);
      if (match) {
        const code = match[2];
        return `<pre class="bg-surface-container p-md rounded-xl my-md overflow-x-auto"><code class="font-mono text-sm text-ink">${code}</code></pre>`;
      }
    }

    if (/^---$/.test(block)) {
      return '<hr class="border-hairline my-lg">';
    }

    if (block.startsWith('&gt;')) {
      const lines = block.split('\n').map(line => line.replace(/^&gt;\s?/, ''));
      return `<blockquote class="border-l-4 border-primary-container pl-md py-xs my-md italic text-muted">${renderInline(lines.join('\n'))}</blockquote>`;
    }

    if (block.startsWith('#')) {
      const match = block.match(/^(#{1,6})\s+(.*)$/);
      if (match) {
        const level = match[1].length;
        const text = renderInline(match[2]);
        const classes = [
          '',
          'font-display-hero text-2xl font-bold my-lg',
          'font-section-h2 text-xl font-bold my-md',
          'font-subsection-h3 text-lg font-bold my-sm',
          'text-base font-bold my-sm',
          'text-sm font-bold my-sm',
          'text-xs font-bold my-sm'
        ];
        return `<h${level} class="${classes[level] || ''}">${text}</h${level}>`;
      }
    }

    if (block.startsWith('- ') || block.startsWith('* ')) {
      const items = block.split(/\n(?=[-|\*]\s)/).map(item => {
        const text = item.replace(/^[-|\*]\s+/, '');
        return `<li class="ml-base list-disc">${renderInline(text)}</li>`;
      });
      return `<ul class="my-md space-y-xs">${items.join('')}</ul>`;
    }

    if (/^\d+\.\s+/.test(block)) {
      const items = block.split(/\n(?=\d+\.\s)/).map(item => {
        const text = item.replace(/^\d+\.\s+/, '');
        return `<li class="ml-base list-decimal">${renderInline(text)}</li>`;
      });
      return `<ol class="my-md space-y-xs">${items.join('')}</ol>`;
    }

    return `<p class="leading-relaxed my-md">${renderInline(block)}</p>`;
  });

  function renderInline(text) {
    let parts = text.split('`');
    for (let i = 1; i < parts.length; i += 2) {
      parts[i] = `<code class="bg-surface-container px-xs py-[2px] rounded font-mono text-sm text-error">${parts[i]}</code>`;
    }
    text = parts.join('');

    const htmlPlaceholders = [];
    const imgPlaceholders = [];
    const linkPlaceholders = [];

    // 0. Extract Raw HTML Tags (to protect them from markdown parsing)
    text = text.replace(/<[^>]+>/g, (match) => {
      const idx = htmlPlaceholders.length;
      htmlPlaceholders.push(match);
      return `%%HTMLPLACEHOLDER${idx}%%`;
    });

    // 1. Extract Images
    text = text.replace(/!\[(.*?)\]\((.*?)\)/g, (match, altText, url) => {
      const idx = imgPlaceholders.length;
      imgPlaceholders.push({ altText, url });
      return `%%IMGPLACEHOLDER${idx}%%`;
    });

    // 2. Extract Links
    text = text.replace(/\[(.*?)\]\((.*?)\)/g, (match, linkText, url) => {
      const idx = linkPlaceholders.length;
      linkPlaceholders.push({ linkText, url });
      return `%%LINKPLACEHOLDER${idx}%%`;
    });

    // 3. Process Bold, Italics, Strikethrough
    text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/__(.*?)__/g, '<strong>$1</strong>');
    text = text.replace(/\*(.*?)\*/g, '<em>$1</em>');
    text = text.replace(/_(.*?)_/g, '<em>$1</em>');
    text = text.replace(/~~(.*?)~~/g, '<del>$1</del>');

    // 4. Restore Images
    text = text.replace(/%%IMGPLACEHOLDER(\d+)%%/g, (match, idx) => {
      const { altText, url } = imgPlaceholders[parseInt(idx, 10)];
      const cleanUrl = url.trim();
      if (/^(https?:\/\/|data:image\/)/i.test(cleanUrl)) {
        return `<img src="${cleanUrl}" onerror="if(typeof handlePostImgError==='function'){handlePostImgError(this);}else if(!this.dataset.retried){this.dataset.retried='1';this.src=this.src.replace('cdn.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main','raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main');}" alt="${altText}" class="max-w-full h-auto rounded-xl shadow-card-soft border border-hairline my-md mx-auto block" />`;
      }
      return `![${altText}](${url})`;
    });

    // 5. Restore Links
    text = text.replace(/%%LINKPLACEHOLDER(\d+)%%/g, (match, idx) => {
      const { linkText, url } = linkPlaceholders[parseInt(idx, 10)];
      return safeLink(url, linkText);
    });

    // 6. Restore Raw HTML Tags
    text = text.replace(/%%HTMLPLACEHOLDER(\d+)%%/g, (match, idx) => {
      return htmlPlaceholders[parseInt(idx, 10)];
    });

    text = text.replace(/\n/g, '<br>');

    return text;
  }

  let result = processedBlocks.join('\n');
  
  // Unescape safe iframe and video elements
  result = result.replace(/&lt;iframe ([\s\S]*?)&gt;&lt;\/iframe&gt;/g, (match, attrs) => {
    return `<iframe ${attrs.replace(/&quot;/g, '"').replace(/&#039;/g, "'")}></iframe>`;
  });
  result = result.replace(/&lt;video ([\s\S]*?)&gt;&lt;\/video&gt;/g, (match, attrs) => {
    return `<video ${attrs.replace(/&quot;/g, '"').replace(/&#039;/g, "'")}></video>`;
  });
  result = result.replace(/&lt;div class=&quot;relative w-full aspect-video rounded-xl overflow-hidden shadow-card-soft border border-hairline my-lg&quot;&gt;/g, '<div class="relative w-full aspect-video rounded-xl overflow-hidden shadow-card-soft border border-hairline my-lg">');
  result = result.replace(/&lt;\/div&gt;/g, '</div>');
  result = result.replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/g, '<u>$1</u>');
  result = result.replace(/&lt;span style=&quot;color:\s*(#[a-fA-F0-9]{3,6}|[a-zA-Z]+);&quot;&gt;([\s\S]*?)&lt;\/span&gt;/g, (match, color, text) => {
    return `<span style="color: ${color};">${text}</span>`;
  });
  
  return result;
}

function markdownToText(src) {
  if (!src) return '';
  let text = src;
  
  // Completely strip image markdown ![altText](url)
  text = text.replace(/!\[(.*?)\]\((.*?)\)/g, '');
  
  // Completely strip HTML tags (like video, iframe, etc.)
  text = text.replace(/<[^>]*>/g, '');

  text = text.replace(/^---[\s\S]*?---/, '');
  text = text.replace(/^#{1,6}\s+/gm, '');
  text = text.replace(/^>\s+/gm, '');
  text = text.replace(/^---$/gm, '');
  text = text.replace(/^[-*]\s+/gm, '');
  text = text.replace(/^\d+\.\s+/gm, '');
  text = text.replace(/\*\*(.*?)\*\*/g, '$1');
  text = text.replace(/\*(.*?)\*/g, '$1');
  text = text.replace(/__(.*?)__/g, '$1');
  text = text.replace(/_(.*?)_/g, '$1');
  text = text.replace(/~~(.*?)~~/g, '$1');
  text = text.replace(/\[(.*?)\]\((.*?)\)/g, '$1');
  text = text.replace(/```[\s\S]*?```/g, '');
  text = text.replace(/`([^`]+)`/g, '$1');
  text = text.replace(/\s+/g, ' ').trim();
  return text;
}

async function uploadImageFile(file) {
  const config = await loadConfig();
  const hasGit = config.github_token && config.github_owner && config.github_repo;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      
      if (hasGit) {
        const base64Content = dataUrl.split(',')[1];
        const rand = Math.random().toString(36).substring(2, 6);
        const safeName = (file.name || 'image.jpg').replace(/[^a-zA-Z0-9.]/g, '_');
        const filename = `post_img_${Date.now()}_${rand}_${safeName}`;
        const url = `https://api.github.com/repos/${config.github_owner}/landing-page-assets/contents/images/${filename}`;
        
        const bodyStr = JSON.stringify({
          message: `feat: upload image ${filename}`,
          content: base64Content,
          branch: 'main'
        });

        const headers = {
          'Authorization': `token ${config.github_token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        };
        
        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const putRes = await fetch(url, {
              method: 'PUT',
              headers: headers,
              body: bodyStr
            });
            
            if (putRes.ok) {
              const result = await putRes.json();
              const commitSha = (result && result.commit && result.commit.sha) ? result.commit.sha : 'main';
              const rawUrl = `https://cdn.jsdelivr.net/gh/${config.github_owner}/landing-page-assets@${commitSha}/images/${filename}`;
              return resolve(rawUrl);
            } else {
              const errorMsg = await putRes.text();
              lastErr = new Error(`GitHub Upload Failed (${putRes.status}): ${errorMsg}`);
            }
          } catch (err) {
            lastErr = err;
          }
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, 800));
          }
        }
        
        console.error('GitHub image upload failed after 3 attempts:', lastErr);
        return reject(new Error('이미지 서버 업로드에 실패했습니다. 네트워크 상태를 확인하거나 관리자 재로그인 후 다시 시도해 주세요.'));
      } else {
        return reject(new Error('이미지 업로드를 위해 관리자 로그인이 필요합니다.'));
      }
    };
    reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

async function uploadVideoFile(file) {
  const config = await loadConfig();
  const hasGit = config.github_token && config.github_owner && config.github_repo;

  if (file.size > 18 * 1024 * 1024) {
    throw new Error("파일 크기가 너무 큽니다. CDN 호환성을 위해 18MB 이하의 동영상 파일만 업로드할 수 있습니다. (대용량 영상은 유튜브 링크 삽입을 권장합니다.)");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      
      if (hasGit) {
        const base64Content = dataUrl.split(',')[1];
        const rand = Math.random().toString(36).substring(2, 6);
        const safeName = (file.name || 'video.mp4').replace(/[^a-zA-Z0-9.]/g, '_');
        const filename = `post_vid_${Date.now()}_${rand}_${safeName}`;
        const url = `https://api.github.com/repos/${config.github_owner}/landing-page-assets/contents/videos/${filename}`;
        
        const bodyStr = JSON.stringify({
          message: `feat: upload video ${filename}`,
          content: base64Content,
          branch: 'main'
        });

        const headers = {
          'Authorization': `token ${config.github_token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        };

        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const putRes = await fetch(url, {
              method: 'PUT',
              headers: headers,
              body: bodyStr
            });
            
            if (putRes.ok) {
              const result = await putRes.json();
              const commitSha = (result.commit && result.commit.sha) ? result.commit.sha : 'main';
              const rawUrl = `https://cdn.jsdelivr.net/gh/${config.github_owner}/landing-page-assets@${commitSha}/videos/${filename}`;
              return resolve(rawUrl);
            } else {
              const errorMsg = await putRes.text();
              lastErr = new Error(`GitHub Video Upload Failed (${putRes.status}): ${errorMsg}`);
            }
          } catch (err) {
            lastErr = err;
          }
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }

        console.error('GitHub video upload failed after 3 attempts:', lastErr);
        return reject(new Error('동영상 서버 업로드에 실패했습니다. 18MB 이하 파일인지 확인 후 다시 시도하거나 유튜브 링크를 이용해 주세요.'));
      } else {
        return reject(new Error('동영상 업로드를 위해 관리자 로그인이 필요합니다.'));
      }
    };
    reader.onerror = () => reject(new Error('동영상 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}

async function uploadDocFile(file, prefix = 'doc') {
  const config = await loadConfig();
  const hasGit = config.github_token && config.github_owner && config.github_repo;

  if (file.size > 18 * 1024 * 1024) {
    throw new Error("파일 크기가 너무 큽니다. 18MB 이하의 PDF/문서 파일만 업로드할 수 있습니다.");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;

      if (hasGit) {
        const base64Content = dataUrl.split(',')[1];
        const rand = Math.random().toString(36).substring(2, 6);
        const extMatch = (file.name || 'document.pdf').match(/\.[a-zA-Z0-9]+$/);
        const ext = extMatch ? extMatch[0].toLowerCase() : '.pdf';
        const safePrefix = String(prefix || 'doc').replace(/[^a-zA-Z0-9_-]/g, '_');
        const filename = `${safePrefix}_${Date.now()}_${rand}${ext}`;
        const url = `https://api.github.com/repos/${config.github_owner}/landing-page-assets/contents/docs/${filename}`;

        const bodyStr = JSON.stringify({
          message: `feat: upload document ${filename} [skip ci]`,
          content: base64Content,
          branch: 'main'
        });

        const headers = {
          'Authorization': `token ${config.github_token}`,
          'Content-Type': 'application/json',
          'Accept': 'application/vnd.github.v3+json'
        };

        let lastErr = null;
        for (let attempt = 1; attempt <= 3; attempt++) {
          try {
            const putRes = await fetch(url, {
              method: 'PUT',
              headers: headers,
              body: bodyStr
            });

            if (putRes.ok) {
              const result = await putRes.json();
              const commitSha = (result.commit && result.commit.sha) ? result.commit.sha : 'main';
              const rawUrl = `https://cdn.jsdelivr.net/gh/${config.github_owner}/landing-page-assets@${commitSha}/docs/${filename}`;
              return resolve(rawUrl);
            } else {
              const errorMsg = await putRes.text();
              lastErr = new Error(`GitHub Doc Upload Failed (${putRes.status}): ${errorMsg}`);
            }
          } catch (err) {
            lastErr = err;
          }
          if (attempt < 3) {
            await new Promise(r => setTimeout(r, 800));
          }
        }

        console.error('GitHub doc upload failed after 3 attempts:', lastErr);
        return reject(new Error('문서 서버 업로드에 실패했습니다. 18MB 이하 파일인지 확인 후 다시 시도해 주세요.'));
      } else {
        return reject(new Error('문서 업로드를 위해 관리자 로그인이 필요합니다.'));
      }
    };
    reader.onerror = () => reject(new Error('문서 파일을 읽지 못했습니다.'));
    reader.readAsDataURL(file);
  });
}
window.uploadDocFile = uploadDocFile;

const OFFICIAL_DOC_CATEGORIES = [
  '건축물대장',
  '토지대장',
  '토지이용계획확인원',
  '지적도등본',
  '등기부등본(건물)',
  '등기부등본(토지)',
  '도면',
  '임대차현황표(수익률표)',
  '실거래가·상권분석',
  '인허가·시설확인서'
];
window.OFFICIAL_DOC_CATEGORIES = OFFICIAL_DOC_CATEGORIES;

// --- Analytics & Logging Helpers ---
function getReferrerSource() {
    const ref = document.referrer || '';
    if (!ref) return '직접 접속 / 카카오톡 링크';
    try {
        const url = new URL(ref);
        const host = url.hostname.toLowerCase();
        if (host.includes('naver.com')) return '네이버 (Naver)';
        if (host.includes('google.com') || host.includes('google.co.kr')) return '구글 (Google)';
        if (host.includes('daum.net') || host.includes('kakao.com')) return '다음 / 카카오';
        if (host.includes('instagram.com') || host.includes('facebook.com')) return 'SNS (인스타/페북)';
        if (host.includes('chatgpt.com')) return 'ChatGPT (AI 추천 검색)';
        if (host.includes('choi114.com') || host.endsWith('vercel.app') || host.includes('vercel.app') || host.includes('localhost') || host.includes('127.0.0.1')) return '내부 이동';
        return host.replace('www.', '');
    } catch(e) {
        return '직접 접속 / 카카오톡 링크';
    }
}

function getKSTDateStr(offsetDays = 0) {
    try {
        const d = new Date();
        if (offsetDays !== 0) {
            d.setDate(d.getDate() + offsetDays);
        }
        return d.toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
    } catch(e) {
        const d = new Date(Date.now() + (9 * 3600 * 1000) + (offsetDays * 86400 * 1000));
        return d.toISOString().split('T')[0];
    }
}

function extractExternalSearchInflow() {
    try {
        const ref = document.referrer || '';
        const source = getReferrerSource();
        let shortEngine = '';
        if (source.includes('네이버')) shortEngine = '네이버';
        else if (source.includes('구글')) shortEngine = '구글';
        else if (source.includes('다음')) shortEngine = '다음/카카오';
        else if (source.includes('ChatGPT')) shortEngine = 'ChatGPT';

        const paramNames = ['query', 'q', 'oquery', 'acq', 'n_query', 'utm_term', 'keyword', 'k', 'wd', 'p', 'text'];

        // 1. Check current URL query parameters (e.g. utm_term, n_query, keyword)
        const curParams = new URLSearchParams(window.location.search);
        for (const pName of paramNames) {
            const val = curParams.get(pName);
            if (val && val.trim().length >= 2) {
                return {
                    keyword: val.trim(),
                    source: shortEngine || '검색유입'
                };
            }
        }

        // 2. Check document.referrer query parameters (only real search query parameters)
        if (ref) {
            try {
                const refUrl = new URL(ref);
                for (const pName of paramNames) {
                    const val = refUrl.searchParams.get(pName);
                    if (val && val.trim().length >= 2) {
                        return {
                            keyword: val.trim(),
                            source: shortEngine || '검색유입'
                        };
                    }
                }
            } catch (e) {}
        }
    } catch (e) {}
    return null;
}

function isAutomatedBotTraffic() {
    try {
        if (typeof navigator === 'undefined') return true;
        if (navigator.webdriver === true) return true;
        if (typeof document !== 'undefined' && document.visibilityState === 'prerender') return true;
        const ua = String(navigator.userAgent || '').trim();
        if (!ua) return true;
        if (/bot|crawl|spider|slurp|googlebot|bingbot|yeti|naverbot|daumoa|yandex|baiduspider|duckduckbot|facebookexternalhit|facebot|twitterbot|kakaotalk-scrap|kakaostory|slackbot|discordbot|telegrambot|whatsapp|linkedinbot|applebot|petalbot|ahrefsbot|semrushbot|mj12bot|dotbot|bytespider|gptbot|claudebot|oai-searchbot|perplexitybot|headlesschrome|playwright|puppeteer|selenium|phantomjs|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|curl\/|wget\/|python-requests|axios\/|go-http-client/i.test(ua)) {
            return true;
        }
    } catch (e) {}
    return false;
}

function isAdminOrInternalAnalyticsContext() {
    try {
        if (isAutomatedBotTraffic()) return true;
        const path = (window.location.pathname || '').toLowerCase();
        const search = (window.location.search || '').toLowerCase();
        if (path.includes('admin') || path.includes('news-write') || search.includes('preview=admin')) return true;
        if (typeof isAdmin === 'function' && isAdmin()) return true;
    } catch (e) {}
    return false;
}

let _didRecordPageViewThisLoad = false;

function computeVisitorSessionMeta(todayStr) {
    let isNewVisitor = false;
    try {
        if (localStorage.getItem('choi_uv_date') !== todayStr) {
            localStorage.setItem('choi_uv_date', todayStr);
            isNewVisitor = true;
        }
    } catch (e) {}

    let isSessionFirst = false;
    try {
        if (!sessionStorage.getItem('choi_session_entered')) {
            sessionStorage.setItem('choi_session_entered', '1');
            isSessionFirst = true;
        }
    } catch (e) { isSessionFirst = true; }

    const rawSource = getReferrerSource();
    // 새로고침이나 같은 세션 내 재접속(referrer 비어있음)을 '직접 접속'으로 중복 부풀리지 않고 '내부 이동'으로 처리
    const source = (rawSource === '직접 접속 / 카카오톡 링크' && !isSessionFirst) ? '내부 이동' : rawSource;
    return { isNewVisitor, isSessionFirst, rawSource, source };
}

function recordPageView() {
    try {
        if (isAdminOrInternalAnalyticsContext()) return;
        if (_didRecordPageViewThisLoad) return;
        _didRecordPageViewThisLoad = true;
        const todayStr = getKSTDateStr();
        const { isNewVisitor, source } = computeVisitorSessionMeta(todayStr);

        let pageData = JSON.parse(localStorage.getItem('analytics_page_views') || '{"total":0,"today":0,"date":""}');
        if (pageData.date !== todayStr) {
            pageData.date = todayStr;
            pageData.today = 0;
        }
        pageData.total += 1;
        pageData.today += 1;
        localStorage.setItem('analytics_page_views', JSON.stringify(pageData));

        let dailyHistory = JSON.parse(localStorage.getItem('analytics_daily_history') || '{}');
        if (!dailyHistory[todayStr]) {
            dailyHistory[todayStr] = { date: todayStr, count: 0, uniqueCount: 0, referrers: {}, postViews: {}, searchKeywords: {} };
        }
        dailyHistory[todayStr].count += 1;
        if (isNewVisitor) {
            dailyHistory[todayStr].uniqueCount = (dailyHistory[todayStr].uniqueCount || 0) + 1;
        }

        if (source !== '내부 이동') {
            if (!dailyHistory[todayStr].referrers) dailyHistory[todayStr].referrers = {};
            dailyHistory[todayStr].referrers[source] = (dailyHistory[todayStr].referrers[source] || 0) + 1;

            let shortEngine = '';
            if (source.includes('네이버')) shortEngine = '네이버';
            else if (source.includes('구글')) shortEngine = '구글';
            else if (source.includes('다음')) shortEngine = '다음/카카오';
            else if (source.includes('ChatGPT')) shortEngine = 'AI 검색';

            if (shortEngine) {
                try {
                    sessionStorage.setItem('choi_search_inflow_engine', shortEngine);
                    sessionStorage.setItem('choi_search_inflow_landed', '0');
                } catch (e) {}
            }
        }

        const inflow = (source !== '내부 이동') ? extractExternalSearchInflow() : null;
        if (inflow && inflow.keyword) {
            if (!dailyHistory[todayStr].searchKeywords) dailyHistory[todayStr].searchKeywords = {};
            const kKey = `[${inflow.source}] ${inflow.keyword}`;
            dailyHistory[todayStr].searchKeywords[kKey] = (dailyHistory[todayStr].searchKeywords[kKey] || 0) + 1;
            recordSearchQuery(inflow.keyword, inflow.source);
        }

        const keys = Object.keys(dailyHistory).sort();
        if (keys.length > 30) {
            keys.slice(0, keys.length - 30).forEach(k => delete dailyHistory[k]);
        }
        localStorage.setItem('analytics_daily_history', JSON.stringify(dailyHistory));

        // Sync pageview to server for unified cross-device analytics
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: 'pageview',
                isNewVisitor,
                referrer: source,
                inflowKeyword: inflow ? inflow.keyword : '',
                inflowSource: inflow ? inflow.source : ''
            })
        }).catch(() => {});
    } catch(e){}
}

try {
    if (!window.__SKIP_AUTO_PAGEVIEW__) {
        recordPageView();
    }
} catch(e){}

function recordSearchQuery(query, source = '홈페이지 검색') {
    if (!query || typeof query !== 'string') return;
    const cleanQ = query.trim();
    if (cleanQ.length < 2) return;
    try {
        const todayStr = getKSTDateStr();
        const logs = JSON.parse(localStorage.getItem('analytics_search_logs') || '[]');
        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const logObj = {
            query: cleanQ,
            source: source || '홈페이지 검색',
            device: isMobile ? 'mobile' : 'desktop',
            timestamp: Date.now(),
            date: new Date().toLocaleString('ko-KR'),
            dateKey: todayStr
        };
        logs.unshift(logObj);
        if (logs.length > 2000) logs.pop();
        localStorage.setItem('analytics_search_logs', JSON.stringify(logs));

        // Sync search log to server for real-time cross-device analytics
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(logObj)
        }).catch(() => {});
    } catch(e){}
}

const _inquiryClickDebounce = {};
function trackInquiryClick(channel = 'call', postId = 'general', title = '', propNumber = '') {
    try {
        const normCh = (channel === 'kakao' || channel === 'callback' || channel === 'sms') ? channel : 'call';
        // Never drop real submitted callback/sms requests even if tested from admin browser
        if (normCh !== 'callback' && normCh !== 'sms' && typeof isAdminOrInternalAnalyticsContext === 'function' && isAdminOrInternalAnalyticsContext()) return;
        const pid = String(postId || 'general').trim();
        const key = `${normCh}:${pid}`;
        const now = Date.now();
        if (_inquiryClickDebounce[key] && (now - _inquiryClickDebounce[key]) < 3000) return;
        _inquiryClickDebounce[key] = now;

        const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');
        const payload = JSON.stringify({
            type: 'inquiry_click',
            channel: normCh,
            postId: pid,
            propNumber: String(propNumber || '').trim(),
            title: String(title || '').trim().slice(0, 120),
            device: isMobile ? 'mobile' : 'desktop'
        });

        if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            try {
                const blob = new Blob([payload], { type: 'application/json' });
                if (navigator.sendBeacon('/api/analytics', blob)) return;
            } catch (_) {}
        }
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true
        }).catch(() => {});
    } catch (e) {}
}
window.trackInquiryClick = trackInquiryClick;

function recordPostView(postId, postTitle) {
    if (!postId) return;
    if (isAdminOrInternalAnalyticsContext()) return;
    try {
        const todayStr = getKSTDateStr();
        const shouldBundlePageview = !_didRecordPageViewThisLoad;
        let isNewVisitor = false;
        let source = getReferrerSource();

        if (shouldBundlePageview) {
            _didRecordPageViewThisLoad = true;
            const meta = computeVisitorSessionMeta(todayStr);
            isNewVisitor = meta.isNewVisitor;
            source = meta.source;

            let pageData = JSON.parse(localStorage.getItem('analytics_page_views') || '{"total":0,"today":0,"date":""}');
            if (pageData.date !== todayStr) {
                pageData.date = todayStr;
                pageData.today = 0;
            }
            pageData.total += 1;
            pageData.today += 1;
            localStorage.setItem('analytics_page_views', JSON.stringify(pageData));
        }

        const views = JSON.parse(localStorage.getItem('analytics_post_views') || '{}');
        if (!views[postId]) {
            views[postId] = { id: postId, title: postTitle || '매물 상세', count: 0, lastViewed: Date.now() };
        }
        views[postId].count += 1;
        views[postId].lastViewed = Date.now();
        if (postTitle) views[postId].title = postTitle;
        localStorage.setItem('analytics_post_views', JSON.stringify(views));

        let dailyHistory = JSON.parse(localStorage.getItem('analytics_daily_history') || '{}');
        if (!dailyHistory[todayStr]) {
            dailyHistory[todayStr] = { date: todayStr, count: 0, uniqueCount: 0, referrers: {}, postViews: {}, searchKeywords: {} };
        }
        if (shouldBundlePageview) {
            dailyHistory[todayStr].count = (dailyHistory[todayStr].count || 0) + 1;
            if (isNewVisitor) {
                dailyHistory[todayStr].uniqueCount = (dailyHistory[todayStr].uniqueCount || 0) + 1;
            }
            if (source !== '내부 이동') {
                if (!dailyHistory[todayStr].referrers) dailyHistory[todayStr].referrers = {};
                dailyHistory[todayStr].referrers[source] = (dailyHistory[todayStr].referrers[source] || 0) + 1;
            }
        }
        if (!dailyHistory[todayStr].postViews) dailyHistory[todayStr].postViews = {};
        dailyHistory[todayStr].postViews[postId] = (dailyHistory[todayStr].postViews[postId] || 0) + 1;

        let inflowLandingEngine = '';
        if (source.includes('네이버')) inflowLandingEngine = '네이버';
        else if (source.includes('구글')) inflowLandingEngine = '구글';
        else if (source.includes('다음')) inflowLandingEngine = '다음/카카오';
        else if (source.includes('ChatGPT')) inflowLandingEngine = 'AI 검색';

        if (!inflowLandingEngine) {
            try {
                const sessEng = sessionStorage.getItem('choi_search_inflow_engine') || '';
                const sessLanded = sessionStorage.getItem('choi_search_inflow_landed') || '0';
                if (sessEng && sessLanded === '0') {
                    inflowLandingEngine = sessEng;
                }
            } catch (e) {}
        }

        if (inflowLandingEngine) {
            try {
                sessionStorage.setItem('choi_search_inflow_landed', '1');
            } catch (e) {}
            if (!dailyHistory[todayStr].inflowLandings) dailyHistory[todayStr].inflowLandings = {};
            const lKey = `${inflowLandingEngine}||${postId}`;
            dailyHistory[todayStr].inflowLandings[lKey] = (dailyHistory[todayStr].inflowLandings[lKey] || 0) + 1;
        }

        const inflow = (source !== '내부 이동' && postTitle) ? extractExternalSearchInflow() : null;
        if (inflow && inflow.keyword) {
            if (!dailyHistory[todayStr].searchKeywords) dailyHistory[todayStr].searchKeywords = {};
            const kKey = `[${inflow.source}] ${inflow.keyword}`;
            dailyHistory[todayStr].searchKeywords[kKey] = (dailyHistory[todayStr].searchKeywords[kKey] || 0) + 1;
            if (shouldBundlePageview) recordSearchQuery(inflow.keyword, inflow.source);
        }

        localStorage.setItem('analytics_daily_history', JSON.stringify(dailyHistory));

        // Sync atomically to server in ONE request (zero 409 collision between pageview & postview!)
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: shouldBundlePageview ? 'pageview_and_postview' : 'postview',
                isNewVisitor,
                referrer: source,
                postId,
                postTitle,
                inflowLandingEngine,
                inflowKeyword: inflow ? inflow.keyword : '',
                inflowSource: inflow ? inflow.source : ''
            })
        }).catch(() => {});
    } catch(e){}
}

function getAnalyticsSummary(remoteData = null) {
    try {
        const searchLogs = JSON.parse(localStorage.getItem('analytics_search_logs') || '[]');
        const postViews = JSON.parse(localStorage.getItem('analytics_post_views') || '{}');
        
        let pageData = JSON.parse(localStorage.getItem('analytics_page_views') || '{"total":0,"today":0,"date":""}');
        let dailyHistory = JSON.parse(localStorage.getItem('analytics_daily_history') || '{}');

        if (remoteData && typeof remoteData === 'object') {
            if (remoteData.todayDate) {
                pageData.date = remoteData.todayDate;
                pageData.today = remoteData.todayPageviews || 0;
            }
            if (remoteData.totalPageviews) {
                pageData.total = remoteData.totalPageviews;
            }
            if (remoteData.dailyHistory && typeof remoteData.dailyHistory === 'object') {
                dailyHistory = remoteData.dailyHistory;
            }
        }

        const todayStr = getKSTDateStr();
        if (pageData.date !== todayStr) {
            pageData.date = todayStr;
            pageData.today = (remoteData && remoteData.todayDate === todayStr) ? (remoteData.todayPageviews || 0) : 0;
        }

        const datesList = [];
        for (let i = 6; i >= 0; i--) {
            const ds = getKSTDateStr(-i);
            const entry = dailyHistory[ds] || { date: ds, count: 0, referrers: {}, postViews: {} };
            if (ds === todayStr) {
                entry.count = Math.max(entry.count || 0, pageData.today || 0);
            }
            datesList.push({
                date: ds.slice(5),
                fullDate: ds,
                count: entry.count || 0,
                uniqueCount: entry.uniqueCount || 0,
                referrers: entry.referrers || {},
                postViews: entry.postViews || {}
            });
        }

        // Helper: Format referrer list for a given referrers map (Strictly actual external/first-entry inflows; NEVER inflate with internal page clicks!)
        const calcReferrers = (refMap) => {
            const mapCopy = {};
            let currentSum = 0;
            if (refMap && typeof refMap === 'object') {
                Object.entries(refMap).forEach(([src, count]) => {
                    const c = count || 0;
                    if (c <= 0) return;
                    if (src === '내부 이동' || src.includes('vercel.app') || src.includes('choi114.com') || src.includes('localhost') || src.includes('127.0.0.1')) {
                        return;
                    }
                    let cleanSrc = src;
                    if (cleanSrc.includes('chatgpt.com')) cleanSrc = 'ChatGPT (AI 추천 검색)';
                    mapCopy[cleanSrc] = (mapCopy[cleanSrc] || 0) + c;
                    currentSum += c;
                });
            }

            return Object.entries(mapCopy)
                .filter(([_, count]) => count > 0)
                .map(([source, count]) => ({
                    source,
                    count,
                    pct: currentSum > 0 ? Math.round((count / currentSum) * 100) : 0
                }))
                .sort((a, b) => b.count - a.count);
        };

        // Calculate total 7 days visits
        let total7DaysVisits = 0;
        datesList.forEach(d => { total7DaysVisits += (d.count || 0); });

        // Calculate all time total visits
        let totalAllVisits = pageData.total || 0;
        Object.values(dailyHistory).forEach(day => {
            totalAllVisits = Math.max(totalAllVisits, day.count || 0);
        });

        // All Referrers
        const allRefMap = {};
        let allVisitsSum = 0;
        Object.values(dailyHistory).forEach(day => {
            allVisitsSum += (day.count || 0);
            if (day.referrers) {
                Object.entries(day.referrers).forEach(([src, count]) => {
                    allRefMap[src] = (allRefMap[src] || 0) + count;
                });
            }
        });
        const topReferrersAll = calcReferrers(allRefMap, Math.max(pageData.total || 0, allVisitsSum));

        // 1) Helper to format topViews from a given postViews map
        const calcTopViews = (pvMap) => {
            if (!pvMap || typeof pvMap !== 'object') return [];
            return Object.entries(pvMap)
                .map(([id, count]) => ({
                    id,
                    title: postViews[id] ? postViews[id].title : '매물 상세',
                    count: count || 0
                }))
                .filter(item => item.count > 0)
                .sort((a, b) => b.count - a.count)
                .slice(0, 10);
        };

        const yesterdayStr = getKSTDateStr(-1);
        const day2Str = getKSTDateStr(-2);

        // 2) Today Referrers & Top Views
        const todayEntry = dailyHistory[todayStr] || { count: pageData.today || 0, referrers: {}, postViews: {} };
        const todayVisitCount = Math.max(pageData.today || 0, todayEntry.count || 0);
        const topReferrersToday = calcReferrers(todayEntry.referrers || {}, todayVisitCount);
        const todayTopViews = calcTopViews(todayEntry.postViews || {});

        // 3) Yesterday Referrers & Top Views
        const yesterdayEntry = dailyHistory[yesterdayStr] || { count: 0, referrers: {}, postViews: {} };
        const topReferrersYesterday = calcReferrers(yesterdayEntry.referrers || {}, yesterdayEntry.count || 0);
        const yesterdayTopViews = calcTopViews(yesterdayEntry.postViews || {});

        // 4) 3 Days (Recent 3 days: day2Str, yesterdayStr, todayStr) Referrers & Top Views
        const ref3Map = {};
        const pv3Map = {};
        let total3DaysVisits = 0;
        [day2Str, yesterdayStr, todayStr].forEach(ds => {
            const entry = dailyHistory[ds];
            if (entry) {
                total3DaysVisits += (entry.count || 0);
                if (entry.referrers) {
                    Object.entries(entry.referrers).forEach(([src, count]) => {
                        ref3Map[src] = (ref3Map[src] || 0) + count;
                    });
                }
                if (entry.postViews) {
                    Object.entries(entry.postViews).forEach(([id, count]) => {
                        pv3Map[id] = (pv3Map[id] || 0) + count;
                    });
                }
            }
        });
        const topReferrers3Days = calcReferrers(ref3Map, total3DaysVisits);
        const days3TopViews = calcTopViews(pv3Map);

        // 5) Recent 7 Days Referrers & Top Views
        const ref7Map = {};
        const pv7Map = {};
        datesList.forEach(d => {
            if (d.referrers) {
                Object.entries(d.referrers).forEach(([src, count]) => {
                    ref7Map[src] = (ref7Map[src] || 0) + count;
                });
            }
            if (d.postViews) {
                Object.entries(d.postViews).forEach(([id, count]) => {
                    pv7Map[id] = (pv7Map[id] || 0) + count;
                });
            }
        });
        const topReferrers7Days = calcReferrers(ref7Map, total7DaysVisits);
        const days7TopViews = calcTopViews(pv7Map);

        let mobileCount = 0;
        let desktopCount = 0;

        const getLogDateKey = (log) => {
            if (log && log.dateKey) return log.dateKey;
            if (log && log.timestamp) {
                try {
                    return new Date(Number(log.timestamp)).toLocaleDateString('sv-SE', { timeZone: 'Asia/Seoul' });
                } catch (e) {
                    return new Date(Number(log.timestamp) + 9 * 3600 * 1000).toISOString().split('T')[0];
                }
            }
            return '';
        };

        searchLogs.forEach(log => {
            if (log.device === 'mobile') mobileCount++;
            else desktopCount++;
        });

        // Build Top 50 Search & Inflow Keywords for a given set of dates (null = all time)
        const calcTopQueriesByPeriod = (allowedDatesSet = null) => {
            const kwMap = {}; // key: "source||query" -> { query, source, count }

            const addKw = (rawQuery, rawSource, cnt = 1) => {
                if (!rawQuery || cnt <= 0) return;
                let q = String(rawQuery).trim();
                let src = String(rawSource || '홈페이지 검색').trim();
                const prefixMatch = q.match(/^\[([^\]]+)\]\s*(.+)$/);
                if (prefixMatch) {
                    src = prefixMatch[1].trim();
                    q = prefixMatch[2].trim();
                }
                if (q.length < 2) return;
                // Exclude property post titles that were previously inferred as search queries
                const wordCount = q.split(/\s+/).filter(Boolean).length;
                if (wordCount >= 5 && q.length >= 18) return;
                if (q.includes('최가네부동산') && q.length >= 15) return;
                const mapKey = `${src}||${q}`;
                if (!kwMap[mapKey]) {
                    kwMap[mapKey] = { query: q, source: src, count: 0 };
                }
                kwMap[mapKey].count += cnt;
            };

            // 1) Explicit searchLogs (from website search bar + real URL search parameters)
            searchLogs.forEach(log => {
                if (!log || !log.query) return;
                const dKey = getLogDateKey(log);
                if (allowedDatesSet && !allowedDatesSet.has(dKey)) return;
                addKw(log.query, log.source || '홈페이지 검색', 1);
            });

            return Object.values(kwMap)
                .filter(it => it.count > 0)
                .sort((a, b) => b.count - a.count)
                .slice(0, 50);
        };

        const dates7Set = new Set(datesList.map(d => d.fullDate));
        const dates3Set = new Set([day2Str, yesterdayStr, todayStr]);

        const topQueries = calcTopQueriesByPeriod(null);
        const topQueriesToday = calcTopQueriesByPeriod(new Set([todayStr]));
        const topQueriesYesterday = calcTopQueriesByPeriod(new Set([yesterdayStr]));
        const topQueries3Days = calcTopQueriesByPeriod(dates3Set);
        const topQueries7Days = calcTopQueriesByPeriod(dates7Set);

        // Build Top 50 Search Engine Inflow Landed Properties (네이버·구글 검색 유입 도착 매물 TOP 50)
        const calcInflowLandingsByPeriod = (allowedDatesSet = null) => {
            const landMap = {}; // key: "engine||postId" -> { id, propNo, title, engine, count }

            const resolvePropMeta = (pid) => {
                const pvInfo = postViews[pid];
                let rawTitle = (pvInfo && pvInfo.title && pvInfo.title !== '매물 상세') ? pvInfo.title : '';
                const cleanTitle = rawTitle
                    ? String(rawTitle).replace(/\s*[-|]\s*최가네부동산.*$/i, '').trim()
                    : `매물번호 ${pid} 상세페이지`;
                let propNo = '';
                const mNo = cleanTitle.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/i);
                if (mNo) propNo = mNo[1];
                else if (/^\d{3,5}$/.test(String(pid))) propNo = String(pid);
                else propNo = String(pid).slice(-4);
                return { cleanTitle, propNo, hasRealTitle: Boolean(rawTitle) };
            };

            const addLanding = (engine, pid, cnt = 1) => {
                if (!pid || cnt <= 0) return;
                const { cleanTitle, propNo } = resolvePropMeta(pid);
                const eng = engine || '네이버';
                const key = `${eng}||${pid}`;
                if (!landMap[key]) {
                    landMap[key] = {
                        id: String(pid),
                        propNo,
                        title: cleanTitle,
                        engine: eng,
                        count: 0
                    };
                }
                landMap[key].count += cnt;
            };

            Object.entries(dailyHistory).forEach(([ds, dayEntry]) => {
                if (!dayEntry) return;
                if (allowedDatesSet && !allowedDatesSet.has(ds)) return;

                const hasExplicitLandings = dayEntry.inflowLandings && typeof dayEntry.inflowLandings === 'object' && Object.keys(dayEntry.inflowLandings).length > 0;
                if (hasExplicitLandings) {
                    Object.entries(dayEntry.inflowLandings).forEach(([lKey, cnt]) => {
                        const parts = String(lKey).split('||');
                        if (parts.length >= 2) {
                            addLanding(parts[0], parts.slice(1).join('||'), cnt || 0);
                        }
                    });
                } else if (dayEntry.postViews && typeof dayEntry.postViews === 'object') {
                    // Fallback for historical days before inflowLandings field existed:
                    // if that day had Naver/Google/AI search inflows, attribute viewed properties to the search engine
                    const refs = dayEntry.referrers || {};
                    const naverCnt = (refs['네이버 (Naver)'] || 0);
                    const googleCnt = (refs['구글 (Google)'] || 0);
                    const aiCnt = (refs['ChatGPT (AI 추천 검색)'] || 0);
                    const daumCnt = (refs['다음/카카오 (Daum)'] || 0);
                    const totalSearchRef = naverCnt + googleCnt + aiCnt + daumCnt;

                    if (totalSearchRef > 0) {
                        let dominantEngine = '네이버';
                        if (googleCnt > naverCnt && googleCnt >= aiCnt) dominantEngine = '구글';
                        else if (aiCnt > naverCnt && aiCnt > googleCnt) dominantEngine = 'AI 검색';
                        else if (daumCnt > naverCnt && daumCnt > googleCnt) dominantEngine = '다음/카카오';

                        Object.entries(dayEntry.postViews).forEach(([pid, vCnt]) => {
                            addLanding(dominantEngine, pid, vCnt || 1);
                        });
                    }
                }
            });

            return Object.values(landMap)
                .filter(it => it.count > 0)
                .sort((a, b) => b.count - a.count)
                .slice(0, 50);
        };

        const inflowLandings = calcInflowLandingsByPeriod(null);
        const inflowLandingsToday = calcInflowLandingsByPeriod(new Set([todayStr]));
        const inflowLandingsYesterday = calcInflowLandingsByPeriod(new Set([yesterdayStr]));
        const inflowLandings3Days = calcInflowLandingsByPeriod(dates3Set);
        const inflowLandings7Days = calcInflowLandingsByPeriod(dates7Set);

        const topViews = Object.values(postViews)
            .sort((a, b) => b.count - a.count)
            .slice(0, 10);

        return {
            searchLogs,
            topQueries,
            topQueriesToday,
            topQueriesYesterday,
            topQueries3Days,
            topQueries7Days,
            inflowLandings,
            inflowLandingsToday,
            inflowLandingsYesterday,
            inflowLandings3Days,
            inflowLandings7Days,
            topViews,
            todayTopViews,
            yesterdayTopViews,
            days3TopViews,
            days7TopViews,
            todayDate: todayStr,
            yesterdayDate: yesterdayStr,
            day3Date: day2Str,
            recent7Days: datesList,
            topReferrers: topReferrersAll,
            topReferrersToday,
            topReferrersYesterday,
            topReferrers3Days,
            topReferrers7Days,
            dailyHistory,
            totalSearches: searchLogs.length,
            mobileCount,
            desktopCount,
            totalPageviews: Math.max(pageData.total || 0, allVisitsSum || 0),
            todayPageviews: todayVisitCount,
            todayUniqueVisitors: Math.max((remoteData && remoteData.todayDate === todayStr ? (remoteData.todayUniqueVisitors || 0) : 0), (todayEntry.uniqueCount || 0)),
            postViewsMap: postViews,
            likes: (remoteData && remoteData.likes) ? remoteData.likes : {},
            totalLikes: (remoteData && remoteData.totalLikes) ? remoteData.totalLikes : 0,
            recentLikes: (remoteData && remoteData.recentLikes) ? remoteData.recentLikes : [],
            inquiries: (remoteData && remoteData.inquiries) ? remoteData.inquiries : { call: 0, kakao: 0, callback: 0, total: 0 },
            todayInquiries: (todayEntry && todayEntry.inquiries) ? todayEntry.inquiries : { call: 0, kakao: 0, callback: 0, total: 0 },
            postInquiries: (remoteData && remoteData.postInquiries) ? remoteData.postInquiries : {},
            recentInquiries: (remoteData && remoteData.recentInquiries) ? remoteData.recentInquiries : []
        };
    } catch(e) {
        return { searchLogs: [], topQueries: [], topViews: [], todayTopViews: [], yesterdayTopViews: [], days3TopViews: [], days7TopViews: [], todayDate: '', yesterdayDate: '', day3Date: '', recent7Days: [], topReferrers: [], topReferrersToday: [], topReferrersYesterday: [], topReferrers3Days: [], topReferrers7Days: [], dailyHistory: {}, totalSearches: 0, mobileCount: 0, desktopCount: 0, totalPageviews: 0, todayPageviews: 0, postViewsMap: {}, inquiries: { call: 0, kakao: 0, callback: 0, total: 0 }, todayInquiries: { call: 0, kakao: 0, callback: 0, total: 0 }, postInquiries: {}, recentInquiries: [] };
    }
}

function clearAnalyticsLogs() {
    localStorage.removeItem('analytics_search_logs');
    localStorage.removeItem('analytics_post_views');
    localStorage.removeItem('analytics_page_views');
    localStorage.removeItem('analytics_daily_history');
    fetch('/api/analytics', { method: 'DELETE', headers: { ...getAdminAuthHeaders() } }).catch(() => {});
}

// Multi-Device Analytics Sync Helpers
async function syncAnalyticsWithRemote() {
    try {
        let remoteData = null;

        try {
            const res = await fetch('data/analytics.json?t=' + Date.now());
            if (res.ok) {
                remoteData = await res.json();
            }
        } catch(e) {}

        if (!remoteData) return;

        let localPageData = JSON.parse(localStorage.getItem('analytics_page_views') || '{"total":0,"today":0}');
        let localDaily = JSON.parse(localStorage.getItem('analytics_daily_history') || '{}');
        let localLogs = JSON.parse(localStorage.getItem('analytics_search_logs') || '[]');
        let localViews = JSON.parse(localStorage.getItem('analytics_post_views') || '{}');

        // Scrub any vercel or internal referrers from local storage
        if (localDaily && typeof localDaily === 'object') {
            Object.values(localDaily).forEach(day => {
                if (day && day.referrers) {
                    Object.keys(day.referrers).forEach(k => {
                        if (k === '내부 이동' || k.includes('vercel.app') || k.includes('choi114.com') || k.includes('localhost') || k.includes('127.0.0.1')) {
                            delete day.referrers[k];
                        }
                    });
                }
            });
        }

        localPageData.total = Math.max(localPageData.total || 0, remoteData.totalPageviews || 0);

        if (remoteData.dailyHistory) {
            Object.entries(remoteData.dailyHistory).forEach(([date, dayObj]) => {
                if (!localDaily[date]) {
                    localDaily[date] = JSON.parse(JSON.stringify(dayObj));
                    if (localDaily[date].referrers) {
                        Object.keys(localDaily[date].referrers).forEach(k => {
                            if (k === '내부 이동' || k.includes('vercel.app') || k.includes('choi114.com') || k.includes('localhost') || k.includes('127.0.0.1')) {
                                delete localDaily[date].referrers[k];
                            }
                        });
                    }
                } else {
                    localDaily[date].count = Math.max(localDaily[date].count || 0, dayObj.count || 0);
                    if (dayObj.referrers) {
                        if (!localDaily[date].referrers) localDaily[date].referrers = {};
                        Object.entries(dayObj.referrers).forEach(([src, cnt]) => {
                            if (src === '내부 이동' || src.includes('vercel.app') || src.includes('choi114.com') || src.includes('localhost') || src.includes('127.0.0.1')) return;
                            localDaily[date].referrers[src] = Math.max(localDaily[date].referrers[src] || 0, cnt);
                        });
                    }
                    if (dayObj.postViews) {
                        if (!localDaily[date].postViews) localDaily[date].postViews = {};
                        Object.entries(dayObj.postViews).forEach(([id, cnt]) => {
                            localDaily[date].postViews[id] = Math.max(localDaily[date].postViews[id] || 0, cnt);
                        });
                    }
                }
            });
        }

        if (Array.isArray(remoteData.searchLogs)) {
            const existingKeys = new Set(localLogs.map(l => (l.timestamp || 0) + '_' + l.query));
            remoteData.searchLogs.forEach(rl => {
                const key = (rl.timestamp || 0) + '_' + rl.query;
                if (!existingKeys.has(key)) {
                    localLogs.push(rl);
                    existingKeys.add(key);
                }
            });
            localLogs.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        }

        if (remoteData.postViews) {
            Object.entries(remoteData.postViews).forEach(([id, pvObj]) => {
                if (!localViews[id]) {
                    localViews[id] = pvObj;
                } else {
                    localViews[id].count = Math.max(localViews[id].count || 0, pvObj.count || 0);
                    if (pvObj.title) localViews[id].title = pvObj.title;
                }
            });
        }

        localStorage.setItem('analytics_page_views', JSON.stringify(localPageData));
        localStorage.setItem('analytics_daily_history', JSON.stringify(localDaily));
        localStorage.setItem('analytics_search_logs', JSON.stringify(localLogs));
        localStorage.setItem('analytics_post_views', JSON.stringify(localViews));
        // NOTE: Never overwrite remote GitHub analytics.json from client localStorage!
        // All analytics writes (pageview, postview, like, inflowLandings) are handled atomically server-side via /api/analytics.
    } catch(e) {}
}

async function pushAnalyticsToGithub(config, analyticsObj) {
    try {
        const path = 'data/analytics.json';
        const url = `https://api.github.com/repos/${config.github_owner}/landing-page-assets/contents/${path}`;
        const headers = {
            'Accept': 'application/vnd.github.v3+json',
            'Authorization': `token ${config.github_token}`
        };
        const getRes = await fetch(url, { headers });
        let sha = null;
        if (getRes.ok) {
            const data = await getRes.json();
            sha = data.sha;
        }

        const jsonStr = JSON.stringify(analyticsObj, null, 2);
        const utf8Bytes = new TextEncoder().encode(jsonStr);
        let binary = '';
        for (let i = 0; i < utf8Bytes.length; i++) {
            binary += String.fromCharCode(utf8Bytes[i]);
        }
        const contentBase64 = btoa(binary);

        const body = {
            message: 'stat: sync multi-device analytics data [skip ci] [skip vercel]',
            content: contentBase64
        };
        if (sha) body.sha = sha;

        await fetch(url, {
            method: 'PUT',
            headers: {
                ...headers,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        });
    } catch(e) {}
}

// Trigger background sync (admin only — public visitors do not view analytics)
try { if (isAdmin()) syncAnalyticsWithRemote(); } catch(e) {}

window.recordPageView = recordPageView;
window.recordSearchQuery = recordSearchQuery;
window.recordPostView = recordPostView;
window.getAnalyticsSummary = getAnalyticsSummary;
window.clearAnalyticsLogs = clearAnalyticsLogs;
window.syncAnalyticsWithRemote = syncAnalyticsWithRemote;

window.loadConfig = loadConfig;
window.isAdmin = isAdmin;
window.requireAdmin = requireAdmin;
window.getPosts = getPosts;
window.savePost = savePost;
window.deletePost = deletePost;
window.togglePostPrivate = togglePostPrivate;
window.bulkSetPostsPrivate = bulkSetPostsPrivate;
window.bulkNormalizePostAddresses = bulkNormalizePostAddresses;
window.normalizeDaeguGyeongbukAddress = normalizeDaeguGyeongbukAddress;
window.isStandardListingAddress = isStandardListingAddress;
window.auditListingStatutoryCompliance = auditListingStatutoryCompliance;
window.DAEGU_GYEONGBUK_DONG_PREFIX = DAEGU_GYEONGBUK_DONG_PREFIX;
window.renderMarkdown = renderMarkdown;
window.markdownToText = markdownToText;
window.uploadImageFile = uploadImageFile;
window.uploadVideoFile = uploadVideoFile;


// =============================================================
// NEW FEATURES: 4-in-1 Commercial Calculator, PIPA Lead Form
// =============================================================

function formatManwonKorean(manwon) {
    const n = Math.round(Number(manwon) || 0);
    if (n <= 0) return '0원';
    const eok = Math.floor(n / 10000);
    const rem = n % 10000;
    if (eok > 0 && rem > 0) return `${eok.toLocaleString()}억 ${rem.toLocaleString()}만원`;
    if (eok > 0) return `${eok.toLocaleString()}억원`;
    return `${rem.toLocaleString()}만원`;
}

function openCommercialCalculatorModal(preset = {}) {
    closePublicMobileDrawer();
    let modal = document.getElementById('fee-calculator-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'fee-calculator-modal';
        modal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center p-2.5 sm:p-4 bg-black/70 backdrop-blur-sm no-print';
        modal.onclick = (e) => { if (e.target === modal) closeFeeCalculator(); };
        modal.innerHTML = `
        <div class="bg-white dark:bg-[#0d1b3e] text-slate-900 dark:text-slate-100 w-full max-w-xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[92vh]">
            <div class="bg-[#003891] text-white px-4 py-3 sm:px-5 flex items-center justify-between">
                <div class="flex items-center gap-2 min-w-0">
                    <span class="material-symbols-outlined text-amber-300 text-[22px]">calculate</span>
                    <div class="min-w-0">
                        <h3 class="text-sm sm:text-base font-extrabold truncate">상가·사무실 실전 금융 계산기</h3>
                        <p id="calc-preset-subtitle" class="text-[11px] text-blue-100 truncate">대구·경산 월 고정비·환산보증금·매매수익률</p>
                    </div>
                </div>
                <button type="button" onclick="closeFeeCalculator()" class="text-white/80 hover:text-white text-xl font-bold px-1.5 cursor-pointer" aria-label="계산기 닫기">&times;</button>
            </div>

            <div class="grid grid-cols-3 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#07102b] text-[11px] sm:text-xs font-bold">
                <button id="calc-tab-1" type="button" onclick="switchCalcTab(1)" class="py-2.5 px-1 border-b-2 border-[#003891] text-[#003891] dark:text-blue-300 bg-white dark:bg-[#0d1b3e] cursor-pointer">월 고정비</button>
                <button id="calc-tab-2" type="button" onclick="switchCalcTab(2)" class="py-2.5 px-1 border-b-2 border-transparent text-slate-500 hover:text-slate-800 cursor-pointer">환산보증금</button>
                <button id="calc-tab-3" type="button" onclick="switchCalcTab(3)" class="py-2.5 px-1 border-b-2 border-transparent text-slate-500 hover:text-slate-800 cursor-pointer">매매수익률</button>
            </div>

            <div class="p-4 sm:p-5 overflow-y-auto space-y-4 text-xs sm:text-sm">
                <!-- TAB 1: Monthly Fixed Cost & Per-Pyeong -->
                <div id="calc-panel-1" class="space-y-3">
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1 text-slate-700 dark:text-slate-200">보증금 (만원)</label>
                            <input type="number" id="cc-dep" value="3000" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1 text-slate-700 dark:text-slate-200">월세 (만원 · VAT별도)</label>
                            <input type="number" id="cc-rent" value="200" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1 text-slate-700 dark:text-slate-200">월 관리비 (만원)</label>
                            <input type="number" id="cc-mgmt" value="20" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1 text-slate-700 dark:text-slate-200">전용 면적 (평)</label>
                            <input type="number" id="cc-pyeong" value="30" min="0" step="0.1" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div class="col-span-2">
                            <label class="block font-bold mb-1 text-slate-700 dark:text-slate-200">권리금 / 초기시설비 (만원 · 선택)</label>
                            <input type="number" id="cc-prem" value="0" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                    </div>
                    <div class="rounded-xl bg-blue-50/80 dark:bg-slate-800/80 border border-blue-200 dark:border-slate-700 p-3.5 space-y-2">
                        <div class="flex justify-between items-center">
                            <span class="text-slate-600 dark:text-slate-300 font-semibold">월 실질 총 지출 (월세+부가세10%+관리비)</span>
                            <span id="cc-res-monthly-total" class="text-base sm:text-lg font-black text-[#003891] dark:text-blue-300">240만원</span>
                        </div>
                        <div class="flex justify-between items-center text-xs">
                            <span class="text-slate-500 dark:text-slate-400">전용 평당 월세 (부가세 별도)</span>
                            <span id="cc-res-per-pyeong" class="font-extrabold text-slate-800 dark:text-slate-100">평당 6.7만원</span>
                        </div>
                        <div class="flex justify-between items-center text-xs">
                            <span class="text-slate-500 dark:text-slate-400">전용 평당 실질 고정비 (관리비·부가세 포함)</span>
                            <span id="cc-res-total-pyeong" class="font-extrabold text-slate-800 dark:text-slate-100">평당 8.0만원</span>
                        </div>
                        <div class="flex justify-between items-center text-xs pt-1.5 border-t border-blue-200/70 dark:border-slate-700">
                            <span class="text-slate-600 dark:text-slate-300 font-bold">초기 필요 자금 (보증금+권리금+첫달임대료)</span>
                            <span id="cc-res-initial-cash" class="font-black text-emerald-700 dark:text-emerald-300">3,240만원</span>
                        </div>
                    </div>
                </div>

                <!-- TAB 2: Converted Deposit (상가임대차보호법) -->
                <div id="calc-panel-2" class="hidden space-y-3">
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">지역 기준</label>
                            <select id="cc-law-region" onchange="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                                <option value="54000" selected>대구광역시 (5억4천)</option>
                                <option value="37000">경산시·기타 (3억7천)</option>
                                <option value="90000">서울특별시 (9억)</option>
                                <option value="69000">과밀억제·부산 (6억9천)</option>
                            </select>
                        </div>
                        <div>
                            <label class="block font-bold mb-1">보증금 (만원)</label>
                            <input type="number" id="cc-law-dep" value="3000" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">월세 (만원)</label>
                            <input type="number" id="cc-law-rent" value="200" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                    </div>
                    <div id="cc-law-result-box" class="rounded-xl p-3.5 border space-y-2">
                        <div class="flex justify-between items-center">
                            <span class="font-semibold text-slate-600 dark:text-slate-300">환산보증금 (보증금 + 월세×100)</span>
                            <span id="cc-res-conv-deposit" class="text-base sm:text-lg font-black text-[#003891] dark:text-blue-300">2억 3,000만원</span>
                        </div>
                        <p id="cc-res-law-verdict" class="text-xs font-bold leading-relaxed"></p>
                        <p class="text-[11px] text-slate-500 dark:text-slate-400">※ 환산보증금을 초과하더라도 10년 계약갱신요구권·대항력·권리금 회수기회 보호 규정은 적용됩니다(단, 5% 증액 상한은 기준 이하에만 적용).</p>
                    </div>
                </div>

                <!-- TAB 3: Building / Commercial Sale Yield -->
                <div id="calc-panel-3" class="hidden space-y-3">
                    <div class="grid grid-cols-2 gap-2.5">
                        <div>
                            <label class="block font-bold mb-1">매매가 (만원)</label>
                            <input type="number" id="cc-sale-price" value="150000" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">총 임대 보증금 (만원)</label>
                            <input type="number" id="cc-sale-dep" value="15000" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">월 임대수익 합계 (만원)</label>
                            <input type="number" id="cc-sale-rent" value="650" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div>
                            <label class="block font-bold mb-1">대출 금액 (만원)</label>
                            <input type="number" id="cc-sale-loan" value="80000" min="0" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                        <div class="col-span-2">
                            <label class="block font-bold mb-1">예상 대출 금리 (연 %)</label>
                            <input type="number" id="cc-sale-rate" value="4.5" min="0" max="20" step="0.1" oninput="runCommercialCalcAll()" class="w-full p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654] font-bold">
                        </div>
                    </div>
                    <div class="rounded-xl bg-emerald-50/80 dark:bg-slate-800/80 border border-emerald-200 dark:border-slate-700 p-3.5 space-y-2">
                        <div class="flex justify-between items-center">
                            <span class="font-bold text-slate-700 dark:text-slate-200">실투자금 대비 연 수익률 (세전)</span>
                            <span id="cc-res-yield-pct" class="text-lg font-black text-emerald-700 dark:text-emerald-300">-</span>
                        </div>
                        <div class="flex justify-between items-center text-xs">
                            <span class="text-slate-600 dark:text-slate-300">필요 실투자금 (매매가 - 보증금 - 대출)</span>
                            <span id="cc-res-equity" class="font-extrabold text-slate-900 dark:text-white">-</span>
                        </div>
                        <div class="flex justify-between items-center text-xs">
                            <span class="text-slate-600 dark:text-slate-300">월 대출이자 / 월 순현금흐름</span>
                            <span id="cc-res-net-month" class="font-bold text-slate-800 dark:text-slate-200">-</span>
                        </div>
                        <p class="text-[11px] text-slate-500">※ 취득세(상가 4.6%)·부대비용·공실률·재산세는 제외한 단순 시뮬레이션입니다.</p>
                    </div>
                </div>
            </div>

            <div class="px-4 py-3 bg-slate-50 dark:bg-[#07102b] border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <a href="tel:010-3548-4000" class="px-3.5 py-2 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-bold text-xs flex items-center gap-1 no-underline">
                    <span class="material-symbols-outlined text-[16px]">call</span> 조건 맞춤 상담
                </a>
                <button type="button" onclick="closeFeeCalculator()" class="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs cursor-pointer">닫기</button>
            </div>
        </div>`;
        document.body.appendChild(modal);
    }

    // Apply optional listing preset values (in manwon / pyeong)
    const setVal = (id, v) => { const el = document.getElementById(id); if (el && v !== undefined && v !== null && !Number.isNaN(Number(v))) el.value = Math.round(Number(v) * 10) / 10; };
    const sub = document.getElementById('calc-preset-subtitle');
    if (sub) sub.textContent = preset.label ? String(preset.label) : '대구·경산 월 고정비·환산보증금·매매수익률';

    const depVal = preset.depositManwon ?? preset.depositMan;
    const rentVal = preset.rentManwon ?? preset.rentMan;
    const mgmtVal = preset.mgmtManwon ?? preset.mgmtMan;
    const saleVal = preset.saleManwon ?? preset.saleMan;

    if (depVal > 0) {
        setVal('cc-dep', depVal);
        setVal('cc-law-dep', depVal);
    }
    if (rentVal > 0) {
        setVal('cc-rent', rentVal);
        setVal('cc-law-rent', rentVal);
    }
    if (mgmtVal >= 0 && mgmtVal !== undefined && mgmtVal !== null) {
        setVal('cc-mgmt', mgmtVal);
    }
    if (preset.pyeong > 0) setVal('cc-pyeong', preset.pyeong);
    if (saleVal > 0) {
        setVal('cc-sale-price', saleVal);
    }
    if (preset.region && /경산|gyeongsan/i.test(String(preset.region))) {
        const rg = document.getElementById('cc-law-region');
        if (rg) rg.value = '37000';
    }

    const resolveTab = (t) => {
        if (t === 'yield' || t === 4 || t === '4' || t === 3 || t === '3') return 3;
        if (t === 'converted' || t === 'law' || t === 2 || t === '2') return 2;
        if (t === 'monthly' || t === 1 || t === '1') return 1;
        return (saleVal > 0 && !(rentVal > 0)) ? 3 : 1;
    };
    switchCalcTab(resolveTab(preset.tab));
    runCommercialCalcAll();
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function showFeeCalculator(preset) {
    openCommercialCalculatorModal(preset || {});
}

function closeFeeCalculator() {
    const modal = document.getElementById('fee-calculator-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}

function switchCalcTab(idx) {
    const target = (idx === 4) ? 3 : (idx >= 1 && idx <= 3 ? idx : 1);
    for (let i = 1; i <= 3; i++) {
        const btn = document.getElementById('calc-tab-' + i);
        const panel = document.getElementById('calc-panel-' + i);
        if (!btn || !panel) continue;
        if (i === target) {
            btn.className = 'py-2.5 px-1 border-b-2 border-[#003891] text-[#003891] dark:text-blue-300 bg-white dark:bg-[#0d1b3e] font-black cursor-pointer';
            panel.classList.remove('hidden');
        } else {
            btn.className = 'py-2.5 px-1 border-b-2 border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer';
            panel.classList.add('hidden');
        }
    }
}

function runCommercialCalcAll() {
    // Tab 1: Monthly fixed cost
    const dep = Math.max(0, parseFloat(document.getElementById('cc-dep')?.value) || 0);
    const rent = Math.max(0, parseFloat(document.getElementById('cc-rent')?.value) || 0);
    const mgmt = Math.max(0, parseFloat(document.getElementById('cc-mgmt')?.value) || 0);
    const pyeong = Math.max(0, parseFloat(document.getElementById('cc-pyeong')?.value) || 0);
    const prem = Math.max(0, parseFloat(document.getElementById('cc-prem')?.value) || 0);
    const vat = rent * 0.1;
    const monthlyTotal = rent + vat + mgmt;
    const initCash = dep + prem + monthlyTotal;

    const elMonthly = document.getElementById('cc-res-monthly-total');
    const elPerP = document.getElementById('cc-res-per-pyeong');
    const elTotP = document.getElementById('cc-res-total-pyeong');
    const elInit = document.getElementById('cc-res-initial-cash');
    if (elMonthly) elMonthly.textContent = `${Math.round(monthlyTotal * 10) / 10}만원 (부가세 ${Math.round(vat * 10) / 10}만 포함)`;
    if (elPerP) elPerP.textContent = pyeong > 0 ? `평당 ${(rent / pyeong).toFixed(1)}만원` : '평수 입력 필요';
    if (elTotP) elTotP.textContent = pyeong > 0 ? `평당 ${(monthlyTotal / pyeong).toFixed(1)}만원` : '평수 입력 필요';
    if (elInit) elInit.textContent = formatManwonKorean(initCash);

    // Tab 2: Converted deposit
    const limitMan = parseFloat(document.getElementById('cc-law-region')?.value) || 54000;
    const lDep = Math.max(0, parseFloat(document.getElementById('cc-law-dep')?.value) || 0);
    const lRent = Math.max(0, parseFloat(document.getElementById('cc-law-rent')?.value) || 0);
    const conv = lDep + (lRent * 100);
    const elConv = document.getElementById('cc-res-conv-deposit');
    const elVerd = document.getElementById('cc-res-law-verdict');
    const box = document.getElementById('cc-law-result-box');
    if (elConv) elConv.textContent = formatManwonKorean(conv);
    if (elVerd && box) {
        if (conv <= limitMan) {
            box.className = 'rounded-xl p-3.5 border border-emerald-200 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-800 space-y-2';
            elVerd.className = 'text-xs font-bold leading-relaxed text-emerald-800 dark:text-emerald-200';
            elVerd.textContent = `✅ 기준(${formatManwonKorean(limitMan)}) 이하 — 상가임대차보호법 전면 적용 대상입니다 (연 5% 임대료 증액 상한·우선변제권 등 보호).`;
        } else {
            box.className = 'rounded-xl p-3.5 border border-amber-200 bg-amber-50/80 dark:bg-amber-950/30 dark:border-amber-800 space-y-2';
            elVerd.className = 'text-xs font-bold leading-relaxed text-amber-900 dark:text-amber-200';
            elVerd.textContent = `⚠️ 기준(${formatManwonKorean(limitMan)}) 초과 (${formatManwonKorean(conv - limitMan)} 초과) — 5% 증액 상한이 자동 적용되지 않으므로 계약서 특약에 임대료 인상률 상한을 명시하시는 것이 안전합니다.`;
        }
    }

    // Tab 4: Building Sale Yield
    const sPrice = Math.max(0, parseFloat(document.getElementById('cc-sale-price')?.value) || 0);
    const sDep = Math.max(0, parseFloat(document.getElementById('cc-sale-dep')?.value) || 0);
    const sRent = Math.max(0, parseFloat(document.getElementById('cc-sale-rent')?.value) || 0);
    const sLoan = Math.max(0, parseFloat(document.getElementById('cc-sale-loan')?.value) || 0);
    const sRate = Math.max(0, parseFloat(document.getElementById('cc-sale-rate')?.value) || 0);
    const equity = Math.max(0, sPrice - sDep - sLoan);
    const monthlyInterest = (sLoan * (sRate / 100)) / 12;
    const netMonthly = sRent - monthlyInterest;
    const annualNet = netMonthly * 12;
    const yieldPct = equity > 0 ? (annualNet / equity) * 100 : 0;

    const elYield = document.getElementById('cc-res-yield-pct');
    const elEq = document.getElementById('cc-res-equity');
    const elNetM = document.getElementById('cc-res-net-month');
    if (elYield) elYield.textContent = equity > 0 ? `연 ${yieldPct.toFixed(2)}% (연 ${formatManwonKorean(Math.max(0, annualNet))})` : '실투자금 확인 필요';
    if (elEq) elEq.textContent = formatManwonKorean(equity);
    if (elNetM) elNetM.textContent = `이자 월 ${Math.round(monthlyInterest).toLocaleString()}만 / 순수익 월 ${Math.round(netMonthly).toLocaleString()}만원`;
}

function runFeeCalc() {
    const kind = document.getElementById('calc-prop-kind')?.value || 'commercial';
    const type = document.getElementById('calc-trade-type')?.value || 'rent';
    const depGrp = document.getElementById('calc-deposit-group');
    const rentGrp = document.getElementById('calc-rent-group');
    const priceGrp = document.getElementById('calc-price-group');
    if (!depGrp || !rentGrp || !priceGrp) return;

    let tradeVal = 0;
    if (type === 'sale') {
        depGrp.classList.add('hidden');
        rentGrp.classList.add('hidden');
        priceGrp.classList.remove('hidden');
        tradeVal = Math.max(0, parseFloat(document.getElementById('calc-price')?.value) || 0);
    } else {
        depGrp.classList.remove('hidden');
        rentGrp.classList.remove('hidden');
        priceGrp.classList.add('hidden');
        const dep = Math.max(0, parseFloat(document.getElementById('calc-deposit')?.value) || 0);
        const rent = Math.max(0, parseFloat(document.getElementById('calc-rent')?.value) || 0);
        tradeVal = dep + (rent * 100);
        if (tradeVal < 5000 && rent > 0) tradeVal = dep + (rent * 70);
    }

    let rate = 0.009;
    let capWon = Infinity;
    if (kind === 'officetel') {
        rate = type === 'sale' ? 0.005 : 0.004;
    } else if (kind === 'house') {
        if (type === 'sale') {
            if (tradeVal < 5000) { rate = 0.006; capWon = 250000; }
            else if (tradeVal < 20000) { rate = 0.005; capWon = 800000; }
            else if (tradeVal < 90000) { rate = 0.004; }
            else if (tradeVal < 120000) { rate = 0.005; }
            else if (tradeVal < 150000) { rate = 0.006; }
            else { rate = 0.007; }
        } else {
            if (tradeVal < 5000) { rate = 0.005; capWon = 200000; }
            else if (tradeVal < 10000) { rate = 0.004; capWon = 300000; }
            else if (tradeVal < 60000) { rate = 0.003; }
            else if (tradeVal < 120000) { rate = 0.004; }
            else if (tradeVal < 150000) { rate = 0.005; }
            else { rate = 0.006; }
        }
    }

    const rawFeeWon = Math.min(capWon, Math.round(tradeVal * 10000 * rate));
    const vatFeeWon = Math.round(rawFeeWon * 1.1);
    const elTrade = document.getElementById('res-calc-trade-val');
    const elFee = document.getElementById('res-calc-fee');
    const elFeeVat = document.getElementById('res-calc-fee-vat');
    if (elTrade) elTrade.textContent = `${formatManwonKorean(tradeVal)} · 상한 ${(rate * 100).toFixed(1)}%`;
    if (elFee) elFee.textContent = `${rawFeeWon.toLocaleString()}원`;
    if (elFeeVat) elFeeVat.textContent = `${vatFeeWon.toLocaleString()}원`;
}

function runPyeongCalc() { runCommercialCalcAll(); }
function runConvCalc() { runCommercialCalcAll(); }

function showLeadForm(type = 'buyer', prefill = null) {
    closePublicMobileDrawer();
    let modal = document.getElementById('client-lead-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'client-lead-modal';
        modal.className = 'fixed inset-0 z-[9999] flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fadeIn';
        modal.innerHTML = `
        <div class="bg-white dark:bg-[#0d1b3e] text-slate-800 dark:text-slate-100 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[96vh]">
            <div class="bg-[#003891] text-white px-4 py-2.5 sm:px-5 sm:py-3 flex items-center justify-between">
                <div class="flex items-center gap-1.5">
                    <span class="material-symbols-outlined text-amber-400 text-[20px]">edit_note</span>
                    <h3 class="text-base sm:text-lg font-extrabold">30초 간편 매물 의뢰 / 내놓기</h3>
                </div>
                <button onclick="closeLeadForm()" class="text-white/80 hover:text-white text-xl font-bold px-1 cursor-pointer">&times;</button>
            </div>

            <div class="flex border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#07102b] text-xs sm:text-sm font-medium">
                <button id="lead-tab-buyer" type="button" onclick="switchLeadTab('buyer')" class="flex-1 py-2 border-b-2 border-[#003891] text-[#003891] dark:text-blue-400 font-bold cursor-pointer text-xs sm:text-sm">🔍 매물 구하기 (손님/매수인)</button>
                <button id="lead-tab-seller" type="button" onclick="switchLeadTab('seller')" class="flex-1 py-2 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer text-xs sm:text-sm">🏢 매물 내놓기 (건물주/임차인)</button>
            </div>

            <form id="lead-submit-form" onsubmit="submitClientLead(event)" class="p-3 sm:p-4 overflow-y-auto space-y-2 text-xs sm:text-sm">
                <input type="hidden" id="lead-type" value="buyer">
                <input type="text" id="lead-hp" name="_hp" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;opacity:0;">
                <div class="grid grid-cols-2 gap-2 sm:gap-3">
                    <div>
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">성함 / 상호 <span class="text-red-500">*</span></label>
                        <input type="text" id="lead-name" required maxlength="60" placeholder="예: 홍길동 (최가네치과)" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                    <div>
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">연락처 <span class="text-red-500">*</span></label>
                        <input type="tel" id="lead-phone" required maxlength="25" placeholder="010-0000-0000" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                </div>
                <div class="grid grid-cols-2 gap-2 sm:gap-3">
                    <div>
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200" id="lead-category-label">매물 종류</label>
                        <select id="lead-category" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                            <option value="상가">상가</option>
                            <option value="건물">건물</option>
                            <option value="사무실">사무실</option>
                            <option value="공장">공장</option>
                            <option value="창고">창고</option>
                            <option value="토지">토지</option>
                        </select>
                    </div>
                    <div id="lead-industry-container">
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200" id="lead-industry-label">희망 업종</label>
                        <input type="text" id="lead-industry" maxlength="60" placeholder="예: 학원, 병의원, 식당 등" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                </div>
                <div>
                    <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200" id="lead-location-label">희망 지역 / 희망 위치</label>
                    <input type="text" id="lead-location" maxlength="120" placeholder="예: 수성구 범어동 또는 달구벌대로변" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                </div>
                <div>
                    <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200" id="lead-floor-label">희망 층수 (중복 선택 가능)</label>
                    <div class="grid grid-cols-4 gap-1.5 bg-slate-50 dark:bg-[#142654] p-1.5 sm:p-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-semibold">
                        <label class="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                            <input type="checkbox" name="lead-floor" value="전체층" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" onchange="handleFloorClick(this)">
                            <span>전체층</span>
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                            <input type="checkbox" name="lead-floor" value="1층" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" onchange="handleFloorClick(this)">
                            <span>1층</span>
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                            <input type="checkbox" name="lead-floor" value="지상층(1층제외)" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" onchange="handleFloorClick(this)">
                            <span>지상층</span>
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer whitespace-nowrap">
                            <input type="checkbox" name="lead-floor" value="지하층" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" onchange="handleFloorClick(this)">
                            <span>지하층</span>
                        </label>
                    </div>
                </div>
                <div class="grid grid-cols-5 gap-2 sm:gap-3">
                    <div class="col-span-2">
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-nowrap" id="lead-pyeong-label">희망 평수</label>
                        <input type="text" id="lead-pyeong" maxlength="40" placeholder="예: 50평대" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                    <div class="col-span-3">
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-nowrap" id="lead-budget-label">예산 / 임대조건 / 매매조건</label>
                        <input type="text" id="lead-budget" maxlength="80" placeholder="예: 보증금 5천/월 300 / 매매 15억" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                </div>
                <div>
                    <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">세부 요청사항</label>
                    <textarea id="lead-notes" rows="2" maxlength="1000" placeholder="기타 원하시는 조건을 편하게 남겨주세요." class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]"></textarea>
                </div>

                <div class="bg-slate-50 dark:bg-slate-800/80 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium space-y-1">
                    <div class="flex items-center gap-1.5">
                        <input type="checkbox" id="lead-privacy-agree" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer">
                        <label for="lead-privacy-agree" class="font-bold text-slate-800 dark:text-slate-200 cursor-pointer leading-tight text-xs sm:text-sm">
                            개인정보 수집 및 이용 동의 <span class="text-red-500">(필수)</span>
                        </label>
                        <button type="button" onclick="openPrivacyModal()" class="text-blue-600 dark:text-blue-400 underline font-semibold text-xs ml-auto cursor-pointer">전문보기</button>
                    </div>
                    <p class="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">수집항목: 성함·연락처·매물조건 | 목적: 중개 상담 및 회신 | 보유기간: 상담 종료 후 최대 3년(관계 법령 준수). 동의를 거부할 수 있으나 온라인 접수가 제한됩니다.</p>
                </div>

                <div class="pt-1 sm:pt-2">
                    <button type="submit" id="lead-submit-btn" class="w-full py-2.5 sm:py-3 bg-[#003891] hover:bg-blue-800 text-white rounded-xl font-extrabold text-sm sm:text-base shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer">
                        <span class="material-symbols-outlined text-[20px]">send</span> 신속 매물 접수하기
                    </button>
                </div>
            </form>
        </div>`;
        document.body.appendChild(modal);
    }
    switchLeadTab(type);
    if (prefill && typeof prefill === 'object') {
        const locEl = document.getElementById('lead-location');
        const indEl = document.getElementById('lead-industry');
        const notesEl = document.getElementById('lead-notes');
        const catEl = document.getElementById('lead-category');
        if (prefill.location && locEl) locEl.value = String(prefill.location).slice(0, 120);
        if (prefill.industry && indEl) indEl.value = String(prefill.industry).slice(0, 60);
        if (prefill.notes && notesEl) notesEl.value = String(prefill.notes).slice(0, 500);
        if (prefill.category && catEl) {
            const matchOpt = Array.from(catEl.options).find(o => o.value === prefill.category);
            if (matchOpt) catEl.value = prefill.category;
        }
    }
    modal.classList.remove('hidden');
    modal.style.display = 'flex';
}

function closeLeadForm() {
    const modal = document.getElementById('client-lead-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.style.display = 'none';
    }
}

function handleFloorClick(chk) {
    if (chk.value === '전체층' && chk.checked) {
        document.querySelectorAll('input[name="lead-floor"]').forEach(c => {
            if (c.value !== '전체층') c.checked = false;
        });
    } else if (chk.value !== '전체층' && chk.checked) {
        const allChk = document.querySelector('input[name="lead-floor"][value="전체층"]');
        if (allChk) allChk.checked = false;
    }
}

function switchLeadTab(type) {
    const hiddenInput = document.getElementById('lead-type');
    const tabBuyer = document.getElementById('lead-tab-buyer');
    const tabSeller = document.getElementById('lead-tab-seller');
    const catLabel = document.getElementById('lead-category-label');
    const indContainer = document.getElementById('lead-industry-container');
    const locLabel = document.getElementById('lead-location-label');
    const floorLabel = document.getElementById('lead-floor-label');
    const pyeongLabel = document.getElementById('lead-pyeong-label');
    const budgetLabel = document.getElementById('lead-budget-label');

    if (type === 'seller') {
        hiddenInput.value = 'seller';
        tabSeller.className = 'flex-1 py-2 sm:py-2.5 border-b-2 border-[#003891] text-[#003891] dark:text-blue-400 font-bold cursor-pointer';
        tabBuyer.className = 'flex-1 py-2 sm:py-2.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer';
        if (catLabel) catLabel.textContent = '매물 종류';
        if (indContainer) indContainer.style.display = 'none';
        if (locLabel) locLabel.textContent = '매물 소재지 (건물 주소)';
        if (floorLabel) floorLabel.textContent = '층수 (중복 선택 가능)';
        if (pyeongLabel) pyeongLabel.textContent = '평수';
        if (budgetLabel) budgetLabel.textContent = '임대·매매조건 / 권리금 등';
        const sBudgetInput = document.getElementById('lead-budget');
        if (sBudgetInput && !sBudgetInput.value) sBudgetInput.placeholder = '예: 보증금 1억/월 500 / 매매 25억';
    } else {
        hiddenInput.value = 'buyer';
        tabBuyer.className = 'flex-1 py-2 sm:py-2.5 border-b-2 border-[#003891] text-[#003891] dark:text-blue-400 font-bold cursor-pointer';
        tabSeller.className = 'flex-1 py-2 sm:py-2.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer';
        if (catLabel) catLabel.textContent = '매물 종류';
        if (indContainer) indContainer.style.display = 'block';
        if (locLabel) locLabel.textContent = '희망 지역 / 희망 위치';
        if (floorLabel) floorLabel.textContent = '희망 층수 (중복 선택 가능)';
        if (pyeongLabel) pyeongLabel.textContent = '희망 평수';
        if (budgetLabel) budgetLabel.textContent = '예산 / 임대조건 / 매매조건';
        const bBudgetInput = document.getElementById('lead-budget');
        if (bBudgetInput && !bBudgetInput.value) bBudgetInput.placeholder = '예: 보증금 5천/월 300 / 매매 15억';
    }
}

async function submitClientLead(e) {
    e.preventDefault();
    const type = document.getElementById('lead-type').value;
    const name = document.getElementById('lead-name').value.trim();
    const phone = document.getElementById('lead-phone').value.trim();
    const hp = (document.getElementById('lead-hp')?.value || '').trim();
    const category = document.getElementById('lead-category').value;
    const industryInput = document.getElementById('lead-industry');
    const industry = (industryInput && type === 'buyer') ? industryInput.value.trim() : '';
    const categoryDisplay = industry ? `${category} (희망업종: ${industry})` : category;

    const location = document.getElementById('lead-location').value.trim();
    const selectedFloors = Array.from(document.querySelectorAll('input[name="lead-floor"]:checked')).map(c => c.value);
    const floor = selectedFloors.length > 0 ? selectedFloors.join(', ') : '전체층';
    const pyeong = document.getElementById('lead-pyeong').value.trim();
    const budget = document.getElementById('lead-budget').value.trim();
    const notes = document.getElementById('lead-notes').value.trim();

    const agreeCheck = document.getElementById('lead-privacy-agree');
    if (agreeCheck && !agreeCheck.checked) {
        alert('개인정보 수집 및 이용에 동의해 주세요.');
        agreeCheck.focus();
        return;
    }

    if (!name || phone.replace(/[^0-9]/g, '').length < 8) {
        alert('성함과 유효한 연락처(숫자 8자리 이상)를 정확히 입력해 주세요.');
        return;
    }

    const submitBtn = document.getElementById('lead-submit-btn');
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '접수 전송 중...';
    }

    const leadObj = {
        type,
        name,
        phone,
        _hp: hp,
        category: categoryDisplay,
        industry,
        location,
        floor,
        pyeong,
        budget,
        notes
    };

    try {
        const res = await fetch('/api/submit-lead', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(leadObj)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success) {
            throw new Error(data.error || `접수 처리 오류 (HTTP ${res.status})`);
        }
        const form = document.getElementById('lead-submit-form');
        if (form) form.reset();
        closeLeadForm();
        if (typeof trackInquiryClick === 'function') trackInquiryClick('lead_form');
        alert(`[접수 완료] ${name}님, 정상 접수되었습니다.\n대표소장 최이명(010-3548-4000)이 확인 후 빠르게 연락드리겠습니다.`);
    } catch (err) {
        alert(`온라인 접수 중 오류가 발생했습니다.\n(${err && err.message ? err.message : '네트워크 지연'})\n잠시 후 다시 시도하시거나 010-3548-4000으로 바로 연락해 주세요.`);
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<span class="material-symbols-outlined text-[20px]">send</span> 신속 매물 접수하기';
        }
    }
}

function initMobileBottomBar() {
    // Disabled legacy injected navy bar: every public page already renders its own crisp native mobile bottom bar.
    // Keeping this function as a cleanup no-op prevents 2 colliding fixed bottom bars on mobile viewports.
    const existing = document.getElementById('mobile-bottom-bar');
    if (existing) existing.remove();
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMobileBottomBar);
} else {
    initMobileBottomBar();
}

window.openCommercialCalculatorModal = openCommercialCalculatorModal;
window.showFeeCalculator = showFeeCalculator;
window.closeFeeCalculator = closeFeeCalculator;
window.switchCalcTab = switchCalcTab;
window.runCommercialCalcAll = runCommercialCalcAll;
window.runFeeCalc = runFeeCalc;
window.runPyeongCalc = runPyeongCalc;
window.runConvCalc = runConvCalc;
window.showLeadForm = showLeadForm;
window.closeLeadForm = closeLeadForm;
window.switchLeadTab = switchLeadTab;
window.handleFloorClick = handleFloorClick;
window.submitClientLead = submitClientLead;
function quickFilterKeyword(keyword) {
    if (window.location.pathname.includes('property-news')) {
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            searchInput.value = keyword;
            const searchBtn = document.getElementById('search-button');
            if (searchBtn) searchBtn.click();
            else if (typeof filterPosts === 'function') filterPosts();
        }
    } else {
        window.location.href = `/property-news?search=${encodeURIComponent(keyword)}`;
    }
}
window.quickFilterKeyword = quickFilterKeyword;
window.initMobileBottomBar = initMobileBottomBar;

function openPrivacyModal() {
    let modal = document.getElementById('privacy-policy-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'privacy-policy-modal';
        modal.className = 'fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-300';
        modal.onclick = (e) => { if (e.target === modal) closePrivacyModal(); };
        modal.innerHTML = `
        <div class="bg-white dark:bg-[#0b1739] text-slate-900 dark:text-slate-100 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-fade-in">
            <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-[#142654]">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-blue-600 dark:text-blue-400">gavel</span>
                    <h3 class="text-base sm:text-lg font-bold">개인정보 처리방침 (시행일: 2026.12.08)</h3>
                </div>
                <button onclick="closePrivacyModal()" class="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-2xl">close</span>
                </button>
            </div>
            <div class="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <div class="bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900 text-blue-900 dark:text-blue-200 font-medium">
                    최가네부동산공인중개사사무소는 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 이와 관련한 고충을 신속하고 원활하게 처리할 수 있도록 다음과 같이 개인정보 처리방침을 수립·공개합니다.
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 1. 개인정보의 수집 및 이용 목적
                    </h4>
                    <p>사무소는 다음의 목적을 위하여 최소한의 개인정보를 수집 및 처리합니다. 수집된 개인정보는 지정된 목적 이외의 용도로는 이용되지 않으며, 이용 목적이 변경되는 경우에는 법률에 따라 사전 동의를 받겠습니다.</p>
                    <ul class="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>부동산 매물 상담 및 의뢰 접수</b>: 매물 내놓기/구하기 상담, 10초 콜백 회신, VIP 브리핑 협의 요청, 매물 현장 안내 및 중개 계약 체결</li>
                        <li><b>서비스 개선 및 통계</b>: 비식별 이용 통계 분석 및 매물 검색 품질 향상</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 2. 수집하는 개인정보 항목 및 수집 방법
                    </h4>
                    <ul class="list-disc pl-5 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>직접 수집 항목</b>: 성명(상호명), 연락처(전화번호), 매물 종류, 희망 업종, 매물/희망 위치, 층수, 희망 평수, 예산/임대·매매조건, 상담 요청 메모</li>
                        <li><b>자동 수집 항목</b>: 접속 디바이스 유형(모바일/PC), 접속 시각, 유입 경로, 검색 키워드(비식별)</li>
                        <li><b>수집 방법</b>: 홈페이지 온라인 매물 의뢰 폼, 10초 콜백 요청, VIP 브리핑 협의 폼, 전화·방문 상담</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 3. 개인정보의 보유 및 이용 기간
                    </h4>
                    <p>원칙적으로 개인정보의 수집 및 이용 목적이 달성되면 해당 정보를 지체 없이 파기합니다. 단, 관계 법령의 규정에 의하여 보존할 필요가 있는 경우 다음과 같이 보존합니다.</p>
                    <ul class="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>매물 의뢰 및 상담 내역</b>: 상담 종료 후 최대 <b>3년</b> (정보주체 삭제 요청 시 즉시 파기)</li>
                        <li><b>부동산 거래 계약 관련 기록</b>: <b>5년</b> (공인중개사법 제26조 시행령)</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 4. 개인정보 처리위탁 및 국외 이전 고지
                    </h4>
                    <p>사무소는 안정적인 웹사이트 운영과 실시간 상담 알림 발송을 위해 아래 클라우드 인프라·메일 발송 서비스를 이용합니다(개인정보 보호법 제26조·제28조의8).</p>
                    <ul class="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>Vercel Inc. (미국)</b>: 웹 서버 호스팅 및 API 처리 (전송 시 TLS 암호화)</li>
                        <li><b>GitHub, Inc. (미국)</b>: 상담 접수 데이터 저장 및 관리 (관리자 인증 보호)</li>
                        <li><b>Resend / FormSubmit (미국)</b>: 신규 매물 상담 접수 시 대표 이메일 알림 전송</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 5. 개인정보 파기 및 정보주체의 권리·권익침해 구제
                    </h4>
                    <p>보유기간이 경과하거나 삭제 요청이 접수된 개인정보는 복구 불가능한 방법으로 지체 없이 파기합니다. 열람·정정·삭제·처리정지 요구는 대표전화(010-3548-4000) 또는 이메일(cym10003@gmail.com)로 언제든지 요청하실 수 있습니다.</p>
                    <p class="mt-1 text-slate-600 dark:text-slate-400">개인정보 침해 관련 상담은 개인정보침해신고센터(국번없이 118, privacy.kisa.or.kr) 또는 개인정보분쟁조정위원회(1833-6972)를 통해 안내받으실 수 있습니다.</p>
                </div>

                <div class="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl space-y-1 text-slate-700 dark:text-slate-300">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white mb-1">6. 개인정보 보호책임자 안내</h4>
                    <p>• <b>상호명</b>: 최가네부동산공인중개사사무소</p>
                    <p>• <b>대표소장 / 보호책임자</b>: 최이명 (공인중개사)</p>
                    <p>• <b>연락처</b>: 010-3548-4000 / 053-746-7114</p>
                    <p>• <b>소재지</b>: 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)</p>
                    <p>• <b>이메일</b>: cym10003@gmail.com</p>
                    <p>• <b>등록번호</b>: 제27260-2024-00085호</p>
                    <p>• <b>시행일자</b>: 2026년 12월 8일</p>
                </div>
            </div>
            <div class="p-4 bg-slate-50 dark:bg-[#142654] border-t border-slate-200 dark:border-slate-700 flex justify-end">
                <button onclick="closePrivacyModal()" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md transition-colors cursor-pointer">
                    확인 및 닫기
                </button>
            </div>
        </div>`;
        document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
}

function closePrivacyModal() {
    const modal = document.getElementById('privacy-policy-modal');
    if (modal) modal.classList.add('hidden');
}

window.openPrivacyModal = openPrivacyModal;
window.closePrivacyModal = closePrivacyModal;

function openTermsModal() {
    let modal = document.getElementById('terms-of-service-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'terms-of-service-modal';
        modal.className = 'fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 transition-opacity duration-300';
        modal.onclick = (e) => { if (e.target === modal) closeTermsModal(); };
        modal.innerHTML = `
        <div class="bg-white dark:bg-[#0b1739] text-slate-900 dark:text-slate-100 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden" style="word-break: keep-all;">
            <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-[#142654]">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-blue-600 dark:text-blue-400">description</span>
                    <h3 class="text-base sm:text-lg font-bold">홈페이지 이용약관</h3>
                </div>
                <button type="button" onclick="closeTermsModal()" class="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-2xl">close</span>
                </button>
            </div>
            <div class="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <div class="bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900 text-blue-900 dark:text-blue-200 font-medium">
                    본 약관은 최가네부동산공인중개사사무소(이하 "사무소")가 운영하는 웹사이트(choi114.com)에서 제공하는 상가·사무실·건물 매물 정보 및 상담 서비스의 이용 조건과 절차를 규정합니다.
                </div>
                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 제1조 (매물 정보의 성격 및 유의사항)
                    </h4>
                    <p>홈페이지에 게시된 모든 매물 정보(면적, 보증금, 월세, 관리비, 권리금, 입주 가능일 등)는 등록 시점을 기준으로 확인된 실매물 정보입니다. 다만 부동산 거래 특성상 실시간 계약 체결 또는 임대인 사정에 따라 조건이 변동될 수 있으므로, 최종 계약 전 반드시 담당 공인중개사의 최신 확인을 거치시기 바랍니다.</p>
                </div>
                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 제2조 (중개보수 및 법정 의무)
                    </h4>
                    <p>사무소의 부동산 중개보수는 「공인중개사법」 및 대구광역시 조례에서 정한 법정 상한 요율 범위 내에서 의뢰인과 상호 협의하여 결정하며, 계약 체결 시 중개대상물 확인·설명서를 성실히 교부합니다.</p>
                </div>
                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 제3조 (저작권 및 무단 전재 금지)
                    </h4>
                    <p>본 홈페이지에 게시된 매물 사진, 브리핑 리포트, 분석 문구 및 콘텐츠의 저작권은 사무소에 귀속됩니다. 사전 서면 동의 없이 상업적 목적으로 무단 복제·배포하거나 타 플랫폼에 재게시하는 행위를 금합니다.</p>
                </div>
                <div class="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl space-y-1 text-slate-700 dark:text-slate-300">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white mb-1">중개사무소 정보</h4>
                    <p>• <b>상호명</b>: 최가네부동산공인중개사사무소 (대표 공인중개사 최이명)</p>
                    <p>• <b>개설등록번호</b>: 제27260-2024-00085호 | 매수신청대리인 등록번호: 12-25-21</p>
                    <p>• <b>소재지</b>: 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)</p>
                    <p>• <b>문의전화</b>: 010-3548-4000 / 053-746-7114</p>
                </div>
            </div>
            <div class="p-4 bg-slate-50 dark:bg-[#142654] border-t border-slate-200 dark:border-slate-700 flex justify-end">
                <button type="button" onclick="closeTermsModal()" class="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold text-sm shadow-md transition-colors cursor-pointer">
                    확인 및 닫기
                </button>
            </div>
        </div>`;
        document.body.appendChild(modal);
    }
    modal.classList.remove('hidden');
}

function closeTermsModal() {
    const modal = document.getElementById('terms-of-service-modal');
    if (modal) modal.classList.add('hidden');
}

window.openTermsModal = openTermsModal;
window.closeTermsModal = closeTermsModal;



// =========================================================================
// 🌟 최가네부동산 관심 매물 찜(♥) & 최근 본 매물 & 플로팅 퀵바 시스템
// =========================================================================

const DB_FALLBACK_IMAGES = [
    "/og_home.jpg"
];

window._workingImgUrlMap = window._workingImgUrlMap || {};

function resolveCachedPostImgUrl(url) {
    if (!url || typeof url !== 'string') return url;
    const trimmed = url.trim();
    if (window._workingImgUrlMap && window._workingImgUrlMap[trimmed]) {
        return window._workingImgUrlMap[trimmed];
    }
    return trimmed;
}
window.resolveCachedPostImgUrl = resolveCachedPostImgUrl;

function handlePostImgError(el, postId, options) {
    if (!el) return;
    const opts = options || {};
    const noStockFallback = opts.noStockFallback === true || el.dataset.noStockFallback === '1';

    let step = parseInt(el.dataset.errorStep || '0', 10);
    el.dataset.errorStep = String(step + 1);

    const originalSrc = el.getAttribute('data-original-src') || el.getAttribute('src') || el.src || '';
    if (!el.getAttribute('data-original-src') && originalSrc) {
        el.setAttribute('data-original-src', originalSrc);
    }

    const rememberOnLoad = (candidateUrl) => {
        if (!originalSrc || !candidateUrl) return;
        const onSuccess = () => {
            window._workingImgUrlMap = window._workingImgUrlMap || {};
            window._workingImgUrlMap[originalSrc] = candidateUrl;
            el.removeEventListener('load', onSuccess);
        };
        el.addEventListener('load', onSuccess, { once: true });
    };

    const assetPathMatch = originalSrc.match(/images\/[^?#]+/);
    const assetRelPath = assetPathMatch ? assetPathMatch[0] : '';
    const isAssetsRepo = originalSrc.includes('landing-page-assets');
    const isMainRepo = !isAssetsRepo && originalSrc.includes('landing-page');

    // Step 0: Switch primary CDN <-> GitHub Raw (supports both @main and @<40-char commitSha>)
    if (step === 0) {
        if (originalSrc.includes('cdn.jsdelivr.net/gh/')) {
            const nextUrl = originalSrc.replace(
                /cdn\.jsdelivr\.net\/gh\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)@[^/]+\//,
                'raw.githubusercontent.com/$1/$2/main/'
            );
            if (nextUrl !== originalSrc) {
                rememberOnLoad(nextUrl);
                el.src = nextUrl;
                return;
            }
        } else if (originalSrc.includes('raw.githubusercontent.com/')) {
            const nextUrl = originalSrc.replace(
                /raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/[^/]+\//,
                'cdn.jsdelivr.net/gh/$1/$2@main/'
            );
            if (nextUrl !== originalSrc) {
                rememberOnLoad(nextUrl);
                el.src = nextUrl;
                return;
            }
        }
        step = 1;
        el.dataset.errorStep = '2';
    }

    // Step 1: Fastly jsDelivr mirror
    if (step === 1 && isAssetsRepo && assetRelPath) {
        const nextUrl = `https://fastly.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main/${assetRelPath}`;
        rememberOnLoad(nextUrl);
        el.src = nextUrl;
        return;
    }

    // Step 2: Gcore jsDelivr mirror
    if (step === 2 && isAssetsRepo && assetRelPath) {
        const nextUrl = `https://gcore.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main/${assetRelPath}`;
        rememberOnLoad(nextUrl);
        el.src = nextUrl;
        return;
    }

    // Step 3: Statically CDN mirror
    if (step === 3 && isAssetsRepo && assetRelPath) {
        const nextUrl = `https://cdn.statically.io/gh/cym10003-cyber/landing-page-assets/main/${assetRelPath}`;
        rememberOnLoad(nextUrl);
        el.src = nextUrl;
        return;
    }

    // Step 4: Cache-busted direct GitHub Raw retry (bypasses any negative browser/ISP edge cache)
    if (step === 4 && (isAssetsRepo || isMainRepo) && assetRelPath) {
        const repoName = isAssetsRepo ? 'landing-page-assets' : 'landing-page';
        const nextUrl = `https://raw.githubusercontent.com/cym10003-cyber/${repoName}/main/${assetRelPath}?retry=${Date.now()}`;
        rememberOnLoad(nextUrl);
        el.src = nextUrl;
        return;
    }

    // If caller requested no stock photo substitution (e.g. editor attachment list or photo lightbox),
    // avoid replacing a real listing photo with an unrelated stock image.
    if (noStockFallback) {
        el.onerror = null;
        el.removeAttribute('onerror');
        el.dataset.imgFailed = '1';
        if (typeof opts.onFinalFail === 'function') {
            try { opts.onFinalFail(el, originalSrc); } catch(e) {}
        }
        return;
    }

    el.removeAttribute('alt');
    el.onerror = null;
    el.removeAttribute('onerror');
    const key = String(postId || originalSrc || '1');
    const hash = key.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const fallbacks = (typeof DB_FALLBACK_IMAGES !== 'undefined' && Array.isArray(DB_FALLBACK_IMAGES) && DB_FALLBACK_IMAGES.length > 0)
        ? DB_FALLBACK_IMAGES
        : [
            "https://lh3.googleusercontent.com/aida-public/AB6AXuCkR-wQyhx_M0SJF0T5FH04XUIMeg6qiswo7SylZDzAmaNZvZNKh-wSI9vVX9PD3ylL4DgGtEcd9m-jU4fF9tHKVSy84-4kUI67OMbysZG-c-eZ-HNPMnu2O57NDO0AJxiPsGRrtHLH_CUoVJXqZF9XBhPBL4bFlBVSwxWLNpZySjR3UivnfVo-2scUE5413YQbsf2XE13SapJwBA4jwKU5GONGrtt6hTLhBS3CDMiaaNXF9Hn9317Qs6JQYBaTuvRjbvGd69nQyzw"
        ];
    el.src = fallbacks[hash % fallbacks.length];
}
window.handlePostImgError = handlePostImgError;

function extractPostImage(p) {
    if (!p) return DB_FALLBACK_IMAGES[0];
    if (p.image && typeof p.image === 'string' && p.image.startsWith('http') && !p.image.includes('hero.png')) {
        return p.image;
    }
    
    let fullPost = p;
    const pid = String(p.id || '');
    if (!fullPost.content && pid) {
        try {
            const cache = JSON.parse(localStorage.getItem('posts_cache') || '[]');
            const found = cache.find(item => String(item.id) === pid);
            if (found && found.content) fullPost = found;
        } catch(e) {}
    }
    if (!fullPost.content && typeof _cachedPosts !== 'undefined' && Array.isArray(_cachedPosts)) {
        const found = _cachedPosts.find(item => String(item.id) === pid);
        if (found && found.content) fullPost = found;
    }

    const content = fullPost.content || '';
    if (content) {
        const mMd = content.match(/!\[.*?\]\((.*?)\)/);
        if (mMd && mMd[1]) {
            let u = mMd[1].trim();
            if (u.includes('raw.githubusercontent.com')) {
                u = u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
            }
            return u;
        }
        const mHtml = content.match(/<img[^>]+src=["'](.*?)["']/i);
        if (mHtml && mHtml[1]) {
            let u = mHtml[1].trim();
            if (u.includes('raw.githubusercontent.com')) {
                u = u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
            }
            return u;
        }
    }

    const code = pid.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    return DB_FALLBACK_IMAGES[code % DB_FALLBACK_IMAGES.length];
}
window.extractPostImage = extractPostImage;

function getPropertyDisplayNumber(p) {
    if (!p) return '';
    const fullText = ((p.title || '') + ' ' + (p.content || '')).normalize('NFC');
    const m = fullText.match(/매물\s*번호\s*[:：]?\s*([0-9]{3,5})/i);
    if (m) return m[1];
    const m2 = fullText.match(/(?:NO|No|no)\.?\s*([0-9]{3,5})/);
    if (m2) return m2[1];
    if (p.id && String(p.id).length >= 4) return String(p.id).slice(-4);
    return '';
}
window.getPropertyDisplayNumber = getPropertyDisplayNumber;

function getFavoritePosts() {
    try {
        return JSON.parse(localStorage.getItem('choi_favorite_posts') || '[]');
    } catch(e) {
        return [];
    }
}
window.getFavoritePosts = getFavoritePosts;

function isFavoritePost(id) {
    if (!id) return false;
    const favs = getFavoritePosts();
    return favs.some(item => String(item.id) === String(id));
}
window.isFavoritePost = isFavoritePost;

function getRecentlyViewedPosts() {
    try {
        return JSON.parse(localStorage.getItem('choi_recent_posts') || '[]');
    } catch(e) {
        return [];
    }
}
window.getRecentlyViewedPosts = getRecentlyViewedPosts;

function addRecentlyViewedPost(post) {
    if (!post || !post.id) return;
    try {
        let recents = getRecentlyViewedPosts();
        recents = recents.filter(item => String(item.id) !== String(post.id));
        const propNo = getPropertyDisplayNumber(post);
        const imgUrl = extractPostImage(post);
        recents.unshift({
            id: String(post.id),
            title: post.title || '매물 상세',
            category: post.category || '매물',
            image: imgUrl,
            propNumber: propNo,
            viewedAt: Date.now()
        });
        if (recents.length > 20) recents = recents.slice(0, 20);
        localStorage.setItem('choi_recent_posts', JSON.stringify(recents));
        updateQuickBarBadges();
    } catch(e) {}
}
window.addRecentlyViewedPost = addRecentlyViewedPost;

async function toggleFavoritePost(post) {
    if (!post || !post.id) return false;
    const pid = String(post.id);
    let favs = getFavoritePosts();
    const existingIdx = favs.findIndex(item => String(item.id) === pid);
    const isNowFav = existingIdx === -1;
    const propNo = getPropertyDisplayNumber(post);

    if (isNowFav) {
        const imgUrl = extractPostImage(post);
        favs.unshift({
            id: pid,
            title: post.title || '매물 상세',
            category: post.category || '매물',
            image: imgUrl,
            propNumber: propNo,
            addedAt: Date.now()
        });
        showToast(`❤️ [매물 ${propNo || pid}] 관심 매물로 등록되었습니다!`);
    } else {
        favs.splice(existingIdx, 1);
        showToast(`🤍 [매물 ${propNo || pid}] 관심 매물에서 제외되었습니다.`);
    }

    try {
        localStorage.setItem('choi_favorite_posts', JSON.stringify(favs));
    } catch(e) {}

    updateFavoriteUI(pid, isNowFav);
    updateQuickBarBadges();

    // Send analytics event in background
    try {
        const isMob = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                type: 'like',
                postId: pid,
                action: isNowFav ? 'like' : 'unlike',
                propNumber: propNo,
                title: post.title || '',
                device: isMob ? 'mobile' : 'desktop'
            })
        }).catch(() => {});
    } catch(e) {}

    return isNowFav;
}
window.toggleFavoritePost = toggleFavoritePost;

function toggleFavoriteById(id) {
    if (!id) return;
    const pid = String(id);
    let post = null;
    if (typeof _cachedPosts !== 'undefined' && Array.isArray(_cachedPosts)) {
        post = _cachedPosts.find(p => String(p.id) === pid);
    }
    if (!post) {
        try {
            const cache = JSON.parse(localStorage.getItem('posts_cache') || '[]');
            post = cache.find(p => String(p.id) === pid);
        } catch(e) {}
    }
    if (!post && window._currentPost && String(window._currentPost.id) === pid) {
        post = window._currentPost;
    }
    if (!post) {
        post = { id: pid, title: '매물 상세' };
    }
    toggleFavoritePost(post);
}
window.toggleFavoriteById = toggleFavoriteById;

function updateFavoriteUI(pid, isFav) {
    const btns = document.querySelectorAll(`.fav-btn-${pid}`);
    btns.forEach(btn => {
        const icon = btn.querySelector('.material-symbols-outlined') || btn;
        if (isFav) {
            btn.classList.add('text-rose-500');
            btn.classList.remove('text-slate-400');
            if (icon.tagName === 'SPAN') {
                icon.innerText = 'favorite';
                icon.style.fontVariationSettings = "'FILL' 1";
                icon.style.color = '#f43f5e';
            }
        } else {
            btn.classList.remove('text-rose-500');
            btn.classList.add('text-slate-400');
            if (icon.tagName === 'SPAN') {
                icon.innerText = 'favorite';
                icon.style.fontVariationSettings = "'FILL' 0";
                icon.style.color = '';
            }
        }
        btn.classList.add('scale-125');
        setTimeout(() => btn.classList.remove('scale-125'), 200);
    });

    const detailFavBtn = document.getElementById('detail-fav-btn');
    if (detailFavBtn && window._currentDetailPostId && String(window._currentDetailPostId) === String(pid)) {
        const icon = document.getElementById('detail-fav-icon');
        const text = document.getElementById('detail-fav-text');
        if (isFav) {
            detailFavBtn.className = "inline-flex items-center justify-center gap-1.5 bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border-2 border-rose-400 dark:border-rose-600 px-3 py-2 rounded-xl font-black text-xs sm:text-sm shadow-sm transition-all h-9 whitespace-nowrap cursor-pointer active:scale-95";
            if (icon) { icon.innerText = 'favorite'; icon.style.fontVariationSettings = "'FILL' 1"; }
            if (text) text.innerText = '찜 완료 ♥';
        } else {
            detailFavBtn.className = "inline-flex items-center justify-center gap-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-600 hover:border-rose-300 hover:text-rose-600 px-3 py-2 rounded-xl font-bold text-xs sm:text-sm shadow-xs transition-all h-9 whitespace-nowrap cursor-pointer active:scale-95";
            if (icon) { icon.innerText = 'favorite'; icon.style.fontVariationSettings = "'FILL' 0"; }
            if (text) text.innerText = '관심 매물 찜';
        }
    }
}
window.updateFavoriteUI = updateFavoriteUI;

function updateQuickBarBadges() {
    const favCount = getFavoritePosts().length;
    const recCount = getRecentlyViewedPosts().length;
    
    const favBadge = document.getElementById('quickbar-fav-count');
    const recBadge = document.getElementById('quickbar-recent-count');
    if (favBadge) favBadge.innerText = favCount;
    if (recBadge) recBadge.innerText = recCount;

    const modalFavCount = document.getElementById('modal-fav-count');
    const modalRecCount = document.getElementById('modal-recent-count');
    if (modalFavCount) modalFavCount.innerText = favCount;
    if (modalRecCount) modalRecCount.innerText = recCount;
}
window.updateQuickBarBadges = updateQuickBarBadges;

function escHtmlQuick(s) {
    return String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(msg) {
    let toast = document.getElementById('choi-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'choi-toast';
        toast.className = 'fixed top-5 left-1/2 -translate-x-1/2 z-[99999] bg-slate-900/95 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-full shadow-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all duration-300 opacity-0 pointer-events-none transform -translate-y-4 backdrop-blur-md border border-white/20 dark:border-slate-800';
        document.body.appendChild(toast);
    }
    toast.textContent = String(msg || '').replace(/<[^>]+>/g, '');
    toast.classList.remove('opacity-0', '-translate-y-4', 'pointer-events-none');
    toast.classList.add('opacity-100', 'translate-y-0');
    clearTimeout(window._toastTimeout);
    window._toastTimeout = setTimeout(() => {
        toast.classList.remove('opacity-100', 'translate-y-0');
        toast.classList.add('opacity-0', '-translate-y-4', 'pointer-events-none');
    }, 2800);
}
window.showToast = showToast;

// --- Floating Quick Bar & Drawer Modal Injection ---
function initFloatingQuickBar() {
    const path = window.location.pathname.toLowerCase();
    if (path.includes('admin') || path.includes('news-write') || path.includes('cardnews') || path.includes('building-finder') || path.includes('skills-admin') || path.includes('briefing')) return;
    if (document.getElementById('floating-quick-bar')) return;

    // 1. Floating Pill Widget Button (Cleared cleanly above mobile bottom bar, footer Agent Login, and Leaflet map attribution)
    const isMapPage = path.includes('/map') || path.endsWith('map.html');
    const bar = document.createElement('div');
    bar.id = 'floating-quick-bar';
    bar.className = isMapPage
        ? 'fixed bottom-[76px] right-3 md:bottom-11 md:right-4 z-40 flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3 py-2 rounded-full shadow-xl border border-slate-200 dark:border-slate-700 hover:scale-105 active:scale-95 transition-all cursor-pointer no-print select-none'
        : 'fixed bottom-[76px] right-3 md:bottom-6 md:right-6 z-40 flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md px-3.5 py-2.5 rounded-full shadow-xl border border-slate-200 dark:border-slate-700 hover:scale-105 active:scale-95 transition-all cursor-pointer no-print select-none';
    bar.innerHTML = `
        <div onclick="openQuickBarModal('fav')" class="flex items-center gap-1.5 text-xs font-black text-rose-600 dark:text-rose-400 cursor-pointer" title="관심 찜 목록 보기">
            <span class="material-symbols-outlined text-[19px]" style="font-variation-settings: 'FILL' 1; color:#f43f5e;">favorite</span>
            <span>찜 <span id="quickbar-fav-count" class="bg-rose-500 text-white text-[10px] px-1.5 py-0.2 rounded-full font-black">0</span></span>
        </div>
        <div class="h-3.5 w-px bg-slate-200 dark:bg-slate-700"></div>
        <div onclick="openQuickBarModal('recent')" class="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer" title="최근 본 매물 보기">
            <span class="material-symbols-outlined text-[19px] text-slate-500">history</span>
            <span>최근 <span id="quickbar-recent-count" class="bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[10px] px-1.5 py-0.2 rounded-full font-bold">0</span></span>
        </div>
    `;
    document.body.appendChild(bar);

    // 2. Quick Bar Modal Dialog (Bottom-sheet on mobile, Centered dialog on PC)
    const modal = document.createElement('div');
    modal.id = 'quickbar-modal';
    modal.className = 'fixed inset-0 bg-black/60 z-[9999] backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 transition-opacity duration-300 opacity-0 pointer-events-none no-print';
    modal.onclick = (e) => { if (e.target === modal) closeQuickBarModal(); };
    modal.innerHTML = `
        <div class="bg-white dark:bg-slate-900 w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl max-h-[85vh] sm:max-h-[80vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 transform translate-y-8 sm:translate-y-0 transition-transform duration-300">
            <!-- Header -->
            <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-850">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-rose-500 text-[24px]" style="font-variation-settings: 'FILL' 1;">favorite</span>
                    <h3 class="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">관심 & 최근 본 매물</h3>
                </div>
                <button onclick="closeQuickBarModal()" class="w-8 h-8 rounded-full hover:bg-slate-200 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-[20px]">close</span>
                </button>
            </div>

            <!-- Tabs -->
            <div class="grid grid-cols-2 border-b border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-bold bg-slate-100 dark:bg-slate-900">
                <button id="modal-tab-fav-btn" onclick="switchQuickBarTab('fav')" class="py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 cursor-pointer transition-all">
                    <span class="material-symbols-outlined text-[17px]" style="font-variation-settings: 'FILL' 1;">favorite</span>
                    <span>관심 매물 (<span id="modal-fav-count">0</span>)</span>
                </button>
                <button id="modal-tab-recent-btn" onclick="switchQuickBarTab('recent')" class="py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-all">
                    <span class="material-symbols-outlined text-[17px]">history</span>
                    <span>최근 본 매물 (<span id="modal-recent-count">0</span>)</span>
                </button>
            </div>

            <!-- Content Area -->
            <div class="flex-1 overflow-y-auto p-4 space-y-3 min-h-[220px]" id="quickbar-modal-content">
                <!-- Dynamically populated -->
            </div>

            <!-- Modal Action Footer (for Favorites) -->
            <div id="quickbar-fav-footer" class="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-col gap-2">
                <button type="button" onclick="openFavoriteCompareModal()" class="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-blue-900 dark:hover:bg-blue-800 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer">
                    <span class="material-symbols-outlined text-[18px] text-amber-300">compare</span>
                    <span>선택 매물 한눈에 비교표 보기 (최대 4건)</span>
                </button>
                <div class="flex flex-col sm:flex-row gap-2">
                    <button onclick="consultFavoritesKakao()" class="flex-1 py-3 px-3 rounded-xl bg-[#fee500] hover:bg-[#fdd835] text-[#191600] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer border border-[#d4be00]">
                        <span class="material-symbols-outlined text-[18px]">chat</span>
                        <span>선택 매물 묶어 카톡 문의</span>
                    </button>
                    <a href="tel:010-3548-4000" class="py-3 px-4 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all no-underline">
                        <span class="material-symbols-outlined text-[18px] text-amber-300">call</span>
                        <span>전화 상담</span>
                    </a>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modal);

    updateQuickBarBadges();
}

let _currentQuickBarTab = 'fav';

function openQuickBarModal(tab = 'fav') {
    const modal = document.getElementById('quickbar-modal');
    if (!modal) return;
    _currentQuickBarTab = tab;
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modal.classList.add('opacity-100');
    const dialog = modal.querySelector('.transform');
    if (dialog) dialog.classList.remove('translate-y-8');
    switchQuickBarTab(tab);
}
window.openQuickBarModal = openQuickBarModal;

function closeQuickBarModal() {
    const modal = document.getElementById('quickbar-modal');
    if (!modal) return;
    modal.classList.add('opacity-0', 'pointer-events-none');
    modal.classList.remove('opacity-100');
    const dialog = modal.querySelector('.transform');
    if (dialog) dialog.classList.add('translate-y-8');
}
window.closeQuickBarModal = closeQuickBarModal;

function switchQuickBarTab(tab) {
    _currentQuickBarTab = tab;
    const favBtn = document.getElementById('modal-tab-fav-btn');
    const recBtn = document.getElementById('modal-tab-recent-btn');
    const footer = document.getElementById('quickbar-fav-footer');
    updateQuickBarBadges();

    if (tab === 'fav') {
        if (favBtn) {
            favBtn.className = "py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-rose-500 text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 cursor-pointer transition-all";
        }
        if (recBtn) {
            recBtn.className = "py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-all";
        }
        if (footer) footer.classList.remove('hidden');
        renderQuickBarFavorites();
    } else {
        if (recBtn) {
            recBtn.className = "py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-blue-600 text-blue-600 dark:text-blue-400 bg-white dark:bg-slate-900 cursor-pointer transition-all";
        }
        if (favBtn) {
            favBtn.className = "py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-all";
        }
        if (footer) footer.classList.add('hidden');
        renderQuickBarRecents();
    }
}
window.switchQuickBarTab = switchQuickBarTab;

function renderQuickBarFavorites() {
    const container = document.getElementById('quickbar-modal-content');
    const footer = document.getElementById('quickbar-fav-footer');
    if (footer) footer.classList.remove('hidden');
    if (!container) return;
    const favs = getFavoritePosts();

    if (!favs || favs.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-4 flex flex-col items-center justify-center gap-3">
                <div class="w-16 h-16 rounded-full bg-rose-50 dark:bg-rose-950/50 flex items-center justify-center text-rose-500">
                    <span class="material-symbols-outlined text-[32px]">favorite_border</span>
                </div>
                <h4 class="font-bold text-slate-800 dark:text-slate-200 text-base">아직 찜한 관심 매물이 없습니다</h4>
                <p class="text-xs text-slate-500 max-w-xs leading-relaxed">
                    매물 사진 우측 상단의 하트(♥)를 누르면 관심 매물에 담아 한눈에 비교표로 보고 상담받으실 수 있습니다.
                </p>
                <a href="/property-news" onclick="closeQuickBarModal()" class="mt-2 px-5 py-2.5 rounded-xl bg-[#003891] text-white font-bold text-xs shadow-md no-underline hover:bg-blue-800 transition-all">
                    매물리스트 보러가기
                </a>
            </div>
        `;
        return;
    }

    let needsSave = false;
    favs.forEach(item => {
        if (!item.image || item.image.includes('hero.png') || item.image.includes('aida-public')) {
            item.image = extractPostImage(item);
            needsSave = true;
        }
    });
    if (needsSave) {
        try { localStorage.setItem('choi_favorite_posts', JSON.stringify(favs)); } catch(e) {}
    }

    container.innerHTML = `
        <div class="flex items-center justify-between text-xs text-slate-500 pb-1 border-b border-slate-100 dark:border-slate-800">
            <label class="flex items-center gap-1.5 font-bold cursor-pointer text-slate-700 dark:text-slate-300">
                <input type="checkbox" id="fav-select-all" checked onchange="toggleAllFavCheckboxes(this.checked)" class="w-4 h-4 rounded text-rose-600 cursor-pointer">
                <span>전체 선택 (${favs.length}건)</span>
            </label>
            <button onclick="clearAllFavorites()" class="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer text-[11px]">
                전체 비우기
            </button>
        </div>
        <div class="space-y-2.5">
            ${favs.map(item => {
                const safeId = escHtmlQuick(item.id);
                const safeImg = escHtmlQuick(item.image || '/og_home.jpg');
                const safeProp = escHtmlQuick(item.propNumber || item.id);
                const safeTitle = escHtmlQuick(item.title || '매물');
                return `
                <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 hover:border-rose-300 transition-all">
                    <input type="checkbox" name="fav-item-check" value="${safeId}" checked class="w-4 h-4 rounded text-rose-600 shrink-0 cursor-pointer">
                    <img src="${safeImg}" alt="" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs" onerror="handlePostImgError(this, '${safeId}')" loading="lazy">
                    <div class="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div class="flex items-center gap-1.5">
                            <span class="text-[11px] font-black text-[#003891] dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800">
                                매물번호: ${safeProp}
                            </span>
                        </div>
                        <a href="/news-detail?id=${encodeURIComponent(String(item.id))}" onclick="closeQuickBarModal()" class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 truncate no-underline">
                            ${safeTitle}
                        </a>
                    </div>
                    <button type="button" onclick="removeFavoriteItem('${safeId}')" class="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer" title="삭제">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                </div>`;
            }).join('')}
        </div>
    `;
}

function renderQuickBarRecents() {
    const container = document.getElementById('quickbar-modal-content');
    if (!container) return;
    const recents = getRecentlyViewedPosts();

    if (!recents || recents.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-4 flex flex-col items-center justify-center gap-3">
                <div class="w-16 h-16 rounded-full bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-blue-600">
                    <span class="material-symbols-outlined text-[32px]">history</span>
                </div>
                <h4 class="font-bold text-slate-800 dark:text-slate-200 text-base">최근 둘러본 매물이 없습니다</h4>
                <p class="text-xs text-slate-500 max-w-xs leading-relaxed">
                    관심 있는 매물 상세페이지를 방문하시면 이곳에 자동으로 최근 본 목록이 기록됩니다.
                </p>
                <a href="/property-news" onclick="closeQuickBarModal()" class="mt-2 px-5 py-2.5 rounded-xl bg-[#003891] text-white font-bold text-xs shadow-md no-underline hover:bg-blue-800 transition-all">
                    매물리스트 보러가기
                </a>
            </div>
        `;
        return;
    }

    let needsSave = false;
    recents.forEach(item => {
        if (!item.image || item.image.includes('hero.png') || item.image.includes('aida-public')) {
            item.image = extractPostImage(item);
            needsSave = true;
        }
    });
    if (needsSave) {
        try { localStorage.setItem('choi_recent_posts', JSON.stringify(recents)); } catch(e) {}
    }

    container.innerHTML = `
        <div class="flex items-center justify-between text-xs text-slate-500 pb-1 border-b border-slate-100 dark:border-slate-800">
            <span class="font-bold text-slate-700 dark:text-slate-300">최근 둘러본 매물 (${recents.length}건)</span>
            <button onclick="clearAllRecents()" class="text-slate-400 hover:text-rose-500 transition-colors cursor-pointer text-[11px]">
                기록 삭제
            </button>
        </div>
        <div class="space-y-2.5">
            ${recents.map(item => {
                const isFav = isFavoritePost(item.id);
                const safeId = escHtmlQuick(item.id);
                const safeImg = escHtmlQuick(item.image || '/og_home.jpg');
                const safeProp = escHtmlQuick(item.propNumber || item.id);
                const safeTitle = escHtmlQuick(item.title || '매물');
                return `
                    <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 hover:border-blue-300 transition-all">
                        <img src="${safeImg}" alt="" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs" onerror="handlePostImgError(this, '${safeId}')" loading="lazy">
                        <div class="flex-1 min-w-0 flex flex-col gap-0.5">
                            <span class="text-[11px] font-black text-[#003891] dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800 w-fit">
                                매물번호: ${safeProp}
                            </span>
                            <a href="/news-detail?id=${encodeURIComponent(String(item.id))}" onclick="closeQuickBarModal()" class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 truncate no-underline">
                                ${safeTitle}
                            </a>
                        </div>
                        <button type="button" onclick="toggleFavoriteById('${safeId}'); renderQuickBarRecents();" class="p-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:scale-105 active:scale-95 transition-all shadow-xs shrink-0 cursor-pointer" title="${isFav ? '관심 매물 해제' : '관심 매물 등록'}">
                            <span class="material-symbols-outlined text-[19px] ${isFav ? 'text-rose-500' : 'text-slate-400'}" style="font-variation-settings: 'FILL' ${isFav ? 1 : 0};">favorite</span>
                        </button>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

// --- Side-by-Side Listing Comparison Modal (up to 4 favorited properties) ---
async function openFavoriteCompareModal() {
    const checkedBoxes = Array.from(document.querySelectorAll('input[name="fav-item-check"]:checked'));
    const favs = getFavoritePosts();
    const selected = (checkedBoxes.length > 0
        ? favs.filter(item => checkedBoxes.some(cb => cb.value === String(item.id)))
        : favs
    ).slice(0, 4);

    if (selected.length === 0) {
        showToast('비교할 관심 매물을 먼저 1개 이상 찜해 주세요.');
        return;
    }

    let modal = document.getElementById('favorite-compare-modal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'favorite-compare-modal';
        modal.className = 'fixed inset-0 z-[10000] hidden items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-sm no-print';
        modal.onclick = (e) => { if (e.target === modal) closeFavoriteCompareModal(); };
        document.body.appendChild(modal);
    }

    // Hydrate full/lite metadata so every row has real specs (deposit, rent, per-pyeong, area, floor, parking)
    let postsPool = [];
    try {
        if (typeof getLitePosts === 'function') postsPool = await getLitePosts();
        else if (typeof getPosts === 'function') postsPool = await getPosts();
    } catch (_) {}
    const postById = new Map((Array.isArray(postsPool) ? postsPool : []).map(p => [String(p.id), p]));

    const rows = selected.map(item => {
        const full = postById.get(String(item.id)) || item;
        const m = full._meta || {};
        const content = String(full.content || '');
        const propNo = m.propNo || item.propNumber || String(item.id).slice(-4);
        const areaPyeong = m.pyeong || (() => {
            const pm = content.match(/전용\s*면적\s*[:：][^\n]*?([0-9.]+)\s*평/) || (full.title + ' ' + content).match(/([0-9.]+)\s*평/);
            return pm ? Math.round(parseFloat(pm[1])) : 0;
        })();
        const rentMan = m.rentWon ? Math.round(m.rentWon / 10000) : 0;
        const depMan = m.depositWon ? Math.round(m.depositWon / 10000) : 0;
        const saleMan = m.saleWon ? Math.round(m.saleWon / 10000) : 0;
        const perPyeongRent = (!m.isSale && rentMan > 0 && areaPyeong > 0) ? `평당 ${(rentMan / areaPyeong).toFixed(1)}만` : '-';
        const initCash = (!m.isSale && depMan > 0) ? formatManwonKorean(depMan + Math.round(rentMan * 1.1)) : (saleMan > 0 ? formatManwonKorean(saleMan) : '협의');
        return {
            id: full.id,
            propNo,
            title: full.title || item.title || '',
            img: item.image || extractPostImage(full),
            loc: [m.gu, m.dong].filter(Boolean).join(' ') || (full.address || '대구').replace('대구광역시', '대구'),
            trade: m.isSale ? '매매' : '임대',
            priceText: m.priceText || (saleMan > 0 ? `매매 ${formatManwonKorean(saleMan)}` : (rentMan > 0 ? `보${formatManwonKorean(depMan)} / 월${rentMan}만` : '상담 문의')),
            perPyeongRent,
            areaText: areaPyeong > 0 ? `약 ${areaPyeong}평` : '본문 참조',
            floor: m.floor || '본문 참조',
            premium: m.isNoPremium ? '무권리' : (m.isSale ? '-' : '본문 확인'),
            parking: m.parking || '상담 확인',
            initCash
        };
    });

    const specRows = [
        { label: '지역(구·동)', key: 'loc' },
        { label: '거래구분', key: 'trade' },
        { label: '금액 조건', key: 'priceText', bold: true },
        { label: '평당 월세', key: 'perPyeongRent' },
        { label: '전용 면적', key: 'areaText' },
        { label: '해당 층수', key: 'floor' },
        { label: '권리금', key: 'premium' },
        { label: '주차 여건', key: 'parking' },
        { label: '초기 자금(예상)', key: 'initCash', bold: true }
    ];

    modal.innerHTML = `
        <div class="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 w-full max-w-4xl rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col max-h-[90vh]">
            <div class="bg-[#003891] text-white px-4 py-3 sm:px-5 flex items-center justify-between">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-amber-300 text-[22px]">compare</span>
                    <h3 class="text-sm sm:text-base font-extrabold">찜한 관심 매물 비교표 (${rows.length}건)</h3>
                </div>
                <button type="button" onclick="closeFavoriteCompareModal()" class="text-white/80 hover:text-white text-xl font-bold px-1.5 cursor-pointer">&times;</button>
            </div>
            <div class="overflow-auto flex-1 p-3 sm:p-4">
                <table class="w-full border-collapse text-xs sm:text-sm min-w-[520px]">
                    <thead>
                        <tr class="border-b-2 border-slate-200 dark:border-slate-700">
                            <th class="p-2.5 text-left text-slate-500 font-bold w-24 bg-slate-50 dark:bg-slate-800/70">비교 항목</th>
                            ${rows.map(r => `
                                <th class="p-2.5 text-left align-top bg-white dark:bg-slate-900">
                                    <a href="/news-detail?id=${encodeURIComponent(String(r.id))}" class="block no-underline group">
                                        <img src="${escHtmlQuick(r.img)}" alt="" class="w-full h-24 object-cover rounded-lg mb-2 border border-slate-200 dark:border-slate-700" onerror="this.src='/og_home.jpg'">
                                        <span class="inline-block px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-black mb-1">#${escHtmlQuick(r.propNo)}</span>
                                        <div class="font-extrabold text-slate-900 dark:text-white group-hover:text-[#003891] line-clamp-2 leading-snug">${escHtmlQuick(r.title)}</div>
                                    </a>
                                </th>
                            `).join('')}
                        </tr>
                    </thead>
                    <tbody>
                        ${specRows.map((sr, i) => `
                            <tr class="${i % 2 === 0 ? 'bg-slate-50/70 dark:bg-slate-800/40' : ''} border-b border-slate-100 dark:border-slate-800">
                                <td class="p-2.5 font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">${sr.label}</td>
                                ${rows.map(r => `<td class="p-2.5 ${sr.bold ? 'font-black text-[#003891] dark:text-blue-300' : 'font-medium text-slate-800 dark:text-slate-200'}">${escHtmlQuick(r[sr.key])}</td>`).join('')}
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            <div class="p-3.5 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button type="button" onclick="closeFavoriteCompareModal(); consultFavoritesKakao();" class="px-4 py-2.5 rounded-xl bg-[#fee500] hover:bg-[#fdd835] text-[#191600] font-black text-xs sm:text-sm cursor-pointer border border-[#d4be00]">💬 이 매물 묶어서 카톡 비교상담</button>
                <button type="button" onclick="closeFavoriteCompareModal()" class="px-4 py-2.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs sm:text-sm cursor-pointer">닫기</button>
            </div>
        </div>`;

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}
window.openFavoriteCompareModal = openFavoriteCompareModal;

function closeFavoriteCompareModal() {
    const modal = document.getElementById('favorite-compare-modal');
    if (modal) {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
    }
}
window.closeFavoriteCompareModal = closeFavoriteCompareModal;

function toggleAllFavCheckboxes(checked) {
    const checkboxes = document.querySelectorAll('input[name="fav-item-check"]');
    checkboxes.forEach(cb => cb.checked = checked);
}
window.toggleAllFavCheckboxes = toggleAllFavCheckboxes;

function removeFavoriteItem(id) {
    toggleFavoriteById(id);
    renderQuickBarFavorites();
}
window.removeFavoriteItem = removeFavoriteItem;

function clearAllFavorites() {
    if (!confirm('관심 매물 목록을 모두 비우시겠습니까?')) return;
    localStorage.removeItem('choi_favorite_posts');
    updateQuickBarBadges();
    renderQuickBarFavorites();
    showToast('관심 매물 목록이 모두 비워졌습니다.');
}
window.clearAllFavorites = clearAllFavorites;

function clearAllRecents() {
    localStorage.removeItem('choi_recent_posts');
    updateQuickBarBadges();
    renderQuickBarRecents();
    showToast('최근 본 매물 기록이 삭제되었습니다.');
}
window.clearAllRecents = clearAllRecents;

let _lastKakaoMsg = '';

async function copyTextReliable(text) {
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch (_) {}
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
    } catch (_) {
        return false;
    }
}

async function consultFavoritesKakao() {
    const checkedBoxes = Array.from(document.querySelectorAll('input[name="fav-item-check"]:checked'));
    const favs = getFavoritePosts();
    const selected = favs.filter(item => checkedBoxes.some(cb => cb.value === String(item.id)));

    if (selected.length === 0) {
        alert('상담받으실 관심 매물을 1개 이상 선택해 주세요.');
        return;
    }

    let msg = `안녕하세요! 최가네부동산(choi114.com)에서 관심 매물을 보고 문의드립니다.\n\n[문의 관심 매물 ${selected.length}건]\n`;
    selected.forEach((item, idx) => {
        msg += `${idx + 1}. [매물번호: ${item.propNumber || item.id}] ${item.title}\n`;
    });
    msg += `\n위 매물들에 대해 비교 상담 및 방문 안내 부탁드립니다!`;

    _lastKakaoMsg = msg;
    await copyTextReliable(msg);

    const kakaoUrl = 'https://open.kakao.com/o/smt2j0Ri';
    try {
        window.open(kakaoUrl, '_blank', 'noopener,noreferrer');
    } catch(e) {}

    showKakaoCopyGuideView(selected, msg);
}
window.consultFavoritesKakao = consultFavoritesKakao;

function showKakaoCopyGuideView(selected, msg) {
    const container = document.getElementById('quickbar-modal-content');
    const footer = document.getElementById('quickbar-fav-footer');
    if (footer) footer.classList.add('hidden');
    if (!container) return;

    const escapedMsg = escHtmlQuick(msg);

    container.innerHTML = `
        <div class="py-1 px-1 flex flex-col gap-3">
            <div class="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border-2 border-amber-400 dark:border-amber-600 shadow-sm flex items-start gap-3">
                <div class="w-11 h-11 rounded-2xl bg-[#fee500] text-[#191600] flex items-center justify-center shrink-0 shadow-xs border border-[#d4be00]">
                    <span class="material-symbols-outlined text-[26px]">content_copy</span>
                </div>
                <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-1.5 mb-1">
                        <span class="bg-[#fee500] text-[#191600] text-[10px] font-black px-2 py-0.5 rounded-full border border-[#d4be00]">복사 완료</span>
                        <span class="text-xs font-bold text-amber-900 dark:text-amber-200">매물 ${selected.length}건 묶음</span>
                    </div>
                    <h4 class="font-extrabold text-sm sm:text-base text-slate-900 dark:text-white leading-snug">
                        상담 내용이 복사되었습니다.
                    </h4>
                    <p class="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                        새로 열린 카카오톡 대화창에서 <b>[붙여넣기]</b>만 하시면 아래 내용이 전송됩니다.
                    </p>
                </div>
            </div>

            <div class="grid grid-cols-2 gap-2 text-xs">
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col gap-1 shadow-xs">
                    <span class="font-black text-[#003891] dark:text-blue-300 flex items-center gap-1">
                        <span class="material-symbols-outlined text-[16px]">desktop_windows</span> PC 이용 손님
                    </span>
                    <span class="text-slate-600 dark:text-slate-300 font-medium leading-tight">
                        카톡 대화창 클릭 후 키보드에서 <b>Ctrl + V</b> 누르기
                    </span>
                </div>
                <div class="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col gap-1 shadow-xs">
                    <span class="font-black text-[#003891] dark:text-blue-300 flex items-center gap-1">
                        <span class="material-symbols-outlined text-[16px]">smartphone</span> 모바일 손님
                    </span>
                    <span class="text-slate-600 dark:text-slate-300 font-medium leading-tight">
                        채팅 입력창을 1초간 꾹 누른 뒤 <b>[붙여넣기]</b> 터치
                    </span>
                </div>
            </div>

            <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between text-xs">
                    <span class="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                        <span class="material-symbols-outlined text-[15px] text-slate-500">assignment</span>
                        복사된 상담 문구 미리보기
                    </span>
                    <button type="button" onclick="recopyKakaoMessage()" class="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-0.5 cursor-pointer">
                        <span class="material-symbols-outlined text-[14px]">refresh</span> 내용 다시 복사
                    </button>
                </div>
                <div id="kakao-preview-box" class="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-mono leading-relaxed whitespace-pre-wrap select-all max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700">
${escapedMsg}
                </div>
            </div>

            <div class="flex flex-col gap-2 pt-1">
                <button type="button" onclick="openKakaoDirectly()" class="w-full py-3 px-3 rounded-xl bg-[#fee500] hover:bg-[#fdd835] text-[#191600] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all cursor-pointer border border-[#d4be00]">
                    <span class="material-symbols-outlined text-[18px]">chat</span>
                    <span>카카오톡 대화창 바로가기 (창 다시 열기)</span>
                </button>
                <div class="flex gap-2">
                    <button type="button" onclick="renderQuickBarFavorites()" class="flex-1 py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1 transition-all cursor-pointer">
                        <span class="material-symbols-outlined text-[15px]">arrow_back</span>
                        <span>목록으로 돌아가기</span>
                    </button>
                    <button type="button" onclick="closeQuickBarModal()" class="py-2.5 px-4 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer">
                        확인 및 닫기
                    </button>
                </div>
            </div>
        </div>
    `;
}
window.showKakaoCopyGuideView = showKakaoCopyGuideView;

async function recopyKakaoMessage() {
    if (!_lastKakaoMsg) return;
    const ok = await copyTextReliable(_lastKakaoMsg);
    showToast(ok ? '상담 내용이 다시 복사되었습니다. 카톡에 붙여넣기하세요.' : '자동 복사가 차단되었습니다. 위 미리보기 박스를 길게 눌러 복사해 주세요.');
}
window.recopyKakaoMessage = recopyKakaoMessage;

function openKakaoDirectly() {
    window.open('https://open.kakao.com/o/smt2j0Ri', '_blank', 'noopener,noreferrer');
}
window.openKakaoDirectly = openKakaoDirectly;

// Auto-initialize Quick Bar when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFloatingQuickBar);
} else {
    initFloatingQuickBar();
}

// =========================================================================
// 🗂️ 최가네부동산 『메모창고 & 손님 맞춤 브리핑 보드』 코어 엔진 (db.js)
// =========================================================================

function parseKoreanMoneyToManwon(rawStr) {
    if (!rawStr) return 0;
    const s = String(rawStr).replace(/,/g, '').trim();
    if (!s || s.includes('무권리') || s.includes('없음') || s.includes('해당없음')) return 0;

    let total = 0;
    const eokMatch = s.match(/(\d+(?:\.\d+)?)\s*억/);
    if (eokMatch) {
        total += parseFloat(eokMatch[1]) * 10000;
    }
    const afterEok = eokMatch ? s.slice(s.indexOf('억') + 1) : s;
    const cheonMatch = afterEok.match(/(\d+(?:\.\d+)?)\s*천/);
    if (cheonMatch) {
        total += parseFloat(cheonMatch[1]) * 1000;
    }
    const baekMatch = afterEok.match(/(\d+(?:\.\d+)?)\s*백/);
    if (baekMatch) {
        total += parseFloat(baekMatch[1]) * 100;
    }
    const manMatch = afterEok.match(/(\d+(?:\.\d+)?)\s*만/);
    if (manMatch && !cheonMatch && !baekMatch) {
        total += parseFloat(manMatch[1]);
    }
    if (total === 0) {
        const plainNum = s.match(/(\d+(?:\.\d+)?)/);
        if (plainNum) total = parseFloat(plainNum[1]);
    }
    return Math.round(total * 10) / 10;
}
window.parseKoreanMoneyToManwon = parseKoreanMoneyToManwon;

function extractAllPostImages(post, maxCount = 8) {
    if (!post) return [];
    const urls = [];
    const content = post.content || '';
    const mdRegex = /!\[[^\]]*\]\(([^)]+)\)/g;
    let m;
    while ((m = mdRegex.exec(content)) !== null) {
        let u = m[1].trim();
        if (u.includes('raw.githubusercontent.com')) {
            u = u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
        }
        if (u && !urls.includes(u)) urls.push(u);
        if (urls.length >= maxCount) break;
    }
    if (urls.length < maxCount) {
        const htmlRegex = /<img[^>]+src=["']([^"']+)["']/gi;
        while ((m = htmlRegex.exec(content)) !== null) {
            let u = m[1].trim();
            if (u.includes('raw.githubusercontent.com')) {
                u = u.replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
            }
            if (u && !urls.includes(u)) urls.push(u);
            if (urls.length >= maxCount) break;
        }
    }
    if (urls.length === 0) {
        urls.push(extractPostImage(post));
    }
    return urls;
}
window.extractAllPostImages = extractAllPostImages;

function normalizeBriefingBadgeLabel(raw) {
    if (!raw) return '';
    let s = String(raw).replace(/^[🚗🛗🚻🎁✨🔨⚡🛣️❄️🔥💧🏢☀️]\s*/u, '').trim();
    if (s === '즉시입주') s = '즉시입주 가능';
    if (s === '대로변/역세권') s = '대로변/코너';
    return s;
}
window.normalizeBriefingBadgeLabel = normalizeBriefingBadgeLabel;

function parsePostToBriefingItem(post) {
    if (!post) return null;
    try {
        const content = String(post.content || '').normalize('NFC');
        const title = String(post.title || '').normalize('NFC');
        const propNo = (typeof getPropertyDisplayNumber === 'function' ? getPropertyDisplayNumber(post) : '') || String(post.id || '').slice(-4);

        const getLineVal = (labelPattern) => {
            try {
                const re = new RegExp(`(?:✅|•|-)?\\s*(?:${labelPattern})\\s*[:：]\\s*([^\\n\\r]+)`, 'i');
                const m = content.match(re);
                return (m && m[1]) ? m[1].trim() : '';
            } catch (e) {
                return '';
            }
        };

        const locLine = getLineVal('위치|소재지') || post.address || '';
        const jeonyongLine = getLineVal('전용면적');
        const gonggeupLine = getLineVal('공급면적');
        const generalAreaLine = getLineVal('면적');
        const daejiLine = getLineVal('대지면적');
        const yeonLine = getLineVal('연면적');

        let areaStr = '';
        if (jeonyongLine) {
            const py = jeonyongLine.match(/약?\s*\d+(?:\.\d+)?\s*평/);
            areaStr = py ? `전용 ${py[0]}` : jeonyongLine.split('(')[0].trim();
        } else if (daejiLine || yeonLine) {
            const dPy = daejiLine ? daejiLine.match(/약?\s*\d+(?:\.\d+)?\s*평/) : null;
            const yPy = yeonLine ? yeonLine.match(/약?\s*\d+(?:\.\d+)?\s*평/) : null;
            areaStr = [dPy ? `대지 ${dPy[0]}` : '', yPy ? `연면적 ${yPy[0]}` : ''].filter(Boolean).join(' / ');
        } else if (generalAreaLine) {
            const py = generalAreaLine.match(/약?\s*\d+(?:\.\d+)?\s*평/);
            areaStr = py ? py[0] : generalAreaLine.split('(')[0].trim();
        } else if (gonggeupLine) {
            areaStr = gonggeupLine.split('(')[0].trim();
        }

        const curFloor = getLineVal('해당\\s*층수|해당층');
        const totFloor = getLineVal('총\\s*층수|총층');
        let floorStr = curFloor || totFloor || '';
        if (curFloor && totFloor && curFloor !== totFloor) {
            floorStr = `${curFloor} / 총 ${totFloor}`;
        }

        const depLine = getLineVal('보증금');
        const rentLine = getLineVal('월세|임대료');
        const maintLine = getLineVal('공용관리비|관리비');
        const premLine = getLineVal('권리금(?:\\(시설비\\))?');
        const saleLine = getLineVal('매매가|매매금액');
        const tradeLine = getLineVal('거래형태');

        const isSale = (tradeLine && tradeLine.includes('매매')) || title.includes('매매') || Boolean(saleLine);
        const deposit = parseKoreanMoneyToManwon(depLine);
        const rent = parseKoreanMoneyToManwon(rentLine);
        const managementFee = parseKoreanMoneyToManwon(maintLine);
        const premium = parseKoreanMoneyToManwon(premLine);
        const salePrice = parseKoreanMoneyToManwon(saleLine);

        const isRentVat = !rentLine || (!rentLine.includes('부가세포함') && !rentLine.includes('VAT포함'));
        const isMaintVat = maintLine.includes('부가세') || maintLine.includes('VAT') || maintLine.includes('별도');

        let premiumText = '무권리';
        if (premLine) {
            if (premLine.includes('무권리') || premLine.includes('없음')) premiumText = '무권리';
            else if (premium > 0) premiumText = '';
            else premiumText = premLine;
        }

        // Auto-detect commercial badges (expanded 18 items)
        const badges = [];
        const fullText = title + '\n' + content;
        const parkLine = getLineVal('주차');
        if (fullText.includes('주차편리') || fullText.includes('주차 매우') || fullText.includes('고정주차') || /[5-9]\d대|[1-9]\d\d대/.test(parkLine)) {
            badges.push('주차 편함');
        }
        const elevLine = getLineVal('엘리베이터');
        if ((elevLine && !elevLine.toLowerCase().includes('x') && !elevLine.includes('없음')) || fullText.includes('엘리베이터 완비') || fullText.includes('승강기 유')) {
            badges.push('엘리베이터 유');
        }
        const bathLine = getLineVal('화장실');
        if (fullText.includes('내부화장실') || (bathLine && bathLine.includes('내부'))) {
            badges.push('내부화장실');
        } else if (fullText.includes('외부화장실') || (bathLine && (bathLine.includes('외부') || bathLine.includes('복도')))) {
            badges.push('외부화장실');
        }
        if (fullText.includes('냉난방') || fullText.includes('에어컨') || fullText.includes('천장형')) {
            badges.push('냉난방기 있음');
        }
        if (fullText.includes('무권리') || premium === 0) {
            if (!isSale) badges.push('무권리');
        }
        if (fullText.includes('렌트프리')) {
            badges.push('렌트프리 협의');
        }
        if (fullText.includes('인테리어') || fullText.includes('시설완비')) {
            badges.push('인테리어 완비');
        }
        if (fullText.includes('룸') || fullText.includes('칸막이') || fullText.includes('강의실') || fullText.includes('원장실')) {
            badges.push('룸/칸막이 완비');
        }
        if (fullText.includes('탕비실') || fullText.includes('싱크대')) {
            badges.push('탕비실/싱크대');
        }
        if (fullText.includes('즉시 입주') || fullText.includes('즉시입주') || fullText.includes('공실')) {
            badges.push('즉시입주 가능');
        }
        if (fullText.includes('대로변') || fullText.includes('코너')) {
            badges.push('대로변/코너');
        }
        if (fullText.includes('역세권') || fullText.includes('출구')) {
            badges.push('역세권');
        }
        if (curFloor.includes('1층') || title.includes('1층')) {
            badges.push('1층 상가');
        }
        if (fullText.includes('층고') || fullText.includes('노출천장')) {
            badges.push('높은 층고/노출천장');
        }
        if (fullText.includes('테라스') || fullText.includes('베란다')) {
            badges.push('테라스/베란다');
        }
        if (fullText.includes('무상철거') || fullText.includes('원상복구')) {
            badges.push('무상철거/원상복구 협의');
        }

        // Extract clean summary comment from ⭐매물특징⭐
        let autoComment = '';
        const featMatch = content.match(/⭐매물특징⭐([\s\S]*?)(?:📢|🏢|💼|$)/);
        if (featMatch && featMatch[1]) {
            const lines = featMatch[1]
                .split('\n')
                .map(l => l.replace(/🔎/g, '•').trim())
                .filter(l => l && !l.includes('편하게 연락주시면'));
            autoComment = lines.slice(0, 3).join('\n');
        }

        const cleanTitle = title
            .replace(/매물번호\s*[:：]?\s*\d+/gi, '')
            .replace(/대구(상가|사무실|건물|상가주택)(임대|매매)/g, '')
            .replace(/\s+/g, ' ')
            .trim() || title;

        const archAreaLine = getLineVal('건축면적');
        const zoningLine = getLineVal('용도지역(?:\\/지구)?|용도지구');
        const landCatLine = getLineVal('지목');
        const roadLine = getLineVal('접도(?:현황)?|도로(?:폭|현황)?');
        const bcrFarLine = getLineVal('건폐율(?:\\/용적률)?|용적률');
        const mainUseLine = getLineVal('주용도|건축물\\s*용도|주구조');
        const approvalLine = getLineVal('사용승인일|준공(?:연도|일)?');
        const officialPriceLine = getLineVal('개별공시지가|공시지가');
        const dirLine = getLineVal('방향(?:\\(주출입구\\))?');

        const isSingleFloorCur = Boolean(
            curFloor &&
            !(/통건물|통임대|전층|단독건물|건물\s*전체|1\s*[~-]\s*[2-9]\s*층/.test(curFloor)) &&
            /(?:지상|지하|B)?\s*\d+\s*층|\d+\s*호/i.test(curFloor)
        );
        const isWholeBuildingDetected = Boolean(
            (!isSingleFloorCur && daejiLine && yeonLine && !jeonyongLine) ||
            /통건물|통임대|상가건물|단독건물|빌딩매매|꼬마빌딩|사옥\s*매매|전층\s*매매/.test(`${title} ${content}`)
        );
        const buildingSpec = {
            exclusiveArea: jeonyongLine || '',
            supplyArea: gonggeupLine || '',
            landArea: daejiLine || '',
            buildingArea: archAreaLine || '',
            grossFloorArea: yeonLine || '',
            zoning: zoningLine || '',
            landCategory: landCatLine || '',
            roadAccess: roadLine || '',
            bcrFar: bcrFarLine || '',
            mainUseStructure: mainUseLine || '',
            approvalDate: approvalLine || '',
            parkingInfo: parkLine || '',
            elevatorInfo: elevLine || '',
            officialLandPrice: officialPriceLine || '',
            direction: dirLine || '',
            evacuationNote: ''
        };

        return {
            itemId: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            postId: String(post.id || ''),
            propNo: String(propNo || ''),
            tradeType: isSale ? 'sale' : 'rent',
            isBuilding: isWholeBuildingDetected,
            buildingSpec,
            floorRows: [],
            title: cleanTitle,
            address: locLine || post.address || '대구광역시',
            currentFloor: curFloor || (isWholeBuildingDetected ? '전층 (통건물)' : '-'),
            totalFloor: totFloor || '-',
            floor: floorStr || (isWholeBuildingDetected ? '전층 (통건물)' : '-'),
            area: areaStr || '-',
            deposit,
            rent,
            rentVat: Boolean(isRentVat),
            managementFee,
            maintVat: Boolean(isMaintVat),
            premium,
            premiumText,
            salePrice,
            badges,
            agentComment: autoComment,
            photos: extractAllPostImages(post, 15),
            officialDocs: Array.isArray(post.officialDocs) ? post.officialDocs : [],
            coordinates: Array.isArray(post.coordinates) ? post.coordinates : []
        };
    } catch (err) {
        console.error('parsePostToBriefingItem fallback:', err);
        return {
            itemId: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            postId: String(post.id || ''),
            propNo: String(post.id || '').slice(-4),
            tradeType: (post.title || '').includes('매매') ? 'sale' : 'rent',
            title: String(post.title || '추천 매물'),
            address: String(post.address || '대구광역시'),
            currentFloor: '-',
            totalFloor: '-',
            floor: '-',
            area: '-',
            deposit: 0,
            rent: 0,
            managementFee: 0,
            premium: 0,
            premiumText: '무권리',
            salePrice: 0,
            badges: [],
            agentComment: '',
            photos: extractAllPostImages(post, 15),
            coordinates: Array.isArray(post.coordinates) ? post.coordinates : []
        };
    }
}
window.parsePostToBriefingItem = parsePostToBriefingItem;

function syncBriefingItemsWithPosts(briefingsList, postsList) {
    if (!Array.isArray(briefingsList) || !Array.isArray(postsList) || postsList.length === 0) return false;
    let anyChanged = false;

    const postById = new Map();
    const postByPropNo = new Map();
    postsList.forEach(p => {
        if (!p) return;
        if (p.id) postById.set(String(p.id), p);
        const pNo = typeof getPropertyDisplayNumber === 'function' ? getPropertyDisplayNumber(p) : '';
        if (pNo) postByPropNo.set(String(pNo).trim(), p);
    });

    briefingsList.forEach(b => {
        if (!b || !Array.isArray(b.items)) return;
        b.items.forEach(item => {
            if (!item || item.autoSyncPost === false) return;
            let matchedPost = null;
            if (item.postId && postById.has(String(item.postId))) {
                matchedPost = postById.get(String(item.postId));
            } else if (item.propNo && postByPropNo.has(String(item.propNo).trim())) {
                matchedPost = postByPropNo.get(String(item.propNo).trim());
            }
            if (!matchedPost) return;

            const latest = parsePostToBriefingItem(matchedPost);
            if (!latest) return;

            // Sync financial & spec conditions if post has valid parsed numbers
            if (latest.deposit > 0 || latest.rent > 0 || latest.salePrice > 0) {
                if (item.deposit !== latest.deposit) { item.deposit = latest.deposit; anyChanged = true; }
                if (item.rent !== latest.rent) { item.rent = latest.rent; anyChanged = true; }
                if (item.managementFee !== latest.managementFee) { item.managementFee = latest.managementFee; anyChanged = true; }

                // Safe premium sync:
                // Only overwrite if the post itself has an explicit parsed positive premium (latest.premium > 0),
                // or if the post explicitly says '무권리'/'없음' AND item does NOT have a positive premium manually set!
                if (latest.premium > 0) {
                    if (item.premium !== latest.premium) { item.premium = latest.premium; anyChanged = true; }
                    if (latest.premiumText && item.premiumText !== latest.premiumText) { item.premiumText = latest.premiumText; anyChanged = true; }
                } else if (latest.premiumText && (latest.premiumText.includes('무권리') || latest.premiumText.includes('없음'))) {
                    if (!item.premium || item.premium === 0) {
                        if (item.premium !== 0) { item.premium = 0; anyChanged = true; }
                        if (item.premiumText !== '무권리') { item.premiumText = '무권리'; anyChanged = true; }
                    }
                }
                // If post has non-numeric text like '문의 (적극협의 가능)' or '협의', latest.premium is 0.
                // In this case, NEVER overwrite a positive item.premium (>0) or user custom text!

                if (item.salePrice !== latest.salePrice) { item.salePrice = latest.salePrice; anyChanged = true; }
                if (item.tradeType !== latest.tradeType) { item.tradeType = latest.tradeType; anyChanged = true; }
            }
            if (latest.area && latest.area !== '-' && item.area !== latest.area) {
                // Keep supply area if item already had supply area and latest only parsed jeonyong, unless base pyeong changed
                const curPy = (item.area || '').match(/\d+(?:\.\d+)?/);
                const newPy = (latest.area || '').match(/\d+(?:\.\d+)?/);
                if (!curPy || !newPy || curPy[0] !== newPy[0]) {
                    item.area = latest.area;
                    anyChanged = true;
                }
            }
            if (latest.currentFloor && latest.currentFloor !== '-' && item.currentFloor !== latest.currentFloor) {
                item.currentFloor = latest.currentFloor;
                anyChanged = true;
            }
            if (latest.totalFloor && latest.totalFloor !== '-' && (!item.totalFloor || item.totalFloor === '-')) {
                item.totalFloor = latest.totalFloor;
                anyChanged = true;
            }
            if (Array.isArray(latest.coordinates) && latest.coordinates.length === 2) {
                const curC = Array.isArray(item.coordinates) ? item.coordinates : [];
                if (Number(curC[0]) !== Number(latest.coordinates[0]) || Number(curC[1]) !== Number(latest.coordinates[1])) {
                    item.coordinates = latest.coordinates;
                    anyChanged = true;
                }
            }
        });
    });

    return anyChanged;
}
window.syncBriefingItemsWithPosts = syncBriefingItemsWithPosts;

async function syncUpdatedPostToBriefings(updatedPost) {
    if (!updatedPost) return;
    try {
        const store = await getBriefingData(false);
        if (!store || !Array.isArray(store.briefings)) return;
        const changed = syncBriefingItemsWithPosts(store.briefings, [updatedPost]);
        if (changed) {
            await saveBriefingData(store);
        }
    } catch (e) {}
}
window.syncUpdatedPostToBriefings = syncUpdatedPostToBriefings;

async function getSingleBriefing(id) {
    const cleanId = String(id || '').trim();
    if (!cleanId) return { ok: false, status: 400, error: 'Missing briefing id' };
    try {
        const res = await fetch(`/api/briefing?id=${encodeURIComponent(cleanId)}&t=${Date.now()}`, {
            headers: getAdminAuthHeaders(),
            cache: 'no-store'
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data && data.briefing) {
            return { ok: true, status: 200, briefing: data.briefing, attachedMemos: Array.isArray(data.attachedMemos) ? data.attachedMemos : [] };
        }
        return { ok: false, status: res.status, expired: Boolean(data && data.expired), expiresAt: data && data.expiresAt, error: (data && data.error) || `HTTP ${res.status}` };
    } catch (e) {
        return { ok: false, status: 0, error: '브리핑 데이터를 불러오지 못했습니다.' };
    }
}
window.getSingleBriefing = getSingleBriefing;

async function getBriefingData(autoSyncWithPosts = true) {
    let remoteData = null;

    // 1. Try serverless API /api/briefing (admin-authenticated, zero cache)
    try {
        const res = await fetch('/api/briefing?t=' + Date.now(), {
            headers: getAdminAuthHeaders(),
            cache: 'no-store'
        });
        if (res.ok) {
            remoteData = await res.json();
        }
    } catch (e) {}

    // 2. Fallback to GitHub REST API directly if config token exists
    if (!remoteData) {
        try {
            const config = await loadConfig();
            if (config.github_token && config.github_owner && config.github_repo) {
                const ghRes = await fetch(`https://api.github.com/repos/${config.github_owner}/${config.github_repo}/contents/data/briefings.json?t=${Date.now()}`, {
                    headers: {
                        'Accept': 'application/vnd.github.v3+json',
                        'Authorization': `token ${config.github_token}`
                    },
                    cache: 'no-store'
                });
                if (ghRes.ok) {
                    const d = await ghRes.json();
                    const str = base64ToUtf8(d.content);
                    if (str) remoteData = JSON.parse(str);
                }
            }
        } catch (e) {}
    }

    // 3. Fallback to local file
    if (!remoteData) {
        try {
            const fRes = await fetch('data/briefings.json?t=' + Date.now());
            if (fRes.ok) remoteData = await fRes.json();
        } catch (e) {}
    }

    // Check if localStorage has a newer version saved within last 20 sec
    try {
        const localRaw = localStorage.getItem('choi_briefings_cache');
        if (localRaw) {
            const localData = JSON.parse(localRaw);
            if (localData && localData.updatedAt) {
                if (!remoteData || (localData.updatedAt > (remoteData.updatedAt || 0) && Date.now() - localData.updatedAt < 20000)) {
                    // Merge customerPicks from remoteData if any arrived
                    if (remoteData && Array.isArray(remoteData.briefings) && Array.isArray(localData.briefings)) {
                        localData.briefings.forEach(lb => {
                            const rb = remoteData.briefings.find(r => String(r.id) === String(lb.id));
                            if (rb && Array.isArray(rb.customerPicks) && rb.customerPicks.length > (lb.customerPicks || []).length) {
                                lb.customerPicks = rb.customerPicks;
                            }
                        });
                    }
                    remoteData = localData;
                }
            }
        }
    } catch (e) {}

    if (!remoteData || typeof remoteData !== 'object') {
        remoteData = { updatedAt: Date.now(), memos: [], briefings: [] };
    }
    if (!Array.isArray(remoteData.memos)) remoteData.memos = [];
    if (!Array.isArray(remoteData.briefings)) remoteData.briefings = [];

    // Automatically sync briefing items with latest homepage posts (보증금, 월세, 공용관리비, 권리금, 매매가, 면적, 층수 등)
    if (autoSyncWithPosts) {
        try {
            const posts = await getPosts();
            if (Array.isArray(posts) && posts.length > 0) {
                syncBriefingItemsWithPosts(remoteData.briefings, posts);
            }
        } catch (e) {}
    }

    try {
        localStorage.setItem('choi_briefings_cache', JSON.stringify(remoteData));
    } catch (e) {}

    return remoteData;
}
window.getBriefingData = getBriefingData;

async function saveBriefingData(dataObj) {
    dataObj.updatedAt = Date.now();
    try {
        localStorage.setItem('choi_briefings_cache', JSON.stringify(dataObj));
    } catch (e) {}

    let savedServer = false;
    try {
        const res = await fetch('/api/briefing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAdminAuthHeaders() },
            body: JSON.stringify({
                action: 'save_all',
                memos: dataObj.memos,
                briefings: dataObj.briefings
            })
        });
        if (res.ok) {
            const j = await res.json();
            if (j && j.ok) savedServer = true;
        }
    } catch (e) {}

    if (!savedServer) {
        try {
            const config = await loadConfig();
            if (config.github_token && config.github_owner && config.github_repo) {
                const url = `https://api.github.com/repos/${config.github_owner}/${config.github_repo}/contents/data/briefings.json`;
                const headers = {
                    'Accept': 'application/vnd.github.v3+json',
                    'Authorization': `token ${config.github_token}`,
                    'Content-Type': 'application/json'
                };
                let sha = null;
                const getRes = await fetch(`${url}?t=${Date.now()}`, { headers });
                if (getRes.ok) {
                    const gd = await getRes.json();
                    sha = gd.sha || null;
                }
                const body = {
                    message: 'briefing: update memos and customer briefings [skip ci] [skip vercel]',
                    content: utf8ToBase64(JSON.stringify(dataObj, null, 2)),
                    branch: 'main'
                };
                if (sha) body.sha = sha;
                await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
            }
        } catch (e) {}
    }

    return dataObj;
}
window.saveBriefingData = saveBriefingData;

// Verified official Naver Map building coordinates for newly built / merged parcels
// where ArcGIS World Geocoder lacks jibun lot coverage (e.g. old Nambu Bus Terminal -> Manchon Taewang The Honors).
const DAEGU_EXACT_BUILDING_COORDS = [
    {
        name: '만촌역 태왕디아너스',
        coords: [35.8590399, 128.6474048],
        addrPatterns: [
            /만촌동\s*1041-1(?:번지)?(?:\s|$|[^\d-])/,
            /달구벌대로\s*2599(?:\s|$|[^\d-])/
        ],
        namePatterns: [
            /만촌역\s*태왕\s*디아너스/,
            /태왕\s*디아너스\s*메디컬/
        ]
    }
];

function findExactDaeguBuildingCoords(addressStr, fallbackHint = '') {
    const addr = String(addressStr || '').trim();
    const hint = String(fallbackHint || '').trim();
    const combined = `${addr} ${hint}`.trim();
    if (!combined) return null;

    // 1. Direct parcel/road address match always wins
    for (const entry of DAEGU_EXACT_BUILDING_COORDS) {
        if (entry.addrPatterns.some(re => re.test(addr) || re.test(combined))) {
            return [entry.coords[0], entry.coords[1]];
        }
    }

    // 2. Building-name match: match against address directly, or against hint only if address has no conflicting lot/road number
    const hasLotOrRoadNumInAddr = /(?:동|가|리|로|길)\s*\d+(?:-\d+)?/.test(addr);
    for (const entry of DAEGU_EXACT_BUILDING_COORDS) {
        if (entry.namePatterns.some(re => re.test(addr))) {
            return [entry.coords[0], entry.coords[1]];
        }
        if (!hasLotOrRoadNumInAddr && entry.namePatterns.some(re => re.test(hint))) {
            return [entry.coords[0], entry.coords[1]];
        }
    }
    return null;
}
window.findExactDaeguBuildingCoords = findExactDaeguBuildingCoords;

const DAEGU_LANDMARK_COORDS = {
    '범어네거리': [35.859167, 128.626111], '범어역': [35.859167, 128.626111], '수성구청역': [35.858889, 128.635556],
    '만촌역': [35.858889, 128.644722], '수성시장역': [35.8543, 128.616], '대구은행역': [35.859722, 128.613889],
    '경대병원역': [35.863056, 128.603333], '반월당역': [35.864722, 128.593333], '중앙로역': [35.871, 128.594],
    '동대구역': [35.8789, 128.6285], '신매역': [35.840833, 128.705], '고산역': [35.842667, 128.693193],
    '대공원역': [35.8425, 128.680278], '수성알파시티역': [35.8425, 128.680278], '범물역': [35.8218, 128.639], '지산역': [35.826, 128.629],
    '수성못역': [35.8313, 128.623], '황금역': [35.839, 128.624], '어린이세상역': [35.8451, 128.624], '수성구민운동장역': [35.8524, 128.625],
    '감삼역': [35.8543, 128.5481], '두류역': [35.857222, 128.555278], '죽전역': [35.850833, 128.538611],
    '알파시티': [35.8370, 128.6819], '수성알파시티': [35.8370, 128.6819],
    '범어동': [35.8595, 128.6280], '만촌동': [35.8588, 128.6450], '수성동1가': [35.8590, 128.6060],
    '수성동2가': [35.8570, 128.6130], '수성동3가': [35.8560, 128.6190], '수성동4가': [35.8620, 128.6130],
    '수성동': [35.8585, 128.6130], '황금동': [35.8455, 128.6250], '중동': [35.8440, 128.6140],
    '상동': [35.8330, 128.6130], '파동': [35.8150, 128.6130], '두산동': [35.8310, 128.6230],
    '지산동': [35.8235, 128.6360], '범물동': [35.8190, 128.6430], '시지동': [35.8420, 128.6930],
    '신매동': [35.8405, 128.7055], '노변동': [35.8415, 128.7020], '사월동': [35.8390, 128.7150],
    '대흥동': [35.8370, 128.6819], '삼덕동': [35.8645, 128.6040], '동인동': [35.8700, 128.6060],
    '동성로': [35.8685, 128.5960], '남산동': [35.8610, 128.5880], '대봉동': [35.8575, 128.6005],
    '신천동': [35.8740, 128.6260], '효목동': [35.8780, 128.6420], '신암동': [35.8840, 128.6240],
    '산격동': [35.8990, 128.6080], '침산동': [35.8890, 128.5890], '칠성동': [35.8800, 128.5980],
    '대명동': [35.8460, 128.5790], '봉덕동': [35.8410, 128.5980], '이천동': [35.8520, 128.6010],
    '두류동': [35.8550, 128.5550], '감삼동': [35.8505, 128.5430], '죽전동': [35.8515, 128.5350],
    '용산동': [35.8565, 128.5290], '장기동': [35.8465, 128.5260], '본리동': [35.8390, 128.5370],
    '상인동': [35.8180, 128.5370], '진천동': [35.8135, 128.5230], '월성동': [35.8255, 128.5260],
    '이곡동': [35.8540, 128.5100], '호산동': [35.8420, 128.4880], '내당동': [35.8610, 128.5620]
};

function isCoarseLandmarkCoordinate(coords) {
    if (!Array.isArray(coords) || coords.length !== 2) return false;
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (isNaN(lat) || isNaN(lng)) return false;
    return Object.values(DAEGU_LANDMARK_COORDS).some(([cLat, cLng]) =>
        Math.abs(lat - cLat) < 0.00005 && Math.abs(lng - cLng) < 0.00005
    );
}
window.isCoarseLandmarkCoordinate = isCoarseLandmarkCoordinate;

const ARCGIS_EXACT_ADDR_TYPES = new Set(['PointAddress', 'Subaddress', 'StreetAddress', 'StreetAddressExt', 'POI']);

async function queryArcGisKoreanAddress(queryStr, requireExact = false) {
    const q = String(queryStr || '').trim();
    if (!q) return null;
    try {
        const url = `https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates?f=json&singleLine=${encodeURIComponent(q)}&countryCode=KOR&outFields=Addr_type,Match_addr&maxLocations=3`;
        const res = await fetch(url);
        if (!res.ok) return null;
        const data = await res.json();
        const candidates = Array.isArray(data && data.candidates) ? data.candidates : [];
        if (candidates.length === 0) return null;

        if (requireExact) {
            const numMatch = q.match(/(?:동|가|리|로|길)\s+(\d+(?:-\d+)?)/) || q.match(/(\d+(?:-\d+)?)$/);
            const expectedNum = numMatch ? numMatch[1] : '';
            for (const cand of candidates) {
                if (!cand || !cand.location || cand.score < 85) continue;
                const addrType = cand.attributes && cand.attributes.Addr_type ? String(cand.attributes.Addr_type) : '';
                if (!ARCGIS_EXACT_ADDR_TYPES.has(addrType)) continue;
                const matchedAddr = String(cand.address || (cand.attributes && cand.attributes.Match_addr) || '');
                if (expectedNum && !matchedAddr.includes(expectedNum)) continue;
                return [Number(cand.location.y), Number(cand.location.x)];
            }
            return null;
        }

        const top = candidates[0];
        if (top && top.location && top.score >= 75) {
            return [Number(top.location.y), Number(top.location.x)];
        }
    } catch (e) {}
    return null;
}

async function geocodeKoreanAddressToCoords(addressStr, fallbackHint = '', options = {}) {
    const raw = String(addressStr || '').trim();
    const hint = String(fallbackHint || '').trim();
    const opts = (options && typeof options === 'object') ? options : {};
    if (!raw && !hint) return null;

    let normalized = raw;
    // If address has Gu + lot number without Dong (e.g. "대구광역시 수성구 206-3"), infer Dong from hint or default to 범어동
    if (/구\s+\d+(?:-\d+)?/.test(normalized) && !/[가-힣]+(?:동|리|가|로|길)\s+\d+/.test(normalized)) {
        const dongMatch = (raw + ' ' + hint).match(/(범어동|만촌동|수성동[1-4]?가?|황금동|지산동|두산동|상동|중동|신매동|노변동|시지동|대흥동|신천동|신암동|남산동|삼덕동|동인동|대봉동|두류동|감삼동|죽전동|산격동|침산동|대명동|봉덕동)/);
        const inferredDong = dongMatch ? dongMatch[1] : '범어동';
        normalized = normalized.replace(/(구)\s+(\d+(?:-\d+)?)/, `$1 ${inferredDong} $2`);
    }

    // 0. Check verified official building coordinates first (covers newly developed / merged lots missing from ArcGIS)
    const exactBuilding = findExactDaeguBuildingCoords(normalized, hint);
    if (exactBuilding) {
        return exactBuilding;
    }

    // Extract any parenthetical road address (e.g. "(달구벌대로 2599)") as an alternate precise ArcGIS query
    const roadInParensMatch = `${normalized} ${hint}`.match(/\(([^)]*(?:대로|로|길)\s*\d+(?:-\d+)?[^)]*)\)/);
    let altRoadAddr = roadInParensMatch ? roadInParensMatch[1].replace(/(\d+(?:-\d+)?)\s+[^\d].*$/, '$1').trim() : '';
    if (altRoadAddr && !altRoadAddr.includes('대구') && !altRoadAddr.includes('경산') && !altRoadAddr.includes('경북')) {
        const guMatch = normalized.match(/(중구|동구|서구|남구|북구|수성구|달서구|달성군|군위군)/);
        altRoadAddr = `대구광역시 ${guMatch ? guMatch[1] + ' ' : ''}${altRoadAddr}`;
    }

    // Extract clean address up to lot number or road number (strip trailing "번지" and building names like "메타타워V")
    let cleanLotAddr = normalized
        .replace(/\([^)]*\)/g, ' ')
        .replace(/(\d+(?:-\d+)?)\s*번지.*$/, '$1')
        .replace(/(\d+(?:-\d+)?)\s+[^\d].*$/, '$1')
        .replace(/\s+/g, ' ')
        .trim();
    if (cleanLotAddr && !cleanLotAddr.includes('대구') && !cleanLotAddr.includes('경산') && !cleanLotAddr.includes('경북')) {
        cleanLotAddr = '대구광역시 ' + cleanLotAddr;
    }

    const hasSpecificNumber = /(?:동|가|리|로|길)\s*\d+(?:-\d+)?/.test(cleanLotAddr) || /\d+(?:-\d+)?$/.test(cleanLotAddr);

    // 1. Try ArcGIS World Geocoder with strict Addr_type exact validation (never accept dong-level Locality as a lot match!)
    if (altRoadAddr) {
        const roadHit = await queryArcGisKoreanAddress(altRoadAddr, true);
        if (roadHit) return roadHit;
    }
    if (hasSpecificNumber && cleanLotAddr) {
        const lotHit = await queryArcGisKoreanAddress(cleanLotAddr, true);
        if (lotHit) return lotHit;
    }

    // If caller requested exact match only (e.g. news-write search or preserving existing pin), stop before coarse fallbacks
    if (opts.exactOnly) return null;

    // 2. Coarse fallback: check specific landmarks/stations/dongs (longest key first so '수성동3가' beats '수성동')
    let coarseFallback = null;
    const combined = `${normalized} ${hint}`;
    const sortedLandmarks = Object.entries(DAEGU_LANDMARK_COORDS).sort((a, b) => b[0].length - a[0].length);
    for (const [kw, coords] of sortedLandmarks) {
        if (combined.includes(kw)) {
            coarseFallback = [coords[0], coords[1]];
            break;
        }
    }

    // 3. Secondary coarse fallback via ArcGIS general query if no local landmark matched
    if (!coarseFallback && cleanLotAddr) {
        coarseFallback = await queryArcGisKoreanAddress(cleanLotAddr, false);
    }

    // Protect existing precise building coordinates: if the item already has a valid non-dummy pin within ~1.5km
    // of the coarse dong/station fallback, keep the existing pin instead of degrading it to a rough landmark pin!
    if (coarseFallback && Array.isArray(opts.existingCoords) && opts.existingCoords.length === 2 && !isDummyDefaultCoordinate(opts.existingCoords)) {
        const eLat = Number(opts.existingCoords[0]);
        const eLng = Number(opts.existingCoords[1]);
        if (!isNaN(eLat) && !isNaN(eLng) && !isCoarseLandmarkCoordinate(opts.existingCoords)) {
            if (Math.abs(eLat - coarseFallback[0]) < 0.015 && Math.abs(eLng - coarseFallback[1]) < 0.018) {
                return null;
            }
        }
    }

    return coarseFallback;
}
window.geocodeKoreanAddressToCoords = geocodeKoreanAddressToCoords;

function isDummyDefaultCoordinate(coords) {
    if (!Array.isArray(coords) || coords.length !== 2) return true;
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (isNaN(lat) || isNaN(lng)) return true;
    return Math.abs(lat - 35.8581) < 0.00015 && Math.abs(lng - 128.6205) < 0.00015;
}
window.isDummyDefaultCoordinate = isDummyDefaultCoordinate;

async function resolveBriefingItemsMissingCoords(briefingObj) {
    if (!briefingObj || !Array.isArray(briefingObj.items)) return false;
    let changed = false;
    for (const item of briefingObj.items) {
        if (!item) continue;
        const hint = `${item.title || ''} ${briefingObj.title || ''}`;
        const exactBuilding = findExactDaeguBuildingCoords(item.address, hint);
        if (exactBuilding) {
            const curLat = Array.isArray(item.coordinates) ? Number(item.coordinates[0]) : NaN;
            const curLng = Array.isArray(item.coordinates) ? Number(item.coordinates[1]) : NaN;
            if (isNaN(curLat) || isNaN(curLng) || Math.abs(curLat - exactBuilding[0]) > 0.00005 || Math.abs(curLng - exactBuilding[1]) > 0.00005) {
                item.coordinates = exactBuilding;
                item._lastGeocodedAddr = item.address;
                changed = true;
            }
            continue;
        }
        const isStealth = String(item.itemId || '').startsWith('stealth_') || !item.postId;
        const isDummy = isDummyDefaultCoordinate(item.coordinates);
        const needsGeocode = isDummy || (isStealth && item._lastGeocodedAddr && item._lastGeocodedAddr !== item.address);
        if (needsGeocode && (item.address || item.title)) {
            const resolved = await geocodeKoreanAddressToCoords(item.address, hint, {
                existingCoords: isDummy ? null : item.coordinates
            });
            if (resolved) {
                item.coordinates = resolved;
                item._lastGeocodedAddr = item.address;
                changed = true;
            }
        }
    }
    return changed;
}
window.resolveBriefingItemsMissingCoords = resolveBriefingItemsMissingCoords;

// =========================================================================
// 🏆 네이버 블로그 상위노출 V10 (C-Rank · D.I.A.+ · 스마트블록 · AI브리핑 1등 풀-엔진)
//    - 대구·경산 70+ 동네 5축 심층 상권분석 리포트 DB (임대/매매 전용 시세 분석 분리)
//    - 매매 5대 유형(수익형·사옥/명도·신축부지·구분상가·상가주택) 정밀 투자/세무 엔진
//    - 전체 생성기 대형 고가독성 UI + 실시간 글자 크기 3단계 조절 (16px / 18px / 20px)
// =========================================================================

let _currentNaverBlogPost = null;
let _currentNaverBlogSafetyMode = 'dual_guide'; // 'dual_guide' | 'ready_paste' | 'skeleton'
let _currentNaverBlogRichness = 'rich'; // 'rich' (🔥 V10 1등 초풍부형 ~2,900자) | 'standard' (⚡ 표준형 ~1,900자)
let _currentNaverBlogLinkMode = 'text'; // 'text' | 'single' | 'none'
let _currentNaverBlogTone = 'field'; // 'field' (친근한 현장 답사형) | 'expert' (전문가 브리핑형)
let _currentNaverBlogTradeOverride = 'auto'; // 'auto' | 'rent' | 'sale_yield' | 'sale_hq' | 'sale_land' | 'sale_unit'
let _currentNaverBlogFontScale = (() => {
    try { return localStorage.getItem('choi_nb_font_scale_v10') || 'lg'; } catch (e) { return 'lg'; }
})(); // 'md' (16px) | 'lg' (18px 기본) | 'xl' (20px 아주 크게)
let _currentNaverBlogVariationSeed = 0;
let _currentNaverBlogSelectedTitleIdx = 0;
let _currentNaverBlogCustomKeyword = '';
let _currentNaverBlogFieldNote = '';
let _currentNaverBlogDisabledTags = new Set();
let _currentNaverBlogCustomTags = [];
let _lastGeneratedBlogData = null;

// 100% 실측 검증 대구도시철도 1·2·3호선(하양연장 포함) · KTX/대경선 93개 전 역사 좌표
const DAEGU_METRO_STATIONS_EXACT = [
    // 1호선 (설화명곡 ~ 하양)
    { shortName: '설화명곡역', line: '1호선', lat: 35.798748, lng: 128.489341, exitRadius: 55 },
    { shortName: '화원역', line: '1호선', lat: 35.804286, lng: 128.500386, exitRadius: 55 },
    { shortName: '대곡역', line: '1호선', lat: 35.809497, lng: 128.512584, exitRadius: 55 },
    { shortName: '진천역', line: '1호선', lat: 35.813889, lng: 128.5225, exitRadius: 55 },
    { shortName: '월배역', line: '1호선', lat: 35.8164, lng: 128.531, exitRadius: 55 },
    { shortName: '상인역', line: '1호선', lat: 35.819, lng: 128.537694, exitRadius: 55 },
    { shortName: '월촌역', line: '1호선', lat: 35.8236, lng: 128.545, exitRadius: 55 },
    { shortName: '송현역', line: '1호선', lat: 35.831111, lng: 128.551667, exitRadius: 55 },
    { shortName: '서부정류장역', line: '1호선', lat: 35.836936, lng: 128.558263, exitRadius: 55 },
    { shortName: '대명역', line: '1호선', lat: 35.839167, lng: 128.565556, exitRadius: 55 },
    { shortName: '안지랑역', line: '1호선', lat: 35.839167, lng: 128.573889, exitRadius: 55 },
    { shortName: '현충로역', line: '1호선', lat: 35.840833, lng: 128.581389, exitRadius: 55 },
    { shortName: '영대병원역', line: '1호선', lat: 35.8442, lng: 128.588, exitRadius: 55 },
    { shortName: '교대역', line: '1호선', lat: 35.851111, lng: 128.590556, exitRadius: 55 },
    { shortName: '명덕역', line: '1·3호선', lat: 35.857778, lng: 128.591111, exitRadius: 55 },
    { shortName: '반월당역', line: '1·2호선', lat: 35.864722, lng: 128.593333, exitRadius: 55 },
    { shortName: '중앙로역', line: '1호선', lat: 35.870988, lng: 128.594024, exitRadius: 55 },
    { shortName: '대구역', line: '1호선·대경선', lat: 35.875931, lng: 128.596053, exitRadius: 55 },
    { shortName: '칠성시장역', line: '1호선', lat: 35.876111, lng: 128.605, exitRadius: 55 },
    { shortName: '신천역', line: '1호선', lat: 35.874722, lng: 128.617778, exitRadius: 55 },
    { shortName: '동대구역', line: '1호선·KTX·대경선', lat: 35.8789, lng: 128.6285, exitRadius: 55 },
    { shortName: '동구청역', line: '1호선', lat: 35.884444, lng: 128.632222, exitRadius: 55 },
    { shortName: '아양교역', line: '1호선', lat: 35.887222, lng: 128.639722, exitRadius: 55 },
    { shortName: '동촌역', line: '1호선', lat: 35.886111, lng: 128.650278, exitRadius: 55 },
    { shortName: '해안역', line: '1호선', lat: 35.883611, lng: 128.659444, exitRadius: 55 },
    { shortName: '방촌역', line: '1호선', lat: 35.879722, lng: 128.67, exitRadius: 55 },
    { shortName: '용계역', line: '1호선', lat: 35.8763, lng: 128.681, exitRadius: 55 },
    { shortName: '율하역', line: '1호선', lat: 35.8697, lng: 128.693, exitRadius: 55 },
    { shortName: '신기역', line: '1호선', lat: 35.866667, lng: 128.7025, exitRadius: 55 },
    { shortName: '반야월역', line: '1호선', lat: 35.866111, lng: 128.713611, exitRadius: 55 },
    { shortName: '각산역', line: '1호선', lat: 35.867778, lng: 128.723889, exitRadius: 55 },
    { shortName: '안심역', line: '1호선', lat: 35.871111, lng: 128.733611, exitRadius: 55 },
    { shortName: '대구한의대병원역', line: '1호선', lat: 35.871608, lng: 128.751024, exitRadius: 55 },
    { shortName: '부호역', line: '1호선', lat: 35.900227, lng: 128.803254, exitRadius: 55 },
    { shortName: '하양역', line: '1호선', lat: 35.90961, lng: 128.818442, exitRadius: 55 },
    // 2호선 (문양 ~ 영남대)
    { shortName: '문양역', line: '2호선', lat: 35.864167, lng: 128.436944, exitRadius: 55 },
    { shortName: '다사역', line: '2호선', lat: 35.865278, lng: 128.457778, exitRadius: 55 },
    { shortName: '대실역', line: '2호선', lat: 35.857222, lng: 128.465556, exitRadius: 55 },
    { shortName: '강창역', line: '2호선', lat: 35.853056, lng: 128.479167, exitRadius: 55 },
    { shortName: '계명대역', line: '2호선', lat: 35.851389, lng: 128.491667, exitRadius: 55 },
    { shortName: '성서산업단지역', line: '2호선', lat: 35.851667, lng: 128.507222, exitRadius: 55 },
    { shortName: '이곡역', line: '2호선', lat: 35.850556, lng: 128.515833, exitRadius: 55 },
    { shortName: '용산역', line: '2호선', lat: 35.8491, lng: 128.529, exitRadius: 55 },
    { shortName: '죽전역', line: '2호선', lat: 35.850833, lng: 128.538611, exitRadius: 55 },
    { shortName: '감삼역', line: '2호선', lat: 35.854444, lng: 128.548056, exitRadius: 55 },
    { shortName: '두류역', line: '2호선', lat: 35.857222, lng: 128.555278, exitRadius: 55 },
    { shortName: '내당역', line: '2호선', lat: 35.860278, lng: 128.564722, exitRadius: 55 },
    { shortName: '반고개역', line: '2호선', lat: 35.8625, lng: 128.573611, exitRadius: 55 },
    { shortName: '청라언덕역', line: '2·3호선', lat: 35.865, lng: 128.583056, exitRadius: 55 },
    { shortName: '경대병원역', line: '2호선', lat: 35.863056, lng: 128.603333, exitRadius: 55 },
    { shortName: '대구은행역', line: '2호선', lat: 35.859722, lng: 128.613889, exitRadius: 55 },
    { shortName: '범어역', line: '2호선', lat: 35.859167, lng: 128.626111, exitRadius: 55 },
    { shortName: '수성구청역', line: '2호선', lat: 35.858889, lng: 128.635556, exitRadius: 55 },
    { shortName: '만촌역', line: '2호선', lat: 35.858889, lng: 128.644722, exitRadius: 55 },
    { shortName: '담티역', line: '2호선', lat: 35.854722, lng: 128.653889, exitRadius: 55 },
    { shortName: '연호역', line: '2호선', lat: 35.846667, lng: 128.671389, exitRadius: 55 },
    { shortName: '수성알파시티역', line: '2호선', lat: 35.8425, lng: 128.680278, exitRadius: 55 },
    { shortName: '고산역', line: '2호선', lat: 35.842667, lng: 128.693193, exitRadius: 55 },
    { shortName: '신매역', line: '2호선', lat: 35.840833, lng: 128.705, exitRadius: 55 },
    { shortName: '사월역', line: '2호선', lat: 35.836944, lng: 128.716389, exitRadius: 55 },
    { shortName: '정평역', line: '2호선', lat: 35.835078, lng: 128.723833, exitRadius: 55 },
    { shortName: '임당역', line: '2호선', lat: 35.833889, lng: 128.736389, exitRadius: 55 },
    { shortName: '영남대역', line: '2호선', lat: 35.835833, lng: 128.753611, exitRadius: 55 },
    // 3호선 (칠곡경대병원 ~ 용지)
    { shortName: '칠곡경대병원역', line: '3호선', lat: 35.9589, lng: 128.56, exitRadius: 30 },
    { shortName: '학정역', line: '3호선', lat: 35.9515, lng: 128.559, exitRadius: 30 },
    { shortName: '팔거역', line: '3호선', lat: 35.944, lng: 128.558, exitRadius: 30 },
    { shortName: '동천역', line: '3호선', lat: 35.9377, lng: 128.557, exitRadius: 30 },
    { shortName: '칠곡운암역', line: '3호선', lat: 35.9314, lng: 128.555, exitRadius: 30 },
    { shortName: '구암역', line: '3호선', lat: 35.9258, lng: 128.55, exitRadius: 30 },
    { shortName: '태전역', line: '3호선', lat: 35.9197, lng: 128.547, exitRadius: 30 },
    { shortName: '매천역', line: '3호선', lat: 35.9127, lng: 128.544, exitRadius: 30 },
    { shortName: '매천시장역', line: '3호선', lat: 35.9044, lng: 128.546, exitRadius: 30 },
    { shortName: '팔달역', line: '3호선', lat: 35.89787, lng: 128.5467, exitRadius: 30 },
    { shortName: '공단역', line: '3호선', lat: 35.8925, lng: 128.553, exitRadius: 30 },
    { shortName: '만평역', line: '3호선', lat: 35.8898, lng: 128.561, exitRadius: 30 },
    { shortName: '팔달시장역', line: '3호선', lat: 35.8888, lng: 128.568, exitRadius: 30 },
    { shortName: '원대역', line: '3호선', lat: 35.8878, lng: 128.574, exitRadius: 30 },
    { shortName: '북구청역', line: '3호선', lat: 35.8838, lng: 128.581, exitRadius: 30 },
    { shortName: '달성공원역', line: '3호선', lat: 35.8757, lng: 128.582, exitRadius: 30 },
    { shortName: '서문시장역', line: '3호선', lat: 35.8697, lng: 128.582, exitRadius: 30 },
    { shortName: '남산역', line: '3호선', lat: 35.8567, lng: 128.583, exitRadius: 30 },
    { shortName: '건들바위역', line: '3호선', lat: 35.8554, lng: 128.6, exitRadius: 30 },
    { shortName: '대봉교역', line: '3호선', lat: 35.8545, lng: 128.606, exitRadius: 30 },
    { shortName: '수성시장역', line: '3호선', lat: 35.8543, lng: 128.616, exitRadius: 30 },
    { shortName: '수성구민운동장역', line: '3호선', lat: 35.8524, lng: 128.625, exitRadius: 30 },
    { shortName: '어린이세상역', line: '3호선', lat: 35.8451, lng: 128.624, exitRadius: 30 },
    { shortName: '황금역', line: '3호선', lat: 35.839, lng: 128.624, exitRadius: 30 },
    { shortName: '수성못역', line: '3호선', lat: 35.8313, lng: 128.623, exitRadius: 30 },
    { shortName: '지산역', line: '3호선', lat: 35.826, lng: 128.629, exitRadius: 30 },
    { shortName: '범물역', line: '3호선', lat: 35.8218, lng: 128.639, exitRadius: 30 },
    { shortName: '용지역', line: '3호선', lat: 35.8183, lng: 128.646, exitRadius: 30 },
    // KTX · 대경선 광역철도
    { shortName: '서대구역', line: 'KTX·대경선', lat: 35.8808, lng: 128.539, exitRadius: 65 },
    { shortName: '경산역', line: '대경선', lat: 35.819294, lng: 128.728056, exitRadius: 65 }
];

const DAEGU_HUB_LANDMARKS = [
    { name: '봉산육거리 인근 대로변', shortName: '봉산육거리', lat: 35.8624, lng: 128.5989 },
    { name: '계산오거리 인근 대로변', shortName: '계산오거리', lat: 35.8669, lng: 128.5902 },
    { name: '동인네거리 인근 대로변', shortName: '동인네거리', lat: 35.8698, lng: 128.6058 },
    { name: '북성로·대구역 남측 상권 인근', shortName: '북성로', lat: 35.8740, lng: 128.5920 },
    { name: '수성네거리 인근 달구벌대로변', shortName: '수성네거리', lat: 35.8594, lng: 128.6197 },
    { name: '동성학교네거리 인근 대로변', shortName: '동성학교네거리', lat: 35.8550, lng: 128.6138 },
    { name: '두산오거리 인근 동대구로변', shortName: '두산오거리', lat: 35.8336, lng: 128.6231 },
    { name: '수성못·들안길 인근', shortName: '수성못', lat: 35.8278, lng: 128.6180 },
    { name: '수성알파시티 업무지구 인근', shortName: '수성알파시티', lat: 35.8375, lng: 128.6820 },
    { name: '동촌유원지 인근', shortName: '동촌유원지', lat: 35.8845, lng: 128.6535 },
    { name: '이시아폴리스·봉무공원 인근', shortName: '이시아폴리스', lat: 35.9210, lng: 128.6380 },
    { name: '팔공산 동화지구 인근', shortName: '팔공산 동화지구', lat: 35.9830, lng: 128.6980 },
    { name: '세천지구 인근', shortName: '세천지구', lat: 35.8685, lng: 128.4580 },
    { name: '본리네거리 인근 대로변', shortName: '본리네거리', lat: 35.8388, lng: 128.5380 },
    { name: '봉덕네거리 인근 대로변', shortName: '봉덕네거리', lat: 35.8422, lng: 128.5985 },
    { name: '태평네거리 인근 태평로변', shortName: '태평네거리', lat: 35.8768, lng: 128.5872 },
    { name: '원대오거리 인근', shortName: '원대오거리', lat: 35.8810, lng: 128.5735 },
    { name: '침산네거리 인근 침산로변', shortName: '침산네거리', lat: 35.8895, lng: 128.5915 },
    { name: '복현오거리 인근 대로변', shortName: '복현오거리', lat: 35.8955, lng: 128.6205 },
    { name: '펜타힐즈·중산·옥산 상권 인근', shortName: '펜타힐즈', lat: 35.8260, lng: 128.7240 }
];

const DAEGU_GEO_LANDMARKS = [
    ...DAEGU_METRO_STATIONS_EXACT.map(st => ({
        name: `${st.line} ${st.shortName} 인근`,
        shortName: st.shortName,
        line: st.line,
        lat: st.lat,
        lng: st.lng,
        exitRadius: st.exitRadius,
        isStation: true
    })),
    ...DAEGU_HUB_LANDMARKS
];

function findNearestDaeguLandmarkByCoords(coords) {
    if (!Array.isArray(coords) || coords.length < 2) return null;
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (isNaN(lat) || isNaN(lng) || isDummyDefaultCoordinate(coords)) return null;

    let best = null;
    let minMeters = Infinity;
    const toRad = (deg) => (deg * Math.PI) / 180;

    for (const lm of DAEGU_GEO_LANDMARKS) {
        const dLat = toRad(lm.lat - lat);
        const dLng = toRad(lm.lng - lng);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(toRad(lat)) * Math.cos(toRad(lm.lat)) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const distM = 6371000 * c;
        if (distM < minMeters) {
            minMeters = distM;
            best = { ...lm, distanceMeters: Math.round(distM) };
        }
    }
    if (best && best.distanceMeters <= 1050) {
        return best;
    }
    return null;
}

// =========================================================================
// 🏘️ 대구·경산 70+ 동네 5축 심층 상권분석 DB (V10 D.I.A.+ · C-Rank 1등 핵심 자산)
//    각 동네마다 [상권위상 / 교통·유동 / 배후수요 / 임대시세흐름 / 매매투자흐름 / 추천업종·현장팁] 완비
// =========================================================================
const DAEGU_DEEP_DISTRICT_DB = {
    // ── 수성구 (세분화 완비) ──
    '범어동': {
        zone: '수성구 법조·금융·명문학군 대구 최상급 프리미엄 중심상권',
        traffic: '대구지하철 2호선 범어역·수성구청역과 대구 동서·남북 핵심 대동맥인 달구벌대로·동대구로가 교차하는 최상위 교통 허브입니다. KTX 동대구역까지 차량 7분 내외라 외부 법인·지방 고객 내방과 직원 출퇴근 만족도가 대구 1위로 손꼽힙니다.',
        demand: '대구지방법원·검찰청 법조타운과 대형 금융·보험 본부, 수성구 최상위 입시 학원가, 그리고 구매력이 최상급인 대단지 주상복합 주거 배후가 겹쳐 주중 업무·교육 수요와 저녁·주말 소비가 사계절 안정적으로 유지됩니다.',
        rentTrend: '임대료 시세는 대구 최고 구간이지만 브랜드 신뢰도와 집객력이 확실해 공실 방어력이 매우 강합니다. 특히 주차가 넉넉하고 권리금이 없는 대로변 오피스·메디컬 매물은 대기 수요가 두터워 계약 회전이 빠릅니다.',
        saleTrend: '대구 상업용 부동산 중 환금성과 지가 방어력이 가장 탄탄한 핵심지입니다. 우량 병의원·금융사 임차인이 들어선 수익형 구분상가·꼬마빌딩과 노후 건물 리모델링 사옥 매입 모두 장기 자산가치 상승 기대감이 높습니다.',
        bestFit: '병의원·치과·피부과·한의원, 대형 입시·어학원, 법무·세무·회계·금융 GA 법인 사옥에 0순위 추천이며, 이면도로라도 승강기·주차가 확보되면 대로변 대비 합리적 조건으로 높은 효율을 냅니다.'
    },
    '만촌동': {
        zone: '달구벌대로 2호선 역세권 · 수성구 핵심 학군·메디컬 안정 상권',
        traffic: '2호선 만촌역·담티역을 품은 달구벌대로 메인 라인과 청호로·화랑로가 만나는 수성구 동서 관문입니다. 수성IC·동대구IC 진입도 편리해 수성구 전역은 물론 동구·경산권 고객까지 폭넓게 유입됩니다.',
        demand: '만촌역 태왕디아너스 등 신축 브랜드 주상복합과 대단지 아파트, 오성·경신·혜화 등 수성구 최선호 학군 배후가 밀집해 학원·병의원·법인 사무실 고정 수요가 연중 탄탄하게 받쳐줍니다.',
        rentTrend: '범어네거리 대비 임대료 부담은 한 단계 낮추면서도 수성구 메인 대로변 브랜드 효과를 그대로 누릴 수 있어 가성비 만족도가 매우 높습니다. 최근 신축 메디컬·오피스 빌딩 공급으로 쾌적한 무권리 중대형 공실 선택지가 넓어졌습니다.',
        saleTrend: '만촌네거리 지하철 출구 확장과 신축 주상복합 입주로 상권 체급이 꾸준히 커지고 있는 구역입니다. 대로변 메디컬·학원 빌딩과 구분상가는 임차 수요가 두터워 안정적인 현금흐름과 향후 시세 차익을 함께 노리기 좋습니다.',
        bestFit: '중대형 병의원·치과·재활의학과, 수학·영어 전문 학원, 법인 지사·보험사 사옥, 대로변 1층 프랜차이즈 매장에 강력 추천합니다.'
    },
    '수성동1가': {
        zone: '신천동로·대구은행역 관문 · 수성구 신축 주거·오피스 밀집 상권',
        traffic: '2호선 대구은행역과 3호선 수성시장역 도보 생활권에 더해 신천대로·신천동로·달구벌대로 진입이 1~2분 내외로 대구 전 구역 차량 이동이 가장 빠른 수성구 서측 관문입니다.',
        demand: '수성롯데캐슬·수성하이츠 등 대규모 아파트 단지와 금융기관·관공서 인접 오피스 수요가 고르게 섞여 평일 직장인 유동과 퇴근 후 생활권 고정 소비가 균형을 이룹니다.',
        rentTrend: '범어동 핵심 대비 합리적인 임대료와 넉넉한 주차·접근성을 동시에 챙길 수 있어 실속파 법인 사무실과 생활밀착 상가의 재계약률이 매우 높은 알짜 구역입니다.',
        saleTrend: '도심(중구)과 수성구 핵심을 잇는 교두보 입지라 대로변·코너 통건물 및 근린상가 매물의 희소성이 큽니다. 직접 사옥 운영과 안정적 임대수익 전환 모두 유리한 입지입니다.',
        bestFit: '외근이 잦은 법인 사무실·세무/설계 오피스, 학원·피부관리·필라테스, 단골 중심 식당·카페 및 사옥용 꼬마빌딩에 잘 맞습니다.'
    },
    '수성동2가': {
        zone: '동성학교네거리·수성시장역 대로변 · 메디컬·신축개발 핵심 축',
        traffic: '3호선 수성시장역과 동성학교네거리·들안로·명덕로 대로변이 만나는 교통 요충지로, 중구 반월당·범어네거리·황금동으로 직결되는 버스·차량 통행량이 매우 풍부합니다.',
        demand: '수성동 대단지 아파트 배후와 동성초·수성중 등 탄탄한 학군, 인근 병원·금융기관 종사자 유동이 겹쳐 평일·주말 구분 없이 꾸준한 생활 상권을 형성합니다.',
        rentTrend: '대로변 가시성이 우수한 메디컬·학원 빌딩이 밀집해 있어 우량 임차인 비중이 높고, 무권리 중대형 호실은 인테리어·주차 조건만 맞으면 빠르게 소진됩니다.',
        saleTrend: '대로변 노후 건물·다필지 신축부지부터 대형병원·학원이 장기 입점한 고수익 구분상가까지 투자 스펙트럼이 넓습니다. 수성구 중심대로변 토지 희소성 덕분에 신축·리모델링 가치 상승폭이 뚜렷합니다.',
        bestFit: '병의원·학원 장기임차 수익형 상가, 대로변 신축 메디컬/사옥 부지, 가시성 좋은 1층 브랜드 매장·오피스에 매우 유리합니다.'
    },
    '수성동3가': {
        zone: '수성네거리·달구벌대로 메인 비즈니스 · 대형 오피스·금융 벨트',
        traffic: '2호선 대구은행역·범어역 사이 달구벌대로 정중앙과 3호선 수성시장역·수성구민운동장역이 인접한 트리플 생활권으로, 대구 동서·남북을 가르는 최상급 간선 교통망을 갖췄습니다.',
        demand: '수성롯데캐슬더퍼스트 등 대단지 고급 주거와 달구벌대로변 금융·보험·대기업 지사 오피스 밀집 수요가 결합해 중대형 업무공간과 프리미엄 근린상가 수요가 매우 탄탄합니다.',
        rentTrend: '수협G타워 등 랜드마크급 대로변 빌딩들은 채광·전망·주차 인프라가 우수해 보험사·법인 본부·대형 학원 입주 문의가 사계절 끊이지 않습니다.',
        saleTrend: '달구벌대로변 핵심 오피스·구분상가 및 역세권 수익형 매물은 임차 수요가 검증되어 공실 리스크가 낮고, 자가 사옥 매입 시 대외 기업 신뢰도 상승 효과가 탁월합니다.',
        bestFit: '50~200평대 법인 사옥·보험 GA 지사·대형 학원·병의원, 그리고 안정적 월세 수익을 노리는 역세권 구분상가 투자에 0순위 추천입니다.'
    },
    '수성동4가': {
        zone: '범어천로·신천역·수성네거리 배후 · 신축 주상복합 성장 상권',
        traffic: '2호선 대구은행역·범어역과 1호선 신천역, 달구벌대로·신천대로 사이에 위치해 동대구역과 수성구 중심부를 5분대로 연결하는 편리한 동선을 갖췄습니다.',
        demand: '수성쌍용예가·수성보성타운 등 대규모 주거 단지와 범어천 산책로 유동, 인근 오피스 종사자 수요가 탄탄하게 어우러진 생활·업무 복합권입니다.',
        rentTrend: '달구벌대로 메인 대비 임대료 가성비가 뛰어나면서도 수성구 주소지와 쾌적한 환경을 확보할 수 있어 실속형 사무실·학원·근린상가 선호도가 높습니다.',
        saleTrend: '주거 정비와 범어·신천 상권 확장 수혜를 동시에 받는 지역이라 중저가 꼬마빌딩·상가주택 리모델링 및 구분상가 보유 가치가 꾸준히 상승하고 있습니다.',
        bestFit: '중소 법인 사무실, 전문 교습소·스터디카페, 뷰티·필라테스·동네 밀착형 카페·외식 업종에 잘 맞습니다.'
    },
    '수성동': {
        zone: '수성구 서측 관문 · 2·3호선 역세권 주거·비즈니스 핵심 상권',
        traffic: '2호선 대구은행역·3호선 수성시장역과 달구벌대로·신천대로·들안로가 교차해 대구 전역 어디든 빠르게 연결되는 최상급 도심 인접 교통망을 보유합니다.',
        demand: '대규모 아파트 단지와 학교·금융기관·병의원이 고루 분포해 주중 업무·교육 수요와 저녁·주말 생활 소비가 안정적으로 이어집니다.',
        rentTrend: '범어동 대비 합리적인 임대 조건으로 수성구 핵심 입지와 주차 편의를 확보할 수 있어 장기 임차 비율이 높은 실속 상권입니다.',
        saleTrend: '대로변 신축부지·사옥용 통건물부터 역세권 수익형 구분상가까지 환금성과 시세 방어력이 검증된 안정 투자처입니다.',
        bestFit: '법인 사무실·병의원·학원·프랜차이즈 상가 및 자가 사옥·수익형 건물 투자 전반에 고르게 적합합니다.'
    },
    '황금동': {
        zone: '동대구로·황금네거리 · 수성구 고급 주거·메디컬·비즈니스 축',
        traffic: '3호선 황금역·어린이세상역과 동대구로·청수로·희망로가 교차해 범어네거리~수성못~앞산순환도로로 뻗어나가는 차량 동선이 대구 최고 수준으로 매끄럽습니다.',
        demand: '캐슬골드파크 등 대규모 고급 아파트 단지와 수성구 학군, 인근 메디컬·자동차 전시장·고급 외식 상권이 결합해 소비 여력이 매우 높은 배후 수요를 자랑합니다.',
        rentTrend: '동대구로변 대형 빌딩과 깔끔한 주차 여건을 갖춘 상가는 병원·대형 학원·프리미엄 쇼룸 수요가 꾸준하며, 이면도로는 가성비 좋은 오피스 수요가 두텁습니다.',
        saleTrend: '수성구 남북 핵심 대로변 토지 희소성이 극도로 높아 신축부지·대형 사옥 매물의 자산가치가 탄탄하며, 리모델링·신축 개발 시 임대료 상승 여력이 큽니다.',
        bestFit: '병의원·프리미엄 학원·브랜드 쇼룸·법인 사옥, 그리고 중대형 신축부지·통건물 투자에 강력 추천합니다.'
    },
    '두산동': {
        zone: '수성못·들안길·동대구로 · 대구 대표 외식·레저·메디컬 복합상권',
        traffic: '3호선 수성못역·황금역과 동대구로·수성못길·신천동로가 인접해 평일 비즈니스 이동은 물론 주말 대구 전역 나들이 차량 유입이 폭발적인 곳입니다.',
        demand: '수성못 연간 수백만 방문객과 들안길 외식 타운, 대단지 고급 주상복합(수성SK리더스뷰 등) 거주 수요가 맞물려 주 7일 내내 상권 활력이 꺼지지 않습니다.',
        rentTrend: '가시성과 주차 편의를 갖춘 1층 외식·카페 매장은 권리금 형성이 활발할 만큼 선호도가 높으며, 상층부 무권리 오피스·메디컬 호실은 전망과 쾌적함 덕분에 문의가 꾸준합니다.',
        saleTrend: '수성못 조망·들안길 먹거리 타운·동대구로변이라는 대체 불가 입지 프리미엄 덕분에 상가건물·꼬마빌딩 매매 시 장기 시세 방어력과 환금성이 최상급입니다.',
        bestFit: '브런치 카페·고급 식당·프랜차이즈 외식, 병의원·뷰티·필라테스, 전망 좋은 법인 사무실 및 수익형 꼬마빌딩에 최적입니다.'
    },
    '중동': {
        zone: '신천동로·희망로·효성병원 · 수성구 생활밀착 실속 알짜 상권',
        traffic: '신천동로·희망로·청수로가 만나는 사통팔달 차량 요충지로, 남구·중구·범어·두산동 어디든 5~10분 이내 이동이 가능해 외근·배달·물류 동선이 매우 유리합니다.',
        demand: '효성병원·수성보건소 의료·행정 배후와 신규 재건축 대단지 아파트 입주가 이어지며 생활밀착 소비와 병의원·사무실 수요가 꾸준히 확장되고 있습니다.',
        rentTrend: '수성구 핵심지 대비 임대료 부담이 합리적이고 주차 여건이 좋은 매물이 많아 초기 창업자·실속 법인 사무실의 만족도가 높습니다.',
        saleTrend: '중동 일대 대규모 주거 정비와 신천 수변 개발 호재가 맞물리며 노후 상가주택·꼬마빌딩의 중장기 지가 상승 잠재력이 주목받는 구역입니다.',
        bestFit: '병의원·약국·재활센터, 외근 많은 일반 사무실, 동네 단골 식당·카페·생활 서비스 업종 및 실속형 통건물 투자에 적합합니다.'
    },
    '상동': {
        zone: '들안길·신천변·수성못 인접 · 목적형 외식·근린 실속 상권',
        traffic: '신천동로·앞산순환도로·들안로가 바로 연결되어 수성구·남구·달서구 방면 자차 접근이 매우 수월하며, 대로변 주차 공간 확보가 비교적 유리합니다.',
        demand: '들안길 외식 거리 목적형 방문객과 수성동일하이빌 등 인근 대단지 주거 배후가 어우러져 단골 위주의 안정적인 영업 기반을 갖추고 있습니다.',
        rentTrend: '넓은 면적 대비 임대료 효율이 뛰어나 대형 식당·사무실·창고 겸용 오피스나 스튜디오로 활용하려는 수요자들의 가성비 만족도가 높습니다.',
        saleTrend: '수성구 내 상대적으로 접근 가능한 금액대의 단독 상가건물·상가주택 매물이 분포해 자가 영업 겸용 매입이나 리모델링 투자처로 매력적입니다.',
        bestFit: '주차 편한 대형 음식점·카페, 스튜디오·공방·실속 오피스, 직접 운영 겸용 단독 상가건물 매매에 추천합니다.'
    },
    '지산동': {
        zone: '3호선 지산역·목련시장 · 수성구 남부 대표 항아리 주거 상권',
        traffic: '3호선 지산역·수성못역과 지범로·범안로(대구부산고속도로·수성IC 연계)가 지나 대구 남부·경산·청도 방면 광역 이동과 생활권 대중교통이 모두 편리합니다.',
        demand: '대규모 아파트 단지와 초·중·고 학군, 목련시장 전통 상권이 밀집한 전형적인 항아리 배후 상권으로, 경기 변동에도 흔들림 없는 생활밀착 고정 소비가 강점입니다.',
        rentTrend: '고정 단골층이 두터워 학원·병의원·음식점·생활 근린 업종의 장기 운영 비율이 높으며, 무권리·시설완비 매물은 초기 투자 회수가 빠릅니다.',
        saleTrend: '명도 가능한 상가주택·근린 통건물의 경우 직접 사업장 운영이나 리모델링 후 안정적 월세 수익 창출에 적합하며 매입 가격 진입 장벽이 합리적입니다.',
        bestFit: '입시·예체능 학원, 병의원·한의원, 생활 외식·배달 매장, 실속형 상가주택·근린건물 매매에 잘 맞습니다.'
    },
    '범물동': {
        zone: '3호선 범물역·용지역 · 대단지 주거 밀집 안정형 생활 상권',
        traffic: '3호선 범물역·용지역 역세권과 범안로·지범로를 통해 수성IC 및 대구 외곽순환도로 진입이 수월하며, 단지 내 도보 동선이 잘 정비되어 있습니다.',
        demand: '수만 세대 규모의 대규모 아파트 단지와 동아백화점 수성점·학군 배후를 품어 가족 단위 생활 소비와 교육·의료·운동시설 수요가 사계절 안정적입니다.',
        rentTrend: '외부 유동보다 지역 고정 단골 비중이 높아 한 번 자리 잡으면 매출 기복이 적고, 합리적 임대료로 넓은 평수를 확보하기 좋습니다.',
        saleTrend: '대단지 배후의 1층 단지내 상가·근린건물은 공실 위험이 낮아 안정적인 월세 수익형 자산으로 꾸준히 선호됩니다.',
        bestFit: '병의원·약국, 학원·태권도·필라테스, 생활 외식·마트·서비스 업종에 매우 안정적입니다.'
    },
    '대흥동': {
        zone: '수성알파시티 · 대구 최대 ICT·지식산업 신축 스마트시티 상권',
        traffic: '2호선 대공원역·고산역과 달구벌대로·수성IC·범안로가 가까워 대구 도심은 물론 경산·청도·경부고속도로 광역 이동이 수월합니다.',
        demand: '대구 디지털혁신거점(수성알파시티) 내 수백 개 IT·SW·콘텐츠 기업과 대구스타디움·대구미술관·대형 쇼핑몰(타임빌라스 수성 예정) 개발 호재가 집결한 대구 최고 성장 거점입니다.',
        rentTrend: '신축급 쾌적한 빌딩 컨디션, 넓은 도로와 넉넉한 주차 인프라 덕분에 IT·법인 지사·연구개발 오피스 및 1층 카페·식당 수요가 가파르게 증가 중입니다.',
        saleTrend: '제2수성알파시티 확장과 대형 복합쇼핑몰 개발이라는 확실한 미래 호재를 품고 있어 지식산업센터·상가·통건물 모두 중장기 자산가치 상승 기대감이 대구 최상위권입니다.',
        bestFit: 'IT·SW·연구개발 법인 사옥, 디자인·컨설팅 오피스, 직장인 타깃 카페·브런치·식당, 미래가치 투자형 상가·통건물에 강력 추천합니다.'
    },
    '시지동': {
        zone: '고산역·신매역 달구벌대로 · 수성구 동부·경산 연계 핵심 상권',
        traffic: '2호선 고산역·신매역과 왕복 10차선 달구벌대로, 수성IC가 가까워 수성구 동부와 경산시를 잇는 최강의 동부 간선 교통축을 형성합니다.',
        demand: '시지 대규모 아파트 단지와 탄탄한 초·중·고 학군, 경산 생활권 유입 고객이 겹쳐 병원·학원·프랜차이즈·사옥 수요가 연중 활발합니다.',
        rentTrend: '대로변 가시성이 뛰어난 통건물·사옥과 단지내 상가 모두 실수요가 두텁고, 주차 여건이 좋은 매물은 브랜드 매장·학원 입점이 매우 빠릅니다.',
        saleTrend: '달구벌대로 초역세권 사옥용 명도 가능 건물부터 단지내 알짜 구분상가까지 수성구 학군·배후 프리미엄 덕분에 장기 시세 지지력이 강합니다.',
        bestFit: '대로변 브랜드 매장·법인 사옥, 입시·예체능 학원, 병의원, 단지내 교습소·사무실 및 명도가능 상가건물 매매에 최적입니다.'
    },
    '신매동': {
        zone: '2호선 신매역·신매광장 · 시지권 최대 도보 유동 중심 상권',
        traffic: '2호선 신매역 초역세권과 달구벌대로 버스 환승 거점으로, 시지·고산·경산 방면 도보 유동인구와 학생·직장인 통행량이 수성구 동부 최대 규모입니다.',
        demand: '신매광장을 중심으로 대형 학원가, 병의원, 외식·유흥·프랜차이즈와 대단지 아파트 배후가 밀집해 낮과 밤 모두 상권 회전율이 매우 빠릅니다.',
        rentTrend: '신매광장 메인 라인은 집객력이 확실해 프랜차이즈·학원·병원 대기 수요가 꾸준하며, 무권리 상층부 오피스·학원은 가성비 있게 진입하기 좋습니다.',
        saleTrend: '시지권 핵심 역세권 상가·빌딩은 임차 수요가 탄탄해 공실 방어력과 월세 수익 안정성이 높습니다.',
        bestFit: '프랜차이즈 음식점·카페, 중대형 학원·스터디카페, 병의원·뷰티샵, 역세권 오피스에 추천합니다.'
    },
    '매호동': {
        zone: '신매역·고산역 사이 달구벌대로 · 수성·경산 광역 사옥·근린 상권',
        traffic: '2호선 신매역·고산역과 달구벌대로·유니버시아드로가 인접해 대구 도심·수성알파시티·경산시 어디로든 차량 진입이 쾌적합니다.',
        demand: '매호·시지 대규모 주거 단지와 학군 배후, 대구스타디움·알파시티 업무 수요가 이어져 생활 근린과 사옥 수요가 안정적입니다.',
        rentTrend: '대로변 가시성과 넉넉한 주차를 갖춘 매물이 많아 학원·병의원·사무실의 장기 입주 비율이 높습니다.',
        saleTrend: '달구벌대로 초역세권 소형 신축부지·사옥 매물의 희소성이 높아 직접 사옥 신축이나 리모델링 투자 수요가 꾸준히 유입됩니다.',
        bestFit: '법인 단독 사옥·신축부지, 병의원·학원, 대로변 전시·판매장 및 근린상가에 적합합니다.'
    },
    '노변동': {
        zone: '알파시티·대구스타디움 인접 · 달구벌대로변 주차·업무 특화 상권',
        traffic: '2호선 고산역·신매역 사이 달구벌대로와 수성IC·월드컵대로가 맞닿아 대형 차량 및 방문객 주차·진출입 동선이 수성구에서 손꼽히게 쾌적합니다.',
        demand: '노변 대단지 아파트와 수성알파시티·대구스타디움 생활권이 결합해 중대형 오피스·학원·외식 수요가 탄탄합니다.',
        rentTrend: '고정주차가 넉넉하게 제공되는 대로변 대형 오피스·학원 매물은 범어·만촌 대비 훨씬 합리적인 조건으로 쾌적한 업무 환경을 구축할 수 있습니다.',
        saleTrend: '수성알파시티 확장과 맞물려 대로변 상업시설의 중장기 임대 수요와 자산 가치가 동반 상승하는 추세입니다.',
        bestFit: '고정주차가 중요한 대형 사무실·법인 지사, 대형 학원·병원, 주차 편한 외식·프랜차이즈에 최적입니다.'
    },
    '사월동': {
        zone: '2호선 사월역·경산 경계 · 수성·경산 더블 생활권 광역 상권',
        traffic: '2호선 사월역 초역세권과 달구벌대로·경산 대학로가 직결되어 수성구와 경산시 양쪽 고객을 동시에 흡수하는 관문 입지입니다.',
        demand: '사월 보성타운·시지 주거지와 경산 펜타힐즈·정평동 대단지 배후가 맞물려 생활·외식·교육 수요가 풍부합니다.',
        rentTrend: '수성구 행정구역 프리미엄을 누리면서도 임대료 부담이 합리적이라 실속형 상가·사무실 창업에 유리합니다.',
        saleTrend: '달구벌대로변 역세권 근린건물·구분상가는 대구·경산 광역 배후 덕분에 꾸준한 임차 수요를 유지합니다.',
        bestFit: '생활 외식·카페, 학원·교습소, 경산·수성 광역 영업 사무실에 잘 맞습니다.'
    },
    '파동': {
        zone: '신천대로 남단·가창 관문 · 대규모 신축 주거 변모 상권',
        traffic: '신천대로·신천동로·앞산터널로 진입이 바로 연결되어 대구 도심과 달성군·수성못 방면 차량 이동이 매우 빠릅니다.',
        demand: '수성더팰리스푸르지오더샵 등 대규모 신축 브랜드 아파트 입주가 이어지며 기존 노후 주거지에서 젊은 가족 중심의 신규 상권으로 빠르게 탈바꿈하고 있습니다.',
        rentTrend: '신축 배후 세대 증가 대비 상업시설 공급이 적정해 생활밀착 업종과 가성비 넓은 사무실·창고형 매장의 경쟁력이 높습니다.',
        saleTrend: '대규모 재개발·신축 입주 완료 효과로 대로변 근린상가·토지 가치의 중장기 재평가가 기대되는 구역입니다.',
        bestFit: '생활밀착 마트·식당·카페, 학원·운동시설, 가성비 높은 단독 사옥·작업실에 추천합니다.'
    },

    // ── 중구 (세분화 완비) ──
    '남산동': {
        zone: '1·2·3호선 트리플 환승권 · 신축 대단지 입주 급성장 도심 상권',
        traffic: '반월당역(1·2호선)·명덕역(1·3호선)·청라언덕역(2·3호선)·남산역 등 환승역과 달구벌대로·명덕로가 가까워 대구 전역 출퇴근과 방문 접근성이 좋습니다.',
        demand: '남산자이하늘채·e편한세상남산·청라힐스자이 등 대규모 신축 브랜드 아파트 단지와 인쇄·자동차골목·도심 오피스 배후가 결합해 생활 소비와 업무 수요가 동시에 급증했습니다.',
        rentTrend: '반월당 메인 대비 합리적인 임대료로 멀티 역세권과 쾌적한 신축 배후를 확보할 수 있어 무권리 사무실·병의원·카페·생활 상가 문의가 꾸준히 많습니다.',
        saleTrend: '대규모 도심 주거 정비 완료로 유동인구와 상권 품격이 한 단계 올라섰으며, 역세권 꼬마빌딩·상가주택의 리모델링 및 수익형 가치가 탄탄합니다.',
        bestFit: '멀티 역세권 법인 사무실·디자인/IT 스튜디오, 병의원·필라테스·뷰티샵, 신축 배후 카페·음식점에 최적입니다.'
    },
    '봉산동': {
        zone: '반월당역·봉산육거리 · 달구벌대로 중심 오피스·문화·메디컬 상권',
        traffic: '1·2호선 환승 거점인 반월당역과 봉산육거리·달구벌대로가 맞닿아 대구 전 지역에서 직원과 고객이 환승 없이 모일 수 있는 최상급 교통 요충지입니다.',
        demand: '달구벌대로 대형 오피스 빌딩군(제일에스타워 등), 봉산문화거리, 인근 대형 백화점·병원·학원가 유동이 결합해 기업 인지도와 유동인구가 모두 최상급입니다.',
        rentTrend: '대형 빌딩 무권리 오피스·병의원 매물은 관리 상태와 엘리베이터·주차 인프라가 잘 갖춰져 있어 법인 지사·보험사·학원·클리닉 선호도가 매우 높습니다.',
        saleTrend: '대구 도심 핵심 대로변·문화거리 인근 상가건물은 대체 불가능한 입지 덕분에 장기 자산 보전력과 임대 안정성이 뛰어납니다.',
        bestFit: '병의원·한의원·클리닉, 법인 지사·웨딩/금융 사무실, 대형 학원, 문화거리 특화 카페·갤러리·외식에 강력 추천합니다.'
    },
    '대봉동': {
        zone: '경대병원역·건들바위역 · 김광석길·웨딩거리 트렌디 복합 상권',
        traffic: '2호선 경대병원역과 3호선 건들바위역·대봉교역, 달구벌대로·신천대로가 인접해 중구 도심과 수성구를 도보·차량 모두 3~5분대로 잇는 핵심 입지입니다.',
        demand: '김광석길·봉리단길·웨딩거리의 전국구 젊은 방문객과 센트로팰리스 등 고급 주상복합 주거 배후가 어우러져 감성 상권과 비즈니스 수요가 활발하게 공존합니다.',
        rentTrend: '통건물 사옥, 부설주차장이 확보된 중대형 오피스, 개성 있는 카페·스튜디오·뷰티·웨딩 매장의 인기가 사계절 이어집니다.',
        saleTrend: '감성 상권 프리미엄과 신천 수변 입지가 맞물려 2~4층 꼬마빌딩·통건물 리모델링 투자 및 사옥 매입 수요가 매우 두터운 핫플레이스입니다.',
        bestFit: '웨딩·뷰티·스튜디오·카페·감성 외식, 통건물 사옥·디자인 오피스, 리모델링용 꼬마빌딩 매매에 최적입니다.'
    },
    '동인동': {
        zone: '대구시청 동인청사·국채보상로 · 관공서·법인·메디컬 도심 오피스 핵심지',
        traffic: '국채보상로·신천대로·달구벌대로가 교차하고 1호선 중앙로역·칠성시장역·2호선 경대병원역 생활권에 걸쳐 있어 도심과 수성·동구·북구 이동이 모두 빠릅니다.',
        demand: '대구시청 동인청사·중구청·경북대학교병원과 인근 금융·세무·회계·언론·설계 법인이 밀집해 평일 비즈니스 유동과 점심·저녁 외식 수요가 탄탄합니다.',
        rentTrend: '도심 한복판이면서도 주차와 가성비를 챙긴 중대형 오피스·근린상가가 많아 전문직 사무실·법인 지사의 입주 만족도가 높습니다.',
        saleTrend: '경북대병원·시청 배후와 신천대로 인접 준신축 꼬마빌딩·신축부지는 임차 안정성과 개발 잠재력을 동시에 갖춰 자산가들의 문의가 꾸준합니다.',
        bestFit: '법인·세무·회계·설계·행정 사무실, 병의원 관련 업종, 직장인 외식 상가, 수익형 준신축 꼬마빌딩·신축부지 매매에 추천합니다.'
    },
    '삼덕동': {
        zone: '2호선 경대병원역·동성로·삼덕동 카페거리 · 대구 최고 트렌디 상권',
        traffic: '2호선 경대병원역 초역세권과 국채보상로·달구벌대로·동덕로가 교차해 도심 핵심과 수성구 접근이 모두 편리합니다.',
        demand: '경북대학교병원 메디컬 유동, 동성로 쇼핑객, 삼덕동 카페·맛집 거리를 찾는 2030 트렌디 소비층이 집중되어 SNS 바이럴과 집객 효과가 대구 최고 수준입니다.',
        rentTrend: '감각적인 외관·인테리어가 돋보이는 카페·음식점·쇼룸·뷰티샵 수요가 매우 활발하며, 대로변 빌딩 상층부는 노무·법무·디자인 오피스 선호도가 높습니다.',
        saleTrend: '트렌드 상권의 상징성과 경북대병원·동성로 고정 배후 덕분에 꼬마빌딩·구분상가 모두 장기 희소 가치가 매우 높습니다.',
        bestFit: '트렌디 카페·음식점·디저트·편집샵·뷰티/스튜디오, 노무·디자인·크리에이티브 오피스 및 메디컬 업종에 최적입니다.'
    },
    '덕산동': {
        zone: '반월당역 1·2호선 환승 정중앙 · 대구 최고 유동인구 메가 허브',
        traffic: '대구 유일의 1·2호선 환승역인 반월당역과 중앙대로·달구벌대로가 직교하는 대구 교통의 절대 중심지입니다. 시내버스 노선까지 최다 집결해 전 지역 접근성이 1위입니다.',
        demand: '더현대 대구·동아쇼핑·동성로·반월당 지하상가·대형 메디컬 빌딩군이 밀집해 하루 수십만 명의 쇼핑·직장·병의원 유동인구가 쏟아지는 초핵심 상권입니다.',
        rentTrend: '대구 최상위 집객력 덕분에 병의원·대형 학원·보험/금융 지사·브랜드 매장의 출점 1순위이며, 무권리·인테리어 완비 호실은 문의 경쟁이 치열합니다.',
        saleTrend: '대구 중심상업지역의 상징적 입지로, 구분상가·빌딩 매물은 희소성과 임차 안정성 면에서 최상급 프리미엄 자산으로 평가받습니다.',
        bestFit: '병의원·성형/피부/치과, 대형 어학·자격증 학원, 금융·보험 지사, 브랜드 플래그십 매장·사무실에 0순위 추천입니다.'
    },
    '공평동': {
        zone: '2.28기념중앙공원·동성로 핵심 · 집객력 최상급 도심 메인 상권',
        traffic: '1호선 중앙로역·2호선 경대병원역·반월당역을 모두 도보로 이용 가능한 동성로 정중앙에 위치해 대중교통 접근성이 최상입니다.',
        demand: '2.28공원·동성로 로데오거리·교동 상권을 찾는 젊은 소비층과 인근 오피스 직장인 유동이 낮부터 심야까지 이어집니다.',
        rentTrend: '간판 노출과 브랜드 홍보 효과가 극대화되는 위치로, 외식·뷰티·스튜디오·학원·오피스 모두 빠른 초기 인지도 확보가 가능합니다.',
        saleTrend: '도심 핵심 상업지 특성상 대지·건물 희소성이 높고, 리모델링 시 임대 수익 개선 폭이 큰 구역입니다.',
        bestFit: '뷰티·네일·헤어·스튜디오, 트렌디 외식·카페·주점, 젊은 직원 비중이 높은 마케팅·IT·학원 사무실에 유리합니다.'
    },
    '수동': {
        zone: '중앙로역·국채보상로·서성로 · 실속 도심 업무·상업 지구',
        traffic: '1호선 중앙로역과 국채보상로·서성로·경상감영길이 인접해 대구 도심 어디든 도보 이동이 수월하고 서구·북구 방면 접근도 편리합니다.',
        demand: '경상감영공원과 인근 금융·보험·언론·도소매 업무시설, 신축 오피스텔·주상복합 거주 수요가 안정적으로 뒷받침됩니다.',
        rentTrend: '동성로 메인 대비 임대료 부담이 현저히 낮아 가성비 높은 도심 사무실·작업실·소매점을 찾는 대표님들께 인기가 높습니다.',
        saleTrend: '도심 상업지역 내 비교적 부담 적은 금액대의 소형 건물·상가 매물이 있어 리모델링 사옥이나 수익형 투자 진입에 유리합니다.',
        bestFit: '실속형 법인·개인 사무실, 도소매·온라인 커머스·쇼룸, 가성비 도심 외식·카페에 추천합니다.'
    },
    '동산동': {
        zone: '청라언덕역·서문시장·동산병원 · 전통 유동 + 신축 주거 복합 상권',
        traffic: '2·3호선 환승역인 청라언덕역과 3호선 서문시장역, 달구벌대로·큰장로가 교차해 도심·서구·달서구 이동이 매우 편리합니다.',
        demand: '대구 최대 전통시장인 서문시장과 계명대 대구동산병원·청라언덕 관광지, 주변 대단지 신축 아파트 배후가 어우러져 낮 시간대 유동인구가 매우 풍부합니다.',
        rentTrend: '병원·시장·역세권 실수요가 꾸준해 병의원 관련 업종·판매점·사무실·근린상가의 회전이 안정적입니다.',
        saleTrend: '환승역세권 도심 입지 대비 가격 메리트가 있어 수익형 상가·꼬마빌딩 매입 수요가 꾸준합니다.',
        bestFit: '의료·건강 관련 업종, 도소매·쇼룸·물류 겸용 사무실, 생활 외식·카페에 적합합니다.'
    },
    '북성로': {
        zone: '대구역·태평로·북성로 · 도심 북측 신축 주상복합·감성 재생 상권',
        traffic: '1호선 대구역·중앙로역과 태평로·서성로가 맞닿아 있으며 대경선(대구권 광역철도) 대구역 정차로 구미·경산권 광역 접근성까지 크게 강화되었습니다.',
        demand: '태평로 일대 대규모 신축 주상복합 아파트 타운 입주와 북성로 공구골목 감성 카페·공방 재생 상권이 맞물려 유동인구 구성이 빠르게 젊어지고 있습니다.',
        rentTrend: '임대료 가성비가 뛰어나고 개성 있는 건물 구조가 많아 스튜디오·쇼룸·카페·음식점·실속 사무실 창업에 매력적입니다.',
        saleTrend: '대구역 광역철도 호재와 태평로 주거벨트 완성으로 도심 저평가 상가·건물의 중장기 가치 상승이 기대되는 구역입니다.',
        bestFit: '개성 있는 카페·식당·공방·스튜디오, 온라인 쇼핑몰·유통 사무실, 저평가 꼬마빌딩 투자에 추천합니다.'
    },
    '태평로': {
        zone: '대구역·달성네거리 · 대단지 신축 주상복합 주거·상업 벨트',
        traffic: '1호선 대구역·3호선 달성공원역과 태평로 8차선 대로가 이어져 도심과 북구·서구 접근이 매우 편리합니다.',
        demand: '힐스테이트·오페라 등 수천 세대 규모의 신축 주상복합 아파트가 밀집하며 생활밀착 상권과 학원·병의원·오피스 수요가 크게 확장되었습니다.',
        rentTrend: '신축 배후 세대의 구매력과 유동이 꾸준히 늘고 있어 1층 생활 상가와 깔끔한 사무실 수요가 안정적입니다.',
        saleTrend: '대구역 중심상업지역 및 대경선 호재와 맞물려 중장기 자산가치 방어력이 우수합니다.',
        bestFit: '병의원·학원·피트니스, 신축 배후 카페·음식점·편의시설, 광역 출퇴근 오피스에 잘 맞습니다.'
    },
    '동성로': {
        zone: '대구 대표 1번지 중심상권 · 1·2호선 환승 도심 메인 스트리트',
        traffic: '1호선 중앙로역과 1·2호선 환승 반월당역 도보권에 자리해 대구 전 지역 유동인구가 집결하는 최고 접근성 입지입니다.',
        demand: '쇼핑·외식·문화·뷰티·메디컬 수요와 관광특구 유동이 주 7일 연중 끊이지 않아 전국구급 브랜드 홍보 효과를 제공합니다.',
        rentTrend: '대구 최고 수준의 유동인구를 바탕으로 뷰티·성형/치과·플래그십 매장·트렌디 외식·오피스 수요가 꾸준히 이어집니다.',
        saleTrend: '대구 중심상업지역의 상징적 입지라 장기 토지·건물 희소성과 자산 방어력이 최상급입니다.',
        bestFit: '플래그십 매장·뷰티/헤어·트렌디 카페/외식·병의원·마케팅/디자인 오피스에 최적입니다.'
    },
    '종로': {
        zone: '중앙로역·진골목·약령시 인접 · 대구 대표 도심 먹거리·감성 상권',
        traffic: '1호선 중앙로역·반월당역 도보 3~5분 거리로 대중교통 접근성이 뛰어나며 도심 저녁·주말 유동이 집중됩니다.',
        demand: '직장인 점심·회식 수요와 종로 감성 주점·맛집·근대골목 관광객이 어우러져 낮과 밤 모두 상권 활력이 높습니다.',
        rentTrend: '동성로 메인 대비 합리적 조건으로 감성 외식·카페·스튜디오·도심 사무실을 운영하기 좋은 알짜 상권입니다.',
        saleTrend: '근대문화골목 재생과 도심 먹거리 집객력 덕분에 소형 꼬마빌딩·상가 리모델링 투자 매력이 높습니다.',
        bestFit: '감성 식당·주점·카페, 스튜디오·공방, 도심 접근성 좋은 실속 사무실에 추천합니다.'
    },
    '남일동': {
        zone: '반월당역·약령시·중앙대로 · 도심 핵심 비즈니스·상업 교차 상권',
        traffic: '1·2호선 반월당역과 1호선 중앙로역 사이 중앙대로변에 위치해 대구 전역 어디든 환승 없이 연결됩니다.',
        demand: '더현대 대구·동아쇼핑·약령시·대형 오피스 빌딩군 유동이 겹쳐 평일 직장인과 주말 쇼핑객이 모두 풍부합니다.',
        rentTrend: '도심 핵심 교통 편의 대비 실속 있는 오피스·메디컬·근린상가 선택지가 많아 장기 임차 만족도가 높습니다.',
        saleTrend: '중앙대로 중심상업지역 입지 특성상 상가·빌딩의 장기 보유 가치와 임대 안정성이 견고합니다.',
        bestFit: '법인 사무실·병의원·한의원·뷰티샵·도심 전문 매장에 잘 맞습니다.'
    },

    // ── 달서구 (세분화 완비) ──
    '두류동': {
        zone: '2호선 두류역·감삼역·두류공원 · 달서구 동북부 핵심 대로변 상권',
        traffic: '2호선 두류역·감삼역·내당역이 달구벌대로를 따라 이어지고 서대구로·두류공원로가 교차해 중구·서구·달서구 핵심을 잇는 서부권 최대 교통 요충지입니다.',
        demand: '두류공원·이월드 유동, 두류센트레빌더시티 등 대규모 신축 주상복합, 그리고 신청사(대구시청 이전 예정지) 인근 개발 기대감이 어우러진 풍부한 배후 상권입니다.',
        rentTrend: '달구벌대로변 가시성이 탁월하면서도 수성구 대비 임대료가 합리적이라 중대형 사무실·병의원·학원·프랜차이즈의 가성비 만족도가 매우 높습니다.',
        saleTrend: '대구시청 신청사 건립과 달구벌대로 신축 주상복합 벨트 완성이라는 대형 호재 덕분에 상가·통건물의 미래가치가 돋보입니다.',
        bestFit: '병의원·학원·법인 지사 사무실, 대로변 1층 프랜차이즈·음식점, 미래가치형 상가·건물 매매에 강력 추천합니다.'
    },
    '감삼동': {
        zone: '2호선 감삼역·죽전~두류 벨트 · 신축 주상복합·신청사 수혜 성장 상권',
        traffic: '2호선 감삼역 초역세권과 달구벌대로·와룡로가 직결되어 대구 도심과 성서·서대구IC 이동이 매우 빠릅니다.',
        demand: '감삼동 일대 초고층 신축 브랜드 주상복합이 대규모로 입주하며 구매력 높은 젊은 세대가 급증했고, 대구시청 이전 예정지 인접 수혜까지 더해졌습니다.',
        rentTrend: '신축 아파트 배후를 겨냥한 학원·병의원·뷰티·카페·사무실 출점이 활발하며, 무권리 인테리어 완비 매물의 선호도가 높습니다.',
        saleTrend: '대구시청 신청사 예정지 인근 통건물·상가는 향후 관공서·유관기관 유입에 따른 상권 팽창 기대감이 커 중장기 투자처로 각광받습니다.',
        bestFit: '학원·병의원·필라테스·뷰티샵, 신청사 대비 법인·전문직 사무실, 미래가치 통건물 매매에 최적입니다.'
    },
    '죽전동': {
        zone: '2호선 죽전역·죽전네거리 · 달서구 신흥 고급 주상복합·메디컬 중심지',
        traffic: '2호선 죽전역과 달구벌대로·와룡로가 만나는 달서구 중심 교차로로, 성서IC·서대구IC·남대구IC 진입이 모두 수월합니다.',
        demand: '죽전네거리 일대 대단지 고급 주상복합 타운(빌리브·힐스테이트 등)과 대우월드마크 주거 배후가 형성되어 달서구 최고 수준의 소비력과 메디컬·교육 수요를 보입니다.',
        rentTrend: '신축급 깔끔한 건물 컨디션과 높은 배후 구매력 덕분에 피부과·치과·한의원·프리미엄 학원·법인 지사 입주가 활발합니다.',
        saleTrend: '달서구의 강남으로 불릴 만큼 주거·상업 브랜드 가치가 높아져 역세권 상가·빌딩의 임대 안정성과 시세 지지력이 강합니다.',
        bestFit: '병의원·치과·피부과, 프리미엄 학원·뷰티샵, 대외 이미지가 중요한 법인 오피스에 강력 추천합니다.'
    },
    '상인동': {
        zone: '1호선 상인역·월배로 · 달서구 남부 최대 메가 중심 상권',
        traffic: '1호선 상인역·월촌역과 월배로·상인로·앞산순환도로가 교차해 달서구 남부(월배권) 전체의 유동인구와 버스가 모이는 중심 거점입니다.',
        demand: '롯데백화점 상인점·대형 영화관·금융기관·대규모 아파트 단지와 월배 학원가가 집결해 가족·학생·직장인 전 연령대 소비가 연중 폭발적입니다.',
        rentTrend: '집객력이 완벽하게 검증된 상권이라 프랜차이즈·음식점·병의원·학원·대형 사무실의 공실 방어력이 달서구 최고 수준입니다.',
        saleTrend: '탄탄한 월배권 핵심 배후 덕분에 역세권 근린상가·꼬마빌딩은 장기 만실 운영과 안정적 임대수익 창출에 탁월합니다.',
        bestFit: '프랜차이즈 외식·카페, 병의원·대형 학원, 뷰티·피트니스, 보험/금융 지사 사무실에 최적입니다.'
    },
    '월성동': {
        zone: '신월성 대단지 타운 · 젊은 가족·학원·외식 특화 활력 상권',
        traffic: '월배로·조암로·유천IC와 가까워 남대구IC·테크노폴리스 방면 차량 접근이 우수하며 계획도시형 넓은 도로와 주차 환경이 쾌적합니다.',
        demand: '신월성 대규모 브랜드 아파트 단지에 3040 젊은 가족과 학령기 자녀 비중이 높아 학원·소아과·치과·가족 외식·체육시설 수요가 꾸준합니다.',
        rentTrend: '깔끔한 신도시형 상권 분위기 덕분에 브랜드 매장·학원·필라테스·식당의 재방문율과 매출 안정성이 뛰어납니다.',
        saleTrend: '젊은 실거주 배후가 탄탄해 1~5층 근린생활시설과 단지내 상가의 공실 리스크가 매우 낮습니다.',
        bestFit: '입시·예체능 학원, 소아과·치과·한의원, 가족 외식·카페·키즈/운동시설에 강력 추천합니다.'
    },
    '진천동': {
        zone: '1호선 진천역·월배로 · 상인~대곡 잇는 생활밀착 항아리 상권',
        traffic: '1호선 진천역·월배역 초역세권과 월배로·진천로가 이어져 대중교통 출퇴근과 월배권 전역 이동이 매우 편리합니다.',
        demand: '대규모 아파트 단지와 이마트 월배점·진천시장 생활권이 맞물려 평일·주말 가릴 것 없이 안정적인 생활 소비가 발생합니다.',
        rentTrend: '상인네거리 대비 합리적 임대료로 탄탄한 아파트 배후를 확보할 수 있어 실속형 창업과 지역 밀착 매장에 유리합니다.',
        saleTrend: '대단지 앞 1층 구분상가·근린건물은 임차 수요가 꾸준해 연 5~6%대 안정 수익형 투자처로 선호도가 높습니다.',
        bestFit: '생활 외식·카페·판매점, 학원·교습소·병의원, 안정 수익형 1층 상가 매매에 적합합니다.'
    },
    '유천동': {
        zone: '1호선 대곡역·유천IC · 월배~테크노폴리스 광역 관문 항아리 상권',
        traffic: '1호선 대곡역 초역세권과 유천IC·테크노폴리스로·화원옥포IC 진입 관문에 자리해 달서구·달성군(화원·옥포·테크노폴리스) 광역 차량 유입이 집중됩니다.',
        demand: '대규모 신축 아파트 주거 타운과 대곡역 환승 유동이 교차해 소아과·한의원·약국·학원·편의점 등 불황을 타지 않는 생활밀착 업종 수요가 탄탄합니다.',
        rentTrend: '대곡역 역세권 중심 상가는 고정 배후 세대가 두터워 장기 임차인 비율이 높고 공실 우려가 적습니다.',
        saleTrend: '병의원·약국·학원·편의점 등 우량 임차인이 장기 만실로 채워진 역세권 통건물은 공실 걱정 없는 A급 수익형 빌딩으로 투자 선호도가 매우 높습니다.',
        bestFit: '병의원·약국·학원·생활편의 업종, 광역 영업 사무실, 만실 수익형 상가건물 매매에 0순위 추천입니다.'
    },
    '대곡동': {
        zone: '대구수목원 생활권 · 여유로운 주차·가족 외식·근린 상권',
        traffic: '1호선 대곡역·테크노폴리스로·앞산터널로가 가까워 수성구·남구·달성군 어디든 차량 접근이 쾌적합니다.',
        demand: '대구수목원 사계절 나들이 방문객과 대곡지구 대단지 아파트 주거 배후가 어우러져 가족 단위 외식과 생활 근린 수요가 꾸준합니다.',
        rentTrend: '넓은 주차장과 합리적 임대 조건을 확보하기 좋아 대형 식당·카페·운동시설·사무실 운영 효율이 높습니다.',
        saleTrend: '쾌적한 자연환경과 안정적 주거 배후 덕분에 주차 편한 근린건물·단독 상가의 보유 가치가 탄탄합니다.',
        bestFit: '주차 편한 대형 식당·베이커리 카페, 학원·운동시설, 실속형 사무실에 적합합니다.'
    },
    '이곡동': {
        zone: '2호선 이곡역·성서이마트 사거리 · 성서권 핵심 업무·주거 상권',
        traffic: '2호선 이곡역·성서산업단지역과 달구벌대로·성서로·남대구IC가 인접해 성서공단과 대구 도심 이동이 매우 빠릅니다.',
        demand: '성서산업단지 수만 명의 직장인 수요와 성서 대규모 아파트 단지, 성서이마트 상권이 결합해 점심·저녁·주말 모두 유동이 풍부합니다.',
        rentTrend: '직장인 점심·회식 수요와 생활권 소비가 동시에 받쳐줘 음식점·카페·사무실·병의원의 회전율이 우수합니다.',
        saleTrend: '성서권 핵심 생활·업무 중심지라 근린상가 및 업무용 빌딩의 임대 안정성이 검증되어 있습니다.',
        bestFit: '성서공단 연계 기업 사무실·설계/무역 오피스, 직장인 외식·프랜차이즈, 병의원·학원에 추천합니다.'
    },
    '신당동': {
        zone: '2호선 계명대역·계명대 성서캠퍼스 · 대학가·성서공단 더블 상권',
        traffic: '2호선 계명대역·강창역과 달구벌대로·성서IC가 맞닿아 대구 서부권과 다사·칠곡 방면 광역 접근성이 탁월합니다.',
        demand: '계명대학교 성서캠퍼스·계명대 동산병원(신축 대형병원)과 성서산업단지 직장인 수요가 겹쳐 20대 대학생부터 병원 내방객·직장인까지 소비층이 매우 두텁습니다.',
        rentTrend: '계명대 동산병원 개원 이후 의료·외식·카페·원룸/상가 수요가 크게 강화되어 대로변 통상가·1층 매장 인기가 높습니다.',
        saleTrend: '대학가·대형병원·산업단지 3박자 배후를 갖춘 대로변 통상가건물은 임차 수요가 탄탄해 장기 수익형 빌딩 투자처로 매력적입니다.',
        bestFit: '대학가·병원 배후 외식·카페·판매점, 병의원 관련 시설, 수익형 통상가건물 매매에 최적입니다.'
    },
    '본동': {
        zone: '본리네거리·남대구IC 인접 · 달서구 중심 교통·생활 실속 상권',
        traffic: '구마로·월배로·남대구IC가 바로 연결되고 1호선 송현역·월촌역 생활권이라 고속도로 및 시내 전역 차량 이동이 매우 유리합니다.',
        demand: '본동·본리동 대규모 아파트 단지와 구 본리네거리 상권, 인근 병원·학교 배후가 탄탄하게 받쳐주는 안정 생활권입니다.',
        rentTrend: '넓은 도로와 합리적인 임대료 덕분에 사무실·병의원·학원·음식점 모두 초기 부담을 줄이며 안정적으로 운영하기 좋습니다.',
        saleTrend: '남대구IC 인접 상가주택·근린건물은 접근성과 합리적인 매매가 덕분에 실거주 겸 임대수익(주인세대) 또는 사옥 매입에 적합합니다.',
        bestFit: '차량 이동 많은 사무실·물류/영업 지사, 생활 근린상가, 실속형 상가주택 매매에 추천합니다.'
    },
    '도원동': {
        zone: '월광수변공원·대단지 주거 타운 · 가족·레저 밀착형 상권',
        traffic: '상화로·테크노폴리스로·앞산터널로가 가까워 수성구·달성군 이동이 쾌적하고 도로 환경이 깔끔합니다.',
        demand: '월광수변공원 방문객과 대단지 아파트 주거 배후가 탄탄해 가족 외식·카페·운동시설·학원의 단골 확보에 매우 유리합니다.',
        rentTrend: '거주 만족도가 높은 동네 특성상 지역 단골 매출이 안정적이며 깔끔한 근린상가 선호도가 높습니다.',
        saleTrend: '안정적 주거 배후 기반의 상가는 공실 변동성이 작아 장기 보유 수익형으로 무난합니다.',
        bestFit: '학원·필라테스·체육시설, 수변공원 인근 카페·가족 외식·근린 생활 업종에 적합합니다.'
    },
    '대천동': {
        zone: '월배차량기지·성서~월배 연결축 · 산업·물류·근린 복합 상권',
        traffic: '유천IC·남대구IC·성서공단로가 인접해 대형 물류·영업 차량 진출입과 외곽순환도로 연계가 뛰어납니다.',
        demand: '월배·진천 대단지 배후와 인근 산업·유통 단지 종사자 수요가 결합해 실용적인 업무·상업 수요가 꾸준합니다.',
        rentTrend: '도심 대비 넓은 면적과 주차 공간을 합리적 비용으로 확보할 수 있어 가성비 효율이 탁월합니다.',
        saleTrend: '물류·사옥·작업장 겸용 근린건물 및 토지 매물의 실사용 가치가 높습니다.',
        bestFit: '유통·물류·제조 겸용 사무실, 대형 매장·작업장, 실속형 사옥 매입에 추천합니다.'
    },
    '호산동': {
        zone: '계명대역·성서5차/성서공단 서측 · 신축·사옥·물류 특화 상권',
        traffic: '2호선 계명대역·강창역과 달구벌대로·성서IC가 인접해 성서산단·다사읍·칠곡 방면 차량 동선이 매우 쾌적합니다.',
        demand: '성서산업단지 기업체·계명대 동산병원·호산동 주거 단지가 맞닿아 기업 사무실·직장인 외식·근린 수요가 안정적입니다.',
        rentTrend: '주차 편의가 뛰어나고 임대료 부담이 합리적이라 중소기업 사무실·연구소·상가 운영에 유리합니다.',
        saleTrend: '대로변·코너 신축부지 및 사옥용 건물 매물은 성서산단 기업들의 자가 사옥 매입 수요가 꾸준히 뒷받침됩니다.',
        bestFit: '기업 사옥·신축부지, 산단 연계 사무실·연구소, 직장인 식당·카페에 적합합니다.'
    },
    '성당동': {
        zone: '서부정류장역·두류공원 남측 · 달서·남구 연계 전통 교통 상권',
        traffic: '1호선 서부정류장역·성당못역과 월배로·구마로가 만나는 서부권 대표 환승 거점으로 시내·시외 유동이 풍부합니다.',
        demand: '서부정류장 유동, 두류공원·성당못 방문객, 대단지 주거 배후가 어우러져 생활·외식·근린 수요가 꾸준합니다.',
        rentTrend: '역세권 입지 대비 임대료 가성비가 뛰어나 실속 창업과 넓은 평수 사무실·상가 임차에 유리합니다.',
        saleTrend: '환승 역세권과 두류공원 인접 입지 덕분에 리모델링 상가건물·상가주택의 수익률 메리트가 좋습니다.',
        bestFit: '가성비 외식·판매점, 병의원·학원·사무실, 고수익 리모델링 건물 투자에 적합합니다.'
    },
    '송현동': {
        zone: '1호선 송현역·월촌역 · 월배로변 생활밀착 주거·근린 상권',
        traffic: '1호선 송현역·월촌역 초역세권과 월배로·앞산순환도로가 지나 도심과 상인·앞산 방면 이동이 수월합니다.',
        demand: '대규모 아파트·단독주택 배후와 학군이 형성되어 지역 주민 중심의 고정 생활 수요가 탄탄합니다.',
        rentTrend: '부담 적은 임대료와 꾸준한 고정 단골 덕분에 생활 서비스·음식점·사무실의 생존력이 높습니다.',
        saleTrend: '합리적 매매가 구간에서 안정적인 월세 수익을 노릴 수 있는 상가주택·근린건물이 많습니다.',
        bestFit: '생활 외식·카페·배달, 동네 학원·병원, 실속 사무실 및 상가주택 매매에 적합합니다.'
    },
    '용산동': {
        zone: '2호선 용산역·대구지방법원 서부지원 · 달서구 행정·법조·주거 상권',
        traffic: '2호선 용산역과 달구벌대로·성서IC가 인접해 법조·기업 업무 이동이 매우 편리합니다.',
        demand: '대구지방법원 서부지원·서부지청 법조타운과 홈플러스·대단지 아파트 배후가 형성되어 전문직·법인 사무실 수요가 안정적입니다.',
        rentTrend: '법무·세무·행정 사무실과 학원·병의원 등 안정적 업종 비중이 높아 상권 분위기가 정돈되어 있습니다.',
        saleTrend: '법조타운·역세권 배후 덕분에 오피스·근린상가의 공실 방어력이 뛰어납니다.',
        bestFit: '법무·세무·회계·일반 사무실, 병의원·학원, 직장인 대상 외식·카페에 추천합니다.'
    },
    '장기동': {
        zone: '장기동 먹자골목·성서~죽전 생활권 · 외식·주거 복합 상권',
        traffic: '달구벌대로·와룡로·남대구IC가 가까워 죽전·성서·본리 방면 차량 유입이 활발합니다.',
        demand: '대구 서부권 대표 먹자골목과 대규모 아파트 단지가 맞닿아 저녁·주말 외식 유동이 매우 탄탄합니다.',
        rentTrend: '목적형 외식 수요가 검증된 구역으로 식당·주점·카페와 생활 근린 업종 회전이 활발합니다.',
        saleTrend: '먹자골목 배후 근린건물·상가는 임대 수요가 꾸준해 안정적 현금흐름을 기대할 수 있습니다.',
        bestFit: '고기집·식당·호프·카페 등 외식 업종, 생활 근린·실속 오피스에 적합합니다.'
    },

    // ── 동구 ──
    '신천동': {
        zone: 'KTX 동대구역·복합환승센터 · 대구 최대 광역 교통·비즈니스 메가 허브',
        traffic: 'KTX·SRT·대경선 동대구역, 1호선 동대구역·신천역, 동대구복합환승센터, 동대구로·신천대로가 집결한 대구 1위 광역 교통 중심지입니다. 서울·부산 출장이 잦은 기업에 대체 불가능한 입지입니다.',
        demand: '신세계백화점·메리어트호텔·대구무역회관·벤처밸리 오피스 벨트와 신축 대단지 주상복합이 어우러져 비즈니스·쇼핑·관광 유동이 사계절 최상급입니다.',
        rentTrend: '동대구로 벤처밸리~동대구역 대형 빌딩(아모레퍼시픽 사옥, 센텀스퀘어 등)은 대기업 지사·GA 보험사·병의원 입주 선호도가 대구 최고 수준입니다.',
        saleTrend: '동대구역세권 광역 허브 가치와 엑스코선(4호선) 추진 호재가 겹쳐 오피스·상가·통건물 모두 장기 자산가치 상승 여력이 매우 큽니다.',
        bestFit: '전국 출장이 많은 대기업·법인 지사·보험 GA, 대형 병의원·성형/치과, 광역 고객 타깃 프랜차이즈·사옥 매입에 0순위 추천입니다.'
    },
    '효목동': {
        zone: '동대구역 동측·동촌유원지 · 화랑로 광역 사옥·리모델링 성장 상권',
        traffic: '1호선 동대구역·아양교역·동촌역과 화랑로·동북로·신천대로가 이어져 동대구역과 대구공항·팔공IC 접근성이 모두 뛰어납니다.',
        demand: '동대구역 배후 업무 수요와 동촌유원지·금호강 수변 나들이 유동, 인근 재개발 신축 아파트 입주가 맞물려 상권 활력이 꾸준히 커지고 있습니다.',
        rentTrend: '신천동 메인 대비 훨씬 합리적인 임대 조건으로 동대구역 생활권과 넉넉한 주차·넓은 면적을 확보할 수 있습니다.',
        saleTrend: '동대구역 인접 사옥용 매입 후 리모델링 건물과 동촌유원지 신축부지·단독 상가 모두 투자 대비 활용 폭이 넓어 실수요 매입 문의가 꾸준합니다.',
        bestFit: '매입 후 리모델링 사옥·상가주택, 동촌유원지 외식·카페 신축부지, 광역 영업 사무실에 강력 추천합니다.'
    },
    '신암동': {
        zone: '동대구역 북측·신암뉴타운 · 대규모 신축 브랜드 아파트 변모 상권',
        traffic: '1호선 동대구역·신천역·큰고개역과 동북로·아양로가 지나 동대구역·도심·경북대 접근이 매우 편리합니다.',
        demand: '신암재정비촉진지구(신암뉴타운) 내 수만 세대급 신축 브랜드 아파트가 속속 입주하면서 신규 주거 배후와 생활·교육·메디컬 상권이 급성장 중입니다.',
        rentTrend: '신축 배후 세대 유입에 맞춰 깔끔한 인테리어 완비·무권리 사무실과 근린상가의 실입주 수요가 빠르게 늘고 있습니다.',
        saleTrend: '뉴타운 완성 단계에 접어들며 대로변 상가건물·신축부지의 상권 성숙과 지가 재평가가 기대되는 지역입니다.',
        bestFit: '학원·병의원·피트니스, 신축 배후 카페·음식점, 동대구역 인접 실속 사무실에 잘 맞습니다.'
    },
    '봉무동': {
        zone: '이시아폴리스 · 대구공항·팔공IC 인접 산업·주거 복합 신도시 상권',
        traffic: '팔공IC·봉무IC·대구국제공항이 차량 5분권이라 고속도로 광역 물류와 출장이 잦은 기업에 최상의 교통 여건을 제공합니다.',
        demand: '이시아폴리스 산업단지 기업체, 롯데아울렛, 대규모 아파트 단지와 국제학교 배후가 어우러져 쾌적하고 정돈된 업무·상업 환경을 갖췄습니다.',
        rentTrend: '넓은 도로·쾌적한 주차·신축급 건물 대비 임대료가 합리적이라 R&D·IT·디자인·무역 법인 사무실의 만족도가 매우 높습니다.',
        saleTrend: '산업·상업·주거가 자족적으로 결합된 계획지구라 오피스·상가의 공실 리스크가 낮고 장기 보유에 안정적입니다.',
        bestFit: '기업 사무실·연구소·무역/유통 지사, 아울렛·주거 배후 외식·카페·교육 업종에 적합합니다.'
    },
    '신서동': {
        zone: '1호선 안심역·대구신서혁신도시 · 공공기관·첨단의료복합 핵심 상권',
        traffic: '1호선 안심역·각산역과 안심로·동대구IC·경부고속도로가 인접해 대구 동부와 영천·경산 광역 이동이 수월합니다.',
        demand: '한국가스공사·신용보증기금·한국부동산원 등 11개 이전 공공기관과 대구경북첨단의료복합단지, 대규모 신축 아파트가 집결한 동부 최대 자족 업무권입니다.',
        rentTrend: '공공기관·의료 R&D 연관 법인과 직장인 점심·저녁 외식 수요가 연중 탄탄하며, 신축급 건물·주차 여건이 뛰어납니다.',
        saleTrend: '공공기관 및 바이오·의료 클러스터 고정 배후 덕분에 장기 수익형 상가·오피스 자산의 안정성이 높습니다.',
        bestFit: '공공기관·바이오/의료 협력 법인 사무실, 직장인 타깃 식당·카페, 병의원·학원에 추천합니다.'
    },
    '대림동': {
        zone: '1호선 대구한의대병원역 신설 · 혁신도시·안심 확장 수혜 상권',
        traffic: '대구지하철 1호선 하양 연장선(대구한의대학교병원역) 개통과 안심로·경안로 연계로 대중교통·광역 접근성이 획기적으로 개선되었습니다.',
        demand: '혁신도시·안심뉴타운 확장 배후와 대학병원·물류/제조 수요가 겹쳐 실용적 상업·업무 공간 수요가 커지고 있습니다.',
        rentTrend: '합리적 임대료로 넓은 면적과 차량 진입 동선을 확보하기 좋아 실속형 사업장에 적합합니다.',
        saleTrend: '지하철 연장 개통 및 동부권 개발 확장 수혜로 중장기 토지·건물 가치 상승 여력이 돋보입니다.',
        bestFit: '물류·유통·제조 겸용 사무실, 병원·생활권 근린상가, 중장기 투자형 토지/건물에 적합합니다.'
    },
    '용수동': {
        zone: '팔공산 동화지구 · 대구 대표 관광·힐링 대형 외식·카페 상권',
        traffic: '팔공로·파계로·팔공산순환도로가 이어지고 대구외곽순환도로 개통으로 대구 전역·경북에서 주말 나들이 차량 접근이 크게 빨라졌습니다.',
        demand: '팔공산 국립공원 승격과 동화사·케이블카 사계절 관광객이 몰리는 대구 최고 목적형 외식·카페 상권으로, 단가 높은 가족·단체 소비가 활발합니다.',
        rentTrend: '넓은 대지와 여유로운 전용 주차장을 갖춘 대형 식당·베이커리 카페 매물은 주말 매출 폭발력이 뛰어납니다.',
        saleTrend: '팔공산 국립공원 승격 호재와 대형 부지 희소성 덕분에 300~400평대 넓은 대지·단독 식당/카페 건물의 직접 운영 겸 자산 보유 가치가 매우 높습니다.',
        bestFit: '대형 베이커리 카페·한정식·고기집 등 목적형 외식, 주차 넓은 단독 건물 직접 매입·운영에 0순위 추천입니다.'
    },
    '율하동': {
        zone: '1호선 율하역·율하지구 · 동구 대표 계획신도시 생활 상권',
        traffic: '1호선 율하역·용계역과 범안로·동대구IC가 바로 인접해 수성구·동대구역·경부고속도로 진입이 매우 빠릅니다.',
        demand: '율하 롯데쇼핑프라자와 대규모 아파트 단지, 율하체육공원 배후를 품어 가족 단위 생활·교육·외식 소비가 매우 활발합니다.',
        rentTrend: '깔끔한 신도시 상권과 탄탄한 고정 배후 덕분에 학원·병의원·외식 업종의 운영 안정성이 높습니다.',
        saleTrend: '동구 내 최선호 주거지 배후라 역세권 근린상가의 임대 안정성과 환금성이 우수합니다.',
        bestFit: '학원·병의원·피트니스, 가족 외식·카페, 동대구IC 인접 영업 사무실에 적합합니다.'
    },
    '불로동': {
        zone: '팔공로·이시아폴리스·대구공항 관문 · 전통 목공예·실속 사업장 상권',
        traffic: '팔공로·팔공IC·대구국제공항이 인접해 고속도로 물류 이동과 북구·동구 연계 접근성이 매우 뛰어납니다.',
        demand: '불로전통시장·목공예단지 고정 방문객과 이시아폴리스 배후 주거·산업 수요가 이어져 실용적 사업장 수요가 꾸준합니다.',
        rentTrend: '넓은 작업·사무 공간과 주차 여건을 매우 합리적인 임대료로 확보할 수 있어 가성비 만족도가 높습니다.',
        saleTrend: '대구공항 후적지 개발(K-2 개발) 및 팔공로 생활권 성장 기대감으로 중장기 토지·건물 보유 가치가 주목받습니다.',
        bestFit: '시공·유통·제조 겸용 사무실, 넓은 주차 필요한 매장·전시장·작업실에 추천합니다.'
    },
    '동호동': {
        zone: '1호선 반야월역·각산역 · 신서혁신도시 인접 동부 생활 상권',
        traffic: '1호선 반야월역·각산역과 안심로·범안로가 가까워 혁신도시·율하·수성구 이동이 편리합니다.',
        demand: '동호지구 대단지 아파트와 신서혁신도시 공공기관 배후가 인접해 안정적인 생활밀착 수요를 유지합니다.',
        rentTrend: '임대료 부담이 합리적이고 주차 여건이 양호해 동네 밀착 학원·병원·외식·사무실 운영에 유리합니다.',
        saleTrend: '혁신도시·안심뉴타운 확장 생활권이라 근린상가의 장기 임차 수요가 안정적입니다.',
        bestFit: '학원·병의원·생활 외식, 혁신도시 협력 법인 실속 사무실에 잘 맞습니다.'
    },

    // ── 서구 ──
    '내당동': {
        zone: '2호선 반고개역·내당역·두류역 · 달구벌대로 초역세권 실속 오피스·사옥 상권',
        traffic: '2호선 반고개역·내당역·두류역이 달구벌대로변을 따라 줄지어 있고 중구 반월당과 달서구 두류네거리 정중앙에 위치해 대구 중심 접근성이 최상급입니다.',
        demand: '반고개 무침회골목·광장코아·두류공원 유동과 대규모 신축 주거 재개발(두류스타힐스 등) 배후가 맞물려 상권 활력과 주거 인구가 동시에 늘고 있습니다.',
        rentTrend: '달구벌대로 초역세권이라는 황금 입지에도 중구·수성구 대비 임대료가 매우 합리적이라 넓은 면적을 알뜰하게 쓰려는 사무실·상가·학원 수요가 폭발적입니다.',
        saleTrend: '2호선 초역세권 대로변 꼬마빌딩·리모델링 사옥 매물은 수성구·중구 대비 절반 이하 진입가로 대로변 자가 사옥을 마련할 수 있어 법인·개인 자산가들의 가성비 투자 1순위로 꼽힙니다.',
        bestFit: '달구벌대로 초역세권 사옥용 꼬마빌딩 매입, 가성비 중대형 사무실·학원·병의원, 대로변 1층 음식점·매장에 강력 추천합니다.'
    },
    '비산동': {
        zone: '서부시장·서대구로·달서로 · 서구 전통 상권 + 재개발 주거 복합권',
        traffic: '서대구로·달서로·국채보상로가 교차하고 서대구역·신천대로 진입이 수월해 서구·북구·중구 이동이 편리합니다.',
        demand: '서부시장 프랜차이즈 특화거리의 오랜 단골 유동과 인근 대규모 재개발 신축 아파트 입주 수요가 어우러져 생활 소비가 꾸준히 유지됩니다.',
        rentTrend: '부담 없는 임대료로 1층 점포나 작업·업무 공간을 넓게 쓸 수 있어 창업 초기 리스크가 적습니다.',
        saleTrend: '서구 대규모 주거 정비와 서대구역세권 개발 영향권으로 저평가 근린건물·상가주택의 중장기 회복력이 돋보입니다.',
        bestFit: '음식점·배달·판매점, 유통·제조 겸용 사무실, 실속형 근린상가·건물 매입에 적합합니다.'
    },
    '평리동': {
        zone: '서구청 행정타운·평리뉴타운 · 대규모 신축 입주 신흥 생활 상권',
        traffic: '국채보상로·서대구로·서대구역이 가까워 KTX 서대구역 광역 교통과 도심 접근성이 크게 좋아졌습니다.',
        demand: '서구청·서부경찰서 행정타운과 평리재정비촉진지구(평리뉴타운) 대규모 브랜드 신축 아파트 입주가 이어지며 신규 가족 수요가 대거 유입되고 있습니다.',
        rentTrend: '신축 대단지 배후 대비 근린상권이 새롭게 재편되는 시기라 병의원·학원·카페·외식 선점 효과가 큽니다.',
        saleTrend: '평리뉴타운 완성과 서대구역세권 복합개발 호재를 동시에 받는 지역이라 중장기 자산가치 상승 여력이 높습니다.',
        bestFit: '병의원·약국·학원, 신축 배후 카페·음식점·생활편의, 서구청 인근 행정·일반 사무실에 추천합니다.'
    },
    '중리동': {
        zone: '서대구IC·서대구역·신천대로 · 서부 산업·지식산업센터 비즈니스 핵심지',
        traffic: '서대구IC(경부·중앙·중부내륙고속도로 직결)·서대구역·신천대로가 차량 3~5분권이라 대구 최고의 광역 물류·산업 교통 입지입니다.',
        demand: '서대구산업단지·염색산단·디센터 등 대형 지식산업센터와 유통·제조·IT 기업이 밀집해 실입주 기업과 업무 지원 상권이 탄탄합니다.',
        rentTrend: '드라이브인·화물 엘리베이터·넉넉한 주차가 갖춰진 지식산업센터 사무실·공장은 가성비가 탁월해 제조·물류·온라인 커머스 기업 선호도가 높습니다.',
        saleTrend: '서대구역세권 대개발 수혜와 합리적 매매가 덕분에 지식산업센터 호실 매매(실입주/수익형) 및 단독 사옥·창고 매입 수요가 꾸준합니다.',
        bestFit: '지식산업센터 공장·사무실·연구소·온라인 물류, 서대구IC 인접 기업 사옥에 0순위 추천입니다.'
    },

    // ── 남구 ──
    '대명동': {
        zone: '1호선 5개 역세권·계명대·앞산 · 도심 인접 가성비 상가·수익형 건물 핵심지',
        traffic: '1호선 교대역·영대병원역·현충로역·안지랑역·대명역 등 5개 지하철역과 대명로·명덕로·앞산순환도로가 지나 대구 중심·수성구·달서구 이동이 모두 빠릅니다.',
        demand: '계명대 대명캠퍼스·영남이공대·영남대병원·대구교대 등 대학·메디컬 배후와 앞산 카페거리·안지랑 곱창골목 유동, 대단지 신축 아파트 입주가 고루 어우러집니다.',
        rentTrend: '중구·수성구 바로 옆이면서도 임대료가 훨씬 합리적이라 사무실·스튜디오·학원·외식 창업자들의 가성비 선호도가 매우 높습니다.',
        saleTrend: '대학가·병원·역세권 배후를 갖춘 코너 상가주택·주인세대 건물·리모델링용 통건물이 다양한 가격대(4억~20억대)로 분포해 실속형 건물주 입문 1순위 지역입니다.',
        bestFit: '대학·병원 배후 외식·카페·뷰티, 가성비 사무실·공방, 코너 상가주택·리모델링 건물·주인세대 매매에 강력 추천합니다.'
    },
    '봉덕동': {
        zone: '신천대로·앞산힐스테이트·봉덕시장 · 남구 최선호 신축 주거·생활 상권',
        traffic: '신천대로·신천동로·앞산순환도로·효성로가 교차해 수성구 중동·두산동·도심 반월당까지 차량 5분대로 연결되는 탁월한 입지입니다.',
        demand: '앞산힐스테이트·래미안 등 대규모 브랜드 신축 아파트 입주와 전통 봉덕시장 상권, 수성구 인접 생활권 수요가 결합해 남구 내 구매력이 가장 탄탄합니다.',
        rentTrend: '수성구 바로 건너편 생활권이면서 임대료 부담은 낮아 병의원·학원·깔끔한 외식·오피스 수요가 꾸준히 증가하고 있습니다.',
        saleTrend: '신축 대단지 입주와 수성구 인접 프리미엄 덕분에 대로변 상가건물·상가주택의 중장기 시세 방어력이 우수합니다.',
        bestFit: '병의원·학원·필라테스, 가족 외식·카페, 수성구 인접 실속 법인 사무실에 잘 맞습니다.'
    },
    '이천동': {
        zone: '3호선 건들바위역·대봉교역 · 수성구·중구 경계 신축 주거 실속 상권',
        traffic: '3호선 건들바위역·대봉교역과 신천대로·이천로가 인접해 중구 대봉동·수성구 수성동과 도보·차량 3분 생활권입니다.',
        demand: '이천동 대규모 신축 아파트(대봉교역 금호어울림 등) 입주와 고미술거리·캠프헨리 일대 정비로 신규 생활 상권이 형성되고 있습니다.',
        rentTrend: '중구·수성구 경계 입지 대비 합리적 임대료로 깔끔한 사무실·작업실·생활 상가를 구하기 좋습니다.',
        saleTrend: '도심·수성구 인접 저평가 구역으로 신축 배후 확장에 따른 점진적 가치 상승이 기대됩니다.',
        bestFit: '소형 법인·디자인 사무실, 스튜디오·공방, 동네 밀착형 카페·생활 서비스 업종에 적합합니다.'
    },

    // ── 북구 ──
    '칠성동': {
        zone: '1호선 대구역·칠성시장역 · 중심상업지역·대단지 주상복합 북측 관문',
        traffic: '1호선 대구역(대경선 정차)·칠성시장역과 태평로·신천대로·칠성남로가 교차해 대구 도심과 동대구·경북 광역 접근성이 모두 우수합니다.',
        demand: '롯데백화점 대구점·오페라하우스·이마트 칠성점·칠성시장과 대규모 초고층 주상복합(대구역 오페라 W 등)이 집결해 쇼핑·주거·업무 유동이 풍부합니다.',
        rentTrend: '중심상업지역의 풍부한 유동과 신축 주거 배후 덕분에 대형 상가·사무실·외식·판매 업종의 집객력이 안정적입니다.',
        saleTrend: '대구역 초역세권 중심상업지역 건물·토지는 높은 용적률과 대경선 개통·주거벨트 완성 호재가 겹쳐 장기 개발·보유 가치가 최상급입니다.',
        bestFit: '중심상업지역 사옥·상가건물 매매, 대형 음식점·판매점·쇼룸, 대구역 광역 출퇴근 법인 사무실에 0순위 추천입니다.'
    },
    '산격동': {
        zone: 'EXCO·유통단지·시청 산격청사·경북대 · 북구 비즈니스·전시 핵심 상권',
        traffic: '신천대로·북대구IC·유통단지로가 인접하고 향후 도시철도 4호선(엑스코선) 수혜가 예정된 북구 대표 업무 축입니다.',
        demand: '대구시청 산격청사·엑스코(EXCO)·종합유통단지·경북대학교 배후를 품어 관공서·유통·전시·IT 기업 사무실과 직장인 상권이 탄탄합니다.',
        rentTrend: '넓은 주차와 쾌적한 업무 환경 대비 임대료가 합리적이라 법인 사무실·유통 지사·학원·외식 창업에 인기가 높습니다.',
        saleTrend: '엑스코선(4호선) 개통 추진 및 도청 후적지(문화예술허브) 개발 기대감이 있어 중장기 상가·건물 가치 상승 포인트가 뚜렷합니다.',
        bestFit: '법인·유통·전시/마케팅 사무실, 대학·관공서 배후 외식·카페, 중장기 투자형 상가·건물에 추천합니다.'
    },
    '침산동': {
        zone: '삼성창조캠퍼스·침산네거리 · 북구 최선호 고급 주거·비즈니스 중심지',
        traffic: '침산로·신천대로·노원로가 교차하고 1호선 대구역·3호선 북구청역 생활권이라 도심과 북대구IC 접근이 모두 편리합니다.',
        demand: '삼성창조캠퍼스(대구 대표 창업·문화 복합공간), 오페라하우스, 대규모 브랜드 아파트·오피스텔이 밀집해 북구에서 소비력이 가장 높은 핵심 상권입니다.',
        rentTrend: '주중 직장인·주말 가족 유동이 균형 잡혀 프랜차이즈·병의원·학원·깔끔한 사무실의 공실 방어력이 뛰어납니다.',
        saleTrend: '북구 대표 프리미엄 주거·업무 배후 덕분에 상가·꼬마빌딩의 임대 안정성과 환금성이 북구 최상위권입니다.',
        bestFit: '병의원·학원·필라테스, 브랜드 카페·식당, 깔끔한 법인·스타트업 사무실에 최적입니다.'
    },
    '복현동': {
        zone: '복현오거리·경북대·영진전문대 · 대학가·대규모 재건축 활력 상권',
        traffic: '복현오거리 5방향 간선도로와 공항로·신천대로가 만나 동대구역·대구공항·경북대·엑스코를 잇는 북구 동측 최대 교통 거점입니다.',
        demand: '경북대학교·영진전문대 대학생 유동과 복현자이·e편한세상 등 대규모 재건축 브랜드 아파트 입주 세대가 결합해 외식·생활·교육 소비가 매우 활발합니다.',
        rentTrend: '대학가 유동과 신축 아파트 가족 소비가 동시에 받쳐줘 1층 프랜차이즈·식당·카페·학원 회전이 빠릅니다.',
        saleTrend: '재건축 아파트 입주 완료로 상권 체급이 커지며 복현오거리 인근 근린건물·상가 수익성이 견고합니다.',
        bestFit: '프랜차이즈 음식점·카페·치킨/호프, 학원·스터디카페, 공항·동대구 인접 사무실에 추천합니다.'
    },
    '동천동': {
        zone: '3호선 팔거역·동천역(칠곡3지구) · 북구 칠곡권 최대 중심 상권',
        traffic: '3호선 팔거역·동천역 초역세권과 칠곡중앙대로·칠곡IC가 지나 칠곡 전역과 경북 칠곡군 유동이 집결하는 곳입니다.',
        demand: '칠곡3지구 메가박스·로데오거리·대형마트·병원·학원가와 수만 세대 아파트 배후가 어우러져 북구 최대 유동인구를 자랑합니다.',
        rentTrend: '검증된 메가 항아리 상권으로 외식·병의원·학원·뷰티·오피스 모두 안정적 수요가 뒷받침됩니다.',
        saleTrend: '칠곡3지구 중심 역세권 상가는 임차 수요가 두터워 수익형 구분상가·빌딩 보유에 안정적입니다.',
        bestFit: '병의원·학원·프랜차이즈 외식·뷰티샵·지역 거점 사무실에 최적입니다.'
    },
    '태전동': {
        zone: '3호선 태전역·칠곡중앙대로 · 칠곡 진입 관문 주거·대학 상권',
        traffic: '3호선 태전역·구암역과 칠곡중앙대로·매천대교·북대구IC가 가까워 대구 도심과 칠곡을 잇는 핵심 통로입니다.',
        demand: '대구보건대·대구과학대 대학가와 대규모 아파트 주거 단지가 맞물려 생활밀착 소비와 학생 유동이 꾸준합니다.',
        rentTrend: '칠곡3지구 대비 부담 적은 임대료로 역세권 상가·사무실을 운영하기 좋은 실속 구역입니다.',
        saleTrend: '합리적 매매가 구간에서 대학·주거 배후 월세 수익을 얻는 상가주택·근린건물 수요가 안정적입니다.',
        bestFit: '생활 외식·카페, 학원·병의원, 가성비 사무실 및 수익형 상가주택에 적합합니다.'
    },

    // ── 달성군 ──
    '세천리': {
        zone: '성서5차 첨단산단·세천지구 · 신도시 주거·산단·대형 수익형 건물 핵심지',
        traffic: '달구벌대로 연장선·세천교·성서IC·다사역(2호선 인접)이 연결되어 성서산업단지와 다사·죽곡 방면 차량 통행이 매우 활발합니다.',
        demand: '성서5차 첨단산업단지 직장인 수요와 세천지구 수만 명 규모의 젊은 신도시 아파트 배후가 맞닿아 마트·식당·병원·학원·주차장 수요가 폭발적입니다.',
        rentTrend: '신도시형 넓은 도로와 쾌적한 주차 환경 덕분에 대형 평수 매장·프랜차이즈·법인 사무실의 운영 효율이 매우 높습니다.',
        saleTrend: '대형마트·우량 임차인이 장기 입점한 고수익 상가건물, 주차장빌딩, 1층 200평대 명도 가능 대형 사옥 매물 등 대구 도심에서 찾기 힘든 대지면적·고수익 빌딩 투자의 메카입니다.',
        bestFit: '고수익 통건물·주차장빌딩·대형마트 입점 빌딩 투자, 대형 사옥·전시장·물류 겸용 매매 및 신도시 근린상가에 0순위 추천입니다.'
    },
    '다사읍': {
        zone: '2호선 대실역·다사역 · 죽곡·세천 젊은 신도시 서부 성장 축',
        traffic: '2호선 대실역·다사역·문양역과 달구벌대로·다사로가 이어져 성서·죽전·도심 출퇴근이 매우 편리합니다.',
        demand: '죽곡·세천 대규모 브랜드 아파트 단지에 3040 젊은 가족 인구가 밀집해 교육·의료·외식·생활 소비가 연중 활발합니다.',
        rentTrend: '넓은 면적과 주차 편의를 합리적 임대료로 확보할 수 있어 학원·병의원·대형 외식·사무실에 유리합니다.',
        saleTrend: '서부권 지속 인구 유입과 대형 부지 활용성 덕분에 수익형 근린건물·사옥 투자 매력이 높습니다.',
        bestFit: '병의원·학원·가족 외식, 기업 사옥·주차 넓은 대형 상가건물 매매에 추천합니다.'
    },

    // ── 경산시 ──
    '옥산동': {
        zone: '옥산2지구·펜타힐즈 인접 · 대구 수성구 시지 직결 광역 외식·상업 핵심지',
        traffic: '달구벌대로·성암로·경산로가 수성구 시지·사월역과 바로 연결되어 대구 수성구에서 차량 5분대로 유입되는 사실상 수성·경산 공동 생활권입니다.',
        demand: '옥산2지구·펜타힐즈 대단지 아파트와 경산 주거 배후가 어우러져 넓은 도로·주차 여건을 갖춘 대형 식당·카페·학원·사무실 수요가 매우 탄탄합니다.',
        rentTrend: '대구 수성구 대비 합리적인 임대료와 넉넉한 주차 인프라를 동시에 확보할 수 있어 대구·경산 고객을 함께 겨냥하는 사업주 선호도가 높습니다.',
        saleTrend: '펜타힐즈·중산지구 확장과 맞물려 대로변 상가·단독 건물의 임차 수요와 장기 보유 가치가 꾸준히 상승 중입니다.',
        bestFit: '주차 편한 대형 음식점·카페·프랜차이즈, 수성·경산 광역 영업 사무실, 학원·병의원에 최적입니다.'
    },
    '중산동': {
        zone: '펜타힐즈 신도시 · 수성구 경계 최상급 신축 주거·프리미엄 상권',
        traffic: '2호선 사월역·정평역과 달구벌대로가 맞닿아 대구 수성구 시지·알파시티와 3~5분 생활권으로 직결됩니다.',
        demand: '펜타힐즈 대규모 브랜드 아파트 타운에 구매력 높은 3040 젊은 가족이 대거 거주하며 중산지 호수공원 나들이 유동까지 더해집니다.',
        rentTrend: '세련된 신도시 상권 분위기 덕분에 프리미엄 카페·브런치·병원·학원·필라테스·뷰티샵 매출이 매우 탄탄합니다.',
        saleTrend: '경산 최고 선호 주거 배후와 수성구 접경 프리미엄 덕분에 신축 상가의 임대 안정성과 장기 자산가치가 최상급입니다.',
        bestFit: '프리미엄 카페·베이커리·외식, 소아과·치과·한의원, 학원·필라테스·뷰티샵에 강력 추천합니다.'
    },
    '정평동': {
        zone: '2호선 정평역 초역세권 · 달구벌대로 연장선 수성 5분 생활권 상권',
        traffic: '대구지하철 2호선 정평역 초역세권과 대학로(달구벌대로 연장)가 지나 대구 수성구·도심 출퇴근이 환승 없이 직결됩니다.',
        demand: '정평동 대단지 아파트와 남천 수변 생활권, 역세권 직장인·학생 유동이 고루 받쳐주는 안정 상권입니다.',
        rentTrend: '대구 2호선 역세권 입지 대비 임대료 가성비가 뛰어나 학원·병의원·사무실·프랜차이즈 창업에 매우 유리합니다.',
        saleTrend: '2호선 초역세권 입지 덕분에 수익형 상가·근린건물의 공실 위험이 낮고 임대 회전이 빠릅니다.',
        bestFit: '역세권 사무실·학원·병의원, 생활 외식·프랜차이즈, 안정 수익형 상가 매매에 적합합니다.'
    },
    '중방동': {
        zone: '2호선 임당역·경산시청·임당네거리 · 경산 행정·금융·도심 중심 상권',
        traffic: '2호선 임당역·정평역과 대학로·경안로가 교차하는 경산 도심 최대 교통 중심지입니다.',
        demand: '경산시청·금융기관·대형마트·임당네거리 중심 상권과 영남대·대임지구 개발 배후가 결합해 주중·주말 유동이 풍부합니다.',
        rentTrend: '경산 도심 핵심 집객력 덕분에 법인 지사·학원·병원·외식 업종의 브랜드 노출 효과가 뛰어납니다.',
        saleTrend: '임당역세권과 경산 대임공공주택지구 개발 호재가 맞물려 중장기 상권 확장성이 돋보입니다.',
        bestFit: '법인·금융·행정 사무실, 병의원·학원, 중심상권 외식·프랜차이즈에 추천합니다.'
    },
    '사정동': {
        zone: '경산역·남천변 인접 · 주차 편리한 지역 단골 대형 외식·근린 상권',
        traffic: '경산역과 남천변 도로·경산로 진입이 편리해 경산 도심 및 청도·수성 방면 차량 접근이 원활합니다.',
        demand: '인근 주거지와 경산역 유동, 남천 산책객이 어우러져 단골 중심의 안정적 영업이 가능합니다.',
        rentTrend: '임대료 부담이 합리적이고 주차 여건 확보가 쉬워 대형 식당·작업실·사무실 운영에 유리합니다.',
        saleTrend: '비교적 부담 적은 금액대의 단독 근린건물·토지 매입으로 실사용 가치를 극대화하기 좋습니다.',
        bestFit: '주차 편한 대형 식당·카페, 지역 거점 사무실·근린상가에 적합합니다.'
    }
};

const DAEGU_GU_DEEP_FALLBACK = {
    '수성구': {
        zone: '대구 최상급 교육·금융·메디컬·비즈니스 핵심 권역',
        traffic: '대구지하철 2·3호선과 달구벌대로·동대구로·신천대로가 관통해 대구 전역 및 경산·고속도로 광역 접근성이 최상위권입니다.',
        demand: '명문 학군, 고소득 대단지 주거 배후, 법조·금융·메디컬 인프라가 집약되어 대구에서 가장 탄탄한 소비·임차 수요를 형성합니다.',
        rentTrend: '브랜드 신뢰도와 공실 방어력이 검증되어 실입주 사업장과 무권리·주차 편리 매물의 계약 회전이 빠릅니다.',
        saleTrend: '대구 상업용 부동산 중 환금성과 장기 자산가치 방어력이 가장 강해 사옥 매입과 수익형 건물 투자 모두 1순위로 꼽힙니다.',
        bestFit: '병의원·학원·법인 사옥·프리미엄 외식 및 수익형 건물·신축부지 매매 전반에 최상급 입지입니다.'
    },
    '중구': {
        zone: '지하철 1·2·3호선 교차 · 대구 교통·상업의 심장부',
        traffic: '1·2·3호선 환승망(반월당·청라언덕·명덕)과 달구벌대로·국채보상로·중앙대로가 교차해 대구 전 지역에서 직원과 손님이 모이기 가장 쉽습니다.',
        demand: '동성로·백화점·대형병원·관공서·신축 주상복합 주거 배후가 어우러져 주중 비즈니스와 주말 쇼핑·트렌드 유동이 모두 풍부합니다.',
        rentTrend: '뛰어난 대중교통 접근성과 집객력 덕분에 오피스·병의원·뷰티·카페·외식 업종의 출점 수요가 연중 꾸준합니다.',
        saleTrend: '도심 핵심 상업지역의 토지 희소성 덕분에 꼬마빌딩·리모델링 사옥·수익형 상가의 장기 자산 보전력이 높습니다.',
        bestFit: '전 지역 출퇴근 법인 사무실, 병의원·뷰티·트렌디 외식, 도심 꼬마빌딩·사옥 투자에 최적입니다.'
    },
    '달서구': {
        zone: '대구 최대 인구 밀집 주거지 + 성서산단·달구벌대로 메가 상권',
        traffic: '1·2호선 역세권과 달구벌대로·월배로·남대구IC·성서IC·유천IC가 연결되어 서부권 광역 이동이 매우 편리합니다.',
        demand: '대구 최대 규모의 아파트 주거 인구와 성서산업단지·대학·대형병원 배후가 결합해 생활밀착 소비와 업무 수요가 연중 탄탄합니다.',
        rentTrend: '수성구·중구 대비 합리적인 임대 조건으로 넓은 면적과 주차를 확보할 수 있어 실속파 사업주의 만족도가 높습니다.',
        saleTrend: '탄탄한 항아리 주거 배후와 대구시청 신청사 이전 호재가 맞물려 만실 수익형 건물·상가 매매의 가성비·수익률이 우수합니다.',
        bestFit: '생활 외식·프랜차이즈, 병의원·학원, 실속 중대형 사무실, 고수익 상가건물 매매에 추천합니다.'
    },
    '동구': {
        zone: 'KTX 동대구역·대구공항·혁신도시 · 대구 동부 광역 교통·성장 관문',
        traffic: 'KTX 동대구역·1호선·대구국제공항·동대구IC·팔공IC가 집결해 타 지역 출장과 광역 물류 접근성이 대구 최고 수준입니다.',
        demand: '신세계백화점·동대구 벤처밸리·신서혁신도시 공공기관·신암뉴타운 신축 주거지가 어우러져 업무와 생활 수요가 함께 확장 중입니다.',
        rentTrend: '광역 출장이 잦은 법인 지사와 신축 주거 배후 생활 상가·대형 외식 매장의 수요가 꾸준히 늘고 있습니다.',
        saleTrend: '동대구역세권·혁신도시·팔공산 국립공원 등 굵직한 개발 호재를 바탕으로 사옥 리모델링·신축부지·수익형 건물 가치가 탄탄합니다.',
        bestFit: '광역 영업 법인 지사·사옥, 신축 배후 상가, 대형 카페·식당, 리모델링·신축부지 투자에 적합합니다.'
    },
    '서구': {
        zone: '달구벌대로·서대구역·평리뉴타운 · 가성비 최강 재도약 상권',
        traffic: '2호선 달구벌대로 라인, KTX 서대구역, 서대구IC, 신천대로가 인접해 도심과 고속도로 접근성이 크게 개선되었습니다.',
        demand: '평리뉴타운·내당 재개발 대규모 신축 아파트 입주와 서대구산업단지·지식산업센터 업무 수요가 결합해 상권 체급이 커지고 있습니다.',
        rentTrend: '달구벌대로 역세권 및 산업 거점을 합리적 임대료로 이용할 수 있어 초기 비용 효율이 대구 최고 수준입니다.',
        saleTrend: '저평가 역세권 꼬마빌딩·리모델링 사옥과 지식산업센터 매매는 적은 초기 자본으로 대로변 자산을 확보할 수 있는 절호의 기회입니다.',
        bestFit: '가성비 중대형 사무실·지식산업센터, 초역세권 꼬마빌딩·사옥 매입, 생활 근린상가에 추천합니다.'
    },
    '남구': {
        zone: '1호선·앞산·대학·병원 배후 · 도심·수성구 인접 실속 상권',
        traffic: '1호선 5개 역과 신천대로·앞산순환도로·명덕로가 지나 중구·수성구·달서구 어디든 5~10분 이내로 닿는 중심 입지입니다.',
        demand: '영남대병원·계명대·교대·영남이공대 배후와 앞산 상권, 대단지 신축 아파트 입주로 생활·외식·주거 수요가 안정적입니다.',
        rentTrend: '도심·수성구 인접 입지 대비 부담 적은 임대료 덕분에 창업자·소형 법인·스튜디오의 정착률이 높습니다.',
        saleTrend: '4억~20억대 실속형 코너 상가주택·리모델링 건물·주인세대 매물이 풍부해 안정적 월세 수익과 거주·사업 겸용에 탁월합니다.',
        bestFit: '가성비 사무실·카페·외식, 대학·병원 배후 상가, 코너 상가주택·리모델링 건물 매매에 적합합니다.'
    },
    '북구': {
        zone: '대구역·침산·엑스코·칠곡 · 업무·유통·대단지 복합 권역',
        traffic: '1호선 대구역(대경선)·3호선 칠곡 라인과 신천대로·북대구IC·칠곡IC가 연결되며 엑스코선(4호선) 추진 호재를 안고 있습니다.',
        demand: '삼성창조캠퍼스·경북대·유통단지·시청 산격청사·칠곡 대규모 주거지가 고르게 분포해 유통·업무·생활 소비가 탄탄합니다.',
        rentTrend: '합리적 임대료 대비 넓은 면적과 주차 인프라를 확보할 수 있어 실속형 오피스·프랜차이즈·매장에 인기가 높습니다.',
        saleTrend: '대구역 중심상업지역 건물과 엑스코선 수혜지 근린건물의 중장기 자산가치 상승 기대감이 큽니다.',
        bestFit: '법인·유통 사무실, 중심상업지역 건물·사옥 매매, 대단지 배후 외식·학원·병의원에 추천합니다.'
    },
    '달성군': {
        zone: '첨단산업단지 + 다사·세천·테크노폴리스 · 대구 서남부 고성장 신도시',
        traffic: '2호선 다사권, 테크노폴리스로, 화원옥포IC·성서IC·현풍IC를 통해 산업단지와 대구 도심이 빠르게 연결됩니다.',
        demand: '성서5차·국가산단·테크노폴리스 직장인 수요와 젊은 신도시 가족 인구가 계속 유입되어 대형 상업·근린 수요가 활발합니다.',
        rentTrend: '넓은 도로·쾌적한 주차·대형 평수 매물이 많아 프랜차이즈·마트·병의원·기업 사옥 운영에 매우 유리합니다.',
        saleTrend: '도심 대비 넓은 대지와 높은 수익률(대형마트·주차장빌딩·대형 사옥)을 기대할 수 있는 알짜 상업용 빌딩 투자처입니다.',
        bestFit: '고수익 통건물·대형마트/주차장빌딩 투자, 대형 사옥·전시장, 신도시 병의원·학원·외식에 강력 추천합니다.'
    },
    '경산시': {
        zone: '대구 2호선 직결 · 수성구 시지 공동생활권 광역 성장 상권',
        traffic: '대구지하철 2호선(정평·임당·영남대역)과 달구벌대로가 수성구와 5분 생활권으로 직결되어 대구·경산 고객이 함께 오가는 구조입니다.',
        demand: '펜타힐즈·옥산·대임지구 등 대규모 신축 아파트와 영남대 등 대학가 배후가 맞물려 소비 활력이 매우 높습니다.',
        rentTrend: '대구 수성구 대비 합리적 임대료와 넉넉한 주차장을 확보할 수 있어 대형 외식·카페·학원·영업 사무실의 효율이 뛰어납니다.',
        saleTrend: '수성구 접경 신도시 배후와 대임지구 개발 호재 덕분에 역세권·대로변 상가의 임대 안정성과 미래가치가 우수합니다.',
        bestFit: '주차 편한 대형 식당·카페, 수성·경산 광역 영업 사무실, 역세권 학원·병의원·수익형 상가에 추천합니다.'
    }
};

function getDeepDistrictReport(dongExact, dongSearch, eup, gu, locPrefix) {
    const entry = DAEGU_DEEP_DISTRICT_DB[dongExact]
        || DAEGU_DEEP_DISTRICT_DB[dongSearch]
        || DAEGU_DEEP_DISTRICT_DB[eup]
        || DAEGU_GU_DEEP_FALLBACK[gu]
        || {
            zone: `${locPrefix} 핵심 생활·비즈니스 상권`,
            traffic: `${locPrefix} 일대는 주요 간선도로와 대중교통 접근성이 우수해 직원 출퇴근과 고객 방문 동선이 모두 매끄럽습니다.`,
            demand: `인근 주거 단지와 업무·근린 배후 수요가 고루 형성되어 주중·주말 구분 없이 안정적인 유동인구를 유지하는 구역입니다.`,
            rentTrend: `합리적인 임대 조건 대비 실사용 효율과 주차 여건이 우수해 장기 임차 만족도가 높은 실속 상권입니다.`,
            saleTrend: `안정적인 임차 배후와 도로 접근성을 바탕으로 직접 사옥 활용 및 수익형 보유 가치 모두 견고한 입지입니다.`,
            bestFit: `병의원·학원·법인 사무실·생활 근린상가 및 실속형 건물 투자 전반에 고르게 잘 어울립니다.`
        };
    return entry;
}
window.getDeepDistrictReport = getDeepDistrictReport;

function parseAreaPyeongNumber(areaStr) {
    const s = String(areaStr || '').replace(/,/g, '');
    if (!s) return 0;
    const pm = s.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
    if (pm) return Math.round(parseFloat(pm[1]) * 100) / 100;
    const mm = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
    if (mm) return Math.round((parseFloat(mm[1]) / 3.3058) * 100) / 100;
    return 0;
}
window.parseAreaPyeongNumber = parseAreaPyeongNumber;

function getDeepDistrictReportByAddress(address, titleHint = '') {
    const raw = `${address || ''} ${titleHint || ''}`.trim();
    const mGu = raw.match(/(수성구|달서구|달성군|군위군|중구|동구|서구|남구|북구|경산시)/);
    const gu = mGu ? mGu[1] : '';
    const tokens = raw.match(/([가-힣]{1,6}(?:동[0-9]+가|로[0-9]+가|동|읍|면|리))(?![가-힣])/g) || [];
    const cleaned = tokens
        .map(t => t.trim())
        .filter(t => !/^(?:광역시|특별시|경상북도|경상남도|대구시|부동산|자동차|운동|공동|활동|노동|유동|변동|자동|수동|이동|행동)$/.test(t));
    const eup = cleaned.find(t => /(?:읍|면)$/.test(t)) || '';
    const dongExact = cleaned.find(t => /(?:동[0-9]+가|로[0-9]+가|동|리)$/.test(t)) || eup || '';
    const dongSearch = dongExact.replace(/[0-9]+가$/, '');
    const isGyeongsan = /경산|옥산동|정평동|중방동|중산동|사정동|임당|펜타힐즈/.test(raw);
    const locPrefix = isGyeongsan
        ? `경산 ${dongExact || ''}`.trim()
        : `대구 ${gu ? `${gu} ` : ''}${dongExact || ''}`.trim();
    const report = getDeepDistrictReport(dongExact, dongSearch, eup, gu || (isGyeongsan ? '경산시' : ''), locPrefix || '대구 핵심');
    return {
        ...report,
        dongExact,
        dongSearch,
        gu: gu || (isGyeongsan ? '경산시' : ''),
        areaLabel: [gu, dongExact].filter(Boolean).join(' ') || locPrefix || '핵심 상권'
    };
}
window.getDeepDistrictReportByAddress = getDeepDistrictReportByAddress;

// =========================================================================
// 📊 브리핑 전용 100% 팩트 기반 입지·매물 4축 분석 엔진 (과장·추측·층수모순 원천 차단)
// =========================================================================
const DAEGU_FACT_GEO_DB = {
    '범어동': {
        roads: '달구벌대로·동대구로, 대구도시철도 2호선 범어역·수성구청역 라인',
        surroundings: '대구지방법원·대구지방검찰청 법조타운, 수성구청, 범어네거리 금융·업무·의료 빌딩가 및 범어동 주거·학원 밀집 구역이 인접해 있습니다.'
    },
    '만촌동': {
        roads: '달구벌대로·청호로·화랑로, 대구도시철도 2호선 만촌역·담티역 라인',
        surroundings: '만촌네거리 상업·업무 밀집 구간, 만촌역 인근 주상복합 및 아파트 주거지, 수성구 학군(오성·경신·혜화·대륜 등) 및 생활·의료 시설이 형성되어 있습니다.'
    },
    '수성동1가': {
        roads: '달구벌대로·신천동로·신천대로, 2호선 대구은행역·3호선 수성시장역 인접',
        surroundings: '신천 수변 축, 수성동1가 대단지 아파트(신세계·롯데캐슬 등) 주거지 및 달구벌대로 업무·근린 상업시설이 인접해 있습니다.'
    },
    '수성동2가': {
        roads: '달구벌대로·들안로·명덕로, 2호선 대구은행역·3호선 수성시장역 인접',
        surroundings: '수성시장 일대 근린상권, 수성동 주거 단지 및 달구벌대로변 업무·병의원 시설이 분포한 구역입니다.'
    },
    '수성동3가': {
        roads: '달구벌대로·들안로·신천동로, 2호선 대구은행역·범어역 및 3호선 수성시장역 인접',
        surroundings: '수성네거리~범어네거리 사이 달구벌대로변 업무·금융·의료 빌딩가와 수성롯데캐슬 등 아파트 주거지가 인접해 있습니다.'
    },
    '수성동4가': {
        roads: '달구벌대로·신천동로·동대구로 접근, 2호선 대구은행역·범어역 및 1호선 신천역 인접',
        surroundings: '수성동4가 대단지 아파트 주거지와 달구벌대로·동대구로 업무·상업 축이 인접한 구역입니다.'
    },
    '황금동': {
        roads: '동대구로·청수로·들안로, 대구도시철도 3호선 황금역·어린이세상역 라인',
        surroundings: '황금네거리 중심 상업·의료 시설, 캐슬골드파크 등 대단지 아파트 주거지 및 들안길 외식 상권이 인접해 있습니다.'
    },
    '두산동': {
        roads: '동대구로·들안로·용학로, 대구도시철도 3호선 황금역·수성못역 인접',
        surroundings: '수성못 유원지, 들안길 먹거리타운, 두산오거리 상업·주상복합 단지가 인접해 있습니다.'
    },
    '중동': {
        roads: '청수로·신천동로·수성로, 3호선 수성구민운동장역·황금역 접근',
        surroundings: '수성구 중동 아파트·주택 주거지와 효성병원 등 의료·근린생활시설이 위치한 구역입니다.'
    },
    '상동': {
        roads: '신천동로·수성로·들안로 교차 구간',
        surroundings: '신천 수변, 수성못 북측 주거지 및 들안로변 근린상업시설이 인접해 있습니다.'
    },
    '지산동': {
        roads: '지범로·용학로, 대구도시철도 3호선 지산역·수성못역 라인',
        surroundings: '지산지구 대단지 아파트 주거지, 수성아트피아 및 지산네거리 근린·의료 상권이 형성되어 있습니다.'
    },
    '범물동': {
        roads: '지범로·용학로, 대구도시철도 3호선 범물역·용지역 라인',
        surroundings: '범물지구 아파트 대단지 주거 배후와 용지역 인근 근린·학원·의료 상권이 위치합니다.'
    },
    '신매동': {
        roads: '달구벌대로·고산로, 대구도시철도 2호선 신매역·고산역·사월역 라인',
        surroundings: '시지·신매광장 상업지구, 대단지 아파트 주거지 및 학원·병의원 밀집 구역이 형성되어 있습니다.'
    },
    '시지동': {
        roads: '달구벌대로·유니버시아드로, 2호선 고산역·신매역·사월역 인접',
        surroundings: '시지 주거 단지와 대구스타디움·수성알파시티 방향 생활 상권이 인접해 있습니다.'
    },
    '매호동': {
        roads: '달구벌대로·고산로, 2호선 신매역·고산역 라인',
        surroundings: '매호동 아파트 대단지 주거 배후와 신매광장·학원가 근린시설이 인접해 있습니다.'
    },
    '노변동': {
        roads: '달구벌대로·유니버시아드로, 2호선 신매역·고산역·수성알파시티역 인접',
        surroundings: '노변지구 아파트 주거 단지, 대구스타디움 및 수성알파시티 업무지구가 인접해 있습니다.'
    },
    '대흥동': {
        roads: '달구벌대로·유니버시아드로, 2호선 수성알파시티역·고산역 및 수성IC 인접',
        surroundings: '수성알파시티(SW·IT 업무지구), 대구스타디움, 대구미술관 및 롯데몰(예정지) 권역이 인접해 있습니다.'
    },
    '욱수동': {
        roads: '달구벌대로·욱수천로, 2호선 사월역·신매역 인접',
        surroundings: '시지 남측 아파트 주거지 및 근린생활시설이 위치한 구역입니다.'
    },
    '파동': {
        roads: '파동로·신천대로·앞산터널로 접근',
        surroundings: '파동 신규 아파트 단지 및 가창·수성못 연결 생활 상권이 인접해 있습니다.'
    },
    '동성로': {
        roads: '중앙대로·달구벌대로·국채보상로, 1·2호선 반월당역·1호선 중앙로역 라인',
        surroundings: '대구 중구 중심 상업지구(동성로), 백화점·금융·병의원·리테일 밀집 구역입니다.'
    },
    '삼덕동': {
        roads: '달구벌대로·공평로·동덕로, 2호선 경대병원역·반월당역 인접',
        surroundings: '경북대학교병원, 국채보상운동기념공원 및 삼덕동 상업·오피스·주거 혼합 구역이 위치합니다.'
    },
    '봉산동': {
        roads: '달구벌대로·중앙대로, 1·2호선 반월당역·2호선 경대병원역 인접',
        surroundings: '봉산문화거리, 반월당 업무·의료 지구 및 중구 주거·상업 혼합 구역입니다.'
    },
    '대봉동': {
        roads: '달구벌대로·대봉로·신천대로, 2호선 경대병원역·3호선 건들바위역·대봉교역 인접',
        surroundings: '김광석다시그리기길, 대봉동 웨딩·카페 상권 및 신축 주상복합 주거지가 인접해 있습니다.'
    },
    '남산동': {
        roads: '달구벌대로·명덕로, 1·3호선 명덕역·2·3호선 청라언덕역·1·2호선 반월당역 인접',
        surroundings: '남산동 대단지 신축 아파트 주거지 및 반월당·명덕 교차 업무·근린 구역입니다.'
    },
    '대신동': {
        roads: '달구벌대로·큰장로, 2·3호선 청라언덕역·3호선 서문시장역 인접',
        surroundings: '서문시장, 계명대학교 대구동산병원 및 대신동 아파트 주거지가 인접해 있습니다.'
    },
    '북성로': {
        roads: '태평로·중앙대로·서성로, 1호선 대구역·중앙로역 및 대구권 광역철도 대구역 인접',
        surroundings: '대구역 남측 도심 구간, 태평로 일대 신축 주상복합 단지 및 근대문화·공구골목 상업 구역이 위치합니다.'
    },
    '태평로': {
        roads: '태평로·중앙대로, 1호선 대구역·3호선 달성공원역 인접',
        surroundings: '대구역 인근 신축 주상복합 대단지 주거 배후 및 도심 업무·근린시설이 밀집해 있습니다.'
    },
    '신천동': {
        roads: '동대구로·국채보상로·신천대로, KTX 동대구역 및 1호선 동대구역·신천역 라인',
        surroundings: '동대구역 복합환승센터, 신세계백화점 대구점, 동대구 벤처밸리 업무지구 및 아파트 주거지가 인접해 있습니다.'
    },
    '신암동': {
        roads: '아양로·동북로·신암로, 1호선 동대구역·신천역·동구청역·아양교역 인접',
        surroundings: '동대구역 북측 신축 주거 단지, 파티마병원 및 평화시장 근린 구역이 위치합니다.'
    },
    '효목동': {
        roads: '화랑로·동촌로, 1호선 동구청역·아양교역 인접',
        surroundings: '동구청, 아양아트센터, 만촌·동대구 연결 주거 및 근린시설 구역입니다.'
    },
    '율하동': {
        roads: '안심로·범안로, 1호선 율하역·용계역 라인',
        surroundings: '율하지구 대단지 아파트 주거지, 율하체육공원 및 롯데아울렛 율하점이 인접해 있습니다.'
    },
    '봉무동': {
        roads: '팔공로·이시아강변로, 팔공산IC·북대구IC 접근',
        surroundings: '이시아폴리스 산업·업무·주거 복합단지 및 롯데아울렛 이시아폴리스점이 위치합니다.'
    },
    '각산동': {
        roads: '안심로·이노밸리로, 1호선 각산역·안심역 인접',
        surroundings: '대구신서혁신도시(공공기관·연구단지) 및 각산·신서 주거 단지가 인접해 있습니다.'
    },
    '감삼동': {
        roads: '달구벌대로·와룡로, 2호선 감삼역·죽전역 라인',
        surroundings: '죽전네거리~감삼역 일대 신축 주상복합 밀집 구역 및 달서구 업무·의료 상권이 형성되어 있습니다.'
    },
    '죽전동': {
        roads: '달구벌대로·와룡로, 2호선 죽전역 라인',
        surroundings: '죽전네거리 주상복합·업무 빌딩가, 대구의료원 및 서대구IC 접근 구역입니다.'
    },
    '용산동': {
        roads: '달구벌대로·용산로, 2호선 용산역 라인',
        surroundings: '대구지방법원 서부지원·서부지청, 용산지구 대단지 아파트 및 성서산업단지 인접 구역입니다.'
    },
    '이곡동': {
        roads: '달구벌대로·성서로, 2호선 이곡역·성서산업단지역 라인',
        surroundings: '성서산업단지 업무·제조 배후, 이곡동 아파트 주거지 및 이마트 성서점이 인접해 있습니다.'
    },
    '신당동': {
        roads: '달구벌대로·계대동문로, 2호선 계명대역·강창역 라인',
        surroundings: '계명대학교 성서캠퍼스, 계명대학교 동산병원 및 성서산업단지 배후가 인접해 있습니다.'
    },
    '상인동': {
        roads: '월배로·상인로·앞산순환로, 1호선 상인역·월배역 라인',
        surroundings: '상인네거리 중심 상업·의료·학원가, 롯데백화점 상인점 및 월배 대단지 아파트 주거지가 형성되어 있습니다.'
    },
    '진천동': {
        roads: '월배로·진천로, 1호선 진천역·월배역 라인',
        surroundings: '월배지구 대단지 아파트 주거 배후 및 진천네거리 생활·근린 상권이 위치합니다.'
    },
    '대곡동': {
        roads: '비슬로·화원옥포로, 1호선 대곡역·남대구IC 인접',
        surroundings: '대곡지구 아파트 주거지, 정부대구지방합동청사 및 대구수목원이 인접해 있습니다.'
    },
    '두류동': {
        roads: '달구벌대로·서대구로, 2호선 감삼역·두류역·내당역 라인',
        surroundings: '두류네거리 상업·의료 구역, 두류공원·이월드 및 신청사 예정지 권역이 인접해 있습니다.'
    },
    '침산동': {
        roads: '침산로·신천대로·노원로, 북대구IC 접근',
        surroundings: '침산동 대단지 아파트 주거지, 대구삼성창조캠퍼스, 이마트 칠성점 및 북구 업무·상업 구역입니다.'
    },
    '칠성동': {
        roads: '태평로·신천대로·침산로, 1호선 칠성시장역·대구역 인접',
        surroundings: '칠성시장, 대구오페라하우스, 삼성창조캠퍼스 및 신축 주거 단지가 인접해 있습니다.'
    },
    '복현동': {
        roads: '공항로·동북로·대학로, 복현오거리 교차 구역',
        surroundings: '경북대학교·영진전문대학교 대학가 및 복현동 주거·근린 상권이 위치합니다.'
    },
    '동천동': {
        roads: '칠곡중앙대로·동천로, 3호선 팔거역·동천역 라인',
        surroundings: '칠곡3지구 중심 상업지구, 대단지 아파트 주거지 및 병의원·학원 밀집 구역입니다.'
    },
    '대명동': {
        roads: '대명로·앞산순환로·중앙대로, 1호선 안지랑역·현충로역·영대병원역·교대역·대명역 라인',
        surroundings: '영남대학교병원, 대구교육대학교, 계명대 대명캠퍼스 및 남구 주거·상업 구역이 인접해 있습니다.'
    },
    '봉덕동': {
        roads: '신천대로·앞산순환로·이천로, 3호선 건들바위역·대봉교역 접근',
        surroundings: '봉덕시장, 남구청, 캠프워커 인접 주거지 및 신축 아파트 단지가 위치합니다.'
    },
    '내당동': {
        roads: '달구벌대로·서대구로, 2호선 내당역·반고개역·두류역 라인',
        surroundings: '서구·달서구 경계 주거지, 반고개·두류네거리 근린·의료 상권이 인접해 있습니다.'
    },
    '평리동': {
        roads: '서대구로·국채보상로·와룡로, 서대구역·서대구IC 인접',
        surroundings: '평리뉴타운 신축 대단지 아파트, 서구청 및 서대구역세권 개발 구역이 인접해 있습니다.'
    },
    '중산동': {
        roads: '달구벌대로·삼성현로, 2호선 정평역·사월역 인접',
        surroundings: '경산 펜타힐즈 대단지 아파트, 중산호수공원, 이마트 경산점 및 수성구 경계 생활권입니다.'
    },
    '옥산동': {
        roads: '경산로·성암로, 2호선 정평역·경산역 인접',
        surroundings: '옥산지구 주거 단지 및 경산 서측 근린·학원 상권이 형성되어 있습니다.'
    },
    '정평동': {
        roads: '대학로·달구벌대로, 2호선 정평역 라인',
        surroundings: '정평역 역세권 주거 단지 및 남천 수변·근린 상권이 인접해 있습니다.'
    },
    '임당동': {
        roads: '대학로·삼성현로, 2호선 임당역 라인',
        surroundings: '임당역 역세권, 대임지구(조성 중) 및 영남대·경산 중심 생활권이 인접해 있습니다.'
    },
    '덕산동': {
        roads: '달구벌대로·중앙대로, 1·2호선 환승 반월당역 초인접',
        surroundings: '반월당네거리 금융·업무 중심지, 더현대 대구·동아쇼핑 및 동성로 핵심 상업지구가 바로 인접해 있습니다.'
    },
    '계산동': {
        roads: '달구벌대로·서성로, 1·2호선 반월당역·2·3호선 청라언덕역 인접',
        surroundings: '계산오거리 업무·의료 빌딩가, 현대백화점·약령시 및 중구 중심 상권이 인접해 있습니다.'
    },
    '동인동': {
        roads: '국채보상로·동덕로·태평로, 1호선 칠성시장역·중앙로역·2호선 경대병원역 접근',
        surroundings: '대구시청 동인청사, 국채보상운동기념공원 및 중구 업무·주거 혼합 구역이 위치합니다.'
    },
    '공평동': {
        roads: '국채보상로·공평로·중앙대로, 1호선 중앙로역·2호선 경대병원역 인접',
        surroundings: '동성로·국채보상운동기념공원 인접 중구 중심 상업·업무 구역입니다.'
    },
    '남일동': {
        roads: '중앙대로·달구벌대로, 1호선 중앙로역·1·2호선 반월당역 인접',
        surroundings: '중앙로역~반월당역 사이 동성로 핵심 상업·금융·의료 밀집 구역입니다.'
    },
    '서성로': {
        roads: '태평로·서성로·국채보상로, 1호선 중앙로역·대구역·3호선 달성공원역 인접',
        surroundings: '대구역 남측 도심 업무지 및 신축 주상복합 주거 단지가 인접해 있습니다.'
    },
    '수창동': {
        roads: '태평로·달성로, 3호선 달성공원역·1호선 대구역 인접',
        surroundings: '대구예술발전소, 대구역·태평로 일대 신축 주상복합 대단지 주거 배후가 인접해 있습니다.'
    },
    '산격동': {
        roads: '유통단지로·호국로·신천대로, 북대구IC 접근',
        surroundings: '대구시청 산격청사, 엑스코(EXCO)·유통단지 및 경북대학교 북문 권역이 인접해 있습니다.'
    },
    '대현동': {
        roads: '신천대로·동북로, 1호선 칠성시장역·신천역 접근',
        surroundings: '경북대학교 인접 주거·대학가 및 신천동·칠성동 연결 생활 상권이 형성되어 있습니다.'
    },
    '구암동': {
        roads: '칠곡중앙대로·구암로, 3호선 구암역·칠곡운암역 라인',
        surroundings: '칠곡2·3지구 대단지 아파트 주거 배후 및 구암역 근린·의료·학원 상권이 형성되어 있습니다.'
    },
    '태전동': {
        roads: '칠곡중앙대로·학정로, 3호선 태전역·구암역·매천역 라인',
        surroundings: '대구보건대학교·대구과학대학교 인근 대학가 및 칠곡 진입부 주거·근린 구역입니다.'
    },
    '매천동': {
        roads: '칠곡중앙대로·매천로, 3호선 매천역·매천시장역 라인',
        surroundings: '대구농수산물도매시장, 매천지구 아파트 주거지 및 북구 유통·근린 구역이 인접해 있습니다.'
    },
    '월성동': {
        roads: '조암로·월배로·유천IC, 1호선 상인역·월배역 접근',
        surroundings: '월성지구 신축 대단지 아파트 주거 배후, 학원·병의원 중심 상권 및 CGV·근린시설이 밀집해 있습니다.'
    },
    '본리동': {
        roads: '구마로·와룡로·남대구IC, 본리네거리 교차 구간',
        surroundings: '본리네거리 중심 상업·의료 구역 및 달서구 본리·죽전 연결 대단지 주거 배후가 위치합니다.'
    },
    '장기동': {
        roads: '와룡로·장기로·달구벌대로, 남대구IC·서대구IC 및 2호선 용산역 접근',
        surroundings: '장기동 먹거리·근린 상권, 성서·용산 주거 배후 및 달서구 업무·상업 구역이 인접해 있습니다.'
    },
    '호산동': {
        roads: '달구벌대로·성서공단로, 2호선 계명대역·강창역 접근',
        surroundings: '성서산업단지 서측 업무·제조 배후 및 계명대·강창 생활권이 인접해 있습니다.'
    },
    '성당동': {
        roads: '월배로·성당로·달구벌대로, 1호선 서부정류장역·2호선 두류역 인접',
        surroundings: '두류공원, 서부정류장 관문 상권 및 달서구·남구 경계 대단지 주거지가 인접해 있습니다.'
    },
    '이천동': {
        roads: '이천로·명덕로·신천대로, 3호선 건들바위역·대봉교역 인접',
        surroundings: '신천 수변 축, 건들바위·대봉교역 인접 신축 아파트 주거지 및 고미술거리·근린 상권이 위치합니다.'
    },
    '신서동': {
        roads: '안심로·이노밸리로·첨단로, 1호선 안심역·각산역 인접',
        surroundings: '대구신서혁신도시(공공기관·첨단의료복합단지) 및 대단지 주거 배후가 형성되어 있습니다.'
    },
    '방촌동': {
        roads: '동촌로·화랑로, 1호선 방촌역·해안역 라인',
        surroundings: '방촌시장, 대구국제공항 인접 주거지 및 동촌로변 근린 상권이 위치합니다.'
    },
    '동촌동': {
        roads: '동촌로·효동로, 1호선 동촌역·아양교역 인접',
        surroundings: '동촌유원지·금호강 수변 축 및 동구 주거·근린 상권이 인접해 있습니다.'
    },
    '사월동': {
        roads: '달구벌대로·고산로, 2호선 사월역·신매역 라인',
        surroundings: '수성구 사월역 역세권 대단지 아파트 주거 배후 및 시지·경산 연결 상권이 인접해 있습니다.'
    },
    '백천동': {
        roads: '삼성현로·원효로, 경산 남측 주거 간선축',
        surroundings: '백천지구 대단지 아파트 주거 배후 및 근린·학원·의료 상권이 형성되어 있습니다.'
    },
    '계양동': {
        roads: '대학로·경산로, 2호선 임당역·영남대역 접근',
        surroundings: '경산시청·남매지 인근 주거 및 생활·근린 상권이 위치합니다.'
    },
    '화원읍': {
        roads: '비슬로·화원IC, 1호선 화원역·설화명곡역 라인',
        surroundings: '화원역·설화명곡역 역세권 대단지 주거 배후 및 달성군 북측 중심 상권이 형성되어 있습니다.'
    },
    '다사읍': {
        roads: '달구벌대로·다사로, 2호선 대실역·다사역·문양역 라인',
        surroundings: '죽곡·대실역 대단지 아파트 주거 배후 및 성서·세천 연결 근린·학원 상권이 밀집해 있습니다.'
    },
    '하양읍': {
        roads: '대경로·하양로, 1호선 하양역·부호역 라인',
        surroundings: '대구가톨릭대·경일대·호산대 대학가 및 하양택지지구 주거·상업 배후가 위치합니다.'
    },
    '유가읍': {
        roads: '테크노대로·비슬로, 현풍IC·북현풍IC 접근',
        surroundings: '대구테크노폴리스 중심 상업·연구지구 및 대규모 신축 아파트 주거 배후가 형성되어 있습니다.'
    },
    '현풍읍': {
        roads: '비슬로·테크노대로, 현풍IC 접근',
        surroundings: '대구테크노폴리스·대구국가산업단지 인접 주거 및 생활 상권이 형성되어 있습니다.'
    }
};

const DAEGU_FACT_GU_FALLBACK = {
    '수성구': { roads: '달구벌대로·동대구로·신천동로 및 도시철도 2·3호선 권역', surroundings: '수성구 주거·업무·교육·의료 시설이 분포한 구역입니다.' },
    '중구': { roads: '달구벌대로·중앙대로·태평로 및 도시철도 1·2·3호선 환승 권역', surroundings: '대구 도심 중심 상업·업무·의료 및 신축 주상복합 밀집 구역입니다.' },
    '동구': { roads: '동대구로·화랑로·안심로, KTX 동대구역 및 도시철도 1호선 권역', surroundings: '동대구역세권·신서혁신도시·이시아폴리스 등 업무·주거 구역이 분포합니다.' },
    '서구': { roads: '달구벌대로·서대구로·와룡로, KTX 서대구역 및 도시철도 2호선 권역', surroundings: '평리뉴타운 주거 단지, 서대구역세권 및 산업·유통 시설이 분포합니다.' },
    '남구': { roads: '대명로·앞산순환로·신천대로 및 도시철도 1·3호선 권역', surroundings: '대학병원·교육기관 및 대명·봉덕동 주거·근린 상권이 형성되어 있습니다.' },
    '북구': { roads: '침산로·칠곡중앙대로·신천대로 및 도시철도 3호선 권역', surroundings: '침산·칠곡3지구 주거·상업지 및 대학·산업 배후가 분포합니다.' },
    '달서구': { roads: '달구벌대로·월배로·와룡로 및 도시철도 1·2호선 권역', surroundings: '상인·월배·죽전·성서 대단지 주거지 및 산업·업무 배후가 분포합니다.' },
    '달성군': { roads: '비슬로·테크노대로·달성중앙로 및 도시철도 1·2호선·현풍/화원IC 권역', surroundings: '다사·화원·옥포·테크노폴리스·국가산단 주거 및 산업 배후가 위치합니다.' },
    '군위군': { roads: '중앙고속도로 군위IC·국도 5호선·28호선 권역', surroundings: '대구광역시 군위군 행정·생활권 및 공항 배후 권역입니다.' },
    '경산시': { roads: '달구벌대로·대학로·경산로 및 도시철도 2호선(정평·임당·영남대역) 권역', surroundings: '펜타힐즈·중산·옥산·임당 주거지 및 대학가 배후가 형성되어 있습니다.' }
};

// 대형 행정동 내 실제 핀 위치(최인접 역·좌표)에 맞춘 정밀 세부 권역 판별
function resolveSubZoneGeoFact(dongExact, dongBase, effGu, transit, coords) {
    const base = DAEGU_FACT_GEO_DB[dongExact]
        || DAEGU_FACT_GEO_DB[dongBase]
        || DAEGU_FACT_GU_FALLBACK[effGu]
        || {
            roads: `${[effGu, dongExact].filter(Boolean).join(' ') || '해당 지역'} 주요 간선도로 인접 구간`,
            surroundings: `${[effGu, dongExact].filter(Boolean).join(' ') || '해당 지역'} 인근 주거·상업·업무 배후가 분포한 구역입니다.`
        };

    const st0 = transit && Array.isArray(transit.stations) && transit.stations[0] ? transit.stations[0].shortName : '';
    const lat = Array.isArray(coords) ? Number(coords[0]) : NaN;
    const lng = Array.isArray(coords) ? Number(coords[1]) : NaN;

    if (dongBase === '범어동') {
        if (st0 === '수성구청역' || st0 === '만촌역' || (!isNaN(lng) && lng >= 128.631)) {
            return {
                roads: '달구벌대로·범어로, 대구도시철도 2호선 수성구청역·만촌역 라인',
                surroundings: '수성구청역~만촌역 달구벌대로변 핵심 학원·교육 밀집 구역, 수성구청 및 범어·만촌 대단지 아파트 주거 배후가 바로 인접해 있습니다.'
            };
        }
        return {
            roads: '달구벌대로·동대구로, 대구도시철도 2호선 범어역 라인',
            surroundings: '범어네거리 금융·업무·의료 빌딩가, 대구지방법원·대구지방검찰청 법조타운 및 범어동 핵심 주거·상업 권역이 인접해 있습니다.'
        };
    }
    if (dongBase === '만촌동') {
        if (st0 === '담티역' || (!isNaN(lng) && lng >= 128.650)) {
            return {
                roads: '달구벌대로·만촌로, 대구도시철도 2호선 담티역·만촌역 라인',
                surroundings: '담티역 역세권 주거·근린 상권 및 대륜·혜화·소선여중 등 수성구 학군 배후가 인접해 있습니다.'
            };
        }
        return {
            roads: '달구벌대로·청호로, 대구도시철도 2호선 만촌역·수성구청역 라인',
            surroundings: '만촌네거리~수성구청역 달구벌대로변 학원·의료·업무 밀집 축, 만촌역 주상복합 및 수성구 핵심 학군(오성·경신·혜화·대륜 등) 주거 배후가 형성되어 있습니다.'
        };
    }
    if (dongBase === '황금동') {
        if (st0 === '어린이세상역' || st0 === '수성구민운동장역' || (!isNaN(lat) && lat >= 35.842)) {
            return {
                roads: '동대구로·청수로, 대구도시철도 3호선 어린이세상역·수성구민운동장역 라인',
                surroundings: '어린이세상역~황금네거리 북측 동대구로변 의료·업무·학원 축과 캐슬골드파크 등 대단지 아파트 주거 배후가 인접해 있습니다.'
            };
        }
        return {
            roads: '동대구로·청수로·들안로, 대구도시철도 3호선 황금역 라인',
            surroundings: '황금네거리 중심 상업·의료 시설, 캐슬골드파크 대단지 주거지 및 들안길 외식 상권이 인접해 있습니다.'
        };
    }
    if (dongBase === '중동' && (st0 === '수성시장역' || st0 === '대봉교역')) {
        return {
            roads: '들안로·명덕로·신천동로, 대구도시철도 3호선 수성시장역·대봉교역 접근',
            surroundings: '수성시장역·들안길 북측 주거·근린 상권과 효성병원 등 의료·생활 인프라가 인접해 있습니다.'
        };
    }
    if (dongBase === '남산동' && st0 === '반월당역') {
        const w0 = transit && transit.stations[0] ? transit.stations[0].walkMinutes : 99;
        return {
            roads: w0 <= 2
                ? '달구벌대로·중앙대로, 1·2호선 환승 반월당역 초인접'
                : '달구벌대로·중앙대로, 1·2호선 반월당역·2·3호선 청라언덕역 도보권',
            surroundings: '반월당네거리 핵심 금융·업무·상업 지구(더현대 대구·동아쇼핑), 동성로 상권 및 남산동 신축 대단지 주거 배후가 인접해 있습니다.'
        };
    }
    if (dongBase === '신천동' && st0 === '신천역') {
        return {
            roads: '국채보상로·신천대로·송라로, 1호선 신천역·동대구역 인접',
            surroundings: '신천역 역세권 대단지 주거 배후, 신천 수변 축 및 동대구로 업무지구 접근 구역입니다.'
        };
    }
    return base;
}

function findNearbyDaeguTransitFacts(coords) {
    if (!Array.isArray(coords) || coords.length < 2) return { stations: [], landmark: null };
    const lat = Number(coords[0]);
    const lng = Number(coords[1]);
    if (isNaN(lat) || isNaN(lng) || isDummyDefaultCoordinate(coords)) return { stations: [], landmark: null };

    const toRad = (deg) => (deg * Math.PI) / 180;
    const calcDistM = (tLat, tLng) => {
        const dLat = toRad(tLat - lat);
        const dLng = toRad(tLng - lng);
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(toRad(lat)) * Math.cos(toRad(tLat)) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    };

    const scoredStations = DAEGU_METRO_STATIONS_EXACT.map(st => {
        const centerM = calcDistM(st.lat, st.lng);
        const exitRadius = Number(st.exitRadius) || 45;
        // 지하철 역사 출구 폭(중심점 대비 최인접 출구 반경) 보정 + 한국 부동산·네이버지도 표준 도보 80m/분 적용
        const exitM = Math.max(20, centerM - exitRadius);
        const roundedExitM = Math.max(20, Math.round(exitM / 10) * 10);
        const walkMinutes = roundedExitM <= 135 ? 1 : Math.max(1, Math.round(roundedExitM / 80));
        return {
            ...st,
            name: `${st.line} ${st.shortName}`,
            distanceMeters: centerM,
            exitDistanceMeters: roundedExitM,
            walkMinutes
        };
    }).sort((a, b) => a.distanceMeters - b.distanceMeters);

    const stations = [];
    for (const st of scoredStations) {
        if (st.distanceMeters > 1500) break;
        stations.push(st);
        if (stations.length >= 2) break;
    }

    const scoredHubs = DAEGU_HUB_LANDMARKS.map(lm => ({
        ...lm,
        distanceMeters: calcDistM(lm.lat, lm.lng)
    })).sort((a, b) => a.distanceMeters - b.distanceMeters);
    const landmark = scoredHubs.find(lm => lm.distanceMeters <= 350) || null;

    return { stations, landmark };
}
window.findNearbyDaeguTransitFacts = findNearbyDaeguTransitFacts;

function parseAreaSqmAndPyeong(areaStr) {
    const s = String(areaStr || '').replace(/,/g, '').trim();
    if (!s) return { sqm: 0, pyeong: 0 };
    const mSqm = s.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
    const mPy = s.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
    let sqm = mSqm ? parseFloat(mSqm[1]) : 0;
    let pyeong = mPy ? parseFloat(mPy[1]) : 0;
    if (sqm > 0 && !pyeong) pyeong = Math.round((sqm / 3.3058) * 100) / 100;
    else if (pyeong > 0 && !sqm) sqm = Math.round((pyeong * 3.3058) * 100) / 100;
    else if (!sqm && !pyeong) {
        const bare = s.match(/^([0-9]+(?:\.[0-9]+)?)$/);
        if (bare) {
            sqm = parseFloat(bare[1]);
            pyeong = Math.round((sqm / 3.3058) * 100) / 100;
        }
    }
    return {
        sqm: Math.round(sqm * 100) / 100,
        pyeong: Math.round(pyeong * 100) / 100
    };
}
window.parseAreaSqmAndPyeong = parseAreaSqmAndPyeong;

function computeBuildingSummaryMetrics(item) {
    const bs = (item && item.buildingSpec && typeof item.buildingSpec === 'object') ? item.buildingSpec : {};
    const rows = Array.isArray(item && item.floorRows) ? item.floorRows : [];
    const saleP = Number(item && item.salePrice) || 0;
    const rentVal = Number(item && item.rent) || 0;
    const maintVal = Number(item && item.managementFee) || 0;
    const isSaleItem = Boolean(item && (item.tradeType === 'sale' || (saleP > 0 && rentVal === 0)));

    const exclusive = parseAreaSqmAndPyeong(bs.exclusiveArea);
    const supply = parseAreaSqmAndPyeong(bs.supplyArea);
    const land = parseAreaSqmAndPyeong(bs.landArea);
    const bldg = parseAreaSqmAndPyeong(bs.buildingArea);
    const gross = parseAreaSqmAndPyeong(bs.grossFloorArea);

    const exclusiveRatio = (exclusive.sqm > 0 && supply.sqm > 0 && supply.sqm >= exclusive.sqm)
        ? Math.round((exclusive.sqm / supply.sqm) * 1000) / 10
        : 0;
    const calcBcr = (land.sqm > 0 && bldg.sqm > 0) ? Math.round((bldg.sqm / land.sqm) * 1000) / 10 : 0;
    const calcGrossRatio = (land.sqm > 0 && gross.sqm > 0) ? Math.round((gross.sqm / land.sqm) * 1000) / 10 : 0;
    const salePerLandPyeong = (saleP > 0 && land.pyeong > 0) ? Math.round(saleP / land.pyeong) : 0;
    const salePerGrossPyeong = (saleP > 0 && gross.pyeong > 0) ? Math.round(saleP / gross.pyeong) : 0;
    const salePerExclusivePyeong = (isSaleItem && saleP > 0 && exclusive.pyeong > 0) ? Math.round(saleP / exclusive.pyeong) : 0;
    const rentPerExclusivePyeong = (!isSaleItem && rentVal > 0 && exclusive.pyeong > 0)
        ? Math.round((rentVal / exclusive.pyeong) * 10) / 10
        : 0;
    const maintPerExclusivePyeong = (maintVal > 0 && exclusive.pyeong > 0)
        ? Math.round((maintVal / exclusive.pyeong) * 10) / 10
        : 0;

    let totalSqm = 0, totalPyeong = 0, totalDeposit = 0, totalRent = 0, totalMaint = 0;
    let validRows = 0;
    for (const r of rows) {
        if (!r || typeof r !== 'object') continue;
        const hasAnyText = Boolean(String(r.floor || '').trim() || String(r.use || '').trim() || String(r.area || '').trim() || String(r.note || '').trim() || Number(r.deposit) || Number(r.rent) || Number(r.maint));
        if (!hasAnyText) continue;
        validRows++;
        const a = parseAreaSqmAndPyeong(r.area);
        totalSqm += a.sqm;
        totalPyeong += a.pyeong;
        totalDeposit += Number(r.deposit) || 0;
        totalRent += Number(r.rent) || 0;
        totalMaint += Number(r.maint) || 0;
    }

    const hasSpecData = Object.values(bs).some(v => String(v || '').trim().length > 0);
    const hasBuildingSpec = Boolean(item && (item.isBuilding || hasSpecData || validRows > 0));

    // Distinguish true whole-building sales/leases from single-floor/unit listings that attach architectural ledger specs
    const curFloorRaw = String((item && item.currentFloor) || '').trim();
    const floorRaw = String((item && item.floor) || '').trim();
    const primaryFloor = (curFloorRaw && curFloorRaw !== '-') ? curFloorRaw : (floorRaw.split('/')[0] || '').trim();
    const titleRaw = String((item && item.title) || '').trim();
    const areaRaw = String((item && item.area) || '').trim();
    const hasExclusiveUnitArea = Boolean(
        exclusive.sqm > 0 ||
        supply.sqm > 0 ||
        (/전용|공급|계약/.test(areaRaw) && !/대지|연면적/.test(areaRaw))
    );
    const isRangeFromFirst = /(?:지하\s*\d+\s*층?\s*[~～-]\s*지상\s*\d+\s*층|(?:지상\s*)?1\s*[~～-]\s*(?:지상\s*)?[2-9]\d*\s*층)/.test(primaryFloor);
    const hasExplicitWhole = /통건물|통임대|전층|단독건물|건물\s*전체|사옥\s*통|꼬마빌딩|빌딩\s*매매|건물\s*매매/.test(`${primaryFloor} ${titleRaw}`)
        || (isRangeFromFirst && !hasExclusiveUnitArea);
    const hasSingleFloorLabel = !hasExplicitWhole && /(?:지상|지하|B)?\s*\d+\s*층|\d+\s*호(?:실)?/i.test(primaryFloor);
    const hasWholeBuildingSpecs = Boolean(land.sqm > 0 || bldg.sqm > 0 || gross.sqm > 0 || validRows > 0);

    const isWholeBuilding = Boolean(
        hasBuildingSpec && (
            hasExplicitWhole ||
            (!hasSingleFloorLabel && !hasExclusiveUnitArea && (Boolean(item && item.isBuilding) || hasWholeBuildingSpecs))
        )
    );

    return {
        isWholeBuilding,
        hasBuildingSpec,
        hasSpecData,
        exclusive,
        supply,
        land,
        bldg,
        gross,
        exclusiveRatio,
        calcBcr,
        calcGrossRatio,
        salePerLandPyeong,
        salePerGrossPyeong,
        salePerExclusivePyeong,
        rentPerExclusivePyeong,
        maintPerExclusivePyeong,
        floorTotals: {
            count: validRows,
            totalSqm: Math.round(totalSqm * 100) / 100,
            totalPyeong: Math.round(totalPyeong * 100) / 100,
            totalDeposit: Math.round(totalDeposit * 10) / 10,
            totalRent: Math.round(totalRent * 10) / 10,
            totalMaint: Math.round(totalMaint * 10) / 10,
            hasAnyMoney: (totalDeposit > 0 || totalRent > 0 || totalMaint > 0)
        }
    };
}
window.computeBuildingSummaryMetrics = computeBuildingSummaryMetrics;

function parseBriefingFloorFact(item) {
    const curRaw = String((item && item.currentFloor) || '').trim();
    const floorRaw = String((item && item.floor) || '').trim();
    const titleRaw = String((item && item.title) || '').trim();
    const primary = (curRaw && curRaw !== '-') ? curRaw : (floorRaw.split('/')[0] || '').trim();
    const combined = `${primary} ${titleRaw}`;
    const bMetrics = computeBuildingSummaryMetrics(item);

    if (bMetrics.isWholeBuilding || /통건물|통임대|전층|단독건물|건물\s*전체|사옥\s*통|1\s*[~-]\s*[2-9]\s*층/.test(combined)) {
        return { tier: 'whole', floorNum: 0, label: primary && primary !== '-' ? primary : '전층 (통건물)' };
    }
    if (/(?:지하|B)\s*\d+/i.test(primary) && !/지상/.test(primary)) {
        return { tier: 'basement', floorNum: -1, label: primary };
    }
    const mFloor = primary.match(/(?:지상\s*)?(\d+)\s*층/);
    if (mFloor) {
        const n = parseInt(mFloor[1], 10);
        if (n === 1) return { tier: '1f', floorNum: 1, label: primary };
        if (n === 2 || n === 3) return { tier: 'low', floorNum: n, label: primary };
        if (n >= 4 && n <= 7) return { tier: 'mid', floorNum: n, label: primary };
        if (n >= 8) return { tier: 'high', floorNum: n, label: primary };
    }
    return { tier: 'unknown', floorNum: 0, label: primary || '' };
}
window.parseBriefingFloorFact = parseBriefingFloorFact;

function fmtBriefingManwonFact(val) {
    const n = Number(val) || 0;
    if (n <= 0) return '0원';
    const eok = Math.floor(n / 10000);
    const rem = Math.round((n % 10000) * 10) / 10;
    if (eok > 0 && rem > 0) return `${eok}억 ${rem.toLocaleString()}만원`;
    if (eok > 0) return `${eok}억원`;
    return `${(Math.round(n * 10) / 10).toLocaleString()}만원`;
}

function fmtBriefingNumFact(val, maxDec = 2) {
    const n = Number(val) || 0;
    if (!n) return '0';
    const factor = Math.pow(10, maxDec);
    const rounded = Math.round(n * factor) / factor;
    return rounded.toLocaleString('ko-KR', { maximumFractionDigits: maxDec });
}

function formatBriefingAreaFact(rawStr, prefix = '') {
    const s = String(rawStr || '').trim();
    if (!s || s === '-') return '';
    // 복합 표기: "전용 약 34.55평 (공급 43.6평)"
    if (!prefix) {
        const mDual = s.match(/전용[^()]*?([0-9]+(?:\.[0-9]+)?)\s*평[^공급]*공급[^()]*?([0-9]+(?:\.[0-9]+)?)\s*평/);
        if (mDual) {
            const exPy = parseFloat(mDual[1]);
            const supPy = parseFloat(mDual[2]);
            const exSqm = Math.round(exPy * 3.3058 * 10) / 10;
            const supSqm = Math.round(supPy * 3.3058 * 10) / 10;
            return `전용 약 ${fmtBriefingNumFact(exSqm, 1)}㎡(약 ${fmtBriefingNumFact(exPy, 2)}평) / 공급 약 ${fmtBriefingNumFact(supSqm, 1)}㎡(약 ${fmtBriefingNumFact(supPy, 2)}평)`;
        }
    }
    const parsed = parseAreaSqmAndPyeong(s);
    if (parsed.sqm <= 0 && parsed.pyeong <= 0) return `${prefix}${s}`;
    const effPrefix = prefix || (/전용/.test(s) ? '전용 ' : (/공급/.test(s) ? '공급 ' : ''));
    const hasExplicitSqm = /(?:㎡|m2|m²)/i.test(s) || /^[0-9,]+(?:\.[0-9]+)?$/.test(s);
    if (hasExplicitSqm) {
        return `${effPrefix}${fmtBriefingNumFact(parsed.sqm, 2)}㎡(약 ${fmtBriefingNumFact(parsed.pyeong, 2)}평)`;
    }
    const approxSqm = Math.round(parsed.pyeong * 3.3058 * 10) / 10;
    return `${effPrefix}약 ${fmtBriefingNumFact(approxSqm, 1)}㎡(약 ${fmtBriefingNumFact(parsed.pyeong, 2)}평)`;
}

function cleanFacilityFactText(raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const mParen = s.match(/^(?:x|X|없음|무|-|0대?)\s*\(([^)]+)\)\s*$/);
    if (mParen) return `대장상 미기재(${mParen[1].trim()})`;
    if (/^(?:x|X|-)$/.test(s)) return '미기재(현장 확인 필요)';
    return s;
}

function formatDirectionFactText(raw) {
    const s = String(raw || '').trim();
    if (!s || s === '-') return '';
    return /기준/.test(s) ? s : `${s}(주출입구 기준)`;
}

function buildFactBasedBriefingReport(item, opts = {}) {
    if (!item) return null;
    const rawAddr = String(item.address || '').trim();
    const rawTitle = String(item.title || '').trim();
    const raw = `${rawAddr} ${rawTitle}`;
    const mGu = raw.match(/(수성구|달서구|달성군|군위군|중구|동구|서구|남구|북구|경산시)/);
    const gu = mGu ? mGu[1] : '';
    const tokens = raw.match(/([가-힣]{1,6}(?:동[0-9]+가|로[0-9]+가|동|읍|면|리))(?![가-힣])/g) || [];
    const cleaned = tokens
        .map(t => t.trim())
        .filter(t => !/^(?:광역시|특별시|경상북도|경상남도|대구시|부동산|자동차|운동|공동|활동|노동|유동|변동|자동|수동|이동|행동)$/.test(t));
    const dongExact = cleaned.find(t => /(?:동[0-9]+가|로[0-9]+가|동|읍|면|리)$/.test(t)) || '';
    const dongBase = dongExact.replace(/[0-9]+가$/, '');
    const isGyeongsan = /경산|옥산동|정평동|중방동|중산동|사정동|임당|펜타힐즈|백천동|계양동|하양읍/.test(raw);
    const effGu = gu || (isGyeongsan ? '경산시' : '');

    // 1) 좌표 기반 최인접 지하철역(출구 보정 + 80m/분) 및 핵심 거점 우선 산출
    const transit = findNearbyDaeguTransitFacts(item.coordinates);
    // 2) 대형 행정동 내 실제 핀 위치·최인접 역 기준 정밀 세부 권역 매핑
    const geoFact = resolveSubZoneGeoFact(dongExact, dongBase, effGu, transit, item.coordinates);

    const bMetrics = computeBuildingSummaryMetrics(item);
    const bs = (item.buildingSpec && typeof item.buildingSpec === 'object') ? item.buildingSpec : {};
    const floorInfo = parseBriefingFloorFact(item);
    const rawItemAreaStr = String(item.area || '').trim();
    const isItemAreaPlaceholder = !rawItemAreaStr || rawItemAreaStr === '-' || rawItemAreaStr.includes('아래 기재');
    const areaPy = (!bMetrics.isWholeBuilding && bMetrics.exclusive.pyeong > 0)
        ? bMetrics.exclusive.pyeong
        : (parseAreaPyeongNumber(item.area) || bMetrics.exclusive.pyeong || 0);
    const hasExplicitExclusive = Boolean(bMetrics.exclusive.pyeong > 0 || /전용/.test(rawItemAreaStr));
    const fallbackUnitArea = [
        bMetrics.exclusive.sqm > 0 ? `전용 ${fmtBriefingNumFact(bMetrics.exclusive.sqm, 2)}㎡(약 ${fmtBriefingNumFact(bMetrics.exclusive.pyeong, 2)}평)` : '',
        bMetrics.supply.sqm > 0 ? `공급 ${fmtBriefingNumFact(bMetrics.supply.sqm, 2)}㎡(약 ${fmtBriefingNumFact(bMetrics.supply.pyeong, 2)}평)` : ''
    ].filter(Boolean).join(' / ');
    const areaStr = (!isItemAreaPlaceholder ? rawItemAreaStr : '') || fallbackUnitArea || (areaPy > 0 ? `약 ${areaPy}평` : '면적 확인 필요');
    const isSale = item.tradeType === 'sale';
    const saleP = Number(item.salePrice) || 0;
    const dep = Number(item.deposit) || 0;
    const rent = Number(item.rent) || 0;
    const maint = Number(item.managementFee) || 0;
    const prem = Number(item.premium) || 0;
    const premText = String(item.premiumText || '').trim();
    const badges = Array.isArray(item.badges) ? item.badges.filter(Boolean) : [];
    const cFloor = (item.currentFloor && item.currentFloor !== '-') ? item.currentFloor : (floorInfo.label || '-');
    const tFloor = (item.totalFloor && item.totalFloor !== '-') ? item.totalFloor : '';

    // Header badge: 행정구역 + 최인접 역 도보 분 + 층수·면적(㎡ 병기)
    const st0 = transit.stations[0] || null;
    const primaryStationLabel = st0
        ? (st0.walkMinutes <= 5 ? `${st0.shortName} 도보 ${st0.walkMinutes}분` : `${st0.shortName} 인근`)
        : (transit.landmark ? `${transit.landmark.shortName} 인근` : '');
    const zoneAreaSqm = bMetrics.exclusive.sqm > 0
        ? fmtBriefingNumFact(bMetrics.exclusive.sqm, 1)
        : (areaPy > 0 ? fmtBriefingNumFact(Math.round(areaPy * 3.3058 * 10) / 10, 1) : '');
    const bldgZoneSize = bMetrics.isWholeBuilding
        ? [
            bMetrics.land.sqm > 0 ? `대지 ${fmtBriefingNumFact(bMetrics.land.sqm, 1)}㎡(${fmtBriefingNumFact(bMetrics.land.pyeong, 1)}평)` : '',
            bMetrics.gross.sqm > 0 ? `연면적 ${fmtBriefingNumFact(bMetrics.gross.sqm, 1)}㎡(${fmtBriefingNumFact(bMetrics.gross.pyeong, 1)}평)` : '',
            tFloor ? tFloor : '통건물'
          ].filter(Boolean).join(' · ')
        : [
            cFloor && cFloor !== '-' ? cFloor : '',
            areaPy > 0 ? `${hasExplicitExclusive ? '전용 ' : ''}${zoneAreaSqm}㎡(${fmtBriefingNumFact(areaPy, 2)}평)` : ''
          ].filter(Boolean).join(' · ');
    const zoneParts = [
        [effGu, dongExact].filter(Boolean).join(' ') || '핵심 권역',
        primaryStationLabel,
        bldgZoneSize
    ].filter(Boolean);
    const zone = zoneParts.join(' · ');

    // ① 교통 · 접근성 (팩트)
    const axis1Parts = [];
    if (transit.stations.length > 0) {
        const stTexts = transit.stations.map(st => {
            const m = st.exitDistanceMeters || Math.max(20, Math.round(st.distanceMeters / 10) * 10);
            const w = st.walkMinutes || Math.max(1, Math.round(m / 80));
            const ultra = w <= 2 ? ', 초역세권' : '';
            return `${st.line} ${st.shortName}(출구 기준 약 ${m.toLocaleString()}m · 도보 약 ${w}분${ultra})`;
        });
        axis1Parts.push(`지하철 접근: ${stTexts.join(', ')}.`);
    }
    if (transit.landmark && (!transit.stations[0] || transit.landmark.distanceMeters < transit.stations[0].distanceMeters)) {
        const lmM = Math.max(10, Math.round(transit.landmark.distanceMeters / 10) * 10);
        axis1Parts.push(`주요 거점: ${transit.landmark.shortName} 직선 약 ${lmM.toLocaleString()}m.`);
    }
    if (bs.roadAccess) {
        axis1Parts.push(`접도 현황: ${bs.roadAccess}.`);
    }
    axis1Parts.push(`인접 도로·노선: ${geoFact.roads}.`);

    const cleanParking = cleanFacilityFactText(bs.parkingInfo);
    const cleanElevator = cleanFacilityFactText(bs.elevatorInfo);
    const fixedParkingBadges = badges.filter(b => /고정주차/.test(b));
    const hasRoadCornerBadge = badges.some(b => /대로변|코너/.test(b));
    const hasRoadCornerInSpec = Boolean(bs.roadAccess && /코너|대로/.test(bs.roadAccess));
    let axis1CoveredParking = Boolean(cleanParking);
    let axis1CoveredElevator = Boolean(cleanElevator);
    let axis1CoveredRoad = hasRoadCornerInSpec;

    if (cleanParking || cleanElevator) {
        const facBits = [
            cleanParking ? `주차 ${cleanParking}` : '',
            ...fixedParkingBadges.filter(b => !cleanParking.includes(b)),
            cleanElevator ? `승강기 ${cleanElevator}` : '',
            (hasRoadCornerBadge && !hasRoadCornerInSpec) ? '대로변/코너 입지' : ''
        ].filter(Boolean);
        if (hasRoadCornerBadge) axis1CoveredRoad = true;
        if (fixedParkingBadges.length > 0) axis1CoveredParking = true;
        axis1Parts.push(`건물 설비·입지: ${facBits.join(' · ')}.`);
    } else {
        const accessBadges = badges.filter(b => {
            if (/역세권/.test(b)) return transit.stations.length === 0;
            return /대로변|코너|주차|엘리베이터/.test(b);
        });
        const uniqAccess = [...new Set(accessBadges)];
        if (uniqAccess.length > 0) {
            if (uniqAccess.some(b => /주차/.test(b))) axis1CoveredParking = true;
            if (uniqAccess.some(b => /엘리베이터/.test(b))) axis1CoveredElevator = true;
            if (uniqAccess.some(b => /대로변|코너/.test(b))) axis1CoveredRoad = true;
            axis1Parts.push(`확인된 접근·설비 여건: ${uniqAccess.join(' · ')}.`);
        }
    }
    const axis1 = axis1Parts.join(' ');

    // ② 주변 시설 · 배후 현황 (팩트)
    const areaHead = isGyeongsan
        ? `경북 경산시 ${dongExact || ''}`.trim()
        : `대구 ${effGu ? `${effGu} ` : ''}${dongExact || ''}`.trim();
    const zoningParts = [];
    if (bs.zoning) zoningParts.push(`용도지역: ${bs.zoning}${bs.landCategory ? ` (지목: ${bs.landCategory})` : ''}`);
    if (bs.officialLandPrice) zoningParts.push(`개별공시지가 ${bs.officialLandPrice}`);
    const zoningNote = zoningParts.length > 0 ? ` ${zoningParts.join(' · ')}.` : '';
    const axis2 = `소재 권역: ${areaHead || '확인 기준'}.${zoningNote} ${geoFact.surroundings}`;

    // ③ 해당 매물 수치 · 확인 스펙 (팩트)
    const axis3Parts = [];
    if (isSale) {
        const perUnitStr = bMetrics.isWholeBuilding && bMetrics.salePerLandPyeong > 0
            ? `(대지 평당 약 ${bMetrics.salePerLandPyeong.toLocaleString()}만원${bMetrics.salePerGrossPyeong > 0 ? ` · 연면적 평당 약 ${bMetrics.salePerGrossPyeong.toLocaleString()}만원` : ''})`
            : ((saleP > 0 && areaPy > 0) ? `(${hasExplicitExclusive ? '전용 ' : ''}평당 약 ${Math.round(saleP / areaPy).toLocaleString()}만원)` : '');
        axis3Parts.push(`매매가 ${saleP > 0 ? fmtBriefingManwonFact(saleP) : '협의'}${perUnitStr}.`);
        if (rent > 0) {
            const initCap = Math.max(saleP - dep, 0);
            const yld = initCap > 0 ? (((rent * 12) / initCap) * 100).toFixed(2) : '';
            axis3Parts.push(`임대 현황: 보증금 ${dep > 0 ? fmtBriefingManwonFact(dep) : '협의'} / 월세 ${fmtBriefingManwonFact(rent)}${yld ? ` (실투자금 ${fmtBriefingManwonFact(initCap)} · 연 수익률 약 ${yld}%)` : ''}.`);
        } else if (saleP > 0) {
            const estTax = Math.round(saleP * 0.046);
            axis3Parts.push(`직접 입주·사옥 활용 기준(임대 승계 없음) · 예상 취득세(4.6%) 약 ${fmtBriefingManwonFact(estTax)}.`);
        }
    } else {
        const depLabel = dep > 0 ? fmtBriefingManwonFact(dep) : '협의';
        const perP = (rent > 0 && areaPy > 0) ? (Math.round((rent / areaPy) * 10) / 10) : 0;
        const rentNotes = [
            (rent > 0 && (opts.includeVat || item.includeVat)) ? '부가세 별도' : '',
            perP > 0 ? `${hasExplicitExclusive ? '전용 ' : ''}평당 약 ${perP}만원` : ''
        ].filter(Boolean);
        const rentLabel = rent > 0 ? `${fmtBriefingManwonFact(rent)}${rentNotes.length > 0 ? `(${rentNotes.join(' · ')})` : ''}` : '협의';
        const premLabel = prem > 0
            ? fmtBriefingManwonFact(prem)
            : (/협의/.test(premText) ? '협의' : '무권리');
        axis3Parts.push(`보증금 ${depLabel} / 월세 ${rentLabel} · 권리금 ${premLabel}.`);
    }

    const dirLabel = formatDirectionFactText(bs.direction);
    if (bMetrics.isWholeBuilding) {
        const bSpecBits = [
            bs.landArea ? formatBriefingAreaFact(bs.landArea, '대지 ') : '',
            bs.buildingArea ? formatBriefingAreaFact(bs.buildingArea, '건축 ') : '',
            bs.grossFloorArea ? formatBriefingAreaFact(bs.grossFloorArea, '연면적 ') : '',
            tFloor ? `규모 ${tFloor}` : '',
            bs.mainUseStructure ? `주용도/구조 ${bs.mainUseStructure}` : '',
            bs.approvalDate ? `사용승인 ${bs.approvalDate}` : '',
            bs.bcrFar ? `건폐/용적 ${bs.bcrFar}` : '',
            dirLabel ? `방향 ${dirLabel}` : ''
        ].filter(Boolean);
        if (bSpecBits.length > 0) axis3Parts.push(`건축물 제원: ${bSpecBits.join(' · ')}.`);
        if (bMetrics.floorTotals.count > 0) {
            const fSumLabel = bMetrics.floorTotals.totalSqm > 0
                ? ` (층별 합계 약 ${fmtBriefingNumFact(bMetrics.floorTotals.totalSqm, 1)}㎡ / 약 ${fmtBriefingNumFact(bMetrics.floorTotals.totalPyeong, 1)}평)`
                : (bMetrics.floorTotals.totalPyeong > 0 ? ` (층별 합계 약 ${fmtBriefingNumFact(bMetrics.floorTotals.totalPyeong, 1)}평)` : '');
            axis3Parts.push(`층별 구성: 총 ${bMetrics.floorTotals.count}개 층 기재${fSumLabel}.`);
        }
    } else {
        const unitAreaBits = [
            bs.exclusiveArea ? formatBriefingAreaFact(bs.exclusiveArea, '전용 ') : '',
            bs.supplyArea ? formatBriefingAreaFact(bs.supplyArea, '공급 ') : '',
            bMetrics.exclusiveRatio > 0 ? `전용률 ${bMetrics.exclusiveRatio}%` : ''
        ].filter(Boolean);
        const displayUnitSize = unitAreaBits.length > 0
            ? unitAreaBits.join(' · ')
            : formatBriefingAreaFact(areaStr, '');
        axis3Parts.push(`규모·층수: ${displayUnitSize} · ${cFloor}${tFloor && tFloor !== cFloor ? ` (총 ${tFloor})` : ''}.`);
        const unitBldgBits = [
            bs.mainUseStructure ? `주용도/구조 ${bs.mainUseStructure}` : '',
            bs.approvalDate ? `사용승인 ${bs.approvalDate}` : '',
            dirLabel ? `방향 ${dirLabel}` : ''
        ].filter(Boolean);
        if (unitBldgBits.length > 0) axis3Parts.push(`건축물 현황: ${unitBldgBits.join(' · ')}.`);
    }

    if (maint > 0) {
        const maintNotes = [
            (opts.includeMaintVat || item.maintVat) ? '부가세 별도' : '',
            (!isSale && rent > 0) ? `월세+관리비 월 ${fmtBriefingManwonFact(Math.round((rent + maint) * 10) / 10)}` : ''
        ].filter(Boolean);
        axis3Parts.push(`공용관리비: 월 ${fmtBriefingManwonFact(maint)}${maintNotes.length > 0 ? `(${maintNotes.join(' · ')})` : ''}.`);
    }

    // 중복·모순 배지 원천 차단 (권리금 있는데 무권리, 고층인데 1층 상가, 1축과 중복된 주차/승강기/대로변 제거)
    const specBadges = [...new Set(badges.filter(b => {
        if (/역세권|무권리/.test(b)) return false;
        if (/1층\s*상가/.test(b) && floorInfo.tier !== '1f') return false;
        if (axis1CoveredParking && /주차/.test(b)) return false;
        if (axis1CoveredElevator && /엘리베이터/.test(b)) return false;
        if (axis1CoveredRoad && /대로변|코너/.test(b)) return false;
        return true;
    }))];
    if (specBadges.length > 0) {
        axis3Parts.push(`확인 스펙: ${specBadges.slice(0, 7).join(' · ')}.`);
    }
    const axis3 = axis3Parts.join(' ');

    // ④ 층수 · 면적 기준 적합 용도 (팩트 — 저층/중층/고층 정밀 분기 + 대장 주용도 우선 반영)
    const isMedicalHint = /메디컬|메딕스|병원|의원|클리닉|치과|피부과|한의원|의료/.test(`${rawTitle} ${bs.mainUseStructure || ''}`);
    const isEduHint = /학원|독서실|스터디|교육|어학원|교습/.test(`${rawTitle} ${bs.mainUseStructure || ''}`);
    const isIndustrialHint = /공장|창고|물류|제조|지식산업/.test(`${rawTitle} ${bs.mainUseStructure || ''}`);
    const areaDesc = bMetrics.exclusive.sqm > 0
        ? `전용 ${fmtBriefingNumFact(bMetrics.exclusive.sqm, 2)}㎡(약 ${fmtBriefingNumFact(bMetrics.exclusive.pyeong, 2)}평)`
        : (areaPy > 0
            ? `${hasExplicitExclusive ? '전용 ' : ''}약 ${fmtBriefingNumFact(Math.round(areaPy * 3.3058 * 10) / 10, 1)}㎡(약 ${fmtBriefingNumFact(areaPy, 2)}평)`
            : formatBriefingAreaFact(areaStr, ''));
    const mainUsePrefix = bs.mainUseStructure ? `건축물대장 주용도(${bs.mainUseStructure}) 확인 기준 · ` : '';
    let axis4 = '';

    if (isIndustrialHint) {
        axis4 = `${mainUsePrefix}${cFloor} · ${areaDesc} 기준: 제조·가공·물류 창고, R&D 작업실, 유통·설비 사업장 용도에 적합합니다. (건축물대장상 용도 및 차량 진출입·층고 현장 확인 기준)`;
    } else if (floorInfo.tier === 'whole') {
        const bldgSizeLabel = [
            bMetrics.land.sqm > 0 ? `대지 ${fmtBriefingNumFact(bMetrics.land.sqm, 1)}㎡(약 ${fmtBriefingNumFact(bMetrics.land.pyeong, 1)}평)` : '',
            bMetrics.gross.sqm > 0 ? `연면적 ${fmtBriefingNumFact(bMetrics.gross.sqm, 1)}㎡(약 ${fmtBriefingNumFact(bMetrics.gross.pyeong, 1)}평)` : '',
            tFloor || ''
        ].filter(Boolean).join(' · ') || areaDesc;
        axis4 = `${mainUsePrefix}단독·통건물(${bldgSizeLabel}) 기준: 기업·법인 단독 사옥, 층별 복합 임대수익 운영(저층 근린상가 + 상층부 오피스·병의원·학원), 사옥 겸 일부 층 임대 운용 등 건물 전체 활용 목적에 적합합니다.`;
    } else if (floorInfo.tier === 'basement') {
        axis4 = `${mainUsePrefix}${floorInfo.label || '지하층'} · ${areaDesc} 기준: 피트니스·필라테스·스크린골프·연습실, 스튜디오·공방, 창고·작업실 등 채광 제약이 적고 넓은 면적 효율이 중요한 업종에 적합합니다. (지하층 특성상 환기·배수·주차 여건 확인 기준)`;
    } else if (floorInfo.tier === '1f') {
        if (areaPy >= 50) {
            axis4 = `${mainUsePrefix}지상 1층 · ${areaDesc} 대형 1층 매장 기준: 대형 식음료(F&B)·베이커리 카페·프랜차이즈 매장, 전시장·쇼룸, 약국·판매시설 등 보행 및 차량 전면 가시성이 필요한 업종에 적합합니다.`;
        } else {
            axis4 = `${mainUsePrefix}지상 1층 · ${areaDesc} 1층 매장 기준: 카페·음식점·테이크아웃, 소매판매점, 뷰티·생활서비스 매장 등 도로변 직접 유입이 중요한 1층 업종에 적합합니다.`;
        }
    } else if (floorInfo.tier === 'low') {
        if (areaPy >= 50) {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 중대형 저층 호실 기준: ${isEduHint ? '중대형 학원·관리형 독서실·교육센터, ' : ''}${isMedicalHint ? '병의원·치과·한의원·전문 클리닉, ' : ''}${isEduHint ? '' : '학원·교육시설, '}${isMedicalHint ? '' : '병의원·클리닉, '}필라테스·피트니스, 법인 사무실, 중대형 전문음식점 등 간판 노출과 계단·승강기 접근을 병행하는 업종에 적합합니다.`;
        } else {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 저층 호실 기준: ${isEduHint ? '전문 학원·교습소·스터디 공간, ' : ''}의원·미용실·에스테틱, 일반 사무실, 예약제 전문매장 등 2~3층 간판 가시성과 목적 방문을 활용하는 업종에 적합합니다.`;
        }
    } else if (floorInfo.tier === 'mid') {
        if (areaPy >= 80) {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 대형 중층 호실 기준: ${isEduHint ? '대형 학원·관리형 독서실·입시/어학 교육센터, ' : ''}${isMedicalHint ? '중대형 병의원·전문 클리닉·검진센터, ' : ''}${isEduHint ? '' : '대형 학원·관리형 독서실·교육센터, '}${isMedicalHint ? '' : '중대형 병의원·클리닉, '}법인 본사·지사, 금융·보험·컨설팅 오피스 등 승강기 접근성과 층별 독립성을 활용하는 목적방문·업무 시설에 적합합니다.`;
        } else if (areaPy >= 40) {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 중대형 중층 호실 기준: ${isEduHint ? '전문 학원·교습소·독서실, ' : ''}${isMedicalHint ? '병의원·전문 클리닉, ' : ''}법인 사무실·지사, ${isEduHint ? '' : '전문 학원·어학원, '}세무·법무·컨설팅 오피스, 스튜디오 등 승강기 이용 목적방문·업무 업종에 적합합니다.`;
        } else {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 중층 호실 기준: 일반 사무실·스타트업·전문직(세무/법무/노무) 오피스, 소규모 학원·교습소, 예약제 뷰티·상담 샵 등 고정 방문·업무 용도에 적합합니다.`;
        }
    } else if (floorInfo.tier === 'high') {
        if (areaPy >= 80) {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 대형 고층 호실 기준: ${isEduHint ? '대형 학원·관리형 독서실·교육센터, ' : ''}${isMedicalHint ? '중대형 병의원·전문 클리닉·검진센터, ' : ''}법인 본사·지사·기관 사옥, 금융·보험·컨설팅 지점${isEduHint ? '' : ', 대형 학원·교육센터'}${isMedicalHint ? '' : ', 중대형 병의원·클리닉'} 등 조망·정숙성과 승강기 접근 기반의 업무·목적방문 시설에 적합합니다.`;
        } else if (areaPy >= 40) {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 중대형 고층 호실 기준: ${isEduHint ? '전문 학원·관리형 독서실, ' : ''}${isMedicalHint ? '병의원·전문 클리닉, ' : ''}법인 사무실·지사, 세무·법무·컨설팅 오피스${isEduHint ? '' : ', 전문 학원·어학원'}, 스튜디오 등 쾌적한 조망과 승강기 이용 목적방문 업종에 적합합니다.`;
        } else {
            axis4 = `${mainUsePrefix}지상 ${floorInfo.floorNum}층 · ${areaDesc} 고층 호실 기준: 일반 사무실·스타트업·전문직(세무/법무/노무) 오피스, 소규모 학원·교습소, 예약제 뷰티·상담 샵 등 정숙한 고정 방문·업무 용도에 적합합니다.`;
        }
    } else {
        axis4 = `${mainUsePrefix}${cFloor && cFloor !== '-' ? `${cFloor} · ` : ''}${areaDesc} 기준: 해당 호실의 층수·면적·주차 및 승강기 여건에 맞춰 사무실·학원·병의원·근린생활시설 용도로 검토 가능합니다.`;
    }
    axis4 += ' ※ 업종별 인허가·건축물대장 용도 기준은 계약 전 최종 확인 적용.';

    return {
        enabled: true,
        zone,
        labels: {
            axis1: '① 교통 · 접근성 (팩트)',
            axis2: '② 주변 시설 · 배후 현황 (팩트)',
            axis3: '③ 해당 매물 수치 · 확인 스펙 (팩트)',
            axis4: '④ 층수 · 면적 기준 적합 용도 (팩트)'
        },
        axis1,
        axis2,
        axis3,
        axis4,
        floorTier: floorInfo.tier,
        floorNum: floorInfo.floorNum
    };
}
window.buildFactBasedBriefingReport = buildFactBasedBriefingReport;

// =========================================================================
// 📄 대한민국 정부24·세움터·토지이음 공적장부 PDF 자동 파싱 엔진 (PDF.js 좌표 기반 100% 팩트 추출)
//    지원 서식:
//      1) 일반건축물대장(갑/을) [별지 제1·2호]
//      2) 집합건축물대장(표제부 갑/을) [별지 제3·4호]
//      3) 집합건축물대장(전유부) [별지 제5호]
//      4) 건축물대장 총괄표제부(갑/을) [별지 제7호]
//      5) 토지이용계획확인원 (토지이음 eum.go.kr 출력 PDF)
// =========================================================================
function formatKoreanGluedAddress(raw) {
    let s = String(raw || '').replace(/^도로명주소\s*/g, '').replace(/\s+/g, '').trim();
    if (!s) return '';
    // 1. Space after 시/도
    s = s.replace(
        /^(서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|강원도|충청북도|충청남도|전북특별자치도|전라북도|전라남도|경상북도|경상남도|제주특별자치도|제주도)(?=[가-힣])/,
        '$1 '
    );
    // 2. Space after first 시/군/구 right after 시/도 (non-greedy so 수성구달구벌대로 -> 수성구 달구벌대로)
    s = s.replace(/^(\S+)\s+([가-힣]{1,5}?(?:구|군|시))(?=[가-힣])/, '$1 $2 ');
    // 3. Space after 읍/면/동/동N가/리 before jibun (keep 수성동3가 glued, space after 3가)
    s = s.replace(/([가-힣]+?(?:읍|면|동\d+가|동(?!\d+가)|리))(?=\d)/g, '$1 ');
    // 4. Space after road name (대로/로/길) before building number
    s = s.replace(/([가-힣0-9]+?(?:대로|로|길))(?=\d)/g, '$1 ');
    // 5. Space around 외 N필지
    s = s.replace(/외\s*(\d+)\s*필지/g, ' 외 $1필지');
    return s.replace(/\s+/g, ' ').trim();
}

function normalizeLedgerFloorLabel(raw) {
    const s = String(raw || '').replace(/\s+/g, '').trim();
    if (!s) return '';
    if (/^옥탑/i.test(s)) {
        const m = s.match(/옥탑\s*(\d*)/);
        return (m && m[1]) ? `옥탑 ${m[1]}층` : '옥탑층';
    }
    const mb = s.match(/^(?:지하|지|B)(\d+)층?$/i);
    if (mb) return `지하 ${parseInt(mb[1], 10)}층`;
    const mg = s.match(/^(?:지상)?(\d+)층?$/);
    if (mg) return `지상 ${parseInt(mg[1], 10)}층`;
    return s;
}

function getLedgerFloorSortKey(label) {
    const s = String(label || '');
    const mb = s.match(/지하\s*(\d+)/);
    if (mb) return -parseInt(mb[1], 10);
    const mg = s.match(/지상\s*(\d+)/);
    if (mg) return parseInt(mg[1], 10);
    if (/옥탑/.test(s)) return 1000 + (parseInt((s.match(/(\d+)/) || [])[1], 10) || 1);
    return 9999;
}

function formatSqmWithPyeong(sqmNum) {
    const n = Number(sqmNum);
    if (!n || isNaN(n) || n <= 0) return '';
    const sqmRounded = Math.round(n * 100) / 100;
    const pyRounded = Math.round((n / 3.3058) * 100) / 100;
    return `${sqmRounded.toLocaleString()}㎡ (약 ${pyRounded.toLocaleString()}평)`;
}

function splitLedgerStructAndUse(rawStr) {
    const compact = String(rawStr || '').replace(/\s+/g, '').trim();
    if (!compact) return { struct: '', use: '' };
    const m = compact.match(
        /^((?:철골철근콘크리트|철근콘크리트|프리캐스트콘크리트|일반철골|경량철골|강파이프|철골|벽돌|연와|시멘트벽돌|블록|조적|일반목|목|기타조적|기타강|기타콘크리트|기타)(?:구조|조))(.*)$/
    );
    if (m) {
        return { struct: m[1].trim(), use: m[2].trim() };
    }
    const mFallback = compact.match(/^([가-힣()]+?(?:구조|조))(.*)$/);
    if (mFallback) {
        return { struct: mFallback[1].trim(), use: mFallback[2].trim() };
    }
    return { struct: '', use: compact };
}

async function parseKoreanBuildingLedgerPdf(pdfInput) {
    if (!window.pdfjsLib) {
        throw new Error('PDF.js 라이브러리가 로드되지 않았습니다.');
    }
    let arrayBuffer;
    if (pdfInput instanceof ArrayBuffer) {
        arrayBuffer = pdfInput;
    } else if (pdfInput && typeof pdfInput.arrayBuffer === 'function') {
        arrayBuffer = await pdfInput.arrayBuffer();
    } else if (pdfInput instanceof Uint8Array) {
        arrayBuffer = pdfInput.buffer;
    } else {
        throw new Error('올바른 PDF 파일이 아닙니다.');
    }

    const pdf = await window.pdfjsLib.getDocument({
        data: arrayBuffer,
        cMapUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/standard_fonts/'
    }).promise;

    const maxPages = Math.min(pdf.numPages, 25);
    const pageDataList = [];
    let totalCharCount = 0;

    for (let p = 1; p <= maxPages; p++) {
        const pg = await pdf.getPage(p);
        const vp = pg.getViewport({ scale: 1 });
        const tc = await pg.getTextContent();
        const glyphs = [];
        for (const it of tc.items) {
            const rawStr = String(it.str || '');
            if (!rawStr.trim()) continue;
            const x = it.transform[4];
            const y = it.transform[5];
            const w = it.width || 6;
            const h = Math.abs(it.transform[3]) || it.height || 8;
            // Skip giant diagonal/spaced watermarks ("열 람 용")
            if (h > 22 && /^[열람용사본]$/.test(rawStr.trim())) continue;
            glyphs.push({ x, y, w, h, s: rawStr });
            totalCharCount += rawStr.trim().length;
        }
        pageDataList.push({ pageNum: p, width: vp.width, height: vp.height, glyphs });
    }

    if (totalCharCount < 30) {
        return {
            ok: false,
            isScanned: true,
            error: '스캔 이미지 PDF(텍스트 없음)로 확인됩니다. 정부24·세움터·토지이음에서 발급/열람 저장한 원본 PDF 파일을 올려주세요.'
        };
    }

    // Helper: join glyphs in a rectangular box (sorted top-to-bottom, left-to-right)
    const readBox = (glyphs, x1, x2, y1, y2, joinLines = ' ', spaceGap = 6.5) => {
        const hits = glyphs.filter(g => g.x >= x1 && g.x <= x2 && g.y >= y1 && g.y <= y2);
        if (hits.length === 0) return '';
        const rows = [];
        for (const g of hits) {
            let r = rows.find(rr => Math.abs(rr.y - g.y) <= 3.5);
            if (!r) { r = { y: g.y, items: [] }; rows.push(r); }
            r.items.push(g);
        }
        rows.sort((a, b) => b.y - a.y);
        return rows.map(r => {
            r.items.sort((a, b) => a.x - b.x);
            let line = '';
            let prevEnd = null;
            for (const g of r.items) {
                if (prevEnd !== null && (g.x - prevEnd) > spaceGap) line += ' ';
                line += g.s;
                prevEnd = Math.max(prevEnd || 0, g.x + g.w);
            }
            return line.trim();
        }).filter(Boolean).join(joinLines).replace(/\s+/g, ' ').trim();
    };

    const parseNum = (s) => {
        const m = String(s || '').replace(/,/g, '').match(/([0-9]+(?:\.[0-9]+)?)/);
        return m ? parseFloat(m[1]) : 0;
    };

    const p1 = pageDataList[0];
    const p1AllCompact = p1.glyphs.map(g => g.s).join('').replace(/\s+/g, '');
    const p1Title = readBox(p1.glyphs, 200, 650, 505, 535, '', 999);

    // Check document type strictly so CAD drawings / unrelated PDFs are rejected cleanly
    const isBuildingLedger = /건축물대장/.test(p1Title) || /건축물대장/.test(p1AllCompact.slice(0, 180));
    const isLandUsePlan = !isBuildingLedger && (
        (/토지이용계획/.test(p1AllCompact) && (/개별공시지가/.test(p1AllCompact) || /지목/.test(p1AllCompact)))
    );
    const isLandLedger = !isBuildingLedger && !isLandUsePlan && (
        (/(?:토지대장|임야대장)/.test(p1AllCompact.slice(0, 260)) && (/지목/.test(p1AllCompact) || /토지표시/.test(p1AllCompact) || /소유자/.test(p1AllCompact)))
    );

    if (!isBuildingLedger && !isLandUsePlan && !isLandLedger) {
        return {
            ok: false,
            isUnsupportedFormat: true,
            error: '건축물대장·토지대장·토지이용계획확인원 PDF 양식이 아닙니다. 정부24·세움터(건축물대장·토지대장) 또는 토지이음(토지이용계획확인원)에서 저장한 원본 PDF를 올려주세요.'
        };
    }

    const baseResult = () => ({
        ok: true,
        docKind: '',
        isJeonyu: false,
        isChonggwal: false,
        isLandUsePlan: false,
        isLandLedger: false,
        isWholeBuilding: false,
        buildingName: '',
        hoName: '',
        address: '',
        roadAddress: '',
        totalFloor: '',
        currentFloor: '',
        areaSummary: '',
        jeonyuSqm: 0,
        jeonyuUse: '',
        permitDate: '',
        startDate: '',
        groundFloors: 0,
        basementFloors: 0,
        landAreaSqm: 0,
        buildingAreaSqm: 0,
        grossFloorAreaSqm: 0,
        totalParkingCount: 0,
        mechanicalParkingCount: 0,
        mainUseRaw: '',
        mainStructureRaw: '',
        isViolationBuilding: false,
        violationHistoryCleared: false,
        violationNote: '',
        landOwnerNote: '',
        buildingSpec: {
            exclusiveArea: '',
            supplyArea: '',
            landArea: '',
            buildingArea: '',
            grossFloorArea: '',
            zoning: '',
            landCategory: '',
            roadAccess: '',
            bcrFar: '',
            mainUseStructure: '',
            approvalDate: '',
            parkingInfo: '',
            elevatorInfo: '',
            officialLandPrice: '',
            direction: '',
            evacuationNote: ''
        },
        floorRows: [],
        rawFloorEntries: [],
        badgesDetected: [],
        specialZones: []
    });

    // =========================================================================
    // [BRANCH A] 토지이용계획확인원 (토지이음 eum.go.kr)
    // =========================================================================
    if (isLandUsePlan) {
        const res = baseResult();
        res.docKind = '토지이용계획확인원';
        res.isLandUsePlan = true;
        res.isWholeBuilding = true;

        // Read top header rows dynamically by label y-coordinates
        const findLabelY = (kw) => {
            const rows = [];
            for (const g of p1.glyphs) {
                if (g.x > 210) continue;
                let r = rows.find(rr => Math.abs(rr.y - g.y) <= 4);
                if (!r) { r = { y: g.y, items: [] }; rows.push(r); }
                r.items.push(g);
            }
            for (const r of rows) {
                r.items.sort((a, b) => a.x - b.x);
                const txt = r.items.map(i => i.s).join('').replace(/\s+/g, '');
                if (txt.includes(kw)) return r.y;
            }
            return null;
        };

        const yAddr = findLabelY('소재지');
        if (yAddr !== null) {
            const rawAddr = readBox(p1.glyphs, 110, 560, yAddr - 6, yAddr + 6);
            if (rawAddr) res.address = formatKoreanGluedAddress(rawAddr);
        }

        const yJimok = findLabelY('지목');
        if (yJimok !== null) {
            const jm = readBox(p1.glyphs, 110, 260, yJimok - 6, yJimok + 6, '', 999);
            if (jm && jm.length <= 12) res.buildingSpec.landCategory = jm;
            const areaRaw = readBox(p1.glyphs, 360, 560, yJimok - 6, yJimok + 6);
            const landSqm = parseNum(areaRaw);
            if (landSqm > 0) {
                res.landAreaSqm = landSqm;
                res.buildingSpec.landArea = formatSqmWithPyeong(landSqm);
            }
        }

        const yPrice = findLabelY('개별공시지가');
        if (yPrice !== null) {
            const priceRaw = readBox(p1.glyphs, 110, 420, yPrice - 14, yPrice + 6);
            const mPrice = priceRaw.match(/([0-9,]+)\s*원(?:\s*\((\d{4}\/\d{2})\))?/);
            if (mPrice) {
                const wonPerSqm = parseInt(mPrice[1].replace(/,/g, ''), 10);
                const manPerPy = wonPerSqm > 0 ? Math.round((wonPerSqm * 3.3058) / 10000) : 0;
                const dateTag = mPrice[2] ? `, ${mPrice[2]} 기준` : '';
                res.buildingSpec.officialLandPrice = `${wonPerSqm.toLocaleString()}원/㎡${manPerPy > 0 ? ` (약 ${manPerPy.toLocaleString()}만원/평${dateTag})` : ''}`;
            }
        }

        // Extract 국토계획법 지역·지구·도로 접합 box (y between 685 and 748, x >= 210)
        const lawBox = readBox(p1.glyphs, 210, 560, 686, 746, ' ');
        if (lawBox) {
            const tokens = lawBox.split(/\s*,\s*/).map(t => t.trim()).filter(Boolean);
            const zoningList = [];
            const roadList = [];
            for (const tk of tokens) {
                if (/(?:광로|대로|중로|소로)\d*류/.test(tk)) {
                    const cleanRoad = tk
                        .replace(/\(\d{4}-\d{2}-\d{2}\)/g, '')
                        .replace(/\(집산도로\)/g, '')
                        .replace(/\s+/g, ' ')
                        .replace(/\s+\(/g, '(')
                        .trim();
                    if (cleanRoad && !roadList.includes(cleanRoad)) roadList.push(cleanRoad);
                } else if (/(?:지역|지구|구역)$/.test(tk) || /(?:상업|주거|공업|녹지|관리)지역|지구단위계획구역|방화지구|경관지구|고도지구|미관지구/.test(tk)) {
                    if (!zoningList.includes(tk)) zoningList.push(tk);
                }
            }
            if (zoningList.length > 0) res.buildingSpec.zoning = zoningList.slice(0, 4).join(' · ');
            if (roadList.length > 0) res.buildingSpec.roadAccess = roadList.slice(0, 3).join(' · ');
        }

        // Extract 다른 법령 등에 따른 지역·지구등 (교육환경보호구역, 지구단위계획구역, 산업단지, 개발제한구역 등)
        const otherLawBox = readBox(p1.glyphs, 210, 565, 430, 686, ' ');
        const combinedZonesRaw = `${lawBox || ''} , ${otherLawBox || ''}`;
        const specialPatterns = [
            { re: /지구단위계획구역/, label: '지구단위계획구역' },
            { re: /절대보호구역/, label: '교육환경 절대보호구역(학교 50m)' },
            { re: /상대보호구역/, label: '교육환경 상대보호구역(학교 200m)' },
            { re: /교육환경보호구역/, label: '교육환경보호구역' },
            { re: /개발제한구역/, label: '개발제한구역(그린벨트)' },
            { re: /(?:국가|일반|도시첨단|농공)산업단지/, label: '산업단지' },
            { re: /전통상업보존구역/, label: '전통상업보존구역' },
            { re: /정비구역|재정비촉진지구/, label: '정비구역·재정비촉진지구' },
            { re: /문화재보존영향검토대상구역|역사문화환경보존지역/, label: '문화재보존·역사문화환경구역' },
            { re: /방화지구/, label: '방화지구' },
            { re: /고도지구|최고고도지구/, label: '고도지구' },
            { re: /가축사육제한구역/, label: '가축사육제한구역' }
        ];
        const foundZones = [];
        for (const sp of specialPatterns) {
            if (sp.label === '교육환경보호구역' && foundZones.some(z => /교육환경\s*(?:절대|상대)보호구역/.test(z))) {
                continue;
            }
            if (sp.re.test(combinedZonesRaw) && !foundZones.includes(sp.label)) {
                foundZones.push(sp.label);
            }
        }
        res.specialZones = foundZones;
        return res;
    }

    // =========================================================================
    // [BRANCH C] 토지대장 / 임야대장 (정부24)
    // =========================================================================
    if (isLandLedger) {
        const res = baseResult();
        res.docKind = /임야대장/.test(p1AllCompact.slice(0, 260)) ? '임야대장' : '토지대장';
        res.isLandLedger = true;
        res.isWholeBuilding = true;

        const extractPageLines = (glyphs) => {
            const rows = [];
            for (const g of glyphs) {
                let r = rows.find(rr => Math.abs(rr.y - g.y) <= 3.5);
                if (!r) { r = { y: g.y, items: [] }; rows.push(r); }
                r.items.push(g);
            }
            rows.sort((a, b) => b.y - a.y);
            return rows.map(r => {
                r.items.sort((a, b) => a.x - b.x);
                let line = '';
                let prevEnd = null;
                for (const g of r.items) {
                    if (prevEnd !== null && (g.x - prevEnd) > 6) line += ' ';
                    line += g.s;
                    prevEnd = Math.max(prevEnd || 0, g.x + g.w);
                }
                return line.replace(/[ \t]+/g, ' ').trim();
            }).filter(Boolean);
        };
        const linesArr = pageDataList.flatMap(pg => extractPageLines(pg.glyphs));
        const allTextSpaced = linesArr.join('\n');
        const allCompact = allTextSpaced.replace(/\s+/g, '');

        // 소재지 + 지번 추출
        const mLoc = allTextSpaced.match(/((?:서울특별시|부산광역시|대구광역시|인천광역시|광주광역시|대전광역시|울산광역시|세종특별자치시|경기도|강원특별자치도|강원도|충청북도|충청남도|전북특별자치도|전라북도|전라남도|경상북도|경상남도|제주특별자치도|제주도)[^\n]{3,40})/);
        const mJibun = allTextSpaced.match(/지\s*번\s*[:：]?\s*(산?\d+(?:-\d+)?)/);
        if (mLoc) {
            let locClean = formatKoreanGluedAddress(mLoc[1].replace(/지\s*번.*$/, '').replace(/축척.*$/, '').trim());
            if (mJibun && !locClean.includes(mJibun[1])) locClean = `${locClean} ${mJibun[1]}`;
            res.address = locClean.trim();
        }

        // 지목 추출 (표준 28개 지목 중 최신 행 기준)
        const jimokList = ['대', '전', '답', '과수원', '목장용지', '임야', '광천지', '염전', '공장용지', '학교용지', '주차장', '주유소용지', '창고용지', '도로', '철도용지', '제방', '하천', '구거', '유지', '양어장', '수도용지', '공원', '체육용지', '유원지', '종교용지', '사적지', '묘지', '잡종지'];
        const jmMatches = [];
        for (const ln of linesArr) {
            if (/발급번호|페이지|축척|도면번호|1\/\d+/.test(ln)) continue;
            // Look for lines containing a valid 지목 token next to numeric area (㎡ or decimal)
            const mRow = ln.match(new RegExp(`(?:^|\\s)(${jimokList.join('|')})\\s+([0-9,]+(?:\\.[0-9]+)?)\\s*(?:㎡)?(?:\\s|$)`));
            if (mRow) {
                const sqVal = parseNum(mRow[2]);
                if (sqVal >= 1) jmMatches.push({ jimok: mRow[1], sqm: sqVal });
            }
        }
        if (jmMatches.length > 0) {
            const latest = jmMatches[jmMatches.length - 1];
            res.buildingSpec.landCategory = latest.jimok;
            if (latest.sqm > 0) {
                res.landAreaSqm = latest.sqm;
                res.buildingSpec.landArea = formatSqmWithPyeong(latest.sqm);
                res.areaSummary = `대지 ${(Math.round((latest.sqm / 3.3058) * 10) / 10).toLocaleString()}평 (${latest.sqm.toLocaleString()}㎡)`;
            }
        } else {
            const mJmSimple = allTextSpaced.match(/지\s*목[^\n가-힣]{0,12}([가-힣]{1,5})/);
            if (mJmSimple && jimokList.includes(mJmSimple[1])) res.buildingSpec.landCategory = mJmSimple[1];
            const mAreaSimple = allTextSpaced.match(/면\s*적[^\d]{0,15}([0-9,]+(?:\.[0-9]+)?)/);
            if (mAreaSimple) {
                const sq = parseNum(mAreaSimple[1]);
                if (sq > 0) {
                    res.landAreaSqm = sq;
                    res.buildingSpec.landArea = formatSqmWithPyeong(sq);
                }
            }
        }

        // 개별공시지가 추출
        const priceMatches = [...allTextSpaced.matchAll(/(\d{4})\s*[\.\-/]\s*(\d{1,2})[^\d]{0,10}([0-9,]{4,})\s*원?/g)];
        if (priceMatches.length > 0) {
            const lp = priceMatches[priceMatches.length - 1];
            const wonPerSqm = parseInt(lp[3].replace(/,/g, ''), 10);
            if (wonPerSqm >= 1000) {
                const manPerPy = Math.round((wonPerSqm * 3.3058) / 10000);
                res.buildingSpec.officialLandPrice = `${wonPerSqm.toLocaleString()}원/㎡ (약 ${manPerPy.toLocaleString()}만원/평, ${lp[1]}/${lp[2].padStart(2, '0')} 기준)`;
            }
        }

        // 공유지분·대지권 여부 참고 감지
        if (/공유지연명부|공유자|지분\s*\d+\/\d+/.test(allCompact)) {
            res.landOwnerNote = '공유지분(다수 소유자) 기재 확인 — 임대차·용도변경·건축행위 시 공유자 지분 과반/전원 동의 여부 확인 필요';
        } else if (/대지권등록부/.test(allCompact)) {
            res.landOwnerNote = '집합건물 대지권 등록 토지 — 공용부분·관리규약(업종제한) 확인 권장';
        }

        return res;
    }

    // =========================================================================
    // [BRANCH B] 대한민국 건축물대장 (일반 갑/을, 집합 표제부 갑/을, 집합 전유부, 총괄표제부)
    // =========================================================================
    const isJeonyu = /전유부/.test(p1Title);
    const isChonggwal = /총괄표제부/.test(p1Title);
    const isJiphap = /집합건축물대장/.test(p1Title);
    const docKind = isJeonyu
        ? '집합건축물대장(전유부)'
        : isChonggwal
            ? '건축물대장(총괄표제부)'
            : isJiphap
                ? '집합건축물대장(표제부)'
                : '일반건축물대장';

    const result = baseResult();
    result.docKind = docKind;
    result.isJeonyu = isJeonyu;
    result.isChonggwal = isChonggwal;
    result.isWholeBuilding = !isJeonyu;

    // Right edge of middle-right column differs slightly between 집합(642) and 일반(656)
    const midRightMaxX = (isJiphap || isChonggwal) ? 642 : 656;

    // 1. Parse Page 1 Header (명칭, 대지위치, 지번, 도로명주소)
    const rawName = isJeonyu
        ? readBox(p1.glyphs, 565, 682, 476, 496, '', 999)
        : isChonggwal
            ? readBox(p1.glyphs, 496, 642, 480, 496, '', 999)
            : readBox(p1.glyphs, 496, midRightMaxX, 476, 496, '', 999);
    const cleanNameCandidate = rawName.replace(/^건축물명칭|^명칭/g, '').trim();
    if (cleanNameCandidate && !/^주건축물\s*제?\d*동?$/.test(cleanNameCandidate.replace(/\s+/g, ''))) {
        result.buildingName = cleanNameCandidate;
    }
    if (isJeonyu) {
        const rawHo = readBox(p1.glyphs, 684, 795, 476, 496, '', 999);
        if (rawHo) result.hoName = /호$/.test(rawHo) ? rawHo : `${rawHo}호`;
    }

    const rawLoc = isJeonyu
        ? readBox(p1.glyphs, 110, 468, 452, 472, '', 999)
        : isChonggwal
            ? readBox(p1.glyphs, 110, 348, 460, 474, '', 999)
            : readBox(p1.glyphs, 110, 350, 452, 470, '', 999);
    const rawJibun = isJeonyu
        ? readBox(p1.glyphs, 470, 566, 450, 470, '', 999)
        : isChonggwal
            ? readBox(p1.glyphs, 370, 495, 456, 472, '', 999)
            : readBox(p1.glyphs, 352, 495, 448, 466, '', 999);
    const rawRoad = isJeonyu
        ? readBox(p1.glyphs, 567, 795, 450, 474, '', 999)
        : isChonggwal
            ? readBox(p1.glyphs, 545, 795, 460, 474, '', 999)
            : readBox(p1.glyphs, 545, 795, 450, 470, '', 999);

    const cleanLoc = formatKoreanGluedAddress(rawLoc);
    const cleanJibunMain = String(rawJibun || '').replace(/외\s*\d+\s*필지.*/g, '').trim();
    result.address = [cleanLoc, cleanJibunMain].filter(Boolean).join(' ').trim();
    result.roadAddress = formatKoreanGluedAddress(rawRoad);

    // Detect 위반건축물 status (Page 1 top-right stamp box y>=490 + 변동사항 body text)
    const p1TopHeaderCompact = readBox(p1.glyphs, 450, 840, 490, 590, '', 999).replace(/\s+/g, '');
    const hasTopViolationStamp = /위반건축물/.test(p1TopHeaderCompact);
    const allPagesJoinedText = pageDataList.map(pg => pg.glyphs.map(gl => gl.s).join('')).join('\n');
    const allPagesCompact = allPagesJoinedText.replace(/\s+/g, '');
    const violationSnippets = allPagesJoinedText.match(/.{0,24}위반\s*건축물.{0,40}/g) || [];
    if (hasTopViolationStamp) {
        result.isViolationBuilding = true;
        result.violationNote = (violationSnippets[0] || '건축물대장 상단 [위반건축물] 표기 감지').replace(/\s+/g, ' ').trim();
    } else if (/위반건축물/.test(allPagesCompact)) {
        const hasClearedMarker = /위반건축물[^.\n]{0,30}(?:해제|말소|시정완료|표기삭제)/.test(allPagesCompact);
        const allCleared = violationSnippets.length > 0 && violationSnippets.every(s => /해제|말소|시정\s*완료|표기\s*삭제/.test(s));
        if (allCleared || hasClearedMarker) {
            result.violationHistoryCleared = true;
            result.violationNote = (violationSnippets[violationSnippets.length - 1] || '과거 위반건축물 해제 이력').replace(/\s+/g, ' ').trim();
        } else {
            result.isViolationBuilding = true;
            result.violationNote = (violationSnippets[0] || '변동사항 내 위반건축물 표기 감지').replace(/\s+/g, ' ').trim();
        }
    }

    // 2. If 집합건축물대장(전유부): extract 전유부분 floor, use, exclusive area!
    if (isJeonyu) {
        const jyFloorRaw = readBox(p1.glyphs, 108, 148, 336, 378, '', 999);
        const jyStruct = readBox(p1.glyphs, 148, 234, 336, 378, '', 999);
        const jyUse = readBox(p1.glyphs, 234, 374, 336, 378);
        const jyAreaNum = parseNum(readBox(p1.glyphs, 374, 426, 336, 378));
        if (jyFloorRaw) result.currentFloor = normalizeLedgerFloorLabel(jyFloorRaw);
        if (jyUse) {
            result.jeonyuUse = jyUse;
            result.mainUseRaw = jyUse;
        }
        if (jyStruct) result.mainStructureRaw = jyStruct;
        if (jyAreaNum > 0) {
            result.jeonyuSqm = jyAreaNum;
            const py = Math.round((jyAreaNum / 3.3058) * 100) / 100;
            const roundedSqm = Math.round(jyAreaNum * 100) / 100;
            result.areaSummary = `전용 약 ${py.toLocaleString()}평 (${roundedSqm.toLocaleString()}㎡)`;
            result.buildingSpec.exclusiveArea = `${roundedSqm.toLocaleString()}㎡ (약 ${py.toLocaleString()}평)`;
            result.rawFloorEntries.push({
                floor: result.currentFloor || '',
                use: jyUse || '',
                sqm: jyAreaNum
            });
        }
        if (jyStruct || jyUse) {
            result.buildingSpec.mainUseStructure = [jyUse, jyStruct].filter(Boolean).join(' / ');
        }
        return result;
    }

    // 3. Page 1 Core Building Specs
    let landSqm = 0;
    let grossSqm = 0;
    let bldgSqm = 0;
    let bcrNum = 0;
    let farNum = 0;

    if (isChonggwal) {
        // 별지 제7호 (총괄표제부 갑)
        landSqm = parseNum(readBox(p1.glyphs, 110, 204, 424, 440));
        grossSqm = parseNum(readBox(p1.glyphs, 240, 348, 424, 440));
        const regionTxt = readBox(p1.glyphs, 375, 495, 424, 440, '', 999);
        const districtTxt = readBox(p1.glyphs, 520, 642, 424, 440, '', 999);
        const zoneAreaTxt = readBox(p1.glyphs, 665, 795, 424, 440, '', 999);

        bldgSqm = parseNum(readBox(p1.glyphs, 110, 204, 399, 415));
        const bldgCount = parseNum(readBox(p1.glyphs, 390, 495, 399, 415));
        const mainUseTxt = readBox(p1.glyphs, 525, 795, 399, 415, '', 999);

        bcrNum = parseNum(readBox(p1.glyphs, 110, 204, 375, 390));
        farNum = parseNum(readBox(p1.glyphs, 240, 348, 375, 390));
        const totalParkTop = parseNum(readBox(p1.glyphs, 550, 642, 375, 390));

        const zoningParts = [
            regionTxt ? regionTxt.replace(/외\s*(\d+)/g, ' 외 $1') : '',
            districtTxt ? districtTxt.replace(/외\s*(\d+)/g, ' 외 $1') : '',
            zoneAreaTxt ? zoneAreaTxt.replace(/외\s*(\d+)/g, ' 외 $1') : ''
        ].filter(Boolean);
        if (zoningParts.length > 0) result.buildingSpec.zoning = zoningParts.join(' · ');
        if (mainUseTxt) {
            result.mainUseRaw = mainUseTxt;
            result.buildingSpec.mainUseStructure = mainUseTxt;
        }
        if (bldgCount > 0) result.totalFloor = `총 ${bldgCount}개 동 (단지 총괄)`;
        if (totalParkTop > 0) {
            result.totalParkingCount = totalParkTop;
            result.buildingSpec.parkingInfo = `총 ${totalParkTop.toLocaleString()}대`;
            if (totalParkTop >= 10) result.badgesDetected.push('주차 편함');
        }
    } else {
        // 별지 제1호(일반 갑) & 별지 제3호(집합 표제부 갑)
        landSqm = parseNum(readBox(p1.glyphs, 110, 205, 418, 434));
        grossSqm = parseNum(readBox(p1.glyphs, 240, 350, 418, 434));
        const regionTxt = readBox(p1.glyphs, 385, 495, 418, 434, '', 999);
        const districtTxt = readBox(p1.glyphs, 525, midRightMaxX, 418, 434, '', 999);
        const zoneAreaTxt = readBox(p1.glyphs, midRightMaxX + 20, 795, 418, 434, '', 999);

        bldgSqm = parseNum(readBox(p1.glyphs, 110, 205, 390, 406));
        const structAndUseRaw = readBox(p1.glyphs, 385, midRightMaxX, 390, 406, '', 999);
        const floorsRaw = readBox(p1.glyphs, midRightMaxX + 10, 795, 390, 406, '', 999);

        bcrNum = parseNum(readBox(p1.glyphs, 110, 205, 362, 378));
        farNum = parseNum(readBox(p1.glyphs, 240, 350, 362, 378));

        const zoningParts = [
            regionTxt ? regionTxt.replace(/외\s*(\d+)/g, ' 외 $1') : '',
            districtTxt ? districtTxt.replace(/외\s*(\d+)/g, ' 외 $1') : '',
            zoneAreaTxt ? zoneAreaTxt.replace(/외\s*(\d+)/g, ' 외 $1') : ''
        ].filter(Boolean);
        if (zoningParts.length > 0) result.buildingSpec.zoning = zoningParts.join(' · ');

        const { struct: finalStruct, use: finalUse } = splitLedgerStructAndUse(structAndUseRaw);
        if (finalUse) result.mainUseRaw = finalUse;
        if (finalStruct) result.mainStructureRaw = finalStruct;
        if (finalUse || finalStruct) {
            result.buildingSpec.mainUseStructure = [finalUse, finalStruct].filter(Boolean).join(' / ');
        }

        if (floorsRaw) {
            const bm = floorsRaw.match(/지하\s*[:：]?\s*(\d+)\s*층/);
            const gm = floorsRaw.match(/지상\s*[:：]?\s*(\d+)\s*층/);
            const bN = bm ? parseInt(bm[1], 10) : 0;
            const gN = gm ? parseInt(gm[1], 10) : 0;
            result.basementFloors = bN;
            result.groundFloors = gN;
            if (bN > 0 && gN > 0) result.totalFloor = `지하 ${bN}층~지상 ${gN}층`;
            else if (gN > 0) result.totalFloor = `지상 ${gN}층`;
            else result.totalFloor = floorsRaw;
            result.currentFloor = '전층 (통건물)';
        }
    }

    if (landSqm > 0) {
        result.landAreaSqm = landSqm;
        result.buildingSpec.landArea = formatSqmWithPyeong(landSqm);
    }
    if (bldgSqm > 0) {
        result.buildingAreaSqm = bldgSqm;
        result.buildingSpec.buildingArea = formatSqmWithPyeong(bldgSqm);
    }
    if (grossSqm > 0) {
        result.grossFloorAreaSqm = grossSqm;
        result.buildingSpec.grossFloorArea = formatSqmWithPyeong(grossSqm);
    }

    const bcrFarParts = [];
    if (bcrNum > 0) bcrFarParts.push(`건폐율 ${(Math.round(bcrNum * 100) / 100)}%`);
    if (farNum > 0) bcrFarParts.push(`용적률 ${(Math.round(farNum * 100) / 100)}%`);
    if (bcrFarParts.length > 0) result.buildingSpec.bcrFar = bcrFarParts.join(' / ');

    // Representative area summary for whole building
    const areaSumBits = [];
    if (landSqm > 0) areaSumBits.push(`대지 ${(Math.round((landSqm / 3.3058) * 10) / 10).toLocaleString()}평`);
    if (grossSqm > 0) areaSumBits.push(`연면적 ${(Math.round((grossSqm / 3.3058) * 10) / 10).toLocaleString()}평`);
    if (areaSumBits.length > 0) result.areaSummary = areaSumBits.join(' / ');

    // 4. Scan ALL Pages for Page-2 Specs (승강기, 주차장, 허가일/착공일/사용승인일) & 건축물현황 Floor Table!
    const rawFloorEntries = [];
    const seenFloorRowKeys = new Set();

    const parseCountBeforeDae = (str) => {
        const m = String(str || '').replace(/\s+/g, '').match(/([0-9,]+)\s*대/);
        return m ? parseInt(m[1].replace(/,/g, ''), 10) : 0;
    };

    const extractFloorHalf = (glyphs, colX, yMin, yMax) => {
        const flGlyphs = glyphs.filter(g => g.x >= colX.fl1 && g.x <= colX.fl2 && g.y >= yMin && g.y <= yMax);
        const flRows = [];
        for (const g of flGlyphs) {
            let r = flRows.find(rr => Math.abs(rr.y - g.y) <= 4);
            if (!r) { r = { y: g.y, items: [] }; flRows.push(r); }
            r.items.push(g);
        }
        flRows.sort((a, b) => b.y - a.y);

        for (const r of flRows) {
            r.items.sort((a, b) => a.x - b.x);
            const flTxt = r.items.map(i => i.s).join('').replace(/\s+/g, '').trim();
            if (!/^(?:지하?|B)?\d+층?$|^옥탑\d*층?$/i.test(flTxt)) continue;
            const normFloor = normalizeLedgerFloorLabel(flTxt);
            const areaTxt = readBox(glyphs, colX.area1, colX.area2, r.y - 6, r.y + 6, '', 999);
            const areaSqm = parseNum(areaTxt);
            if (areaSqm <= 0) continue;
            let useTxt = readBox(glyphs, colX.use1, colX.use2, r.y - 9, r.y + 9, ' ');
            // Deduplicate repeated parenthetical phrase like "주차장,기계실 (주차장,기계실)"
            useTxt = useTxt.replace(/^(.+?)\s*\(\1\)$/, '$1').trim();
            const dedupeKey = `${normFloor}|${useTxt}|${areaSqm}`;
            if (seenFloorRowKeys.has(dedupeKey)) continue;
            seenFloorRowKeys.add(dedupeKey);
            rawFloorEntries.push({ floor: normFloor, use: useTxt, sqm: areaSqm });
        }
    };

    for (const pg of pageDataList) {
        const g = pg.glyphs;

        // Detect Page 2 (주차장 / 승강기 / 인허가시기) using readBox so single-char glyphs join properly!
        const parkHdrTxt = readBox(g, 360, 460, 430, 455, '', 999);
        const elevHdrTxt = readBox(g, 530, 630, 430, 455, '', 999);
        if (parkHdrTxt.includes('주차') || elevHdrTxt.includes('승강')) {
            // Elevators: 승용 (x=505..575) & 비상용 (x=576..655), y=404..420
            const passElev = parseCountBeforeDae(readBox(g, 505, 575, 404, 420, '', 999));
            const emerElev = parseCountBeforeDae(readBox(g, 576, 655, 404, 420, '', 999));
            if ((passElev > 0 || emerElev > 0) && !result.buildingSpec.elevatorInfo) {
                const eParts = [];
                if (passElev > 0) eParts.push(`승용 ${passElev}대`);
                if (emerElev > 0) eParts.push(`비상용 ${emerElev}대`);
                result.buildingSpec.elevatorInfo = eParts.join(' · ');
                if (!result.badgesDetected.includes('엘리베이터 유')) {
                    result.badgesDetected.push('엘리베이터 유');
                }
            }

            // Parking counts (strictly match "N대" so "56㎡" area rows right below never leak!)
            const readParkRow = (y1, y2) => {
                const inCnt = parseCountBeforeDae(readBox(g, 340, 389, y1, y2, '', 999));
                const outCnt = parseCountBeforeDae(readBox(g, 390, 430, y1, y2, '', 999));
                const nearCnt = parseCountBeforeDae(readBox(g, 431, 472, y1, y2, '', 999));
                return { inCnt, outCnt, nearCnt, sum: inCnt + outCnt + nearCnt };
            };
            const selfP = readParkRow(392, 404);
            const mechP = readParkRow(366, 379);
            const evNearP = readParkRow(340, 352);
            const totalPark = selfP.sum + mechP.sum + evNearP.sum;
            if (totalPark > 0) {
                result.totalParkingCount = totalPark;
                result.mechanicalParkingCount = mechP.sum;
                const pBits = [];
                if (selfP.sum > 0) pBits.push(`자주식 ${selfP.sum.toLocaleString()}`);
                if (mechP.sum > 0) pBits.push(`기계식 ${mechP.sum.toLocaleString()}`);
                if (evNearP.nearCnt > 0) pBits.push(`인근 ${evNearP.nearCnt.toLocaleString()}`);
                else if (evNearP.sum > 0) pBits.push(`전기차 ${evNearP.sum.toLocaleString()}`);
                // Prefer detailed breakdown over 총괄표제부 Page 1 bare number
                result.buildingSpec.parkingInfo = `총 ${totalPark.toLocaleString()}대${pBits.length > 0 ? ` (${pBits.join(' · ')})` : ''}`;
                if (totalPark >= 10 && !result.badgesDetected.includes('주차 편함')) {
                    result.badgesDetected.push('주차 편함');
                }
            }

            // Permit / Start / Approval Dates (허가일 y=393..415, 착공일 y=359..381, 사용승인일 y=325..350)
            const formatYmdMatch = (rawStr) => {
                const m = String(rawStr || '').match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
                return m ? `${m[1]}. ${String(m[2]).padStart(2, '0')}. ${String(m[3]).padStart(2, '0')}` : '';
            };
            if (!result.permitDate) {
                const pDate = formatYmdMatch(readBox(g, 700, 795, 393, 415, '', 999));
                if (pDate) result.permitDate = pDate;
            }
            if (!result.startDate) {
                const sDate = formatYmdMatch(readBox(g, 700, 795, 359, 381, '', 999));
                if (sDate) result.startDate = sDate;
            }
            if (!result.buildingSpec.approvalDate) {
                const aDate = formatYmdMatch(readBox(g, 700, 795, 325, 350, '', 999));
                if (aDate) result.buildingSpec.approvalDate = aDate;
            }

            // Fallback: check 그밖의 기재사항 (지역/지구 supplement on Page 2 bottom-right if Page 1 zoning was empty)
            if (!result.buildingSpec.zoning) {
                const extraRegion = readBox(g, 620, 790, 120, 165, ' ', 999);
                const mReg = extraRegion.match(/지역\s*[:：]\s*([가-힣0-9]+지역)/);
                if (mReg) result.buildingSpec.zoning = mReg[1];
            }
        }

        // Skip floor table parsing on 총괄표제부 (its table lists 동별 summary, not 층별)
        if (isChonggwal) continue;

        // Find the ACTUAL '층별' header row (NOT a data row like '7층'!)
        const headerRowY = (() => {
            const candidateYs = [];
            for (const it of g) {
                if (it.x >= 108 && it.x <= 145 && it.y >= 280 && it.y <= 425) {
                    if (!candidateYs.some(yy => Math.abs(yy - it.y) <= 4)) candidateYs.push(it.y);
                }
            }
            candidateYs.sort((a, b) => b - a);
            for (const yy of candidateYs) {
                const cellTxt = readBox(g, 108, 148, yy - 5, yy + 5, '', 999);
                const rightHdrTxt = readBox(g, 370, 420, yy - 5, yy + 5, '', 999);
                if (cellTxt.includes('층별') && (rightHdrTxt.includes('면적') || rightHdrTxt.includes('㎡'))) {
                    return yy;
                }
            }
            return null;
        })();

        if (headerRowY !== null) {
            // Dynamically stop above '이 등(초)본은...' certification line (Page 1 ~y=155..172) or footer (을 pages ~y=90)
            const certGlyph = g.find(it => it.x >= 50 && it.x <= 200 && it.y >= 145 && it.y <= 185 && /^[이등초]$/.test(it.s.trim()));
            const certLineTxt = certGlyph ? readBox(g, 50, 320, certGlyph.y - 5, certGlyph.y + 5, '', 999) : '';
            const yMin = (certGlyph && certLineTxt.includes('등(초)본')) ? (certGlyph.y + 8) : 110;

            // Left-half columns: 층별(108..148), 용도(233..373), 면적(374..425)
            extractFloorHalf(g, { fl1: 108, fl2: 148, use1: 233, use2: 373, area1: 374, area2: 425 }, yMin, headerRowY - 8);

            // Check if right half also has '층별' column header (집합 표제부 갑/을, 일반 을)
            const rightFloorHdrTxt = readBox(g, 472, 512, headerRowY - 6, headerRowY + 6, '', 999);
            if (rightFloorHdrTxt.includes('층별')) {
                extractFloorHalf(g, { fl1: 472, fl2: 512, use1: 598, use2: 736, area1: 737, area2: 795 }, yMin, headerRowY - 8);
            }
        }
    }

    // Preserve unmerged sorted floor entries for exact multi-use/academy/근생 area diagnosis
    result.rawFloorEntries = rawFloorEntries
        .slice()
        .sort((a, b) => getLedgerFloorSortKey(a.floor) - getLedgerFloorSortKey(b.floor));

    // Fallback numeric floor counts if Page 1 header failed to parse them
    if (result.groundFloors === 0 || result.basementFloors === 0) {
        let maxG = 0;
        let maxB = 0;
        for (const e of result.rawFloorEntries) {
            const mg = String(e.floor || '').match(/지상\s*(\d+)/);
            const mb = String(e.floor || '').match(/지하\s*(\d+)/);
            if (mg) maxG = Math.max(maxG, parseInt(mg[1], 10));
            if (mb) maxB = Math.max(maxB, parseInt(mb[1], 10));
        }
        if (result.groundFloors === 0 && maxG > 0) result.groundFloors = maxG;
        if (result.basementFloors === 0 && maxB > 0) result.basementFloors = maxB;
    }

    // Aggregate same-floor entries cleanly & sort from deepest basement -> 1F -> top -> 옥탑
    const mergedMap = new Map();
    for (const entry of rawFloorEntries) {
        if (!mergedMap.has(entry.floor)) {
            mergedMap.set(entry.floor, { floor: entry.floor, uses: [], sqm: 0 });
        }
        const bucket = mergedMap.get(entry.floor);
        if (entry.use && !bucket.uses.includes(entry.use)) bucket.uses.push(entry.use);
        bucket.sqm += entry.sqm;
    }

    result.floorRows = Array.from(mergedMap.values())
        .sort((a, b) => getLedgerFloorSortKey(a.floor) - getLedgerFloorSortKey(b.floor))
        .map(b => ({
            floor: b.floor,
            use: b.uses.join(', '),
            area: formatSqmWithPyeong(b.sqm),
            deposit: 0,
            rent: 0,
            maint: 0,
            note: ''
        }));

    return result;
}
window.parseKoreanBuildingLedgerPdf = parseKoreanBuildingLedgerPdf;

function parseKoreanWonToMan(rawStr) {
    const s = String(rawStr || '')
        .replace(/\(.*?\)/g, '')
        .replace(/부가세\s*(?:별도|포함)?/g, '')
        .replace(/,/g, '')
        .trim();
    if (!s || /^(없음|무|무권리|0|0원|문의|협의|별도|-|x)$/i.test(s)) return 0;
    let totalMan = 0;
    const eokM = s.match(/([0-9]+(?:\.[0-9]+)?)\s*억/);
    if (eokM) totalMan += parseFloat(eokM[1]) * 10000;
    const afterEok = eokM ? s.slice(eokM.index + eokM[0].length) : s;
    const cheonM = afterEok.match(/([0-9]+(?:\.[0-9]+)?)\s*천\s*만?/);
    if (cheonM) {
        totalMan += parseFloat(cheonM[1]) * 1000;
    } else {
        const manM = afterEok.match(/([0-9]+(?:\.[0-9]+)?)\s*만/);
        if (manM) totalMan += parseFloat(manM[1]);
        else if (!eokM) {
            const plainNum = s.match(/^([0-9]+(?:\.[0-9]+)?)\s*원?$/);
            if (plainNum) {
                const v = parseFloat(plainNum[1]);
                totalMan += v >= 10000 ? (v / 10000) : v;
            }
        }
    }
    return isNaN(totalMan) ? 0 : Math.round(totalMan * 100) / 100;
}

function formatManKorean(manVal) {
    if (!manVal || manVal <= 0) return '';
    if (manVal >= 10000) {
        const eok = Math.floor(manVal / 10000);
        const rem = Math.round(manVal % 10000);
        return rem > 0 ? `${eok}억 ${rem.toLocaleString()}만원` : `${eok}억원`;
    }
    const rounded = Math.round(manVal * 10) / 10;
    return `${rounded.toLocaleString()}만원`;
}

function extractNaverBlogSpecs(post, tradeOverride = 'auto') {
    if (!post) return null;
    const rawHtmlOrMd = String(post.content || '');

    const imageUrls = [];
    const seenImg = new Set();
    const addImgUrl = (u) => {
        const clean = String(u || '').trim().replace(/raw\.githubusercontent\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)\/main\//g, 'cdn.jsdelivr.net/gh/$1/$2@main/');
        if (clean && /^https?:\/\//i.test(clean) && !seenImg.has(clean)) {
            seenImg.add(clean);
            imageUrls.push(clean);
        }
    };
    for (const m of rawHtmlOrMd.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) addImgUrl(m[1]);
    for (const m of rawHtmlOrMd.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) addImgUrl(m[1]);

    const fullRawContent = rawHtmlOrMd
        .replace(/<style[\s\S]*?<\/style>/gi, '')
        .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]+>/g, ' ')
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/[ \t]+/g, ' ');

    const rawContent = fullRawContent.split(/🏬\s*주요\s*중개\s*이력|주요\s*중개\s*이력|🏬\s*개업공인중개사\s*정보|개업공인중개사\s*정보/)[0];

    const title = String(post.title || '').replace(/\s+/g, ' ').trim();
    const propNo = (typeof getPropertyDisplayNumber === 'function' ? getPropertyDisplayNumber(post) : '') || String(post.id || '').slice(-4);

    const getField = (regex) => {
        const m = rawContent.match(regex);
        return m ? m[1].trim() : '';
    };

    const locField = getField(/(?:소재지|위치|주소)\s*:\s*([^\n]+)/i);
    const rawAddrSource = String(post.address || locField || '').replace(/\s+/g, ' ').trim();
    const normalizedAddr = (typeof normalizeDaeguGyeongbukAddress === 'function')
        ? normalizeDaeguGyeongbukAddress(rawAddrSource, { coords: post.coordinates, titleHint: title })
        : rawAddrSource;

    const fullText = `${normalizedAddr} ${post.address || ''} ${title} ${rawContent}`;

    const isGyeongsan = /경산시|경산\s|경산상가|경산사무실|경산건물|옥산동|정평동|중방동|중산동|사정동|임당역|영남대역|펜타힐즈/.test(`${normalizedAddr} ${title}`);
    const mGbCity = `${normalizedAddr} ${title}`.match(/(경산시|칠곡군|구미시|포항시|경주시|영천시|김천시|안동시|상주시|문경시|청도군|고령군|성주군)/);
    const mDaeguGu = `${normalizedAddr} ${title}`.match(/(수성구|달서구|달성군|군위군|중구|동구|서구|남구|북구)/);

    let sido = '대구광역시';
    let cityShort = '대구';
    let gu = mDaeguGu ? mDaeguGu[1] : '수성구';

    if (mGbCity) {
        sido = '경상북도';
        gu = mGbCity[1];
        cityShort = gu.replace(/[시군]$/, '');
    } else if (isGyeongsan) {
        sido = '경상북도';
        gu = '경산시';
        cityShort = '경산';
    } else if (normalizedAddr.startsWith('경상북도')) {
        sido = '경상북도';
        cityShort = gu.replace(/[시군]$/, '') || '경북';
    }

    const addrDongMatch = normalizedAddr.match(/([가-힣]{1,6}(?:동[0-9]가|로[0-9]가|동|읍|면|리))(?:\s|$)/g);
    let dong = '';
    let eup = '';
    if (addrDongMatch && addrDongMatch.length > 0) {
        const cleanedTokens = addrDongMatch.map(x => x.trim()).filter(x => !/^(?:광역시|특별시|경상북도|경상남도|대구시)$/.test(x));
        const eupTok = cleanedTokens.find(x => /(?:읍|면)$/.test(x));
        const dongOrRiTok = cleanedTokens.find(x => /(?:동[0-9]가|로[0-9]가|동|리)$/.test(x));
        if (eupTok) eup = eupTok;
        dong = dongOrRiTok || eupTok || '';
    }
    if (!dong) {
        const mDongFallback = `${post.address || ''} ${title}`.match(/([가-힣]{2,6}(?:동[0-9]*가?|로[0-9]*가?|읍|면|리))(?![가-힣])/);
        if (mDongFallback && !/(?:부동산|자동차|운동|공동|활동|노동|유동|변동|자동|수동|이동|행동|원룸|투룸)$/.test(mDongFallback[1])) {
            dong = mDongFallback[1];
        }
    }
    const dongSearch = dong.replace(/[0-9]+가$/, '');
    const cleanAddr = normalizedAddr || (sido === '대구광역시' ? `대구광역시 ${gu} ${dong}`.trim() : `${sido} ${gu} ${dong}`.trim());
    const shortLoc = cleanAddr.replace('대구광역시 ', '대구 ').replace('경상북도 ', '').trim();

    const deposit = getField(/보증금\s*:\s*([^\n]+)/i);
    const rent = getField(/(?:월세|임대료)\s*:\s*([^\n]+)/i);
    const salePrice = getField(/매매가\s*:\s*([^\n]+)/i);
    const maintFee = getField(/공용\s*관리비\s*:\s*([^\n]+)/i) || getField(/관리비\s*:\s*([^\n]+)/i);
    const indivFee = (getField(/개별\s*관리비\s*:\s*([^\n]+)/i) || '실비정산').replace(/개별정산/g, '실비정산');
    let keyMoney = getField(/권리금(?:\([^)]*\))?\s*:\s*([^\n]+)/i);
    const isNoKeyMoney = /무권리|권리금\s*없음|권리금\s*0/.test(fullText);
    if (!keyMoney) keyMoney = isNoKeyMoney ? '무권리 (권리금 없음)' : '현장 협의';

    const yieldMatch = fullText.match(/수익률\s*[:：]?\s*([0-9]+(?:\.[0-9]+)?)\s*(?:%|프로)/);
    const yieldRate = yieldMatch ? `${yieldMatch[1]}%` : '';
    const yieldRateNum = yieldMatch ? parseFloat(yieldMatch[1]) : 0;

    // Extract embedded current rental income inside sale features (e.g. "보증금 2.2억원, 월세 1053만원" or "보5000만/월320만")
    let embeddedDepositMan = 0;
    let embeddedRentMan = 0;
    let embeddedFullRentMan = 0;
    const embMatch = rawContent.match(/(?:보증금|보)\s*([0-9.,]+\s*(?:억(?:\s*[0-9.,]+\s*천?만?)?|천만?|만)원?)\s*[,/\s]+(?:월세|월)\s*([0-9.,]+\s*(?:억(?:\s*[0-9.,]+\s*천?만?)?|천만?|만)원?)/);
    if (embMatch) {
        embeddedDepositMan = parseKoreanWonToMan(embMatch[1]);
        embeddedRentMan = parseKoreanWonToMan(embMatch[2]);
    }
    const fullOccMatch = rawContent.match(/만실\s*시[^\n]*?(?:월세|월)\s*([0-9.,]+\s*(?:억(?:\s*[0-9.,]+\s*천?만?)?|천만?|만)원?)/);
    if (fullOccMatch) {
        embeddedFullRentMan = parseKoreanWonToMan(fullOccMatch[1]);
    }

    // Parse "💼본 건물 현황💼" floor-by-floor breakdown lines
    const floorBreakdownLines = [];
    const bldgStatusMatch = rawContent.match(/(?:💼|🏢)?\s*본\s*건물\s*현황\s*(?:💼|🏢)?([\s\S]*?)(?=📢|⭐|🏬|$)/);
    if (bldgStatusMatch) {
        bldgStatusMatch[1].split('\n').forEach(line => {
            const cl = line.trim();
            if (/^(?:지하\s*\d+층|\d+층|옥탑|B\d)/.test(cl) && cl.length >= 4 && cl.length <= 120) {
                floorBreakdownLines.push(cl);
            }
        });
    }

    // Parse "[본 건물 내 다른 매물]" / "💼본 건물의 다른매물💼" / "[해당건물 내 다른 매물]" (present in 70+ rental listings!)
    const otherUnitsLines = [];
    const otherUnitsMatch = rawContent.match(/(?:💼|🏢|📌)?\s*\[?\s*(?:본|해당)\s*건물(?:의|\s*내)?\s*다른\s*매물\s*\]?\s*(?:💼|🏢|📌)?([\s\S]*?)(?=🏬|📢|⭐|$)/);
    if (otherUnitsMatch) {
        otherUnitsMatch[1].split('\n').forEach(line => {
            const cl = line.replace(/개별정산/g, '실비정산').trim();
            if (/(?:지하\s*\d+층|\d+(?:~\d+)?층|\d+호|평|보[0-9]|월[0-9])/.test(cl) && cl.length >= 6 && cl.length <= 150) {
                if (!/중개|대표|연락처|등록번호/.test(cl)) otherUnitsLines.push(cl);
            }
        });
    }

    // Extract zoning, rental VAT/interior & special sale traits
    const zoningMatch = fullText.match(/(중심상업지역|일반상업지역|근린상업지역|유통상업지역|준주거지역|제[123]종일반주거지역|전용주거지역|준공업지역|일반공업지역|자연녹지지역)/);
    const zoning = zoningMatch ? zoningMatch[1] : '';
    const isClearable = /명도\s*가능|전체\s*명도|직접\s*사용|즉시\s*입주/.test(fullText);
    const isRemodeled = /리모델링|올수리/.test(fullText);
    const isExpandableLand = /추가\s*매입|인접\s*(?:대지|부지)|2개\s*필지|다필지/.test(fullText);
    const hasOwnerUnit = /주인세대/.test(fullText);
    const isFullOccupied = /만실|공실\s*(?:없음|염려\s*없|걱정\s*없)|장기\s*임차/.test(fullText);
    const hasRentVat = /부가세\s*별도|VAT\s*별도/i.test(`${rent} ${rawContent}`);
    const hasInteriorReady = /인테리어\s*완비|시설\s*완비|풀\s*인테리어|최신\s*인테리어|기본\s*인테리어|올수리|리모델링/.test(fullText);

    const detectedTrade = (/매매/.test(title) || /거래형태\s*:\s*매매/.test(rawContent) || Boolean(salePrice)) ? '매매' : '임대';
    const trade = (tradeOverride && tradeOverride !== 'auto')
        ? ((tradeOverride === 'rent' || tradeOverride.startsWith('rent_')) ? '임대' : '매매')
        : detectedTrade;

    let propInfoSection = rawContent;
    const infoHeaderMatch = rawContent.match(/(?:🏢)?\s*매물\s*정보\s*(?:🏢)?/);
    if (infoHeaderMatch) {
        propInfoSection = rawContent.slice(infoHeaderMatch.index + infoHeaderMatch[0].length);
        propInfoSection = propInfoSection.split(/⭐\s*매물\s*특징|📢|💼\s*본\s*건물|🏬/)[0];
    } else {
        const firstCheckIdx = rawContent.indexOf('✅');
        if (firstCheckIdx >= 0) {
            propInfoSection = rawContent.slice(firstCheckIdx).split(/⭐\s*매물\s*특징|📢|💼\s*본\s*건물|🏬/)[0];
        } else {
            propInfoSection = rawContent.split(/⭐\s*매물\s*특징|💼\s*본\s*건물|🏬/)[0];
        }
    }

    const statutoryLines = [];
    const infoLines = propInfoSection.split('\n');
    for (let i = 0; i < infoLines.length; i++) {
        const line = infoLines[i].trim();
        if (line.startsWith('✅')) {
            let cleanLine = line.replace(/^✅\s*/, '').replace(/：/g, ':').replace(/개별정산/g, '실비정산').trim();
            if (i + 1 < infoLines.length) {
                const nextLine = infoLines[i + 1].trim();
                if (nextLine.startsWith('(') && !nextLine.startsWith('✅')) {
                    cleanLine += ' ' + nextLine.replace(/개별정산/g, '실비정산');
                    i++;
                }
            }
            if (cleanLine.includes(':') && !/중개$/.test(cleanLine)) {
                statutoryLines.push(cleanLine);
            }
        }
    }

    const getInfoField = (regex) => {
        const mInfo = propInfoSection.match(regex);
        if (mInfo) return mInfo[1].trim();
        return getField(regex);
    };
    const parseAreaSpec = (rawVal) => {
        const clean = String(rawVal || '').trim();
        if (!clean) return { raw: '', pyeong: 0, m2: 0 };
        const pm = clean.match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
        const mm = clean.match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
        let pyeong = pm ? Math.round(parseFloat(pm[1]) * 100) / 100 : 0;
        let m2 = mm ? Math.round(parseFloat(mm[1]) * 100) / 100 : (pyeong > 0 ? Math.round(pyeong * 3.3058 * 100) / 100 : 0);
        if (!pyeong && m2 > 0) pyeong = Math.round((m2 / 3.3058) * 100) / 100;
        return { raw: clean, pyeong, m2 };
    };

    const supplyAreaRaw = getInfoField(/공급\s*면적\s*:\s*([^\n]+)/i);
    const contractAreaRaw = getInfoField(/계약\s*면적\s*:\s*([^\n]+)/i);
    const exclusiveAreaRaw = getInfoField(/전용\s*면적\s*:\s*([^\n]+)/i);
    const landAreaRaw = getInfoField(/대지\s*면적\s*:\s*([^\n]+)/i);
    const buildingAreaRaw = getInfoField(/건축\s*면적\s*:\s*([^\n]+)/i);
    const totalFloorAreaRaw = getInfoField(/연면적\s*:\s*([^\n]+)/i);
    const genericAreaRaw = getInfoField(/(?:^|\n)\s*(?:✅\s*)?(?:면적|평수)\s*:\s*([^\n]+)/i);

    const supplyAreaSpec = parseAreaSpec(supplyAreaRaw || contractAreaRaw);
    const exclusiveAreaSpec = parseAreaSpec(exclusiveAreaRaw);
    const landAreaSpec = parseAreaSpec(landAreaRaw);
    const buildingAreaSpec = parseAreaSpec(buildingAreaRaw);
    const totalFloorAreaSpec = parseAreaSpec(totalFloorAreaRaw);
    const genericAreaSpec = parseAreaSpec(genericAreaRaw);

    const isFood = /식당|음식점|고기집|카페|베이커리|브런치|주점|호프|치킨|분식|밀키트|요식업/.test(title);
    const isMedical = /병원|의원|한의원|치과|내과|피부과|약국|물리치료|클리닉/.test(title);
    const isEdu = /학원|교습소|공부방|독서실|스터디카페/.test(title);
    const isBeautyFit = /뷰티샵|미용실|네일|피부관리|에스테틱|필라테스|PT샵|헬스|운동시설|체육시설|공방|플랜트샵|연습실/.test(title);
    const isOfficeTitle = /사무실|오피스|사옥/.test(title);
    const isFactoryTitle = /공장|창고|지식산업센터/.test(title);

    let mainType = '상가';
    let archetype = 'retail';
    let saleSubType = ''; // 'sale_yield' | 'sale_hq' | 'sale_land' | 'sale_unit' | 'sale_mixed'
    let rentSubType = ''; // 'rent_office' | 'rent_medical' | 'rent_edu' | 'rent_food' | 'rent_retail'
    if (trade === '매매') {
        archetype = 'sale';
        if (tradeOverride && tradeOverride.startsWith('sale_')) {
            saleSubType = tradeOverride;
        } else if (/신축부지|토지매매|신축 추천/.test(fullText) || isExpandableLand) {
            saleSubType = 'sale_land';
        } else if (/상가주택/.test(title) || hasOwnerUnit) {
            saleSubType = 'sale_mixed';
        } else if (!landAreaSpec.pyeong && !totalFloorAreaSpec.pyeong && (/구분상가|단지내|호실|지식산업센터|아파트상가|사무실\s*매매/.test(fullText) || exclusiveAreaSpec.pyeong > 0)) {
            saleSubType = 'sale_unit';
        } else if (/사옥|명도가능|명도 가능|직접장사|직접 사용/.test(title) && !yieldRate) {
            saleSubType = 'sale_hq';
        } else {
            saleSubType = 'sale_yield';
        }

        if (saleSubType === 'sale_land') mainType = '신축부지·건물';
        else if (saleSubType === 'sale_mixed' || /상가주택/.test(title)) mainType = '상가주택';
        else if (saleSubType === 'sale_unit') mainType = isFactoryTitle ? '지식산업센터' : (/사무실|오피스/.test(title) ? '오피스·구분상가' : '구분상가');
        else if (saleSubType === 'sale_hq') mainType = /꼬마빌딩/.test(title) ? '사옥·꼬마빌딩' : '사옥·상가건물';
        else if (/꼬마빌딩|빌딩\s*매매|주차장빌딩/.test(title)) mainType = '꼬마빌딩';
        else if (/건물\s*매매|상가건물|통상가|통건물/.test(title)) mainType = '상가건물';
        else mainType = '상가';
    } else {
        if (tradeOverride && tradeOverride.startsWith('rent_')) {
            rentSubType = tradeOverride;
        } else if (isFood) {
            rentSubType = 'rent_food';
        } else if (isMedical) {
            rentSubType = 'rent_medical';
        } else if (isEdu) {
            rentSubType = 'rent_edu';
        } else if (isBeautyFit && !isOfficeTitle) {
            rentSubType = 'rent_retail';
        } else if (isOfficeTitle) {
            rentSubType = 'rent_office';
        } else if (isFactoryTitle || /상가/.test(title)) {
            rentSubType = 'rent_retail';
        } else if (/사무실/.test(rawContent)) {
            rentSubType = 'rent_office';
        } else {
            rentSubType = 'rent_retail';
        }

        if (rentSubType === 'rent_food') {
            archetype = 'food';
            mainType = /카페|브런치/.test(title) && !/식당|음식점/.test(title) ? '카페 상가' : '식당 상가';
        } else if (rentSubType === 'rent_medical') {
            archetype = 'medical_edu';
            mainType = '병의원 상가';
        } else if (rentSubType === 'rent_edu') {
            archetype = 'medical_edu';
            mainType = '학원 상가';
        } else if (rentSubType === 'rent_office') {
            archetype = 'office';
            mainType = '사무실';
        } else {
            archetype = 'retail';
            mainType = isBeautyFit ? '뷰티·상가' : (isFactoryTitle ? '공장·창고' : '상가');
        }
    }

    const shortTypeWord = mainType.includes('신축부지') ? '신축부지'
        : (mainType.includes('꼬마빌딩') ? '꼬마빌딩'
        : (mainType.includes('상가주택') ? '상가주택'
        : (mainType.includes('구분상가') ? '구분상가'
        : (mainType.includes('건물') ? '상가건물'
        : (mainType.includes('사무실') ? '사무실'
        : (mainType.includes('식당') ? '식당 상가'
        : (mainType.includes('카페') ? '카페 상가'
        : (mainType.includes('병의원') ? '병의원'
        : (mainType.includes('학원') ? '학원'
        : '상가')))))))));

    const primaryAreaSpec = (trade === '매매' && landAreaSpec.raw && saleSubType === 'sale_land')
        ? landAreaSpec
        : (exclusiveAreaSpec.raw
            ? exclusiveAreaSpec
            : (totalFloorAreaSpec.raw ? totalFloorAreaSpec : (genericAreaSpec.raw ? genericAreaSpec : (supplyAreaSpec.raw ? supplyAreaSpec : landAreaSpec))));
    const rawArea = primaryAreaSpec.raw || getField(/(?:전용면적|공급면적|계약면적|연면적|대지면적|면적|평수)\s*:\s*([^\n]+)/i);
    let pyeongNum = primaryAreaSpec.pyeong;
    let m2Num = primaryAreaSpec.m2;
    if (!pyeongNum && !m2Num) {
        const pMatch = (rawArea + ' ' + title + ' ' + rawContent).match(/([0-9]+(?:\.[0-9]+)?)\s*평/);
        if (pMatch) pyeongNum = Math.round(parseFloat(pMatch[1]) * 100) / 100;
        const m2Match = (rawArea + ' ' + rawContent).match(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i);
        m2Num = m2Match ? Math.round(parseFloat(m2Match[1]) * 100) / 100 : (pyeongNum > 0 ? Math.round(pyeongNum * 3.3058 * 100) / 100 : 0);
        if (!pyeongNum && m2Num > 0) pyeongNum = Math.round((m2Num / 3.3058) * 100) / 100;
    }

    const totalFloor = getInfoField(/총\s*층\s*수?\s*:\s*([^\n]+)/i);
    const currentFloor = getInfoField(/해당\s*층\s*수?\s*:\s*([^\n]+)/i)
        || getInfoField(/(?<!총\s*)층\s*수?\s*:\s*([^\n]+)/i)
        || ((title.match(/([0-9]+층|지하[0-9]+층|1층|통건물)/) || [])[1] || '상세 문의');
    const floor = currentFloor;

    const parking = getInfoField(/주차\s*:\s*([^\n]+)/i) || (/주차/.test(title) ? '주차 편리 (전용 주차공간 확보)' : '건물 내 주차 가능');
    const usage = getInfoField(/(?:중개대상물\s*종류|건축물\s*용도|용도)\s*:\s*([^\n]+)/i) || (archetype === 'office' ? '업무시설 / 근린생활시설' : '근린생활시설');
    const direction = getInfoField(/방향\s*:\s*([^\n]+)/i);
    const moveIn = getInfoField(/(?:입주\s*가능일|입주시기|입주)\s*:\s*([^\n]+)/i) || (/즉시/.test(fullText) ? '즉시 입주 가능 (상호 협의)' : '상호 협의 가능');
    const approvalDate = getInfoField(/(?:사용승인일|준공일)\s*:\s*([^\n]+)/i);
    const restroom = getInfoField(/(?:욕실\s*수|화장실)\s*:\s*([^\n]+)/i) || (/내부화장실/.test(fullText) ? '내부 화장실 완비' : '층별 남녀구분 화장실');
    const elevator = getInfoField(/엘리베이터\s*:\s*([^\n]+)/i) || (/엘리베이터|승강기|엘베/.test(fullText) ? '승강기(엘리베이터) 운행 중' : '');
    const customRecBiz = getField(/추천\s*업종\s*:\s*([^\n]+)/i);

    const hvacMatch = fullText.match(/(천장형\s*냉난방기\s*[0-9]*대?|시스템\s*에어컨\s*[0-9]*대?|냉난방기\s*완비|에어컨\s*[0-9]*대)/);
    const hvacInfo = hvacMatch ? hvacMatch[1].replace(/\s+/g, ' ') : '';
    const fixedParkMatch = fullText.match(/고정주차\s*([0-9]+\s*대)/);
    const fixedParkInfo = fixedParkMatch ? `고정주차 ${fixedParkMatch[1]}` : '';

    const featMatches = [...rawContent.matchAll(/(?:^|\n)\s*(?:🔎|▶|•|✔|✓|★)\s*([^\n]+)/g)]
        .map(m => m[1].replace(/개별정산/g, '실비정산').trim())
        .filter(line => {
            if (line.length < 4) return false;
            if (/3548-4000|746-7114|2024-00085|12-25-21|등록번호|매수신청대리인|최가네부동산|수성동1가\s*72-3/.test(line)) return false;
            if (/^[0-9-\s]+$/.test(line)) return false;
            if (/^(위치|소재지|보증금|월세|매매가|관리비|공용관리비|개별관리비|권리금|전용면적|공급면적|대지면적|건축면적|연면적|면적|해당\s*층|총\s*층|층수|방\s*수|욕실\s*수|엘리베이터|중개대상물|거래형태|주차|용도|방향|입주|사용승인일|화장실|매물번호|추천\s*업종)\s*:/.test(line)) return false;
            return true;
        });

    const coordLandmark = findNearestDaeguLandmarkByCoords(post.coordinates);
    const bldgMatch = title.match(/([가-힣A-Za-z0-9]{2,16}(?:타워[A-Za-z0-9]*|빌딩|스퀘어|메디타워|센트레빌|디센터|디아너스|파크드림[A-Za-z]?))/);
    const rawBldgName = bldgMatch ? bldgMatch[1] : '';
    const bldgName = /^(?:주차장빌딩|꼬마빌딩|상가빌딩|메디컬빌딩|오피스빌딩|신축빌딩|근생빌딩|수익형빌딩|전용빌딩)$/.test(rawBldgName) ? '' : rawBldgName;

    const titleAndFeaturesText = `${title} ${featMatches.join(' ')}`;
    const intersectionMatch = titleAndFeaturesText.match(/([가-힣]{2,6}(?:네거리|오거리|육거리|삼거리|교차로))/);
    const stationRegex = /(반월당역|범어역|대구은행역|수성구청역|만촌역|담티역|연호역|대공원역|고산역|신매역|사월역|정평역|임당역|영남대역|동대구역|대구역|중앙로역|명덕역|교대역|영대병원역|현충로역|안지랑역|대명역|서부정류장역|송현역|월촌역|상인역|월배역|진천역|대곡역|화원역|설화명곡역|신천역|칠성시장역|내당역|반고개역|청라언덕역|경대병원역|수성시장역|수성구민운동장역|황금역|어린이세상역|지산역|범물역|용지역|두류역|감삼역|죽전역|용산역|이곡역|성서산업단지역|계명대역|강창역|대실역|문양역|아양교역|동촌역|해안역|방촌역|용계역|율하역|신기역|반야월역|각산역|안심역|서대구역|칠곡경대병원역|팔거역|동천역|칠곡운암역|구암역|태전역|매천역|매천시장역|팔달역|공단역|만평역|팔달시장역|원대역|북구청역|달성공원역|서문시장역|남산역|건들바위역|대봉교역|다사역|경산역|대구한의대학교병원역)/;
    const stationInTitleOrFeat = titleAndFeaturesText.match(stationRegex);

    const hotSpotList = [
        '수성알파시티', '알파시티', '동성로', '반월당', '수성못', '들안길', '펜타힐즈', '옥산2지구',
        '달구벌대로', '국채보상로', '국채보상공원', '동대구로', '신천대로', '법원', '서부시장', '신천시장',
        '목련시장', '영선시장', '계명대학교', '경북대학교병원', '대구스타디움', '어린이세상', '동촌유원지',
        '효성병원', '수성보건소', '성서이마트', '동화지구', '서구청', '신서혁신도시', '통신골목', '2.28공원',
        '이시아폴리스', '대구시청 이전', '영남이공대', '세천지구', '웨딩골목'
    ];
    const detectedHotSpots = hotSpotList.filter(hs => titleAndFeaturesText.includes(hs));

    let landmark = '';
    let shortLandmark = '';
    const stationName = stationInTitleOrFeat ? stationInTitleOrFeat[1] : (coordLandmark && /역$/.test(coordLandmark.shortName) ? coordLandmark.shortName : '');

    if (detectedHotSpots.includes('수성알파시티') || detectedHotSpots.includes('알파시티')) {
        shortLandmark = '수성알파시티';
        landmark = `수성알파시티 인근${bldgName ? ` (${bldgName})` : ''}`;
    } else if (detectedHotSpots.includes('펜타힐즈')) {
        shortLandmark = '펜타힐즈';
        landmark = `펜타힐즈 상권 인근${bldgName ? ` (${bldgName})` : ''}`;
    } else if (stationInTitleOrFeat) {
        shortLandmark = stationInTitleOrFeat[1];
        landmark = `${stationInTitleOrFeat[1]} 인근${bldgName ? ` (${bldgName})` : ''}`;
    } else if (intersectionMatch) {
        shortLandmark = intersectionMatch[1];
        landmark = `${intersectionMatch[1]} 인근 대로변${bldgName ? ` (${bldgName})` : ''}`;
    } else if (coordLandmark) {
        shortLandmark = coordLandmark.shortName;
        landmark = `${coordLandmark.name}${bldgName ? ` (${bldgName})` : ''}`;
    } else if (detectedHotSpots.length > 0) {
        shortLandmark = detectedHotSpots[0];
        landmark = `${detectedHotSpots[0]} 인근${bldgName ? ` (${bldgName})` : ''}`;
    } else if (bldgName) {
        shortLandmark = bldgName;
        landmark = `${dong || gu} 대로변 (${bldgName})`;
    } else {
        shortLandmark = dong ? `${dong} 대로변` : `${gu} 중심상권`;
        landmark = shortLandmark;
    }

    const highlights = [];
    if (trade === '매매') {
        if (yieldRate) highlights.push(`수익률 ${yieldRate}`);
        if (saleSubType === 'sale_land') highlights.push('신축부지 추천');
        if (isClearable && /명도/.test(fullText)) highlights.push('명도 가능');
        if (isRemodeled) highlights.push('리모델링 완료');
        if (zoning) highlights.push(zoning);
        if (isFullOccupied) highlights.push('만실 장기임차');
        if (hasOwnerUnit) highlights.push('주인세대 포함');
        if (/사옥/.test(title)) highlights.push('사옥 추천');
    } else {
        if (isNoKeyMoney) highlights.push('무권리');
        if (/인테리어|시설완비|시설 완비|올수리/.test(fullText)) highlights.push('인테리어 완비');
    }
    if (/초역세권|역세권/.test(titleAndFeaturesText) || stationInTitleOrFeat) highlights.push('초역세권');
    if (fixedParkInfo) highlights.push(fixedParkInfo);
    else if (/주차편리|주차 편리|주차완비|주차 매우/.test(titleAndFeaturesText)) highlights.push('주차 편리');
    if (/코너/.test(titleAndFeaturesText)) highlights.push('코너 가시성');
    if (/렌트프리/.test(titleAndFeaturesText) && trade === '임대') highlights.push('렌트프리 협의');
    if (/1층/.test(currentFloor) || /1층/.test(title)) highlights.push('1층 매장');
    if (highlights.length === 0) highlights.push('대로변 핵심입지');

    return {
        id: post.id,
        propNo,
        title,
        sido,
        cityShort,
        gu,
        dong,
        dongSearch,
        eup,
        cleanAddr,
        shortLoc,
        detectedTrade,
        trade,
        saleSubType,
        rentSubType,
        mainType,
        shortTypeWord,
        archetype,
        deposit,
        rent,
        salePrice,
        yieldRate,
        yieldRateNum,
        embeddedDepositMan,
        embeddedRentMan,
        embeddedFullRentMan,
        floorBreakdownLines,
        otherUnitsLines,
        zoning,
        isClearable,
        isRemodeled,
        isExpandableLand,
        hasOwnerUnit,
        isFullOccupied,
        hasRentVat,
        hasInteriorReady,
        maintFee,
        indivFee,
        keyMoney,
        isNoKeyMoney,
        pyeongNum,
        m2Num,
        rawArea,
        supplyAreaRaw,
        contractAreaRaw,
        exclusiveAreaRaw,
        landAreaRaw,
        buildingAreaRaw,
        totalFloorAreaRaw,
        supplyAreaSpec,
        exclusiveAreaSpec,
        landAreaSpec,
        buildingAreaSpec,
        totalFloorAreaSpec,
        floor,
        currentFloor,
        totalFloor,
        parking,
        fixedParkInfo,
        hvacInfo,
        usage,
        direction,
        moveIn,
        approvalDate,
        restroom,
        elevator,
        customRecBiz,
        statutoryLines,
        featMatches,
        landmark,
        shortLandmark,
        stationName,
        detectedHotSpots,
        bldgName,
        highlights,
        imageUrls
    };
}

function buildNaverBlogFinancialAnalysis(sp) {
    const depMan = parseKoreanWonToMan(sp.deposit) || sp.embeddedDepositMan || 0;
    const rentMan = parseKoreanWonToMan(sp.rent) || sp.embeddedRentMan || 0;
    const maintMan = parseKoreanWonToMan(sp.maintFee);
    const saleMan = parseKoreanWonToMan(sp.salePrice);

    const exP = sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0 ? sp.exclusiveAreaSpec.pyeong : 0;
    const supP = sp.supplyAreaSpec && sp.supplyAreaSpec.pyeong > 0 ? sp.supplyAreaSpec.pyeong : 0;
    const landP = sp.landAreaSpec && sp.landAreaSpec.pyeong > 0 ? sp.landAreaSpec.pyeong : 0;
    const bldgP = sp.buildingAreaSpec && sp.buildingAreaSpec.pyeong > 0 ? sp.buildingAreaSpec.pyeong : 0;
    const grossP = sp.totalFloorAreaSpec && sp.totalFloorAreaSpec.pyeong > 0 ? sp.totalFloorAreaSpec.pyeong : 0;
    const refPyeong = exP > 0 ? exP : (grossP > 0 ? grossP : (sp.pyeongNum > 0 ? sp.pyeongNum : 0));
    const areaKindLabel = exP > 0 ? '전용면적' : (grossP > 0 ? '연면적' : '면적');

    const bullets = [];
    let exclusiveRatio = 0;
    if (exP > 0 && supP > exP) {
        exclusiveRatio = Math.round((exP / supP) * 100);
        if (exclusiveRatio >= 35 && exclusiveRatio <= 98) {
            bullets.push(`전용률 분석 : 약 ${exclusiveRatio}% (공급 ${supP}평 중 실사용 전용 ${exP}평) — ${exclusiveRatio >= 62 ? '실사용 공간 효율이 매우 뛰어난 구조입니다.' : '승강기·주차·로비 등 공용 인프라가 쾌적하게 관리되는 빌딩입니다.'}`);
        }
    }

    if (sp.trade === '매매') {
        if (saleMan > 0) {
            bullets.push(`매매가 기준 : ${sp.salePrice || formatManKorean(saleMan)}${sp.zoning ? ` (${sp.zoning})` : ''}`);

            // 대지 평당가 & 연면적/전용 평당가 동시 산출
            if (landP >= 5) {
                const landPerP = Math.round((saleMan / landP) * 10) / 10;
                if (landPerP >= 50 && landPerP <= 80000) {
                    bullets.push(`대지 평당 매매가 : 대지면적 ${landP}평 기준 평당 약 ${formatManKorean(landPerP)} 수준`);
                }
            }
            if (grossP >= 5 && grossP !== landP) {
                const grossPerP = Math.round((saleMan / grossP) * 10) / 10;
                if (grossPerP >= 30 && grossPerP <= 60000) {
                    bullets.push(`연면적 평당 매매가 : 연면적 ${grossP}평 기준 평당 약 ${formatManKorean(grossPerP)} 수준`);
                }
            } else if (!landP && refPyeong >= 5) {
                const unitPerP = Math.round((saleMan / refPyeong) * 10) / 10;
                if (unitPerP >= 30 && unitPerP <= 60000) {
                    bullets.push(`${areaKindLabel} 평당 단가 : ${refPyeong}평 기준 평당 약 ${formatManKorean(unitPerP)} 수준`);
                }
            }

            // 건폐율 & 현황 연면적/대지 비율
            if (landP >= 10 && bldgP > 0) {
                const bcr = Math.round((bldgP / landP) * 1000) / 10;
                const far = grossP > 0 ? Math.round((grossP / landP) * 1000) / 10 : 0;
                if (bcr >= 10 && bcr <= 95) {
                    bullets.push(`건축 규모 비율 : 건축면적 약 ${bldgP}평(건폐율 약 ${bcr}%)${far > 0 ? ` · 연면적 약 ${grossP}평(현황 연면적/대지 약 ${far}%)` : ''}`);
                }
            }

            // 실투자금 & 실제 수익률 계산 (임대 현황이 있는 경우)
            if (rentMan > 0) {
                const realInvestMan = Math.max(saleMan - depMan, 0);
                const annualRentMan = Math.round(rentMan * 12);
                const calcYield = realInvestMan > 0 ? Math.round((annualRentMan / realInvestMan) * 10000) / 100 : 0;
                bullets.push(`현재 임대수익 & 실투자금 : 보증금 ${formatManKorean(depMan || 0) || '0원'} 승계 시 실투자금 약 ${formatManKorean(realInvestMan)} / 월 임대수익 약 ${formatManKorean(rentMan)}(연 약 ${formatManKorean(annualRentMan)})${calcYield >= 1 && calcYield <= 25 ? ` → 실투자금 기준 연 수익률 약 ${calcYield}%` : ''}`);
                if (sp.embeddedFullRentMan > rentMan) {
                    const fullAnnual = Math.round(sp.embeddedFullRentMan * 12);
                    const fullYield = realInvestMan > 0 ? Math.round((fullAnnual / realInvestMan) * 10000) / 100 : 0;
                    bullets.push(`만실 전환 시 기대 수익 : 월 약 ${formatManKorean(sp.embeddedFullRentMan)}(연 약 ${formatManKorean(fullAnnual)})${fullYield >= 1 && fullYield <= 25 ? ` → 예상 수익률 약 ${fullYield}%까지 상승 여력` : ''}`);
                }
            } else if (sp.yieldRateNum > 0 && sp.yieldRateNum <= 20) {
                const estAnnualMan = Math.round(saleMan * (sp.yieldRateNum / 100));
                bullets.push(`안내 수익률 기준 분석 : 연 수익률 ${sp.yieldRate} 적용 시 연 약 ${formatManKorean(estAnnualMan)} (월 약 ${formatManKorean(Math.round(estAnnualMan / 12))}) 규모 임대수익 기대`);
            }

            // 대출 레버리지 참고 시뮬레이션 (담보대출 60% 가정)
            if (saleMan >= 15000) {
                const loan60 = Math.round(saleMan * 0.6);
                const equityNeed = Math.max(saleMan - loan60 - depMan, Math.round(saleMan * 0.25));
                bullets.push(`금융 레버리지 참고 (담보대출 60% 가정 시) : 예상 대출 약 ${formatManKorean(loan60)} 활용 시 필요 자기자본 약 ${formatManKorean(equityNeed)} 내외 (※ 실제 한도·금리는 매수자 신용·업종·감정가별 상이)`);
            }

            // 매매유형별 핵심 가치 포인트
            if (sp.saleSubType === 'sale_hq') {
                bullets.push(`자가 사옥·직접 사용 메리트 : 매달 소멸되는 고액 월세와 향후 임대료 인상·명도 걱정을 원천 차단하고, 인테리어 투자금이 그대로 본인 자산 가치로 축적됩니다.`);
            } else if (sp.saleSubType === 'sale_land') {
                bullets.push(`신축·개발 보유 전략 : ${rentMan > 0 ? `착공 전까지 현재 임대수익(월 약 ${formatManKorean(rentMan)})으로 보유 금융비용 부담을 완화할 수 있으며, ` : ''}${sp.isExpandableLand ? '인접 필지 추가 매입을 통한 대형 신축 부지 확장성까지 겸비한 희소 입지입니다.' : '대로변 토지 희소성 덕분에 신축·리모델링 시 임대 단가와 자산 가치의 동반 상승을 기대할 수 있습니다.'}`);
            } else {
                bullets.push(`취득·세무 실무 참고 : 상업용 부동산 취득세(기본 4.6%)와 건물분 부가가치세(토지분 면세 · 포괄양수도 요건 충족 시 부가세 부담 절감 가능)까지 계약 전 투명하게 안내해 드립니다.`);
            }
        } else {
            bullets.push(`매매 조건 안내 : 매매가 및 층별 임대차 상세 내역은 매도인 요청에 따라 현장 미팅·전화 상담 시 투명하게 브리핑해 드립니다.`);
            bullets.push(`투자·사옥 비교 포인트 : 자가 사옥 직접 사용 시 월세 절감 효과와 수익형 임대 운영 시 예상 수익률, 대출 가능 한도 및 포괄양수도 세무 조건을 한 번에 비교해 드립니다.`);
        }
    } else {
        // 🔑 V10 임대 전용 초정밀 비용·운영 시뮬레이션 (5대 업종별 맞춤 계산!)
        let estStaffMin = 0, estStaffMax = 0, estDailyBepMin = 0, estDailyBepMax = 0;
        const totalFixed = Math.round((rentMan + maintMan) * 10) / 10;
        const rentVatMan = sp.hasRentVat && rentMan > 0 ? Math.round(rentMan * 0.1 * 10) / 10 : 0;
        const cashOutMonthly = Math.round((totalFixed + rentVatMan) * 10) / 10;

        if (rentMan > 0 && refPyeong >= 3) {
            const rentPerP = Math.round((rentMan / refPyeong) * 10) / 10;
            const maintPerP = maintMan > 0 ? Math.round((maintMan / refPyeong) * 10) / 10 : 0;
            if (rentPerP >= 0.5 && rentPerP <= 120) {
                bullets.push(`평당 임대 단가 : ${areaKindLabel} ${refPyeong}평 기준 평당 월세 약 ${rentPerP.toLocaleString()}만원${maintPerP > 0 ? ` · 평당 공용관리비 약 ${maintPerP.toLocaleString()}만원` : ''} (동일 상권 동급 컨디션 대비 경쟁력 우수)`);
            }
        }
        if (rentMan > 0) {
            bullets.push(`월 실질 고정비 & 부가세 브리핑 : 월세 ${formatManKorean(rentMan)}${maintMan > 0 ? ` + 공용관리비 ${formatManKorean(maintMan)} = 순 월 고정비 약 ${formatManKorean(totalFixed)}` : ' (공용관리비 별도 확인 또는 없음)'}${rentVatMan > 0 ? ` · 월세 부가세(10%, 약 ${formatManKorean(rentVatMan)}) 포함 시 월 통장 출금 약 ${formatManKorean(cashOutMonthly)} (일반과세자 매입세액공제 환급 대상)` : ''} · 전기/수도/냉난방은 사용한 만큼 개별 실비정산`);
            if (depMan > 0) {
                const depOppMonthly = Math.round(((depMan * 0.05) / 12) * 10) / 10;
                const effMonthly = Math.round((totalFixed + depOppMonthly) * 10) / 10;
                bullets.push(`보증금 환산 실질 월 부담 : 보증금 ${formatManKorean(depMan)}(연 5% 금융기회비용 월 약 ${formatManKorean(depOppMonthly)} 환산) 반영 시 실질 월 공간비용 약 ${formatManKorean(effMonthly)} 수준`);
            }
            const annualRent = Math.round(rentMan * 12);
            const rf2 = Math.round(rentMan * 2);
            bullets.push(`연간 임대료 & 렌트프리 협상 시뮬레이션 : 연간 순월세 약 ${formatManKorean(annualRent)} 규모이며, 입주 세팅·인테리어 기간 1개월 렌트프리 협의 시 약 ${formatManKorean(rentMan)} (2개월 협의 시 최대 약 ${formatManKorean(rf2)}) 초기 현금 절감 효과가 발생합니다.`);
        } else if (sp.deposit || sp.rent) {
            bullets.push(`임대 조건 요약 : 보증금 ${sp.deposit || '협의'} / 월세 ${sp.rent || '협의'} (개별관리비 실비정산)`);
        }

        if (depMan > 0 || sp.isNoKeyMoney || sp.hasInteriorReady) {
            const estSaveLow = refPyeong >= 8 ? Math.round(refPyeong * 120) : 0;
            const estSaveHigh = refPyeong >= 8 ? Math.round(refPyeong * 170) : 0;
            const capexLine = (sp.hasInteriorReady && estSaveLow > 0)
                ? ` · 기존 인테리어·시설 활용 시 신설 대비 약 ${formatManKorean(estSaveLow)}~${formatManKorean(estSaveHigh)} 상당 초기 시설투자비 절감 기대`
                : '';
            bullets.push(`초기 입주 자금 & 절감 효과 : 보증금 ${depMan > 0 ? formatManKorean(depMan) : (sp.deposit || '협의')}${sp.isNoKeyMoney ? ' + 권리금 0원(무권리)' : ` / 권리금(${sp.keyMoney})`}${capexLine}`);
        }

        // 업종별 실전 운영 지표 (임대 5대 유형 맞춤 자동 산출!)
        if (sp.rentSubType === 'rent_office' && refPyeong >= 8) {
            estStaffMin = Math.max(2, Math.floor(refPyeong / 3.2));
            estStaffMax = Math.max(estStaffMin + 2, Math.round(refPyeong / 2.3));
            const perStaffCost = totalFixed > 0 ? Math.round((totalFixed / Math.round((estStaffMin + estStaffMax) / 2)) * 10) / 10 : 0;
            bullets.push(`사무실 인원 수용 & 1인당 비용 : 전용 ${refPyeong}평 기준 쾌적 근무 인원 약 ${estStaffMin}~${estStaffMax}명 추천${perStaffCost > 0 ? ` → 직원 1인당 월 공간 비용 약 ${perStaffCost.toLocaleString()}만원 수준으로 효율적 운영 가능` : ''}`);
        } else if (sp.rentSubType === 'rent_food' && totalFixed > 0) {
            // 외식업 안전 임대료 비중 10~15% 기준 월매출·일매출(월 26영업일 기준) 가이드
            const safeMonthlyRevLow = Math.round(totalFixed / 0.15);
            const safeMonthlyRevHigh = Math.round(totalFixed / 0.10);
            estDailyBepMin = Math.round(safeMonthlyRevLow / 26);
            estDailyBepMax = Math.round(safeMonthlyRevHigh / 26);
            bullets.push(`외식업 손익 안정 매출 가이드 : 월 고정비(${formatManKorean(totalFixed)})를 안전 임대료 비중(10~15%) 이내로 관리하려면 월 매출 약 ${formatManKorean(safeMonthlyRevLow)}~${formatManKorean(safeMonthlyRevHigh)} (일 평균 약 ${formatManKorean(estDailyBepMin)}~${formatManKorean(estDailyBepMax)}, 26일 영업 기준) 확보 시 안정적 수익 구간 진입`);
        } else if (sp.rentSubType === 'rent_medical' && refPyeong >= 15) {
            const rooms = refPyeong >= 65 ? '진료실 3~4개 + 처치·물리치료실 + 넓은 대기홀' : (refPyeong >= 35 ? '원장실·진료실 2~3개 + 상담실 + 대기홀' : '원장실·진료실 1~2개 + 아늑한 대기·접수홀');
            bullets.push(`병의원 개원 효율 분석 : ${refPyeong}평 기준 [${rooms}] 구성에 적합하며, 개원 인테리어 공사기간 렌트프리 협의 및 무권리 조건 활용 시 초기 개원 자금 부담을 크게 줄일 수 있습니다.`);
        } else if (sp.rentSubType === 'rent_edu' && refPyeong >= 15) {
            const classCnt = Math.max(2, Math.min(8, Math.floor(refPyeong / 11)));
            const stuCap = Math.round(refPyeong * 1.1);
            bullets.push(`학원 운영 규모 시뮬레이션 : ${refPyeong}평 기준 상담실·데스크 외 강의실 약 ${classCnt}~${classCnt + 1}개(동시 수용 약 ${stuCap}명 내외) 구획 가능 — 방학 시즌 전 개원 일정에 맞춰 입주·렌트프리 협의 추천`);
        } else if (totalFixed > 0 && refPyeong >= 6) {
            const safeDaily = Math.round((totalFixed / 0.12) / 26);
            bullets.push(`매장 운영 효율 참고 : 월 고정비 약 ${formatManKorean(totalFixed)} 기준 일 평균 매출 약 ${formatManKorean(safeDaily)} 이상 유지 시 임대료 부담을 12% 이내로 안정적으로 관리할 수 있는 구조입니다.`);
        }
        return { bullets, depMan, rentMan, maintMan, saleMan, exclusiveRatio, landP, bldgP, grossP, totalFixed, rentVatMan, estStaffMin, estStaffMax, estDailyBepMin, estDailyBepMax };
    }

    return { bullets, depMan, rentMan, maintMan, saleMan, exclusiveRatio, landP, bldgP, grossP };
}

function buildNaverBlogSpaceLayout(sp) {
    const p = sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0 ? sp.exclusiveAreaSpec.pyeong : (sp.pyeongNum || 0);
    if (sp.archetype === 'sale') {
        if (sp.saleSubType === 'sale_land') {
            return `대지(${sp.landAreaSpec && sp.landAreaSpec.pyeong ? `약 ${sp.landAreaSpec.pyeong}평` : '현장 확인'})${sp.isExpandableLand ? '에 인접 필지 추가 매입까지 함께 검토할 수 있는' : ' 규모의'} 대로변 부지입니다. 1층은 근린 매장·카페·약국, 상층부는 병의원·학원·사옥으로 신축 계획을 세우기 좋습니다.`;
        }
        if (sp.saleSubType === 'sale_hq') {
            return `명도 협의${sp.isRemodeled ? ' 및 내외부 리모델링 완료' : ''} 조건을 활용해 메인 층은 사옥이나 직영 매장으로 쓰고, 나머지 층은 임대로 돌리는 방식이 실속 있습니다.`;
        }
        if (sp.saleSubType === 'sale_mixed') {
            return `1~2층은 근린상가·사무실 임대로 월세 수익을 받고, ${sp.hasOwnerUnit ? '상층부 주인세대는 직접 거주하거나 전월세로 활용할 수 있는 구성입니다.' : '상층부는 주거·사무 임대로 나눠 운영하기 무난한 상가주택 구조입니다.'}`;
        }
        if (sp.saleSubType === 'sale_unit') {
            return `${p > 0 ? `전용 약 ${Math.round(p)}평 규모로 ` : ''}직접 개원이나 사무실로 쓰면 월세 부담을 줄일 수 있고, 수익형으로는 병의원·학원·법인 임차인을 두고 관리하기 무난한 구조입니다.`;
        }
        return `1층은 편의점·약국·카페·소매점, 2층 이상은 임차 기간이 긴 병의원·학원·사무실로 구성하면 공실 부담을 줄이고 안정적으로 운영하기 좋습니다.`;
    }
    if (sp.rentSubType === 'rent_food' || sp.archetype === 'food') {
        if (p >= 55) return `약 ${Math.round(p)}평 대형 평수라 주방·보조주방(약 12~15평)을 빼고도 룸 2~3개와 4인 테이블 14~18개(60석 이상) 배치가 가능합니다.`;
        if (p >= 28) return `약 ${Math.round(p)}평 규모로 주방·준비실(약 7~9평)을 분리하고 홀에 4인 테이블 8~11개(32~44석)와 대기 동선을 두기 적당한 크기입니다.`;
        return `부담 없는 평수라 1~2인 운영이나 배달·포장 병행 매장으로 인건비를 줄이면서 운영하기 알맞습니다.`;
    }
    if (sp.rentSubType === 'rent_medical') {
        return p >= 55
            ? `전용 ${Math.round(p)}평대 중대형 면적이라 접수·대기홀, 원장실·진료실 3~4곳, 처치실·상담실·직원 휴게실까지 동선이 겹치지 않게 나누기 좋습니다.`
            : (p >= 30
                ? `약 ${Math.round(p)}평 면적으로 접수·대기홀, 원장실·진료실 2곳, 상담실·처치실을 나누어 초기 인테리어 비용을 맞추기 적당합니다.`
                : `동선이 단순한 구조라 1인 원장님 클리닉·한의원·상담센터로 고정비 부담을 줄여 시작하기 알맞습니다.`);
    }
    if (sp.rentSubType === 'rent_edu') {
        return p >= 45
            ? `약 ${Math.round(p)}평 중대형 면적이라 안내 데스크·상담실과 강의실 4~6개, 자습실·교무실까지 나누기 좋습니다.`
            : `약 ${p > 0 ? Math.round(p) : '적정'}평 규모로 상담실 1곳과 강의실 2~3개(또는 스터디 공간)를 두어 소수정예 학원이나 교습소로 쓰기 좋습니다.`;
    }
    if (sp.rentSubType === 'rent_office' || sp.archetype === 'office') {
        if (p >= 80) return `전용 ${Math.round(p)}평대 대형 오피스라 대표실·임원실 2곳, 12~16인 회의실, 부서별 업무석(28~42석)과 탕비실·창고까지 한 층에 배치하기 좋습니다.`;
        if (p >= 45) return `약 ${Math.round(p)}평 규모로 대표실·회의실(8~10인)을 분리하고 일반 업무석 15~24석과 탕비 공간을 여유 있게 둘 수 있습니다.`;
        if (p >= 25) return `약 ${Math.round(p)}평 중형 평수라 대표실(또는 6~8인 회의실) 1곳과 업무석 8~13석, 탕비 공간을 답답하지 않게 배치하기 알맞습니다.`;
        return `소규모 법인 지사나 1~6인 전문직 사무실로 책상 4~7석과 미팅 테이블을 두고 월 고정비를 아끼기 좋은 크기입니다.`;
    }
    return `약 ${p > 0 ? Math.round(p) : '적정'}평 규모로 대기·진열 공간과 시술·상담 공간을 깔끔하게 나누어 쓰기 좋습니다.`;
}

function buildNaverBlogBrokerChecklist(sp) {
    if (sp.archetype === 'sale') {
        return [
            `건축물대장 용도·위반건축물·건폐율 확인 : 표시 용도(${sp.usage})와 실제 현황이 일치하는지, 불법 증축이나 위반건축물 등재 이력이 없는지 먼저 확인해야 합니다.`,
            `임대차계약서 원본·보증금 승계 확인 : 층별 실제 보증금·월세·관리비·만기일과 연체 여부를 계약서 원본과 입금 내역으로 교차 확인합니다.`,
            `건물분 부가가치세·포괄양수도 검토 : 토지분은 면세이며 건물분 기준시가 비율에만 부가세 10%가 붙습니다. 포괄양수도 요건을 갖추면 잔금 시 부가세 자금 부담을 줄일 수 있습니다.`,
            `상업용 취득세(4.6%) 및 담보대출 한도 조회 : 매수 주체(개인/법인)와 목적(사옥/임대)에 따라 대출 한도와 금리가 달라지므로 계약 전 금융권 조건을 미리 확인해 드립니다.`,
            `등기부등본 권리관계 및 명도 특약 : 근저당·전세권 말소 일정과 ${sp.isClearable ? '명도 합의 조건·잔금일 인도 기준' : '임차인 승계 및 향후 명도 기준'}을 계약서 특약으로 정리합니다.`
        ];
    }
    if (sp.rentSubType === 'rent_food' || sp.archetype === 'food') {
        return [
            `건축물 용도·영업신고·정화조 용량 확인 : 일반음식점·휴게음식점 영업신고가 가능한 근린생활시설(${sp.usage})인지, 정화조 용량(원인자부담금 여부)을 계약 전 확인합니다.`,
            `전기 승압(kW)·도시가스·배기덕트 확인 : 주방 화구와 냉장·냉동고에 필요한 전기 용량, 도시가스 인입, 덕트 배출 경로를 현장에서 확인합니다.`,
            `급배수·방수·그리스트랩 상태 : 주방 바닥 배수와 하수관 상태, 아래층 누수 이력을 미리 확인해야 오픈 후 추가 공사비를 막을 수 있습니다.`,
            `주차·배달 픽업·간판 위치 확인 : [${sp.parking}] 조건과 피크타임 배달 기사님 정차 동선, 전면 간판 부착 가능 폭을 함께 확인합니다.`,
            `권리금·렌트프리·원상복구 특약 : ${sp.isNoKeyMoney ? '무권리 조건에 더해 인테리어 공사 기간 렌트프리와 퇴거 시 원상복구 범위를 계약서에 분명히 적습니다.' : '기존 시설물 인수 목록과 인테리어 기간, 원상복구 기준을 계약 전 정리합니다.'}`
        ];
    }
    if (sp.rentSubType === 'rent_medical') {
        return [
            `제1종근린생활시설·의료시설 인허가 확인 : 보건소 개설신고 기준에 맞는 건축물대장 용도(${sp.usage})와 층별 면적·직통계단·장애인 편의시설 기준을 사전에 확인합니다.`,
            `건물 내 진료과·약국 동선 확인 : 같은 건물이나 주변에 겹치는 진료과가 있는지, 1층 약국 접근성이 어떤지 개원 기준으로 확인합니다.`,
            `환자 주차·승강기 접근성 : [${sp.parking}] 조건 외에 환자 무료 주차 시간, 승강기(${sp.elevator || '현장 확인'}) 규격과 노약자 이동 동선을 확인합니다.`,
            `의료장비 전기 용량·급배수·냉난방 : X-ray·유니트체어·레이저 등 장비 전기 용량과 급배수 배관, ${sp.hvacInfo ? `기존 ${sp.hvacInfo} 작동 상태` : '냉난방기 설치 여건'}를 확인합니다.`,
            `개원 공사기간 렌트프리·간판 특약 : 공사 기간이 긴 만큼 렌트프리 협의와 건물 외벽·승강기 간판 자리를 계약 특약으로 정리합니다.`
        ];
    }
    if (sp.rentSubType === 'rent_edu') {
        return [
            `교육청 학원·교습소 면적·용도 확인 : 제2종근린생활시설·교육연구시설(${sp.usage}) 여부와 과목별 최소 면적, 소방·피난(직통계단) 기준을 사전에 확인합니다.`,
            `동일 건물 내 유해업소 확인 : 학원법상 같은 건물에 유해업소(주점·노래방 등)가 있는지 먼저 확인해 인허가 반려를 막습니다.`,
            `학부모 픽업·셔틀 정차 동선 : [${sp.parking}] 조건과 방과 후 차량 정차 안전성, 횡단보도·지하철역 도보 동선을 현장에서 확인합니다.`,
            `강의실 방음·채광·냉난방·화장실 : 강의실 구획 시 실별 냉난방 분배(${sp.hvacInfo || '현장 확인'})와 ${sp.restroom} 관리 상태를 확인합니다.`,
            `개원 일정·렌트프리·간판 특약 : 공사 기간 렌트프리 협의와 전면 창문·외벽 시트지 및 간판 부착 범위를 미리 합의합니다.`
        ];
    }
    if (sp.rentSubType === 'rent_office' || sp.archetype === 'office') {
        return [
            `전용면적·관리비·부가세 확인 : 건축물대장 실사용 전용면적과 공용관리비 항목, 개별관리비(전기·수도·냉난방 실비정산), 부가세 조건을 확인합니다.`,
            `고정주차·정기주차·방문 지원 : [${sp.parking}] 조건에서 무료 고정주차 대수, 추가 정기권 요금, 거래처 방문 무료 시간을 확인합니다.`,
            `사업자등록·건축물 용도 확인 : 건축물대장 용도(${sp.usage})와 법인 지사·지점 등기 가능 여부를 계약 전 확인합니다.`,
            `기존 인테리어·냉난방기·통신·화장실 : ${sp.hasInteriorReady ? '기존 인테리어·파티션 무상 인수 여부와 ' : ''}${sp.hvacInfo ? `${sp.hvacInfo} 작동 상태·수리 주체, ` : ''}광랜 인입과 ${sp.restroom} 상태를 점검합니다.`,
            `렌트프리·원상복구 특약 : ${sp.isNoKeyMoney ? '무권리 조건에 더해 ' : ''}입주 세팅 기간 렌트프리 협의와 입주 전 사진 기록을 통한 원상복구 범위를 명시합니다.`
        ];
    }
    return [
        `전면 간판·건축물 용도 확인 : 건축물대장 용도(${sp.usage})와 업종 영업신고 가능 여부, 전면 간판·어닝 설치 규격을 사전에 확인합니다.`,
        `실사용 면적·관리비 구조 확인 : 공용관리비 포함 내역과 전기·수도·냉난방 개별 계량기 분리 여부를 확인합니다.`,
        `고객 주차·급배수·화장실 : [${sp.parking}] 여건과 급배수 배관·온수기 용량, ${sp.restroom} 상태를 현장에서 확인합니다.`,
        `냉난방·전기 용량 확인 : ${sp.hvacInfo ? `기존 ${sp.hvacInfo} 작동 상태 및 인수 조건` : '냉난방기·실외기 설치 위치'}과 전기 용량을 체크합니다.`,
        `권리금·렌트프리·원상복구 특약 : ${sp.isNoKeyMoney ? '무권리 조건에 더해 ' : ''}공사 기간 렌트프리 협의와 퇴거 시 원상복구 범위를 계약서에 분명히 기재합니다.`
    ];
}

function buildNaverBlogRentalNegotiationTips(sp) {
    if (sp.trade === '매매') return [];
    const tips = [
        `① 렌트프리(무상임대기간) 협의 : 공사·이사 세팅 기간 월세를 조정받는 렌트프리(통상 2주~2개월, 조건별 상이)를 임대인과 직접 협의해 드립니다.`,
        `② 기존 시설물 인수·하자 특약 : ${sp.hasInteriorReady || sp.hvacInfo ? `현재 설치된 ${sp.hvacInfo || '내부 인테리어·시설'}의 무상 인수 여부와 누수·보일러·배관 하자의 임대인 수선 책임을 계약서에 명시합니다.` : '입주 시점 전기·급배수·방수 작동 확인과 건물 구조적 하자의 임대인 수선 의무를 특약으로 넣습니다.'}`,
        `③ 고정주차·간판·임대료 상한 확인 : [${sp.parking}] 조건의 실제 배정 대수와 간판 위치, 상가임대차보호법상 10년 갱신요구권·차임증액 상한(5%) 기준을 안내해 드립니다.`,
        `④ 입주 전 사진 기록 : 잔금·입주 직전 내부 상태를 사진으로 남겨 계약서에 첨부해 두시면 퇴거 시 원상복구 분쟁을 줄일 수 있습니다.`
    ];
    return tips;
}

function rewriteFeaturesForNaver(sp, seed) {
    if (!sp.featMatches || sp.featMatches.length === 0) return [];
    return sp.featMatches.slice(0, 7).map((raw) => {
        let clean = raw.replace(/^[-•✔▶🔎★\s]+/, '').replace(/\.+$/, '').trim();
        if (/(?:입니다|됩니다|습니다|있어요|좋아요|가능합니다|드립니다|보입니다)$/.test(clean)) {
            return `${clean}.`;
        }
        if (/있음$/.test(clean)) return clean.replace(/있음$/, '있습니다.');
        if (/없음$/.test(clean)) return clean.replace(/없음$/, '없습니다.');
        if (/편리함$/.test(clean)) return clean.replace(/편리함$/, '편리합니다.');
        if (/가능함$/.test(clean)) return clean.replace(/가능함$/, '가능합니다.');
        if (/가능$/.test(clean)) return clean.replace(/가능$/, '가능합니다.');
        if (/좋음$/.test(clean)) return clean.replace(/좋음$/, '좋습니다.');
        if (/많음$/.test(clean)) return clean.replace(/많음$/, '많습니다.');
        if (/넓음$/.test(clean)) return clean.replace(/넓음$/, '넓습니다.');
        if (/깔끔함$/.test(clean)) return clean.replace(/깔끔함$/, '깔끔합니다.');
        if (/완비$/.test(clean)) return clean.replace(/완비$/, '갖춰져 있습니다.');
        if (/제공$/.test(clean)) return clean.replace(/제공$/, '제공됩니다.');
        if (/추천$/.test(clean)) return clean.replace(/추천$/, '추천합니다.');
        return `${clean} 조건입니다.`;
    });
}

function buildNaverBlogSmartTags(sp) {
    const UNIQUE_DAEGU_GU = new Set(['수성구', '달서구', '달성군', '군위군']);
    const UNIQUE_LOCAL_NAMES = new Set([
        '범어동', '만촌동', '황금동', '두산동', '수성동', '수성못', '들안길', '동성로', '반월당',
        '반월당역', '수성알파시티', '알파시티', '죽전동', '두류동', '감삼동', '상인동', '진천동',
        '유천동', '대곡역', '동대구역', '범어역', '수성구청역', '만촌역', '황금역', '두류역', '죽전역',
        '상인역', '진천역', '감삼역', '임당역', '정평역', '영남대역', '펜타힐즈', '경대병원역',
        '수성시장역', '대구은행역', '고산역', '신매역', '서문시장', '달구벌대로', '수성구', '달서구',
        '달성군', '경산시', '반고개역', '세천리', '다사읍', '칠성동', '침산동', '봉산동', '대봉동'
    ]);

    const city = sp.cityShort || '대구';
    const isDaegu = city === '대구';
    const gu = sp.gu || '';
    const guClean = gu.replace(/시$/, '');
    const guWithCity = isDaegu ? `대구${gu}` : guClean;
    const dongBase = (sp.dongSearch || sp.dong || '').replace(/\s+/g, '');
    const dongExact = (sp.dong || '').replace(/\s+/g, '');
    const eupBase = (sp.eup || '').replace(/\s+/g, '');
    const trade = sp.trade;

    const tags = [];
    const addTag = (raw) => {
        let t = String(raw || '').replace(/[#,\s·/()]/g, '').trim();
        if (!t || t.length < 3 || t.length > 22) return;
        if (/^(?:중구|동구|서구|남구|북구)/.test(t)) t = `대구${t}`;
        t = t.replace(/^(대구){2,}/, '대구').replace(/^(경산){2,}/, '경산');
        if (!tags.includes(t)) tags.push(t);
    };

    const primaryNoun = sp.archetype === 'office' ? '사무실'
        : (sp.archetype === 'sale'
            ? (sp.saleSubType === 'sale_land' ? '신축부지'
                : (sp.saleSubType === 'sale_mixed' ? '상가주택'
                : (sp.saleSubType === 'sale_unit' ? '상가'
                : (sp.mainType.includes('건물') || sp.mainType.includes('빌딩') ? '건물' : '상가'))))
            : '상가');
    const secondaryNoun = sp.archetype === 'office' ? '상가' : (sp.archetype === 'sale' ? '상가' : '사무실');

    addTag(`${guWithCity}${primaryNoun}${trade}`);
    if (dongBase) addTag(`${city}${dongBase}${primaryNoun}${trade}`);
    if (dongExact && dongExact !== dongBase) addTag(`${city}${dongExact}${primaryNoun}${trade}`);
    if (eupBase && eupBase !== dongBase) addTag(`${city}${eupBase}${primaryNoun}${trade}`);
    if (isDaegu && UNIQUE_DAEGU_GU.has(gu)) addTag(`${gu}${primaryNoun}${trade}`);
    if (dongBase && UNIQUE_LOCAL_NAMES.has(dongBase)) addTag(`${dongBase}${primaryNoun}${trade}`);

    if (sp.stationName) {
        const stTag = UNIQUE_LOCAL_NAMES.has(sp.stationName) ? sp.stationName : `${city}${sp.stationName}`;
        addTag(`${stTag}${primaryNoun}${trade}`);
    }
    const cleanHotSpot = (sp.detectedHotSpots || []).find(h => h.length >= 2 && h.length <= 7);
    if (cleanHotSpot) {
        const hsCore = cleanHotSpot.replace(/[.\s]/g, '');
        const hsTag = UNIQUE_LOCAL_NAMES.has(hsCore) ? hsCore : `${city}${hsCore}`;
        addTag(`${hsTag}${primaryNoun}${trade}`);
    }

    if (sp.archetype === 'sale') {
        addTag(`${city}상가매매`);
        addTag(`${city}건물매매`);
        if (sp.saleSubType === 'sale_land') {
            addTag(`${city}신축부지매매`);
            addTag(`${city}토지매매`);
            addTag(`${guWithCity}신축부지`);
        } else if (sp.saleSubType === 'sale_hq') {
            addTag(`${city}사옥매매`);
            addTag(`${city}꼬마빌딩매매`);
            addTag(`${guWithCity}건물매매`);
        } else if (sp.saleSubType === 'sale_mixed') {
            addTag(`${city}상가주택매매`);
            addTag(`${guWithCity}상가주택매매`);
            addTag(`${city}수익형부동산`);
        } else if (sp.saleSubType === 'sale_unit') {
            addTag(`${city}구분상가매매`);
            addTag(`${city}수익형상가매매`);
            addTag(`${guWithCity}상가매매`);
        } else {
            addTag(`${city}꼬마빌딩매매`);
            addTag(`${city}수익형부동산`);
            addTag(`${city}수익형빌딩매매`);
        }
        if (sp.yieldRate) addTag(`${city}수익형상가매매`);
        if (sp.isClearable) addTag(`${city}명도가능건물`);
    } else if (sp.rentSubType === 'rent_food' || sp.archetype === 'food') {
        addTag(`${city}식당임대`);
        addTag(`${city}음식점임대`);
        addTag(`${guWithCity}식당임대`);
        if (/카페|브런치/.test(sp.title)) addTag(`${city}카페임대`);
        else addTag(`${city}카페상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리식당`);
        if (/1층/.test(sp.currentFloor) || /1층/.test(sp.title)) addTag(`${city}1층상가임대`);
        addTag(`${city}상가임대`);
    } else if (sp.rentSubType === 'rent_medical') {
        addTag(`${city}병원임대`);
        addTag(`${city}병의원임대`);
        addTag(`${guWithCity}병원임대`);
        addTag(`${city}개원상가`);
        addTag(`${city}메디컬상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리상가`);
        addTag(`${city}상가임대`);
    } else if (sp.rentSubType === 'rent_edu') {
        addTag(`${city}학원임대`);
        addTag(`${guWithCity}학원임대`);
        if (dongBase) addTag(`${city}${dongBase}학원임대`);
        addTag(`${city}교습소임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리상가`);
        addTag(`${city}상가임대`);
    } else if (sp.rentSubType === 'rent_office' || sp.archetype === 'office') {
        addTag(`${city}사무실임대`);
        addTag(`${guWithCity}상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리사무실`);
        if (sp.pyeongNum >= 100) addTag(`${city}대형사무실임대`);
        else if (sp.pyeongNum >= 10) addTag(`${city}${Math.floor(sp.pyeongNum / 10) * 10}평대사무실`);
        if (/주차/.test(sp.title) || sp.fixedParkInfo) addTag(`${city}주차편한사무실`);
        if (sp.hasInteriorReady) addTag(`${city}인테리어사무실`);
    } else {
        addTag(`${city}상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리상가`);
        if (/1층/.test(sp.currentFloor) || /1층/.test(sp.title)) addTag(`${city}1층상가임대`);
        if (/코너/.test(sp.title)) addTag(`${city}코너상가임대`);
        if (/뷰티|미용|네일|필라테스|PT/.test(sp.title)) addTag(`${city}뷰티샵임대`);
        if (sp.pyeongNum >= 100) addTag(`${city}대형상가임대`);
        else if (sp.pyeongNum >= 10) addTag(`${city}${Math.floor(sp.pyeongNum / 10) * 10}평대상가`);
        if (secondaryNoun === '사무실' && /사무실/.test(sp.title)) addTag(`${guWithCity}사무실임대`);
    }

    if (!isDaegu) addTag(`대구경산${primaryNoun}${trade}`);

    addTag(`${isDaegu ? (UNIQUE_DAEGU_GU.has(gu) ? gu : `대구${gu}`) : city}부동산`);
    addTag(`${city}${sp.archetype === 'sale' ? '빌딩상가매매' : (sp.archetype === 'office' ? '사무실' : '상가')}전문부동산`);
    addTag('최가네부동산');

    return tags.slice(0, 15);
}

function trimNaverTitle(raw, maxLen = 44) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (s.length <= maxLen) return s;
    const cut = s.slice(0, maxLen);
    const spIdx = cut.lastIndexOf(' ');
    return (spIdx >= maxLen - 12 ? cut.slice(0, spIdx) : cut).replace(/[,·\-([\]\s]+$/, '').trim();
}

function buildNaverBlogContent(post, options = {}) {
    const tradeOverride = options.tradeOverride !== undefined ? options.tradeOverride : (_currentNaverBlogTradeOverride || 'auto');
    const sp = extractNaverBlogSpecs(post, tradeOverride);
    if (!sp) return null;

    const safetyMode = options.safetyMode || _currentNaverBlogSafetyMode || 'dual_guide';
    const richness = options.richness || _currentNaverBlogRichness || 'rich';
    const linkMode = options.linkMode || _currentNaverBlogLinkMode || 'text';
    const tone = options.tone || _currentNaverBlogTone || 'field';
    const customKeyword = String(options.customKeyword !== undefined ? options.customKeyword : _currentNaverBlogCustomKeyword).trim();
    const fieldNote = String(options.fieldNote !== undefined ? options.fieldNote : _currentNaverBlogFieldNote).trim();
    const incPhotoGuide = options.incPhotoGuide !== false;
    const incM2 = options.incM2 !== false;
    const incLegalFooter = options.incLegalFooter !== false;
    const isRich = richness !== 'standard';

    const baseSeed = Number(String(sp.propNo || sp.id || '0').replace(/[^0-9]/g, '').slice(-4)) || 17;
    const seed = Math.abs(baseSeed + (_currentNaverBlogVariationSeed * 7));
    const pick = (arr, offset = 0) => arr[(seed + offset) % arr.length];

    const formatAreaPair = (spec) => {
        if (!spec || !spec.pyeong) return spec && spec.raw ? spec.raw : '';
        return (incM2 && spec.m2 > 0) ? `약 ${spec.pyeong}평 (${spec.m2}㎡)` : `약 ${spec.pyeong}평`;
    };
    const hasLandAndGross = Boolean(sp.landAreaSpec && sp.landAreaSpec.pyeong > 0 && sp.totalFloorAreaSpec && sp.totalFloorAreaSpec.pyeong > 0);
    const hasSupplyAndExclusive = Boolean(sp.supplyAreaSpec && sp.supplyAreaSpec.pyeong > 0 && sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0);
    const supplyLabel = (sp.contractAreaRaw && !sp.supplyAreaRaw) ? '계약' : '공급';

    const pyeongStr = (sp.trade === '매매' && hasLandAndGross)
        ? `대지 ${formatAreaPair(sp.landAreaSpec)} / 연면적 ${formatAreaPair(sp.totalFloorAreaSpec)}`
        : (hasSupplyAndExclusive
            ? `전용 ${formatAreaPair(sp.exclusiveAreaSpec)} / ${supplyLabel} ${formatAreaPair(sp.supplyAreaSpec)}`
            : (sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0
                ? `전용 ${formatAreaPair(sp.exclusiveAreaSpec)}`
                : (sp.landAreaSpec && sp.landAreaSpec.pyeong > 0
                    ? `대지 ${formatAreaPair(sp.landAreaSpec)}`
                    : (sp.pyeongNum > 0
                        ? (incM2 && sp.m2Num > 0 ? `약 ${sp.pyeongNum}평 (${sp.m2Num}㎡)` : `약 ${sp.pyeongNum}평`)
                        : (sp.rawArea || '상세 면적 문의')))));

    const shortPyeong = (sp.trade === '매매' && sp.landAreaSpec && sp.landAreaSpec.pyeong > 0)
        ? `대지 ${Math.round(sp.landAreaSpec.pyeong)}평`
        : (sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0
            ? `전용 ${Math.round(sp.exclusiveAreaSpec.pyeong)}평`
            : (sp.pyeongNum > 0 ? `${Math.round(sp.pyeongNum)}평` : ''));

    const isDaegu = sp.cityShort === '대구';
    const guDisplay = isDaegu ? sp.gu : '';
    const dongShow = sp.dong || '';
    const dongSearch = sp.dongSearch || dongShow;
    const locPrefix = isDaegu
        ? (dongShow ? `대구 ${sp.gu} ${dongShow}` : `대구 ${sp.gu}`)
        : (dongShow ? `${sp.cityShort} ${dongShow}` : `${sp.cityShort}`);
    const locSearchPrefix = isDaegu
        ? (dongSearch ? `대구 ${sp.gu} ${dongSearch}` : `대구 ${sp.gu}`)
        : (dongSearch ? `${sp.cityShort} ${dongSearch}` : `${sp.cityShort}`);

    const kwNoun = sp.archetype === 'sale'
        ? (sp.saleSubType === 'sale_land' ? '신축부지'
            : (sp.saleSubType === 'sale_mixed' ? '상가주택'
            : (sp.saleSubType === 'sale_unit' ? '상가'
            : (sp.mainType.includes('꼬마빌딩') ? '꼬마빌딩'
            : (sp.mainType.includes('건물') ? '상가건물' : '상가')))))
        : (sp.rentSubType === 'rent_office' ? '사무실'
            : (sp.rentSubType === 'rent_medical' ? '병원 상가'
            : (sp.rentSubType === 'rent_edu' ? '학원 상가'
            : (sp.rentSubType === 'rent_food' ? (/카페|브런치/.test(sp.title) && !/식당|음식점/.test(sp.title) ? '카페 상가' : '식당 상가')
            : '상가'))));

    const defaultMainKeyword = `${locSearchPrefix} ${kwNoun} ${sp.trade}`.replace(/\s+/g, ' ').trim();
    const mainKeyword = customKeyword || defaultMainKeyword;
    const shortMainKeyword = customKeyword
        ? customKeyword
        : (dongSearch ? `${sp.cityShort} ${dongSearch} ${kwNoun} ${sp.trade}`.replace(/\s+/g, ' ').trim() : defaultMainKeyword);

    const subKeywords = sp.trade === '매매' ? [
        defaultMainKeyword,
        sp.stationName ? `${sp.stationName} ${kwNoun} 매매` : (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark) ? `${sp.shortLandmark} ${kwNoun} 매매` : ''),
        `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 상가건물 매매`,
        sp.saleSubType === 'sale_land' ? `${locSearchPrefix} 신축부지 매매`
            : (sp.saleSubType === 'sale_hq' ? `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 사옥 매매`
            : (sp.saleSubType === 'sale_unit' ? `${locSearchPrefix} 구분상가 매매` : `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 꼬마빌딩 매매`)),
        `${sp.cityShort} 수익형 부동산 매매`
    ].filter((v, idx, arr) => v && arr.indexOf(v) === idx).slice(0, 5) : [
        defaultMainKeyword,
        sp.stationName ? `${sp.stationName} ${kwNoun} 임대` : (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark) ? `${sp.shortLandmark} ${kwNoun} 임대` : ''),
        sp.rentSubType === 'rent_medical' ? `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 병의원 임대`
            : (sp.rentSubType === 'rent_edu' ? `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 학원 임대`
            : (sp.rentSubType === 'rent_food' ? `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} 식당 임대`
            : (sp.pyeongNum >= 100 ? `${sp.cityShort} 대형 ${kwNoun} 임대` : (sp.pyeongNum >= 10 ? `${sp.cityShort} ${Math.floor(sp.pyeongNum / 10) * 10}평대 ${kwNoun} 임대` : '')))),
        sp.isNoKeyMoney ? `${sp.cityShort} 무권리 ${kwNoun.split(' ')[0]}` : '',
        `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} ${kwNoun} 임대`
    ].filter((v, idx, arr) => v && arr.indexOf(v) === idx).slice(0, 5);

    const hasSpecificLandmark = sp.landmark && !sp.landmark.includes(sp.dong || sp.gu);
    const lmTitlePart = (sp.stationName || (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark) ? sp.shortLandmark : '')) || '';
    const cleanLandmarkText = String(sp.landmark || '').replace(/\s*\(([^)]+)\)/g, ' $1').replace(/\s+/g, ' ').trim();
    const lmParenPart = hasSpecificLandmark ? ` (${cleanLandmarkText})` : '';
    const floorSummaryStr = sp.totalFloor && sp.currentFloor && sp.totalFloor !== sp.currentFloor
        ? `${sp.currentFloor} (총 ${sp.totalFloor})`
        : (sp.currentFloor || sp.floor || '상세 문의');

    const compactMoney = (v) => {
        const s = String(v || '')
            .replace(/\(.*?\)/g, '')
            .replace(/부가세\s*(?:별도|포함)?/g, '')
            .replace(/별도|포함|협의|가능|부터|이상|VAT/gi, '')
            .replace(/만원/g, '만')
            .replace(/억원/g, '억')
            .replace(/원/g, '')
            .replace(/\s+/g, '')
            .trim();
        const m = s.match(/([0-9.,]+억(?:[0-9.,]+천?만?)?|[0-9.,]+천만?|[0-9.,]+만)/);
        return m ? m[1] : s.slice(0, 9);
    };

    const fin = buildNaverBlogFinancialAnalysis(sp);
    let priceSummaryLine = '';
    let priceShortHook = '';
    if (sp.trade === '매매') {
        const calcYieldStr = (fin.saleMan > 0 && fin.rentMan > 0 && (fin.saleMan - fin.depMan) > 0)
            ? `${Math.round(((fin.rentMan * 12) / (fin.saleMan - fin.depMan)) * 10000) / 100}%`
            : sp.yieldRate;
        priceSummaryLine = sp.salePrice
            ? `매매가 ${sp.salePrice}${calcYieldStr ? ` (수익률 약 ${calcYieldStr})` : ''}`
            : '매매가 별도 협의 (현장 브리핑)';
        priceShortHook = calcYieldStr
            ? `수익률 ${calcYieldStr}`
            : (sp.salePrice ? `매매 ${compactMoney(sp.salePrice)}` : '수익형·사옥 매매');
    } else {
        const rentC = compactMoney(sp.rent);
        priceSummaryLine = (sp.deposit || sp.rent)
            ? `보증금 ${sp.deposit || '협의'} / 월세 ${sp.rent || '협의'}${sp.maintFee ? ` (공용관리비 ${sp.maintFee})` : ''}`
            : '보증금·월세 상세 협의';
        priceShortHook = rentC ? `월 ${rentC}` : (sp.isNoKeyMoney ? '무권리' : '실속 임대');
    }

    let recBiz = '법인 지사, 일반 사무실, 세무·법무·회계·설계 등 전문직 오피스, 고객 상담실';
    let bizShortTitle = '사무실';
    if (sp.archetype === 'sale') {
        if (sp.saleSubType === 'sale_land') {
            recBiz = '메디컬 빌딩·법인 사옥 신축, 디벨로퍼 개발 부지, 브랜드 단독 매장 신축';
            bizShortTitle = '신축부지·사옥';
        } else if (sp.saleSubType === 'sale_hq') {
            recBiz = '법인 단독 사옥·직영 브랜드 매장, 병의원·학원 자가 개원, 리모델링 가치상승 투자';
            bizShortTitle = '사옥·꼬마빌딩';
        } else if (sp.saleSubType === 'sale_mixed') {
            recBiz = '실거주(주인세대) 겸 월세 수익형 투자, 1층 직영 사업장 + 상층부 임대 운영';
            bizShortTitle = '상가주택';
        } else if (sp.saleSubType === 'sale_unit') {
            recBiz = '자가 개원·법인 사무실 직접 입주, 장기 우량임차인 승계 안정 월세 투자';
            bizShortTitle = '구분상가·사옥';
        } else {
            recBiz = '공실 걱정 적은 장기 임대수익형 빌딩 투자, 병의원·학원·프랜차이즈 만실 꼬마빌딩';
            bizShortTitle = '수익형 꼬마빌딩';
        }
    } else if (sp.rentSubType === 'rent_food' || sp.archetype === 'food') {
        recBiz = '일반음식점, 프랜차이즈 식당, 카페·브런치, 베이커리, 배달·홀 겸용 외식 업종';
        bizShortTitle = /카페/.test(sp.title) && !/식당|음식점/.test(sp.title) ? '카페 상가' : '식당·음식점';
    } else if (sp.rentSubType === 'rent_medical') {
        recBiz = '병의원·치과·한의원·피부과·재활의학과·클리닉·약국 등 메디컬 업종';
        bizShortTitle = '병의원·개원상가';
    } else if (sp.rentSubType === 'rent_edu') {
        recBiz = '입시·보습·수학/영어 전문학원, 예체능 학원, 교습소, 스터디카페·교육원';
        bizShortTitle = '학원·교습소';
    } else if (sp.rentSubType === 'rent_office' || sp.archetype === 'office') {
        recBiz = '법인 사옥·GA 보험지사, IT·디자인·세무/법무/회계 오피스, 고객 상담 센터';
        bizShortTitle = fin.estStaffMax >= 15 ? `${fin.estStaffMin}~${fin.estStaffMax}인 사무실` : '오피스·사무실';
    } else {
        recBiz = '1층 로드샵, 판매점·쇼룸, 뷰티샵·미용실·필라테스·PT샵, 프랜차이즈 근린매장';
        bizShortTitle = /1층/.test(sp.currentFloor) ? '1층 대로변 상가' : '뷰티·근린상가';
    }
    if (sp.customRecBiz) {
        recBiz = sp.customRecBiz.length >= 10 ? sp.customRecBiz : `${sp.customRecBiz} (${recBiz})`;
    }

    const hook1 = sp.highlights.slice(0, 2).join(' · ');
    const hook2 = sp.highlights[0] || '실매물';
    const rentalAngleHook = sp.rentSubType === 'rent_office'
        ? (fin.estStaffMax > 0 ? `${fin.estStaffMin}~${fin.estStaffMax}인 추천` : '인테리어·주차 분석')
        : (sp.rentSubType === 'rent_medical'
            ? '개원·1종근생·주차 분석'
            : (sp.rentSubType === 'rent_edu'
                ? '학군·강의실·인허가 분석'
                : (sp.rentSubType === 'rent_food'
                    ? '홀배치·손익·설비 분석'
                    : '가시성·유동·고정비 분석')));

    // 6 Naver SmartBlock High-CTR Titles (24~44자 optimal mobile length)
    const rawTitleCandidates = sp.trade === '매매' ? [
        {
            badge: 'A형 · 1등 메인키워드 직격',
            desc: '공략 메인 매매 키워드 최전면 배치 + 핵심 매력',
            text: trimNaverTitle(`${mainKeyword} ${shortPyeong} ${hook1} 상권·수익 분석`, 44)
        },
        {
            badge: 'B형 · 수익률·매매가 클릭형',
            desc: '투자자가 바로 클릭하는 매매가·수익률·실투자금 강조',
            text: trimNaverTitle(`${shortMainKeyword} ${priceShortHook} ${shortPyeong} 수익·상권 정밀분석`, 44)
        },
        {
            badge: 'C형 · 역세권·상권 심층형',
            desc: '역·상권명 + 건물 매매 검색 유입 극대화',
            text: trimNaverTitle(`${lmTitlePart ? `${isDaegu && /^(중구|동구|서구|남구|북구)/.test(lmTitlePart) ? '대구 ' : ''}${lmTitlePart}` : locSearchPrefix} ${kwNoun} 매매, ${shortPyeong} ${hook1}`, 44)
        },
        {
            badge: 'D형 · 사옥·신축·명도 타겟형',
            desc: '법인 사옥·신축·리모델링 실수요 대표님 저격',
            text: trimNaverTitle(`${locSearchPrefix} ${bizShortTitle} 매매 ${shortPyeong} ${sp.isClearable ? '명도가능' : hook2} 실사`, 44)
        },
        {
            badge: 'E형 · 대지·연면적 평당가형',
            desc: '평당 단가·건축 규모 비교 투자자 검색 저격',
            text: trimNaverTitle(`${shortMainKeyword} ${shortPyeong} ${sp.salePrice ? compactMoney(sp.salePrice) : '알짜매물'} 평당가·체크정리`, 44)
        },
        {
            badge: 'F형 · 광역 키워드+매물번호',
            desc: '대구 광역 매매 검색 + 매물번호 각인',
            text: trimNaverTitle(`${sp.cityShort} ${kwNoun} 매매 ${guDisplay ? `${guDisplay} ` : ''}${dongSearch} ${shortPyeong} (#${sp.propNo})`, 44)
        }
    ] : [
        {
            badge: 'A형 · 1등 메인키워드 직격',
            desc: '공략 메인 임대 키워드 최전면 배치 + 핵심 장점 강조',
            text: trimNaverTitle(`${mainKeyword} ${shortPyeong} ${hook1} 상권·현장 분석`, 44)
        },
        {
            badge: 'B형 · 역세권·상권 심층형',
            desc: '역·상권명 검색 유입 + 실사 답사 후기형',
            text: trimNaverTitle(`${lmTitlePart ? `${isDaegu && /^(중구|동구|서구|남구|북구)/.test(lmTitlePart) ? '대구 ' : ''}${lmTitlePart}` : locSearchPrefix} ${kwNoun} 임대, ${shortPyeong} ${hook1} 실사`, 44)
        },
        {
            badge: 'C형 · 월세·평당가·무권리 클릭형',
            desc: '월세·평수·무권리·주차 정보를 제목에 바로 공개',
            text: trimNaverTitle(`${shortMainKeyword} ${shortPyeong} ${priceShortHook} ${sp.fixedParkInfo || (sp.isNoKeyMoney ? '무권리 실사' : '주차·고정비 정리')}`, 44)
        },
        {
            badge: 'D형 · 업종 맞춤 실전 타겟형',
            desc: '실제 개원·개업·법인 이전 수요자 검색어 저격',
            text: trimNaverTitle(`${locSearchPrefix} ${bizShortTitle} 임대 ${shortPyeong} ${rentalAngleHook}`, 44)
        },
        {
            badge: 'E형 · 고정비·협상팁 체류형',
            desc: '상권+월고정비+렌트프리 협상팁 정보성 클릭 유도',
            text: trimNaverTitle(`${shortMainKeyword} ${shortPyeong} 월고정비·렌트프리·체크 총정리`, 44)
        },
        {
            badge: 'F형 · 광역 키워드+매물번호',
            desc: '대표 키워드 + 매물번호 기억 유도',
            text: trimNaverTitle(`${sp.cityShort} ${kwNoun} 임대 ${guDisplay ? `${guDisplay} ` : ''}${dongSearch} ${shortPyeong} (#${sp.propNo})`, 44)
        }
    ];
    const titleObjects = rawTitleCandidates;
    const titleOptions = rawTitleCandidates.map(t => t.text);
    const selectedTitle = titleOptions[_currentNaverBlogSelectedTitleIdx] || titleOptions[0];

    // Smart Local Tags
    const generatedTags = buildNaverBlogSmartTags(sp);
    const allTags = [...generatedTags];
    for (const ct of (_currentNaverBlogCustomTags || [])) {
        const cleanCt = String(ct || '').replace(/[#,\s]/g, '').trim();
        if (cleanCt && !allTags.includes(cleanCt)) allTags.push(cleanCt);
    }
    const activeTags = allTags.filter(t => !_currentNaverBlogDisabledTags.has(t));
    const hashtagStr = activeTags.map(t => `#${t}`).join(' ');
    const commaTagStr = activeTags.join(', ');

    // 6 SEO Photo Captions (Naver indexes photo captions + alt text! Tailored to Sale + 5 Rental Subtypes)
    const photoCaptions = sp.archetype === 'sale' ? [
        `${mainKeyword} 건물 전체 외관 및 전면 대로변 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 상권·배후 주거 및 접근 도로 현황`,
        `${locSearchPrefix} ${sp.shortTypeWord} 주출입구·1층 상가·로비 실사`,
        `${locSearchPrefix} 상층부 내부 공간·채광 및 임차/사옥 활용 현황 (${shortPyeong})`,
        `${locSearchPrefix} 전용 주차장·승강기·화장실 및 공용부 관리 상태`,
        `${mainKeyword} 투자·사옥 포인트 최종 현장 요약 (매물번호 ${sp.propNo})`
    ] : (sp.rentSubType === 'rent_medical' ? [
        `${mainKeyword} 건물 외관 및 대로변 전면 간판·약국 동선 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 배후 주거·역세권 및 환자 대중교통 접근 현장`,
        `${shortMainKeyword} ${shortPyeong} 내부 메인 대기홀·채광 및 개방감 실사`,
        `${locSearchPrefix} 진료실·처치실 구획 여건 및 천장 냉난방·급배수 설비`,
        `${locSearchPrefix} 승강기(휠체어 접근)·화장실 및 환자 전용 주차장 동선`,
        `${mainKeyword} 개원 포인트 및 추천 진료과 최종 현장 요약 (#${sp.propNo})`
    ] : (sp.rentSubType === 'rent_edu' ? [
        `${mainKeyword} 건물 외관 및 전면 창문·간판 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 학교·아파트 배후 및 학생 도보·셔틀 안전 동선`,
        `${shortMainKeyword} ${shortPyeong} 내부 메인 공간·채광 및 강의실 구획 구조`,
        `${locSearchPrefix} 천장 냉난방기·조명·방음 및 기존 인테리어 컨디션`,
        `${locSearchPrefix} 층별 화장실·승강기 및 학부모 픽업·주차장 진입 동선`,
        `${mainKeyword} 학원·교습소 개원 포인트 최종 현장 요약 (#${sp.propNo})`
    ] : (sp.rentSubType === 'rent_food' ? [
        `${mainKeyword} 건물 외관 및 대로변 전면 간판·테라스 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 배후 상권 및 보행·차량 유동인구 현장`,
        `${shortMainKeyword} ${shortPyeong} 내부 메인 홀·층고 및 테이블 배치 공간 실사`,
        `${locSearchPrefix} 주방·급배수·덕트·천장 냉난방기 핵심 설비 현황`,
        `${locSearchPrefix} 화장실·배달 픽업 출입구 및 전용 주차장 진입 동선`,
        `${mainKeyword} 창업 포인트 및 손익·추천 업종 정리 (#${sp.propNo})`
    ] : (sp.rentSubType === 'rent_retail' ? [
        `${mainKeyword} 건물 외관 및 전면 간판·쇼윈도 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 배후 상권 및 도보 유동인구 접근 동선`,
        `${shortMainKeyword} ${shortPyeong} 내부 메인 홀 및 진열·시술 공간 개방감 실사`,
        `${locSearchPrefix} 내부 인테리어·급배수·천장 냉난방기 세부 설비 현황`,
        `${locSearchPrefix} 화장실·출입구 및 고객 전용 주차장 이용 동선`,
        `${mainKeyword} 오픈 포인트 및 추천 업종 최종 현장 정리 (#${sp.propNo})`
    ] : [
        `${mainKeyword} 건물 외관 및 주출입구·로비 진입로 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 인근 역세권·오피스 인프라 및 출퇴근 동선 현장 확인`,
        `${shortMainKeyword} ${shortPyeong} 메인 업무 홀 및 채광·층고 실사`,
        `${locSearchPrefix} 내부 대표실·회의실 구획·천장 냉난방기·인테리어 디테일`,
        `${locSearchPrefix} 층별 화장실·승강기 및 고정주차·방문주차 이용 동선`,
        `${mainKeyword} 인원 수용·고정비·추천 배치 최종 현장 요약 (#${sp.propNo})`
    ]))));

    // Deep 5-Axis District Commercial Report
    const districtReport = getDeepDistrictReport(dongShow, dongSearch, sp.eup, sp.gu, locPrefix);
    const districtTrendLine = sp.trade === '매매' ? districtReport.saleTrend : districtReport.rentTrend;
    const districtTrendLabel = sp.trade === '매매' ? '매매 시세·자산가치 흐름' : '임대 시세·공실 방어 흐름';

    const districtReportLines = [
        `📊 [${locPrefix} 심층 상권 리포트 — ${districtReport.zone}]`,
        `① 교통·접근성·유동 : ${districtReport.traffic}`,
        `② 핵심 배후수요 구조 : ${districtReport.demand}`,
        `③ ${districtTrendLabel} : ${districtTrendLine}`,
        `④ 최적 업종·현장 팁 : ${districtReport.bestFit}`
    ];

    const layoutSuggestion = buildNaverBlogSpaceLayout(sp);
    const brokerChecklist = buildNaverBlogBrokerChecklist(sp);
    const rentalNegTips = buildNaverBlogRentalNegotiationTips(sp);
    const rewrittenFeatures = rewriteFeaturesForNaver(sp, seed);

    const formatStatutoryLine = (line) => {
        const cleanedLine = String(line || '').replace(/개별정산/g, '실비정산');
        if (!incM2) return cleanedLine;
        if (/^(?:공급\s*면적|전용\s*면적|계약\s*면적|대지\s*면적|건축\s*면적|연면적|면적)\s*:/.test(cleanedLine)) {
            const hasM2 = /(?:㎡|m2|m²)/i.test(cleanedLine);
            const hasPyeong = /([0-9]+(?:\.[0-9]+)?)\s*평/.test(cleanedLine);
            if (hasPyeong && !hasM2) {
                return cleanedLine.replace(/([0-9]+(?:\.[0-9]+)?)\s*평/, (full, numStr) => {
                    const pVal = parseFloat(numStr);
                    if (isNaN(pVal) || pVal <= 0) return full;
                    return `${full} (${Math.round(pVal * 3.3058 * 100) / 100}㎡)`;
                });
            }
            if (hasM2 && !hasPyeong) {
                return cleanedLine.replace(/([0-9]+(?:\.[0-9]+)?)\s*(?:㎡|m2|m²)/i, (full, numStr) => {
                    const mVal = parseFloat(numStr);
                    if (isNaN(mVal) || mVal <= 0) return full;
                    return `${full} (약 ${Math.round((mVal / 3.3058) * 100) / 100}평)`;
                });
            }
        }
        return cleanedLine;
    };

    const fallbackAreaLines = [];
    if (sp.landAreaSpec && sp.landAreaSpec.raw) fallbackAreaLines.push(formatStatutoryLine(`대지면적 : ${sp.landAreaSpec.raw}`));
    if (sp.buildingAreaSpec && sp.buildingAreaSpec.raw) fallbackAreaLines.push(formatStatutoryLine(`건축면적 : ${sp.buildingAreaSpec.raw}`));
    if (sp.totalFloorAreaSpec && sp.totalFloorAreaSpec.raw) fallbackAreaLines.push(formatStatutoryLine(`연면적 : ${sp.totalFloorAreaSpec.raw}`));
    if (sp.supplyAreaSpec && sp.supplyAreaSpec.raw) {
        const sLabel = (sp.contractAreaRaw && !sp.supplyAreaRaw) ? '계약면적' : '공급면적';
        fallbackAreaLines.push(formatStatutoryLine(`${sLabel} : ${sp.supplyAreaSpec.raw}`));
    }
    if (sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.raw) fallbackAreaLines.push(formatStatutoryLine(`전용면적 : ${sp.exclusiveAreaSpec.raw}`));
    if (fallbackAreaLines.length === 0) fallbackAreaLines.push(`면적 : ${pyeongStr}`);

    const statutoryDisclosureList = (Array.isArray(sp.statutoryLines) && sp.statutoryLines.length >= 4)
        ? sp.statutoryLines.map(formatStatutoryLine)
        : [
            `위치 : ${sp.cleanAddr}`,
            ...fallbackAreaLines,
            ...(sp.trade === '매매'
                ? [`매매가 : ${sp.salePrice || '별도 문의'}`]
                : [
                    `보증금 : ${sp.deposit || '문의'}`,
                    `월세 : ${sp.rent || '문의'}`,
                    ...(sp.maintFee ? [`공용관리비 : ${sp.maintFee}`] : []),
                    `개별관리비 : ${sp.indivFee || '실비정산'}`,
                    `권리금(시설비) : ${sp.keyMoney}`
                ]),
            `주차 : ${sp.parking}`,
            ...(sp.elevator ? [`엘리베이터 : ${sp.elevator}`] : []),
            ...(sp.totalFloor ? [`총 층수 : ${sp.totalFloor}`] : []),
            `해당 층수 : ${sp.currentFloor || sp.floor}`,
            ...(sp.direction ? [`방향 : ${sp.direction}`] : []),
            `중개대상물종류 : ${sp.usage}`,
            ...(sp.approvalDate ? [`사용승인일 : ${sp.approvalDate}`] : []),
            `거래형태 : ${sp.trade === '매매' ? '매매계약' : '임대차계약 (월세)'}`,
            `입주가능일 : ${sp.moveIn}`
        ];

    const detailUrl = `https://www.choi114.com/news-detail?id=${encodeURIComponent(String(sp.id))}`;

    // =========================================================================
    // Rich V10 Narrative Pools (Tone-Aware + Sale/Rental Dual-Core + Deep Local!)
    // =========================================================================
    const greetingPool = tone === 'expert' ? [
        `안녕하세요. 대구·경산 상가·사무실·빌딩 중개 실무를 정리하는 최가네부동산 최이명입니다.`,
        `안녕하세요. 현장 확인 내용과 동네 상권 데이터를 기준으로 실매물을 정리해 드리는 최가네부동산 최이명입니다.`,
        `안녕하세요. 대구 지역 상가·사무실 임대와 수익형 건물 매매를 안내하는 최가네부동산 최이명입니다.`,
        `안녕하세요. 대구 전 지역 상업용 부동산 실매물을 직접 확인해 소개하는 최가네부동산 최이명입니다.`
    ] : [
        `안녕하세요. 대구·경산 현장을 직접 돌아보고 실매물만 정리하는 최가네부동산 최이명입니다.`,
        `안녕하세요. 채광, 건물 관리 상태, 주차 동선까지 현장에서 직접 확인한 매물을 안내하는 최가네부동산 최이명입니다.`,
        `안녕하세요. 오늘 현장을 다녀온 대구 실매물 내용을 정리해 드리는 최가네부동산 최이명입니다.`,
        `안녕하세요. 사진으로 다 보이지 않는 건물 상태와 실무 확인 사항까지 함께 정리하는 최가네부동산 최이명입니다.`
    ];

    const introHookPool = sp.trade === '매매' ? [
        `요즘 ${mainKeyword} 조건으로 월세 수익형이나 자가 사옥 매입을 보시는 문의가 많습니다.\n매물번호 ${sp.propNo}번은 ${locPrefix}${lmParenPart} 위치에 ${pyeongStr}, ${priceSummaryLine} 조건으로 나온 현장입니다. 상권, 평당가, 수익성, 계약 전 세무 확인 사항까지 차례대로 정리했습니다.`,
        `${mainKeyword} 보실 때는 표면 수익률이나 사진만 보지 말고 입지, 임차인 구성, 주차를 함께 확인하셔야 합니다.\n오늘 정리할 매물번호 ${sp.propNo}번(${pyeongStr}, ${floorSummaryStr})은 ${locPrefix} (${cleanLandmarkText}) 라인에 있으며 ${hook1} 조건이 분명한 물건입니다. 실제 수치 기준으로 안내해 드립니다.`,
        `${mainKeyword} 검토하시는 분들이 가장 많이 보시는 기준은 공실 방어와 향후 매도 환금성입니다.\n매물번호 ${sp.propNo}번은 ${locPrefix}${lmParenPart} 상권에 ${pyeongStr} 규모, ${priceSummaryLine} 조건입니다. 실투자금 계산과 계약 전 세무·명도 확인 사항을 정리했습니다.`
    ] : [
        `요즘 ${mainKeyword} 조건으로 문의하시는 분들이 많습니다.\n오늘 현장을 다녀온 매물번호 ${sp.propNo}번은 ${locPrefix}${lmParenPart}에 위치한 ${pyeongStr} 규모로 ${hook1} 조건을 갖추고 있습니다. 주변 상권, 월 고정비, 조건 협의 포인트를 정리했습니다.`,
        `${mainKeyword} 알아보실 때 막상 가보면 사진과 다르거나 주차·관리비 조건이 아쉬운 경우가 많습니다.\n직접 촬영하고 건축물대장과 주차 동선까지 확인한 매물번호 ${sp.propNo}번(${pyeongStr}, ${floorSummaryStr})은 ${priceSummaryLine} 조건으로 나와 있습니다.`,
        `${mainKeyword} 찾으실 때 가장 먼저 따지시는 부분이 초기 비용과 실제 집객력입니다.\n매물번호 ${sp.propNo}번은 ${locPrefix} (${cleanLandmarkText})에 위치한 ${pyeongStr} 매물입니다. 상권 정리, 공간 배치, 렌트프리 협의 기준, 계약 체크 사항까지 정리했습니다.`
    ];

    const quickSummaryCardLines = sp.trade === '매매' ? [
        `[매물번호 ${sp.propNo}번 매매 핵심 요약]`,
        `• 소재지 / 상권 : ${sp.cleanAddr} (${cleanLandmarkText})`,
        `• 면적 / 규모 : ${pyeongStr} · ${floorSummaryStr}${sp.zoning ? ` · ${sp.zoning}` : ''}`,
        `• 매매 조건 : ${priceSummaryLine}`,
        ...(fin.rentMan > 0 ? [`• 현 임대수익 : 보증금 ${formatManKorean(fin.depMan) || '확인'} / 월세 ${formatManKorean(fin.rentMan)} (실투자금 약 ${formatManKorean(Math.max(fin.saleMan - fin.depMan, 0))})`] : []),
        `• 주차 / 명도·입주 : ${sp.parking} · ${sp.moveIn}`,
        `• 추천 활용 : ${recBiz}`
    ] : [
        `[매물번호 ${sp.propNo}번 임대 핵심 요약]`,
        `• 소재지 / 상권 : ${sp.cleanAddr} (${cleanLandmarkText})`,
        `• 면적 / 층수 : ${pyeongStr} · ${floorSummaryStr}`,
        `• 임대 조건 : ${priceSummaryLine} / 권리금 ${sp.keyMoney}`,
        ...(sp.rentSubType === 'rent_office' && fin.estStaffMin > 0 ? [`• 추천 근무 규모 : 약 ${fin.estStaffMin}~${fin.estStaffMax}명 (${fin.totalFixed > 0 ? `순 월고정비 약 ${formatManKorean(fin.totalFixed)}` : '실속 임대'})`] : []),
        ...(sp.rentSubType === 'rent_food' && fin.estDailyBepMin > 0 ? [`• 손익 참고 기준 : 순 월고정비 약 ${formatManKorean(fin.totalFixed)} (일 매출 약 ${formatManKorean(fin.estDailyBepMin)}~${formatManKorean(fin.estDailyBepMax)} 이상 안정)`] : []),
        ...(sp.otherUnitsLines && sp.otherUnitsLines.length > 0 ? [`• 같은 건물 비교 호실 : ${sp.otherUnitsLines.length}개 호실 추가 보유 (방문 시 동시 확인 가능)`] : []),
        `• 주차 / 입주 : ${sp.parking} · ${sp.moveIn}`,
        `• 추천 업종 : ${recBiz}`
    ];

    const locDetailByType = {
        sale: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근에 있습니다.\n건물·상가 매매는 당장 수익률 숫자만 보지 말고, 앞으로 임차가 꾸준히 붙는 자리인지와 나중에 매도할 때 환금성이 있는 상권인지까지 같이 보셔야 합니다. 대중교통과 대로변 접근성, 배후 수요가 고르게 받쳐주는 자리입니다.`,
        rent_food: `소재지는 ${sp.cleanAddr}, ${sp.landmark} 인근입니다.\n식당·카페는 지나가는 사람과 차량에서 보이는 전면 노출, 재방문에 영향을 주는 주차·접근 동선, 배달 배후 세대수가 매출에 바로 연결됩니다. 주중 직장인·생활 수요와 주말 유동이 함께 이어지는 자리입니다.`,
        rent_medical: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근입니다.\n병의원·한의원·클리닉은 초진 환자가 대중교통이나 차량으로 찾아오기 쉬운 위치와 배후 아파트·직장인 고정 수요가 중요합니다. 약국 동선과 노약자 이동 편의까지 무리 없는 입지입니다.`,
        rent_edu: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 생활권에 있습니다.\n학원·교습소는 인근 학교·아파트 세대수와 학생들 등하원 동선, 학부모 픽업 차량 정차 여건이 등록률과 이어집니다. 주간·야간 모두 이동하기 무난한 위치입니다.`,
        rent_office: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근 ${shortMainKeyword} 현장입니다.\n직원 출퇴근과 외부 거래처 방문이 편한 대로변 접근성에, 주변 은행·식당·카페 등 업무 편의시설도 가까이 있습니다.`,
        rent_retail: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근 ${shortMainKeyword} 현장입니다.\n도보 유동과 배후 주거·업무 수요가 함께 있어 초기 홍보 부담을 줄이고 간판 노출로 손님을 받기 좋은 자리입니다.`,
        food: `소재지는 ${sp.cleanAddr}, ${sp.landmark} 인근입니다.\n식당·카페는 전면 노출과 주차·접근 동선이 매출에 바로 연결됩니다. 주중 직장인·생활 수요와 주말 유동이 함께 이어지는 자리입니다.`,
        medical_edu: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근입니다.\n병의원·학원·뷰티/운동시설은 대중교통이나 차량으로 부담 없이 찾아올 수 있어야 재방문율과 등록률이 올라갑니다. 처음 오시는 분께 위치를 설명하기 쉬운 자리입니다.`,
        office: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근 ${shortMainKeyword} 현장입니다.\n직원 출퇴근과 외부 거래처 방문이 편한 대로변 접근성에, 주변 은행·식당·카페 등 업무 편의시설도 가까이 있습니다.`,
        retail: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 인근 ${shortMainKeyword} 현장입니다.\n유동 동선과 배후 주거·업무 수요가 함께 있어 오픈 초기에 자리 잡기 무난한 상권입니다.`
    };

    const interiorLeadByType = {
        sale: sp.saleSubType === 'sale_land'
            ? `현장에서 토지 모양, 전면 도로 접면, 주변 신축 시세와 일조·진입 동선까지 직접 봤습니다. ${pyeongStr} (${floorSummaryStr}) 규모로 ${sp.isExpandableLand ? '인접 대지 추가 매입까지 연계하면 규모를 키울 수 있는 ' : ''}개발 검토용 부지입니다.`
            : (sp.saleSubType === 'sale_hq'
                ? `건물 내외부 마감과 리모델링 상태, 층별 활용도를 현장에서 확인했습니다. ${pyeongStr} (${floorSummaryStr}) 구성으로 ${sp.isRemodeled ? '리모델링이 되어 있어 추가 공사 부담이 적고, ' : ''}${sp.isClearable ? '사옥 직접 사용을 위한 명도 협의가 가능해 일정에 맞춰 쓰기 좋습니다.' : '임대 운영과 추후 사옥 전환 모두 검토하실 수 있습니다.'}`
                : `건물 외관 관리 상태와 층별 임차 구성, 공용부 청결도를 직접 확인했습니다. ${pyeongStr} (${floorSummaryStr}) 규모에 ${sp.approvalDate ? `사용승인일(${sp.approvalDate}) 대비 ` : ''}관리 상태가 양호하고, ${sp.isFullOccupied ? '기존 임차인이 안정적으로 운영 중이라 공실 부담이 적습니다.' : '실사용과 수익형 운용 모두 무리 없는 구조입니다.'}`),
        rent_food: `${floorSummaryStr} ${pyeongStr} 규모로 내부 개방감과 홀 동선이 괜찮습니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 되어 있고, ` : ''}${sp.isNoKeyMoney ? '권리금이 없는 조건이라 초기 자금을 인테리어와 주방 설비에 집중하실 수 있습니다.' : '기존 시설 상태가 무난해 불필요한 철거비와 공사 기간을 줄이기 좋습니다.'}`,
        rent_medical: `${floorSummaryStr} ${pyeongStr} 내부 메인 공간과 채광, 층고, 급배수 배관 여건을 개원 기준으로 확인했습니다. 기둥 간섭이 적은 반듯한 구조라 대기홀·진료실·처치실 분리가 수월하고, ${sp.hvacInfo ? `${sp.hvacInfo} 설비와 ` : ''}${sp.isNoKeyMoney ? '권리금 없는 조건이라 초기 개원 부담을 줄일 수 있습니다.' : '내부 상태가 깔끔해 공사 기간을 줄이기 좋습니다.'}`,
        rent_edu: `${floorSummaryStr} ${pyeongStr} 내부 메인 홀과 채광, 창문 배치, 천장 마감을 직접 확인했습니다. 반듯한 평면이라 강의실과 상담실을 버리는 면적 없이 나누기 수월하고, ${sp.hvacInfo ? `${sp.hvacInfo} 설비와 ` : ''}${sp.isNoKeyMoney ? '권리금 없는 조건이라 초기 세팅 비용을 줄일 수 있습니다.' : '기존 마감 상태가 깔끔해 빠른 개원 준비에 유리합니다.'}`,
        rent_office: `${floorSummaryStr} ${pyeongStr} 내부 업무 공간과 채광, 천장 상태를 직접 촬영했습니다. ${sp.direction ? `${sp.direction.replace(/\([^)]*\)/g, '').trim()} 채광에 ` : ''}반듯한 사각 구조라 책상·회의실 배치가 수월하고, ${sp.hasInteriorReady ? '기존 인테리어·룸 구획과 ' : ''}${sp.hvacInfo ? `${sp.hvacInfo}가 설치되어 있어 ` : ''}${sp.isNoKeyMoney ? '권리금 없이 이전 비용을 아낄 수 있습니다.' : '전반적인 관리 상태가 깔끔해 입주 준비가 빠릅니다.'}`,
        rent_retail: `${floorSummaryStr} ${pyeongStr} 실내가 반듯하게 빠져 있어 대기 공간과 시술·진열 동선을 짜기 편합니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 있고, ` : ''}${sp.isNoKeyMoney ? '무권리 조건이라 초기 투자 부담을 낮췄습니다.' : '내부 상태가 깔끔해 빠른 오픈 일정에도 무리가 없습니다.'}`,
        food: `${floorSummaryStr} ${pyeongStr} 규모로 내부 개방감과 홀 동선이 괜찮습니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 되어 있고, ` : ''}${sp.isNoKeyMoney ? '권리금이 없는 조건이라 초기 자금을 인테리어와 주방 설비에 집중하실 수 있습니다.' : '기존 시설 상태가 무난해 불필요한 철거비와 공사 기간을 줄이기 좋습니다.'}`,
        medical_edu: `${floorSummaryStr} ${pyeongStr} 내부 메인 공간과 채광, 천장 마감을 직접 확인했습니다. 기둥 간섭이 적은 반듯한 구조라 구획이 수월하고, ${sp.hvacInfo ? `${sp.hvacInfo} 설비와 ` : ''}${sp.isNoKeyMoney ? '권리금 없는 조건이라 초기 개원·세팅 부담을 줄일 수 있습니다.' : '내부 마감이 깔끔해 집기 세팅 후 빠르게 시작하기 좋습니다.'}`,
        office: `${floorSummaryStr} ${pyeongStr} 내부 업무 공간과 채광, 천장 상태를 직접 촬영했습니다. ${sp.direction ? `${sp.direction.replace(/\([^)]*\)/g, '').trim()} 채광에 ` : ''}반듯한 사각 구조라 가구 배치가 수월하고, ${sp.hvacInfo ? `${sp.hvacInfo}가 설치되어 있어 ` : ''}${sp.isNoKeyMoney ? '권리금 없이 이전 비용을 아낄 수 있습니다.' : '전반적인 관리 상태가 깔끔해 입주 준비가 빠릅니다.'}`,
        retail: `${floorSummaryStr} ${pyeongStr} 실내가 반듯하게 빠져 있어 업종에 맞춰 동선을 짜기 편합니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 있고, ` : ''}${sp.isNoKeyMoney ? '무권리 조건이라 초기 투자 부담을 낮췄습니다.' : '내부 상태가 깔끔해 빠른 오픈 일정에도 무리가 없습니다.'}`
    };

    const facilityNarrative = `주차와 공용시설도 현장에서 확인했습니다. 주차는 [${sp.parking}] 조건이고, ${sp.restroom}${sp.elevator ? `, ${sp.elevator}` : ''}을 갖추고 있습니다.\n건축물대장 용도는 [${sp.usage}]${sp.approvalDate ? `(사용승인일 ${sp.approvalDate})` : ''}이며, ${sp.trade === '매매' ? `잔금·인도 일정은 [${sp.moveIn}] 기준으로 매도인 측과 조율할 수 있습니다.` : `입주 시기는 [${sp.moveIn}] 기준으로 일정에 맞춰 조율할 수 있습니다.`}`;

    // 6 Deep Q&As (Massively boosts Dwell Time + Naver AI Briefing / SmartBlock Top-1 Snippets! Sale + 5 Rental Subtypes)
    const sameBldgTourMention = (sp.otherUnitsLines && sp.otherUnitsLines.length > 0)
        ? `특히 본 건물 내에 함께 비교해 보실 수 있는 다른 호실(${sp.otherUnitsLines.length}건)도 동시에 열어드릴 수 있어, `
        : '';

    let qaItems = [];
    if (sp.trade === '매매') {
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 매매가와 실투자금, 현재 임대 수익률은 어느 정도인가요?`,
                a: `현재 ${priceSummaryLine} 조건으로 나와 있습니다. ${fin.rentMan > 0 ? `현 보증금(${formatManKorean(fin.depMan) || '확인'}) 승계 시 실투자금 약 ${formatManKorean(Math.max(fin.saleMan - fin.depMan, 0))}, 월 임대수익 약 ${formatManKorean(fin.rentMan)} 수준이며, ` : ''}층별 임대차계약서 원본과 실제 순수익 정산표는 현장 미팅 시 투명하게 브리핑해 드립니다.`
            },
            {
                q: `Q2. 대출은 어느 정도 가능하고, 매입 시 취득세·부가세는 얼마나 준비해야 하나요?`,
                a: `상업용 부동산은 개인·법인 신용도와 감정가, 자가 사옥 여부에 따라 금융권 담보대출(통상 50~70%선 협의) 한도가 달라집니다. 취득세는 기본 4.6% 기준이며, 건물분 부가가치세는 포괄양수도 요건 충족 시 잔금 부담을 줄일 수 있어 계약 전 세무 체크를 함께 도와드립니다.`
            },
            {
                q: `Q3. 직접 사옥으로 사용하거나 리모델링·신축할 경우 명도 협의가 가능한가요?`,
                a: `${sp.isClearable ? '직접 사용이나 리모델링·신축을 위한 명도 협의가 가능한 귀한 조건이라 사옥 이전·브랜드 매장·개발 계획이 있으신 대표님께 특히 유리합니다.' : `임차인별 계약 만기일과 명도·인수 조건은 [${sp.moveIn}] 기준으로 매도인 측과 세밀하게 조율해 드립니다.`}`
            },
            {
                q: `Q4. ${dongSearch || locSearchPrefix} 상권의 향후 공실 리스크와 환금성은 어떤가요?`,
                a: `${districtReport.zone} 권역 특성상 배후 수요와 교통 접근성이 탄탄해 공실 방어력이 검증되어 있습니다. ${sp.isFullOccupied ? '특히 현재 우량 장기 임차인 중심으로 채워져 있어 안정적인 현금흐름 유지에 강점이 큽니다.' : '임차인 재구성이나 리모델링 시 임대 가치 상승 여력도 충분합니다.'}`
            },
            {
                q: `Q5. 주차 여건과 엘리베이터, 건물 관리 상태는 실제로 어떤가요?`,
                a: `주차는 [${sp.parking}] 여건이며 ${sp.elevator ? `${sp.elevator}이 운행 중이고 ` : ''}${sp.restroom} 등 내외부 관리 상태가 양호합니다. 건축물대장 용도는 [${sp.usage}]입니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 현장 답사와 비슷한 예산대 비교 매물 투어도 가능한가요?`,
                a: `네, 가능합니다. 매물번호 [${sp.propNo}번]을 말씀해 주시면 현장 안내 일정을 잡아드리며, ${locSearchPrefix} 및 인근 상권의 비슷한 금액대 매물 2~3곳을 함께 비교해 드립니다.`
            }
        ];
    } else if (sp.rentSubType === 'rent_medical') {
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 보증금·월세·관리비와 권리금 조건은 어떻게 되나요?`,
                a: `${priceSummaryLine} 조건이며${fin.totalFixed > 0 ? `(순 월 고정비 약 ${formatManKorean(fin.totalFixed)}${fin.rentVatMan > 0 ? `, 월세 부가세 별도` : ''})` : ''}, 개별관리비(전기·수도·냉난방)는 사용량만큼 실비 정산입니다. 권리금은 [${sp.keyMoney}] 조건입니다.`
            },
            {
                q: `Q2. 보건소 병의원·한의원 개설신고(건축물 용도)와 약국 동선은 문제없나요?`,
                a: `건축물대장 용도는 [${sp.usage}]이며, 계약 전 보건소 개설신고 기준(면적·직통계단·장애인 편의시설)과 같은 건물 진료과 현황, 1층 약국 동선까지 사전 확인해 드립니다.`
            },
            {
                q: `Q3. 환자 주차와 휠체어·유모차 이동(승강기·출입 동선)은 편리한가요?`,
                a: `${sp.landmark} 인근이라 대중교통과 차량 내원 모두 무난하며 주차는 [${sp.parking}] 조건입니다. ${sp.elevator ? `${sp.elevator}이 운행 중이고 ` : ''}환자 무료 주차 시간과 노약자 이동 동선도 현장에서 함께 확인해 드립니다.`
            },
            {
                q: `Q4. 진료실 몇 개 구획이 가능하고 의료장비 전기·급배수·냉난방 여건은 어떤가요?`,
                a: `${shortPyeong || '해당'} 면적 기준으로 대기홀·진료실·처치실 분리가 수월하며, ${sp.hvacInfo ? `${sp.hvacInfo} 및 ` : ''}${sp.restroom} 여건을 갖추고 있습니다. X-ray·치과/피부과 장비 전기 용량과 급배수 배관 위치도 실사 시 체크해 드립니다.`
            },
            {
                q: `Q5. 개원 인테리어 공사기간 렌트프리·장기계약·간판 협의가 가능한가요?`,
                a: `입주는 [${sp.moveIn}] 가능하며, 병의원 개원 공사 기간(1~2개월) 렌트프리 협의, 장기 갱신 조건, 건물 외벽·승강기 간판 자리까지 임대인과 조율해 드립니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 답사 시 인근 개원 후보지 비교 투어도 가능한가요?`,
                a: `네, 가능합니다. ${sameBldgTourMention}매물번호 [${sp.propNo}번]과 희망 진료과·평수·예산을 알려주시면 ${locSearchPrefix} 일대 비공개 개원 후보지 3~4곳을 한 번에 비교 안내해 드립니다.`
            }
        ];
    } else if (sp.rentSubType === 'rent_edu') {
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 보증금·월세·관리비와 초기 창업 비용은 어느 정도인가요?`,
                a: `${priceSummaryLine} 조건이며${fin.totalFixed > 0 ? `(순 월 고정비 약 ${formatManKorean(fin.totalFixed)})` : ''}, 전기·수도·냉난방 개별관리비는 실비 정산입니다. 권리금은 [${sp.keyMoney}] 조건입니다.`
            },
            {
                q: `Q2. 교육청 학원·교습소 등록 요건과 동일 건물 유해업소 여부는 확인됐나요?`,
                a: `건축물대장 용도는 [${sp.usage}]이며, 과목별 최소 강의실 면적·소방 피난 기준과 학원법상 동일 건물 유해업소 입점 여부를 계약 전 사전 확인해 인허가 반려를 예방해 드립니다.`
            },
            {
                q: `Q3. 인근 학교·아파트 배후수요와 학생 등하원·학부모 픽업 동선은 어떤가요?`,
                a: `${sp.landmark} 생활권이라 도보·대중교통 접근성이 무난하고 주차는 [${sp.parking}] 여건입니다. 방과 후 피크타임 학부모 픽업·셔틀 정차 여건도 현장에서 직접 확인하실 수 있습니다.`
            },
            {
                q: `Q4. 강의실 몇 개 구성과 냉난방·채광·남녀 화장실 상태는 어떤가요?`,
                a: `${shortPyeong || '해당'} 반듯한 평면이라 상담실·데스크 외에 다수 강의실 구획이 수월하며, ${sp.hvacInfo ? `${sp.hvacInfo} 및 ` : ''}${sp.restroom} 여건과 채광·방음 상태를 직접 보실 수 있습니다.`
            },
            {
                q: `Q5. 방학 시즌 전 입주 일정과 렌트프리·창문 시트지/간판 협의가 되나요?`,
                a: `입주 가능일은 [${sp.moveIn}]이며, 개원 공사 기간 렌트프리 협의와 전면 창문 시트지·외벽 간판 부착 조건, 원상복구 범위까지 계약 전에 정리해 드립니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 현장 투어 시 인근 학원가 비교 매물도 같이 볼 수 있나요?`,
                a: `네, 가능합니다. ${sameBldgTourMention}매물번호 [${sp.propNo}번]과 과목·희망 평수·예산을 말씀해 주시면 ${locSearchPrefix} 학군 인근 비교 매물 3~4곳을 동선에 맞춰 함께 보여드립니다.`
            }
        ];
    } else if (sp.rentSubType === 'rent_food') {
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 보증금·월세·관리비·권리금과 손익 안정 매출은 어느 정도인가요?`,
                a: `${priceSummaryLine}, 권리금 [${sp.keyMoney}] 조건이며 개별관리비는 실비 정산입니다. ${fin.estDailyBepMin > 0 ? `월 고정비(약 ${formatManKorean(fin.totalFixed)}) 기준 안전 임대료 비중(10~15%)을 적용하면 일 평균 매출 약 ${formatManKorean(fin.estDailyBepMin)}~${formatManKorean(fin.estDailyBepMax)} 이상 확보 시 안정적인 수익 구조가 나옵니다.` : '월 고정비 부담이 합리적인 편이라 수익성 관리가 수월합니다.'}`
            },
            {
                q: `Q2. 일반음식점·휴게음식점 영업신고와 정화조·도시가스·덕트·전기 용량은 어떤가요?`,
                a: `건축물대장 용도는 [${sp.usage}]이며, 계약 전 정화조 용량(하수도원인자부담금 여부), 도시가스 인입, 배기덕트 경로, 주방 전기 승압(kW) 여건을 현장에서 확인해 드립니다.`
            },
            {
                q: `Q3. 매장 내부 구조와 기존 설비·냉난방기 활용으로 창업비를 얼마나 아낄 수 있나요?`,
                a: `${shortPyeong || '해당'} 규모에 ${sp.hvacInfo ? `${sp.hvacInfo} 및 ` : ''}${sp.restroom} 여건이 갖춰져 있으며, ${sp.isNoKeyMoney ? '권리금 없는 조건이라 초기 자금을 주방 설비와 홍보에 집중할 수 있습니다.' : '기존 시설 상태가 양호해 불필요한 철거비와 공사 기간을 줄일 수 있습니다.'}`
            },
            {
                q: `Q4. 상권 유동인구와 고객 주차, 배달 기사님 픽업 동선은 편한가요?`,
                a: `${sp.landmark} 인근으로 주중·주말 배후 수요가 꾸준하고 주차는 [${sp.parking}] 조건입니다. 전면 간판 가시성과 배달 기사님 정차·픽업 동선도 현장에서 직접 확인시켜 드립니다.`
            },
            {
                q: `Q5. 입주 가능 시기와 인테리어 공사기간 렌트프리·원상복구 협의가 가능할까요?`,
                a: `입주는 [${sp.moveIn}] 가능하며, 인테리어 공사·인허가 준비 기간 렌트프리 협의와 퇴거 시 원상복구 범위 특약까지 계약 전에 확인해 드립니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 외에 인근 비교 식당·카페 상가도 같이 볼 수 있나요?`,
                a: `네, 가능합니다. ${sameBldgTourMention}매물번호 [${sp.propNo}번]과 업종(음식점/카페/배달)·예산을 알려주시면 ${locSearchPrefix} 일대 비교 매물 3~4곳을 한 번에 보여드립니다.`
            }
        ];
    } else if (sp.rentSubType === 'rent_retail') {
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 보증금·월세·관리비와 권리금 조건은 어떻게 되나요?`,
                a: `${priceSummaryLine} 조건이며${fin.totalFixed > 0 ? `(순 월 고정비 약 ${formatManKorean(fin.totalFixed)})` : ''}, 전기·수도·냉난방 개별관리비는 사용량만큼 실비 정산입니다. 권리금은 [${sp.keyMoney}] 조건입니다.`
            },
            {
                q: `Q2. 전면 간판 가시성과 도보 유동인구, 고객 주차 접근성은 좋은가요?`,
                a: `${sp.landmark} 인근 동선에 있어 신규 고객 노출이 괜찮고, 주차는 [${sp.parking}] 조건입니다. 전면 간판·어닝 부착 가능 폭도 현장에서 함께 확인해 드립니다.`
            },
            {
                q: `Q3. 미용실·피부·네일·필라테스·판매점 등 업종 인허가와 급배수·냉난방 설비는?`,
                a: `건축물대장 용도는 [${sp.usage}]이며 [${recBiz}] 업종에 잘 맞습니다. ${sp.hvacInfo ? `${sp.hvacInfo} 및 ` : ''}${sp.restroom} 여건과 시술·운영에 필요한 급배수·온수기 용량도 사전 확인해 드립니다.`
            },
            {
                q: `Q4. 기존 인테리어·시설 상태는 바로 입주해도 될 정도인가요?`,
                a: `${sp.hasInteriorReady ? '기존 인테리어와 기본 마감이 깔끔해 신설 대비 초기 시설비와 공사 기간을 줄일 수 있으며, ' : '반듯한 구조라 업종에 맞게 동선을 짜기 수월하며, '}실제 채광과 마감 상태는 현장에서 직접 확인하실 수 있습니다.`
            },
            {
                q: `Q5. 입주 가능 시기와 렌트프리·원상복구 특약 협의는 되나요?`,
                a: `입주는 [${sp.moveIn}] 가능하며, 오픈 세팅·인테리어 기간 렌트프리 협의와 입주 전 사진 기록을 통한 원상복구 범위 명시까지 정리해 드립니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 현장 투어 시 인근 비교 상가도 함께 볼 수 있나요?`,
                a: `네, 가능합니다. ${sameBldgTourMention}매물번호 [${sp.propNo}번]과 업종·예산을 알려주시면 ${locSearchPrefix} 일대 비교 상가 3~4곳을 한 번에 안내해 드립니다.`
            }
        ];
    } else {
        // rent_office (Default office / corporate HQ rental)
        qaItems = [
            {
                q: `Q1. ${shortMainKeyword} 보증금·월세·관리비·부가세와 권리금 조건은 어떻게 되나요?`,
                a: `${priceSummaryLine} 조건이며${fin.totalFixed > 0 ? `(순 월 고정비 약 ${formatManKorean(fin.totalFixed)}${fin.rentVatMan > 0 ? `, 월세 부가세 약 ${formatManKorean(fin.rentVatMan)} 별도·일반과세자 환급` : ''})` : ''}, 개별관리비(전기·수도·냉난방)는 사용량만큼 실비 정산입니다. 권리금은 [${sp.keyMoney}] 조건입니다.`
            },
            {
                q: `Q2. ${shortPyeong || '해당'} 면적에 직원 몇 명까지 근무할 수 있나요?`,
                a: `${fin.estStaffMin > 0 ? `전용 면적 기준 약 ${fin.estStaffMin}~${fin.estStaffMax}명 규모 팀·법인 지사가 대표실·회의실과 업무존을 쓰기에 알맞은 크기입니다.` : `반듯한 사각 구조라 대표실·회의실과 직원 업무존을 나누기 좋습니다.`} 건축물대장 용도는 [${sp.usage}]이며 법인 사업자등록·지점 등기 가능 여부도 사전 확인해 드립니다.`
            },
            {
                q: `Q3. 고정주차 대수와 거래처 방문 주차, 지하철 출퇴근 접근성은 편한가요?`,
                a: `${sp.landmark} 인근이라 직원 출퇴근과 거래처 방문이 모두 수월하며, 주차는 [${sp.parking}] 조건입니다. ${sp.elevator ? `${sp.elevator}도 운행 중이며, ` : ''}무료 고정주차 배정 대수·추가 정기권 요금·방문객 무료 지원 시간까지 안내해 드립니다.`
            },
            {
                q: `Q4. 기존 인테리어·룸 구획·냉난방기 상태와 화장실은 어떤가요?`,
                a: `${sp.hasInteriorReady ? '기존 인테리어와 파티션이 갖춰져 있어 신설 공사비와 기간을 줄일 수 있으며, ' : ''}${sp.hvacInfo ? `${sp.hvacInfo} 및 ` : ''}${sp.restroom} 여건을 갖추고 있습니다. 기존 시설물 인수 조건과 작동 상태도 현장에서 확인해 드립니다.`
            },
            {
                q: `Q5. 입주 가능 시기와 렌트프리·임대료 조건 협의도 가능할까요?`,
                a: `입주는 [${sp.moveIn}] 가능하며, 계약 기간과 이사·세팅 일정에 맞춘 렌트프리 및 조건 협의, 퇴거 시 원상복구 범위 특약까지 임대인과 조율해 드립니다.`
            },
            {
                q: `Q6. 매물번호 ${sp.propNo}번 현장 투어 시 같은 건물 다른 평수나 인근 사무실도 같이 볼 수 있나요?`,
                a: `네, 가능합니다. ${sameBldgTourMention}매물번호 [${sp.propNo}번]과 희망 인원·평수·예산을 알려주시면 ${locSearchPrefix} 일대 비교 사무실 3~4곳을 동선에 맞춰 한 번에 보여드립니다.`
            }
        ];
    }

    const closingPool = sp.trade === '매매' ? [
        `${mainKeyword} 실매물(매물번호 ${sp.propNo}번)의 상권, 층별 현황, 평당가와 세무 확인 사항까지 정리했습니다.\n매매 물건은 서류 숫자만 보지 말고 현장 도로 폭, 유동 분위기, 건물 관리 상태를 함께 보고 결정하시는 게 안전합니다.\n\n비교 검토 중이시면 글을 저장해 두시고, 매물번호 [${sp.propNo}번]으로 연락 주시면 임대차 현황표와 함께 현장 안내해 드리겠습니다.`,
        `오늘 정리한 ${mainKeyword} (매물번호 ${sp.propNo}번) 외에도 ${locSearchPrefix}과 대구 주요 상권에 비공개로 진행 중인 빌딩·사옥 매물이 있습니다.\n예산과 목적(수익형 / 자가 사옥 / 신축부지)을 알려주시면 비슷한 조건 3~4곳을 묶어 비교해 드리겠습니다.\n\n궁금한 사항은 매물번호 [${sp.propNo}번]으로 편하게 문의해 주세요.`
    ] : [
        `${mainKeyword} 실매물(매물번호 ${sp.propNo}번)의 상권, 내부 상태, 월 고정비와 계약 전 확인 사항을 정리했습니다.\n사진만으로는 실제 공간감과 채광, 주차 동선이 다 보이지 않으니 편하실 때 연락 주시면 현장에서 직접 보여드리겠습니다.\n\n검토 중이시면 글을 저장해 두시고, 궁금한 조건은 매물번호 [${sp.propNo}번]으로 문의해 주세요.`,
        `오늘 정리한 ${mainKeyword} (매물번호 ${sp.propNo}번) 외에 ${locSearchPrefix} 일대에 아직 올리지 않은 비교 매물도 여러 곳 있습니다.\n업종, 희망 평수, 예산만 알려주시면 조건이 맞는 3~4곳을 동선에 맞춰 한 번에 보여드리겠습니다.\n\n현장 확인은 매물번호 [${sp.propNo}번]으로 편하게 연락 주세요.`
    ];

    const greetingLine = pick(greetingPool, 0);
    const introHook = pick(introHookPool, 1);
    const locNarrative = locDetailByType[sp.rentSubType] || locDetailByType[sp.archetype] || locDetailByType.retail;
    const interiorLead = interiorLeadByType[sp.rentSubType] || interiorLeadByType[sp.archetype] || interiorLeadByType.retail;
    const closingLine = pick(closingPool, 5);

    const fieldNoteBlock = fieldNote
        ? `✍️ [현장 답사 메모]\n"${fieldNote}"`
        : '';

    const quoteH1 = `❝ 1. ${mainKeyword}, ${dongShow || sp.gu} 상권·교통·배후수요 정리 ❞`;
    const quoteH2 = sp.trade === '매매'
        ? `❝ 2. ${shortPyeong ? `${shortPyeong} ` : ''}건물 상태·층별 현황 및 활용 방향 ❞`
        : `❝ 2. ${shortPyeong ? `${shortPyeong} ` : ''}내부 상태 및 업종별 배치 예시 ❞`;
    const quoteH3 = sp.trade === '매매'
        ? `❝ 3. 평당 매매가·실투자금·수익률 및 시설 확인 ❞`
        : `❝ 3. 평당 월세·월 고정비 및 주차·시설 확인 ❞`;
    const quoteH4 = sp.trade === '매매'
        ? `❝ 4. 매매 계약 전 확인해야 할 실무·세무 체크 5가지 ❞`
        : `❝ 4. 임대차 계약 전 체크 5가지 및 조건 협의 포인트 ❞`;
    const quoteH5 = `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A ❞`;
    const specHeadingText = '중개대상물 정보\n(포스팅 현시점, 건축물대장상 정보)';

    const homepageTextLines = [];
    if (linkMode === 'text') {
        homepageTextLines.push('----------------------------------------');
        homepageTextLines.push(`• 본 매물(매물번호 ${sp.propNo}번)의 고화질 전체 사진과 상세 위치 지도는 네이버에서 [ 최가네부동산 ]을 검색하시거나, 주소창에 [ choi114.com ] 입력 후 매물번호 [${sp.propNo}]번을 검색하시면 바로 확인하실 수 있습니다.`);
    } else if (linkMode === 'single') {
        homepageTextLines.push('----------------------------------------');
        homepageTextLines.push(`• 매물번호 ${sp.propNo}번 전체 사진 & 위치 지도 바로보기 :`);
        homepageTextLines.push(`${detailUrl}`);
    }

    const legalFooterTextLines = [
        '🏢 최가네부동산공인중개사사무소',
        '• 대표소장 공인중개사 : 최이명',
        '• 대표 상담전화 : 010-3548-4000 / 053-746-7114',
        '• 중개사무소 소재지 : 대구광역시 수성구 수성동1가 72-3번지 (2호선 대구은행역 2번 출구)',
        '• 등록번호 : 제27260-2024-00085호 • 매수신청대리인 등록번호 : 12-25-21'
    ];

    const activeQaItems = isRich ? qaItems : qaItems.slice(0, 3);
    const activeChecklist = isRich ? brokerChecklist : brokerChecklist.slice(0, 3);
    const floorBreakdownBlockLines = (sp.floorBreakdownLines && sp.floorBreakdownLines.length > 0)
        ? ['🏢 [층별 건물 현황 요약]', ...sp.floorBreakdownLines.map(fl => `• ${fl}`)]
        : [];
    const otherUnitsBlockLines = (sp.trade === '임대' && sp.otherUnitsLines && sp.otherUnitsLines.length > 0)
        ? [
            `🏢 [같은 건물 내 함께 비교 가능한 다른 호실 (${sp.otherUnitsLines.length}건)]`,
            ...sp.otherUnitsLines.map(u => `• ${u}`),
            `※ 위 호실들은 현장 방문 시 한 번에 같이 보실 수 있으며, 일부 호실은 연계(통합) 임대 협의도 가능합니다.`
        ]
        : [];
    const rentalNegBlockLines = (sp.trade === '임대' && isRich && rentalNegTips.length > 0)
        ? ['🤝 [최가네부동산 임대 조건 협상 & 입주 실전 로드맵]', ...rentalNegTips]
        : [];

    // Build Plain Text according to selected Mode ('dual_guide' | 'ready_paste' | 'skeleton')
    const lines = [];
    if (safetyMode === 'dual_guide') {
        lines.push(`추천 제목: ${selectedTitle}`);
        lines.push(`공략 메인 키워드: ${mainKeyword} (본문·소제목·상권리포트·Q&A 황금 빈도 5~8회 자동 분산)`);
        lines.push('');
        lines.push(`━━━ [1단계 : 첫 인사 + 3초 핵심 요약 카드 (초반 이탈률 방어 · AI브리핑 요약)] ━━━`);
        lines.push(greetingLine);
        lines.push('');
        lines.push(introHook);
        lines.push('');
        if (fieldNoteBlock) {
            lines.push(fieldNoteBlock);
            lines.push('');
        }
        quickSummaryCardLines.forEach(l => lines.push(l));
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ① : 대표사진(가로형 선명한 컷) + 건물 전체 외관·대로변 2~3장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[0]}`);
            lines.push(`📍 [네이버 지도 첨부 : 에디터 상단 '장소' 버튼 → '${sp.cleanAddr}' 또는 '${sp.shortLandmark}' 지도 1개 첨부]`);
            lines.push('');
        }
        lines.push(`━━━ [2단계 : 인용구 ① 동네 5축 심층 상권·입지 분석 (D.I.A.+ 1등 핵심)] ━━━`);
        lines.push(quoteH1);
        lines.push('');
        lines.push(locNarrative);
        lines.push('');
        districtReportLines.forEach(l => lines.push(l));
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ② : 인근 상권·역세권·전면 도로 및 배후 분위기 2장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[1]}`);
            lines.push('');
        }
        lines.push(`━━━ [3단계 : 인용구 ② 내부 컨디션·층별 현황 + 공간 활용/운용 전략] ━━━`);
        lines.push(quoteH2);
        lines.push('');
        lines.push(interiorLead);
        lines.push('');
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        if (rewrittenFeatures.length > 0) lines.push('');
        if (floorBreakdownBlockLines.length > 0) {
            floorBreakdownBlockLines.forEach(fl => lines.push(fl));
            lines.push('');
        }
        if (otherUnitsBlockLines.length > 0) {
            otherUnitsBlockLines.forEach(u => lines.push(u));
            lines.push('');
        }
        lines.push(`📐 [${sp.trade === '매매' ? '매입 후 공간 활용 & 수익·사옥 운용 전략' : '업종별 공간 활용 & 배치 제안'}]`);
        lines.push(layoutSuggestion);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ③ : 내부 메인 공간 · 채광 · 개방감 · 1층/로비 3~4장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[2]}`);
            lines.push('');
        }
        lines.push(`━━━ [4단계 : 인용구 ③ 평당 단가·${sp.trade === '매매' ? '실투자금/수익률' : '월 고정비·운영효율'} 정밀 시뮬레이션 & 시설] ━━━`);
        lines.push(quoteH3);
        lines.push('');
        if (fin.bullets.length > 0) {
            fin.bullets.forEach(b => lines.push(`• ${b}`));
            lines.push('');
        }
        lines.push(facilityNarrative);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ④ : 세부 인테리어 · 룸/설비 · 냉난방기 2~3장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[3]}`);
            lines.push('');
        }
        lines.push(`━━━ [5단계 : 인용구 ④ ${sp.trade === '매매' ? '매매 계약 실무·세무' : '임대차 계약 실무 & 협상 로드맵'} 체크포인트 ${activeChecklist.length}선 (C-Rank 전문성)] ━━━`);
        lines.push(isRich ? quoteH4 : `❝ 4. 계약 전 꼭 확인해야 할 실무 체크포인트 ${activeChecklist.length}선 ❞`);
        lines.push('');
        activeChecklist.forEach((ck, i) => lines.push(`${i + 1}) ${ck}`));
        lines.push('');
        if (rentalNegBlockLines.length > 0) {
            rentalNegBlockLines.forEach(t => lines.push(t));
            lines.push('');
        }
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ⑤ : 전용 주차장 · 엘리베이터 · 복도/화장실 공용부 2장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[4]}`);
            lines.push('');
        }
        lines.push(`━━━ [6단계 : 인용구 ⑤ 손님 자주 묻는 질문 Q&A ${activeQaItems.length}선 & 마무리] ━━━`);
        lines.push(isRich ? quoteH5 : `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A ${activeQaItems.length}선 ❞`);
        lines.push('');
        activeQaItems.forEach((qa) => {
            lines.push(qa.q);
            lines.push(`→ ${qa.a}`);
            lines.push('');
        });
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ⑥ : 가장 자신 있는 현장 하이라이트 컷 1~2장]`);
            lines.push(`   ↳ 사진 설명(캡션): ${photoCaptions[5]}`);
            lines.push('');
        }
        lines.push(closingLine);
        lines.push('');
        lines.push(`==================================================`);
        lines.push(`👇 [여기 아래는 직접 치지 마세요! 하단 버튼 '📌 스펙 표 + 명함 복사'로 Ctrl+V!]`);
        lines.push(`==================================================`);
        lines.push('');
        lines.push(specHeadingText);
        lines.push(`• 매물번호 : ${sp.propNo}번`);
        statutoryDisclosureList.forEach(item => lines.push(`• ${item}`));
        lines.push('');
    } else if (safetyMode === 'ready_paste') {
        lines.push(greetingLine);
        lines.push('');
        lines.push(introHook);
        lines.push('');
        if (fieldNoteBlock) {
            lines.push(fieldNoteBlock);
            lines.push('');
        }
        quickSummaryCardLines.forEach(l => lines.push(l));
        lines.push('');
        lines.push(quoteH1);
        lines.push('');
        lines.push(locNarrative);
        lines.push('');
        districtReportLines.forEach(l => lines.push(l));
        lines.push('');
        lines.push(quoteH2);
        lines.push('');
        lines.push(interiorLead);
        lines.push('');
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        if (rewrittenFeatures.length > 0) lines.push('');
        if (floorBreakdownBlockLines.length > 0) {
            floorBreakdownBlockLines.forEach(fl => lines.push(fl));
            lines.push('');
        }
        if (otherUnitsBlockLines.length > 0) {
            otherUnitsBlockLines.forEach(u => lines.push(u));
            lines.push('');
        }
        lines.push(`📐 [${sp.trade === '매매' ? '매입 후 공간 활용 & 수익·사옥 운용 전략' : '업종별 공간 활용 & 배치 제안'}]`);
        lines.push(layoutSuggestion);
        lines.push('');
        lines.push(quoteH3);
        lines.push('');
        if (fin.bullets.length > 0) {
            fin.bullets.forEach(b => lines.push(`• ${b}`));
            lines.push('');
        }
        lines.push(facilityNarrative);
        lines.push('');
        lines.push(isRich ? quoteH4 : `❝ 4. 계약 전 꼭 확인해야 할 실무 체크포인트 ${activeChecklist.length}선 ❞`);
        lines.push('');
        activeChecklist.forEach((ck, i) => lines.push(`${i + 1}) ${ck}`));
        lines.push('');
        if (rentalNegBlockLines.length > 0) {
            rentalNegBlockLines.forEach(t => lines.push(t));
            lines.push('');
        }
        lines.push(isRich ? quoteH5 : `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A ${activeQaItems.length}선 ❞`);
        lines.push('');
        activeQaItems.forEach((qa) => {
            lines.push(qa.q);
            lines.push(`→ ${qa.a}`);
            lines.push('');
        });
        lines.push(closingLine);
        lines.push('');
        lines.push(specHeadingText);
        lines.push(`• 매물번호 : ${sp.propNo}번`);
        statutoryDisclosureList.forEach(item => lines.push(`• ${item}`));
        lines.push('');
    } else {
        // 🛡️ 핵심 뼈대만 보기 모드
        lines.push(`추천 제목: ${selectedTitle}`);
        lines.push(`공략 메인 키워드: ${mainKeyword}`);
        lines.push('');
        lines.push(greetingLine);
        lines.push('');
        lines.push(`✍️ [직접 타이핑 ① : 오늘 현장 첫인상 + "${mainKeyword}" 자연스럽게 1회 넣어 2~3줄 작성]`);
        lines.push('');
        quickSummaryCardLines.forEach(l => lines.push(l));
        lines.push('');
        districtReportLines.forEach(l => lines.push(l));
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 ① : 외관·대로변·상권 3장 + 캡션: ${photoCaptions[0]}]`);
            lines.push(`📍 [네이버 지도 : '${sp.cleanAddr}' 1개 첨부]`);
            lines.push('');
        }
        lines.push(quoteH2);
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        if (floorBreakdownBlockLines.length > 0) {
            lines.push('');
            floorBreakdownBlockLines.forEach(fl => lines.push(fl));
        }
        if (otherUnitsBlockLines.length > 0) {
            lines.push('');
            otherUnitsBlockLines.forEach(u => lines.push(u));
        }
        lines.push('');
        lines.push(`✍️ [직접 타이핑 ② : 현장에서 체감한 채광·동선·주차·${sp.trade === '매매' ? '투자포인트' : '임대조건/협상포인트'} 3줄 직접 작성]`);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 ② : 내부·설비·화장실·주차장 7~9장 + 캡션: ${photoCaptions[2]}]`);
            lines.push('');
        }
        lines.push(specHeadingText);
        lines.push(`• 매물번호 : ${sp.propNo}번`);
        statutoryDisclosureList.forEach(item => lines.push(`• ${item}`));
        lines.push('');
        lines.push(closingLine);
        lines.push('');
    }

    homepageTextLines.forEach(l => lines.push(l));
    if (incLegalFooter) {
        lines.push('----------------------------------------');
        legalFooterTextLines.forEach(l => lines.push(l));
    }
    lines.push('');
    lines.push(hashtagStr);

    const plainText = lines.join('\n');

    // =========================================================================
    // SmartEditor ONE Rich HTML Builders (Large 16px clean blog typography + V10 Cards)
    // =========================================================================
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const nlToP = (txt) => String(txt || '').split('\n').filter(Boolean).map(p => `<p style="line-height:1.95;margin:0 0 12px 0;font-size:16px;color:#222222;">${esc(p)}</p>`).join('\n');
    const quoteHtml = (heading) => `<blockquote style="border-left:5px solid #03c75a;padding:13px 16px;margin:28px 0 16px 0;background-color:#f2fbf6;font-size:17px;font-weight:bold;color:#0f172a;">${esc(heading.replace(/^❝\s*|\s*❞$/g, ''))}</blockquote>`;

    const summaryCardHtml = `<div style="background-color:#f8fafc;border:1px solid #cbd5e1;border-left:5px solid #003891;padding:16px 18px;margin:18px 0 24px 0;font-size:15.5px;line-height:1.85;color:#1e293b;">${quickSummaryCardLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 10px 0;font-weight:bold;font-size:16.5px;color:#003891;">${esc(l)}</p>` : `<p style="margin:0 0 5px 0;">${esc(l)}</p>`).join('')}</div>`;

    const districtBoxHtml = `<div style="background-color:#f0fdf4;border:1px solid #86efac;border-left:5px solid #03c75a;padding:16px 18px;margin:14px 0 20px 0;font-size:15.5px;line-height:1.9;color:#14532d;">${districtReportLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 10px 0;font-weight:bold;font-size:16.5px;color:#027a37;">${esc(l)}</p>` : `<p style="margin:0 0 8px 0;color:#1f2937;">${esc(l)}</p>`).join('')}</div>`;

    const fieldNoteHtml = fieldNote
        ? `<div style="background-color:#fffbeb;border:1px solid #fcd34d;padding:14px 18px;margin:16px 0 20px 0;font-size:16px;line-height:1.85;color:#78350f;"><b>✍️ 최이명 소장 현장 답사 한 줄 메모</b><br>&ldquo;${esc(fieldNote)}&rdquo;</div>`
        : '';

    const floorBreakdownHtml = floorBreakdownBlockLines.length > 0
        ? `<div style="background-color:#eff6ff;border:1px solid #bfdbfe;padding:14px 18px;margin:14px 0 18px 0;font-size:15.5px;line-height:1.85;color:#1e3a8a;">${floorBreakdownBlockLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 8px 0;font-weight:bold;font-size:16px;">${esc(l)}</p>` : `<p style="margin:0 0 4px 0;color:#1e293b;">${esc(l)}</p>`).join('')}</div>`
        : '';

    const otherUnitsHtml = otherUnitsBlockLines.length > 0
        ? `<div style="background-color:#f0fdfa;border:1px solid #99f6e4;border-left:5px solid #0d9488;padding:14px 18px;margin:14px 0 18px 0;font-size:15.5px;line-height:1.85;color:#115e59;">${otherUnitsBlockLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 8px 0;font-weight:bold;font-size:16px;color:#0f766e;">${esc(l)}</p>` : `<p style="margin:0 0 4px 0;color:#1e293b;">${esc(l)}</p>`).join('')}</div>`
        : '';

    const rentalNegHtml = rentalNegBlockLines.length > 0
        ? `<div style="background-color:#ecfdf5;border:1px solid #6ee7b7;border-left:5px solid #03c75a;padding:15px 18px;margin:14px 0 18px 0;font-size:15.5px;line-height:1.9;color:#065f46;">${rentalNegBlockLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 10px 0;font-weight:bold;font-size:16.5px;color:#027a37;">${esc(l)}</p>` : `<p style="margin:0 0 7px 0;color:#1f2937;">${esc(l)}</p>`).join('')}</div>`
        : '';

    const statutoryTableRowsHtml = [
        `<tr>
          <td style="width:30%;padding:10px 13px;background-color:#f7f7f7;border:1px solid #dedede;color:#333333;font-weight:bold;">매물번호</td>
          <td style="padding:10px 13px;background-color:#ffffff;border:1px solid #dedede;color:#111111;font-weight:bold;">${esc(sp.propNo)}번</td>
        </tr>`,
        ...statutoryDisclosureList.map(item => {
            const colonIdx = item.indexOf(':');
            const k = colonIdx > 0 ? item.slice(0, colonIdx).trim() : '항목';
            const v = colonIdx > 0 ? item.slice(colonIdx + 1).trim() : item;
            return `<tr>
              <td style="width:30%;padding:10px 13px;background-color:#f7f7f7;border:1px solid #dedede;color:#333333;font-weight:bold;">${esc(k)}</td>
              <td style="padding:10px 13px;background-color:#ffffff;border:1px solid #dedede;color:#222222;">${esc(v)}</td>
            </tr>`;
        })
    ].join('\n');

    const tableOnlyHtml = `<table style="width:100%;border-collapse:collapse;margin:12px 0 22px 0;font-size:15.5px;border:1px solid #dedede;"><tbody>${statutoryTableRowsHtml}</tbody></table>`;
    const tableOnlyText = [`• 매물번호 : ${sp.propNo}번`, ...statutoryDisclosureList.map(item => `• ${item}`)].join('\n');

    const footerOnlyText = legalFooterTextLines.join('\n');
    const footerOnlyHtml = [
        `<p style="font-size:16px;line-height:1.8;"><b>🏢 최가네부동산공인중개사사무소</b></p>`,
        `<p style="font-size:15.5px;line-height:1.8;">• 대표소장 공인중개사 : 최이명</p>`,
        `<p style="font-size:15.5px;line-height:1.8;">• 대표 상담전화 : <b>010-3548-4000</b> / 053-746-7114</p>`,
        `<p style="font-size:15.5px;line-height:1.8;">• 중개사무소 소재지 : 대구광역시 수성구 수성동1가 72-3번지 (2호선 대구은행역 2번 출구)</p>`,
        `<p style="font-size:15.5px;line-height:1.8;">• 등록번호 : 제27260-2024-00085호 • 매수신청대리인 등록번호 : 12-25-21</p>`
    ].join('\n');

    const specAndFooterHtmlParts = [
        `<p style="font-size:16px;line-height:1.8;"><b>중개대상물 정보</b><br>(포스팅 현시점, 건축물대장상 정보)</p>`,
        tableOnlyHtml,
        `<p><br></p>`
    ];
    if (linkMode === 'text') {
        specAndFooterHtmlParts.push(`<p>----------------------------------------</p>`);
        specAndFooterHtmlParts.push(`<p style="font-size:15.5px;line-height:1.85;">• 본 매물(매물번호 ${esc(sp.propNo)}번)의 고화질 전체 사진과 상세 위치 지도는 네이버에서 [ 최가네부동산 ]을 검색하시거나, 주소창에 [ choi114.com ] 입력 후 매물번호 [${esc(sp.propNo)}]번을 검색하시면 바로 확인하실 수 있습니다.</p><p><br></p>`);
    } else if (linkMode === 'single') {
        specAndFooterHtmlParts.push(`<p>----------------------------------------</p>`);
        specAndFooterHtmlParts.push(`<p style="font-size:15.5px;line-height:1.85;">• 매물번호 ${esc(sp.propNo)}번 전체 사진 &amp; 위치 지도 바로보기 :<br><a href="${esc(detailUrl)}" target="_blank">${esc(detailUrl)}</a></p><p><br></p>`);
    }
    if (incLegalFooter) {
        specAndFooterHtmlParts.push(`<p>----------------------------------------</p>`);
        specAndFooterHtmlParts.push(footerOnlyHtml);
    }
    const specAndFooterHtml = specAndFooterHtmlParts.join('\n');

    const specAndFooterTextParts = [
        specHeadingText, '', tableOnlyText, '',
        ...homepageTextLines,
        ...(incLegalFooter ? ['----------------------------------------', ...legalFooterTextLines] : [])
    ];
    const specAndFooterText = specAndFooterTextParts.join('\n');

    const fullReadyHtmlParts = [
        nlToP(greetingLine),
        nlToP(introHook),
        fieldNoteHtml,
        summaryCardHtml,
        quoteHtml(quoteH1),
        nlToP(locNarrative),
        districtBoxHtml,
        `<p><br></p>`,
        quoteHtml(quoteH2),
        nlToP(interiorLead),
        ...rewrittenFeatures.map(ft => `<p style="line-height:1.9;margin:0 0 8px 0;font-size:16px;color:#222222;">✔ ${esc(ft)}</p>`),
        floorBreakdownHtml,
        otherUnitsHtml,
        `<p style="line-height:1.9;margin:14px 0 12px 0;font-size:16px;color:#1e293b;"><b>📐 ${esc(sp.trade === '매매' ? '매입 후 공간 활용 & 수익·사옥 운용 전략' : '업종별 공간 활용 & 배치 제안')}</b><br>${esc(layoutSuggestion)}</p>`,
        `<p><br></p>`,
        quoteHtml(quoteH3),
        ...fin.bullets.map(b => `<p style="line-height:1.9;margin:0 0 8px 0;font-size:16px;color:#1e3a8a;">• ${esc(b)}</p>`),
        nlToP(facilityNarrative),
        `<p><br></p>`,
        quoteHtml(isRich ? quoteH4 : `❝ 4. 계약 전 꼭 확인해야 할 실무 체크포인트 ${activeChecklist.length}선 ❞`),
        ...activeChecklist.map((ck, i) => `<p style="line-height:1.9;margin:0 0 10px 0;font-size:16px;color:#222222;"><b>${i + 1})</b> ${esc(ck)}</p>`),
        rentalNegHtml,
        `<p><br></p>`,
        quoteHtml(isRich ? quoteH5 : `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A ${activeQaItems.length}선 ❞`),
        ...activeQaItems.map(qa => `<p style="line-height:1.8;margin:12px 0 4px 0;font-size:16px;font-weight:bold;color:#027a37;">${esc(qa.q)}</p><p style="line-height:1.9;margin:0 0 12px 0;font-size:16px;color:#333333;">→ ${esc(qa.a)}</p>`),
        `<p><br></p>`,
        nlToP(closingLine),
        `<p><br></p>`,
        specAndFooterHtml
    ];
    const fullReadyHtml = fullReadyHtmlParts.filter(Boolean).join('\n');

    const fullReadyText = [
        greetingLine, '', introHook, '',
        ...(fieldNoteBlock ? [fieldNoteBlock, ''] : []),
        ...quickSummaryCardLines, '',
        quoteH1, '', locNarrative, '', ...districtReportLines, '',
        quoteH2, '', interiorLead, '',
        ...rewrittenFeatures.map(ft => `✔ ${ft}`), '',
        ...(floorBreakdownBlockLines.length > 0 ? [...floorBreakdownBlockLines, ''] : []),
        ...(otherUnitsBlockLines.length > 0 ? [...otherUnitsBlockLines, ''] : []),
        `📐 [${sp.trade === '매매' ? '매입 후 공간 활용 & 수익·사옥 운용 전략' : '업종별 공간 활용 & 배치 제안'}]`, layoutSuggestion, '',
        quoteH3, '',
        ...fin.bullets.map(b => `• ${b}`), '',
        facilityNarrative, '',
        isRich ? quoteH4 : `❝ 4. 계약 전 꼭 확인해야 할 실무 체크포인트 ${activeChecklist.length}선 ❞`, '',
        ...activeChecklist.map((ck, i) => `${i + 1}) ${ck}`), '',
        ...(rentalNegBlockLines.length > 0 ? [...rentalNegBlockLines, ''] : []),
        isRich ? quoteH5 : `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A ${activeQaItems.length}선 ❞`, '',
        ...activeQaItems.flatMap(qa => [qa.q, `→ ${qa.a}`, '']),
        closingLine, '',
        specAndFooterText
    ].join('\n');

    return {
        specs: sp,
        districtReport,
        defaultMainKeyword,
        mainKeyword,
        shortMainKeyword,
        subKeywords,
        titleObjects,
        titleOptions,
        selectedTitle,
        plainText,
        fullReadyHtml,
        fullReadyText,
        tableOnlyHtml,
        tableOnlyText,
        footerOnlyHtml,
        footerOnlyText,
        specAndFooterHtml,
        specAndFooterText,
        photoCaptions,
        fin,
        allTags,
        activeTags,
        hashtagStr,
        commaTagStr,
        hasFieldNote: Boolean(fieldNote)
    };
}
window.buildNaverBlogContent = buildNaverBlogContent;

function evaluateNaverBlogSeoScore(bodyText, gen) {
    if (!gen) return { score: 0, checks: [], charsNoSpace: 0, kwCount: 0, lsiMatched: 0 };
    const cleanBody = String(bodyText || '')
        .replace(/━━━[^\n]*━━━/g, '')
        .replace(/📸[^\n]*/g, '')
        .replace(/^\s*↳[^\n]*/gm, '')
        .replace(/📍[^\n]*/g, '')
        .replace(/👇[^\n]*/g, '')
        .replace(/={5,}/g, '')
        .replace(/추천 제목:[^\n]*/g, '')
        .replace(/공략 메인 키워드:[^\n]*/g, '')
        .replace(/#[^\s#]+/g, '');
    const charsNoSpace = cleanBody.replace(/\s+/g, '').length;
    const titleLen = (gen.selectedTitle || '').length;

    const bodyLower = cleanBody.replace(/\s+/g, '');
    const mainNoSpace = (gen.mainKeyword || '').replace(/\s+/g, '');
    const shortNoSpace = (gen.shortMainKeyword || '').replace(/\s+/g, '');
    const countSub = (str, sub) => {
        if (!sub) return 0;
        let c = 0, pos = 0;
        while ((pos = str.indexOf(sub, pos)) !== -1) { c++; pos += sub.length; }
        return c;
    };
    const kwCount = mainNoSpace === shortNoSpace
        ? countSub(bodyLower, mainNoSpace)
        : countSub(bodyLower, mainNoSpace) + countSub(bodyLower, shortNoSpace);

    // V10 Expanded LSI Semantic Vocabulary Check (AirSearch / SmartBlock / AI Briefing top-1 signal!)
    const sp = gen.specs || {};
    const lsiPool = sp.archetype === 'sale'
        ? ['매매가', '수익률', '실투자금', '건축물대장', '임대차', '취득세', '부가가치세', '포괄양수도', '주차', '상권', '배후수요', '명도', '사옥', '환금성']
        : (sp.rentSubType === 'rent_medical'
            ? ['보증금', '월세', '관리비', '실비정산', '주차', '진료실', '개원', '보건소', '인테리어', '렌트프리', '건축물대장', '배후수요', '상권', '원상복구']
            : (sp.rentSubType === 'rent_edu'
                ? ['보증금', '월세', '관리비', '실비정산', '주차', '강의실', '학원', '교육청', '인테리어', '렌트프리', '건축물대장', '배후수요', '상권', '원상복구']
                : (sp.rentSubType === 'rent_food' || sp.archetype === 'food'
                    ? ['보증금', '월세', '권리금', '실비정산', '주차', '유동인구', '배후수요', '가시성', '주방', '인테리어', '근린생활', '렌트프리', '원상복구', '상권']
                    : ['전용면적', '보증금', '월세', '관리비', '실비정산', '주차', '권리금', '인테리어', '렌트프리', '건축물대장', '배후수요', '상권', '접근성', '원상복구'])));
    const lsiMatched = lsiPool.filter(w => cleanBody.includes(w)).length;

    const activeTags = gen.activeTags || [];
    const hasAmbiguousTag = activeTags.some(t => /^(?:중구|동구|서구|남구|북구)/.test(t));
    const linkCount = (cleanBody.match(/https?:\/\//gi) || []).length;
    const hasDeepDistrict = cleanBody.includes('심층 상권 리포트') && cleanBody.includes('배후수요');
    const hasDwellBlocks = (cleanBody.includes('핵심 요약') || cleanBody.includes('핵심 브리핑'))
        && cleanBody.includes('Q1.')
        && cleanBody.includes('체크포인트');

    const checks = [
        {
            label: `본문 ${charsNoSpace.toLocaleString()}자`,
            ok: charsNoSpace >= 2000 && charsNoSpace <= 5800,
            pts: charsNoSpace >= 2000 && charsNoSpace <= 5800 ? 18 : (charsNoSpace >= 1400 ? 13 : 6),
            tip: charsNoSpace >= 2000 ? 'V10 1등 공략 초풍부 분량 (2,000~5,800자)' : '상위노출 1등 공략은 2,000자 이상 권장'
        },
        {
            label: `제목 ${titleLen}자`,
            ok: titleLen >= 24 && titleLen <= 44,
            pts: titleLen >= 24 && titleLen <= 44 ? 12 : 7,
            tip: titleLen <= 44 ? '모바일 잘림 없음 (24~44자 최적)' : '44자 이하 권장'
        },
        {
            label: `공략키워드 ${kwCount}회`,
            ok: kwCount >= 4 && kwCount <= 9,
            pts: kwCount >= 4 && kwCount <= 9 ? 14 : (kwCount >= 2 && kwCount <= 11 ? 9 : 4),
            tip: kwCount > 9 ? '과다 반복 주의' : (kwCount >= 4 ? '황금 반복 구간 (4~9회)' : '본문에 4~8회 권장')
        },
        {
            label: hasDeepDistrict ? '5축 심층상권 ✓' : '심층상권 보강',
            ok: hasDeepDistrict,
            pts: hasDeepDistrict ? 14 : 5,
            tip: '교통·배후수요·시세흐름·추천업종 5축 심층 상권분석 포함'
        },
        {
            label: `LSI 연관어 ${lsiMatched}/${lsiPool.length}`,
            ok: lsiMatched >= 8,
            pts: lsiMatched >= 8 ? 14 : (lsiMatched >= 5 ? 9 : 4),
            tip: '네이버 에어서치·AI브리핑 의미 연관 키워드 밀도'
        },
        {
            label: `태그 ${activeTags.length}개${hasAmbiguousTag ? '(지역모호)' : '·지역정확'}`,
            ok: !hasAmbiguousTag && activeTags.length >= 9 && activeTags.length <= 16,
            pts: (!hasAmbiguousTag && activeTags.length >= 9 && activeTags.length <= 16) ? 10 : 5,
            tip: hasAmbiguousTag ? '중구·서구 등 단독 태그 주의' : '대구/경산 지역 명확'
        },
        {
            label: hasDwellBlocks ? '체류 5대구조 완비' : '체류구조 보강',
            ok: hasDwellBlocks,
            pts: hasDwellBlocks ? 10 : 4,
            tip: '3초요약+5축상권+시뮬레이션+체크5선+협상팁+Q&A6선 구성'
        },
        {
            label: linkCount === 0 ? (gen.hasFieldNote ? '안전·현장소감★' : '외부링크 0(안전)') : `외부링크 ${linkCount}개`,
            ok: linkCount === 0,
            pts: linkCount === 0 ? (gen.hasFieldNote ? 8 : 6) : 2,
            tip: gen.hasFieldNote ? '외부링크 0개 + 소장님 현장소감 반영 (유사도 0%!)' : '소장님 현장 1줄 소감 입력 시 +2점 (유사도 0%!)'
        }
    ];
    const score = Math.min(100, checks.reduce((s, c) => s + c.pts, 0));
    return { score, checks, charsNoSpace, kwCount, lsiMatched };
}

function injectNaverBlogV10Styles() {
    if (document.getElementById('nb-v10-styles')) return;
    const styleEl = document.createElement('style');
    styleEl.id = 'nb-v10-styles';
    styleEl.textContent = `
        #naver-blog-seo-modal .nb-v10-root[data-font-scale="md"] {
            --nb-fs-base: 15px;
            --nb-fs-label: 15.5px;
            --nb-fs-btn: 14.5px;
            --nb-fs-chip: 14px;
            --nb-fs-title: 16px;
            --nb-fs-heading: 21px;
            --nb-fs-editor: 16px;
        }
        #naver-blog-seo-modal .nb-v10-root[data-font-scale="lg"] {
            --nb-fs-base: 16.5px;
            --nb-fs-label: 17px;
            --nb-fs-btn: 15.5px;
            --nb-fs-chip: 15px;
            --nb-fs-title: 17.5px;
            --nb-fs-heading: 23px;
            --nb-fs-editor: 18px;
        }
        #naver-blog-seo-modal .nb-v10-root[data-font-scale="xl"] {
            --nb-fs-base: 18px;
            --nb-fs-label: 19px;
            --nb-fs-btn: 17px;
            --nb-fs-chip: 16.5px;
            --nb-fs-title: 19px;
            --nb-fs-heading: 25px;
            --nb-fs-editor: 20px;
        }
        #naver-blog-seo-modal .nb-fs-heading { font-size: var(--nb-fs-heading) !important; line-height: 1.3; }
        #naver-blog-seo-modal .nb-fs-label { font-size: var(--nb-fs-label) !important; line-height: 1.45; }
        #naver-blog-seo-modal .nb-fs-base { font-size: var(--nb-fs-base) !important; line-height: 1.55; }
        #naver-blog-seo-modal .nb-fs-btn { font-size: var(--nb-fs-btn) !important; line-height: 1.35; }
        #naver-blog-seo-modal .nb-fs-chip { font-size: var(--nb-fs-chip) !important; line-height: 1.35; }
        #naver-blog-seo-modal .nb-fs-title { font-size: var(--nb-fs-title) !important; line-height: 1.45; }
        #naver-blog-seo-modal #nb-plain-textarea { font-size: var(--nb-fs-editor) !important; line-height: 1.85 !important; }
    `;
    document.head.appendChild(styleEl);
}

function ensureNaverBlogModalInDom() {
    injectNaverBlogV10Styles();
    if (document.getElementById('naver-blog-seo-modal')) return;
    const modalWrap = document.createElement('div');
    modalWrap.id = 'naver-blog-seo-modal';
    modalWrap.className = 'fixed inset-0 bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 z-[9999] hidden';
    modalWrap.innerHTML = `
        <div id="nb-v10-root" class="nb-v10-root bg-white dark:bg-slate-900 rounded-2xl max-w-6xl w-[97vw] p-5 sm:p-7 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[95vh] overflow-y-auto space-y-5" data-font-scale="${_currentNaverBlogFontScale}">
            <!-- Header + Global Font Size Switcher -->
            <div class="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-200 dark:border-slate-800 pb-4">
                <div class="space-y-1.5 flex-1 min-w-[260px]">
                    <div class="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-gradient-to-r from-[#03c75a] via-emerald-600 to-teal-700 text-white nb-fs-chip font-black shadow-xs">
                        <span>🏆 네이버 블로그 1등 공략 V10 · 심층 상권분석 · 매매·임대 풀-엔진</span>
                    </div>
                    <h3 class="nb-fs-heading font-black text-slate-900 dark:text-white tracking-tight" id="nb-modal-heading">
                        네이버 블로그 상위노출 원고 생성기 V10 (1등 심층 분석형)
                    </h3>
                    <p class="nb-fs-base text-slate-600 dark:text-slate-300 font-medium">
                        <b>대구·경산 70+ 동네 5축 심층 상권리포트 + 임대 5대유형(인원·손익·렌트프리·협상팁·동일건물 비교) + 매매 5대유형(수익형·사옥·신축·구분상가) + 체크5선·Q&amp;A6선</b>으로 네이버 1등을 정조준합니다.
                    </p>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <div class="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-300 dark:border-slate-700 gap-1" title="생성기 전체 글자 크기를 편하신 크기로 조절하세요">
                        <span class="px-2 text-sm font-black text-slate-600 dark:text-slate-300">글자크기</span>
                        <button type="button" onclick="setNaverBlogFontScale('md')" data-nbfont="md" class="px-3 py-1.5 rounded-lg text-sm font-black cursor-pointer transition">보통</button>
                        <button type="button" onclick="setNaverBlogFontScale('lg')" data-nbfont="lg" class="px-3 py-1.5 rounded-lg text-sm font-black cursor-pointer transition">크게</button>
                        <button type="button" onclick="setNaverBlogFontScale('xl')" data-nbfont="xl" class="px-3 py-1.5 rounded-lg text-sm font-black cursor-pointer transition">아주 크게</button>
                    </div>
                    <button type="button" onclick="closeNaverBlogGeneratorModal()" class="text-slate-500 hover:text-slate-900 p-2 rounded-xl hover:bg-slate-100 cursor-pointer" title="닫기">
                        <span class="material-symbols-outlined text-3xl">close</span>
                    </button>
                </div>
            </div>

            <!-- Live V10 SEO Scoreboard + Target Keyword Switcher -->
            <div class="bg-emerald-50/90 dark:bg-emerald-950/30 border-2 border-emerald-300 dark:border-emerald-800 rounded-2xl p-4 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
                        <span class="nb-fs-label font-black text-emerald-950 dark:text-emerald-200 shrink-0">🎯 공략 키워드:</span>
                        <input type="text" id="nb-target-kw-input" oninput="onNaverBlogTargetKwInput(this.value)" placeholder="공략할 메인 검색어 직접 수정 가능" class="w-64 sm:w-80 px-3.5 py-2 rounded-xl border-2 border-emerald-400 bg-white dark:bg-slate-900 nb-fs-base font-black text-emerald-950 dark:text-emerald-200 focus:ring-[#03c75a] focus:border-[#03c75a]" />
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <span class="nb-fs-label font-extrabold text-slate-700 dark:text-slate-200">V10 1등 점수</span>
                        <span id="nb-seo-score-pill" class="px-4 py-1.5 rounded-full bg-[#03c75a] text-white font-black nb-fs-title shadow-xs">100점</span>
                    </div>
                </div>
                <div id="nb-sub-kw-list" class="flex flex-wrap items-center gap-2"></div>
                <div id="nb-seo-check-pills" class="flex flex-wrap items-center gap-2 font-bold"></div>
            </div>

            <!-- Deep District Commercial Insight Live Preview Card -->
            <div id="nb-district-preview-card" class="bg-blue-50/85 dark:bg-blue-950/30 border-2 border-blue-200 dark:border-blue-800 rounded-2xl p-4 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="nb-fs-label font-black text-blue-950 dark:text-blue-200" id="nb-district-preview-title">🏘️ 동네별 5축 심층 상권분석 자동 탑재 완료</span>
                    <span class="nb-fs-chip font-extrabold px-3 py-1 rounded-full bg-white text-blue-800 border border-blue-300" id="nb-trade-detected-pill">자동 감지</span>
                </div>
                <p class="nb-fs-base text-slate-700 dark:text-slate-200 font-medium" id="nb-district-preview-desc"></p>
            </div>

            <!-- ✍️ Broker's Authentic Field Note (Enlarged 2-row textarea) -->
            <div class="bg-amber-50/90 dark:bg-amber-950/30 border-2 border-amber-300 dark:border-amber-800 rounded-2xl p-4 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <label for="nb-field-note-input" class="nb-fs-label font-black text-amber-950 dark:text-amber-200">
                        ✍️ 소장님 현장 실사 1줄 메모 (입력 시 본문 상단 반영 — 고유성 강화)
                    </label>
                </div>
                <textarea id="nb-field-note-input" rows="2" oninput="onNaverBlogFieldNoteInput(this.value)" placeholder="예: 오늘 오전에 직접 가보니 채광이 밝고 건물 뒤 주차장 진입로가 넓어 초보 운전자도 편합니다. 임대료·렌트프리·명도 조건도 협의 가능합니다." class="w-full rounded-xl border-2 border-amber-300 bg-white dark:bg-slate-900 nb-fs-base font-bold px-4 py-3 text-slate-900 dark:text-slate-100 focus:ring-amber-500 focus:border-amber-500 resize-y"></textarea>
            </div>

            <!-- 1. Recommended SEO Titles (6 choices, Full Wrap, Large Font) -->
            <div class="bg-slate-50 dark:bg-slate-800/70 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="nb-fs-label font-black text-slate-900 dark:text-white">1. 네이버 검색 추천 제목 6종 (모바일 44자 이내 · 잘림 방지)</span>
                    <span class="nb-fs-chip font-bold text-emerald-700">클릭 시 선택 · 공략 키워드/임대·매매 유형 변경 시 자동 갱신</span>
                </div>
                <div id="nb-title-options-box" class="space-y-2"></div>
            </div>

            <!-- 2. Trade/Sale/Rental Angle Switcher + Mode + Richness + Tone + Link Safety -->
            <div class="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 space-y-3.5">
                <!-- Row A: Rental 5-Type & Sale 4-Type 1-Click Mode Switcher -->
                <div class="space-y-2.5 pb-3 border-b border-slate-200 dark:border-slate-700">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="nb-fs-label font-black text-emerald-900 dark:text-emerald-300 mr-1">🔑 임대 전용 5대 모드:</span>
                        <button type="button" onclick="setNaverBlogTradeOverride('auto')" data-nbtrade="auto" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🤖 자동감지</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('rent_office')" data-nbtrade="rent_office" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">💼 임대·사무실/사옥</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('rent_medical')" data-nbtrade="rent_medical" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🏥 임대·병의원</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('rent_edu')" data-nbtrade="rent_edu" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🎓 임대·학원</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('rent_food')" data-nbtrade="rent_food" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🍽️ 임대·식당/카페</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('rent_retail')" data-nbtrade="rent_retail" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🛍️ 임대·1층상가/뷰티</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="nb-fs-label font-black text-blue-900 dark:text-blue-300 mr-1">💰 매매 전용 4대 모드:</span>
                        <button type="button" onclick="setNaverBlogTradeOverride('sale_yield')" data-nbtrade="sale_yield" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">💰 매매·수익형빌딩</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('sale_hq')" data-nbtrade="sale_hq" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🏢 매매·사옥/명도</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('sale_land')" data-nbtrade="sale_land" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🏗️ 매매·신축부지</button>
                        <button type="button" onclick="setNaverBlogTradeOverride('sale_unit')" data-nbtrade="sale_unit" class="px-3.5 py-2 rounded-xl nb-fs-btn font-extrabold cursor-pointer transition">🏬 매매·구분상가</button>
                    </div>
                </div>

                <!-- Row B: Safety Mode + Richness + Tone + Shuffle -->
                <div class="flex flex-wrap items-center justify-between gap-2.5">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="nb-fs-label font-black text-slate-800 dark:text-slate-200 mr-1">2. 작성 모드:</span>
                        <button type="button" onclick="setNaverBlogSafetyMode('dual_guide')" data-nbsafety="dual_guide" class="px-3.5 py-2 rounded-xl bg-[#03c75a] text-white nb-fs-btn font-extrabold cursor-pointer">🖥️ 듀얼모니터 대본</button>
                        <button type="button" onclick="setNaverBlogSafetyMode('ready_paste')" data-nbsafety="ready_paste" class="px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">✨ 완성형 원고 (복붙+수정)</button>
                        <button type="button" onclick="setNaverBlogSafetyMode('skeleton')" data-nbsafety="skeleton" class="px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">🛡️ 짧은 뼈대</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="setNaverBlogRichness('rich')" data-nbrich="rich" class="px-3.5 py-2 rounded-xl bg-orange-600 text-white nb-fs-btn font-extrabold cursor-pointer">🔥 V10 초풍부 (~3,000자)</button>
                        <button type="button" onclick="setNaverBlogRichness('standard')" data-nbrich="standard" class="px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">⚡ 표준형 (~1,900자)</button>
                        <button type="button" onclick="setNaverBlogTone('field')" data-nbtone="field" class="px-3.5 py-2 rounded-xl bg-slate-900 text-white nb-fs-btn font-extrabold cursor-pointer">현장답사형</button>
                        <button type="button" onclick="setNaverBlogTone('expert')" data-nbtone="expert" class="px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">전문가브리핑형</button>
                        <button type="button" onclick="shuffleNaverBlogVariation()" class="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white nb-fs-btn font-extrabold cursor-pointer">🎲 문장 새로고침</button>
                    </div>
                </div>

                <!-- Row C: Homepage Link Safety & Checkboxes -->
                <div class="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-slate-200 dark:border-slate-700">
                    <div class="flex flex-wrap items-center gap-2">
                        <span class="nb-fs-label font-black text-slate-800 dark:text-slate-200 mr-1">홈페이지 안내:</span>
                        <button type="button" onclick="setNaverBlogLinkMode('text')" data-nblink="text" class="px-3.5 py-1.5 rounded-xl bg-[#03c75a] text-white nb-fs-btn font-extrabold cursor-pointer">🛡️ 안전 텍스트만 (링크 0개 · 추천)</button>
                        <button type="button" onclick="setNaverBlogLinkMode('single')" data-nblink="single" class="px-3.5 py-1.5 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">🔗 링크 1개</button>
                        <button type="button" onclick="setNaverBlogLinkMode('none')" data-nblink="none" class="px-3.5 py-1.5 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer">🚫 생략</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-4 nb-fs-btn font-bold text-slate-800 dark:text-slate-200">
                        <label class="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" id="nb-opt-photo" checked onchange="refreshNaverBlogModalContent()" class="w-5 h-5 rounded text-[#03c75a]" />
                            <span>📸 사진6구간·캡션·지도</span>
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" id="nb-opt-m2" checked onchange="refreshNaverBlogModalContent()" class="w-5 h-5 rounded text-[#03c75a]" />
                            <span>📐 평·㎡ 병기</span>
                        </label>
                        <label class="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" id="nb-opt-legal" checked onchange="refreshNaverBlogModalContent()" class="w-5 h-5 rounded text-[#03c75a]" />
                            <span>⚖️ 중개사 명함</span>
                        </label>
                    </div>
                </div>
            </div>

            <!-- 2.5 Photo Preview Strip & SEO Captions -->
            <div id="nb-photos-panel" class="hidden bg-white dark:bg-slate-800/50 border-2 border-slate-200 dark:border-slate-700 rounded-2xl p-4 space-y-2.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="nb-fs-label font-extrabold text-slate-900 dark:text-slate-100">📷 등록된 매물 실사진 (<span id="nb-photos-count">0</span>장 · 1등 글은 사진 10~15장 6구간 분산 배치 권장)</span>
                    <button type="button" onclick="copyNaverBlogPhotoCaptions()" class="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white nb-fs-btn font-extrabold cursor-pointer">📝 SEO 사진 설명(캡션) 6종 복사</button>
                </div>
                <div id="nb-photos-strip" class="flex items-center gap-2.5 overflow-x-auto pb-1"></div>
            </div>

            <!-- 3. Large Readable Editor / Typing Script -->
            <div class="space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <label class="nb-fs-label font-black text-slate-900 dark:text-slate-100" id="nb-textarea-label">3. 🖥️ V10 1등 공략 원고 대본 (직접 수정해도 실시간 8대 SEO 점수가 갱신됩니다)</label>
                    <div class="flex items-center gap-2 shrink-0">
                        <button type="button" onclick="humanizeNaverBlogTextarea()" class="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 nb-fs-chip font-extrabold cursor-pointer transition" title="AI 상투어·과장 수식어를 담백한 현장 말투로 한 번에 정리">🧹 AI 말투 빼기</button>
                        <span id="nb-char-count-badge" class="nb-fs-chip font-black text-emerald-900 bg-emerald-50 border-2 border-emerald-300 px-3.5 py-1 rounded-full"></span>
                    </div>
                </div>
                <textarea id="nb-plain-textarea" rows="18" oninput="updateNaverBlogLiveScoreOnly()" class="w-full min-h-[460px] rounded-2xl border-2 border-slate-300 bg-white dark:bg-slate-950 font-medium text-slate-900 dark:text-slate-100 p-5 focus:ring-2 focus:ring-[#03c75a] focus:border-[#03c75a] resize-y"></textarea>
            </div>

            <!-- 4. Smart Local Hashtags (Large Interactive Chips) -->
            <div class="bg-slate-50 dark:bg-slate-800/70 p-4 rounded-2xl border-2 border-slate-200 dark:border-slate-700 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div class="nb-fs-label font-black text-slate-900 dark:text-slate-100">4. 🏷️ 실검색 최적화 해시태그 (<span id="nb-active-tags-count">0</span>개 · 클릭해서 빼거나 추가 가능)</div>
                        <div class="nb-fs-chip text-slate-600 dark:text-slate-300 mt-0.5">중구·서구·남구·북구·동구 등 타 도시 중복 지역은 자동으로 <b>대구</b>를 붙여 정확한 지역 검색자만 유입시킵니다.</div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <button type="button" onclick="copyNaverBlogTags('hash')" class="px-4 py-2 rounded-xl bg-[#03c75a] hover:bg-[#02b350] text-white nb-fs-btn font-extrabold cursor-pointer">#해시태그 복사</button>
                        <button type="button" onclick="copyNaverBlogTags('comma')" class="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border-2 border-slate-300 nb-fs-btn font-extrabold cursor-pointer">쉼표(,) 태그 복사</button>
                    </div>
                </div>
                <div id="nb-tags-chips" class="flex flex-wrap items-center gap-2"></div>
                <div class="flex items-center gap-2 pt-1">
                    <input type="text" id="nb-custom-tag-input" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomNaverBlogTag();}" placeholder="추가할 태그 입력 (예: 대구범어동상가매매, 수성알파시티) 후 Enter..." class="flex-1 rounded-xl border-2 border-slate-300 bg-white dark:bg-slate-900 nb-fs-base font-bold px-3.5 py-2.5 focus:ring-[#03c75a] focus:border-[#03c75a]" />
                    <button type="button" onclick="addCustomNaverBlogTag()" class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white nb-fs-btn font-extrabold cursor-pointer shrink-0">+ 태그 추가</button>
                </div>
            </div>

            <!-- 5. Giant 1-Click Copy Action Buttons + V10 Top-1 Publishing Guide -->
            <div class="bg-emerald-50/90 dark:bg-emerald-950/30 p-5 rounded-2xl border-2 border-[#03c75a] space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="nb-fs-label font-black text-emerald-950 dark:text-emerald-200">5. 📌 네이버 스마트에디터 ONE 원클릭 서식 복사</span>
                    <span class="nb-fs-chip font-bold text-emerald-800 dark:text-emerald-300">상단 '현장 1줄 소감' 입력 후 완성 원고 복사 → 사진 10~15장 6구간 배치하면 1등 공략 완료!</span>
                </div>
                <div class="grid grid-cols-1 lg:grid-cols-12 gap-3">
                    <button type="button" onclick="copyNaverBlogFullHtml()" class="lg:col-span-6 py-4 px-5 rounded-xl bg-[#03c75a] hover:bg-[#02b350] text-white font-black nb-fs-title flex items-center justify-center gap-2 shadow-md cursor-pointer transition">
                        <span class="material-symbols-outlined text-[22px]">auto_awesome</span>
                        <span>📋 V10 완성 원고 전체 서식 복사 (상권+시뮬+체크5선+협상팁+Q&amp;A6선+표+명함)</span>
                    </button>
                    <button type="button" onclick="copyNaverBlogSpecAndFooterHtml()" class="lg:col-span-3 py-4 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold nb-fs-btn flex items-center justify-center gap-1.5 shadow-sm cursor-pointer transition">
                        <span class="material-symbols-outlined text-[20px]">fact_check</span>
                        <span>📌 스펙 표 + 명함만</span>
                    </button>
                    <button type="button" onclick="copyNaverBlogTableOnly()" class="lg:col-span-3 py-4 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 border-2 border-slate-300 font-extrabold nb-fs-btn flex items-center justify-center gap-1.5 cursor-pointer transition">
                        <span class="material-symbols-outlined text-[20px]">table_chart</span>
                        <span>📊 표(18항목)만 복사</span>
                    </button>
                </div>
                <div class="nb-fs-base font-bold text-slate-800 dark:text-slate-200 bg-white/95 dark:bg-slate-900/70 rounded-xl px-4 py-3.5 border border-emerald-200 space-y-2">
                    <div class="nb-fs-label font-black text-emerald-900 dark:text-emerald-300">🏆 네이버 블로그 4등 → 1등으로 올라가는 V10 실전 발행 5계명</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-1.5 nb-fs-chip">
                        <div>① <b>대표사진 + 10~15장 6구간 분산 배치</b>: 사진 2장마다 글 1문단씩 교차 배치하면 체류시간이 2배로 늘어납니다.</div>
                        <div>② <b>SEO 사진 캡션 6종 &amp; 지도 1개 필수</b>: 사진 아래 설명란에 캡션을 붙이고 [장소(지도)] 1개를 꼭 첨부하세요.</div>
                        <div>③ <b>홈페이지 사진 재사용 주의</b>: 블로그용 사진은 약간 자르기·밝기 보정 또는 순서 변경으로 신규 이미지 점수를 챙기세요.</div>
                        <div>④ <b>발행 후 1시간 무수정 + 현장 1줄 소감</b>: 소장님 직접 말투 1~2문장 추가 + 발행 후 1시간 무수정이 1등 유지의 핵심입니다!</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modalWrap);
    applyNaverBlogFontScaleUi();
}

function applyNaverBlogFontScaleUi() {
    const root = document.getElementById('nb-v10-root');
    if (root) root.setAttribute('data-font-scale', _currentNaverBlogFontScale);
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbfont]').forEach(btn => {
        const active = btn.getAttribute('data-nbfont') === _currentNaverBlogFontScale;
        btn.className = active
            ? 'px-3 py-1.5 rounded-lg bg-[#03c75a] text-white text-sm font-black cursor-pointer shadow-xs transition'
            : 'px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-sm font-bold cursor-pointer transition';
    });
}

function setNaverBlogFontScale(scale) {
    if (!['md', 'lg', 'xl'].includes(scale)) return;
    _currentNaverBlogFontScale = scale;
    try { localStorage.setItem('choi_nb_font_scale_v10', scale); } catch (e) {}
    applyNaverBlogFontScaleUi();
}
window.setNaverBlogFontScale = setNaverBlogFontScale;

function syncNaverBlogTradeOverrideButtons() {
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbtrade]').forEach(btn => {
        const val = btn.getAttribute('data-nbtrade') || '';
        const active = val === _currentNaverBlogTradeOverride;
        const isRentBtn = val.startsWith('rent');
        const isSaleBtn = val.startsWith('sale');
        if (active) {
            btn.className = isRentBtn
                ? 'px-3.5 py-2 rounded-xl bg-[#03c75a] text-white nb-fs-btn font-black cursor-pointer shadow-xs transition'
                : (isSaleBtn
                    ? 'px-3.5 py-2 rounded-xl bg-[#003891] text-white nb-fs-btn font-black cursor-pointer shadow-xs transition'
                    : 'px-3.5 py-2 rounded-xl bg-slate-900 text-white nb-fs-btn font-black cursor-pointer shadow-xs transition');
        } else {
            btn.className = isRentBtn
                ? 'px-3.5 py-2 rounded-xl bg-white text-emerald-950 border-2 border-emerald-300 hover:border-[#03c75a] hover:bg-emerald-50 nb-fs-btn font-bold cursor-pointer transition'
                : (isSaleBtn
                    ? 'px-3.5 py-2 rounded-xl bg-white text-blue-950 border-2 border-blue-200 hover:border-[#003891] hover:bg-blue-50 nb-fs-btn font-bold cursor-pointer transition'
                    : 'px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 hover:border-slate-700 nb-fs-btn font-bold cursor-pointer transition');
        }
    });
}

function setNaverBlogTradeOverride(mode) {
    _currentNaverBlogTradeOverride = mode || 'auto';
    _currentNaverBlogCustomKeyword = '';
    _currentNaverBlogSelectedTitleIdx = 0;
    syncNaverBlogTradeOverrideButtons();
    refreshNaverBlogModalContent();
}
window.setNaverBlogTradeOverride = setNaverBlogTradeOverride;

async function openNaverBlogGeneratorModal(postOrId) {
    ensureNaverBlogModalInDom();
    let targetPost = null;
    if (postOrId && typeof postOrId === 'object') {
        targetPost = postOrId;
    } else if (postOrId) {
        const all = await getPosts();
        targetPost = (all || []).find(p => String(p.id) === String(postOrId));
    } else if (window.__INITIAL_POST__) {
        targetPost = window.__INITIAL_POST__;
    }

    if (!targetPost) {
        alert('매물 정보를 불러올 수 없습니다.');
        return;
    }

    _currentNaverBlogPost = targetPost;
    _currentNaverBlogSelectedTitleIdx = 0;
    _currentNaverBlogVariationSeed = 0;
    _currentNaverBlogTradeOverride = 'auto';
    _currentNaverBlogCustomKeyword = '';
    _currentNaverBlogFieldNote = '';
    _currentNaverBlogDisabledTags = new Set();
    _currentNaverBlogCustomTags = [];
    const fnInp = document.getElementById('nb-field-note-input');
    if (fnInp) fnInp.value = '';
    const kwInp = document.getElementById('nb-target-kw-input');
    if (kwInp) kwInp.value = '';

    applyNaverBlogFontScaleUi();
    syncNaverBlogTradeOverrideButtons();

    const modal = document.getElementById('naver-blog-seo-modal');
    if (modal) modal.classList.remove('hidden');
    refreshNaverBlogModalContent();
}
window.openNaverBlogGeneratorModal = openNaverBlogGeneratorModal;

function closeNaverBlogGeneratorModal() {
    const modal = document.getElementById('naver-blog-seo-modal');
    if (modal) modal.classList.add('hidden');
}
window.closeNaverBlogGeneratorModal = closeNaverBlogGeneratorModal;

function setNaverBlogSafetyMode(mode) {
    _currentNaverBlogSafetyMode = mode;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbsafety]').forEach(btn => {
        btn.className = btn.getAttribute('data-nbsafety') === mode
            ? 'px-3.5 py-2 rounded-xl bg-[#03c75a] text-white nb-fs-btn font-extrabold cursor-pointer'
            : 'px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogSafetyMode = setNaverBlogSafetyMode;

function setNaverBlogRichness(level) {
    _currentNaverBlogRichness = level;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbrich]').forEach(btn => {
        btn.className = btn.getAttribute('data-nbrich') === level
            ? 'px-3.5 py-2 rounded-xl bg-orange-600 text-white nb-fs-btn font-extrabold cursor-pointer'
            : 'px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogRichness = setNaverBlogRichness;

function setNaverBlogTone(tone) {
    _currentNaverBlogTone = tone;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbtone]').forEach(btn => {
        btn.className = btn.getAttribute('data-nbtone') === tone
            ? 'px-3.5 py-2 rounded-xl bg-slate-900 text-white nb-fs-btn font-extrabold cursor-pointer'
            : 'px-3.5 py-2 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogTone = setNaverBlogTone;

function setNaverBlogLinkMode(mode) {
    _currentNaverBlogLinkMode = mode;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nblink]').forEach(btn => {
        btn.className = btn.getAttribute('data-nblink') === mode
            ? 'px-3.5 py-1.5 rounded-xl bg-[#03c75a] text-white nb-fs-btn font-extrabold cursor-pointer'
            : 'px-3.5 py-1.5 rounded-xl bg-white text-slate-800 border-2 border-slate-300 nb-fs-btn font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogLinkMode = setNaverBlogLinkMode;

let _nbInputTimer = null;
function onNaverBlogTargetKwInput(val) {
    _currentNaverBlogCustomKeyword = String(val || '').trim();
    clearTimeout(_nbInputTimer);
    _nbInputTimer = setTimeout(() => refreshNaverBlogModalContent({ skipKwInputSync: true }), 180);
}
window.onNaverBlogTargetKwInput = onNaverBlogTargetKwInput;

function pickNaverBlogTargetKw(kw) {
    _currentNaverBlogCustomKeyword = String(kw || '').trim();
    const inp = document.getElementById('nb-target-kw-input');
    if (inp) inp.value = _currentNaverBlogCustomKeyword;
    refreshNaverBlogModalContent();
    if (typeof showToast === 'function') showToast(`🎯 공략 키워드 변경: "${_currentNaverBlogCustomKeyword}" 기준으로 제목·본문 전체 재최적화 완료!`);
}
window.pickNaverBlogTargetKw = pickNaverBlogTargetKw;

function onNaverBlogFieldNoteInput(val) {
    _currentNaverBlogFieldNote = String(val || '').trim();
    clearTimeout(_nbInputTimer);
    _nbInputTimer = setTimeout(() => refreshNaverBlogModalContent({ skipKwInputSync: true }), 220);
}
window.onNaverBlogFieldNoteInput = onNaverBlogFieldNoteInput;

function shuffleNaverBlogVariation() {
    _currentNaverBlogVariationSeed = (_currentNaverBlogVariationSeed + 1) % 64;
    refreshNaverBlogModalContent();
    if (typeof showToast === 'function') showToast('🎲 인사말·도입·현장 특징 표현이 새롭게 조합되었습니다!');
}
window.shuffleNaverBlogVariation = shuffleNaverBlogVariation;

function selectNaverBlogTitleIdx(idx) {
    _currentNaverBlogSelectedTitleIdx = idx;
    refreshNaverBlogModalContent();
}
window.selectNaverBlogTitleIdx = selectNaverBlogTitleIdx;

function copySingleNaverBlogTitle(idx, ev) {
    if (ev) ev.stopPropagation();
    if (!_lastGeneratedBlogData || !_lastGeneratedBlogData.titleOptions) return;
    const t = _lastGeneratedBlogData.titleOptions[idx] || _lastGeneratedBlogData.titleOptions[0];
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t);
    if (typeof showToast === 'function') showToast('📌 선택한 네이버 블로그 제목이 복사되었습니다!');
    else alert('블로그 제목이 복사되었습니다:\n' + t);
}
window.copySingleNaverBlogTitle = copySingleNaverBlogTitle;

function toggleNaverBlogTag(tag) {
    if (_currentNaverBlogDisabledTags.has(tag)) _currentNaverBlogDisabledTags.delete(tag);
    else _currentNaverBlogDisabledTags.add(tag);
    refreshNaverBlogModalContent();
}
window.toggleNaverBlogTag = toggleNaverBlogTag;

function addCustomNaverBlogTag() {
    const inp = document.getElementById('nb-custom-tag-input');
    if (!inp) return;
    const raw = inp.value.trim();
    if (!raw) return;
    const parts = raw.split(/[,\s#]+/).map(s => s.trim()).filter(Boolean);
    for (let t of parts) {
        if (/^(?:중구|동구|서구|남구|북구)/.test(t)) t = '대구' + t;
        _currentNaverBlogDisabledTags.delete(t);
        if (!_currentNaverBlogCustomTags.includes(t)) _currentNaverBlogCustomTags.push(t);
    }
    inp.value = '';
    refreshNaverBlogModalContent();
}
window.addCustomNaverBlogTag = addCustomNaverBlogTag;

function updateNaverBlogLiveScoreOnly() {
    if (!_lastGeneratedBlogData) return;
    const ta = document.getElementById('nb-plain-textarea');
    const txt = ta ? ta.value : _lastGeneratedBlogData.plainText;
    const evalRes = evaluateNaverBlogSeoScore(txt, _lastGeneratedBlogData);

    const scorePill = document.getElementById('nb-seo-score-pill');
    if (scorePill) {
        scorePill.textContent = `${evalRes.score}점 / 100점`;
        scorePill.className = evalRes.score >= 90
            ? 'px-4 py-1.5 rounded-full bg-[#03c75a] text-white font-black nb-fs-title shadow-xs'
            : (evalRes.score >= 75
                ? 'px-4 py-1.5 rounded-full bg-amber-500 text-white font-black nb-fs-title shadow-xs'
                : 'px-4 py-1.5 rounded-full bg-rose-600 text-white font-black nb-fs-title shadow-xs');
    }
    const pillsEl = document.getElementById('nb-seo-check-pills');
    if (pillsEl) {
        pillsEl.innerHTML = evalRes.checks.map(c =>
            `<span class="px-3 py-1 rounded-lg border-2 nb-fs-chip ${c.ok ? 'bg-white text-emerald-900 border-emerald-300' : 'bg-amber-50 text-amber-900 border-amber-300'}" title="${c.tip}">${c.ok ? '✓' : '△'} ${c.label}</span>`
        ).join('');
    }
    const charBadge = document.getElementById('nb-char-count-badge');
    if (charBadge) {
        const modeLabel = _currentNaverBlogSafetyMode === 'dual_guide'
            ? '🖥️ 듀얼모니터 대본'
            : (_currentNaverBlogSafetyMode === 'ready_paste' ? '✨ 완성형 원고' : '🛡️ 요약 뼈대');
        charBadge.textContent = `${modeLabel} · 본문 공백제외 ${evalRes.charsNoSpace.toLocaleString()}자`;
    }
}
window.updateNaverBlogLiveScoreOnly = updateNaverBlogLiveScoreOnly;

function refreshNaverBlogModalContent(opts = {}) {
    if (!_currentNaverBlogPost) return;
    const incPhotoGuide = document.getElementById('nb-opt-photo')?.checked !== false;
    const incM2 = document.getElementById('nb-opt-m2')?.checked !== false;
    const incLegalFooter = document.getElementById('nb-opt-legal')?.checked !== false;

    const gen = buildNaverBlogContent(_currentNaverBlogPost, {
        safetyMode: _currentNaverBlogSafetyMode,
        richness: _currentNaverBlogRichness,
        linkMode: _currentNaverBlogLinkMode,
        tone: _currentNaverBlogTone,
        tradeOverride: _currentNaverBlogTradeOverride,
        customKeyword: _currentNaverBlogCustomKeyword,
        fieldNote: _currentNaverBlogFieldNote,
        incPhotoGuide,
        incM2,
        incLegalFooter
    });
    if (!gen) return;
    _lastGeneratedBlogData = gen;

    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const kwInp = document.getElementById('nb-target-kw-input');
    if (kwInp && !opts.skipKwInputSync) kwInp.value = gen.mainKeyword;

    const subKwEl = document.getElementById('nb-sub-kw-list');
    if (subKwEl) {
        subKwEl.innerHTML = (gen.subKeywords || []).map(k => {
            const isActive = k === gen.mainKeyword;
            const safeJs = k.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            return `<button type="button" onclick="pickNaverBlogTargetKw('${safeJs}')" class="px-3 py-1.5 rounded-xl border-2 nb-fs-chip font-extrabold cursor-pointer transition ${isActive ? 'bg-[#03c75a] text-white border-[#03c75a]' : 'bg-white border-emerald-300 text-emerald-950 hover:bg-emerald-100'}" title="클릭하면 이 키워드로 제목·본문 전체를 1등 최적화합니다">${isActive ? '★ ' : ''}${esc(k)}</button>`;
        }).join('');
    }

    // Update Deep District Commercial Preview Card
    const distTitleEl = document.getElementById('nb-district-preview-title');
    const distDescEl = document.getElementById('nb-district-preview-desc');
    const tradePillEl = document.getElementById('nb-trade-detected-pill');
    const sp = gen.specs || {};
    if (distTitleEl && gen.districtReport) {
        distTitleEl.textContent = `🏘️ [${sp.dong || sp.gu}] 5축 심층 상권리포트 탑재 — ${gen.districtReport.zone}`;
    }
    if (distDescEl && gen.districtReport) {
        distDescEl.textContent = `${gen.districtReport.traffic} ${sp.trade === '매매' ? gen.districtReport.saleTrend : gen.districtReport.rentTrend}`;
    }
    if (tradePillEl) {
        const subMap = {
            sale_yield: '💰 매매 · 수익형 빌딩 모드',
            sale_hq: '🏢 매매 · 사옥/명도 모드',
            sale_land: '🏗️ 매매 · 신축부지 모드',
            sale_unit: '🏬 매매 · 구분상가 모드',
            sale_mixed: '🏠 매매 · 상가주택 모드'
        };
        const rentSubMap = {
            rent_office: '💼 임대 · 사무실/사옥 전용 모드',
            rent_medical: '🏥 임대 · 병의원 개원 전용 모드',
            rent_edu: '🎓 임대 · 학원/교습소 전용 모드',
            rent_food: '🍽️ 임대 · 식당/카페 창업 전용 모드',
            rent_retail: '🛍️ 임대 · 1층상가/뷰티 전용 모드'
        };
        if (sp.trade === '매매') {
            tradePillEl.textContent = subMap[sp.saleSubType] || '💰 매매 전용 모드';
            tradePillEl.className = 'nb-fs-chip font-extrabold px-3 py-1 rounded-full bg-white text-blue-900 border-2 border-blue-300';
        } else {
            const otherBadge = (sp.otherUnitsLines && sp.otherUnitsLines.length > 0) ? ` · 동일건물 ${sp.otherUnitsLines.length}호실 비교` : '';
            tradePillEl.textContent = `${rentSubMap[sp.rentSubType] || `🔑 임대 · ${sp.mainType} 모드`}${otherBadge}`;
            tradePillEl.className = 'nb-fs-chip font-extrabold px-3 py-1 rounded-full bg-white text-emerald-900 border-2 border-emerald-400';
        }
    }

    const titleBox = document.getElementById('nb-title-options-box');
    if (titleBox) {
        titleBox.innerHTML = gen.titleObjects.map((obj, idx) => {
            const isSel = idx === _currentNaverBlogSelectedTitleIdx;
            const len = obj.text.length;
            const lenOk = len >= 24 && len <= 44;
            return `
                <div onclick="selectNaverBlogTitleIdx(${idx})" class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3.5 rounded-xl border-2 cursor-pointer transition ${isSel ? 'bg-white border-[#03c75a] ring-2 ring-[#03c75a]/25 shadow-sm' : 'bg-white/80 border-slate-200 hover:border-slate-400'}">
                    <div class="flex flex-wrap items-center gap-2.5 min-w-0 flex-1">
                        <input type="radio" name="nb_title_pick" ${isSel ? 'checked' : ''} class="w-5 h-5 text-[#03c75a] shrink-0" />
                        <span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-950 nb-fs-chip font-black shrink-0">${esc(obj.badge)}</span>
                        <span class="nb-fs-title font-black text-slate-900 break-keep">${esc(obj.text)}</span>
                        <span class="nb-fs-chip font-extrabold px-2.5 py-0.5 rounded-lg shrink-0 ${lenOk ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}">${len}자</span>
                    </div>
                    <button type="button" onclick="copySingleNaverBlogTitle(${idx}, event)" class="px-4 py-2 rounded-xl bg-[#03c75a] hover:bg-[#02b350] text-white nb-fs-btn font-black shrink-0 cursor-pointer">제목 복사</button>
                </div>
            `;
        }).join('');
    }

    const photosPanel = document.getElementById('nb-photos-panel');
    const photosStrip = document.getElementById('nb-photos-strip');
    const photosCount = document.getElementById('nb-photos-count');
    const imgs = (gen.specs && gen.specs.imageUrls) ? gen.specs.imageUrls : [];
    if (photosPanel && photosStrip) {
        if (imgs.length > 0) {
            photosPanel.classList.remove('hidden');
            if (photosCount) photosCount.textContent = String(imgs.length);
            photosStrip.innerHTML = imgs.slice(0, 14).map((u, idx) => `
                <a href="${esc(u)}" target="_blank" rel="noopener noreferrer" class="relative shrink-0 w-24 h-18 rounded-xl overflow-hidden border-2 border-slate-200 hover:border-[#03c75a] block bg-slate-100" title="사진 ${idx + 1} 원본 보기">
                    <img src="${esc(u)}" alt="사진 ${idx + 1}" loading="lazy" class="w-full h-full object-cover" />
                    <span class="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-white text-xs font-black">${idx + 1}</span>
                </a>
            `).join('');
        } else {
            photosPanel.classList.add('hidden');
        }
    }

    const labelEl = document.getElementById('nb-textarea-label');
    if (labelEl) {
        labelEl.textContent = _currentNaverBlogSafetyMode === 'ready_paste'
            ? '3. ✨ V10 완성형 상위노출 원고 (복붙 후 첫 문단만 내 말투로 살짝 다듬고 사진 10~15장을 6구간에 넣으세요)'
            : (_currentNaverBlogSafetyMode === 'skeleton'
                ? '3. 🛡️ 핵심 뼈대 가이드 (심층 상권리포트 포함 · 직접 타이핑 위주)'
                : '3. 🖥️ V10 보조 모니터용 1등 공략 대본 (5축 심층상권·투자/비용시뮬·체크5선·협상팁·Q&A 6선 완비)');
    }

    const ta = document.getElementById('nb-plain-textarea');
    if (ta) ta.value = gen.plainText;

    const chipsEl = document.getElementById('nb-tags-chips');
    const activeCntEl = document.getElementById('nb-active-tags-count');
    if (activeCntEl) activeCntEl.textContent = String(gen.activeTags.length);
    if (chipsEl) {
        chipsEl.innerHTML = gen.allTags.map(tag => {
            const active = !_currentNaverBlogDisabledTags.has(tag);
            const safeJsTag = tag.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            return `<button type="button" onclick="toggleNaverBlogTag('${safeJsTag}')" class="px-3.5 py-1.5 rounded-full nb-fs-chip font-extrabold border-2 cursor-pointer transition ${active ? 'bg-emerald-50 text-[#027a37] border-[#03c75a]/60 hover:bg-emerald-100' : 'bg-slate-100 text-slate-400 border-slate-200 line-through hover:bg-slate-200'}" title="${active ? '클릭하면 태그에서 제외' : '클릭하면 태그에 다시 포함'}">#${esc(tag)}</button>`;
        }).join('');
    }

    updateNaverBlogLiveScoreOnly();
}
window.refreshNaverBlogModalContent = refreshNaverBlogModalContent;

async function copyRichHtmlOrText(htmlStr, textStr, toastMsg) {
    try {
        if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
            const htmlBlob = new Blob([htmlStr], { type: 'text/html' });
            const textBlob = new Blob([textStr], { type: 'text/plain' });
            await navigator.clipboard.write([
                new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': textBlob })
            ]);
            if (typeof showToast === 'function') showToast(toastMsg);
            else alert(toastMsg);
            return;
        }
    } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(textStr);
    }
    if (typeof showToast === 'function') showToast(toastMsg);
    else alert(toastMsg);
}

async function copyNaverBlogFullHtml() {
    if (!_lastGeneratedBlogData) return;
    await copyRichHtmlOrText(
        _lastGeneratedBlogData.fullReadyHtml,
        _lastGeneratedBlogData.fullReadyText,
        '📋 V10 완성 원고 전체(5축 심층상권+동일건물 비교+비용/투자시뮬+체크5선+임대협상팁+Q&A 6선+18항목 표+명함)가 복사되었습니다!'
    );
}
window.copyNaverBlogFullHtml = copyNaverBlogFullHtml;

async function copyNaverBlogSpecAndFooterHtml() {
    if (!_lastGeneratedBlogData) return;
    await copyRichHtmlOrText(
        _lastGeneratedBlogData.specAndFooterHtml,
        _lastGeneratedBlogData.specAndFooterText,
        '📌 [매물정보 18항목 표 + 중개사 법정 명함]이 한 번에 복사되었습니다!'
    );
}
window.copyNaverBlogSpecAndFooterHtml = copyNaverBlogSpecAndFooterHtml;

async function copyNaverBlogTableOnly() {
    if (!_lastGeneratedBlogData) return;
    await copyRichHtmlOrText(
        _lastGeneratedBlogData.tableOnlyHtml,
        _lastGeneratedBlogData.tableOnlyText,
        '📊 매물정보 표(18개 항목)만 깔끔하게 복사되었습니다!'
    );
}
window.copyNaverBlogTableOnly = copyNaverBlogTableOnly;

async function copyNaverBlogFooterOnly() {
    if (!_lastGeneratedBlogData) return;
    await copyRichHtmlOrText(
        _lastGeneratedBlogData.footerOnlyHtml,
        _lastGeneratedBlogData.footerOnlyText,
        '🏢 최가네부동산 법정 의무 명시사항(명함 5줄)이 복사되었습니다!'
    );
}
window.copyNaverBlogFooterOnly = copyNaverBlogFooterOnly;

function copyNaverBlogPhotoCaptions() {
    if (!_lastGeneratedBlogData || !_lastGeneratedBlogData.photoCaptions) return;
    const text = _lastGeneratedBlogData.photoCaptions.map((c, i) => `[사진 구간 ${i + 1} 설명] ${c}`).join('\n');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
    if (typeof showToast === 'function') showToast('📝 V10 SEO 사진 설명(캡션) 6종이 복사되었습니다! 사진 아래 설명란에 붙여넣으세요.');
    else alert(text);
}
window.copyNaverBlogPhotoCaptions = copyNaverBlogPhotoCaptions;

function copyNaverBlogTags(mode = 'hash') {
    if (!_lastGeneratedBlogData) return;
    const str = mode === 'comma' ? _lastGeneratedBlogData.commaTagStr : _lastGeneratedBlogData.hashtagStr;
    const cnt = (_lastGeneratedBlogData.activeTags || []).length;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(str);
    if (typeof showToast === 'function') showToast(`🏷️ 지역 최적화 네이버 태그 ${cnt}개가 복사되었습니다!`);
    else alert(`추천 태그 ${cnt}개가 복사되었습니다:\n` + str);
}
window.copyNaverBlogTags = copyNaverBlogTags;

// =========================================================================
// Shared Tone-A Humanizer ("AI 말투 빼기" — 담백·실무형 "합니다/습니다" 체)
// Removes AI clichés, marketing fluff, and stiff phrasing while preserving
// all numbers, addresses, URLs, and statutory broker disclosures verbatim.
// =========================================================================
function humanizeBrokerText(rawText) {
    const src = String(rawText || '');
    if (!src.trim()) return src;

    const rules = [
        [/늘\s*든든한\s*(?:부동산\s*)?파트너\s*/g, ''],
        [/소중한\s*인연을\s*이어가고\s*있는\s*/g, ''],
        [/잠시\s*차\s*한\s*잔\s*하시며\s*/g, ''],
        [/바쁘신\s*(?:일상\s*속에|중에)\s*1분\s*만에\s*(?:핵심만\s*)?(?:보실|살펴보실)\s*수\s*있도록\s*/g, '참고하실 만한 '],
        [/평안하신지요\??/g, '안녕하세요.'],
        [/그동안\s*평안하셨는지요\??/g, '잘 지내고 계시죠?'],
        [/엄선한\s*/g, '추려본 '],
        [/엄선해\s*/g, '추려서 '],
        [/압도적인?\s*(가시성|광고효과|개방감|규모|입지)/g, '좋은 $1'],
        [/탁월한\s*/g, '좋은 '],
        [/완벽한\s*구조/g, '쓰기 편한 구조'],
        [/완벽하게\s*/g, '깔끔하게 '],
        [/완벽\s*설치/g, '설치 완료'],
        [/완벽한\s*/g, '깔끔한 '],
        [/최적화된\s*/g, '알맞은 '],
        [/최적의\s*/g, '알맞은 '],
        [/효율적\s*설비\s*인프라/g, '기본 설비 완료'],
        [/브랜드\s*독립성\s*극대화/g, '전 층 단독 사용 가능'],
        [/극대화할\s*수\s*있습니다/g, '높일 수 있습니다'],
        [/극대화합니다/g, '높입니다'],
        [/극대화/g, '강화'],
        [/살펴보실\s*수\s*있습니다/g, '확인하실 수 있습니다'],
        [/살펴보겠습니다/g, '정리해 드립니다'],
        [/주목할\s*만합니다/g, '참고하실 만합니다'],
        [/주목할\s*필요가\s*있습니다/g, '함께 보셔야 합니다'],
        [/최우선으로\s*책임\s*(?:협상|조율)(?:하겠습니다|해\s*드리겠습니다)/g, '조건 맞춰보겠습니다'],
        [/최우선으로\s*(?:협의|조율)(?:하겠습니다|해\s*드리겠습니다)/g, '조율해 드리겠습니다'],
        [/책임\s*협상하겠습니다/g, '직접 협의해 드리겠습니다'],
        [/최선을\s*다해\s*조율해\s*드립니다/g, '직접 조율해 드립니다'],
        [/자랑합니다/g, '갖추고 있습니다'],
        [/알차게\s*정리했습니다/g, '정리했습니다'],
        [/꼼꼼하게\s*(?:브리핑|정리)해\s*드렸습니다/g, '정리해 드렸습니다'],
        [/꼼꼼히\s*(확인|점검|챙겨|안내|정리|조율)/g, '$1'],
        [/실입주\s*효율을\s*우선해\s*선별했습니다/g, '바로 입주하기 좋은 조건으로 추렸습니다'],
        [/네\s*박자를\s*고루\s*갖춘/g, '조건이 고르게 맞는'],
        [/물론입니다!/g, '네, 가능합니다.'],
        [/귀한\s*조건/g, '드문 조건'],
        [/희소\s*가치\s*높은/g, '보기 드문'],
        [/100%\s*(?:예방|사전\s*검증|검증된)/g, '사전 확인'],
        [/(!){2,}/g, '.'],
        [/(입니다|습니다|드립니다|겠습니다|주세요|세요)!(?=\s|$)/g, '$1.'],
        [/(대표님|원장님|고객님|소장님)!(?=\s|$)/g, '$1,'],
        [/\s+:/g, ' :']
    ];

    let out = src;
    for (const [rx, rep] of rules) {
        out = out.replace(rx, rep);
    }
    return out
        .replace(/[ \t]{2,}/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}
window.humanizeBrokerText = humanizeBrokerText;

function humanizeNaverBlogTextarea() {
    const ta = document.getElementById('nb-plain-textarea');
    if (!ta || !ta.value.trim()) return;
    ta.value = humanizeBrokerText(ta.value);
    if (_lastGeneratedBlogData) {
        _lastGeneratedBlogData.plainText = ta.value;
        if (_lastGeneratedBlogData.fullReadyText) {
            _lastGeneratedBlogData.fullReadyText = humanizeBrokerText(_lastGeneratedBlogData.fullReadyText);
        }
        if (_lastGeneratedBlogData.fullReadyHtml) {
            _lastGeneratedBlogData.fullReadyHtml = humanizeBrokerText(_lastGeneratedBlogData.fullReadyHtml);
        }
    }
    if (typeof updateNaverBlogLiveScoreOnly === 'function') updateNaverBlogLiveScoreOnly();
    if (typeof showToast === 'function') showToast('🧹 블로그 원고에서 AI 상투어와 과장 표현을 담백한 실무 말투로 정리했습니다.');
}
window.humanizeNaverBlogTextarea = humanizeNaverBlogTextarea;
