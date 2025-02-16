import { View, Text } from "react-native";
import React from "react";
import * as Haptics from "expo-haptics";

import { Icon } from "@rneui/themed";

export const TabIcon: React.FC<{ iconName: string; color: string }> = ({ iconName, color }) => {
  return (
    <View className="flex-1 w-full items-center justify-center" onStartShouldSetResponder={() => {
      Haptics.selectionAsync();
      return false;
    }}>
      <Icon
        color={color}
        name={iconName}
        size={28}
        type="material"
      />
    </View>
  );
};