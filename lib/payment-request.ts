export const paymentMessageLimit = 4000;
export const paymentTokens = ['student', 'count', 'total', 'sessions'] as const;
type PaymentValues = Record<(typeof paymentTokens)[number], string>;

export function paymentRequestText(
  lang: 'fa'|'en', values: PaymentValues, template?: {text:string;enabled:boolean},
) {
  const fallback = lang === 'fa'
    ? 'سلام {student}، شهریهٔ {count} جلسهٔ شما، جمعاً {total}، آمادهٔ تسویه است.\nجلسات: {sessions}\nسپاس از همراهی شما.'
    : 'Hello {student}, your {count} classes have an outstanding balance of {total}.\nClasses: {sessions}\nThank you.';
  const source = template?.enabled && template.text.trim() ? template.text.trim() : fallback;
  return source.replace(/\{(student|count|total|sessions)\}/g, (_, key: keyof PaymentValues) => values[key]);
}
