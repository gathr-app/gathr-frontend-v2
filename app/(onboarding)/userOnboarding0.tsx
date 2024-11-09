import { View, Text, ScrollView, Pressable } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useMemo, useState } from "react";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import Dropdown from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { useRouter } from "expo-router";

const years = Array.from({ length: 6 }, (_, idx) => String(idx + new Date().getFullYear()));

const UserOnboarding0 = () => {

  const [selectedMajorIdx, setSelectedMajorIdx] = useState<null | number>(null);
  const [selectedYearIdx, setSelectedYearIdx] = useState<null | number>(null);
  const [tagSelectionState, setTagSelectionState] = useState<boolean[]>(Array(tags.length).fill(false));
  const [isLoading, setIsLoading] = useState(false);
  const [isPressed, setIsPressed] = useState(false);

  const { user } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);

  const router = useRouter();

  return (
    <FixedSafeAreaView classes="flex-1 bg-appBackground items-start">
      <Text className="font-bold text-2xl text-center text-appPrimary my-4 ml-2">{`Nice to meet you, ${givenName}!`}</Text>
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
          AsyncStorage.setItem("userOnboardingComplete", "true", () => {
            router.replace("/userOnboarding1?hasConnectedBefore=false");
          });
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
export default UserOnboarding0;