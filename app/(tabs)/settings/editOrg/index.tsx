import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation } from "react-native"
import React, { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { displayCategories, majors } from "@/utils/constants";
import { DropdownSet } from "@/components/dropdown";
import { useGlobalContext } from "@/app/_layout";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { updateOrg } from "@/utils/api/org";
import { InstagramProfileCache } from "@/utils/cache";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const EditOrg = () => {

  const [selectedMajors, setSelectedMajors] = useState<[string[], boolean]>([[], false]); // [selection, isValid]
  const [selectedTags, setSelectedTags] = useState<[string[], boolean]>([[], false]);
  const [noMajors, setNoMajors] = useState(false);

  const router = useRouter();
  const { user, setNavigationDismissDisabled } = useGlobalContext();

  useEffect(() => {
    getMajorsOrTags("majors").then((majors) => {
      if (majors.length === 0) {
        setNoMajors(true);
      }
    });
  }, []);

  const getMajorsOrTags = async (mode: "majors" | "tags"): Promise<(string | null)[]> => {
    if (user.igUserId === null) return [null];
    const profile = await InstagramProfileCache.getProfileById(user.igUserId, true);
    if (profile === null) return [null];
    const res = mode === "majors" ? profile.majors : profile.tags;
    return res.length === 0 ? [null] : res;
  };

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-start w-full">
      <TouchableOpacity className="flex-row my-6 ml-2 items-center" onPress={() => { router.dismiss(); }}>
        <MaterialIcons
          className="mr-2"
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={20}
        />
        <Text className="font-bold text-2xl text-center text-appPrimary">Edit Organization</Text>
      </TouchableOpacity>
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
            setInitState={async () => { return await getMajorsOrTags("majors"); }}
          />
        }
        <View>
          <Text className="mb-3 mx-4 text-appPrimary">Select up to 3 categories that your organization best identifies with.</Text>
          <DropdownSet
            choices={displayCategories.map((c) => c.name)}
            limit={3}
            onSelectionChange={setSelectedTags}
            placeholderPrefix="Category"
            setInitState={async () => { return await getMajorsOrTags("tags"); }}
          />
        </View>
      </ScrollView>
      <PossiblyDisabledButton
        disabled={(noMajors ? false : !selectedMajors[1]) || !selectedTags[1]}
        text="Save"
        action={async () => {
          setNavigationDismissDisabled(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const isSuccess = await updateOrg({
            majors: noMajors ? [] : selectedMajors[0],
            tags: selectedTags[0],
          });
          setNavigationDismissDisabled(false);
          if (!isSuccess) return;
          router.dismiss();
        }}
      />
    </FixedSafeAreaView>
  )
}
export default EditOrg;