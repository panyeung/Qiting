import * as T from "three";
// Original silent landscape for the west screening room, projected only during a visit.
export function projection(parent: T.Group) {
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 432;
  const g = canvas.getContext("2d")!,
    texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.minFilter = T.LinearFilter;
  const panel = new T.Mesh(
    new T.PlaneGeometry(3.72, 2.09),
    new T.MeshBasicMaterial({ map: texture }),
  );
  panel.name = "Dusk";
  panel.position.set(-6.7, 2.68, -13.427);
  panel.visible = false;
  parent.add(panel);
  let frame = -1;
  return (clock: number, playing: boolean) => {
    panel.visible = playing;
    if (!playing || Math.floor(clock * 20) === frame) return;
    frame = Math.floor(clock * 20);
    const t = clock * 0.16,
      day = Math.sin(t) * 0.5 + 0.5;
    const sky = g.createLinearGradient(0, 0, 0, 320);
    sky.addColorStop(0, "#22344e");
    sky.addColorStop(1, "#f39f78");
    g.fillStyle = sky;
    g.fillRect(0, 0, 768, 432);
    g.globalAlpha = 0.85 * (1 - day);
    g.fillStyle = "#ffdcb4";
    for (let i = 0; i < 105; i++)
      g.fillRect((i * 93.7) % 768, (i * i * 17.33) % 212, 2, 2);
    g.globalAlpha = 1;
    g.fillStyle = "#ffe0ab";
    g.beginPath();
    g.arc(387 + 148 * Math.cos(t), 242 - 141 * day, 47, 0, 2 * Math.PI);
    g.fill();
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(0, 432);
      for (let x = 0; x <= 768; x += 3) {
        let u = x + 33 * i + Math.sin(t) * 12 * i;
        g.lineTo(
          x,
          190 +
            38 * i +
            41 * Math.sin(u / 127 + i * 3) +
            16 * Math.cos(u / 52 + 2 * i) +
            5 * Math.sin(u / 17),
        );
      }
      g.lineTo(768, 432);
      g.fillStyle = ["#ac7072", "#795568", "#354655", "#193743"][i];
      g.fill();
    }
    g.fillStyle = "#203347";
    g.fillRect(0, 330, 768, 102);
    for (let j = 0; j < 82; j++) {
      let y = j * 1.23,
        w = (Math.sin(11 * j + 0.6 * clock) * 0.35 + 0.69) * (42 + j);
      g.fillStyle = "rgba(255,185,115," + (0.6 - 0.005 * j) + ")";
      g.fillRect(
        387 + 148 * Math.cos(t) - w * 0.5 + 26 * Math.sin(21 * j + clock),
        330 + y,
        w,
        1,
      );
    }
    texture.needsUpdate = true;
  };
}
