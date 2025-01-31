import { View, Text, TouchableOpacity } from "react-native";
import React from "react";

import { FixedSafeAreaView } from "./fixedSafeAreaView";
import { useRouter } from "expo-router";
import { useGlobalContext } from "@/app/_layout";
import { Icon } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export const BasicHeader: React.FC<{ headerName: string }> = ({ headerName }) => {
  return (
    <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
      <View className="flex-row items-center justify-center h-10 px-4 w-screen">
        <Text className="text-appPrimary font-semibold">{headerName}</Text>
      </View>
    </FixedSafeAreaView>
  );
};

export const DismissHeader: React.FC<{ headerName: string, destination?: string }> = ({ headerName, destination }) => {

  const router = useRouter();
  const { navigationDismissDisabled } = useGlobalContext()

  return (
    <View className="relative bg-appBackground2 items-center justify-center p-4 mb-2">
      <Text className="text-appPrimary font-bold">{headerName}</Text>
      <TouchableOpacity
        disabled={navigationDismissDisabled}
        className="absolute left-0 top-1/2 pt-1 px-2"
        onPress={() => {
          if (destination) {
            router.replace(destination);
          } else {
            router.dismiss();
          }
        }}
      >
        <Icon
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={25}
          type="material"
        />
      </TouchableOpacity>
    </View>
  )
};