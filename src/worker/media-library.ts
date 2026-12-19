/**
 * Vídeos reais do espaço e fotos que não pertencem a uma sala do catálogo (recepção etc.).
 * As fotos das salas ficam no banco (painel → Fotos); estes itens são arquivos do projeto,
 * gerados por `node scripts/optimize-media.mjs clips photos` a partir de media-src/.
 *
 * O mesmo texto alimenta a página, o JSON-LD (VideoObject/ImageObject), o sitemap e o
 * llms.txt: descreva só o que aparece na imagem, para o dado estruturado bater com a página.
 */
import type { Photo, Room } from '../shared/types';

export interface SiteVideo {
  /** Nome do arquivo em /assets/video/ (sem extensão). */
  file: string;
  /** Sala do catálogo (rooms.id). Ausente = áreas comuns, na página do pacote corporativo. */
  roomId?: string;
  name: string;
  description: string;
  seconds: number;
  /** Data da publicação no site (exigida pelo Google em VideoObject). */
  uploadDate: string;
}

/** Todos os clipes são verticais, do mesmo tamanho. */
export const VIDEO_SIZE = { w: 576, h: 1024 } as const;

const PUBLISHED = '2026-12-19T12:00:00-03:00';

export const SITE_VIDEOS: SiteVideo[] = [
  {
    file: 'video-auditorio-1-centro-rj',
    roomId: 'auditorio-1',
    name: 'Vídeo do Auditório 1, no Centro do Rio de Janeiro',
    description:
      'Passeio pelo Auditório 1, do fundo da sala até a porta: fileiras de cadeiras com prancheta, janelas com persianas, projetor no teto, quadro branco na parede da frente e mesa de apoio.',
    seconds: 13,
    uploadDate: PUBLISHED,
  },
  {
    file: 'video-auditorio-2-centro-rj',
    roomId: 'auditorio-2',
    name: 'Vídeo do Auditório 2, no Centro do Rio de Janeiro',
    description:
      'Entrada pela porta do Auditório 2: mesa de apoio, tela de projeção com quadro branco, área frontal livre, projetor no teto, ar-condicionado e fileiras de cadeiras com prancheta.',
    seconds: 18,
    uploadDate: PUBLISHED,
  },
  {
    file: 'video-recepcao-auditorios-centro-rj',
    name: 'Vídeo da recepção, com mesa de atendimento e cadeiras de espera',
    description: 'Recepção com mesa de atendimento, parede azul, portas de madeira e cadeiras de espera para quem chega.',
    seconds: 7,
    uploadDate: PUBLISHED,
  },
  {
    file: 'video-recepcao-sala-de-espera-centro-rj',
    name: 'Vídeo da recepção com escada interna e sala de espera',
    description: 'Recepção com mesa de atendimento, escada interna e sala de espera com poltronas e mesa de centro.',
    seconds: 8,
    uploadDate: PUBLISHED,
  },
  {
    file: 'video-sala-treinamento-rua-sao-bento-centro-rj',
    name: 'Vídeo de uma sala preparada para cursos e treinamentos',
    description:
      'Sala com fileiras de cadeiras com prancheta, tela de projeção entre dois quadros brancos, projetor no teto, ar-condicionado e área frontal livre.',
    seconds: 19,
    uploadDate: PUBLISHED,
  },
];

export const RECEPTION_PHOTO: Photo = {
  src: 'static:recepcao-auditorios-rua-sao-bento-centro-rj',
  alt: 'Recepção dos auditórios na Rua São Bento, Centro do Rio, com mesa de atendimento e duas cadeiras de espera',
  w: 897,
  h: 1196,
};

export const TRAINING_ROOM_PHOTO: Photo = {
  src: 'static:sala-treinamento-tela-projecao-rua-sao-bento-centro-rj',
  alt: 'Sala para treinamentos na Rua São Bento, Centro do Rio, com cadeiras com prancheta, tela de projeção, quadros brancos e ar-condicionado',
  w: 960,
  h: 1280,
};

export const SPACE_PHOTOS: Photo[] = [RECEPTION_PHOTO, TRAINING_ROOM_PHOTO];

export const roomVideos = (r: Pick<Room, 'id'>): SiteVideo[] => SITE_VIDEOS.filter((v) => v.roomId === r.id);
export const spaceVideos = (): SiteVideo[] => SITE_VIDEOS.filter((v) => !v.roomId);

export function videoUrls(v: SiteVideo): { webm: string; mp4: string; poster: string } {
  const path = `/assets/video/${v.file}`;
  return { webm: `${path}.webm`, mp4: `${path}.mp4`, poster: `${path}.webp` };
}

/** 75 → "PT1M15S" (schema.org/duration). */
export function isoDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `PT${m ? `${m}M` : ''}${s || !m ? `${s}S` : ''}`;
}
