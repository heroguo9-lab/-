
import React, { useRef } from 'react';
import { RainConfig, ObstacleShape } from '../types';
import { Wind, Zap, Sliders, Layers, MousePointer2, Circle, Square, Umbrella, PenTool, Type, Image as ImageIcon, Upload, CloudFog } from 'lucide-react';

interface ControlsProps {
  config: RainConfig;
  onChange: (newConfig: RainConfig) => void;
}

const Controls: React.FC<ControlsProps> = ({ config, onChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (key: keyof RainConfig, value: any) => {
    onChange({ ...config, [key]: value });
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          onChange({ 
            ...config, 
            customImage: event.target.result as string,
            obstacleShape: 'image' // Auto-switch to image mode
          });
        }
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="p-5 space-y-6 max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
      
      {/* Colors */}
      <div className="space-y-3">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Zap size={12} />
          <span>Appearance</span>
        </label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs mb-1.5 text-slate-300">Rain Color</label>
            <div className="flex items-center gap-2 bg-slate-950/50 p-1 rounded-lg border border-slate-700/50">
              <input
                type="color"
                value={config.rainColor}
                onChange={(e) => handleChange('rainColor', e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-none bg-transparent"
              />
              <span className="text-xs font-mono text-slate-400">{config.rainColor}</span>
            </div>
          </div>
          <div>
            <label className="block text-xs mb-1.5 text-slate-300">Splash Glow</label>
            <div className="flex items-center gap-2 bg-slate-950/50 p-1 rounded-lg border border-slate-700/50">
              <input
                type="color"
                value={config.splashColor}
                onChange={(e) => handleChange('splashColor', e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-none bg-transparent"
              />
              <span className="text-xs font-mono text-slate-400">{config.splashColor}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Physics */}
      <div className="space-y-4">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Sliders size={12} />
          <span>Physics</span>
        </label>

        {/* Speed */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Drop Speed</span>
            <span className="text-indigo-400 font-mono">{(config.dropSpeed * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.1"
            max="3.0"
            step="0.1"
            value={config.dropSpeed}
            onChange={(e) => handleChange('dropSpeed', parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>

        {/* Density */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Density (Spawn Rate)</span>
            <span className="text-indigo-400 font-mono">{config.rainDensity}</span>
          </div>
          <input
            type="range"
            min="1"
            max="20"
            step="1"
            value={config.rainDensity}
            onChange={(e) => handleChange('rainDensity', parseInt(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>

        {/* Wind */}
        <div>
          <div className="flex justify-between text-xs mb-1">
             <span className="flex items-center gap-1 text-slate-300"><Wind size={10}/> Wind</span>
            <span className="text-indigo-400 font-mono">{config.wind.toFixed(1)}</span>
          </div>
          <input
            type="range"
            min="-3"
            max="3"
            step="0.1"
            value={config.wind}
            onChange={(e) => handleChange('wind', parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>
      </div>

       {/* Effects */}
       <div className="space-y-4">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
          <Layers size={12} />
          <span>Effects</span>
        </label>

        {/* Size */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Particle Size</span>
            <span className="text-indigo-400 font-mono">{(config.dropSize * 100).toFixed(0)}%</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="3.0"
            step="0.1"
            value={config.dropSize}
            onChange={(e) => handleChange('dropSize', parseFloat(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>

        {/* Glow */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="text-slate-300">Glow Intensity</span>
            <span className="text-indigo-400 font-mono">{config.glowIntensity}</span>
          </div>
          <input
            type="range"
            min="0"
            max="50"
            step="1"
            value={config.glowIntensity}
            onChange={(e) => handleChange('glowIntensity', parseInt(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>

        {/* Mist */}
        <div>
          <div className="flex justify-between text-xs mb-1">
            <span className="flex items-center gap-1 text-slate-300"><CloudFog size={10}/> Mist Intensity</span>
            <span className="text-indigo-400 font-mono">{config.mistIntensity}</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={config.mistIntensity}
            onChange={(e) => handleChange('mistIntensity', parseInt(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
          />
        </div>

        {/* Obstacle Controls */}
        <div className="space-y-3 pt-2 border-t border-slate-700/50">
           <div className="flex items-center justify-between">
             <span className="flex items-center gap-2 text-xs text-slate-300">
               <MousePointer2 size={12} />
               Interactive Obstacle
             </span>
             <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                checked={config.obstacleEnabled} 
                onChange={(e) => handleChange('obstacleEnabled', e.target.checked)}
                className="sr-only peer" 
              />
              <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
           </div>

           {config.obstacleEnabled && (
             <>
               <div className="grid grid-cols-5 gap-2">
                 {(['circle', 'rectangle', 'umbrella', 'text', 'image'] as ObstacleShape[]).map((shape) => (
                   <button
                     key={shape}
                     onClick={() => handleChange('obstacleShape', shape)}
                     className={`flex flex-col items-center justify-center p-2 rounded-lg border text-xs transition-all ${
                       config.obstacleShape === shape
                         ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-300 shadow-[0_0_10px_rgba(99,102,241,0.2)]'
                         : 'bg-slate-900/50 border-slate-700 text-slate-400 hover:bg-slate-800 hover:border-slate-600'
                     }`}
                     title={shape}
                   >
                     {shape === 'circle' && <Circle size={16} />}
                     {shape === 'rectangle' && <Square size={16} />}
                     {shape === 'umbrella' && <Umbrella size={16} />}
                     {shape === 'text' && <Type size={16} />}
                     {shape === 'image' && <ImageIcon size={16} />}
                   </button>
                 ))}
               </div>

               {/* Dynamic Inputs based on shape */}
               {config.obstacleShape === 'text' && (
                 <div>
                   <label className="block text-xs mb-1 text-slate-300">Text Content</label>
                   <input 
                    type="text" 
                    value={config.customText} 
                    onChange={(e) => handleChange('customText', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-sm text-white focus:border-indigo-500 outline-none"
                    maxLength={10}
                   />
                 </div>
               )}

               {config.obstacleShape === 'image' && (
                 <div>
                   <label className="block text-xs mb-1 text-slate-300">Upload Image (Transparent PNG)</label>
                   <button 
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 border-dashed rounded py-2 text-xs text-slate-300 transition-colors"
                   >
                     <Upload size={12} />
                     {config.customImage ? 'Change Image' : 'Select Image'}
                   </button>
                   <input 
                    ref={fileInputRef}
                    type="file" 
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                   />
                 </div>
               )}
               
               {/* Obstacle Scale */}
               <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Obstacle Scale</span>
                    <span className="text-indigo-400 font-mono">{(config.obstacleScale * 100).toFixed(0)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.2"
                    max="3.0"
                    step="0.1"
                    value={config.obstacleScale}
                    onChange={(e) => handleChange('obstacleScale', parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
                  />
                </div>

               {/* Obstacle Thickness Slider */}
               <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="flex items-center gap-1 text-slate-300"><PenTool size={10}/> Outline Thickness</span>
                    <span className="text-indigo-400 font-mono">{config.obstacleThickness.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.1"
                    value={config.obstacleThickness}
                    onChange={(e) => handleChange('obstacleThickness', parseFloat(e.target.value))}
                    className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400"
                  />
                </div>
             </>
           )}
        </div>
      </div>
    </div>
  );
};

export default Controls;
