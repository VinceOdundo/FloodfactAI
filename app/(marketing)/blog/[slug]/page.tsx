import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BlogCover } from "@/components/map/blog-cover";
import { BLOG_POSTS, getBlogPost, getSortedBlogPosts, type Block } from "@/lib/content/blog";
import { longDate } from "@/lib/utils";

const anchor = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function generateStaticParams() {
  return BLOG_POSTS.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata(props: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const post = getBlogPost((await props.params).slug);
  return { title: post?.title ?? "Field notes", description: post?.excerpt };
}

export default async function BlogPostPage(props: PageProps<"/blog/[slug]">) {
  const post = getBlogPost((await props.params).slug);
  if (!post) notFound();
  const all = getSortedBlogPosts();
  const index = all.findIndex((p) => p.slug === post.slug);
  const next = all[(index + 1) % all.length];
  const sections = post.body.filter((b) => b.type === "h2");

  return (
    <article>
      <header className="on-dark bg-brand-950 text-cream">
        <div className="wrap pt-10 pb-12 sm:pt-14">
          <Link href="/blog" className="inline-flex min-h-11 items-center text-base text-cream-dim hover:text-cream hover:underline">Field notes</Link>
          <h1 className="display mt-3 max-w-4xl text-4xl leading-[1.05] sm:text-6xl">{post.title}</h1>
          <p className="mt-5 text-base text-cream-dim">{post.category}, {longDate(post.date)}, {post.readMinutes} minute read</p>
        </div>
        <BlogCover index={index % 2 ? index + 1 : index} className="h-44 overflow-hidden sm:h-64" />
      </header>
      <div className="wrap grid gap-x-16 gap-y-8 py-14 lg:grid-cols-[15rem_minmax(0,42rem)]">
        {sections.length > 1 ? (
          <nav aria-label="In this note" className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-base font-semibold">In this note</p>
            <ol className="mt-2 border-t border-foreground/25">
              {sections.map((b) => b.type === "h2" && (
                <li key={b.text} className="border-b border-border"><a href={`#${anchor(b.text)}`} className="flex min-h-11 items-center py-2 text-base leading-snug text-foreground/80 hover:underline">{b.text}</a></li>
              ))}
            </ol>
          </nav>
        ) : <span />}
        <div>
          <div className="space-y-5 text-lg leading-[1.7]">{post.body.map((block, i) => <BlockView key={i} block={block} />)}</div>
          <Link href={`/blog/${next.slug}`} className="group mt-16 block border-t border-foreground/25 pt-6">
            <span className="text-base text-foreground/75">Next</span>
            <span className="mt-1 block text-2xl leading-snug font-semibold group-hover:underline">{next.title}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

function BlockView({ block }: { block: Block }) {
  if (block.type === "h2") return <h2 id={anchor(block.text)} className="scroll-mt-24 pt-6 text-2xl font-semibold">{block.text}</h2>;
  if (block.type === "ul") return <ul className="list-disc space-y-2.5 pl-6 marker:text-brand-500">{block.items.map((item) => <li key={item}>{item}</li>)}</ul>;
  return <p>{block.text}</p>;
}
