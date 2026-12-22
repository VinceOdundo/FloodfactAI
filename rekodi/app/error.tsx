"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <main className="wrap py-24"><h1 className="text-3xl">Something went wrong on our side</h1><p className="mt-4 text-soft">Nothing you sent was lost.</p><button className="btn mt-6" onClick={reset}>Try again</button></main>;
}
