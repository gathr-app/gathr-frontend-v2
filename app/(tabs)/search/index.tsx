import { View, Text, FlatList, TouchableOpacity, BackHandler, TextInput, Keyboard } from "react-native";
import React, { useState, useRef, useEffect, useMemo } from "react";
import { Icon, SearchBar } from "@rneui/themed";
import { Image } from "expo-image";
import Animated, { FadeIn, FadeOut } from "react-native-reanimated";
import { displayCategories } from "@/utils/constants";
import { useRouter } from "expo-router";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { getCategoryImage } from "@/utils/helpers";
import { SearchManager } from "@/utils/api/search";
import { IgProfileCacheItem } from "@/utils/interfaces";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// blank search query, or no results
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

// Main search view with category list, on which actual search results view is superimposed absolutely
// for fade animation purposes
const SearchRoot: React.FC<{ onSearchPress: () => void }> = ({ onSearchPress }) => {
  const router = useRouter();
  return (
    <FixedSafeAreaView disableBottomSafeArea className="flex-1 relative items-left justify-center bg-appBackground">
      <>
        <Text className="ml-2 mt-2 font-bold text-3xl text-appPrimary">Search</Text>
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
                    params: { name: item.name, imageUrl: item.fileName },
                  })
                }
              >
                <View className="relative flex-1 h-28 w-28 rounded-lg overflow-hidden">
                  <Image
                    source={getCategoryImage(item.fileName)}
                    className="h-full w-full"
                  />
                  <View className="absolute top-0 left-0 w-full h-full bg-black opacity-40" />
                </View>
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

// When fake search bar clicked, focus the real one on this view
const SearchFocused: React.FC<{ isFocused: boolean, setIsFocused: React.Dispatch<React.SetStateAction<boolean>> }> = ({ isFocused, setIsFocused }) => {

  const searchBarRef = useRef<TextInput>(null); // automatically focuses the actual search bar
  const [searchQuery, setSearchQuery] = useState(""); // state to store the value of search 
  const [searchResults, setSearchResults] = useState<{ igId: string, profileCache: IgProfileCacheItem }[] | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (isFocused) {
      searchBarRef.current?.focus(); // focus on mount
    } else {
      setSearchQuery(""); // reset search query on dismiss
      setSearchResults(null); // Clear results when search is closed
    }
  }, [isFocused]);

  useEffect(() => { // fetch org list when search query changes
    if (searchQuery) {
      SearchManager.fetchOrgsByQuery(searchQuery).then((results) => {
        setSearchResults(results);
      });
    } else {
      setSearchResults(null);
    }
  }, [searchQuery])


  return (
    <Animated.View
      className="w-screen h-screen absolute left-0 top-0 bg-appBackground z-10"
      key="searchMode"
      entering={FadeIn.duration(200)}
      exiting={FadeOut.duration(200)}
    >
      <FixedSafeAreaView disableBottomSafeArea className="flex-1">
        <View className="flex-row items-center mt-2 px-3 mb-2 gap-2">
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
          // onBlur={() => setIsFocused(false)}
          />
          <TouchableOpacity
            className="h-10 justify-center"
            onPress={() => { setIsFocused(false); }}
          >
            <Text className="text-appPrimary text-sm">Cancel</Text>
          </TouchableOpacity>
        </View>
        {searchQuery ? (
          searchResults && searchResults.length > 0 ? (
            <FlatList
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              data={searchResults}
              keyExtractor={(item) => item.igId}
              renderItem={({ item }) => {
                return (
                  <TouchableOpacity
                    className="mx-2"
                    onPress={() => {
                      Keyboard.dismiss();
                      router.push({
                        pathname: "/search/orgPage",
                        params: {
                          filterType: "_org",
                          filterKey: item.igId,
                          username: item.profileCache.username,
                          description: item.profileCache.bio,
                          pfpUrl: encodeURI(item.profileCache.profilePicUrl),
                          memberCount: item.profileCache.memberCount,
                        }
                      });
                    }}
                  >
                    <View className="flex-row items-center my-3 mx-2">
                      <Image
                        source={{ uri: item.profileCache.profilePicUrl }}
                        className="w-10 h-10 rounded-full"
                      />
                      <Text className="ml-2 text-appPrimary">{item.profileCache.name}</Text>
                    </View>
                    <View className="h-[1] bg-appBackground2" />
                  </TouchableOpacity>
                )
              }}
            />
          ) : (
            <EmptySearch text1="No Results Found" text2="Try searching something else" />
          )
        ) : (
          <EmptySearch text1="Let's Gathr" text2="Search student organizations" />
        )}
      </FixedSafeAreaView>
    </Animated.View>
  );
}

const Search = () => {

  const [isFocused, setIsFocused] = useState(false); // state to determine if search bar is focused

  const handleBackPress = () => { // handles search cancel and navigates to search root
    if (isFocused) {
      setIsFocused(false);
      return true;
    }
    return false;
  };

  useEffect(() => {
    // on search root view mount, we need to retrieve the list of all organizations
    // as firebase does not support full text search
    SearchManager.preloadOrgNames();
    BackHandler.addEventListener("hardwareBackPress", handleBackPress); // android hardware back button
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