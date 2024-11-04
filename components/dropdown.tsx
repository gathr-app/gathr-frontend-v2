import { View, Text, Animated } from "react-native"
import React, { useEffect, useMemo, useRef } from "react"
import ContextMenu from "react-native-context-menu-view";

import { Icon } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const Dropdown: React.FC<{defaultText: string, options: string[], selectedIdx: null | number, setSelectedIdx: React.Dispatch<React.SetStateAction<null | number>>, textPrefix?: string}> = ({ defaultText, options, selectedIdx, setSelectedIdx, textPrefix = "" }) => {

  const selectOptions = useMemo(() => options
    .map((major, idx) => ({ title: major, selected: selectedIdx === null ? undefined : idx === selectedIdx })
  ), [selectedIdx]);

  const menuFocusAnimationValue = useRef(new Animated.Value(0)).current;
  const menuFocusAnimate = (isSelecting: Boolean) => {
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
      <View
        className={`flex-1 flex-row px-2 py-1 rounded-md border ${selectedIdx === null ? "border-appSecondary" : "border-appPrimary"}`}
        onStartShouldSetResponder={(e) => {
          menuFocusAnimate(true);
          return false;
        }}
      >
        <Text className={`${selectedIdx === null ? "text-appSecondary" : "text-appPrimary"} mr-auto text-lg`}>{selectedIdx === null ? defaultText : textPrefix + selectOptions[selectedIdx].title}</Text>
        <Animated.View style={{ transform: [{ rotate: iconRotation }] }}>
          <Icon
            color={selectedIdx === null ? colors.appSecondary : colors.appPrimary}
            name="keyboard-arrow-down"
            size={30}
            type="material"
          />
        </Animated.View>
      </View>
    </ContextMenu>
  );
};

export default Dropdown;