"use client";

import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { KEYS, type KeyDef } from "@/lib/keyboardLayout";

interface SceneProps {
  pressedRef: MutableRefObject<Set<string>>;
  onKey: (key: KeyDef) => void;
  caps: boolean;
  shift: boolean;
}

const isLetter = (s?: string) => !!s && /^[A-Za-z]$/.test(s);

function useLabelTexture(def: KeyDef) {
  const texture = useMemo(() => {
    const pxH = 128;
    const pxW = Math.round(def.w * pxH);
    const canvas = document.createElement("canvas");
    canvas.width = pxW;
    canvas.height = pxH;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.clearRect(0, 0, pxW, pxH);
      ctx.fillStyle = "#26231d";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const family = '"Courier New", Courier, monospace';
      if (def.kind === "char" && def.sh && !isLetter(def.sh)) {
        ctx.font = `bold 52px ${family}`;
        ctx.fillText(def.sh, pxW / 2, pxH * 0.32);
        ctx.fillText(def.ch ?? "", pxW / 2, pxH * 0.72);
      } else if (def.kind === "char") {
        ctx.font = `bold 72px ${family}`;
        ctx.fillText(def.label, pxW / 2, pxH / 2 + 4);
      } else if (def.label) {
        ctx.font = `bold ${def.label.length > 4 ? 40 : 48}px ${family}`;
        ctx.fillText(def.label, pxW / 2, pxH / 2 + 2);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }, [def]);

  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}

const KEY_H = 0.55;
const KEY_D = 0.92;

function Key({
  def,
  pressedRef,
  onKey,
  active,
}: {
  def: KeyDef;
  pressedRef: MutableRefObject<Set<string>>;
  onKey: (key: KeyDef) => void;
  active: boolean;
}) {
  const group = useRef<THREE.Group>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const hover = useRef(false);
  const texture = useLabelTexture(def);

  const color = useMemo(() => {
    if (def.kind === "enter") return "#d88a3c";
    if (def.kind === "char" || def.kind === "space") return "#ddd5bd";
    return "#a8a08a";
  }, [def.kind]);

  useFrame((_, delta) => {
    const g = group.current;
    const m = mat.current;
    if (!g || !m) return;
    const pressed = pressedRef.current.has(def.code);
    g.position.y = THREE.MathUtils.damp(g.position.y, pressed ? -0.22 : 0, 32, delta);
    const target = pressed ? 0.9 : active ? 0.55 : hover.current ? 0.25 : 0;
    m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, target, 20, delta);
  });

  const press = () => {
    pressedRef.current.add(def.code);
    onKey(def);
  };
  const release = () => {
    pressedRef.current.delete(def.code);
  };

  return (
    <group ref={group} position={[def.x, 0.075, def.z]}>
      <group position={[0, 0, 0]}>
        <RoundedBox
          args={[def.w - 0.1, KEY_H, KEY_D]}
          radius={0.09}
          smoothness={3}
          castShadow
          receiveShadow
          onPointerDown={(e) => {
            e.stopPropagation();
            press();
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            release();
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            hover.current = true;
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            hover.current = false;
            release();
            document.body.style.cursor = "";
          }}
        >
          <meshStandardMaterial
            ref={mat}
            color={color}
            roughness={0.55}
            metalness={0.05}
            emissive="#39ff88"
            emissiveIntensity={0}
          />
        </RoundedBox>
        <mesh position={[0, KEY_H / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[def.w * 0.85, 0.85]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function CameraRig() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / size.height;
    const fov = (cam.fov * Math.PI) / 180;
    const needW = 18;
    const dist = Math.max(13, needW / aspect / 2 / Math.tan(fov / 2));
    const elev = 0.95;
    cam.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
    cam.lookAt(0, 0, 0);
    // shift the keyboard toward the lower part of the screen, below the terminal overlay
    cam.setViewOffset(size.width, size.height, 0, -size.height * 0.2, size.width, size.height);
    cam.updateProjectionMatrix();
  }, [camera, size]);
  return null;
}

function Board({ pressedRef, onKey, caps, shift }: SceneProps) {
  const rig = useRef<THREE.Group>(null);
  const led = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state, delta) => {
    const g = rig.current;
    if (g) {
      const t = state.clock.elapsedTime;
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, state.pointer.x * 0.12, 3, delta);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, 0.05 - state.pointer.y * 0.04, 3, delta);
      g.position.y = Math.sin(t * 0.8) * 0.06;
    }
    if (led.current) {
      led.current.emissiveIntensity = THREE.MathUtils.damp(
        led.current.emissiveIntensity,
        caps ? 2.2 : 0.05,
        14,
        delta,
      );
    }
  });

  return (
    <group ref={rig}>
      <group rotation={[0.1, 0, 0]}>
        <RoundedBox args={[15.9, 0.7, 5.9]} radius={0.22} smoothness={4} position={[0, -0.55, 0]} receiveShadow castShadow>
          <meshStandardMaterial color="#3a3832" roughness={0.7} metalness={0.15} />
        </RoundedBox>
        {/* recessed key plate */}
        <mesh position={[0, -0.19, 0]} receiveShadow>
          <boxGeometry args={[15.5, 0.04, 5.4]} />
          <meshStandardMaterial color="#1b1a17" roughness={0.9} />
        </mesh>
        {/* caps-lock LED */}
        <mesh position={[6.9, -0.19, -2.72]}>
          <boxGeometry args={[0.35, 0.06, 0.12]} />
          <meshStandardMaterial ref={led} color="#113d22" emissive="#39ff88" emissiveIntensity={0.05} />
        </mesh>
        {KEYS.map((def) => (
          <Key
            key={def.code}
            def={def}
            pressedRef={pressedRef}
            onKey={onKey}
            active={(def.kind === "caps" && caps) || (def.kind === "shift" && shift)}
          />
        ))}
      </group>
    </group>
  );
}

export default function KeyboardScene(props: SceneProps) {
  // This module is loaded with next/dynamic { ssr: false }, so it only ever
  // renders in the browser; no mount gate is needed.
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: 35, near: 0.1, far: 200, position: [0, 10, 8] }}
      gl={{ antialias: true, alpha: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <CameraRig />
      <ambientLight intensity={0.9} />
      <hemisphereLight args={["#fff4dc", "#0a1a10", 0.6]} />
      <directionalLight
        position={[-6, 14, 8]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-12}
        shadow-camera-right={12}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />
      <pointLight position={[0, 4, -6]} intensity={40} color="#39ff88" distance={30} />
      <Board {...props} />
      <ContactShadows position={[0, -1.0, 0]} opacity={0.65} scale={26} blur={2.6} far={3} />
    </Canvas>
  );
}
