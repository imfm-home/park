const SESSION_TTL = 8 * 60 * 60;
const LOGIN_WINDOW = 15 * 60;
const MAX_LOGIN_ATTEMPTS = 5;

function json(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "Vary": "Origin",
      ...cors
    }
  });
}
function corsHeaders(origin, env) {
  if (!origin || origin !== env.ALLOWED_ORIGIN) return {};
  return {
    "Access-Control-Allow-Origin": env.ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };
}
function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map(x => x.toString(16).padStart(2, "0")).join("");
}
async function sha256(value) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map(x => x.toString(16).padStart(2, "0")).join("");
}
function bearer(request) {
  const m = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
  return m ? m[1] : "";
}
async function session(request, env) {
  const token = bearer(request);
  if (!token) return null;
  const key = "session:" + await sha256(token);
  const raw = await env.AUTH_KV.get(key);
  if (!raw) return null;
  try { return { key, data: JSON.parse(raw) }; } catch { return null; }
}
function allowedPath(name) {
  const paths = {
    parks: "data/parks.json",
    notices: "data/notices.json",
    audit: "logs/audit-log.json"
  };
  return paths[name] || null;
}
function encodeBase64Utf8(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
function decodeBase64Utf8(value) {
  const binary = atob(value.replace(/\n/g, ""));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
async function githubGet(path, env) {
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}?ref=${encodeURIComponent(env.GITHUB_BRANCH || "main")}`;
  const r = await fetch(url, { headers: githubHeaders(env) });
  if (r.status === 404) return { content: null, sha: null };
  if (!r.ok) throw new Error(`GitHub 읽기 오류 (${r.status})`);
  const j = await r.json();
  return { content: decodeBase64Utf8(j.content || ""), sha: j.sha };
}
function githubHeaders(env) {
  return {
    "Authorization": `Bearer ${env.GITHUB_TOKEN}`,
    "Accept": "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "Content-Type": "application/json",
    "User-Agent": "park-management-worker"
  };
}
async function githubPut(path, content, sha, message, env) {
  const url = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${path}`;
  const body = {
    message,
    content: encodeBase64Utf8(content),
    branch: env.GITHUB_BRANCH || "main"
  };
  if (sha) body.sha = sha;
  const r = await fetch(url, {
    method: "PUT",
    headers: githubHeaders(env),
    body: JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.message || `GitHub 저장 오류 (${r.status})`);
  return j;
}
async function writeAudit(env, entry) {
  const path = "logs/audit-log.json";
  const old = await githubGet(path, env);
  let logs = [];
  if (old.content) {
    try { logs = JSON.parse(old.content); } catch { logs = []; }
  }
  logs.unshift(entry);
  if (logs.length > 1000) logs = logs.slice(0, 1000);
  await githubPut(path, JSON.stringify(logs, null, 2), old.sha, "관리자 변경 이력 기록", env);
}
function checkEnv(env) {
  return !!(env.ALLOWED_ORIGIN && env.ADMIN_USERNAME && env.ADMIN_PASSWORD &&
    env.AUTH_KV && env.GITHUB_TOKEN && env.GITHUB_OWNER && env.GITHUB_REPO);
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    const cors = corsHeaders(origin, env);
    if (!checkEnv(env)) return json({ success: false, message: "Worker 환경변수 및 AUTH_KV/GitHub 설정을 확인하세요." }, 500, cors);

    if (request.method === "OPTIONS") {
      if (!origin || origin !== env.ALLOWED_ORIGIN) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers: { ...cors, "Vary": "Origin" } });
    }
    if (origin && origin !== env.ALLOWED_ORIGIN) return json({ success: false, message: "허용되지 않은 Origin입니다." }, 403);

    const url = new URL(request.url);
    const path = url.pathname;

    if (path === "/health" && request.method === "GET") {
      return json({ success: true, worker: "OK", kv: "OK" }, 200, cors);
    }

    if (path === "/api/login" && request.method === "POST") {
      let body;
      try { body = await request.json(); } catch { return json({ success: false, message: "요청 형식이 올바르지 않습니다." }, 400, cors); }
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      const attemptKey = "login-attempt:" + await sha256(ip);
      const attempts = Number(await env.AUTH_KV.get(attemptKey) || 0);
      if (attempts >= MAX_LOGIN_ATTEMPTS) return json({ success: false, message: "로그인 시도 횟수를 초과했습니다. 15분 후 다시 시도하세요." }, 429, cors);
      if (String(body.username || "") !== env.ADMIN_USERNAME || String(body.password || "") !== env.ADMIN_PASSWORD) {
        await env.AUTH_KV.put(attemptKey, String(attempts + 1), { expirationTtl: LOGIN_WINDOW });
        return json({ success: false, message: "아이디 또는 비밀번호가 올바르지 않습니다." }, 401, cors);
      }
      await env.AUTH_KV.delete(attemptKey);
      const token = randomToken();
      await env.AUTH_KV.put("session:" + await sha256(token), JSON.stringify({
        username: env.ADMIN_USERNAME, createdAt: Date.now()
      }), { expirationTtl: SESSION_TTL });
      return json({ success: true, username: env.ADMIN_USERNAME, token, expiresIn: SESSION_TTL }, 200, cors);
    }

    if (path === "/api/me" && request.method === "GET") {
      const s = await session(request, env);
      return s
        ? json({ success: true, username: s.data.username }, 200, cors)
        : json({ success: false, message: "로그인이 필요합니다." }, 401, cors);
    }

    if (path === "/api/logout" && request.method === "POST") {
      const s = await session(request, env);
      if (s) await env.AUTH_KV.delete(s.key);
      return json({ success: true }, 200, cors);
    }

    const s = await session(request, env);
    if (!s) return json({ success: false, message: "인증이 필요합니다." }, 401, cors);

    if (path === "/api/data" && request.method === "GET") {
      const name = url.searchParams.get("name") || "";
      const file = allowedPath(name);
      if (!file || name === "audit") return json({ success: false, message: "허용되지 않은 데이터입니다." }, 400, cors);
      try {
        const result = await githubGet(file, env);
        const fallback = name === "notices" ? "[]" : "[]";
        return json({ success: true, data: result.content ? JSON.parse(result.content) : JSON.parse(fallback) }, 200, cors);
      } catch (e) {
        return json({ success: false, message: e.message }, 502, cors);
      }
    }

    if (path === "/api/data" && request.method === "PUT") {
      let body;
      try { body = await request.json(); } catch { return json({ success: false, message: "요청 형식이 올바르지 않습니다." }, 400, cors); }
      const name = String(body.name || "");
      const file = allowedPath(name);
      if (!file || !["parks", "notices"].includes(name)) return json({ success: false, message: "허용되지 않은 데이터입니다." }, 400, cors);
      if (!Array.isArray(body.data)) return json({ success: false, message: "데이터는 배열이어야 합니다." }, 400, cors);
      if (JSON.stringify(body.data).length > 1_500_000) return json({ success: false, message: "저장 용량 제한을 초과했습니다." }, 413, cors);
      try {
        const old = await githubGet(file, env);
        await githubPut(file, JSON.stringify(body.data, null, 2), old.sha, `관리자 데이터 수정: ${name}`, env);
        await writeAudit(env, {
          at: new Date().toISOString(),
          username: s.data.username,
          action: "update",
          target: file,
          count: body.data.length
        });
        return json({ success: true, message: "GitHub에 저장했습니다.", path: file }, 200, cors);
      } catch (e) {
        return json({ success: false, message: e.message }, 502, cors);
      }
    }

    if (path === "/api/audit" && request.method === "GET") {
      try {
        const result = await githubGet("logs/audit-log.json", env);
        return json({ success: true, data: result.content ? JSON.parse(result.content) : [] }, 200, cors);
      } catch (e) {
        return json({ success: false, message: e.message }, 502, cors);
      }
    }

    return json({ success: false, message: "요청한 API를 찾을 수 없습니다." }, 404, cors);
  }
};