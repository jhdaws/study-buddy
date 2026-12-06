/**
 * The desktop sidebar (lg and up): the logo, the main menu, and the
 * signed-in student's name with sign-out at the bottom. Below lg the top bar and the phone tab bar do this job.
 *
 * A Server Component: the account card reads the session like SiteHeader
 * does, inside <Suspense> so nothing waits on it. Display only, never an
 * access check.
 */

import Link from "next/link";
import { Suspense } from "react";

import { signOut } from "@/app/login/actions";
import SidebarNav from "@/components/SidebarNav";
import Icon from "@/components/ui/Icon";
import Logo from "@/components/ui/Logo";
import { formatInitial } from "@/lib/format";
import { createClient, fetchDisplayName } from "@/lib/supabase/server";

export default function SiteSidebar() {
  return (
    <aside className="flex h-full flex-col p-4">
      <Link href="/" className="mb-6 inline-flex min-h-11 items-center rounded-lg px-2">
        <Logo />
      </Link>
      <nav aria-label="Main">
        <SidebarNav />
      </nav>
      <div className="mt-auto">
        <Suspense fallback={null}>
          <SidebarAccount />
        </Suspense>
      </div>
    </aside>
  );
}

async function SidebarAccount() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Link
        href="/login"
        className="flex min-h-11 items-center justify-center rounded-xl bg-brand px-4 text-[15px] font-semibold text-on-brand hover:bg-brand-hover"
      >
        Sign in
      </Link>
    );
  }

  const displayName = await fetchDisplayName(supabase, user.id).catch(() => null);
  return (
    <div className="border-t border-line pt-4">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-on-brand"
        >
          {formatInitial(displayName)}
        </span>
        {/* The name opens the student's profile (US-11). */}
        <Link
          href="/profile"
          title="Your profile"
          className="flex min-h-11 min-w-0 flex-1 items-center truncate text-[15px] font-semibold text-ink hover:underline"
        >
          <span className="truncate">{displayName ?? "Signed in"}</span>
        </Link>
        <form action={signOut}>
          <button
            type="submit"
            aria-label="Sign out"
            title="Sign out"
            className="grid size-11 place-items-center rounded-lg text-ink-2 hover:bg-paper hover:text-ink"
          >
            <Icon name="logout" />
          </button>
        </form>
      </div>
      {/* US-24: explains what is deleted and asks to confirm first. */}
      <Link
        href="/account/delete"
        className="mt-2 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-ink-2 hover:bg-danger-text/10 hover:text-danger-text"
      >
        <Icon name="trash" className="size-5" />
        Delete my account
      </Link>
    </div>
  );
}
