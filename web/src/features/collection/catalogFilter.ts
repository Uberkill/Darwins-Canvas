import type { CollectionMeta } from './collectionDB'

/** Catalog orderings offered in the Darwinpedia toolbar. */
export type CatalogSort = 'catalog' | 'newest' | 'name'

export const CATALOG_SORTS: { id: CatalogSort; label: string }[] = [
  { id: 'catalog', label: 'Catalog' },
  { id: 'newest', label: 'Newest' },
  { id: 'name', label: 'A-Z' },
]

/** Case-insensitive name search; a blank query keeps everything. */
export function filterCatalog(metadata: CollectionMeta[], query: string): CollectionMeta[] {
  const needle = query.trim().toLowerCase()
  if (!needle) return metadata
  return metadata.filter((item) => item.name.toLowerCase().includes(needle))
}

/** Returns a sorted copy - the store's metadata array is never mutated. */
export function sortCatalog(metadata: CollectionMeta[], sort: CatalogSort): CollectionMeta[] {
  const items = metadata.slice()
  switch (sort) {
    case 'newest':
      return items.sort((a, b) => b.dateSaved - a.dateSaved)
    case 'name':
      return items.sort((a, b) => a.name.localeCompare(b.name))
    default:
      return items.sort((a, b) => (a.catalogId ?? 0) - (b.catalogId ?? 0))
  }
}
