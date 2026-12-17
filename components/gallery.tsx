"use client"

import { useState, useEffect, useCallback, useMemo, useRef } from "react"
import type { CSSProperties } from "react"
import { createPortal } from "react-dom"
import { motion, AnimatePresence } from "framer-motion"
import { useInView } from "react-intersection-observer"
import useSWR from "swr"
import { ArrowLeft, X } from "lucide-react"
import type { GalleryFilter, MediaAsset, WorkItem } from "@/lib/content"
import { displayWorkCategory, GALLERY_FILTERS, workMatchesCategory } from "@/lib/content"
import FlexCarousel from "@/components/FlexCarousel"

const fetcher = (url: string) => fetch(url).then((res) => res.json())

const categories = GALLERY_FILTERS
type Category = GalleryFilter

const getWorkMedia = (work: WorkItem): MediaAsset[] => {
  const media = work.media?.filter((asset) => asset.type === "image" && asset.url) ?? []
  if (media.length > 0) {
    return [...media].sort((a, b) => a.order - b.order)
  }
  return work.img ? [{ url: work.img, type: "image", order: 0 }] : []
}

const getCloudinaryPlaceholder = (url: string) => {
  if (!url.includes("/upload/")) return null
  return url.replace("/upload/", "/upload/f_auto,q_10,w_96,e_blur:800/")
}

const getOptimizedImage = (url: string, width: number) => {
  if (!url.includes("/upload/")) return url
  return url.replace("/upload/", `/upload/f_auto,q_auto:good,w_${width}/`)
}

const galleryImageSizes = "(min-width: 1280px) 403px, (min-width: 1024px) calc((100vw - 72px) / 3), (min-width: 640px) calc((100vw - 52px) / 2), calc(100vw - 32px)"

function ProgressiveImage({
  src,
  alt,
  className,
  imgClassName,
  imageStyle,
  priority = false,
  imageWidth = 1200,
  sizes,
  onClick,
  onImageLoaded,
  draggable = false,
}: {
  src: string
  alt: string
  className?: string
  imgClassName?: string
  imageStyle?: CSSProperties
  priority?: boolean
  imageWidth?: number
  sizes?: string
  onClick?: () => void
  onImageLoaded?: () => void
  draggable?: boolean
}) {
  const [loaded, setLoaded] = useState(false)
  const [hasError, setHasError] = useState(false)
  const srcSet = sizes && src.includes("/upload/")
    ? [480, 720, 960, 1200].map((width) => `${getOptimizedImage(src, width)} ${width}w`).join(", ")
    : undefined

  useEffect(() => {
    setLoaded(false)
    setHasError(false)
  }, [src])

  return (
    <div className={`relative overflow-hidden bg-muted ${className ?? ""}`} onClick={onClick}>
      {getCloudinaryPlaceholder(src) ? (
        <img
          src={getCloudinaryPlaceholder(src) ?? undefined}
          alt=""
          aria-hidden="true"
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          className={`absolute inset-0 h-full w-full scale-110 object-cover blur-2xl transition-opacity duration-300 ${
            loaded ? "opacity-0" : "opacity-100"
          }`}
        />
      ) : null}
      <div
        className={`absolute inset-0 bg-gradient-to-br from-muted via-muted/70 to-background/10 transition-opacity duration-300 ${
          loaded ? "opacity-0" : "opacity-100"
        }`}
      />
      <img
        src={getOptimizedImage(src, imageWidth)}
        srcSet={srcSet}
        sizes={srcSet ? sizes : undefined}
        alt={alt}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        draggable={draggable}
        onLoad={() => {
          setLoaded(true)
          onImageLoaded?.()
        }}
        onError={() => {
          setHasError(true)
          setLoaded(true)
        }}
        style={imageStyle}
        className={`relative h-full w-full transition duration-500 ${loaded ? "opacity-100" : "opacity-0"} ${
          imgClassName ?? "object-cover"
        }`}
      />
      {hasError ? (
        <div className="absolute inset-0 flex items-center justify-center bg-muted/80 px-4 text-center text-sm text-muted-foreground">
          This image could not be loaded.
        </div>
      ) : null}
    </div>
  )
}

export default function Gallery() {
  const { data, isLoading } = useSWR<{ works: WorkItem[] }>("/api/works", fetcher)
  const works = data?.works || []
  const [category, setCategory] = useState<Category>("All")
  const [selectedWorkId, setSelectedWorkId] = useState<string | null>(null)
  const [activeMediaIndex, setActiveMediaIndex] = useState(0)
  const [hoveredWorkId, setHoveredWorkId] = useState<string | null>(null)
  const [loadedImageUrls, setLoadedImageUrls] = useState<Set<string>>(() => new Set())
  const [isHydrated, setIsHydrated] = useState(false)
  const scrollPositionRef = useRef(0)

  const { ref, inView } = useInView({
    triggerOnce: true,
    threshold: 0.1,
  })

  useEffect(() => {
    setIsHydrated(true)
  }, [])

  const filtered = useMemo(
    () => works.filter((work: WorkItem) => workMatchesCategory(work, category)),
    [category, works],
  )

  const selectedWork = useMemo(
    () => filtered.find((work) => work.id === selectedWorkId) ?? works.find((work) => work.id === selectedWorkId) ?? null,
    [filtered, selectedWorkId, works],
  )

  const selectedMedia = useMemo(() => (selectedWork ? getWorkMedia(selectedWork) : []), [selectedWork])

  const getDisplayMedia = (work: WorkItem, isHovered: boolean): string => {
    const media = getWorkMedia(work)
    if (isHovered && media.length > 1) {
      return media[1].url
    }
    return media[0]?.url || work.img
  }

  const getWorkNumber = useCallback(
    (work: WorkItem): number => {
      const index = filtered.findIndex((item) => item.id === work.id)
      return index >= 0 ? index + 1 : works.findIndex((item) => item.id === work.id) + 1
    },
    [filtered, works],
  )

  const resetViewerState = useCallback(() => {
    setActiveMediaIndex(0)
  }, [])

  const markImageLoaded = useCallback((url: string) => {
    setLoadedImageUrls((previous) => {
      if (previous.has(url)) return previous
      const next = new Set(previous)
      next.add(url)
      return next
    })
  }, [])

  const closeModalState = useCallback(() => {
    setSelectedWorkId(null)
    resetViewerState()
    requestAnimationFrame(() => {
      window.scrollTo(0, scrollPositionRef.current)
    })
  }, [resetViewerState])

  const openWork = useCallback(
    (work: WorkItem, index = 0) => {
      scrollPositionRef.current = window.scrollY
      setSelectedWorkId(work.id)
      setActiveMediaIndex(index)
      window.history.pushState({ galleryModal: true, workId: work.id }, "", `#work-${work.id}`)
    },
    [],
  )

  const closeWork = useCallback(() => {
    if (window.history.state?.galleryModal) {
      window.history.back()
      return
    }
    closeModalState()
  }, [closeModalState])

  const carouselItems = useMemo(() => {
    if (!selectedWork) return []
    const subtitle = [selectedWork.year, selectedWork.tag || (selectedWork.category ? displayWorkCategory(selectedWork.category) : "")]
      .filter(Boolean)
      .join(" · ")
    return selectedMedia.map((asset, index) => ({
      src: getOptimizedImage(asset.url, 1600),
      alt: `${selectedWork.title} image ${index + 1}`,
      title: selectedWork.title,
      subtitle: subtitle || undefined,
    }))
  }, [selectedMedia, selectedWork])

  useEffect(() => {
    if (!selectedWork) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    document.body.classList.add("hide-page-blur")

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return
      event.preventDefault()
      closeWork()
    }

    const handlePopState = () => {
      closeModalState()
    }

    document.addEventListener("keydown", handleKeyDown)
    window.addEventListener("popstate", handlePopState)

    return () => {
      document.body.style.overflow = previousOverflow
      document.body.classList.remove("hide-page-blur")
      document.removeEventListener("keydown", handleKeyDown)
      window.removeEventListener("popstate", handlePopState)
    }
  }, [closeModalState, closeWork, selectedWork])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.1,
      },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 40 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.8,
        ease: [0.23, 1, 0.82, 1] as const,
      },
    },
  }

  return (
    <>
      <section
        ref={ref}
        id="selected-work"
        className="min-h-screen scroll-mt-8 bg-background px-4 py-12 transition-colors duration-300 md:py-20"
      >
        <div className="mx-auto max-w-7xl">
          <motion.div
            className="mb-10 space-y-3 md:mb-14"
            initial={{ opacity: 0, y: 20 }}
            animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
            transition={{ duration: 0.8 }}
          >
            <p className="text-xs font-light uppercase tracking-widest text-muted-foreground">Selected work</p>
            <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div className="space-y-1">
                <h2 className="text-3xl font-light tracking-tight text-foreground md:text-4xl lg:text-5xl">
                  Selected work
                </h2>
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">
                  Posters, cover artwork, campaigns, apparel graphics, and visual experiments made across music, film, culture, and independent projects.
                </p>
              </div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground" aria-live="polite">
                {isLoading
                  ? "Loading selected work…"
                  : `${filtered.length} ${filtered.length === 1 ? "project" : "projects"}`}
              </p>
            </div>
          </motion.div>

          <div className="mb-8 flex flex-wrap gap-2.5">
            {categories.map((cat) => (
              <motion.button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-4 py-2 text-xs transition sm:text-sm ${
                  category === cat
                    ? "border-foreground bg-foreground text-background"
                    : "border-border text-foreground hover:border-foreground/40 hover:bg-muted/50"
                }`}
                whileTap={{ scale: 0.97 }}
                whileHover={{ y: -2 }}
              >
                {cat}
              </motion.button>
            ))}
          </div>

          {/* {!isLoading && filtered.length > 0 ? (
            <div className="mb-10 hidden h-[clamp(220px,32vw,390px)] gap-2 overflow-hidden rounded-3xl border border-border bg-card p-2 md:flex" aria-label="Featured work carousel">
              {filtered.slice(0, 6).map((work, index) => {
                const active = hoveredWorkId === work.id
                return (
                  <motion.button
                    key={`flex-${work.id}`}
                    type="button"
                    aria-label={`Open project ${work.title}`}
                    onClick={() => openWork(work)}
                    onMouseEnter={() => setHoveredWorkId(work.id)}
                    onMouseLeave={() => setHoveredWorkId(null)}
                    onFocus={() => setHoveredWorkId(work.id)}
                    onBlur={() => setHoveredWorkId(null)}
                    animate={{ flexGrow: active ? 4 : 1 }}
                    transition={{ type: "spring", stiffness: 180, damping: 24 }}
                    className="group relative min-w-0 flex-1 overflow-hidden rounded-2xl text-left"
                  >
                    <ProgressiveImage
                      src={getDisplayMedia(work, active)}
                      alt={work.title}
                      imageWidth={900}
                      className="h-full w-full"
                      imgClassName="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                      priority={index < 2}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/5 to-transparent" />
                    <div className={`absolute inset-x-0 bottom-0 p-4 text-white transition-opacity ${active ? "opacity-100" : "opacity-0"}`}>
                      <p className="text-[10px] uppercase tracking-[0.2em] text-white/70">{displayWorkCategory(work.category)}{work.year ? ` · ${work.year}` : ""}</p>
                      <p className="mt-1 line-clamp-1 text-lg">{work.title}</p>
                    </div>
                    {!active ? <span className="absolute bottom-4 left-1/2 max-w-[80%] -translate-x-1/2 truncate text-xs text-white drop-shadow-md">{String(index + 1).padStart(2, "0")}</span> : null}
                  </motion.button>
                )
              })}
            </div>
          ) : null} */}

          {isLoading ? (
            <p className="text-muted-foreground">Loading selected work…</p>
          ) : (
            <motion.div
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
              variants={containerVariants}
              initial="hidden"
              animate={inView ? "visible" : "hidden"}
            >
              {filtered.length === 0 ? (
                <p className="col-span-full text-muted-foreground">No works yet. Check back soon.</p>
              ) : (
                filtered.map((work: WorkItem) => (
                  <motion.button
                    key={work.id}
                    type="button"
                    variants={itemVariants}
                    whileHover={{ y: -8, transition: { duration: 0.3 } }}
                    className="group cursor-pointer text-left"
                    aria-label={`Open project ${work.title}`}
                    onClick={() => openWork(work)}
                    onMouseEnter={() => setHoveredWorkId(work.id)}
                    onMouseLeave={() => setHoveredWorkId(null)}
                  >
                    <div className="relative aspect-square overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-shadow duration-500 group-hover:shadow-lg">
                      <div className="absolute inset-0">
                        <ProgressiveImage
                          src={getWorkMedia(work)[0]?.url || work.img}
                          alt={work.title}
                          priority={false}
                          sizes={galleryImageSizes}
                          className="h-full w-full"
                          imgClassName="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                        />
                      </div>
                      {getWorkMedia(work).length > 1 ? (
                        <div
                          className={`absolute inset-0 transition-opacity duration-300 ${
                            hoveredWorkId === work.id && loadedImageUrls.has(getWorkMedia(work)[1].url)
                              ? "opacity-100"
                              : "opacity-0"
                          }`}
                        >
                          <ProgressiveImage
                            src={getWorkMedia(work)[1].url}
                            alt={`${work.title}, alternate view`}
                            priority={false}
                            sizes={galleryImageSizes}
                            onImageLoaded={() => markImageLoaded(getWorkMedia(work)[1].url)}
                            className="h-full w-full"
                            imgClassName="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
                          />
                        </div>
                      ) : null}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100" />

                      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                        <div className="min-w-0">
                          <p className="text-xs uppercase tracking-[0.2em] text-white/75">
                            {displayWorkCategory(work.category)}
                          </p>
                          <h3 className="mt-1 line-clamp-1 text-base font-medium text-white">{work.title}</h3>
                        </div>
                        {work.year ? <p className="shrink-0 text-sm text-white/85">{work.year}</p> : null}
                      </div>

                      {work.tag ? (
                        <div className="absolute right-3 top-3 max-w-[calc(100%-1.5rem)] truncate rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
                          {work.tag}
                        </div>
                      ) : getWorkMedia(work).length > 1 ? (
                        <div className="absolute right-3 top-3 rounded-full border border-white/15 bg-black/45 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
                          {getWorkMedia(work).length} images
                        </div>
                      ) : null}
                    </div>
                  </motion.button>
                ))
              )}
            </motion.div>
          )}
        </div>
      </section>

      {isHydrated &&
        typeof window !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {selectedWork ? (
              <>
                <motion.button
                  type="button"
                  aria-label="Close work overlay"
                  className="fixed inset-0 z-[110] bg-black/55"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.22 }}
                  onClick={closeWork}
                />

                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label={selectedWork.title}
                  className="fixed inset-0 z-[120] p-3 md:p-6"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 20 }}
                  transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                >
                  <div
                    className="flex h-full flex-col overflow-hidden rounded-[28px] border border-border/70 bg-background shadow-2xl"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className="flex items-center justify-between border-b border-border/70 px-4 py-3 md:px-6">
                      <button
                        type="button"
                        onClick={closeWork}
                        className="inline-flex items-center gap-2 rounded-full border border-border px-3 py-2 text-sm text-foreground transition hover:bg-muted"
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </button>

                      <div className="hidden text-center md:block">
                        <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Open Work</p>
                        <p className="text-sm text-foreground">
                          {activeMediaIndex + 1} / {Math.max(selectedMedia.length, 1)}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={closeWork}
                        aria-label="Close modal"
                        className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-foreground transition hover:bg-muted"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[320px_minmax(0,1fr)] lg:overflow-hidden xl:grid-cols-[360px_minmax(0,1fr)]">
                      <aside className="overflow-y-auto border-b border-border/70 bg-card/60 p-5 lg:border-b-0 lg:border-r lg:p-6">
                        <div className="space-y-6 lg:sticky lg:top-0">
                          <div className="space-y-3">
                            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                              Work {String(getWorkNumber(selectedWork)).padStart(2, "0")}
                            </p>
                            <div className="space-y-2">
                              <h3 className="text-2xl font-light tracking-tight text-foreground">{selectedWork.title}</h3>
                              <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                                {selectedWork.year ? <span>{selectedWork.year}</span> : null}
                                {selectedWork.tag ? <span>{selectedWork.tag}</span> : null}
                                {selectedWork.category ? <span>{displayWorkCategory(selectedWork.category)}</span> : null}
                              </div>
                            </div>
                          </div>

                          {selectedWork.description ? (
                            <div className="border-t border-border/70 pt-5">
                              <p className="mb-2 text-xs uppercase tracking-[0.22em] text-muted-foreground">About this work</p>
                              <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/80">{selectedWork.description}</p>
                            </div>
                          ) : null}

                          <div className="flex items-center justify-between">
                            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">Gallery</p>
                            <p className="text-sm text-muted-foreground">
                              {selectedMedia.length} {selectedMedia.length === 1 ? "image" : "images"}
                            </p>
                          </div>
                        </div>
                      </aside>

                      <div className="relative h-[560px] w-full bg-muted/20 lg:h-full">
                        {carouselItems.length > 0 ? (
                          <FlexCarousel
                            key={selectedWork.id}
                            items={carouselItems}
                            preset="liquid"
                            intro="rise"
                            cardHeight={0.5}
                            gap={12}
                            squeeze={0.2}
                            focusOnClick
                            captions
                            onChange={(index) => setActiveMediaIndex(index)}
                          />
                        ) : null}
                      </div>
                    </div>
                  </div>
                </motion.div>
              </>
            ) : null}
          </AnimatePresence>,
          document.body,
        )}
    </>
  )
}
