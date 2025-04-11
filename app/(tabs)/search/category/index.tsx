import { View, Text, FlatList, TouchableOpacity } from "react-native";
import React, { useState } from "react";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";

import { getCategoryImage } from "@/utils/helpers";
import { IgProfileCacheItem } from "@/utils/interfaces";
import { SearchManager } from "@/utils/api/search";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;


const Category = () => {
  const router = useRouter();
  const { name, imageUrl } = useLocalSearchParams();

  const [instaProfiles, setInstaProfiles] = useState<{ igId: string; profileCache: IgProfileCacheItem }[]>([]);
  const [loading, setLoading] = useState(true);

  const categoryName = name as string;

  const fetchData = async () => {
    setLoading(true);
    const data = await SearchManager.fetchOrgsByFilter(categoryName);
    setLoading(false);
    setInstaProfiles(data);
  };

  return (
    <View className="flex-1 bg-appBackground">
      <View className="flex-row items-center relative">
        <Image className="w-full h-40" source={getCategoryImage(imageUrl as string)} style={{ justifyContent: "center" }} />
        <View className="w-full h-full absolute bg-black opacity-50" />
        <TouchableOpacity
          className="flex-row items-center absolute p-2 bottom-0"
          onPress={() => { router.dismiss(); }}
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
        showsVerticalScrollIndicator={false}
        data={instaProfiles}
        keyExtractor={(_, index) => index.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity className="flex-1 items-center justify-center border px-4 py-2 max-w-[33.333333%] mb-auto" onPress={() => {
            router.push({
              pathname: "search/orgPage",
              params: {
                filterType: "_org",
                filterKey: item.igId,
                username: item.profileCache.username,
                description: item.profileCache.bio,
                pfpUrl: encodeURI(item.profileCache.profilePicUrl),
                memberCount: item.profileCache.memberCount,
              }
            });
          }}>
            <Image
              source={{ uri: item.profileCache.profilePicUrl }}
              className="w-24 h-24 rounded-xl border border-appBackground2"
            />
            <Text className="text-center text-xs mt-2 font-semibold text-appPrimary">{item.profileCache.name}</Text>
          </TouchableOpacity>
        )}
        numColumns={3}
        contentContainerStyle={{ paddingBottom: 16, paddingTop: 12 }}
        onEndReached={fetchData}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={loading ? undefined : <Text className="text-appPrimary italic text-sm m-auto">There's nothing here :(</Text>}
      />
    </View>
  )
}

export default Category;