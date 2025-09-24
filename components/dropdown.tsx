import { View, Text, Animated, TouchableOpacity, Pressable, Platform } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react"
import ContextMenu from "react-native-context-menu-view";
import { MaterialIcons } from "@expo/vector-icons";
import Reanimated, { EntryOrExitLayoutType, FadeIn, FadeOut, StretchOutY } from "react-native-reanimated";
import colors from "@/colors";

export const Dropdown: React.FC<{ defaultText: string, options: string[], selectedIdx: null | number, setSelectedIdx: (value: number | null) => void, textPrefix?: string, isInvalid?: boolean }> = ({ defaultText, options, selectedIdx, setSelectedIdx, textPrefix = "", isInvalid=false }) => {

  const selectOptions = useMemo(() => options
    .map((option, idx) => ({
      title: (Platform.OS === "android" && idx === selectedIdx ? "✔ " : "") + option,
      selected: idx === selectedIdx,
      displayTitle: option,
    })
  ), [selectedIdx]);

  const menuFocusAnimationValue = useRef(new Animated.Value(0)).current;
  const menuFocusAnimate = (isSelecting: boolean) => {
    Animated.timing(menuFocusAnimationValue, {
      toValue: Number(isSelecting),
      duration: 300,
      useNativeDriver: true,
    }).start();
  };
  const iconRotation = menuFocusAnimationValue.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "180deg"],
  });

  return (
    <ContextMenu
      className="flex-row flex-1"
      dropdownMenuMode
      actions={selectOptions}
      onPress={(e) => {
        setSelectedIdx(e.nativeEvent.index);
        menuFocusAnimate(false);
      }}
      onCancel={() => { menuFocusAnimate(false); }}
    >
      <Pressable
        className={`flex-1 flex-row px-2 py-1 rounded-md border ${selectedIdx === null ? "border-appSecondary" : "border-appPrimary"}`}
        onPress={() => { menuFocusAnimate(true); }}
      >
        <Text className={`${isInvalid ? "text-appDanger" : selectedIdx === null ? "text-appSecondary" : "text-appPrimary"} mr-auto text-lg max-w-[90%] line-clamp-1 overflow-ellipsis`}>{selectedIdx === null ? defaultText : textPrefix + selectOptions[selectedIdx].displayTitle}</Text>
        <Animated.View style={{ transform: [{ rotate: iconRotation }] }}>
          <MaterialIcons
            color={selectedIdx === null ? colors.appSecondary : colors.appPrimary}
            name="keyboard-arrow-down"
            size={30}
          />
        </Animated.View>
      </Pressable>
    </ContextMenu>
  );
};

export const DropdownSet: React.FC<{ choices: string[], placeholderPrefix: string, limit: number, onSelectionChange: (result: [string[], boolean]) => void, setInitState?: () => Promise<(string | null)[]> }> = ({ choices, placeholderPrefix, limit, onSelectionChange, setInitState }) => {

  const [selectedIndices, setSelectedIndices] = useState<(number | null)[]>([null]);
  const [entryAnimation, setEntryAnimation] = useState(false);

  const uniqueSelections = useMemo(() => {
    const selections: { [key: number]: number } = {};
    for (const idx of selectedIndices) {
      if (idx !== null) {
        selections[idx] = (selections[idx] ?? 0) + 1;
      }
    }
    return selections;
  }, [selectedIndices]);

  const addMajorChoice = () => {
    if (selectedIndices.length === limit) { return; }
    setSelectedIndices((current) => {
      const currentCopy = [...current];
      currentCopy.push(null);
      return currentCopy;
    });
  };
  const removeMajorChoice = () => {
    if (selectedIndices.length === 1) { return; }
    setSelectedIndices((current) => {
      const currentCopy = [...current];
      currentCopy.pop();
      return currentCopy;
    });
  };
  const setSelectedMajorIdxForIdx = (outerIdx: number, innerIdx: number | null) => {
    setSelectedIndices((current) => {
      const currentCopy = [...current];
      currentCopy[outerIdx] = innerIdx;
      return currentCopy;
    })
  };

  useEffect(() => {
    const noneAreNull = selectedIndices.every((item) => item !== null);
    const isUnique = new Set(selectedIndices).size === selectedIndices.length;
    const selection: string[] = [];
    selectedIndices.forEach((idx) => {
      if (idx !== null) selection.push(choices[idx]);
    })
    onSelectionChange([selection, noneAreNull && isUnique]);
  }, [selectedIndices]);

  useEffect(() => {
    if (setInitState) {
      setInitState().then((selections) => {
        setSelectedIndices(
          selections.map((selection) => {
            if (selection === null) return null;
            const idx = choices.indexOf(selection);
            return idx === -1 ? null : idx;
          })
        );
      });
    }
    setTimeout(() => {
      setEntryAnimation(true);
    }, 500);
  }, []);

  return (
    <View>
      {selectedIndices.map((selectedMajorIndex, idx) =>
        <Reanimated.View entering={entryAnimation ? FadeIn : undefined} key={idx} className="mb-3 mx-4 flex-row">
          <Dropdown
            defaultText={`${placeholderPrefix} ${idx + 1}`}
            options={choices}
            selectedIdx={selectedMajorIndex}
            setSelectedIdx={(val) => { setSelectedMajorIdxForIdx(idx, val); }}
            isInvalid={selectedMajorIndex !== null && uniqueSelections[selectedMajorIndex] > 1}
          />
        </Reanimated.View>
      )}
      <View className="flex-row w-full px-5 mb-4">
        {selectedIndices.length !== limit && selectedIndices[selectedIndices.length - 1] !== null &&
          <View className="mr-auto">
            <Reanimated.Text entering={entryAnimation ? FadeIn : undefined}
              className="text-appForeground"
              onPress={addMajorChoice}
            >
              Add another
            </Reanimated.Text>
          </View>
        }
        {selectedIndices.length !== 1 &&
          <TouchableOpacity className="ml-auto">
            <Reanimated.Text entering={entryAnimation ? FadeIn : undefined}
              className="text-appForeground"
              onPress={removeMajorChoice}
            >
              Remove
            </Reanimated.Text>
          </TouchableOpacity>
        }
      </View>
    </View>
  )
};