"use client";

import { useCallback, useEffect, useState } from "react";
import { isValidStartMonth } from "@/lib/period";
import { plannerStoragePrefix, readMonthPlan, readPlanBook, type MonthPlan, type PlanBook } from "@/lib/planner-settings";

/** The account's stored monthly plans, kept in step with other tabs. Shared by the report and the planner. */
export function usePlanBook(userId: number) {
  const prefix = plannerStoragePrefix(userId);
  const [book, setBook] = useState<PlanBook | null>(null);

  useEffect(() => {
    try { setBook(readPlanBook(localStorage, prefix)); }
    catch { setBook({}); }
    function sync(event: StorageEvent) {
      if (event.key === null) setBook({});
      if (!event.key?.startsWith(prefix)) return;
      const month = event.key.slice(prefix.length);
      if (!isValidStartMonth(month)) return;
      const plan = readMonthPlan(event.newValue);
      setBook(current => {
        const next = { ...current };
        if (plan) next[month] = plan;
        else delete next[month];
        return next;
      });
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [prefix]);

  // One storage entry per account and month keeps independent edits in other tabs intact.
  const saveMonth = useCallback((month: string, plan: MonthPlan) => {
    setBook(current => ({ ...current, [month]: plan }));
    try { localStorage.setItem(prefix + month, JSON.stringify(plan)); return true; }
    catch { return false; }
  }, [prefix]);

  return { book, saveMonth };
}
