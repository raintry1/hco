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
      <header className="border-b bg-card">
        <div className="container-narrow py-12 lg:py-16">
          <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            <UserAvatar
              src={author.avatar}
              name={author.name}
              seed={author.slug}
              className="h-20 w-20"
              textClassName="text-2xl"
            />
            <div className="min-w-0">
              <h1 className="text-3xl font-bold tracking-tight">{author.name}</h1>
              {author.bio && (
                <p className="text-muted-foreground mt-2">{author.bio}</p>
              )}
              <p className="text-sm text-muted-foreground mt-3">
                {posts.length} published article{posts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="container-narrow py-12 lg:py-16">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => (
            <BlogCard key={post.id} post={post} />
          ))}
        </div>
      </div>
    </div>
  );
}
