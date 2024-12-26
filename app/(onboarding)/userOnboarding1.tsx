import { Text } from "react-native"

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import AzureSignIn from "@/components/buttons/AzureSignIn";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/progress";

const UserOnboarding1 = () => {

  const { hasConnectedBefore } = useLocalSearchParams();

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-center justify-center">
      <Text className="font-bold text-2xl text-appPrimary mt-4 mb-1">{hasConnectedBefore === "true" ? "Reconnect your UF calendar" : "Connect your UF calendar"}</Text>
      <Text className="mb-8 mx-10 text-appPrimary text-center">{hasConnectedBefore === "true" ? "You have been signed out of your UF calendar. Please log back in to continue using Gathr." : "This will let us subscribe you to organizations and events."} </Text>
      <AzureSignIn />
      <Text className="text-white" onPress={() => { router.replace("home"); }}>Test</Text>
    </FixedSafeAreaView>
  );
};
export default UserOnboarding1;