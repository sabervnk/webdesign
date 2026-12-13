export const reviewTextLimit = 2000;
export const plainMessageError = "متن پیام را با حروف، اعداد و نشانه‌های نگارشی ساده بنویسید. / Use letters, numbers, and basic punctuation.";

// Require written content and allow ordinary punctuation, line breaks, and the Persian half-space.
export function isPlainMessage(value: unknown, maxLength: number): value is string {
 return typeof value === "string" && value.length <= maxLength && /[\p{L}\p{Nd}]/u.test(value) &&
  /^[\p{L}\p{M}\p{Nd} \t\r\n\u200c.,:!?،؛؟…«»’٫٬()-]+$/u.test(value.replace(/(?<=\p{Nd})\/(?=\p{Nd})/gu,"."));
}
