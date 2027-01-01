// Builds the Conundrum documentation website into docs/site/dist.
//
//   cd docs/site && npm ci && npm run build
//
// Markdown notes under docs/ are rendered with the shared template; the standalone HTML pages
// (architecture overview, UI mockup) are copied with a small "back to docs" bar added. The output
// keeps the docs/ folder layout, so relative links between pages work unchanged, except that
// links to .md files are rewritten to .html. Links that leave docs/ point at the file on GitHub.
//
// Optional environment variable:
//   HOME_URL  link to the site that lists all projects; adds "All projects" to the footer.

import { Marked } from 'marked';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const docsRoot = path.resolve(here, '..');
const outRoot = path.join(here, 'dist');
const repoBlob = 'https://github.com/matteogoff/conundrum-ui-angular/blob/main/';
const homeUrl = process.env.HOME_URL?.trim() || '';

/** Every page on the site, in navigation order. `src` is relative to docs/. */
const pages = [
  {
    src: 'ui/user-guide.md', nav: 'User guide', title: 'User guide', group: 'Use it',
    blurb: 'Sign in, set up a cipher setting, then encrypt and decrypt a message, worked through with a real 1941 Army key.',
  },
  {
    src: 'ciphers/caesar.md', nav: 'Caesar', title: 'The Caesar cipher', group: 'The ciphers',
    blurb: 'A shift along the alphabet, from Julius Caesar to ROT13: what it is, where it comes from, what you can change, and a six-step guide.',
  },
  {
    src: 'ciphers/vigenere.md', nav: 'Vigenère', title: 'The Vigenère cipher', group: 'The ciphers',
    blurb: 'A key word that moves the shift with every letter. Bellaso, Beaufort and Kasiski, the seven variants, a panel of Kryptos to read, and a six-step guide.',
  },
  {
    src: 'ciphers/enigma.md', nav: 'Enigma', title: 'The Enigma machine', group: 'The ciphers',
    blurb: 'Rotors, a reflector and a plugboard. How it works, who broke it, the twelve models, and a six-step guide.',
  },
  {
    src: 'architecture/overview.html', nav: 'Architecture', title: 'Architecture overview', group: 'How it is built', copy: true,
    blurb: 'The three parts of the app, one key press followed through all of them, and the design patterns it uses (SOLID, factory, strategy, repository and more), each with an example from the ciphers.',
  },
  {
    src: 'architecture/api.html', nav: 'API design', title: 'API design', group: 'How it is built', copy: true,
    blurb: 'Component diagrams of the server, a request step by step, the same route answering for two ciphers, SOLID with real code, the factory and strategy design, data models and tests.',
  },
  {
    src: 'architecture/ux.html', nav: 'UX design', title: 'UX design', group: 'How it is built', copy: true,
    blurb: 'The shell, its pages and the cipher plug-ins (one of them shown whole), state management with Elf, component design, SOLID in Angular, and the UX patterns behind it.',
  },
  {
    src: 'ui/enigma-models-reference.md', nav: 'Models', title: 'Enigma models reference', group: 'How it is built',
    blurb: 'Wirings, stepping rules and test vectors for every Enigma model the simulator supports, each checked against several sources.',
  },
  {
    src: 'architecture/decisions.md', nav: 'Decisions', title: 'Architecture decisions', group: 'Where it is going',
    blurb: 'The decisions that shape the architecture rules, one dated entry each, with what is still to do for each.',
  },
  {
    src: 'architecture/pending.md', nav: 'Pending', title: 'Pending work', group: 'Where it is going',
    blurb: 'Everything these pages mark partly or planned, and every known gap in the code, in one checked list.',
  },
  {
    src: 'ui/caesar-and-vigenere-plan.md', nav: 'Caesar plan', title: 'Caesar options and Vigenère plan', group: 'Where it is going',
    blurb: 'Which classical cipher goes where, a step that gives the classic Caesar, ROT13 and Atbash and a Vigenère type with six relatives, Porta and the Quagmire III of Kryptos among them. All of it is built. With test vectors.',
  },
  {
    src: 'ui/glyph-cipher-plan.md', nav: 'Glyph plan', title: 'Glyph cipher plan', group: 'Where it is going',
    blurb: 'A cipher you make yourself, with a rune or another symbol for each letter: which symbols and fonts, and what has to change. Planned.',
  },
  {
    src: 'ui/simple-forms-plan.md', nav: 'Forms plan', title: 'Simpler forms and teaching text plan', group: 'Where it is going',
    blurb: 'A short form for each cipher with the rest in closed sections, and a few sentences on where each cipher comes from. Built.',
  },
  {
    src: 'ui/enigma-ui-plan.md', nav: 'UI plan', title: 'Cipher UI plan', group: 'How the UI was designed',
    blurb: 'Decisions and phases for the Settings and Messages pages, with Enigma and Caesar as plug-in remotes. Built, apart from the last tests.',
  },
  {
    src: 'ui/enigma-ui-state.md', nav: 'State', title: 'UI state design', group: 'How the UI was designed',
    blurb: 'How messages, browser-tab isolation and persistence on the device work, using Elf.',
  },
  {
    src: 'ui/enigma-ui-mockup.html', nav: 'Mockup', title: 'Cipher UI mockup', group: 'How the UI was designed', copy: true,
    blurb: 'The interactive mockup both pages were built from. It runs in the browser, with its own demo engine. Tick Component map to see which component each region became.',
  },
];

/** Files the pages load (styles, scripts), copied unchanged. Relative to docs/. */
const assets = ['architecture/arch.css', 'architecture/arch.js'];

const outPath = (src) => src.replace(/\.md$/, '.html');
const pageBySrc = new Map(pages.map((p) => [p.src, p]));
const posix = path.posix;

const escapeHtml = (s) => String(s)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const decodeEntities = (s) => s
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');

/** GitHub-style heading slug, so anchors written for GitHub (#1-initial-sign-up-and-setup) keep working. */
const slugify = (text) => text.toLowerCase().trim().replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');

const warnings = [];

/**
 * Rewrites a link found in the page `fromSrc` (relative to docs/) for the built site.
 * Returns the href unchanged for external links and in-page anchors.
 */
function rewriteHref(href, fromSrc) {
  if (!href || /^([a-z][a-z0-9+.-]*:|\/\/|#)/i.test(href)) return href;
  const [target, hash = ''] = href.split(/(?=#)/);
  const resolved = posix.normalize(posix.join(posix.dirname(fromSrc), target));

  if (resolved.startsWith('../')) {
    // Leaves docs/: link to the file in the repository on GitHub.
    return repoBlob + posix.normalize(posix.join('docs', resolved)) + hash;
  }
  const page = pageBySrc.get(resolved);
  if (page) {
    return posix.relative(posix.dirname(outPath(fromSrc)), outPath(page.src)) + hash;
  }
  if (assets.includes(resolved)) {
    return posix.relative(posix.dirname(outPath(fromSrc)), resolved) + hash;
  }
  warnings.push(`${fromSrc}: link to "${href}" is not a page on the site; it points at GitHub instead`);
  return repoBlob + posix.join('docs', resolved) + hash;
}

function renderMarkdown(markdown, src) {
  const headings = [];
  const used = new Map();
  const marked = new Marked({
    gfm: true,
    walkTokens(token) {
      if (token.type === 'link' || token.type === 'image') token.href = rewriteHref(token.href, src);
    },
    renderer: {
      heading({ tokens, depth }) {
        const inner = this.parser.parseInline(tokens);
        const text = decodeEntities(inner.replace(/<[^>]+>/g, ''));
        let id = slugify(text);
        const seen = used.get(id) ?? 0;
        used.set(id, seen + 1);
        if (seen > 0) id = `${id}-${seen}`;
        if (depth === 2) headings.push({ id, text });
        return `<h${depth} id="${id}">${inner}</h${depth}>\n`;
      },
    },
  });
  const html = marked.parse(markdown)
    .replaceAll('<table>', '<div class="table-scroll"><table>')
    .replaceAll('</table>', '</table></div>');
  return { html, headings };
}

function navFor(currentOut, root) {
  return pages.map((p) => {
    const href = root + outPath(p.src);
    const current = outPath(p.src) === currentOut ? ' aria-current="page"' : '';
    return `<a href="${href}"${current}>${escapeHtml(p.nav)}</a>`;
  }).join('');
}

function fill(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => values[key] ?? '');
}

const homeLink = homeUrl ? `· <a href="${escapeHtml(homeUrl)}">All projects</a>` : '';

async function write(rel, contents) {
  const file = path.join(outRoot, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, contents);
}

/** The bar added to the top of the standalone HTML pages. Inline styles, so it can't clash with theirs. */
function backBar(root) {
  return `
<div style="background:#0b0e13;border-bottom:1px solid #2a313c;font:13px/1.4 Inter,'Segoe UI',system-ui,sans-serif;padding:8px 16px;display:flex;gap:16px;align-items:center">
  <a href="${root}index.html" style="color:#7c9cff;text-decoration:none">&larr; Conundrum docs</a>
  ${homeUrl ? `<a href="${escapeHtml(homeUrl)}" style="color:#8a94a6;text-decoration:none">All projects</a>` : ''}
</div>`;
}

async function build() {
  await rm(outRoot, { recursive: true, force: true });
  const template = await readFile(path.join(here, 'template.html'), 'utf8');

  for (const page of pages) {
    const out = outPath(page.src);
    const root = '../'.repeat(out.split('/').length - 1);
    const source = await readFile(path.join(docsRoot, page.src), 'utf8');

    if (page.copy) {
      const html = source
        .replace(/(\s(?:href|src)=")([^"]+)(")/g, (_, a, href, b) => a + rewriteHref(href, page.src) + b)
        .replace(/<body([^>]*)>/i, (m) => m + backBar(root));
      await write(out, html);
      continue;
    }

    const { html, headings } = renderMarkdown(source, page.src);
    const toc = headings.length >= 3
      ? `<nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>${headings
        .map((h) => `<li><a href="#${h.id}">${escapeHtml(h.text)}</a></li>`).join('')}</ol></nav>`
      : '';
    await write(out, fill(template, {
      title: `${escapeHtml(page.title)} · Conundrum docs`,
      description: escapeHtml(page.blurb),
      root,
      nav: navFor(out, root),
      layout: toc ? 'with-toc' : '',
      toc,
      content: html,
      homeLink,
    }));
  }

  // Home page.
  const groups = [...new Set(pages.map((p) => p.group))];
  const sections = groups.map((group) => `
  <h2>${escapeHtml(group)}</h2>
  <div class="cards">${pages.filter((p) => p.group === group).map((p) => `
    <a class="card" href="${outPath(p.src)}">
      <span class="kind${p.draft ? ' draft' : ''}">${p.draft ? 'draft' : p.copy ? 'page' : 'reference'}</span>
      <h3>${escapeHtml(p.title)}</h3>
      <p>${escapeHtml(p.blurb)}</p>
    </a>`).join('')}
  </div>`).join('\n');

  await write('index.html', fill(template, {
    title: 'Conundrum docs',
    description: 'Documentation for Conundrum, a cipher-machine simulator: user guide, architecture and Enigma reference.',
    root: '',
    nav: navFor('index.html', ''),
    layout: 'home',
    content: `
  <section class="hero">
    <h1>Conundrum</h1>
    <p class="lead">A cipher-machine simulator. Configure an Enigma the way a wartime operator did, type on it,
    and watch the rotors step. The cipher engine is .NET, the API is ASP.NET Core, and the UI is Angular.</p>
  </section>${sections}`,
    homeLink,
  }));

  await write('404.html', fill(template, {
    title: 'Page not found · Conundrum docs',
    description: 'Page not found.',
    root: '/',
    nav: navFor('', '/'),
    content: '<h1>Page not found</h1><p>That page isn\'t on this site. <a href="/index.html">Back to the Conundrum docs</a>.</p>',
    homeLink,
  }));

  for (const asset of assets) {
    await mkdir(path.dirname(path.join(outRoot, asset)), { recursive: true });
    await copyFile(path.join(docsRoot, asset), path.join(outRoot, asset));
  }
  await copyFile(path.join(here, 'site.css'), path.join(outRoot, 'site.css'));
  await copyFile(path.join(here, 'staticwebapp.config.json'), path.join(outRoot, 'staticwebapp.config.json'));

  for (const w of warnings) console.warn(`warning: ${w}`);
  console.log(`Built ${pages.length + 2} pages into ${path.relative(process.cwd(), outRoot) || '.'}`);
}

await build();
