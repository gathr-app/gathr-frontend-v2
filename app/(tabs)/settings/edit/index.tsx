import { View, Text, FlatList, TouchableOpacity, ScrollView } from "react-native";
import React, { useState, useEffect, useMemo } from "react";
import { Avatar, Icon } from "@rneui/themed";
import { useRouter, useLocalSearchParams } from "expo-router";
import { useGlobalContext } from "../../../_layout";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import { Dropdown } from "@/components/dropdown";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { onboardUser } from "@/utils/api/user";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const indexOfOrNull = (arr: string[], str: string): number | null => {
  const idx = arr.indexOf(str);
  return idx === -1 ? null : idx;
};

const getInitTagState = (currentTags: string[]): boolean[] => {
  const tagsSet = new Set(currentTags);
  return tags.map((tag) => tagsSet.has(tag));
};

const Edit = () => {

  const { user, setUser, setNavigationDismissDisabled } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);
  const router = useRouter();

  const [isLoading, setIsLoading] = useState(false);
  const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(indexOfOrNull(majors, user.major));
  const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(indexOfOrNull(years, user.gradYear));
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(getInitTagState(user.tags));

  useEffect(() => {

  }, [])

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-start w-full">
      <TouchableOpacity className="flex-row my-6 ml-2 items-center" onPress={() => { router.dismiss(); }}>
        <Icon
          className="mr-2"
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={20}
          type="material"
        />
        <Text className="font-bold text-2xl text-center text-appPrimary">Edit Profile</Text>
      </TouchableOpacity>
      <View className="mb-3 mx-2 flex-row">
        <Dropdown
          defaultText="What's your major?"
          options={majors}
          selectedIdx={selectedMajorIdx}
          setSelectedIdx={setSelectedMajorIdx}
        />
      </View>
      <View className="mb-2 mx-2 flex-row">
        <Dropdown
          defaultText="What's your graduation year?"
          options={years}
          selectedIdx={selectedYearIdx}
          setSelectedIdx={setSelectedYearIdx}
          textPrefix="Class of "
        />
      </View>
      <Text className="mt-4 mb-2 ml-2 text-lg text-center text-appPrimary">What are your interests?</Text>
      <ScrollView>
        <View className="flex-row flex-wrap px-2">
          {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag} setSelection={setTagSelectionState} />)}
        </View>
      </ScrollView>
      <PossiblyDisabledButton text="Save" disabled={selectedMajorIdx === null || selectedYearIdx === null || isLoading} action={async () => {
        if (selectedMajorIdx === null || selectedYearIdx === null || isLoading) return;
        setIsLoading(true);
        const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]);
        setNavigationDismissDisabled(true);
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
      }} />
    </FixedSafeAreaView>
  );
}

export default Edit;