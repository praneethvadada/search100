'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { withdrawClaim } from '@/lib/actions';
import { buttonClass } from './ui';

/** Cancels a waiting request, or clears one that was turned down. */
export function WithdrawButton({ claimId, label }: { claimId: number; label: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await withdrawClaim(claimId);
          if (result?.ok) router.refresh();
          else if (result) window.alert(result.message);
        })
      }
      className={buttonClass('ghost', 'sm')}
    >
      {pending ? 'Working…' : label}
    </button>
  );
}
