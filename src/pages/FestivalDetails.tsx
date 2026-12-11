import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { CalendarDays, MapPin, Tag, ArrowRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import HoverImagePreview from "@/components/common/HoverImagePreview";
import VideoEmbed from "@/components/common/VideoEmbed";
import { Tables } from "@/integrations/supabase/types";
import SEO from "@/components/common/SEO";
import RichContentView, { stripHtmlToPlainText } from "@/components/common/RichContentView";
import { findBlogBySlugOrId, getBlogPath, getBlogSlug, isUuid } from "@/lib/blogSlug";

interface BlogDetails {
  id: string;
  title: string;
  content: string | null;
  image: string | null;
  gallery_images: string[] | null;
  category: string | null;
  tags: string[] | null;
  highlights: string[] | null;
  location: string | null;
  festival_date: string | null;
  meta_title?: string | null;
  meta_description?: string | null;
  meta_keywords?: string | null;
  created_at: string;
}

interface RelatedBlogMeta {
  id: string;
  title: string;
  category: string | null;
  image: string | null;
  tags: string[] | null;
  festival_date: string | null;
  created_at: string;
}

type VideoRow = Tables<"videos">;

function getRelatedBlogs(current: BlogDetails | null, allBlogs: RelatedBlogMeta[]): RelatedBlogMeta[] {
  if (!current || allBlogs.length === 0) return [];
  const currentTags = new Set((current.tags || []).map((t) => t.toLowerCase()));
  const currentWords = new Set(
    current.title
      .toLowerCase()
      .split(/[\s:,.-]+/)
      .filter((w) => w.length > 2)
  );

  return allBlogs
    .filter((b) => b.id !== current.id)
    .map((b) => {
      let score = 0;
      if (current.category && b.category && b.category.toLowerCase() === current.category.toLowerCase()) {
        score += 5;
      }
      for (const tag of b.tags || []) {
        if (currentTags.has(tag.toLowerCase())) score += 3;
      }
      for (const word of b.title.toLowerCase().split(/[\s:,.-]+/)) {
        if (word.length > 2 && currentWords.has(word)) score += 2;
      }
      return { item: b, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);
}

export default function FestivalDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [post, setPost] = useState<BlogDetails | null>(null);
  const [allBlogMeta, setAllBlogMeta] = useState<RelatedBlogMeta[]>([]);
  const [canonicalPath, setCanonicalPath] = useState<string>("/festivals");
  const [videos, setVideos] = useState<VideoRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    window.scrollTo({ top: 0 });
    async function load() {
      if (!id) return;
      try {
        setLoading(true);
        const rawParam = decodeURIComponent(id).trim();
        let resolvedPost: BlogDetails | null = null;
        let nextCanonicalPath = `/festivals/${rawParam}`;

        // Lightweight index lookup lets us resolve clean title slugs, disambiguate duplicates,
        // and surface related blog posts without extra schema columns or breaking old UUID links.
        const { data: blogIndex, error: indexError } = await supabase
          .from("blogs")
          .select("id, title, category, image, tags, festival_date, created_at")
          .order("created_at", { ascending: false });

        if (!indexError && Array.isArray(blogIndex) && blogIndex.length > 0) {
          if (isMounted) setAllBlogMeta(blogIndex as RelatedBlogMeta[]);
          const matchedMeta = findBlogBySlugOrId(blogIndex, rawParam);
          if (matchedMeta) {
            const targetSlug = getBlogSlug(matchedMeta, blogIndex);
            nextCanonicalPath = `/festivals/${targetSlug}`;
            if (isUuid(rawParam) || rawParam !== targetSlug) {
              navigate(nextCanonicalPath, { replace: true });
            }
            const { data: fullRow, error: rowError } = await supabase
              .from("blogs")
              .select("*")
              .eq("id", matchedMeta.id)
              .maybeSingle();
            if (rowError) console.error("Error loading blog details:", rowError);
            resolvedPost = (fullRow as BlogDetails | null) ?? null;
          }
        }

        // Fallback direct UUID lookup in case index query fails or misses an entry
        if (!resolvedPost && isUuid(rawParam)) {
          const { data, error } = await supabase.from("blogs").select("*").eq("id", rawParam).maybeSingle();
          if (error) console.error("Error loading blog details:", error);
          resolvedPost = (data as BlogDetails | null) ?? null;
          if (resolvedPost) {
            nextCanonicalPath = getBlogPath(resolvedPost);
            navigate(nextCanonicalPath, { replace: true });
          }
        }

        if (isMounted) {
          setPost(resolvedPost);
          setCanonicalPath(resolvedPost ? nextCanonicalPath : "/festivals");
        }

        if (resolvedPost?.id) {
          const { data: vids } = await supabase
            .from("videos")
            .select("*")
            .eq("blog_id", resolvedPost.id)
            .eq("placement", "blog")
            .order("sort_order", { ascending: true });
          if (isMounted) {
            setVideos((vids as VideoRow[]) ?? []);
          }
        } else if (isMounted) {
          setVideos([]);
        }
      } catch (err) {
        console.error("Critical error in load blog:", err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      isMounted = false;
    };
  }, [id, navigate]);

  const relatedBlogs = useMemo(() => getRelatedBlogs(post, allBlogMeta), [post, allBlogMeta]);

  const allImages = useMemo(() => {
    if (!post) return [];
    const list = [post.image, ...(post.gallery_images ?? [])].filter((img): img is string => Boolean(img));
    return Array.from(new Set(list));
  }, [post]);

  const postDescription = useMemo(() => {
    if (!post) return "";
    if (post.meta_description && post.meta_description.trim()) {
      return post.meta_description.trim();
    }
    if (post.content && post.content.trim()) {
      const clean = stripHtmlToPlainText(post.content);
      if (clean.length > 155) {
        const slice = clean.substring(0, 155);
        const lastSpace = slice.lastIndexOf(" ");
        return (lastSpace > 110 ? slice.substring(0, lastSpace) : slice) + "...";
      }
      return clean;
    }
    if (post.highlights && post.highlights.length > 0) {
      return `${post.title}: ${post.highlights.slice(0, 2).join(", ")}. ग्राम नौहर, मधेपुरा, बिहार का पावन उत्सव।`;
    }
    const dateText = post.festival_date ? ` (${post.festival_date})` : "";
    const locText = post.location ? ` | स्थान: ${post.location}` : "";
    return `${post.title}${dateText}${locText} — नोहर विकास मंच द्वारा ग्राम नौहर, मधेपुरा में आयोजित सांस्कृतिक उत्सव का विस्तृत विवरण एवं तस्वीरें।`;
  }, [post]);

  const postKeywords = useMemo(() => {
    if (!post) return "नोहर, त्योहार, ब्लॉग";
    if (post.meta_keywords && post.meta_keywords.trim()) {
      return post.meta_keywords.trim();
    }
    const kw = [
      post.title,
      post.category,
      ...(post.tags || []),
      post.location,
      "नोहर",
      "ग्राम नौहर",
      "मधेपुरा",
      "बिहार",
      "Nohar Vikash Manch",
      "त्योहार ब्लॉग",
    ].filter(Boolean) as string[];
    return Array.from(new Set(kw)).join(", ");
  }, [post]);

  const postOgImage = useMemo(() => {
    if (!post) return undefined;
    if (post.image) return post.image;
    if (post.gallery_images && post.gallery_images.length > 0) return post.gallery_images[0];
    return undefined;
  }, [post]);

  if (loading) {
    return (
      <div className="container mx-auto px-6 py-20 flex justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="container mx-auto px-6 py-20 text-center space-y-3">
        <h1 className="font-display text-3xl font-bold text-foreground">Festival post not found</h1>
        <Link to="/festivals" className="text-primary hover:underline">Back to festivals</Link>
      </div>
    );
  }

  const seoTitle = post.meta_title && post.meta_title.trim() ? post.meta_title.trim() : post.title;

  return (
    <div className="container mx-auto px-6 py-14">
      <SEO
        title={seoTitle}
        description={postDescription}
        ogImage={postOgImage}
        keywords={postKeywords}
        type="article"
        publishedTime={post.created_at}
        section={post.category || "Festivals"}
        tags={post.tags || []}
        canonical={`https://noharvikashmanch.in${canonicalPath}`}
      />
      <div className="mb-6">
        <Link to="/festivals" className="text-sm text-primary hover:underline">← Back to festival posts</Link>
      </div>

      <article className="max-w-4xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">{post.category || "Festival"}</p>
        <h1 className="font-display text-3xl md:text-5xl font-bold text-foreground mt-2">{post.title}</h1>

        <div className="flex flex-wrap gap-4 mt-5 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1"><CalendarDays className="w-4 h-4" /> {new Date(post.created_at).toLocaleDateString("en-IN", { year: "numeric", month: "long", day: "numeric" })}</span>
          {post.festival_date && <span className="inline-flex items-center gap-1"><CalendarDays className="w-4 h-4" /> {post.festival_date}</span>}
          {post.location && <span className="inline-flex items-center gap-1"><MapPin className="w-4 h-4" /> {post.location}</span>}
        </div>

        {post.tags && post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-5">
            {post.tags.map((tag) => (
              <span key={tag} className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-secondary text-secondary-foreground text-xs uppercase tracking-wide">
                <Tag className="w-3 h-3" /> {tag}
              </span>
            ))}
          </div>
        )}

        {/* Main Featured Blog Image (Adaptive Zero-Crop with clean high-performance backdrop) */}
        {post.image && (
          <div className="mt-7 mb-8 rounded-2xl overflow-hidden border border-border bg-slate-100 dark:bg-slate-900/60 shadow-sm relative group flex items-center justify-center p-1.5 sm:p-3">
            {/* Foreground image: object-contain with min-w-0 ensures full banner is visible on mobile without cut-offs */}
            <img
              src={post.image}
              alt={post.title}
              className="w-full max-h-[380px] sm:max-h-[500px] md:max-h-[580px] min-w-0 object-contain mx-auto block rounded-xl"
              loading="eager"
            />
          </div>
        )}

        {post.content && (
          <div className="mt-8">
            <RichContentView content={post.content} className="text-base md:text-lg" />
          </div>
        )}

        {videos.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display text-2xl font-bold text-foreground mb-4">Videos</h2>
            <div className="space-y-8">
              {videos.map((v) => (
                <div key={v.id}>
                  <h3 className="font-display font-semibold text-lg text-foreground mb-2">{v.title}</h3>
                  {v.description && (
                    <RichContentView content={v.description} className="text-sm text-muted-foreground mb-3" />
                  )}
                  <VideoEmbed embedUrl={v.embed_url} fileUrl={v.file_url} title={v.title} videoId={v.id} />
                </div>
              ))}
            </div>
          </div>
        )}

        {post.highlights && post.highlights.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display text-2xl font-bold text-foreground mb-4">Highlights</h2>
            <ul className="space-y-2">
              {post.highlights.map((point, idx) => (
                <li key={`${point}-${idx}`} className="text-muted-foreground">• {point}</li>
              ))}
            </ul>
          </div>
        )}

        {allImages.length > 0 && (
          <div className="mt-10">
            <h2 className="font-display text-2xl font-bold text-foreground mb-4">Festival Gallery</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              {allImages.map((img, idx) => (
                <div
                  key={`${img}-${idx}`}
                  className="relative aspect-[4/3] sm:aspect-video rounded-2xl overflow-hidden border border-border bg-muted/40 flex items-center justify-center shadow-sm group"
                >
                  <div
                    className="absolute inset-0 bg-cover bg-center filter blur-lg opacity-25 scale-110 pointer-events-none"
                    style={{ backgroundImage: `url(${img})` }}
                  />
                  <img
                    src={img}
                    alt={`${post.title} ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="relative z-10 max-h-full max-w-full object-contain p-1.5 group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {relatedBlogs.length > 0 && (
          <section className="mt-12 pt-8 border-t border-border" aria-label="Related blog posts">
            <div className="flex items-center justify-between gap-2 mb-5">
              <h2 className="font-display text-xl md:text-2xl font-bold text-foreground">
                संबंधित ब्लॉग पोस्ट (Related Posts)
              </h2>
              <Link to="/festivals" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                सभी पोस्ट <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {relatedBlogs.map((rel) => {
                const relPath = getBlogPath(rel, allBlogMeta);
                return (
                  <Link
                    key={rel.id}
                    to={relPath}
                    className="bg-card rounded-2xl overflow-hidden border border-border hover:border-primary/40 hover:shadow-md transition-all flex flex-col group"
                  >
                    {rel.image && (
                      <div className="aspect-video bg-muted/50 overflow-hidden">
                        <img
                          src={rel.image}
                          alt={rel.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-accent">
                        {rel.category || "Festival"}
                      </span>
                      <h3 className="font-display font-semibold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-2 mt-1 flex-1">
                        {rel.title}
                      </h3>
                      <span className="mt-3 text-xs font-medium text-primary inline-flex items-center gap-1">
                        पूरी पोस्ट पढ़ें <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}
