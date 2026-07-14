import Link from "next/link";

export default function NotFoundPage() {
  return (
    <main>
      <h1>Workspace not available</h1>
      <p>The requested local workspace could not be found.</p>
      <Link href="/watchlist">Return to Watchlist</Link>
    </main>
  );
}
