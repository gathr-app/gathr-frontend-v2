import { View, Text, FlatList, TouchableOpacity, Alert } from "react-native";
import React, { useState, useEffect, use } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as Haptics from "expo-haptics";

import { getCategoryImage, requestAllBasePermissions } from "@/utils/helpers";
import { ProfileCacheItem } from "@/utils/interfaces";
import { SearchManager } from "@/utils/api/search";
import colors from "@/colors";
import { GlobalData } from "@/utils/globalData";
import { joinLeaveOrg } from "@/utils/api/user";
import { useGlobalContext } from "@/app/_layout";
import { ProfileCache } from "@/utils/cache";


const Category = () => {
  const router = useRouter();
  const { user, setUser } = useGlobalContext();
  const { name, mediaUrl } = useLocalSearchParams();

  const [orgProfiles, setOrgProfiles] = useState<{ orgId: string; profileCache: ProfileCacheItem; isMember: boolean }[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOrgJoinLeaveDisabled, setIsOrgJoinLeaveDisabled] = useState(false);

  const categoryName = name as string;

  const fetchData = async () => {
    if (loading) return;
    setLoading(true);
    const data = await SearchManager.fetchOrgsByFilter(categoryName);
    setLoading(false);
    const enriched = data.map((org) => ({
      ...org,
      isMember: user.following.includes(org.orgId),
    }));
    setOrgProfiles(enriched);
  };

  const toggleJoin = async (orgId: string, isJoining: boolean) => {    
    const setIsOrgJoinedHelper = (newIsMember: boolean) => {
      setOrgProfiles((prev) =>
        prev.map((o) =>
          o.orgId === orgId ? { ...o, isMember: newIsMember } : o
        )
      );
      setUser((prev) => ({
        ...prev,
        following: newIsMember
          ? [...prev.following, orgId]
          : prev.following.filter((id) => id !== orgId),
      }));
    };
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const granted = await requestAllBasePermissions(true);
    if (!granted) return;
    const memberIncrement = Number(isJoining) * 2 - 1;
    ProfileCache.cache[orgId].isMember = isJoining; // need to cache this action
    ProfileCache.cache[orgId].memberCount += memberIncrement;
    setIsOrgJoinedHelper(isJoining); // set state pre-emptively assuming API call success
    setIsOrgJoinLeaveDisabled(true);
    const isSuccess = await joinLeaveOrg(isJoining, orgId);
    setIsOrgJoinLeaveDisabled(false);
    if (!isSuccess) {
      ProfileCache.cache[orgId].isMember = !isJoining;
      ProfileCache.cache[orgId].memberCount -= memberIncrement;
      setIsOrgJoinedHelper(!isJoining); // but if failed, fall back
    }
  };

  return (
    <View className="flex-1 bg-appBackground">
      <View className="flex-row items-center relative">
        <Image
          className="w-full h-40"
          source={getCategoryImage(mediaUrl as string)}
          style={{ justifyContent: "center" }}
        />
        <View className="w-full h-full absolute bg-black opacity-50" />
        <TouchableOpacity
          className="flex-row items-center absolute p-2 bottom-0"
          onPress={() => router.dismiss()}
        >
          <MaterialIcons
            color={colors.appPrimary}
            name="arrow-back-ios-new"
            size={25}
          />
          <Text className="font-bold text-4xl ml-2 text-appPrimary">{name}</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={orgProfiles}
        keyExtractor={(item) => item.orgId}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingVertical: 8, paddingHorizontal: 16, gap: 10 }}
        onEndReached={fetchData}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => {
              GlobalData.orgProps = {
                filterType: "_org",
                filterKey: item.orgId,
                shortName: item.profileCache.shortName,
                description: item.profileCache.bio,
                pfpUrl: item.profileCache.profilePicUrl,
                memberCount: item.profileCache.memberCount,
              };
              router.push("search/orgPage");
            }}
            className="flex-row items-center bg-appBackground2 rounded-2xl p-3 shadow-sm shadow-black/10"
            activeOpacity={0.7}
          >
            <Image
              source={{ uri: item.profileCache.profilePicUrl }}
              className="w-16 h-16 rounded-xl border border-appBackground2"
            />

            <View className="flex-1 mx-2">
              <Text className="text-appPrimary text-base font-semibold leading-tight" numberOfLines={1}>
                {item.profileCache.fullName}
              </Text>
              {item.profileCache.bio ? (
                <Text className="text-gray-400 text-xs leading-tight" numberOfLines={3}>
                  {item.profileCache.bio}
                </Text>
              ) : (
                <Text className="text-gray-500 text-xs italic leading-tight">
                  No description available
                </Text>
              )}
            </View>

            <TouchableOpacity
              className={`flex-row items-center p-2 rounded-full ${item.isMember
                ? "bg-appForeground/10 border border-appForeground/20"
                : "bg-appPrimary/10 border border-appPrimary/20"
              }`}
              onPress={() => toggleJoin(item.orgId, !item.isMember)}
              disabled={isOrgJoinLeaveDisabled}
            >
              <MaterialIcons
                name={item.isMember ? "check-circle" : "add-circle-outline"}
                size={15}
                color={item.isMember ? colors.appForeground : colors.appPrimary}
              />
              <Text
                className={`ml-1 text-xs font-semibold ${item.isMember ? "text-appForeground" : "text-appPrimary"}`}
              >
                {item.isMember ? "Joined" : "Join"}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        ListEmptyComponent={SearchManager.resultsByFilter[categoryName]?.noMoreLeft ? <Text className="text-appPrimary italic text-sm m-auto">There's nothing here :(</Text> : undefined}
      />
    </View>
  );
};

export default Category;