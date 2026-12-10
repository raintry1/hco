import Link from 'next/link';
import { cn } from '@/lib/utils';
import { Category } from '@hco/shared';
import { CategoryIcon } from '@/components/cards/category-icon';

interface CategoryCardProps {
  category: Category;
  variant?: 'default' | 'compact';
}

const FALLBACK = '#C6FF3B';

export function CategoryCard({ category, variant = 'default' }: CategoryCardProps) {
  const isCompact = variant === 'compact';
  const color = category.color || FALLBACK;

  return (
    <Link
      href={`/categories/${category.slug}`}
      className={cn(
        'group',
        isCompact
          ? 'flex items-center gap-3 rounded-xl border border-border px-4 py-3 transition-colors hover:border-primary/60 hover:bg-primary/[0.04]'
          : 'block'
      )}
      aria-label={`Browse ${category.name} articles`}
    >
      {isCompact ? (
        <>
          <span
            className="flex h-9 w-9 flex-none items-center justify-center rounded-lg"
            style={{ backgroundColor: `${color}20` }}
            aria-hidden="true"
          >
            <CategoryIcon icon={category.icon} className="h-4 w-4" style={{ color }} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{category.name}</span>
            {category.postCount !== undefined && (
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted-foreground">
                {category.postCount} posts
              </span>
            )}
          </span>
        </>
      ) : (
        <div className="flex h-full flex-col rounded-2xl border-2 border-primary/25 bg-card p-5 shadow-brutal-sm transition-all group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-primary group-hover:shadow-brutal">
          <div className="mb-4 flex items-start justify-between gap-2">
            <span
              className="flex h-11 w-11 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${color}20` }}
              aria-hidden="true"
            >
              <CategoryIcon icon={category.icon} className="h-5 w-5" style={{ color }} />
            </span>
            {category.postCount !== undefined && (
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-primary">
                {category.postCount} posts
              </span>
            )}
          </div>
          <h3 className="text-lg font-extrabold leading-snug tracking-tight group-hover:text-primary">
            {category.name}
          </h3>
          {category.description && (
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
              {category.description}
            </p>
          )}
        </div>
      )}
    </Link>
  );
}

export function CategoryGrid({ categories }: { categories: Category[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {categories.map((category) => (
        <CategoryCard key={category.id} category={category} />
      ))}
    </div>
  );
}

export function CategoryList({ categories }: { categories: Category[] }) {
  return (
    <div className="space-y-2">
      {categories.map((category) => (
        <CategoryCard key={category.id} category={category} variant="compact" />
      ))}
    </div>
  );
}
