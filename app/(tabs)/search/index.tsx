import { View, Text, FlatList, TouchableOpacity, ImageBackground, BackHandler, TextInput } from "react-native";
import React, { useState, useRef, useEffect, useMemo, memo } from "react";
import { Icon, SearchBar } from "@rneui/themed";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
import { displayCategories } from "@/utils/constants";
import { useRouter, useLocalSearchParams } from "expo-router";
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Image } from "expo-image";
import { getCategoryImage } from "@/utils/helpers";
import { SearchManager } from "@/utils/api/search";

const EmptySearch: React.FC<{ text1: string, text2: string }> = ({ text1, text2 }) => (
  <View className="mt-7">
    <Text className="font-semibold text-xl text-appPrimary text-center">
      {text1}
    </Text>
    <Text className="text-sm text-appSecondary text-center italic">
      {text2}
    </Text>
  </View>
);

const SearchRoot: React.FC<{ onSearchPress: () => void }> = ({ onSearchPress }) => {
  const router = useRouter();
  return (
    <FixedSafeAreaView disableBottomSafeArea className="flex-1 relative items-left justify-center bg-appBackground">
      <>
        <Text className="ml-2 mt-4 font-bold text-3xl text-appPrimary">Search</Text>
        <View className="flex-1">
          <TouchableOpacity
            className="bg-appPrimary flex-row rounded-xl h-10 items-center mt-2 flex-grow mx-2"
            onPress={onSearchPress}
          >
            <Icon
              className="ml-2"
              size={25}
              name="search"
              color={colors.appSecondary}
              type="material"
            />
            <Text className="text-appSecondary text-lg ml-2">Find your community</Text>
          </TouchableOpacity>

          <Text className="mt-3 ml-2 font-bold text-left text-xl text-appPrimary">
            Browse Categories
          </Text>
          <FlatList
            showsVerticalScrollIndicator={false}
            data={displayCategories}
            keyExtractor={(item) => item.id.toString()}
            renderItem={({ item }) => (
              <TouchableOpacity
                className="flex-1 m-2 border h-28 flex-row"
                onPress={() =>
                  router.push({
                    pathname: "search/category",
                    params: { name: item.name, imageUrl: getCategoryImage(item.fileName) },
                  })
                }
              >
                <Image
                  source={getCategoryImage(item.fileName)}
                  className="flex-1 h-28 w-28 rounded-lg"
                />
                <Text className="font-bold text-xl text-left p-2 text-appPrimary absolute bottom-0">
                  {item.name}
                </Text>
              </TouchableOpacity>
            )}
            numColumns={2}
          />
        </View>
      </>
    </FixedSafeAreaView>
  )
};

const SearchFocused: React.FC<{ isFocused: boolean, setIsFocused: React.Dispatch<React.SetStateAction<boolean>> }> = ({ isFocused, setIsFocused }) => {

  const searchBarRef = useRef<TextInput>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  useEffect(() => {
    if (isFocused) {
      searchBarRef.current?.focus();
    } else {
      setSearchQuery("");
    }
  }, [isFocused]);

  useEffect(() => {
    if (!searchQuery) return;
    SearchManager.fetchOrgs(searchQuery).then((searchResult) => {
      if (searchResult === null) return;
      console.log(searchResult)
    });
  }, [searchQuery])

  const filteredCategories = useMemo(() => displayCategories.filter((category) =>
    category.name.toLowerCase().includes(searchQuery.toLowerCase())
  ), [searchQuery]);

  return (
    <Animated.View
      className="w-screen h-screen absolute left-0 top-0 bg-appBackground z-10"
      key="searchMode"
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
    >
      <FixedSafeAreaView disableBottomSafeArea className="flex-1">
        <View className="flex-row items-center mt-2 px-3 gap-2">
          <SearchBar
            ref={searchBarRef}
            autoCapitalize="none"
            autoCorrect={false}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Find your community"
            containerStyle={{
              flex: 1,
              backgroundColor: colors.appBackground,
              padding: 0
            }}
            inputContainerStyle={{
              backgroundColor: colors.appBackground2,
              height: 40,
              top: 0,
            }}
            searchIcon={{ color: colors.appSecondary }}
            clearIcon={{ color: colors.appSecondary }}
            style={{ color: colors.appPrimary }}
            placeholderTextColor={colors.appSecondary}
            round
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
          />
          <TouchableOpacity
            className="h-10 justify-center"
            onPress={() => { setIsFocused(false); }}
          >
            <Text className="text-appPrimary text-sm">Cancel</Text>
          </TouchableOpacity>
        </View>
        {searchQuery ? (
          filteredCategories.length > 0 ? (
            <FlatList
              showsVerticalScrollIndicator={false}
              data={filteredCategories}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  className="flex-row items-center p-3 border-b"
                  onPress={() =>
                    router.push({
                      pathname: "search/category",
                      params: { name: item.name, imageUrl: getCategoryImage(item.fileName) },
                    })
                  }
                >
                  <Image
                    source={getCategoryImage(item.fileName)}
                    className="w-10 h-10 rounded-full"
                  />
                  <Text className="ml-2 text-lg text-appPrimary">{item.name}</Text>
                </TouchableOpacity>
              )}
            />
          ) : (
            <EmptySearch text1="No Results Found" text2="Try searching something else" />
          )
        ) : (
          <EmptySearch text1="Join Where You Fit" text2="Find student organizations on Gathr" />
        )}
      </FixedSafeAreaView>
    </Animated.View>
  );
}

const Search = () => {

  const [isFocused, setIsFocused] = useState(false);

  const handleBackPress = () => {
    if (isFocused) {
      setIsFocused(false);
      return true;
    }
    return false;
  };

  useEffect(() => {
    SearchManager.preloadOrgNames();
    BackHandler.addEventListener("hardwareBackPress", handleBackPress);
    return () => {
      BackHandler.removeEventListener("hardwareBackPress", handleBackPress);
    };
  }, []);

  return (
    <>
      <SearchRoot onSearchPress={() => { setIsFocused(true); }} />
      {isFocused &&
        <SearchFocused isFocused={isFocused} setIsFocused={setIsFocused} />
      }
    </>
  );

}

export default Search;