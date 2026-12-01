"use client";

import { catchError, type ErrorInfo } from "next/error";
import { ErrorState, type ErrorStateCopy } from "@/components/error-state";

function Fallback({ className, ...copy }: ErrorStateCopy & { className?: string }, { error, retry }: ErrorInfo) {
  return <ErrorState error={error} retry={retry} className={className} {...copy} />;
}

/**
 * Granica błędu dla fragmentu strony. error.tsx zastępuje całą stronę razem z nagłówkiem,
 * a tak nagłówek zostaje i błąd pokazuje się tylko w miejscu danych, jak w S03.
 */
export const ErrorBoundary = catchError(Fallback);
