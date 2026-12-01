import {publicArticles} from '../_shared/api/blog.js';
import {json} from '../_shared/api/common.js';

export async function onRequestGet({request,env}) {
  const limit = Number(new URL(request.url).searchParams.get('limit') ?? 9);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 30) return json({error:'Limite inválido.'},400);
  try { return json({items:await publicArticles(env,{limit,featured:true})}); }
  catch { return json({error:'Artigos indisponíveis.'},503); }
}
