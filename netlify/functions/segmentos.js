// The gate. Serves one mountain range of segment polygons, but only to a
// GitHub account with push access to the repo.
//
// The data lives in private-data/, which is outside the publish directory, so
// it is never reachable as a static file. It gets into the function through
// `included_files` in netlify.toml.
const fs = require('fs');
const path = require('path');

const OWNER = process.env.GITHUB_OWNER || 'xcero';
const REPO = process.env.GITHUB_REPO || 'encafe';

// Explicit allowlist. Never build a path out of user input.
const RANGES = new Set([
  'apaneca-ilamatepec',
  'balsamo-quezaltepec',
  'tecapa-chinameca',
  'cacahuatique-nahuaterique',
  'alotepec-metapan',
  'chinchotepec',
]);

exports.handler = async (event) => {
  const auth = event.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) return json(401, { error: 'no token' });

  const range = (event.queryStringParameters || {}).range || '';
  if (!RANGES.has(range)) return json(400, { error: 'unknown range' });

  const gh = { Authorization: `Bearer ${token}`, 'User-Agent': 'encafe-poc', Accept: 'application/vnd.github+json' };

  // Who is this token?
  const me = await fetch('https://api.github.com/user', { headers: gh });
  if (!me.ok) return json(401, { error: 'token rejected by GitHub' });
  const { login } = await me.json();

  // Is that account a collaborator? This endpoint itself requires push access
  // on the repo, so a token from an outsider cannot even ask the question.
  const check = await fetch(
    `https://api.github.com/repos/${OWNER}/${REPO}/collaborators/${encodeURIComponent(login)}`,
    { headers: gh }
  );
  if (check.status !== 204) {
    return json(403, { error: `${login} is not a collaborator on ${OWNER}/${REPO}` });
  }

  const file = findData(`${range}.geojson`);
  if (!file) return json(500, { error: 'data file not bundled with the function' });

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      // Private: a shared cache must never keep this.
      'Cache-Control': 'private, max-age=300',
    },
    body: fs.readFileSync(file, 'utf8'),
  };
};

// included_files land relative to the function bundle, and the exact root has
// moved between Netlify builds. Try the candidates rather than guess.
function findData(name) {
  const roots = [
    path.join(process.cwd(), 'private-data'),
    path.join(__dirname, 'private-data'),
    path.join(__dirname, '..', '..', 'private-data'),
    '/var/task/private-data',
  ];
  for (const r of roots) {
    const p = path.join(r, name);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function json(statusCode, obj) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}
