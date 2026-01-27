import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { MetadataHandler } from "@/utils/api/metadata";
import React from "react";
import { View, Text, TouchableOpacity, Linking, Platform } from "react-native";

const BreakingForceUpdate: React.FC = () => {
  const handleUpdate = async () => {
    const storeUrl = await MetadataHandler.getMetadataItem(
      Platform.OS === "ios" ? "appStoreUrl" : "playStoreUrl"
    );
    if (storeUrl) {
      Linking.openURL(storeUrl);
    }
  };

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground">
      <View className="flex-1 justify-center items-center px-8">
        <Text className="text-appPrimary text-3xl font-bold text-center mb-4">
          Update Required
        </Text>
        <Text className="text-appSecondary text-base text-center mb-8">
          The current version of the app is too out of date and is no longer supported. We apologize for the inconvenience.
        </Text>
        <TouchableOpacity
          onPress={handleUpdate}
          className="bg-appForeground px-8 py-4 rounded-xl"
        >
          <Text className="text-appPrimary text-lg font-semibold">
            Update Now
          </Text>
        </TouchableOpacity>
      </View>
    </FixedSafeAreaView>
  );
};

export default BreakingForceUpdate;
