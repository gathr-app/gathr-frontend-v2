import { View, Text, TouchableOpacity, ScrollView, TextInput, Platform, Keyboard } from "react-native";
import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import DateTimePicker, { DateTimePickerEvent, DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";

import { DismissModalHeader } from "@/components/header";
import { GlobalData } from "@/utils/globalData";
import { GathrPostOccurrence } from "@/utils/interfaces";
import { getSemesterDates, getRecentSemesters } from "@/utils/helpers";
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

const DateTimePickerView: React.FC<{
  value: Date,
  onChange: (event: DateTimePickerEvent, date: Date | undefined) => void,
  minimumDate?: Date
}> = ({ value, onChange, minimumDate }) => {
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
      <TouchableOpacity className="bg-appBackground rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "date",
        onChange: onChange,
        minimumDate: minimumDate,
      })}>
        <Text className="text-appPrimary">{formattedDateStr}</Text>
      </TouchableOpacity>
      <TouchableOpacity className="bg-appBackground rounded-lg px-2 py-1" onPress={() => DateTimePickerAndroid.open({
        value: value,
        mode: "time",
        onChange: onChange,
      })}>
        <Text className="text-appPrimary">{formattedTimeStr}</Text>
      </TouchableOpacity>
    </View>
  );
};

interface OccurrenceItemProps {
  occurrence: GathrPostOccurrence;
  isEmphasized: boolean;
  onUpdate: (updated: GathrPostOccurrence) => void;
  onDelete: () => void;
  canDelete: boolean;
}

const OccurrenceItem: React.FC<OccurrenceItemProps> = ({ occurrence, isEmphasized, onUpdate, onDelete, canDelete }) => {
  const [startDate, setStartDate] = useState(new Date(occurrence.startDate));
  const [endDate, setEndDate] = useState(new Date(occurrence.endDate));
  const [location, setLocation] = useState(occurrence.location);

  useEffect(() => {
    const minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000);
    if (endDate < minEndDate) {
      setEndDate(minEndDate);
    }
  }, [startDate]);

  useEffect(() => {
    onUpdate({
      occurrenceId: occurrence.occurrenceId,
      startDate: startDate.getTime(),
      endDate: endDate.getTime(),
      location: location,
    });
  }, [startDate, endDate, location]);

  const handleStartDateChange = (event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setStartDate(date);
    }
  };

  const handleEndDateChange = (event: DateTimePickerEvent, date: Date | undefined) => {
    if (date !== undefined) {
      setEndDate(date);
    }
  };

  return (
    <View className={`mb-4 p-3 rounded-lg ${isEmphasized ? "bg-appForeground/20 border border-appForeground" : "bg-appBackground2"}`}>
      {isEmphasized && (
        <View className="flex-row items-center mb-2">
          <MaterialIcons name="star" color={colors.appForeground} size={16} />
          <Text className="text-appForeground text-xs ml-1">Primary occurrence</Text>
        </View>
      )}

      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-appPrimary font-semibold">Start:</Text>
        <DateTimePickerView
          value={startDate}
          onChange={handleStartDateChange}
        />
      </View>

      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-appPrimary font-semibold">End:</Text>
        <DateTimePickerView
          value={endDate}
          onChange={handleEndDateChange}
          minimumDate={startDate}
        />
      </View>

      <View className="flex-row items-center justify-between">
        <Text className="text-appPrimary font-semibold mr-3">Location:</Text>
        <View className="flex-1">
          <TextInput
            className="bg-appBackground rounded text-appPrimary px-2 py-2 android:py-1"
            placeholder="Reitz G123"
            value={location}
            onChangeText={setLocation}
            maxLength={200}
            placeholderTextColor={colors.appSecondary}
          />
        </View>
      </View>

      {canDelete && (
        <TouchableOpacity
          className="mt-3 flex-row items-center justify-center"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            onDelete();
          }}
        >
          <MaterialIcons name="delete" color={colors.appDanger} size={18} />
          <Text className="text-appDanger ml-1">Remove</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const OccurrenceSelector = () => {
  const router = useRouter();
  const selectorData = GlobalData.occurrenceSelectorData;

  const [occurrences, setOccurrences] = useState<GathrPostOccurrence[]>(
    selectorData?.occurrences ?? [{ occurrenceId: 0, startDate: Date.now(), endDate: Date.now() + 60 * 60 * 1000, location: "" }]
  );
  const [nextId, setNextId] = useState(() => {
    const maxId = Math.max(...(selectorData?.occurrences ?? []).map(o => o.occurrenceId), -1);
    return maxId + 1;
  });

  const emphasisStartDate = selectorData?.emphasisStartDate ?? null;

  const sortedOccurrences = [...occurrences].sort((a, b) => a.startDate - b.startDate);

  const handleUpdateOccurrence = useCallback((updated: GathrPostOccurrence) => {
    setOccurrences(prev => prev.map(o => o.occurrenceId === updated.occurrenceId ? updated : o));
  }, []);

  const handleDeleteOccurrence = useCallback((occurrenceId: number) => {
    setOccurrences(prev => prev.filter(o => o.occurrenceId !== occurrenceId));
  }, []);

  const handleAddOccurrence = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const lastOccurrence = sortedOccurrences[sortedOccurrences.length - 1];
    const newStartDate = lastOccurrence.startDate + 7 * 24 * 60 * 60 * 1000;
    const duration = lastOccurrence.endDate - lastOccurrence.startDate;
    setOccurrences(prev => [...prev, {
      occurrenceId: nextId,
      startDate: newStartDate,
      endDate: newStartDate + duration,
      location: lastOccurrence.location,
    }]);
    setNextId(prev => prev + 1);
  };

  const handleAutoFillWeekly = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const currentSemester = getRecentSemesters(1)[0];
    const { end: semesterEnd } = getSemesterDates(currentSemester);

    const firstOccurrence = sortedOccurrences[0];
    const duration = firstOccurrence.endDate - firstOccurrence.startDate;
    const weekMs = 7 * 24 * 60 * 60 * 1000;

    const newOccurrences: GathrPostOccurrence[] = [firstOccurrence];
    let currentStart = firstOccurrence.startDate + weekMs;
    let currentId = nextId;

    while (currentStart < semesterEnd.getTime()) {
      newOccurrences.push({
        occurrenceId: currentId,
        startDate: currentStart,
        endDate: currentStart + duration,
        location: firstOccurrence.location,
      });
      currentStart += weekMs;
      currentId++;
    }

    setOccurrences(newOccurrences);
    setNextId(currentId);
  };

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const sortedForSave = [...occurrences].sort((a, b) => a.startDate - b.startDate);
    selectorData?.onSave(sortedForSave);
    router.dismiss();
  };

  const isEmphasized = (occurrence: GathrPostOccurrence): boolean => {
    if (emphasisStartDate !== null) {
      return occurrence.startDate === emphasisStartDate;
    }
    return sortedOccurrences[0]?.occurrenceId === occurrence.occurrenceId;
  };

  return (
    <View className="flex-1 bg-appBackground">
      <DismissModalHeader headerName="Configure Occurrences" />
      <ScrollView className="flex-1 px-4" showsVerticalScrollIndicator={false}>
        {sortedOccurrences.map((occurrence) => (
          <OccurrenceItem
            key={occurrence.occurrenceId}
            occurrence={occurrence}
            isEmphasized={isEmphasized(occurrence)}
            onUpdate={handleUpdateOccurrence}
            onDelete={() => handleDeleteOccurrence(occurrence.occurrenceId)}
            canDelete={occurrences.length > 1}
          />
        ))}

        <View className="flex-row justify-between mb-6">
          {occurrences.length === 1 && (
            <TouchableOpacity
              className="flex-row items-center"
              onPress={handleAutoFillWeekly}
            >
              <MaterialIcons name="auto-fix-high" color={colors.appForeground} size={18} />
              <Text className="text-appForeground ml-1">Auto-fill weekly</Text>
            </TouchableOpacity>
          )}
          {occurrences.length > 1 && <View />}
          <TouchableOpacity
            className="flex-row items-center"
            onPress={handleAddOccurrence}
          >
            <MaterialIcons name="add" color={colors.appForeground} size={18} />
            <Text className="text-appForeground ml-1">Add Occurrence</Text>
          </TouchableOpacity>
        </View>

        <View className="h-20" />
      </ScrollView>

      <View className="px-4 pb-6">
        <TouchableOpacity
          className="bg-appForeground rounded-lg py-3 items-center"
          onPress={handleSave}
        >
          <Text className="text-appPrimary font-semibold">Save</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default OccurrenceSelector;
