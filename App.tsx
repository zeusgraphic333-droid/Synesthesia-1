import { useEffect, useRef, useState } from 'react';
import { AudioEngine } from './lib/AudioEngine';
import { Experience } from './lib/Experience';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<AudioEngine | null>(null);
  const experienceRef = useRef<Experience | null>(null);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (!canvasRef.current) return;
    
    const audioEngine = new AudioEngine();
    engineRef.current = audioEngine;

    const experience = new Experience(canvasRef.current, audioEngine);
    experienceRef.current = experience;

    return () => {
      experience.dispose();
      audioEngine.pause();
    };
  }, []);

  useEffect(() => {
    if (!started || !containerRef.current || !experienceRef.current || !engineRef.current) return;

    // ScrollTrigger to drive U_TRANSITION and Audio Mix
    ScrollTrigger.create({
      trigger: containerRef.current,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const progress = self.progress;
        experienceRef.current?.setTransition(progress);
        engineRef.current?.setMix(progress);
      }
    });

    // Sharp, aggressive GSAP reveals for typography (Swiss Style)
    const sections = gsap.utils.toArray('.scroll-section');
    sections.forEach((section: any) => {
      const title = section.querySelector('.gsap-title');
      const subtitle = section.querySelector('.gsap-subtitle');
      const footer = section.querySelectorAll('.gsap-footer');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: "top 65%",
          toggleActions: "play none none reverse"
        }
      });

      if (title) {
        tl.fromTo(title, 
          { yPercent: 120, clipPath: 'inset(0% 0% 100% 0%)' },
          { yPercent: 0, clipPath: 'inset(0% 0% 0% 0%)', duration: 1.4, ease: "expo.out" }
        );
      }
      
      if (subtitle) {
        tl.fromTo(subtitle, 
          { x: -50, opacity: 0 },
          { x: 0, opacity: 1, duration: 1.2, ease: "expo.out" },
          "-=1.0"
        );
      }

      if (footer.length) {
        tl.fromTo(footer,
          { y: 20, opacity: 0 },
          { y: 0, opacity: 1, duration: 1, ease: "expo.out", stagger: 0.2 },
          "-=0.8"
        );
      }
    });

    return () => {
      ScrollTrigger.getAll().forEach(t => t.kill());
    };
  }, [started]);

  const handleStart = async () => {
    if (engineRef.current) {
      const track1 = "https://raw.githubusercontent.com/zeusgraphic333-droid/Cosmic-Synesthesia/main/worry%20(ultra%20slowed)%20(1).mp3";
      const track2 = "https://raw.githubusercontent.com/zeusgraphic333-droid/Cosmic-Synesthesia/main/Better%20Alone%20(1).mp3";
      
      await engineRef.current.init(track1, track2);
      await engineRef.current.play();
      setStarted(true);
      window.scrollTo(0, 0);
    }
  };

  return (
    <div className="relative w-full bg-black font-sans text-white overflow-x-hidden selection:bg-white selection:text-black">
      {/* 3D Background */}
      <div className="fixed inset-0 z-0">
        <canvas ref={canvasRef} className="w-full h-full outline-none" />
      </div>
      
      {/* Start Overlay */}
      {!started && (
        <div className="fixed inset-0 flex flex-col items-center justify-center z-50 transition-opacity duration-1000 bg-black backdrop-blur-md">
          <h1 className="text-5xl md:text-8xl font-black tracking-tighter mb-4 text-center uppercase">Synesthesia</h1>
          <p className="max-w-md text-center text-zinc-400 mb-12 text-xs md:text-sm font-medium tracking-widest uppercase">
            Primordial Chaos to Mathematical Order
          </p>
          <button 
            onClick={handleStart}
            className="group relative px-12 py-4 bg-white text-black font-bold uppercase tracking-[0.2em] text-xs hover:bg-black hover:text-white border border-transparent hover:border-white transition-all duration-300"
          >
            Enter Experience / Play Audio
          </button>
        </div>
      )}

      {/* Scrollable Content Overlay */}
      {started && (
        <div ref={containerRef} className="relative z-10 w-full pointer-events-none">
          
          {/* Section 1: Intro (Primordial Chaos) */}
          <section className="scroll-section h-[100vh] w-full flex flex-col justify-center p-8 md:p-16 lg:p-24 snap-start">
            <div className="overflow-hidden pointer-events-auto mix-blend-difference mb-4">
              <h1 className="gsap-title text-7xl md:text-[14vw] font-black leading-[0.85] tracking-tighter text-white uppercase origin-left">
                CHAOS.
              </h1>
            </div>
            <div className="max-w-2xl pointer-events-auto mix-blend-difference">
              <p className="gsap-subtitle text-xl md:text-4xl font-medium tracking-tight text-zinc-300">
                Primordial entropy. Frequencies tearing through the void.
              </p>
            </div>
          </section>

          {/* Section 2: TRANSITION */}
          <section className="scroll-section h-[100vh] w-full flex flex-col items-end justify-center p-8 md:p-16 lg:p-24 text-right snap-start">
            <div className="overflow-hidden pointer-events-auto mix-blend-difference mb-4">
              <h2 className="gsap-title text-6xl md:text-[12vw] font-black leading-[0.85] tracking-tighter text-white uppercase origin-right">
                TRANSITION.
              </h2>
            </div>
            <div className="max-w-3xl pointer-events-auto mix-blend-difference">
              <p className="gsap-subtitle text-xl md:text-4xl font-medium tracking-tight text-zinc-300">
                The collapse of randomness. Magnetic alignment initiated.
              </p>
            </div>
          </section>

          {/* Section 3: ORDER */}
          <section className="scroll-section h-[100vh] w-full flex flex-col justify-end p-8 md:p-16 lg:p-24 pointer-events-auto snap-start">
            <div className="flex-1 flex flex-col justify-center max-w-4xl">
              <div className="overflow-hidden mix-blend-difference mb-4">
                <h2 className="gsap-title text-7xl md:text-[14vw] font-black leading-[0.85] tracking-tighter text-white uppercase origin-left">
                  ORDER.
                </h2>
              </div>
              <div className="max-w-2xl mix-blend-difference">
                <p className="gsap-subtitle text-xl md:text-4xl font-medium tracking-tight text-zinc-300">
                  Absolute mathematical geometry. The brutalist truth.
                </p>
              </div>
            </div>
            
            <footer className="w-full pt-16 mt-auto border-t-[1px] border-white/20 flex flex-col md:flex-row justify-between items-start md:items-end text-[10px] md:text-xs font-bold tracking-[0.2em] uppercase text-white mix-blend-difference">
              <div className="gsap-footer mb-4 md:mb-0">
                Creative Director: Khalid Mohamed
              </div>
              <div className="gsap-footer">
                ID: 2025003620
              </div>
            </footer>
          </section>

        </div>
      )}
    </div>
  );
}
