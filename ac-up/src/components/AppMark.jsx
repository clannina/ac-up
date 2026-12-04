export const appBrands = {
  "sapora": {
    "color": "#BCEF45",
    "action": "#0F0540",
    "backdrop": "#0F0540",
    "shapes": [
      "circle(14% at 50% 19%)",
      "polygon(8% 44%, 92% 44%, 89% 60%, 81% 75%, 68% 87%, 50% 92%, 32% 87%, 19% 75%, 11% 60%)"
    ]
  },
  "home": {
    "color": "#FFF44F",
    "action": "#92000A",
    "gradient": "linear-gradient(90deg, #FFF44F, #FFB74D)",
    "backdrop": "linear-gradient(135deg, #92000A, #4A0040)",
    "shapes": [
      "polygon(7% 43%,50% 7%,93% 43%)",
      "polygon(15% 50%,85% 50%,85% 93%,59% 93%,59% 70%,41% 70%,41% 93%,15% 93%)"
    ]
  },
  "pepe": {
    "color": "#FF6B35",
    "action": "#0047AB",
    "gradient": "linear-gradient(90deg, #FF6B35, #FF1840)",
    "backdrop": "linear-gradient(135deg, #0047AB, #1A1A2E)",
    "shapes": [
      "circle(14% at 21% 33%)",
      "circle(15% at 50% 20%)",
      "circle(14% at 79% 33%)",
      "polygon(50% 47%,67% 53%,82% 72%,82% 84%,72% 92%,50% 87%,28% 92%,18% 84%,18% 72%,33% 53%)"
    ]
  },
  "coppia": {
    "color": "#FFDE32",
    "action": "#795600",
    "shapes": [
      "polygon(5% 22%,43% 22%,68% 50%,43% 78%,5% 78%,29% 50%)",
      "polygon(52% 22%,70% 22%,95% 50%,70% 78%,52% 78%,77% 50%)"
    ]
  }
};

export default function AppMark({ app, size = 32, inverted = false }) {
  const { color, action, shapes, gradient, backdrop } = appBrands[app];
  return <span className="app-brand-mark" aria-hidden="true" style={{
    display: "inline-grid",
    placeItems: "center",
    width: size,
    height: size,
    flexShrink: 0,
    background: inverted ? color : (backdrop ?? "#18171c"),
    border: "1px solid rgba(255,255,255,0.28)",
    borderRadius: size * 0.26,
  }}>
    <span style={{ position: "relative", width: "68%", height: "68%" }}>
      {shapes.map(shape => <span className="app-brand-shape" key={shape} style={{
        position: "absolute", inset: 0, background: inverted ? action : (gradient ?? color), clipPath: shape,
      }} />)}
    </span>
  </span>;
}
