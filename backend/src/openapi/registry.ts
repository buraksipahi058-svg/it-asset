import {
  OpenAPIRegistry,
  OpenApiGeneratorV3,
  extendZodWithOpenApi,
} from '@asteasolutions/zod-to-openapi';
import { z, type ZodObject, type ZodType } from 'zod';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

registry.registerComponent('securitySchemes', 'bearerAuth', {
  type: 'http',
  scheme: 'bearer',
  bearerFormat: 'JWT',
});

const ErrorSchema = registry.register(
  'Error',
  z.object({ error: z.string(), details: z.unknown().optional() })
);

type DocInput = {
  method: 'get' | 'post' | 'put' | 'patch' | 'delete';
  /** Express biçiminde yol, ör. /assets/:id */
  path: string;
  tag: string;
  summary: string;
  query?: ZodObject;
  body?: ZodType;
  /** multipart/form-data (dosya yüklemeli) istekler */
  multipart?: ZodObject;
  response?: ZodType;
  /** application/pdf, xlsx vb. ikili yanıtlar */
  binary?: string;
  status?: number;
  public?: boolean;
};

/** Rotanın OpenAPI kaydı — router tanımının hemen yanında çağrılır. */
export function doc(d: DocInput) {
  const openapiPath = '/api/v1' + d.path.replace(/:(\w+)/g, '{$1}');
  const paramNames = [...d.path.matchAll(/:(\w+)/g)].map((m) => m[1]);
  const params = paramNames.length
    ? z.object(Object.fromEntries(paramNames.map((p) => [p, z.coerce.number().int()])))
    : undefined;

  const okContent = d.binary
    ? { [d.binary]: { schema: z.string().openapi({ format: 'binary' }) } }
    : d.response
      ? { 'application/json': { schema: d.response } }
      : undefined;

  registry.registerPath({
    method: d.method,
    path: openapiPath,
    tags: [d.tag],
    summary: d.summary,
    security: d.public ? [] : [{ bearerAuth: [] }],
    request: {
      params,
      query: d.query,
      body: d.body
        ? { content: { 'application/json': { schema: d.body } } }
        : d.multipart
          ? { content: { 'multipart/form-data': { schema: d.multipart } } }
          : undefined,
    },
    responses: {
      [d.status ?? 200]: { description: 'Başarılı', content: okContent },
      400: {
        description: 'Geçersiz veri',
        content: { 'application/json': { schema: ErrorSchema } },
      },
      401: { description: 'Oturum yok', content: { 'application/json': { schema: ErrorSchema } } },
      403: { description: 'Yetki yok', content: { 'application/json': { schema: ErrorSchema } } },
      404: { description: 'Bulunamadı', content: { 'application/json': { schema: ErrorSchema } } },
    },
  });
}

export function buildOpenApiDocument() {
  return new OpenApiGeneratorV3(registry.definitions).generateDocument({
    openapi: '3.0.3',
    info: {
      title: 'IT Asset API',
      version: '1.0.0',
      description: 'Demirbaş ve zimmet yönetimi API. Tüm uçlar (login hariç) Bearer token ister.',
    },
    servers: [{ url: '/' }],
  });
}
