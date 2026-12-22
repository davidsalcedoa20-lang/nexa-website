import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, copyFileSync, lstatSync } from 'node:fs';
import { join, resolve, dirname, extname } from 'node:path';
import { projects, demoContact } from '../app/content.js';

// Import only the reviewed, standalone dist bundles. Never copy an entire checkout.
const [source, selected] = process.argv.slice(2);
const targets = projects.filter(p => !selected || p.image === selected);
if (!source || !targets.length) throw Error('Uso: node scripts/sync-demos.mjs <carpeta de exportaciones> [plantilla]');
const output = resolve(import.meta.dirname, '../public/demos');
const allowed = new Set(['.html', '.js', '.css', '.webp', '.png', '.jpg', '.ttf', '.woff', '.woff2', '.txt']);
// Use the source template's service names and selection instead of copying
// its catalog into a second calendar. Keep the old dialog as a fallback.
const appointments = {
  clarena: ['function appointment(idx,initial){', 'idx, initial?.site ?? place', '{services, doctors, places, reviews}'],
  atlas: ['function book(){', 'active', '{doctors}'],
  puresmile: ['function book(i){', "i === '' ? 0 : Number(i)+1", '{services}'],
  usta: [null, null, '{services, italian}']
};

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

// The original Majesté export calls showPanel for both the bag and Maison
// but omits its definition. Stop applying this fix once it ships upstream.
function prepareScript(slug, js) {
  if (appointments[slug]) {
    const [signature, selection, catalog] = appointments[slug];
    if (signature) {
      if (!js.includes(signature)) throw Error('Revisa el enlace de agenda de ' + slug);
      js = js.replace(signature, signature + '\n const agenda=document.querySelector("nexa-agenda")\n if(agenda?.choose) return agenda.choose(' + selection + ')');
    }
    return js + '\n;document.querySelector("nexa-agenda").catalog=' + catalog + '\n';
  }
  if (slug === 'majeste' && js.includes("showPanel('bag'") && !/function showPanel\b|\bshowPanel\s*=/.test(js)) {
    return js.replace('function showBag(){', `function showPanel(type, markup){
 modalType=type
 content.innerHTML=markup
 if(!panel.open){
  panel.showModal()
  panel.scrollTop=0
 }
}
function showBag(){`);
  }
  return js;
}

function decorate(html, project) {
  const { image, url, name, text } = project;
  if (!html.includes('</body>') || !html.includes('</head>') || /<base\b|id="nexa-demo"/i.test(html)) {
    throw Error('Revisa el HTML original de ' + image);
  }
  const link = escapeHtml(demoContact(project));
  const tags = [
    !html.includes('name="robots"') && '<meta name="robots" content="noindex">',
    !html.includes('rel="icon"') && '<link rel="icon" href="/nexa.png">',
    '<meta property="og:title" content="' + escapeHtml(name) + ' · Portafolio de Nexa">',
    '<meta property="og:description" content="' + escapeHtml(text) + '">',
    '<meta property="og:image" content="https://www.nexaorigin.com/catalogo/' + image + '.webp">',
    '<link rel="stylesheet" href="/demos/nexa.css">',
  ].filter(Boolean).join('\n');
  const cta = `<a id="nexa-demo" lang="es" data-demo="${image}" href="${link}" target="_blank" rel="noopener noreferrer"
  aria-label="Quiero una página como esta. Consultar a Nexa por WhatsApp sobre ${escapeHtml(name)} en otra pestaña">
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">
    <path d="M3.7 17.1a9.5 9.5 0 1 1 3.4 3.2l-5 1.5z"/>
    <path fill="currentColor" stroke="none" d="M8.4 6.9c.3-.1.7 0 .9.4l1 2.3c.1.4-.2.8-.9 1.5.8 1.6 2 2.8 3.8 3.5l1.1-1.3c.2-.2.5-.2.8-.1l2.1 1c.4.2.4.5.3 1-.2 1.4-1.8 2.4-3.3 2-4.4-1.2-7.5-4.9-7.7-7.6-.1-1.1.9-2.7 1.9-2.7"/>
  </svg>
  <span>Quiero una página como esta</span>
</a>`;
  if (image === 'usta') {
    // The original agency contact is a third party. Quote requests go to Nexa.
    html = html.replace('<a href="mailto:hello@usta.agency">hello@usta.agency</a>',
      '<a href="' + link + '" target="_blank" rel="noopener noreferrer">WhatsApp · Nexa</a>')
      .replace('</nav>', '<a href="#agenda" data-it="Prenota una call">Book a call</a></nav>')
      .replace('</div><footer>USTA', '<p><a href="#agenda" data-it="Prenota una call ↘">Book a call ↘</a></p></div><footer>USTA');
  }
  if (appointments[image]) {
    let fallback = '';
    if (image === 'clarena') {
      // Keep the original reviews available until the enhanced view mounts.
      const block = html.match(/<section id="reviews"[\s\S]*?<\/section>/)?.[0];
      if (!block) throw Error('Revisa las opiniones de Clarena');
      fallback = block.replace('id="reviews"', '');
      html = html.replace(block, '').replace('<a href="#reviews">Reviews</a><a href="#locations">Locations</a>', '<a href="#locations">Locations</a><a href="#reviews">Reviews</a>');
    }
    html = html.replace('src="app.js"', 'src="app.js?agenda=1"').replace('</main>', [
      '<nexa-agenda id="agenda" data-site="' + image + '"></nexa-agenda>',
      '<nexa-reviews id="reviews" data-site="' + image + '">' + fallback + '</nexa-reviews>',
      '</main>'
    ].join('\n')).replace('</body>', '\n<script defer src="/demos/servicios.js"></script></body>');
  }
  return html.replace('<head>', '<head>\n<base href="' + url + '">')
    .replace('</head>', '\n' + tags + '\n</head>')
    .replace('</body>', '\n' + cta + '\n</body>');
}

for (const project of targets) {
  const slug = project.image;
  if (!/^[a-z0-9-]+$/.test(slug)) throw Error('Nombre de carpeta inválido');
  const folder = resolve(source, slug);
  const dist = existsSync(join(folder, 'dist')) ? join(folder, 'dist') : join(folder, '.sites-checkout', 'dist');
  const dest = join(output, slug);
  if (lstatSync(dist).isSymbolicLink()) throw Error('Revisa la carpeta ' + dist);
  const files = readdirSync(dist, { recursive: true }).filter(file => {
    const entry = lstatSync(join(dist, file));
    if (entry.isSymbolicLink() || file.split(/[\\/]/).some(part => part.startsWith('.'))) throw Error('Revisa ' + file);
    if (entry.isDirectory()) return false;
    if (!entry.isFile() || !allowed.has(extname(file)) || (file.endsWith('.html') && file !== 'index.html')) {
      throw Error('Revisa el nuevo recurso ' + file);
    }
    if (/\.(html|js|css)$/.test(file) && /chatgpt|openai|<iframe|\bfetch\s*\(|XMLHttpRequest|\/api\//i.test(readFileSync(join(dist, file), 'utf8'))) {
      throw Error('Revisa las dependencias externas de ' + slug + '/' + file);
    }
    return true;
  });
  const html = decorate(readFileSync(join(dist, 'index.html'), 'utf8'), project);
  if (existsSync(dest)) {
    const stale = readdirSync(dest, { recursive: true }).filter(f => lstatSync(join(dest, f)).isFile() && !files.includes(f));
    if (stale.length) throw Error('Revisa los recursos anteriores en ' + dest + ' antes de retirarlos: ' + stale.join(', '));
  }
  for (const file of files) {
    const to = join(dest, file);
    mkdirSync(dirname(to), { recursive: true });
    if (file === 'index.html') writeFileSync(to, html);
    else if (/\.(txt|js)$/.test(file)) {
      const contents = readFileSync(join(dist, file), 'utf8').replace(/[ \t]+$/gm, '');
      writeFileSync(to, file === 'app.js' ? prepareScript(slug, contents) : contents);
    } else copyFileSync(join(dist, file), to);
  }
  console.log(project.url, files.length, 'archivos');
}
