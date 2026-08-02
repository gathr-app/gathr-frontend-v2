import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Platform, Text, View } from "react-native";

import { useGlobalContext } from "@/app/_layout";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { Spinner } from "@/components/progress";
import AnimatedCheckmark from "@/components/animatedCheckMark";
import { PROJECT_DETAILS } from "@/utils/constants";
import { handleError, showAlert } from "@/utils/helpers";

const CheckinEvent = () => {

  const { user } = useGlobalContext();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const params = useLocalSearchParams();

  useEffect(() => {
    const runAsync = async () => {
      const response = await fetch(`https://us-central1-${PROJECT_DETAILS.projectId}.cloudfunctions.net/checkin`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          postId: params.postId,
          occurrenceId: Number(params.occurrenceId),
          name: user.name,
          email: user.email,
          additionalData: {},
        }),
      });
      if (!response.ok) {
        handleError("Failed to check in! Please try again.");
        router.dismiss();
        return;
      }
      const isSuccess: boolean = await response.json();
      if (!isSuccess) {
        setTimeout(() => {
          handleError("You have already signed in!");
        }, 500);
        router.dismiss();
        return;
      }
      setIsLoading(false);
      setTimeout(() => {
        router.dismiss();
      }, 4000);
    };
    runAsync();
  }, [])

  return (
    <FixedSafeAreaView className="flex-1 items-center justify-center bg-appBackground" disableTopSafeArea={Platform.OS === "ios"}>
      {isLoading ?
        <Spinner /> :
        <View className="items-center justify-center">
          <AnimatedCheckmark />
          <Text className="text-appPrimary mt-2 font-bold">All set!</Text>
          <Text className="text-appSecondary">Your attendance was recorded.</Text>
        </View>
      }
    </FixedSafeAreaView>
  );
}

export default CheckinEvent;