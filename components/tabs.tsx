import { View } from "react-native";
import React from "react";

import { MaterialIcons } from "@expo/vector-icons";

export const TabIcon: React.FC<{ iconName: string; color: string }> = ({ iconName, color }) => {
  return (
    <View className="flex-1 w-full items-center justify-center">
      <MaterialIcons
        color={color}
        name={iconName as any} // eslint-disable-line
        size={28}
      />
    </View>
  );
};