export type AllowedCategorySlug = 'electronics' | 'tools' | 'photography' | 'sports-fitness' | 'home-garden';

export interface ApiCategory {
  id: string;
  name: string;
  slug?: string;
}

export interface UiCategory {
  id: string;
  name: string;
  slug: AllowedCategorySlug;
  iconKey: AllowedCategorySlug;
}

const allowedOrder: Array<{ slug: AllowedCategorySlug; name: string }> = [
  { slug: 'electronics', name: 'Electronics' },
  { slug: 'tools', name: 'Tools' },
  { slug: 'photography', name: 'Photography' },
  { slug: 'sports-fitness', name: 'Sports & Fitness' },
  { slug: 'home-garden', name: 'Home & Garden' },
];

export function normalizeCategories(apiCategories: ApiCategory[]): UiCategory[] {
  const bySlug = new Map<string, ApiCategory>();
  const byNameLower = new Map<string, ApiCategory>();

  (apiCategories || []).forEach(c => {
    if (c.slug) bySlug.set(String(c.slug).toLowerCase(), c);
    byNameLower.set(String(c.name).toLowerCase(), c);
  });

  const result: UiCategory[] = [];
  for (const def of allowedOrder) {
    const api = bySlug.get(def.slug) || byNameLower.get(def.name.toLowerCase());
    if (api) {
      result.push({ id: api.id, name: def.name, slug: def.slug, iconKey: def.slug });
    }
  }
  return result;
} 