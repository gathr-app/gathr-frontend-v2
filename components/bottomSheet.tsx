import React, { useCallback, useRef, useState } from "react";
import { View, Text, TouchableOpacity } from "react-native";
import BottomSheet, { BottomSheetBackdrop, BottomSheetView } from "@gorhom/bottom-sheet";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";

export interface BottomSheetSelectionItem {
  title: string;
  icon?: keyof typeof MaterialIcons.glyphMap;
  img?: string;
}

export interface BottomSheetSelectorProps {
  items: BottomSheetSelectionItem[];
}

interface BottomSheetHelperRef {
  present: (props: BottomSheetSelectorProps) => Promise<{ title: string, idx: number } | null>;
}

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const BottomSheetHelper = React.forwardRef<BottomSheetHelperRef, {}>((props, ref) => {
  const bottomSheetRef = useRef<BottomSheet>(null);
  const [sheetProps, setSheetProps] = useState<BottomSheetSelectorProps | null>(null);
  const resolveRef = useRef<((value: { title: string, idx: number } | null) => void) | null>(null);

  const present = useCallback((props: BottomSheetSelectorProps): Promise<{ title: string, idx: number } | null> => {
    return new Promise((resolve) => {
      resolveRef.current = resolve;
      setSheetProps(props);
      bottomSheetRef.current?.expand();
    });
  }, []);

  const dismiss = useCallback((res: { title: string, idx: number } | null = null) => {
    bottomSheetRef.current?.close();
    if (resolveRef.current) {
      resolveRef.current(res);
      resolveRef.current = null;
    }
  }, []);

  const handleSheetChanges = useCallback((index: number) => {
    if (index === -1) {
      dismiss();
    }
  }, [dismiss]);

  const renderBackdrop = useCallback(
    (props: any) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        onPress={() => dismiss()}
      />
    ),
    [dismiss]
  );

  const handleItemPress = useCallback((res: { title: string, idx: number }) => {
    dismiss(res);
  }, [dismiss]);

  React.useImperativeHandle(ref, () => ({
    present,
  }));

  return (
    <BottomSheet
      ref={bottomSheetRef}
      index={-1}
      enableDynamicSizing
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
      <BottomSheetView className="flex-1 px-5 py-2">
        <View className="flex-1">
          {sheetProps?.items && sheetProps.items.map((item, idx) => (
            <TouchableOpacity
              key={idx}
              className={`flex-row items-center pb-3 mb-3 px-1 ${idx !== sheetProps.items.length - 1 ? "border-b border-appSecondary/50" : ""}`}
              onPress={() => handleItemPress({ title: item.title, idx: idx })}
              activeOpacity={0.7}
            >
              {item.icon ?
                <MaterialIcons name={item.icon} size={24} color={colors.appPrimary} className="mr-3" /> :
                item.img ?
                  <Image style={{width: 24, height: 24}} source={{ uri: item.img }} className="mr-3 rounded-full" /> :
                  null
              }
              <View className="flex-1">
                <Text className="text-base font-medium text-appPrimary">{item.title}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </BottomSheetView>
    </BottomSheet>
  );
});

export const useBottomSheetHelper = () => {
  const ref = useRef<BottomSheetHelperRef>(null);
  const showBottomSheetSelector = useCallback((props: BottomSheetSelectorProps) => {
    return ref.current?.present(props) ?? Promise.resolve(null);
  }, []);
  const BottomSheetComponent = useCallback(() => <BottomSheetHelper ref={ref} />, []);
  return { showBottomSheetSelector, BottomSheetComponent };
};

export default BottomSheetHelper;