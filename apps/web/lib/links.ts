// Contact links go straight to the institution. Nothing passes through this site.

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export const whatsappHref = (phone: string) => `https://wa.me/${phone.replace(/\D/g, '')}`;

export function directionsHref(lat: number | null, lng: number | null, address: string): string {
  const destination = lat !== null && lng !== null ? `${lat},${lng}` : address;
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).host.replace(/^www\./, '');
  } catch {
    return url;
  }
}
