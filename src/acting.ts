// All cues are functions of the shot playhead. No state from the last seek.
const { sin, PI } = Math;
export const ease = (a: number, b: number, u: number) => {
  const x = Math.max(0, Math.min(1, (u - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
const hold = (u: number, a: number, b: number, c: number, d: number) =>
  ease(a, b, u) * (1 - ease(c, d, u));

export function performanceCue(act: number, u: number, i: number) {
  const toward = i ? -1 : 1;
  const turn = hold(u, 0.03 + i * 0.12, 0.24 + i * 0.12, 0.72, 0.98);
  const respond = hold(
    u,
    0.22 + i * 0.17,
    0.37 + i * 0.17,
    0.43 + i * 0.17,
    0.61 + i * 0.17,
  );
  const release = hold(u, 0.61, 0.75, 0.89, 0.99);
  const yes = Math.sin(PI * ease(0.32 + i * 0.14, 0.57 + i * 0.14, u));
  const bow =
    act === 7
      ? hold(
          u,
          0.09 + i * 0.19,
          0.32 + i * 0.19,
          0.39 + i * 0.19,
          0.65 + i * 0.19,
        )
      : 0;
  let look = 0,
    pitch = 0,
    tilt = 0,
    joy = 0,
    reach = 0,
    lift = 0,
    eyes = 0;
  switch (act) {
    case 0:
      look = 0.45 * turn;
      pitch = 0.086 * yes;
      tilt = 0.105 * respond;
      joy = turn * 0.83;
      eyes = respond * 0.94;
      break;
    case 1:
      joy = 0.66 * turn;
      tilt = 0.053 * respond;
      eyes = 0.55 * respond;
      break;
    case 3:
      look = 0.16 * turn;
      joy = turn;
      pitch = -0.058 * respond;
      break;
    case 4:
      joy = 0.85 * turn;
      eyes = 0.91 * respond;
      break;
    case 6: {
      reach = i
        ? hold(u, 0.345, 0.54, 0.798, 0.989)
        : hold(u, 0.02, 0.193, 0.45, 0.682);
      const waiting = i
        ? hold(u, 0.515, 0.626, 0.713, 0.832)
        : hold(u, 0.1, 0.19, 0.3, 0.465);
      const pass = hold(u, 0.32, 0.49, 0.53, 0.68);
      const watching = hold(u, 0.01, 0.19, 0.86, 0.995);
      const follow = ease(0.75, 0.93, u);
      lift = i
        ? hold(u, 0.685, 0.768, 0.81, 0.905)
        : hold(u, 0.272, 0.35, 0.38, 0.49);
      const otherPalm = i
        ? hold(u, 0.036, 0.18, 0.366, 0.5)
        : hold(u, 0.427, 0.57, 0.79, 0.943);
      look = 0.38 * watching + 0.085 * pass + 0.275 * otherPalm;
      pitch =
        0.18 * waiting +
        0.105 * otherPalm -
        0.173 * pass -
        0.205 * follow * watching +
        0.043 * yes;
      tilt = 0.085 * reach + 0.043 * release;
      joy = 0.68 * reach + 0.31 * turn + 0.54 * release;
      eyes = i ? 0 : hold(u, 0.75, 0.81, 0.845, 0.91);
      break;
    }
    case 7:
      look = 0.35 * turn;
      pitch = 0.15 * bow - 0.052 * release;
      tilt = 0.085 * release;
      joy = 0.44 * turn + 0.78 * release;
      eyes = Math.max(bow, release);
      break;
  }
  return {
    yaw: look * toward,
    pitch,
    roll: tilt * toward,
    joy: Math.min(1, joy),
    eyes,
    bow,
    reach,
    lift,
    breeze: 0.0028 * sin(u * PI * 4 + i * 0.85),
  };
}

// A shallow arc between the two palms, then a rising spiral. The endpoints
// are measured after posing the actual paw bones, including torso breathing.
export type Position = { x: number; y: number; z: number };
export function flight(u: number, a: Position, b: Position) {
  const arriving = 1 - ease(0.008, 0.218, u),
    crossing = ease(0.34, 0.64, u),
    leaving = ease(0.758, 0.993, u);
  const arch = sin(PI * crossing);
  const swing = sin(PI * leaving);
  const height = 0.118 + 0.009 * sin(u * 36);
  return {
    x:
      a.x +
      (b.x - a.x) * crossing +
      0.29 * arriving -
      0.36 * leaving +
      0.105 * sin(2 * PI * crossing) +
      0.22 * swing,
    y:
      a.y +
      (b.y - a.y) * crossing +
      height +
      0.89 * arriving +
      0.54 * arch +
      1.53 * leaving,
    z:
      a.z +
      (b.z - a.z) * crossing +
      0.03 +
      0.28 * arriving +
      0.15 * arch +
      0.37 * leaving,
    glow: ease(0.01, 0.118, u) * (1 - ease(0.914, 1, u)),
  };
}
