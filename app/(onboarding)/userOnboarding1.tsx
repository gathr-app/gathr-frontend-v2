import { View, Text, useWindowDimensions } from "react-native";
import React, { useEffect, useRef, useState } from "react";
import Carousel, { CarouselRef } from "@/components/Carousel";
import { useRouter } from "expo-router";
import { getOnboardingImage } from "@/utils/helpers";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { LinearGradient } from 'expo-linear-gradient';
import { useGlobalContext } from "../_layout";
import Animated, { FadeIn, LinearTransition, FadingTransition, Easing } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";


const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const UserOnboarding1 = () => {

  const [carouselIdx, setCarouselIdx] = useState(0);
  const router = useRouter();
  const carouselRef = useRef<CarouselRef>(null);
  const { isCreateOptionHidden } = useGlobalContext();

  const slides = isCreateOptionHidden ? [
    { imgId: 1, text: "Rediscover your campus", subText: "Gathr helps you find your community and stay connected with organizations you care about. Swipe to learn more." },
    { imgId: 2, text: "Discover organizations", subText: "Explore categories or search for what interests you." },
    { imgId: 3, text: "Stay connected", subText: "Get notified when your favorite organizations post. Never miss an event again." },
    { imgId: 4, text: "Stay organized", subText: "Gathr automatically integrates with your device's calendar and allows you to customize event reminders." },
    { imgId: 5, text: "Easy RSVPs", subText: "Find something interesting? Add it to your calendar with just one click." },
  ] : [
    { imgId: 1, text: "Rediscover your campus", subText: "Gathr helps users find their community and stay connected with organizations like yours. Swipe to learn more." },
    { imgId: 6, text: "Effortless posting", subText: "Simply connect your organization's Instagram account and create posts in a few clicks." },
    { imgId: 2, text: "Get discovered", subText: "Users can search for your organization by name, category, or even keywords." },
    { imgId: 3, text: "Increase event turnout", subText: "Users who join your organization will get notified every time you post something." },
    { imgId: 4, text: "Automatic calendar integration", subText: "Gathr adds your events to your members' calendars and notifies them before each event begins." },
    { imgId: 5, text: "Predict attendance", subText: "Users are requested to RSVP to your events so you have an estimate of how many people are coming." },
    { imgId: 7, text: "Powerful analytics", subText: "Get attendance data and key statistics for each event—all grouped by semester. No more sifting through individual spreadsheets!" },
  ];

  const handleNextSlide = () => {
    if (carouselIdx < slides.length - 1) {
      carouselRef.current?.snapTo(carouselIdx + 1);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      router.replace(isCreateOptionHidden ? "home" : "create");
    }
  };

  const { width } = useWindowDimensions();
  const imgAspectRatio = 2700 / 1400;

  return (
    <View className="flex-1 relative">
      <View className="bg-appBackground2 flex-1">
        <Carousel ref={carouselRef} autoGap={false} carouselIdx={carouselIdx} setCarouselIdx={setCarouselIdx}>
          {slides.map((slide, index) => (
            <FixedSafeAreaView disableBottomSafeArea key={index} className="items-center w-screen h-screen">
              <Image
                style={{ width: width - 16, height: (width - 16) * imgAspectRatio }}
                source={{ uri: getOnboardingImage(slide.imgId) }}
              />
            </FixedSafeAreaView>
          ))}
        </Carousel>
      </View>
      <View
        pointerEvents="box-none"
        style={{ height: 480 }}
        className="absolute bottom-0 w-screen"
      >
        <View className="flex-1" pointerEvents="box-none">
          <LinearGradient pointerEvents="none"
            colors={["transparent", "black"]}
            style={{ height: 480 }}
            className="absolute"
            locations={[0, 0.5]}
          />
          <View pointerEvents="box-none" style={{ height: 480, width: width, paddingTop: 240, paddingBottom: 72, paddingHorizontal: 32 }} className="absolute">
            <Animated.View key={carouselIdx} className="mb-auto" entering={FadeIn} pointerEvents="none">
              <Text className="text-appPrimary text-3xl font-extrabold leading-8 mb-2">{slides[carouselIdx].text}</Text>
              <Text className="text-appPrimary">{slides[carouselIdx].subText}</Text>
            </Animated.View>
            <Animated.View className="flex-row gap-1 items-center" pointerEvents="box-none">
              {slides.map((_, idx) => (
                <Animated.View
                  layout={LinearTransition}
                  key={idx}
                  className={`${idx === carouselIdx ? "bg-appPrimary w-4" : "bg-appSecondary w-3"} rounded-full h-1`}
                />
              ))}
              <Text
                className={`${carouselIdx === slides.length - 1 ? "text-appForeground" : "text-appSecondary"} font-bold text-lg ml-2 mb-[2]`}
                onPress={handleNextSlide}
              >
                {carouselIdx === slides.length - 1 ? "Finish ›" : "Next ›"}
              </Text>
            </Animated.View>
          </View>
        </View>
      </View>
    </View>
  );
};

export default UserOnboarding1;
