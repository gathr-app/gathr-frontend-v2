import { View, Text, ScrollView, Image, useWindowDimensions } from "react-native";
import React, { useRef, useState } from "react";
import Carousel, { CarouselRef } from "@/components/Carousel";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { useRouter } from "expo-router";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const slides = [
  { text: "Welcome to the App!" },
  { text: "Create an Account" },
  { text: "Ready to Get Started?" }
];

const UserOnboarding1 = () => {
  const [carouselIdx, setCarouselIdx] = useState(0);
  const router = useRouter();
  
  const carouselRef = useRef<CarouselRef>(null);

  const handleButtonPress = async () => {
    if (carouselIdx < slides.length - 1) {
      carouselRef.current?.snapTo(carouselIdx + 1);
    } else {
      router.push("home");
    }
  };

  const { width } = useWindowDimensions();

  return (
    <View className="flex-1 bg-appBackground w-full">
      <Carousel ref={carouselRef} autoGap={false} carouselIdx={carouselIdx} setCarouselIdx={setCarouselIdx}>
        {slides.map((slide, index) => (
          <View key={index} className="justify-center items-center w-screen">
            <Image
              style={{ width: width - 16, height: width - 16 }}
              source={{ uri: 'https://www.cdfa.ca.gov/v6.5/sample/images/gallery/orangecounty-big.jpg' }}
            />
            <Text className="text-appPrimary text-xl text-center mt-4">{slide.text}</Text>
          </View>
        ))}
      </Carousel>

      <View className="flex-row justify-center mt-6 mb-auto">
        {slides.map((_, index) => (
          <View
            key={index}
            className={`w-3 h-3 mx-1 rounded-full ${index === carouselIdx ? "bg-appPrimary" : "bg-gray-400"}`}
          />
        ))}
      </View>
      <PossiblyDisabledButton
        text={carouselIdx === slides.length - 1 ? "Continue" : "Next"}
        action={handleButtonPress}
        disabled={false}
        isDanger={false}
        className="w-4/5 h-12 mx-auto"
      />
    </View>
  );
};

export default UserOnboarding1;
