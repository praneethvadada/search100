'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { ComponentProps } from 'react';

type Props = Omit<ComponentProps<typeof Link>, 'href' | 'prefetch'> & { href: string };

/**
 * A link that loads its page when the visitor shows intent (hover, touch or
 * keyboard focus) rather than when it scrolls into view. Directory pages carry
 * dozens of links, and loading every one of them would spend mobile data on
 * pages nobody opens.
 */
export function IntentLink({ href, onMouseEnter, onTouchStart, onFocus, ...rest }: Props) {
  const router = useRouter();
  const load = () => router.prefetch(href);
  return (
    <Link
      href={href}
      prefetch={false}
      onMouseEnter={(event) => {
        load();
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        load();
        onTouchStart?.(event);
      }}
      onFocus={(event) => {
        load();
        onFocus?.(event);
      }}
      {...rest}
    />
  );
}
