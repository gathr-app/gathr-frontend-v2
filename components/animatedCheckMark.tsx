import React, { useEffect, useRef } from "react";
import { Animated, Easing } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const AnimatedCheckmark = ({ size = 60, duration = 800 }) => {
  const circleScale = useRef(new Animated.Value(0)).current;
  const checkmarkStroke = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Reset animations
    circleScale.setValue(0);
    checkmarkStroke.setValue(0);
    
    // Start circle animation
    Animated.timing(circleScale, {
      toValue: 1,
      duration: duration * 0.6, // Circle completes in 60% of total duration
      easing: Easing.out(Easing.back(1.2)),
      useNativeDriver: false,
    }).start();

    // Start checkmark animation with slight delay
    Animated.timing(checkmarkStroke, {
      toValue: 1,
      duration: duration * 0.8, // Checkmark takes 80% of total duration
      delay: duration * 0.2, // Start after 20% of total duration
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [duration]); // Remove circleScale and checkmarkStroke from dependencies

  const circleRadius = size / 2 - 2; // Slightly smaller to account for bounce
  const center = size / 2;
  
  // Checkmark path coordinates
  const checkPath = `M ${size * 0.25} ${size * 0.5} L ${size * 0.45} ${size * 0.7} L ${size * 0.75} ${size * 0.3}`;
  
  // Calculate path length for stroke animation
  const pathLength = 100; // Approximate path length for animation

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {/* Animated green circle background */}
      <AnimatedCircle
        cx={center}
        cy={center}
        r={circleScale.interpolate({
          inputRange: [0, 1],
          outputRange: [0, circleRadius],
        })}
        fill={colors.appSuccess}
      />
      
      {/* Animated checkmark */}
      <AnimatedPath
        d={checkPath}
        stroke="white"
        strokeWidth={size * 0.08}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeDasharray={pathLength}
        strokeDashoffset={checkmarkStroke.interpolate({
          inputRange: [0, 1],
          outputRange: [pathLength, 0],
        })}
      />
    </Svg>
  );
};

export default AnimatedCheckmark;