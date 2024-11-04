import { View, Text } from "react-native"
import React from "react"

import { TabIconProps } from "@/utils/interfaces";
import { Icon } from "@rneui/themed";

export const TabIcon: React.FC<TabIconProps> = ({ iconStr, iconName, color, name }) => {
  return (
    <View className="flex items-center justify-center gap-1">
      {Icon !== undefined &&
        <Icon
          color={color}
          name={iconName}
          size={30}
          type="material"
          className="h-20 absolute overflow-hidden right-0"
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