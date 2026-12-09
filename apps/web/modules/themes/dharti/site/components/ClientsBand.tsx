import { useState } from 'react';
import { DHARTI_ASSETS } from '../emberleaf/assets';

interface ClientLogoItem {
  id: 'cargill' | 'patanjali' | 'raj-oil-mills';
  name: string;
  src: string;
  sizeClass: string;
}

const CLIENTS: ReadonlyArray<ClientLogoItem> = [
  {
    id: 'cargill',
    name: 'Cargill',
    src: DHARTI_ASSETS.clientCargill,
    sizeClass: 'b3d-client-logo-wide',
  },
  {
    id: 'patanjali',
    name: 'Patanjali',
    src: DHARTI_ASSETS.clientPatanjali,
    sizeClass: 'b3d-client-logo-wide',
  },
  {
    id: 'raj-oil-mills',
    name: 'Raj Oil Mills Ltd.',
    src: DHARTI_ASSETS.clientRajOilMills,
    sizeClass: 'b3d-client-logo-emblem',
  },
];

interface ClientsBandProps {
  /** Defer fetching client logo PNGs until visitor nears Discover (keeps cold load light). */
  loadClients: boolean;
}

/** "Our Clients" logo strip (logos only, no descriptions). Shown on Stage 8 (Discover). */
export default function ClientsBand({ loadClients }: ClientsBandProps) {
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});

  return (
    <div className="b3d-clients-band" aria-label="Our Clients">
      <div className="b3d-clients-header">
        <span className="b3d-clients-kicker">Our Clients</span>
      </div>

      <div className="b3d-clients-strip">
        {CLIENTS.map((client, idx) => (
          <div key={client.id} className="b3d-client-slot-wrap">
            {idx > 0 ? (
              <div className="b3d-client-divider" aria-hidden="true" />
            ) : null}
            <div className="b3d-client-slot">
              {!loadClients || failedLogos[client.id] ? (
                <span className="b3d-client-fallback">{client.name}</span>
              ) : (
                <img
                  src={client.src}
                  alt={client.name}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  decoding="async"
                  className={`b3d-client-logo ${client.sizeClass}`}
                  onError={() =>
                    setFailedLogos((prev) => ({ ...prev, [client.id]: true }))
                  }
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
