# PoC: GitHub OAuth in front of the segment data

Proves the mechanism end to end on Netlify: log in with GitHub, a serverless
function checks that the account has push access to this repo, and only then
does it hand back the polygons. Nothing here changes the published map.

## What is real and what is not

The gate is real: `private-data/` sits outside the publish directory, so
Netlify never serves it as a static file. The only way to it is
`/api/segmentos`, which refuses anyone who is not a collaborator.

**The secrecy is not real yet, because this repository is public.** The same
polygons are already on `main` and already served from GitHub Pages, so
committing them here exposes nothing new — but anyone can read them straight
from github.com without ever meeting the gate. The PoC answers "can Netlify
gate this?", not "is this data protected?".

To make it real, pick one:

- make this repository private (Pages then needs a paid plan, or you drop Pages);
- move `private-data/` to a separate private repository and have the build pull it;
- put the files in Netlify Blobs and read them from the function instead of disk.

Until then, treat the deployed PoC as a demo.

## Layout

| path | role |
|---|---|
| `netlify.toml` | `publish = "poc"`, functions dir, `included_files` for the data |
| `netlify/functions/auth-start.js` | redirects to GitHub with a `state` the page generated |
| `netlify/functions/auth-callback.js` | swaps the grant code for a token, server-side |
| `netlify/functions/segmentos.js` | the gate: `/user` → collaborator check → file |
| `poc/index.html` | login button, then a Leaflet map fed from `/api/segmentos` |
| `private-data/*.geojson` | one file per mountain range, never published |

The layer is split by mountain range for a reason: a Netlify function response
is capped at 6 MiB, and the whole simplified layer is 7.39 MB. Split, the
largest range is 2.34 MiB.
