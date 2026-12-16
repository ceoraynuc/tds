import { placardCode, dateRange } from '@/lib/format';
import { qrSvg, passPayload } from '@/lib/qr';

type Row = { seat: { id: string; name: string; checkedInAt: Date | null; award: string | null }; mun: { name: string; city: string; venue: string; startsOn: string; endsOn: string; accent: string }; portfolio: string | null; committee: string | null; committeeName: string | null; pass: string | null; delegation: string | null };

export async function Pass({ r }: { r: Row }) {
  const svg = r.pass ? await qrSvg(passPayload(r.pass)) : null;
  return (
    <article className="pass" data-accent={r.mun.accent}>
      <div className="pass-main">
        <div className="placard-plate"><div className="placard-code">{placardCode(r.mun.name)}</div><div className="placard-city">{r.mun.name}</div></div>
        <div className="pass-info">
          <div className="small muted">{r.committee ? `${r.committee}, ${r.committeeName}` : 'Committee being allotted'}</div>
          <div className="pass-portfolio">{r.portfolio ?? 'Portfolio coming soon'}</div>
          <div>{r.seat.name}{r.delegation && <span className="muted"> · {r.delegation}</span>}</div>
          <div className="small muted">{dateRange(r.mun.startsOn, r.mun.endsOn)}, {r.mun.venue}</div>
          {r.seat.checkedInAt && <div className="small"><span className="pill green">Checked in</span>{r.seat.award && <span className="pill amber" style={{ marginLeft: 6 }}>{r.seat.award}</span>}</div>}
        </div>
      </div>
      <div className="pass-qr">
        {svg ? <div dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={`Entry QR code ${r.pass}`} /> : <div className="small muted">QR appears after allotment</div>}
        {r.pass && <div className="pass-code">{r.pass}</div>}
      </div>
    </article>
  );
}
