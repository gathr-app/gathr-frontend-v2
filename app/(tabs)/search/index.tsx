import { View, Text, FlatList, TouchableOpacity, ImageBackground, BackHandler } from "react-native";
import React, { useState, useRef, useEffect } from "react";
import { Icon, SearchBar } from "@rneui/themed";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
import { escapeCategories } from "@/utils/constants";
import { useRouter, useLocalSearchParams } from "expo-router";


const Search = () => {

  const [searchQuery, setSearchQuery] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const searchBarRef = useRef(null);
  const router = useRouter();

  const handleBackPress = () => {
    if (isFocused) {
      setIsFocused(false);
      return true;
    }
    return false;
  };

  useEffect(() => {
    BackHandler.addEventListener("hardwareBackPress", handleBackPress);

    if (!isFocused) {
      setSearchQuery("");
    }

    return () => {
      BackHandler.removeEventListener("hardwareBackPress", handleBackPress);
    };
  }, [isFocused]);

  const handleSearchButtonPress = () => {
    setIsFocused(true);
    setTimeout(() => {
      if (searchBarRef.current) {
        searchBarRef.current.focus();
      }
    }, 100);
  };

  const handleSearchQueryChange = (query) => {
    setSearchQuery(query);
  };

  const filteredCategories = escapeCategories.filter((category) =>
    category.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <FixedSafeAreaView className="flex-1 items-left justify-center bg-appBackground">
      {isFocused ? (
        <View className="flex-1">
          <View className="flex-row items-center">
            <Icon
              color={colors.appPrimary}
              name="arrow-back-ios-new"
              size={25}
              type="material"
              onPress={() => setIsFocused(false)}
              containerStyle={{ marginRight: 5, marginLeft: 5 }}
            />
            <SearchBar
              ref={searchBarRef}
              autoCapitalize="none"
              autoCorrect={false}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Find your community"
              containerStyle={{ flex: 1, backgroundColor: colors.appBackground }}
              inputContainerStyle={{
                backgroundColor: colors.appBackground2,
                height: 40,
                top: 0,
              }}
              style={{ color: colors.appPrimary }}
              placeholderTextColor={colors.appSecondary}
              round
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
            />
          </View>
          {searchQuery ? (
            filteredCategories.length > 0 ? (
              <FlatList
                data={filteredCategories}
                keyExtractor={(item) => item.id.toString()}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    className="flex-row items-center p-3 border-b"
                    onPress={() =>
                      router.push({
                        pathname: "search/category",
                        params: { name: item.name, imageUrl: item.imageUrl },
                      })
                    }
                  >
                    <ImageBackground
                      source={item.imageUrl}
                      className="w-10 h-10 rounded-full"
                      imageStyle={{ borderRadius: 50 }}
                    />
                    <Text className="ml-2 text-lg text-appPrimary">{item.name}</Text>
                  </TouchableOpacity>
                )}
              />
            ) : (
              <View className="mt-4">
                <Text className="mt-3 font-bold text-xl p-2 text-appPrimary text-center">
                  No results found
                </Text>
                <Text className="text-sm text-appSecondary text-center">
                  Try searching for something else.
                </Text>
              </View>
            )
          ) : (
            <View className="mt-4">
              <Text className="mt-3 font-bold text-xl p-2 text-appPrimary text-center">
                Join where you fit
              </Text>
              <Text className="text-sm text-appSecondary text-center">
                Search for clubs, organisations, and more.
              </Text>
            </View>
          )}
        </View>
      ) : (
        <>
          <Text className="ml-2 mt-4 font-bold text-3xl text-appPrimary">Search</Text>
          <View className="flex-1">
            <TouchableOpacity
              className="bg-appPrimary flex-row rounded-lg h-10 justify-left items-center mt-2 self-center w-[95%]"
              onPress={handleSearchButtonPress}
            >
              <Icon
                size={30}
                name="search"
                color={colors.appPrimary}
                type="material"
                iconStyle={{ color: colors.appSecondary }}
              />
              <Text className="text-appSecondary text-lg pl-2">Find your community</Text>
            </TouchableOpacity>

            <Text className="mt-3 font-bold text-left text-xl p-2 text-appPrimary">
              Browse Categories
            </Text>

            <FlatList
              data={escapeCategories}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => (
                <TouchableOpacity
                  className="flex-1 m-2 justify-between border h-28 flex-row"
                  onPress={() =>
                    router.push({
                      pathname: "search/category",
                      params: { name: item.name, imageUrl: item.imageUrl },
                    })
                  }
                >
                  <ImageBackground
                    source={item.imageUrl}
                    className="flex-1"
                    imageStyle={{ borderRadius: 10 }}
                  ></ImageBackground>
                  <Text className="font-bold text-xl text-left p-2 text-appPrimary absolute bottom-0">
                    {item.name}
                  </Text>
                </TouchableOpacity>
              )}
              numColumns={2}
            />
          </View>
        </>
      )}
    </FixedSafeAreaView>
  );

}

export default Search;