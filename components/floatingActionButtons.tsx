import React, { useImperativeHandle } from 'react';
import { View, Pressable, Image, TouchableOpacity, ViewProps } from 'react-native';
import Animated, {
  withDelay,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  SharedValue,
} from 'react-native-reanimated';
import { MaterialIcons } from "@expo/vector-icons";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const AnimatedTouchableOpacity = Animated.createAnimatedComponent(TouchableOpacity);
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const AnimatedMaterialIcons = Animated.createAnimatedComponent(MaterialIcons);

const SPRING_CONFIG = {
  duration: 1200,
  overshootClamping: true,
  dampingRatio: 0.8,
};
const OFFSET = 80;

const FloatingActionButton: React.FC<{
  isExpanded: SharedValue<boolean>,
  index: number,
  iconStr: keyof typeof MaterialIcons.glyphMap | "instagram",
  onPress: () => void,
}> = ({ isExpanded, index, iconStr, onPress }) => {
  const animatedStyles = useAnimatedStyle(() => {
    const moveValue = isExpanded.value ? OFFSET * index : 0;
    const translateValue = withSpring(-moveValue, SPRING_CONFIG);
    const delay = index * 50;

    const opacityValue = isExpanded.value 
      ? withDelay(delay, withTiming(1, { duration: 200 }))
      : withTiming(0, { duration: 200 });

    return {
      transform: [
        { translateY: translateValue },
      ],
      opacity: opacityValue,
    };
  });

  return (
    <AnimatedPressable onPress={onPress} className="p-4 absolute shadow-lg bg-appForeground rounded-full" style={animatedStyles}>
      {iconStr === "instagram" ?
        <Image style={{ width: 25, height: 25 }} source={require("@/assets/instagram.png")} /> :
        <MaterialIcons
          color={colors.appPrimary}
          name={iconStr}
          size={25}
        />
      }
    </AnimatedPressable>
  );
};

interface FloatingButtonItem {
  iconStr: keyof typeof MaterialIcons.glyphMap | "instagram",
  onPress: () => void,
}
interface FloatingButtonSet extends ViewProps {
  buttons: FloatingButtonItem[]
}
export interface FloatingButtonSetRef {
  close: () => void
}

const FloatingButtonSet = React.forwardRef<FloatingButtonSetRef, FloatingButtonSet>(({ buttons, ...props }, ref) => {
  const isExpanded = useSharedValue(false);

  useImperativeHandle(ref, () => ({
    close: () => {
      if (isExpanded.value) {
        isExpanded.value = false;
      }
    },
  }));

  const plusIconStyle = useAnimatedStyle(() => {
    const rotateValue = isExpanded.value ? "45deg" : "0deg";
    return {
      transform: [
        { rotate: withTiming(rotateValue) },
      ],
    };
  });

  return (
    <View {...props}>
      {buttons.map((button, idx) => <FloatingActionButton
        key={idx}
        isExpanded={isExpanded}
        index={idx + 1}
        iconStr={button.iconStr}
        onPress={() => {
          isExpanded.value = false;
          button.onPress();
        }}
      />)}
      <AnimatedTouchableOpacity
        className="rounded-full bg-appForeground p-4 shadow-lg z-10"
        onPress={() => {
          isExpanded.value = !isExpanded.value;
        }}
      >
        <Animated.Image style={[plusIconStyle, { width: 25, height: 25 }]} source={require("@/assets/plus.png")} />{/* Cannot use vector due to issue: https://github.com/software-mansion/react-native-reanimated/issues/5677 */}
      </AnimatedTouchableOpacity>
    </View>
  );
});

export default FloatingButtonSet;