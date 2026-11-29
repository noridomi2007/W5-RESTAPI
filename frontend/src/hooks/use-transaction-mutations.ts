"use client";

import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  useCreateTransactionApiV1TransactionsPost,
  useDeleteTransactionApiV1TransactionsTransactionIdDelete,
  useUpdateTransactionApiV1TransactionsTransactionIdPatch,
} from "@/api/generated/endpoints";
import type {
  CategoryResponse,
  PaginatedTransactionsResponse,
  TransactionCreate,
  TransactionResponse,
  TransactionUpdate,
  WalletResponse,
} from "@/api/model";
import { getApiErrorMessage } from "@/lib/api-client";

type TransactionCacheSnapshot = Array<[QueryKey, PaginatedTransactionsResponse | undefined]>;

function invalidateFinanceQueries(queryClient: ReturnType<typeof useQueryClient>): void {
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/transactions"] });
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/wallets"] });
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/budgets/status"] });
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/reports/summary"] });
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/reports/by-category"] });
  void queryClient.invalidateQueries({ queryKey: ["/api/v1/reports/monthly-trend"] });
}

interface OptimisticCreateInput {
  data: TransactionCreate;
  wallets?: WalletResponse[];
  categories?: CategoryResponse[];
}

export function useCreateTransactionOptimistic() {
  const queryClient = useQueryClient();
  const baseMutation = useCreateTransactionApiV1TransactionsPost();

  const mutateAsync = async ({
    data,
    wallets = [],
    categories = [],
  }: OptimisticCreateInput): Promise<TransactionResponse> => {
    await queryClient.cancelQueries({ queryKey: ["/api/v1/transactions"] });
    const snapshots: TransactionCacheSnapshot = queryClient.getQueriesData<PaginatedTransactionsResponse>(
      { queryKey: ["/api/v1/transactions"] },
    );

    const wallet = wallets.find((w) => w.id === data.wallet_id);
    const category = categories.find((c) => c.id === data.category_id);
    const nowIso = new Date().toISOString();
    const optimisticItem: TransactionResponse = {
      id: -Date.now(),
      wallet_id: data.wallet_id,
      wallet_name: wallet?.name ?? "Ví",
      category_id: data.category_id,
      category_name: category?.name ?? "Danh mục",
      type: data.type,
      amount: data.amount,
      note: data.note ?? null,
      occurred_at: data.occurred_at,
      created_at: nowIso,
      updated_at: nowIso,
    };

    for (const [key, cached] of snapshots) {
      if (!cached) {
        continue;
      }
      queryClient.setQueryData<PaginatedTransactionsResponse>(key, {
        ...cached,
        items: [optimisticItem, ...cached.items].slice(0, cached.page_size),
        total: cached.total + 1,
      });
    }

    try {
      const created = await baseMutation.mutateAsync({ data });
      toast.success("Đã thêm giao dịch thành công");
      return created;
    } catch (error) {
      for (const [key, prev] of snapshots) {
        queryClient.setQueryData(key, prev);
      }
      toast.error(getApiErrorMessage(error, "Không thể thêm giao dịch"));
      throw error;
    } finally {
      invalidateFinanceQueries(queryClient);
    }
  };

  return {
    mutateAsync,
    isPending: baseMutation.isPending,
  };
}

interface OptimisticUpdateInput {
  transactionId: number;
  data: TransactionUpdate;
  wallets?: WalletResponse[];
  categories?: CategoryResponse[];
}

export function useUpdateTransactionOptimistic() {
  const queryClient = useQueryClient();
  const baseMutation = useUpdateTransactionApiV1TransactionsTransactionIdPatch();

  const mutateAsync = async ({
    transactionId,
    data,
    wallets = [],
    categories = [],
  }: OptimisticUpdateInput): Promise<TransactionResponse> => {
    await queryClient.cancelQueries({ queryKey: ["/api/v1/transactions"] });
    const snapshots: TransactionCacheSnapshot = queryClient.getQueriesData<PaginatedTransactionsResponse>(
      { queryKey: ["/api/v1/transactions"] },
    );

    const nextWallet = data.wallet_id ? wallets.find((w) => w.id === data.wallet_id) : undefined;
    const nextCategory = data.category_id
      ? categories.find((c) => c.id === data.category_id)
      : undefined;

    for (const [key, cached] of snapshots) {
      if (!cached) {
        continue;
      }
      queryClient.setQueryData<PaginatedTransactionsResponse>(key, {
        ...cached,
        items: cached.items.map((item) =>
          item.id === transactionId
            ? {
                ...item,
                wallet_id: data.wallet_id ?? item.wallet_id,
                wallet_name: nextWallet?.name ?? item.wallet_name,
                category_id: data.category_id ?? item.category_id,
                category_name: nextCategory?.name ?? item.category_name,
                type: data.type ?? item.type,
                amount: data.amount ?? item.amount,
                note: data.note !== undefined ? data.note : item.note,
                occurred_at: data.occurred_at ?? item.occurred_at,
                updated_at: new Date().toISOString(),
              }
            : item,
        ),
      });
    }

    try {
      const updated = await baseMutation.mutateAsync({ transactionId, data });
      toast.success("Đã cập nhật giao dịch");
      return updated;
    } catch (error) {
      for (const [key, prev] of snapshots) {
        queryClient.setQueryData(key, prev);
      }
      toast.error(getApiErrorMessage(error, "Không thể cập nhật giao dịch"));
      throw error;
    } finally {
      invalidateFinanceQueries(queryClient);
    }
  };

  return {
    mutateAsync,
    isPending: baseMutation.isPending,
  };
}

export function useDeleteTransactionOptimistic() {
  const queryClient = useQueryClient();
  const baseMutation = useDeleteTransactionApiV1TransactionsTransactionIdDelete();

  const mutateAsync = async (transactionId: number): Promise<void> => {
    await queryClient.cancelQueries({ queryKey: ["/api/v1/transactions"] });
    const snapshots: TransactionCacheSnapshot = queryClient.getQueriesData<PaginatedTransactionsResponse>(
      { queryKey: ["/api/v1/transactions"] },
    );

    for (const [key, cached] of snapshots) {
      if (!cached) {
        continue;
      }
      const nextItems = cached.items.filter((item) => item.id !== transactionId);
      const removed = nextItems.length !== cached.items.length;
      queryClient.setQueryData<PaginatedTransactionsResponse>(key, {
        ...cached,
        items: nextItems,
        total: removed ? Math.max(0, cached.total - 1) : cached.total,
      });
    }

    try {
      await baseMutation.mutateAsync({ transactionId });
      toast.success("Đã xóa giao dịch");
    } catch (error) {
      for (const [key, prev] of snapshots) {
        queryClient.setQueryData(key, prev);
      }
      toast.error(getApiErrorMessage(error, "Không thể xóa giao dịch"));
      throw error;
    } finally {
      invalidateFinanceQueries(queryClient);
    }
  };

  return {
    mutateAsync,
    isPending: baseMutation.isPending,
  };
}
