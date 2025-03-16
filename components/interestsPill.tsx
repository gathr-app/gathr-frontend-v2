import { Text, TouchableOpacity } from "react-native";
import React from "react";
import * as Haptics from "expo-haptics";

export const TagsPill: React.FC<{ idx: number, isSelected: boolean, text: string, setSelection: React.Dispatch<React.SetStateAction<boolean[]>> }> = ({ idx, isSelected, text, setSelection: selectionSetter }) => {
  return (
    <TouchableOpacity
      onPress={() => { selectionSetter((current) => {
        Haptics.selectionAsync();
        const newSelection = [...current];
        newSelection[idx] = !newSelection[idx];
        return newSelection;
      })}}
      className={`mr-2 my-1 p-2 items-center justify-center rounded-full border ${isSelected ? "bg-appForeground border-appForeground" : "border-appSecondary"}`}
    >
      <Text className={isSelected ? "text-appPrimary" : "text-appSecondary"}>{text}</Text>
    </TouchableOpacity>
  )
};