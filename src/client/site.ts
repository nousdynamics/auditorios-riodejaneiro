/**
 * Interações do site público. Sem dependências; tudo é melhoria progressiva:
 * sem JS a página continua completa (conteúdo, links e endereço).
 */

const $ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel);
const $$ = <T extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<T>(sel)];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

document.documentElement.classList.add('js');

// ---------------------------------------------------------------------------
// UTM: guarda a origem da visita para anexar à consulta
// ---------------------------------------------------------------------------
const UTM_KEY = 'utm';
function captureUtm(): void {
  try {
    const params = new URLSearchParams(location.search);
    const utm: Record<string, string> = {};
    for (const [k, v] of params) if (/^(utm_[a-z]+|gclid|fbclid|ref)$/.test(k)) utm[k] = v.slice(0, 120);
    if (Object.keys(utm).length) sessionStorage.setItem(UTM_KEY, JSON.stringify(utm));
  } catch {
    /* modo privado sem storage */
  }
}
function readUtm(): Record<string, string> {
  try {
    return JSON.parse(sessionStorage.getItem(UTM_KEY) ?? '{}');
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Cabeçalho: estado ao rolar, menu mobile e seção ativa
// ---------------------------------------------------------------------------
function header(): void {
  const el = $('[data-header]');
  const toggle = $<HTMLButtonElement>('[data-nav-toggle]');
  const nav = $('#site-nav');
  const wa = $('[data-wa-float]');
  if (!el) return;

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = scrollY;
      el.classList.toggle('is-scrolled', y > 12);
      wa?.classList.toggle('is-visible', y > innerHeight * 0.6);
      ticking = false;
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const close = () => {
    nav?.classList.remove('is-open');
    toggle?.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  };
  toggle?.addEventListener('click', () => {
    const open = !nav?.classList.contains('is-open');
    nav?.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) $('a', nav ?? document)?.focus();
  });
  nav?.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('a')) close();
  });
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav?.classList.contains('is-open')) {
      close();
      toggle?.focus();
    }
  });

  // Destaca no menu a seção visível (na home)
  const links = $$<HTMLAnchorElement>('.nav ul a[href*="#"]');
  const targets = links
    .map((a) => ({ a, el: document.getElementById(a.hash.slice(1)) }))
    .filter((t): t is { a: HTMLAnchorElement; el: HTMLElement } => Boolean(t.el) && location.pathname === '/');
  if (targets.length) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const t = targets.find((x) => x.el === entry.target);
          t?.a.classList.toggle('is-active', entry.isIntersecting);
        }
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    targets.forEach((t) => io.observe(t.el));
  }
}

// ---------------------------------------------------------------------------
// Revelação ao rolar (IntersectionObserver único)
// ---------------------------------------------------------------------------
function reveal(): void {
  const items = $$('[data-reveal]');
  if (!items.length) return;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.08 },
  );
  items.forEach((el) => io.observe(el));
}

// ---------------------------------------------------------------------------
// Movimento: parallax do hero, inclinação dos cards, botão magnético, linha dos passos
// ---------------------------------------------------------------------------
function motion(): void {
  if (reducedMotion) return;

  const layers = $$('[data-parallax]');
  if (layers.length) {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = scrollY;
      if (y > innerHeight * 1.2) return;
      for (const el of layers) {
        const speed = Number(el.dataset.parallax) || 0;
        el.style.transform = `translate3d(0, ${(y * speed).toFixed(1)}px, 0)`;
      }
    };
    addEventListener('scroll', () => (raf ||= requestAnimationFrame(update)), { passive: true });
  }

  if (finePointer) {
    for (const card of $$('[data-tilt]')) {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateY(${(x * 5).toFixed(2)}deg) rotateX(${(-y * 5).toFixed(2)}deg)`;
      });
      card.addEventListener('pointerleave', () => (card.style.transform = ''));
    }
    for (const btn of $$('[data-magnetic]')) {
      btn.addEventListener('pointermove', (e) => {
        const r = btn.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        btn.style.transform = `translate(${x * 0.12}px, ${y * 0.22}px)`;
      });
      btn.addEventListener('pointerleave', () => (btn.style.transform = ''));
    }
  }

  // Linha da sequência "Como reservar" acompanha a rolagem
  const stepLists = $$('.steps');
  if (stepLists.length) {
    let raf = 0;
    const update = () => {
      raf = 0;
      for (const list of stepLists) {
        const r = list.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, (innerHeight * 0.75 - r.top) / r.height));
        list.style.setProperty('--steps-progress', p.toFixed(3));
      }
    };
    addEventListener('scroll', () => (raf ||= requestAnimationFrame(update)), { passive: true });
    update();
  }
}

// ---------------------------------------------------------------------------
// Planejador de assentos
// ---------------------------------------------------------------------------
interface PlannerRoom {
  name: string;
  slug: string;
  min: number | null;
  max: number;
}

function planner(): void {
  const root = $('#planejar');
  const range = $<HTMLInputElement>('[data-planner-range]', root ?? document);
  const dataEl = $('#planner-data');
  if (!root || !range || !dataEl) return;
  const rooms = (JSON.parse(dataEl.textContent || '{"rooms":[]}') as { rooms: PlannerRoom[] }).rooms;
  const seats = $$('.stage__seats i', root);
  const nums = $$('[data-planner-num]', root);
  const result = $('[data-planner-result]', root)!;
  const overflow = $('[data-planner-overflow]', root)!;
  const cta = $<HTMLAnchorElement>('[data-planner-cta]', root)!;
  const maxRoom = Math.max(0, ...rooms.map((r) => r.max));
  let last = -1;

  const render = (n: number) => {
    const min = Number(range.min);
    const max = Number(range.max);
    range.style.setProperty('--pct', `${((n - min) / (max - min)) * 100}%`);
    nums.forEach((el) => (el.textContent = String(n)));
    // acende assento por assento; a direção do atraso segue o movimento
    const growing = n > last;
    seats.forEach((seat, i) => {
      const on = i < n;
      const delay = growing ? Math.max(0, i - Math.max(0, last)) : Math.max(0, Math.max(0, last) - i);
      seat.style.setProperty('--d', String(Math.min(delay, 40)));
      seat.classList.toggle('on', on);
      seat.classList.toggle('over', on && i >= maxRoom);
    });
    last = n;
    const extra = n - seats.length;
    overflow.hidden = extra <= 0;
    overflow.textContent = extra > 0 ? `+ ${extra} pessoas além da planta` : '';

    const fits = rooms.filter((r) => r.max >= n);
    result.replaceChildren();
    const p = document.createElement('p');
    if (fits.length) {
      p.textContent = fits.length === rooms.length ? `Todos os ${rooms.length} auditórios comportam ${n} pessoas:` : `${fits.length === 1 ? 'Comporta' : 'Comportam'} ${n} pessoas:`;
      const ul = document.createElement('ul');
      ul.className = 'planner__rooms';
      for (const r of fits) {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `/auditorios/${r.slug}`;
        a.textContent = r.name;
        li.append(a);
        ul.append(li);
      }
      result.append(p, ul);
      cta.dataset.room = fits.length === 1 ? fits[0].name : 'Quero orientação';
      cta.dataset.modality = '';
    } else {
      p.textContent = `Nenhum auditório sozinho recebe ${n} pessoas (o maior comporta ${maxRoom}). O pacote corporativo reúne três salas no mesmo andar.`;
      const a = document.createElement('a');
      a.href = '/pacote-corporativo';
      a.className = 'inline';
      a.textContent = 'Conhecer o pacote corporativo';
      result.append(p, a);
      cta.dataset.room = 'Andar completo — pacote corporativo';
      cta.dataset.modality = 'Pacote corporativo';
    }
    cta.dataset.people = String(n);
  };

  range.addEventListener('input', () => render(Number(range.value)));
  $$<HTMLInputElement>('[data-planner-activity] input', root).forEach((input) =>
    input.addEventListener('change', () => (cta.dataset.activity = input.value)),
  );
  cta.dataset.activity = $<HTMLInputElement>('[data-planner-activity] input:checked', root)?.value ?? '';
  render(Number(range.value));
}

// ---------------------------------------------------------------------------
// Formulário de consulta
// ---------------------------------------------------------------------------
type FormFields = HTMLFormControlsCollection & Record<string, HTMLInputElement & HTMLSelectElement & HTMLTextAreaElement>;
const DRAFT_KEY = 'consulta-rascunho';
/** Campos obrigatórios, na ordem em que recebem o foco (e-mail é opcional). */
const REQUIRED_FIELDS = ['name', 'phone', 'people'];

function setField(form: HTMLFormElement, name: string, value: string): void {
  const el = (form.elements as FormFields)[name];
  if (!el || !value) return;
  if (el instanceof HTMLSelectElement && ![...el.options].some((o) => o.value === value)) {
    el.add(new Option(value, value));
  }
  el.value = value;
  const wrap = el.closest('.field');
  wrap?.classList.remove('is-prefilled');
  void (wrap as HTMLElement | null)?.offsetWidth;
  wrap?.classList.add('is-prefilled');
}

function formatDateBr(iso: string): string {
  const [y, m, d] = iso.split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

function consultForm(): void {
  const form = $<HTMLFormElement>('#consult-form');
  if (!form) return;
  const result = $('#consult-result')!;
  const summary = $('#consult-summary')!;
  const status = $('.consult__status', form)!;
  const fields = form.elements as FormFields;
  const startedAt = performance.now();

  const date = fields.eventDate;
  if (date) date.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  // Rascunho local (só nesta aba) para não perder o que foi digitado
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? '{}') as Record<string, string>;
    for (const [k, v] of Object.entries(draft)) if (k !== 'website') setField(form, k, v);
    form.querySelectorAll('.is-prefilled').forEach((el) => el.classList.remove('is-prefilled'));
  } catch {
    /* sem storage */
  }
  form.addEventListener('input', () => {
    try {
      const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
      delete data.website;
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(data));
    } catch {
      /* sem storage */
    }
  });

  // Formulário compacto: a sala fica no bloco opcional, que continua fechado; a escolha aparece
  // numa linha acima dos campos, para não empurrar o botão de envio para fora da tela
  const chosen = $('[data-chosen-room]', form);
  const syncChosen = () => {
    if (!chosen) return;
    const space = fields.space?.value ?? '';
    chosen.hidden = !space || space === form.dataset.guidance;
    chosen.textContent = chosen.hidden ? '' : `Sala escolhida: ${space}`;
  };
  fields.space?.addEventListener('change', syncChosen);
  syncChosen();

  // Botões "Agendar sala" espalhados pela página preenchem o formulário
  document.addEventListener('click', (e) => {
    const trigger = (e.target as HTMLElement).closest<HTMLElement>('[data-room], [data-activity], [data-people]');
    if (!trigger || !trigger.matches('a[href*="#consulta"]')) return;
    const { room, activity, people, modality } = trigger.dataset;
    if (room) {
      setField(form, 'space', room);
      syncChosen();
    }
    if (activity) setField(form, 'activity', activity);
    if (people) setField(form, 'people', people);
    if (modality) setField(form, 'modality', modality);
    else if (room?.includes('pacote corporativo')) setField(form, 'modality', 'Pacote corporativo');
    if (!result.hidden) showForm();
    // foca o primeiro campo obrigatório vazio depois da rolagem
    setTimeout(() => {
      const empty = REQUIRED_FIELDS.map((n) => fields[n]).find((f) => f && !f.value);
      empty?.focus({ preventScroll: true });
    }, reducedMotion ? 0 : 650);
  });

  const showForm = () => {
    result.hidden = true;
    form.hidden = false;
  };
  $('#new-consult')?.addEventListener('click', () => {
    showForm();
    fields.eventDate?.focus();
  });

  const clearErrors = () => {
    $$('.field.is-invalid', form).forEach((f) => f.classList.remove('is-invalid'));
    $$('.field__error', form).forEach((e) => e.remove());
    $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
    status.textContent = '';
  };
  const markError = (name: string, msg: string) => {
    const el = fields[name];
    const wrap = el?.closest('.field');
    if (!wrap) return;
    // campo dentro do bloco opcional fechado: abre para a pessoa ver o erro
    el.closest('details')?.setAttribute('open', '');
    wrap.classList.add('is-invalid');
    el.setAttribute('aria-invalid', 'true');
    const p = document.createElement('p');
    p.className = 'field__error';
    p.id = `err-${name}`;
    p.textContent = msg;
    el.setAttribute('aria-describedby', p.id);
    wrap.append(p);
  };
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();
    const data = Object.fromEntries(new FormData(form)) as Record<string, string>;
    const email = (data.email ?? '').trim();
    const errors: Record<string, string> = {};
    if ((data.name ?? '').trim().length < 2) errors.name = 'Informe seu nome.';
    // e-mail é opcional; se preenchido, precisa ser válido
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Confira o e-mail.';
    const phoneDigits = (data.phone ?? '').replace(/\D/g, '');
    if (!phoneDigits) errors.phone = 'Informe seu WhatsApp.';
    else if (phoneDigits.length < 10) errors.phone = 'Inclua o DDD no WhatsApp.';
    if (!data.people || Number(data.people) < 1) errors.people = 'Informe quantas pessoas vão participar.';
    if (fields.consent && !fields.consent.checked) errors.consent = 'Marque para continuar.';
    if (Object.keys(errors).length) {
      Object.entries(errors).forEach(([k, v]) => markError(k, v));
      status.textContent = 'Revise os campos destacados.';
      fields[Object.keys(errors)[0]]?.focus();
      return;
    }

    const button = $<HTMLButtonElement>('button[type="submit"]', form)!;
    const label = button.textContent;
    button.disabled = true;
    button.textContent = 'Enviando…';
    let sent = false;
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          email,
          people: Number(data.people),
          channel: 'formulario',
          utm: readUtm(),
          page: location.pathname,
          elapsedMs: Math.round(performance.now() - startedAt),
        }),
      });
      if (res.ok) {
        sent = true;
        // Conversão para o GTM (sem dados pessoais): gatilho do evento "lead_enviado"
        const w = window as unknown as { dataLayer?: unknown[] };
        w.dataLayer = w.dataLayer || [];
        w.dataLayer.push({ event: 'lead_enviado', lead: { space: data.space, activity: data.activity, people: Number(data.people) } });
      } else {
        const body = (await res.json().catch(() => ({}))) as { error?: string; fields?: Record<string, string> };
        if (res.status === 422 && body.fields) {
          Object.entries(body.fields).forEach(([k, v]) => markError(k, v));
          status.textContent = body.error ?? 'Revise os campos destacados.';
          fields[Object.keys(body.fields)[0]]?.focus();
          return;
        }
        status.textContent = body.error ?? 'Não foi possível enviar agora. Tente de novo em instantes.';
      }
    } catch {
      status.textContent = 'Sem conexão no momento. Confira a internet e tente de novo.';
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
    if (!sent) return;

    const firstName = data.name.trim().split(/\s+/)[0];
    const when = data.eventDate ? formatDateBr(data.eventDate) : '';
    const about = [data.space && data.space !== form.dataset.guidance ? data.space : '', when].filter(Boolean).join(', ');
    const channel = email ? `no WhatsApp ou no e-mail ${email}` : 'no WhatsApp';
    summary.textContent = `Obrigado, ${firstName}. A equipe vai responder ${channel} com disponibilidade, recursos e valores${about ? ` (${about})` : ''}.`;

    try {
      sessionStorage.removeItem(DRAFT_KEY);
    } catch {
      /* sem storage */
    }
    form.hidden = true;
    result.hidden = false;
    result.focus({ preventScroll: true });
    result.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  });
}

// ---------------------------------------------------------------------------
// Galeria da sala + lightbox
// ---------------------------------------------------------------------------
function gallery(): void {
  const root = $('[data-gallery]');
  if (!root) return;
  const slides = $$('[data-slide]', root);
  const thumbs = $$<HTMLButtonElement>('[data-thumb]', root);
  const counter = $('[data-gallery-index]', root);
  const photos = JSON.parse($('[data-gallery-data]', root)?.textContent || '[]') as { src: string; alt: string }[];
  let index = 0;

  const show = (i: number) => {
    index = (i + slides.length) % slides.length;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === index);
      s.inert = k !== index; // fora do foco e do leitor de tela
    });
    thumbs.forEach((t, k) => t.setAttribute('aria-selected', String(k === index)));
    if (counter) counter.textContent = String(index + 1);
    thumbs[index]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  };
  $('[data-gallery-prev]', root)?.addEventListener('click', () => show(index - 1));
  $('[data-gallery-next]', root)?.addEventListener('click', () => show(index + 1));
  thumbs.forEach((t, k) => t.addEventListener('click', () => show(k)));

  // gesto de arrastar no celular
  const stage = $('.gallery__stage', root);
  let startX = 0;
  stage?.addEventListener('touchstart', (e) => (startX = e.touches[0].clientX), { passive: true });
  stage?.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 45) show(index + (dx < 0 ? 1 : -1));
  });

  const dialog = $<HTMLDialogElement>('[data-lightbox-dialog]', root);
  const img = $<HTMLImageElement>('[data-lightbox-img]', root);
  const caption = $('[data-lightbox-caption]', root);
  if (!dialog || !img) return;
  let lb = 0;
  const showLb = (i: number) => {
    lb = (i + photos.length) % photos.length;
    img.src = photos[lb].src;
    img.alt = photos[lb].alt;
    if (caption) caption.textContent = `${photos[lb].alt}${photos.length > 1 ? ` (${lb + 1}/${photos.length})` : ''}`;
  };
  $$<HTMLButtonElement>('[data-lightbox]', root).forEach((b) =>
    b.addEventListener('click', () => {
      showLb(Number(b.dataset.lightbox));
      dialog.showModal();
    }),
  );
  $('[data-lightbox-close]', dialog)?.addEventListener('click', () => dialog.close());
  $('[data-lightbox-prev]', dialog)?.addEventListener('click', () => showLb(lb - 1));
  $('[data-lightbox-next]', dialog)?.addEventListener('click', () => showLb(lb + 1));
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') showLb(lb - 1);
    if (e.key === 'ArrowRight') showLb(lb + 1);
  });
  dialog.addEventListener('close', () => show(lb));
}

// ---------------------------------------------------------------------------
// Vídeo: só carrega/toca quando visível; respeita economia de dados e movimento reduzido
// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Cards da home: as fotos da sala passam a cada 1 s e o card termina no vídeo da sala.
// Só roda com o card na tela e tem pausa. Com movimento reduzido, troca sem transição (CSS).
// ---------------------------------------------------------------------------
function cardSlideshows(): void {
  const cards = $$<HTMLAnchorElement>('[data-slideshow]');
  if (!cards.length || !('IntersectionObserver' in window)) return;
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const STEP = 1000;

  for (const media of cards) {
    const slides = $$('.room-card__slide', media);
    const toggle = media.parentElement?.querySelector<HTMLButtonElement>('[data-slideshow-toggle]');
    const webm = media.dataset.webm;
    const mp4 = media.dataset.mp4;
    let step = 0;
    let timer = 0;
    let visible = false;
    let paused = false;
    let done = false;
    let video: HTMLVideoElement | null = null;

    const finish = () => {
      done = true;
      if (toggle) toggle.hidden = true;
    };
    const prepareVideo = () => {
      if (video || !webm || !mp4 || saveData) return;
      video = document.createElement('video');
      video.className = 'room-card__video';
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.setAttribute('aria-hidden', 'true');
      for (const [src, type] of [[webm, 'video/webm'], [mp4, 'video/mp4']]) {
        const s = document.createElement('source');
        s.src = src;
        s.type = type;
        video.append(s);
      }
      video.addEventListener('playing', () => video?.classList.add('is-on'), { once: true });
      video.addEventListener('ended', finish);
      video.addEventListener('error', finish, true);
      media.querySelector('.room-card__cap')?.before(video);
    };
    const playVideo = () => {
      if (!video) return finish();
      void video.play().catch(finish);
    };
    const schedule = () => {
      if (timer || !visible || paused || done) return;
      timer = window.setTimeout(() => {
        timer = 0;
        if (step < slides.length) {
          slides.forEach((s, k) => s.classList.toggle('is-on', k === step));
          step++;
          if (step === slides.length) prepareVideo(); // carrega 1 s antes de precisar
          schedule();
        } else {
          step++;
          playVideo();
        }
      }, STEP);
    };
    const pause = () => {
      clearTimeout(timer);
      timer = 0;
      video?.pause();
    };
    const resume = () => {
      if (done || paused || !visible) return;
      if (step > slides.length) playVideo();
      else schedule();
    };

    if (!slides.length) prepareVideo();
    toggle?.addEventListener('click', () => {
      paused = !paused;
      toggle.setAttribute('aria-pressed', String(!paused));
      if (paused) pause();
      else resume();
    });
    new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && toggle && !done) toggle.hidden = false;
        if (visible) resume();
        else pause();
      },
      { threshold: 0.5 },
    ).observe(media);
  }
}

function posters(): void {
  const items = $$<HTMLVideoElement>('video[data-poster]');
  if (!items.length) return;
  const io = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        const video = target as HTMLVideoElement;
        video.poster = video.dataset.poster ?? '';
        io.unobserve(video);
      }
    },
    { rootMargin: '600px' },
  );
  items.forEach((v) => io.observe(v));
}

function videos(): void {
  const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  for (const video of $$<HTMLVideoElement>('video[data-autoplay-visible]')) {
    const toggle = video.parentElement?.querySelector<HTMLButtonElement>('[data-video-toggle]');
    let userPaused = false;
    const sync = () => toggle?.setAttribute('aria-pressed', String(!video.paused));
    video.addEventListener('play', sync);
    video.addEventListener('pause', sync);
    toggle?.addEventListener('click', () => {
      if (video.paused) {
        userPaused = false;
        void video.play().catch(() => undefined);
      } else {
        userPaused = true;
        video.pause();
      }
    });
    if (reducedMotion || saveData) continue; // fica no poster até a pessoa apertar play
    new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !userPaused) void video.play().catch(() => undefined);
        else if (!entry.isIntersecting) video.pause();
      },
      { threshold: 0.35 },
    ).observe(video);
  }
}

// ---------------------------------------------------------------------------
// Mapa do Google só depois do clique (privacidade + desempenho)
// ---------------------------------------------------------------------------
function maps(): void {
  for (const map of $$('[data-map]')) {
    $('[data-map-load]', map)?.addEventListener('click', () => {
      const iframe = document.createElement('iframe');
      iframe.src = map.dataset.map ?? '';
      iframe.title = 'Mapa com a localização dos auditórios';
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.allowFullscreen = true;
      map.replaceChildren(iframe);
    });
  }
}

// ---------------------------------------------------------------------------
// Planta do pacote corporativo: itens da lista destacam a área correspondente
// ---------------------------------------------------------------------------
function floorPlan(): void {
  for (const item of $$('[data-zone-link]')) {
    const zone = item.dataset.zoneLink;
    if (!zone) continue;
    const scope = item.closest('section') ?? document;
    const on = (v: boolean) => {
      $$(`.plan__zone[data-zone="${zone}"]`, scope).forEach((z) => z.classList.toggle('is-on', v));
      item.classList.toggle('is-active', v);
    };
    item.addEventListener('pointerenter', () => on(true));
    item.addEventListener('pointerleave', () => on(false));
    item.addEventListener('focus', () => on(true));
    item.addEventListener('blur', () => on(false));
  }
}

// ---------------------------------------------------------------------------
// Filtro por participantes (/auditorios)
// ---------------------------------------------------------------------------
function roomFilter(): void {
  const input = $<HTMLInputElement>('[data-filter-people]');
  if (!input) return;
  const cards = $$('.rooms--list .room-card');
  const status = $('[data-filter-status]');
  const empty = $('[data-filter-empty]');
  $('[data-room-filter]')?.addEventListener('submit', (e) => e.preventDefault());
  input.addEventListener('input', () => {
    const n = Number(input.value) || 0;
    let visible = 0;
    for (const card of cards) {
      const fits = !n || Number(card.dataset.capacity) >= n;
      card.hidden = !fits;
      if (fits) {
        visible++;
        card.classList.add('is-in');
      }
    }
    if (status) status.textContent = n ? `${visible} ${visible === 1 ? 'auditório comporta' : 'auditórios comportam'} ${n} pessoas` : `${cards.length} auditórios disponíveis`;
    if (empty) empty.hidden = visible > 0;
  });
}

// ---------------------------------------------------------------------------
// Barra fixa no celular (página da sala e landing de anúncio)
// Aparece depois que o "ponto de partida" sai da tela por cima (a galeria na sala; na landing,
// o bloco do formulário do topo, via data-bar-after) e some quando o formulário está à vista.
// ---------------------------------------------------------------------------
function mobileBar(): void {
  const bar = $('[data-mobile-bar]');
  const after = bar?.dataset.barAfter;
  const start = $('[data-gallery]') ?? (after ? $(after) : null);
  const consult = $('#consulta');
  if (!bar || !start) return;
  let startOut = false;
  let consultIn = false;
  const sync = () => bar.classList.toggle('is-visible', startOut && !consultIn);
  new IntersectionObserver(([e]) => {
    startOut = !e.isIntersecting && e.boundingClientRect.top < 0;
    sync();
  }).observe(start);
  if (consult && consult !== start)
    new IntersectionObserver(([e]) => {
      consultIn = e.isIntersecting;
      sync();
    }).observe(consult);
}

// ---------------------------------------------------------------------------
// Aviso de cookies (só informativo: as tags já rodam; "Entendi" apenas esconde)
// ---------------------------------------------------------------------------
function cookieNote(): void {
  const note = $('[data-cookie-note]');
  if (!note) return;
  const KEY = 'aviso-cookies';
  try {
    if (localStorage.getItem(KEY)) return;
  } catch {
    /* sem storage: mostra o aviso */
  }
  note.hidden = false;
  // Landing: o aviso é fixo no rodapé e, no celular, cobria os campos e o botão de envio.
  // Some enquanto o formulário está à vista ou aberto na janela e volta depois (CSS: is-yielding).
  const form = $('.lp-hero__form');
  if (form) {
    note.classList.add('is-yielding');
    new IntersectionObserver(([e]) => note.classList.toggle('is-yielding', e.isIntersecting)).observe(form);
  }
  $('[data-cookie-ok]', note)?.addEventListener('click', () => {
    note.hidden = true;
    try {
      localStorage.setItem(KEY, new Date().toISOString());
    } catch {
      /* sem storage */
    }
  });
}

// ---------------------------------------------------------------------------
// Formulário em janela: todo link para #consulta abre o formulário da página por cima,
// sem rolar (o mesmo <form>, movido para a janela; os IDs usados pelo GTM não mudam).
// Sem JS ou sem <dialog>, o link continua rolando até a seção do formulário.
// ---------------------------------------------------------------------------
function formDialog(): void {
  const form = $<HTMLFormElement>('#consult-form');
  const holder = form?.parentElement;
  if (!form || !holder || typeof HTMLDialogElement === 'undefined') return;

  const dialog = document.createElement('dialog');
  dialog.className = 'form-dialog';
  dialog.setAttribute('aria-labelledby', 'form-dialog-title');
  const head = document.createElement('div');
  head.className = 'form-dialog__head';
  const title = document.createElement('p');
  title.className = 'form-dialog__title';
  title.id = 'form-dialog-title';
  title.textContent = 'Agende sua sala';
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'form-dialog__close';
  close.setAttribute('aria-label', 'Fechar formulário');
  close.textContent = '×';
  head.append(title, close);
  const lead = document.createElement('p');
  lead.className = 'form-dialog__lead';
  lead.textContent = 'Informe seus dados e receba no WhatsApp a disponibilidade e os valores para o seu evento.';
  const body = document.createElement('div');
  dialog.append(head, lead, body);
  document.body.append(dialog);

  // O <form> é movido (não copiado) entre a seção e a janela. A devolução acontece na hora
  // do fechamento; o evento "close" chega depois e só age se a janela continuar fechada.
  const restore = () => {
    if (dialog.open) return;
    while (body.firstChild) holder.append(body.firstChild);
  };
  const shut = () => {
    dialog.close();
    restore();
  };
  const focusFirstEmpty = () => {
    const fields = form.elements as FormFields;
    const empty = REQUIRED_FIELDS.map((n) => fields[n]).find((el) => el && !el.value);
    (empty ?? fields.name)?.focus();
  };
  const open = () => {
    if (dialog.open) return;
    if (!body.contains(form)) while (holder.firstChild) body.append(holder.firstChild);
    dialog.showModal();
    focusFirstEmpty();
  };
  // Formulário já à vista na página (ex.: topo da landing): o link só leva o foco até ele, sem janela
  let inlineVisible = false;
  new IntersectionObserver(
    ([e]) => {
      inlineVisible = e.intersectionRatio >= 0.25;
    },
    { threshold: [0, 0.25, 0.5, 1] },
  ).observe(holder);
  // Esc: fecha e devolve na hora ("close" fica como garantia)
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    shut();
  });
  dialog.addEventListener('close', restore);
  close.addEventListener('click', shut);
  // clique no fundo escurecido fecha
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) shut();
  });

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href$="#consulta"]');
    if (!a || a.origin !== location.origin) return;
    e.preventDefault();
    if (inlineVisible && holder.contains(form)) focusFirstEmpty();
    else open();
  });
  if (location.hash === '#consulta') open();
}

// ---------------------------------------------------------------------------
captureUtm();
header();
reveal();
motion();
planner();
consultForm();
formDialog();
cookieNote();
gallery();
cardSlideshows();
posters();
videos();
maps();
floorPlan();
roomFilter();
mobileBar();
