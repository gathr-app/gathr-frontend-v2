import { Text } from "react-native"

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import AzureSignIn from "@/components/buttons/AzureSignIn";
import { router, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef, useState } from "react";
import { Spinner } from "@/components/progress";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { TouchableOpacity } from "react-native-gesture-handler";
import { useGlobalContext } from "../_layout";

const UserOnboarding1 = () => {

  const { setIsLoggedIn } = useGlobalContext();

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-center justify-center">
      <Text className="font-bold text-2xl text-appPrimary mt-4 mb-1">Recommended: Add UF to your device's calendar</Text>
      <Text className="mb-8 mx-10 text-appPrimary text-center">orsnsrugnosrgnoun</Text>
      <TouchableOpacity className="my-4 w-4/5 h-12 rounded-md mx-auto items-center justify-center" onPress={() => { setIsLoggedIn("yes"); }}>
        <Text className="text-appPrimary">Finish</Text>
      </TouchableOpacity>
    </FixedSafeAreaView>
  );
};
export default UserOnboarding1;