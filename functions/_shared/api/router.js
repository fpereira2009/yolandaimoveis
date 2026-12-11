import {onRequestGet as listPublicBlog} from '../../api/artigos.js';
import {respondBlog} from './blog.js';
import {HttpError,json,parseId,isUnique} from './common.js';
import {authenticate} from '../access-auth.js';
import {verifyWriteOrigin,readJson} from '../request-guards.js';
import {clientOut,CLIENTS_SQL,propOut} from './serialization.js';
import {listLeads,createLead,patchLead,deleteLead,addNote,closeLead,softDelete} from './leads.js';
import {createClient,patchClient} from './clients.js';
import {propValues,insertProperty,patchProperty,deletePropertyWithMedia} from './properties.js';
import {publicProperties,publicContact} from './public.js';
import {crmAnalytics,crmToday} from './analytics.js';
import {crmWebIntelligence,webAnalyticsVersion} from './web-intelligence.js';
import {respondMeuDia} from './meu-dia.js';
import {mediaEnabled,propertyImageMap,reorderPropertyGallery} from '../property-media.js';
// ---------- Roteador ----------
export async function onRequest({ request, env, params }) {
  try {
    const method = request.method;
    const parts = [].concat(params.route || []);
    if (method === 'GET' && parts.length === 1 && parts[0] === 'blog') parts[0] = 'blog-posts';
    const blog = ['blog-posts','blog-categories'].includes(parts[0]);
    if (blog) await authenticate(request, env);
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) verifyWriteOrigin(request);
    const body = method === 'GET' || method === 'HEAD' || method === 'DELETE'
      ? {} : await readJson(request, parts[0] === 'public' ? 8192 : 1024 * 1024);

    if (parts[0] === 'public') {
      if (method === 'GET' && parts.length === 2 && parts[1] === 'blog') return await listPublicBlog({request,env});
      if (parts[1] === 'properties' && method === 'GET') return await publicProperties(env);
      if (parts[1] === 'contact' && method === 'POST') return await publicContact(env, body);
      throw new HttpError(404, 'Rota não encontrada.');
    }

    if (!blog) await authenticate(request, env);
    if(parts[0]==='crm' && parts[1]==='meu-dia'){
      if(method==='GET'&&parts.length===2) return await respondMeuDia(env,request);
      if(method==='POST'&&parts.length===4) return await respondMeuDia(env,request,parts[3],parseId(parts[2],100,'LD'),body);
    }
    if (method === 'GET' && parts[0] === 'crm' && parts[1] === 'analytics') {
      if (parts.length === 2 || (parts.length === 3 && parts[2] === 'overview')) return await crmWebIntelligence(env,request);
      if (parts.length !== 3) throw new HttpError(404, 'Rota não encontrada.');
      if (parts[2] === 'today') return await crmToday(env);
      if (['funnel','demand','showcase'].includes(parts[2])) return await crmAnalytics(env,request);
    }
    const resource = parts[0] === 'crm' && parts[1] === 'properties' ? parts.slice(1) : parts;
    const [res, id, sub] = resource;
    if (blog && parts.length <= 2) return await respondBlog(env, res, id, method, body, request);
    // Diagnóstico autenticado: mesma regra de disputa para ambos os ambientes;
    // MEDIA_ENV controla apenas a disponibilidade da integração R2.
    if (res === 'diagnostics' && id === 'disputes' && !sub && method === 'GET') {
      return json({
        apiVersion: webAnalyticsVersion,
        mediaEnv: env.MEDIA_ENV || null,
        disputeRulesEnabled: true,
        mediaEnabled: mediaEnabled(env),
        dbBindingAvailable: Boolean(env.DB),
        mediaBucketBindingAvailable: Boolean(env.MEDIA_BUCKET),
      });
    }
    if (res === 'leads') {
      if (!id) { if (method === 'GET') return json(await listLeads(env)); if (method === 'POST') return json(await createLead(env, body), 201); }
      else if (!sub) {
        if (method === 'PATCH') return json(await patchLead(env, parseId(id, 100, 'LD'), body));
        if (method === 'DELETE') return json(await deleteLead(env, parseId(id, 100, 'LD')));
      } else if (sub === 'notes' && method === 'POST') return json(await addNote(env, parseId(id, 100, 'LD'), body), 201);
      else if (sub === 'close' && method === 'POST') return json(await closeLead(env, parseId(id, 100, 'LD'), body));
    }
    if (res === 'clients') {
      if (!id) {
        if (method === 'GET') return json({ items: (await env.DB.prepare(CLIENTS_SQL).all()).results.map(clientOut) });
        if (method === 'POST') return json(await createClient(env, body), 201);
      } else if (!sub) {
        if (method === 'PATCH') return json(await patchClient(env, parseId(id, 0, 'CRC'), body));
        if (method === 'DELETE') return json(await softDelete(env, 'clients', parseId(id, 0, 'CRC')));
      }
    }
    if (res === 'properties') {
      if (method === 'PATCH' && id && sub === 'images' && resource[3] === 'order' && resource.length === 4) {
        const images = await reorderPropertyGallery(env, parseId(id, 0, 'YTI'), body.image_ids);
        return json({images});
      }
      if (resource.length > 2) throw new HttpError(404, 'Rota não encontrada.');
      if (!id) {
        if (method === 'GET') {
          const rows = (await env.DB.prepare('SELECT * FROM properties WHERE deleted_at IS NULL ORDER BY id DESC').all()).results;
          const galleries = await propertyImageMap(env);
          return json({ items: rows.map(r => propOut(r, galleries.get(r.id) || [], env)) });
        }
        if (method === 'POST') {
          if (body.image_ids !== undefined && (!Array.isArray(body.image_ids) || body.image_ids.length)) {
            throw new HttpError(400, 'Cadastre o imóvel antes de enviar suas fotos.');
          }
          return json(await insertProperty(env, await propValues(body, { defaults: true })), 201);
        }
      } else if (!sub) {
        if (method === 'PATCH' || method === 'PUT') return json(await patchProperty(env, parseId(id, 0, 'YTI'), body));
        if (method === 'DELETE') return json(await deletePropertyWithMedia(env, parseId(id, 0, 'YTI')));
      }
    }
    throw new HttpError(404, 'Rota não encontrada.');
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message, ...(e.extra || {}) }, e.status);
    if (isUnique(e)) return json({ error: 'Registro duplicado.' }, 409);
    console.error(e);
    // Não enviar detalhes de exceção, SQL ou nomes internos de infraestrutura.
    return json({ error: 'Erro interno. Tente novamente ou contate o suporte.' }, 500);
  }
}
