import { View, Text } from "react-native";
import React from "react";
import * as Haptics from "expo-haptics";

import { TabIconProps } from "@/utils/interfaces";
import { Icon } from "@rneui/themed";

export const TabIcon: React.FC<TabIconProps> = ({ iconStr, iconName, color, name }) => {
  return (
    <View className="flex-1 w-full items-center justify-center" onStartShouldSetResponder={() => {
      Haptics.selectionAsync();
      return false;
    }}>
      {Icon !== undefined &&
        <Icon
          color={color}
          name={iconName}
          size={30}
          type="material"
        />
      }
      <Text
        className="text-xs"
        style={{ color: color }}
      >
        {name}
      </Text>
    </View>
  );
};