import React, { forwardRef, useImperativeHandle, useState, createRef } from "react";
import {
  Dimensions,
  Platform,
  Pressable,
  StyleSheet,
  Text,
} from "react-native";
import { FullWindowOverlay } from "react-native-screens";
import Svg, { Defs, Rect, Mask, RadialGradient, Stop, Circle } from "react-native-svg";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  cancelAnimation,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

export type TutorialParams = {
  ovalX: number;
  ovalY: number;
  ovalWidth: number;
  ovalHeight: number;
  text: string;
  textY: number;
};

export type TutorialOverlayRef = {
  show: (paramsList: TutorialParams[]) => void;
  hide: () => void;
};

const TutorialOverlayImpl = forwardRef<TutorialOverlayRef>((_, ref) => {
  const [steps, setSteps] = useState<TutorialParams[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  const overlayOpacity = useSharedValue(0);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(10);
  const textTranslateX = useSharedValue(0);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [
      { translateY: textTranslateY.value },
      { translateX: textTranslateX.value },
    ],
  }));

  const animateIn = () => {
    overlayOpacity.value = withTiming(1, { duration: 300 });
    textOpacity.value = withTiming(1, { duration: 500 });
    textTranslateY.value = withSpring(0, { damping: 15, stiffness: 120 });
  };

  const show = (list: TutorialParams[]) => {
    if (!list.length) return;
    setSteps(list);
    setCurrentIndex(0);
    animateIn();
  };

  const hide = () => {
    overlayOpacity.value = withTiming(0, { duration: 300 });
    textOpacity.value = withTiming(0, { duration: 300 }, () => {
      scheduleOnRN(setSteps, []);
      scheduleOnRN(setCurrentIndex, 0);
    });
  };

  const nextStep = () => {
    if (currentIndex < steps.length - 1) {
      setCurrentIndex((prev) => prev + 1);
      // re-run text animation
      cancelAnimation(textOpacity);
      cancelAnimation(textTranslateY);
      textOpacity.value = 0;
      textTranslateY.value = 10;
      textOpacity.value = withTiming(1, { duration: 400 });
      textTranslateY.value = withSpring(0, { damping: 15, stiffness: 120 });
    } else {
      hide();
    }
  };

  useImperativeHandle(ref, () => ({ show, hide }));

  if (!steps.length) return null;

  const params = steps[currentIndex];
  const featherSize = 50;
  const rx = params.ovalWidth / 2;
  const ry = params.ovalHeight / 2;
  const cx = params.ovalX + rx;
  const cy = params.ovalY + ry;
  const maxR = Math.max(rx, ry);
  const gradientR = maxR + featherSize;
  const scaleX = (rx + featherSize) / gradientR;
  const scaleY = (ry + featherSize) / gradientR;
  const transform = `translate(${cx}, ${cy}) scale(${scaleX}, ${scaleY}) translate(${-cx}, ${-cy})`;
  const innerStopOffset = maxR / gradientR;

  const UniversalFullWindowOverlay: React.FC<{ children: React.ReactNode }> = ({ children }) =>
    Platform.OS === "android" ? <>{children}</> : <FullWindowOverlay>{children}</FullWindowOverlay>;

  return (
    <UniversalFullWindowOverlay>
      <Pressable style={StyleSheet.absoluteFill} onPress={nextStep}>
        <Animated.View style={[StyleSheet.absoluteFill, overlayStyle]}>
          <Svg width={SCREEN_WIDTH} height={SCREEN_HEIGHT}>
            <Defs>
              <RadialGradient
                id="featherGradient"
                cx={cx}
                cy={cy}
                r={gradientR}
                gradientUnits="userSpaceOnUse"
              >
                <Stop offset={innerStopOffset} stopColor="black" />
                <Stop offset="1" stopColor="white" />
              </RadialGradient>

              <Mask id="vignetteMask">
                <Rect width={SCREEN_WIDTH} height={SCREEN_HEIGHT} fill="white" />
                <Circle
                  cx={cx}
                  cy={cy}
                  r={gradientR}
                  fill="url(#featherGradient)"
                  transform={transform}
                />
              </Mask>
            </Defs>
            <Rect
              width={SCREEN_WIDTH}
              height={SCREEN_HEIGHT}
              fill="rgba(0, 0, 0, 0.9)"
              mask="url(#vignetteMask)"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          style={[
            {
              position: "absolute",
              left: "50%",
              top: params.textY,
              maxWidth: "75%",
            },
            textStyle,
          ]}
          onLayout={(e) => {
            textTranslateX.value = -e.nativeEvent.layout.width / 2;
          }}
        >
          <Text className="text-appPrimary text-xl font-bold">
            {params.text}
          </Text>
        </Animated.View>
      </Pressable>
    </UniversalFullWindowOverlay>
  );
});

export const tutorialOverlayRef = createRef<TutorialOverlayRef>();

export const TutorialOverlay = () => (
  <TutorialOverlayImpl ref={tutorialOverlayRef} />
);
