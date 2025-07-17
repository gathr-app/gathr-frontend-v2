import React, { useEffect, useRef } from "react";
import { View, Animated } from "react-native";
import Svg, { Circle } from "react-native-svg";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const ProgressRing = ({ progress = 0, color = colors.appPrimary as string, size = 40, strokeWidth = 6 }) => {
  // Ensure progress is between 0 and 1
  const normalizedProgress = Math.max(0, Math.min(1, progress));
  
  // Calculate circle properties
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  
  // Animated value for smooth transitions
  const animatedProgress = useRef(new Animated.Value(0)).current;
  
  // Animate progress changes
  useEffect(() => {
    Animated.timing(animatedProgress, {
      toValue: normalizedProgress,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [normalizedProgress]);
  
  // Calculate animated stroke dash offset
  const strokeDashoffset = animatedProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [circumference, 0],
  });
  
  return (
    <View className="m-auto" style={{ width: size, height: size, transform: [{ rotate: "-90deg" }] }}>
      <Svg width={size} height={size}>
        {/* Background circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.appSecondary}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        
        {/* Progress circle */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
};

export default ProgressRing;