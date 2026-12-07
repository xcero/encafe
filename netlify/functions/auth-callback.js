// Step 2. GitHub sends the browser back here with a short-lived grant code.
// We trade it for an access token server-side, so the client secret never
// leaves Netlify, then hand the token to the page.
exports.handler = async (event) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return { statusCode: 500, body: 'GitHub OAuth app credentials are not set' };
  }

  const q = event.queryStringParameters || {};
  if (q.error) return { statusCode: 400, body: `GitHub returned: ${q.error}` };
  if (!q.code) return { statusCode: 400, body: 'missing code' };

  const res = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code: q.code,
    }),
  });
  const data = await res.json();
  if (!data.access_token) {
    return { statusCode: 401, body: `no token: ${data.error || 'unknown error'}` };
  }

  // Token goes back in the URL fragment, not the query string: fragments are
  // not sent to the server and do not land in proxy or CDN logs. The page
  // reads it, stores it in sessionStorage and clears the bar.
  const back =
    `${siteUrl(event)}/#token=${encodeURIComponent(data.access_token)}` +
    `&state=${encodeURIComponent(q.state || '')}`;
  return { statusCode: 302, headers: { Location: back }, body: '' };
};

function siteUrl(event) {
  if (process.env.URL) return process.env.URL;
  const host = event.headers['x-forwarded-host'] || event.headers.host;
  const proto = event.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${host}`;
}
