export default function AircraftLoader({ text = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center h-screen bg-cockpit-dark">
      <div className="aircraft-loader">
        {/* Clouds */}
        <div className="cloud" />
        <div className="cloud" />
        <div className="cloud" />

        {/* Contrails */}
        <div className="contrail" />
        <div className="contrail" />

        {/* Aircraft SVG */}
        <svg className="plane" width="64" height="64" viewBox="0 0 64 64" fill="none">
          {/* Fuselage */}
          <ellipse cx="32" cy="32" rx="22" ry="5" fill="#1b3a5c" stroke="#00d4ff" strokeWidth="0.5" />
          {/* Nose */}
          <path d="M54 32 L62 31.5 L62 32.5 Z" fill="#00d4ff" opacity="0.8" />
          {/* Tail */}
          <path d="M10 32 L6 24 L12 30 Z" fill="#1b3a5c" stroke="#00d4ff" strokeWidth="0.5" />
          <path d="M10 32 L8 27 L13 31 Z" fill="#0d1b2a" />
          {/* Wings */}
          <path d="M28 27 L38 18 L40 18 L34 27 Z" fill="#112240" stroke="#00d4ff" strokeWidth="0.5" />
          <path d="M28 37 L38 46 L40 46 L34 37 Z" fill="#112240" stroke="#00d4ff" strokeWidth="0.5" />
          {/* Engine glow */}
          <circle cx="8" cy="32" r="2" fill="#00d4ff" opacity="0.6">
            <animate attributeName="opacity" values="0.3;0.8;0.3" dur="1s" repeatCount="indefinite" />
          </circle>
          <circle cx="8" cy="32" r="4" fill="#00d4ff" opacity="0.15">
            <animate attributeName="r" values="3;5;3" dur="1s" repeatCount="indefinite" />
          </circle>
          {/* Cockpit window */}
          <ellipse cx="48" cy="31" rx="3" ry="2" fill="#00d4ff" opacity="0.3" />
          {/* Nav lights */}
          <circle cx="38" cy="18" r="1" fill="#ef4444" opacity="0.8">
            <animate attributeName="opacity" values="0.4;1;0.4" dur="1.5s" repeatCount="indefinite" />
          </circle>
          <circle cx="38" cy="46" r="1" fill="#22c55e" opacity="0.8">
            <animate attributeName="opacity" values="0.4;1;0.4" dur="1.5s" repeatCount="indefinite" />
          </circle>
        </svg>
      </div>

      <p className="loading-text text-sm text-aviation-400 mt-4 font-medium tracking-wider">
        {text}
      </p>

      {/* Runway-style loading bar */}
      <div className="w-40 h-1 bg-cockpit-panel rounded-full mt-3 overflow-hidden runway-progress">
        <div className="h-full bg-gradient-to-r from-aviation-500 to-cockpit-glow rounded-full animate-loading-bar"
          style={{
            animation: 'loadBar 1.5s ease-in-out infinite',
          }}
        />
      </div>

      <style>{`
        @keyframes loadBar {
          0% { width: 0%; margin-left: 0; }
          50% { width: 60%; margin-left: 20%; }
          100% { width: 0%; margin-left: 100%; }
        }
      `}</style>
    </div>
  );
}
