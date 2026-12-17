import sitemap from "../sitemap"

export const revalidate = 3600

export async function GET() {
  const entries = await sitemap()
  return new Response(`${entries.map(({ url }) => url).join("\n")}\n`, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  })
}
