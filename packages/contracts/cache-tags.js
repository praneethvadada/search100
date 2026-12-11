'use strict';
// Cache tags shared by the API (Redis page cache) and the web app (Next.js ISR).
// Plain CommonJS so both can use it without a build step.
//
// Two kinds of tag:
//   x:<path>  exact: only the page at <path>
//   t:<path>  tree:  the page at <path> and every page below it
// A page carries its exact tag plus tree tags for each ancestor that is at
// least two segments deep, so revalidating t:/hyderabad/kukatpally/ refreshes
// the Kukatpally page and every category, board and page-N page under it,
// without touching the rest of Hyderabad.

const ALL_TAG = 'all';
const SITEMAP_TAG = 'sitemap';

function normalizePath(path) {
  let p = String(path || '/').split('?')[0].split('#')[0].toLowerCase();
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return p.replace(/\/{2,}/g, '/');
}

function exactTag(path) {
  return 'x:' + normalizePath(path);
}

function treeTag(path) {
  return 't:' + normalizePath(path);
}

function pageTags(path) {
  const p = normalizePath(path);
  const segments = p.split('/').filter(Boolean);
  const tags = [ALL_TAG, exactTag(p)];
  for (let i = 2; i <= segments.length; i++) {
    tags.push(treeTag('/' + segments.slice(0, i).join('/') + '/'));
  }
  return tags;
}

/**
 * Tags to refresh when a listing changes. Pass where it was before the change
 * and where it is now (either may be null), so moves and renames refresh both.
 * Each locator: { slug, citySlug, areaSlug, categorySlugs }.
 */
function listingChangeTags(locators) {
  const tags = new Set([exactTag('/'), SITEMAP_TAG]);
  for (const l of locators) {
    if (!l) continue;
    tags.add(exactTag('/institution/' + l.slug + '/'));
    tags.add(exactTag('/' + l.citySlug + '/'));
    tags.add(treeTag('/' + l.citySlug + '/' + l.areaSlug + '/'));
    for (const c of l.categorySlugs || []) tags.add(treeTag('/' + l.citySlug + '/' + c + '/'));
  }
  return Array.from(tags);
}

module.exports = {
  ALL_TAG,
  SITEMAP_TAG,
  normalizePath,
  exactTag,
  treeTag,
  pageTags,
  listingChangeTags,
};
