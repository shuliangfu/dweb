/**
 * Directory-level loading — routes/user/_loading.tsx
 * Overrides root routes/_loading.tsx for /user/*.
 */
export default function UserLoading() {
  return (
    <div
      data-testid="loading-user"
      class="flex min-h-[12rem] w-full max-w-sm flex-col items-center justify-center gap-5 rounded-2xl border border-emerald-100 bg-gradient-to-b from-emerald-50 to-white px-8 py-10 shadow-xl shadow-emerald-100/70"
    >
      <div
        class="relative flex h-14 w-14 items-center justify-center"
        role="status"
        aria-label="loading"
        data-loading="true"
      >
        <div class="absolute inset-0 animate-spin rounded-full border-4 border-emerald-100 border-t-emerald-600" />
        <div class="h-3 w-3 rounded-full bg-emerald-500" />
      </div>
      <div class="space-y-1 text-center">
        <div class="text-lg font-semibold tracking-wide text-emerald-700">
          USER_DIR_CUSTOM_LOADING
        </div>
        <p class="text-sm text-gray-500">
          routes/user/_loading.tsx · directory override
        </p>
        <p class="text-xs font-medium uppercase tracking-wider text-emerald-500">
          Loading user…
        </p>
      </div>
      <div class="h-1.5 w-40 overflow-hidden rounded-full bg-emerald-100">
        <div class="h-full w-1/2 animate-pulse rounded-full bg-emerald-500" />
      </div>
    </div>
  );
}
