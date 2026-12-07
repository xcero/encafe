// Step 1 of the OAuth flow. The browser lands here, we bounce it to GitHub.
// No secret is used at this step, only the client id.
const SCOPE = 'read:user public_repo';

exports.handler = async (event) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return { statusCode: 500, body: 'GITHUB_CLIENT_ID is not set' };
  }

  // The caller generates `state`, keeps a copy in sessionStorage and sends it
  // here. On the way back the page compares the two. That is what stops a
  // third party from feeding us a callback we never started.
  const state = (event.queryStringParameters && event.queryStringParameters.state) || '';
  if (!/^[A-Za-z0-9._-]{8,128}$/.test(state)) {
    return { statusCode: 400, body: 'missing or malformed state' };
  }

  const redirectUri = `${siteUrl(event)}/api/auth-callback`;
  const url =
    'https://github.com/login/oauth/authorize' +
    `?client_id=${encodeURIComponent(clientId)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri)}` +
    `&scope=${encodeURIComponent(SCOPE)}` +
    `&state=${encodeURIComponent(state)}`;

  return { statusCode: 302, headers: { Location: url }, body: '' };
};

function siteUrl(event) {
  // URL is set by Netlify in production; fall back to the request host so the
  // same code works under `netlify dev` on localhost.
  if (process.env.URL) return process.env.URL;
  const host = event.headers['x-forwarded-host'] || event.headers.host;
  const proto = event.headers['x-forwarded-proto'] || 'http';
  return `${proto}://${host}`;
}
