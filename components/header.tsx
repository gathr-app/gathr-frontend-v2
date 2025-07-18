import { View, Text, TouchableOpacity, Platform } from "react-native";
import React from "react";
import { FixedSafeAreaView } from "./fixedSafeAreaView";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";

import { useGlobalContext } from "@/app/_layout";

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

export const DismissModalHeader: React.FC<{ headerName: string, destination?: string }> = ({ headerName, destination }) => {

  const router = useRouter();
  const { navigationDismissDisabled } = useGlobalContext();

  const headerContent = (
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
        <MaterialIcons
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={25}
        />
      </TouchableOpacity>
    </View>
  );

  return Platform.OS === "ios" ? headerContent : (
    <FixedSafeAreaView className="bg-appBackground2" disableBottomSafeArea>
      {headerContent}
    </FixedSafeAreaView>
  )
};