// @ts-ignore os tipos do Node ficam fora do tsconfig do Worker (o Vitest roda em Node)
import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Photo, Room, SiteSettings } from '../src/shared/types';
import { mergePhotos } from '../src/worker/db/bootstrap';
import { DEFAULT_SETTINGS, SEED_FAQS, SEED_ROOMS } from '../src/worker/db/seed';
import lqip from '../src/worker/lqip.json';
import { SITE_VIDEOS, SPACE_PHOTOS, isoDuration, roomVideos, spaceVideos, videoUrls } from '../src/worker/media-library';
import { llmsTxt, sitemapXml } from '../src/worker/seo/files';
import { homePage } from '../src/worker/views/home';
import { corporatePage, roomPage, roomsPage } from '../src/worker/views/pages';
import { photoUrls } from '../src/worker/views/ui';

const base = 'https://exemplo.com.br';
const stamp = '2026-12-19T12:00:00.000Z';
const rooms: Room[] = SEED_ROOMS.map((r) => ({ ...r, createdAt: stamp, updatedAt: stamp }));
const settings: SiteSettings = DEFAULT_SETTINGS;
const faqs = SEED_FAQS.map((f) => ({ ...f, isPublished: true, createdAt: stamp, updatedAt: stamp }));
const data = { settings, rooms, faqs, loadedAt: 0 };
const ctx = (path: string) => ({ base, settings, path, nonce: 'teste' });
// @ts-ignore idem: import.meta.url
const publicFile = (url: string) => new URL(`../public${url}`, import.meta.url);
const allPhotos = [...rooms.flatMap((r) => r.photos), ...SPACE_PHOTOS];

type Node = Record<string, unknown>;
/** Nós do JSON-LD da página, para conferir o que os buscadores leem. */
function jsonLd(page: unknown): Node[] {
  const m = String(page).match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  return (JSON.parse(m![1]) as { '@graph': Node[] })['@graph'];
}

describe('fotos', () => {
  it('usa a largura original quando a foto é menor que 1152 px', () => {
    const urls = photoUrls({ src: 'static:foto', alt: '', w: 960, h: 1280 });
    expect(urls.webp).toBe('/assets/img/foto-480.webp 480w, /assets/img/foto-800.webp 800w, /assets/img/foto-960.webp 960w');
    expect(urls.largest).toBe('/assets/img/foto-960.webp');
  });
  it('mantém as larguras das fotos de 1152 px', () => {
    expect(photoUrls({ src: 'static:foto', alt: '', w: 1152, h: 1536 }).avif).toBe(
      '/assets/img/foto-480.avif 480w, /assets/img/foto-800.avif 800w, /assets/img/foto-1152.avif 1152w',
    );
  });
  it('todo arquivo citado existe e toda foto tem alt próprio e placeholder', () => {
    for (const p of allPhotos) {
      const urls = photoUrls(p);
      for (const entry of `${urls.avif}, ${urls.webp}`.split(', ')) expect(existsSync(publicFile(entry.split(' ')[0])), entry).toBe(true);
      expect(lqip).toHaveProperty(p.src.slice('static:'.length));
      expect(p.alt.length).toBeGreaterThan(30);
      expect(p.alt.length).toBeLessThanOrEqual(200);
    }
    expect(new Set(allPhotos.map((p) => p.alt)).size).toBe(allPhotos.length);
  });
});

describe('fotos novas em bancos que já existem', () => {
  const a: Photo = { src: 'static:a', alt: 'editado no painel', w: 1, h: 1 };
  const b: Photo = { src: 'static:b', alt: 'b', w: 1, h: 1 };
  it('acrescenta no fim, sem mexer na capa nem nos textos do painel', () => {
    expect(mergePhotos([a], [{ ...a, alt: 'original' }, b])).toEqual([a, b]);
  });
  it('não muda nada quando já estão lá', () => {
    expect(mergePhotos([a, b], [b])).toBeNull();
  });
  it('respeita o limite de 24 fotos por sala', () => {
    const full = Array.from({ length: 24 }, (_, i) => ({ ...a, src: `static:${i}` }));
    expect(mergePhotos(full, [b])).toBeNull();
  });
});

describe('vídeos', () => {
  it('têm WebM, MP4 e capa publicados, e textos únicos', () => {
    for (const v of SITE_VIDEOS) for (const url of Object.values(videoUrls(v))) expect(existsSync(publicFile(url)), url).toBe(true);
    expect(new Set(SITE_VIDEOS.map((v) => v.name)).size).toBe(SITE_VIDEOS.length);
    expect(new Set(SITE_VIDEOS.map((v) => v.description)).size).toBe(SITE_VIDEOS.length);
  });
  it('todo vídeo aparece em uma sala ou na página do pacote', () => {
    expect([...rooms.flatMap((r) => roomVideos(r)), ...spaceVideos()].map((v) => v.file).sort()).toEqual(SITE_VIDEOS.map((v) => v.file).sort());
  });
  it('duração em ISO 8601', () => {
    expect(isoDuration(13)).toBe('PT13S');
    expect(isoDuration(75)).toBe('PT1M15S');
  });
});

describe('páginas', () => {
  it('sala: vídeo visível e VideoObject com os mesmos textos', () => {
    const room = rooms[0];
    const page = roomPage(ctx('/auditorios/auditorio-1'), data, room);
    const [video] = roomVideos(room);
    const node = jsonLd(page).find((n) => n['@type'] === 'VideoObject')!;
    expect(node).toMatchObject({
      name: video.name,
      description: video.description,
      duration: isoDuration(video.seconds),
      uploadDate: video.uploadDate,
      contentUrl: `${base}/assets/video/${video.file}.mp4`,
      thumbnailUrl: [`${base}/assets/video/${video.file}.webp`],
    });
    expect(String(page)).toContain(video.name);
    expect(String(page)).toContain(video.description);
    expect(String(page)).toContain(`<source src="/assets/video/${video.file}.mp4"`);
  });
  it('sala sem vídeo não publica VideoObject', () => {
    expect(jsonLd(roomPage(ctx('/auditorios/auditorio-3'), data, rooms[2])).some((n) => n['@type'] === 'VideoObject')).toBe(false);
  });
  it('sala: fotos viram ImageObject com legenda', () => {
    const place = jsonLd(roomPage(ctx('/auditorios/auditorio-2'), data, rooms[1])).find((n) => n['@id'] === `${base}/auditorios/auditorio-2#place`)!;
    expect(place.image).toHaveLength(3);
    expect((place.image as Node[])[2]).toMatchObject({ '@type': 'ImageObject', caption: rooms[1].photos[2].alt, width: 960, height: 1280 });
  });
  it('pacote corporativo mostra a recepção e a sala, com fotos e vídeos', () => {
    const page = corporatePage(ctx('/pacote-corporativo'), data);
    expect(jsonLd(page).filter((n) => n['@type'] === 'VideoObject')).toHaveLength(spaceVideos().length);
    for (const p of SPACE_PHOTOS) expect(String(page)).toContain(p.alt);
  });
});

describe('home: cartões das salas trocam as fotos e terminam no vídeo', () => {
  const page = String(homePage(ctx('/'), data));
  const card = (slug: string) => page.match(new RegExp(`<article class="room-card"[^>]*>\\s*<a class="room-card__media" href="/auditorios/${slug}"[\\s\\S]*?</article>`))![0];

  it('sala com mais fotos ou vídeo ganha as fotos extras e o vídeo', () => {
    const a2 = card('auditorio-2');
    const [video] = roomVideos(rooms[1]);
    expect(a2).toContain('data-slideshow');
    expect(a2).toContain(`data-webm="/assets/video/${video.file}.webm"`);
    expect(a2).toContain(`data-mp4="/assets/video/${video.file}.mp4"`);
    expect(a2.match(/class="ph room-card__slide"/g)).toHaveLength(rooms[1].photos.length - 1);
    expect(a2).toContain('data-slideshow-toggle');
  });
  it('a capa continua sendo a primeira foto e o vídeo não entra no HTML (só baixa na vez dele)', () => {
    const a1 = card('auditorio-1');
    expect(a1.indexOf(rooms[0].photos[0].alt)).toBeGreaterThan(-1);
    expect(a1).not.toContain('<video');
  });
  it('sala com uma foto e sem vídeo fica como está', () => {
    expect(card('auditorio-3')).not.toContain('data-slideshow');
  });
  it('só na home', () => {
    expect(String(roomsPage(ctx('/auditorios'), data))).not.toContain('data-slideshow');
  });
});

describe('home: "Conheça os espaços por dentro"', () => {
  const section = (list: Room[]) => String(homePage(ctx('/'), { ...data, rooms: list })).match(/<section[^>]*id="por-dentro"[\s\S]*?<\/section>/)?.[0];

  it('mostra os vídeos dos Auditórios 1 e 2 e da recepção, cada um com link para a sua página', () => {
    const out = section(rooms)!;
    expect(out.match(/<video /g)).toHaveLength(3);
    for (const v of [...roomVideos(rooms[0]), ...roomVideos(rooms[1]), spaceVideos()[0]]) {
      expect(out).toContain(`<source src="/assets/video/${v.file}.mp4"`);
      expect(out).toContain(v.description);
    }
    for (const href of ['/auditorios/auditorio-1', '/auditorios/auditorio-2', '/pacote-corporativo#por-dentro']) expect(out).toContain(`href="${href}"`);
  });
  it('não pesa no carregamento: vídeo só no play e capa só perto da tela', () => {
    const out = section(rooms)!;
    expect(out.match(/preload="none"/g)).toHaveLength(3);
    expect(out.match(/data-poster="/g)).toHaveLength(3);
    expect(out).not.toContain(' poster="');
  });
  it('sala fora do ar some da seção; sem nenhuma sala com vídeo, a seção não aparece', () => {
    expect(section(rooms.slice(1))).not.toContain('/auditorios/auditorio-1');
    expect(section(rooms.slice(2))).toBeUndefined();
  });
  it('o VideoObject fica só na página de cada vídeo', () => {
    expect(jsonLd(homePage(ctx('/'), data)).some((n) => n['@type'] === 'VideoObject')).toBe(false);
  });
});

describe('sitemap e llms.txt', () => {
  it('sitemap lista imagens e vídeos nas páginas em que aparecem', () => {
    const xml = sitemapXml(base, data);
    expect(xml.match(/<video:video>/g)).toHaveLength(SITE_VIDEOS.length);
    const block = xml.split('<url>').find((u) => u.includes(`<loc>${base}/pacote-corporativo</loc>`))!;
    expect(block.match(/<video:video>/g)).toHaveLength(spaceVideos().length);
    expect(block.match(/<image:image>/g)).toHaveLength(SPACE_PHOTOS.length);
    expect(xml).toContain(`<video:content_loc>${base}/assets/video/video-auditorio-1-centro-rj.mp4</video:content_loc>`);
  });
  it('llms.txt descreve fotos e vídeos com link', () => {
    const txt = llmsTxt(base, data);
    for (const v of SITE_VIDEOS) expect(txt).toContain(`${base}/assets/video/${v.file}.mp4`);
    for (const p of allPhotos) expect(txt).toContain(p.alt);
  });
});
