import { View, Text, TouchableOpacity, Platform, Keyboard } from "react-native";
import React from "react";
import DateTimePicker, { DateTimePickerEvent, DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import colors from "@/colors";

const formatDateTime = (date: Date | number) => {
  const userTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    year: "numeric",
    month: "short",
    day: "numeric"
  });
  const timeFormatter = new Intl.DateTimeFormat("en-US", {
    timeZone: userTimeZone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  return {
    formattedDateStr: dateFormatter.format(date),
    formattedTimeStr: timeFormatter.format(date)
  };
};

export const DateTimePickerView: React.FC<{
  value: Date,
  onChange: (event: DateTimePickerEvent, date: Date | undefined) => void,
  minimumDate?: Date,
  androidBackgroundColor?: string
}> = ({ value, onChange, minimumDate, androidBackgroundColor = colors.appBackground2 }) => {
  if (Platform.OS === "ios") {
    return (
      <DateTimePicker
        value={value}
        onChange={onChange}
        mode="datetime"
        accentColor={colors.appForeground}
        themeVariant="dark"
        onTouchStart={() => { Keyboard.dismiss(); }}
        minimumDate={minimumDate}
      />
    );
  }
  const { formattedDateStr, formattedTimeStr } = formatDateTime(value);
  return (
    <View className="flex-row gap-1">
      <TouchableOpacity style={{ backgroundColor: androidBackgroundColor }} className="rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "date",
        onChange: onChange,
        minimumDate: minimumDate,
      })}>
        <Text className="text-appPrimary">{formattedDateStr}</Text>
      </TouchableOpacity>
      <TouchableOpacity style={{ backgroundColor: androidBackgroundColor }} className="rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "time",
        onChange: onChange,
      })}>
        <Text className="text-appPrimary">{formattedTimeStr}</Text>
      </TouchableOpacity>
    </View>
  );
};
