import Link from 'next/link';
import type { Metadata } from 'next';
import { SlidersHorizontal } from 'lucide-react';
import { listPublicMuns, cities, type MunFilters } from '@/server/services/muns';
import { Placard, Empty, Select } from '@/components/ui';
import { Footer } from '@/components/header';

export const metadata: Metadata = { title: 'Find a Model UN' };
export const dynamic = 'force-dynamic';

type SP = Promise<Record<string, string | undefined>>;

export default async function Muns({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const f: MunFilters = {
    q: sp.q, city: sp.city || undefined, month: sp.month || undefined,
    mode: sp.mode === 'individual' || sp.mode === 'delegation' ? sp.mode : undefined,
    maxFee: sp.maxFee ? Number(sp.maxFee) : undefined, sort: (['soon', 'fee', 'new'] as const).find((s) => s === sp.sort) ?? 'soon', open: sp.open === '1',
  };
  const [list, cityList] = await Promise.all([listPublicMuns(f), cities()]);
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + i); return d; });
  const active = [f.q, f.city, f.month, f.mode, f.maxFee, f.open].filter(Boolean).length;
  return (
    <>
      <div className="wrap" style={{ paddingBlock: '32px 64px' }}>
        <div className="page-head"><div><h1>Find a Model UN</h1><p>{list.length} {list.length === 1 ? 'conference matches' : 'conferences match'} your search.</p></div></div>
        <form className="filters panel" role="search">
          <div className="field grow"><label htmlFor="q">Search</label><input id="q" name="q" className="input" defaultValue={f.q} placeholder="Conference, city or committee" /></div>
          <Select name="city" label="City" defaultValue={f.city ?? ''}><option value="">Any city</option>{cityList.map((c) => <option key={c}>{c}</option>)}</Select>
          <Select name="month" label="Month" defaultValue={f.month ?? ''}><option value="">Any month</option>{months.map((d) => { const v = d.toISOString().slice(0, 7); return <option key={v} value={v}>{d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</option>; })}</Select>
          <Select name="mode" label="Going" defaultValue={f.mode ?? ''}><option value="">Alone or as a group</option><option value="individual">On my own</option><option value="delegation">With a delegation</option></Select>
          <Select name="maxFee" label="Fee up to" defaultValue={sp.maxFee ?? ''}><option value="">Any fee</option>{[3000, 5000, 8000, 12000].map((x) => <option key={x} value={x}>Rs {x.toLocaleString('en-PK')}</option>)}</Select>
          <Select name="sort" label="Sort" defaultValue={f.sort}><option value="soon">Starting soonest</option><option value="fee">Lowest fee</option><option value="new">Newest</option></Select>
          <label className="check"><input type="checkbox" name="open" value="1" defaultChecked={f.open} />Registration open</label>
          <div className="row"><button className="btn btn-primary"><SlidersHorizontal aria-hidden="true" />Apply</button>{active > 0 && <Link href="/muns" className="btn btn-quiet">Clear</Link>}</div>
        </form>
        {list.length ? (
          <div className="placard-grid" style={{ marginTop: 24 }}>{list.map((m) => <Placard key={m.id} m={m} />)}</div>
        ) : (
          <Empty title="No conferences match these filters" action={<Link href="/muns" className="btn btn-quiet">Clear filters</Link>}>Try another city or month, or remove the fee limit.</Empty>
        )}
      </div>
      <Footer />
    </>
  );
}
