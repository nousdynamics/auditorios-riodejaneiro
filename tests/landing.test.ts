import { describe, expect, it } from 'vitest';
import { landingTheme } from '../src/worker/views/landing';

// Palavras-chave reais dos grupos da campanha /rio-de-janeiro (Google Ads), que chegam em utm_term
describe('tema da landing pela palavra-chave', () => {
  it('auditório é o padrão', () => {
    for (const kw of ['aluguel de auditório', 'locação de auditório', 'auditório para alugar', 'auditório centro rj', '', undefined, null])
      expect(landingTheme(kw)).toBe('auditorio');
  });

  it('treinamento, curso, aula, workshop e palestra', () => {
    for (const kw of ['sala de treinamento', 'sala para treinamento', 'aluguel de salas para cursos', 'aluguel de sala de aula', 'espaço para workshop', 'sala para palestra'])
      expect(landingTheme(kw)).toBe('treinamento');
  });

  it('sala de reunião (com e sem acento)', () => {
    for (const kw of ['sala de reunião', 'aluguel de sala para reunião', 'sala de reuniao por hora', 'salas de reunião para alugar'])
      expect(landingTheme(kw)).toBe('reuniao');
  });

  it('evento corporativo ganha de reunião', () => {
    for (const kw of ['espaço para eventos corporativos', 'local para eventos corporativos', 'espaço para eventos empresariais', 'espaço para reuniões corporativas'])
      expect(landingTheme(kw)).toBe('corporativo');
  });

  it('?tema= explícito tem prioridade; valor desconhecido é ignorado', () => {
    expect(landingTheme('aluguel de auditório', 'treinamento')).toBe('treinamento');
    expect(landingTheme('sala de treinamento', 'xyz')).toBe('treinamento');
    expect(landingTheme(null, 'REUNIAO')).toBe('reuniao');
  });
});
