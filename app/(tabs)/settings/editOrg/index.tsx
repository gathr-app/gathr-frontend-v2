import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation, TextInput } from "react-native"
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
import { ProfileCache } from "@/utils/cache";
import OrgPfpUploader from "@/components/pfpUpload";
import { showAlert } from "@/utils/helpers";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const EditOrg = () => {

  const router = useRouter();
  const { user, navigationDismissDisabled, setNavigationDismissDisabled } = useGlobalContext();

  const [selectedMajors, setSelectedMajors] = useState<[string[], boolean]>([[], false]); // [selection, isValid]
  const [selectedTags, setSelectedTags] = useState<[string[], boolean]>([[], false]);
  const [noMajors, setNoMajors] = useState(false);
  const [bio, setBio] = useState("");
  const [fullName, setFullName] = useState(user.orgFullName ?? "");

  useEffect(() => {
    getMajorsOrTags("majors").then((majors) => {
      if (majors.length === 0) {
        setNoMajors(true);
      }
    });
    if (user.orgId === null) return;
    ProfileCache.getProfileById(user.orgId).then((profileCache) => { setBio(profileCache?.bio ?? ""); });
  }, []);

  const getMajorsOrTags = async (mode: "majors" | "tags"): Promise<(string | null)[]> => {
    if (user.orgId === null) return [null];
    const profile = await ProfileCache.getProfileById(user.orgId, true);
    if (profile === null) return [null];
    const res = mode === "majors" ? profile.majors : profile.tags;
    return res.length === 0 ? [null] : res;
  };

  return (
    <FixedSafeAreaView disableBottomSafeArea className="flex-1 bg-appBackground items-start w-full">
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
        <View className="ml-4 mr-auto mb-4">
          <OrgPfpUploader
            onStart={() => {
              setNavigationDismissDisabled(true);
            }}
            onEnd={() => {
              setNavigationDismissDisabled(false);
            }}
          />
        </View>
        <View className="px-4 mb-2">
          <Text className="text-appPrimary text-lg font-bold mr-3 mb-1">Organization Name:</Text>
          <View className="h-10">
            <TextInput
              className="bg-appBackground2 rounded text-appPrimary justify-center px-2 py-2 android:py-1"
              placeholder="Student Organization"
              value={fullName}
              onChangeText={setFullName}
              maxLength={50}
              placeholderTextColor={colors.appSecondary}
              editable={!navigationDismissDisabled}
            />
          </View>
        </View>
        <View className="px-4 mb-6">
          <Text className="text-appPrimary font-semibold text-lg mb-1">Bio:</Text>
          <TextInput
            multiline
            className="bg-appBackground2 rounded text-appPrimary justify-center p-2 h-24"
            placeholder="We host socials every Friday!"
            value={bio}
            onChangeText={setBio}
            maxLength={200}
            placeholderTextColor={colors.appSecondary}
            editable={!navigationDismissDisabled}
            textAlign="left"
            textAlignVertical="top"
          />
        </View>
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
          <Text className="my-3 mx-4 text-appPrimary">Select up to 3 categories that your organization best identifies with.</Text>
          <DropdownSet
            choices={displayCategories.map((c) => c.name.replaceAll("\n", " "))}
            limit={3}
            onSelectionChange={setSelectedTags}
            placeholderPrefix="Category"
            setInitState={async () => { return await getMajorsOrTags("tags"); }}
          />
        </View>
      </ScrollView>
      <PossiblyDisabledButton
        disabled={(noMajors ? false : !selectedMajors[1]) || !selectedTags[1] || navigationDismissDisabled}
        text="Save"
        action={async () => {
          setNavigationDismissDisabled(true);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const newData = {
            fullName: fullName,
            bio: bio,
            majors: noMajors ? [] : selectedMajors[0],
            tags: selectedTags[0],
          };
          const isSuccess = await updateOrg(newData);
          const profileCache = await ProfileCache.getProfileById(user.orgId!);
          ProfileCache.updateItem(user.orgId!, {
            ...profileCache!,
            ...newData,
          });
          setNavigationDismissDisabled(false);
          if (!isSuccess) return;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          showAlert("Successfully updated!");
          router.dismiss();
        }}
      />
    </FixedSafeAreaView>
  )
}
export default EditOrg;