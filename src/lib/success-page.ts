// The download page a buyer lands on after Stripe. Same kit and palette as the landing page.
import { ARROW, esc, head, SCRIPTS } from "./html";
import type { Plan } from "./plans";

function shell(title: string, body: string): string {
  return `<!doctype html>
<html lang="en" data-type="software" data-radius="soft" data-buttons="solid" data-ground="sky" data-motion>
<head>
${head({ title, description: "Download the Lead Intel installer for Windows, macOS or Linux.", noindex: true, extra: '<link rel="stylesheet" href="/styles/success.css">' })}
</head>
<body id="top">
<header class="nav">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#main">Skip to content</a>
    <a class="nav__logo" href="/">Lead Intel</a>
    <div class="nav__actions"><a class="nav__link" href="/#faq">Questions</a></div>
  </div>
</header>
<main id="main">
${body}
</main>
${SCRIPTS}
</body>
</html>`;
}

export function purchaseNotFoundPage(): string {
  return shell(
    "Purchase not found · Lead Intel",
    `  <section class="section dl" aria-labelledby="dl-h">
    <div class="wrap">
      <div class="section-head">
        <h1 id="dl-h" class="dl__title">We could not find that purchase</h1>
        <p class="t-lead muted">This page needs the link Stripe sent you back to after paying. If you just paid, wait a few seconds and reload. Your Stripe receipt email confirms the payment too.</p>
      </div>
      <div class="btn-row"><a class="btn btn--primary" href="/">Go to the home page${ARROW}</a></div>
    </div>
  </section>`,
  );
}

export function downloadPage(opts: { plan: Plan; sessionId: string; repo: string | null }): string {
  const { plan, repo } = opts;
  const q = `?session_id=${encodeURIComponent(opts.sessionId)}`;
  const hasUpdater = plan.id !== "starter";
  const notes = [
    "Everything goes into a folder called <b>LeadIntel</b> in your user folder.",
    "The app opens in your browser at <code>http://localhost:3000</code> and runs while its window is open.",
    "To change your AI key later, edit <code>LeadIntel/app/.env</code> and start Lead Intel again.",
    hasUpdater
      ? "To update, use the <b>Update Lead Intel</b> shortcut. It backs up your leads first."
      : "If something breaks, run the installer again. It keeps your settings and repairs the install.",
    ...(plan.id === "agency"
      ? ["Demo-site publishing is optional; the installer asks for your GitHub repo and portal PIN."]
      : []),
  ];

  return shell(
    `Download your installer · Lead Intel ${plan.name}`,
    `  <section class="section dl" aria-labelledby="dl-h">
    <div class="wrap">
      <div class="section-head">
        <p class="pill"><span>Payment received</span><span class="muted">Lead Intel ${esc(plan.name)}</span></p>
        <h1 id="dl-h" class="dl__title">Download your installer</h1>
        <p class="t-lead muted">Bookmark this page: it is your download link. Have your AI key ready; the installer asks for it and tests it before saving.</p>
      </div>
      <div class="grid dl__grid">
        <article class="card span-6 m-nolift">
          <h2 class="dl__os">Windows 10 and 11</h2>
          <p>One file, no admin rights.</p>
          <a class="btn btn--primary dl__btn" href="/api/download/windows${esc(q)}" download>Download for Windows</a>
          <ol class="dl__steps">
            <li>Open Downloads and double-click <b>lead-intel-installer.bat</b>.</li>
            <li>If Windows shows a blue &ldquo;Windows protected your PC&rdquo; box, click <b>More info</b>, then <b>Run anyway</b>.</li>
            <li>Answer the questions. When it finishes, open the <b>Lead Intel</b> shortcut on your desktop.</li>
          </ol>
        </article>
        <article class="card span-6 m-nolift">
          <h2 class="dl__os">macOS and Linux</h2>
          <p>Runs in Terminal, no sudo.</p>
          <a class="btn btn--primary dl__btn" href="/api/download/unix${esc(q)}" download>Download for macOS or Linux</a>
          <ol class="dl__steps">
            <li>Open <b>Terminal</b>. On a Mac press Cmd+Space, type Terminal, press Enter.</li>
            <li>Paste <code>bash ~/Downloads/lead-intel-installer.sh</code> and press Enter. Downloaded it twice? Use the newest name in quotes, such as <code>"lead-intel-installer (1).sh"</code>.</li>
            <li>Answer the questions. On a Mac, start it later from <b>Lead Intel</b> on your Desktop.</li>
          </ol>
        </article>
      </div>
      <div class="dl__notes">
        <h2 class="t-label">Good to know</h2>
        <ul class="checks">${notes.map((n) => `<li>${n}</li>`).join("")}</ul>
        ${repo ? `<p class="muted">Lead Intel is open source: <a class="link" href="${esc(repo)}">${esc(repo.replace(/^https:\/\//, ""))}</a></p>` : ""}
      </div>
    </div>
  </section>`,
  );
}
