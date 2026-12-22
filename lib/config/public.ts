/** Settings safe to use in the browser. */
const number = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

/** Null until a real number is configured. Never fall back to a placeholder: people in a flood would message it. */
export function whatsappLink(text: string): string | null {
  return /^[1-9]\d{8,14}$/.test(number) ? `https://wa.me/${number}?text=${encodeURIComponent(text)}` : null;
}
