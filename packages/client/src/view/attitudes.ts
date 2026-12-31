/**
 * Attitudes nobody captured, shared by the crowd of the map (crowd.ts) and by the bodies next to the player (cast.ts): a
 * thrower, a musician, a climber hold themselves the same way from afar and from a metre.
 */
/** Turns of a joint: forwards or back, around itself, then out to the side. In radians. */
export type Bend = Record<string, readonly [number, number?, number?]>;
/** Attitudes nobody captured: made from a movement by bending joints. Negative swings a limb forward. */
export const BENDS: Record<string, Bend> = {
  ski: {
    Spine: [0.42],
    Neck: [-0.3],
    L_Thigh: [-0.85],
    R_Thigh: [-0.85],
    L_Calf: [1.25],
    R_Calf: [1.25],
    L_Foot: [-0.4],
    R_Foot: [-0.4],
    L_UpperArm: [-0.95, 0.2],
    R_UpperArm: [-0.95, -0.2],
    L_Forearm: [-0.75, -0.25],
    R_Forearm: [-0.75, 0.25],
  },
  // Hands around the mouth, leaning in: whoever wants to be heard from the back row.
  boo: {
    Spine: [0.14],
    Neck: [-0.18],
    L_UpperArm: [-1.15, 0.12],
    R_UpperArm: [-1.15, -0.12],
    L_Forearm: [-1.75, -0.3],
    R_Forearm: [-1.75, 0.3],
  },
  // The arm behind the head, the weight on the back leg.
  aim: {
    Spine: [-0.16, 0.35],
    Neck: [0.05, -0.3],
    R_UpperArm: [-2.7, -0.35],
    R_Forearm: [-1.35, 0],
    L_UpperArm: [-1.2, 0.25],
    L_Forearm: [-0.3, 0],
    L_Thigh: [-0.35],
    R_Thigh: [0.3],
    R_Calf: [0.35],
  },
  hurl: {
    Spine: [0.42, -0.3],
    Neck: [-0.3, 0.2],
    R_UpperArm: [-1.35, 0.1],
    R_Forearm: [-0.15, 0],
    L_UpperArm: [0.5, 0.3],
    L_Forearm: [-0.7, 0],
    L_Thigh: [-0.55],
    L_Calf: [0.5],
    R_Thigh: [0.45],
    R_Calf: [0.3],
  },
  // Knees bent, the shield held in front by the left arm, the right one ready.
  guard: {
    Spine: [0.22],
    Neck: [-0.18],
    L_Thigh: [-0.55, 0.12],
    L_Calf: [0.75],
    R_Thigh: [0.05, -0.12],
    R_Calf: [0.45],
    L_UpperArm: [-0.75, -0.1],
    L_Forearm: [-1.2, -0.35],
    R_UpperArm: [0.15, -0.35],
    R_Forearm: [-1.1, 0],
  },
  // A camera on the right shoulder, the left hand on the lens.
  film: {
    Spine: [0.06],
    Neck: [0.02, 0.1],
    R_UpperArm: [-0.75, -0.25],
    R_Forearm: [-2.05, 0.2],
    L_UpperArm: [-1.15, -0.2],
    L_Forearm: [-1.35, -0.4],
  },
  // A guitar across the body: one hand on the neck, the other on the strings.
  strum: {
    Spine: [0.1],
    Neck: [0.22, 0.15],
    L_UpperArm: [-0.55, 0.35],
    L_Forearm: [-1.25, 0.1],
    R_UpperArm: [0.1, -0.3],
    R_Forearm: [-1.45, 0.45],
    L_Thigh: [-0.12, 0.1],
    R_Thigh: [0.08, -0.1],
  },
  // Both hands on the grip, arms straight, one foot forward.
  shoot: {
    Spine: [0.05],
    Neck: [0.06],
    L_UpperArm: [-1.42, -0.32],
    R_UpperArm: [-1.42, 0.32],
    L_Forearm: [-0.16, 0],
    R_Forearm: [-0.16, 0],
    L_Thigh: [-0.22, 0.08],
    R_Thigh: [0.16, -0.08],
    R_Calf: [0.12],
  },
  // The ball has just gone: low on the front knee, the back leg crossed behind, the arm still pointing down the lane.
  bowl: {
    Spine: [0.62],
    Neck: [-0.5],
    L_Thigh: [-1.05],
    L_Calf: [1.2],
    R_Thigh: [0.55, 0.25],
    R_Calf: [0.4],
    R_UpperArm: [-1.75, 0],
    R_Forearm: [-0.1, 0],
    L_UpperArm: [0.3, 0.8],
    L_Forearm: [-0.2, 0],
  },
  // Both hands above, the feet looking for the next hold.
  climb: {
    Spine: [-0.05],
    Neck: [-0.35],
    L_UpperArm: [-2.6, 0.25],
    R_UpperArm: [-2.3, -0.25],
    L_Forearm: [-0.35, 0],
    R_Forearm: [-0.8, 0],
    L_Thigh: [-0.75, 0.35],
    R_Thigh: [-0.25, -0.3],
    L_Calf: [0.9],
    R_Calf: [0.5],
  },
  // An officer in the middle of a crossing: both arms out, those in front and behind wait.
  conduct: {
    Spine: [-0.04],
    L_UpperArm: [0, 0, 1.3],
    R_UpperArm: [0, 0, -1.3],
  },
  // One arm still out, the other calls the queue on.
  beckon: {
    Spine: [-0.02],
    Neck: [0, 0.5],
    L_UpperArm: [0, 0, 1.2],
    L_Forearm: [0, 0, 1.5],
    R_UpperArm: [0, 0, -1.3],
  },
  // On one knee beside somebody on the ground.
  nurse: {
    Spine: [0.55],
    Neck: [0.15],
    L_Thigh: [-1.45],
    L_Calf: [1.5],
    R_Thigh: [-0.1],
    R_Calf: [1.6],
    L_UpperArm: [-0.9, 0.05],
    R_UpperArm: [-0.9, -0.05],
    L_Forearm: [-0.5],
    R_Forearm: [-0.5],
  },
  // A hand on the door, the shoulder behind it.
  door: {
    Spine: [0.1, 0.12],
    R_UpperArm: [-1.15, 0.05],
    R_Forearm: [-0.35, 0],
  },
  board: {
    Spine: [0.3],
    Neck: [-0.2, -0.9],
    L_Thigh: [-0.7, 0.35],
    R_Thigh: [-0.7, -0.35],
    L_Calf: [1.1],
    R_Calf: [1.1],
    L_Foot: [-0.4],
    R_Foot: [-0.4],
    L_UpperArm: [-0.5, 0.9],
    R_UpperArm: [-0.5, -0.9],
    L_Forearm: [-0.5],
    R_Forearm: [-0.5],
  },
};
/** Joints that go fast: an arm that throws does not take its time. */
export const SNAP = new Set(['hurl', 'bowl']);
/** Those who are carried, however fast they go: no legs move. */
export const GLIDE = new Set(['ski', 'board']);
/** Those one does without stopping. */
export const MOVING = new Set(['door']);
