import { View, Text } from "react-native"
import React from "react"

import { Icons } from "@/utils/constants";
import { TabIconProps } from "@/utils/interfaces";

export const TabIcon: React.FC<TabIconProps> = ({ iconStr, color, name }) => {
  const Icon = Icons[iconStr];
  return (
    <View className="flex items-center justify-center gap-1">
      {Icon !== undefined &&
        <Icon color={color} />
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