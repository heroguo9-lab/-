
import React, { useState, useEffect, useRef } from 'react';
import RainCanvas from './components/RainCanvas';
import Controls from './components/Controls';
import { RainConfig, DEFAULT_CONFIG } from './types';
import { Droplets } from 'lucide-react';

const App: React.FC = () => {
  const [config, setConfig] = useState<RainConfig>(DEFAULT_CONFIG);
  const [uiVisible, setUiVisible] = useState(true);
  const [cursorHidden, setCursorHidden] = useState(false);
  const timerRef = useRef<number>(0);

  useEffect(() => {
    const handleMouseMove = () => {
      setCursorHidden(false);
      
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      
      timerRef.current = window.setTimeout(() => {
        setCursorHidden(true);
      }, 5000);
    };

    window.addEventListener('mousemove', handleMouseMove);
    
    // Initial timer start
    timerRef.current = window.setTimeout(() => {
      setCursorHidden(true);
    }, 5000);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className={`relative w-full h-screen bg-slate-950 overflow-hidden font-sans text-slate-200 ${cursorHidden ? 'cursor-none' : 'cursor-default'}`}>
      {/* Background Gradient for Depth */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black z-0 pointer-events-none" />

      {/* The Particle Engine */}
      <div className="absolute inset-0 z-10">
        <RainCanvas config={config} />
      </div>

      {/* UI Overlay */}
      <div className={`absolute inset-0 z-20 pointer-events-none transition-opacity duration-500 ${uiVisible ? 'opacity-100' : 'opacity-0'}`}>
        <div className="absolute top-0 left-0 p-6 md:p-8 w-full max-w-md pointer-events-auto">
          <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden ring-1 ring-white/10">
            <div className="p-5 border-b border-slate-700/50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-500/20 rounded-lg text-indigo-400">
                  <Droplets size={20} />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-white tracking-tight">Neon Rain</h1>
                  <p className="text-xs text-slate-400">Immersive Particle System</p>
                </div>
              </div>
            </div>
            
            <Controls config={config} onChange={setConfig} />
          </div>
        </div>
      </div>

      {/* Visibility Toggle (Sticky) */}
      <button 
        onClick={() => setUiVisible(!uiVisible)}
        className={`absolute bottom-6 right-6 z-30 pointer-events-auto p-3 bg-slate-800/80 backdrop-blur text-slate-300 rounded-full hover:bg-slate-700 hover:text-white transition-all shadow-lg border border-slate-700 ${cursorHidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        aria-label="Toggle UI"
      >
        <Droplets size={24} className={uiVisible ? "opacity-100" : "opacity-50"} />
      </button>

      {/* Instruction Toast */}
      <div className={`absolute bottom-6 left-6 z-20 pointer-events-none md:block hidden transition-opacity duration-500 ${cursorHidden ? 'opacity-0' : 'opacity-100'}`}>
        <p className="text-slate-500 text-sm bg-black/40 px-3 py-1 rounded-full backdrop-blur-sm border border-white/5">
          Tip: Move your mouse to interact with the rain.
        </p>
      </div>
    </div>
  );
};

export default App;
