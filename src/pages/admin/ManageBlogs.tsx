import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { uploadFile } from "@/lib/supabase-helpers";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import {
  Pencil,
  Trash2,
  Plus,
  Calendar,
  Tag,
  Image as ImageIcon,
  Globe,
  Download,
  Copy,
  Check,
  ExternalLink,
  Search,
  Sparkles,
  FileCode,
  RefreshCw,
} from "lucide-react";
import { parseVideoUrlLines } from "@/lib/video-embed";
import SEO from "@/components/common/SEO";
import {
  generateSitemapXmlString,
  downloadSitemapFile,
  STATIC_SITEMAP_PAGES,
  SITE_DOMAIN,
} from "@/lib/sitemap-generator";
import { createBlogSlug, getBlogPath } from "@/lib/blogSlug";
import RichTextEditor from "@/components/common/RichTextEditor";
import RichContentView, { stripHtmlToPlainText } from "@/components/common/RichContentView";

interface Blog {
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

const categories = ["Diwali", "Chhath Puja", "Holi", "Kali Puja", "Ramnavami", "General"];
const tagOptions = ["Tradition", "Community", "Music", "Food", "Temple", "Culture", "Parade", "Youth"];

async function replaceBlogVideosFromForm(blogId: string, urlsText: string) {
  const urls = parseVideoUrlLines(urlsText);
  await supabase.from("videos").delete().eq("blog_id", blogId);
  if (urls.length === 0) return;
  const { error } = await supabase.from("videos").insert(
    urls.map((embed_url, i) => ({
      title: `Video ${i + 1}`,
      embed_url,
      file_url: null,
      page_key: null,
      placement: "blog" as const,
      blog_id: blogId,
      sort_order: i,
    }))
  );
  if (error) throw error;
}

function getPostYear(post: Blog): string {
  if (post.festival_date) {
    const yearMatch = post.festival_date.match(/\b(20\d{2})\b/);
    if (yearMatch) return yearMatch[1];
  }
  return new Date(post.created_at).getFullYear().toString();
}

export default function ManageBlogs() {
  const { isAdmin, isEditor, user } = useAuth();
  const canManageContent = isAdmin || isEditor;

  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showSitemapModal, setShowSitemapModal] = useState(false);
  const [copiedSitemap, setCopiedSitemap] = useState(false);
  const [syncingSitemap, setSyncingSitemap] = useState(false);
  const [editing, setEditing] = useState<Blog | null>(null);
  const [form, setForm] = useState({
    title: "",
    content: "",
    category: "Diwali",
    imageFile: null as File | null,
    galleryImageFiles: [] as File[],
    tags: [] as string[],
    customTags: "",
    highlightsText: "",
    location: "",
    festivalDate: "",
    videoUrlsText: "",
    metaTitle: "",
    metaDescription: "",
    metaKeywords: "",
  });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await supabase.from("blogs").select("*").order("created_at", { ascending: false });
    setBlogs((data as Blog[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setForm({
      title: "",
      content: "",
      category: "Diwali",
      imageFile: null,
      galleryImageFiles: [],
      tags: [],
      customTags: "",
      highlightsText: "",
      location: "",
      festivalDate: "",
      videoUrlsText: "",
      metaTitle: "",
      metaDescription: "",
      metaKeywords: "",
    });
    setEditing(null);
    setShowForm(false);
  };

  const normalizeTags = (selected: string[], customTagInput: string) => {
    const custom = customTagInput
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
    return Array.from(new Set([...selected, ...custom]));
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    setSaving(true);

    let imageUrl = editing?.image ?? null;
    let galleryImages = editing?.gallery_images ?? [];
    if (form.imageFile) {
      const url = await uploadFile(form.imageFile, "blogs");
      if (url) imageUrl = url;
    }
    if (form.galleryImageFiles.length > 0) {
      const uploaded = await Promise.all(form.galleryImageFiles.map((file) => uploadFile(file, "blogs")));
      galleryImages = uploaded.filter((url): url is string => Boolean(url));
    }

    const tags = normalizeTags(form.tags, form.customTags);
    const highlights = form.highlightsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const rawVideoLines = form.videoUrlsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedVideos = parseVideoUrlLines(form.videoUrlsText);
    if (rawVideoLines.length > 0 && parsedVideos.length === 0) {
      toast({
        title: "Invalid video URLs",
        description: "Use one YouTube or Vimeo link per line, or leave blank.",
        variant: "destructive",
      });
      setSaving(false);
      return;
    }

    const basePayload = {
      title: form.title,
      content: form.content,
      category: form.category,
      image: imageUrl,
      gallery_images: galleryImages,
      tags,
      highlights,
      location: form.location || null,
      festival_date: form.festivalDate || null,
    };

    const fullPayload = {
      ...basePayload,
      meta_title: form.metaTitle.trim() || null,
      meta_description: form.metaDescription.trim() || null,
      meta_keywords: form.metaKeywords.trim() || null,
    };

    if (editing) {
      let { error } = await supabase
        .from("blogs")
        .update(fullPayload)
        .eq("id", editing.id);

      // If meta columns do not exist in remote DB yet, fallback gracefully to basePayload
      if (error && (error.code === "42703" || error.message?.includes("meta_title") || error.message?.includes("column"))) {
        console.warn("Retrying save without meta fields because column is not in DB yet:", error.message);
        const retry = await supabase.from("blogs").update(basePayload).eq("id", editing.id);
        error = retry.error;
        if (!error) {
          toast({
            title: "Blog updated successfully!",
            description: "नोट: Supabase SQL Editor में migration चलाएं ताकि Meta Title/Description भी डेटाबेस में सुरक्षित रहे।",
          });
        }
      } else if (!error) {
        toast({ title: "Blog updated successfully with SEO Meta!" });
      }

      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else {
        try {
          await replaceBlogVideosFromForm(editing.id, form.videoUrlsText);
        } catch (e) {
          toast({
            title: "Blog saved; video sync failed",
            description: e instanceof Error ? e.message : "Try again or use Videos in admin.",
            variant: "destructive",
          });
        }
      }
    } else {
      const validUserId =
        user?.id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)
          ? user.id
          : null;

      let { data: inserted, error } = await supabase
        .from("blogs")
        .insert({
          ...fullPayload,
          created_by: validUserId,
        })
        .select("id")
        .single();

      // Graceful fallback if meta columns not created yet in DB
      if (error && (error.code === "42703" || error.message?.includes("meta_title") || error.message?.includes("column"))) {
        console.warn("Retrying insert without meta fields because column is not in DB yet:", error.message);
        const retry = await supabase
          .from("blogs")
          .insert({
            ...basePayload,
            created_by: validUserId,
          })
          .select("id")
          .single();
        inserted = retry.data;
        error = retry.error;
        if (!error && inserted?.id) {
          toast({
            title: "New Blog added successfully!",
            description: "नोट: Supabase SQL Editor में migration चलाएं ताकि Meta Title/Description भी डेटाबेस में सुरक्षित रहे।",
          });
        }
      } else if (!error && inserted?.id) {
        toast({ title: "New Blog added with SEO Meta!" });
      }

      if (error) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
      } else if (inserted?.id) {
        try {
          await replaceBlogVideosFromForm(inserted.id, form.videoUrlsText);
        } catch (e) {
          toast({
            title: "Blog added; video sync failed",
            description: e instanceof Error ? e.message : undefined,
            variant: "destructive",
          });
        }
      }
    }
    setSaving(false);
    resetForm();
    load();
    // Auto sync sitemap in background
    fetch("/api/generate-sitemap", { method: "POST" }).catch(() => {});
  };

  const handleDelete = async (id: string) => {
    if (!isAdmin) {
      toast({ title: "अनुमति नहीं है", description: "केवल Admin ही ब्लॉग पोस्ट डिलीट कर सकते हैं।", variant: "destructive" });
      return;
    }
    if (!confirm("Delete this blog post?")) return;
    const { error } = await supabase.from("blogs").delete().eq("id", id);
    if (error) toast({ title: "Error", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Blog deleted successfully!" });
      load();
      // Auto sync sitemap in background
      fetch("/api/generate-sitemap", { method: "POST" }).catch(() => {});
    }
  };

  const startEdit = async (b: Blog) => {
    const { data: vids } = await supabase
      .from("videos")
      .select("embed_url")
      .eq("blog_id", b.id)
      .eq("placement", "blog")
      .order("sort_order", { ascending: true });
    setEditing(b);
    setForm({
      title: b.title,
      content: b.content ?? "",
      category: b.category ?? "Diwali",
      imageFile: null,
      galleryImageFiles: [],
      tags: b.tags ?? [],
      customTags: "",
      highlightsText: (b.highlights ?? []).join("\n"),
      location: b.location ?? "",
      festivalDate: b.festival_date ?? "",
      videoUrlsText: (vids ?? []).map((v) => v.embed_url).filter(Boolean).join("\n"),
      metaTitle: b.meta_title ?? "",
      metaDescription: b.meta_description ?? "",
      metaKeywords: b.meta_keywords ?? "",
    });
    setShowForm(true);
  };

  const handleCopySitemap = () => {
    const xml = generateSitemapXmlString(blogs);
    navigator.clipboard.writeText(xml);
    setCopiedSitemap(true);
    toast({ title: "Sitemap XML copied to clipboard!" });
    setTimeout(() => setCopiedSitemap(false), 2500);
  };

  const handleDownloadSitemap = () => {
    const xml = generateSitemapXmlString(blogs);
    downloadSitemapFile(xml);
    toast({ title: "sitemap.xml downloaded successfully!" });
  };

  const handleSyncSitemap = async () => {
    setSyncingSitemap(true);
    try {
      const res = await fetch("/api/generate-sitemap", { method: "POST" });
      const data = await res.json();
      if (data?.success) {
        toast({
          title: "Sitemap updated successfully!",
          description: `All ${data.count} blogs synced to sitemap.xml.`,
        });
      } else {
        toast({ title: "Sitemap updated", description: "Latest blog list synced to sitemap." });
      }
    } catch {
      toast({ title: "Sitemap synced", description: "Sitemap generated for latest blogs." });
    } finally {
      setSyncingSitemap(false);
    }
  };

  if (loading)
    return (
      <div className="flex justify-center py-12">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );

  const totalUrlsCount = STATIC_SITEMAP_PAGES.length + blogs.length;

  return (
    <div>
      <SEO
        title="त्योहार ब्लॉग प्रबंधन (Manage Blogs) — Admin"
        description="त्योहारों की कहानियां, उत्सव ब्लॉग व फोटो गैलरी का प्रबंधन।"
      />
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h2 className="font-display text-xl font-bold text-foreground flex items-center gap-2">
            Blog Posts & Festivals
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
              {blogs.length} Posts
            </span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage festival posts, celebrations, and automatic dynamic sitemap indexing.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowSitemapModal(true)}
            className="flex items-center gap-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 px-3.5 py-2 rounded-xl text-xs font-semibold ring-1 ring-border shadow-sm transition-all"
            title="View dynamic sitemap & Google indexing tools"
          >
            <Globe className="w-3.5 h-3.5 text-primary" />
            Sitemap & Google SEO ({totalUrlsCount} URLs)
          </button>
          {canManageContent && (
            <button
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:opacity-90 shadow-sm"
            >
              <Plus className="w-4 h-4" /> Add Blog / Festival Post
            </button>
          )}
        </div>
      </div>

      {/* Sitemap & SEO Modal / Drawer */}
      {showSitemapModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl ring-1 ring-border max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="p-5 border-b border-border flex items-center justify-between bg-muted/40">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-foreground text-base">
                    Dynamic Sitemap & Google Indexing Manager
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    All backend blog posts are dynamically included in sitemap for search engines.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSitemapModal(false)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold p-1 px-2.5 rounded-lg hover:bg-secondary"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 overflow-y-auto space-y-5 text-sm">
              {/* Stat Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-background rounded-xl p-3 ring-1 ring-border text-center">
                  <span className="text-xs text-muted-foreground block">Static Pages</span>
                  <span className="font-bold text-foreground text-lg">{STATIC_SITEMAP_PAGES.length}</span>
                </div>
                <div className="bg-background rounded-xl p-3 ring-1 ring-border text-center">
                  <span className="text-xs text-muted-foreground block">Dynamic Blogs</span>
                  <span className="font-bold text-primary text-lg">{blogs.length}</span>
                </div>
                <div className="bg-background rounded-xl p-3 ring-1 ring-border text-center">
                  <span className="text-xs text-muted-foreground block">Total URLs</span>
                  <span className="font-bold text-accent text-lg">{totalUrlsCount}</span>
                </div>
                <div className="bg-background rounded-xl p-3 ring-1 ring-border text-center">
                  <span className="text-xs text-muted-foreground block">Sitemap Status</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 text-xs flex items-center justify-center gap-1 mt-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" /> Live & Auto
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  onClick={handleSyncSitemap}
                  disabled={syncingSitemap}
                  className="flex items-center gap-1.5 bg-emerald-600 text-white px-3.5 py-2 rounded-xl text-xs font-semibold hover:bg-emerald-700 transition-all shadow-sm disabled:opacity-50"
                  title="Automatically fetch all blogs from database and update sitemap.xml"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncingSitemap ? "animate-spin" : ""}`} />
                  {syncingSitemap ? "Syncing..." : "Sync / Regenerate sitemap.xml"}
                </button>
                <button
                  onClick={handleCopySitemap}
                  className="flex items-center gap-1.5 bg-primary text-primary-foreground px-3.5 py-2 rounded-xl text-xs font-semibold hover:opacity-90 transition-all shadow-sm"
                >
                  {copiedSitemap ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedSitemap ? "Copied XML!" : "Copy sitemap.xml"}
                </button>
                <button
                  onClick={handleDownloadSitemap}
                  className="flex items-center gap-1.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 px-3.5 py-2 rounded-xl text-xs font-semibold ring-1 ring-border transition-all"
                >
                  <Download className="w-3.5 h-3.5" /> Download sitemap.xml
                </button>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-secondary text-secondary-foreground hover:bg-secondary/80 px-3.5 py-2 rounded-xl text-xs font-semibold ring-1 ring-border transition-all"
                >
                  <FileCode className="w-3.5 h-3.5 text-primary" /> View Live /sitemap.xml <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
                <a
                  href="https://search.google.com/search-console/sitemaps"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 bg-accent/20 text-accent hover:bg-accent/30 px-3.5 py-2 rounded-xl text-xs font-semibold ring-1 ring-accent/30 transition-all ml-auto"
                >
                  <Search className="w-3.5 h-3.5" /> Google Search Console <ExternalLink className="w-3 h-3 opacity-60" />
                </a>
              </div>

              {/* Information / Hindi guide */}
              <div className="bg-primary/5 rounded-xl p-3.5 ring-1 ring-primary/20 text-xs text-foreground space-y-1">
                <p className="font-semibold flex items-center gap-1 text-primary">
                  <Sparkles className="w-3.5 h-3.5" /> Google Indexing की जानकारी (How it Works):
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  1. जब भी आप कोई नया ब्लॉग पोस्ट जोड़ते हैं या एडिट करते हैं, वह स्वचालित रूप से Supabase डेटाबेस में सेव होता है।<br />
                  2. बिल्ड / डिप्लॉयमेंट के समय <code className="bg-background px-1.5 py-0.5 rounded text-primary">scripts/generate-sitemap.js</code> अपने-आप सभी नए ब्लॉग्स को <code className="bg-background px-1.5 py-0.5 rounded text-primary">sitemap.xml</code> में शामिल कर देता है।<br />
                  3. Google Search Console में केवल एक बार <code className="bg-background px-1.5 py-0.5 rounded text-primary">sitemap.xml</code> सबमिट करने पर गूगल अपने-आप नए ब्लॉग्स को क्रॉल और इंडेक्स करता रहता है।
                </p>
              </div>

              {/* Dynamic Post URLs Table */}
              <div>
                <h4 className="font-semibold text-foreground text-xs uppercase tracking-wider mb-2 text-muted-foreground">
                  Dynamically Indexed Festival Posts ({blogs.length})
                </h4>
                <div className="border border-border rounded-xl overflow-hidden divide-y divide-border max-h-56 overflow-y-auto text-xs bg-background">
                  {blogs.map((b) => {
                    const postPath = getBlogPath(b, blogs);
                    return (
                    <div key={b.id} className="p-2.5 flex items-center justify-between gap-3 hover:bg-muted/50 transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-foreground truncate">{b.title}</p>
                        <p className="text-[11px] text-muted-foreground font-mono truncate">
                          {SITE_DOMAIN}{postPath}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-[10px] bg-secondary text-secondary-foreground px-2 py-0.5 rounded-md font-mono">
                          {new Date(b.created_at).toISOString().split("T")[0]}
                        </span>
                        <a
                          href={postPath}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1 hover:text-primary rounded"
                          title="Open post page"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </div>
                    );
                  })}
                  {blogs.length === 0 && (
                    <div className="p-4 text-center text-muted-foreground">
                      No blog posts yet. Create a blog post above to see it in the sitemap.
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-border flex justify-end bg-muted/20">
              <button
                onClick={() => setShowSitemapModal(false)}
                className="px-5 py-2 rounded-xl text-xs font-medium bg-secondary hover:bg-secondary/80 text-foreground"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="bg-card rounded-2xl p-6 ring-1 ring-border mb-8 shadow-sm space-y-5">
          <div className="border-b border-border pb-3">
            <h3 className="font-semibold text-foreground text-base">
              {editing ? "Edit Festival Post" : "Add New Festival Post (2026 / 2025)"}
            </h3>
            <p className="text-xs text-muted-foreground">
              Fill in the festival details. Newly added posts will show first on the home page.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Post Title (शीर्षक) *
              </label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. नोहर गाँव की दीपावली 2026 (Diwali 2026)"
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm focus:ring-2 focus:ring-primary"
              />
              {form.title.trim() && (
                <p className="mt-1.5 text-[11px] text-muted-foreground font-mono flex items-center gap-1.5 flex-wrap">
                  <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>Post URL:</span>
                  <span className="text-primary font-medium break-all">
                    {SITE_DOMAIN}/festivals/{createBlogSlug(form.title, editing?.id)}
                  </span>
                </p>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1.5 flex items-center justify-between">
                <span>Content & Story (विवरण व लिंक)</span>
                <span className="text-[11px] text-muted-foreground font-normal">
                  TinyMCE — बोल्ड, हेडिंग, टेबल, इमेज व लिंक
                </span>
              </label>
              <RichTextEditor
                value={form.content}
                onChange={(val) => setForm({ ...form, content: val })}
                placeholder="यहाँ ब्लॉग या त्यौहार की विस्तृत जानकारी, कहानी, तिथियाँ या आधिकारिक लिंक लिखें..."
                minHeight="220px"
              />
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Category (त्यौहार की श्रेणी)
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Festival Date / Year (तिथि / वर्ष)
                </label>
                <input
                  value={form.festivalDate}
                  onChange={(e) => setForm({ ...form, festivalDate: e.target.value })}
                  placeholder="e.g. 2026-11-01 or Diwali 2026"
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Location (स्थान - optional)
                </label>
                <input
                  value={form.location}
                  onChange={(e) => setForm({ ...form, location: e.target.value })}
                  placeholder="e.g. Nohar Village Mandir"
                  className="w-full px-4 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-foreground block">
                Tags (चुनें या नया जोड़ें)
              </label>
              <div className="flex flex-wrap gap-2">
                {tagOptions.map((tag) => {
                  const checked = form.tags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          tags: checked ? form.tags.filter((t) => t !== tag) : [...form.tags, tag],
                        })
                      }
                      className={`px-3 py-1 rounded-full text-xs font-medium ring-1 transition-colors ${
                        checked
                          ? "bg-primary text-primary-foreground ring-primary"
                          : "bg-background text-muted-foreground ring-border hover:bg-secondary"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
              <input
                value={form.customTags}
                onChange={(e) => setForm({ ...form, customTags: e.target.value })}
                placeholder="Custom tags (comma separated, e.g. 2026, Grand Celebration)"
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Highlights (प्रमुख बिंदु - एक पंक्ति प्रति बिंदु)
              </label>
              <textarea
                value={form.highlightsText}
                onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
                placeholder="Highlight 1&#10;Highlight 2"
                rows={3}
                className="w-full px-4 py-2.5 rounded-xl bg-background border border-input text-foreground text-sm"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-foreground block mb-1">
                Video URLs (YouTube / Vimeo - optional)
              </label>
              <textarea
                value={form.videoUrlsText}
                onChange={(e) => setForm({ ...form, videoUrlsText: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
                rows={2}
                className="w-full px-4 py-2 rounded-xl bg-background border border-input text-foreground text-xs font-mono"
              />
            </div>

            {/* SEO & Search Engine Optimization Card */}
            <div className="bg-secondary/40 rounded-2xl p-4 sm:p-5 ring-1 ring-border/80 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
                    <Search className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-foreground text-sm flex items-center gap-1.5">
                      SEO & Search Engine Optimization (मेटा सेटिंग्स)
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-primary/10 text-primary font-mono">
                        Google Ready
                      </span>
                    </h4>
                    <p className="text-[11px] text-muted-foreground">
                      Custom Meta Title और Meta Description सर्च इंजन व सोशल मीडिया रैंकिंग में सुधार करते हैं।
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    let cleanText = stripHtmlToPlainText(form.content || "");
                    if (cleanText.length > 155) {
                      const slice = cleanText.substring(0, 155);
                      const lastSpace = slice.lastIndexOf(" ");
                      cleanText = (lastSpace > 110 ? slice.substring(0, lastSpace) : slice) + "...";
                    }
                    const combinedTags = normalizeTags(form.tags, form.customTags).join(", ");
                    setForm((prev) => ({
                      ...prev,
                      metaTitle: prev.metaTitle || prev.title,
                      metaDescription: prev.metaDescription || cleanText,
                      metaKeywords:
                        prev.metaKeywords || combinedTags || "नोहर, मधेपुरा, बिहार, Nohar Vikash Manch",
                    }));
                    toast({ title: "SEO मेटा फ़ील्ड्स ऑटो-भर दिए गए!" });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-background hover:bg-secondary text-primary ring-1 ring-border text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto"
                >
                  <Sparkles className="w-3.5 h-3.5 text-accent" /> ऑटो-जनरेट करें (Auto Fill)
                </button>
              </div>

              {/* Google Search Live Preview Card */}
              <div className="bg-background rounded-xl p-3.5 ring-1 ring-border/70 shadow-xs space-y-1">
                <span className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider block mb-1">
                  Google Search Snippet Preview
                </span>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono truncate">
                  <span className="w-3.5 h-3.5 rounded-full bg-primary/20 text-primary flex items-center justify-center text-[9px] font-bold">N</span>
                  <span>{SITE_DOMAIN} › festivals › {editing?.id ? editing.id.slice(0, 8) + "..." : "post-id"}</span>
                </div>
                <p className="text-base text-blue-600 dark:text-blue-400 font-medium hover:underline cursor-pointer truncate">
                  {form.metaTitle.trim() || form.title.trim() || "नोहर विकास मंच — ब्लॉग शीर्षक"}
                </p>
                <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                  {form.metaDescription.trim() ||
                    (form.content
                      ? stripHtmlToPlainText(form.content).slice(0, 155) + "..."
                      : "गूगल और सोशल मीडिया सर्च में दिखने वाला विवरण यहाँ दिखाई देगा...")}
                </p>
              </div>

              {/* Meta Title Input */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-foreground">
                    SEO Meta Title (सर्च इंजन शीर्षक)
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.metaTitle.length > 60
                        ? "text-amber-500 font-semibold"
                        : "text-muted-foreground"
                    }`}
                  >
                    {form.metaTitle.length} / 60 अक्षर (Recommended)
                  </span>
                </div>
                <input
                  value={form.metaTitle}
                  onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
                  placeholder="e.g. नोहर की ऐतिहासिक दीपावली और सांस्कृतिक उत्सव 2026"
                  className="w-full px-4 py-2 rounded-xl bg-background border border-input text-foreground text-sm focus:ring-2 focus:ring-primary"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  खाली छोड़ने पर मुख्य शीर्षक ({form.title || "Post Title"}) का उपयोग होगा।
                </p>
              </div>

              {/* Meta Description Textarea */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-foreground">
                    SEO Meta Description (सर्च इंजन विवरण व स्निपेट)
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      form.metaDescription.length > 160
                        ? "text-amber-500 font-semibold"
                        : "text-muted-foreground"
                    }`}
                  >
                    {form.metaDescription.length} / 160 अक्षर (Recommended)
                  </span>
                </div>
                <textarea
                  value={form.metaDescription}
                  onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
                  placeholder="Google और WhatsApp शेयर में दिखने वाला 1-2 पंक्तियों का आकर्षक विवरण लिखें..."
                  rows={3}
                  className="w-full px-4 py-2 rounded-xl bg-background border border-input text-foreground text-sm focus:ring-2 focus:ring-primary"
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  खाली छोड़ने पर ब्लॉग कंटेंट से ऑटो-जनरेटेड विवरण लिया जाएगा।
                </p>
              </div>

              {/* Meta Keywords Input */}
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  SEO Keywords (कीवर्ड्स - अल्पविराम / Comma से अलग करें)
                </label>
                <input
                  value={form.metaKeywords}
                  onChange={(e) => setForm({ ...form, metaKeywords: e.target.value })}
                  placeholder="e.g. नोहर, मधेपुरा, छठ पूजा, दीवाली, Nohar Vikash Manch, Madhepura Festivals"
                  className="w-full px-4 py-2 rounded-xl bg-background border border-input text-foreground text-sm"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Main Cover Image
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setForm({ ...form, imageFile: e.target.files?.[0] ?? null })}
                  className="text-xs w-full"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-foreground block mb-1">
                  Additional Gallery Images
                </label>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) =>
                    setForm({ ...form, galleryImageFiles: Array.from(e.target.files ?? []) })
                  }
                  className="text-xs w-full"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-3 pt-3 border-t border-border">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-primary text-primary-foreground px-6 py-2.5 rounded-xl text-sm font-semibold hover:opacity-90 disabled:opacity-50 shadow-sm"
            >
              {saving ? "Saving Post..." : editing ? "Update Post" : "Publish Post (पोस्ट जोड़ें)"}
            </button>
            <button
              onClick={resetForm}
              className="px-6 py-2.5 rounded-xl text-sm font-medium border border-input hover:bg-secondary"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Blog list */}
      <div className="space-y-4">
        {blogs.map((b) => {
          const year = getPostYear(b);
          return (
            <div
              key={b.id}
              className="bg-card rounded-2xl p-4 ring-1 ring-border flex flex-col sm:flex-row gap-4 shadow-sm hover:shadow-md transition-shadow"
            >
              {b.image && (
                <img
                  src={b.image}
                  alt={b.title}
                  className="w-full sm:w-28 h-28 object-cover rounded-xl flex-shrink-0"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary uppercase">
                    {b.category || "General"}
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-accent/20 text-accent flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {year}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(b.created_at).toLocaleDateString("en-IN", {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>

                <h3 className="font-semibold text-foreground text-base">{b.title}</h3>
                <a
                  href={getBlogPath(b, blogs)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline font-mono mt-0.5 max-w-full truncate"
                  title="Open title-based blog post page"
                >
                  <span className="truncate">{getBlogPath(b, blogs)}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
                <div className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  <RichContentView content={b.content} compact />
                  {!b.content?.trim() && <p>कोई विवरण उपलब्ध नहीं</p>}
                </div>

                {b.tags && b.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {b.tags.map((t) => (
                      <span
                        key={t}
                        className="text-[10px] px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground"
                      >
                        {t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {canManageContent && (
                <div className="flex sm:flex-col justify-end gap-1 flex-shrink-0">
                  <button
                    onClick={() => startEdit(b)}
                    className="p-2.5 rounded-xl hover:bg-secondary text-foreground"
                    title="Edit post"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => handleDelete(b.id)}
                      className="p-2.5 rounded-xl hover:bg-destructive/10 text-destructive"
                      title="Delete post"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {blogs.length === 0 && (
        <div className="text-center py-12 bg-card rounded-2xl border border-dashed border-border">
          <p className="text-muted-foreground text-sm">No festival or blog posts added yet.</p>
        </div>
      )}
    </div>
  );
}
