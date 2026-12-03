console.log("Antigravity db.js version: 20261203_v272");
// Force clear localStorage posts cache if version changes to flush stale client isPrivate cache
const APP_VERSION = "20261203_v272";
const ADMIN_SESSION_PW_KEY = 'choi_admin_pw_v1';
const ADMIN_SESSION_TOKEN_KEY = 'choi_admin_token_v1';

if (localStorage.getItem('app_version') !== APP_VERSION) {
  try {
    localStorage.removeItem('posts_cache');
    localStorage.removeItem('posts_lite_cache');
    localStorage.removeItem('choi_briefings_cache');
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
        localStorage.setItem('isAdmin', 'true');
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
  return hasVerifiedAdminSession() || localStorage.getItem('isAdmin') === 'true';
}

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
    return await _postsInFlight;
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
      .trim();

    // Convert Markdown image syntax ![alt](url) to HTML <img> tags in HTML mode
    cleanHtml = cleanHtml.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
      return `<img src="${url}" onerror="if(typeof handlePostImgError==='function'){handlePostImgError(this);}else if(!this.dataset.retried){this.dataset.retried='1';this.src=this.src.replace('cdn.jsdelivr.net/gh/cym10003-cyber/landing-page-assets@main','raw.githubusercontent.com/cym10003-cyber/landing-page-assets/main');}" alt="${alt || '매물 이미지'}" class="max-w-full h-auto rounded-xl shadow-card-soft border border-hairline my-md mx-auto block" loading="lazy">`;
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
    const controls = attrsHtml.toLowerCase().includes('controls');
    const autoplay = attrsHtml.toLowerCase().includes('autoplay');
    const loop = attrsHtml.toLowerCase().includes('loop');
    const muted = attrsHtml.toLowerCase().includes('muted');
    const playsinline = attrsHtml.toLowerCase().includes('playsinline');
    
    if (srcMatch) {
      const src = srcMatch[1].trim();
      if (/^(https?:\/\/|\/)/i.test(src)) {
        const cls = classMatch ? classMatch[1] : 'w-full rounded-xl overflow-hidden shadow-card-soft border border-hairline my-lg';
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
        
        console.warn('GitHub image upload failed after 3 attempts, using resilient base64 fallback:', lastErr);
        resolve(dataUrl);
      } else {
        // Local Fallback: return base64 Data URL directly
        resolve(dataUrl);
      }
    };
    reader.onerror = (error) => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

async function uploadVideoFile(file) {
  const config = await loadConfig();
  const hasGit = config.github_token && config.github_owner && config.github_repo;

  if (file.size > 50 * 1024 * 1024) {
    throw new Error("파일 크기가 너무 큽니다. 50MB 이하의 동영상 파일만 업로드할 수 있습니다.");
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

        console.warn('GitHub video upload failed after 3 attempts, using resilient base64 fallback:', lastErr);
        resolve(dataUrl);
      } else {
        // Local Fallback: return base64 Data URL directly
        resolve(dataUrl);
      }
    };
    reader.onerror = (error) => resolve(URL.createObjectURL(file));
    reader.readAsDataURL(file);
  });
}

async function uploadDocFile(file, prefix = 'doc') {
  const config = await loadConfig();
  const hasGit = config.github_token && config.github_owner && config.github_repo;

  if (file.size > 40 * 1024 * 1024) {
    throw new Error("파일 크기가 너무 큽니다. 40MB 이하의 PDF/문서 파일만 업로드할 수 있습니다.");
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

        console.warn('GitHub doc upload failed after 3 attempts, using resilient base64 fallback:', lastErr);
        resolve(dataUrl);
      } else {
        resolve(dataUrl);
      }
    };
    reader.onerror = () => resolve(URL.createObjectURL(file));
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
window.DAEGU_GYEONGBUK_DONG_PREFIX = DAEGU_GYEONGBUK_DONG_PREFIX;
window.renderMarkdown = renderMarkdown;
window.markdownToText = markdownToText;
window.uploadImageFile = uploadImageFile;
window.uploadVideoFile = uploadVideoFile;


// =============================================================
// NEW FEATURES: Calculator, Lead Form, Mobile Bottom Bar
// =============================================================

function showFeeCalculator() {}
function closeFeeCalculator() {
    const modal = document.getElementById('fee-calculator-modal');
    if (modal) modal.classList.add('hidden');
}

function switchCalcTab(idx) {
    for (let i = 1; i <= 3; i++) {
        const btn = document.getElementById('calc-tab-' + i);
        const panel = document.getElementById('calc-panel-' + i);
        if (i === idx) {
            btn.className = 'flex-1 py-3 border-b-2 border-[#003891] text-[#003891] dark:text-blue-400 font-bold';
            panel.classList.remove('hidden');
        } else {
            btn.className = 'flex-1 py-3 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200';
            panel.classList.add('hidden');
        }
    }
}

function runFeeCalc() {
    const type = document.getElementById('calc-trade-type').value;
    const depGrp = document.getElementById('calc-deposit-group');
    const rentGrp = document.getElementById('calc-rent-group');
    const priceGrp = document.getElementById('calc-price-group');

    if (type === 'sale') {
        depGrp.classList.add('hidden');
        rentGrp.classList.add('hidden');
        priceGrp.classList.remove('hidden');

        const price = parseFloat(document.getElementById('calc-price').value) || 0;
        const fee = price * 10000 * 0.009;
        document.getElementById('res-calc-trade-val').textContent = price.toLocaleString() + ' 만원';
        document.getElementById('res-calc-fee').textContent = Math.round(fee).toLocaleString() + ' 원 (VAT별도)';
    } else {
        depGrp.classList.remove('hidden');
        rentGrp.classList.remove('hidden');
        priceGrp.classList.add('hidden');

        const dep = parseFloat(document.getElementById('calc-deposit').value) || 0;
        const rent = parseFloat(document.getElementById('calc-rent').value) || 0;

        let tradeVal = dep + (rent * 100);
        if (tradeVal < 5000 && rent > 0) {
            tradeVal = dep + (rent * 70);
        }
        const fee = tradeVal * 10000 * 0.009;

        document.getElementById('res-calc-trade-val').textContent = Math.round(tradeVal).toLocaleString() + ' 만원';
        document.getElementById('res-calc-fee').textContent = Math.round(fee).toLocaleString() + ' 원 (VAT별도)';
    }
}

function runPyeongCalc() {
    const pyeong = parseFloat(document.getElementById('calc-pyeong').value) || 0;
    const rent = parseFloat(document.getElementById('calc-pyeong-rent').value) || 0;
    if (pyeong > 0 && rent > 0) {
        const perPyeong = (rent / pyeong).toFixed(1);
        document.getElementById('res-pyeong-rent').textContent = `평당 ${perPyeong} 만원`;
    } else {
        document.getElementById('res-pyeong-rent').textContent = '0 만원 / 평';
    }
}

function runConvCalc() {
    const dep = parseFloat(document.getElementById('calc-conv-deposit').value) || 0;
    const rate = parseFloat(document.getElementById('calc-conv-rate').value) || 6.0;
    if (dep > 0 && rate > 0) {
        const rentDelta = Math.round((dep * (rate / 100)) / 12);
        document.getElementById('res-conv-rent').textContent = `월 약 ${rentDelta} 만원 변동`;
    } else {
        document.getElementById('res-conv-rent').textContent = '월 0 만원 변동';
    }
}

function showLeadForm(type = 'buyer') {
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
                <div class="grid grid-cols-2 gap-2 sm:gap-3">
                    <div>
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">성함 / 상호 <span class="text-red-500">*</span></label>
                        <input type="text" id="lead-name" required placeholder="예: 홍길동 (최가네치과)" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                    <div>
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">연락처 <span class="text-red-500">*</span></label>
                        <input type="tel" id="lead-phone" required placeholder="010-0000-0000" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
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
                        <input type="text" id="lead-industry" placeholder="예: 학원, 병의원, 식당 등" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                </div>
                <div>
                    <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200" id="lead-location-label">희망 지역 / 희망 위치</label>
                    <input type="text" id="lead-location" placeholder="예: 수성구 범어동 또는 달구벌대로변" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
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
                        <input type="text" id="lead-pyeong" placeholder="예: 50평대" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                    <div class="col-span-3">
                        <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200 whitespace-nowrap" id="lead-budget-label">예산 / 임대조건 / 매매조건</label>
                        <input type="text" id="lead-budget" placeholder="예: 보증금 5천/월 300 / 매매 15억" class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]">
                    </div>
                </div>
                <div>
                    <label class="block font-bold mb-0.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200">세부 요청사항</label>
                    <textarea id="lead-notes" rows="1" placeholder="기타 원하시는 조건을 편하게 남겨주세요." class="w-full p-1.5 sm:p-2 text-xs sm:text-sm font-medium rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#142654]"></textarea>
                </div>

                <div class="bg-slate-50 dark:bg-slate-800/80 p-2 sm:p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium space-y-1">
                    <div class="flex items-center gap-1.5">
                        <input type="checkbox" id="lead-privacy-agree" class="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" checked>
                        <label for="lead-privacy-agree" class="font-bold text-slate-800 dark:text-slate-200 cursor-pointer leading-tight text-xs sm:text-sm">
                            개인정보 수집 및 이용 동의 <span class="text-red-500">(필수)</span>
                        </label>
                        <button type="button" onclick="openPrivacyModal()" class="text-blue-600 dark:text-blue-400 underline font-semibold text-xs ml-auto cursor-pointer">전문보기</button>
                    </div>
                </div>

                <div class="pt-1 sm:pt-2">
                    <button type="submit" class="w-full py-2.5 sm:py-3 bg-[#003891] hover:bg-blue-800 text-white rounded-xl font-extrabold text-sm sm:text-base shadow-md transition flex items-center justify-center gap-1.5 cursor-pointer">
                        <span class="material-symbols-outlined text-[20px]">send</span> 신속 매물 접수하기
                    </button>
                </div>
            </form>
        </div>`;
        document.body.appendChild(modal);
    }
    switchLeadTab(type);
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

    if (!name || !phone) return;

    const leadObj = {
        id: Date.now(),
        type,
        name,
        phone,
        category: categoryDisplay,
        industry,
        location,
        floor,
        pyeong,
        budget,
        notes,
        date: new Date().toLocaleString('ko-KR')
    };

    try {
        const leads = JSON.parse(localStorage.getItem('analytics_client_leads') || '[]');
        leads.unshift(leadObj);
        localStorage.setItem('analytics_client_leads', JSON.stringify(leads));

        const leadTypeStr = type === 'seller' ? '🏢 [건물주/임차인] 매물내놓기' : '🔍 [손님] 매물구함';
        const emailSubject = `🔔 [최가네부동산] 새 ${type === 'seller' ? '매물내놓기' : '매물구함'} 접수! (${name}님)`;

        // 1. Direct FormSubmit Email dispatch to cym10003@naver.com
        fetch('https://formsubmit.co/ajax/cym10003@naver.com', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            },
            body: JSON.stringify({
                "_subject": emailSubject,
                "의뢰구분": leadTypeStr,
                "성함_상호": name,
                "연락처": phone,
                "매물종류_업종": categoryDisplay,
                "위치_층수_평수": `${location || '-'} (${floor || '전체층'}, ${pyeong || '-'})`,
                "예산_조건_권리금": budget || '-',
                "상담요청메모": notes || '-',
                "접수일시": leadObj.date,
                "_template": "table",
                "_captcha": "false"
            })
        }).catch(() => {});

        // 2. Vercel Backend Serverless Lead dispatch
        fetch('/api/submit-lead', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(leadObj)
        }).catch(() => {});
    } catch(err) {}

    closeLeadForm();
    alert(`[접수 완료] ${name}님, 정상 접수되었습니다!\n대표소장 최이명(010 - 3548 - 4000)이 확인 후 신속하게 연락드리겠습니다.`);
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

window.showFeeCalculator = showFeeCalculator;
window.closeFeeCalculator = closeFeeCalculator;
window.switchCalcTab = switchCalcTab;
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
        modal.innerHTML = `
        <div class="bg-white dark:bg-[#0b1739] text-slate-900 dark:text-slate-100 rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden animate-fade-in">
            <div class="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-[#142654]">
                <div class="flex items-center gap-2">
                    <span class="material-symbols-outlined text-blue-600 dark:text-blue-400">gavel</span>
                    <h3 class="text-base sm:text-lg font-bold">개인정보 처리방침</h3>
                </div>
                <button onclick="closePrivacyModal()" class="text-slate-400 hover:text-slate-700 dark:hover:text-white p-1 rounded-lg transition-colors cursor-pointer">
                    <span class="material-symbols-outlined text-2xl">close</span>
                </button>
            </div>
            <div class="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                <div class="bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-xl border border-blue-100 dark:border-blue-900 text-blue-900 dark:text-blue-200 font-medium">
                    최가네부동산공인중개사사무소는 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 이와 관련한 고충을 신속하고 원활하게 처리할 수 있도록 하기 위하여 다음과 같이 개인정보 처리방침을 수립·공개합니다.
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 1. 개인정보의 수집 및 이용 목적
                    </h4>
                    <p>사무소는 다음의 목적을 위하여 최소한의 개인정보를 수집 및 처리합니다. 수집된 개인정보는 지정된 목적 이외의 용도로는 이용되지 않으며, 이용 목적이 변경되는 경우에는 법률에 따라 사전 동의를 받겠습니다.</p>
                    <ul class="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>부동산 매물 상담 및 의뢰 접수</b>: 매물 내놓기/구하기 상담, 매물 현장 안내, 중개 계약 체결 및 계약 이행 관련 연락</li>
                        <li><b>서비스 개선 및 통계</b>: 웹사이트 서비스 이용 통계 분석 및 매물 정보 품질 향상</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 2. 수집하는 개인정보 항목 및 수집 방법
                    </h4>
                    <ul class="list-disc pl-5 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>직접 수집 항목</b>: 성명(상호명), 연락처(전화번호), 매물 종류, 희망 업종, 매물/희망 위치, 층수, 희망 평수, 예산/임대·매매조건, 세부 요청사항</li>
                        <li><b>자동 수집 항목</b>: 서비스 이용 기록, 접속 디바이스 유형(모바일/PC), 접속 시각, 검색 키워드 로그</li>
                        <li><b>수집 방법</b>: 홈페이지 온라인 매물 접수 폼, 전화 및 방문 상담</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 3. 개인정보의 보유 및 이용 기간
                    </h4>
                    <p>원칙적으로 개인정보의 수집 및 이용 목적이 달성되면 해당 정보를 지체 없이 파기합니다. 단, 관계 법령의 규정에 의하여 보존할 필요가 있는 경우 다음과 같이 보존합니다.</p>
                    <ul class="list-disc pl-5 mt-1 space-y-0.5 text-slate-600 dark:text-slate-400">
                        <li><b>매물 의뢰 및 상담 내역</b>: 의뢰 처리 완료 후 <b>3년</b> (공인중개사법 및 상법 기준)</li>
                        <li><b>부동산 거래 계약 관련 기록</b>: <b>5년</b> (공인중개사법 제26조 시행령)</li>
                    </ul>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 4. 개인정보의 파기절차 및 파기방법
                    </h4>
                    <p>보유기간이 경과하거나 처리목적이 달성된 개인정보는 전자적 복구가 불가능한 기술적 방법을 사용하여 지체 없이 파기합니다.</p>
                </div>

                <div>
                    <h4 class="font-bold text-sm sm:text-base text-slate-900 dark:text-white mb-1.5 flex items-center gap-1.5">
                        <span class="w-1.5 h-4 bg-blue-600 rounded-full inline-block"></span> 5. 정보주체의 권리·의무 및 행사방법
                    </h4>
                    <p>정보주체는 언제든지 본인의 개인정보 열람, 정정, 삭제, 처리정지 요구 등의 권리를 행사할 수 있으며, 사무소 대표전화(010 - 3548 - 4000)를 통해 요청 시 지체 없이 조치하겠습니다.</p>
                </div>

                <div class="bg-slate-100 dark:bg-slate-800 p-4 rounded-xl space-y-1 text-slate-700 dark:text-slate-300">
                    <h4 class="font-bold text-sm text-slate-900 dark:text-white mb-1">6. 개인정보 보호책임자 안내</h4>
                    <p>• <b>상호명</b>: 최가네부동산공인중개사사무소</p>
                    <p>• <b>대표소장</b>: 최이명 (공인중개사)</p>
                    <p>• <b>연락처</b>: 010 - 3548 - 4000 / 053-746-7114</p>
                    <p>• <b>소재지</b>: 대구광역시 수성구 수성동1가 72-3번지 (대구은행역 2번 출구)</p>
                    <p>• <b>이메일</b>: cym10003@gmail.com</p>
                    <p>• <b>등록번호</b>: 제27260-2024-00085호</p>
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
    "https://lh3.googleusercontent.com/aida-public/AB6AXuCkR-wQyhx_M0SJF0T5FH04XUIMeg6qiswo7SylZDzAmaNZvZNKh-wSI9vVX9PD3ylL4DgGtEcd9m-jU4fF9tHKVSy84-4kUI67OMbysZG-c-eZ-HNPMnu2O57NDO0AJxiPsGRrtHLH_CUoVJXqZF9XBhPBL4bFlBVSwxWLNpZySjR3UivnfVo-2scUE5413YQbsf2XE13SapJwBA4jwKU5GONGrtt6hTLhBS3CDMiaaNXF9Hn9317Qs6JQYBaTuvRjbvGd69nQyzw",
    "https://lh3.googleusercontent.com/aida-public/AB6AXuB7T1E6cl0rIAlxbl18yLfhOQB4k3VKaWB3VtjbIYdLBUrTNQ4y0ON2qZUAzy-BhUUjXPaEppcFn_ufN6HtOAOv75HFW_AwcuuQPz2dEs7LFw7gyvcVwhbxZTYIdAHeiyoKWwNvPRkQg2acdcVJMhUJ5Ad2kp8h5-SpmtpVSySIdc2z-uYYgdn_WziLPNvWmLrDsR7FOQt2cLVbHHlRXuu3q1mET9_mIIY5pV1F5C3dyJcxGE4bJFlWWca1YKr-1LCUSqw3Bz3JAbA",
    "https://lh3.googleusercontent.com/aida-public/AB6AXuDSPLN1-SGjcEvbjw9WnBsD6clfPaz-0RsQBNAzLGqKPoDXhrQ-j0UVR2O0Hbx5oPlmkKnIEeZqm8f9gBjahcMmLU9PyBfCBRuwZ6oq62qhPdy2oCCCPIpquntvosL7d_wCt0lmwcFnp_btQnN54oJTlojjqKAuV5vktthcAcSWZr1jmMDyixvnSqlSYJTp_qMsNfopnzjYpJCGf-YbCbS5S0P3P6XMAh-cu7xuwPalCbdUnaJDjoEvXFpwhqKYuuLgb5WBFdxvCew",
    "https://lh3.googleusercontent.com/aida-public/AB6AXuBX-myFJEALqPkFc0UZCHTJBXA6awz2lb1x7CsHBsodkyWcOb4dFyIrQ7miBRsZzkCQsts2rpJQTJ_N47oxy9pqCPTEfNXS3NHKCMkRR70oJMLmv9PL22NpqPbHRPIKlHi-Qs7QQ7TknYmky-L46atqcY8lpca7UO2sMXud3m1jVI3hdBWoATZ_cU4-lSpj9kMOE_jCyevOxw6lK_GnvTrhScMpybyiamp8f-e7gNBHU232V9aXqK1Kl8B_O1atEmar0FARd4PHHPI"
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

function showToast(msg) {
    let toast = document.getElementById('choi-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'choi-toast';
        toast.className = 'fixed top-5 left-1/2 -translate-x-1/2 z-[99999] bg-slate-900/95 dark:bg-white text-white dark:text-slate-900 px-5 py-3 rounded-full shadow-2xl text-xs sm:text-sm font-bold flex items-center gap-2 transition-all duration-300 opacity-0 pointer-events-none transform -translate-y-4 backdrop-blur-md border border-white/20 dark:border-slate-800';
        document.body.appendChild(toast);
    }
    toast.innerHTML = msg;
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
    if (path.includes('admin') || path.includes('news-write')) return;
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
            <div id="quickbar-fav-footer" class="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-850 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                <button onclick="consultFavoritesKakao()" class="flex-1 py-3 px-3 rounded-xl bg-[#fee500] hover:bg-[#fdd835] text-[#191600] font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer border border-[#d4be00]">
                    <span class="material-symbols-outlined text-[18px]">chat</span>
                    <span>선택한 매물 묶어서 카톡 문의하기</span>
                </button>
                <a href="tel:010-3548-4000" class="py-3 px-4 rounded-xl bg-[#003891] hover:bg-blue-800 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all no-underline">
                    <span class="material-symbols-outlined text-[18px] text-amber-300">call</span>
                    <span>전화 상담</span>
                </a>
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
                    매물 사진 우측 상단의 하트(♥)를 누르면 관심 매물에 쏙 담아 한 번에 비교 상담받으실 수 있습니다!
                </p>
                <a href="/property-news" onclick="closeQuickBarModal()" class="mt-2 px-5 py-2.5 rounded-xl bg-[#003891] text-white font-bold text-xs shadow-md no-underline hover:bg-blue-800 transition-all">
                    매물리스트 보러가기
                </a>
            </div>
        `;
        return;
    }

    // Auto-repair missing or broken images for existing stored favorites
    let needsSave = false;
    favs.forEach(item => {
        if (!item.image || item.image.includes('hero.png')) {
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
            ${favs.map(item => `
                <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 hover:border-rose-300 transition-all">
                    <input type="checkbox" name="fav-item-check" value="${item.id}" checked class="w-4 h-4 rounded text-rose-600 shrink-0 cursor-pointer">
                    <img src="${item.image}" alt="" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs" onerror="handlePostImgError(this, '${item.id}')" loading="lazy">
                    <div class="flex-1 min-w-0 flex flex-col gap-0.5">
                        <div class="flex items-center gap-1.5">
                            <span class="text-[11px] font-black text-[#003891] dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800">
                                매물번호: ${item.propNumber || item.id}
                            </span>
                        </div>
                        <a href="/news-detail?id=${item.id}" onclick="closeQuickBarModal()" class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 truncate no-underline">
                            ${item.title}
                        </a>
                    </div>
                    <button type="button" onclick="removeFavoriteItem('${item.id}')" class="text-slate-400 hover:text-rose-500 p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer" title="삭제">
                        <span class="material-symbols-outlined text-[18px]">delete</span>
                    </button>
                </div>
            `).join('')}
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
                    관심 있는 매물 상세페이지를 방문하시면 이곳에 자동으로 최근 본 목록이 기록됩니다!
                </p>
                <a href="/property-news" onclick="closeQuickBarModal()" class="mt-2 px-5 py-2.5 rounded-xl bg-[#003891] text-white font-bold text-xs shadow-md no-underline hover:bg-blue-800 transition-all">
                    매물리스트 보러가기
                </a>
            </div>
        `;
        return;
    }

    // Auto-repair missing or broken images for existing stored recents
    let needsSave = false;
    recents.forEach(item => {
        if (!item.image || item.image.includes('hero.png')) {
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
                return `
                    <div class="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 hover:border-blue-300 transition-all">
                        <img src="${item.image}" alt="" class="w-16 h-16 rounded-xl object-cover shrink-0 bg-slate-100 border border-slate-200 dark:border-slate-700 shadow-xs" onerror="handlePostImgError(this, '${item.id}')" loading="lazy">
                        <div class="flex-1 min-w-0 flex flex-col gap-0.5">
                            <span class="text-[11px] font-black text-[#003891] dark:text-blue-300 bg-blue-50 dark:bg-blue-950 px-1.5 py-0.2 rounded border border-blue-200 dark:border-blue-800 w-fit">
                                매물번호: ${item.propNumber || item.id}
                            </span>
                            <a href="/news-detail?id=${item.id}" onclick="closeQuickBarModal()" class="font-bold text-xs sm:text-sm text-slate-900 dark:text-white hover:text-blue-600 truncate no-underline">
                                ${item.title}
                            </a>
                        </div>
                        <button type="button" onclick="toggleFavoriteById('${item.id}'); renderQuickBarRecents();" class="p-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 hover:scale-105 active:scale-95 transition-all shadow-xs shrink-0 cursor-pointer" title="${isFav ? '관심 매물 해제' : '관심 매물 등록'}">
                            <span class="material-symbols-outlined text-[19px] ${isFav ? 'text-rose-500' : 'text-slate-400'}" style="font-variation-settings: 'FILL' ${isFav ? 1 : 0};">favorite</span>
                        </button>
                    </div>
                `;
            }).join('')}
        </div>
    `;
}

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

function consultFavoritesKakao() {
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

    // 1. Copy to clipboard immediately
    let copySuccess = false;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(msg);
            copySuccess = true;
        } else {
            const ta = document.createElement('textarea');
            ta.value = msg;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            copySuccess = document.execCommand('copy');
            document.body.removeChild(ta);
        }
    } catch(e) {}

    // 2. Open Kakao in new tab
    const kakaoUrl = 'https://open.kakao.com/o/smt2j0Ri';
    try {
        window.open(kakaoUrl, '_blank');
    } catch(e) {}

    // 3. Immediately switch modal to persistent, step-by-step guidance screen
    showKakaoCopyGuideView(selected, msg);
}
window.consultFavoritesKakao = consultFavoritesKakao;

function showKakaoCopyGuideView(selected, msg) {
    const container = document.getElementById('quickbar-modal-content');
    const footer = document.getElementById('quickbar-fav-footer');
    if (footer) footer.classList.add('hidden'); // hide default footer while guide is shown
    if (!container) return;

    // Escape HTML for safe preview
    const escapedMsg = msg.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    container.innerHTML = `
        <div class="py-1 px-1 flex flex-col gap-3">
            <!-- Large Attention Banner -->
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
                        상담 내용이 복사되었습니다! 🎉
                    </h4>
                    <p class="text-xs text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                        새로 열린 카카오톡 대화창에서 <b>[붙여넣기]</b>만 하시면 아래 내용이 전송됩니다.
                    </p>
                </div>
            </div>

            <!-- Visual 2-Step How-To Cards -->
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

            <!-- Copied Message Preview Box -->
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

            <!-- Action Buttons -->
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

function recopyKakaoMessage() {
    if (!_lastKakaoMsg) return;
    try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(_lastKakaoMsg);
        } else {
            const ta = document.createElement('textarea');
            ta.value = _lastKakaoMsg;
            ta.style.position = 'fixed';
            ta.style.left = '-9999px';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
        }
        showToast('📋 상담 내용이 다시 복사되었습니다! 카톡에 붙여넣기하세요.');
    } catch(e) {}
}
window.recopyKakaoMessage = recopyKakaoMessage;

function openKakaoDirectly() {
    window.open('https://open.kakao.com/o/smt2j0Ri', '_blank');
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

        return {
            itemId: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            postId: String(post.id || ''),
            propNo: String(propNo || ''),
            tradeType: isSale ? 'sale' : 'rent',
            title: cleanTitle,
            address: locLine || post.address || '대구광역시',
            currentFloor: curFloor || '-',
            totalFloor: totFloor || '-',
            floor: floorStr || '-',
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

async function getBriefingData(autoSyncWithPosts = true) {
    let remoteData = null;

    // 1. Try serverless API /api/briefing (zero cache)
    try {
        const res = await fetch('/api/briefing?t=' + Date.now(), { cache: 'no-store' });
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
    '범어네거리': [35.8593, 128.6253], '범어역': [35.8593, 128.6253], '수성구청역': [35.8586, 128.6306],
    '만촌역': [35.8586, 128.6455], '수성시장역': [35.8599, 128.6138], '대구은행역': [35.8608, 128.6042],
    '경대병원역': [35.8624, 128.6001], '반월당역': [35.8658, 128.5933], '중앙로역': [35.8712, 128.5945],
    '동대구역': [35.8778, 128.6285], '신매역': [35.8409, 128.7052], '고산역': [35.8423, 128.6924],
    '대공원역': [35.8427, 128.6788], '범물역': [35.8213, 128.6392], '지산역': [35.8245, 128.6331],
    '수성못역': [35.8318, 128.6225], '황금역': [35.8459, 128.6245], '어린이세상역': [35.8515, 128.6248],
    '감삼역': [35.8517, 128.5467], '두류역': [35.8568, 128.5552], '죽전역': [35.8501, 128.5365],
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
// 🟢 네이버 블로그 상위노출 V5 (C-Rank · D.I.A.+ · 스마트블록 1등 공략 풀-엔진)
// =========================================================================

let _currentNaverBlogPost = null;
let _currentNaverBlogSafetyMode = 'dual_guide'; // 'dual_guide' | 'ready_paste' | 'skeleton'
let _currentNaverBlogRichness = 'rich'; // 'rich' (🔥 1등 공략 풍부형 ~2,200자) | 'standard' (⚡ 표준 브리핑형 ~1,500자)
let _currentNaverBlogLinkMode = 'text'; // 'text' | 'single' | 'none'
let _currentNaverBlogTone = 'field'; // 'field' (친근한 현장 답사형) | 'expert' (전문가 브리핑형)
let _currentNaverBlogVariationSeed = 0;
let _currentNaverBlogSelectedTitleIdx = 0;
let _currentNaverBlogCustomKeyword = '';
let _currentNaverBlogFieldNote = '';
let _currentNaverBlogDisabledTags = new Set();
let _currentNaverBlogCustomTags = [];
let _lastGeneratedBlogData = null;

const DAEGU_GEO_LANDMARKS = [
    { name: '봉산육거리 인근 대로변', shortName: '봉산육거리', lat: 35.8624, lng: 128.5989 },
    { name: '반월당네거리·반월당역 인근', shortName: '반월당역', lat: 35.8653, lng: 128.5934 },
    { name: '계산오거리 인근 대로변', shortName: '계산오거리', lat: 35.8669, lng: 128.5902 },
    { name: '명덕네거리·명덕역 인근', shortName: '명덕역', lat: 35.8576, lng: 128.5913 },
    { name: '건들바위네거리·건들바위역 인근', shortName: '건들바위역', lat: 35.8549, lng: 128.5979 },
    { name: '삼덕네거리·경대병원역 인근', shortName: '경대병원역', lat: 35.8634, lng: 128.6061 },
    { name: '동인네거리 인근 대로변', shortName: '동인네거리', lat: 35.8698, lng: 128.6058 },
    { name: '중앙네거리·중앙로역 인근', shortName: '중앙로역', lat: 35.8708, lng: 128.5950 },
    { name: '대구역네거리·대구역 인근', shortName: '대구역', lat: 35.8760, lng: 128.5960 },
    { name: '대구은행역·수성교 인근 달구벌대로변', shortName: '대구은행역', lat: 35.8599, lng: 128.6146 },
    { name: '수성네거리 인근 달구벌대로변', shortName: '수성네거리', lat: 35.8589, lng: 128.6186 },
    { name: '범어네거리·범어역 인근 달구벌대로변', shortName: '범어역', lat: 35.8588, lng: 128.6256 },
    { name: '수성구청역 인근 달구벌대로변', shortName: '수성구청역', lat: 35.8583, lng: 128.6306 },
    { name: '만촌네거리·만촌역 인근 달구벌대로변', shortName: '만촌역', lat: 35.8576, lng: 128.6382 },
    { name: '담티역 인근 달구벌대로변', shortName: '담티역', lat: 35.8571, lng: 128.6476 },
    { name: '수성알파시티·대공원역 인근', shortName: '수성알파시티', lat: 35.8405, lng: 128.6850 },
    { name: '고산역·시지 인근 달구벌대로변', shortName: '고산역', lat: 35.8415, lng: 128.6980 },
    { name: '신매역·신매광장 인근 달구벌대로변', shortName: '신매역', lat: 35.8403, lng: 128.7058 },
    { name: '사월역 인근 달구벌대로변', shortName: '사월역', lat: 35.8378, lng: 128.7165 },
    { name: '동성학교네거리 인근 대로변', shortName: '동성학교네거리', lat: 35.8550, lng: 128.6138 },
    { name: '수성시장네거리·수성시장역 인근', shortName: '수성시장역', lat: 35.8548, lng: 128.6102 },
    { name: '수성구민운동장역 인근', shortName: '수성구민운동장역', lat: 35.8505, lng: 128.6165 },
    { name: '황금네거리·황금역 인근 동대구로변', shortName: '황금역', lat: 35.8458, lng: 128.6226 },
    { name: '두산오거리 인근 동대구로변', shortName: '두산오거리', lat: 35.8336, lng: 128.6231 },
    { name: '수성못오거리·들안길 인근', shortName: '수성못', lat: 35.8295, lng: 128.6215 },
    { name: '지산네거리·지산역 인근', shortName: '지산역', lat: 35.8256, lng: 128.6331 },
    { name: '범물네거리·범물역 인근', shortName: '범물역', lat: 35.8213, lng: 128.6401 },
    { name: '신천네거리·신천역 인근', shortName: '신천역', lat: 35.8722, lng: 128.6175 },
    { name: '동대구역네거리·동대구역 인근', shortName: '동대구역', lat: 35.8778, lng: 128.6285 },
    { name: '큰고개오거리·아양교역 인근', shortName: '아양교역', lat: 35.8855, lng: 128.6365 },
    { name: '율하역·율하네거리 인근', shortName: '율하역', lat: 35.8662, lng: 128.6930 },
    { name: '안심역·신서혁신도시 인근', shortName: '안심역', lat: 35.8700, lng: 128.7325 },
    { name: '두류네거리·두류역 인근 달구벌대로변', shortName: '두류역', lat: 35.8576, lng: 128.5562 },
    { name: '감삼네거리·감삼역 인근 달구벌대로변', shortName: '감삼역', lat: 35.8549, lng: 128.5488 },
    { name: '죽전네거리·죽전역 인근 달구벌대로변', shortName: '죽전역', lat: 35.8531, lng: 128.5378 },
    { name: '용산역 인근', shortName: '용산역', lat: 35.8515, lng: 128.5260 },
    { name: '성서산업단지역 인근', shortName: '성서산업단지역', lat: 35.8513, lng: 128.5045 },
    { name: '계명대역 인근 달구벌대로변', shortName: '계명대역', lat: 35.8520, lng: 128.4870 },
    { name: '다사역·세천지구 인근', shortName: '다사역', lat: 35.8685, lng: 128.4580 },
    { name: '본리네거리 인근 대로변', shortName: '본리네거리', lat: 35.8388, lng: 128.5380 },
    { name: '상인네거리·상인역 인근 월배로변', shortName: '상인역', lat: 35.8188, lng: 128.5376 },
    { name: '월배역 인근 월배로변', shortName: '월배역', lat: 35.8135, lng: 128.5322 },
    { name: '진천네거리·진천역 인근', shortName: '진천역', lat: 35.8080, lng: 128.5265 },
    { name: '대곡역 인근', shortName: '대곡역', lat: 35.8015, lng: 128.5135 },
    { name: '성당네거리·서부정류장역 인근', shortName: '서부정류장역', lat: 35.8371, lng: 128.5582 },
    { name: '송현역 인근 월배로변', shortName: '송현역', lat: 35.8315, lng: 128.5512 },
    { name: '월촌역 인근 월배로변', shortName: '월촌역', lat: 35.8255, lng: 128.5440 },
    { name: '안지랑네거리·안지랑역 인근 대명로변', shortName: '안지랑역', lat: 35.8398, lng: 128.5735 },
    { name: '앞산네거리·현충로역 인근 대명로변', shortName: '현충로역', lat: 35.8430, lng: 128.5815 },
    { name: '영대병원네거리·영대병원역 인근', shortName: '영대병원역', lat: 35.8476, lng: 128.5870 },
    { name: '교대역·명덕로 인근', shortName: '교대역', lat: 35.8525, lng: 128.5900 },
    { name: '대명역 인근 대명로변', shortName: '대명역', lat: 35.8390, lng: 128.5655 },
    { name: '봉덕네거리 인근 대로변', shortName: '봉덕네거리', lat: 35.8422, lng: 128.5985 },
    { name: '반고개역 인근 달구벌대로변', shortName: '반고개역', lat: 35.8625, lng: 128.5715 },
    { name: '내당네거리·내당역 인근 달구벌대로변', shortName: '내당역', lat: 35.8602, lng: 128.5635 },
    { name: '청라언덕역·신남네거리 인근 달구벌대로변', shortName: '청라언덕역', lat: 35.8655, lng: 128.5815 },
    { name: '서문시장역 인근 대로변', shortName: '서문시장역', lat: 35.8691, lng: 128.5818 },
    { name: '달성네거리·달성공원역 인근', shortName: '달성공원역', lat: 35.8732, lng: 128.5800 },
    { name: '태평네거리 인근 태평로변', shortName: '태평네거리', lat: 35.8768, lng: 128.5872 },
    { name: '북구청네거리·북구청역 인근', shortName: '북구청역', lat: 35.8842, lng: 128.5825 },
    { name: '원대오거리·원대역 인근', shortName: '원대오거리', lat: 35.8810, lng: 128.5735 },
    { name: '만평네거리·만평역 인근', shortName: '만평역', lat: 35.8880, lng: 128.5625 },
    { name: '침산네거리 인근 침산로변', shortName: '침산네거리', lat: 35.8895, lng: 128.5915 },
    { name: '복현오거리 인근 대로변', shortName: '복현오거리', lat: 35.8955, lng: 128.6205 },
    { name: '칠성시장역 인근 대로변', shortName: '칠성시장역', lat: 35.8762, lng: 128.6062 },
    { name: '태전네거리·태전역 인근 칠곡중앙대로변', shortName: '태전역', lat: 35.9255, lng: 128.5480 },
    { name: '칠곡네거리·구암역 인근', shortName: '구암역', lat: 35.9365, lng: 128.5555 },
    { name: '팔거역·동천역(칠곡3지구) 인근', shortName: '팔거역', lat: 35.9435, lng: 128.5615 },
    { name: '정평역 인근 달구벌대로변', shortName: '정평역', lat: 35.8342, lng: 128.7185 },
    { name: '펜타힐즈·중산·옥산 상권 인근', shortName: '펜타힐즈', lat: 35.8260, lng: 128.7240 },
    { name: '임당역·임당네거리 인근', shortName: '임당역', lat: 35.8315, lng: 128.7325 },
    { name: '영남대역 인근 대학로변', shortName: '영남대역', lat: 35.8285, lng: 128.7495 }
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
    // Use coordinate landmark if within 950m of a known Daegu intersection or station
    if (best && best.distanceMeters <= 950) {
        return best;
    }
    return null;
}

// =========================================================================
// 🏘️ 대구·경산 45+ 동네별 실무 상권·입지 인사이트 DB (D.I.A.+ 정보 깊이 핵심)
// =========================================================================
const DAEGU_DISTRICT_INSIGHTS = {
    '범어동': '수성구 범어동은 대구 법원·검찰청과 대형 금융기관, 입시 학원가, 고급 주상복합이 집약된 대구 대표 프리미엄 오피스·메디컬 벨트입니다. 달구벌대로와 동대구로가 교차하는 중심축이라 브랜드 신뢰도와 직원 출퇴근 만족도가 대구 최상위권으로 평가받습니다.',
    '만촌동': '수성구 만촌동은 달구벌대로 2호선 역세권 라인과 수성구 핵심 학군·대단지 아파트 배후를 동시에 품은 안정적인 상권입니다. 학원·병의원·법인 사무실 수요가 사계절 꾸준히 이어져 공실 방어력이 매우 높은 구역으로 꼽힙니다.',
    '수성동': '수성구 수성동은 2호선 대구은행역과 3호선 수성시장역을 양축으로 신천대로·달구벌대로 진입이 탁월한 도심 인접 수성구 관문 상권입니다. 대단지 아파트 배후와 금융·업무 수요가 고루 섞여 실사용 만족도가 높습니다.',
    '황금동': '수성구 황금동은 동대구로 대로변과 3호선 황금역·어린이세상역 라인을 중심으로 고급 주거지와 메디컬·오피스 수요가 탄탄한 지역입니다. 수성구 중심부에서 남쪽·서쪽으로 이동하기 편리해 외근이 많은 업종에서도 선호도가 높습니다.',
    '두산동': '수성구 두산동은 수성못과 들안길 외식 상권, 동대구로 오피스·메디컬 라인이 어우러져 주중 직장인 수요와 주말 가족·나들이 유동인구가 모두 활발합니다. 주차 여건과 가시성을 갖춘 매물은 회전율이 빠른 핵심 입지입니다.',
    '중동': '수성구 중동은 신천동로·희망로·청수로가 교차해 대구 전역으로 뻗어나가는 차량 동선이 우수하며, 효성병원과 수성보건소·아파트 밀집 배후를 갖춘 생활밀착형 알짜 상권입니다.',
    '상동': '수성구 상동은 들안길 먹거리 타운과 신천변·수성못 생활권에 맞닿아 있어 목적형 외식 방문객과 지역 고정 단골층이 두터운 곳입니다. 넓은 도로변과 주차 편의가 확보된 매물은 업종 전환이 수월합니다.',
    '지산동': '수성구 지산동은 3호선 지산역·수성못역 생활권과 대규모 아파트 단지, 목련시장 상권이 형성되어 있어 꾸준한 생활 소비와 학원·병의원·근린상가 수요가 안정적으로 유지되는 지역입니다.',
    '범물동': '수성구 범물동은 3호선 범물역·용지역 일대 대규모 주거 단지를 배후로 고정 생활 수요가 탄탄하며, 근린생활·메디컬·교육 업종의 단골 확보에 유리한 상권입니다.',
    '대흥동': '수성구 대흥동(수성알파시티)은 대구 유일의 ICT·소프트웨어·지식산업 집적 스마트시티 상권으로, 신축급 쾌적한 건물 컨디션과 넓은 도로·주차 인프라 덕분에 IT기업·법인 지사·연구개발 오피스 입주 선호도가 가파르게 상승 중인 핵심 지역입니다.',
    '시지동': '수성구 시지동은 2호선 고산역·신매역 달구벌대로 축과 대규모 아파트 배후, 경산 생활권 유입까지 겹쳐 수성구 동부권 최대 생활·학원·메디컬 상권을 형성하고 있습니다.',
    '신매동': '수성구 신매동은 2호선 신매역과 신매광장을 중심으로 학원가·병원·외식·오피스 수요가 밀집된 수성구 동부 핵심 거점으로, 도보 유동인구와 대중교통 접근성이 뛰어납니다.',
    '매호동': '수성구 매호동은 달구벌대로와 2호선 신매역·고산역 인접 입지로 수성구와 경산권을 동시에 아우르는 광역 접근성이 돋보이며 사옥·근린상가 수요가 꾸준합니다.',
    '노변동': '수성구 노변동은 2호선 신매역·고산역 사이 달구벌대로변과 대구스타디움·알파시티 생활권에 맞닿아 차량 진출입과 주차 인프라가 우수한 업무·상업 구역입니다.',
    '동인동': '대구 중구 동인동은 대구시청 동인청사와 국채보상로·신천대로를 끼고 있어 관공서·법인·세무·회계·디자인 등 업무시설 집적도가 높은 도심 오피스 핵심지입니다.',
    '삼덕동': '대구 중구 삼덕동은 2호선 경대병원역과 동성로·삼덕동 카페거리 상권이 연결되어 젊은 유동인구와 메디컬·뷰티·스튜디오·오피스 수요가 활발하게 공존하는 트렌디한 도심 입지입니다.',
    '봉산동': '대구 중구 봉산동은 반월당역과 봉산육거리·달구벌대로 중심에 자리해 1·2호선 더블역세권 접근성과 대외 기업 인지도를 동시에 챙길 수 있는 대표 오피스·학원 상권입니다.',
    '대봉동': '대구 중구 대봉동은 2호선 경대병원역·3호선 건들바위역과 김광석길·웨딩거리 상권이 어우러져 카페·외식·웨딩·뷰티·스튜디오 및 중대형 사무실 수요가 꾸준히 이어집니다.',
    '덕산동': '대구 중구 덕산동은 대구 지하철 1·2호선 환승 거점인 반월당역과 동성로 메인 상권을 바로 끼고 있어 대구 전 지역에서 직원과 손님이 모이기 가장 좋은 최상급 교통 요충지입니다.',
    '남산동': '대구 중구 남산동은 반월당역·명덕역·청라언덕역·남산역 등 1·2·3호선 멀티역세권과 대단지 신축 아파트 입주가 맞물리며 생활밀착 상가와 오피스 수요가 크게 늘고 있는 지역입니다.',
    '공평동': '대구 중구 공평동은 2.28기념중앙공원과 동성로·공평네거리 핵심 도심에 위치해 집객력과 브랜드 홍보 효과가 뛰어나며, 1·2호선 이용이 모두 편리합니다.',
    '수동': '대구 중구 수동은 1호선 중앙로역과 국채보상로·서성로 일대 전통 업무·상업 지구로, 합리적인 임대료 대비 도심 접근성이 우수해 실속형 오피스·상가로 인기가 높습니다.',
    '두류동': '달서구 두류동은 2호선 두류역·감삼역·내당역 달구벌대로 라인과 두류공원·대단지 주거 배후를 품고 있어 서부권 오피스·병의원·학원 수요가 매우 활발한 핵심 상권입니다.',
    '죽전동': '달서구 죽전동은 2호선 죽전역과 달구벌대로·와룡로가 교차하는 달서구 신흥 고급 주상복합·메디컬 중심지로, 신축 빌딩 컨디션과 구매력 높은 배후 세대가 강점입니다.',
    '감삼동': '달서구 감삼동은 2호선 감삼역 일대 달구벌대로변을 따라 대규모 주상복합 단지가 밀집하면서 학원·병의원·오피스·생활 상권이 빠르게 확장 중인 성장 입지입니다.',
    '상인동': '달서구 상인동은 1호선 상인역과 월배로·롯데백화점 상인점을 축으로 달서구 남부 최대 상권과 탄탄한 주거 배후를 형성하고 있어 집객력이 검증된 지역입니다.',
    '월성동': '달서구 월성동은 신월성 대단지 아파트와 학원가·외식·체육시설 수요가 탄탄하게 받쳐주는 젊은 가족 중심 상권으로, 생활밀착형 업종의 안정성이 높습니다.',
    '진천동': '달서구 진천동은 1호선 진천역과 월배로 대로변, 대규모 아파트 단지를 끼고 있어 상인~대곡 생활권의 유동인구와 배후 수요가 꾸준히 유지됩니다.',
    '유천동': '달서구 유천동은 1호선 대곡역과 유천IC·테크노폴리스로 진입 관문에 위치해 달성군·월배권 광역 차량 접근성이 뛰어나며 신축 주거 배후가 탄탄합니다.',
    '대곡동': '달서구 대곡동은 수목원 생활권과 대규모 주거 단지를 끼고 있어 가족 외식·대형 식당·근린생활시설 수요가 꾸준하며 여유로운 주차 여건을 확보하기 좋은 구역입니다.',
    '이곡동': '달서구 이곡동은 2호선 이곡역·성서이마트 사거리와 성서산업단지 배후를 동시에 품고 있어 직장인 점심·저녁 수요와 지역 상권 유동인구가 모두 풍부합니다.',
    '신당동': '달서구 신당동은 2호선 계명대역과 계명대학교 성서캠퍼스·성서공단 수요가 맞물려 대학가 젊은 소비층과 상가·업무 수요가 연중 활발한 지역입니다.',
    '본동': '달서구 본동은 본리네거리·월배로·구마로 진입이 수월하고 아파트 밀집 배후와 메디컬·사무실 수요가 안정적으로 형성된 달서구 중심 생활권입니다.',
    '도원동': '달서구 도원동은 월광수변공원과 대단지 아파트 주거 배후가 잘 형성되어 있어 운동시설·학원·생활 근린 업종의 지역 단골 확보에 유리합니다.',
    '신천동': '대구 동구 신천동은 KTX 동대구역·복합환승센터·신세계백화점과 1호선 신천역·동대구역을 품은 대구 최대 광역 교통 허브로, 타 지역 출장이 잦은 법인 지사와 대형 오피스 선호도가 최고 수준입니다.',
    '효목동': '대구 동구 효목동은 동대구역 생활권과 동촌유원지·아양교·화랑로 교통축이 이어져 광역 이동과 사옥·근린상가 활용도가 뛰어난 구역입니다.',
    '봉무동': '대구 동구 봉무동은 이시아폴리스 산업·주거 복합단지와 팔공IC·대구공항 접근성이 우수해 쾌적한 업무 환경과 합리적인 임대료를 찾는 기업들의 선호도가 높습니다.',
    '신서동': '대구 동구 신서동은 1호선 안심역과 대구신서혁신도시(공공기관 밀집)·첨단의료복합단지 배후를 갖춘 동부권 대표 성장 상권입니다.',
    '대림동': '대구 동구 대림동은 1호선 대구한의대학교병원역 개통과 혁신도시·안심 생활권 확장에 따라 교통 접근성과 물류·제조·근린 업무 활용도가 높아지고 있습니다.',
    '용수동': '대구 동구 용수동은 팔공산 동화지구 대표 나들이·외식 상권으로, 주말 및 사계절 방문객을 겨냥한 대형 카페·식당·단독 건물 투자 가치가 돋보입니다.',
    '내당동': '대구 서구 내당동은 2호선 반고개역·내당역·두류역 달구벌대로변을 따라 중구·달서구와 맞닿아 있어 접근성이 탁월하며, 합리적인 임대료로 넓은 면적을 쓰려는 사무실·상가 수요가 많습니다.',
    '비산동': '대구 서구 비산동은 서부시장·달서로·서대구로 중심 생활권으로 오랜 단골 상권과 대규모 재개발 주거 배후가 어우러져 음식점·판매점·근린상가 수요가 꾸준합니다.',
    '평리동': '대구 서구 평리동은 서구청 행정타운과 평리재정비촉진지구 대규모 신축 아파트 입주가 이어지면서 신규 생활·외식·메디컬 상권으로 빠르게 활력을 얻고 있습니다.',
    '중리동': '대구 서구 중리동은 서대구IC·신천대로·서대구역 접근성이 뛰어난 산업·비즈니스 요충지로, 지식산업센터·공장·물류·제조 겸용 사무실 수요가 탄탄합니다.',
    '대명동': '대구 남구 대명동은 1호선 교대역·영대병원역·현충로역·안지랑역·대명역과 계명대 대명캠퍼스·앞산 상권을 품어 도심 접근성과 가성비 높은 상가·수익형 건물 수요가 두텁습니다.',
    '봉덕동': '대구 남구 봉덕동은 신천대로·앞산순환도로 진입이 편리하고 대단지 신축 아파트(앞산힐스테이트 등) 입주와 봉덕시장 상권이 맞물려 생활·외식·오피스 수요가 꾸준히 증가하고 있습니다.',
    '칠성동': '대구 북구 칠성동은 1호선 대구역·칠성시장역과 태평로·신천대로가 만나는 도심 북측 관문으로, 대단지 주상복합 입주와 중심상업지역 개발 기대감이 높은 입지입니다.',
    '산격동': '대구 북구 산격동은 엑스코(EXCO)·유통단지·경북대학교·대구시청 산격청사 배후를 품고 있어 법인 사무실과 전시·유통 관련 업무시설 수요가 꾸준합니다.',
    '침산동': '대구 북구 침산동은 삼성창조캠퍼스와 침산네거리·대단지 아파트·오피스텔이 밀집한 북구 대표 중심 상권으로, 업무·외식·생활 인프라가 고루 발달해 있습니다.',
    '복현동': '대구 북구 복현동은 복현오거리 교통 요충지와 경북대학교·영진전문대 배후, 대규모 아파트 재건축 입주 수요가 겹쳐 외식·프랜차이즈·근린상가 회전이 활발합니다.',
    '세천리': '달성군 다사읍 세천리는 성서5차 첨단산업단지와 세천지구 대규모 아파트 주거단지가 맞닿아 있어 직장인·가족 단위 상권과 사옥·수익형 건물 투자 수요가 탄탄합니다.',
    '다사읍': '달성군 다사읍은 2호선 대실역·다사역과 죽곡·세천 대단지 배후, 성서공단 인접 입지로 젊은 인구 유입과 근린상가·건물 수요가 꾸준한 서부 성장 축입니다.',
    '옥산동': '경산시 옥산동은 대구 수성구 시지 생활권과 맞닿은 옥산2지구·펜타힐즈 인접 상권으로, 대단지 배후와 넓은 도로·주차 여건 덕분에 대구·경산 고객이 함께 찾는 인기 외식·상업 구역입니다.',
    '중산동': '경산시 중산동은 수성구와 경계를 접한 펜타힐즈 대규모 브랜드 아파트 타운으로, 구매력 높은 젊은 가족층과 세련된 카페·식당·메디컬 수요가 매우 활발합니다.',
    '정평동': '경산시 정평동은 대구 지하철 2호선 정평역 초역세권과 달구벌대로 연장선(대학로)을 끼고 있어 대구 수성구와 5분 생활권으로 연결되는 알짜 역세권 상권입니다.',
    '중방동': '경산시 중방동은 2호선 임당역·경산시청·임당네거리 중심 상권으로, 경산 도심 행정·금융·외식 수요와 대학가 유동인구가 고루 모이는 핵심 입지입니다.',
    '사정동': '경산시 사정동은 경산역과 남천변 라인을 따라 접근성과 주차 여건이 좋아 지역 단골 중심의 대형 음식점·근린상가 운영에 유리한 구역입니다.'
};

const DAEGU_GU_FALLBACK_INSIGHTS = {
    '수성구': '대구 수성구는 교육·금융·메디컬·비즈니스 인프라가 가장 탄탄한 대구 핵심 권역으로, 브랜드 가치와 안정적인 배후 수요 덕분에 실입주와 수익형 투자 모두 선호도가 높습니다.',
    '중구': '대구 중구는 지하철 1·2·3호선이 교차하는 대구 교통·상업의 심장부로, 대구 전역에서 직원과 고객이 모이기 가장 수월한 최상급 접근성을 자랑합니다.',
    '달서구': '대구 달서구는 대구 최대 인구 밀집 주거지와 성서산업단지·달구벌대로·월배로 상권을 품어 생활밀착형 상가와 실속형 오피스 수요가 연중 탄탄합니다.',
    '동구': '대구 동구는 KTX 동대구역·대구국제공항·혁신도시·팔공산 권역을 아우르는 광역 교통 관문으로, 기업 지사와 프랜차이즈·사옥 수요가 꾸준히 늘고 있습니다.',
    '서구': '대구 서구는 달구벌대로와 서대구역·서대구IC 교통망, 대규모 주거 재개발이 맞물리며 합리적인 임대 조건과 향후 상권 확장성이 돋보이는 권역입니다.',
    '남구': '대구 남구는 도심과 수성구·달서구 사이에 위치해 이동 동선이 짧고, 앞산·대학가·대단지 신축 아파트 입주로 상권 활력이 높아지고 있습니다.',
    '북구': '대구 북구는 대구역·칠곡·침산·엑스코·경북대 권역을 중심으로 업무·유통·주거 수요가 고루 형성되어 가성비 좋은 사업장을 찾기 좋은 지역입니다.',
    '달성군': '대구 달성군은 산업단지와 신도시급 주거지(다사·화원·테크노폴리스)가 함께 성장하며 넓은 주차장과 대형 평수·수익형 건물 투자 매력이 높습니다.',
    '경산시': '경북 경산시는 대구 지하철 2호선과 수성구 생활권이 그대로 이어지는 광역 생활권으로, 대구 대비 합리적인 조건에 쾌적한 상권·주차 여건을 확보할 수 있는 장점이 큽니다.'
};

function parseKoreanWonToMan(rawStr) {
    const s = String(rawStr || '')
        .replace(/\(.*?\)/g, '')
        .replace(/부가세\s*(?:별도|포함)?/g, '')
        .replace(/,/g, '')
        .trim();
    if (!s || /^(없음|무|무권리|0|0원|문의|협의|별도|-|x)$/i.test(s)) return 0;
    // Match patterns like "1억5000만", "1억 5천", "12억5천만", "523.5만원", "5천만원", "380만"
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

function extractNaverBlogSpecs(post) {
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

    // CRITICAL: Strip out '🏬주요중개 이력🏬' and '🏬개업공인중개사 정보🏬' BEFORE parsing property specs or location!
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
        const mDongFallback = `${post.address || ''} ${title}`.match(/([가-힣]{2,6}(?:동[0-9]*가?|읍|면|리))/);
        dong = mDongFallback ? mDongFallback[1] : '';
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

    const trade = (/매매/.test(title) || Boolean(salePrice)) ? '매매' : '임대';

    const isFood = /식당|음식점|고기집|카페|베이커리|브런치|주점|호프|치킨|분식|밀키트|요식업/.test(title);
    const isMedical = /병원|의원|한의원|치과|내과|피부과|약국|물리치료|클리닉/.test(title);
    const isEdu = /학원|교습소|공부방|독서실|스터디카페/.test(title);
    const isBeautyFit = /뷰티샵|미용실|네일|피부관리|에스테틱|필라테스|PT샵|헬스|운동시설|체육시설|공방|플랜트샵|연습실/.test(title);
    const isOfficeTitle = /사무실|오피스|사옥/.test(title);
    const isFactoryTitle = /공장|창고|지식산업센터/.test(title);

    let mainType = '상가';
    let archetype = 'retail';
    if (trade === '매매') {
        archetype = 'sale';
        if (/상가주택/.test(title)) mainType = '상가주택';
        else if (/꼬마빌딩|빌딩\s*매매|주차장빌딩/.test(title)) mainType = '꼬마빌딩';
        else if (/건물\s*매매|상가건물|통상가|통건물|사옥|신축부지/.test(title)) mainType = '상가건물';
        else if (isFactoryTitle) mainType = '지식산업센터·공장';
        else mainType = '상가';
    } else if (isFood) {
        archetype = 'food';
        mainType = /카페|브런치/.test(title) && !/식당|음식점/.test(title) ? '카페 상가' : '식당 상가';
    } else if (isMedical) {
        archetype = 'medical_edu';
        mainType = '병의원 상가';
    } else if (isEdu) {
        archetype = 'medical_edu';
        mainType = '학원 상가';
    } else if (isBeautyFit && !isOfficeTitle) {
        archetype = 'medical_edu';
        mainType = '뷰티·상가';
    } else if (isOfficeTitle) {
        archetype = 'office';
        mainType = '사무실';
    } else if (isFactoryTitle) {
        archetype = 'retail';
        mainType = '공장·창고';
    } else if (/상가/.test(title)) {
        archetype = 'retail';
        mainType = '상가';
    } else if (/사무실/.test(rawContent)) {
        archetype = 'office';
        mainType = '사무실';
    }

    const shortTypeWord = mainType.includes('사무실') ? '사무실'
        : (mainType.includes('꼬마빌딩') ? '꼬마빌딩'
        : (mainType.includes('상가주택') ? '상가주택'
        : (mainType.includes('건물') ? '건물'
        : (mainType.includes('식당') ? '식당 상가'
        : (mainType.includes('카페') ? '카페 상가'
        : (mainType.includes('병의원') ? '병의원'
        : (mainType.includes('학원') ? '학원'
        : '상가')))))));

    let propInfoSection = rawContent;
    const infoHeaderMatch = rawContent.match(/🏢?\s*매물\s*정보\s*🏢?/);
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
    const totalFloorAreaRaw = getInfoField(/연면적\s*:\s*([^\n]+)/i);
    const genericAreaRaw = getInfoField(/(?:^|\n)\s*(?:✅\s*)?(?:면적|평수)\s*:\s*([^\n]+)/i);

    const supplyAreaSpec = parseAreaSpec(supplyAreaRaw || contractAreaRaw);
    const exclusiveAreaSpec = parseAreaSpec(exclusiveAreaRaw);
    const landAreaSpec = parseAreaSpec(landAreaRaw);
    const totalFloorAreaSpec = parseAreaSpec(totalFloorAreaRaw);
    const genericAreaSpec = parseAreaSpec(genericAreaRaw);

    const primaryAreaSpec = exclusiveAreaSpec.raw
        ? exclusiveAreaSpec
        : (totalFloorAreaSpec.raw ? totalFloorAreaSpec : (genericAreaSpec.raw ? genericAreaSpec : (supplyAreaSpec.raw ? supplyAreaSpec : landAreaSpec)));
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
            if (/^(위치|소재지|보증금|월세|매매가|관리비|공용관리비|개별관리비|권리금|전용면적|공급면적|면적|해당\s*층|총\s*층|층수|방\s*수|욕실\s*수|엘리베이터|중개대상물|거래형태|주차|용도|방향|입주|사용승인일|화장실|매물번호|추천\s*업종)\s*:/.test(line)) return false;
            return true;
        });

    const coordLandmark = findNearestDaeguLandmarkByCoords(post.coordinates);
    const bldgMatch = title.match(/([가-힣A-Za-z0-9]{2,14}(?:타워[A-Za-z0-9]*|빌딩|스퀘어|메디타워|센트레빌|디센터))/);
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
        '효성병원', '수성보건소', '성서이마트', '동화지구', '서구청', '신서혁신도시', '통신골목', '2.28공원'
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
    if (trade === '매매' && yieldRate) highlights.push(`수익률 ${yieldRate}`);
    if (isNoKeyMoney && trade === '임대') highlights.push('무권리');
    if (/인테리어|시설완비|시설 완비|올수리/.test(fullText)) highlights.push('인테리어 완비');
    if (/초역세권|역세권/.test(titleAndFeaturesText) || stationInTitleOrFeat) highlights.push('역세권');
    if (fixedParkInfo) highlights.push(fixedParkInfo);
    else if (/주차편리|주차 편리|주차완비|주차 매우/.test(titleAndFeaturesText)) highlights.push('주차 편리');
    if (/코너/.test(titleAndFeaturesText)) highlights.push('코너 가시성');
    if (/명도가능|명도 가능/.test(titleAndFeaturesText)) highlights.push('명도 가능');
    if (/렌트프리/.test(titleAndFeaturesText)) highlights.push('렌트프리 협의');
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
        trade,
        mainType,
        shortTypeWord,
        archetype,
        deposit,
        rent,
        salePrice,
        yieldRate,
        yieldRateNum,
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
        totalFloorAreaRaw,
        supplyAreaSpec,
        exclusiveAreaSpec,
        landAreaSpec,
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
    const depMan = parseKoreanWonToMan(sp.deposit);
    const rentMan = parseKoreanWonToMan(sp.rent);
    const maintMan = parseKoreanWonToMan(sp.maintFee);
    const saleMan = parseKoreanWonToMan(sp.salePrice);

    const exP = sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0 ? sp.exclusiveAreaSpec.pyeong : 0;
    const supP = sp.supplyAreaSpec && sp.supplyAreaSpec.pyeong > 0 ? sp.supplyAreaSpec.pyeong : 0;
    const refPyeong = exP > 0 ? exP : (sp.pyeongNum > 0 ? sp.pyeongNum : 0);
    const areaKindLabel = exP > 0 ? '전용면적' : '면적';

    const bullets = [];
    let exclusiveRatio = 0;
    if (exP > 0 && supP > exP) {
        exclusiveRatio = Math.round((exP / supP) * 100);
        if (exclusiveRatio >= 35 && exclusiveRatio <= 98) {
            bullets.push(`전용률 약 ${exclusiveRatio}% (공급 ${supP}평 중 실사용 전용 ${exP}평) — ${exclusiveRatio >= 65 ? '실사용 공간 효율이 매우 뛰어난 구조입니다.' : '공용부·주차·복도 관리가 쾌적한 건물 구조입니다.'}`);
        }
    }

    if (sp.trade === '매매') {
        if (saleMan > 0) {
            bullets.push(`매매가 기준 : ${sp.salePrice}`);
            const baseP = (sp.landAreaSpec && sp.landAreaSpec.pyeong > 0) ? sp.landAreaSpec.pyeong : refPyeong;
            const baseLabel = (sp.landAreaSpec && sp.landAreaSpec.pyeong > 0) ? '대지 평당' : `${areaKindLabel} 평당`;
            if (baseP >= 5) {
                const perP = Math.round((saleMan / baseP) * 10) / 10;
                if (perP >= 50 && perP <= 50000) {
                    bullets.push(`단가 환산 : ${baseLabel} 약 ${formatManKorean(perP)} 수준`);
                }
            }
            if (sp.yieldRateNum > 0 && sp.yieldRateNum <= 20) {
                const estAnnualMan = Math.round(saleMan * (sp.yieldRateNum / 100));
                bullets.push(`수익성 참고 : 안내 수익률 ${sp.yieldRate} 적용 시 연 약 ${formatManKorean(estAnnualMan)} 규모 임대 수익 기대 (세부 임대차·대출 조건은 현장 브리핑)`);
            }
        }
    } else {
        if (rentMan > 0 && refPyeong >= 3) {
            const rentPerP = Math.round((rentMan / refPyeong) * 10) / 10;
            if (rentPerP >= 0.5 && rentPerP <= 100) {
                bullets.push(`평당 월세 환산 : ${areaKindLabel} ${refPyeong}평 기준 평당 약 ${rentPerP.toLocaleString()}만원`);
            }
        }
        if (rentMan > 0) {
            const totalFixed = Math.round((rentMan + maintMan) * 10) / 10;
            bullets.push(`월 고정비 요약 : 월세 ${formatManKorean(rentMan)}${maintMan > 0 ? ` + 공용관리비 ${formatManKorean(maintMan)} = 합계 약 ${formatManKorean(totalFixed)}` : ' (공용관리비 별도 확인 또는 없음)'} / 개별관리비(전기·수도·냉난방)는 사용한 만큼 실비정산`);
        } else if (sp.deposit || sp.rent) {
            bullets.push(`임대 조건 요약 : 보증금 ${sp.deposit || '협의'} / 월세 ${sp.rent || '협의'} (개별관리비 실비정산)`);
        }
        if (depMan > 0) {
            bullets.push(`초기 입주 자금 : 보증금 ${formatManKorean(depMan)}${sp.isNoKeyMoney ? ' (권리금 없는 무권리 조건이라 초기 시설비·창업 자금 부담 대폭 절감)' : ` / 권리금(${sp.keyMoney})`}`);
        }
    }

    return { bullets, depMan, rentMan, maintMan, saleMan, exclusiveRatio };
}

function buildNaverBlogSpaceLayout(sp) {
    const p = sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0 ? sp.exclusiveAreaSpec.pyeong : (sp.pyeongNum || 0);
    if (sp.archetype === 'sale') {
        return /사옥/.test(sp.title)
            ? `상층부 또는 메인 층을 대표님 사옥·직영 공간으로 활용하고, 나머지 층은 근린생활·오피스 임대로 운영해 월 고정 임대료 절감과 안정적 현금흐름을 동시에 노리기 좋은 구성입니다.`
            : `1층은 가시성을 살린 생활밀착 근린 업종, 상층부는 공실 위험이 적은 병의원·학원·법인 사무실 구성으로 수익성과 자산 방어력을 함께 가져가기에 유리한 규모입니다.`;
    }
    if (sp.archetype === 'food') {
        if (p >= 55) return `약 ${Math.round(p)}평 대형 평수라 메인 주방·보조주방을 넉넉히 빼고도 단체 룸 2~3개와 4인 테이블 14~18개(60석 이상)를 쾌적하게 배치해 회식·가족 외식 매출을 극대화할 수 있습니다.`;
        if (p >= 28) return `약 ${Math.round(p)}평 규모로 주방·준비실(약 7~9평)을 분리하고도 홀에 4인 테이블 8~11개(32~44석)와 대기·포장 동선을 여유 있게 구성하기 딱 좋은 알짜 매장입니다.`;
        return `실속 있는 평수 구성이라 1~2인 운영이나 배달·포장 병행 매장으로 인건비 효율을 높이고, 전면 간판·테이크아웃 동선을 살리기에 최적화되어 있습니다.`;
    }
    if (sp.archetype === 'medical_edu') {
        if (/병원|의원|한의원|치과|내과|클리닉/.test(sp.title)) {
            return p >= 50
                ? `접수·대기홀을 넓게 확보하고 원장실·진료실 2~3곳, 처치실·상담실·물리치료실까지 동선 꼬임 없이 분리 배치하기 좋은 중대형 메디컬 레이아웃입니다.`
                : `안내 데스크와 아늑한 대기 공간, 원장실·진료실·상담실을 효율적으로 구획해 개원 초기 인테리어 비용을 합리적으로 맞추기 좋은 면적입니다.`;
        }
        if (/학원|교습소/.test(sp.title)) {
            return p >= 40
                ? `인포데스크·상담실과 별도로 대형·중형 강의실 3~5개 및 자습 공간을 깔끔하게 분리해 수강생 동선을 안전하게 관리하기 좋은 규모입니다.`
                : `상담실 1곳과 집중형 강의실 2~3개를 알차게 구성해 소수정예·맞춤형 학원이나 교습소로 운영 효율을 높이기 좋은 공간입니다.`;
        }
        return `고객 대기 존과 프라이빗 시술·레슨 룸을 자연스럽게 분리해 고객 만족도와 재방문율을 높이기 좋은 내부 동선입니다.`;
    }
    if (sp.archetype === 'office') {
        if (p >= 80) return `전용 ${Math.round(p)}평급 대형 오피스라 대표실·임원실 2곳, 12인 대회의실, 부서별 오픈 업무존(30~45석)과 직원 라운지·탕비실까지 한 층에서 원스톱으로 구성하기 좋습니다.`;
        if (p >= 45) return `약 ${Math.round(p)}평 중대형 규모로 임원실·회의실(8~10인)을 별도 구획하고도 일반 업무석 16~25석과 수납·탕비 공간을 여유롭게 배치할 수 있습니다.`;
        if (p >= 25) return `약 ${Math.round(p)}평 실속 중형 평수라 대표실(또는 6~8인 회의실) 1곳과 직원 업무석 8~14석, 탕비 공간을 답답함 없이 배치하기 가장 이상적인 사이즈입니다.`;
        return `소규모 법인 지사·스타트업·1~6인 전문직 사무실로 책상 4~7석과 미팅 테이블을 쾌적하게 놓고 고정비 부담을 최소화하기 좋은 공간입니다.`;
    }
    return `면적 약 ${p > 0 ? Math.round(p) : '적정'}평 규모로 고객 동선과 상품 진열·상담 공간을 반듯하게 분리해 업종 특성에 맞게 바로 세팅하기 좋습니다.`;
}

function buildNaverBlogBrokerChecklist(sp) {
    if (sp.archetype === 'sale') {
        return [
            `건축물대장 용도 및 위반건축물 여부 확인 : 현재 표시 용도(${sp.usage})와 실제 현황이 일치하는지, 증축·용도변경 이력이 없는지 반드시 사전 검토해야 합니다.`,
            `임대차 현황 및 수익률 실사 : 현 임차인별 보증금·월세·만기일·관리비 정산 내역을 임대차계약서 원본으로 대조해 실제 순수익률을 확인하는 것이 핵심입니다.`,
            `대출 한도 및 명도·리모델링 일정 : 매입 목적(직접 사옥 vs 순수 투자)에 맞춰 금융권 담보비율과 명도 협의 조건을 계약 전 특약으로 명확히 정리해 드립니다.`
        ];
    }
    if (sp.archetype === 'food') {
        return [
            `건축물 용도 및 영업신고 가능 여부 : 일반음식점·휴게음식점 영업신고가 가능한 근린생활시설(${sp.usage})인지, 정화조 용량과 도시가스·배기덕트 설치 여건을 사전에 체크해야 합니다.`,
            `전기 승압 및 급배수·그리스트랩 상태 : 주방 화구와 냉장·냉동 설비 가동에 필요한 전기 용량(kW)과 바닥 배수 구배를 현장 답사 시 함께 점검해 드립니다.`,
            `권리금·원상복구 범위 및 렌트프리 : ${sp.isNoKeyMoney ? '무권리 매물인 만큼 인테리어 공사 기간 렌트프리(무상임대기간) 협의와 퇴거 시 원상복구 범위를 계약서에 분명히 적어두는 것이 중요합니다.' : '기존 시설물 인수 목록과 인테리어 기간 협의, 원상복구 기준을 계약 전 정확히 정리해 드립니다.'}`
        ];
    }
    if (sp.archetype === 'medical_edu') {
        return [
            `인허가 요건 및 건축물 용도 점검 : 병의원(제1종근린생활시설·의료시설) 또는 학원(제2종근린생활시설·교육연구시설) 인허가 면적·직통계단·소방 기준 충족 여부를 미리 확인해야 합니다.`,
            `주차 등록 대수 및 환자·수강생 승하차 동선 : [${sp.parking}] 조건 외에 방문객 무료 주차 시간, 승강기(${sp.elevator || '현장 확인'}) 크기와 휠체어·유모차 접근성까지 꼼꼼히 살펴보셔야 합니다.`,
            `인테리어 공사 기간(렌트프리) 및 냉난방 설비 : 시설 공사 기간 동안의 렌트프리 협의와 ${sp.hvacInfo ? `기존 설치된 ${sp.hvacInfo}의 정상 작동 및 인수 조건` : '천장형 냉난방기 설치 가능 여부'}을 체크해 드립니다.`
        ];
    }
    return [
        `전용면적·공급면적 및 관리비 구조 확인 : 건축물대장 기준 전용면적과 공용관리비 포함 항목(청소·승강기·주차), 개별관리비(전기·수도·냉난방 실비정산) 기준을 투명하게 확인합니다.`,
        `주차 등록 조건 및 출퇴근 동선 : [${sp.parking}] 조건에서 월 정기주차 비용과 방문 차량 지원 시간을 사전 확인하면 입주 후 직원 만족도가 훨씬 높아집니다.`,
        `입주 일정·렌트프리·원상복구 특약 : ${sp.isNoKeyMoney ? '무권리 조건에 더해 ' : ''}인테리어 세팅 기간 렌트프리 협의와 ${sp.hvacInfo ? `기존 ${sp.hvacInfo} 유지관리 책임` : '기존 시설물 인수 및 원상복구 범위'}을 깔끔하게 특약으로 보호해 드립니다.`
    ];
}

function rewriteFeaturesForNaver(sp, seed) {
    // Rewrites raw website feature bullets into natural polite broker prose to prevent cross-site similarity with choi114.com
    const leadIns = [
        '현장에서 직접 확인해 보니',
        '실제 방문해 눈여겨본 포인트는',
        '대표님들이 특히 만족하실 장점은',
        '입주 후 체감이 큰 부분으로',
        '현장 답사 중 눈에 띈 점은',
        '꼼꼼히 체크해 온 핵심 강점은'
    ];
    if (!sp.featMatches || sp.featMatches.length === 0) return [];
    return sp.featMatches.slice(0, 6).map((raw, idx) => {
        let clean = raw.replace(/^[-•✔▶🔎★\s]+/, '').replace(/\.+$/, '').trim();
        const prefix = leadIns[(seed + idx) % leadIns.length];
        if (/(?:입니다|됩니다|습니다|있어요|좋아요|가능합니다|드립니다|보입니다)$/.test(clean)) {
            return `${prefix}, ${clean}.`;
        }
        if (/있음$/.test(clean)) return `${prefix}, ${clean.replace(/있음$/, '있습니다.')}`;
        if (/없음$/.test(clean)) return `${prefix}, ${clean.replace(/없음$/, '없습니다.')}`;
        if (/편리함$/.test(clean)) return `${prefix}, ${clean.replace(/편리함$/, '편리합니다.')}`;
        if (/가능함$/.test(clean)) return `${prefix}, ${clean.replace(/가능함$/, '가능합니다.')}`;
        if (/가능$/.test(clean)) return `${prefix}, ${clean.replace(/가능$/, '가능합니다.')}`;
        if (/좋음$/.test(clean)) return `${prefix}, ${clean.replace(/좋음$/, '좋습니다.')}`;
        if (/많음$/.test(clean)) return `${prefix}, ${clean.replace(/많음$/, '많습니다.')}`;
        if (/넓음$/.test(clean)) return `${prefix}, ${clean.replace(/넓음$/, '넓습니다.')}`;
        if (/깔끔함$/.test(clean)) return `${prefix}, ${clean.replace(/깔끔함$/, '깔끔합니다.')}`;
        if (/완비$/.test(clean)) return `${prefix}, ${clean.replace(/완비$/, '완비되어 있습니다.')}`;
        if (/제공$/.test(clean)) return `${prefix}, ${clean.replace(/제공$/, '제공됩니다.')}`;
        if (/추천$/.test(clean)) return `${prefix}, ${clean.replace(/추천$/, '추천드립니다.')}`;
        return `${prefix}, ${clean} 구성으로 실사용 만족도가 높습니다.`;
    });
}

function buildNaverBlogSmartTags(sp) {
    const UNIQUE_DAEGU_GU = new Set(['수성구', '달서구', '달성군', '군위군']);
    const UNIQUE_LOCAL_NAMES = new Set([
        '범어동', '만촌동', '황금동', '두산동', '수성동', '수성못', '들안길', '동성로', '반월당',
        '반월당역', '수성알파시티', '알파시티', '죽전동', '두류동', '감삼동', '상인동', '진천동',
        '동대구역', '범어역', '수성구청역', '만촌역', '황금역', '두류역', '죽전역', '상인역',
        '진천역', '감삼역', '임당역', '정평역', '영남대역', '펜타힐즈', '경대병원역', '수성시장역',
        '대구은행역', '고산역', '신매역', '서문시장', '달구벌대로', '수성구', '달서구', '달성군', '경산시'
    ]);

    const city = sp.cityShort || '대구';
    const isDaegu = city === '대구';
    const gu = sp.gu || '';
    const guClean = gu.replace(/시$/, '');
    const guWithCity = isDaegu ? `대구${gu}` : guClean;
    const dongBase = (sp.dongSearch || sp.dong || '').replace(/\s+/g, '');
    const eupBase = (sp.eup || '').replace(/\s+/g, '');
    const trade = sp.trade;

    const tags = [];
    const addTag = (raw) => {
        let t = String(raw || '').replace(/[#,\s·/()]/g, '').trim();
        if (!t || t.length < 3 || t.length > 22) return;
        // HARD SAFETY GUARD: Never allow ambiguous standalone 중구/동구/서구/남구/북구 without 대구 prefix!
        if (/^(?:중구|동구|서구|남구|북구)/.test(t)) t = `대구${t}`;
        t = t.replace(/^(대구){2,}/, '대구').replace(/^(경산){2,}/, '경산');
        if (!tags.includes(t)) tags.push(t);
    };

    const primaryNoun = sp.archetype === 'office' ? '사무실'
        : (sp.archetype === 'sale' ? (sp.mainType.includes('건물') || sp.mainType.includes('빌딩') ? '건물' : '상가')
        : '상가');
    const secondaryNoun = sp.archetype === 'office' ? '상가' : (sp.archetype === 'sale' ? '상가' : '사무실');

    addTag(`${guWithCity}${primaryNoun}${trade}`);
    if (dongBase) addTag(`${city}${dongBase}${primaryNoun}${trade}`);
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
    if (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark)) {
        const lmCore = sp.shortLandmark.replace(/[·\s()]/g, '');
        if (lmCore && lmCore !== sp.stationName && lmCore !== cleanHotSpot) {
            const lmTag = UNIQUE_LOCAL_NAMES.has(lmCore) ? lmCore : `${city}${lmCore}`;
            addTag(`${lmTag}${primaryNoun}`);
        }
    }

    if (sp.archetype === 'sale') {
        addTag(`${city}상가매매`);
        if (sp.mainType === '꼬마빌딩' || sp.mainType === '상가건물' || sp.mainType === '상가주택') addTag(`${city}건물매매`);
        if (/꼬마빌딩|빌딩매매|통상가|통건물|주차장빌딩/.test(sp.title)) addTag(`${city}꼬마빌딩매매`);
        else if (/상가주택/.test(sp.title)) addTag(`${city}상가주택매매`);
        else addTag(`${city}수익형부동산`);
        if (/사옥/.test(sp.title)) addTag(`${city}사옥매매`);
        if (sp.yieldRate) addTag(`${city}수익형상가매매`);
    } else if (sp.archetype === 'food') {
        addTag(`${city}식당임대`);
        addTag(`${city}음식점임대`);
        addTag(`${guWithCity}식당임대`);
        if (/카페|브런치/.test(sp.title)) addTag(`${city}카페임대`);
        if (/1층/.test(sp.currentFloor) || /1층/.test(sp.title)) addTag(`${city}1층상가임대`);
        addTag(`${city}상가임대`);
    } else if (sp.archetype === 'medical_edu') {
        if (/병원|의원|한의원|치과|내과|클리닉/.test(sp.title)) {
            addTag(`${city}병원임대`);
            addTag(`${city}병의원임대`);
        } else if (/학원|교습소/.test(sp.title)) {
            addTag(`${city}학원임대`);
            addTag(`${guWithCity}학원임대`);
        } else {
            addTag(`${city}뷰티샵임대`);
        }
        addTag(`${city}상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리상가`);
    } else if (sp.archetype === 'office') {
        addTag(`${city}사무실임대`);
        addTag(`${guWithCity}상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리사무실`);
        if (sp.pyeongNum >= 100) addTag(`${city}대형사무실임대`);
        else if (sp.pyeongNum >= 10) addTag(`${city}${Math.floor(sp.pyeongNum / 10) * 10}평대사무실`);
        if (/주차/.test(sp.title) || sp.fixedParkInfo) addTag(`${city}주차편한사무실`);
        if (/인테리어|시설완비/.test(sp.title)) addTag(`${city}인테리어사무실`);
    } else {
        addTag(`${city}상가임대`);
        if (sp.isNoKeyMoney) addTag(`${city}무권리상가`);
        if (/1층/.test(sp.currentFloor) || /1층/.test(sp.title)) addTag(`${city}1층상가임대`);
        if (/코너/.test(sp.title)) addTag(`${city}코너상가임대`);
        if (sp.pyeongNum >= 100) addTag(`${city}대형상가임대`);
        else if (sp.pyeongNum >= 10) addTag(`${city}${Math.floor(sp.pyeongNum / 10) * 10}평대상가`);
        if (secondaryNoun === '사무실' && /사무실/.test(sp.title)) addTag(`${guWithCity}사무실임대`);
    }

    if (!isDaegu) addTag(`대구경산${primaryNoun}${trade}`);

    addTag(`${isDaegu ? (UNIQUE_DAEGU_GU.has(gu) ? gu : `대구${gu}`) : city}부동산`);
    addTag(`${city}${sp.archetype === 'office' ? '사무실' : '상가'}전문부동산`);
    addTag('최가네부동산');

    return tags.slice(0, 14);
}

function trimNaverTitle(raw, maxLen = 44) {
    const s = String(raw || '').replace(/\s+/g, ' ').trim();
    if (s.length <= maxLen) return s;
    const cut = s.slice(0, maxLen);
    const spIdx = cut.lastIndexOf(' ');
    return (spIdx >= maxLen - 12 ? cut.slice(0, spIdx) : cut).replace(/[,·\-([\]\s]+$/, '').trim();
}

function buildNaverBlogContent(post, options = {}) {
    const sp = extractNaverBlogSpecs(post);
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
    const hasSupplyAndExclusive = Boolean(sp.supplyAreaSpec && sp.supplyAreaSpec.pyeong > 0 && sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0);
    const supplyLabel = (sp.contractAreaRaw && !sp.supplyAreaRaw) ? '계약' : '공급';
    const pyeongStr = hasSupplyAndExclusive
        ? `전용 ${formatAreaPair(sp.exclusiveAreaSpec)} / ${supplyLabel} ${formatAreaPair(sp.supplyAreaSpec)}`
        : (sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0
            ? `전용 ${formatAreaPair(sp.exclusiveAreaSpec)}`
            : (sp.pyeongNum > 0
                ? (incM2 && sp.m2Num > 0 ? `약 ${sp.pyeongNum}평 (${sp.m2Num}㎡)` : `약 ${sp.pyeongNum}평`)
                : (sp.rawArea || '상세 면적 문의')));
    const shortPyeong = sp.exclusiveAreaSpec && sp.exclusiveAreaSpec.pyeong > 0
        ? `전용 ${Math.round(sp.exclusiveAreaSpec.pyeong)}평`
        : (sp.pyeongNum > 0 ? `${Math.round(sp.pyeongNum)}평` : '');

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

    const kwNoun = sp.archetype === 'office' ? '사무실'
        : (sp.archetype === 'sale' ? (sp.mainType.includes('건물') || sp.mainType.includes('빌딩') ? '건물' : '상가')
        : '상가');
    const defaultMainKeyword = `${locSearchPrefix} ${kwNoun} ${sp.trade}`.replace(/\s+/g, ' ').trim();
    const mainKeyword = customKeyword || defaultMainKeyword;
    const shortMainKeyword = customKeyword
        ? customKeyword
        : (dongSearch ? `${sp.cityShort} ${dongSearch} ${kwNoun} ${sp.trade}`.replace(/\s+/g, ' ').trim() : defaultMainKeyword);

    const subKeywords = [
        defaultMainKeyword,
        sp.stationName ? `${sp.stationName} ${kwNoun} ${sp.trade}` : (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark) ? `${sp.shortLandmark} ${kwNoun} ${sp.trade}` : ''),
        sp.pyeongNum >= 100 ? `${sp.cityShort} 대형 ${kwNoun} ${sp.trade}` : (sp.pyeongNum >= 10 ? `${sp.cityShort} ${Math.floor(sp.pyeongNum / 10) * 10}평대 ${kwNoun} ${sp.trade}` : ''),
        sp.trade === '임대' && sp.isNoKeyMoney ? `${sp.cityShort} 무권리 ${kwNoun}` : (sp.trade === '매매' && sp.yieldRate ? `${sp.cityShort} 수익형 ${kwNoun} 매매` : ''),
        `${isDaegu ? `대구 ${sp.gu}` : sp.cityShort} ${kwNoun} ${sp.trade}`
    ].filter((v, idx, arr) => v && arr.indexOf(v) === idx).slice(0, 5);

    const hasSpecificLandmark = sp.landmark && !sp.landmark.includes(sp.dong || sp.gu);
    const lmTitlePart = (sp.stationName || (sp.shortLandmark && !/대로변|중심상권/.test(sp.shortLandmark) ? sp.shortLandmark : '')) || '';
    const cleanLandmarkText = String(sp.landmark || '').replace(/\s*\(([^)]+)\)/g, ' $1').replace(/\s+/g, ' ').trim();
    const lmParenPart = hasSpecificLandmark ? ` (${cleanLandmarkText})` : '';
    const floorSummaryStr = sp.totalFloor && sp.currentFloor && sp.totalFloor !== sp.currentFloor
        ? `${sp.currentFloor} (총 ${sp.totalFloor})`
        : (sp.currentFloor || sp.floor || '상세 문의');

    // Concise price hook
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
        const m = s.match(/([0-9.,]+억(?:[0-9.,]+만?)?|[0-9.,]+천만?|[0-9.,]+만)/);
        return m ? m[1] : s.slice(0, 8);
    };
    let priceSummaryLine = '';
    let priceShortHook = '';
    if (sp.trade === '매매') {
        priceSummaryLine = sp.salePrice ? `매매가 ${sp.salePrice}${sp.yieldRate ? ` (수익률 ${sp.yieldRate})` : ''}` : '매매가 별도 협의';
        priceShortHook = sp.yieldRate ? `수익률 ${sp.yieldRate}` : (sp.salePrice ? `매매 ${compactMoney(sp.salePrice)}` : '수익형 매매');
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
        recBiz = '사옥 직접 사용, 안정적 임대수익형 투자, 메디컬·프랜차이즈 건물 투자';
        bizShortTitle = /사옥/.test(sp.title) ? '사옥·건물' : (/상가주택/.test(sp.title) ? '상가주택' : '수익형 상가');
    } else if (sp.archetype === 'food') {
        recBiz = '일반음식점, 프랜차이즈 식당, 카페·브런치, 베이커리 등 외식 업종';
        bizShortTitle = /카페/.test(sp.title) && !/식당|음식점/.test(sp.title) ? '카페 상가' : '식당·음식점';
    } else if (sp.archetype === 'medical_edu') {
        if (/병원|의원|한의원|치과|내과/.test(sp.title)) {
            recBiz = '병의원·한의원·치과·클리닉 및 대형 오피스';
            bizShortTitle = '병의원·한의원';
        } else if (/학원|교습소/.test(sp.title)) {
            recBiz = '학원·교습소·스터디카페·교육원';
            bizShortTitle = '학원·교습소';
        } else {
            recBiz = '뷰티샵·미용실·필라테스·PT샵·공방 등 전문 매장';
            bizShortTitle = '뷰티·전문매장';
        }
    } else if (sp.archetype === 'retail') {
        recBiz = '판매점, 쇼룸, 프랜차이즈 매장, 카페·음식점 등 근린생활 업종 전반';
        bizShortTitle = /1층/.test(sp.currentFloor) ? '1층 대로변 상가' : '근린상가';
    }
    if (sp.customRecBiz) {
        recBiz = sp.customRecBiz.length >= 10 ? sp.customRecBiz : `${sp.customRecBiz} (${recBiz})`;
    }

    const hook1 = sp.highlights.slice(0, 2).join(' · ');
    const hook2 = sp.highlights[0] || '실매물';

    // 5 Naver SmartBlock High-CTR Titles (26~44자 optimal mobile length)
    const rawTitleCandidates = [
        {
            badge: 'A형 · 세부키워드 1등 공략',
            desc: '공략 메인키워드 최전면 배치 + 핵심 장점 강조',
            text: trimNaverTitle(`${mainKeyword} ${shortPyeong} ${hook1} 현장 분석`, 44)
        },
        {
            badge: 'B형 · 역세권·상권 검색형',
            desc: '역·상권명 검색 유입 + 실사 답사 후기형',
            text: trimNaverTitle(`${lmTitlePart ? `${isDaegu && /^(중구|동구|서구|남구|북구)/.test(lmTitlePart) ? '대구 ' : ''}${lmTitlePart}` : locSearchPrefix} ${kwNoun} ${sp.trade}, ${shortPyeong} ${hook1} 실사 후기`, 44)
        },
        {
            badge: 'C형 · 가격·평당단가 클릭형',
            desc: '월세/수익률·평수·주차 정보를 제목에 바로 공개',
            text: trimNaverTitle(`${shortMainKeyword} ${shortPyeong} ${priceShortHook} ${sp.fixedParkInfo || (sp.isNoKeyMoney && sp.trade === '임대' ? '무권리 실사' : '주차·조건 총정리')}`, 44)
        },
        {
            badge: 'D형 · 업종 특화 타겟형',
            desc: '실제 창업·개원·이전 수요자 검색어 저격',
            text: trimNaverTitle(`${locSearchPrefix} ${bizShortTitle} ${sp.trade} ${shortPyeong} ${hook2} 배치·조건 정리`, 44)
        },
        {
            badge: 'E형 · 광역 키워드 + 매물번호형',
            desc: '대표 키워드 + 매물번호 기억 유도',
            text: trimNaverTitle(`${sp.cityShort} ${kwNoun} ${sp.trade} ${guDisplay ? `${guDisplay} ` : ''}${dongSearch} ${shortPyeong} (#${sp.propNo})`, 44)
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

    // 5 SEO Photo Captions (Naver indexes photo captions + alt text!)
    const photoCaptions = sp.archetype === 'sale' ? [
        `${mainKeyword} 건물 외관 및 전면 도로 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} 주출입구·로비 및 1층 전면부 현황`,
        `${locSearchPrefix} ${sp.shortTypeWord} 내부 및 임차 공간 실사 (${shortPyeong})`,
        `${locSearchPrefix} 건물 주차장·승강기 및 공용부 관리 상태`,
        `${mainKeyword} 주변 상권 인프라 및 진입 동선 (매물번호 ${sp.propNo})`
    ] : (sp.archetype === 'food' || sp.archetype === 'retail' ? [
        `${mainKeyword} 건물 외관 및 대로변 간판 가시성 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} ${shortPyeong} 내부 메인 홀 및 개방감 실사`,
        `${locSearchPrefix} 주방·카운터·인테리어 세부 설비 현황`,
        `${locSearchPrefix} 화장실·출입구 및 전용 주차장 진입 동선`,
        `${mainKeyword} 인근 배후 상권 및 현장 포인트 정리 (#${sp.propNo})`
    ] : [
        `${mainKeyword} 건물 외관 및 주출입구 진입로 (${lmTitlePart || dongSearch})`,
        `${shortMainKeyword} ${shortPyeong} 메인 업무 홀 및 채광·층고 실사`,
        `${locSearchPrefix} 내부 룸·천장 냉난방기·인테리어 디테일`,
        `${locSearchPrefix} 층별 화장실·승강기 및 주차장 이용 동선`,
        `${mainKeyword} 최종 현장 요약 및 추천 배치 참고 (#${sp.propNo})`
    ]);

    // Deep District Insight from local DB
    const districtInsight = DAEGU_DISTRICT_INSIGHTS[dongSearch]
        || DAEGU_DISTRICT_INSIGHTS[sp.eup]
        || DAEGU_GU_FALLBACK_INSIGHTS[sp.gu]
        || `${locPrefix} 일대는 교통 접근성과 배후 상권이 안정적으로 형성되어 있어 실사용 만족도가 꾸준히 높은 권역입니다.`;

    // Automated Financial & Space-Layout Analysis + Broker Checklist
    const fin = buildNaverBlogFinancialAnalysis(sp);
    const layoutSuggestion = buildNaverBlogSpaceLayout(sp);
    const brokerChecklist = buildNaverBlogBrokerChecklist(sp);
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
            `거래형태 : ${sp.trade === '매매' ? '매매' : '임대차계약 (월세)'}`,
            `입주가능일 : ${sp.moveIn}`
        ];

    const detailUrl = `https://www.choi114.com/news-detail?id=${encodeURIComponent(String(sp.id))}`;

    // =========================================================================
    // Rich V5 Narrative Pools (Tone-Aware + Archetype-Aware + Local Insight!)
    // =========================================================================
    const greetingPool = tone === 'expert' ? [
        `안녕하세요. 대구·경산 상가·사무실·수익형 부동산 실무 브리핑을 전해드리는 최가네부동산 최이명 대표 공인중개사입니다.`,
        `반갑습니다. 현장 실사 데이터와 상권 분석을 바탕으로 알짜 실매물만 엄선해 소개하는 최가네부동산 최이명 소장입니다.`,
        `안녕하세요. 대표님들의 성공적인 사업장 이전과 안정적인 수익형 투자를 돕는 대구 최가네부동산 최이명입니다.`,
        `반갑습니다. 대구 전 지역 상가·오피스·빌딩 중개 전문 최가네부동산 공인중개사 최이명입니다.`
    ] : [
        `안녕하세요! 오늘도 대구·경산 현장을 직접 발로 뛰며 100% 실매물 소식을 전해드리는 최가네부동산 최이명 소장입니다.`,
        `반갑습니다. 직접 문을 열고 채광·내부 컨디션·주차 동선까지 눈으로 확인한 매물만 정리하는 최가네부동산 최이명입니다.`,
        `안녕하세요, 대표님들께 딱 맞는 사업장을 찾아드리기 위해 오늘도 현장을 다녀온 최가네부동산 최이명 소장입니다.`,
        `반갑습니다! 현장에서 느낀 솔직한 장점과 체크포인트까지 꼼꼼히 담아내는 최가네부동산 최이명 대표입니다.`
    ];

    const introHookPool = [
        `최근 ${mainKeyword} 조건을 찾으시는 대표님들의 문의가 꾸준히 늘고 있습니다.\n입지와 주차, 내부 컨디션까지 세 박자를 모두 갖춘 매물을 찾기 쉽지 않은데, 오늘 현장을 다녀온 매물번호 ${sp.propNo}번은 ${locPrefix}${lmParenPart}에 위치한 ${pyeongStr} 규모로 ${hook1} 강점이 분명해 상세히 정리해 드립니다.`,
        `${mainKeyword} 알아보실 때 막상 현장에 가보면 사진과 다르거나 주차·관리비 조건이 아쉬운 경우가 많습니다.\n이번에 직접 촬영하고 건축물대장·주차 여건까지 확인한 매물번호 ${sp.propNo}번(${pyeongStr}, ${floorSummaryStr})은 ${priceSummaryLine} 조건으로 실속이 뚜렷해 자신 있게 브리핑해 드립니다.`,
        `요즘 ${mainKeyword} 검색하시는 분들께서 가장 먼저 따지시는 것이 초기 비용 부담과 접근성입니다.\n오늘 소개할 매물번호 ${sp.propNo}번은 ${locPrefix} (${cleanLandmarkText}) 핵심 입지에 ${pyeongStr} 규모로 나와 있어, 실제 공간 활용도와 비용 효율까지 한 번에 비교해 보실 수 있도록 꼼꼼히 정리했습니다.`,
        `오늘 현장 답사를 다녀온 곳은 ${mainKeyword} 수요가 탄탄한 ${locPrefix}${lmParenPart} 현장입니다.\n${pyeongStr} 면적에 ${floorSummaryStr}, ${priceSummaryLine} 조건을 갖춘 매물번호 ${sp.propNo}번의 입지·내부·비용·계약 체크포인트까지 빠짐없이 안내해 드리겠습니다.`
    ];

    const quickSummaryCardLines = [
        `📌 [3초 만에 보는 매물번호 ${sp.propNo}번 핵심 요약]`,
        `• 소재지 / 상권 : ${sp.cleanAddr} (${cleanLandmarkText})`,
        `• 면적 / 층수 : ${pyeongStr} · ${floorSummaryStr}`,
        `• 금액 조건 : ${priceSummaryLine}${sp.trade === '임대' ? ` / 권리금 ${sp.keyMoney}` : ''}`,
        `• 주차 / 입주 : ${sp.parking} · ${sp.moveIn}`,
        `• 추천 업종 : ${recBiz}`
    ];

    const locDetailByType = {
        sale: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark} 라인에 자리 잡고 있습니다.\n${districtInsight}\n수익형 부동산이나 사옥용 건물 매매에서는 단기 수익률 못지않게 장기 공실 방어력과 주변 유동·배후 수요가 결정적인데, 대중교통과 차량 진입 동선이 모두 매끄러워 보유 가치가 탄탄한 입지입니다.`,
        food: `소재지는 ${sp.cleanAddr}, ${sp.landmark} 인근에 위치합니다.\n${districtInsight}\n외식·카페 업종은 지나가는 보행자 눈에 띄는 전면 가시성과 재방문을 이끄는 주차·접근 동선이 매출을 좌우합니다. 점심 직장인 수요와 저녁·주말 생활권 유동이 고루 이어져 안정적인 매출 구조를 만들기에 유리한 자리입니다.`,
        medical_edu: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark}와 맞닿아 있습니다.\n${districtInsight}\n병의원·학원·전문 뷰티/운동시설은 내방객이 대중교통이나 자차로 부담 없이 찾아올 수 있어야 재방문율과 등록률이 올라갑니다. 초행길 방문객에게도 위치를 설명하기 수월한 직관적인 입지가 큰 강점입니다.`,
        office: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark}에 자리한 ${shortMainKeyword} 현장입니다.\n${districtInsight}\n직원분들 출퇴근 편의는 물론 외부 거래처·고객 내방 시 기업 이미지를 높여주는 대로변 접근성과 주변 은행·식당·카페 등 업무 지원 인프라가 고르게 뒷받침되는 위치입니다.`,
        retail: `소재지는 ${sp.cleanAddr}이며, ${sp.landmark}에 인접한 ${shortMainKeyword} 현장입니다.\n${districtInsight}\n유동 동선과 배후 주거·업무 수요가 균형 있게 형성되어 있어 오픈 초기 홍보 부담을 줄이고 안정적으로 자리 잡기 좋은 상권 입지입니다.`
    };

    const interiorLeadByType = {
        sale: `건물 외관 관리 상태와 층별 내부 컨디션을 직접 점검했습니다. ${pyeongStr} (${floorSummaryStr}) 구성으로 전체적인 공간 활용도가 높고, ${sp.approvalDate ? `사용승인일(${sp.approvalDate}) 대비 ` : ''}유지·관리가 깔끔하게 이루어져 있습니다.`,
        food: `${floorSummaryStr} ${pyeongStr} 매장 내부에 들어서자마자 느껴지는 개방감과 홀 동선이 인상적입니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 갖추어져 있고, ` : ''}${sp.isNoKeyMoney ? '권리금이 없는 무권리 조건이라 초기 창업 자금을 인테리어와 주방 설비에 집중하실 수 있습니다.' : '기존 시설 컨디션이 양호해 불필요한 철거 비용과 공사 기간을 줄이기 좋습니다.'}`,
        medical_edu: `${floorSummaryStr} ${pyeongStr} 내부 메인 공간과 채광, 천장 마감을 꼼꼼히 확인했습니다. 기둥 간섭이 적고 반듯한 구조라 구획 효율이 뛰어나며, ${sp.hvacInfo ? `${sp.hvacInfo} 설비와 ` : ''}${sp.isNoKeyMoney ? '별도 권리금 없는 무권리 조건으로 초기 개원·개원 세팅 부담을 크게 덜 수 있습니다.' : '깔끔한 내부 마감 덕분에 집기 세팅 후 빠르게 영업을 시작하실 수 있습니다.'}`,
        office: `${floorSummaryStr} ${pyeongStr} 실내 메인 업무 공간과 채광, 천장 컨디션을 직접 촬영했습니다. ${sp.direction ? `${sp.direction.replace(/\([^)]*\)/g, '').trim()} 채광과 ` : ''}반듯한 사각 구조 덕분에 가구 배치 효율이 높고, ${sp.hvacInfo ? `${sp.hvacInfo}가 설치되어 있어 ` : ''}${sp.isNoKeyMoney ? '권리금 부담 없는 무권리 조건으로 이전 비용을 알뜰하게 절감하실 수 있습니다.' : '전반적인 관리 상태가 쾌적해 입주 준비가 수월합니다.'}`,
        retail: `${floorSummaryStr} ${pyeongStr} 실내 내부는 군더더기 없이 반듯하게 빠져 있어 업종에 맞춰 동선을 짜기 편리합니다. ${sp.hvacInfo ? `${sp.hvacInfo} 등 기본 설비가 뒷받침되어 있고, ` : ''}${sp.isNoKeyMoney ? '무권리 조건으로 초기 투자 부담을 낮춘 실속 매물입니다.' : '내부 컨디션이 깔끔하게 유지되어 있어 빠른 오픈 일정에도 무리가 없습니다.'}`
    };

    const facilityNarrative = `주차 및 공용 부대시설도 현장에서 직접 체크했습니다. 주차는 [${sp.parking}] 조건이며, ${sp.restroom}${sp.elevator ? `, ${sp.elevator}` : ''}까지 갖춰져 있어 직원과 방문객 모두 이용이 편리합니다.\n건축물대장상 용도는 [${sp.usage}]이며, 입주 시기는 [${sp.moveIn}] 기준으로 대표님 일정에 맞춰 유연하게 조율하실 수 있습니다.`;

    // 5 Deep Q&As (Massively boosts Dwell Time + Naver AI Briefing / SmartBlock Snippets!)
    const qaItems = sp.trade === '매매' ? [
        {
            q: `Q1. ${shortMainKeyword} 매매가와 수익률, 임대 현황은 어떻게 되나요?`,
            a: `현재 ${priceSummaryLine} 조건으로 나와 있으며, 층별 임대차 계약 현황과 실제 순수익 내역은 현장 미팅 시 원본 자료 기준으로 투명하게 브리핑해 드립니다.`
        },
        {
            q: `Q2. 주차 대수와 승강기·건물 관리 상태는 괜찮은가요?`,
            a: `주차는 [${sp.parking}] 여건이며 ${sp.elevator ? `${sp.elevator}이 운행 중이고 ` : ''}내외부 공용부 관리 상태가 양호합니다. 건축물 용도는 [${sp.usage}]입니다.`
        },
        {
            q: `Q3. 직접 사옥으로 쓰거나 리모델링할 경우 명도 협의가 가능한가요?`,
            a: `${/명도/.test(sp.title) ? '직접 사용을 위한 명도 협의가 가능한 조건이라 사옥 이전이나 리모델링 계획이 있으신 대표님께 특히 유리합니다.' : `임차인 만기 일정 및 인수 조건은 [${sp.moveIn}] 기준으로 매도인 측과 세밀하게 조율해 드립니다.`}`
        },
        {
            q: `Q4. 어떤 투자자나 업종 대표님께 가장 추천하시나요?`,
            a: `${recBiz} 목적의 대표님께 추천드리며, ${locSearchPrefix} 인근 유사 금액대 비교 매물 2~3곳을 함께 투어하며 객관적으로 비교해 드립니다.`
        },
        {
            q: `Q5. 현장 답사 예약과 대출·세무 검토도 함께 가능한가요?`,
            a: `네, 매물번호 [${sp.propNo}번]을 말씀해 주시면 즉시 현장 안내를 잡아드리며, 매입 목적에 맞는 대출 한도·취득 부대비용 체크포인트도 함께 안내해 드립니다.`
        }
    ] : [
        {
            q: `Q1. ${shortMainKeyword} 보증금·월세와 관리비, 권리금 조건은 어떻게 되나요?`,
            a: `${priceSummaryLine} 조건이며, 개별관리비(전기·수도·냉난방)는 사용한 만큼 실비정산입니다. 권리금은 [${sp.keyMoney}] 조건으로 초기 부담을 꼼꼼히 따져보실 수 있습니다.`
        },
        {
            q: `Q2. 주차 여건과 대중교통(지하철·버스) 출퇴근 동선은 편한가요?`,
            a: `${sp.landmark} 위치라 대중교통과 대로변 차량 진입이 모두 편리하며, 주차는 [${sp.parking}] 조건입니다. ${sp.elevator ? `${sp.elevator}도 운행 중이라` : '진입 동선이 좋아'} 직원과 방문객 만족도가 높습니다.`
        },
        {
            q: `Q3. 내부 인테리어·냉난방기·화장실 상태는 바로 입주해도 될 정도인가요?`,
            a: `${sp.hvacInfo ? `${sp.hvacInfo}와 ` : ''}${sp.restroom} 여건을 갖추고 있으며, 실제 마감 상태와 채광은 현장에서 직접 확인하시면 훨씬 정확합니다.`
        },
        {
            q: `Q4. ${shortPyeong || '해당'} 면적에 어떤 업종이 가장 잘 어울릴까요?`,
            a: `건축물대장 용도(${sp.usage})와 내부 구조를 고려했을 때 [${recBiz}] 업종에 추천드립니다. 업종별 인허가 가능 여부도 계약 전 사전 확인해 드립니다.`
        },
        {
            q: `Q5. 입주 가능 시기와 렌트프리·임대료 협의도 가능할까요?`,
            a: `입주는 [${sp.moveIn}] 가능하며, 계약 기간·업종·인테리어 공사 일정에 따른 렌트프리 및 조건 협의는 현장 미팅 후 최가네부동산이 최선을 다해 조율해 드립니다.`
        }
    ];

    const closingPool = [
        `지금까지 ${mainKeyword} 실매물(매물번호 ${sp.propNo}번)의 입지·상권·내부·비용·실무 체크포인트까지 꼼꼼하게 정리해 드렸습니다.\n사진과 글만으로는 실제 공간감과 채광, 주차 동선을 100% 느끼기 어려우니 편하신 시간에 연락 주시면 현장에서 직접 보여드리겠습니다.\n\n💡 비교 검토하실 대표님들은 이 글을 [저장/스크랩]해 두셨다가 현장 투어 시 체크리스트로 활용해 보세요. 궁금하신 조건은 댓글이나 전화로 편하게 남겨주시면 바로 답변드리겠습니다!`,
        `오늘 소개해 드린 ${mainKeyword} (매물번호 ${sp.propNo}번) 외에도 ${locSearchPrefix} 일대에 아직 온라인에 공개하지 못한 알짜 비교 매물들을 다수 확보하고 있습니다.\n대표님의 업종·희망 평수·예산만 알려주시면 조건에 맞는 최적의 매물 3~4곳을 한 번에 비교 투어로 안내해 드리겠습니다.\n\n💡 매물 검토 중이시라면 글을 [저장]해 두시고, 매물번호 [${sp.propNo}번]으로 편하게 문의 주세요!`,
        `${mainKeyword} 구하실 때 가장 중요한 것은 정확한 건축물대장 확인, 투명한 비용 계산, 그리고 빠른 현장 답사입니다.\n매물번호 [${sp.propNo}번]을 말씀해 주시면 현재 즉시 방문 가능한 시간과 임대료·렌트프리 협의 범위까지 솔직하고 정확하게 안내해 드리겠습니다.\n\n💡 도움이 되셨다면 공감과 저장 부탁드리며, 언제든 편하게 연락 주세요!`
    ];

    const greetingLine = pick(greetingPool, 0);
    const introHook = pick(introHookPool, 1);
    const locNarrative = locDetailByType[sp.archetype] || locDetailByType.retail;
    const interiorLead = interiorLeadByType[sp.archetype] || interiorLeadByType.retail;
    const closingLine = pick(closingPool, 5);

    const fieldNoteBlock = fieldNote
        ? `✍️ [최이명 소장 현장 한 줄 메모]\n"${fieldNote}"`
        : '';

    const quoteH1 = `❝ 1. ${mainKeyword}, 입지와 주변 상권·교통 심층 분석 ❞`;
    const quoteH2 = `❝ 2. ${shortPyeong ? `${shortPyeong} ` : ''}실제 내부 컨디션 & 업종별 공간 배치 제안 ❞`;
    const quoteH3 = `❝ 3. 평당 단가·고정비 시뮬레이션 및 주차·시설 체크 ❞`;
    const quoteH4 = `❝ 4. 계약 전 꼭 확인해야 할 실무 체크포인트 3가지 ❞`;
    const quoteH5 = `❝ 5. ${shortMainKeyword} 자주 묻는 질문 Q&A 5선 ❞`;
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

    // Build Plain Text according to selected Mode ('dual_guide' | 'ready_paste' | 'skeleton')
    const lines = [];
    if (safetyMode === 'dual_guide') {
        lines.push(`추천 제목: ${selectedTitle}`);
        lines.push(`공략 메인 키워드: ${mainKeyword} (본문·소제목·Q&A에 황금 빈도 5~7회 자동 분산)`);
        lines.push('');
        lines.push(`━━━ [1단계 : 첫 인사 + 3초 핵심 요약 카드 (초반 이탈률 방어)] ━━━`);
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
            lines.push(`📸 [사진 위치 ① : 대표사진(가로형 선명한 컷) + 건물 외관·대로변·입구 2~3장]`);
            lines.push(`   ↳ 사진 설명(캡션) 추천: ${photoCaptions[0]}`);
            lines.push(`📍 [네이버 지도 첨부 : 에디터 상단 '장소' 버튼 → '${sp.cleanAddr}' 또는 '${sp.shortLandmark}' 지도 1개 첨부]`);
            lines.push('');
        }
        lines.push(`━━━ [2단계 : 인용구 ① 입지·상권 심층 분석 (D.I.A.+ 지역 전문성)] ━━━`);
        lines.push(quoteH1);
        lines.push('');
        lines.push(locNarrative);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ② : 내부 메인 홀 · 전체 개방감 · 채광 · 바닥/천장 3~4장]`);
            lines.push(`   ↳ 사진 설명(캡션) 추천: ${photoCaptions[1]}`);
            lines.push('');
        }
        lines.push(`━━━ [3단계 : 인용구 ② 내부 컨디션 + 현장 특징 + 평수별 배치 제안] ━━━`);
        lines.push(quoteH2);
        lines.push('');
        lines.push(interiorLead);
        lines.push('');
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        if (rewrittenFeatures.length > 0) lines.push('');
        lines.push(`📐 [공간 활용 & 배치 제안]`);
        lines.push(layoutSuggestion);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ③ : 룸·주방·천장 냉난방기·세부 인테리어 2~3장]`);
            lines.push(`   ↳ 사진 설명(캡션) 추천: ${photoCaptions[2]}`);
            lines.push('');
        }
        lines.push(`━━━ [4단계 : 인용구 ③ 평당 단가·월 고정비 시뮬레이션 & 주차 분석] ━━━`);
        lines.push(quoteH3);
        lines.push('');
        if (fin.bullets.length > 0) {
            fin.bullets.forEach(b => lines.push(`• ${b}`));
            lines.push('');
        }
        lines.push(facilityNarrative);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ④ : 주차장 · 엘리베이터 · 복도/화장실 공용부 2~3장]`);
            lines.push(`   ↳ 사진 설명(캡션) 추천: ${photoCaptions[3]}`);
            lines.push('');
        }
        if (isRich) {
            lines.push(`━━━ [5단계 : 인용구 ④ 계약 전 실무 체크포인트 (C-Rank 전문성)] ━━━`);
            lines.push(quoteH4);
            lines.push('');
            brokerChecklist.forEach((ck, i) => lines.push(`${i + 1}) ${ck}`));
            lines.push('');
        }
        lines.push(`━━━ [${isRich ? '6단계' : '5단계'} : 인용구 ${isRich ? '⑤' : '④'} 손님 자주 묻는 Q&A ${activeQaItems.length}선 & 마무리] ━━━`);
        lines.push(isRich ? quoteH5 : `❝ 4. ${shortMainKeyword} 자주 묻는 질문 Q&A 3선 ❞`);
        lines.push('');
        activeQaItems.forEach((qa) => {
            lines.push(qa.q);
            lines.push(`→ ${qa.a}`);
            lines.push('');
        });
        if (incPhotoGuide) {
            lines.push(`📸 [사진 위치 ⑤ : 가장 마음에 드는 내부 하이라이트 컷 1~2장]`);
            lines.push(`   ↳ 사진 설명(캡션) 추천: ${photoCaptions[4]}`);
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
        lines.push(quoteH2);
        lines.push('');
        lines.push(interiorLead);
        lines.push('');
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        if (rewrittenFeatures.length > 0) lines.push('');
        lines.push(`📐 [공간 활용 & 배치 제안]`);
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
        if (isRich) {
            lines.push(quoteH4);
            lines.push('');
            brokerChecklist.forEach((ck, i) => lines.push(`${i + 1}) ${ck}`));
            lines.push('');
        }
        lines.push(isRich ? quoteH5 : `❝ 4. ${shortMainKeyword} 자주 묻는 질문 Q&A 3선 ❞`);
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
        lines.push(`✍️ [직접 타이핑 ① : 오늘 날씨·현장 첫인상 + "${mainKeyword}" 자연스럽게 1회 넣어 2줄 작성]`);
        lines.push('');
        quickSummaryCardLines.forEach(l => lines.push(l));
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 ① : 외관·대로변 2~3장 + 캡션: ${photoCaptions[0]}]`);
            lines.push(`📍 [네이버 지도 : '${sp.cleanAddr}' 1개 첨부]`);
            lines.push('');
        }
        lines.push(quoteH2);
        rewrittenFeatures.forEach(ft => lines.push(`✔ ${ft}`));
        lines.push('');
        lines.push(`✍️ [직접 타이핑 ② : 채광·동선·주차 등 현장 체감 장점 3줄 직접 작성]`);
        lines.push('');
        if (incPhotoGuide) {
            lines.push(`📸 [사진 ② : 내부·룸·화장실·주차장 6~8장 + 캡션: ${photoCaptions[1]}]`);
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
    // SmartEditor ONE Rich HTML Builders (Clean styled cards, quotes, Q&A, table)
    // =========================================================================
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const nlToP = (txt) => String(txt || '').split('\n').filter(Boolean).map(p => `<p style="line-height:1.9;margin:0 0 11px 0;font-size:15px;color:#222222;">${esc(p)}</p>`).join('\n');
    const quoteHtml = (heading) => `<blockquote style="border-left:4px solid #03c75a;padding:11px 15px;margin:24px 0 14px 0;background-color:#f4fbf7;font-size:16px;font-weight:bold;color:#111111;">${esc(heading.replace(/^❝\s*|\s*❞$/g, ''))}</blockquote>`;

    const summaryCardHtml = `<div style="background-color:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #003891;padding:14px 16px;margin:16px 0 22px 0;font-size:14.5px;line-height:1.8;color:#1e293b;">${quickSummaryCardLines.map((l, idx) => idx === 0 ? `<p style="margin:0 0 8px 0;font-weight:bold;font-size:15.5px;color:#003891;">${esc(l)}</p>` : `<p style="margin:0 0 4px 0;">${esc(l)}</p>`).join('')}</div>`;

    const fieldNoteHtml = fieldNote
        ? `<div style="background-color:#fffbeb;border:1px solid #fcd34d;padding:12px 15px;margin:14px 0 18px 0;font-size:15px;line-height:1.8;color:#78350f;"><b>✍️ 최이명 소장 현장 한 줄 메모</b><br>&ldquo;${esc(fieldNote)}&rdquo;</div>`
        : '';

    const statutoryTableRowsHtml = [
        `<tr>
          <td style="width:30%;padding:9px 12px;background-color:#f7f7f7;border:1px solid #dedede;color:#333333;font-weight:bold;">매물번호</td>
          <td style="padding:9px 12px;background-color:#ffffff;border:1px solid #dedede;color:#222222;font-weight:bold;">${esc(sp.propNo)}번</td>
        </tr>`,
        ...statutoryDisclosureList.map(item => {
            const colonIdx = item.indexOf(':');
            const k = colonIdx > 0 ? item.slice(0, colonIdx).trim() : '항목';
            const v = colonIdx > 0 ? item.slice(colonIdx + 1).trim() : item;
            return `<tr>
              <td style="width:30%;padding:9px 12px;background-color:#f7f7f7;border:1px solid #dedede;color:#333333;font-weight:bold;">${esc(k)}</td>
              <td style="padding:9px 12px;background-color:#ffffff;border:1px solid #dedede;color:#222222;">${esc(v)}</td>
            </tr>`;
        })
    ].join('\n');

    const tableOnlyHtml = `<table style="width:100%;border-collapse:collapse;margin:10px 0 20px 0;font-size:15px;border:1px solid #dedede;"><tbody>${statutoryTableRowsHtml}</tbody></table>`;
    const tableOnlyText = [`• 매물번호 : ${sp.propNo}번`, ...statutoryDisclosureList.map(item => `• ${item}`)].join('\n');

    const footerOnlyText = legalFooterTextLines.join('\n');
    const footerOnlyHtml = [
        `<p><b>🏢 최가네부동산공인중개사사무소</b></p>`,
        `<p>• 대표소장 공인중개사 : 최이명</p>`,
        `<p>• 대표 상담전화 : <b>010-3548-4000</b> / 053-746-7114</p>`,
        `<p>• 중개사무소 소재지 : 대구광역시 수성구 수성동1가 72-3번지 (2호선 대구은행역 2번 출구)</p>`,
        `<p>• 등록번호 : 제27260-2024-00085호 • 매수신청대리인 등록번호 : 12-25-21</p>`
    ].join('\n');

    const specAndFooterHtmlParts = [
        `<p><b>중개대상물 정보</b><br>(포스팅 현시점, 건축물대장상 정보)</p>`,
        tableOnlyHtml,
        `<p><br></p>`
    ];
    if (linkMode === 'text') {
        specAndFooterHtmlParts.push(`<p>----------------------------------------</p>`);
        specAndFooterHtmlParts.push(`<p>• 본 매물(매물번호 ${esc(sp.propNo)}번)의 고화질 전체 사진과 상세 위치 지도는 네이버에서 [ 최가네부동산 ]을 검색하시거나, 주소창에 [ choi114.com ] 입력 후 매물번호 [${esc(sp.propNo)}]번을 검색하시면 바로 확인하실 수 있습니다.</p><p><br></p>`);
    } else if (linkMode === 'single') {
        specAndFooterHtmlParts.push(`<p>----------------------------------------</p>`);
        specAndFooterHtmlParts.push(`<p>• 매물번호 ${esc(sp.propNo)}번 전체 사진 &amp; 위치 지도 바로보기 :<br><a href="${esc(detailUrl)}" target="_blank">${esc(detailUrl)}</a></p><p><br></p>`);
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
        `<p><br></p>`,
        quoteHtml(quoteH2),
        nlToP(interiorLead),
        ...rewrittenFeatures.map(ft => `<p style="line-height:1.85;margin:0 0 7px 0;font-size:15px;color:#222222;">✔ ${esc(ft)}</p>`),
        `<p style="line-height:1.85;margin:12px 0 10px 0;font-size:15px;color:#1e293b;"><b>📐 공간 활용 &amp; 배치 제안</b><br>${esc(layoutSuggestion)}</p>`,
        `<p><br></p>`,
        quoteHtml(quoteH3),
        ...fin.bullets.map(b => `<p style="line-height:1.85;margin:0 0 7px 0;font-size:15px;color:#1e3a8a;">• ${esc(b)}</p>`),
        nlToP(facilityNarrative),
        `<p><br></p>`
    ];
    if (isRich) {
        fullReadyHtmlParts.push(quoteHtml(quoteH4));
        brokerChecklist.forEach((ck, i) => {
            fullReadyHtmlParts.push(`<p style="line-height:1.85;margin:0 0 9px 0;font-size:15px;color:#222222;"><b>${i + 1})</b> ${esc(ck)}</p>`);
        });
        fullReadyHtmlParts.push(`<p><br></p>`);
    }
    fullReadyHtmlParts.push(quoteHtml(isRich ? quoteH5 : `❝ 4. ${shortMainKeyword} 자주 묻는 질문 Q&A 3선 ❞`));
    activeQaItems.forEach(qa => {
        fullReadyHtmlParts.push(`<p style="line-height:1.75;margin:11px 0 4px 0;font-size:15px;font-weight:bold;color:#028a3d;">${esc(qa.q)}</p><p style="line-height:1.85;margin:0 0 11px 0;font-size:15px;color:#333333;">→ ${esc(qa.a)}</p>`);
    });
    fullReadyHtmlParts.push(`<p><br></p>`);
    fullReadyHtmlParts.push(nlToP(closingLine));
    fullReadyHtmlParts.push(`<p><br></p>`);
    fullReadyHtmlParts.push(specAndFooterHtml);

    const fullReadyHtml = fullReadyHtmlParts.filter(Boolean).join('\n');

    const fullReadyText = [
        greetingLine, '', introHook, '',
        ...(fieldNoteBlock ? [fieldNoteBlock, ''] : []),
        ...quickSummaryCardLines, '',
        quoteH1, '', locNarrative, '',
        quoteH2, '', interiorLead, '',
        ...rewrittenFeatures.map(ft => `✔ ${ft}`), '',
        '📐 [공간 활용 & 배치 제안]', layoutSuggestion, '',
        quoteH3, '',
        ...fin.bullets.map(b => `• ${b}`), '',
        facilityNarrative, '',
        ...(isRich ? [quoteH4, '', ...brokerChecklist.map((ck, i) => `${i + 1}) ${ck}`), ''] : []),
        isRich ? quoteH5 : `❝ 4. ${shortMainKeyword} 자주 묻는 질문 Q&A 3선 ❞`, '',
        ...activeQaItems.flatMap(qa => [qa.q, `→ ${qa.a}`, '']),
        closingLine, '',
        specAndFooterText
    ].join('\n');

    return {
        specs: sp,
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

    // LSI Semantic Vocabulary Check by archetype (AirSearch / SmartBlock top-1 signal!)
    const sp = gen.specs || {};
    const lsiPool = sp.archetype === 'sale'
        ? ['매매가', '수익률', '건축물대장', '임대차', '주차', '상권', '배후', '명도', '사옥', '용도', '입지', '유동인구']
        : (sp.archetype === 'food'
            ? ['보증금', '월세', '권리금', '실비정산', '주차', '유동인구', '가시성', '주방', '인테리어', '근린생활', '원상복구', '입주']
            : ['전용면적', '보증금', '월세', '관리비', '실비정산', '주차', '권리금', '인테리어', '렌트프리', '건축물대장', '배치', '입주']);
    const lsiMatched = lsiPool.filter(w => cleanBody.includes(w)).length;

    const activeTags = gen.activeTags || [];
    const hasAmbiguousTag = activeTags.some(t => /^(?:중구|동구|서구|남구|북구)/.test(t));
    const linkCount = (cleanBody.match(/https?:\/\//gi) || []).length;
    const hasDwellBlocks = cleanBody.includes('핵심 요약') && cleanBody.includes('Q1.') && (cleanBody.includes('체크포인트') || cleanBody.includes('배치 제안'));

    const checks = [
        {
            label: `본문 ${charsNoSpace.toLocaleString()}자`,
            ok: charsNoSpace >= 1600 && charsNoSpace <= 3400,
            pts: charsNoSpace >= 1600 && charsNoSpace <= 3400 ? 20 : (charsNoSpace >= 1100 ? 14 : 6),
            tip: charsNoSpace >= 1600 ? '1등 공략 풍부한 분량 (1,600자+)' : '1등 공략은 1,600자 이상 권장'
        },
        {
            label: `제목 ${titleLen}자`,
            ok: titleLen >= 24 && titleLen <= 44,
            pts: titleLen >= 24 && titleLen <= 44 ? 15 : 9,
            tip: titleLen <= 44 ? '모바일 잘림 없음' : '44자 이하 권장'
        },
        {
            label: `핵심키워드 ${kwCount}회`,
            ok: kwCount >= 4 && kwCount <= 9,
            pts: kwCount >= 4 && kwCount <= 9 ? 15 : (kwCount >= 2 && kwCount <= 11 ? 10 : 4),
            tip: kwCount > 9 ? '과다 반복 주의' : (kwCount >= 4 ? '황금 반복 구간 (4~9회)' : '본문에 4~7회 권장')
        },
        {
            label: `LSI 연관어 ${lsiMatched}/${lsiPool.length}`,
            ok: lsiMatched >= 7,
            pts: lsiMatched >= 7 ? 15 : (lsiMatched >= 5 ? 10 : 5),
            tip: '네이버 에어서치 의미 연관 키워드 충족도'
        },
        {
            label: `태그 ${activeTags.length}개${hasAmbiguousTag ? '(지역모호)' : '·지역정확'}`,
            ok: !hasAmbiguousTag && activeTags.length >= 8 && activeTags.length <= 16,
            pts: (!hasAmbiguousTag && activeTags.length >= 8 && activeTags.length <= 16) ? 15 : 8,
            tip: hasAmbiguousTag ? '중구·서구 등 단독 태그 주의' : '대구/경산 지역 명확'
        },
        {
            label: hasDwellBlocks ? '체류구조 완비' : '체류구조 보강필요',
            ok: hasDwellBlocks,
            pts: hasDwellBlocks ? 10 : 5,
            tip: '3초요약+배치제안+체크포인트+Q&A 구성'
        },
        {
            label: linkCount === 0 ? (gen.hasFieldNote ? '안전·현장소감★' : '외부링크 0개(안전)') : `외부링크 ${linkCount}개`,
            ok: linkCount === 0,
            pts: linkCount === 0 ? (gen.hasFieldNote ? 10 : 8) : 3,
            tip: gen.hasFieldNote ? '외부링크 0개 + 소장님 현장소감 반영 (유사도 0%)' : '소장님 현장 1줄 소감 추가 시 +2점 (유사도 0%!)'
        }
    ];
    const score = Math.min(100, checks.reduce((s, c) => s + c.pts, 0));
    return { score, checks, charsNoSpace, kwCount, lsiMatched };
}

function ensureNaverBlogModalInDom() {
    if (document.getElementById('naver-blog-seo-modal')) return;
    const modalWrap = document.createElement('div');
    modalWrap.id = 'naver-blog-seo-modal';
    modalWrap.className = 'fixed inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 z-[9999] hidden';
    modalWrap.innerHTML = `
        <div class="bg-white dark:bg-slate-900 rounded-2xl max-w-5xl w-full p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 max-h-[94vh] overflow-y-auto space-y-3.5">
            <!-- Header -->
            <div class="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
                <div>
                    <div class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#03c75a] to-emerald-600 text-white text-[11px] font-black mb-1">
                        <span>🏆 네이버 블로그 1등 공략 V5 · C-Rank · D.I.A.+ · 스마트블록 풀-엔진</span>
                    </div>
                    <h3 class="text-base sm:text-xl font-black text-slate-900 dark:text-white" id="nb-modal-heading">
                        네이버 블로그 상위노출 원고 생성기 V5 (풍부한 1등 공략형)
                    </h3>
                    <p class="text-xs text-slate-500 mt-0.5">
                        <b>동네별 실전 상권 분석 + 평당 단가·고정비 계산 + 평수별 공간 배치 + 실무 체크포인트 + Q&amp;A 5선 + 사진 캡션 5종</b>으로 체류시간과 정보 깊이를 극대화해 4등→1등을 공략합니다.
                    </p>
                </div>
                <button type="button" onclick="closeNaverBlogGeneratorModal()" class="text-slate-400 hover:text-slate-700 p-1 cursor-pointer">
                    <span class="material-symbols-outlined text-2xl">close</span>
                </button>
            </div>

            <!-- Live V5 SEO Scoreboard + Target Keyword Switcher -->
            <div class="bg-emerald-50/90 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5 text-xs flex-1 min-w-0">
                        <span class="font-black text-emerald-950 dark:text-emerald-200 shrink-0">🎯 공략 키워드:</span>
                        <input type="text" id="nb-target-kw-input" oninput="onNaverBlogTargetKwInput(this.value)" placeholder="공략할 메인 검색어 직접 수정 가능" class="w-48 sm:w-60 px-2.5 py-1 rounded-lg border-emerald-400 bg-white dark:bg-slate-900 text-xs font-black text-emerald-900 dark:text-emerald-200 focus:ring-[#03c75a] focus:border-[#03c75a]" />
                        <div id="nb-sub-kw-list" class="flex flex-wrap items-center gap-1"></div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <span class="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">1등 공략 점수</span>
                        <span id="nb-seo-score-pill" class="px-2.5 py-0.5 rounded-full bg-[#03c75a] text-white font-black text-xs">100점</span>
                    </div>
                </div>
                <div id="nb-seo-check-pills" class="flex flex-wrap items-center gap-1.5 text-[11px] font-bold"></div>
            </div>

            <!-- ✍️ Broker's 1-Line Authentic Field Impression (Originality / Anti-Duplicate Cheat Code!) -->
            <div class="bg-amber-50/90 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 rounded-xl p-3 space-y-1.5">
                <div class="flex flex-wrap items-center justify-between gap-1">
                    <label for="nb-field-note-input" class="text-xs font-black text-amber-950 dark:text-amber-200">
                        ✍️ 소장님 현장 1줄 소감 추가 (선택 · 입력 시 본문에 자동 반영 → 유사문서 0% · 1등 치트키!)
                    </label>
                    <span class="text-[10.5px] font-bold text-amber-800 dark:text-amber-300">실제 다녀온 느낌 1~2문장만 넣어도 네이버 D.I.A.+ 점수가 확 올라갑니다</span>
                </div>
                <input type="text" id="nb-field-note-input" oninput="onNaverBlogFieldNoteInput(this.value)" placeholder="예: 오늘 오전에 직접 가보니 남향 채광이 정말 밝고, 건물 바로 뒤 주차장 진입로가 넓어 초보 운전자도 편하겠더라고요." class="w-full rounded-lg border-amber-300 bg-white dark:bg-slate-900 text-xs font-bold px-3 py-2 text-slate-800 dark:text-slate-100 focus:ring-amber-500 focus:border-amber-500" />
            </div>

            <!-- 1. Recommended SEO Titles (5 choices) -->
            <div class="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3 space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-slate-900 dark:text-white">1. 네이버 1등 공략 추천 제목 5종 (모바일 44자 이내 · 잘림 방지)</span>
                    <span class="text-[11px] font-bold text-emerald-700">클릭 시 선택 · 공략 키워드 변경 시 자동 갱신</span>
                </div>
                <div id="nb-title-options-box" class="space-y-1.5"></div>
            </div>

            <!-- 2. Writing Mode, Richness, Tone, Link Safety & Options -->
            <div class="bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 mr-0.5">2. 모드:</span>
                        <button type="button" onclick="setNaverBlogSafetyMode('dual_guide')" data-nbsafety="dual_guide" class="px-2.5 py-1.5 rounded-lg bg-[#03c75a] text-white text-xs font-extrabold cursor-pointer">🖥️ 듀얼모니터 대본</button>
                        <button type="button" onclick="setNaverBlogSafetyMode('ready_paste')" data-nbsafety="ready_paste" class="px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer">✨ 완성형 원고 (복붙+수정)</button>
                        <button type="button" onclick="setNaverBlogSafetyMode('skeleton')" data-nbsafety="skeleton" class="px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer">🛡️ 짧은 뼈대</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-1.5">
                        <button type="button" onclick="setNaverBlogRichness('rich')" data-nbrich="rich" class="px-2.5 py-1.5 rounded-lg bg-orange-600 text-white text-[11px] font-extrabold cursor-pointer">🔥 1등 공략 풍부형 (~2,300자)</button>
                        <button type="button" onclick="setNaverBlogRichness('standard')" data-nbrich="standard" class="px-2 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer">⚡ 표준형 (~1,600자)</button>
                        <button type="button" onclick="setNaverBlogTone('field')" data-nbtone="field" class="px-2 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold cursor-pointer">현장답사형</button>
                        <button type="button" onclick="setNaverBlogTone('expert')" data-nbtone="expert" class="px-2 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer">전문가브리핑형</button>
                        <button type="button" onclick="shuffleNaverBlogVariation()" class="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-extrabold cursor-pointer">🎲 문장 새로고침</button>
                    </div>
                </div>
                <div class="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 dark:border-slate-700">
                    <div class="flex flex-wrap items-center gap-1.5">
                        <span class="text-xs font-extrabold text-slate-700 dark:text-slate-200 mr-0.5">홈페이지 안내:</span>
                        <button type="button" onclick="setNaverBlogLinkMode('text')" data-nblink="text" class="px-2.5 py-1 rounded-lg bg-[#03c75a] text-white text-[11px] font-extrabold cursor-pointer">🛡️ 안전 텍스트만 (링크 0개 · 추천)</button>
                        <button type="button" onclick="setNaverBlogLinkMode('single')" data-nblink="single" class="px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer">🔗 링크 1개</button>
                        <button type="button" onclick="setNaverBlogLinkMode('none')" data-nblink="none" class="px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer">🚫 생략</button>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-700 dark:text-slate-200">
                        <label class="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" id="nb-opt-photo" checked onchange="refreshNaverBlogModalContent()" class="rounded text-[#03c75a]" />
                            <span>📸 사진5구간·캡션·지도</span>
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" id="nb-opt-m2" checked onchange="refreshNaverBlogModalContent()" class="rounded text-[#03c75a]" />
                            <span>📐 평·㎡ 병기</span>
                        </label>
                        <label class="flex items-center gap-1 cursor-pointer">
                            <input type="checkbox" id="nb-opt-legal" checked onchange="refreshNaverBlogModalContent()" class="rounded text-[#03c75a]" />
                            <span>⚖️ 중개사 명함</span>
                        </label>
                    </div>
                </div>
            </div>

            <!-- 2.5 Photo Preview Strip & SEO Captions -->
            <div id="nb-photos-panel" class="hidden bg-white dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-2.5 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <span class="text-xs font-extrabold text-slate-800 dark:text-slate-200">📷 등록된 매물 실사진 참고 (<span id="nb-photos-count">0</span>장 · 1등 글은 사진 9~12장 구간별 분산 배치 권장)</span>
                    <button type="button" onclick="copyNaverBlogPhotoCaptions()" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-extrabold cursor-pointer">📝 SEO 사진 설명(캡션) 5종 복사</button>
                </div>
                <div id="nb-photos-strip" class="flex items-center gap-2 overflow-x-auto pb-1"></div>
            </div>

            <!-- 3. Editor / Typing Script -->
            <div class="space-y-1.5">
                <div class="flex items-center justify-between gap-2">
                    <label class="text-xs font-extrabold text-slate-800 dark:text-slate-200" id="nb-textarea-label">3. 🖥️ V5 1등 공략 원고 대본 (직접 수정해도 실시간 7대 SEO 점수가 갱신됩니다)</label>
                    <span id="nb-char-count-badge" class="text-[11px] font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full shrink-0"></span>
                </div>
                <textarea id="nb-plain-textarea" rows="15" oninput="updateNaverBlogLiveScoreOnly()" class="w-full rounded-xl border-slate-300 bg-white dark:bg-slate-950 text-xs sm:text-[13px] leading-relaxed font-medium text-slate-800 dark:text-slate-100 p-3.5 focus:ring-[#03c75a] focus:border-[#03c75a]"></textarea>
            </div>

            <!-- 4. Smart Local Hashtags (Interactive Chips) -->
            <div class="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div class="text-xs font-extrabold text-slate-800 dark:text-slate-200">4. 🏷️ 실검색 최적화 해시태그 (<span id="nb-active-tags-count">0</span>개 · 클릭해서 빼거나 추가 가능)</div>
                        <div class="text-[11px] text-slate-500">중구·서구·남구·북구·동구 등 타 도시 중복 지역은 자동으로 <b>대구</b>를 붙여 정확한 지역 검색자만 유입시킵니다.</div>
                    </div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="copyNaverBlogTags('hash')" class="px-3 py-1.5 rounded-lg bg-[#03c75a] hover:bg-[#02b350] text-white text-xs font-extrabold cursor-pointer">#해시태그 복사</button>
                        <button type="button" onclick="copyNaverBlogTags('comma')" class="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-extrabold cursor-pointer">쉼표(,) 태그 복사</button>
                    </div>
                </div>
                <div id="nb-tags-chips" class="flex flex-wrap items-center gap-1.5"></div>
                <div class="flex items-center gap-1.5 pt-1">
                    <input type="text" id="nb-custom-tag-input" onkeydown="if(event.key==='Enter'){event.preventDefault();addCustomNaverBlogTag();}" placeholder="추가할 태그 입력 (예: 대구범어동오피스, 수성알파시티) 후 Enter..." class="flex-1 rounded-lg border-slate-300 bg-white dark:bg-slate-900 text-xs font-bold px-2.5 py-1.5 focus:ring-[#03c75a] focus:border-[#03c75a]" />
                    <button type="button" onclick="addCustomNaverBlogTag()" class="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold cursor-pointer shrink-0">+ 태그 추가</button>
                </div>
            </div>

            <!-- 5. 1-Click Copy Action Buttons + 4등→1등 실전 발행 비법 -->
            <div class="bg-emerald-50/80 dark:bg-emerald-950/30 p-3 rounded-xl border-2 border-[#03c75a] space-y-2">
                <div class="flex flex-wrap items-center justify-between gap-1">
                    <span class="text-xs font-black text-emerald-950 dark:text-emerald-200">5. 📌 네이버 스마트에디터 ONE 원클릭 서식 복사</span>
                    <span class="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">상단 '현장 1줄 소감' 입력 후 완성 원고 복사 → 사진 9~12장 구간별 배치하면 1등 공략 준비 끝!</span>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <button type="button" onclick="copyNaverBlogFullHtml()" class="sm:col-span-6 py-3 px-3 rounded-xl bg-[#03c75a] hover:bg-[#02b350] text-white font-black text-xs sm:text-[13px] flex items-center justify-center gap-1.5 shadow-md cursor-pointer transition">
                        <span class="material-symbols-outlined text-[18px]">auto_awesome</span>
                        <span>📋 V5 완성 원고 전체 서식 복사 (요약카드+상권+비용+체크+Q&amp;A+표+명함)</span>
                    </button>
                    <button type="button" onclick="copyNaverBlogSpecAndFooterHtml()" class="sm:col-span-3 py-3 px-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-xs flex items-center justify-center gap-1 shadow-sm cursor-pointer transition">
                        <span class="material-symbols-outlined text-[17px]">fact_check</span>
                        <span>📌 스펙 표 + 명함만</span>
                    </button>
                    <button type="button" onclick="copyNaverBlogTableOnly()" class="sm:col-span-3 py-3 px-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-extrabold text-xs flex items-center justify-center gap-1 cursor-pointer transition">
                        <span class="material-symbols-outlined text-[17px]">table_chart</span>
                        <span>📊 표(18항목)만 복사</span>
                    </button>
                </div>
                <div class="text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-slate-900/60 rounded-lg px-3 py-2 border border-emerald-200 space-y-1">
                    <div class="font-black text-emerald-900 dark:text-emerald-300">🏆 4등에서 1등으로 올라가는 네이버 블로그 실전 발행 5계명</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-0.5 text-[11px]">
                        <div>① <b>대표사진 + 9~12장 분산 배치</b>: 사진 2~3장마다 글 1문단씩 교차 배치 (체류시간 2배 ↑)</div>
                        <div>② <b>사진 캡션 &amp; 지도 필수</b>: 사진 아래 설명란에 위 캡션 복사 + [장소(지도)] 1개 첨부</div>
                        <div>③ <b>홈페이지 사진 재사용 주의</b>: 블로그용 사진은 약간 자르기/밝기 보정 or 순서 변경해 업로드</div>
                        <div>④ <b>발행 후 1시간 무수정 + 첫 문단 본인 말투</b>: 소장님 1줄 소감으로 유사도 0% 유지!</div>
                    </div>
                </div>
            </div>
        </div>
    `;
    document.body.appendChild(modalWrap);
}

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
    _currentNaverBlogCustomKeyword = '';
    _currentNaverBlogFieldNote = '';
    _currentNaverBlogDisabledTags = new Set();
    _currentNaverBlogCustomTags = [];
    const fnInp = document.getElementById('nb-field-note-input');
    if (fnInp) fnInp.value = '';
    const kwInp = document.getElementById('nb-target-kw-input');
    if (kwInp) kwInp.value = '';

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
            ? 'px-2.5 py-1.5 rounded-lg bg-[#03c75a] text-white text-xs font-extrabold cursor-pointer'
            : 'px-2.5 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-xs font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogSafetyMode = setNaverBlogSafetyMode;

function setNaverBlogRichness(level) {
    _currentNaverBlogRichness = level;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbrich]').forEach(btn => {
        btn.className = btn.getAttribute('data-nbrich') === level
            ? 'px-2.5 py-1.5 rounded-lg bg-orange-600 text-white text-[11px] font-extrabold cursor-pointer'
            : 'px-2 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogRichness = setNaverBlogRichness;

function setNaverBlogTone(tone) {
    _currentNaverBlogTone = tone;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nbtone]').forEach(btn => {
        btn.className = btn.getAttribute('data-nbtone') === tone
            ? 'px-2 py-1.5 rounded-lg bg-slate-900 text-white text-[11px] font-extrabold cursor-pointer'
            : 'px-2 py-1.5 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer';
    });
    refreshNaverBlogModalContent();
}
window.setNaverBlogTone = setNaverBlogTone;

function setNaverBlogLinkMode(mode) {
    _currentNaverBlogLinkMode = mode;
    document.querySelectorAll('#naver-blog-seo-modal button[data-nblink]').forEach(btn => {
        btn.className = btn.getAttribute('data-nblink') === mode
            ? 'px-2.5 py-1 rounded-lg bg-[#03c75a] text-white text-[11px] font-extrabold cursor-pointer'
            : 'px-2.5 py-1 rounded-lg bg-white text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer';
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
    if (typeof showToast === 'function') showToast(`🎯 공략 키워드 변경: "${_currentNaverBlogCustomKeyword}" 기준으로 제목·본문 재최적화 완료!`);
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
            ? 'px-2.5 py-0.5 rounded-full bg-[#03c75a] text-white font-black text-xs'
            : (evalRes.score >= 75
                ? 'px-2.5 py-0.5 rounded-full bg-amber-500 text-white font-black text-xs'
                : 'px-2.5 py-0.5 rounded-full bg-rose-600 text-white font-black text-xs');
    }
    const pillsEl = document.getElementById('nb-seo-check-pills');
    if (pillsEl) {
        pillsEl.innerHTML = evalRes.checks.map(c =>
            `<span class="px-2 py-0.5 rounded-md border ${c.ok ? 'bg-white text-emerald-800 border-emerald-300' : 'bg-amber-50 text-amber-800 border-amber-300'}" title="${c.tip}">${c.ok ? '✓' : '△'} ${c.label}</span>`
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
            return `<button type="button" onclick="pickNaverBlogTargetKw('${safeJs}')" class="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer transition ${isActive ? 'bg-[#03c75a] text-white border-[#03c75a]' : 'bg-white border-emerald-200 text-emerald-900 hover:bg-emerald-100'}" title="클릭하면 이 키워드로 제목·본문 전체를 1등 최적화합니다">${isActive ? '★ ' : ''}${esc(k)}</button>`;
        }).join('');
    }

    const titleBox = document.getElementById('nb-title-options-box');
    if (titleBox) {
        titleBox.innerHTML = gen.titleObjects.map((obj, idx) => {
            const isSel = idx === _currentNaverBlogSelectedTitleIdx;
            const len = obj.text.length;
            const lenOk = len >= 24 && len <= 44;
            return `
                <div onclick="selectNaverBlogTitleIdx(${idx})" class="flex items-center justify-between gap-2 p-2 rounded-lg border cursor-pointer transition ${isSel ? 'bg-white border-[#03c75a] ring-1 ring-[#03c75a]/30 shadow-2xs' : 'bg-white/70 border-slate-200 hover:border-slate-300'}">
                    <div class="flex items-center gap-2 min-w-0 flex-1">
                        <input type="radio" name="nb_title_pick" ${isSel ? 'checked' : ''} class="text-[#03c75a] shrink-0" />
                        <span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-black shrink-0">${esc(obj.badge)}</span>
                        <span class="text-xs font-extrabold text-slate-900 truncate" title="${esc(obj.text)}">${esc(obj.text)}</span>
                        <span class="text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${lenOk ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}">${len}자</span>
                    </div>
                    <button type="button" onclick="copySingleNaverBlogTitle(${idx}, event)" class="px-2.5 py-1 rounded bg-[#03c75a] hover:bg-[#02b350] text-white text-[11px] font-extrabold shrink-0 cursor-pointer">제목 복사</button>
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
            photosStrip.innerHTML = imgs.slice(0, 12).map((u, idx) => `
                <a href="${esc(u)}" target="_blank" rel="noopener noreferrer" class="relative shrink-0 w-16 h-12 rounded-lg overflow-hidden border border-slate-200 hover:border-[#03c75a] block bg-slate-100" title="사진 ${idx + 1} 원본 보기">
                    <img src="${esc(u)}" alt="사진 ${idx + 1}" loading="lazy" class="w-full h-full object-cover" />
                    <span class="absolute top-0.5 left-0.5 px-1 py-0 rounded bg-black/70 text-white text-[9px] font-black">${idx + 1}</span>
                </a>
            `).join('');
        } else {
            photosPanel.classList.add('hidden');
        }
    }

    const labelEl = document.getElementById('nb-textarea-label');
    if (labelEl) {
        labelEl.textContent = _currentNaverBlogSafetyMode === 'ready_paste'
            ? '3. ✨ V5 완성형 상위노출 원고 (복붙 후 첫 문단만 내 말투로 살짝 다듬고 사진 9~12장을 구간별로 넣으세요)'
            : (_currentNaverBlogSafetyMode === 'skeleton'
                ? '3. 🛡️ 핵심 뼈대 가이드 (직접 타이핑 위주 · 초고속 작성용)'
                : '3. 🖥️ V5 보조 모니터용 1등 공략 대본 (상권분석·비용시뮬레이션·체크포인트·Q&A 5선 포함)');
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
            return `<button type="button" onclick="toggleNaverBlogTag('${safeJsTag}')" class="px-2 py-1 rounded-full text-[11.5px] font-extrabold border cursor-pointer transition ${active ? 'bg-emerald-50 text-[#028a3d] border-[#03c75a]/50 hover:bg-emerald-100' : 'bg-slate-100 text-slate-400 border-slate-200 line-through hover:bg-slate-200'}" title="${active ? '클릭하면 태그에서 제외' : '클릭하면 태그에 다시 포함'}">#${esc(tag)}</button>`;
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
        '📋 V5 완성 원고 전체(요약카드+상권분석+배치제안+비용계산+체크포인트+Q&A 5선+18항목 표+명함)가 복사되었습니다!'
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
    if (typeof showToast === 'function') showToast('📝 SEO 사진 설명(캡션) 5종이 복사되었습니다! 사진 아래 설명란에 붙여넣으세요.');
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
