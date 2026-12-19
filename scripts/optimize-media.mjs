#!/usr/bin/env node
/**
 * Gera as versões web de todas as mídias a partir de `media-src/`.
 *
 *   npm run media
 *
 * - Fotos: AVIF + WebP em 480/800/1152 px, sem EXIF (o layout usa <picture> + srcset).
 * - OG image 1200x630 e ícones (favicon SVG, PNG 180/192/512, maskable).
 * - Vídeo: tour curto (Ken Burns) feito com as fotos, VP9 (WebM) + H.264 (MP4, faststart) + poster.
 * - Clipes: vídeos reais de media-src/videos/, verticais, sem áudio, VP9 + H.264 + poster (WebP).
 * - Fotos em tamanho cheio (JPG + WebP) em public/fotos/auditorios/; não recria as que já existem.
 * - Fontes: subset Latin-1 + pontuação dos WOFF2 variáveis do @fontsource (Português completo).
 *
 * Requer: sharp (devDependency), ffmpeg no PATH (opcional, pula o vídeo se faltar)
 * e Python com fontTools + brotli (opcional, copia a fonte inteira se faltar).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(root, 'media-src');
const OUT_IMG = join(root, 'public/assets/img');
const OUT_VIDEO = join(root, 'public/assets/video');
const OUT_FONTS = join(root, 'public/assets/fonts');
const OUT_FULL = join(root, 'public/fotos/auditorios');
const PUBLIC = join(root, 'public');

for (const dir of [OUT_IMG, OUT_VIDEO, OUT_FONTS, OUT_FULL]) mkdirSync(dir, { recursive: true });

const WIDTHS = [480, 800, 1152];
// Nome do arquivo = endereço público da imagem: descreve a sala, o que aparece e o lugar.
const PHOTOS = [
  'auditorio-1',
  'auditorio-2',
  'auditorio-3',
  'auditorio-4',
  'auditorio-1-cadeiras-prancheta-quadro-branco-centro-rj',
  'auditorio-2-plateia-cadeiras-prancheta-centro-rj',
  'auditorio-2-tela-projecao-area-livre-centro-rj',
  'recepcao-auditorios-rua-sao-bento-centro-rj',
  'sala-treinamento-tela-projecao-rua-sao-bento-centro-rj',
];
/** Vídeos reais: nome do arquivo e segundo usado como capa. Textos em src/worker/media-library.ts. */
const CLIPS = [
  ['video-auditorio-1-centro-rj', 6],
  ['video-auditorio-2-centro-rj', 12],
  ['video-sala-treinamento-rua-sao-bento-centro-rj', 13.4],
  ['video-recepcao-auditorios-centro-rj', 2.2],
  ['video-recepcao-sala-de-espera-centro-rj', 0.6],
];
const INK = '#123441';
const TEAL = '#2BB3BD';
const GOLD = '#E5BB65';

const kb = (file) => `${(statSync(file).size / 1024).toFixed(1)} KB`;
const log = (msg) => console.log(`  ${msg}`);

async function photos() {
  console.log('Fotos');
  const sources = [
    ...PHOTOS.map((name) => ({ name, file: `${name}.jpeg` })),
    { name: 'encontro-profissional', file: 'encontro-profissional.webp' },
  ];
  for (const { name, file } of sources) {
    const input = join(SRC, file);
    const meta = await sharp(input).metadata();
    for (const w of WIDTHS) {
      if (w > meta.width) continue;
      const base = sharp(input).rotate().resize({ width: w, withoutEnlargement: true });
      const avif = join(OUT_IMG, `${name}-${w}.avif`);
      const webp = join(OUT_IMG, `${name}-${w}.webp`);
      await base.clone().avif({ quality: 52, effort: 6, chromaSubsampling: '4:2:0' }).toFile(avif);
      await base.clone().webp({ quality: 74, effort: 6, smartSubsample: true }).toFile(webp);
      log(`${name}-${w}: avif ${kb(avif)} | webp ${kb(webp)}`);
    }
    // largura máxima disponível quando a original é menor que 1152
    if (meta.width < WIDTHS.at(-1)) {
      const w = meta.width;
      const base = sharp(input).rotate();
      await base.clone().avif({ quality: 52, effort: 6 }).toFile(join(OUT_IMG, `${name}-${w}.avif`));
      await base.clone().webp({ quality: 74, effort: 6 }).toFile(join(OUT_IMG, `${name}-${w}.webp`));
      log(`${name}-${w}: (largura original)`);
    }
  }
  // Placeholder borrado (LQIP) em base64 para o worker embutir no HTML
  const lqip = {};
  for (const name of [...PHOTOS, 'encontro-profissional']) {
    const file = name === 'encontro-profissional' ? `${name}.webp` : `${name}.jpeg`;
    const buf = await sharp(join(SRC, file)).resize(12).blur(0.6).webp({ quality: 40 }).toBuffer();
    lqip[name] = `data:image/webp;base64,${buf.toString('base64')}`;
  }
  writeFileSync(join(root, 'src/worker/lqip.json'), JSON.stringify(lqip, null, 2) + '\n');
  log('LQIP -> src/worker/lqip.json');
}

/** Fotos em tamanho cheio, para usar em outros materiais (Perfil da Empresa no Google, redes). */
async function fullSize() {
  console.log('Fotos em tamanho cheio');
  for (const name of PHOTOS) {
    const jpg = join(OUT_FULL, `${name}.jpg`);
    const webp = join(OUT_FULL, `${name}.webp`);
    if (existsSync(jpg) && existsSync(webp)) continue;
    const base = sharp(join(SRC, `${name}.jpeg`)).rotate();
    await base.clone().jpeg({ quality: 84, mozjpeg: true }).toFile(jpg);
    await base.clone().webp({ quality: 82, effort: 6 }).toFile(webp);
    log(`${name}: jpg ${kb(jpg)} | webp ${kb(webp)}`);
  }
}

async function ogImage() {
  console.log('OG image');
  const photo = await sharp(join(SRC, 'auditorio-2.jpeg'))
    .rotate()
    .resize(1200, 630, { fit: 'cover', position: 'attention' })
    .modulate({ saturation: 0.9 })
    .toBuffer();
  const overlay = Buffer.from(`
<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="g" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="${INK}" stop-opacity="0.96"/>
      <stop offset="0.55" stop-color="${INK}" stop-opacity="0.82"/>
      <stop offset="1" stop-color="${INK}" stop-opacity="0.15"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#g)"/>
  <g transform="translate(25.3 37.3) scale(3.333)">
    <rect x="14" y="14" width="36" height="7" rx="2" fill="${GOLD}"/>
    <path d="M12 31C23 24 41 24 52 31V38C41 31 23 31 12 38Z" fill="${TEAL}"/>
    <path d="M12 44C23 37 41 37 52 44V51C41 44 23 44 12 51Z" fill="${TEAL}"/>
  </g>
  <text x="72" y="300" font-family="Georgia, 'Times New Roman', serif" font-size="62" fill="#F2F5F4">Auditórios para cursos</text>
  <text x="72" y="374" font-family="Georgia, 'Times New Roman', serif" font-size="62" fill="#F2F5F4">e treinamentos no</text>
  <text x="72" y="448" font-family="Georgia, 'Times New Roman', serif" font-size="62" fill="#F2F5F4">Centro do Rio</text>
  <text x="72" y="530" font-family="Arial, Helvetica, sans-serif" font-size="30" fill="${GOLD}" font-weight="700">Auditório Rio de Janeiro</text>
  <text x="72" y="572" font-family="Arial, Helvetica, sans-serif" font-size="24" fill="#C9D8DA">Rua São Bento, 09 — 13º e 14º andares · auditorioriodejaneiro.com.br</text>
</svg>`);
  const out = join(PUBLIC, 'og-image.jpg');
  await sharp(photo).composite([{ input: overlay }]).jpeg({ quality: 82, mozjpeg: true }).toFile(out);
  await sharp(out).webp({ quality: 80 }).toFile(join(PUBLIC, 'og-image.webp'));
  log(`og-image.jpg ${kb(out)}`);
}

// Ícone de app/favicon: o quadrado tinta faz o papel da moldura do símbolo
// (palco dourado + duas fileiras/ondas teal). Ver public/brand/simbolo.svg.
function markSvg({ size = 64, radius = 14, padding = 0 } = {}) {
  const s = 64;
  const scale = (s - padding * 2) / s;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${size}" height="${size}">
<rect width="${s}" height="${s}" rx="${radius}" fill="${INK}"/>
<g transform="translate(${padding} ${padding}) scale(${scale})">
<rect x="14" y="14" width="36" height="7" rx="2" fill="${GOLD}"/>
<path d="M12 31C23 24 41 24 52 31V38C41 31 23 31 12 38Z" fill="${TEAL}"/>
<path d="M12 44C23 37 41 37 52 44V51C41 44 23 44 12 51Z" fill="${TEAL}"/>
</g>
</svg>`;
}

async function icons() {
  console.log('Ícones');
  writeFileSync(join(PUBLIC, 'favicon.svg'), markSvg());
  const png = async (file, size, opts) => {
    await sharp(Buffer.from(markSvg({ size, ...opts }))).resize(size, size).png({ compressionLevel: 9 }).toFile(join(PUBLIC, file));
    log(`${file}`);
  };
  await png('apple-touch-icon.png', 180, { radius: 0 });
  await png('icon-192.png', 192);
  await png('icon-512.png', 512);
  await png('icon-maskable-512.png', 512, { radius: 0, padding: 10 });
  // favicon.ico (PNG embutido, aceito por todos os navegadores atuais)
  const ico48 = await sharp(Buffer.from(markSvg({ size: 48 }))).resize(48, 48).png().toBuffer();
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  header.writeUInt8(48, 6);
  header.writeUInt8(48, 7);
  header.writeUInt8(0, 8);
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10);
  header.writeUInt16LE(32, 12);
  header.writeUInt32LE(ico48.length, 14);
  header.writeUInt32LE(22, 18);
  writeFileSync(join(PUBLIC, 'favicon.ico'), Buffer.concat([header, ico48]));
  log('favicon.ico');
}

function hasBin(bin) {
  return spawnSync(bin, ['-version'], { stdio: 'ignore' }).status === 0;
}

function video() {
  console.log('Vídeo');
  if (!hasBin('ffmpeg')) {
    log('ffmpeg não encontrado — vídeo ignorado');
    return;
  }
  const per = 3.4; // segundos por foto
  const fade = 0.7;
  const fps = 24;
  const frames = Math.round(per * fps);
  const order = ['auditorio-2', 'auditorio-1', 'auditorio-4', 'auditorio-3'];
  const inputs = order.flatMap((n) => ['-i', join(SRC, `${n}.jpeg`)]);
  const zoom = order
    .map((_, i) => {
      // recorte 16:9 na faixa central (cadeiras + tela), zoom lento alternando o sentido
      const z = i % 2 === 0 ? `min(zoom+0.0007,1.07)` : `if(eq(on,1),1.07,max(zoom-0.0007,1.0))`;
      return `[${i}:v]crop=1152:648:0:ih*0.34,scale=1920:-1,zoompan=z='${z}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=960x540:fps=${fps},setsar=1,format=yuv420p[v${i}]`;
    })
    .join(';');
  let chain = '';
  let last = 'v0';
  for (let i = 1; i < order.length; i++) {
    const offset = (per - fade) * i;
    const out = `x${i}`;
    chain += `;[${last}][v${i}]xfade=transition=fade:duration=${fade}:offset=${offset.toFixed(2)}[${out}]`;
    last = out;
  }
  const filter = zoom + chain;
  const webm = join(OUT_VIDEO, 'tour-auditorios.webm');
  const mp4 = join(OUT_VIDEO, 'tour-auditorios.mp4');
  const common = ['-hide_banner', '-loglevel', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', `[${last}]`, '-an'];
  execFileSync('ffmpeg', [...common, '-c:v', 'libvpx-vp9', '-crf', '42', '-b:v', '520k', '-maxrate', '640k', '-bufsize', '1280k', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', webm], { stdio: 'inherit' });
  log(`tour-auditorios.webm ${kb(webm)}`);
  execFileSync('ffmpeg', [...common, '-c:v', 'libx264', '-crf', '29', '-maxrate', '700k', '-bufsize', '1400k', '-preset', 'slow', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
  log(`tour-auditorios.mp4 ${kb(mp4)}`);
  // poster = primeiro quadro, em AVIF/WebP
  const posterPng = join(OUT_VIDEO, 'poster.png');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', mp4, '-frames:v', '1', posterPng]);
  return sharp(posterPng)
    .webp({ quality: 70 })
    .toFile(join(OUT_VIDEO, 'tour-poster.webp'))
    .then(() => sharp(posterPng).avif({ quality: 48 }).toFile(join(OUT_VIDEO, 'tour-poster.avif')))
    .then(() => {
      execFileSync(process.platform === 'win32' ? 'cmd' : 'rm', process.platform === 'win32' ? ['/c', 'del', posterPng] : [posterPng]);
      log('tour-poster.avif/.webp');
    });
}

async function clips() {
  console.log('Clipes');
  if (!hasBin('ffmpeg')) {
    log('ffmpeg não encontrado — clipes ignorados');
    return;
  }
  for (const [name, posterAt] of CLIPS) {
    const input = join(SRC, 'videos', `${name}.mp4`);
    const out = (ext) => join(OUT_VIDEO, `${name}.${ext}`);
    // -an e -map_metadata -1: nada de áudio ambiente nem metadados do celular no site
    const common = ['-hide_banner', '-loglevel', 'error', '-y', '-i', input, '-map', '0:v:0', '-an', '-map_metadata', '-1', '-vf', 'scale=576:1024:flags=lanczos,fps=30,setsar=1,format=yuv420p'];
    execFileSync('ffmpeg', [...common, '-c:v', 'libvpx-vp9', '-crf', '38', '-b:v', '750k', '-maxrate', '950k', '-bufsize', '1900k', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '2', out('webm')], { stdio: 'inherit' });
    execFileSync('ffmpeg', [...common, '-c:v', 'libx264', '-crf', '27', '-maxrate', '1000k', '-bufsize', '2000k', '-preset', 'slow', '-profile:v', 'high', '-movflags', '+faststart', out('mp4')], { stdio: 'inherit' });
    const frame = execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(posterAt), '-i', input, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { maxBuffer: 32 * 1024 * 1024 });
    await sharp(frame).resize(576, 1024, { fit: 'cover' }).webp({ quality: 68, effort: 6, smartSubsample: true }).toFile(out('webp'));
    log(`${name}: webm ${kb(out('webm'))} | mp4 ${kb(out('mp4'))} | poster ${kb(out('webp'))}`);
  }
}

function fonts() {
  console.log('Fontes');
  const list = [
    ['@fontsource-variable/newsreader/files/newsreader-latin-wght-normal.woff2', 'newsreader-var.woff2'],
    ['@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2', 'hanken-grotesk-var.woff2'],
  ];
  const py = spawnSync('python', ['-c', 'import fontTools, brotli'], { stdio: 'ignore' }).status === 0;
  for (const [from, to] of list) {
    const src = join(root, 'node_modules', from);
    const dest = join(OUT_FONTS, to);
    if (!existsSync(src)) throw new Error(`Fonte não encontrada: ${src} (rode npm install)`);
    if (py) {
      execFileSync('python', [
        '-m',
        'fontTools.subset',
        src,
        `--output-file=${dest}`,
        '--flavor=woff2',
        // Latin-1 (todo o português), aspas tipográficas, travessões, reticências, €, ™, setas, sinal de menos
        '--unicodes=U+0020-007E,U+00A0-00FF,U+0152-0153,U+2013-2014,U+2018-201E,U+2022,U+2026,U+2032-2033,U+20AC,U+2122,U+2190-2193,U+2212',
        '--layout-features=kern,liga,calt,ccmp,locl,mark,mkmk,lnum,onum,tnum,pnum,case',
        '--no-hinting',
        '--desubroutinize',
      ]);
    } else {
      copyFileSync(src, dest);
    }
    log(`${to}: ${kb(src)} -> ${kb(dest)}`);
  }
}

// Uso: node scripts/optimize-media.mjs [photos] [full] [og] [icons] [fonts] [video] [clips]  (sem argumentos = tudo)
const only = process.argv.slice(2);
const run = (name) => only.length === 0 || only.includes(name);
if (run('photos')) await photos();
if (run('full')) await fullSize();
if (run('og')) await ogImage();
if (run('icons')) await icons();
if (run('fonts')) fonts();
if (run('video')) await video();
if (run('clips')) await clips();
console.log('Pronto.');
