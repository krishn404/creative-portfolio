import type { MetadataRoute } from "next"
import { convex } from "@/lib/convex"
import { api } from "@/convex/_generated/api"
import type { BlogPost } from "@/lib/blog/utils"
import { CREATOR_PROFILE_PATH, SITE_URL } from "@/lib/seo/constants"
import { allTags, isIndexableTag, postsForTag, tagPath } from "@/lib/blog/seo"

/** Refresh article URLs regularly as published posts change. */
export const revalidate = 3600

const SEO_RELEASE_DATE = new Date("2026-12-17T00:00:00.000Z")

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // If regeneration fails, ISR can retain the last successful sitemap instead of publishing stale URLs.
  const posts: BlogPost[] = await convex.query(api.posts.getPublishedPosts)

  const lastPostChange = posts.reduce((latest, post) => {
    const timestamp = post.updatedAt ?? post.publishedAt ?? 0
    return Math.max(latest, timestamp)
  }, 0)
  const writingUpdatedAt = new Date(Math.max(lastPostChange, SEO_RELEASE_DATE.getTime()))

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/`,
      lastModified: writingUpdatedAt,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${SITE_URL}${CREATOR_PROFILE_PATH}`,
      lastModified: SEO_RELEASE_DATE,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${SITE_URL}/blog`,
      lastModified: writingUpdatedAt,
      changeFrequency: "weekly",
      priority: 0.8,
    },
    { url: `${SITE_URL}/about-ktwk`, lastModified: writingUpdatedAt, changeFrequency: "weekly", priority: 0.9 },
  ]

  const postPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: new Date(Math.max(post.updatedAt ?? post.publishedAt ?? 0, SEO_RELEASE_DATE.getTime())),
    changeFrequency: "monthly",
    priority: 0.8,
  }))

  const tagPages: MetadataRoute.Sitemap = allTags(posts).filter(({ label }) => isIndexableTag(posts, label)).map(({ label }) => {
    const latestForTag = postsForTag(posts, label).reduce((latest, post) =>
      Math.max(latest, post.updatedAt ?? post.publishedAt ?? 0), 0)
    return {
      url: `${SITE_URL}${tagPath(label)}`,
      lastModified: new Date(Math.max(latestForTag, SEO_RELEASE_DATE.getTime())),
      changeFrequency: "weekly",
      priority: 0.5,
    }
  })

  return [...staticPages, ...postPages, ...tagPages]
}
