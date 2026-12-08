import { FileText, Printer, X } from 'lucide-react';

export default function MedicalBookletModal({ html, onClose }) {
  if (!html) return null;

  return (
    <div className="fc-veil fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-md sm:p-6">
      <div className="fc-rise flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-white/10 bg-white fc-e3">
        <div className="fc-weave flex items-center justify-between gap-4 fc-brand px-4 py-4 text-white sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-white/15 bg-white/10 p-2 backdrop-blur-md"><FileText className="h-5 w-5" /></div>
            <div>
              <h2 className="font-display text-sm font-bold">Medical booklet</h2>
              <p className="text-xs text-emerald-100/70">Print the document or close the preview.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-2 text-emerald-100 transition-all duration-200 ease-in-out hover:bg-white/10 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <iframe id="pdf-preview-frame" title="Medical booklet PDF preview" srcDoc={html} className="min-h-0 flex-1 border-0 bg-slate-100" />
        <div className="flex flex-col-reverse gap-2 border-t border-slate-200/70 bg-white p-3 sm:flex-row sm:justify-end sm:px-6">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600 transition-all duration-200 ease-in-out hover:bg-slate-100">Close</button>
          <button type="button" onClick={() => document.getElementById('pdf-preview-frame')?.contentWindow?.print()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-emerald-500 to-emerald-600 px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-inset ring-white/20 fc-e1 transition-all duration-200 ease-in-out hover:to-emerald-700 hover:fc-e2 active:scale-[0.99]"><Printer className="h-4 w-4" /> Print</button>
        </div>
      </div>
    </div>
  );
}
