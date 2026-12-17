import type { Metadata } from "next"
import Link from "next/link"
import { convex } from "@/lib/convex"
import { api } from "@/convex/_generated/api"
import { BLOG_DESCRIPTION, BLOG_DISPLAY_NAME, BLOG_NAME, CREATOR_PROFILE_PATH, SITE_URL } from "@/lib/seo/constants"
import { buildBlogJsonLd } from "@/lib/seo/schema"
import { BlogListing } from "@/components/blog/BlogListing"
import { JsonLd } from "@/components/seo/JsonLd"
import { toBlogPostCard, type BlogPost } from "@/lib/blog/utils"
import { allTags, isIndexableTag, tagPath } from "@/lib/blog/seo"

export const revalidate = 3600

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: { absolute: BLOG_DISPLAY_NAME },
    description: BLOG_DESCRIPTION.slice(0, 159),
    alternates: { canonical: `${SITE_URL}/blog`, types: { "application/rss+xml": "/blog/rss.xml" } },
    openGraph: { type: "website", title: BLOG_DISPLAY_NAME, description: BLOG_DESCRIPTION, url: `${SITE_URL}/blog`, images: [{ url: `${SITE_URL}/api/og?title=KTWK%20Blog&subtitle=Kezual%20Talks%20w%20Kant`, width: 1200, height: 630, alt: "KTWK Blog — Kezual Talks w Kant publication cover" }] },
    twitter: { card: "summary_large_image", title: BLOG_DISPLAY_NAME, description: BLOG_DESCRIPTION, images: [`${SITE_URL}/api/og?title=KTWK%20Blog&subtitle=Kezual%20Talks%20w%20Kant`] },
  }
}

export default async function BlogPage() {
  const published = await convex.query(api.posts.getPublishedPosts) as BlogPost[]
  const posts = published.map(toBlogPostCard)
  const topics = allTags(published).filter(({ label }) => isIndexableTag(published, label))

  return (
    <>
      <JsonLd data={buildBlogJsonLd(posts)} />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label="Breadcrumb" className="mb-5 text-sm">
          <Link href="/" className="underline">Home</Link><span aria-hidden="true"> / </span><span>{BLOG_NAME}</span>
        </nav>
        <BlogListing posts={posts} />
        <section aria-labelledby="ktwk-topics" className="mt-10 border-t border-black pt-6">
          <h2 id="ktwk-topics" className="blog-font-headline text-2xl font-semibold">Explore KTWK topics</h2>
          <ul className="mt-4 flex flex-wrap gap-3 text-sm">
            {topics.map(({ slug, label }) => <li key={slug}><Link href={tagPath(label)} className="inline-block border border-black px-3 py-2 underline underline-offset-4">{label}</Link></li>)}
          </ul>
          <p className="blog-font-body mt-6 max-w-2xl leading-relaxed">
            Kezual Talks w Kant is hosted by <Link href={CREATOR_PROFILE_PATH} rel="author" className="underline">Krishna Kant Maharshi (kantcancook / psyx)</Link>.
            Read more <Link href="/about-ktwk" className="underline">about KTWK and its conversations with artists</Link>.
          </p>
        </section>
      </div>
    </>
  )
}
