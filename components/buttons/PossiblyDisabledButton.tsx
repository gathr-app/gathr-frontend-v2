import React, { useState, useEffect, useRef } from "react";
import { Animated, Text, TouchableOpacity } from "react-native";
import { Spinner } from "../progress";
import { PossiblyDisabledButtonProps } from "@/utils/interfaces";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const PossiblyDisabledButton: React.FC<PossiblyDisabledButtonProps> = ({ disabled, text, action, isDanger=false, className }) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const animatedOpacity = useRef(new Animated.Value(disabled ? 0.8 : 1)).current;
  const animatedBackgroundColor = useRef(new Animated.Value(disabled ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedOpacity, {
      toValue: disabled ? 0.8 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();

    Animated.timing(animatedBackgroundColor, {
      toValue: disabled ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [disabled]);

  const interpolatedBackgroundColor = animatedBackgroundColor.interpolate({
    inputRange: [0, 1],
    outputRange: [isDanger ? colors.appDanger : colors.appForeground, colors.appSecondary],
  });

  return (
    <TouchableOpacity
      onPress={() => {
        if (disabled || isProcessing) return;
        setIsProcessing(true);
        action().then(() => {
          setIsProcessing(false);
        });
      }}
      disabled={disabled || isProcessing}
      className={className ?? "my-4 w-4/5 h-12 mx-auto items-center justify-center"}
    >
      <Animated.View
        className="flex items-center rounded-md justify-center w-full h-full"
        style={{
          opacity: animatedOpacity,
          backgroundColor: interpolatedBackgroundColor,
        }}
      >
        {isProcessing ? (
          <Spinner />
        ) : (
          <Text className="text-appPrimary">{text}</Text>
        )}
      </Animated.View>
    </TouchableOpacity>

  );
};

export default PossiblyDisabledButton;
