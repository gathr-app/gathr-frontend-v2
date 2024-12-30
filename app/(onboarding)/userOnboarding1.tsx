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
      <Text className="font-bold text-2xl text-appPrimary mt-4 mb-1">{hasConnectedBefore === "true" ? "Reconnect your UF account" : "Connect your UF account"}</Text>
      <Text className="mb-8 mx-10 text-appPrimary text-center">{hasConnectedBefore === "true" ? "You have been signed out of your UF account. Please log back in to continue using Gathr." : "We use this to send calendar invites and responses on your behalf."} </Text>
      <AzureSignIn />
    </FixedSafeAreaView>
  );
};
export default UserOnboarding1;