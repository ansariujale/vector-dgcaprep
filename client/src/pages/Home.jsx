import { useEffect, useMemo, useRef } from 'react';
import { ArrowRight, Compass, FileText, Layers, Upload, Plane } from 'lucide-react';

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0B0B0C] relative overflow-hidden">
      <BubbleField />
      <GlowBlob />
      <div className="pointer-events-none absolute inset-0 dust-layer opacity-[0.45]" />
      <div className="pointer-events-none absolute -top-40 -left-32 w-[520px] h-[520px] bg-[radial-gradient(circle_at_center,_rgba(59,130,246,0.24),_transparent_65%)] opacity-40" />
      <div className="pointer-events-none absolute -bottom-48 right-[-120px] w-[560px] h-[560px] bg-[radial-gradient(circle_at_center,_rgba(14,165,233,0.18),_transparent_65%)] opacity-60" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 w-52 h-52 -translate-x-1/2 -rotate-6 border border-white/5 rounded-3xl" />
      <Plane className="pointer-events-none absolute right-16 top-40 w-24 h-24 text-white/8 -rotate-6 hidden sm:block" />
      <div className="pointer-events-none absolute -top-6 left-3 hidden lg:block opacity-[0.06]">
        <div className="flex items-center gap-3">
          <span className="h-16 w-16 rounded-3xl bg-[#0F0F10] flex items-center justify-center border border-white/10">
            <svg width="36" height="32" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white/90" aria-hidden="true">
              <path d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z" stroke="currentColor" />
            </svg>
          </span>
          <span>
            <span className="block text-3xl font-extrabold tracking-tight text-white">Vector</span>
            <span className="block text-xs uppercase tracking-[0.18em] text-gray-400">Workspace OS</span>
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-5 py-7 relative z-10">
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2">
            <span className="h-10 w-10 rounded-xl bg-[#0F0F10]/70 border border-white/10 flex items-center justify-center backdrop-blur-xl">
              <svg width="28" height="25" viewBox="0 0 28 25" fill="none" xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white/90" aria-hidden="true">
                <path d="M2.74273 10.4703H0.746094L6.50912 24.4928H8.27887C8.27887 24.4928 9.01775 17.104 14.2688 10.4703C20.7579 2.27257 27.7461 0.492798 27.7461 0.492798C27.7461 0.492798 19.578 1.89505 13.3612 8.31302C9.21444 12.0094 6.50912 19.4231 6.50912 19.4231L2.74273 10.4703Z" stroke="currentColor" />
              </svg>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold tracking-tight text-white">Vector</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <a href="/login" className="rounded-full bg-[#161618]/60 border border-white/10 px-4 py-2 text-sm font-semibold text-gray-200 hover:bg-white/10 transition-colors backdrop-blur-xl">
              Sign in
            </a>
          </div>
        </div>

        <div className="mt-12 grid lg:grid-cols-2 gap-10 items-start">
          <div className="min-w-0">
            <h1 className="mt-4 font-extrabold tracking-tight leading-[1.26] text-3xl sm:text-4xl lg:text-5xl">
              A clean, focused workspace for exams.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#E0E0E0] leading-relaxed max-w-xl">
              Vector helps you generate notes, practice questions, and organize PDFs with a fast, minimal interface.
            </p>
            <div className="mt-6 flex flex-col items-start gap-3">
              <a href="/signup" className="inline-flex items-center gap-2 rounded-2xl bg-amber-500 px-5 py-3 text-base font-semibold text-black hover:bg-amber-400 transition-colors shadow-[0_18px_40px_rgba(0,0,0,0.55)]">
                Get started
                <ArrowRight size={18} />
              </a>
              <div className="text-sm text-gray-400">
                Already have an account?{' '}
                <a href="/login" className="text-gray-200 font-semibold hover:text-white transition-colors">Sign in</a>
              </div>
            </div>
          </div>

          <div id="overview" className="rounded-3xl bg-[#161618]/70 p-5 shadow-[0_26px_80px_rgba(0,0,0,0.55)] border border-white/10 backdrop-blur-2xl">
            <div className="flex items-center justify-between gap-3 mb-4">
              <p className="text-sm font-semibold text-gray-200">Product Overview</p>
              <p className="text-[11px] text-gray-500">Vector</p>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Feature title="Explore" desc="Generate notes, content, and explanations quickly." icon={Compass} />
              <Feature title="My PDFs" desc="Upload, tag, and practice from your materials." icon={Upload} />
              <Feature title="Quiz" desc="Daily challenges and topic practice." icon={FileText} />
              <Feature title="Flashcards" desc="Review, generate, and manage cards." icon={Layers} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function GlowBlob() {
  const blobRef = useRef(null);
  const targetRef = useRef({ x: 0, y: 0 });
  const posRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const blob = blobRef.current;
    if (!blob) return;

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const w = window.innerWidth || 0;
    const h = window.innerHeight || 0;
    targetRef.current = { x: w * 0.55, y: h * 0.25 };
    posRef.current = { x: targetRef.current.x, y: targetRef.current.y };

    if (reduce) {
      blob.style.transform = `translate3d(${Math.round(posRef.current.x)}px, ${Math.round(posRef.current.y)}px, 0) translate(-50%, -50%)`;
      return;
    }

    let raf = 0;

    const onMove = (e) => {
      const x = typeof e?.clientX === 'number' ? e.clientX : w * 0.55;
      const y = typeof e?.clientY === 'number' ? e.clientY : h * 0.25;
      targetRef.current.x = x;
      targetRef.current.y = y;
    };

    const tick = () => {
      const pos = posRef.current;
      const target = targetRef.current;
      pos.x += (target.x - pos.x) * 0.06;
      pos.y += (target.y - pos.y) * 0.06;
      blob.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y)}px, 0) translate(-50%, -50%)`;
      raf = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      <div
        ref={blobRef}
        className="vector-glow-blob pointer-events-none absolute left-0 top-0"
        style={{
          width: 'clamp(280px, 58vw, 560px)',
          height: 'clamp(280px, 58vw, 560px)',
          mixBlendMode: 'screen',
          willChange: 'transform, filter',
        }}
      >
        <div
          className="vector-glow-layer vector-glow-layer-outer absolute"
          style={{
            inset: '-24%',
            opacity: 0.14,
            filter: 'blur(140px)',
            background:
              'radial-gradient(circle at 35% 30%, rgba(59,130,246,0.26), rgba(168,85,247,0.16) 46%, rgba(34,211,238,0.10) 66%, rgba(0,0,0,0) 80%)',
            animation: 'vectorHue 24s linear infinite, vectorBreath 14s ease-in-out infinite, vectorMorph 22s ease-in-out infinite',
          }}
        />
        <div
          className="vector-glow-layer absolute inset-0"
          style={{
            opacity: 0.32,
            filter: 'blur(110px)',
            background:
              'radial-gradient(circle at 30% 28%, rgba(59,130,246,0.40), rgba(168,85,247,0.22) 42%, rgba(34,211,238,0.14) 64%, rgba(0,0,0,0) 76%)',
            animation: 'vectorHue 20s linear infinite, vectorBreath 10.5s ease-in-out infinite, vectorMorph 16s ease-in-out infinite',
          }}
        />
        <div
          className="vector-glow-layer vector-glow-layer-inner absolute inset-0"
          style={{
            opacity: 0.24,
            filter: 'blur(56px)',
            background:
              'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.16), rgba(59,130,246,0.10) 34%, rgba(0,0,0,0) 58%)',
            animation: 'vectorHue 20s linear infinite, vectorBreath 10.5s ease-in-out infinite, vectorMorph 13s ease-in-out infinite',
          }}
        />
      </div>
      <style>{`
        .vector-glow-layer {
          border-radius: 42% 58% 55% 45% / 44% 40% 60% 56%;
        }
        .vector-glow-layer-outer {
          border-radius: 46% 54% 52% 48% / 50% 45% 55% 50%;
        }
        .vector-glow-layer-inner {
          border-radius: 48% 52% 46% 54% / 52% 46% 54% 48%;
        }
        @keyframes vectorHue {
          0% { filter: hue-rotate(0deg) saturate(1.15); }
          100% { filter: hue-rotate(95deg) saturate(1.35); }
        }
        @keyframes vectorBreath {
          0%, 100% { opacity: 0.22; }
          50% { opacity: 0.34; }
        }
        @keyframes vectorMorph {
          0% { border-radius: 42% 58% 55% 45% / 44% 40% 60% 56%; }
          33% { border-radius: 52% 48% 43% 57% / 50% 56% 44% 50%; }
          66% { border-radius: 46% 54% 60% 40% / 44% 50% 50% 56%; }
          100% { border-radius: 42% 58% 55% 45% / 44% 40% 60% 56%; }
        }
        @media (prefers-reduced-motion: reduce) {
          .vector-glow-blob { animation: none !important; }
        }
      `}</style>
    </>
  );
}

function Feature({ title, desc, icon: Icon }) {
  return (
    <div className="rounded-2xl bg-[#0F0F10]/65 border border-white/10 p-6 transition-all duration-200 hover:border-white/20 hover:bg-[#131317]/70 hover:shadow-[0_18px_40px_rgba(0,0,0,0.65)] hover:scale-[1.02]">
      <div className="flex items-center gap-2">
        {Icon && (
          <div className="h-7 w-7 rounded-xl bg-white/5 flex items-center justify-center">
            <Icon size={16} className="text-cockpit-glow" />
          </div>
        )}
        <p className="text-sm font-semibold text-gray-200">{title}</p>
      </div>
      <p className="mt-2 text-xs text-gray-400 leading-relaxed">{desc}</p>
    </div>
  );
}

function BubbleField() {
  const containerRef = useRef(null);
  const bubbleRefs = useRef([]);

  const bubbles = useMemo(() => {
    let s = 1337;
    const rand = () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) % 10000) / 10000;
    };
    const palette = [
      ['rgba(59,130,246,0.40)', 'rgba(59,130,246,0)'],
      ['rgba(14,165,233,0.40)', 'rgba(14,165,233,0)'],
      ['rgba(168,85,247,0.34)', 'rgba(168,85,247,0)'],
      ['rgba(34,211,238,0.34)', 'rgba(34,211,238,0)'],
    ];
    const out = [];
    for (let i = 0; i < 26; i++) {
      const x = Math.round((8 + rand() * 84) * 10) / 10;
      const y = Math.round((8 + rand() * 84) * 10) / 10;
      const size = Math.round(34 + rand() * 110);
      const radius = Math.round(120 + rand() * 150);
      const push = Math.round(18 + rand() * 42);
      const dur = 7.5 + rand() * 10.5;
      const delay = -1 * (rand() * 6);
      const op = 0.06 + rand() * 0.12;
      const [c1, c2] = palette[Math.floor(rand() * palette.length)];
      out.push({ x, y, size, radius, push, dur, delay, op, c1, c2 });
    }
    return out;
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let rect = null;
    let raf = 0;

    const reset = () => {
      for (const node of bubbleRefs.current) {
        if (node) node.style.transform = 'translate3d(0px, 0px, 0)';
      }
    };

    const onMove = (e) => {
      if (!rect) rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;

      if (cx < 0 || cy < 0 || cx > rect.width || cy > rect.height) {
        reset();
        return;
      }

      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        for (let i = 0; i < bubbles.length; i++) {
          const node = bubbleRefs.current[i];
          if (!node) continue;
          const b = bubbles[i];
          const bx = (b.x / 100) * rect.width;
          const by = (b.y / 100) * rect.height;
          const dx = bx - cx;
          const dy = by - cy;
          const dist = Math.sqrt(dx * dx + dy * dy);
          const r = b.radius;
          if (dist >= r) {
            node.style.transform = 'translate3d(0px, 0px, 0)';
            continue;
          }
          const strength = (r - dist) / r;
          const nx = dist > 0.001 ? dx / dist : 0;
          const ny = dist > 0.001 ? dy / dist : -1;
          const push = strength * b.push;
          node.style.transform = `translate3d(${(nx * push).toFixed(2)}px, ${(ny * push).toFixed(2)}px, 0)`;
        }
      });
    };

    const onResize = () => { rect = null; };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', reset);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', reset);
    };
  }, [bubbles]);

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0">
      {bubbles.map((b, idx) => (
        <div key={`${b.x}-${b.y}-${b.size}`} className="absolute" style={{ left: `${b.x}%`, top: `${b.y}%` }}>
          <div style={{ transform: 'translate(-50%, -50%)' }}>
            <div
              ref={(node) => { bubbleRefs.current[idx] = node; }}
              style={{ transition: 'transform 160ms ease-out', willChange: 'transform' }}
            >
              <div
                className="bubble-float rounded-full blur-xl"
                style={{
                  width: b.size,
                  height: b.size,
                  opacity: b.op,
                  background: `radial-gradient(circle at 30% 30%, ${b.c1}, ${b.c2} 70%)`,
                  animationDuration: `${b.dur}s`,
                  animationDelay: `${b.delay}s`,
                }}
              />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
