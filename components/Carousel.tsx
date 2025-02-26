import React from "react";
import { useWindowDimensions } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing, runOnJS } from "react-native-reanimated";

const Carousel: React.FC<{ children: React.ReactNode, carouselIdx: number, setCarouselIdx: React.Dispatch<React.SetStateAction<number>>, autoGap?: boolean }> = ({ children, carouselIdx, setCarouselIdx, autoGap=true }) => {
  const translateX = useSharedValue(0);
  const totalSlides = React.Children.count(children);
  const { width } = useWindowDimensions();
  const initialTouchLocation = useSharedValue<{ x: number; y: number } | null>(null);
  const isInitiallyHorizontal = useSharedValue<"unknown" | "yes" | "no">("unknown");

  const updateCurrentIndex = (newIndex: number) => {
    setCarouselIdx(newIndex);
  };

  const gesture = Gesture.Pan()
    .onBegin((evt) => {
      isInitiallyHorizontal.value = "unknown";
      initialTouchLocation.value = { x: evt.x, y: evt.y };
    })
    .onTouchesMove((evt, state) => {
      if (!initialTouchLocation.value || !evt.changedTouches.length || initialTouchLocation.value.x < 10) { // sanity check and don't block navigation swipe dismiss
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
      let threshold = width / 2; // Minimum swipe distance to change slides
      if (Math.abs(event.velocityX) > 500) {
        threshold /= 8;
      }
      let newIndex = carouselIdx;

      
      if (offset < -threshold && carouselIdx < totalSlides - 1) {
        newIndex = carouselIdx + 1; // Swipe left to next slide
      } else if (offset > threshold && carouselIdx > 0) {
        newIndex = carouselIdx - 1; // Swipe right to previous slide
      }

      if (newIndex !== carouselIdx) {
        runOnJS(updateCurrentIndex)(newIndex);
      }

      // Snap to the new position
      translateX.value = withTiming(-newIndex * width, {
        duration: 250,
        easing: Easing.out(Easing.quad),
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
          <Animated.View key={index}>
            {child}
          </Animated.View>
        ))}
      </Animated.View>
    </GestureDetector>
  );
};

export default Carousel;
