import React, { useEffect } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { Gesture, GestureDetector, Pressable } from 'react-native-gesture-handler';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

const withAnimation = (destination: number) => withTiming(destination, {
  duration: 150,
  easing: Easing.out(Easing.quad),
});

const Drawer: React.FC<DrawerProps> = ({ isOpen, onClose, children }) => {
  const { width } = useWindowDimensions();
  const DRAWER_WIDTH = width * 0.85;
  const animationPercentage = useSharedValue(isOpen ? 0 : 1);

  useEffect(() => {
    animationPercentage.value = withAnimation(isOpen ? 0 : 1);
  }, [isOpen]);

  const animatedTranslationStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: animationPercentage.value * -DRAWER_WIDTH }],
    width: DRAWER_WIDTH,
  }));

  const animatedOpacityStyle = useAnimatedStyle(() => ({
    opacity: (1 - animationPercentage.value) * 0.8,
    display: animationPercentage.value === 1 ? "none" : "flex"
  }));

  const panGesture = Gesture.Pan()
    .onChange((event) => {
      animationPercentage.value = Math.max(event.translationX / -DRAWER_WIDTH, 0);
    })
    .onEnd((event) => {
      const { velocityX, translationX } = event;
      if (velocityX < -500 || translationX < -DRAWER_WIDTH / 2) {
        scheduleOnRN(onClose);
      } else {
        animationPercentage.value = withAnimation(0);
      }
    });


  return (
    <>
      <Animated.View className="absolute w-screen h-full bg-appBackground z-10" style={animatedOpacityStyle}>
        <Pressable onPress={onClose}>
          <View className="w-full h-full" />
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={panGesture}>
        <Animated.View
          style={animatedTranslationStyle}
          className="absolute left-0 top-0 h-screen bg-appBackground2/80 z-10"
        >
          {children}
        </Animated.View>
      </GestureDetector>
    </>
  );
};

export default Drawer;
