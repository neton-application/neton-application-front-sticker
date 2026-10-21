"use client";
import * as React from "react";
import { Pagination } from "@neton/application-front-kit";
import { useDescribeError, useDescribeFieldErrors } from "@neton/application-front-runtime/errors";

export function useErrors() {
  const describe = useDescribeError("sticker");
  const fields = useDescribeFieldErrors("sticker");
  return { text: (error: unknown) => error ? describe(error) : null, fields: (error: unknown) => error ? fields(error) : {} };
}
export function ErrorLine({ text }: { text?: string | null }) {
  return text ? <div role="alert" className="rounded-lg border border-red-300 p-3 text-sm text-red-700">{text}</div> : null;
}
export function usePaging() {
  const [pageNo, setPage] = React.useState(1);
  const [pageSize, setSize] = React.useState(20);
  return { pageNo, pageSize, setPage, setSize: (n: number) => { setSize(n); setPage(1); } };
}
export function Pager({ paging, total, loading }: { paging: ReturnType<typeof usePaging>; total: number; loading: boolean }) {
  return <Pagination page={paging.pageNo} pageSize={paging.pageSize} total={total} loading={loading} onPageChange={paging.setPage} onPageSizeChange={paging.setSize} />;
}
