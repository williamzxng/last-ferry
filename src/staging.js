import * as T from 'three';

// Image coordinates describe the single calibrated wide shot. All meshes and lights
// are positioned in metres; steering and advancing the camera change their projection.
export const plate = { width:1672, height:748, focal:1480, eye:5.8, horizon:393 };
export function fromPainting(x, y, depth) {
  return new T.Vector3((x-plate.width/2)*depth/plate.focal,
    plate.eye+(plate.horizon-y)*depth/plate.focal,-depth);
}
export function onWater(x,y) {
  return fromPainting(x,y,plate.eye*plate.focal/(y-plate.horizon));
}
