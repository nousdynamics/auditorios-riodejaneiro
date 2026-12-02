import { describe, expect, it } from 'vitest';
import type { SiteSettings } from '../src/shared/types';
import { ASSETS } from '../src/worker/generated/assets';
import { SITE_CSS } from '../src/worker/generated/site-css';
import { raw } from '../src/worker/lib/html';
import { type RenderCtx, gtmHead, layout } from '../src/worker/views/layout';

describe('Google Tag Manager', () => {
  const out = gtmHead('GTM-5GZWSDV7', 'abc123').toString();

  it('cria o dataLayer na hora (eventos antes do GTM ficam na fila)', () => {
    expect(out).toContain('window.dataLayer = window.dataLayer || [];');
    expect(out.indexOf('window.dataLayer')).toBeLessThan(out.indexOf("addEventListener('load'"));
  });

  it('só baixa o gtm.js depois do load e de o navegador ficar ocioso, com o nonce da CSP', () => {
    expect(out).toContain("window.addEventListener('load', idle, { once: true })");
    expect(out).toContain('requestIdleCallback(load, { timeout: 1500 })');
    expect(out).toContain('setTimeout(load, 300)');
    expect(out).toContain("document.readyState === 'complete'");
    expect(out).toContain("s.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-5GZWSDV7'");
    expect(out).toContain("s.nonce = 'abc123'");
    expect(out).toContain('<script nonce="abc123">');
  });

  it('em pré-renderização, espera a pessoa abrir a página', () => {
    expect(out).toContain("addEventListener('prerenderingchange', start, { once: true })");
  });
});

describe('CSS embutido na landing', () => {
  const settings = {
    brandName: 'Auditórios RJ',
    whatsapp: '5521981860023',
    phone: '5521981860023',
    address: { street: 'Rua X, 1', city: 'Rio de Janeiro', state: 'RJ', lat: null, lng: null },
  } as unknown as SiteSettings;
  const ctx = { base: 'https://exemplo.com.br', settings, path: '/x', nonce: 'n' } as RenderCtx;
  const meta = { title: 't', description: 'd', path: '/x', minimal: true };

  it('o build gera o CSS em texto', () => {
    expect(SITE_CSS.length).toBeGreaterThan(1000);
    expect(SITE_CSS).not.toContain('</style');
  });

  it('inlineCss troca o <link> pelo <style>', () => {
    const page = layout(ctx, { ...meta, inlineCss: true }, raw('')).toString();
    expect(page).toContain(`<style>${SITE_CSS}</style>`);
    expect(page).not.toContain(`<link rel="stylesheet" href="${ASSETS.siteCss}">`);
  });

  it('as outras páginas continuam com o arquivo (cache entre páginas)', () => {
    const page = layout(ctx, meta, raw('')).toString();
    expect(page).toContain(`<link rel="stylesheet" href="${ASSETS.siteCss}">`);
    expect(page).not.toContain('<style>');
  });
});
