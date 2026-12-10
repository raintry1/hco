'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Check,
  ExternalLink,
  FolderTree,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { slugify } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  CATEGORY_DEFAULT_COLOR,
  CATEGORY_DEFAULT_ICON,
  CATEGORY_ICON_KEYS,
} from '@/lib/admin-categories';

interface CategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  createdAt: string;
  postCount: number;
}

interface FormState {
  name: string;
  slug: string;
  description: string;
  color: string;
  icon: string;
}

const EMPTY_FORM: FormState = {
  name: '',
  slug: '',
  description: '',
  color: CATEGORY_DEFAULT_COLOR,
  icon: CATEGORY_DEFAULT_ICON,
};

/** True when the stored icon value is one of the built-in preset keys. */
const isPresetIcon = (value: string) =>
  (CATEGORY_ICON_KEYS as readonly string[]).includes(value);

const FIELD_CLASS =
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

/**
 * Category CRUD.
 *
 * Everything shown here is stored data: the list, the slug, the created date
 * and the post count (a real count of posts using the category). A category
 * with posts cannot be deleted — the API answers with the number, and the UI
 * asks the admin to move those posts first.
 */
export function CategoriesManager() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [slugTouched, setSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'error' | 'success'; text: string } | null>(
    null
  );

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<FormState>(EMPTY_FORM);
  const [editSlugTouched, setEditSlugTouched] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/categories', { cache: 'no-store' });
      const json = (await res.json().catch(() => null)) as
        | { categories?: CategoryRow[]; error?: string }
        | null;
      if (!res.ok) {
        setLoadError(json?.error ?? 'Could not load categories.');
        return;
      }
      setCategories(json?.categories ?? []);
    } catch {
      setLoadError('Could not load categories.');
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
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name,
          slug: form.slug || slugify(form.name),
          description: form.description,
          color: form.color,
          icon: form.icon,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { category?: CategoryRow; error?: string }
        | null;
      if (!res.ok || !json?.category) {
        setNotice({ kind: 'error', text: json?.error ?? 'Could not create the category.' });
        return;
      }
      setCategories((prev) =>
        [...prev, json.category as CategoryRow].sort((a, b) => a.name.localeCompare(b.name))
      );
      setForm(EMPTY_FORM);
      setSlugTouched(false);
      setCreating(false);
      setNotice({ kind: 'success', text: 'Category created.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not create the category.' });
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (category: CategoryRow) => {
    setEditingId(category.id);
    setEditForm({
      name: category.name,
      slug: category.slug,
      description: category.description ?? '',
      color: category.color ?? CATEGORY_DEFAULT_COLOR,
      icon: category.icon ?? CATEGORY_DEFAULT_ICON,
    });
    setEditSlugTouched(true);
    setNotice(null);
  };

  const handleUpdate = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editForm.name,
          slug: editForm.slug || slugify(editForm.name),
          description: editForm.description,
          color: editForm.color,
          icon: editForm.icon,
        }),
      });
      const json = (await res.json().catch(() => null)) as
        | { category?: CategoryRow; error?: string }
        | null;
      if (!res.ok || !json?.category) {
        setNotice({ kind: 'error', text: json?.error ?? 'Could not save the category.' });
        return;
      }
      const saved = json.category;
      setCategories((prev) =>
        prev
          .map((c) => (c.id === id ? { ...c, ...saved } : c))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setEditingId(null);
      setNotice({ kind: 'success', text: 'Category updated.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not save the category.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (category: CategoryRow) => {
    if (busyId) return;
    if (
      !window.confirm(
        `Delete the “${category.name}” category? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyId(category.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/categories/${category.id}`, { method: 'DELETE' });
      if (!res.ok && res.status !== 204) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setNotice({
          kind: 'error',
          text: json?.error ?? 'Could not delete the category.',
        });
        return;
      }
      setCategories((prev) => prev.filter((c) => c.id !== category.id));
      setNotice({ kind: 'success', text: 'Category deleted.' });
    } catch {
      setNotice({ kind: 'error', text: 'Could not delete the category.' });
    } finally {
      setBusyId(null);
    }
  };

  /** Shared create/edit field set. Typing a name auto-fills the slug until the
   *  slug is edited by hand (`slugTouched`). */
  const renderFields = (
    idPrefix: string,
    state: FormState,
    onChange: (patch: Partial<FormState>) => void,
    slugTouchedForForm: boolean
  ) => (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-sm font-medium">
          Name
        </label>
        <Input
          id={`${idPrefix}-name`}
          value={state.name}
          onChange={(e) =>
            onChange({
              name: e.target.value,
              ...(slugTouchedForForm ? {} : { slug: slugify(e.target.value) }),
            })
          }
          maxLength={60}
          placeholder="Threat Intelligence"
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-slug`} className="mb-1 block text-sm font-medium">
          Slug
        </label>
        <Input
          id={`${idPrefix}-slug`}
          value={state.slug}
          onChange={(e) => onChange({ slug: e.target.value })}
          maxLength={60}
          placeholder="auto-generated from the name"
          className="font-mono"
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-description`} className="mb-1 block text-sm font-medium">
          Description
        </label>
        <Input
          id={`${idPrefix}-description`}
          value={state.description}
          onChange={(e) => onChange({ description: e.target.value })}
          maxLength={300}
          placeholder="What belongs in this category (optional)"
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-icon`} className="mb-1 block text-sm font-medium">
          Icon
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          <select
            id={`${idPrefix}-icon`}
            value={isPresetIcon(state.icon) ? state.icon : 'custom'}
            onChange={(e) => {
              const value = e.target.value;
              onChange({ icon: value === 'custom' ? '' : value });
            }}
            className={FIELD_CLASS}
          >
            {CATEGORY_ICON_KEYS.map((key) => (
              <option key={key} value={key}>
                {key}
              </option>
            ))}
            <option value="custom">Custom — short label or image URL</option>
          </select>

          {!isPresetIcon(state.icon) && (
            <Input
              id={`${idPrefix}-icon-custom`}
              value={state.icon}
              onChange={(e) => onChange({ icon: e.target.value })}
              maxLength={500}
              placeholder="https://example.com/icon.png  or  OSINT"
              aria-label="Custom icon: short label or image URL"
            />
          )}
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          Pick a preset, or choose Custom and paste a short label (2–4
          letters, e.g. OSINT) or an image URL (http(s):// or /path). Custom
          icons are shown at the category size.
        </p>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-color`} className="mb-1 block text-sm font-medium">
          Colour
        </label>
        <div className="flex items-center gap-3">
          <input
            id={`${idPrefix}-color`}
            type="color"
            value={state.color}
            onChange={(e) => onChange({ color: e.target.value })}
            className="h-10 w-14 cursor-pointer rounded-md border border-input bg-background"
          />
          <span className="font-mono text-sm text-muted-foreground">{state.color}</span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {notice && (
        <div
          role="alert"
          className={`flex items-center gap-2 rounded-md border p-3 text-sm ${
            notice.kind === 'success'
              ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-500'
              : 'border-destructive/20 bg-destructive/10 text-destructive'
          }`}
        >
          {notice.kind === 'success' ? (
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          {notice.text}
        </div>
      )}

      {/* Create */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <FolderTree className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <h2 className="font-semibold">New category</h2>
            </div>
            <Button
              variant={creating ? 'ghost' : 'outline'}
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setCreating((prev) => !prev);
                setNotice(null);
              }}
            >
              {creating ? (
                <>
                  <X className="h-4 w-4" aria-hidden="true" />
                  Cancel
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add category
                </>
              )}
            </Button>
          </div>

          {creating && (
            <div className="mt-5 space-y-4">
              {renderFields('new-category', form, (patch) => {
                if (patch.slug !== undefined) setSlugTouched(patch.slug.trim() !== '');
                setForm((prev) => ({ ...prev, ...patch }));
              }, slugTouched)}
              <Button onClick={() => void handleCreate()} disabled={saving || !form.name.trim()} className="gap-1.5">
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Create category
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* List */}
      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading categories…
          </CardContent>
        </Card>
      ) : loadError ? (
        <Card>
          <CardContent className="p-6">
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
          </CardContent>
        </Card>
      ) : categories.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <FolderTree
              className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50"
              aria-hidden="true"
            />
            <h3 className="mb-2 text-lg font-semibold">No categories yet</h3>
            <p className="text-muted-foreground">
              Add one above — posts are filed under a category.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {categories.map((category) => (
            <Card key={category.id}>
              <CardContent className="p-4 sm:p-5">
                {editingId === category.id ? (
                  <div className="space-y-4">
                    {renderFields(
                      `edit-${category.id}`,
                      editForm,
                      (patch) => {
                        if (patch.slug !== undefined) {
                          setEditSlugTouched(patch.slug.trim() !== '');
                        }
                        setEditForm((prev) => ({ ...prev, ...patch }));
                      },
                      editSlugTouched
                    )}
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => void handleUpdate(category.id)}
                        disabled={busyId === category.id || !editForm.name.trim()}
                      >
                        {busyId === category.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        )}
                        Save
                      </Button>
                      <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => setEditingId(null)}>
                        <X className="h-4 w-4" aria-hidden="true" />
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: category.color ?? CATEGORY_DEFAULT_COLOR }}
                          aria-hidden="true"
                        />
                        <span className="font-medium">{category.name}</span>
                        <Badge variant="outline" className="font-mono text-xs">
                          {category.slug}
                        </Badge>
                        <Badge variant="secondary">
                          {category.postCount} post{category.postCount === 1 ? '' : 's'}
                        </Badge>
                      </div>
                      {category.description && (
                        <p className="mt-1 text-sm text-muted-foreground">{category.description}</p>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        Created{' '}
                        {new Date(category.createdAt).toLocaleDateString(undefined, {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                        {category.icon ? ` · icon: ${category.icon}` : ''}
                      </p>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button variant="ghost" size="sm" asChild className="gap-1.5">
                        <Link href={`/categories/${category.slug}`} target="_blank">
                          <ExternalLink className="h-4 w-4" aria-hidden="true" />
                          View
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => startEdit(category)}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1.5 text-muted-foreground hover:text-destructive"
                        onClick={() => void handleDelete(category)}
                        disabled={busyId === category.id}
                      >
                        {busyId === category.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        )}
                        Delete
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
