// Suspense boundary for each page, so navigating between pages streams instead of blocking.
export default function Loading() {
  return <p className="text-muted-foreground">Loading…</p>;
}
