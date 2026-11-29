"use client";

import { useRouter } from "next/navigation";
import * as React from "react";

import { useGetMeApiV1AuthMeGet } from "@/api/generated/endpoints";
import { Skeleton } from "@/components/ui/skeleton";
import { clearStoredTokens, getAccessToken } from "@/lib/auth-tokens";

const emptySubscribe = (): (() => void) => () => {};

export function AuthGuard({ children }: { children: React.ReactNode }): React.ReactElement | null {
  const router = useRouter();
  const hasToken = React.useSyncExternalStore<boolean | null>(
    emptySubscribe,
    () => Boolean(getAccessToken()),
    () => null,
  );

  React.useEffect(() => {
    if (hasToken === false) {
      router.replace("/login");
    }
  }, [hasToken, router]);

  const { data: user, isLoading, isError } = useGetMeApiV1AuthMeGet({
    query: {
      enabled: hasToken === true,
      retry: false,
    },
  });

  React.useEffect(() => {
    if (isError) {
      clearStoredTokens();
      router.replace("/login");
    }
  }, [isError, router]);

  if (hasToken === null || hasToken === false || isLoading) {
    return (
      <div className="flex min-h-screen bg-[var(--background)] p-6">
        <div className="hidden w-64 shrink-0 space-y-4 pr-6 md:block">
          <Skeleton className="h-10 w-44" />
          <Skeleton className="h-10 w-full" />
          <div className="space-y-2 pt-4">
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
        <div className="flex-1 space-y-6">
          <Skeleton className="h-10 w-64" />
          <div className="grid gap-4 md:grid-cols-3">
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return <>{children}</>;
}
