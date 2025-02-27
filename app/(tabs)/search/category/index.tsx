import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from "react-native";
import React, { useState, useEffect } from "react";
import { Icon } from "@rneui/themed";
import { Image, ImageRef } from "expo-image";
import { useRouter, useLocalSearchParams } from "expo-router";

import { getCategoryImage } from "@/utils/helpers";
import { IgProfileCacheItem } from "@/utils/interfaces";
import { SearchManager } from "@/utils/api/search";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;


const data = [
    {
        username: "ufexpressionmedia",
        profilePic: "https://randomuser.me/api/portraits/women/10.jpg",
    },
    {
        username: "urban_nomad23",
        profilePic: "https://randomuser.me/api/portraits/men/22.jpg",
    },
    {
        username: "fitness_fanatic",
        profilePic: "https://randomuser.me/api/portraits/women/33.jpg",
    },
    {
        username: "tech_guru88",
        profilePic: "https://randomuser.me/api/portraits/men/44.jpg",
    },
    {
        username: "foodie_diaries",
        profilePic: "https://randomuser.me/api/portraits/women/55.jpg",
    },
    {
        username: "traveller_tom",
        profilePic: "https://randomuser.me/api/portraits/men/66.jpg",
    },
    {
        username: "pet_paradise",
        profilePic: "https://randomuser.me/api/portraits/women/77.jpg",
    },
    {
        username: "artistic_soul",
        profilePic: "https://randomuser.me/api/portraits/men/88.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
    {
        username: "adventure_addict",
        profilePic: "https://randomuser.me/api/portraits/women/99.jpg",
    },
];


const Category = () => {
    const router = useRouter();
    const { name, imageUrl } = useLocalSearchParams();

    const [instaProfiles, setInstaProfiles] = useState<{ igId: string; profileCache: IgProfileCacheItem }[]>([]);
    const [loading, setLoading] = useState(false);
    const [noMoreLeft, setNoMoreLeft] = useState(false);

    const categoryName = Array.isArray(name) ? name[0] : name;

    useEffect(() => {
        fetchData();
    }, [categoryName]);

    const fetchData = async () => {
        if (loading || noMoreLeft) return;

        setLoading(true);
        try {
            const data = await SearchManager.fetchOrgsByFilter(categoryName);
            if (data.length === 0) {
                setNoMoreLeft(true);
            } else {
                setInstaProfiles((prev) => [...prev, ...data]);
            }
        } catch (error) {
            console.error("Error fetching orgs:", error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <View className="flex-1 bg-black">
            <View className="flex-row items-center relative">
                <Image className="w-full h-40" source={getCategoryImage(imageUrl as string)} style={{ justifyContent: "center" }} />
                <View className="w-full h-full absolute bg-black opacity-50" />
                <View className="flex-row items-center absolute p-2 bottom-0">
                    <Icon
                        color={colors.appPrimary}
                        name="arrow-back-ios-new"
                        size={25}
                        type="material"
                        onPress={() => router.back()}
                    />
                    <Text className="font-bold text-4xl ml-2 text-appPrimary">{name}</Text>
                </View>
            </View>

            <View className="flex-1 mt-8">
                <FlatList
                    data={instaProfiles}
                    keyExtractor={(item, index) => index.toString()}
                    renderItem={({ item }) => (
                        <TouchableOpacity className="flex-1 items-start justify-center p-4">
                            <Image
                                source={{ uri: item.profileCache.profilePicUrl }}
                                className="w-24 h-24 rounded-xl"
                            />
                            <Text className="text-center text-xs mt-2 font-semibold text-appPrimary">{item.profileCache.username}</Text>
                        </TouchableOpacity>
                    )}
                    numColumns={3}
                    contentContainerStyle={{ paddingBottom: 16 }}
                    onEndReached={fetchData}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={loading ? <ActivityIndicator size="large" color={colors.appPrimary} /> : null}
                />
            </View>
        </View>
    )
}

export default Category;