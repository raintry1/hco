'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import type { Profile } from '@hco/shared';
import { ShieldCheck, LogOut, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { UserAvatar } from '@/components/ui/user-avatar';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/client';

type Notice = { kind: 'success' | 'error'; text: string } | null;

/**
 * Profile page body.
 *
 * Everything rendered here comes from the signed-in account: the name, the
 * email, the single avatar for *this* login and the stored profile row. There
 * are no stats, badges, achievement or activity widgets — those were
 * placeholders, and anything a real feature does not back is simply not shown.
 */
export function ProfileContent({
  user,
  profile,
  isAdmin,
}: {
  user: User;
  profile: Profile | null;
  isAdmin: boolean;
}) {
  const router = useRouter();

  const metaName = (user.user_metadata?.full_name ?? user.user_metadata?.name) as
    | string
    | undefined;
  const storedName = profile?.display_name?.trim();
  const displayName =
    storedName || metaName || user.email?.split('@')[0] || 'Hackers Colony Member';
  const email = user.email ?? '';
  const username = profile?.username ?? null;

  // The photo belonging to *this* login comes first, so an account whose email
  // changed never keeps showing the previous identity's picture; the stored
  // profile photo is the fallback, then the generated initials avatar.
  // UserAvatar renders exactly one of these — never a blend.
  const avatarUrl =
    ((user.user_metadata?.avatar_url ?? user.user_metadata?.picture) as string | undefined) ??
    profile?.avatar_url ??
    undefined;

  const [displayNameInput, setDisplayNameInput] = useState(displayName);
  const [usernameInput, setUsernameInput] = useState(username ?? '');
  const [bioInput, setBioInput] = useState(profile?.bio ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const handleSave = async () => {
    setIsSaving(true);
    setNotice(null);

    try {
      const supabase = createClient();

      // Only editable columns are sent. id must match the session user, and
      // role/created_at are intentionally omitted so RLS keeps them intact.
      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          display_name: displayNameInput.trim(),
          username: usernameInput.trim() || null,
          bio: bioInput.trim(),
          avatar_url: avatarUrl ?? null,
        },
        { onConflict: 'id' }
      );

      if (error) {
        const text = /duplicate key/i.test(error.message)
          ? 'That username is already taken.'
          : error.message || 'Could not save your profile. Please try again.';
        setNotice({ kind: 'error', text });
        return;
      }

      setNotice({ kind: 'success', text: 'Profile saved.' });
      // Re-fetch the profiles row on the server so the card above updates.
      router.refresh();
    } catch {
      setNotice({ kind: 'error', text: 'Something went wrong while saving. Please try again.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOut = async () => {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push('/');
      router.refresh();
    }
  };

  return (
    <div className="min-h-screen py-12">
      <div className="container-narrow">
        <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
          {/* Signed-in account */}
          <Card>
            <CardContent className="flex flex-col items-center gap-4 p-8 text-center">
              <UserAvatar
                src={avatarUrl}
                name={displayName}
                seed={email}
                className="h-24 w-24"
                textClassName="text-3xl"
              />

              <div className="space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <h1 className="text-2xl font-bold">{displayName}</h1>
                  {isAdmin && (
                    <Badge variant="secondary" className="gap-1">
                      <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                      Admin
                    </Badge>
                  )}
                </div>
                {username && (
                  <p className="font-mono text-sm text-muted-foreground">@{username}</p>
                )}
                <p className="text-muted-foreground">{email}</p>
              </div>

              <div className="flex w-full flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
                {isAdmin && (
                  <Button asChild className="gap-2">
                    <Link href="/admin">
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      Admin Dashboard
                    </Link>
                  </Button>
                )}
                <Button
                  variant="outline"
                  className="gap-2"
                  onClick={() => {
                    void handleSignOut();
                  }}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  Sign Out
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Real, persisted details — saved to your own profiles row. */}
          <Card>
            <CardHeader>
              <CardTitle>Edit your details</CardTitle>
              <CardDescription>
                Saved to your account. Only you can change your own information.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label htmlFor="profile-display-name" className="mb-1 block text-sm font-medium">
                  Display Name
                </label>
                <Input
                  id="profile-display-name"
                  value={displayNameInput}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  maxLength={80}
                  placeholder="Your display name"
                />
              </div>

              <div>
                <label htmlFor="profile-username" className="mb-1 block text-sm font-medium">
                  Username
                </label>
                <Input
                  id="profile-username"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  maxLength={30}
                  placeholder="username (optional)"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Public handle — must be unique.
                </p>
              </div>

              <div>
                <label htmlFor="profile-email" className="mb-1 block text-sm font-medium">
                  Email
                </label>
                <Input id="profile-email" type="email" value={email} disabled />
                <p className="mt-1 text-xs text-muted-foreground">
                  Managed by your Google account.
                </p>
              </div>

              <div>
                <label htmlFor="profile-bio" className="mb-1 block text-sm font-medium">
                  Bio
                </label>
                <textarea
                  id="profile-bio"
                  value={bioInput}
                  onChange={(e) => setBioInput(e.target.value)}
                  maxLength={500}
                  rows={4}
                  placeholder="Tell the community about yourself…"
                  className="flex w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>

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
                    <CheckCircle2 className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                  ) : (
                    <AlertCircle className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
                  )}
                  {notice.text}
                </div>
              )}

              <Button
                onClick={() => {
                  void handleSave();
                }}
                disabled={isSaving}
                className="gap-2"
              >
                {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {isSaving ? 'Saving…' : 'Save Changes'}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
