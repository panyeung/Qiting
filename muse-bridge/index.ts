export function connect(
  state,
  act,
  propose,
  play,
  use,
  together,
  routine,
  scene,
) {
  Object.defineProperty(window, "MuseBridge", {
    value: Object.freeze({
      version: 3,
      routine,
      scene,
      use,
      together,
      play,
      read: () => JSON.parse(JSON.stringify(state())),
      go: (who: string, place: string) => act(who, place),
      propose: (item: string, x: number, z: number) => propose(item, x, z),
    }),
  });
}
