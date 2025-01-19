import { View, Text, FlatList, TouchableOpacity, ImageBackground } from "react-native";
import React, { useState } from "react";
import { Icon, SearchBar } from "@rneui/themed";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
import { escapeCategories } from "@/utils/constants";


const Search = () => {

  const [searchQuery, setSearchQuery] = useState("");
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
        data={escapeCategories}
        keyExtractor={(item) => item.id.toString()}
        renderItem={({ item }) => (
          <TouchableOpacity className="flex-1 m-2 justify-between border h-28 flex-row">
            <ImageBackground
              source={item.imageUrl}
              className="flex-1"
              imageStyle = {{borderRadius: 10}}
              >
            </ImageBackground>
            <Text className="font-bold text-xl text-left p-2 text-appPrimary absolute bottom-0">{item.name}</Text>
          </TouchableOpacity>
        )}
        numColumns={2}
      />
    </FixedSafeAreaView>
  )
}

export default Search