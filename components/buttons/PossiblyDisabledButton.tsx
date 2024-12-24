import React, { useState, useEffect, useRef } from 'react';
import { Animated, Text, Pressable } from 'react-native';
import { Spinner } from '../progress';

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const PossiblyDisabledButton: React.FC<{ isDisabled: boolean, text: string, action: () => Promise<void>, padding?: boolean }> = ({ isDisabled, text, action, padding=true }) => {
  const [isProcessing, setIsProcessing] = useState(false);

  const animatedOpacity = useRef(new Animated.Value(isDisabled ? 0.8 : 1)).current;
  const animatedBackgroundColor = useRef(new Animated.Value(isDisabled ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(animatedOpacity, {
      toValue: isDisabled ? 0.8 : 1,
      duration: 300,
      useNativeDriver: false,
    }).start();

    Animated.timing(animatedBackgroundColor, {
      toValue: isDisabled ? 1 : 0,
      duration: 300,
      useNativeDriver: false,
    }).start();
  }, [isDisabled]);

  const interpolatedBackgroundColor = animatedBackgroundColor.interpolate({
    inputRange: [0, 1],
    outputRange: [colors.appForeground, colors.appSecondary],
  });

  return (
    <Animated.View
      className={`my-4 ${padding ? "w-4/5" : "w-full"} h-12 rounded-md mx-auto items-center justify-center`}
      style={{
        opacity: animatedOpacity,
        backgroundColor: interpolatedBackgroundColor,
      }}
    >
      <Pressable
        onPress={() => {
          if (isDisabled || isProcessing) return;
          setIsProcessing(true);
          action().then(() => { setIsProcessing(false); });
        }}
        onPressIn={() => { animatedOpacity.setValue(0.7); }}
        onPressOut={() => { animatedOpacity.setValue(1); }}
        disabled={isDisabled || isProcessing}
        className="flex items-center justify-center w-full h-full"
      >
        {isProcessing ? (
          <Spinner />
        ) : (
          <Text className="text-appPrimary">{text}</Text>
        )}
      </Pressable>
    </Animated.View>
  );
};

export default PossiblyDisabledButton;
