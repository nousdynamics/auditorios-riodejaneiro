/**
 * Página de anúncio /rio-de-janeiro, no formato das landing pages de cidade do Yevent
 * (ex.: yevent.com.br/recife): topo com foto, chamada e o formulário curto já à vista
 * (nome, WhatsApp e participantes; o resto em "Adicionar detalhes"), salas logo abaixo,
 * poucos diferenciais, chamada intermediária e dúvidas. Os botões "Agendar sala" mais abaixo
 * abrem o mesmo formulário em janela, e no celular uma barra fixa traz o "Agendar sala".
 * Cabeçalho e rodapé enxutos (sem menu) para a pessoa não sair da página.
 *
 * Por que o formulário no topo: em 11/2026 só 2 de cada 8 visitas chegavam ao formulário
 * (que ficava no fim) e ninguém clicava em "Agendar sala" (medido no GTM/GA4).
 * No celular o "Ver as salas" fica depois do formulário: em 11–12/2026 era o botão mais clicado
 * da página e, acima do formulário, levava a pessoa para além dele.
 * GTM: a conversão desta página depende do caminho /rio-de-janeiro, do evento "lead_enviado"
 * e dos IDs do formulário (#consult-form, #f-name, #f-email, #f-phone) — não renomear.
 */
import type { SiteData } from '../data';
import { type SafeHtml, html } from '../lib/html';
import { breadcrumbs, faqPage, graph, organizationGraph, roomItemList, webPage } from '../seo/schema';
import { finalCta } from './home';
import { type RenderCtx, layout } from './layout';
import { consultForm, faqList, icon, landingRoomCard, picture, preloadPhoto } from './ui';

export const RIO_LANDING_PATH = '/rio-de-janeiro';

/**
 * Dica de tamanho da foto do topo (é o LCP da página). No celular ela fica atrás de um degradê
 * escuro de 35–94% e é ampliada (object-fit: cover num topo alto, com o formulário embaixo),
 * então a versão de 480 px (15 KB) fica igual à de 800 px (34 KB). "160px" é proposital: com
 * densidade de tela até 3x (iPhone, Android), 160 × 3 = 480 → o navegador escolhe a de 480 px.
 */
const HERO_SIZES = '(max-width: 760px) 160px, 100vw';

/**
 * Tema da landing: o título e o texto de abertura acompanham o que a pessoa buscou, para quem
 * procurou "sala de treinamento" não cair numa página que só fala de "auditório".
 * Vem de `?tema=` (explícito) ou da palavra-chave do anúncio em `utm_term` (sufixo de URL do
 * Google Ads: utm_term={keyword}). Sem nada reconhecível, fica o tema "auditorio" (padrão).
 * O caminho continua /rio-de-janeiro, então a conversão do GTM não muda.
 */
export type LandingTheme = 'auditorio' | 'treinamento' | 'reuniao' | 'corporativo';
const THEMES: readonly LandingTheme[] = ['auditorio', 'treinamento', 'reuniao', 'corporativo'];

export function landingTheme(term?: string | null, tema?: string | null): LandingTheme {
  const explicit = (tema ?? '').trim().toLowerCase();
  if ((THEMES as readonly string[]).includes(explicit)) return explicit as LandingTheme;
  const t = (term ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  // ordem importa: "espaço para reuniões corporativas" é evento corporativo, não sala de reunião
  if (/corporativ|empresari|convenc/.test(t)) return 'corporativo';
  if (/treinament|curso|aula|workshop|palestra/.test(t)) return 'treinamento';
  if (/reuni/.test(t)) return 'reuniao';
  return 'auditorio';
}

function themeCopy(theme: LandingTheme, capacity: string): { h1: string; lead: string; whatsapp: string } {
  switch (theme) {
    case 'treinamento':
      return {
        h1: 'Sala de treinamento no Centro do Rio',
        lead: `Salas de ${capacity} pessoas para cursos, aulas, workshops e treinamentos, com datashow, tela de projeção e cadeiras com prancheta. Por hora, por turno ou o andar completo.`,
        whatsapp: 'Olá! Quero consultar uma sala de treinamento no Centro do Rio.',
      };
    case 'reuniao':
      return {
        h1: `Sala de reunião para ${capacity} pessoas no Centro do Rio`,
        lead: 'Para reuniões de equipe, encontros e apresentações, com datashow e climatização. Por hora, por turno ou o andar completo.',
        whatsapp: 'Olá! Quero consultar uma sala de reunião no Centro do Rio.',
      };
    case 'corporativo':
      return {
        h1: 'Espaço para evento corporativo no Centro do Rio',
        lead: `Auditórios de ${capacity} pessoas ou o andar completo, com três salas e recepção personalizada para a sua empresa. Copa e banheiro no andar.`,
        whatsapp: 'Olá! Quero consultar um espaço para evento corporativo no Centro do Rio.',
      };
    default:
      return {
        h1: 'Aluguel de auditório no Rio de Janeiro',
        lead: `Salas de ${capacity} pessoas para cursos, treinamentos e reuniões no Centro do Rio. Por hora, por turno ou o andar completo.`,
        whatsapp: 'Olá! Quero consultar a locação de um auditório no Centro do Rio.',
      };
  }
}

const WHY = [
  {
    icon: 'pin',
    title: 'No Centro do Rio',
    text: 'Rua São Bento, 09, 13º e 14º andares, com fácil acesso por transporte público.',
  },
  {
    icon: 'projector',
    title: 'Estrutura pronta',
    text: 'Datashow, tela de projeção, climatização e cadeiras com prancheta. Copa e banheiro no andar.',
  },
  {
    icon: 'clock',
    title: 'Do seu jeito',
    text: 'Locação por hora, por turno ou do andar completo, com recepção personalizada.',
  },
  {
    icon: 'whatsapp',
    title: 'Resposta rápida',
    text: 'Envie seus dados e a equipe responde no WhatsApp com disponibilidade e valores.',
  },
];

export function rioLandingPage(ctx: RenderCtx, data: SiteData, theme: LandingTheme = 'auditorio'): SafeHtml {
  const { settings: s, rooms } = data;
  const base = ctx.base;
  const path = RIO_LANDING_PATH;
  const hero = rooms.find((r) => r.slug === 'auditorio-2')?.photos[0] ?? rooms[0]?.photos[0];
  const available = rooms.filter((r) => r.isAvailable).length || rooms.length;
  const capacity = s.stats.capacityLabel || '30 a 50';
  const copy = themeCopy(theme, capacity);
  const faqs = data.faqs.filter((f) => f.scope === 'home').slice(0, 6);
  const title = 'Aluguel de auditório no Rio de Janeiro, no Centro';
  const description = `${available} auditórios para cursos, treinamentos e reuniões no Centro do Rio de Janeiro, de ${capacity} pessoas, com datashow e climatização. Agende sua sala.`;

  const body = html`
<section class="lp-hero" aria-labelledby="lp-title">
  ${hero ? html`<div class="lp-hero__bg">${picture(hero, { sizes: HERO_SIZES, loading: 'eager', priority: true })}</div>` : ''}
  <div class="lp-hero__inner">
    <div class="lp-hero__content">
      <p class="lp-hero__badge">${icon('pin')}${s.address.street}, Centro do Rio</p>
      <h1 id="lp-title" class="lp-hero__title">${copy.h1}</h1>
      <p class="lp-hero__lead" data-speakable>${copy.lead}</p>
      <p class="hero__live"><span class="live-dot" aria-hidden="true"></span>${available} auditórios disponíveis no Rio de Janeiro</p>
      <div class="lp-hero__actions">
        <a class="btn btn--on-dark btn--lg" href="#salas">Ver as salas ${icon('arrow', 'i i--down')}</a>
      </div>
    </div>
    <div class="lp-hero__form" id="consulta" role="region" aria-labelledby="consulta-title">
      <h2 id="consulta-title" class="lp-hero__form-title">Peça a disponibilidade</h2>
      <p class="lp-hero__form-lead">Receba no WhatsApp os horários livres e os valores para o seu evento.</p>
      <div class="lp-hero__form-body">${consultForm(s, rooms, { compact: true, submitLabel: 'Consultar disponibilidade' })}</div>
      <p class="lp-hero__form-note">Sem cobrança nesta etapa. A reserva é confirmada pela equipe.</p>
    </div>
    <a class="btn btn--on-dark lp-hero__rooms" href="#salas">Ver as salas ${icon('arrow', 'i i--down')}</a>
  </div>
</section>

<section class="section lp-rooms" id="salas" aria-labelledby="lp-rooms-title">
  <header class="section__head">
    <h2 id="lp-rooms-title" class="section__title">Salas disponíveis no Centro do Rio</h2>
    <p class="section__lead">Escolha o auditório e peça a disponibilidade para a sua data.</p>
  </header>
  <div class="lp-grid">
    ${rooms.map((r, i) => landingRoomCard(r, i))}
  </div>
</section>

<section class="section lp-why" aria-labelledby="lp-why-title">
  <header class="section__head">
    <h2 id="lp-why-title" class="section__title">Por que agendar aqui</h2>
  </header>
  <ul class="lp-why__grid">
    ${WHY.map((w) => html`<li><span class="lp-why__icon">${icon(w.icon)}</span><h3>${w.title}</h3><p>${w.text}</p></li>`)}
  </ul>
</section>

${finalCta(s)}

${faqs.length
  ? html`<section class="section faq-section" id="duvidas" aria-labelledby="lp-faq-title">
  <header class="section__head">
    <h2 id="lp-faq-title" class="section__title">Dúvidas frequentes</h2>
  </header>
  ${faqList(faqs)}
</section>`
  : ''}

<div class="mobile-bar" data-mobile-bar data-bar-after="#consulta">
  <span><strong>Auditórios no Centro do Rio</strong>${capacity} pessoas · por hora ou turno</span>
  <a class="btn btn--gold btn--sm" href="#consulta">Agendar sala</a>
</div>`;

  const jsonLd = graph(
    organizationGraph(base, s, rooms),
    webPage(base, path, title, description),
    breadcrumbs(base, [
      { name: 'Início', path: '/' },
      { name: 'Rio de Janeiro', path },
    ]),
    roomItemList(base, rooms),
    faqs.length ? faqPage(base, path, faqs) : [],
  );

  return layout(
    ctx,
    {
      title,
      description,
      path,
      jsonLd: [jsonLd],
      head: hero ? preloadPhoto(hero, HERO_SIZES) : undefined,
      inlineCss: true,
      bodyClass: 'page-lp',
      minimal: true,
      whatsappMessage: copy.whatsapp,
      // Página só para anúncio: fora do Google (não concorre com a home); anúncios funcionam normalmente
      noindex: true,
    },
    body,
  );
}
