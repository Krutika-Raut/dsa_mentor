import Link from 'next/link';

export default function NotFound() {
  return <main className="mx-auto max-w-xl p-8 pt-24">
    <h1 className="mb-4 text-4xl">Page not found</h1>
    <Link className="underline" href="/problems">Browse practice problems</Link>
  </main>;
}
