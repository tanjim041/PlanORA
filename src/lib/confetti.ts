import confetti from "canvas-confetti";

export function fireTactileCelebration() {
  if (typeof window === "undefined") return;

  confetti({
    particleCount: 45,
    spread: 60,
    origin: { y: 0.8 },
    colors: ["#2D4739", "#86B396", "#E5EEE8", "#D97706", "#2563EB"],
    ticks: 180,
    gravity: 1.2,
    scalar: 0.9,
    shapes: ["circle", "square"],
    disableForReducedMotion: true,
  });
}
