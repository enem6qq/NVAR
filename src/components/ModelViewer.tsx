"use client";
import { Component, Suspense, type ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { Bounds, Center, OrbitControls, useGLTF, ContactShadows } from "@react-three/drei";

function Model({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  return <primitive object={scene} />;
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

/** Drehbare Ansicht eines 3D-Modells (GLB, z. B. Export aus SketchUp) */
export default function ModelViewer({ url, errorText = "Modell konnte nicht geladen werden." }: { url: string; errorText?: string }) {
  return (
    <Boundary fallback={<p className="grid h-full place-items-center p-6 text-center text-sm text-muted">{errorText}</p>}>
      <Canvas shadows dpr={[1, 2]} camera={{ position: [3, 2.2, 4], fov: 38 }}>
        <color attach="background" args={["#ece7de"]} />
        <hemisphereLight args={["#fffaf0", "#b9ae9c", 1]} />
        <directionalLight position={[4, 6, 5]} intensity={1.6} castShadow />
        <directionalLight position={[-4, 3, -2]} intensity={0.4} />
        <Suspense fallback={null}>
          <Bounds fit clip observe margin={1.25}>
            <Center top>
              <Model url={url} />
            </Center>
          </Bounds>
          <ContactShadows position={[0, 0, 0]} opacity={0.3} scale={20} blur={2.4} far={4} />
        </Suspense>
        <OrbitControls makeDefault enablePan={false} maxPolarAngle={Math.PI / 2 - 0.03} />
      </Canvas>
    </Boundary>
  );
}
