import { AlertCircle, MessageSquare, X } from 'lucide-react';

export const FafLogo = ({ className = 'h-9 w-9', dark = true }) => (
  <svg viewBox="0 0 200 200" className={className} aria-hidden="true" role="img" preserveAspectRatio="xMidYMid meet">
    {dark && <rect width="200" height="200" fill="#1a1a1a" />}
    <path d="M32 72 h40 v13 h-26 v20 h22 v13 h-22 v40 h-14 z" fill="#ffffff" />
    <path d="M78 72 h20 l28 84 h-15 l-6 -20 h-30 l-6 20 h-15 z M92 84 l-10 34 h20 z" fill="#ffffff" />
    <path d="M64 122 L108 90 L135 90 L91 122 Z" fill="#ff7a00" />
    <path d="M68 138 L112 106 L135 106 L91 138 Z" fill="#ff9a1f" />
    <path d="M72 150 L116 118 L135 118 L91 150 Z" fill="#ff7a00" />
    <path d="M138 72 h40 v13 h-26 v20 h22 v13 h-22 v40 h-14 z" fill="#ffffff" />
  </svg>
);

/* -------------------------------------------------------------------------
   Star rating
------------------------------------------------------------------------- */
export const StarRating = ({ value = 0, onChange = null, size = 'md', showValue = false }) => {
  const sizeMap = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-5 w-5' };
  const cls = sizeMap[size] || sizeMap.md;
  const interactive = typeof onChange === 'function';
  return (
    <div className="inline-flex items-center gap-1">
      <div className="inline-flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= Math.round(value);
          return (
            <button
              key={star}
              type="button"
              disabled={!interactive}
              onClick={() => interactive && onChange(star)}
              aria-label={interactive ? `Rate ${star} star${star > 1 ? 's' : ''}` : undefined}
              className={`${interactive ? 'cursor-pointer transition-transform duration-150 hover:scale-110' : 'cursor-default pointer-events-none'}`}
            >
              <svg className={`${cls} ${filled ? 'fill-amber-400 text-amber-400' : 'fill-slate-100 text-slate-300'}`} viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            </button>
          );
        })}
      </div>
      {showValue && <span className="tnum text-xs font-semibold text-slate-600">{value ? value.toFixed(1) : '—'}</span>}
    </div>
  );
};

export const ChatNotificationToast = ({ message, onDismiss }) => {
  if (!message) return null;
  return (
    <div role="status" className="fixed right-4 top-20 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-teal-200 bg-white p-4 text-sm text-slate-800 shadow-xl">
      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
      <span className="flex-1">{message}</span>
      <button type="button" onClick={onDismiss} className="text-slate-400 hover:text-slate-700" aria-label="Dismiss chat notification">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------
   Global styles
------------------------------------------------------------------------- */
export const GlobalStyles = () => (
  <style>{`
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;450;500;600;700&family=Sora:wght@600;700;800&display=swap');

    :root {
      --ink: #0f172a;
      --brand-900: #0b3b3e;
      --canvas: #e9eef0;
      --canvas-2: #eef3f3;
    }

    .fc-canvas {
      background-color: var(--canvas);
      background-image: linear-gradient(180deg, var(--canvas-2) 0%, var(--canvas) 42%, #e4eaec 100%);
      background-attachment: fixed;
    }

    .fc-brand {
      background-color: #0b3b3e;
      background-image: radial-gradient(130% 130% at 0% 0%, #115e59 0%, #0b3b3e 58%, #062a2c 100%);
      color: #fff;
    }
    .fc-brand-alt {
      background-color: #0b3b3e;
      background-image: radial-gradient(130% 130% at 100% 0%, #0f766e 0%, #0b3b3e 70%);
      color: #fff;
    }

    html { -webkit-text-size-adjust: 100%; }
    body {
      font-family: 'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif;
      font-feature-settings: 'cv02','cv03','cv04','ss01';
      color: var(--ink);
    }
    .font-display { font-family: 'Sora', 'Inter', ui-sans-serif, system-ui, sans-serif; letter-spacing: -0.022em; }
    .tnum { font-variant-numeric: tabular-nums; }

    ::selection { background: rgba(5, 150, 105, 0.16); color: #064e3b; }

    .fc-field { position: fixed; inset: 0; pointer-events: none; z-index: 0; }
    .fc-field::before {
      content: ''; position: absolute; inset: 0;
      background:
        radial-gradient(900px 480px at 12% -8%, rgba(16,185,129,0.13), transparent 62%),
        radial-gradient(760px 420px at 96% 4%, rgba(13,148,136,0.11), transparent 60%),
        radial-gradient(680px 520px at 50% 108%, rgba(100,116,139,0.10), transparent 64%);
    }
    .fc-field::after {
      content: ''; position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, rgba(15,23,42,0.035) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(15,23,42,0.035) 1px, transparent 1px);
      background-size: 56px 56px;
      mask-image: radial-gradient(ellipse 85% 60% at 50% 0%, #000 35%, transparent 78%);
      -webkit-mask-image: radial-gradient(ellipse 85% 60% at 50% 0%, #000 35%, transparent 78%);
    }

    .fc-auth-field { position: fixed; inset: 0; pointer-events: none; z-index: 0; overflow: hidden; }
    .fc-auth-field::before {
      content: ''; position: absolute; inset: 0;
      background:
        radial-gradient(1100px 620px at 8% -10%, rgba(16,185,129,0.22), transparent 60%),
        radial-gradient(900px 560px at 100% 8%, rgba(13,148,136,0.20), transparent 58%),
        radial-gradient(900px 700px at 50% 118%, rgba(11,59,62,0.16), transparent 62%);
    }
    .fc-auth-field::after {
      content: ''; position: absolute; inset: 0;
      background-image:
        linear-gradient(to right, rgba(15,23,42,0.05) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(15,23,42,0.05) 1px, transparent 1px);
      background-size: 48px 48px;
      mask-image: radial-gradient(ellipse 90% 65% at 50% 0%, #000 30%, transparent 80%);
      -webkit-mask-image: radial-gradient(ellipse 90% 65% at 50% 0%, #000 30%, transparent 80%);
    }

    @keyframes fcFloat {
      0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
      50% { transform: translate3d(0, -18px, 0) scale(1.03); }
    }
    .fc-orb { animation: fcFloat 9s ease-in-out infinite; }
    .fc-orb-slow { animation: fcFloat 13s ease-in-out infinite; }

    @keyframes fcPulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.5; transform: scale(1.15); }
    }
    .fc-pulse { animation: fcPulse 2s ease-in-out infinite; }

    .fc-weave {
      background-image: repeating-linear-gradient(135deg, rgba(255,255,255,0.05) 0 1px, transparent 1px 11px);
    }

    .fc-e1 { box-shadow: 0 1px 2px rgba(15,23,42,0.04), 0 1px 3px rgba(15,23,42,0.03); }
    .fc-e2 { box-shadow: 0 1px 2px rgba(15,23,42,0.05), 0 10px 26px -14px rgba(15,23,42,0.22); }
    .fc-e3 { box-shadow: 0 2px 4px rgba(15,23,42,0.06), 0 24px 56px -22px rgba(11,59,62,0.42); }

    @keyframes fcRise { from { opacity: 0; transform: translateY(10px) scale(0.985); } to { opacity: 1; transform: none; } }
    @keyframes fcVeil { from { opacity: 0; } to { opacity: 1; } }
    @keyframes fcSweep { from { background-position: 200% 0; } to { background-position: -200% 0; } }
    @keyframes fcSlideIn { from { opacity: 0; transform: translateX(24px); } to { opacity: 1; transform: none; } }
    @keyframes fcBarGrow { from { transform: scaleY(0); } to { transform: scaleY(1); } }
    .fc-rise { animation: fcRise 220ms cubic-bezier(0.22, 1, 0.36, 1) both; }
    .fc-veil { animation: fcVeil 160ms ease-out both; }
    .fc-slide-in { animation: fcSlideIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both; }
    .fc-bar { animation: fcBarGrow 500ms cubic-bezier(0.22, 1, 0.36, 1) both; transform-origin: bottom; }
    .fc-skeleton {
      background: linear-gradient(90deg, #eef2f6 25%, #f8fafc 50%, #eef2f6 75%);
      background-size: 200% 100%;
      animation: fcSweep 1.4s linear infinite;
    }

    @media (prefers-reduced-motion: reduce) {
      .fc-rise, .fc-veil, .fc-skeleton, .fc-orb, .fc-orb-slow, .fc-pulse, .fc-slide-in, .fc-bar { animation: none !important; }
      * { transition-duration: 1ms !important; }
    }

    :where(button, a, input, select, textarea):focus-visible {
      outline: 2px solid #059669; outline-offset: 2px; border-radius: 10px;
    }

    .fc-scroll::-webkit-scrollbar { width: 10px; height: 10px; }
    .fc-scroll::-webkit-scrollbar-thumb { background: rgba(100,116,139,0.28); border-radius: 999px; border: 3px solid transparent; background-clip: content-box; }
    .fc-scroll::-webkit-scrollbar-thumb:hover { background: rgba(100,116,139,0.45); background-clip: content-box; }
    .fc-scroll::-webkit-scrollbar-track { background: transparent; }
  `}</style>
);

/* -------------------------------------------------------------------------
   Time helpers
------------------------------------------------------------------------- */

export const FieldError = ({ id, message }) => (message ? (
  <p id={id} role="alert" className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-rose-600">
    <AlertCircle className="mt-px h-3.5 w-3.5 shrink-0" aria-hidden="true" />
    <span>{message}</span>
  </p>
) : null);
