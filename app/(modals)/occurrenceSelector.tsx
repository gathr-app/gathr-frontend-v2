import { View, Text, TouchableOpacity, TextInput, Alert } from "react-native";
import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import { DateTimePickerEvent } from "@react-native-community/datetimepicker";
import ContextMenu from "react-native-context-menu-view";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { DismissModalHeader } from "@/components/header";
import { DateTimePickerView } from "@/components/dateTimePicker";
import { GlobalData } from "@/utils/globalData";
import { GathrPostOccurrence } from "@/utils/interfaces";
import { getSemesterDates, getRecentSemesters } from "@/utils/helpers";
import colors from "@/colors";

interface OccurrenceItemProps {
  occurrence: GathrPostOccurrence;
  isEmphasized: boolean;
  onUpdate: (updated: GathrPostOccurrence) => void;
  onDelete: () => void;
  canDelete: boolean;
  hasError: boolean;
}

const OccurrenceItem: React.FC<OccurrenceItemProps> = ({ occurrence, isEmphasized, onUpdate, onDelete, canDelete, hasError }) => {
  const [startDate, setStartDate] = useState(new Date(occurrence.startDate));
  const [endDate, setEndDate] = useState(new Date(occurrence.endDate));
  const [location, setLocation] = useState(occurrence.location);

  useEffect(() => {
    const minEndDate = new Date(startDate.getTime() + 15 * 60 * 1000);
    const maxEndDate = new Date(startDate.getTime() + 24 * 60 * 60 * 1000);
    let revisedEndDate = endDate;
    if (endDate < minEndDate) {
      revisedEndDate = minEndDate;
    } else if (endDate > maxEndDate) {
      revisedEndDate = maxEndDate;
    }
    onUpdate({
      occurrenceId: occurrence.occurrenceId,
      startDate: startDate.getTime(),
      endDate: revisedEndDate.getTime(),
      location: location,
    });
    setEndDate(revisedEndDate);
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
    <Animated.View entering={FadeIn} exiting={FadeOut} className={`mb-2 p-3 rounded-lg bg-appBackground2/50 border ${hasError ? "border-appDanger" : isEmphasized ? "border-appForeground/40" : "border-appBackground2/50"}`}>
      {isEmphasized && (
        <View className="flex-row items-center mb-2">
          <MaterialIcons name="keyboard-double-arrow-right" color={colors.appForeground} size={16} />
          <Text className="text-appForeground text-xs ml-1">Coming Up Next:</Text>
        </View>
      )}

      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-appPrimary font-semibold">Start:</Text>
        <DateTimePickerView
          value={startDate}
          onChange={handleStartDateChange}
          androidBackgroundColor={colors.appBackground}
        />
      </View>

      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-appPrimary font-semibold">End:</Text>
        <DateTimePickerView
          value={endDate}
          onChange={handleEndDateChange}
          minimumDate={startDate}
          androidBackgroundColor={colors.appBackground}
        />
      </View>

      <View className="flex-row items-center justify-between">
        <Text className="text-appPrimary font-semibold mr-3">Location:</Text>
        <View className="flex-1">
          <TextInput
            className="bg-appBackground2 rounded text-appPrimary px-2 py-2 android:py-1"
            placeholder="Reitz G123"
            value={location}
            onChangeText={setLocation}
            maxLength={200}
            placeholderTextColor={colors.appSecondary}
          />
        </View>
      </View>

      <TouchableOpacity
        disabled={!canDelete}
        className={`mt-3 flex-row items-center justify-end ${canDelete ? "" : "opacity-50"}`}
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onDelete();
        }}
      >
        <MaterialIcons name="delete" color={colors.appDanger} size={18} />
        <Text className="text-appDanger ml-1">Remove</Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const OccurrenceSelector = () => {
  const router = useRouter();
  const selectorData = GlobalData.occurrenceSelectorData!;

  const [occurrences, setOccurrences] = useState<GathrPostOccurrence[]>(selectorData.occurrences);
  const [nextId, setNextId] = useState(() => {
    const maxId = Math.max(...selectorData.occurrences.map(o => o.occurrenceId), -1);
    return maxId + 1;
  });

  const minimumOccurrenceStartDate = selectorData.minimumOccurrenceStartDate;

  // Validation: check for errors on each occurrence
  const getOccurrenceError = useCallback((index: number): boolean => {
    const occ = occurrences[index];
    // Error if creating (minimumOccurrenceStartDate not null) and startDate < minimumOccurrenceStartDate
    if (minimumOccurrenceStartDate !== null && occ.startDate < minimumOccurrenceStartDate.getTime()) {
      return true;
    }
    // Error if startDate < endDate of previous item
    if (index > 0) {
      const prevOcc = occurrences[index - 1];
      if (occ.startDate < prevOcc.endDate) {
        return true;
      }
    }
    return false;
  }, [occurrences, minimumOccurrenceStartDate]);

  const hasValidationErrors = occurrences.some((_, index) => getOccurrenceError(index));

  const handleUpdateOccurrence = useCallback((updated: GathrPostOccurrence) => {
    setOccurrences(prev => prev.map(o => o.occurrenceId === updated.occurrenceId ? updated : o));
  }, []);

  const handleDeleteOccurrence = useCallback((occurrenceId: number) => {
    setOccurrences(prev => prev.filter(o => o.occurrenceId !== occurrenceId));
  }, []);

  const handleAddOccurrence = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const lastOccurrence = occurrences[occurrences.length - 1];
    const newStartDate = lastOccurrence.endDate + 7 * 24 * 60 * 60 * 1000;
    const duration = lastOccurrence.endDate - lastOccurrence.startDate;
    setOccurrences(prev => [...prev, {
      occurrenceId: nextId,
      startDate: newStartDate,
      endDate: newStartDate + duration,
      location: lastOccurrence.location,
    }]);
    setNextId(prev => prev + 1);
  };

  const handleAutoFill = (intervalWeeks: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const currentSemester = getRecentSemesters(1)[0];
    const { end: semesterEnd } = getSemesterDates(currentSemester);

    const firstOccurrence = occurrences[0];
    const duration = firstOccurrence.endDate - firstOccurrence.startDate;
    const intervalMs = intervalWeeks * 7 * 24 * 60 * 60 * 1000;

    const newOccurrences: GathrPostOccurrence[] = [firstOccurrence];
    let currentStart = firstOccurrence.startDate + intervalMs;
    let currentId = nextId;

    while (currentStart < semesterEnd.getTime()) {
      newOccurrences.push({
        occurrenceId: currentId,
        startDate: currentStart,
        endDate: currentStart + duration,
        location: firstOccurrence.location,
      });
      currentStart += intervalMs;
      currentId++;
    }

    setOccurrences(newOccurrences);
    setNextId(currentId);
  };

  const handleSave = () => {
    const hasEmptyLocation = occurrences.some(occ => occ.location.trim().length === 0);
    if (hasEmptyLocation) {
      Alert.alert("Missing location", "Please enter a location for all occurrences.",
        [{ text: "OK", style: "cancel" }],
        { cancelable: true }
      );
      return;
    }
    const currentSemester = getRecentSemesters(1)[0];
    const { end: semesterEnd } = getSemesterDates(currentSemester);
    const exceedsSemester = occurrences.some(occ => occ.startDate > semesterEnd.getTime());
    if (exceedsSemester) {
      Alert.alert("Date out of range", "One or more occurrences have a start date beyond the end of the semester.",
        [{ text: "OK", style: "cancel" }],
        { cancelable: true }
      );
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    selectorData.onSave(occurrences);
    router.dismiss();
  };

  // Find the closest upcoming occurrence to emphasize (none if all are in the past)
  const emphasizedOccurrenceId = (() => {
    const nowMs = Date.now();
    const upcomingOccurrence = occurrences.find(occ => occ.startDate >= nowMs);
    return upcomingOccurrence?.occurrenceId ?? null;
  })();

  const renderItem = useCallback(({ item, index }: { item: GathrPostOccurrence; index: number }) => (
    <OccurrenceItem
      occurrence={item}
      isEmphasized={item.occurrenceId === emphasizedOccurrenceId && minimumOccurrenceStartDate === null}
      onUpdate={handleUpdateOccurrence}
      onDelete={() => handleDeleteOccurrence(item.occurrenceId)}
      canDelete={occurrences.length > 1}
      hasError={getOccurrenceError(index)}
    />
  ), [occurrences, emphasizedOccurrenceId, handleUpdateOccurrence, handleDeleteOccurrence, getOccurrenceError]);

  const ListFooterComponent = useCallback(() => (
    <>
      <View className="flex-row justify-between mt-1">
        {occurrences.length === 1 ? (
          <ContextMenu
            dropdownMenuMode
            actions={[
              { title: "Weekly" },
              { title: "Biweekly" },
            ]}
            onPress={(e) => {
              if (e.nativeEvent.index === 0) {
                handleAutoFill(1);
              } else if (e.nativeEvent.index === 1) {
                handleAutoFill(2);
              }
            }}
          >
            <TouchableOpacity className="flex-row items-center">
              <MaterialIcons name="auto-fix-high" color={colors.appForeground} size={18} />
              <Text className="text-appForeground ml-1">Auto-fill</Text>
            </TouchableOpacity>
          </ContextMenu>
        ) : (
          <View />
        )}
        <TouchableOpacity
          className="flex-row items-center"
          onPress={handleAddOccurrence}
        >
          <MaterialIcons name="add" color={colors.appForeground} size={18} />
          <Text className="text-appForeground ml-1">Add Occurrence</Text>
        </TouchableOpacity>
      </View>
      <View className="h-20" />
    </>
  ), [occurrences.length, handleAddOccurrence, handleAutoFill]);

  return (
    <FixedSafeAreaView disableTopSafeArea className="flex-1 bg-appBackground">
      <DismissModalHeader useCloseButton headerName="Configure Occurrences" />
      <Animated.FlatList
        className="flex-1 px-4"
        data={occurrences}
        renderItem={renderItem}
        keyExtractor={(item) => item.occurrenceId.toString()}
        showsVerticalScrollIndicator={false}
        itemLayoutAnimation={LinearTransition}
        ListFooterComponent={ListFooterComponent}
      />

      <View className="px-4 pb-6">
        <TouchableOpacity
          disabled={hasValidationErrors}
          className={`rounded-lg py-3 items-center ${hasValidationErrors ? "bg-appForeground/50" : "bg-appForeground"}`}
          onPress={handleSave}
        >
          <Text className="text-appPrimary font-semibold">Save</Text>
        </TouchableOpacity>
      </View>
    </FixedSafeAreaView>
  );
};

export default OccurrenceSelector;
