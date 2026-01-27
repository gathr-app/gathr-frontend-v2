import GoogleSignIn from "@/components/buttons/GoogleSignIn";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, Animated, Easing } from "react-native";

import { Dropdown } from "@/components/dropdown";
import { GlobalData } from "@/utils/globalData";

// show logo and google oauth button

const Auth: React.FC = () => {
  const logoPosition = useRef(new Animated.Value(0)).current;
  const buttonPosition = useRef(new Animated.Value(50)).current;
  const opacityVal = useRef(new Animated.Value(0)).current;
  const horizontalRightMovement = useRef(new Animated.Value(-145)).current;
  const horizontalLeftMovement = useRef(new Animated.Value(0)).current;

  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);
  const [showReviewOption, setShowReviewOption] = useState(false);
  const reviewCounter = useRef(0);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(buttonPosition, {
        toValue: -80,
        duration: 1500,
        useNativeDriver: true,
        easing: Easing.out(Easing.exp)
      }),
      Animated.timing(opacityVal, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease)
      }),
      Animated.timing(horizontalLeftMovement, {
        toValue: -108,
        duration: 700,
        useNativeDriver: true,
        easing: Easing.out(Easing.exp)
      }),
      Animated.timing(horizontalRightMovement, {
        toValue: 70,
        duration: 700,
        useNativeDriver: true,
        easing: Easing.out(Easing.exp)
      }),
      Animated.timing(logoPosition, {
        toValue: -50,
        duration: 1200,
        useNativeDriver: true,
        easing: Easing.out(Easing.exp)
      }),
    ]).start();
  }, []);

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      <Animated.View
        className="relative"
        style={{ transform: [{ translateY: logoPosition }, { translateX: horizontalLeftMovement }] }}
        onStartShouldSetResponder={() => {
          reviewCounter.current += 1;
          if (reviewCounter.current === 30) {
            setShowReviewOption(true);
          }
          return false;
        }}
      >
        <Animated.View
          className="absolute top-0"
          style={{ transform: [{ translateX: horizontalRightMovement }] }}
        >
          <Text style={{fontSize: 90}} className="font-MABlackItalic text-appPrimary p-1">athr</Text>
        </Animated.View>
        <Animated.View className="bg-appBackground absolute top-0 right-[1.5] h-28 w-72 rotate-6" />
        <Text style={{fontSize: 90}} className="font-MABlackItalic text-appPrimary z-10 p-1">G</Text>
      </Animated.View>
      <Animated.View className="absolute w-screen bottom-0 items-center" style={[{
        transform: [{ translateY: buttonPosition }],
        opacity: opacityVal,
      }]}>
        {GlobalData.isReview && showReviewOption &&
          <View className="w-4/5 mb-3">
            <Dropdown
              defaultText="Select Your University"
              options={["University of Florida", "No University"]}
              selectedIdx={selectedIdx}
              setSelectedIdx={setSelectedIdx}
            />
          </View>
        }
        <GoogleSignIn textIdx={selectedIdx} />
      </Animated.View>
    </View>
  );
};

export default Auth;
