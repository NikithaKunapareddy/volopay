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

    // Restrained geometric icosahedron wireframe + subtle nodes
    const icoGeom = new THREE.IcosahedronGeometry(3.1, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x3568f5,
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    });
    const wireMesh = new THREE.Mesh(icoGeom, wireMat);
    group.add(wireMesh);

    const innerGeom = new THREE.OctahedronGeometry(1.7, 0);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x0daa91,
      wireframe: true,
      transparent: true,
      opacity: 0.25,
    });
    const innerMesh = new THREE.Mesh(innerGeom, innerMat);
    group.add(innerMesh);

    const ptsGeom = new THREE.BufferGeometry();
    const positions: number[] = [];
    for (let i = 0; i < 65; i++) {
      positions.push(
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 10,
        (Math.random() - 0.5) * 6
      );
    }
    ptsGeom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: 0x5548e8,
      size: 0.06,
      transparent: true,
      opacity: 0.5,
    });
    const points = new THREE.Points(ptsGeom, ptsMat);
    group.add(points);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      wireMesh.rotation.y += 0.0018;
      wireMesh.rotation.x += 0.0008;
      innerMesh.rotation.y -= 0.0025;
      points.rotation.y += 0.0006;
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
      window.removeEventListener("resize", onResize);
      renderer.dispose();
      icoGeom.dispose();
      wireMat.dispose();
      innerGeom.dispose();
      innerMat.dispose();
      ptsGeom.dispose();
      ptsMat.dispose();
      if (renderer.domElement.parentNode === el) {
        el.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div ref={containerRef} className="pointer-events-none absolute inset-0 overflow-hidden" />;
}
