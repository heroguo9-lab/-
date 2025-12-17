
import React, { useRef, useEffect } from 'react';
import { RainConfig, ObstacleShape } from '../types';

interface RainCanvasProps {
  config: RainConfig;
}

interface ObstacleData {
  x: number;
  y: number;
  type: ObstacleShape;
  // For bitmap based obstacles (text, image, and even primitives for unified rendering)
  maskCanvas?: HTMLCanvasElement;
  contourCanvas?: HTMLCanvasElement;
  width?: number;
  height?: number;
}

interface Impact {
  x: number;
  y: number;
  life: number; // 1.0 to 0
}

interface CollisionResult {
  x: number;
  y: number;
  z: number;
  type: 'ground' | 'obstacle';
  angle: number; // Normal angle of the surface hit
}

// Helper: Convert Hex to RGB for manipulation
const hexToRgb = (hex: string) => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : { r: 165, g: 180, b: 252 };
};

// Helper: Hex to RGBA string
const hexToRgba = (hex: string, alpha: number) => {
  const rgb = hexToRgb(hex);
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${alpha})`;
};

// Helper: Inject alpha into rgb string
const rgbToRgba = (rgb: string, alpha: number) => {
  return rgb.replace('rgb', 'rgba').replace(')', `, ${alpha})`);
};

// Helper: Adjust color saturation/lightness based on depth
// Enhanced for better "Ground Extensibility" and atmospheric depth
const getDepthColor = (baseColor: string, z: number) => {
  const rgb = hexToRgb(baseColor);
  
  // Z=0 (Close/Foreground) -> Vivid, Bright
  // Z=1 (Far/Background) -> Darker, Desaturated, Blue-shifted (Atmosphere)
  
  // Non-linear fade for more dramatic depth
  const fadeCurve = Math.pow(z, 1.5); 
  
  const intensity = 1 - fadeCurve * 0.85; // Drop brightness significantly in back
  const desat = fadeCurve * 0.8; // High desaturation in back
  
  // Calculate luminance (grey)
  const grey = (rgb.r * 0.299 + rgb.g * 0.587 + rgb.b * 0.114);
  
  // Mix original color with grey, then darken
  const r = Math.max(0, ((rgb.r * (1 - desat) + grey * desat) * intensity));
  const g = Math.max(0, ((rgb.g * (1 - desat) + grey * desat) * intensity));
  const b = Math.max(0, ((rgb.b * (1 - desat) + grey * desat) * intensity)); // Keep some blue for atmosphere?
  
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
};

// Helper: Generate collision mask and contour from Text or Image
const generateObstacleBitmap = async (
  type: ObstacleShape, 
  config: RainConfig
): Promise<{ mask: HTMLCanvasElement, contour: HTMLCanvasElement, w: number, h: number } | null> => {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  let width = 300;
  let height = 300;

  if (type === 'text') {
    width = 400 * config.obstacleScale;
    height = 200 * config.obstacleScale;
    canvas.width = width;
    canvas.height = height;
    ctx.font = `900 ${100 * config.obstacleScale}px sans-serif`; // Extra Bold for better hits
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(config.customText || 'RAIN', width / 2, height / 2);
  } else if (type === 'image' && config.customImage) {
     const img = new Image();
     img.src = config.customImage;
     await new Promise((resolve) => { img.onload = resolve; });
     
     // Limit max size for performance
     const maxSize = 350 * config.obstacleScale;
     const ratio = img.width / img.height;
     if (ratio > 1) {
       width = maxSize;
       height = maxSize / ratio;
     } else {
       height = maxSize;
       width = maxSize * ratio;
     }
     canvas.width = width;
     canvas.height = height;
     ctx.drawImage(img, 0, 0, width, height);
  } else {
    return null;
  }

  // Generate Contour
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const contourCanvas = document.createElement('canvas');
  contourCanvas.width = width;
  contourCanvas.height = height;
  const contourCtx = contourCanvas.getContext('2d');
  if (!contourCtx) return null;

  const contourData = contourCtx.createImageData(width, height);
  const cData = contourData.data;

  const getAlpha = (x: number, y: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return 0;
    return data[(y * width + x) * 4 + 3];
  };

  const thickness = Math.max(1, Math.floor(config.obstacleThickness));

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const alpha = data[idx + 3];

      if (alpha > 128) {
        // Check neighbors for edge
        let isEdge = false;
        // Simple 4-neighbor check expanded by thickness roughly
        // Optimized: just check immediate neighbors for now, thickening can be done via line width if vector, 
        // but for bitmap, we just check distance.
        // Fast version:
        if (
             getAlpha(x - 1, y) < 128 || 
             getAlpha(x + 1, y) < 128 || 
             getAlpha(x, y - 1) < 128 || 
             getAlpha(x, y + 1) < 128
           ) {
          isEdge = true;
        }

        if (isEdge) {
          cData[idx] = 255;     // R
          cData[idx + 1] = 255; // G
          cData[idx + 2] = 255; // B
          cData[idx + 3] = 255; // A
        }
      }
    }
  }
  
  contourCtx.putImageData(contourData, 0, 0);

  return { mask: canvas, contour: contourCanvas, w: width, h: height };
};


class Drop {
  x: number;
  y: number;
  z: number; // Depth (0 close, 1 far)
  length: number;
  speed: number;
  canvasHeight: number;
  canvasWidth: number;
  isDead: boolean = false;
  color: string;
  sparklePhase: number;

  constructor(width: number, height: number, config: RainConfig) {
    this.canvasWidth = width;
    this.canvasHeight = height;
    
    // Z determines depth.
    // MODIFIED: Compress depth field (0.0 to 0.4) to ensure most drops are "foreground" and hit the obstacle.
    this.z = Math.random() * 0.4; 
    
    this.x = Math.random() * width;
    this.y = -Math.random() * 100 - 50; 

    const depthFactor = (1 - this.z) * 0.6 + 0.4; 
    this.speed = (18 + Math.random() * 12) * depthFactor * config.dropSpeed;
    this.length = (25 + Math.random() * 15) * depthFactor * config.dropSize;

    this.color = getDepthColor(config.rainColor, this.z);
    this.sparklePhase = Math.random() * Math.PI * 2;
  }

  update(config: RainConfig, obstacle: ObstacleData | null): CollisionResult | null {
    this.y += this.speed;
    this.x += config.wind * (1 - this.z); 

    if (this.x > this.canvasWidth + 50) this.x = -50;
    if (this.x < -50) this.x = this.canvasWidth + 50;
    
    // 1. Ground Collision
    if (this.y > this.canvasHeight) {
      this.isDead = true;
      return { x: this.x, y: this.canvasHeight, z: this.z, type: 'ground', angle: -Math.PI / 2 };
    }

    // 2. Obstacle Collision
    // MODIFIED: Relax Z check slightly to include the compressed range (z < 0.45 cover 0.0-0.4)
    if (config.obstacleEnabled && obstacle && this.z < 0.45) {
      
      // Bitmap Collision
      if (obstacle.maskCanvas && obstacle.width && obstacle.height) {
        const halfW = obstacle.width / 2;
        const halfH = obstacle.height / 2;
        // Simple box check first
        if (Math.abs(this.x - obstacle.x) < halfW && Math.abs(this.y - obstacle.y) < halfH) {
             const localX = Math.floor(this.x - obstacle.x + halfW);
             const localY = Math.floor(this.y - obstacle.y + halfH);
             
             const ctx = obstacle.maskCanvas.getContext('2d');
             const pixel = ctx?.getImageData(localX, localY, 1, 1).data;
             if (pixel && pixel[3] > 128) {
               this.isDead = true;
               return { x: this.x, y: this.y, z: this.z, type: 'obstacle', angle: -Math.PI / 2 };
             }
        }
      }
      // Primitive Collision
      else if (obstacle.type === 'circle') {
        const radius = 60 * config.obstacleScale;
        const dx = this.x - obstacle.x;
        const dy = this.y - obstacle.y;
        if (dx*dx + dy*dy < radius*radius) {
           this.isDead = true;
           const angle = Math.atan2(dy, dx);
           return { 
             x: obstacle.x + Math.cos(angle) * radius, 
             y: obstacle.y + Math.sin(angle) * radius, 
             z: this.z, type: 'obstacle', angle 
           };
        }
      } else if (obstacle.type === 'rectangle') {
        const w = 200 * config.obstacleScale;
        const h = 30 * config.obstacleScale;
        if (Math.abs(this.x - obstacle.x) < w/2 && Math.abs(this.y - obstacle.y) < h/2) {
           this.isDead = true;
           return { x: this.x, y: obstacle.y - h/2, z: this.z, type: 'obstacle', angle: -Math.PI/2 };
        }
      } else if (obstacle.type === 'umbrella') {
          const radius = 90 * config.obstacleScale;
          const dx = this.x - obstacle.x;
          const dy = this.y - obstacle.y;
          if (dx*dx + dy*dy < radius*radius && dy < 0) {
             this.isDead = true;
             const angle = Math.atan2(dy, dx);
             return { 
                x: obstacle.x + Math.cos(angle) * radius, 
                y: obstacle.y + Math.sin(angle) * radius, 
                z: this.z, type: 'obstacle', angle 
             };
          }
      }
    }
    return null;
  }

  draw(ctx: CanvasRenderingContext2D, config: RainConfig, time: number) {
    // Depth scaling
    const depthScale = Math.max(0.1, 1 - this.z); // 1.0 (close) -> 0.1 (far)
    
    // REDUCED HEAD SIZE: Reduced multiplier from 2.0 to 1.3
    const baseSize = 1.3 * config.dropSize * depthScale; 
    
    // Depth of field blur
    let blurRadius = 0;
    if (this.z > 0.3) {
        blurRadius = (this.z - 0.3) * 6; 
    }
    
    if (blurRadius > 0) ctx.filter = `blur(${blurRadius}px)`;
    else ctx.filter = 'none';

    // 1. Draw Tail (Faint Trail)
    // The tail extends backwards from the velocity vector.
    // Approximate vector: dx = -wind*3, dy = -length
    const trailEndX = this.x - config.wind * 4; 
    const trailEndY = this.y - this.length * 1.5;

    const gradient = ctx.createLinearGradient(this.x, this.y, trailEndX, trailEndY);
    // Head of tail (at dot) -> very faint
    gradient.addColorStop(0, rgbToRgba(this.color, 0.2 * depthScale)); 
    // End of tail -> transparent
    gradient.addColorStop(1, 'rgba(0,0,0,0)');

    ctx.beginPath();
    ctx.lineWidth = baseSize * 0.6; 
    ctx.strokeStyle = gradient;
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(trailEndX, trailEndY);
    ctx.stroke();

    // 2. Draw Sparkles in Tail
    // Only for closer/mid-range drops to avoid noise
    if (this.z < 0.6) {
        const numSparkles = 2;
        // Sparkles are white/bright relative to drop
        ctx.fillStyle = "white"; 
        for(let i=1; i<=numSparkles; i++) {
            // Position along the tail (0 = head, 1 = end)
            const t = 0.2 + (i / numSparkles) * 0.5; // Distribute between 20% and 70% down the tail
            
            const sx = this.x + (trailEndX - this.x) * t;
            const sy = this.y + (trailEndY - this.y) * t;
            
            // Twinkle math: sine wave based on time + unique offset + index
            const twinkle = Math.sin(time * 0.008 + this.sparklePhase + i * 1.5) * 0.5 + 0.5;
            
            // Very low alpha for "faint" effect
            const alpha = twinkle * 0.25 * depthScale; 
            
            if (alpha > 0.05) {
                // Save context state for alpha change or just set/reset
                ctx.globalAlpha = alpha;
                ctx.beginPath();
                ctx.arc(sx, sy, 0.8 * config.dropSize, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.globalAlpha = 1; // Reset
    }

    // 3. Draw Head (Glowing Dot)
    // REDUCED BRIGHTNESS: Alpha reduced from 0.95 to 0.7
    ctx.beginPath();
    ctx.fillStyle = rgbToRgba(this.color, 0.7 * depthScale); 
    ctx.arc(this.x, this.y, baseSize, 0, Math.PI * 2);
    ctx.fill();
    
    // Reset filter
    ctx.filter = 'none';
  }
}

class Splash {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  color: string;

  constructor(x: number, y: number, z: number, config: RainConfig, angle: number = -Math.PI / 2) {
    this.x = x;
    this.y = y;
    this.z = z;
    const depthFactor = (1 - z);
    const spread = (Math.random() - 0.5) * 1.5;
    const bounceAngle = angle + spread;
    const speed = (Math.random() * 6 + 3) * depthFactor;

    this.vx = Math.cos(bounceAngle) * speed;
    this.vy = Math.sin(bounceAngle) * speed; 
    
    this.life = 1.0;
    this.size = (Math.random() * 2 + 1) * depthFactor * config.dropSize;
    this.color = config.splashColor;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += 0.5; 
    this.life -= 0.03 + Math.random() * 0.02;
  }

  draw(ctx: CanvasRenderingContext2D) {
    if (this.life <= 0) return;
    ctx.globalAlpha = this.life * (1 - this.z * 0.5);
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

class Mist {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;

  constructor(x: number, y: number, z: number, config: RainConfig) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = (Math.random() - 0.5) * 1 + config.wind * 0.5;
    this.vy = -Math.random() * 0.5 - 0.5; // Upward drift
    this.maxLife = 50 + Math.random() * 50;
    this.life = this.maxLife;
    
    const depthScale = (1 - z) * 0.5 + 0.5;
    this.size = (40 + Math.random() * 40) * depthScale;
    this.color = config.splashColor;
  }
  
  update() {
     this.x += this.vx;
     this.y += this.vy;
     this.life--;
     this.size += 0.3;
  }

  draw(ctx: CanvasRenderingContext2D, maxIntensity: number) {
     const alpha = (this.life / this.maxLife) * (maxIntensity / 100) * 0.15; 
     if (alpha <= 0.001) return;
     
     ctx.globalAlpha = alpha * (1 - this.z * 0.5); 
     ctx.fillStyle = this.color;
     ctx.beginPath();
     ctx.arc(this.x, this.y, this.size, 0, Math.PI*2);
     ctx.fill();
     ctx.globalAlpha = 1;
  }
}

const RainCanvas: React.FC<RainCanvasProps> = ({ config }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const helperCanvasRef = useRef<HTMLCanvasElement>(document.createElement('canvas')); // Offscreen helper
  
  const dropsRef = useRef<Drop[]>([]);
  const splashesRef = useRef<Splash[]>([]);
  const mistRef = useRef<Mist[]>([]);
  const mouseRef = useRef<{x: number, y: number}>({ x: -1000, y: -1000 });
  const obstacleDataRef = useRef<ObstacleData | null>(null);
  const impactsRef = useRef<Impact[]>([]);
  
  const bitmapCacheRef = useRef<{
    type: ObstacleShape;
    text: string;
    image: string | null;
    scale: number;
    data: { mask: HTMLCanvasElement; contour: HTMLCanvasElement; w: number; h: number } | null;
  }>({ type: 'circle', text: '', image: null, scale: 1, data: null });

  useEffect(() => {
    const loadBitmap = async () => {
      const cache = bitmapCacheRef.current;
      if (
        cache.type !== config.obstacleShape || 
        cache.text !== config.customText || 
        cache.image !== config.customImage ||
        cache.scale !== config.obstacleScale
      ) {
         const data = await generateObstacleBitmap(config.obstacleShape, config);
         bitmapCacheRef.current = {
           type: config.obstacleShape,
           text: config.customText,
           image: config.customImage,
           scale: config.obstacleScale,
           data
         };
      }
    };
    loadBitmap();
  }, [config.obstacleShape, config.customText, config.customImage, config.obstacleScale]);


  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;

    const resize = () => {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const handleMouseMove = (e: MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        mouseRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    window.addEventListener('mousemove', handleMouseMove);


    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const now = Date.now();
      
      const cachedBitmap = bitmapCacheRef.current.data;
      const currentObstacle: ObstacleData = {
         x: mouseRef.current.x,
         y: mouseRef.current.y,
         type: config.obstacleShape,
         maskCanvas: cachedBitmap?.mask,
         contourCanvas: cachedBitmap?.contour,
         width: cachedBitmap?.w,
         height: cachedBitmap?.h
      };
      obstacleDataRef.current = currentObstacle;

      // Spawn Drops
      if (dropsRef.current.length < config.rainDensity * 80) {
        for (let i = 0; i < config.rainDensity; i++) {
           dropsRef.current.push(new Drop(canvas.width, canvas.height, config));
        }
      }

      ctx.lineCap = 'round';
      if (config.glowIntensity > 0) {
        ctx.shadowBlur = config.glowIntensity;
        ctx.shadowColor = config.splashColor; 
      }

      // Update & Draw Drops
      for (let i = dropsRef.current.length - 1; i >= 0; i--) {
        const drop = dropsRef.current[i];
        const collision = drop.update(config, currentObstacle);

        if (collision) {
          if (collision.type === 'obstacle') {
             impactsRef.current.push({ x: collision.x, y: collision.y, life: 1.0 });
          } else if (collision.type === 'ground' && config.mistIntensity > 0) {
             // Spawn Mist on Ground
             if (Math.random() < 0.25) { 
                 mistRef.current.push(new Mist(collision.x, collision.y, collision.z, config));
             }
          }

          const splashCount = Math.floor(Math.random() * 2) + 1;
          for (let s = 0; s < splashCount; s++) {
            splashesRef.current.push(new Splash(collision.x, collision.y, collision.z, config, collision.angle));
          }
        }

        if (drop.isDead) dropsRef.current.splice(i, 1);
        else drop.draw(ctx, config, now);
      }

      // Draw Mist (Behind Splashes if possible, or blended)
      // 'lighter' composite makes mist glow
      if (config.mistIntensity > 0) {
          ctx.globalCompositeOperation = 'lighter';
          // Temporarily disable shadow for mist for performance and look
          const prevShadow = ctx.shadowBlur;
          ctx.shadowBlur = 0;
          for (let i = mistRef.current.length - 1; i >= 0; i--) {
            const m = mistRef.current[i];
            m.update();
            if (m.life <= 0) {
                mistRef.current.splice(i, 1);
            } else {
                m.draw(ctx, config.mistIntensity);
            }
          }
          ctx.shadowBlur = prevShadow;
      }

      // Draw Splashes
      ctx.globalCompositeOperation = 'lighter';
      for (let i = splashesRef.current.length - 1; i >= 0; i--) {
        const splash = splashesRef.current[i];
        splash.update();
        if (splash.life <= 0) splashesRef.current.splice(i, 1);
        else splash.draw(ctx);
      }

      // Update Impacts
      for (let i = impactsRef.current.length - 1; i >= 0; i--) {
        impactsRef.current[i].life -= 0.04; 
        if (impactsRef.current[i].life <= 0) impactsRef.current.splice(i, 1);
      }
      
      // --- OBSTACLE RENDER ---
      if (config.obstacleEnabled && impactsRef.current.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.shadowBlur = config.glowIntensity * 1.5;
        ctx.shadowColor = config.splashColor;

        if (currentObstacle.contourCanvas && currentObstacle.width && currentObstacle.height) {
           // === BITMAP OBSTACLE (Text / Image) ===
           // Optimized Light-Map Accumulation Strategy
           const w = currentObstacle.width;
           const h = currentObstacle.height;
           const ox = currentObstacle.x - w/2;
           const oy = currentObstacle.y - h/2;

           const hCanvas = helperCanvasRef.current;
           if (hCanvas.width !== w || hCanvas.height !== h) {
             hCanvas.width = w;
             hCanvas.height = h;
           }
           const hCtx = hCanvas.getContext('2d');
           if (hCtx) {
             hCtx.clearRect(0,0,w,h);
             
             // 1. Draw "Light Map" (All impact glows accumulated)
             // Use 'lighter' so overlapping hits create intense white hotspots, just like vectors.
             hCtx.globalCompositeOperation = 'lighter'; 
             
             impactsRef.current.forEach(imp => {
                // Transform to local space
                const lx = imp.x - ox;
                const ly = imp.y - oy;
                
                // Only draw if within bounds (optimization)
                if (lx < -100 || lx > w + 100 || ly < -100 || ly > h + 100) return;

                const fade = Math.pow(imp.life, 2);
                if (fade < 0.01) return;

                const radius = 100 * imp.life; 
                const g = hCtx.createRadialGradient(lx, ly, 0, lx, ly, radius);
                
                // Gradient from Colored to Transparent
                // We use the full splash color here. 'lighter' blend mode handles the intensity.
                g.addColorStop(0, hexToRgba(config.splashColor, fade));
                g.addColorStop(1, 'rgba(0,0,0,0)');
                
                hCtx.fillStyle = g;
                hCtx.beginPath();
                hCtx.arc(lx, ly, radius, 0, Math.PI*2);
                hCtx.fill();
             });

             // 2. Mask the Light Map with the Contour
             // destination-in: keeps the Light Map ONLY where Contour is opaque.
             hCtx.globalCompositeOperation = 'destination-in';
             hCtx.drawImage(currentObstacle.contourCanvas, 0, 0);

             // 3. Draw the result to Main Canvas
             // 'lighter' on main canvas allows it to blend with rain/splashes
             ctx.drawImage(hCanvas, ox, oy);
           }
        } else {
           // === PRIMITIVE OBSTACLE (Circle/Rect/Umbrella) ===
           // Vector based rendering for perfect sharpness
           const path = new Path2D();
           const scale = config.obstacleScale;
           
           if (config.obstacleShape === 'circle') path.arc(currentObstacle.x, currentObstacle.y, 60 * scale, 0, Math.PI * 2);
           else if (config.obstacleShape === 'rectangle') path.rect(currentObstacle.x - 100*scale, currentObstacle.y - 15*scale, 200*scale, 30*scale);
           else if (config.obstacleShape === 'umbrella') path.arc(currentObstacle.x, currentObstacle.y, 90*scale, Math.PI, 0);
           
           ctx.lineWidth = config.obstacleThickness;
           
           impactsRef.current.forEach(imp => {
             const fade = Math.pow(imp.life, 2); 
             if (fade < 0.01) return;
             const radius = 100 * imp.life; 
             const grad = ctx.createRadialGradient(imp.x, imp.y, 0, imp.x, imp.y, radius);
             
             // Same gradient logic as bitmap for visual consistency
             grad.addColorStop(0, config.splashColor);
             grad.addColorStop(1, 'rgba(0,0,0,0)');
             
             ctx.strokeStyle = grad;
             ctx.globalAlpha = fade; 
             ctx.stroke(path);
           });
        }
      }

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      window.removeEventListener('resize', resize);
      window.removeEventListener('mousemove', handleMouseMove);
      cancelAnimationFrame(animationFrameId);
    };
  }, [config]); 

  return (
    <div ref={containerRef} className="w-full h-full">
      <canvas ref={canvasRef} className="block touch-none" />
    </div>
  );
};

export default RainCanvas;
