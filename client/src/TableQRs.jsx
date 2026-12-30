// Admin > Tables: one printable ordering QR per table.
import { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';

// The address customers' phones will open. Set VITE_PUBLIC_URL if it differs from the address staff use.
const BASE = import.meta.env.VITE_PUBLIC_URL || window.location.origin + window.location.pathname;

export default function TableQRs({ tables, onRenew }) {
  const [only, setOnly] = useState(null);          // id of the single table being printed, or null for all
  const [printing, setPrinting] = useState(false);
  useEffect(() => {
    if (!printing) return;
    document.body.classList.add('printqr');
    // wait for the browser to finish: on some phones print() returns before the page is captured
    window.addEventListener('afterprint', () => { document.body.classList.remove('printqr'); setPrinting(false); setOnly(null); }, { once: true });
    window.print();
  }, [printing]);
  const print = id => { setOnly(id); setPrinting(true); };
  const local = /\/\/(localhost|127\.|\[::1\])/.test(BASE);
  return (
    <section className="qrsheet">
      <div className="bar noprint"><h3>Table QR codes</h3>{!!tables.length && <button onClick={() => print(null)}>Print all</button>}</div>
      {local && <p className="gate noprint">These codes point to this computer only, so phones can't open them. Open the admin page at your live website address before printing.</p>}
      <div className="qrcards">{tables.map(t => (
        <div className={`qrcard ${only && only !== t._id ? 'noprint' : ''}`} key={t._id}>
          <b>Table {t.tableNumber}</b>
          <QRCodeSVG value={`${BASE}?t=${t.qrToken}`} size={170} level="M" marginSize={2} />
          <span>Scan to order and pay</span>
          <div className="actions noprint">
            <button className="ghost" onClick={() => print(t._id)}>Print</button>
            <a href={`${BASE}?t=${t.qrToken}`} target="_blank" rel="noreferrer">Open</a>
            <button className="ghost" onClick={() => onRenew(t)}>New QR</button>
          </div>
        </div>))}</div>
    </section>
  );
}
