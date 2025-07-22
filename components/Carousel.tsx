import { GlobalData } from "@/utils/globalData";
import React, { useImperativeHandle } from "react";
import { StyleProp, useWindowDimensions, ViewStyle } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, runOnJS, AnimatedStyle } from "react-native-reanimated";

interface CarouselProps {
  children: React.ReactNode;
  carouselIdx: number;
  setCarouselIdx: React.Dispatch<React.SetStateAction<number>>;
  autoGap?: boolean;
  itemContainerStyle?: StyleProp<AnimatedStyle<StyleProp<ViewStyle>>>
}

export interface CarouselRef {
  snapTo: (index: number) => void;
}

const Carousel: React.ForwardRefRenderFunction<CarouselRef, CarouselProps> = (
  { children, carouselIdx, setCarouselIdx, autoGap = true, itemContainerStyle = {} },
  ref
) => {
  const translateX = useSharedValue(0);
  const totalSlides = React.Children.count(children);
  const { width } = useWindowDimensions();
  const initialTouchLocation = useSharedValue<{ x: number; y: number } | null>(null);
  const isInitiallyHorizontal = useSharedValue<"unknown" | "yes" | "no">("unknown");

  const updateCurrentIndex = (newIndex: number) => {
    setCarouselIdx(newIndex);
  };

  const snapTo = (index: number) => {
    if (index >= 0 && index < totalSlides) {
      runOnJS(updateCurrentIndex)(index);
      translateX.value = withTiming(-index * width, {
        duration: 250,
        easing: Easing.out(Easing.quad),
      });
    }
  };

  useImperativeHandle(ref, () => ({
    snapTo,
  }));

  const gesture = Gesture.Pan()
    .blocksExternalGesture(GlobalData.nativeScrollGesture)
    .onBegin((evt) => {
      isInitiallyHorizontal.value = "unknown";
      initialTouchLocation.value = { x: evt.x, y: evt.y };
    })
    .onTouchesMove((evt, state) => {
      if (!initialTouchLocation.value || !evt.changedTouches.length || initialTouchLocation.value.x < 10) {
        state.fail();
        return;
      }
      const xDiff = Math.abs(evt.changedTouches[0].x - initialTouchLocation.value.x);
      const yDiff = Math.abs(evt.changedTouches[0].y - initialTouchLocation.value.y);
      const isHorizontalPanning = xDiff > yDiff;

      if (isInitiallyHorizontal.value === "unknown") {
        isInitiallyHorizontal.value = isHorizontalPanning ? "yes" : "no";
      }

      if (isInitiallyHorizontal.value === "yes") {
        state.activate();
      } else {
        state.fail();
      }
    })
    .onUpdate((event) => {
      translateX.value = event.translationX - carouselIdx * width;
    })
    .onEnd((event) => {
      const offset = event.translationX;
      let threshold = width / 2;
      if (Math.abs(event.velocityX) > 100) {
        threshold /= 16;
      }
      let newIndex = carouselIdx;

      if (offset < -threshold && carouselIdx < totalSlides - 1) {
        newIndex = carouselIdx + 1;
      } else if (offset > threshold && carouselIdx > 0) {
        newIndex = carouselIdx - 1;
      }

      if (newIndex !== carouselIdx) {
        runOnJS(updateCurrentIndex)(newIndex);
      }

      translateX.value = withTiming(-newIndex * width, {
        duration: 400,
        easing: Easing.bezier(0.33, 0.75, 0.5, 1),
      });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  if (totalSlides === 1) return React.Children.toArray(children)[0];

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View className={`flex-row ${autoGap ? "gap-4" : ""}`} style={animatedStyle}>
        {React.Children.map(children, (child, index) => (
          <Animated.View key={index} style={itemContainerStyle}>
            {child}
          </Animated.View>
        ))}
      </Animated.View>
    </GestureDetector>
  );
};

export default React.forwardRef(Carousel);