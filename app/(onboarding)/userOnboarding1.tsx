import { View, Text, ScrollView, TouchableOpacity, LayoutAnimation, Platform, PermissionsAndroid } from "react-native"
import React, { useEffect, useMemo, useState } from "react";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { tags, majors, LICENSED_DOMAINS } from "@/utils/constants";
import { TagsPill } from "@/components/interestsPill";
import { Dropdown } from "@/components/dropdown";
import { useGlobalContext } from "../_layout";
import { useRouter } from "expo-router";
import PossiblyDisabledButton from "@/components/buttons/PossiblyDisabledButton";
import { joinLeaveOrg, onboardUser } from "@/utils/api/user";
import { MaterialIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { getOnboardingImage, getUniversityDomain } from "@/utils/helpers";
import { getFirestore } from "@react-native-firebase/firestore";
import { Spinner } from "@/components/progress";
import messaging from "@react-native-firebase/messaging"
import { ProfileCache } from "@/utils/cache";

const shufflArr = <T,>(array: T[]): T[] => {
  let currentIndex = array.length;
  while (currentIndex != 0) {
    let randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
  }
  return array;
};

const UserOnboarding1 = () => {

  const router = useRouter();
  const { user } = useGlobalContext();

  const [loadingOrgs, setLoadingOrgs] = useState(true);
  const [joiningOrgs, setJoiningOrgs] = useState(false);
  const [suggestedOrgs, setSuggestedOrgs] = useState<{ name: string, orgId: string, bio: string, selected: boolean }[]>([]);

  useEffect(() => {
    const runAsync = async () => {
      const collection = getFirestore().collection("profileMappings");
      const [s1, s2] = await Promise.all([
        collection.where("majors", "array-contains", user.major).limit(10).get(),
        collection.where("majors", "==", []).limit(30).get(),
      ]);
      const docs = [...s1.docs, ...shufflArr(s2.docs)].slice(0, 15);
      const orgs = docs.map((doc) => {
        const docData = doc.data();
        return {
          name: docData.fullName as string,
          orgId: doc.id,
          bio: docData.bio as string,
          selected: false,
        };
      });
      setSuggestedOrgs(orgs);
      setLoadingOrgs(false);
    }
    runAsync();
  }, [])

  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground items-start w-full">
      <Text className="font-bold text-2xl text-center text-appPrimary mt-6 mb-2 mx-4">Follow some organizations</Text>
      <Text className="text-center text-appPrimary mb-4 mx-4">Here are a few we've picked out for you:</Text>
      {loadingOrgs ?
        <Spinner /> :
        <View className="flex-1 w-full">
          <ScrollView showsVerticalScrollIndicator={false}>
            {suggestedOrgs.map((org, idx) => (
              <TouchableOpacity
                disabled={joiningOrgs}
                key={idx}
                className={`rounded-lg border flex-1 flex-row mx-4 p-2 mb-4 ${org.selected ? "border-appPrimary" : "border-appSecondary"}`}
                onPress={() => {
                  Haptics.selectionAsync();
                  setSuggestedOrgs((curr) => {
                    const currCopy = [...curr];
                    currCopy[idx].selected = !currCopy[idx].selected;
                    return currCopy;
                  });
                }}
              >
                <Image className="w-10 h-10 rounded-full mr-2" source={{ uri: ProfileCache.makePfpUrl(org.orgId) }} />
                <View className="flex-1">
                  <Text className={`font-bold text-lg leading-5 mb-1 ${org.selected ? "text-appPrimary" : "text-appSecondary"}`}>{org.name}</Text>
                  {org.bio &&
                    <Text className={`${org.selected ? "text-appPrimary" : "text-appSecondary"}`}>{org.bio}</Text>
                  }
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      }
      <PossiblyDisabledButton text={suggestedOrgs.every((org) => !org.selected) ? "Skip" : "Follow and Continue"} disabled={loadingOrgs || joiningOrgs} action={async () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
        setJoiningOrgs(true);
        const promises = suggestedOrgs.map((org) => org.selected ? joinLeaveOrg(true, org.orgId) : Promise.resolve());
        await Promise.allSettled(promises);
        router.replace("(onboarding)/userOnboarding2");
      }} />
    </FixedSafeAreaView>
  )
}
export default UserOnboarding1;