'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  AlertCircle,
  Bold,
  CheckCircle2,
  Code,
  Code2,
  Columns2,
  Eye,
  Heading2,
  Heading3,
  Image as ImageIcon,
  Italic,
  Keyboard,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  Pencil,
  Plus,
  Quote,
  RotateCcw,
  Save,
  Send,
  X,
} from 'lucide-react';
import type { AdminPost } from '@/lib/admin-posts';
import type { PostContentFormat } from '@hco/shared';
import { slugify, calculateReadingTime } from '@/lib/utils';
import { ArticleContent } from '@/components/blog/article-content';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

type Notice = { kind: 'success' | 'error'; text: string } | null;
type PostStatus = 'draft' | 'published';
type ViewMode = 'write' | 'preview' | 'split';

interface PostFormProps {
  mode: 'create' | 'edit';
  postId?: string;
  initial?: AdminPost;
  categories: { id: string; name: string }[];
  tags: { id: string; name: string }[];
}

/** Everything we persist locally so an accidental refresh never loses a draft. */
interface DraftSnapshot {
  title: string;
  slug: string;
  slugTouched: boolean;
  description: string;
  content: string;
  contentFormat: PostContentFormat;
  coverImageUrl: string;
  categoryId: string;
  tagIds: string[];
  featured: boolean;
  trending: boolean;
  seoTitle: string;
  seoDescription: string;
  status: PostStatus;
  readingTimeInput: string;
  savedAt: string;
}

const AUTOSAVE_DEBOUNCE_MS = 700;

const FORMAT_LABELS: Record<PostContentFormat, string> = {
  text: 'plain text',
  html: 'HTML document',
  markdown: 'Markdown',
};

const FORMAT_HINTS: Record<PostContentFormat, string> = {
  text: 'Line breaks are preserved and the text is escaped — nothing is interpreted as markup.',
  markdown: 'Headings, lists, code blocks, links, images and tables.',
  html: 'Full HTML and CSS documents are supported. Rendered in a sandboxed frame with the same article typography as Markdown and plain text.',
};

export function PostForm({ mode, postId, initial, categories, tags }: PostFormProps) {
  const router = useRouter();

  const [title, setTitle] = useState(initial?.title ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(initial));
  const [description, setDescription] = useState(initial?.description ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [contentFormat, setContentFormat] = useState<PostContentFormat>(
    initial?.contentFormat ?? 'markdown'
  );
  const [coverImageUrl, setCoverImageUrl] = useState(initial?.coverImageUrl ?? '');
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '');
  const [tagIds, setTagIds] = useState<string[]>(initial?.tagIds ?? []);
  const [featured, setFeatured] = useState(initial?.featured ?? false);
  const [trending, setTrending] = useState(initial?.trending ?? false);
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? '');
  const [seoDescription, setSeoDescription] = useState(initial?.seoDescription ?? '');
  const [status, setStatus] = useState<PostStatus>(initial?.status ?? 'draft');
  const [readingTimeInput, setReadingTimeInput] = useState(
    initial?.readingTime ? String(initial.readingTime) : ''
  );

  const [viewMode, setViewMode] = useState<ViewMode>('write');
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const [pendingDraft, setPendingDraft] = useState<DraftSnapshot | null>(null);
  const [invalidFields, setInvalidFields] = useState<string[]>([]);

  // Taxonomy options are seeded from the server and extended in place when the
  // author creates a category or tag without leaving the editor.
  const [categoryOptions, setCategoryOptions] = useState(categories);
  const [tagOptions, setTagOptions] = useState(tags);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [taxonomyBusy, setTaxonomyBusy] = useState<'category' | 'tag' | null>(null);
  const [taxonomyNotice, setTaxonomyNotice] = useState<Notice>(null);

  const titleRef = useRef<HTMLInputElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);
  const submittingRef = useRef(false);
  const hydratedRef = useRef(false);
  const pendingSelectionRef = useRef<{ start: number; end: number } | null>(null);
  // Frozen at mount so the draft-restore and dirty checks below can compare
  // against the server values without depending on the (unstable) props object.
  const baselineRef = useRef({
    title: initial?.title ?? '',
    slug: initial?.slug ?? '',
    description: initial?.description ?? '',
    content: initial?.content ?? '',
    contentFormat: initial?.contentFormat ?? ('markdown' as PostContentFormat),
    coverImageUrl: initial?.coverImageUrl ?? '',
    categoryId: initial?.categoryId ?? '',
    tagIds: (initial?.tagIds ?? []).join(','),
    featured: initial?.featured ?? false,
    trending: initial?.trending ?? false,
    seoTitle: initial?.seoTitle ?? '',
    seoDescription: initial?.seoDescription ?? '',
    status: initial?.status ?? ('draft' as PostStatus),
    readingTimeInput: initial?.readingTime ? String(initial.readingTime) : '',
  });

  const draftKey = `hco:admin-draft:${mode}:${postId ?? 'new'}`;

  // ---- Derived: length + reading time ------------------------------------
  const wordCount = useMemo(
    () => content.trim().split(/\s+/).filter(Boolean).length,
    [content]
  );
  const autoReadingTime = useMemo(() => calculateReadingTime(content), [content]);
  const readingTimeLabel =
    readingTimeInput.trim() === ''
      ? `${autoReadingTime} min (auto)`
      : `${readingTimeInput.trim()} min`;

  // ---- Local draft autosave ---------------------------------------------
  // Read any stored draft once, then start writing. The `hydratedRef` gate
  // keeps the first autosave from clobbering the very draft we just offered to
  // restore.
  useEffect(() => {
    const baseline = baselineRef.current;
    try {
      const raw = window.localStorage.getItem(draftKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DraftSnapshot;
        const differs =
          parsed.title !== baseline.title ||
          parsed.content !== baseline.content ||
          parsed.description !== baseline.description;
        if (differs) setPendingDraft(parsed);
      }
    } catch {
      // Corrupt or unavailable storage — start fresh rather than failing.
    }
    hydratedRef.current = true;
  }, [draftKey]);

  useEffect(() => {
    if (!hydratedRef.current || pendingDraft) return;

    const timer = window.setTimeout(() => {
      const snapshot: DraftSnapshot = {
        title,
        slug,
        slugTouched,
        description,
        content,
        contentFormat,
        coverImageUrl,
        categoryId,
        tagIds,
        featured,
        trending,
        seoTitle,
        seoDescription,
        status,
        readingTimeInput,
        savedAt: new Date().toISOString(),
      };
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(snapshot));
        setDraftSavedAt(new Date());
      } catch {
        // Storage full or blocked — autosave is best-effort by design.
      }
    }, AUTOSAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [
    draftKey,
    pendingDraft,
    title,
    slug,
    slugTouched,
    description,
    content,
    contentFormat,
    coverImageUrl,
    categoryId,
    tagIds,
    featured,
    trending,
    seoTitle,
    seoDescription,
    status,
    readingTimeInput,
  ]);

  // Warn before leaving, but only when something actually differs from what the
  // server already has — otherwise every reload would prompt for no reason.
  const isDirty = useMemo(() => {
    const b = baselineRef.current;
    return (
      title !== b.title ||
      slug !== b.slug ||
      description !== b.description ||
      content !== b.content ||
      contentFormat !== b.contentFormat ||
      coverImageUrl !== b.coverImageUrl ||
      categoryId !== b.categoryId ||
      tagIds.join(',') !== b.tagIds ||
      featured !== b.featured ||
      trending !== b.trending ||
      seoTitle !== b.seoTitle ||
      seoDescription !== b.seoDescription ||
      status !== b.status ||
      readingTimeInput !== b.readingTimeInput
    );
  }, [
    title,
    slug,
    description,
    content,
    contentFormat,
    coverImageUrl,
    categoryId,
    tagIds,
    featured,
    trending,
    seoTitle,
    seoDescription,
    status,
    readingTimeInput,
  ]);

  useEffect(() => {
    if (!isDirty || isSaving) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty, isSaving]);

  const applyDraft = (snapshot: DraftSnapshot) => {
    setTitle(snapshot.title);
    setSlug(snapshot.slug);
    setSlugTouched(snapshot.slugTouched);
    setDescription(snapshot.description);
    setContent(snapshot.content);
    setContentFormat(snapshot.contentFormat ?? 'markdown');
    setCoverImageUrl(snapshot.coverImageUrl);
    setCategoryId(snapshot.categoryId);
    setTagIds(snapshot.tagIds ?? []);
    setFeatured(snapshot.featured);
    setTrending(snapshot.trending);
    setSeoTitle(snapshot.seoTitle);
    setSeoDescription(snapshot.seoDescription);
    setStatus(snapshot.status);
    setReadingTimeInput(snapshot.readingTimeInput);
    setPendingDraft(null);
  };

  const discardDraft = () => {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // ignore
    }
    setPendingDraft(null);
  };

  // ---- Markdown formatting helpers ---------------------------------------
  // Selection is restored in a layout effect because the textarea is
  // controlled: the new value only exists after React commits the re-render.
  useEffect(() => {
    const el = contentRef.current;
    const sel = pendingSelectionRef.current;
    if (!el || !sel) return;
    el.focus();
    el.setSelectionRange(sel.start, sel.end);
    pendingSelectionRef.current = null;
  }, [content]);

  const replaceSelection = (nextValue: string, selectionStart: number, selectionEnd: number) => {
    pendingSelectionRef.current = { start: selectionStart, end: selectionEnd };
    setContent(nextValue);
    setViewMode((current) => (current === 'preview' ? 'write' : current));
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    replaceSelection(next, start + before.length, start + before.length + selected.length);
  };

  const prefixLines = (prefix: string) => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    const nextBreak = content.indexOf('\n', end);
    const lineEnd = nextBreak === -1 ? content.length : nextBreak;
    const block = content.slice(lineStart, lineEnd);
    const nextBlock = block
      .split('\n')
      .map((line) => `${prefix}${line}`)
      .join('\n');
    const next = content.slice(0, lineStart) + nextBlock + content.slice(lineEnd);
    replaceSelection(next, lineStart, lineStart + nextBlock.length);
  };

  const wrapCodeBlock = () => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || 'code goes here';
    const lead = start === 0 || content[start - 1] === '\n' ? '' : '\n';
    const before = `${lead}\`\`\`\n`;
    const after = '\n```\n';
    const next = content.slice(0, start) + before + selected + after + content.slice(end);
    replaceSelection(next, start + before.length, start + before.length + selected.length);
  };

  const insertDivider = () => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lead = start === 0 || content[start - 1] === '\n' ? '' : '\n';
    const snippet = `${lead}---\n\n`;
    const next = content.slice(0, start) + snippet + content.slice(el.selectionEnd);
    replaceSelection(next, start + snippet.length, start + snippet.length);
  };

  const insertSnippet = (template: (label: string) => string, placeholder: string) => {
    const el = contentRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const label = content.slice(start, end) || placeholder;
    const snippet = template(label);
    const next = content.slice(0, start) + snippet + content.slice(end);
    // Put the caret inside the empty target, e.g. the https:// of a link.
    const caret = snippet.indexOf('https://');
    const caretAt = caret === -1 ? start + snippet.length : start + caret + 'https://'.length;
    replaceSelection(next, caretAt, caretAt);
  };

  const handleEditorKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const mod = event.metaKey || event.ctrlKey;
    if (!mod) return;

    const key = event.key.toLowerCase();
    if (key === 'b') {
      event.preventDefault();
      wrapSelection('**', '**', 'bold text');
    } else if (key === 'i') {
      event.preventDefault();
      wrapSelection('*', '*', 'italic text');
    } else if (key === 'k') {
      event.preventDefault();
      insertSnippet((label) => `[${label}](https://)`, 'link text');
    } else if (key === 'e') {
      event.preventDefault();
      wrapSelection('`', '`', 'code');
    }
  };

  const toggleTag = (id: string) => {
    setTagIds((current) =>
      current.includes(id) ? current.filter((t) => t !== id) : [...current, id]
    );
  };

  /** Create a category from inside the editor and select it immediately. */
  const createCategoryInline = async () => {
    const name = newCategoryName.trim();
    if (!name || taxonomyBusy) return;
    setTaxonomyBusy('category');
    setTaxonomyNotice(null);
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, slug: slugify(name) }),
      });
      const json = (await res.json().catch(() => null)) as
        | { category?: { id: string; name: string }; error?: string }
        | null;
      if (!res.ok || !json?.category) {
        setTaxonomyNotice({
          kind: 'error',
          text: json?.error ?? 'Could not create the category.',
        });
        return;
      }
      const created = json.category;
      setCategoryOptions((prev) =>
        [...prev, { id: created.id, name: created.name }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setCategoryId(created.id);
      clearInvalid('category');
      setNewCategoryName('');
      setTaxonomyNotice({ kind: 'success', text: `Category “${created.name}” added.` });
    } catch {
      setTaxonomyNotice({ kind: 'error', text: 'Could not create the category.' });
    } finally {
      setTaxonomyBusy(null);
    }
  };

  /** Create a tag from inside the editor and attach it to this post. */
  const createTagInline = async () => {
    const name = newTagName.trim();
    if (!name || taxonomyBusy) return;
    setTaxonomyBusy('tag');
    setTaxonomyNotice(null);
    try {
      const res = await fetch('/api/admin/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, slug: slugify(name) }),
      });
      const json = (await res.json().catch(() => null)) as
        | { tag?: { id: string; name: string }; error?: string }
        | null;
      if (!res.ok || !json?.tag) {
        setTaxonomyNotice({ kind: 'error', text: json?.error ?? 'Could not create the tag.' });
        return;
      }
      const created = json.tag;
      setTagOptions((prev) =>
        [...prev, { id: created.id, name: created.name }].sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      );
      setTagIds((prev) => [...prev, created.id]);
      setNewTagName('');
      setTaxonomyNotice({ kind: 'success', text: `Tag “${created.name}” added.` });
    } catch {
      setTaxonomyNotice({ kind: 'error', text: 'Could not create the tag.' });
    } finally {
      setTaxonomyBusy(null);
    }
  };

  const clearInvalid = (key: string) => {
    setInvalidFields((current) =>
      current.includes(key) ? current.filter((k) => k !== key) : current
    );
  };

  /** Scroll to and focus a required field the author still has to fill in. */
  const jumpTo = (key: 'title' | 'category' | 'content') => {
    if (key === 'content') {
      setViewMode((current) => (current === 'preview' ? 'write' : current));
    }
    window.requestAnimationFrame(() => {
      const el =
        key === 'title'
          ? titleRef.current
          : key === 'category'
            ? categoryRef.current
            : contentRef.current;
      el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el?.focus({ preventScroll: true });
    });
  };

  const handleTitleChange = (value: string) => {
    setTitle(value);
    clearInvalid('title');
    if (!slugTouched) setSlug(slugify(value));
  };

  // ---- Save --------------------------------------------------------------
  const save = async (nextStatus: PostStatus) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    // The Save/Publish buttons are type="button" (so they submit on mobile
    // without fighting native validation), which means the browser's own
    // required-field check never runs for them. Validate here, then take the
    // author to the first field that still needs attention instead of only
    // printing a message next to the button they just pressed.
    const missing: { key: 'title' | 'category' | 'content'; label: string }[] = [];
    if (!title.trim()) missing.push({ key: 'title', label: 'Title' });
    if (!categoryId) missing.push({ key: 'category', label: 'Category' });
    if (!content.trim()) missing.push({ key: 'content', label: 'Content' });

    if (missing.length > 0) {
      setInvalidFields(missing.map((m) => m.key));
      setNotice({
        kind: 'error',
        text: `Still needed: ${missing.map((m) => m.label).join(', ')}.`,
      });
      jumpTo(missing[0].key);
      // Release the in-flight guard: otherwise the first validation failure
      // (e.g. no category selected yet) would block every later Publish click
      // for the rest of the page's life.
      submittingRef.current = false;
      return;
    }
    setInvalidFields([]);

    setStatus(nextStatus);
    setIsSaving(true);
    setNotice(null);

    const payload: Record<string, unknown> = {
      title,
      description,
      content,
      contentFormat,
      categoryId,
      tagIds,
      featured,
      trending,
      status: nextStatus,
    };
    // slug/URL/SEO fields are optional — omit empty strings entirely.
    if (slug.trim()) payload.slug = slug.trim();
    if (coverImageUrl.trim()) payload.coverImageUrl = coverImageUrl.trim();
    if (seoTitle.trim()) payload.seoTitle = seoTitle.trim();
    if (seoDescription.trim()) payload.seoDescription = seoDescription.trim();
    const parsedReadingTime = Number(readingTimeInput);
    if (readingTimeInput.trim() !== '' && Number.isInteger(parsedReadingTime)) {
      payload.readingTime = parsedReadingTime;
    }

    try {
      const endpoint =
        mode === 'edit' ? `/api/admin/posts/${postId}` : '/api/admin/posts';
      const res = await fetch(endpoint, {
        method: mode === 'edit' ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setNotice({
          kind: 'error',
          text: body?.error ?? 'Could not save the post. Please try again.',
        });
        return;
      }

      // The server owns the post now — drop the local draft so a stale copy
      // can never be offered for restore.
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // ignore
      }

      setNotice({
        kind: 'success',
        text: nextStatus === 'published' ? 'Post published.' : 'Draft saved.',
      });
      router.push('/admin/posts');
      router.refresh();
    } catch {
      setNotice({ kind: 'error', text: 'Network error while saving. Please try again.' });
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void save(status);
  };

  const inputClasses =
    'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60';

  const toolbarButton =
    'inline-flex items-center justify-center h-8 w-8 rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors disabled:opacity-50';

  const editorPane = (visible: boolean) => (
    <div className={visible ? '' : 'hidden'}>
      <textarea
        ref={contentRef}
        id="post-content"
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          clearInvalid('content');
        }}
        onKeyDown={handleEditorKeyDown}
        rows={22}
        placeholder={
          contentFormat === 'html'
            ? '<h2>Getting started</h2>\n<p>Write your article in HTML — a full document with its own <style> block works too.</p>'
            : contentFormat === 'text'
              ? 'Write your article as plain text. Leave a blank line to start a new paragraph.'
              : '## Getting started\n\nWrite your article in Markdown — use the toolbar above or the Ctrl/⌘ shortcuts.'
        }
        className={`${inputClasses} font-mono resize-y leading-relaxed`}
      />
    </div>
  );

  const previewPane = (
    <div className="min-h-[8rem] rounded-md border border-border bg-background/50 px-4 py-2 overflow-x-auto">
      {content.trim() ? (
        <ArticleContent content={content} format={contentFormat} />
      ) : (
        <p className="text-sm text-muted-foreground py-4">
          Nothing to preview yet — start writing to see the formatted article.
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-6 pb-24">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">
            {mode === 'edit' ? 'Edit Post' : 'New Post'}
          </h1>
          <p className="text-muted-foreground mt-1">
            {status === 'published'
              ? 'This article is live on the blog.'
              : 'Drafts stay private until you publish.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" type="button" asChild>
            <Link href="/admin/posts">Cancel</Link>
          </Button>
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            disabled={isSaving}
            onClick={() => void save('draft')}
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Save Draft
          </Button>
          <Button
            type="button"
            className="gap-2"
            disabled={isSaving}
            onClick={() => void save('published')}
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
            {isSaving ? 'Saving…' : 'Publish'}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" aria-label="Required fields">
        {(
          [
            { key: 'title' as const, label: 'Title', done: Boolean(title.trim()) },
            { key: 'category' as const, label: 'Category', done: Boolean(categoryId) },
            { key: 'content' as const, label: 'Content', done: Boolean(content.trim()) },
          ]
        ).map(({ key, label, done }) => (
          <button
            key={key}
            type="button"
            onClick={() => jumpTo(key)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              done
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-destructive/40 bg-destructive/10 text-destructive'
            }`}
          >
            {done ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3 w-3" aria-hidden="true" />
            )}
            {label}
          </button>
        ))}
        <span className="text-xs text-muted-foreground">
          — tap a red one to jump to it
        </span>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 p-3 rounded-md text-sm ${
            notice.kind === 'success'
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-500'
              : 'bg-destructive/10 border border-destructive/20 text-destructive'
          }`}
          role="alert"
        >
          {notice.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
          )}
          {notice.text}
        </div>
      )}

      {pendingDraft && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-md text-sm bg-primary/10 border border-primary/25 text-foreground">
          <span className="flex items-center gap-2 flex-1">
            <RotateCcw className="h-4 w-4 flex-shrink-0 text-primary" aria-hidden="true" />
            An unsaved draft from this browser was found
            {pendingDraft.savedAt
              ? ` (${new Date(pendingDraft.savedAt).toLocaleString()})`
              : ''}
            . Restore it?
          </span>
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" onClick={() => applyDraft(pendingDraft)}>
              Restore
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={discardDraft}>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Discard
            </Button>
          </div>
        </div>
      )}

      {!pendingDraft && draftSavedAt && (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          Draft autosaved locally at {draftSavedAt.toLocaleTimeString()}
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Article</CardTitle>
          <CardDescription>Core content shown on the blog.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label htmlFor="post-title" className="block text-sm font-medium mb-1">
              Title <span className="text-destructive">*</span>
            </label>
            <Input
              ref={titleRef}
              id="post-title"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              maxLength={200}
              placeholder="e.g. Securing WebSockets in Production"
              required
              aria-invalid={invalidFields.includes('title')}
              className={
                invalidFields.includes('title')
                  ? 'border-destructive ring-2 ring-destructive'
                  : undefined
              }
            />
            <p className="text-xs text-muted-foreground mt-1">{title.length}/200 characters</p>
          </div>

          <div>
            <label htmlFor="post-slug" className="block text-sm font-medium mb-1">
              Slug
            </label>
            <Input
              id="post-slug"
              value={slug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value);
              }}
              maxLength={160}
              placeholder="auto-generated from the title"
              className="font-mono"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Article link:{' '}
              <span className="font-mono text-foreground">
                /blog/{slug || 'auto-generated'}
              </span>
            </p>
          </div>

          <div>
            <label htmlFor="post-description" className="block text-sm font-medium mb-1">
              Description
            </label>
            <textarea
              id="post-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={600}
              rows={3}
              placeholder="Short excerpt shown on cards and in search results"
              className={`${inputClasses} resize-y`}
            />
            <p className="text-xs text-muted-foreground mt-1">
              {description.length}/600 characters
            </p>
          </div>

          <div>
            <label htmlFor="post-cover" className="block text-sm font-medium mb-1">
              Cover Image URL
            </label>
            <Input
              id="post-cover"
              type="url"
              value={coverImageUrl}
              onChange={(e) => setCoverImageUrl(e.target.value)}
              placeholder="https://… (optional)"
            />
          </div>
        </CardContent>
      </Card>

      {/* Category deliberately sits ABOVE the tall Markdown editor. With the
          sticky Save/Publish bar always on screen, a required field buried
          below a 22-row textarea was easy to never see — which is exactly how
          posts got stuck on "Please fill in the category before saving." */}
      <Card>
        <CardHeader>
          <CardTitle>Category &amp; Tags</CardTitle>
          <CardDescription>What the article is filed under.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <label htmlFor="post-category" className="block text-sm font-medium mb-1">
              Category <span className="text-destructive">*</span>
            </label>
            <select
              ref={categoryRef}
              id="post-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                clearInvalid('category');
              }}
              required
              aria-invalid={invalidFields.includes('category')}
              aria-describedby="post-category-hint"
              className={`flex h-10 w-full rounded-md border bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                invalidFields.includes('category')
                  ? 'border-destructive ring-2 ring-destructive'
                  : 'border-input'
              }`}
            >
              <option value="" disabled>
                Select a category…
              </option>
              {categoryOptions.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <p id="post-category-hint" className="text-xs text-muted-foreground mt-1">
              {categoryOptions.length === 0
                ? 'No categories exist yet — add one below before you can publish.'
                : 'Required. Shown on the article and used for browsing.'}
            </p>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                maxLength={60}
                placeholder="New category name"
                aria-label="New category name"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void createCategoryInline();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0 gap-2"
                disabled={!newCategoryName.trim() || taxonomyBusy !== null}
                onClick={() => void createCategoryInline()}
              >
                {taxonomyBusy === 'category' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Add category
              </Button>
              <Button type="button" variant="ghost" size="sm" asChild>
                <Link href="/admin/categories" target="_blank">
                  Edit categories
                </Link>
              </Button>
            </div>
          </div>

          <fieldset>
            <legend className="block text-sm font-medium mb-2">
              Tags{' '}
              <span className="text-muted-foreground font-normal">
                ({tagIds.length} selected)
              </span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {tagOptions.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No tags yet — create one below.
                </p>
              )}
              {tagOptions.map((tag) => {
                const checked = tagIds.includes(tag.id);
                return (
                  <label
                    key={tag.id}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm cursor-pointer transition-colors ${
                      checked
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border bg-card hover:border-primary/50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTag(tag.id)}
                      className="sr-only"
                    />
                    {tag.name}
                  </label>
                );
              })}
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                maxLength={40}
                placeholder="New tag name"
                aria-label="New tag name"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void createTagInline();
                  }
                }}
              />
              <Button
                type="button"
                variant="outline"
                className="shrink-0 gap-2"
                disabled={!newTagName.trim() || taxonomyBusy !== null}
                onClick={() => void createTagInline()}
              >
                {taxonomyBusy === 'tag' ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="h-4 w-4" aria-hidden="true" />
                )}
                Add tag
              </Button>
              <Button type="button" variant="ghost" size="sm" asChild>
                <Link href="/admin/tags" target="_blank">
                  Rename or delete tags
                </Link>
              </Button>
            </div>
          </fieldset>

          {taxonomyNotice && (
            <p
              className={`flex items-center gap-2 text-sm ${
                taxonomyNotice.kind === 'success' ? 'text-emerald-500' : 'text-destructive'
              }`}
              role="alert"
            >
              {taxonomyNotice.kind === 'success' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              {taxonomyNotice.text}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>
                Content <span className="text-destructive">*</span>
              </CardTitle>
              <CardDescription>
                {FORMAT_LABELS[contentFormat]} · {wordCount} words · {readingTimeLabel} read
              </CardDescription>
            </div>
            <div
              className="inline-flex rounded-md border border-border p-0.5"
              role="group"
              aria-label="Editor view"
            >
              {(
                [
                  { id: 'write' as ViewMode, label: 'Write', icon: Pencil },
                  { id: 'preview' as ViewMode, label: 'Preview', icon: Eye },
                  { id: 'split' as ViewMode, label: 'Split', icon: Columns2 },
                ] satisfies { id: ViewMode; label: string; icon: typeof Eye }[]
              ).map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setViewMode(id)}
                  aria-pressed={viewMode === id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                    viewMode === id
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <label htmlFor="post-format" className="block text-sm font-medium mb-1">
              Format
            </label>
            <select
              id="post-format"
              value={contentFormat}
              onChange={(e) => setContentFormat(e.target.value as PostContentFormat)}
              className="flex h-10 w-full sm:w-64 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="text">Plain text</option>
              <option value="markdown">Markdown</option>
              <option value="html">HTML (full document)</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              {FORMAT_HINTS[contentFormat]}
            </p>
          </div>

          {viewMode !== 'preview' && contentFormat === 'markdown' && (
            <div
              className="flex flex-wrap items-center gap-0.5 rounded-md border border-border bg-muted/30 p-1"
              role="toolbar"
              aria-label="Markdown formatting"
            >
              <button
                type="button"
                className={toolbarButton}
                title="Bold (Ctrl+B)"
                aria-label="Bold"
                onClick={() => wrapSelection('**', '**', 'bold text')}
              >
                <Bold className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Italic (Ctrl+I)"
                aria-label="Italic"
                onClick={() => wrapSelection('*', '*', 'italic text')}
              >
                <Italic className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                className={toolbarButton}
                title="Heading"
                aria-label="Heading level 2"
                onClick={() => prefixLines('## ')}
              >
                <Heading2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Subheading"
                aria-label="Heading level 3"
                onClick={() => prefixLines('### ')}
              >
                <Heading3 className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                className={toolbarButton}
                title="Bullet list"
                aria-label="Bullet list"
                onClick={() => prefixLines('- ')}
              >
                <List className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Numbered list"
                aria-label="Numbered list"
                onClick={() => prefixLines('1. ')}
              >
                <ListOrdered className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Quote"
                aria-label="Blockquote"
                onClick={() => prefixLines('> ')}
              >
                <Quote className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                className={toolbarButton}
                title="Inline code (Ctrl+E)"
                aria-label="Inline code"
                onClick={() => wrapSelection('`', '`', 'code')}
              >
                <Code className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Code block"
                aria-label="Code block"
                onClick={wrapCodeBlock}
              >
                <Code2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />
              <button
                type="button"
                className={toolbarButton}
                title="Link (Ctrl+K)"
                aria-label="Insert link"
                onClick={() => insertSnippet((label) => `[${label}](https://)`, 'link text')}
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Image"
                aria-label="Insert image"
                onClick={() =>
                  insertSnippet((label) => `![${label}](https://)`, 'image description')
                }
              >
                <ImageIcon className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                className={toolbarButton}
                title="Divider"
                aria-label="Horizontal divider"
                onClick={insertDivider}
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {viewMode === 'write' && editorPane(true)}

          {viewMode === 'preview' && previewPane}

          {viewMode === 'split' && (
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              {editorPane(true)}
              {previewPane}
            </div>
          )}

          {contentFormat === 'markdown' && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
              Shortcuts: Ctrl/⌘+B bold · Ctrl/⌘+I italic · Ctrl/⌘+K link · Ctrl/⌘+E code
            </p>
          )}
        </CardContent>
      </Card>


      <Card>
        <CardHeader>
          <CardTitle>Publishing &amp; SEO</CardTitle>
          <CardDescription>
            Drafts stay private; publishing sets the publish date. SEO fields are
            optional.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-status" className="block text-sm font-medium mb-1">
                Status
              </label>
              <select
                id="post-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as PostStatus)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Publishing sets published_at; switching back to draft clears it.
              </p>
            </div>
            <div>
              <label htmlFor="post-reading-time" className="block text-sm font-medium mb-1">
                Reading Time (minutes)
              </label>
              <Input
                id="post-reading-time"
                type="number"
                min={1}
                max={999}
                value={readingTimeInput}
                onChange={(e) => setReadingTimeInput(e.target.value)}
                placeholder="auto"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Estimated: <span>{readingTimeLabel}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-6">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
              />
              Featured
            </label>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={trending}
                onChange={(e) => setTrending(e.target.checked)}
                className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
              />
              Trending
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="post-seo-title" className="block text-sm font-medium mb-1">
                SEO Title
              </label>
              <Input
                id="post-seo-title"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                maxLength={200}
                placeholder="Falls back to the article title"
              />
            </div>
            <div>
              <label htmlFor="post-seo-description" className="block text-sm font-medium mb-1">
                SEO Description
              </label>
              <Input
                id="post-seo-description"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                maxLength={300}
                placeholder="Falls back to the description"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sticky action bar keeps publish/save reachable from anywhere on the
          page — the long Markdown textarea used to push the buttons far out of
          reach on mobile. */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-border bg-background/95 backdrop-blur">
        <div className="container-narrow flex items-center justify-between gap-3 py-3">
          <span className="hidden sm:block text-xs text-muted-foreground">
            {wordCount} words · {readingTimeLabel} read
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <Button variant="outline" type="button" asChild>
              <Link href="/admin/posts">Cancel</Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              disabled={isSaving}
              onClick={() => void save('draft')}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Draft
            </Button>
            <Button
              type="button"
              className="gap-2"
              disabled={isSaving}
              onClick={() => void save('published')}
            >
              {isSaving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              {isSaving ? 'Saving…' : 'Publish'}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
