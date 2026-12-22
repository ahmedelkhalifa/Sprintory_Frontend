import { Box } from "@mui/material";
import { alpha, keyframes } from "@mui/material/styles";

// while Rin works on an answer its eyes look one way, then the other, back, and blink: transform only
const glance = keyframes`
  0%, 10% { transform: translateX(0) scaleY(1); }
  18%, 38% { transform: translateX(calc(var(--rin-look) * -1)) scaleY(1); }
  48%, 68% { transform: translateX(var(--rin-look)) scaleY(1); }
  76% { transform: translateX(0) scaleY(1); }
  80% { transform: translateX(0) scaleY(0.12); }
  84%, 100% { transform: translateX(0) scaleY(1); }
`;

// Rin's face: a rounded tile from a light blue through the blue to a deep one, with two white eyes, flat and clear even
// at 22px; never a flat sparkle icon. Still at rest; while Rin is working on an answer (`thinking`) the eyes glance and
// blink, so the motion means something. Reduced motion: it stays still. Decorative: the name goes next to it.
const RinMark = ({ size = 28, thinking = false, sx }) => {
  const look = Math.max(1, Math.round(size * 0.06 * 10) / 10);
  return (
    <Box
      component="span"
      aria-hidden
      sx={[
        (theme) => {
          const { rin } = theme.palette;
          const eye = {
            content: '""',
            position: "absolute",
            top: "33%",
            width: "12%",
            minWidth: 2,
            height: "30%",
            borderRadius: 999,
            background: rin.eye,
            ...(thinking && {
              "@media (prefers-reduced-motion: no-preference)": {
                animation: `${glance} 2.8s ease-in-out infinite`,
              },
            }),
          };
          return {
            "--rin-look": `${look}px`,
            position: "relative",
            display: "inline-block",
            verticalAlign: "middle",
            flexShrink: 0,
            width: size,
            height: size,
            borderRadius: "32%",
            background: [
              `radial-gradient(circle at 25% 15%, ${alpha(rin.light, 0.9)} 0%, transparent 60%)`,
              `linear-gradient(150deg, ${rin.light}, ${rin.main} 55%, ${rin.deep})`,
            ].join(", "),
            // a line of light along the top edge, so the tile reads as a surface, not a sticker
            boxShadow: `inset 0 1px 0 ${alpha(rin.eye, 0.35)}`,
            "&::before": { ...eye, left: "31%" },
            "&::after": { ...eye, right: "31%" },
          };
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    />
  );
};

export default RinMark;
