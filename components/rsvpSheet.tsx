import React, { useCallback, useRef, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import BottomSheet, { BottomSheetModal,
  BottomSheetView,
  BottomSheetModalProvider, BottomSheetBackdrop, 
  BottomSheetScrollView} from "@gorhom/bottom-sheet";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import colors from "@/colors";
import { GathrPostOccurrence, RsvpSheetOpenProps, RsvpStatus, UserRsvpStatusMap } from "@/utils/interfaces";
import { RsvpCache } from "@/utils/cache";
import { addEvent } from "@/utils/api/user";
import { createCalendarEventIfNotExists, deleteCalendarEventIfExists, EventEmitHandler, formatDateLocal, formatDateRangeLocal } from "@/utils/helpers";
import PostRsvpButton from "./postRsvpButton";
import { FixedSafeAreaView } from "./fixedSafeAreaView";

export type { RsvpSheetOpenProps };

interface RsvpSheetRef {
  open: (props: RsvpSheetOpenProps) => void;
  close: () => void;
}

const RsvpSheet: React.FC<{ ref: React.RefObject<RsvpSheetRef | null>, onPresentedChange?: (isPresented: boolean) => void }> = ({ ref, onPresentedChange }) => {
  const bottomSheetRef = useRef<BottomSheetModal>(null);
  const [sheetProps, setSheetProps] = useState<RsvpSheetOpenProps | null>(null);
  const [localStatusMap, setLocalStatusMap] = useState<UserRsvpStatusMap>({});

  const open = useCallback((props: RsvpSheetOpenProps) => {
    setSheetProps(props);
    setLocalStatusMap(props.rsvpStatusMap);
    bottomSheetRef.current?.present();
  }, []);

  const close = useCallback(() => {
    bottomSheetRef.current?.close();
  }, []);

  const handleSheetChanges = useCallback((index: number) => {
    onPresentedChange?.(index >= 0);
    if (index === -1) {
      setSheetProps(null);
    }
  }, [onPresentedChange]);

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        onPress={() => close()}
      />
    ),
    [close]
  );

  const eventAddHelper = async (occurrence: GathrPostOccurrence, newRsvpStatus: RsvpStatus) => {
    if (!sheetProps) return;
    const { gathrPostData, profileCache, onStatusChange } = sheetProps;
    const isExpired = Date.now() > occurrence.endDate;
    if (isExpired) return;

    const oldRsvpStatus = localStatusMap[occurrence.occurrenceId];
    if (oldRsvpStatus === newRsvpStatus) return;

    const oldStatusMap = { ...localStatusMap };
    const newStatusMap = { ...localStatusMap };
    newStatusMap[occurrence.occurrenceId] = newRsvpStatus;
    setLocalStatusMap(newStatusMap);
    onStatusChange(newStatusMap);

    await RsvpCache.setRsvpCacheForSelf(gathrPostData.docId, occurrence.occurrenceId, occurrence.startDate, newRsvpStatus);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    const isSuccess = await addEvent(gathrPostData.docId, occurrence.occurrenceId, newRsvpStatus);
    if (isSuccess) {
      const calendarPostData = {
        docId: gathrPostData.docId,
        startDate: occurrence.startDate,
        endDate: occurrence.endDate,
        title: gathrPostData.title,
        location: occurrence.location,
      };
      if (newRsvpStatus === "accepted" || newRsvpStatus === "tentative") {
        await createCalendarEventIfNotExists(calendarPostData);
      } else if (newRsvpStatus === "declined") {
        await deleteCalendarEventIfExists(calendarPostData);
      }
    } else {
      await RsvpCache.setRsvpCacheForSelf(gathrPostData.docId, occurrence.occurrenceId, occurrence.startDate, oldRsvpStatus);
      setLocalStatusMap(oldStatusMap);
      onStatusChange(oldStatusMap);
    }
  };

  React.useImperativeHandle(ref, () => ({
    open,
    close,
  }));

  const occurrences = sheetProps?.gathrPostData.occurrences ?? [];
  const sortedOccurrences = [...occurrences];
  const now = Date.now();
  sortedOccurrences.sort((a, b) => {
    const aExpired = now > a.endDate;
    const bExpired = now > b.endDate;
    if (aExpired !== bExpired) {
      return Number(aExpired) - Number(bExpired);
    }
    return a.startDate - b.startDate;
  });

  return (
    <BottomSheetModal
      ref={bottomSheetRef}
      enableDynamicSizing
      maxDynamicContentSize={500}
      onChange={handleSheetChanges}
      backdropComponent={renderBackdrop}
      enablePanDownToClose={true}
      backgroundStyle={{
        backgroundColor: colors.appBackground2,
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        elevation: 10,
      }}
      handleIndicatorStyle={{
        backgroundColor: colors.appSecondary,
        width: 40,
        height: 4,
      }}
    >
      <BottomSheetScrollView className="flex-1 px-3">
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-appPrimary text-lg font-semibold">
            This event occurs {occurrences.length} times
          </Text>
          <TouchableOpacity onPress={close} className="p-1">
            <MaterialIcons name="close" size={24} color={colors.appPrimary} />
          </TouchableOpacity>
        </View>
        <View className="h-[1px] bg-appSecondary/30" />
        <FixedSafeAreaView disableTopSafeArea className="flex-1">
          {sortedOccurrences.map((occurrence, idx) => {
            const isExpired = now > occurrence.endDate;
            const status = localStatusMap[occurrence.occurrenceId] ?? "notInvited";
            return (
              <View
                key={occurrence.occurrenceId}
                className={`flex-row items-center justify-between py-4 ${idx !== occurrences.length - 1 ? "border-b border-appSecondary/20" : ""}`}
              >
                <View className="flex-1">
                  <Text className="text-appPrimary text-sm">
                    {formatDateLocal(occurrence.startDate)}
                  </Text>
                  <Text className="text-appSecondary text-xs">
                    {occurrence.location}
                  </Text>
                </View>
                <PostRsvpButton
                  status={status}
                  isExpired={isExpired}
                  onStatusChange={(newStatus) => eventAddHelper(occurrence, newStatus)}
                  variant="plain"
                />
              </View>
            );
          })}
        </FixedSafeAreaView>
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
};

export const useRsvpSheet = () => {
  const ref = useRef<RsvpSheetRef>(null);
  const [isRsvpSheetPresented, setIsRsvpSheetPresented] = useState(false);
  const openRsvpSheet = useCallback((props: RsvpSheetOpenProps) => {
    ref.current?.open(props);
  }, []);
  const closeRsvpSheet = useCallback(() => {
    ref.current?.close();
  }, []);
  const RsvpSheetComponent = useCallback(() => <RsvpSheet ref={ref} onPresentedChange={setIsRsvpSheetPresented} />, []);
  return { openRsvpSheet, closeRsvpSheet, isRsvpSheetPresented, RsvpSheetComponent };
};

export default RsvpSheet;
