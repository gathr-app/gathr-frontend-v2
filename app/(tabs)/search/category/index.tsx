import { View, Text, FlatList, TouchableOpacity, Alert } from "react-native";
import React, { useState, useEffect, use } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";

import { getCategoryImage } from "@/utils/helpers";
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
  const [loading, setLoading] = useState(true);

  const categoryName = name as string;

  const fetchData = async () => {
    setLoading(true);
    const data = await SearchManager.fetchOrgsByFilter(categoryName);
    setLoading(false);

    const enriched = data.map((org) => ({
      ...org,
      isMember: user.following.includes(org.orgId),
    }));

    setOrgProfiles(enriched);
  };

  const toggleJoin = async (orgId: string, isCurrentlyMember: boolean) => {
    const newState = !isCurrentlyMember;
    
    setOrgProfiles((prev) =>
      prev.map((o) =>
        o.orgId === orgId ? { ...o, isMember: newState } : o
      )
    );
  
    setUser((prev) => ({
      ...prev,
      following: newState
        ? [...prev.following, orgId]
        : prev.following.filter((id) => id !== orgId),
    }));
  
    const success = await joinLeaveOrg(newState, orgId);
  
    if (!success) {
      setOrgProfiles((prev) =>
        prev.map((o) =>
          o.orgId === orgId ? { ...o, isMember: isCurrentlyMember } : o
        )
      );
      setUser((prev) => ({
        ...prev,
        following: isCurrentlyMember
          ? [...prev.following, orgId]
          : prev.following.filter((id) => id !== orgId),
      }));
    } else {
      if (ProfileCache.cache[orgId]) {
        ProfileCache.cache[orgId].isMember = newState;
        ProfileCache.cache[orgId].memberCount += newState ? 1 : -1;
      }
    }
  };

  useEffect(() => {
    setOrgProfiles((prev) =>
      prev.map((org) => ({
        ...org,
        isMember: user.following.includes(org.orgId),
      }))
    );
  }, [user.following]);
  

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
            onPress={() =>
              router.push({
                pathname: "search/orgPage",
                params: {
                  filterType: "_org",
                  filterKey: item.orgId,
                  shortName: item.profileCache.shortName,
                  description: item.profileCache.bio,
                  pfpUrl: encodeURI(item.profileCache.profilePicUrl),
                  memberCount: item.profileCache.memberCount,
                },
              })
            }
            className="flex-row items-center bg-appBackground2 rounded-2xl p-3 shadow-sm shadow-black/10"
            activeOpacity={0.85}
          >
            <Image
              source={{ uri: item.profileCache.profilePicUrl }}
              className="w-16 h-16 rounded-xl border border-appBackground2"
            />

            <View className="ml-4 flex-1 pr-2">
              <Text className="text-appPrimary text-base font-semibold" numberOfLines={1}>
                {item.profileCache.fullName}
              </Text>
              {item.profileCache.bio ? (
                <Text className="text-gray-400 text-xs mt-1" numberOfLines={2}>
                  {item.profileCache.bio}
                </Text>
              ) : (
                <Text className="text-gray-500 text-xs italic mt-1">
                  No description available
                </Text>
              )}
              {item.profileCache.memberCount !== undefined && (
                <Text className="text-[11px] text-gray-500 mt-1">
                  {item.profileCache.memberCount} members
                </Text>
              )}
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              className={`flex-row items-center px-3 py-1.5 rounded-full ${item.isMember
                ? "bg-appForeground/10 border border-appForeground/20"
                : "bg-appPrimary/10 border border-appPrimary/20"
                }`}
                onPress={() => toggleJoin(item.orgId, item.isMember)}
            >
              <MaterialIcons
                name={item.isMember ? "check-circle" : "add-circle-outline"}
                size={18}
                color={item.isMember ? colors.appForeground : colors.appPrimary}
              />
              <Text
                className={`ml-1 text-xs font-semibold ${item.isMember ? "text-appForeground" : "text-appPrimary"
                  }`}
              >
                {item.isMember ? "Joined" : "Join"}
              </Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}

        ListEmptyComponent={loading ? undefined : <Text className="text-appPrimary italic text-sm m-auto">There's nothing here :(</Text>}
      />
    </View>
  );
};

export default Category;