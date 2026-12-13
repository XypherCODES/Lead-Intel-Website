/*
  Lead Intel landing page.
  kind: software. Deal: hero centred (gradient-mesh in the hero window, sky ground), nav-mega, footer-columns,
  close-word, rhythm dark-band, buttons solid, mark wordmark, radius soft; palette cool-grey-cobalt, type chivo;
  card grounds grain-gradient (features, still); moment marquee-row (trades, last row of the dark band).
*/
import { ARROW, esc, head, SCRIPTS } from "./html";
import { formatPrice, PLANS } from "./plans";

const GRAIN = (seed: number, palette: string, calmY = 0.6) =>
  `data-fx="grain-gradient" data-fx-seed="${seed}" data-fx-palette='${palette}' data-fx-params='{"speed":0,"grainMotion":0,"calm":0.2,"calmX":0.4,"calmY":${calmY},"tint":0.6,"contrast":0.55}' style="--calm-k:0%"`;
const SKY = '{"bg":"#c6d3df","surface":"#d6e0e9","ink":"#25303a","muted":"#5d6873","accent":"#3f6a92"}';
const SAND = '{"bg":"#d9ccb7","surface":"#e9e0d2","ink":"#2a2622","muted":"#6f675c","accent":"#a8794a"}';
const SAGE = '{"bg":"#cdd6c6","surface":"#dce3d6","ink":"#262d24","muted":"#5f6a5a","accent":"#6c8e63"}';

const TICK = '<svg class="ui-term__tick" viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.4 2.8 2.8 6.2-6.4"/></svg>';
const CHECK_BOX = '<span class="ui-check__box"><svg viewBox="0 0 16 16"><path d="m4.5 8.2 2.3 2.3 4.7-5"/></svg></span>';

const TRADES = [
  "Dentists", "Roofers", "Plumbers", "Hair salons", "Electricians", "Physiotherapists",
  "Florists", "Accountants", "Landscapers", "Car repair", "Dog groomers", "Bakeries",
];

const FAQ: [string, string][] = [
  ["Do I need to know how to code?", "No. You run one file. It installs Node.js, the app and its database into one folder, then asks for your AI key. The app itself stays free under AGPL-3.0."],
  ["Which AI providers work?", "Any API that speaks the OpenAI format: OpenAI, OpenRouter, Google Gemini, Mistral, DeepSeek, or a model you run yourself with Ollama."],
  ["What does the AI cost me?", "You pay your provider directly for what you use. Drafts are short, so a small model such as gpt-4o-mini keeps the bill low."],
  ["Where are my leads stored?", "In a SQLite file on your own computer. Nothing is sent to us; AI calls go straight from your machine to your provider."],
  ["Which systems does it run on?", "Windows 10 and 11, macOS and Linux. The installer needs no admin rights and uses Chrome or Edge if you have them."],
  ["Is support included?", "No. The installer is self-serve and checks each step as it goes. Bugs in the app go to the GitHub issue tracker."],
];

export function landingPage(opts: { repo: string | null; currency: string; canceled: boolean; checkoutError: boolean }): string {
  const { repo, currency } = opts;
  const from = formatPrice(Math.min(...PLANS.map((p) => p.priceCents)), currency);
  const repoHref = repo ? esc(repo) : "#faq";
  const repoShort = repo ? esc(repo.replace(/^https:\/\//, "")) : "";

  const notice = opts.canceled
    ? '<p class="notice" role="status">Checkout was canceled. You were not charged.</p>'
    : opts.checkoutError
      ? '<p class="notice notice--warn" role="alert">Checkout could not start. Try again in a minute.</p>'
      : "";

  const plans = PLANS.map((plan) => {
    const featured = !!plan.highlight;
    const perks = plan.perks.map((p) => `<li>${esc(p)}</li>`).join("");
    return `<article class="card card--plan span-4${featured ? " is-featured" : ""} m-nolift">
          <h3>${esc(plan.name)}${featured ? ' <span class="badge">Most popular</span>' : ""}</h3>
          <p class="plan-for">${esc(plan.tagline)}</p>
          <p class="price"><span class="t-stat">${esc(formatPrice(plan.priceCents, currency))}</span><span class="muted">one-time</span></p>
          <form action="/api/checkout" method="post">
            <input type="hidden" name="plan" value="${esc(plan.id)}">
            <button class="btn ${featured ? "btn--primary" : "btn--secondary"}" type="submit">Get ${esc(plan.name)}</button>
          </form>
          <ul class="checks">${perks}</ul>
        </article>`;
  }).join("\n        ");

  const faq = FAQ.map(([q, a]) => `<div class="faq__item"><h3>${esc(q)}</h3><p>${esc(a)}</p></div>`).join("\n          ");

  const hub = JSON.stringify({
    layout: "hub",
    alt: "Lead Intel connects to OpenAI, OpenRouter, Google Gemini, Mistral, DeepSeek and Ollama.",
    center: { label: "Lead Intel" },
    spokes: [
      { label: "OpenAI", icon: "openai" },
      { label: "OpenRouter", icon: "openrouter" },
      { label: "Gemini", icon: "gemini" },
      { label: "Mistral", icon: "mistral" },
      { label: "DeepSeek", icon: "deepseek" },
      { label: "Ollama", icon: "ollama" },
    ],
  });

  return `<!doctype html>
<html lang="en" data-type="software" data-radius="soft" data-buttons="solid" data-ground="sky" data-motion>
<head>
${head({
  title: "Lead Intel: a local lead finder for web designers and agencies",
  description: `Lead Intel searches Google Maps, checks every website, scores each business and drafts your first message. Open source, runs on your computer, one-click installer from ${from}.`,
  extra: `<link rel="stylesheet" href="/assets/ui/window/fragment.css">
<link rel="stylesheet" href="/assets/ui/chat/fragment.css">
<link rel="stylesheet" href="/assets/ui/search/fragment.css">
<link rel="stylesheet" href="/assets/ui/stat/fragment.css">
<link rel="stylesheet" href="/assets/ui/toggles/fragment.css">
<link rel="stylesheet" href="/assets/ui/notify/fragment.css">
<link rel="stylesheet" href="/assets/ui/terminal-run/fragment.css">
<link rel="stylesheet" href="/assets/ui/checklist/fragment.css">
<link rel="stylesheet" href="/assets/diagrams/diagram.css">
<script>document.documentElement.classList.add('mo-js');setTimeout(()=>document.documentElement.classList.add('mo-safe'),2500)</script>
<link rel="modulepreload" href="/assets/moments/moments.js"><link rel="modulepreload" href="/assets/moments/lib.js"><link rel="modulepreload" href="/assets/moments/marquee-row/moment.js">
<link rel="stylesheet" href="/styles/landing.css">`,
})}
</head>
<body id="top">
<!-- deal: hero centred, nav-mega, close-word, footer-columns, rhythm dark-band, buttons solid, mark wordmark,
     palette cool-grey-cobalt, type chivo, effect gradient-mesh (hero window), card ground grain-gradient,
     moment marquee-row -->
<header class="nav">
  <div class="wrap nav__bar">
    <a class="skip-link" href="#main">Skip to content</a>
    <a class="nav__logo" href="#top">Lead Intel</a>
    <nav class="nav__links" aria-label="Main">
      <div class="nav__item">
        <a class="nav__link" href="#features">Product <svg class="chev" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 4.5l3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
        <div class="nav__menu">
          <div class="wrap grid">
            <div class="menu-col span-3">
              <p class="t-label">Find</p>
              <a href="#features">Maps search<span>Any trade in any town</span></a>
              <a href="#features">Website check<span>Missing, broken or parked</span></a>
              <a href="#features">Social check<span>Instagram, Facebook, WhatsApp</span></a>
            </div>
            <div class="menu-col span-3">
              <p class="t-label">Win</p>
              <a href="#features">Lead score<span>0 to 100, with the reasons</span></a>
              <a href="#features">Outreach drafts<span>Email, WhatsApp, SMS, DMs</span></a>
              <a href="#install">One-click install<span>Ready in about ten minutes</span></a>
            </div>
            <a class="menu-card span-3 start-10" href="#install">
              <div class="panel" ${GRAIN(61, SKY)}>
                <div class="stage stage--fade-br"><div class="at-corner" style="--ax:24px;--ay:24px">
                  <div class="ui ui-notify" data-ui="notify">
                    <ul class="ui-notify__list" data-notify-list>
                      <li class="ui-note"><span class="ui-note__ico"><svg class="ui-icon" viewBox="0 0 16 16"><path d="m3.5 8.4 2.8 2.8 6.2-6.4"/></svg></span><span class="ui-note__text"><span class="ui-note__title">Lead Intel is installed<time>now</time></span><span class="ui-note__body">Key tested, shortcut on your desktop</span></span></li>
                    </ul>
                  </div>
                </div></div>
              </div>
              <span class="t-card">New: the installer</span>
              <span class="t-small muted">Pay once, paste your key</span>
            </a>
          </div>
        </div>
      </div>
      <div class="nav__item"><a class="nav__link" href="#install">Setup</a></div>
      <div class="nav__item"><a class="nav__link" href="#pricing">Pricing</a></div>
      <div class="nav__item"><a class="nav__link" href="#faq">Questions</a></div>
    </nav>
    <div class="nav__actions">
      ${repo ? `<a class="nav__link" href="${repoHref}">GitHub</a>` : ""}
      <a class="btn btn--primary" href="#pricing">Get the installer</a>
    </div>
    <button class="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M2 5h14M2 13h14" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>
    </button>
  </div>
</header>

<main id="main">
  <section class="hero hero--centred" data-enter aria-labelledby="hero-h">
    <div class="wrap"><div class="hero-text">
      <div class="hero__c">
        <a class="pill" href="${repoHref}"><span>Open source, AGPL-3.0</span><span class="muted">${repo ? "Read the code" : "How it is licensed"}</span></a>
        <h1 id="hero-h">Find businesses that need a website</h1>
        <p class="hero__lead">Lead Intel searches Google Maps, checks every website, scores each business and drafts your first message, all on your own computer. Pay once from ${esc(from)}; you bring the AI key.</p>
        <div class="btn-row"><a class="btn btn--primary" href="#pricing">Get the installer</a><a class="btn btn--secondary" href="${repoHref}">${repo ? "View on GitHub" : "Read the questions"}</a></div>
      </div>
      <div class="hero__window" data-fx="gradient-mesh" data-fx-seed="9" role="img" aria-label="Lead Intel showing dentists in Leeds, with Harbour Dental scored 86 and a first email drafted">
        <div class="ly-piece li-win" aria-hidden="true">
          <div class="li-win__bar"><span class="li-dots"><i></i><i></i><i></i></span><span><b>Dentists</b> in Leeds</span><span class="li-sp"></span><span class="li-meta">48 found · 31 checked</span></div>
          <div class="li-win__body">
            <div class="li-list">
              <div class="li-q">Search leads</div>
              <div class="li-row is-on"><b>Harbour Dental</b><em class="li-score is-hot">86</em><span>No website · 4.8 from 126 reviews</span></div>
              <div class="li-row"><b>Kirkgate Smiles</b><em class="li-score is-hot">79</em><span>Site has no HTTPS</span></div>
              <div class="li-row"><b>Headingley Dental Care</b><em class="li-score">64</em><span>Parked domain</span></div>
              <div class="li-row"><b>Roundhay Orthodontics</b><em class="li-score">41</em><span>Site loads, booking works</span></div>
              <div class="li-row"><b>Chapel Allerton Dentist</b><em class="li-score">38</em><span>Site loads, no socials</span></div>
            </div>
            <div class="li-lead" data-ly-steps="900">
              <div class="li-lead__head"><b>Harbour Dental</b><span>Dentist · Leeds</span><em class="li-badge">Score 86</em></div>
              <ul class="li-facts">
                <li data-step><i class="is-bad"></i>No website on the Google listing</li>
                <li data-step><i class="is-good"></i>4.8 stars from 126 Google reviews</li>
                <li data-step><i class="is-good"></i>Instagram active, last post 3 days ago</li>
              </ul>
              <div class="li-draft" data-step>
                <span class="li-draft__label">Email draft</span>
                <p>Hi Harbour Dental team, your 126 reviews say patients love you, but people searching for you on Google find no website to book from. I build sites for dental practices in Leeds. Could I send you a free sample page this week?</p>
                <div class="li-acts"><span>Copy</span><span>Mark contacted</span></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div></div>
  </section>

  <section class="section g2" id="features" aria-labelledby="features-h">
    <div class="wrap">
      <div class="group">
        <div class="section-head">
          <h2 id="features-h">Every lead comes with a reason to call. <span class="muted">Lead Intel finds the gap before you pitch.</span></h2>
        </div>
        <div class="grid">
          <article class="card card--row card--open span-6 m-nolift">
            <h3>Searches Google Maps for you</h3>
            <p>Type a trade and a town. Results stream in while it scrolls the public map, with no Places API key.</p>
            <div class="panel" ${GRAIN(21, SKY, 0.9)}>
              <div class="stage stage--fade-br"><div class="at-corner" style="--ax:40px;--ay:40px" data-ui-loop>
                <div class="ui ui-panel ui-win" data-ui="window" data-open="Found" data-work="Checking" data-done="Checked">
                  <div class="ui-win__bar">
                    <span class="ui-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                    <span class="ui-win__crumb">Searches <i>/</i> <b>Roofers in Bristol</b></span>
                    <span class="ui-spacer"></span>
                    <span class="ui-win__search" aria-hidden="true"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg><span class="ui-win__ph">Filter</span><span class="ui-kbd">/</span></span>
                  </div>
                  <div class="ui-win__body">
                    <nav class="ui-win__side" aria-hidden="true">
                      <span class="ui-win__nav is-on"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>Results<em>57</em></span>
                      <span class="ui-win__nav"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M8 2.5 9.7 6l3.8.5-2.8 2.6.7 3.8L8 11.1 4.6 12.9l.7-3.8L2.5 6.5 6.3 6z"/></svg>Saved<em>12</em></span>
                      <span class="ui-win__nav"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M2.5 4.5h11v8h-11z"/><path d="m2.5 5 5.5 4 5.5-4"/></svg>Contacted<em>5</em></span>
                      <span class="ui-win__label">Lists</span>
                      <span class="ui-win__nav"><span class="ui-win__hash">#</span>No website</span>
                      <span class="ui-win__nav"><span class="ui-win__hash">#</span>Follow up</span>
                    </nav>
                    <div class="ui-win__main">
                      <div class="ui-win__cols" aria-hidden="true"><span>Business</span><span>What it found</span><span>Status</span><span>Score</span></div>
                      <ul class="ui-win__rows">
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="1">AR</span><span class="ui-win__who">Avon Roofing</span><span class="ui-win__sub">No website, 41 reviews</span><span class="ui-win__st is-done" data-st>Checked</span><span class="ui-win__age">88</span></li>
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="3">CR</span><span class="ui-win__who">Clifton Roof Repairs</span><span class="ui-win__sub">Parked domain</span><span class="ui-win__st" data-st>Found</span><span class="ui-win__age">&ndash;</span></li>
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="4">BS</span><span class="ui-win__who">Bedminster Slate</span><span class="ui-win__sub">Site has no HTTPS</span><span class="ui-win__st" data-st>Found</span><span class="ui-win__age">&ndash;</span></li>
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="2">KF</span><span class="ui-win__who">Kingswood Flat Roofs</span><span class="ui-win__sub">Facebook page only</span><span class="ui-win__st is-done" data-st>Checked</span><span class="ui-win__age">74</span></li>
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="5">SR</span><span class="ui-win__who">Southville Roofing Co</span><span class="ui-win__sub">Site loads, booking works</span><span class="ui-win__st is-done" data-st>Checked</span><span class="ui-win__age">32</span></li>
                        <li class="ui-win__row" data-row><span class="ui-avatar" data-tone="3">HL</span><span class="ui-win__who">Hotwells Leadwork</span><span class="ui-win__sub">No website, 9 reviews</span><span class="ui-win__st is-done" data-st>Checked</span><span class="ui-win__age">69</span></li>
                      </ul>
                    </div>
                  </div>
                </div>
              </div></div>
            </div>
          </article>
          <article class="card card--row card--open span-6 m-nolift">
            <h3>Drafts the first message</h3>
            <p>Email, WhatsApp, SMS or a DM, written only from facts it found.</p>
            <div class="panel" ${GRAIN(22, SAND, 0.95)}>
              <div class="stage stage--fade-b"><div class="at-rise fit to-edge" style="--fit-max:400px;--ax:max(24px, 50% - 200px);--ay:32px">
                <div class="ui ui-panel ui-chat" data-ui="chat">
                  <div class="ui-head"><span class="ui-agent" aria-hidden="true"></span><div class="ui-title">Outreach</div><span class="ui-spacer"></span></div>
                  <div class="ui-chat__body">
                    <div class="ui-msg ui-msg--me" data-chat-q><span class="ui-msg__text">WhatsApp for Avon Roofing</span></div>
                    <div class="ui-msg ui-msg--bot" data-chat-a>
                      <span class="ui-agent ui-msg__av" aria-hidden="true"></span>
                      <span class="ui-msg__col">
                        <span class="ui-chat__answer">Hi Steve, 41 customers rate Avon Roofing <b>4.9 stars</b>, but there is no site to send new ones to. Want a free mock-up?</span>
                        <span class="ui-chat__srcs"><span class="ui-chat__src"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M8 14s4.5-4.2 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 9.8 8 14 8 14z"/><circle cx="8" cy="6.5" r="1.5"/></svg>Maps listing</span></span>
                      </span>
                    </div>
                  </div>
                  <div class="ui-chat__input"><span class="ui-chat__ph">Ask for a change</span><span class="ui-chat__send" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 13V3.5M3.8 7.5 8 3.3l4.2 4.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div>
                </div>
              </div></div>
            </div>
          </article>
        </div>
      </div>
      <div class="grid">
        <article class="card card--row card--open span-6 m-nolift">
          <h3>Checks every website</h3>
          <p>Missing, broken, parked or without HTTPS, plus how active their Instagram and Facebook are.</p>
          <div class="panel" ${GRAIN(23, SAGE, 0.95)}>
            <div class="stage stage--fade-b"><div class="at-rise fit to-edge" style="--fit-max:360px;--ax:max(24px, 50% - 180px);--ay:32px">
              <div class="ui ui-panel ui-search" data-ui="search">
                <div class="ui-search__field">
                  <svg class="ui-icon" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="m10.5 10.5 3 3"/></svg>
                  <span class="ui-search__q"><span data-search-q>no website</span><i class="ui-search__caret"></i></span>
                  <kbd class="ui-search__kbd">Ctrl K</kbd>
                </div>
                <div class="ui-search__group">Leads</div>
                <ul class="ui-search__list" data-search-list>
                  <li class="ui-search__row is-sel"><span class="ui-search__ico"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M5.5 5.5l5 5"/></svg></span><span class="ui-search__t">Avon Roofing, <b>no website</b></span><span class="ui-search__m">88</span></li>
                  <li class="ui-search__row"><span class="ui-search__ico"><svg class="ui-icon" viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.5"/><path d="M5.5 5.5l5 5"/></svg></span><span class="ui-search__t">Hotwells Leadwork, <b>no website</b></span><span class="ui-search__m">69</span></li>
                  <li class="ui-search__row"><span class="ui-search__ico"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M4 7.5h8v6H4z"/><path d="M5.5 7.5V5a2.5 2.5 0 0 1 5 0"/></svg></span><span class="ui-search__t">Bedminster Slate, no HTTPS</span><span class="ui-search__m">66</span></li>
                </ul>
                <div class="ui-search__foot"><span><kbd>&uarr;</kbd><kbd>&darr;</kbd> to move</span><span><kbd>Enter</kbd> to open</span></div>
              </div>
            </div></div>
          </div>
        </article>
        <article class="card card--row card--open span-6 m-nolift">
          <h3>Scores each lead</h3>
          <p>0 to 100, with every reason listed, so the best calls come first.</p>
          <div class="panel" ${GRAIN(24, SKY, 0.95)}>
            <div class="stage stage--fade-br"><div class="at-corner" style="--ax:24px;--ay:40px">
              <div class="ui ui-panel ui-stat" data-ui="stat" data-from="31" data-to="38" data-suffix="%">
                <div class="ui-stat__head">
                  <div class="ui-stat__top">
                    <span class="ui-stat__label">Leads scoring 70 or more</span>
                    <span class="ui-stat__range">Roofers, Bristol</span>
                  </div>
                  <div class="ui-stat__line">
                    <span class="ui-stat__num" data-stat-num>38%</span>
                    <span class="ui-stat__sub">22 of 57 businesses</span>
                  </div>
                </div>
                <div class="ui-stat__chart">
                  <svg class="ui-stat__svg" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
                    <path class="ui-stat__grid" d="M0 30.5H400M0 60.5H400M0 90.5H400"/>
                    <path class="ui-stat__cover" fill-rule="evenodd" d=""/>
                    <g class="ui-stat__bars"><rect rx="3" x="0" y="96" width="34" height="24"/><rect rx="3" x="40.6" y="84" width="34" height="36"/><rect rx="3" x="81.2" y="62" width="34" height="58"/><rect rx="3" x="121.8" y="50" width="34" height="70"/><rect rx="3" x="162.4" y="34" width="34" height="86"/><rect rx="3" x="203" y="42" width="34" height="78"/><rect rx="3" x="243.6" y="58" width="34" height="62"/><rect rx="3" x="284.2" y="48" width="34" height="72"/><rect rx="3" x="324.8" y="66" width="34" height="54"/><rect rx="3" x="366" y="80" width="34" height="40"/></g>
                  </svg>
                  <div class="ui-stat__axis" aria-hidden="true"><span>Score 0</span><span>50</span><span>100</span></div>
                </div>
              </div>
            </div></div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="section" id="install" aria-labelledby="install-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="install-h">Running in 3 steps. <span class="muted">No terminal skills, no admin rights.</span></h2>
      </div>
      <div class="grid">
        <article class="card card--row span-4 m-nolift">
          <span class="step-num">1</span>
          <h3>Pick a plan</h3>
          <p>Pay once through Stripe. Your download page opens straight after.</p>
          <div class="panel panel--flush">
            <div class="stage stage--fade-b"><div class="at-rise fit" style="--fit-max:360px;--ax:max(24px, 50% - 180px);--ay:calc(100% - 180px);--ay-sm:calc(100% - 180px)">
              <div class="ui ui-notify" data-ui="notify">
                <ul class="ui-notify__list" data-notify-list>
                  <li class="ui-note"><span class="ui-note__ico"><svg class="ui-icon" viewBox="0 0 16 16"><path d="m3.5 8.4 2.8 2.8 6.2-6.4"/></svg></span><span class="ui-note__text"><span class="ui-note__title">Payment received<time>now</time></span><span class="ui-note__body">Lead Intel Pro, one-time</span></span><span class="ui-btn ui-btn--sm ui-note__btn">Download</span></li>
                  <li class="ui-note"><span class="ui-note__ico"><svg class="ui-icon" viewBox="0 0 16 16"><path d="M8 2.5v8M4.5 7 8 10.5 11.5 7"/><path d="M3 13.5h10"/></svg></span><span class="ui-note__text"><span class="ui-note__title">Installer ready<time>now</time></span><span class="ui-note__body">Windows, macOS and Linux</span></span></li>
                </ul>
              </div>
            </div></div>
          </div>
        </article>
        <article class="card card--row span-4 m-nolift">
          <span class="step-num">2</span>
          <h3>Run the installer</h3>
          <p>It fetches Node.js, the app and its database into one folder.</p>
          <div class="panel panel--flush">
            <div class="stage"><div class="at-rise fit" style="--fit-max:440px;--ax:max(24px, 50% - 220px);--ay:32px" data-ui-loop>
              <div class="ui ui-panel ui-term" data-ui="terminal-run">
                <div class="ui-term__head">
                  <span class="ui-dots" aria-hidden="true"><i></i><i></i><i></i></span>
                  <span class="ui-term__title">LeadIntel</span>
                  <span class="ui-meta">installer</span>
                  <span class="ui-spacer"></span>
                </div>
                <div class="ui-term__screen" data-term-screen>
                  <div class="ui-term__track" data-term-track>
                    <div class="ui-term__ln ui-term__cmd"><span class="ui-term__cwd">~/<span class="ui-term__up">Downloads/</span></span><span class="ui-term__sig">$</span><span class="ui-term__typed" data-term-cmd>bash lead-intel-installer.sh</span></div>
                    <div class="ui-term__ln ui-term__meter" data-term-out data-term-meter><span class="ui-term__bar" style="--p:1"><i></i></span><span class="ui-term__count" data-term-count>4 of 4 steps</span></div>
                    <div class="ui-term__ln ui-term__log" data-term-out data-term-step>${TICK}<span class="ui-term__path">Node.js 22 LTS</span><span class="ui-term__n">private copy</span><span class="ui-term__t">18s</span></div>
                    <div class="ui-term__ln ui-term__log" data-term-out data-term-step>${TICK}<span class="ui-term__path">Lead Intel app</span><span class="ui-term__n">latest</span><span class="ui-term__t">41s</span></div>
                    <div class="ui-term__ln ui-term__log" data-term-out data-term-step>${TICK}<span class="ui-term__path">API key</span><span class="ui-term__n">tested</span><span class="ui-term__t">2s</span></div>
                    <div class="ui-term__ln ui-term__log" data-term-out data-term-step>${TICK}<span class="ui-term__path">Database and build</span><span class="ui-term__n">ready</span><span class="ui-term__t">3m</span></div>
                    <div class="ui-term__ln ui-term__done" data-term-out data-term-done><span class="ui-term__ok"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m4.5 8.3 2.4 2.4 4.6-5"/></svg></span><b>Installed</b><span class="ui-term__dim">shortcut on your desktop</span></div>
                  </div>
                </div>
              </div>
            </div></div>
          </div>
        </article>
        <article class="card card--row span-4 m-nolift">
          <span class="step-num">3</span>
          <h3>Paste your API key</h3>
          <p>The installer tests it with one request before it saves it.</p>
          <div class="panel panel--flush">
            <div class="stage stage--fade-b"><div class="at-rise fit to-edge" style="--fit-max:360px;--ax:max(24px, 50% - 180px);--ay:32px">
              <div class="ui ui-panel ui-checks" data-ui="checklist">
                <div class="ui-checks__head"><div class="ui-title">Connect your AI</div><span class="ui-spacer"></span><div class="ui-meta" data-checks-count>3 of 4</div></div>
                <div class="ui-checks__bar"><i data-checks-bar style="--k:0.75"></i></div>
                <ul class="ui-checks__list">
                  <li class="ui-check is-done">${CHECK_BOX}<span class="ui-check__label">Choose OpenAI</span></li>
                  <li class="ui-check is-done">${CHECK_BOX}<span class="ui-check__label">Paste the key</span></li>
                  <li class="ui-check is-done">${CHECK_BOX}<span class="ui-check__label">Test request answered</span></li>
                  <li class="ui-check">${CHECK_BOX}<span class="ui-check__label">Open Lead Intel</span></li>
                </ul>
              </div>
            </div></div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="section ground-inverse" id="providers" aria-labelledby="providers-h">
    <div class="wrap">
      <div class="grid">
        <div class="span-5 stack-4">
          <h2 id="providers-h">Your AI key, your costs</h2>
          <p class="t-lead muted">Lead Intel works with any OpenAI-compatible API. Calls go straight from your computer to the provider you pick, and your leads never leave your machine.</p>
          <a class="link" href="#faq">What the AI costs</a>
        </div>
        <div class="span-6 start-7">
          <div class="panel providers-panel" data-visual>
            <div class="dg" data-diagram><script type="application/json">${hub}</script></div>
          </div>
        </div>
      </div>
      <div class="trades">
        <p class="t-label">Search any trade in any town</p>
        <div data-moment="marquee-row" data-moment-opts='{"speed": 32}'>
          <ul class="mo-mq__track">${TRADES.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="pricing" aria-labelledby="pricing-h">
    <div class="wrap">
      <div class="section-head">
        <h2 id="pricing-h">Pricing</h2>
        <p>Pay once, no subscription.${repo ? ` Prefer to set it up yourself? The code is free on <a class="link" href="${repoHref}">GitHub</a>.` : " The app itself is free and open source."}</p>
      </div>
      ${notice}
      <div class="grid plans">
        ${plans}
      </div>
    </div>
  </section>

  <section class="section" id="faq" aria-labelledby="faq-h">
    <div class="wrap">
      <div class="grid">
        <div class="span-4 stack-4">
          <h2 id="faq-h">Questions</h2>
          <p class="t-lead muted">What people ask before they buy the installer.</p>
          ${repo ? `<a class="link" href="${repoHref}/issues">Open a GitHub issue</a>` : '<a class="link" href="#pricing">See the plans</a>'}
        </div>
        <div class="span-7 start-6 faq">
          ${faq}
        </div>
      </div>
    </div>
  </section>
</main>

<footer class="footer closing" id="contact" aria-labelledby="close-h">
  <div class="wrap">
    <div class="closing__cta close--word">
      <div class="section-head--split">
        <div><h2 id="close-h">Find your first leads tonight</h2><p class="t-lead">One payment from ${esc(from)}. Installed in about ten minutes.</p></div>
        <a class="btn btn--primary" href="#pricing">Get the installer${ARROW}</a>
      </div>
      <p class="close__word" aria-hidden="true">Lead Intel</p>
    </div>
    <div class="closing__links">
      <div class="grid">
        <div class="span-4 stack-4">
          <a class="nav__logo" href="#top">Lead Intel</a>
          <p class="footer__lede">Local leads, found on your own computer.</p>
        </div>
        <div class="span-2 footer__col"><h3>Product</h3><ul><li><a href="#features">Features</a></li><li><a href="#providers">AI providers</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Setup</h3><ul><li><a href="#install">How it works</a></li><li><a href="#faq">Requirements</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Pricing</h3><ul><li><a href="#pricing">Plans</a></li><li><a href="#faq">Questions</a></li></ul></div>
        <div class="span-2 footer__col"><h3>Source</h3><ul>${repo ? `<li><a href="${repoHref}">GitHub</a></li><li><a href="${repoHref}/blob/main/LICENSE">Licence</a></li>` : '<li><a href="#faq">Licence</a></li>'}</ul></div>
      </div>
      <div class="footer__legal">
        <span>&copy; 2026 Lead Intel${repo ? ` &nbsp; <a href="${repoHref}">${repoShort}</a>` : ""}</span>
        <div class="socials"></div>
      </div>
    </div>
  </div>
</footer>

${SCRIPTS}
<script type="module" src="/assets/diagrams/mount.js"></script>
</body>
</html>`;
}
