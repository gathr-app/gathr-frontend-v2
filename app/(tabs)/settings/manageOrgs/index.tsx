import { View, Text, FlatList, ViewToken, TouchableOpacity } from "react-native";
import React, { useCallback, useEffect, useState } from "react";
import { IgProfileCacheItem } from "@/utils/interfaces";
import { JoinedOrgLoader } from "@/utils/api/org";
import { Spinner } from "@/components/progress";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { useGlobalContext } from "@/app/_layout";
import { Icon } from "@rneui/themed";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { InstagramProfileCache } from "@/utils/cache";
import { joinLeaveOrg } from "@/utils/api/user";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const ManageOrgs = () => {

  const router = useRouter();
  const { user } = useGlobalContext();
  const params = useLocalSearchParams();

  useEffect(() => {
    JoinedOrgLoader.reset();
    loadMoreOrgs();
  }, []);

  const [orgData, setOrgData] = useState<IgProfileCacheItem[]>([]);
  const [isOrgJoinLeaveDisabled, setIsOrgJoinLeaveDisabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const joinLeaveOrgHelper = async (idx: number) => { // join or leave org depending on state
    const setIsOrgJoinedHelper = (isJoining: boolean) => {
      setOrgData((curr) => {
        const currCopy = [...curr];
        currCopy[idx].isMember = !isJoining;
        return currCopy;
      });
    }
    if (idx >= JoinedOrgLoader.orgs.length) return;
    const org = JoinedOrgLoader.orgs[idx]; // the profile cache item
    const orgId = JoinedOrgLoader.orgIds[idx]; // the ig user id
    const isJoining = !org.isMember;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsOrgJoinedHelper(isJoining); // set state pre-emptively assuming API call success
    InstagramProfileCache.cache[orgId].isMember = isJoining; // need to cache this action
    setIsOrgJoinLeaveDisabled(true);
    const isSuccess = await joinLeaveOrg(isJoining, orgId);
    if (isSuccess) {
      setIsOrgJoinLeaveDisabled(false);
      if (!isSuccess) {
        setIsOrgJoinedHelper(!isJoining); // but if failed, fall back
        InstagramProfileCache.cache[orgId].isMember = !isJoining;
      }
    }
  };

  const loadMoreIfLastItemInView = useCallback(({ viewableItems }: { viewableItems: ViewToken<(IgProfileCacheItem)>[] }) => {
    // same concept as feed loader, load more orgs when last one visible
    if (viewableItems.length === 0 || JoinedOrgLoader.orgs.length === 0) return;
    if (viewableItems[viewableItems.length - 1].index === JoinedOrgLoader.orgs.length - 1) loadMoreOrgs();
  }, []);

  const loadMoreOrgs = () => {
    setIsLoading(true);
    JoinedOrgLoader.loadOrgs().then(() => {
      setOrgData(JoinedOrgLoader.orgs);
      setIsLoading(false);
    });
  };

  return (
    <FixedSafeAreaView className="bg-appBackground flex-1">
      <TouchableOpacity className="flex-row mt-6 mb-4 ml-2 items-center" onPress={() => { router.dismiss(); }}>
        <Icon
          className="mr-2"
          color={colors.appPrimary}
          name="arrow-back-ios-new"
          size={20}
          type="material"
        />
        <Text className="font-bold text-2xl text-center text-appPrimary">My Organizations</Text>
      </TouchableOpacity>
      <FlatList
        className="pt-2 px-3"
        showsVerticalScrollIndicator={false}
        data={orgData}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item, index }) =>
          <View className="bg-appBackground2 rounded-lg px-4 py-2 mb-2">
            <View className="flex-row items-center">
              <View className="mr-auto">
                <Text className="text-appPrimary font-bold">{item.name}</Text>
                <Text className="text-appSecondary italic">{item.username}</Text>
              </View>
              <TouchableOpacity disabled={isOrgJoinLeaveDisabled} className={`rounded-lg ${item.isMember ? "bg-appSecondary" : "bg-appForeground"} px-4 py-2`} onPress={() => {
                joinLeaveOrgHelper(index);
              }}>
                <Text className="text-appPrimary font-semibold">{item.isMember ? "Leave" : "Join"}</Text>
              </TouchableOpacity>
            </View>
          </View>
        }
        ListEmptyComponent={
          !isLoading ?
            <Text className="text-appPrimary italic font-light mx-auto my-8">{"You haven't joined any orgs :("}</Text> :
            <View className="mt-6">
              <Spinner />
            </View>
        }
        onViewableItemsChanged={loadMoreIfLastItemInView}
      />
    </FixedSafeAreaView>
  )
}

export default ManageOrgs;