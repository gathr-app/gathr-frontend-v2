import GoogleSignIn from "@/components/buttons/GoogleSignIn";
import React, { useEffect, useRef } from "react";
import { View, Text, Button, Animated, StyleSheet, Easing } from "react-native";
import { Image } from "expo-image";

const Auth: React.FC = () => {
  const logoPosition = useRef(new Animated.Value(0)).current;
  const buttonPosition = useRef(new Animated.Value(50)).current; // Start off-screen

  useEffect(() => {
    setTimeout(() => {
      Animated.timing(buttonPosition, {
        toValue: -80, // Position just above the bottom
        duration: 200,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease)
      }).start();
    }, 200);
    Animated.timing(logoPosition, {
      toValue: -50, // Slide up slightly
      duration: 200,
      useNativeDriver: true,
      easing: Easing.out(Easing.ease)
    }).start();
  }, []);

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      {/* Logo */}
      <Animated.View style={{ transform: [{ translateY: logoPosition }] }}>
        <Image
          className="w-[calc(100vw/3)]"
          source={require("@/assets/icon.png")}
          contentFit="contain"
        />
      </Animated.View>

      {/* Login Button */}
      <Animated.View className="absolute w-screen bottom-0" style={{ transform: [{ translateY: buttonPosition }] }}>
        <GoogleSignIn />
      </Animated.View>
    </View>
  );
};

export default Auth;
