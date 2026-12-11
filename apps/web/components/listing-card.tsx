import type { ListingCard as Card } from '@search100/contracts';
import { feeFrom } from '@/lib/format';
import { themeStyle } from '@/lib/category-theme';
import { directionsHref, telHref, whatsappHref } from '@/lib/links';
import { ChatIcon, DirectionsIcon, GlobeIcon, MapPinIcon, PhoneIcon } from './icons';
import { IntentLink } from './intent-link';
import { Monogram, Picture } from './media';
import { ActionLink, Badge, VerifiedBadge } from './ui';

export function ListingCard({ card, priority = false }: { card: Card; priority?: boolean }) {
  const place = [card.locality, card.area.name].filter(Boolean).join(', ');
  return (
    <article
      id={`listing-${card.id}`}
      style={themeStyle(card.categoryLabel)}
      className="relative flex scroll-mt-24 flex-col rounded-xl border border-line bg-bg transition-shadow hover:border-(--cat) hover:shadow-md"
    >
      <div className="flex gap-4 p-4">
        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg sm:h-24 sm:w-32">
          {card.image ? (
            <Picture image={card.image} sizes="128px" priority={priority} className="h-full w-full object-cover" />
          ) : (
            <Monogram initials={card.initials} className="h-full w-full text-heading-3" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-(--cat) px-2 py-0.5 text-caption font-bold text-white">{card.categoryLabel}</span>
            {card.verified && <VerifiedBadge />}
            {card.admissionsOpen && <Badge tone="success">Admissions open</Badge>}
            {card.sponsored && <Badge>Sponsored</Badge>}
          </div>
          <h3 className="mt-1 text-title text-ink">
            {/* The link covers the whole card; the contact buttons sit above it. */}
            <IntentLink
              href={`/institution/${card.slug}/`}
              className="after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:text-(--cat)"
            >
              {card.name}
            </IntentLink>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-body-sm text-ink-muted">
            <MapPinIcon width={14} height={14} className="shrink-0" />
            <span className="truncate">
              {place}
              {card.distanceKm != null && ` · ${card.distanceKm} km away`}
            </span>
          </p>
          {card.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {card.tags.map((tag) => (
                <li key={tag} className="rounded-full bg-bg-muted px-2 py-0.5 text-caption text-ink-muted">
                  {tag}
                </li>
              ))}
            </ul>
          )}
          {card.fees && <p className="mt-2 text-body-sm font-semibold text-ink">{feeFrom(card.fees)}</p>}
        </div>
      </div>
      <ContactActions card={card} />
    </article>
  );
}

function ContactActions({ card }: { card: Card }) {
  const { phone, whatsapp, website } = card.contact;
  return (
    <div className="relative z-10 flex flex-wrap gap-2 border-t border-line px-4 py-3">
      {phone && (
        <ActionLink href={telHref(phone)} variant="primary" label={`Call ${card.name}`}>
          <PhoneIcon width={15} height={15} />
          Call
        </ActionLink>
      )}
      {whatsapp && (
        <ActionLink href={whatsappHref(whatsapp)} newTab label={`WhatsApp ${card.name}`}>
          <ChatIcon width={15} height={15} />
          WhatsApp
        </ActionLink>
      )}
      <ActionLink
        href={directionsHref(card.lat, card.lng, `${card.name}, ${card.area.name}, ${card.city.name}`)}
        newTab
        label={`Directions to ${card.name}`}
      >
        <DirectionsIcon width={15} height={15} />
        Directions
      </ActionLink>
      {website && (
        <ActionLink href={website} newTab label={`${card.name} website`} className="max-sm:hidden">
          <GlobeIcon width={15} height={15} />
          Website
        </ActionLink>
      )}
    </div>
  );
}
