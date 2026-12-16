import Link from 'next/link';
export default function NotFound() {
  return <div className="wrap narrow"><div className="empty" style={{ marginTop: 80 }}><h1>We could not find that page</h1><p className="muted">It may have moved, or the conference is no longer listed.</p><Link href="/muns" className="btn btn-primary">Browse conferences</Link></div></div>;
}
