import {json, HttpError} from './common.js';
import {normalizeTestimonial, testimonialLength} from '../../../public/js/testimonial-text.js';

export function testimonialUpdates(body, current, now) {
  const keys = ['depoimento_texto', 'depoimento_autorizado', 'depoimento_origem_autorizacao'];
  if (!keys.some(key => body[key] !== undefined)) return {};
  const raw = body.depoimento_texto === undefined ? current.depoimento_texto : body.depoimento_texto;
  if (raw != null && (typeof raw !== 'string' || testimonialLength(raw) > 500)) {
    throw new HttpError(400, 'Informe um depoimento de até 500 caracteres em texto simples.');
  }
  const text = raw == null ? null : normalizeTestimonial(raw) || null;
  const length = testimonialLength(text || '');
  if (length > 500) throw new HttpError(400, 'Informe um depoimento de até 500 caracteres em texto simples.');
  const consent = body.depoimento_autorizado;
  if (consent !== undefined && ![0, 1, false, true].includes(consent)) {
    throw new HttpError(400, 'Autorização de publicação inválida.');
  }
  const origin = body.depoimento_origem_autorizacao === undefined
    ? current.depoimento_origem_autorizacao : body.depoimento_origem_autorizacao;
  if (origin != null && (typeof origin !== 'string' || testimonialLength(origin) > 500)) {
    throw new HttpError(400, 'Informe a origem da autorização em até 500 caracteres.');
  }
  const authorized = length >= 20 && Boolean(consent ?? current.depoimento_autorizado);
  const evidence = authorized ? origin?.trim() || null : null;
  const changed = text !== (current.depoimento_texto ?? null) ||
    authorized !== Boolean(current.depoimento_autorizado) ||
    evidence !== (current.depoimento_origem_autorizacao ?? null);
  return {
    depoimento_texto: text,
    depoimento_autorizado: Number(authorized),
    depoimento_autorizado_em: authorized ? current.depoimento_autorizado_em || now : null,
    depoimento_atualizado_em: changed ? now : current.depoimento_atualizado_em ?? null,
    depoimento_origem_autorizacao: evidence,
  };
}

export async function listTestimonials(env) {
  const {results} = await env.DB.prepare(`
    SELECT id, name, depoimento_texto, depoimento_autorizado_em
    FROM clients
    WHERE deleted_at IS NULL AND depoimento_autorizado = 1 AND trim(depoimento_texto) <> ''
    ORDER BY depoimento_autorizado_em DESC, id DESC LIMIT 12
  `).all();
  return Promise.all(results.map(async row => {
    const [first, surname] = row.name.trim().split(/\s+/u);
    const key = new TextEncoder().encode(`testimonial:${row.id}:${row.depoimento_autorizado_em}`);
    const digest = await crypto.subtle.digest('SHA-256', key);
    return {
      id: Array.from(new Uint8Array(digest).slice(0, 16), byte => byte.toString(16).padStart(2, '0')).join(''),
      texto: row.depoimento_texto,
      nome_exibicao: surname ? `${first} ${[...surname][0].toLocaleUpperCase('pt-BR')}.` : first,
    };
  }));
}

export async function respondTestimonials(request, env) {
  if (request.method !== 'GET') return json({error: 'Método não permitido.'}, 405, {Allow: 'GET'});
  try {
    return json({items: await listTestimonials(env)});
  } catch {
    return json({items: []}, 503);
  }
}
