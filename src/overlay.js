import { buildDrone, groundHeight } from './drone.js';
import { compileFlight } from './flights.js';

// Reuse one independent model across imports. Its materials and shadows must
// never alter the primary vehicle, even when the poses coincide exactly.
export function createOverlay(scene) {
  const { root, rotors } = buildDrone(scene);
  root.name = 'Comparison flight';
  root.visible = false;
  const discs = new Set(rotors.map(({ disc }) => disc.material));
  const materials = new Set();
  for (const { blades } of rotors) blades.visible = false;
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = false;
    materials.add(mesh.material);
  });
  let sampleFlight, start, end;

  return {
    root,
    load(flight) {
      sampleFlight = compileFlight(flight);
      start = flight.keyframes[0].time;
      end = flight.keyframes.at(-1).time;
    },
    style(color, opacity) {
      for (const material of materials) {
        const disc = discs.has(material);
        material.color.set(color);
        // Preserve lighting while keeping the tint visible in the shaded bay.
        material.emissive?.set(color).multiplyScalar(0.32);
        material.opacity = disc ? opacity * 0.28 : opacity;
        material.transparent = material.opacity < 1;
        material.depthWrite = !material.transparent;
        // Bias coincident surfaces slightly to avoid flickering on exact matches.
        material.polygonOffset = true;
        material.polygonOffsetFactor = -1;
        material.polygonOffsetUnits = -1;
        material.needsUpdate = true;
      }
    },
    sample(time) {
      // Do not extrapolate a stopped or failed flight. Allow roundoff at knots.
      if (!sampleFlight || time < start - 1e-9 || time > end + 1e-9) return false;
      const [x, y, z] = sampleFlight(time, root.quaternion);
      root.position.set(y, groundHeight + z, x);
      for (const { rotor, direction } of rotors) rotor.rotation.y = direction * time * 79;
      return true;
    },
  };
}
