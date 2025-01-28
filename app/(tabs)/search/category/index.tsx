import { View, Text, FlatList, TouchableOpacity, ImageBackground, ImageSourcePropType, Image } from "react-native";
import React, { useState, useEffect } from "react";
import { Icon } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

import { useRouter, useLocalSearchParams } from "expo-router";
import { useGlobalContext } from "@/app/_layout";
import { getFirestore } from "@react-native-firebase/firestore";

const instaProfiles = [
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
];


const Category = () => {
    const router = useRouter();
    const { name, imageUrl } = useLocalSearchParams();

    return (
        <View className="flex-1 bg-appBackground2">
            <View>
                <ImageBackground className="w-full h-24" source={imageUrl as ImageSourcePropType} style={{ justifyContent: "center" }}>
                    <Icon
                        color={colors.appPrimary}
                        name="arrow-back-ios-new"
                        size={25}
                        type="material"
                        onPress={() => router.back()}
                        containerStyle={{ position: "absolute", zIndex: 10 }}
                    />
                    <Text className="font-bold text-4xl text-center p-2 text-appPrimary bottom-0">{name}</Text>
                </ImageBackground>
            </View>

            <View className="flex-1 mt-8">
                <FlatList
                    data={instaProfiles}
                    keyExtractor={(item, index) => index.toString()}
                    renderItem={({ item }) => (
                        <TouchableOpacity className="flex-1 items-center justify-center p-4">
                            <Image
                                source={{ uri: item.profilePic }}
                                className="w-16 h-16 rounded-full"
                            />
                            <Text className="text-center text-xs mt-2 font-semibold text-appPrimary">{item.username}</Text>
                        </TouchableOpacity>
                    )}
                    numColumns={3}
                    contentContainerStyle={{ paddingBottom: 16 }}
                />
            </View>
        </View>
    )
}

export default Category;