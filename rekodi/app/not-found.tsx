import Link from "next/link";

export default function NotFound() {
  return <main className="wrap py-24"><h1 className="text-3xl">We could not find that page</h1><p className="mt-4 text-soft">The address may be wrong. <Link className="link" href="/">Go to the front page</Link> or <Link className="link" href="/record">search the record</Link>.</p></main>;
}
