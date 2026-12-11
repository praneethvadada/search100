/** Every cached page carries this tag; revalidating it refreshes the whole site. */
export declare const ALL_TAG: 'all';
export declare const SITEMAP_TAG: 'sitemap';

export interface ListingLocator {
  slug: string;
  citySlug: string;
  areaSlug: string;
  categorySlugs: string[];
}

/** Lower-cases, drops the query and ensures leading and trailing slashes. */
export declare function normalizePath(path: string): string;
/** Tag for exactly one page. */
export declare function exactTag(path: string): string;
/** Tag for a page and every page below it. */
export declare function treeTag(path: string): string;
/** Tags to attach to the cached data of the page at `path`. */
export declare function pageTags(path: string): string[];
/** Tags to revalidate when a listing changes (pass its locator before and after). */
export declare function listingChangeTags(locators: Array<ListingLocator | null | undefined>): string[];
