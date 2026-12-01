import {respondTestimonials} from '../_shared/api/testimonials.js';

export function onRequest({request, env}) {
  return respondTestimonials(request, env);
}
