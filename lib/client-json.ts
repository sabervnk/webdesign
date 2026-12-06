import {z} from 'zod';

const errorSchema = z.object({error: z.string().optional()});

export async function responseError(response: Response, fallback = 'دریافت پاسخ از سرور ممکن نشد. / Could not complete the request.') {
  const body: unknown = await response.json().catch(() => null);
  const parsed = errorSchema.safeParse(body);
  return new Error((parsed.success && parsed.data.error) || fallback);
}

export async function readJson<T>(response: Response, schema: z.ZodType<T>, fallback?: string): Promise<T> {
  if (!response.ok) throw await responseError(response, fallback);
  const body: unknown = await response.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error('پاسخ سرور معتبر نیست. / Invalid server response.');
  return parsed.data;
}

export function localizedApiMessage(message: string, lang: 'fa' | 'en') {
  const separator = message.indexOf(' / ');
  if (separator < 0) return message;
  const fa = message.slice(0, separator);
  const en = message.slice(separator + 3);
  const persian = /[\u0600-\u06ff]/;
  return persian.test(fa) && en && !persian.test(en) ? (lang === 'en' ? en : fa) : message;
}
