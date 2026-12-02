/// <reference types="@cloudflare/workers-types" />

interface Env {
  ASSETS: Fetcher;
  /** Limites por IP na borda (Workers Rate Limiting). Ausentes = sem limite extra. */
  LOGIN_LIMIT?: RateLimit;
  ADMIN_API_LIMIT?: RateLimit;
  LEADS_LIMIT?: RateLimit;
  DB: D1Database;
  MEDIA: R2Bucket;
  /** URL canônica (https://dominio.com.br). Vazio = origem da requisição. */
  SITE_URL?: string;
  /** Contêiner do Google Tag Manager (GTM-XXXX). Vazio = sem GTM. Nunca carrega em localhost. */
  GTM_ID?: string;
  /** Projeto do Microsoft Clarity (código do snippet). Vazio = sem Clarity. Nunca carrega em localhost. */
  CLARITY_ID?: string;
  /** Código da meta tag do Google Search Console (propriedade "Prefixo do URL"). Opcional. */
  GOOGLE_SITE_VERIFICATION?: string;
  /** Código da meta tag msvalidate.01 do Bing Webmaster Tools. Opcional. */
  BING_SITE_VERIFICATION?: string;
  /** Segredo que libera a criação do primeiro administrador em /admin/setup. */
  SETUP_TOKEN?: string;
  /** Webhook do n8n que recebe uma cópia de cada consulta (segredo). */
  LEADS_WEBHOOK_URL?: string;
  /** Enviado no header X-Webhook-Secret do webhook do n8n. */
  LEADS_WEBHOOK_SECRET?: string;
  /** Omini Traffic Engine: POST /webhook/leads/{form} (var no wrangler.jsonc). */
  TRAFFIC_LEADS_WEBHOOK_URL?: string;
  /** LEAD_WEBHOOK_SECRET do engine, enviado no campo "web-secret" do corpo. */
  TRAFFIC_LEADS_WEBHOOK_SECRET?: string;
}

declare module '*.sql' {
  const sql: string;
  export default sql;
}
