'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Tag as TagIcon,
  Trash2,
  X,
} from 'lucide-react';
import { slugify } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface TagRow {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  postCount: number;
}

interface FormState {
  name: string;
  slug: string;
}

const EMPTY_FORM: FormState = { name: '', slug: '' };

/**
 * Tag CRUD.
 *
 * Only stored data is shown: name, slug and a real count of posts carrying the
 * tag. Deleting a tag detaches it from those posts but never deletes the posts,
 * so the confirmation states the count before removing anything.
 */
export function TagsManager() {
  const [tags, setTags] = useState<TagRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM);
  const [editSlugTouched, setEditSlugTouched] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/tags', { cache: 'no-store' });
      const json = (await res.json().catch(() => null)) as
        | { tags?: TagRow[]; error?: string }
        | null;
      if (!res.ok) {
        setLoadError(json?.error ?? 'Could not load tags.');
        return;
      }
      setTags(json?.tags ?? []);
    } catch {
      setLoadError('Could not load tags.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async () => {
    if (saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug || slugify(form.name),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { tag?: TagRow; error?: string }
        | null;
      if (!res.ok || !json?.tag) {
        setNotice({ kind: 'error', text: json?.error ?? 'Could not create the tag.' });
        return;
      }
      setTags((prev) =>
        [...prev, json.tag as TagRow].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm(EMPTY_FORM);
      setSlugTouched(false);
      setCreating(false);
      setNotice({ kind: 'success', text: 'Tag created.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not create the tag.' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (tag: TagRow) => {
    setEditingId(tag.id);
    setEditForm({ name: tag.name, slug: tag.slug });
    setEditSlugTouched(true);
    setConfirmingDeleteId(null);
    setNotice(null);
  };

  const handleUpdate = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/tags/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          slug: editForm.slug || slugify(editForm.name),
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { tag?: TagRow; error?: string }
        | null;
      if (!res.ok || !json?.tag) {
        setNotice({ kind: 'error', text: json?.error ?? 'Could not update the tag.' });
        return;
      }
      setTags((prev) =>
        prev
          .map((tag) => (tag.id === id ? (json.tag as TagRow) : tag))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingId(null);
      setNotice({ kind: 'success', text: 'Tag updated.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not update the tag.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/tags/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setNotice({ kind: 'error', text: json?.error ?? 'Could not delete the tag.' });
        return;
      }
      setTags((prev) => prev.filter((tag) => tag.id !== id));
      setConfirmingDeleteId(null);
      setNotice({ kind: 'success', text: 'Tag deleted. Posts that used it are unchanged.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not delete the tag.' });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      {notice && (
        <div
          className={`flex items-center gap-2 rounded-md p-3 text-sm ${
            notice.kind === 'success'
              ? 'border border-emerald-500/20 bg-emerald-500/10 text-emerald-500'
              : 'border border-destructive/20 bg-destructive/10 text-destructive'
          }`}
          role="alert"
        >
          {notice.kind === 'success' ? (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {notice.text}
        </div>
      )}

      <Card>
        <CardContent className="p-5">
          {creating ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-tag-name" className="mb-1 block text-sm font-medium">
                    Name
                  </label>
                  <Input
                    id="new-tag-name"
                    value={form.name}
                    maxLength={40}
                    placeholder="e.g. Web Security"
                    autoFocus
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        name: value,
                        slug: slugTouched ? prev.slug : slugify(value),
                      }));
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="new-tag-slug" className="mb-1 block text-sm font-medium">
                    Slug
                  </label>
                  <Input
                    id="new-tag-slug"
                    value={form.slug}
                    maxLength={60}
                    placeholder="web-security"
                    className="font-mono"
                    onChange={(e) => {
                      setSlugTouched(true);
                      setForm((prev) => ({ ...prev, slug: e.target.value }));
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  className="gap-2"
                  disabled={saving || !form.name.trim()}
                  onClick={() => void handleCreate()}
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  )}
                  Create tag
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCreating(false);
                    setForm(EMPTY_FORM);
                    setSlugTouched(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Tags are shared by every post. Editing one here updates it
                everywhere it is used.
              </p>
              <Button type="button" className="gap-2" onClick={() => setCreating(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                New tag
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {loadError && (
        <div className="flex items-center gap-2 rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          {loadError}
          <Button type="button" variant="outline" size="sm" className="ml-auto" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="mr-2 h-5 w-5 animate-spin" aria-hidden="true" />
          Loading tags…
        </div>
      ) : tags.length === 0 && !loadError ? (
        <Card>
          <CardContent className="p-12 text-center">
            <TagIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" aria-hidden="true" />
            <h2 className="mb-2 text-xl font-semibold">No tags yet</h2>
            <p className="text-muted-foreground">Create the first tag to start labelling posts.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {tags.map((tag) => {
            const editing = editingId === tag.id;
            const busy = busyId === tag.id;
            const confirming = confirmingDeleteId === tag.id;
            return (
              <Card key={tag.id}>
                <CardContent className="p-4">
                  {editing ? (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label htmlFor={`tag-name-${tag.id}`} className="mb-1 block text-sm font-medium">
                            Name
                          </label>
                          <Input
                            id={`tag-name-${tag.id}`}
                            value={editForm.name}
                            maxLength={40}
                            onChange={(e) => {
                              const value = e.target.value;
                              setEditForm((prev) => ({
                                ...prev,
                                name: value,
                                slug: editSlugTouched ? prev.slug : slugify(value),
                              }));
                            }}
                          />
                        </div>
                        <div>
                          <label htmlFor={`tag-slug-${tag.id}`} className="mb-1 block text-sm font-medium">
                            Slug
                          </label>
                          <Input
                            id={`tag-slug-${tag.id}`}
                            value={editForm.slug}
                            maxLength={60}
                            className="font-mono"
                            onChange={(e) => {
                              setEditSlugTouched(true);
                              setEditForm((prev) => ({ ...prev, slug: e.target.value }));
                            }}
                          />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          className="gap-2"
                          disabled={busy || !editForm.name.trim()}
                          onClick={() => void handleUpdate(tag.id)}
                        >
                          {busy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                          ) : (
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Save
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{tag.name}</span>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                            /{tag.slug}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {tag.postCount} post{tag.postCount === 1 ? '' : 's'} · created{' '}
                          {new Date(tag.createdAt).toLocaleDateString()}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/blog?tag=${tag.slug}`} target="_blank">
                            <ExternalLink className="h-4 w-4" aria-hidden="true" />
                            <span className="sr-only">View posts tagged {tag.name}</span>
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => startEdit(tag)}
                          disabled={busy}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </Button>
                        {confirming ? (
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              className="gap-1.5"
                              disabled={busy}
                              onClick={() => void handleDelete(tag.id)}
                            >
                              {busy ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              )}
                              Delete
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmingDeleteId(null)}
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                              <span className="sr-only">Cancel delete</span>
                            </Button>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            aria-label={`Delete ${tag.name}`}
                            onClick={() => setConfirmingDeleteId(tag.id)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
