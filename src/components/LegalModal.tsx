import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { LEGAL_DOCUMENTS, type LegalDocument } from '../data/site.ts';

interface LegalModalProps {
  docId: LegalDocument['id'] | null;
  onClose: () => void;
}

export function LegalModal({ docId, onClose }: LegalModalProps) {
  const [activeDocId, setActiveDocId] = useState<LegalDocument['id'] | null>(docId);

  useEffect(() => {
    setActiveDocId(docId);
  }, [docId]);

  useEffect(() => {
    if (!activeDocId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDocId, onClose]);

  if (!docId || !activeDocId) return null;
  const doc = LEGAL_DOCUMENTS[activeDocId];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/85"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl bg-surface border border-edge animate-lumora-enter overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-edge/70 px-6 sm:px-8 py-5 shrink-0">
          <div className="min-w-0">
            <h2 id="legal-modal-title" className="text-xl sm:text-2xl font-semibold text-ivory leading-tight">
              {doc.title}
            </h2>
            <p className="text-[13px] text-silver mt-1">
              {doc.lastUpdated ? `Last Updated: ${doc.lastUpdated}` : doc.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full inline-flex items-center justify-center bg-elevated border border-edge text-silver hover:text-ivory hover:border-champagne/60 transition-colors cursor-pointer shrink-0"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>

        <div className="overflow-y-auto px-6 sm:px-8 py-6 space-y-5 text-[14px] text-ivory/85 leading-[1.68] flex-1">
          {doc.paragraphs?.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}

          {doc.sections?.map((section, idx) => (
            <section key={idx} className="space-y-2.5 pt-2 border-t border-edge/50">
              {section.heading && (
                <h3 className="text-[15px] font-semibold text-ivory tracking-[-0.01em]">
                  {section.heading}
                </h3>
              )}
              {section.paragraphs?.map((p, pIdx) => (
                <p key={pIdx} className="text-silver leading-[1.68]">
                  {p}
                </p>
              ))}
              {section.orderedItems && (
                <ol className="list-decimal pl-5 space-y-1.5 text-silver">
                  {section.orderedItems.map((item, iIdx) => (
                    <li key={iIdx}>{item}</li>
                  ))}
                </ol>
              )}
              {section.items && (
                <ul className="list-disc pl-5 space-y-1.5 text-silver">
                  {section.items.map((item, iIdx) => (
                    <li key={iIdx}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {doc.footerNote && (
            <p className="pt-4 border-t border-edge/60 text-[12px] text-silver/85">
              {doc.footerNote}
            </p>
          )}
        </div>

        <div className="px-6 sm:px-8 py-4 border-t border-edge/70 bg-canvas/40 flex items-center justify-between gap-4 text-[13px] text-silver shrink-0">
          {activeDocId !== 'dmca' ? (
            <button
              type="button"
              onClick={() => setActiveDocId('dmca')}
              className="hover:text-champagne transition-colors font-medium cursor-pointer"
            >
              DMCA &amp; Copyright Notice
            </button>
          ) : (
            <span className="text-[12px] text-silver/80">© 2026 LUMORA</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg text-[13px] font-semibold bg-champagne text-canvas hover:bg-champagne-hover transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
