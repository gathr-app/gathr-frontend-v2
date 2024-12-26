import { View, Text, FlatList } from "react-native";
import React, { useState } from "react";
import { Icon, SearchBar } from "@rneui/themed";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const Search = () => {

  const [searchQuery, setSearchQuery] = useState("");
  const data = [
    {
      id: 1,
      title: "Culture",
      color: "yellowgreen",
      icon: "groups",
      iconColor: "#5c7b1e"
    },
    {
      id: 2,
      title: "Engineering",
      color: "mediumorchid",
      icon: "engineering",
      iconColor: "#681f7a"
    },
    {
      id: 3,
      title: "Art",
      color: "red",
      icon: "architecture",
      iconColor: "#990000"
    },
    {
      id: 4,
      title: "Music",
      color: "darkred",
      icon: "headphones",
      iconColor: "#660000"
    },
    {
      id: 5,
      title: "Film",
      color: "mediumblue",
      icon: "videocam",
      iconColor: "#b3b3ff"
    },
    {
      id: 6,
      title: "Sports",
      color: "limegreen",
      icon: "sports",
      iconColor: "#1e7b1e"
    },
  ];
  return (
    <FixedSafeAreaView className="flex-1 items-left justify-center bg-appBackground">
      <Text className="ml-2 mt-4 font-bold text-3xl text-appPrimary">Search</Text>
      <View>
        <SearchBar
          autoCapitalize="none"
          autoCorrect={false}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Find your community"
          containerStyle={{ backgroundColor: colors.appBackground }}
          inputContainerStyle={{
            backgroundColor: colors.appBackground2,
            height: 40
          }}
          style={{ color: colors.appPrimary }}
          placeholderTextColor={colors.appSecondary}
          
          round
        />
        <Text className="mt-3 font-bold text-left text-xl p-2 text-appPrimary">Browse Categories</Text>
      </View>

      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View className="flex-1 m-2 justify-between border rounded-2xl h-28 flex-row" style={{ backgroundColor: item.color }}>
            <Text className="font-bold text-xl text-left p-2 text-appPrimary">{item.title}</Text>
            <Icon
              color={item.iconColor}
              name={item.icon}
              size={70}
              type="material"
              className="h-20 absolute overflow-hidden right-0"
            />
          </View>
        )}
        numColumns={2}
      />
    </FixedSafeAreaView>
  )
}

export default Search