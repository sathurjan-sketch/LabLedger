import type { BorrowStatus } from "@prisma/client";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function isOverdue(
  status: BorrowStatus,
  dueDate: Date | string,
  now: Date = new Date()
): boolean {
  if (status !== "ISSUED") {
    return false;
  }
  const due = dueDate instanceof Date ? dueDate : new Date(dueDate);
  if (Number.isNaN(due.getTime())) {
    return false;
  }
  return now.getTime() > due.getTime();
}
