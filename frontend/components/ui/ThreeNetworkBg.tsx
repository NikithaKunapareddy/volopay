"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export function ThreeNetworkBg() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const width = el.clientWidth || 600;
    const height = el.clientHeight || 800;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.z = 9;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      return;
    }
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Outer icosahedron lattice in Electric Blue
    const icoGeom = new THREE.IcosahedronGeometry(3.2, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x3578f6,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const wireMesh = new THREE.Mesh(icoGeom, wireMat);
    group.add(wireMesh);

    // Inner octahedron in Emerald Green
    const innerGeom = new THREE.OctahedronGeometry(1.75, 0);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
      transparent: true,
      opacity: 0.3,
    });
    const innerMesh = new THREE.Mesh(innerGeom, innerMat);
    group.add(innerMesh);

    // Multi-spectrum orbital rings (Violet, Orange, Red)
    const ringData = [
      { radius: 2.55, color: 0x8b5cf6, rx: Math.PI / 3, ry: 0.4 },
      { radius: 2.95, color: 0xf97316, rx: -Math.PI / 4, ry: -0.6 },
      { radius: 3.55, color: 0xf16a73, rx: Math.PI / 5, ry: 1.1 },
    ];
    const rings: { mesh: THREE.Mesh; geom: THREE.TorusGeometry; mat: THREE.MeshBasicMaterial }[] = [];
    ringData.forEach((r) => {
      const geom = new THREE.TorusGeometry(r.radius, 0.018, 10, 64);
      const mat = new THREE.MeshBasicMaterial({
        color: r.color,
        transparent: true,
        opacity: 0.38,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.rotation.x = r.rx;
      mesh.rotation.y = r.ry;
      group.add(mesh);
      rings.push({ mesh, geom, mat });
    });

    // Multi-spectrum particle field
    const ptsGeom = new THREE.BufferGeometry();
    const positions: number[] = [];
    const colors: number[] = [];
    const palette = [
      new THREE.Color(0x10b981),
      new THREE.Color(0x3578f6),
      new THREE.Color(0x8b5cf6),
      new THREE.Color(0xf97316),
      new THREE.Color(0xf16a73),
    ];
    for (let i = 0; i < 95; i++) {
      positions.push(
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 11,
        (Math.random() - 0.5) * 6.5
      );
      const col = palette[i % palette.length];
      colors.push(col.r, col.g, col.b);
    }
    ptsGeom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    ptsGeom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    const ptsMat = new THREE.PointsMaterial({
      size: 0.08,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
    });
    const points = new THREE.Points(ptsGeom, ptsMat);
    group.add(points);

    let targetRx = 0;
    let targetRy = 0;
    const onPointerMove = (e: PointerEvent) => {
      targetRy = ((e.clientX / window.innerWidth) - 0.5) * 0.45;
      targetRx = -((e.clientY / window.innerHeight) - 0.5) * 0.35;
    };
    window.addEventListener("pointermove", onPointerMove);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      wireMesh.rotation.y += 0.002;
      wireMesh.rotation.x += 0.0009;
      innerMesh.rotation.y -= 0.003;
      points.rotation.y += 0.0007;
      rings.forEach((r, i) => {
        r.mesh.rotation.z += (i % 2 === 0 ? 0.0022 : -0.0018);
      });
      group.rotation.x += (targetRx - group.rotation.x) * 0.05;
      group.rotation.y += (targetRy - group.rotation.y) * 0.05;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      icoGeom.dispose();
      wireMat.dispose();
      innerGeom.dispose();
      innerMat.dispose();
      rings.forEach((r) => {
        r.geom.dispose();
        r.mat.dispose();
      });
      ptsGeom.dispose();
      ptsMat.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
