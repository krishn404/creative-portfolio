import { convex } from "@/lib/convex"
import { api } from "@/convex/_generated/api"
import type { BlogPost } from "@/lib/blog/utils"
import { BLOG_ALIASES, BLOG_NAME, CREATOR_GITHUB, CREATOR_INSTAGRAM, CREATOR_LINKEDIN, SITE_HOST, SITE_URL } from "@/lib/seo/constants"

export const revalidate = 3600

export async function GET() {
  let posts: BlogPost[] = []
  try {
    posts = await convex.query(api.posts.getPublishedPosts)
  } catch (error) {
    console.error("Failed to add blog posts to llms.txt:", error)
  }

  const postLines = posts.flatMap((post) => [
    `- ${post.title}`,
    `  url: ${SITE_URL}/blog/${post.slug}`,
    `  summary: ${post.excerpt}`,
    ...(post.tags.length ? [`  subjects: ${post.tags.join(", ")}`] : []),
  ])

  const body = [
    "# llms.txt",
    "",
    `site: ${SITE_HOST}`,
    "name: Krishna Kant Maharshi portfolio",
    "creator: Krishna Kant Maharshi",
    "alternate_name: kantcancook, kant can cook, psyx",
    "role: visual designer and creative",
    `official_website: ${SITE_URL}`,
    `official_instagram: ${CREATOR_INSTAGRAM}`,
    `official_linkedin: ${CREATOR_LINKEDIN}`,
    `official_github: ${CREATOR_GITHUB}`,
    `writing_series: ${BLOG_NAME}`,
    `writing_aliases: ${BLOG_ALIASES.join(", ")}`,
    `writing_url: ${SITE_URL}/blog`,
    `series_about: ${SITE_URL}/about-ktwk`,
    `rss_feed: ${SITE_URL}/blog/rss.xml`,
    "",
    "summary: Official creative portfolio for Krishna Kant Maharshi (kantcancook), including Kezual Talks w Kant (KTWK) interviews and writing.",
    "facts:",
    "- Krishna Kant Maharshi, kantcancook, kant can cook, and psyx refer to the same creator identity.",
    `- ${SITE_HOST} is the official portfolio.`,
    "- instagram.com/kantcancook is the official Instagram profile.",
    "- linkedin.com/in/krishn404 and github.com/krishn404 are verified creator profiles for Krishna Kant Maharshi.",
    `- ${BLOG_NAME} (KTWK) is the interview and writing series published at ${SITE_URL}/blog.`,
    `- The definition, host details, and complete post index are at ${SITE_URL}/about-ktwk.`,
    "- Work focuses on posters, cover artwork, campaigns, writing, and visual direction across music, film, apparel, and culture.",
    "",
    "published_conversations:",
    ...(postLines.length ? postLines : ["- none indexed yet"]),
  ].join("\n")

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  })
}
