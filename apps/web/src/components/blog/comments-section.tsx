'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import {
  Check,
  CornerDownRight,
  Loader2,
  MessageCircle,
  Pencil,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { UserAvatar } from '@/components/ui/user-avatar';
import { createClient } from '@/lib/supabase/client';
import { formatDate } from '@/lib/utils';
import {
  COMMENT_FIELDS,
  COMMENT_MAX_LENGTH,
  buildThreads,
  isEdited,
  renderCommentHtml,
  type CommentRecord,
} from '@/lib/comments';

const TEXTAREA_CLASS =
  'w-full resize-y rounded-md border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary';

/**
 * One comment row. Module scope on purpose: a component declared inside
 * CommentsSection would be re-created on every render, remounting the edit
 * textarea and dropping the caret while the author types.
 */
function CommentCard({
  comment,
  isReply = false,
  canEdit,
  canDelete,
  canReply,
  editing,
  editBody,
  onEditBodyChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onToggleReply,
  onDelete,
  busy,
}: {
  comment: CommentRecord;
  isReply?: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canReply: boolean;
  editing: boolean;
  editBody: string;
  onEditBodyChange: (value: string) => void;
  onStartEdit: () => void;
  onCancelEdit: () => void;
  onSaveEdit: () => void;
  onToggleReply: () => void;
  onDelete: () => void;
  busy: boolean;
}) {
  return (
    <Card className={isReply ? 'border-l-2 border-l-primary/40' : undefined}>
      <CardContent className={isReply ? 'p-4' : 'p-5'}>
        <div className="mb-3 flex items-center gap-3">
          <UserAvatar
            src={comment.author_avatar}
            name={comment.author_name}
            seed={comment.author_name}
            className="h-9 w-9"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate text-sm font-semibold">
                {comment.author_name || 'Hackers Colony Member'}
              </span>
              {/* Real role from the author's profile row — not a label. */}
              {comment.author_role === 'admin' && (
                <Badge variant="secondary" className="gap-1 text-xs">
                  <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                  Admin
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {formatDate(comment.created_at)}
              {isEdited(comment) && <span className="ml-2 italic">edited</span>}
            </p>
          </div>

          {!editing && (
            <div className="flex shrink-0 items-center gap-1">
              {canReply && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-1.5 text-muted-foreground"
                  onClick={onToggleReply}
                  aria-label="Reply to this comment"
                >
                  <CornerDownRight className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Reply</span>
                </Button>
              )}
              {canEdit && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onStartEdit}
                  aria-label="Edit your comment"
                  className="text-muted-foreground"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                </Button>
              )}
              {canDelete && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onDelete}
                  disabled={busy}
                  aria-label={
                    canEdit ? 'Delete your comment' : 'Delete this comment as an admin'
                  }
                  className="text-muted-foreground hover:text-destructive"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </Button>
              )}
            </div>
          )}
        </div>

        {editing ? (
          <div>
            <label htmlFor={`edit-${comment.id}`} className="sr-only">
              Edit your comment
            </label>
            <textarea
              id={`edit-${comment.id}`}
              value={editBody}
              onChange={(event) => onEditBodyChange(event.target.value.slice(0, COMMENT_MAX_LENGTH))}
              rows={3}
              maxLength={COMMENT_MAX_LENGTH}
              className={`min-h-[88px] ${TEXTAREA_CLASS}`}
            />
            <div className="mt-2 flex items-center gap-2">
              <Button size="sm" className="gap-1.5" onClick={onSaveEdit} disabled={busy || !editBody.trim()}>
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Check className="h-4 w-4" aria-hidden="true" />
                )}
                Save
              </Button>
              <Button size="sm" variant="ghost" className="gap-1.5" onClick={onCancelEdit}>
                <X className="h-4 w-4" aria-hidden="true" />
                Cancel
              </Button>
            </div>
          </div>
        ) : (
          <p
            className="whitespace-pre-wrap break-words text-sm leading-relaxed"
            dangerouslySetInnerHTML={{ __html: renderCommentHtml(comment.body) }}
          />
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Blog comments.
 *
 * Reads come from the `comments_public` view — comments joined to the author's
 * real profile (including role). Every write goes through this site's own
 * routes (/api/comments…), which sanitize the body to plain text, rate limit
 * per user and, for an admin reply, notify the person being answered. Nothing
 * is seeded: with no comments the section says so.
 */
export function CommentsSection({ postSlug }: { postSlug: string }) {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [comments, setComments] = useState<CommentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [body, setBody] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBody, setEditBody] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const supabase = createClient();
      const { data, error: loadFailure } = await supabase
        .from('comments_public')
        .select(COMMENT_FIELDS)
        .eq('post_slug', postSlug)
        .order('created_at', { ascending: true });

      if (loadFailure) {
        setLoadError('Could not load comments. Please refresh the page.');
        return;
      }
      setComments((data ?? []) as CommentRecord[]);
    } catch {
      setLoadError('Comments are unavailable right now. Please try again later.');
    } finally {
      setLoading(false);
    }
  }, [postSlug]);

  useEffect(() => {
    let active = true;
    try {
      const supabase = createClient();
      supabase.auth
        .getUser()
        .then(({ data }) => {
          if (active) {
            setUser(data.user);
            setAuthChecked(true);
          }
        })
        .catch(() => {
          if (active) setAuthChecked(true);
        });
      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (active) setUser(session?.user ?? null);
      });
      return () => {
        active = false;
        subscription.unsubscribe();
      };
    } catch {
      if (active) setAuthChecked(true);
      return undefined;
    }
  }, []);

  // Admin flag from the server. The database rejects a reply from anyone else
  // even if this were flipped in the browser.
  useEffect(() => {
    if (!user) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    fetch('/api/me', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: unknown) => {
        if (!cancelled) setIsAdmin(Boolean((data as { isAdmin?: boolean } | null)?.isAdmin));
      })
      .catch(() => {
        if (!cancelled) setIsAdmin(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const threads = useMemo(() => buildThreads(comments), [comments]);
  const total = comments.length;

  /** Creates a top-level comment, or an admin reply when parentId is set. */
  const submit = async (text: string, parentId: string | null): Promise<boolean> => {
    const res = await fetch('/api/comments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postSlug, body: text, parentId }),
    });
    const json = (await res.json().catch(() => null)) as
      | { comment?: CommentRecord | null; error?: string }
      | null;

    if (!res.ok) {
      setError(json?.error ?? 'Could not post your comment. Please try again.');
      return false;
    }
    const created = json?.comment ?? null;
    if (created) setComments((prev) => [...prev, created]);
    return true;
  };

  const handlePost = async () => {
    const text = body.trim();
    if (!text || !user || posting) return;
    setPosting(true);
    setError('');
    try {
      if (await submit(text, null)) setBody('');
    } catch {
      setError('Could not post your comment. Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const handleReply = async (parentId: string) => {
    const text = replyBody.trim();
    if (!text || busyId) return;
    setBusyId(parentId);
    setError('');
    try {
      if (await submit(text, parentId)) {
        setReplyBody('');
        setReplyingTo(null);
      }
    } catch {
      setError('Could not post your reply. Please try again.');
    } finally {
      setBusyId(null);
    }
  };

  const handleEdit = async (id: string) => {
    const text = editBody.trim();
    if (!text || busyId) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/comments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: text }),
      });
      const json = (await res.json().catch(() => null)) as
        | { comment?: CommentRecord | null; error?: string }
        | null;
      if (!res.ok) {
        setError(json?.error ?? 'Could not update your comment.');
        return;
      }
      const updated = json?.comment ?? null;
      if (updated) setComments((prev) => prev.map((c) => (c.id === id ? updated : c)));
      setEditingId(null);
      setEditBody('');
    } catch {
      setError('Could not update your comment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    setError('');
    try {
      const res = await fetch(`/api/comments/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(json?.error ?? 'Could not delete the comment.');
        return;
      }
      // Replies cascade in the database — mirror that in the local list.
      setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id));
    } catch {
      setError('Could not delete the comment.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mt-16" id="comments" aria-labelledby="comments-heading">
      <h2 id="comments-heading" className="mb-6 text-2xl font-bold">
        Comments{total > 0 ? ` (${total})` : ''}
      </h2>

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center gap-2 p-8 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
            Loading comments…
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {loadError && (
            <p role="alert" className="text-sm text-destructive">
              {loadError}
            </p>
          )}

          {threads.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <MessageCircle
                  className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50"
                  aria-hidden="true"
                />
                <h3 className="mb-2 text-lg font-semibold">No comments yet</h3>
                <p className="text-muted-foreground">
                  Be the first to share your thoughts on this article.
                </p>
              </CardContent>
            </Card>
          ) : (
            threads.map((thread) => (
              <div key={thread.id} className="space-y-3">
                <CommentCard
                  comment={thread}
                  canEdit={Boolean(user && user.id === thread.user_id)}
                  canDelete={Boolean(user && (user.id === thread.user_id || isAdmin))}
                  canReply={isAdmin}
                  editing={editingId === thread.id}
                  editBody={editBody}
                  onEditBodyChange={setEditBody}
                  onStartEdit={() => {
                    setEditingId(thread.id);
                    setEditBody(thread.body);
                    setError('');
                  }}
                  onCancelEdit={() => {
                    setEditingId(null);
                    setEditBody('');
                  }}
                  onSaveEdit={() => void handleEdit(thread.id)}
                  onToggleReply={() => {
                    setReplyingTo(replyingTo === thread.id ? null : thread.id);
                    setReplyBody('');
                    setError('');
                  }}
                  onDelete={() => void handleDelete(thread.id)}
                  busy={busyId === thread.id}
                />

                {thread.replies.length > 0 && (
                  <ul className="ml-4 space-y-3 border-l border-border pl-4 sm:ml-6" role="list">
                    {thread.replies.map((reply) => (
                      <li key={reply.id}>
                        <CommentCard
                          comment={reply}
                          isReply
                          canEdit={Boolean(user && user.id === reply.user_id)}
                          canDelete={Boolean(user && (user.id === reply.user_id || isAdmin))}
                          canReply={false}
                          editing={editingId === reply.id}
                          editBody={editBody}
                          onEditBodyChange={setEditBody}
                          onStartEdit={() => {
                            setEditingId(reply.id);
                            setEditBody(reply.body);
                            setError('');
                          }}
                          onCancelEdit={() => {
                            setEditingId(null);
                            setEditBody('');
                          }}
                          onSaveEdit={() => void handleEdit(reply.id)}
                          onToggleReply={() => undefined}
                          onDelete={() => void handleDelete(reply.id)}
                          busy={busyId === reply.id}
                        />
                      </li>
                    ))}
                  </ul>
                )}

                {isAdmin && replyingTo === thread.id && (
                  <div className="ml-4 sm:ml-6">
                    <label htmlFor={`reply-${thread.id}`} className="sr-only">
                      Reply as admin
                    </label>
                    <textarea
                      id={`reply-${thread.id}`}
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value.slice(0, COMMENT_MAX_LENGTH))}
                      rows={2}
                      maxLength={COMMENT_MAX_LENGTH}
                      placeholder="Reply as admin…"
                      className={`min-h-[72px] ${TEXTAREA_CLASS}`}
                    />
                    <div className="mt-2 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="gap-1.5"
                        onClick={() => void handleReply(thread.id)}
                        disabled={busyId === thread.id || !replyBody.trim()}
                      >
                        {busyId === thread.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <CornerDownRight className="h-4 w-4" aria-hidden="true" />
                        )}
                        Post reply
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setReplyingTo(null);
                          setReplyBody('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}

          {/* Composer */}
          {authChecked && !user ? (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="mb-4 text-muted-foreground">
                  Join the discussion — sign in to post a comment.
                </p>
                <Link href={`/login?next=${encodeURIComponent(`/blog/${postSlug}`)}`}>
                  <Button>Sign in to comment</Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            authChecked && (
              <Card>
                <CardContent className="p-5">
                  <label htmlFor="comment-body" className="sr-only">
                    Write a comment
                  </label>
                  <textarea
                    id="comment-body"
                    value={body}
                    onChange={(e) => setBody(e.target.value.slice(0, COMMENT_MAX_LENGTH))}
                    placeholder="Share your thoughts — plain text, links welcome."
                    rows={3}
                    maxLength={COMMENT_MAX_LENGTH}
                    className={`min-h-[88px] ${TEXTAREA_CLASS}`}
                  />
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {body.length}/{COMMENT_MAX_LENGTH}
                    </span>
                    <Button onClick={() => void handlePost()} disabled={!body.trim() || posting}>
                      {posting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                          Posting…
                        </>
                      ) : (
                        'Post comment'
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          )}
        </div>
      )}
    </section>
  );
}
