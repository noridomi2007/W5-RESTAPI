"use client";

import { useReducedMotion } from "motion/react";
import * as React from "react";
import * as THREE from "three";

import { cn } from "@/lib/utils";

interface ThreeHeroCanvasProps {
  className?: string;
}

export function ThreeHeroCanvas({ className }: ThreeHeroCanvasProps): React.ReactElement {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();
  const [webglUnavailable, setWebglUnavailable] = React.useState(false);

  React.useEffect(() => {
    if (reducedMotion) {
      return;
    }

    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) {
      return;
    }

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglUnavailable(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
    camera.position.set(0, 0.15, 5.2);

    // Studio three-point lighting
    const ambientLight = new THREE.AmbientLight(0xd1fae5, 0.55);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(3.5, 4.2, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x2dd4bf, 2.4);
    rimLight.position.set(-4, -2, -2.5);
    scene.add(rimLight);

    const warmAccentLight = new THREE.PointLight(0xf59e0b, 1.4, 14);
    warmAccentLight.position.set(2.5, -2.2, 2.5);
    scene.add(warmAccentLight);

    const artifactGroup = new THREE.Group();
    scene.add(artifactGroup);

    // Core faceted jade crystal
    const coreGeo = new THREE.IcosahedronGeometry(1.08, 0);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f766e,
      emissive: 0x042f2e,
      emissiveIntensity: 0.45,
      metalness: 0.25,
      roughness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.12,
      reflectivity: 0.9,
      flatShading: true,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    artifactGroup.add(coreMesh);

    // Crisp hairline wireframe cage
    const edgeGeo = new THREE.EdgesGeometry(coreGeo);
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0x5eead4,
      transparent: true,
      opacity: 0.36,
    });
    const edgeLines = new THREE.LineSegments(edgeGeo, edgeMat);
    edgeLines.scale.setScalar(1.015);
    artifactGroup.add(edgeLines);

    // Orbital ring 1: brushed titanium
    const ring1Geo = new THREE.TorusGeometry(1.78, 0.026, 20, 96);
    const ring1Mat = new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      metalness: 0.88,
      roughness: 0.22,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.set(Math.PI * 0.36, Math.PI * 0.18, 0);
    artifactGroup.add(ring1);

    // Orbital ring 2: warm champagne gold
    const ring2Geo = new THREE.TorusGeometry(2.14, 0.018, 16, 96);
    const ring2Mat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.92,
      roughness: 0.25,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.set(-Math.PI * 0.28, -Math.PI * 0.22, 0.4);
    artifactGroup.add(ring2);

    // Subtle spatial particles (48 points)
    const particleCount = 48;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const radius = 2.4 + ((i * 37) % 100) * 0.016;
      const theta = i * 2.39996;
      const y = (((i * 53) % 100) / 100 - 0.5) * 3.4;
      positions[i * 3] = Math.cos(theta) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(theta) * radius;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x99f6e4,
      size: 0.032,
      transparent: true,
      opacity: 0.55,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    const updateSize = (): void => {
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer?.setSize(width, height, false);
    };
    updateSize();

    const resizeObserver = new ResizeObserver(updateSize);
    resizeObserver.observe(container);

    let pointerX = 0;
    let pointerY = 0;
    const handlePointerMove = (event: PointerEvent): void => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }
      pointerX = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointerY = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    container.addEventListener("pointermove", handlePointerMove, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const animate = (now: number): void => {
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += delta;

      const damp = 1 - Math.exp(-5 * delta);
      artifactGroup.rotation.y += (pointerX * 0.42 - artifactGroup.rotation.y) * damp;
      artifactGroup.rotation.x += (-pointerY * 0.28 - artifactGroup.rotation.x) * damp;

      coreMesh.rotation.y += delta * 0.34;
      coreMesh.rotation.x = Math.sin(elapsed * 0.6) * 0.16;
      edgeLines.rotation.copy(coreMesh.rotation);
      artifactGroup.position.y = Math.sin(elapsed * 1.1) * 0.09;

      ring1.rotation.z += delta * 0.22;
      ring2.rotation.z -= delta * 0.16;
      particles.rotation.y += delta * 0.06;

      renderer?.render(scene, camera);
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      container.removeEventListener("pointermove", handlePointerMove);
      resizeObserver.disconnect();
      coreGeo.dispose();
      coreMat.dispose();
      edgeGeo.dispose();
      edgeMat.dispose();
      ring1Geo.dispose();
      ring1Mat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer?.dispose();
    };
  }, [reducedMotion]);

  const showFallback = Boolean(reducedMotion) || webglUnavailable;

  return (
    <div ref={containerRef} className={cn("relative h-full w-full overflow-hidden", className)}>
      {showFallback ? (
        <div className="flex h-full w-full items-center justify-center">
          <div className="h-52 w-52 rounded-full border border-teal-400/25 bg-radial from-teal-500/25 via-teal-900/10 to-transparent shadow-2xl" />
        </div>
      ) : (
        <canvas ref={canvasRef} className="block h-full w-full" aria-hidden="true" />
      )}
    </div>
  );
}
