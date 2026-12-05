"use client";
import { usePathname } from "next/navigation";
import { QuillsNextSupport, useQuillsSupport } from "@quills/widget/next";

export function SupportAgent({ userKey }: { userKey?: string | null }) {
  const pathname = usePathname();
  const { openChat, unreadCount } = useQuillsSupport();

  return (
    <>
      <button type="button" onClick={openChat}>
        Ask AI Support {unreadCount > 0 ? `(${unreadCount})` : null}
      </button>
      <QuillsNextSupport
        instanceUrl={
          process.env.NEXT_PUBLIC_QUILLS_URL ?? "http://127.0.0.1:1390"
        }
        workspace={
          process.env.NEXT_PUBLIC_QUILLS_WORKSPACE ?? "quills_portal_demo"
        }
        pathname={pathname}
        excludePaths={["/embed/*", "/preview/*"]}
        userKey={userKey}
      />
    </>
  );
}
