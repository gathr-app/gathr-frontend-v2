import { View, Text, TouchableOpacity, ScrollView } from "react-native";
import React, { useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";

import { useGlobalContext } from "../../../_layout";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import { Dropdown } from "@/components/dropdown";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { onboardUser } from "@/utils/api/user";
import { showAlert } from "@/utils/helpers";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// get index of item in array or return null of not found
const indexOfOrNull = (arr: string[], str: string): number | null => {
  const idx = arr.indexOf(str);
  return idx === -1 ? null : idx;
};

// returns list of booleans indicating whether that tag index is in user's current tags
const getInitTagState = (currentTags: string[]): boolean[] => {
  const tagsSet = new Set(currentTags);
  return tags.map((tag) => tagsSet.has(tag[0]));
};

const Edit = () => {

  const { user, setUser, setNavigationDismissDisabled } = useGlobalContext();
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(indexOfOrNull(majors, user.major)); // fetches global user states for major
  const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(indexOfOrNull(years, user.gradYear)); // fetches global user states for year
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(getInitTagState(user.tags)); // fetches global user states for tags

  return (
    <FixedSafeAreaView disableBottomSafeArea className="flex-1 bg-appBackground items-start w-full">
      <TouchableOpacity className="flex-row my-6 ml-2 items-center" onPress={() => { router.dismiss(); }}>
        <MaterialIcons
          className="mr-2"
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={20}
        />
        <Text className="font-bold text-2xl text-center text-appPrimary">Edit Profile</Text>
      </TouchableOpacity>
      <View className="mb-3 mx-4 flex-row">
        <Dropdown
          defaultText="What's your major?"
          options={majors}
          selectedIdx={selectedMajorIdx}
          setSelectedIdx={setSelectedMajorIdx}
        />
      </View>
      <View className="mb-2 mx-4 flex-row">
        <Dropdown
          defaultText="What's your graduation year?"
          options={years}
          selectedIdx={selectedYearIdx}
          setSelectedIdx={setSelectedYearIdx}
          textPrefix="Class of "
        />
      </View>
      <Text className="mt-4 mb-2 mx-4 text-lg text-center text-appPrimary">What are your interests?</Text>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row flex-wrap px-4">
          {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag[0]} icon={tag[1]} setSelection={setTagSelectionState} />)}
        </View>
      </ScrollView>
      <PossiblyDisabledButton text="Save" disabled={selectedMajorIdx === null || selectedYearIdx === null || isLoading} action={async () => {
        if (selectedMajorIdx === null || selectedYearIdx === null || isLoading) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setIsLoading(true);
        const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]).map((t) => t[0]);
        setNavigationDismissDisabled(true); // do not allow swipe back gesture while loading
        const isSuccess = await onboardUser(majors[selectedMajorIdx], years[selectedYearIdx], selectedTags);
        setNavigationDismissDisabled(false);
        if (!isSuccess) return;
        setUser((current) => ({
          ...current,
          gradYear: years[selectedYearIdx],
          major: majors[selectedMajorIdx],
          tags: selectedTags,
        }));
        router.dismiss();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        showAlert("Successfully updated!");
      }} />
    </FixedSafeAreaView>
  );
}

export default Edit;