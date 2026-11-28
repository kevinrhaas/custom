// Simplified drawings of the Google screens a keeper uses, with the thing to press
// ringed. They are drawings, not screenshots: they follow the theme and never show
// anyone's real files. Colors come from CSS (.gp-*) so both themes work.

const ring = (x, y, w, h) => `<rect class="gp-ring" x="${x}" y="${y}" width="${w}" height="${h}" rx="9"/>`;
const tag = (x, y, n) => `<g class="gp-tag"><circle cx="${x}" cy="${y}" r="11"/><text x="${x}" y="${y + 4.5}" text-anchor="middle">${n}</text></g>`;

/** Google Drive: a folder's Share window, General access and Copy link. */
export const DRIVE_SHARE = `
<svg class="gp" viewBox="0 0 360 230" role="img" aria-label="Drawing of the Google Drive Share window. Under General access, Anyone with the link is chosen, as Viewer, and Copy link is at the bottom left.">
  <rect class="gp-win" x="6" y="6" width="348" height="218" rx="12"/>
  <text class="gp-h" x="24" y="36">Share "Our album photos"</text>
  <rect class="gp-box" x="24" y="48" width="312" height="30" rx="6"/>
  <text class="gp-dim" x="34" y="67">Add people, groups and calendar events</text>
  <text class="gp-b" x="24" y="104">General access</text>
  <circle class="gp-globe" cx="38" cy="128" r="12"/>
  <path class="gp-line" d="M26 128h24M38 116c-6 7-6 17 0 24M38 116c6 7 6 17 0 24"/>
  <text class="gp-t" x="58" y="125">Anyone with the link ▾</text>
  <text class="gp-dim" x="58" y="142">Anyone on the internet with the link can view</text>
  <text class="gp-t" x="276" y="130">Viewer ▾</text>
  ${ring(52, 110, 158, 22)}${tag(222, 121, 1)}
  ${ring(268, 113, 70, 24)}
  <rect class="gp-btn-o" x="24" y="176" width="100" height="32" rx="16"/>
  <text class="gp-link" x="74" y="197" text-anchor="middle">⧉ Copy link</text>
  ${ring(18, 170, 112, 44)}${tag(142, 192, 2)}
  <rect class="gp-btn" x="276" y="176" width="60" height="32" rx="16"/>
  <text class="gp-btn-t" x="306" y="197" text-anchor="middle">Done</text>
</svg>`;

/** Google Cloud: Credentials page, Create credentials, API key. */
export const CLOUD_KEY = `
<svg class="gp" viewBox="0 0 360 220" role="img" aria-label="Drawing of the Google Cloud Credentials page. Create credentials is at the top, and API key is the first choice in its menu.">
  <rect class="gp-win" x="6" y="6" width="348" height="208" rx="12"/>
  <rect class="gp-bar" x="6" y="6" width="348" height="34" rx="12"/>
  <text class="gp-t" x="22" y="28">Google Cloud   ·   APIs &amp; Services</text>
  <text class="gp-h" x="22" y="68">Credentials</text>
  <text class="gp-link" x="140" y="68">＋ Create credentials</text>
  ${ring(132, 50, 150, 26)}${tag(294, 63, 1)}
  <rect class="gp-menu" x="140" y="82" width="200" height="104" rx="8"/>
  <text class="gp-b" x="154" y="106">API key</text>
  <text class="gp-dim" x="154" y="121">Identifies your project with a key</text>
  ${ring(146, 88, 188, 42)}${tag(334, 88, 2)}
  <text class="gp-t" x="154" y="152">OAuth client ID</text>
  <text class="gp-t" x="154" y="174">Service account</text>
  <text class="gp-dim" x="22" y="102">API keys</text>
  <rect class="gp-box" x="22" y="112" width="104" height="22" rx="5"/>
  <text class="gp-dim" x="30" y="127">AIza…</text>
</svg>`;
