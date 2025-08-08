import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation, Alert, Platform } from "react-native"
import React, { useState } from "react";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { MaterialIcons } from "@expo/vector-icons";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { displayCategories, majors } from "@/utils/constants";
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
    <FixedSafeAreaView className="flex-1 bg-appBackground" disableTopSafeArea={Platform.OS === "ios"}>
      <Text className="font-bold text-2xl text-appPrimary mt-6 mx-4 mb-1">{`Welcome, ${user.igDisplayName}!`}</Text>
      <Text className="text-appPrimary mb-3 mx-4">We need some basic information to better connect you with students who may be interested in your organization.</Text>
      <View className="h-[1] bg-appSecondary mx-4 mb-4" />
      <ScrollView showsVerticalScrollIndicator={false} className="mb-auto">
        <Text className="mb-3 mx-4 text-appPrimary">Select up to 5 majors that are most relevant to your organization.</Text>
        <TouchableOpacity
          className="flex-row items-center mx-4 gap-2 mb-4 mr-auto"
          onPress={() => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            setNoMajors(!noMajors);
          }}
        >
          <MaterialIcons
            color={noMajors ? colors.appForeground : colors.appSecondary}
            name={noMajors ? "task-alt" : "radio-button-unchecked"}
            size={20}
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
          <Text className="mb-3 mx-4 text-appPrimary">Select up to 3 categories that your organization best identifies with.</Text>
          <DropdownSet
            choices={displayCategories.map((c) => c.name.replaceAll("\n", " "))}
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
          if (selectedTags[0].includes("Other") && selectedTags[0].length !== 1) {
            Alert.alert(
              "Invalid Selection",
              "If you are selecting 'Other', please ensure it is the only selection.",
              [{ text: "Got It", style: "cancel" }],
              { cancelable: true }
            );
            return;
          }
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const isSuccess = await updateOrg({
            majors: noMajors ? [] : selectedMajors[0],
            tags: selectedTags[0],
          });
          if (!isSuccess) return;
          router.dismiss();
          setTimeout(() => {
            showTutorialMessage("firstCreateLoad", "People who join your organization on Gathr will receive notifications whenever you create, update, or cancel an event. Additionally, people who RSVP to an event will receive automatic calendar reminders to attend.", "Create an Event!");
          }, 500);
        }}
      />
    </FixedSafeAreaView>
  )
}
export default OrgOnboarding;