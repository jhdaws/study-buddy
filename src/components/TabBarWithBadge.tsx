/**
 * N1/US-17 and N2/US-10: the phone tab bar's badges need the signed-in
 * student's counts of new sessions and due reminders, so it can no longer be
 * the static component layout.tsx renders directly. Reads the session the
 * same way SiteHeader's <Account> and SiteSidebar's <SidebarAccount> do --
 * its own async Server Component, inside its own <Suspense> in layout.tsx,
 * so the rest of the page does not wait on it.
 */

import TabBar from "@/components/TabBar";
import { countNewSessionsInMyCourses } from "@/lib/course-notifications";
import { countDueSessionReminders } from "@/lib/session-reminders";
import { createClient } from "@/lib/supabase/server";

export default async function TabBarWithBadge() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Signed out, or a count failed: no badge, never a reason to break
  // navigation.
  const [newSessionsCount, dueRemindersCount] = user
    ? await Promise.all([
        countNewSessionsInMyCourses().catch(() => 0),
        countDueSessionReminders().catch(() => 0),
      ])
    : [0, 0];

  return <TabBar newSessionsCount={newSessionsCount} dueRemindersCount={dueRemindersCount} />;
}
