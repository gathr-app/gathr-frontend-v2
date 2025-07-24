import { Text, TouchableOpacity } from "react-native";
import React from "react";
import * as Haptics from "expo-haptics";
import { MaterialIcons } from "@expo/vector-icons";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

export const TagsPill: React.FC<{ idx: number, isSelected: boolean, text: string, icon: string, setSelection: React.Dispatch<React.SetStateAction<boolean[]>>, onPress?: () => void }> = ({ idx, isSelected, text, icon, setSelection: selectionSetter, onPress }) => {
  return (
    <TouchableOpacity
      onPress={() => {
        selectionSetter((current) => {
          Haptics.selectionAsync();
          const newSelection = [...current];
          newSelection[idx] = !newSelection[idx];
          return newSelection;
        });
        onPress?.();
      }}
      className={`flex-row gap-1 mr-2 my-1 p-[6] items-center justify-center rounded-full border ${isSelected ? "bg-appForeground border-appForeground" : "border-appSecondary"}`}
    >
      <MaterialIcons
        color={isSelected ? colors.appPrimary : colors.appSecondary}
        name={icon as any}
        size={15}
      />
      <Text className={isSelected ? "text-appPrimary" : "text-appSecondary"}>{text}</Text>
    </TouchableOpacity>
  )
};