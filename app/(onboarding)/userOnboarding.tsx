import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation } from "react-native"
import React, { useEffect, useMemo, useState } from "react";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors, LICENSED_DOMAINS } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import { Dropdown } from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import { useRouter } from "expo-router";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { onboardUser } from "@/utils/api/user";
import { MaterialIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { getOnboardingImage, getUniversityDomain } from "@/utils/helpers";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const UserOnboarding = () => {

  const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(null);
  const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(null);
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(Array(tags.length).fill(false));
  const [isLoading, setIsLoading] = useState(false);

  const { user, setUser, isCreateOptionHidden, setIsCreateOptionHidden } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);

  const router = useRouter();
  const isLicensed = LICENSED_DOMAINS.includes(getUniversityDomain(user.email));

  useEffect(() => {
    if (isLicensed) {
      setIsCreateOptionHidden(false);
      AsyncStorage.setItem("pref_isCreateOptionHidden", "false");
    }
  }, [])

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-start w-full">
      <Text className="font-bold text-2xl text-center text-appPrimary my-6 mx-4">{`Nice to meet you, ${givenName}!`}</Text>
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
      {!isLicensed &&
        <TouchableOpacity
          className="flex-row items-center mx-4 gap-2 mt-2 mr-auto"
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setIsCreateOptionHidden(!isCreateOptionHidden);
            AsyncStorage.setItem("pref_isCreateOptionHidden", String(!isCreateOptionHidden));
          }}
        >
          <MaterialIcons
            color={isCreateOptionHidden ? colors.appSecondary : colors.appForeground}
            name={isCreateOptionHidden ? "radio-button-unchecked" : "task-alt"}
            size={20}
          />
          <Text className={isCreateOptionHidden ? "text-appSecondary" : "text-appForeground"}>I Am Joining as an Organization</Text>
        </TouchableOpacity>
      }
      <Text className="mt-4 mb-2 mx-4 text-lg text-center text-appPrimary">What are your interests?</Text>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View className="flex-row flex-wrap px-4">
          {tags.map((tag, idx) => <TagsPill key={idx} idx={idx} isSelected={tagSelectionState[idx]} text={tag[0]} icon={tag[1]} setSelection={setTagSelectionState} />)}
        </View>
      </ScrollView>
      <PossiblyDisabledButton text="Continue" disabled={selectedMajorIdx === null || selectedYearIdx === null || isLoading} action={async () => {
        if (selectedMajorIdx === null || selectedYearIdx === null || isLoading) return;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setIsLoading(true);
        const selectedTags = tags.filter((_, idx) => tagSelectionState[idx]).map((t) => t[0]);
        const [isSuccess] = await Promise.all([
          onboardUser(majors[selectedMajorIdx], years[selectedYearIdx], selectedTags),
          Image.prefetch(getOnboardingImage(1)), // prefetch to prevent blank image
        ]);
        if (!isSuccess) return;
        setUser((current) => ({
          ...current,
          gradYear: years[selectedYearIdx],
          major: majors[selectedMajorIdx],
          tags: selectedTags,
        }));
        router.replace("(onboarding)/userOnboarding1");
      }} />
    </FixedSafeAreaView>
  )
}
export default UserOnboarding;