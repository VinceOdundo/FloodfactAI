import type { Metadata } from "next";
import Link from "next/link";
import { BlogCover } from "@/components/map/blog-cover";
import { MapCredit } from "@/components/map/mukuru-map";
import { getSortedBlogPosts } from "@/lib/content/blog";
import { longDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Field notes", description: "How FloodFact reaches a verdict, and what to do when water rises." };

export default function BlogIndexPage() {
  const [first, ...rest] = getSortedBlogPosts();
  return (
    <div className="wrap pt-12 pb-20 sm:pt-16">
      <h1 className="display max-w-4xl text-5xl leading-[1.02] sm:text-7xl">How the system works, and how to stay safe</h1>
      <Link href={`/blog/${first.slug}`} className="group mt-12 grid border-y border-foreground/25 lg:grid-cols-[1.4fr_1fr]">
        <BlogCover index={0} className="h-64 overflow-hidden bg-brand-950 sm:h-96" />
        <div className="flex flex-col justify-center py-8 lg:pl-12">
          <Meta post={first} />
          <h2 className="mt-3 text-3xl leading-tight font-semibold group-hover:underline sm:text-4xl">{first.title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-foreground/80">{first.excerpt}</p>
        </div>
      </Link>
      <ul>
        {rest.map((p, i) => (
          <li key={p.slug} className="border-b border-foreground/20">
            <Link href={`/blog/${p.slug}`} className="group grid items-center gap-x-10 gap-y-4 py-7 sm:grid-cols-[12rem_1fr]">
              <BlogCover index={i + 1} className={`h-32 overflow-hidden ${i % 2 ? "bg-brand-950" : "bg-surface-muted"}`} />
              <div>
                <Meta post={p} />
                <h2 className="mt-1.5 text-2xl leading-snug font-semibold group-hover:underline">{p.title}</h2>
                <p className="mt-2 max-w-2xl text-base leading-relaxed text-foreground/80">{p.excerpt}</p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <MapCredit className="mt-4 text-foreground/70" />
    </div>
  );
}

function Meta({ post }: { post: { category: string; date: string; readMinutes: number } }) {
  return <p className="text-base text-foreground/75">{post.category}, {longDate(post.date)}, {post.readMinutes} minute read</p>;
}
