// Floor coordinates use the Blender XY plane. Keep both ends of each walk
// inside the clear aisle, including when an interaction interrupts a walk.
const house = {
  rug: [-0.49, -1.15],
  desk: [-0.42, 0.35],
  sofa: [-1.58, -1.26],
  window: [-0.98, 0.35],
  wardrobe: [-1.48, 0.31],
  mail: [0.49, -0.95]
};
const cafe = {
  rug: [-1.27, -0.91],
  desk: [-1.28, -0.48],
  sofa: [-1.49, -1.68],
  window: [-1.3, -0.62],
  wardrobe: [-1.3, -0.36],
  mail: [-1.19, -1.21]
};
export const positions = (inCafe) => (inCafe ? cafe : house);
export const parcel = [1.52, -0.53, 0.041];

// A low camera can see through the gap between tables only from the front.
// A steeper view clears the cups and permits a wider sweep.
export function cameraYaw(inCafe, yaw, pitch) {
  if (!inCafe) return Math.max(-0.035, Math.min(yaw, 0.57 + 0.47 * pitch));
  return Math.max(-0.06, Math.min(yaw, 0.145 + 0.31 * pitch));
}

export function ornamentPlacement(position, inCafe) {
  // Reserve the narrow strip between the laptop and the phone for desk decor.
  if (position === 'table') return { point: [0.36, 1.09, 1.276], scale: 0.55 };
  const right = inCafe ? 0.77 : 1.77;
  return { point: [position === 'left' ? -1.1 : right, 2.39, 1.18], scale: 0.67 };
}
