"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import * as React from "react";
import { Toaster } from "sonner";

import type { TransactionResponse } from "@/api/model";
import { TransactionDialog } from "@/components/transaction-dialog";
import { registerUnauthorizedHandler } from "@/lib/api-client";

interface QuickAddContextValue {
  openCreateTransaction: () => void;
  openEditTransaction: (tx: TransactionResponse) => void;
  closeTransactionDialog: () => void;
}

const QuickAddContext = React.createContext<QuickAddContextValue | null>(null);

export function useQuickAdd(): QuickAddContextValue {
  const ctx = React.useContext(QuickAddContext);
  if (!ctx) {
    throw new Error("useQuickAdd must be used within Providers");
  }
  return ctx;
}

export function Providers({ children }: { children: React.ReactNode }): React.ReactElement {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingTx, setEditingTx] = React.useState<TransactionResponse | null>(null);

  React.useEffect(() => {
    return registerUnauthorizedHandler(() => {
      queryClient.clear();
    });
  }, [queryClient]);

  const quickAddValue = React.useMemo<QuickAddContextValue>(
    () => ({
      openCreateTransaction: () => {
        setEditingTx(null);
        setDialogOpen(true);
      },
      openEditTransaction: (tx) => {
        setEditingTx(tx);
        setDialogOpen(true);
      },
      closeTransactionDialog: () => {
        setDialogOpen(false);
        setEditingTx(null);
      },
    }),
    [],
  );

  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <QueryClientProvider client={queryClient}>
        <QuickAddContext.Provider value={quickAddValue}>
          {children}
          {dialogOpen ? (
            <TransactionDialog
              open={dialogOpen}
              onOpenChange={(nextOpen) => {
                setDialogOpen(nextOpen);
                if (!nextOpen) {
                  setEditingTx(null);
                }
              }}
              transaction={editingTx}
            />
          ) : null}
          <Toaster richColors position="top-right" />
        </QuickAddContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
