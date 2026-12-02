import { describe, expect, it } from 'vitest';
import { clarityScript } from '../src/worker/views/layout';

describe('Microsoft Clarity', () => {
  it('leva o nonce da CSP e o código do projeto', () => {
    const out = clarityScript('zmnqlnenmt', 'abc123').toString();
    expect(out).toContain('<script nonce="abc123">');
    expect(out).toContain('"zmnqlnenmt"');
    expect(out).toContain('https://www.clarity.ms/tag/');
  });

  it('só carrega depois da página pronta e ociosa, e respeita a pré-renderização', () => {
    const out = clarityScript('zmnqlnenmt', 'n').toString();
    expect(out).toContain("addEventListener('load'");
    expect(out).toContain('requestIdleCallback');
    expect(out).toContain('prerenderingchange');
  });

  it('ignora código inválido (nada vai para o HTML)', () => {
    expect(clarityScript('x"><script>', 'n').toString()).toBe('');
    expect(clarityScript('', 'n').toString()).toBe('');
  });
});
