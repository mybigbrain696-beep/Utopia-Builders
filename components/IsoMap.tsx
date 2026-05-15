/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/
import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { Canvas, useFrame, useThree, ThreeElements } from '@react-three/fiber';
import { MapControls, Environment, SoftShadows, Instance, Instances, Float, useTexture, Outlines, OrthographicCamera, PerspectiveCamera, PointerLockControls, OrbitControls, Stars, SpotLight } from '@react-three/drei';
import * as THREE from 'three';
import { MathUtils } from 'three';
import { Grid, BuildingType, TileData, GameMode, Dimension } from '../types';
import { BUILDINGS, getBuildingDimensions } from '../constants';

// Fix for TypeScript not recognizing R3F elements in JSX
declare global {
  namespace JSX {
    interface IntrinsicElements extends ThreeElements {}
  }
}

// --- Constants & Helpers ---
const getGridToWorld = (x: number, y: number, gridSize: number) => {
  const worldOffset = gridSize / 2 - 0.5;
  return [x - worldOffset, 0, y - worldOffset] as [number, number, number];
};
const getHash = (x: number, y: number) => Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
const getRandomRange = (min: number, max: number) => Math.random() * (max - min) + min;

// Shared Geometries
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const cylinderGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
const coneGeo = new THREE.ConeGeometry(1, 1, 4);
const sphereGeo = new THREE.SphereGeometry(1, 8, 8);
const torusGeo = new THREE.TorusGeometry(1, 0.05, 16, 100);
const planeGeo = new THREE.PlaneGeometry(1, 1);

// --- 1. Advanced Procedural Buildings ---

// FIX: Wrap component in React.memo to ensure TypeScript recognizes it as a component that accepts a 'key' prop.
const WindowBlock = React.memo(({ position, scale }: { position: [number, number, number], scale: [number, number, number] }) => (
  <mesh geometry={boxGeo} position={position} scale={scale}>
    <meshStandardMaterial color="#bfdbfe" emissive="#bfdbfe" emissiveIntensity={0.2} roughness={0.1} metalness={0.8} />
  </mesh>
));


const Turbine = () => {
    const bladeRef = useRef<THREE.Group>(null);
    useFrame((state) => {
        if (bladeRef.current) {
            bladeRef.current.rotation.z = state.clock.elapsedTime * 3;
        }
    });
    return (
        <group ref={bladeRef}>
            <mesh>
                <boxGeometry args={[0.05, 1, 0.05]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI * 2/3]}>
                <boxGeometry args={[0.05, 1, 0.05]} />
                <meshStandardMaterial color="white" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI * 4/3]}>
                <boxGeometry args={[0.05, 1, 0.05]} />
                <meshStandardMaterial color="white" />
            </mesh>
        </group>
    );
};

interface BuildingMeshProps {
  type: BuildingType;
  baseColor: string;
  x: number;
  y: number;
  opacity?: number;
  transparent?: boolean;
  grid?: Grid;
}

const TrafficLightModel = ({ x, y, yOffset, accentMat, cylinderGeo, boxGeo, sphereGeo, commonProps }: any) => {
  const lightRef = useRef<THREE.Group>(null);
  const cycleOffset = (Math.round(x) + Math.round(y)) % 2 === 0 ? 0 : 5;
  
  useFrame((state) => {
    if (!lightRef.current) return;
    const isRed = ((state.clock.elapsedTime + cycleOffset) % 10) < 5;
    const redLight = lightRef.current.children[2] as THREE.Mesh;
    const greenLight = lightRef.current.children[3] as THREE.Mesh;
    
    if (redLight && redLight.material instanceof THREE.MeshStandardMaterial) {
      redLight.material.emissiveIntensity = isRed ? 2 : 0.1;
      redLight.material.color.set(isRed ? '#ff0000' : '#440000');
    }
    if (greenLight && greenLight.material instanceof THREE.MeshStandardMaterial) {
      greenLight.material.emissiveIntensity = isRed ? 0.1 : 2;
      greenLight.material.color.set(isRed ? '#004400' : '#00ff00');
    }
  });

  return (
    <group ref={lightRef} position={[0, -yOffset, 0]}>
      <mesh {...commonProps} material={accentMat} geometry={cylinderGeo} scale={[0.05, 0.8, 0.05]} position={[0, 0.4, 0]} />
      <mesh {...commonProps} material={accentMat} geometry={boxGeo} scale={[0.15, 0.3, 0.15]} position={[0, 0.8, 0]} />
      <mesh position={[0, 0.85, 0.08]} geometry={sphereGeo} scale={[0.03, 0.03, 0.03]}>
        <meshStandardMaterial color="#ff0000" emissive="#ff0000" emissiveIntensity={2} />
      </mesh>
      <mesh position={[0, 0.75, 0.08]} geometry={sphereGeo} scale={[0.03, 0.03, 0.03]}>
        <meshStandardMaterial color="#00ff00" emissive="#00ff00" emissiveIntensity={0.1} />
      </mesh>
    </group>
  );
};

const ProceduralBuilding = React.memo(({ type, baseColor, x, y, opacity = 1, transparent = false, grid }: BuildingMeshProps) => {
  const hash = getHash(x, y);
  const variant = Math.floor(hash * 100); // 0-99
  
  // Multi-tile buildings cannot be randomly rotated without breaking their logical grid footprint.
  const dims = getBuildingDimensions(type);
  const isMultiTile = dims.width > 1 || dims.height > 1;
  const rotation = isMultiTile ? 0 : Math.floor(hash * 4) * (Math.PI / 2);
  
  // Color variation
  const color = useMemo(() => {
    const c = new THREE.Color(baseColor);
    // Shift hue and lightness slightly based on hash
    c.offsetHSL(hash * 0.1 - 0.05, 0, hash * 0.2 - 0.1);
    return c;
  }, [baseColor, hash]);

  const mainMat = useMemo(() => new THREE.MeshStandardMaterial({ color, flatShading: true, opacity, transparent, roughness: 0.8 }), [color, opacity, transparent]);
  const accentMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.7), flatShading: true, opacity, transparent }), [color, opacity, transparent]);
  const roofMat = useMemo(() => new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.5).offsetHSL(0,0,-0.1), flatShading: true, opacity, transparent }), [color, opacity, transparent]);

  const commonProps = { castShadow: true, receiveShadow: true };

  // Buildings are built assuming y=0 is ground level within their group
  // Adjust vertical position to sit on top of ground tile (approx -0.3)
  const yOffset = -0.3;

  return (
    <group rotation={[0, rotation, 0]} position={[0, yOffset, 0]}>
      {(() => {
        switch (type) {
          case BuildingType.EcoPower:
            return (
              <group position={[0, -yOffset, 0]}>
                <mesh {...commonProps} material={accentMat} geometry={cylinderGeo} scale={[0.1, 1, 0.1]} position={[0, 0.5, 0]} />
                <group position={[0, 1, 0.05]}>
                   <Turbine />
                </group>
              </group>
            );

          case BuildingType.CommunityCenter:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.35, 0]} scale={[0.9, 0.7, 0.7]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.1, 0.36]} scale={[0.2, 0.2, 0.05]} />
                <WindowBlock position={[0.3, 0.4, 0.36]} scale={[0.15, 0.15, 0.05]} />
                <WindowBlock position={[-0.3, 0.4, 0.36]} scale={[0.15, 0.15, 0.05]} />
                <mesh {...commonProps} material={roofMat} geometry={boxGeo} position={[0, 0.75, 0]} scale={[1, 0.1, 0.8]} />
              </>
            );

          case BuildingType.UrbanFarm:
             return (
              <group position={[0, -yOffset - 0.29, 0]}>
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                    <planeGeometry args={[0.9, 0.9]} />
                    <meshStandardMaterial color="#3f6212" />
                </mesh>
                {[...Array(6)].map((_, i) => (
                  <mesh key={i} position={[(i%3)*0.25 - 0.25, 0.05, Math.floor(i/3)*0.3 - 0.15]} geometry={boxGeo} scale={[0.15, 0.1, 0.25]}>
                    <meshStandardMaterial color="#4ade80" />
                  </mesh>
                ))}
              </group>
            );

          case BuildingType.InclusivePlayground:
            return (
              <group position={[0, -yOffset - 0.25, 0]}>
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                    <planeGeometry args={[0.9, 0.9]} />
                    <meshStandardMaterial color="#fef08a" />
                </mesh>
                <mesh {...commonProps} position={[-0.2, 0.2, -0.2]} geometry={cylinderGeo} scale={[0.1, 0.4, 0.1]}>
                  <meshStandardMaterial color="#ef4444" />
                </mesh>
                <mesh {...commonProps} position={[0.2, 0.1, 0.2]} geometry={boxGeo} scale={[0.5, 0.2, 0.5]}>
                  <meshStandardMaterial color="#3b82f6" />
                </mesh>
              </group>
            );

          case BuildingType.PublicLibrary:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.5, 0]} scale={[0.8, 1, 0.8]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 1.1, 0]} scale={[0.9, 0.2, 0.9]} />
                <WindowBlock position={[0, 0.6, 0.41]} scale={[0.5, 0.6, 0.05]} />
              </>
            );

          case BuildingType.Office:
            const height = 1.2 + hash * 0.8;
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, height/2, 0]} scale={[0.8, height, 0.8]} />
                {Array.from({ length: Math.floor(height * 4) }).map((_, i) => (
                  <WindowBlock key={i} position={[0, 0.15 + i * 0.25, 0]} scale={[0.82, 0.1, 0.82]} />
                ))}
              </>
            );

          case BuildingType.ShoppingMall:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.4, 0]} scale={[0.9, 0.8, 0.5]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.3, 0.3]} scale={[0.8, 0.6, 0.2]} />
                <WindowBlock position={[0.2, 0.4, 0.41]} scale={[0.3, 0.4, 0.05]} />
                <WindowBlock position={[-0.2, 0.4, 0.41]} scale={[0.3, 0.4, 0.05]} />
                <mesh {...commonProps} material={roofMat} geometry={boxGeo} position={[0, 0.85, 0]} scale={[0.95, 0.1, 0.9]} />
              </>
            );

          case BuildingType.SellingPlace:
            return (
              <>
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.1, 0]} scale={[0.9, 0.2, 0.9]} />
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.4, -0.2]} scale={[0.6, 0.6, 0.4]} />
                <mesh {...commonProps} material={roofMat} geometry={boxGeo} position={[0, 0.75, -0.1]} scale={[0.7, 0.1, 0.6]} rotation={[0.2, 0, 0]} />
                {/* Stall */}
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.3, 0.2]} scale={[0.5, 0.05, 0.4]} />
              </>
            );

          case BuildingType.Residential:
            if (variant < 50) {
              return (
                <>
                  <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.3, 0]} scale={[0.7, 0.6, 0.6]} />
                  <mesh {...commonProps} material={roofMat} geometry={coneGeo} position={[0, 0.75, 0]} scale={[0.6, 0.4, 0.6]} rotation={[0, Math.PI/4, 0]} />
                  <WindowBlock position={[0, 0.35, 0.31]} scale={[0.4, 0.2, 0.05]} />
                </>
              );
            } else {
              return (
                <>
                  <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.4, 0]} scale={[0.6, 0.8, 0.6]} />
                  <mesh {...commonProps} material={roofMat} geometry={boxGeo} position={[0, 0.85, 0]} scale={[0.65, 0.1, 0.65]} />
                  <WindowBlock position={[0, 0.5, 0.31]} scale={[0.3, 0.4, 0.05]} />
                </>
              );
            }

          case BuildingType.School:
            return (
              <>
                {/* School Building */}
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[-0.1, 0.4, 0]} scale={[0.7, 0.8, 0.7]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0.2, 0.2, 0]} scale={[0.4, 0.4, 0.5]} />
                {/* Roof */}
                <mesh {...commonProps} material={roofMat} geometry={boxGeo} position={[-0.1, 0.85, 0]} scale={[0.8, 0.1, 0.8]} />
                {/* Clock / Detail */}
                <mesh {...commonProps} material={accentMat} geometry={cylinderGeo} scale={[0.15, 0.3, 0.15]} position={[-0.1, 1, 0]} rotation={[Math.PI/2, 0, 0]} />
                <WindowBlock position={[-0.1, 0.5, 0.36]} scale={[0.4, 0.3, 0.05]} />
              </>
            );

          case BuildingType.QuizCenter:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={cylinderGeo} position={[0, 0.5, 0]} scale={[0.45, 1, 0.45]} />
                {/* Brain / Energy Orb */}
                <mesh {...commonProps} position={[0, 1.1, 0]} geometry={sphereGeo} scale={[0.2, 0.2, 0.2]}>
                  <meshStandardMaterial color="#fcd34d" emissive="#fcd34d" emissiveIntensity={1} />
                </mesh>
                {/* Tech base */}
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.1, 0]} scale={[0.8, 0.2, 0.8]} />
                <WindowBlock position={[0, 0.4, 0.25]} scale={[0.2, 0.5, 0.1]} />
                <WindowBlock position={[0, 0.4, -0.25]} scale={[0.2, 0.5, 0.1]} />
              </>
            );

          case BuildingType.TrafficLight:
            return <TrafficLightModel {...{ x, y, yOffset, accentMat, cylinderGeo, boxGeo, sphereGeo, commonProps }} />;

          case BuildingType.PoliceStation:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.4, 0]} scale={[0.8, 0.8, 0.8]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.85, 0]} scale={[0.9, 0.1, 0.9]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.2, 0.41]} scale={[0.3, 0.4, 0.02]} />
                {/* Siren */}
                <mesh position={[0, 0.95, 0]} geometry={sphereGeo} scale={[0.1, 0.1, 0.1]}>
                  <meshStandardMaterial color="blue" emissive="blue" emissiveIntensity={1} />
                </mesh>
                <WindowBlock position={[0.25, 0.5, 0.41]} scale={[0.2, 0.3, 0.05]} />
                <WindowBlock position={[-0.25, 0.5, 0.41]} scale={[0.2, 0.3, 0.05]} />
              </>
            );

          case BuildingType.Hospital:
            return (
              <>
                <mesh {...commonProps} material={mainMat} geometry={boxGeo} position={[0, 0.6, 0]} scale={[0.9, 1.2, 0.7]} />
                <mesh {...commonProps} material={accentMat} geometry={boxGeo} position={[0, 0.2, 0]} scale={[1.1, 0.4, 0.8]} />
                {/* Red Plus Sign */}
                <group position={[0, 0.6, 0.36]}>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.4, 0.1, 0.02]}>
                    <meshStandardMaterial color="red" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.1, 0.4, 0.02]}>
                    <meshStandardMaterial color="red" />
                  </mesh>
                </group>
                <WindowBlock position={[0.3, 0.9, 0.36]} scale={[0.2, 0.2, 0.05]} />
                <WindowBlock position={[-0.3, 0.9, 0.36]} scale={[0.2, 0.2, 0.05]} />
              </>
            );

          case BuildingType.MegaForest:
            // 2 width (X), 3 depth (Z)
            // Center is at wx + 0.5, wz + 1.0 relative to origin
            return (
              <group position={[0.5, 0, 1.0]}>
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                    <planeGeometry args={[1.9, 2.9]} />
                    <meshStandardMaterial color="#064e3b" />
                </mesh>
                {/* Dozens of trees scattered */}
                {Array.from({ length: 15 }).map((_, i) => {
                  const tx = (getHash(x + i, y) - 0.5) * 1.6;
                  const tz = (getHash(x, y + i) - 0.5) * 2.6;
                  const th = 0.5 + getHash(x * i, y) * 1.5; // height 0.5 to 2.0
                  return (
                    <group key={i} position={[tx, 0, tz]}>
                       <mesh {...commonProps} geometry={cylinderGeo} scale={[0.08, th*0.5, 0.08]} position={[0, th*0.25, 0]}>
                         <meshStandardMaterial color="#5f370e" />
                       </mesh>
                       <mesh {...commonProps} geometry={coneGeo} scale={[th*0.4, th*0.6, th*0.4]} position={[0, th*0.6, 0]}>
                         <meshStandardMaterial color="#047857" />
                       </mesh>
                       <mesh {...commonProps} geometry={coneGeo} scale={[th*0.35, th*0.5, th*0.35]} position={[0, th*0.8, 0]}>
                         <meshStandardMaterial color="#059669" />
                       </mesh>
                    </group>
                  );
                })}
              </group>
            );

          case BuildingType.GrandWaterfall:
            // 2 width (X), 3 depth (Z)
            // Center is at wx + 0.5, wz + 1.0 relative to origin
            return (
              <group position={[0.5, 0, 1.0]}>
                {/* Main Cliff Body */}
                <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 4, 1.5]} position={[0, 2, -0.6]}>
                   <meshStandardMaterial color="#52525b" roughness={0.9} />
                </mesh>
                {/* Lower rocks */}
                <mesh {...commonProps} geometry={boxGeo} scale={[2.0, 1, 1.0]} position={[0, 0.5, 0.2]}>
                   <meshStandardMaterial color="#3f3f46" roughness={0.9} />
                </mesh>
                {/* Water pooling */}
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0.8]}>
                    <planeGeometry args={[1.8, 1.2]} />
                    <meshStandardMaterial color="#0ea5e9" transparent opacity={0.8} />
                </mesh>
                {/* Falling Water */}
                <mesh geometry={boxGeo} scale={[1.2, 4, 0.2]} position={[0, 2, 0.2]}>
                   <meshStandardMaterial color="#38bdf8" transparent opacity={0.6} />
                </mesh>
                <mesh geometry={boxGeo} scale={[0.8, 4, 0.3]} position={[0, 2, 0.25]}>
                   <meshStandardMaterial color="#e0f2fe" transparent opacity={0.9} />
                </mesh>
              </group>
            );

          case BuildingType.AncientTemple:
            return (
              <group position={[0.5, 0, 0.5]}>
                {/* Main Base */}
                <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 0.4, 1.8]} position={[0, 0.2, 0]}>
                   <meshStandardMaterial color="#fef3c7" roughness={0.8} />
                </mesh>
                {/* Steps */}
                <mesh {...commonProps} geometry={boxGeo} scale={[2.0, 0.1, 2.0]} position={[0, 0.05, 0]}>
                   <meshStandardMaterial color="#fcd34d" roughness={0.9} />
                </mesh>
                {/* Pillars */}
                {Array.from({ length: 4 }).map((_, i) => (
                  <mesh key={`p_front_${i}`} {...commonProps} geometry={cylinderGeo} scale={[0.1, 0.8, 0.1]} position={[-0.6 + i * 0.4, 0.6, 0.7]}>
                     <meshStandardMaterial color="#fef3c7" />
                  </mesh>
                ))}
                {Array.from({ length: 4 }).map((_, i) => (
                  <mesh key={`p_back_${i}`} {...commonProps} geometry={cylinderGeo} scale={[0.1, 0.8, 0.1]} position={[-0.6 + i * 0.4, 0.6, -0.7]}>
                     <meshStandardMaterial color="#fef3c7" />
                  </mesh>
                ))}
                {/* Roof */}
                <mesh {...commonProps} geometry={coneGeo} scale={[1.8, 1, 1.8]} position={[0, 1.3, 0]} rotation={[0, Math.PI / 4, 0]}>
                   <meshStandardMaterial color="#f59e0b" roughness={0.7} />
                </mesh>
              </group>
            );

          case BuildingType.HighSpeedway: {
            let hasUp = false, hasDown = false, hasLeft = false, hasRight = false;
            let count = 0;
            if (grid) {
               const gridSize = grid.length;
               hasUp = y > 0 && grid[y - 1][x]?.buildingType === BuildingType.HighSpeedway;
               hasDown = y < gridSize - 1 && grid[y + 1][x]?.buildingType === BuildingType.HighSpeedway;
               hasLeft = x > 0 && grid[y][x - 1]?.buildingType === BuildingType.HighSpeedway;
               hasRight = x < gridSize - 1 && grid[y][x + 1]?.buildingType === BuildingType.HighSpeedway;
               count = [hasUp, hasDown, hasLeft, hasRight].filter(Boolean).length;
            }
            
            // Default to horizontal if no connections or isolated
            if (count === 0) {
               hasLeft = true;
               hasRight = true;
            }
            // If only one connection, make it a straight road in that axis
            if (count === 1) {
               if (hasUp || hasDown) { hasUp = true; hasDown = true; }
               if (hasLeft || hasRight) { hasLeft = true; hasRight = true; }
            }

            const drawVert = hasUp && hasDown && !hasLeft && !hasRight;
            const drawHoriz = hasLeft && hasRight && !hasUp && !hasDown;
            const isJunction = !drawVert && !drawHoriz;

            return (
              <group position={[0, 0, 0]}>
                {/* Central Pillar */}
                <mesh {...commonProps} geometry={cylinderGeo} scale={[0.2, 1.5, 0.2]} position={[0, 0.75, 0]}>
                    <meshStandardMaterial color="#52525b" />
                </mesh>

                {drawVert && (
                  <group>
                    <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 0.2, 1]} position={[0, 1.5, 0]}>
                       <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[0.05, 0.25, 1]} position={[0, 1.52, 0]}>
                       <meshStandardMaterial color="#fbbf24" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[0.05, 0.4, 1]} position={[0.4, 1.6, 0]}>
                       <meshStandardMaterial color="#a1a1aa" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[0.05, 0.4, 1]} position={[-0.4, 1.6, 0]}>
                       <meshStandardMaterial color="#a1a1aa" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[0.15, 0.15, 0.3]} position={[0.2, 1.65, (Date.now() / 1000) % 1 - 0.5]}>
                        <meshStandardMaterial color="#f8fafc" />
                    </mesh>
                  </group>
                )}

                {drawHoriz && (
                  <group>
                    <mesh {...commonProps} geometry={boxGeo} scale={[1, 0.2, 0.8]} position={[0, 1.5, 0]}>
                       <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[1, 0.25, 0.05]} position={[0, 1.52, 0]}>
                       <meshStandardMaterial color="#fbbf24" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[1, 0.4, 0.05]} position={[0, 1.6, 0.4]}>
                       <meshStandardMaterial color="#a1a1aa" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[1, 0.4, 0.05]} position={[0, 1.6, -0.4]}>
                       <meshStandardMaterial color="#a1a1aa" />
                    </mesh>
                    <mesh geometry={boxGeo} scale={[0.3, 0.15, 0.15]} position={[(Date.now() / 1000) % 1 - 0.5, 1.65, 0.2]}>
                        <meshStandardMaterial color="#f8fafc" />
                    </mesh>
                  </group>
                )}

                {isJunction && (
                  <group>
                    {/* Intersection Center */}
                    <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 0.2, 0.8]} position={[0, 1.5, 0]}>
                       <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                    </mesh>
                    {/* Corners of the intersection need barriers if not connected */}
                    {!hasUp && (
                       <mesh geometry={boxGeo} scale={[0.8, 0.4, 0.05]} position={[0, 1.6, -0.4]}>
                          <meshStandardMaterial color="#a1a1aa" />
                       </mesh>
                    )}
                    {!hasDown && (
                       <mesh geometry={boxGeo} scale={[0.8, 0.4, 0.05]} position={[0, 1.6, 0.4]}>
                          <meshStandardMaterial color="#a1a1aa" />
                       </mesh>
                    )}
                    {!hasLeft && (
                       <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.8]} position={[-0.4, 1.6, 0]}>
                          <meshStandardMaterial color="#a1a1aa" />
                       </mesh>
                    )}
                    {!hasRight && (
                       <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.8]} position={[0.4, 1.6, 0]}>
                          <meshStandardMaterial color="#a1a1aa" />
                       </mesh>
                    )}

                    {/* Arms */}
                    {hasUp && (
                      <group>
                        <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 0.2, 0.1]} position={[0, 1.5, -0.45]}>
                           <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.1]} position={[-0.4, 1.6, -0.45]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.1]} position={[0.4, 1.6, -0.45]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.25, 0.1]} position={[0, 1.52, -0.45]}>
                           <meshStandardMaterial color="#fbbf24" />
                        </mesh>
                      </group>
                    )}
                    {hasDown && (
                      <group>
                        <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 0.2, 0.1]} position={[0, 1.5, 0.45]}>
                           <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.1]} position={[-0.4, 1.6, 0.45]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.4, 0.1]} position={[0.4, 1.6, 0.45]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.05, 0.25, 0.1]} position={[0, 1.52, 0.45]}>
                           <meshStandardMaterial color="#fbbf24" />
                        </mesh>
                      </group>
                    )}
                    {hasLeft && (
                      <group>
                        <mesh {...commonProps} geometry={boxGeo} scale={[0.1, 0.2, 0.8]} position={[-0.45, 1.5, 0]}>
                           <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.4, 0.05]} position={[-0.45, 1.6, -0.4]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.4, 0.05]} position={[-0.45, 1.6, 0.4]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.25, 0.05]} position={[-0.45, 1.52, 0]}>
                           <meshStandardMaterial color="#fbbf24" />
                        </mesh>
                      </group>
                    )}
                    {hasRight && (
                      <group>
                        <mesh {...commonProps} geometry={boxGeo} scale={[0.1, 0.2, 0.8]} position={[0.45, 1.5, 0]}>
                           <meshStandardMaterial color="#3f3f46" roughness={0.6} />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.4, 0.05]} position={[0.45, 1.6, -0.4]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.4, 0.05]} position={[0.45, 1.6, 0.4]}>
                           <meshStandardMaterial color="#a1a1aa" />
                        </mesh>
                        <mesh geometry={boxGeo} scale={[0.1, 0.25, 0.05]} position={[0.45, 1.52, 0]}>
                           <meshStandardMaterial color="#fbbf24" />
                        </mesh>
                      </group>
                    )}
                  </group>
                )}
              </group>
            );
          }

          case BuildingType.ImmersedPark:
            // 5 width, 5 depth
            return (
              <group position={[2, 0, 2]}>
                {/* Base Grass */}
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                    <planeGeometry args={[4.9, 4.9]} />
                    <meshStandardMaterial color="#10b981" />
                </mesh>
                {/* Meandering River */}
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                    {/* Simplified as a diagonal blue strip */}
                    <planeGeometry args={[1, 7]} />
                    <meshStandardMaterial color="#38bdf8" transparent opacity={0.8} />
                </mesh>
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, Math.PI / 4]} position={[0, 0.03, 0]}>
                    <planeGeometry args={[1, 6]} />
                    <meshStandardMaterial color="#0ea5e9" transparent opacity={0.85} />
                </mesh>
                {/* Bridge over River */}
                <group position={[0, 0, 0]} rotation={[0, Math.PI / 4, 0]}>
                   {/* Bridge Arch */}
                   <mesh {...commonProps} geometry={boxGeo} scale={[2, 0.2, 0.8]} position={[0, 0.4, 0]}>
                       <meshStandardMaterial color="#9ca3af" />
                   </mesh>
                   <mesh {...commonProps} geometry={boxGeo} scale={[0.2, 0.4, 0.8]} position={[-0.9, 0.2, 0]}>
                       <meshStandardMaterial color="#6b7280" />
                   </mesh>
                   <mesh {...commonProps} geometry={boxGeo} scale={[0.2, 0.4, 0.8]} position={[0.9, 0.2, 0]}>
                       <meshStandardMaterial color="#6b7280" />
                   </mesh>
                </group>
                {/* Surrounding Forest and Garden Elements */}
                {Array.from({ length: 20 }).map((_, i) => {
                  // Distribute randomly but leave center space for river 
                  let tx = (getHash(x + i, y) * 2 - 1) * 2.2;
                  let tz = (getHash(x, y + i) * 2 - 1) * 2.2;
                  // Push away from center river
                  if (Math.abs(tx + tz) < 1.0) {
                      tx += Math.sign(tx) * 1.0;
                      tz += Math.sign(tz) * 1.0;
                  }
                  
                  const th = 0.5 + getHash(x * i, y) * 1.5;
                  
                  return (
                    <group key={`ip_tree_${i}`} position={[tx, 0, tz]}>
                       <mesh {...commonProps} geometry={cylinderGeo} scale={[0.08, th*0.5, 0.08]} position={[0, th*0.25, 0]}>
                         <meshStandardMaterial color="#5f370e" />
                       </mesh>
                       <mesh {...commonProps} geometry={coneGeo} scale={[th*0.4, th*0.6, th*0.4]} position={[0, th*0.6, 0]}>
                         <meshStandardMaterial color="#047857" />
                       </mesh>
                    </group>
                  );
                })}
                {/* Flower Garden */}
                <group position={[1.5, 0, -1.5]}>
                   <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}>
                      <planeGeometry args={[1.5, 1.5]} />
                      <meshStandardMaterial color="#bef264" />
                   </mesh>
                   {/* Flowers */}
                   {Array.from({ length: 25 }).map((_, i) => {
                      const fx = (getHash(x + i, y * 3) - 0.5) * 1.2;
                      const fz = (getHash(x * 2, y + i) - 0.5) * 1.2;
                      const colors = ["#ef4444", "#f43f5e", "#d946ef", "#a855f7", "#eab308"];
                      return (
                        <group key={`flower_${i}`} position={[fx, 0, fz]}>
                           <mesh geometry={cylinderGeo} scale={[0.02, 0.1, 0.02]} position={[0, 0.05, 0]}>
                              <meshStandardMaterial color="#22c55e" />
                           </mesh>
                           <mesh geometry={sphereGeo} scale={[0.05, 0.05, 0.05]} position={[0, 0.1, 0]}>
                              <meshStandardMaterial color={colors[i % colors.length]} />
                           </mesh>
                        </group>
                      );
                   })}
                </group>
              </group>
            );

          case BuildingType.SwimmingPool:
            // 2 width, 3 depth
            return (
              <group position={[0.5, 0, 1.0]}>
                {/* Pool Base */}
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                    <planeGeometry args={[1.8, 2.8]} />
                    <meshStandardMaterial color="#f8fafc" />
                </mesh>
                {/* Water */}
                <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
                    <planeGeometry args={[1.6, 2.6]} />
                    <meshStandardMaterial color="#38bdf8" transparent opacity={0.8} />
                </mesh>
                {/* Diving board */}
                <mesh geometry={boxGeo} scale={[0.4, 0.1, 0.8]} position={[0, 0.2, 1.2]}>
                    <meshStandardMaterial color="#e2e8f0" />
                </mesh>
                {/* Little umbrellas */}
                {Array.from({ length: 4 }).map((_, i) => (
                  <group key={`umbrella_${i}`} position={[-0.7, 0, -1 + i * 0.6]}>
                     <mesh geometry={cylinderGeo} scale={[0.02, 0.6, 0.02]} position={[0, 0.3, 0]}>
                        <meshStandardMaterial color="#cbd5e1" />
                     </mesh>
                     <mesh geometry={coneGeo} scale={[0.4, 0.1, 0.4]} position={[0, 0.6, 0]}>
                        <meshStandardMaterial color={i % 2 === 0 ? "#f43f5e" : "#eab308"} />
                     </mesh>
                  </group>
                ))}
              </group>
            );

          case BuildingType.SignalSender:
             return (
               <group>
                  {/* Base Building */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 0.6, 0.8]} position={[0, 0.3, 0]}>
                     <meshStandardMaterial color="#64748b" />
                  </mesh>
                  {/* Tower Structure */}
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.2, 3, 0.2]} position={[0, 2.1, 0]}>
                     <meshStandardMaterial color="#94a3b8" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.1, 2, 0.1]} position={[0, 4.6, 0]}>
                     <meshStandardMaterial color="#cbd5e1" />
                  </mesh>
                  {/* Signal Dish */}
                  <mesh {...commonProps} geometry={sphereGeo} scale={[0.6, 0.2, 0.6]} position={[0, 5.6, 0]} rotation={[0.4, 0, 0]}>
                     <meshStandardMaterial color="#f1f5f9" />
                  </mesh>
                  {/* Animated Rings for wave effect */}
                  <mesh geometry={torusGeo} scale={[2, 2, 2]} position={[0, 5.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
                     <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.5} transparent opacity={0.3} />
                  </mesh>
               </group>
             );

          case BuildingType.RiverPier:
             return (
               <group>
                  {/* Water section */}
                  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                      <planeGeometry args={[1, 1]} />
                      <meshStandardMaterial color="#0ea5e9" transparent opacity={0.8} />
                  </mesh>
                  {/* The Pier Structure */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1, 0.1, 0.4]} position={[0, 0.15, 0]}>
                     <meshStandardMaterial color="#78350f" />
                  </mesh>
                  {/* Pillars */}
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.05, 0.4, 0.05]} position={[-0.4, 0, 0.1]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.05, 0.4, 0.05]} position={[0.4, 0, 0.1]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.05, 0.4, 0.05]} position={[-0.4, 0, -0.1]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.05, 0.4, 0.05]} position={[0.4, 0, -0.1]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
               </group>
             );

          case BuildingType.CityZoo:
             // 5 width, 6 depth
             return (
               <group position={[2.0, 0, 2.5]}>
                  {/* Enclosure Grounds */}
                  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
                      <planeGeometry args={[4.8, 5.8]} />
                      <meshStandardMaterial color="#84cc16" />
                  </mesh>
                  {/* Main Entrance Building */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[2, 0.8, 1]} position={[0, 0.4, 2.5]}>
                     <meshStandardMaterial color="#ecfccb" />
                  </mesh>
                  {/* Giant Zoo sign/arch */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[2.2, 0.2, 0.2]} position={[0, 1.2, 2.8]}>
                     <meshStandardMaterial color="#f59e0b" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.1, 1.2, 0.1]} position={[-1, 0.6, 2.8]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.1, 1.2, 0.1]} position={[1, 0.6, 2.8]}>
                     <meshStandardMaterial color="#451a03" />
                  </mesh>
                  {/* Enclosures (Savanna, Aquatic, Jungle) */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 0.2, 2]} position={[-1, 0.1, 0]}>
                     <meshStandardMaterial color="#fcd34d" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 0.2, 2]} position={[1, 0.1, 0]}>
                     <meshStandardMaterial color="#0284c7" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[3.8, 0.2, 1.5]} position={[0, 0.1, -2]}>
                     <meshStandardMaterial color="#14532d" />
                  </mesh>
                  {/* Fence around the Zoo */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[4.9, 0.3, 0.1]} position={[0, 0.15, -2.9]}>
                     <meshStandardMaterial color="#a1a1aa" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[4.9, 0.3, 0.1]} position={[0, 0.15, 2.9]}>
                     <meshStandardMaterial color="#a1a1aa" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.1, 0.3, 5.9]} position={[-2.4, 0.15, 0]}>
                     <meshStandardMaterial color="#a1a1aa" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.1, 0.3, 5.9]} position={[2.4, 0.15, 0]}>
                     <meshStandardMaterial color="#a1a1aa" />
                  </mesh>
               </group>
             );

          case BuildingType.Hotel:
             return (
               <group position={[1.5, 0, 1.5]}>
                  {/* Base */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[2.8, 0.5, 2.8]} position={[0, 0.25, 0]}>
                     <meshStandardMaterial color="#c4b5fd" />
                  </mesh>
                  {/* Tower */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1.5, 4, 1.5]} position={[0, 2.5, 0]}>
                     <meshStandardMaterial color="#8b5cf6" />
                  </mesh>
                  {/* Windows */}
                  {Array.from({ length: 4 }).map((_, i) => (
                    <mesh key={`h_win_f_${i}`} geometry={planeGeo} scale={[1.2, 0.6, 1]} position={[0, 1.2 + i * 0.8, 0.76]}>
                       <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.5} />
                    </mesh>
                  ))}
                  {Array.from({ length: 4 }).map((_, i) => (
                    <mesh key={`h_win_b_${i}`} geometry={planeGeo} scale={[1.2, 0.6, 1]} rotation={[0, Math.PI, 0]} position={[0, 1.2 + i * 0.8, -0.76]}>
                       <meshStandardMaterial color="#fef08a" emissive="#fef08a" emissiveIntensity={0.5} />
                    </mesh>
                  ))}
                  {/* Pool on roof of base */}
                  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.51, 1]}>
                      <planeGeometry args={[1, 0.6]} />
                      <meshStandardMaterial color="#38bdf8" transparent opacity={0.8} />
                  </mesh>
               </group>
             );

          case BuildingType.Villa:
             return (
               <group position={[0.5, 0, 0.5]}>
                  {/* Yard */}
                  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
                      <planeGeometry args={[1.8, 1.8]} />
                      <meshStandardMaterial color="#a3e635" />
                  </mesh>
                  {/* House Base */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1.2, 0.8, 1.2]} position={[-0.2, 0.4, -0.2]}>
                     <meshStandardMaterial color="#fff1f2" />
                  </mesh>
                  {/* Roof */}
                  <mesh {...commonProps} geometry={coneGeo} scale={[1.4, 0.6, 1.4]} position={[-0.2, 1.1, -0.2]} rotation={[0, Math.PI / 4, 0]}>
                     <meshStandardMaterial color="#f43f5e" />
                  </mesh>
                  {/* Mini Pool */}
                  <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0.4, 0.06, 0.4]}>
                      <planeGeometry args={[0.5, 0.5]} />
                      <meshStandardMaterial color="#0ea5e9" transparent opacity={0.8} />
                  </mesh>
                  {/* Tree */}
                  <mesh {...commonProps} geometry={cylinderGeo} scale={[0.05, 0.4, 0.05]} position={[0.5, 0.2, -0.5]}>
                     <meshStandardMaterial color="#78350f" />
                  </mesh>
                  <mesh {...commonProps} geometry={sphereGeo} scale={[0.3, 0.3, 0.3]} position={[0.5, 0.5, -0.5]}>
                     <meshStandardMaterial color="#15803d" />
                  </mesh>
               </group>
             );

          case BuildingType.BastionBridge:
             return (
               <group position={[2, 0, 0.5]}>
                  {/* Blackstone Base */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[4.8, 1, 1.8]} position={[0, 0.5, 0]}>
                     <meshStandardMaterial color="#0c0a09" />
                  </mesh>
                  {/* Towers */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1, 3, 1.2]} position={[-1.8, 1.5, 0]}>
                     <meshStandardMaterial color="#1c1917" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[1, 3, 1.2]} position={[1.8, 1.5, 0]}>
                     <meshStandardMaterial color="#1c1917" />
                  </mesh>
                  {/* Decorative Lava */}
                  <mesh geometry={boxGeo} scale={[0.1, 1.5, 0.1]} position={[-1.8, 2.5, 0.61]}>
                    <meshStandardMaterial color="#ea580c" emissive="#ea580c" />
                  </mesh>
               </group>
             );

          case BuildingType.BastionStables:
             return (
               <group position={[1.5, 0, 1.5]}>
                   <mesh {...commonProps} geometry={boxGeo} scale={[3.8, 2.5, 3.8]} position={[0, 1.25, 0]}>
                      <meshStandardMaterial color="#1c1917" />
                   </mesh>
                   <mesh {...commonProps} geometry={boxGeo} scale={[3, 1.5, 3]} position={[0, 2, 0]}>
                      <meshStandardMaterial color="#292524" />
                   </mesh>
                   {/* Entrances */}
                   <mesh geometry={boxGeo} scale={[1.2, 1.2, 0.1]} position={[0, 0.6, 1.91]}>
                      <meshStandardMaterial color="#0c0415" />
                   </mesh>
               </group>
             );

          case BuildingType.BastionHousing:
             return (
               <group position={[1, 0, 2]}>
                  <mesh {...commonProps} geometry={boxGeo} scale={[2.8, 4.5, 4.8]} position={[0, 2.25, 0]}>
                     <meshStandardMaterial color="#1c1917" />
                  </mesh>
                  {/* Balconies */}
                  {Array.from({ length: 4 }).map((_, i) => (
                    <mesh key={i} geometry={boxGeo} scale={[1.5, 0.2, 1]} position={[0, 0.8 + i * 1, 2.45]}>
                       <meshStandardMaterial color="#44403c" />
                    </mesh>
                  ))}
               </group>
             );

          case BuildingType.BastionTreasure:
             return (
               <group position={[1.5, 0, 2]}>
                  <mesh {...commonProps} geometry={boxGeo} scale={[3.8, 4.8, 4.8]} position={[0, 2.4, 0]}>
                     <meshStandardMaterial color="#1c1917" />
                  </mesh>
                  {/* Gold Garnish */}
                  <mesh geometry={boxGeo} scale={[4, 0.3, 0.3]} position={[0, 4.5, 2.41]}>
                     <meshStandardMaterial color="#eab308" metalness={1} roughness={0.1} />
                  </mesh>
                  <mesh geometry={boxGeo} scale={[0.3, 0.3, 4]} position={[1.91, 4.5, 0]}>
                     <meshStandardMaterial color="#eab308" metalness={1} roughness={0.1} />
                  </mesh>
               </group>
             );

          case BuildingType.NetherPortal:
             return (
               <group position={[1, 0, 0]}>
                  {/* Frame */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[3, 4, 0.4]} position={[0, 1.7, 0]}>
                     <meshStandardMaterial color="#0c0415" />
                  </mesh>
                  {/* Inner Hollow (The Purple part) */}
                  <mesh geometry={boxGeo} scale={[1, 2, 0.41]} position={[0, 1.7, 0]}>
                     <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={2} transparent opacity={0.6} />
                  </mesh>
                  {/* Particle effect could be added here */}
               </group>
             );

          case BuildingType.LavaWaterfall:
             return (
               <group position={[0.5, 0, 1.0]}>
                 {/* Nether Rock Cliff */}
                 <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 4, 1.5]} position={[0, 2, -0.6]}>
                    <meshStandardMaterial color="#7f1d1d" roughness={0.9} />
                 </mesh>
                 {/* Lava pooling */}
                 <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0.8]}>
                     <planeGeometry args={[1.8, 1.2]} />
                     <meshStandardMaterial color="#ea580c" emissive="#ea580c" emissiveIntensity={1} />
                 </mesh>
                 {/* Falling Lava */}
                 <mesh geometry={boxGeo} scale={[1.2, 4, 0.2]} position={[0, 2, 0.2]}>
                    <meshStandardMaterial color="#f97316" emissive="#f97316" emissiveIntensity={1.5} />
                 </mesh>
               </group>
             );

          case BuildingType.CrimsonForest:
             return (
                <group position={[0.5, 0, 0.5]}>
                   {/* Spooky red ground */}
                   <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}>
                     <planeGeometry args={[1.9, 1.9]} />
                     <meshStandardMaterial color="#450a0a" />
                   </mesh>
                   {/* Crimson Trees */}
                   {Array.from({ length: 5 }).map((_, i) => {
                      const tx = (getHash(x + i, y) - 0.5) * 1.5;
                      const tz = (getHash(x, y + i) - 0.5) * 1.5;
                      const th = 1.0 + getHash(x * i, y) * 2;
                      return (
                        <group key={i} position={[tx, 0, tz]}>
                           <mesh {...commonProps} geometry={cylinderGeo} scale={[0.15, th*0.6, 0.15]} position={[0, th*0.3, 0]}>
                              <meshStandardMaterial color="#7c2d12" />
                           </mesh>
                           <mesh {...commonProps} geometry={boxGeo} scale={[th*0.5, th*0.5, th*0.5]} position={[0, th*0.7, 0]}>
                              <meshStandardMaterial color="#991b1b" />
                           </mesh>
                        </group>
                      );
                   })}
                </group>
             );

          case BuildingType.NetherFortress:
             return (
               <group position={[0.5, 0, 0.5]}>
                  {/* Nether Brick Bridge/Tower */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[1.8, 3, 0.8]} position={[0, 1.5, 0]}>
                     <meshStandardMaterial color="#2d0a0a" roughness={0.4} />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.8, 1.5, 1.8]} position={[0, 2.2, 0]}>
                     <meshStandardMaterial color="#2d0a0a" roughness={0.4} />
                  </mesh>
                  {/* Pillars */}
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.4, 4, 0.4]} position={[-0.7, 2, -0.7]}>
                     <meshStandardMaterial color="#2d0a0a" />
                  </mesh>
                  <mesh {...commonProps} geometry={boxGeo} scale={[0.4, 4, 0.4]} position={[0.7, 2, 0.7]}>
                     <meshStandardMaterial color="#2d0a0a" />
                  </mesh>
               </group>
             );

          case BuildingType.Road:
             return null;
          default:
            return null;
        }
      })()}
    </group>
  );
});

// --- 2. Dynamic Systems (Traffic, Citizens, Environment) ---

const carColors = ['#ef4444', '#3b82f6', '#eab308', '#ffffff', '#1f2937', '#f97316'];

const TrafficSystem = ({ grid, carPositionsRef }: { grid: Grid, carPositionsRef: React.RefObject<THREE.Vector3[]> }) => {
  const roadTiles = useMemo(() => {
    const roads: {x: number, y: number}[] = [];
    grid.forEach(row => row.forEach(tile => {
      if (tile.buildingType === BuildingType.Road || tile.buildingType === BuildingType.TrafficLight) {
        roads.push({x: tile.x, y: tile.y});
      }
    }));
    return roads;
  }, [grid]);

  const carCount = Math.min(roadTiles.length, 30);
  const carsRef = useRef<THREE.InstancedMesh>(null);
  const carsState = useRef<Float32Array>(new Float32Array(0)); 
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    if (roadTiles.length < 2) return;
    carsState.current = new Float32Array(carCount * 6);
    const newColors = new Float32Array(carCount * 3);
    
    // Initialize carPositionsRef array
    if (carPositionsRef.current) {
      carPositionsRef.current.length = carCount;
      for (let i = 0; i < carCount; i++) carPositionsRef.current[i] = new THREE.Vector3();
    }

    for (let i = 0; i < carCount; i++) {
      const startNode = roadTiles[Math.floor(Math.random() * roadTiles.length)];
      carsState.current[i*6 + 0] = startNode.x;
      carsState.current[i*6 + 1] = startNode.y;
      carsState.current[i*6 + 2] = startNode.x;
      carsState.current[i*6 + 3] = startNode.y;
      carsState.current[i*6 + 4] = 1; // force pick new target
      carsState.current[i*6 + 5] = getRandomRange(0.015, 0.025); // speed

      const color = new THREE.Color(carColors[Math.floor(Math.random() * carColors.length)]);
      newColors[i*3] = color.r; newColors[i*3+1] = color.g; newColors[i*3+2] = color.b;
    }

    if (carsRef.current) {
        carsRef.current.instanceColor = new THREE.InstancedBufferAttribute(newColors, 3);
    }
  }, [roadTiles, carCount, carPositionsRef]);

  useFrame((state) => {
    if (!carsRef.current || roadTiles.length < 2 || carsState.current.length === 0) return;
    const time = state.clock.elapsedTime;

    for (let i = 0; i < carCount; i++) {
      const idx = i * 6;
      let curX = carsState.current[idx];
      let curY = carsState.current[idx+1];
      let tarX = carsState.current[idx+2];
      let tarY = carsState.current[idx+3];
      let progress = carsState.current[idx+4];
      const speed = carsState.current[idx+5];

      // Traffic Light Logic
      let isStoppedByLight = false;
      const tx = Math.round(tarX);
      const ty = Math.round(tarY);
      const targetTile = grid[ty]?.[tx];
      if (targetTile?.buildingType === BuildingType.TrafficLight) {
        const cycleOffset = (tx + ty) % 2 === 0 ? 0 : 5;
        const isRedAtLight = ((time + cycleOffset) % 10) < 5;
        if (isRedAtLight && progress > 0.75) {
          isStoppedByLight = true;
        }
      }

      if (!isStoppedByLight) {
        progress += speed;
      }

      if (progress >= 1) {
        curX = tarX;
        curY = tarY;
        progress = 0;
        
        const neighbors = roadTiles.filter(t => 
          (Math.abs(t.x - curX) === 1 && t.y === curY) || 
          (Math.abs(t.y - curY) === 1 && t.x === curX)
        );

        if (neighbors.length > 0) {
            const next = neighbors[Math.floor(Math.random() * neighbors.length)];
            tarX = next.x;
            tarY = next.y;
        } else {
            const rnd = roadTiles[Math.floor(Math.random() * roadTiles.length)];
            curX = rnd.x; curY = rnd.y; tarX = rnd.x; tarY = rnd.y;
        }
      }

      carsState.current[idx] = curX;
      carsState.current[idx+1] = curY;
      carsState.current[idx+2] = tarX;
      carsState.current[idx+3] = tarY;
      carsState.current[idx+4] = progress;

      // Interpolate position
      const gx = MathUtils.lerp(curX, tarX, progress);
      const gy = MathUtils.lerp(curY, tarY, progress);

      // Determine driving side offset
      const dx = tarX - curX;
      const dy = tarY - curY;
      const angle = Math.atan2(dy, dx);
      
      const offsetAmt = 0.15;
      const len = Math.sqrt(dx*dx + dy*dy) || 1;
      const offX = (-dy/len) * offsetAmt;
      const offY = (dx/len) * offsetAmt;

      const [wx, _y, wz] = getGridToWorld(gx + offX, gy + offY, grid.length);

      // Update world position for others to check
      if (carPositionsRef.current && carPositionsRef.current[i]) {
        carPositionsRef.current[i].set(wx, 0, wz);
      }

      dummy.position.set(wx, -0.3 + 0.075, wz);
      dummy.rotation.set(0, -angle, 0);
      dummy.scale.set(0.5, 0.15, 0.3); 
      
      dummy.updateMatrix();
      carsRef.current.setMatrixAt(i, dummy.matrix);
    }
    carsRef.current.instanceMatrix.needsUpdate = true;
  });

  if (roadTiles.length < 2) return null;

  return (
    <instancedMesh ref={carsRef} args={[boxGeo, undefined, carCount]} castShadow>
      <meshStandardMaterial roughness={0.5} metalness={0.3} />
    </instancedMesh>
  );
};

const clothesColors = ['#ef4444', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#ffffff'];

const PopulationSystem = ({ population, grid }: { population: number, grid: Grid }) => {
    const agentCount = Math.min(Math.floor(population / 2), 300); 
    const meshRef = useRef<THREE.InstancedMesh>(null);
    
    // Find tiles where people can walk (Roads, Parks, empty ground)
    const walkableTiles = useMemo(() => {
        const tiles: {x: number, y: number}[] = [];
        grid.forEach(row => row.forEach(tile => {
          if (tile.buildingType === BuildingType.Road || tile.buildingType === BuildingType.UrbanFarm || tile.buildingType === BuildingType.None) {
            tiles.push({x: tile.x, y: tile.y});
          }
        }));
        return tiles;
    }, [grid]);
    
    const agentsState = useRef<Float32Array>(new Float32Array(0));
    const dummy = useMemo(() => new THREE.Object3D(), []);
    
    useEffect(() => {
        if (agentCount === 0 || walkableTiles.length === 0) return;
        agentsState.current = new Float32Array(agentCount * 6);
        const newColors = new Float32Array(agentCount * 3);

        for(let i=0; i<agentCount; i++) {
            const t = walkableTiles[Math.floor(Math.random() * walkableTiles.length)];
            // Spawn with random offset in tile
            const x = t.x + getRandomRange(-0.4, 0.4);
            const y = t.y + getRandomRange(-0.4, 0.4);

            agentsState.current[i*6+0] = x;
            agentsState.current[i*6+1] = y;
            
            // Initial target
            const tt = walkableTiles[Math.floor(Math.random() * walkableTiles.length)];
            agentsState.current[i*6+2] = tt.x + getRandomRange(-0.4, 0.4);
            agentsState.current[i*6+3] = tt.y + getRandomRange(-0.4, 0.4);
            
            agentsState.current[i*6+4] = getRandomRange(0.005, 0.015); // speed
            agentsState.current[i*6+5] = Math.random() * Math.PI * 2; // anim

            const c = new THREE.Color(clothesColors[Math.floor(Math.random() * clothesColors.length)]);
            newColors[i*3] = c.r; newColors[i*3+1] = c.g; newColors[i*3+2] = c.b;
        }

        if (meshRef.current) {
            meshRef.current.instanceColor = new THREE.InstancedBufferAttribute(newColors, 3);
        }
    }, [agentCount, walkableTiles]);

    useFrame((state) => {
        if (!meshRef.current || agentCount === 0 || agentsState.current.length === 0) return;
        const time = state.clock.elapsedTime;

        for(let i=0; i<agentCount; i++) {
            const idx = i*6;
            let x = agentsState.current[idx];
            let y = agentsState.current[idx+1];
            let tx = agentsState.current[idx+2];
            let ty = agentsState.current[idx+3];
            const speed = agentsState.current[idx+4];
            const animOffset = agentsState.current[idx+5];

            const dx = tx - x;
            const dy = ty - y;
            const dist = Math.sqrt(dx*dx + dy*dy);

            if (dist < 0.1) {
                // Pick new random target from walkable
                if (walkableTiles.length > 0) {
                    const tt = walkableTiles[Math.floor(Math.random() * walkableTiles.length)];
                    tx = tt.x + getRandomRange(-0.4, 0.4);
                    ty = tt.y + getRandomRange(-0.4, 0.4);
                    agentsState.current[idx+2] = tx;
                    agentsState.current[idx+3] = ty;
                }
            } else {
                x += (dx/dist) * speed;
                y += (dy/dist) * speed;
                agentsState.current[idx] = x;
                agentsState.current[idx+1] = y;
            }

            const [wx, _, wz] = getGridToWorld(x, y, grid.length);

            // Walking bounce
            const bounce = Math.abs(Math.sin(time * 10 + animOffset)) * 0.03;

            // Person dimensions
            const height = 0.2;
            const width = 0.08;
            // Ground level approx -0.3 to -0.4
            const groundY = -0.35; 

            dummy.position.set(wx, groundY + height/2 + bounce, wz);
            dummy.rotation.set(0, -Math.atan2(dy, dx), 0);
            dummy.scale.set(width, height, width);
            
            dummy.updateMatrix();
            meshRef.current.setMatrixAt(i, dummy.matrix);
        }
        meshRef.current.instanceMatrix.needsUpdate = true;
    });

    if (agentCount === 0) return null;

    return (
        <instancedMesh ref={meshRef} args={[boxGeo, undefined, agentCount]} castShadow>
            <meshStandardMaterial roughness={0.8} />
        </instancedMesh>
    )
};

// Clouds & Birds
const Cloud = ({ position, scale, speed, gridSize }: { position: [number, number, number], scale: number, speed: number, gridSize: number }) => {
    const group = useRef<THREE.Group>(null);
    useFrame((state, delta) => {
        if (group.current) {
            group.current.position.x += speed * delta;
            if (group.current.position.x > gridSize * 1.5) group.current.position.x = -gridSize * 1.5;
        }
    });

    const bubbles = useMemo(() => Array.from({length: 5 + Math.random() * 5}).map(() => ({
        pos: [getRandomRange(-1,1), getRandomRange(-0.5, 0.5), getRandomRange(-1,1)] as [number, number, number],
        scale: getRandomRange(0.5, 1.2)
    })), []);

    return (
        <group ref={group} position={position} scale={scale}>
            {bubbles.map((b, i) => (
                <mesh key={i} geometry={sphereGeo} position={b.pos} scale={b.scale} castShadow>
                    <meshStandardMaterial color="white" flatShading opacity={0.9} transparent />
                </mesh>
            ))}
        </group>
    )
}

const Bird = ({ position, speed, offset, gridSize }: { position: [number, number, number], speed: number, offset: number, gridSize: number }) => {
    const ref = useRef<THREE.Group>(null);
    useFrame((state) => {
        if(ref.current) {
            const time = state.clock.elapsedTime + offset;
            ref.current.position.x = position[0] + Math.sin(time * speed) * gridSize;
            ref.current.position.z = position[1] + Math.cos(time * speed) * gridSize/2;
            ref.current.rotation.y = -time * speed + Math.PI;
            ref.current.scale.y = 1 + Math.sin(time * 15) * 0.3;
        }
    });

    return (
        <group ref={ref} position={[position[0], position[2], position[1]]}>
            <mesh geometry={boxGeo} scale={[0.2, 0.05, 0.05]} position={[0.1,0,0]} rotation={[0, Math.PI/4, 0]}><meshBasicMaterial color="#333" /></mesh>
            <mesh geometry={boxGeo} scale={[0.2, 0.05, 0.05]} position={[-0.1,0,0]} rotation={[0, -Math.PI/4, 0]}><meshBasicMaterial color="#333" /></mesh>
        </group>
    )
}

const EnvironmentEffects = ({ gridSize, dimension }: { gridSize: number, dimension: Dimension }) => {
    const isNether = dimension === Dimension.Nether;
    return (
        <group raycast={() => null}>
             {/* Clouds - fewer and darker in Nether */}
            <Cloud position={[-12, 8, 4]} scale={1.5} speed={0.3} gridSize={gridSize} />
            <Cloud position={[5, 9, -8]} scale={1.2} speed={0.5} gridSize={gridSize} />
            {!isNether && <Cloud position={[15, 7, 10]} scale={1.8} speed={0.2} gridSize={gridSize} />}
            
            {/* Birds - none in Nether */}
            {!isNether && (
              <group position={[0, 0, 0]} scale={0.8}>
                  <Bird position={[0, 0, 10]} speed={0.6} offset={0} gridSize={gridSize} />
                  <Bird position={[0, 0, 10]} speed={0.6} offset={1.2} gridSize={gridSize} />
                  <Bird position={[0, 0, 10]} speed={0.6} offset={2.5} gridSize={gridSize} />
              </group>
            )}

            {/* Water / Lava */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.6, 0]} receiveShadow>
                <planeGeometry args={[1000, 1000]} />
                <meshStandardMaterial 
                  color={isNether ? "#ea580c" : "#3b82f6"} 
                  roughness={isNether ? 0.3 : 0.1} 
                  metalness={isNether ? 0.8 : 0.5} 
                  opacity={0.8} 
                  transparent 
                  emissive={isNether ? "#ea580c" : "black"}
                  emissiveIntensity={isNether ? 0.5 : 0}
                />
            </mesh>
        </group>
    )
};


// --- 3. Main Map Component ---

const RoadMarkings = React.memo(({ x, y, grid, yOffset }: { x: number; y: number; grid: Grid; yOffset: number }) => {
  const lineMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: '#fbbf24' }), []);
  const lineGeo = useMemo(() => new THREE.PlaneGeometry(0.1, 0.5), []);
  const gridSize = grid.length;

  const hasUp = y > 0 && grid[y - 1][x].buildingType === BuildingType.Road;
  const hasDown = y < gridSize - 1 && grid[y + 1][x].buildingType === BuildingType.Road;
  const hasLeft = x > 0 && grid[y][x - 1].buildingType === BuildingType.Road;
  const hasRight = x < gridSize - 1 && grid[y][x + 1].buildingType === BuildingType.Road;

  const connections = [hasUp, hasDown, hasLeft, hasRight].filter(Boolean).length;
  
  // Isolated road piece: draw a default line
  if (connections === 0) {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, yOffset, 0]} geometry={lineGeo} material={lineMaterial} />
    );
  }

  return (
    <group rotation={[-Math.PI / 2, 0, 0]} position={[0, yOffset, 0]}>
      {/* Center point for junctions to fill the gap, lifted slightly to avoid z-fighting */}
      {(hasUp || hasDown) && (hasLeft || hasRight) && (
        <mesh position={[0, 0, 0.005]} material={lineMaterial}>
           <planeGeometry args={[0.12, 0.12]} />
        </mesh>
      )}

      {hasUp && <mesh position={[0, 0.25, 0]} geometry={lineGeo} material={lineMaterial} />}
      {hasDown && <mesh position={[0, -0.25, 0]} geometry={lineGeo} material={lineMaterial} />}
      {hasLeft && <mesh position={[-0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} geometry={lineGeo} material={lineMaterial} />}
      {hasRight && <mesh position={[0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]} geometry={lineGeo} material={lineMaterial} />}
    </group>
  );
});

interface GroundTileProps {
    type: BuildingType;
    x: number;
    y: number;
    grid: Grid;
    onHover: (x: number, y: number) => void;
    onLeave: () => void;
    onClick: (x: number, y: number) => void;
    dimension: Dimension;
}

// Ground Tile: Handles pointer events and forms base terrain
const GroundTile = React.memo(({ type, x, y, grid, onHover, onLeave, onClick, dimension }: GroundTileProps) => {
  const [wx, _, wz] = getGridToWorld(x, y, grid.length);
  
  const isNether = dimension === Dimension.Nether;
  let color = isNether ? '#991b1b' : '#10b981';
  // Base level for tiles, slightly varying
  let topY = -0.3; 
  let thickness = 0.5;
  
  if (type === BuildingType.None) {
    const noise = getHash(x, y);
    if (isNether) {
       color = noise > 0.7 ? '#7f1d1d' : noise > 0.3 ? '#991b1b' : '#b91c1c';
    } else {
       color = noise > 0.7 ? '#059669' : noise > 0.3 ? '#10b981' : '#34d399';
    }
    topY = -0.3 - noise * 0.1; // Slight height variation
  } else if (type === BuildingType.Road) {
    color = isNether ? '#450a0a' : '#374151';
    topY = -0.29; // slightly higher
  } else {
    color = isNether ? '#2d0a0a' : '#d1d5db'; // concrete base
    topY = -0.28;
  }

  const centerY = topY - thickness/2;

  return (
    <mesh 
        position={[wx, centerY, wz]} 
        receiveShadow castShadow
        onPointerEnter={(e) => { e.stopPropagation(); onHover(x, y); }}
        onPointerOut={(e) => { e.stopPropagation(); onLeave(); }}
        onPointerDown={(e) => {
            e.stopPropagation();
            if (e.button === 0) onClick(x, y);
        }}
    >
      <boxGeometry args={[1, thickness, 1]} />
      <meshStandardMaterial color={color} flatShading roughness={1} />
      {type === BuildingType.Road && <RoadMarkings x={x} y={y} grid={grid} yOffset={thickness / 2 + 0.001} />}
    </mesh>
  );
});

// Selection/Hover Cursor
const Cursor = ({ x, y, color, width = 1, height = 1, gridSize }: { x: number, y: number, color: string, width?: number, height?: number, gridSize: number }) => {
  const [wx, _, wz] = getGridToWorld(x, y, gridSize);
  // Center relative to x and y:
  const cx = wx + (width - 1) / 2;
  const cz = wz + (height - 1) / 2;
  return (
    <mesh position={[cx, -0.25, cz]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial color={color} transparent opacity={0.4} side={THREE.DoubleSide} depthTest={false} />
      <Outlines thickness={0.05} color="white" />
    </mesh>
  );
};


// --- First Person Logic ---
const FirstPersonController = ({ 
  grid, 
  carPositionsRef, 
  onGameOver, 
  onDimensionChange, 
  dimension,
  spawnPoint
}: { 
  grid: Grid, 
  carPositionsRef: React.RefObject<THREE.Vector3[]>, 
  onGameOver: (reason: string) => void, 
  onDimensionChange: (dim: Dimension) => void, 
  dimension: Dimension,
  spawnPoint: [number, number, number] | null
}) => {
  const { camera } = useThree();
  const moveState = useRef({ forward: false, backward: false, left: false, right: false });

  useEffect(() => {
    if (spawnPoint) {
      const [wx, _, wz] = getGridToWorld(spawnPoint[0], spawnPoint[2], grid.length);
      camera.position.set(wx, -0.12, wz);
    } else {
      camera.position.set(0, -0.12, 0);
    }
  }, [spawnPoint, camera, grid.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w': moveState.current.forward = true; break;
        case 's': moveState.current.backward = true; break;
        case 'a': moveState.current.left = true; break;
        case 'd': moveState.current.right = true; break;
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      switch (e.key.toLowerCase()) {
        case 'w': moveState.current.forward = false; break;
        case 's': moveState.current.backward = false; break;
        case 'a': moveState.current.left = false; break;
        case 'd': moveState.current.right = false; break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const isColliding = useCallback((wx: number, wz: number) => {
    const buffer = 0.2; // Player radius for collision
    const checkPoints = [
      { x: wx + buffer, z: wz + buffer },
      { x: wx - buffer, z: wz + buffer },
      { x: wx + buffer, z: wz - buffer },
      { x: wx - buffer, z: wz - buffer },
    ];

    const gridSize = grid.length;
    const worldOffset = gridSize / 2 - 0.5;

    for (const pt of checkPoints) {
      const gx = Math.round(pt.x + worldOffset);
      const gy = Math.round(pt.z + worldOffset);
      
      // Bounds check
      if (gx < 0 || gx >= gridSize || gy < 0 || gy >= gridSize) return true;
      
      const tile = grid[gy][gx];
      if (tile.buildingType !== BuildingType.None && tile.buildingType !== BuildingType.Road && tile.buildingType !== BuildingType.NetherPortal) {
        return true;
      }
      
      // Portal Check
      if (tile.buildingType === BuildingType.NetherPortal) {
         const newDim = dimension === Dimension.Overworld ? Dimension.Nether : Dimension.Overworld;
         onDimensionChange(newDim);
         // Move player slightly away from portal to avoid instant re-trigger
         camera.position.x += 1;
         return false; 
      }
    }
    return false;
  }, [grid, dimension, onDimensionChange, camera]);

  useFrame((state, delta) => {
    const speed = 4 * delta;
    const direction = new THREE.Vector3();
    const frontVector = new THREE.Vector3(0, 0, Number(moveState.current.backward) - Number(moveState.current.forward));
    const sideVector = new THREE.Vector3(Number(moveState.current.left) - Number(moveState.current.right), 0, 0);

    direction
      .subVectors(frontVector, sideVector)
      .normalize()
      .multiplyScalar(speed)
      .applyEuler(camera.rotation);

    // Collision detection for each axis independently
    const nextX = camera.position.x + direction.x;
    const nextZ = camera.position.z + direction.z;

    if (!isColliding(nextX, camera.position.z)) {
      camera.position.x = nextX;
    }
    if (!isColliding(camera.position.x, nextZ)) {
      camera.position.z = nextZ;
    }

    // Keep camera at citizen eye level
    camera.position.y = -0.12;

    // --- Death by Car Logic ---
    if (carPositionsRef.current) {
        for (const carPos of carPositionsRef.current) {
            if (!carPos) continue;
            const distSq = (camera.position.x - carPos.x)**2 + (camera.position.z - carPos.z)**2;
            if (distSq < 0.12) { // 0.35 * 0.35 radius approx
                onGameOver("You were hit by a vehicle while exploring the city streets. Progress has been lost.");
                break;
            }
        }
    }
  });

  return <PointerLockControls />;
};

// --- Event Scene Fireworks & Party ---
const Firework = ({ position, color, delay }: { position: [number, number, number], color: string, delay: number }) => {
  const points = useRef<THREE.Points>(null);
  const particleCount = 100;
  
  const [positions, velocities] = useMemo(() => {
    const pos = new Float32Array(particleCount * 3);
    const vel = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(Math.random() * 2 - 1);
      const speed = Math.random() * 0.1 + 0.05;
      vel[i * 3 + 0] = speed * Math.sin(phi) * Math.cos(theta);
      vel[i * 3 + 1] = speed * Math.sin(phi) * Math.sin(theta);
      vel[i * 3 + 2] = speed * Math.cos(phi);
      // initial pos is 0
    }
    return [pos, vel];
  }, []);

  useFrame((state) => {
    if (!points.current) return;
    const time = state.clock.elapsedTime - delay;
    if (time < 0) {
      points.current.visible = false;
      return;
    }
    points.current.visible = true;
    const cycle = (time % 4) / 4;
    
    const array = points.current.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < particleCount; i++) {
       array[i * 3 + 0] = velocities[i * 3 + 0] * (time % 4) * 20;
       array[i * 3 + 1] = velocities[i * 3 + 1] * (time % 4) * 20 + Math.sin(time % 4) * 2;
       array[i * 3 + 2] = velocities[i * 3 + 2] * (time % 4) * 20;
    }
    points.current.geometry.attributes.position.needsUpdate = true;
    (points.current.material as THREE.PointsMaterial).opacity = 1 - cycle;
  });

  return (
    <points ref={points} position={position}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={particleCount} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial size={0.3} color={color} transparent depthWrite={false} />
    </points>
  );
};

const EventScene = ({ onReturn, onCelebrateBoost }: { onReturn: () => void, onCelebrateBoost: () => void }) => {
  const [hovered, setHovered] = useState(false);
  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : 'auto';
    return () => { document.body.style.cursor = 'auto'; };
  }, [hovered]);

  return (
    <group onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>
      <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.5, 0]}>
        <circleGeometry args={[40, 64]} />
        <meshStandardMaterial color="#0f172a" roughness={0.9} />
      </mesh>
      
      {/* Central Podium / Monument */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, -0.4, 0]}>
           <cylinderGeometry args={[2, 2.5, 0.5, 32]} />
           <meshStandardMaterial color="#475569" />
        </mesh>
        <Float speed={2} rotationIntensity={1} floatIntensity={1.5}>
          <group position={[0, 2.5, 0]}>
            <mesh 
              onPointerDown={(e) => { e.stopPropagation(); onCelebrateBoost(); }}
            >
              <torusKnotGeometry args={[1.2, 0.4, 128, 32]} />
              <meshStandardMaterial color="#fcd34d" emissive="#fcd34d" emissiveIntensity={1} />
            </mesh>
            <pointLight intensity={3} color="#fbbf24" />
          </group>
        </Float>
        
        {/* Spotlights */}
        <group rotation={[0,0,0]}>
           {[0, 1, 2, 3].map(i => (
             <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>
               <SpotLight
                 position={[10, 0, 0]}
                 target={new THREE.Object3D()}
                 angle={0.15}
                 penumbra={1}
                 intensity={5}
                 color="#818cf8"
               />
             </group>
           ))}
        </group>
      </group>

      {/* Crowds - Much bigger crowd and interactive */}
      <group>
        {Array.from({ length: 48 }).map((_, i) => {
          const angle = (i / 48) * Math.PI * 2;
          const radius = 6 + Math.random() * 12;
          const x = Math.cos(angle) * radius;
          const z = Math.sin(angle) * radius;
          const bounce = Math.random() * 0.5;
          return (
            <group 
              key={i} 
              position={[x, -0.4, z]} 
              rotation={[0, -angle + Math.PI/2, 0]}
              onPointerDown={(e) => { e.stopPropagation(); onCelebrateBoost(); }}
            >
               <Float speed={5} rotationIntensity={0} floatIntensity={bounce}>
                 <mesh geometry={boxGeo} scale={[0.3, 0.6, 0.2]}>
                    <meshStandardMaterial color={clothesColors[i % clothesColors.length]} />
                 </mesh>
                 <mesh position={[0, 0.5, 0]} geometry={sphereGeo} scale={[0.15, 0.15, 0.15]}>
                    <meshStandardMaterial color="#fcd34d" />
                 </mesh>
               </Float>
            </group>
          );
        })}
      </group>

      {/* Fireworks Logic */}
      {[
        { pos: [10, 15, -10], color: '#f87171', delay: 0 },
        { pos: [-15, 20, 5], color: '#60a5fa', delay: 1 },
        { pos: [5, 18, 15], color: '#4ade80', delay: 2 },
        { pos: [-8, 22, -15], color: '#fbbf24', delay: 3 },
      ].map((fw, i) => (
        <Firework key={i} position={fw.pos as any} color={fw.color} delay={fw.delay} />
      ))}

      <Environment preset="night" />
      <PerspectiveCamera makeDefault position={[18, 12, 18]} fov={40} />
      <OrbitControls autoRotate autoRotateSpeed={0.8} minPolarAngle={0.1} maxPolarAngle={Math.PI / 2.1} />
    </group>
  );
};

interface IsoMapProps {
  grid: Grid;
  onTileClick: (x: number, y: number) => void;
  hoveredTool: BuildingType;
  population: number;
  gameMode: GameMode;
  onReturn: () => void;
  onCelebrateBoost: () => void;
  onGameOver: (reason: string) => void;
  dimension: Dimension;
  onDimensionChange: (dim: Dimension) => void;
  isChoosingSpawn: boolean;
  spawnPoint: [number, number, number] | null;
}

const IsoMap: React.FC<IsoMapProps> = ({ 
  grid, 
  onTileClick, 
  hoveredTool, 
  population, 
  gameMode, 
  onReturn, 
  onCelebrateBoost, 
  onGameOver,
  dimension,
  onDimensionChange,
  isChoosingSpawn,
  spawnPoint
}) => {
  const [hoveredTile, setHoveredTile] = useState<{x: number, y: number} | null>(null);
  const carPositionsRef = useRef<THREE.Vector3[]>([]);

  const handleHover = useCallback((x: number, y: number) => {
    if (gameMode !== GameMode.Main) return;
    setHoveredTile({ x, y });
  }, [gameMode]);

  const handleLeave = useCallback(() => {
    setHoveredTile(null);
  }, []);

  const isMain = gameMode === GameMode.Main;
  const isSpectator = gameMode === GameMode.Spectator;
  const isFirstPerson = gameMode === GameMode.FirstPerson;
  const isEvent = gameMode === GameMode.Event;

  // Preview Logic
  const showPreview = isMain && hoveredTile && grid[hoveredTile.y]?.[hoveredTile.x]?.buildingType === BuildingType.None && hoveredTool !== BuildingType.None;
  const previewColor = showPreview ? BUILDINGS[hoveredTool].color : 'white';
  const isBulldoze = hoveredTool === BuildingType.None;
  
  const dims = getBuildingDimensions(hoveredTool);
  const cursorWidth = dims.width;
  const cursorHeight = dims.height;
  
  const previewPos = hoveredTile ? getGridToWorld(hoveredTile.x, hoveredTile.y, grid.length) : [0,0,0];

  const isNether = dimension === Dimension.Nether;

  return (
    <div className={`absolute inset-0 ${isNether ? 'bg-red-950' : 'bg-sky-900'} touch-none ${isFirstPerson ? 'cursor-none' : ''}`}>
      <Canvas shadows dpr={[1, 1.5]} gl={{ antialias: true }}>
        {isMain && (
          <>
            <OrthographicCamera makeDefault zoom={45} position={[20, 20, 20]} near={-100} far={200} />
            <MapControls 
              enableRotate={true}
              enableZoom={true}
              minZoom={20}
              maxZoom={120}
              maxPolarAngle={Math.PI / 2.2}
              minPolarAngle={0.1}
              target={[0,-0.5,0]}
            />
          </>
        )}

        {isSpectator && (
          <>
            <PerspectiveCamera makeDefault position={[15, 10, 15]} fov={50} />
            <OrbitControls autoRotate autoRotateSpeed={0.5} />
          </>
        )}

        {isFirstPerson && (
          <>
            <PerspectiveCamera makeDefault position={[0, -0.12, 0]} fov={75} />
            <FirstPersonController 
              grid={grid} 
              carPositionsRef={carPositionsRef} 
              onGameOver={onGameOver} 
              onDimensionChange={onDimensionChange}
              dimension={dimension}
              spawnPoint={spawnPoint}
            />
          </>
        )}

        {isEvent && <EventScene onReturn={onReturn} onCelebrateBoost={onCelebrateBoost} />}

        <ambientLight intensity={isMain ? (isNether ? 0.3 : 0.5) : 0.2} color={isNether ? "#ff4400" : "#cceeff"} />
        <directionalLight
          castShadow
          position={[15, 20, 10]}
          intensity={isNether ? 1 : 2}
          color={isNether ? "#ff7700" : "#fffbeb"}
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-25} shadow-camera-right={25}
          shadow-camera-top={25} shadow-camera-bottom={-25}
        >
        </directionalLight>
        <Environment preset={isNether ? "night" : "city"} />

        {!isEvent && (
          <>
            <EnvironmentEffects gridSize={grid.length} dimension={dimension} />
            <group>
              {grid.map((row, y) =>
                row.map((tile, x) => {
                  const [wx, _, wz] = getGridToWorld(x, y, grid.length);
                  return (
                  <React.Fragment key={`${x}-${y}`}>
                    <GroundTile 
                        type={tile.buildingType} 
                        x={x} y={y} 
                        grid={grid}
                        onHover={handleHover}
                        onLeave={handleLeave}
                        onClick={onTileClick}
                        dimension={dimension}
                    />
                    <group position={[wx, 0, wz]} raycast={() => null}>
                        {tile.buildingType !== BuildingType.None && tile.buildingType !== BuildingType.Road && tile.buildingType !== BuildingType.MultiPart && (
                          <ProceduralBuilding 
                            type={tile.buildingType} 
                            baseColor={BUILDINGS[tile.buildingType].color} 
                            x={x} y={y} 
                            grid={grid}
                          />
                        )}
                    </group>
                  </React.Fragment>
                )})
              )}

              <group raycast={() => null}>
                <TrafficSystem grid={grid} carPositionsRef={carPositionsRef} />
                <PopulationSystem population={population} grid={grid} />
                {showPreview && hoveredTile && (
                  <group position={[previewPos[0], 0, previewPos[2]]}>
                    <Float speed={3} rotationIntensity={0} floatIntensity={0.1} floatingRange={[0, 0.1]}>
                      <ProceduralBuilding 
                        type={hoveredTool} 
                        baseColor={previewColor} 
                        x={hoveredTile.x} 
                        y={hoveredTile.y} 
                        transparent 
                        opacity={0.7} 
                        grid={grid}
                      />
                    </Float>
                  </group>
                )}
                {hoveredTile && (
                  <Cursor 
                    x={hoveredTile.x} 
                    y={hoveredTile.y} 
                    color={isChoosingSpawn ? '#4f46e5' : (isBulldoze ? '#ef4444' : (showPreview ? '#ffffff' : '#000000'))}
                    width={cursorWidth}
                    height={cursorHeight}
                    gridSize={grid.length}
                  />
                )}
              </group>
            </group>
          </>
        )}
        
        <SoftShadows size={10} samples={8} />
      </Canvas>
    </div>
  );
};

export default IsoMap;