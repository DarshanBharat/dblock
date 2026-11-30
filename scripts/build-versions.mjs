import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const V1_COMMIT = '47ad5fa';
const V2_COMMIT = '760a413';
const repoRoot = path.resolve(import.meta.dirname, '..');
const distDir = path.join(repoRoot, 'dist');
const v1DistDir = path.join(distDir, 'v1');
const v2DistDir = path.join(distDir, 'V2');
const v3DistDir = path.join(distDir, 'v3');
const downloadsDistDir = path.join(distDir, 'downloads');
const STANDALONE_FILENAME = 'DBLock-AI-v3-Standalone.html';

const v1Only = process.argv.includes('--v1-only');
const downloadsOnly = process.argv.includes('--downloads-only');

function run(cmd, args, cwd = repoRoot, extraEnv = {}) {
  execFileSync(cmd, args, {
    cwd,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv },
  });
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getShortCommit() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: repoRoot, encoding: 'utf8' }).trim();
  } catch {
    return 'v3';
  }
}

function writeRedirectHtml(targetDir, redirectTo, title) {
  fs.mkdirSync(targetDir, { recursive: true });
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0; url=${redirectTo}" />
    <title>Redirecting to ${title}...</title>
    <script>
      window.location.replace('${redirectTo}' + window.location.search + window.location.hash);
    </script>
  </head>
  <body>
    <p>Redirecting to <a href="${redirectTo}">${title}</a>...</p>
  </body>
</html>
`;
  fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
}

function injectSwitcher(indexPath, activeVersion) {
  if (!fs.existsSync(indexPath)) return;
  let html = fs.readFileSync(indexPath, 'utf8');
  const pill = (ver, label) =>
    ver === activeVersion
      ? `<span style="padding:4px 8px;border-radius:7px;background:#2563eb;color:#fff;font-weight:700;">${label}</span>`
      : `<a data-dblock-ver="${ver}" href="../${ver}/" style="padding:4px 8px;border-radius:7px;color:#e2e8f0;text-decoration:none;font-weight:600;">${label}</a>`;

  const switcherSnippet = `
    <div id="dblock-version-switcher" style="position:fixed;bottom:16px;right:16px;z-index:9999;display:inline-flex;align-items:center;gap:4px;padding:4px;border-radius:10px;background:rgba(15,23,42,0.92);border:1px solid rgba(148,163,184,0.3);box-shadow:0 8px 24px rgba(0,0,0,0.2);font-family:Inter,system-ui,sans-serif;font-size:12px;">
      ${pill('v1', 'v1')}
      ${pill('V2', 'V2')}
      ${pill('v3', 'v3')}
    </div>
    <script>
      (function () {
        document.querySelectorAll('[data-dblock-ver]').forEach(function (link) {
          link.addEventListener('click', function (e) {
            e.preventDefault();
            var target = link.getAttribute('data-dblock-ver');
            var base = window.location.pathname.replace(/\\/(v1|v2|v3|V1|V2|V3)(\\/.*)?$/, '/');
            if (!base.endsWith('/')) base += '/';
            window.location.href = base + target + '/' + window.location.hash;
          });
        });
      })();
    </script>`;
  html = html.replace('</body>', `${switcherSnippet}\n  </body>`);
  fs.writeFileSync(indexPath, html, 'utf8');
}

function buildV3() {
  console.log('\n=== Building v3 (latest) ===');
  fs.rmSync(distDir, { recursive: true, force: true });
  run('npx', ['vite', 'build']);

  // Copy root v3 build into dist/v3/ so both / and /v3/ serve v3
  const entries = fs.readdirSync(distDir);
  fs.mkdirSync(v3DistDir, { recursive: true });
  for (const entry of entries) {
    if (['v1', 'V1', 'v2', 'V2', 'v3', 'V3', 'downloads', 'Downloads'].includes(entry)) continue;
    fs.cpSync(path.join(distDir, entry), path.join(v3DistDir, entry), { recursive: true });
  }

  // Case-insensitive convenience redirect: /V3/ -> /v3/
  writeRedirectHtml(path.join(distDir, 'V3'), '../v3/', 'DBLock AI v3');
}

function buildDownloads() {
  console.log('\n=== Building v3 standalone HTML & /downloads ===');
  const tmpOutDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dblock-v3-standalone-'));

  try {
    run('npx', ['vite', 'build', '--outDir', tmpOutDir], repoRoot, {
      VITE_SINGLEFILE: 'true',
    });

    const builtHtmlPath = path.join(tmpOutDir, 'index.html');
    if (!fs.existsSync(builtHtmlPath)) {
      throw new Error(`Standalone build did not emit ${builtHtmlPath}`);
    }

    fs.rmSync(downloadsDistDir, { recursive: true, force: true });
    fs.mkdirSync(downloadsDistDir, { recursive: true });

    const standaloneDestPath = path.join(downloadsDistDir, STANDALONE_FILENAME);
    fs.copyFileSync(builtHtmlPath, standaloneDestPath);

    const fileSize = formatBytes(fs.statSync(standaloneDestPath).size);
    const shortCommit = getShortCommit();
    const buildDate = new Date().toISOString().slice(0, 10);

    const logoPath = path.join(repoRoot, 'src', 'assets', 'tcs-logo.svg');
    const logoDataUri = fs.existsSync(logoPath)
      ? `data:image/svg+xml;base64,${fs.readFileSync(logoPath).toString('base64')}`
      : '';

    const downloadsHtml = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%232563eb' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'><rect width='18' height='18' x='3' y='4' rx='2'/><path d='M3 10h18'/><path d='m9 16 2 2 4-4'/></svg>" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" rel="stylesheet" />
    <title>Downloads &mdash; DBLock AI</title>
    <style>
      :root {
        --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
        --font-display: 'Plus Jakarta Sans', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        --font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      }
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: var(--font-sans);
        background: #f5f5f7;
        color: #0f172a;
        -webkit-font-smoothing: antialiased;
        display: flex;
        flex-direction: column;
      }
      header {
        background: rgba(255, 255, 255, 0.92);
        backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(226, 232, 240, 0.85);
        position: sticky;
        top: 0;
        z-index: 20;
      }
      .header-inner {
        max-width: 960px;
        margin: 0 auto;
        padding: 14px 24px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 16px;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 12px;
        text-decoration: none;
        color: inherit;
      }
      .brand img {
        width: 88px;
        height: auto;
        display: block;
      }
      .brand-text strong {
        display: block;
        font-family: var(--font-display);
        font-size: 16px;
        font-weight: 700;
        letter-spacing: -0.02em;
        line-height: 1.1;
      }
      .brand-text strong span { color: #2563eb; }
      .brand-text small {
        display: block;
        font-size: 11px;
        color: #64748b;
        margin-top: 2px;
      }
      .back-link {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        padding: 8px 14px;
        border-radius: 10px;
        border: 1px solid #e2e8f0;
        background: #ffffff;
        color: #334155;
        text-decoration: none;
        font-size: 13px;
        font-weight: 600;
        transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
      }
      .back-link:hover {
        background: #f8fafc;
        border-color: #cbd5e1;
        color: #0f172a;
      }
      main {
        flex: 1;
        width: 100%;
        max-width: 960px;
        margin: 0 auto;
        padding: 40px 24px 56px;
      }
      .eyebrow {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #2563eb;
        margin: 0 0 10px;
      }
      h1 {
        font-family: var(--font-display);
        font-size: clamp(26px, 4vw, 34px);
        font-weight: 800;
        letter-spacing: -0.03em;
        margin: 0 0 10px;
        color: #0f172a;
      }
      .subtitle {
        margin: 0 0 28px;
        font-size: 15px;
        line-height: 1.6;
        color: #475569;
        max-width: 640px;
      }
      .card {
        background: #ffffff;
        border: 1px solid rgba(15, 23, 42, 0.07);
        border-radius: 18px;
        box-shadow: 0 1px 2px rgba(15, 23, 42, 0.03), 0 10px 28px -6px rgba(15, 23, 42, 0.06);
        padding: 28px;
      }
      .card-top {
        display: flex;
        flex-wrap: wrap;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        padding-bottom: 22px;
        border-bottom: 1px solid #f1f5f9;
      }
      .badges {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-bottom: 12px;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 600;
      }
      .badge-primary {
        background: #eff6ff;
        color: #1d4ed8;
        border: 1px solid #bfdbfe;
      }
      .badge-neutral {
        background: #f1f5f9;
        color: #475569;
      }
      .card h2 {
        font-family: var(--font-display);
        font-size: 21px;
        font-weight: 700;
        letter-spacing: -0.02em;
        margin: 0 0 8px;
        color: #0f172a;
      }
      .card-desc {
        margin: 0;
        font-size: 14px;
        line-height: 1.6;
        color: #475569;
        max-width: 580px;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
        margin: 22px 0 24px;
      }
      .meta-item {
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 12px;
        padding: 12px 14px;
      }
      .meta-item small {
        display: block;
        font-size: 11px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: #64748b;
        margin-bottom: 4px;
      }
      .meta-item strong {
        display: block;
        font-size: 13px;
        font-weight: 600;
        color: #0f172a;
        word-break: break-all;
      }
      .meta-item strong.mono {
        font-family: var(--font-mono);
        font-size: 12px;
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }
      .btn-primary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        padding: 12px 22px;
        border-radius: 12px;
        background: #2563eb;
        color: #ffffff;
        text-decoration: none;
        font-size: 14px;
        font-weight: 600;
        box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        transition: background 150ms ease, transform 150ms ease, box-shadow 150ms ease;
      }
      .btn-primary:hover {
        background: #1d4ed8;
        transform: translateY(-1px);
        box-shadow: 0 6px 18px rgba(37, 99, 235, 0.32);
      }
      .btn-secondary {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        padding: 12px 18px;
        border-radius: 12px;
        background: #ffffff;
        color: #334155;
        border: 1px solid #cbd5e1;
        text-decoration: none;
        font-size: 14px;
        font-weight: 600;
        transition: background 150ms ease, border-color 150ms ease, color 150ms ease;
      }
      .btn-secondary:hover {
        background: #f8fafc;
        border-color: #94a3b8;
        color: #0f172a;
      }
      .steps {
        margin-top: 24px;
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
        gap: 14px;
      }
      .step {
        background: #ffffff;
        border: 1px solid rgba(15, 23, 42, 0.065);
        border-radius: 14px;
        padding: 18px;
      }
      .step-num {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        border-radius: 999px;
        background: #eff6ff;
        color: #2563eb;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 10px;
      }
      .step h3 {
        font-family: var(--font-display);
        font-size: 14px;
        font-weight: 700;
        margin: 0 0 6px;
        color: #0f172a;
      }
      .step p {
        margin: 0;
        font-size: 13px;
        line-height: 1.55;
        color: #64748b;
      }
      footer {
        border-top: 1px solid #e2e8f0;
        background: #ffffff;
        padding: 16px 24px;
        font-size: 12px;
        color: #64748b;
        text-align: center;
      }
      @media (max-width: 600px) {
        .card { padding: 20px; }
        .actions { flex-direction: column; align-items: stretch; }
      }
    </style>
  </head>
  <body>
    <header>
      <div class="header-inner">
        <a class="brand" href="../v3/">
          ${logoDataUri ? `<img src="${logoDataUri}" alt="Tata Consultancy Services" />` : ''}
          <div class="brand-text">
            <strong>DBLock <span>AI</span></strong>
            <small>Accelerating Studies to Database Lock</small>
          </div>
        </a>
        <a class="back-link" href="../v3/">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
          Open Live v3 App
        </a>
      </div>
    </header>

    <main>
      <p class="eyebrow">Standalone Distribution</p>
      <h1>Download DBLock AI</h1>
      <p class="subtitle">
        Download a single, self-contained HTML file of DBLock AI v3 that you can email or share directly with your manager &mdash; no server, VPN, or installation required.
      </p>

      <section class="card" aria-labelledby="v3-download-heading">
        <div class="card-top">
          <div>
            <div class="badges">
              <span class="badge badge-primary">v3 &middot; Latest</span>
              <span class="badge badge-neutral">Single HTML File</span>
              <span class="badge badge-neutral">Self-Contained</span>
            </div>
            <h2 id="v3-download-heading">DBLock AI v3 (Standalone HTML)</h2>
            <p class="card-desc">
              Includes the complete v3 interactive experience &mdash; Portfolio View, Study Overview, Clinical Domains, Sites &amp; Countries, Subjects, Actions &amp; Simulations, and Target Settings &mdash; bundled into one shareable <code style="font-family:var(--font-mono);font-size:12px;background:#f1f5f9;padding:2px 6px;border-radius:5px;">.html</code> file.
            </p>
          </div>
        </div>

        <div class="meta-grid">
          <div class="meta-item">
            <small>File Name</small>
            <strong class="mono">${STANDALONE_FILENAME}</strong>
          </div>
          <div class="meta-item">
            <small>File Size</small>
            <strong>${fileSize}</strong>
          </div>
          <div class="meta-item">
            <small>Version</small>
            <strong>v3 (${shortCommit})</strong>
          </div>
          <div class="meta-item">
            <small>Built</small>
            <strong>${buildDate}</strong>
          </div>
        </div>

        <div class="actions">
          <a class="btn-primary" href="./${STANDALONE_FILENAME}" download="${STANDALONE_FILENAME}">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
            Download v3 HTML File (${fileSize})
          </a>
          <a class="btn-secondary" href="./${STANDALONE_FILENAME}" target="_blank" rel="noopener">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>
            Preview Standalone File
          </a>
        </div>
      </section>

      <section class="steps" aria-label="How to share">
        <div class="step">
          <div class="step-num">1</div>
          <h3>Download the file</h3>
          <p>Click the download button above to save <strong>${STANDALONE_FILENAME}</strong> to your computer.</p>
        </div>
        <div class="step">
          <div class="step-num">2</div>
          <h3>Share with your manager</h3>
          <p>Attach the single HTML file to an email, Teams message, or Slack thread &mdash; no zip archive needed.</p>
        </div>
        <div class="step">
          <div class="step-num">3</div>
          <h3>Double-click to open</h3>
          <p>Opens directly in Chrome, Edge, Safari, or Firefox with full interactive charts and workflows.</p>
        </div>
      </section>
    </main>

    <footer>
      DBLock AI &middot; Predictive Database Lock Decision Engine &middot; Standalone v3 Bundle
    </footer>
  </body>
</html>
`;

    fs.writeFileSync(path.join(downloadsDistDir, 'index.html'), downloadsHtml, 'utf8');
    writeRedirectHtml(path.join(distDir, 'Downloads'), '../downloads/', 'DBLock AI Downloads');

    console.log(`Generated ${standaloneDestPath} (${fileSize})`);
  } finally {
    fs.rmSync(tmpOutDir, { recursive: true, force: true });
  }
}

function buildFromCommit(commitHash, label, outDir, redirectDir, redirectTarget) {
  console.log(`\n=== Building ${label} (${commitHash}) ===`);

  try {
    execSync(`git cat-file -e ${commitHash}^{commit}`, { cwd: repoRoot, stdio: 'ignore' });
  } catch {
    throw new Error(
      `Commit ${commitHash} was not found in git history. Ensure a full git clone (fetch-depth: 0) is available.`
    );
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `dblock-${label.toLowerCase()}-`));
  try {
    run('git', ['worktree', 'add', '--detach', tmpDir, commitHash]);

    const rootNodeModules = path.join(repoRoot, 'node_modules');
    const tmpNodeModules = path.join(tmpDir, 'node_modules');
    if (fs.existsSync(rootNodeModules) && !fs.existsSync(tmpNodeModules)) {
      fs.symlinkSync(rootNodeModules, tmpNodeModules, 'dir');
    }

    fs.rmSync(outDir, { recursive: true, force: true });
    run('npx', ['vite', 'build', '--outDir', outDir], tmpDir);

    injectSwitcher(path.join(outDir, 'index.html'), label);
    writeRedirectHtml(redirectDir, redirectTarget, `DBLock AI ${label}`);
  } finally {
    try {
      run('git', ['worktree', 'remove', '--force', tmpDir]);
    } catch {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  }
}

if (downloadsOnly) {
  buildDownloads();
  console.log('\n=== Downloads build complete: /downloads/ ===\n');
} else {
  if (!v1Only) {
    buildV3();
    buildDownloads();
    buildFromCommit(V2_COMMIT, 'V2', v2DistDir, path.join(distDir, 'v2'), '../V2/');
  }
  buildFromCommit(V1_COMMIT, 'v1', v1DistDir, path.join(distDir, 'V1'), '../v1/');
  console.log('\n=== Multi-version build complete: /, /v1/, /V2/, /v3/, /downloads/ ===\n');
}
