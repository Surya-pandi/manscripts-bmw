"use client";

import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { ArrowRight, ChevronDown, Menu, X, Shield, Wind, Cpu, Gauge, Zap, Disc } from "lucide-react";

const TOTAL_FRAMES = 464;

const getFrameUrl = (index) => {
  const paddedIndex = String(index).padStart(6, "0");
  return `/frames/frame_${paddedIndex}.jpg`;
};

const CHAPTERS = [
  { id: "headlights", label: "Dark Headlights", range: [1, 50] },
  { id: "front", label: "Front View", range: [51, 145] },
  { id: "orbit", label: "Camera Motion", range: [146, 230] },
  { id: "side", label: "Side Profile", range: [231, 310] },
  { id: "exploded", label: "Exploded View", range: [311, 360] },
  { id: "cutaway", label: "Cutaway View", range: [361, 410] },
  { id: "rear", label: "Rear Three-Quarter", range: [411, 464] },
];

export default function Home() {
  const canvasRef = useRef(null);
  const scrollContainerRef = useRef(null);
  const imagesRef = useRef([]);
  const targetFrameRef = useRef(1);
  const currentFrameRef = useRef(1);
  const lastRenderedIndexRef = useRef(null);
  const lenisRef = useRef(null);

  const [currentFrameNum, setCurrentFrameNum] = useState(1);
  const [activeChapter, setActiveChapter] = useState(CHAPTERS[0].label);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOverContent, setIsOverContent] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });

    // Initialize Lenis smooth scroll
    const lenis = new Lenis({
      duration: 2.0,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.6,
      touchMultiplier: 1.0,
    });
    lenisRef.current = lenis;

    // High-DPI responsive canvas resizing
    const resizeCanvas = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = window.innerWidth;
      const height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      const frameIdx = Math.round(currentFrameRef.current);
      const img = imagesRef.current[frameIdx];
      if (img && img.complete) {
        renderFrame(img);
      }
    };

    const renderFrame = (img) => {
      if (!img || !img.complete || img.naturalWidth === 0) return;
      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;

      const isPortrait = ch > cw;
      let scale, nw, nh, nx, ny;

      if (isPortrait) {
        // Mobile portrait: fit car width so the vehicle is fully visible and not cropped
        scale = Math.min(cw / iw, (ch * 0.85) / ih);
        nw = iw * scale;
        nh = ih * scale;
        nx = (cw - nw) / 2;
        ny = (ch - nh) / 2;
      } else {
        // Desktop landscape: cover fit
        scale = Math.max(cw / iw, ch / ih);
        nw = iw * scale;
        nh = ih * scale;
        nx = (cw - nw) / 2;
        ny = (ch - nh) / 2;
      }

      ctx.fillStyle = "#080808";
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, iw, ih, nx, ny, nw, nh);
    };

    // Preload frames
    const images = [];
    imagesRef.current = images;

    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      img.src = getFrameUrl(i);
      if (i === 1) {
        img.onload = () => {
          resizeCanvas();
          renderFrame(img);
        };
      }
      images[i] = img;
    }

    const handleScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset || 0;
      setIsScrolled(scrollY > 40);

      const showcaseContainer = scrollContainerRef.current;
      if (showcaseContainer) {
        const maxShowcaseScroll = showcaseContainer.offsetHeight - window.innerHeight;
        // Frame sequence finishes across 85% of track, holding Frame 464 before content scrolls up
        const frameScrollBudget = maxShowcaseScroll * 0.85;
        const progress = frameScrollBudget > 0 ? Math.min(Math.max(scrollY / frameScrollBudget, 0), 1) : 0;
        targetFrameRef.current = 1 + progress * (TOTAL_FRAMES - 1);

        setIsOverContent(scrollY >= maxShowcaseScroll - 50);
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();
    handleScroll();

    let animationFrameId;
    let frameUpdateTicker = 0;

    const updateLoop = (time) => {
      lenis.raf(time);

      const diff = targetFrameRef.current - currentFrameRef.current;
      const lerpFactor = Math.abs(diff) < 2 ? 0.15 : 0.06;
      currentFrameRef.current += diff * lerpFactor;

      const roundedFrame = Math.round(currentFrameRef.current);
      const clampedFrame = Math.max(1, Math.min(TOTAL_FRAMES, roundedFrame));

      if (clampedFrame !== lastRenderedIndexRef.current) {
        const img = images[clampedFrame];
        if (img && img.complete) {
          renderFrame(img);
          lastRenderedIndexRef.current = clampedFrame;
        }
      }

      frameUpdateTicker++;
      if (frameUpdateTicker % 4 === 0) {
        setCurrentFrameNum(clampedFrame);
        const curChapter = CHAPTERS.find(
          (c) => clampedFrame >= c.range[0] && clampedFrame <= c.range[1]
        );
        if (curChapter) {
          setActiveChapter(curChapter.label);
        }
      }

      animationFrameId = requestAnimationFrame(updateLoop);
    };

    animationFrameId = requestAnimationFrame(updateLoop);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(animationFrameId);
      lenis.destroy();
    };
  }, []);

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element && lenisRef.current) {
      lenisRef.current.scrollTo(element, { offset: -60, duration: 1.6 });
    }
  };

  const jumpToSequence = (targetRatio) => {
    const showcaseContainer = scrollContainerRef.current;
    if (showcaseContainer && lenisRef.current) {
      const maxShowcaseScroll = showcaseContainer.offsetHeight - window.innerHeight;
      lenisRef.current.scrollTo(maxShowcaseScroll * 0.85 * targetRatio, { duration: 1.4 });
    }
  };

  return (
    <div style={{ backgroundColor: "var(--bg)", color: "var(--text)", minHeight: "100vh" }}>
      {/* FIXED FULL-SCREEN RESPONSIVE CANVAS */}
      <canvas
        ref={canvasRef}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          display: "block",
          zIndex: 1,
          pointerEvents: "none",
        }}
      />

      {/* FIXED NAVIGATION */}
      <nav
        className={`fixed top-0 left-0 w-full z-50 transition-all duration-300 mobile-nav-padding ${
          isScrolled ? "glass-nav" : "glass-nav transparent"
        }`}
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          padding: isScrolled ? "14px 32px" : "20px 32px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          transition: "all 0.3s ease",
        }}
      >
        {/* LOGO */}
        <div
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer" }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "15px" }}>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-blue)", transform: "skewX(-18deg)" }}></span>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-navy)", transform: "skewX(-18deg)" }}></span>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-red)", transform: "skewX(-18deg)" }}></span>
          </div>
          <span style={{ fontSize: "18px", fontWeight: "900", letterSpacing: "0.08em", color: "#FFFFFF" }}>
            BMW <span className="hide-on-mobile" style={{ fontWeight: "400", color: "var(--muted-text)", fontSize: "13px", letterSpacing: "0.2em", marginLeft: "4px" }}>MOTORSPORT</span>
          </span>
        </div>

        {/* DESKTOP LINKS */}
        <div className="hide-on-mobile" style={{ display: "flex", alignItems: "center", gap: "28px" }}>
          {[
            { label: "Home", target: "hero" },
            { label: "The Car", target: "the-car" },
            { label: "Design", target: "aerodynamics" },
            { label: "Engineering", target: "engineering" },
            { label: "Technology", target: "specifications" },
            { label: "Performance", target: "performance" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => {
                if (item.target === "hero") {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                } else {
                  scrollToSection(item.target);
                }
              }}
              style={{
                background: "none",
                border: "none",
                color: "#CCCCCC",
                fontSize: "12px",
                fontWeight: "500",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                cursor: "pointer",
                transition: "color 0.2s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = "#FFFFFF")}
              onMouseLeave={(e) => (e.currentTarget.style.color = "#CCCCCC")}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* ACTIONS */}
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <button
            onClick={() => scrollToSection("the-car")}
            className="hide-on-mobile"
            style={{
              background: "transparent",
              border: "1px solid var(--border-light)",
              color: "#FFFFFF",
              padding: "7px 18px",
              fontSize: "11px",
              fontWeight: "600",
              letterSpacing: "0.1em",
              textTransform: "uppercase",
              borderRadius: "2px",
              cursor: "pointer",
              transition: "all 0.2s ease",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.borderColor = "#FFFFFF";
              e.currentTarget.style.backgroundColor = "rgba(255,255,255,0.06)";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.borderColor = "var(--border-light)";
              e.currentTarget.style.backgroundColor = "transparent";
            }}
          >
            Explore
          </button>

          {/* HAMBURGER BUTTON (MOBILE ONLY) */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="mobile-only"
            style={{
              background: "transparent",
              border: "1px solid var(--border-light)",
              color: "#FFFFFF",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "6px 10px",
              borderRadius: "2px",
            }}
          >
            {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </nav>

      {/* MOBILE FULL-SCREEN OVERLAY MENU */}
      {mobileMenuOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(8, 8, 8, 0.98)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            zIndex: 60,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            alignItems: "center",
            gap: "24px",
            padding: "24px",
          }}
        >
          <button
            onClick={() => setMobileMenuOpen(false)}
            style={{
              position: "absolute",
              top: "24px",
              right: "24px",
              background: "none",
              border: "none",
              color: "#FFFFFF",
              cursor: "pointer",
              padding: "8px",
            }}
          >
            <X size={28} />
          </button>

          <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "16px", marginBottom: "16px" }}>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-blue)", transform: "skewX(-18deg)" }}></span>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-navy)", transform: "skewX(-18deg)" }}></span>
            <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-red)", transform: "skewX(-18deg)" }}></span>
          </div>

          {[
            { label: "Home", target: "hero" },
            { label: "The Car", target: "the-car" },
            { label: "Design", target: "aerodynamics" },
            { label: "Engineering", target: "engineering" },
            { label: "Technology", target: "specifications" },
            { label: "Performance", target: "performance" },
          ].map((item) => (
            <button
              key={item.label}
              onClick={() => {
                if (item.target === "hero") {
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  setMobileMenuOpen(false);
                } else {
                  scrollToSection(item.target);
                }
              }}
              style={{
                background: "none",
                border: "none",
                color: "#FFFFFF",
                fontSize: "20px",
                fontWeight: "700",
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                cursor: "pointer",
                padding: "8px 16px",
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}

      {/* FIXED HUD TELEMETRY OVERLAY */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          pointerEvents: "none",
          zIndex: 20,
          opacity: isOverContent ? 0 : 1,
          transition: "opacity 0.4s ease",
        }}
      >
        {/* TELEMETRY */}
        <div
          className="mobile-hud-pos"
          style={{
            position: "absolute",
            bottom: "32px",
            left: "32px",
            display: "flex",
            flexDirection: "column",
            gap: "4px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span
              style={{
                display: "inline-block",
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                backgroundColor: "var(--m-blue)",
                boxShadow: "0 0 8px var(--m-blue)",
              }}
            ></span>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "600",
                letterSpacing: "0.18em",
                textTransform: "uppercase",
                color: "#FFFFFF",
              }}
            >
              {activeChapter}
            </span>
          </div>
          <span
            style={{
              fontSize: "10px",
              color: "var(--muted-text)",
              letterSpacing: "0.15em",
              fontFamily: "monospace",
            }}
          >
            FRAME {String(currentFrameNum).padStart(3, "0")} / {TOTAL_FRAMES}
          </span>
        </div>

        {/* DYNAMIC SCROLL CUE */}
        <div
          onClick={() => scrollToSection("the-car")}
          className="mobile-cue-pos hide-on-mobile"
          style={{
            position: "absolute",
            bottom: "32px",
            right: "32px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            pointerEvents: "auto",
            cursor: "pointer",
            color: currentFrameNum >= 440 ? "#FFFFFF" : "var(--muted-text)",
            fontSize: "11px",
            fontWeight: currentFrameNum >= 440 ? "700" : "500",
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            transition: "all 0.3s ease",
          }}
        >
          <span>{currentFrameNum >= 440 ? "CONTINUE TO FULL SITE" : "SCROLL TO PLAY SEQUENCE"}</span>
          <ChevronDown
            size={14}
            style={{
              opacity: currentFrameNum >= 440 ? 1 : 0.7,
              transform: currentFrameNum >= 440 ? "translateY(2px)" : "none",
              transition: "transform 0.3s ease",
            }}
          />
        </div>

        {/* SEQUENCE DIRECT JUMP BAR (DESKTOP ONLY) */}
        <div
          className="hide-on-mobile"
          style={{
            position: "absolute",
            right: "24px",
            top: "50%",
            transform: "translateY(-50%)",
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            pointerEvents: "auto",
          }}
        >
          {CHAPTERS.map((ch, idx) => {
            const isActive = activeChapter === ch.label;
            return (
              <button
                key={ch.id}
                onClick={() => jumpToSequence(idx / (CHAPTERS.length - 1))}
                title={ch.label}
                style={{
                  width: isActive ? "20px" : "6px",
                  height: "6px",
                  borderRadius: "3px",
                  backgroundColor: isActive ? "#FFFFFF" : "rgba(255,255,255,0.2)",
                  border: "none",
                  cursor: "pointer",
                  transition: "all 0.3s ease",
                  padding: 0,
                }}
              />
            );
          })}
        </div>
      </div>

      {/* FRAME SCROLL TRACK (USER SCROLLS THROUGH 100% OF FRAMES FIRST) */}
      <div
        id="hero"
        ref={scrollContainerRef}
        style={{
          height: "1800vh",
          position: "relative",
        }}
      />

      {/* FULL WEBSITE CONTENT (GLIDES SEAMLESSLY OVER FULL SCREEN CANVAS AFTER 100% FRAMES COMPLETE) */}
      <div
        style={{
          position: "relative",
          zIndex: 30,
          backgroundColor: "#080808",
          borderTop: "1px solid #1E1E1E",
          boxShadow: "0 -30px 80px rgba(0, 0, 0, 0.95)",
        }}
      >
        {/* HERO CONTENT SECTION */}
        <section
          className="mobile-hero-padding"
          style={{
            minHeight: "70vh",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
            <div className="m-stripe">
              <span className="s1"></span>
              <span className="s2"></span>
              <span className="s3"></span>
            </div>
            <span
              style={{
                fontSize: "12px",
                fontWeight: "700",
                letterSpacing: "0.25em",
                color: "var(--muted-text)",
                textTransform: "uppercase",
              }}
            >
              BMW MOTORSPORT
            </span>
          </div>

          <h1
            style={{
              fontSize: "clamp(34px, 7vw, 84px)",
              fontWeight: "900",
              lineHeight: "1.02",
              marginBottom: "24px",
              color: "#FFFFFF",
            }}
          >
            BUILT TO DOMINATE.
          </h1>

          <p
            style={{
              fontSize: "clamp(16px, 2.2vw, 22px)",
              color: "#CCCCCC",
              maxWidth: "760px",
              lineHeight: "1.5",
              marginBottom: "36px",
              fontWeight: "300",
            }}
          >
            Precision engineering. Aerodynamic performance. Motorsport without compromise.
          </p>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "16px" }}>
            <button
              onClick={() => scrollToSection("the-car")}
              className="mobile-btn-full"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "12px",
                backgroundColor: "#FFFFFF",
                color: "#080808",
                padding: "15px 32px",
                fontSize: "12px",
                fontWeight: "700",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                border: "none",
                borderRadius: "2px",
                cursor: "pointer",
                transition: "transform 0.2s ease, background-color 0.2s ease",
              }}
            >
              EXPLORE THE CAR
              <ArrowRight size={16} />
            </button>

            <button
              onClick={() => scrollToSection("engineering")}
              className="mobile-btn-full"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "12px",
                backgroundColor: "transparent",
                color: "#FFFFFF",
                padding: "15px 32px",
                fontSize: "12px",
                fontWeight: "700",
                letterSpacing: "0.12em",
                textTransform: "uppercase",
                border: "1px solid var(--border-light)",
                borderRadius: "2px",
                cursor: "pointer",
                transition: "all 0.2s ease",
              }}
            >
              DISCOVER ENGINEERING
            </button>
          </div>
        </section>

        {/* SECTION 01: THE CAR */}
        <section
          id="the-car"
          className="mobile-section-padding"
          style={{
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "50px", alignItems: "start" }}>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "700",
                  color: "var(--m-blue)",
                  letterSpacing: "0.3em",
                  display: "block",
                  marginBottom: "14px",
                }}
              >
                01 / THE CAR
              </span>
              <h2
                style={{
                  fontSize: "clamp(30px, 5vw, 60px)",
                  fontWeight: "800",
                  lineHeight: "1.05",
                  marginBottom: "20px",
                  color: "#FFFFFF",
                }}
              >
                MORE THAN A MACHINE.
              </h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingTop: "6px" }}>
              <p
                style={{
                  fontSize: "clamp(17px, 2vw, 20px)",
                  color: "#CCCCCC",
                  lineHeight: "1.6",
                  fontWeight: "300",
                }}
              >
                Every surface, line and proportion is shaped around performance.
              </p>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--muted-text)",
                  lineHeight: "1.8",
                }}
              >
                Conceived on the racetrack and sculpted by pure aerodynamic necessity, the BMW Motorsport chassis delivers unprecedented rigidity and ultra-lightweight structural integrity.
              </p>

              <div style={{ display: "flex", gap: "32px", marginTop: "10px", paddingTop: "20px", borderTop: "1px solid var(--border)" }}>
                <div>
                  <span style={{ fontSize: "24px", fontWeight: "800", color: "#FFF", display: "block" }}>100%</span>
                  <span style={{ fontSize: "10px", color: "var(--muted-text)", letterSpacing: "0.15em", textTransform: "uppercase" }}>Motorsport DNA</span>
                </div>
                <div>
                  <span style={{ fontSize: "24px", fontWeight: "800", color: "#FFF", display: "block" }}>50:50</span>
                  <span style={{ fontSize: "10px", color: "var(--muted-text)", letterSpacing: "0.15em", textTransform: "uppercase" }}>Weight Balance</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 02: AERODYNAMICS */}
        <section
          id="aerodynamics"
          className="mobile-section-padding"
          style={{
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "50px", alignItems: "start" }}>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "700",
                  color: "var(--m-blue)",
                  letterSpacing: "0.3em",
                  display: "block",
                  marginBottom: "14px",
                }}
              >
                02 / AERODYNAMICS
              </span>
              <h2
                style={{
                  fontSize: "clamp(30px, 5vw, 60px)",
                  fontWeight: "800",
                  lineHeight: "1.05",
                  marginBottom: "20px",
                  color: "#FFFFFF",
                }}
              >
                DESIGNED BY AIR.
              </h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingTop: "6px" }}>
              <p
                style={{
                  fontSize: "clamp(17px, 2vw, 20px)",
                  color: "#CCCCCC",
                  lineHeight: "1.6",
                  fontWeight: "300",
                }}
              >
                From the front splitter to the rear wing, every aerodynamic element is engineered for stability, efficiency and control.
              </p>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--muted-text)",
                  lineHeight: "1.8",
                }}
              >
                Active air ducts, rear diffusers, and carbon air curtains channel turbulent air across the bodywork, maximizing downforce at extreme speeds without compromising drag.
              </p>

              <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "8px" }}>
                <div style={{ padding: "18px", backgroundColor: "var(--surface)", border: "1px solid var(--border)" }}>
                  <Wind size={18} color="var(--m-blue)" style={{ marginBottom: "8px" }} />
                  <h4 style={{ fontSize: "13px", fontWeight: "700", color: "#FFF", marginBottom: "4px" }}>ACTIVE AERO</h4>
                  <p style={{ fontSize: "11px", color: "var(--muted-text)", lineHeight: "1.5" }}>Dynamic rear wing adjustments based on telemetry.</p>
                </div>
                <div style={{ padding: "18px", backgroundColor: "var(--surface)", border: "1px solid var(--border)" }}>
                  <Shield size={18} color="var(--m-red)" style={{ marginBottom: "8px" }} />
                  <h4 style={{ fontSize: "13px", fontWeight: "700", color: "#FFF", marginBottom: "4px" }}>CARBON SPLITTER</h4>
                  <p style={{ fontSize: "11px", color: "var(--muted-text)", lineHeight: "1.5" }}>Generates intense front downforce for turn-in.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 03: ENGINEERING */}
        <section
          id="engineering"
          className="mobile-section-padding"
          style={{
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "50px", alignItems: "start" }}>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "700",
                  color: "var(--m-blue)",
                  letterSpacing: "0.3em",
                  display: "block",
                  marginBottom: "14px",
                }}
              >
                03 / ENGINEERING
              </span>
              <h2
                style={{
                  fontSize: "clamp(30px, 5vw, 60px)",
                  fontWeight: "800",
                  lineHeight: "1.05",
                  marginBottom: "20px",
                  color: "#FFFFFF",
                }}
              >
                EVERY COMPONENT HAS A PURPOSE.
              </h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingTop: "6px" }}>
              <p
                style={{
                  fontSize: "clamp(17px, 2vw, 20px)",
                  color: "#CCCCCC",
                  lineHeight: "1.6",
                  fontWeight: "300",
                }}
              >
                Reveal the engine, chassis, suspension, cooling, drivetrain and structural systems through a cinematic cutaway.
              </p>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--muted-text)",
                  lineHeight: "1.8",
                }}
              >
                Engineered with proprietary M TwinPower Turbo technology, forged lightweight crankshaft, track-tested dry sump lubrication, and bespoke motorsport suspension geometry.
              </p>

              <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginTop: "8px" }}>
                <div style={{ padding: "18px", backgroundColor: "var(--surface)", border: "1px solid var(--border)" }}>
                  <Cpu size={18} color="var(--m-blue)" style={{ marginBottom: "8px" }} />
                  <h4 style={{ fontSize: "13px", fontWeight: "700", color: "#FFF", marginBottom: "4px" }}>M CHASSIS ECU</h4>
                  <p style={{ fontSize: "11px", color: "var(--muted-text)", lineHeight: "1.5" }}>Millisecond dynamic damping & differential vectoring.</p>
                </div>
                <div style={{ padding: "18px", backgroundColor: "var(--surface)", border: "1px solid var(--border)" }}>
                  <Disc size={18} color="var(--m-red)" style={{ marginBottom: "8px" }} />
                  <h4 style={{ fontSize: "13px", fontWeight: "700", color: "#FFF", marginBottom: "4px" }}>CARBON CERAMIC</h4>
                  <p style={{ fontSize: "11px", color: "var(--muted-text)", lineHeight: "1.5" }}>Fade-free continuous endurance braking performance.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 04: PERFORMANCE */}
        <section
          id="performance"
          className="mobile-section-padding"
          style={{
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div className="mobile-grid-1col" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "50px", alignItems: "start" }}>
            <div>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: "700",
                  color: "var(--m-blue)",
                  letterSpacing: "0.3em",
                  display: "block",
                  marginBottom: "14px",
                }}
              >
                04 / PERFORMANCE
              </span>
              <h2
                style={{
                  fontSize: "clamp(30px, 5vw, 60px)",
                  fontWeight: "800",
                  lineHeight: "1.05",
                  marginBottom: "20px",
                  color: "#FFFFFF",
                }}
              >
                ENGINEERED FOR THE LIMIT.
              </h2>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px", paddingTop: "6px" }}>
              <p
                style={{
                  fontSize: "clamp(17px, 2vw, 20px)",
                  color: "#CCCCCC",
                  lineHeight: "1.6",
                  fontWeight: "300",
                }}
              >
                A racing machine developed around precision, balance and uncompromising performance.
              </p>
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--muted-text)",
                  lineHeight: "1.8",
                }}
              >
                Instantaneous power delivery, razor-sharp throttle response, and seamless gear shifts engineered to shave tenths off every lap on the world's most demanding circuits.
              </p>
            </div>
          </div>
        </section>

        {/* SPECIFICATIONS (RESPONSIVE GRID) */}
        <section
          id="specifications"
          className="mobile-section-padding"
          style={{
            padding: "100px 32px",
            maxWidth: "1280px",
            margin: "0 auto",
            borderTop: "1px solid var(--border)",
          }}
        >
          <div style={{ marginBottom: "48px" }}>
            <span
              style={{
                fontSize: "11px",
                fontWeight: "700",
                color: "var(--muted-text)",
                letterSpacing: "0.3em",
                display: "block",
                marginBottom: "10px",
                textTransform: "uppercase",
              }}
            >
              TECHNICAL ARCHITECTURE
            </span>
            <h2
              style={{
                fontSize: "clamp(26px, 4.5vw, 48px)",
                fontWeight: "800",
                color: "#FFFFFF",
              }}
            >
              SPECIFICATIONS.
            </h2>
          </div>

          <div
            className="mobile-specs-grid"
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "20px",
            }}
          >
            {[
              { label: "ENGINE", value: "M POWER", icon: Zap },
              { label: "DRIVETRAIN", value: "RACING PERFORMANCE", icon: Gauge },
              { label: "BODY", value: "CARBON FIBER", icon: Shield },
              { label: "AERODYNAMICS", value: "TRACK OPTIMIZED", icon: Wind },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  style={{
                    backgroundColor: "var(--surface)",
                    border: "1px solid var(--border)",
                    padding: "28px 22px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    minHeight: "150px",
                    transition: "all 0.3s ease",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: "700",
                        letterSpacing: "0.18em",
                        color: "var(--muted-text)",
                        textTransform: "uppercase",
                      }}
                    >
                      {item.label}
                    </span>
                    <Icon size={16} color="var(--m-blue)" />
                  </div>
                  <div
                    style={{
                      fontSize: "clamp(16px, 2.5vw, 20px)",
                      fontWeight: "800",
                      letterSpacing: "-0.01em",
                      color: "#FFFFFF",
                      textTransform: "uppercase",
                      fontFamily: "Outfit, sans-serif",
                    }}
                  >
                    {item.value}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* MINIMAL BLACK FOOTER */}
        <footer
          style={{
            borderTop: "1px solid var(--border)",
            backgroundColor: "#050505",
            padding: "60px 32px 40px",
          }}
        >
          <div
            style={{
              maxWidth: "1280px",
              margin: "0 auto",
              display: "flex",
              flexDirection: "column",
              gap: "36px",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "20px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "2px", height: "16px" }}>
                  <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-blue)", transform: "skewX(-18deg)" }}></span>
                  <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-navy)", transform: "skewX(-18deg)" }}></span>
                  <span style={{ width: "4px", height: "100%", backgroundColor: "var(--m-red)", transform: "skewX(-18deg)" }}></span>
                </div>
                <span style={{ fontSize: "18px", fontWeight: "900", letterSpacing: "0.08em", color: "#FFFFFF" }}>
                  BMW MOTORSPORT
                </span>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "20px" }}>
                {["The Car", "Engineering", "Technology", "Performance", "Contact"].map((item) => (
                  <button
                    key={item}
                    onClick={() => {
                      if (item === "The Car") scrollToSection("the-car");
                      else if (item === "Engineering") scrollToSection("engineering");
                      else if (item === "Technology") scrollToSection("specifications");
                      else if (item === "Performance") scrollToSection("performance");
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      color: "var(--muted-text)",
                      fontSize: "12px",
                      fontWeight: "500",
                      letterSpacing: "0.05em",
                      cursor: "pointer",
                      textTransform: "uppercase",
                      transition: "color 0.2s ease",
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                paddingTop: "24px",
                borderTop: "1px solid #141414",
                fontSize: "11px",
                color: "#555555",
              }}
            >
              <span>© BMW Motorsport. All rights reserved.</span>
              <span>BUILT TO DOMINATE.</span>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
