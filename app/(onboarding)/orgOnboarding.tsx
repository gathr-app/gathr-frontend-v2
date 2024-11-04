import { View, Text, ScrollView, Pressable } from "react-native"
import React, { useMemo, useState } from "react";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import Dropdown from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { useRouter } from "expo-router";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const UserOnboarding = () => {

  const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(null);
  const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(null);
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(Array(tags.length).fill(false));
  const [isLoading, setIsLoading] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const { user } = useGlobalContext();

  const router = useRouter();

  return (
    <FixedSafeAreaView classes="flex-1 bg-appBackground items-center">
      <Text className="font-bold text-2xl text-appPrimary mt-4 mb-2">{`Welcome, ${user.igDisplayName}!`}</Text>
      <Text className="mb-4 mx-2 text-appPrimary">To finish setting up your organization profile, please select up to 5 majors that are most relevant to your organization. We'll use this information to better connect you to students of interest.</Text>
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
      <Pressable
        onPress={() => {
          if (isLoading) { return; }
          setIsLoading(true);
          // TODO: upload user data
          router.replace("home")
        }}
        onPressIn={() => { setIsPressed(true); }}
        onPressOut={() => { setIsPressed(false); }}
        className={`my-4 w-4/5 bg-appForeground h-12 rounded-md items-center mx-auto ${isPressed ? "opacity-70" : ""}`}
      >
        {isLoading ?
          <Spinner /> :
          <Text className="text-appPrimary my-auto">Continue</Text>
        }
      </Pressable>
    </FixedSafeAreaView>
  )
}
export default UserOnboarding;