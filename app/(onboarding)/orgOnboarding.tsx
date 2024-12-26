import { View, Text, ScrollView, Pressable, TouchableOpacity } from "react-native"
import React, { useEffect, useMemo, useState } from "react";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import Dropdown from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import { Spinner } from "@/components/progress";
import { useRouter } from "expo-router";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";

const UserOnboarding = () => {

  const [isDisabled, setIsDisabled] = useState(true);
  const [selectedMajorIndices, setSelectedMajorIndices] = useState<(number | null)[]>([null]);
  const addMajorChoice = () => {
    if (selectedMajorIndices.length === 5) { return; }
    setSelectedMajorIndices((current) => {
      const currentCopy = [...current];
      currentCopy.push(null);
      return currentCopy;
    });
  };
  const removeMajorChoice = () => {
    if (selectedMajorIndices.length === 1) { return; }
    setSelectedMajorIndices((current) => {
      const currentCopy = [...current];
      currentCopy.pop();
      return currentCopy;
    });
  };
  const setSelectedMajorIdxForIdx = (outerIdx: number, innerIdx: number | null) => {
    setSelectedMajorIndices((current) => {
      const currentCopy = [...current];
      currentCopy[outerIdx] = innerIdx;
      return currentCopy;
    })
  };

  useEffect(() => {
    setIsDisabled(!selectedMajorIndices.every((item) => item !== null));
  }, [selectedMajorIndices])

  const { user } = useGlobalContext();

  const router = useRouter();

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-center">
      <Text className="font-bold text-2xl text-appPrimary mt-4 mb-2">{`Welcome, ${user.igDisplayName}!`}</Text>
      <Text className="mb-4 mx-2 text-appPrimary">To finish setting up your organization profile, please select up to 5 majors that are most relevant to your organization. We'll use this information to better connect you to students of interest.</Text>
      {selectedMajorIndices.map((selectedMajorIndex, idx) =>
        <View key={idx} className="mb-3 mx-2 flex-row">
          <Dropdown
            defaultText="What's your major?"
            options={majors}
            selectedIdx={selectedMajorIndex}
            setSelectedIdx={(val) => { setSelectedMajorIdxForIdx(idx, val); }}
          />
        </View>
      )}
      <View className="flex-row w-full px-3 mb-auto">
        {selectedMajorIndices.length !== 5 && selectedMajorIndices[selectedMajorIndices.length - 1] !== null &&
          <TouchableOpacity className="mr-auto">
            <Text
              className="text-appForeground"
              onPress={addMajorChoice}
            >
              Add another
            </Text>
          </TouchableOpacity>
        }
        {selectedMajorIndices.length !== 1 &&
          <TouchableOpacity className="ml-auto">
            <Text
              className="text-appForeground"
              onPress={removeMajorChoice}
            >
              Remove
            </Text>
          </TouchableOpacity>
        }
      </View>
      <PossiblyDisabledButton
        isDisabled={isDisabled}
        text="Continue"
        action={async () => {}}
      />
    </FixedSafeAreaView>
  )
}
export default UserOnboarding;