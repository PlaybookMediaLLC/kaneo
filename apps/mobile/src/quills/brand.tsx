import { brand } from "@kaneo/branding";
import { Text, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { useIsDark } from "@/theme";

/** Approved Quills vector mark from branding/assets/quills/public/mark-dark.svg. */
const QUILLS_MARK_PATH =
  "M3085 5533 c-325 -20 -537 -62 -784 -155 -310 -116 -552 -271 -781 " +
  "-498 -471 -468 -711 -1067 -687 -1710 12 -309 81 -612 197 -870 127 -279 319 " +
  "-537 558 -746 238 -208 581 -380 921 -460 358 -85 760 -88 1144 -10 l118 24 " +
  "13 -22 c7 -11 37 -61 66 -111 113 -192 330 -358 571 -439 77 -26 248 -60 257 " +
  "-51 3 2 4 41 3 84 -2 63 2 90 19 128 l21 48 23 -65 c29 -84 49 -122 88 -165 " +
  "51 -59 113 -81 313 -110 151 -22 295 -52 390 -82 111 -34 306 -138 421 -223 " +
  "l97 -72 -6 54 c-12 99 -105 551 -141 684 -46 170 -118 379 -157 457 -127 252 " +
  "-299 448 -555 629 -55 38 -106 73 -114 78 -12 7 -8 21 28 87 166 300 271 595 " +
  "318 888 24 156 30 491 10 659 -32 268 -105 515 -222 751 -158 317 -349 552 " +
  "-624 766 -329 257 -761 413 -1240 449 -131 10 -158 10 -265 3z m221 -1074 c97 " +
  "-17 265 -76 346 -123 380 -216 608 -615 608 -1060 0 -356 -136 -691 -377 -932 " +
  "-58 -58 -192 -153 -273 -194 -172 -86 -317 -120 -509 -120 -142 1 -236 17 " +
  "-366 64 -488 176 -798 658 -772 1206 26 573 406 1037 942 1150 103 21 306 26 " +
  "401 9z m829 -2780 c121 -15 328 -67 440 -111 466 -183 828 -473 1109 -887 74 " +
  "-109 211 -371 204 -392 -2 -5 -22 15 -44 44 -174 222 -483 541 -669 690 -333 " +
  "266 -753 486 -1207 633 -48 15 -84 32 -81 36 5 10 109 4 248 -13z";

function displayLabel() {
  return brand.mobile?.displayName || brand.name;
}

function useBrandColor() {
  return useIsDark() ? "#F5F5F5" : "#141414";
}

export function KaneoMark({
  size = 24,
  decorative = false,
}: {
  size?: number;
  decorative?: boolean;
}) {
  const color = useBrandColor();
  const label = displayLabel();
  if (brand.name.toLowerCase() !== "quills") {
    return (
      <Text
        accessibilityLabel={decorative ? undefined : label}
        importantForAccessibility={decorative ? "no" : "auto"}
        style={{ color, fontSize: size, fontWeight: "600" }}
      >
        {label.slice(0, 1)}
      </Text>
    );
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      accessibilityLabel={decorative ? undefined : label}
      importantForAccessibility={decorative ? "no" : "auto"}
    >
      <G transform="translate(51.2 62.01) scale(0.65536)">
        <G transform="translate(0 592) scale(0.1 -0.1)">
          <Path d={QUILLS_MARK_PATH} fill={color} />
        </G>
      </G>
    </Svg>
  );
}

export function KaneoLogo({ height = 32 }: { height?: number }) {
  const color = useBrandColor();
  const label = displayLabel();
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: Math.round(height * 0.28),
      }}
    >
      <KaneoMark size={height} decorative />
      <Text
        importantForAccessibility="no"
        style={{
          color,
          fontSize: Math.round(height * 0.78),
          fontWeight: "600",
          letterSpacing: -0.4,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
