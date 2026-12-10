import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPosts } from '@/lib/api';
import { BlogCard } from '@/components/cards/blog-card';
import { UserAvatar } from '@/components/ui/user-avatar';
import { pageMetadata } from '@/lib/site-config';

interface AuthorPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({
  params,
}: AuthorPageProps): Promise<Metadata> {
  const { slug } = await params;
  const posts = await getPosts();
  const author = posts.find((p) => p.author.slug === slug)?.author;

  if (!author) {
    return { title: 'Author Not Found' };
  }

  return pageMetadata({
    title: author.name,
    description: `Articles written by ${author.name} on Hackers Colony.`,
    path: `/author/${slug}`,
    type: 'profile',
  });
}

export default async function AuthorPage({ params }: AuthorPageProps) {
  const { slug } = await params;
  // Author archives are public: they are part of the indexable blog surface.
  const posts = (await getPosts()).filter((p) => p.author.slug === slug);
  if (posts.length === 0) notFound();

  const author = posts[0].author;

  return (
    <div className="min-h-screen">
      <header className="pb-8 pt-10 lg:pt-14">
        <div className="container-narrow">
          <div className="flex max-w-3xl flex-col items-center gap-6 text-center sm:flex-row sm:items-start sm:text-left">
            <UserAvatar
              src={author.avatar}
              name={author.name}
              seed={author.slug}
              className="h-20 w-20"
              textClassName="text-2xl"
            />
            <div className="min-w-0">
              <span className="hc-label">// Author</span>
              <h1 className="hc-display mt-1 text-3xl tracking-tight">{author.name}</h1>
              {author.bio && (
                <p className="mt-2 text-muted-foreground">{author.bio}</p>
              )}
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
                {posts.length} published article{posts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-narrow pb-12">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      </div>
    </div>
  );
}
