import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation } from "react-native"
import React, { useState } from "react";
import { useRouter } from "expo-router";
import { Icon } from "@rneui/themed";
import * as Haptics from "expo-haptics";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors } from "@/utils/constants";
import { DropdownSet } from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { updateOrg } from "@/utils/api/org";
import { showTutorialMessage } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const OrgOnboarding = () => {

  const [selectedMajors, setSelectedMajors] = useState<[string[], boolean]>([[], false]); // [selection, isValid]
  const [selectedTags, setSelectedTags] = useState<[string[], boolean]>([[], false]);
  const [noMajors, setNoMajors] = useState(false);

  const { user } = useGlobalContext();

  const router = useRouter();

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground px-2" disableTopSafeArea>
      <Text className="font-bold text-2xl text-appPrimary mt-6 mx-2 mb-1">{`Welcome, ${user.igDisplayName}!`}</Text>
      <Text className="text-appPrimary mb-3 mx-2">We need some basic information to better connect you with students who may be interested in your organization.</Text>
      <View className="h-[1] bg-appSecondary mx-2 mb-4" />
      <ScrollView showsVerticalScrollIndicator={false} className="mb-auto">
        <Text className="mb-3 mx-2 text-appPrimary">Select up to 5 majors that are most relevant to your organization.</Text>
        <TouchableOpacity
          className="flex-row items-center mx-2 gap-2 mb-4 mr-auto"
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setNoMajors(!noMajors);
          }}
        >
          <Icon
            color={noMajors ? colors.appForeground : colors.appSecondary}
            name={noMajors ? "task-alt" : "radio-button-unchecked"}
            size={20}
            type="material"
          />
          <Text className={noMajors ? "text-appForeground" : "text-appSecondary"}>All majors equally relevant</Text>
        </TouchableOpacity>
        {!noMajors &&
          <DropdownSet
            choices={majors}
            limit={5}
            onSelectionChange={setSelectedMajors}
            placeholderPrefix="Major"
          />
        }
        <View>
          <Text className="mb-3 mx-2 text-appPrimary">Select up to 3 categories that your organization best identifies with.</Text>
          <DropdownSet
            choices={tags}
            limit={3}
            onSelectionChange={setSelectedTags}
            placeholderPrefix="Category"
          />
        </View>
      </ScrollView>
      <PossiblyDisabledButton
        disabled={(noMajors ? false : !selectedMajors[1]) || !selectedTags[1]}
        text="Finish"
        action={async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const isSuccess = await updateOrg({
            majors: noMajors ? [] : selectedMajors[0],
            tags: selectedTags[0],
          });
          if (!isSuccess) return;
          router.dismiss();
          setTimeout(() => {
            showTutorialMessage("firstCreateLoadoeafinaoeif", "People who join your organization on Gathr will receive notifications whenever you create, update, or cancel an event. Additionally, people who RSVP to an event will receive automatic calendar reminders to attend.", "Create an Event!");
          }, 500);
        }}
      />
    </FixedSafeAreaView>
  )
}
export default OrgOnboarding;