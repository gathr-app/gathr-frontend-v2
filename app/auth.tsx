import GoogleSignIn from "@/components/buttons/GoogleSignIn";
import React, { useEffect, useRef, useState } from "react";
import { View, Text, Button, Animated, StyleSheet, Easing, Image, TouchableWithoutFeedback } from "react-native";

import { Dropdown } from "@/components/dropdown";
import { GlobalData } from "@/utils/globalData";
import { isReviewMode } from "@/utils/api/metadata";

// show logo and google oauth button

const Auth: React.FC = () => {
  const logoPosition = useRef(new Animated.Value(0)).current;
  const buttonPosition = useRef(new Animated.Value(50)).current;
  const opacityVal = useRef(new Animated.Value(0)).current;

  const [isReview, setIsReview] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(0);

  useEffect(() => {

    // lazily fetch review mode and set if found
    isReviewMode().then((isReview_) => {
      if (isReview_) {
        setIsReview(true);
        setSelectedIdx(null); // 0 refers to UF so set to null to deselect the dropdown
      }
    });

    setTimeout(() => {
      Animated.timing(buttonPosition, {
        toValue: -80,
        duration: 200,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease)
      }).start();
      Animated.timing(opacityVal, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
        easing: Easing.out(Easing.ease)
      }).start();
    }, 200);
    Animated.timing(logoPosition, {
      toValue: -50,
      duration: 200,
      useNativeDriver: true,
      easing: Easing.out(Easing.ease)
    }).start();
  }, []);

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      <Animated.View style={{ transform: [{ translateY: logoPosition }] }}>
        <View>
          <Image
            className="w-[calc(100vw/3)]"
            source={require("@/assets/splash.png")}
            resizeMode="contain"
          />
        </View>
      </Animated.View>
      <Animated.View className="absolute w-screen bottom-0 items-center" style={[
        {
          transform: [{ translateY: buttonPosition }],
          opacity: opacityVal,
        },
      ]}>
        {isReview &&
          <View className="w-4/5 mb-3">
            <Dropdown
              defaultText="Select Your University"
              options={["University of Florida", "Test University"]}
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
