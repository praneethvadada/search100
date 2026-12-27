'use client';

import type { SuggestResponse } from '@search100/contracts';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { LocateIcon, SearchIcon } from './icons';

type Groups = SuggestResponse['groups'];

// Answers are cached for the visit, so typing back over a word costs nothing.
const answers = new Map<string, Groups>();

async function loadSuggestions(q: string, signal: AbortSignal): Promise<Groups> {
  const key = q.toLowerCase();
  const known = answers.get(key);
  if (known) return known;
  const response = await fetch(`/api/v1/suggest/?q=${encodeURIComponent(q)}`, { signal });
  if (!response.ok) throw new Error(`Suggestions failed: ${response.status}`);
  const { groups } = (await response.json()) as SuggestResponse;
  if (answers.size >= 100) answers.delete(answers.keys().next().value as string);
  answers.set(key, groups);
  return groups;
}

type Locating = 'idle' | 'busy' | 'denied' | 'failed';

export function SearchBox({
  size = 'md',
  defaultValue = '',
  autoFocus = false,
}: {
  size?: 'md' | 'lg';
  defaultValue?: string;
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const id = useId();
  const [query, setQuery] = useState(defaultValue);
  const [groups, setGroups] = useState<Groups>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [locating, setLocating] = useState<Locating>('idle');

  const typed = query.trim();
  const visible = typed.length >= 2 ? groups : [];
  const items = visible.flatMap((group) => group.items);
  const expanded = open && items.length > 0;

  useEffect(() => {
    if (typed.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadSuggestions(typed, controller.signal)
        .then((next) => {
          setGroups(next);
          setActive(-1);
        })
        .catch(() => {
          // Suggestions are optional: the form still submits to the search page.
        });
    }, 120);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [typed]);

  function go(href: string) {
    setOpen(false);
    setActive(-1);
    router.push(href);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (expanded && active >= 0) return go(items[active].href);
    if (typed) go(`/search/?q=${encodeURIComponent(typed)}`);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && items.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i + 1) % items.length);
    } else if (event.key === 'ArrowUp' && items.length) {
      event.preventDefault();
      setOpen(true);
      setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
    } else if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  }

  function searchNearMe() {
    if (!('geolocation' in navigator)) return setLocating('failed');
    setLocating('busy');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Rounded to about 1 km before it leaves the device. The site never stores it.
        const near = `${coords.latitude.toFixed(2)},${coords.longitude.toFixed(2)}`;
        setLocating('idle');
        go(`/search/?${typed ? `q=${encodeURIComponent(typed)}&` : ''}near=${near}`);
      },
      (error) => setLocating(error.code === error.PERMISSION_DENIED ? 'denied' : 'failed'),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 600_000 },
    );
  }

  const large = size === 'lg';
  let index = -1;

  return (
    <form role="search" action="/search/" method="get" onSubmit={submit} className="relative w-full">
      <div
        className={`flex items-center gap-1 bg-bg-subtle focus-within:ring-2 ${large ? 'h-[60px] rounded-[14px] pr-2 focus-within:ring-accent' : 'h-11 rounded-full border border-line-strong pr-1 focus-within:border-brand focus-within:ring-focus/30'}`}
      >
        {large && <SearchIcon className="ml-5 shrink-0 text-ink-subtle" width={20} height={20} />}
        <label htmlFor={`${id}q`} className="sr-only">
          Search schools, colleges and coaching
        </label>
        <input
          id={`${id}q`}
          name="q"
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={`${id}list`}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${id}o${active}` : undefined}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={200}
          autoFocus={autoFocus}
          placeholder={large ? 'Search schools, colleges, courses...' : 'Search schools, colleges, coaching'}
          className={`h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-subtle [&::-webkit-search-cancel-button]:hidden ${large ? 'px-3 text-title font-normal' : 'pl-4 text-body-sm'}`}
        />
        <button
          type="button"
          onClick={searchNearMe}
          disabled={locating === 'busy'}
          aria-label="Search near me"
          title="Search near me"
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 text-body-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-60 ${large ? 'h-12' : 'h-9'}`}
        >
          <LocateIcon width={18} height={18} />
          {large && <span className="max-sm:hidden">{locating === 'busy' ? 'Locating…' : 'Near me'}</span>}
        </button>
        <button
          type="submit"
          aria-label="Search"
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 font-semibold ${large ? 'h-[52px] rounded-[14px] bg-brand px-8 text-body text-on-brand hover:bg-brand-hover' : 'h-9 w-9 rounded-full bg-accent text-on-accent hover:brightness-95'}`}
        >
          {large ? <span>Search</span> : <SearchIcon width={18} height={18} />}
        </button>
      </div>

      {expanded && (
        <div
          id={`${id}list`}
          role="listbox"
          aria-label="Suggestions"
          className="absolute inset-x-0 top-full z-30 mt-1 max-h-[70vh] overflow-y-auto rounded-lg border border-line bg-bg py-1 shadow-lg"
        >
          {visible.map((group, groupIndex) => (
            <div key={group.label} role="group" aria-labelledby={`${id}g${groupIndex}`}>
              <div id={`${id}g${groupIndex}`} className="px-4 pt-2 pb-1 text-caption text-ink-subtle">
                {group.label}
              </div>
              {group.items.map((item) => {
                index += 1;
                const current = index;
                return (
                  <div
                    key={item.href}
                    id={`${id}o${current}`}
                    role="option"
                    aria-selected={current === active}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActive(current)}
                    onClick={() => go(item.href)}
                    className={`flex cursor-pointer flex-col px-4 py-2 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3 ${current === active ? 'bg-brand-soft' : ''}`}
                  >
                    <span className="truncate text-body-sm text-ink">{item.label}</span>
                    {item.detail && <span className="truncate text-caption text-ink-subtle sm:shrink-0">{item.detail}</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      <p role="status" className="empty:hidden mt-2 rounded-md bg-bg px-3 py-1.5 text-body-sm text-ink-muted">
        {locating === 'denied' && 'Location is turned off for this site. Allow it in your browser, or type an area name.'}
        {locating === 'failed' && 'We could not find your location. Type an area name instead.'}
      </p>
    </form>
  );
}
