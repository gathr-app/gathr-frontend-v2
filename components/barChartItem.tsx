import { View, Text, DimensionValue } from "react-native";

export const BarChartItem: React.FC<{ color: string, fillPercentStr: string }> = ({ color, fillPercentStr }) => {
  return (
    <View className="flex-row flex-1 gap-1">
      <View className="rounded" style={{backgroundColor: color, width: 4}} />
      <View className="flex-row flex-1">
        <View className="rounded" style={{backgroundColor: color, width: fillPercentStr as DimensionValue}} />
      </View>
      <View className="w-8">
        <Text className="text-appSecondary text-xs absolute top-1">{fillPercentStr}</Text>
      </View>
    </View>
  );
};