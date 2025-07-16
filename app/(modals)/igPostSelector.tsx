import { useGlobalContext } from "@/app/_layout";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {  RefreshControl, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import InstagramPost from "@/components/instagram";
import { Spinner } from "@/components/progress";
import { IgPostLoader } from "@/utils/api/instagram";
import { IgGathrPostData } from "@/utils/interfaces";
const IgPostSelectorView = () => {

  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]); // the 3 images' width together plus 35 padding add up to screen width
  const isFocused = useIsFocused();
  const router = useRouter();
  const { user, appStates } = useGlobalContext();

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [isIgFetchLoading, setIsIgFetchLoading] = useState(true); // on load more button pressed
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh

  const loadIgPosts = async () => { // load and set state
    setIsIgFetchLoading(true);
    await IgPostLoader.getPosts();
    setPostData(IgPostLoader.postData);
    setIsIgFetchLoading(false);
  };

  useEffect(() => {
    const runAsync = async () => {
      if (user.igUserId === null || user.igToken === null) return;
      IgPostLoader.setCredentials(user.igUserId, user.igToken);
      IgPostLoader.resetPosts();
    };
    runAsync();
  }, [user.igUserId]);

  return (
    <ScrollView
      contentContainerStyle={{paddingBottom: 160}} // quirk with pager view
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={isPullRefreshing}
          onRefresh={() => {
            setIsPullRefreshing(true);
            setPostData([]);
            IgPostLoader.resetPosts();
            loadIgPosts().then(() => {
              setIsPullRefreshing(false);
              setPostData(IgPostLoader.postData);
            });
          }} 
        />
      }
    >
      <View className="flex-row flex-wrap py-1 px-2 justify-between">
        {
          postData.map((post, idx) => <InstagramPost key={idx} post={post} imgSize={imgSize} isDisabled={isIgFetchLoading} />)
        }
        {postData.length % 3 === 1 &&
          <>
            <View style={{ width: imgSize }} />
            <View style={{ width: imgSize }} />
          </>
        }
        {postData.length % 3 === 2 &&
          <View style={{ width: imgSize }} />
        }
      </View>
      {isIgFetchLoading && !isPullRefreshing &&
        <View className="h-10 mb-2">
          <Spinner />
        </View>
      }
      {!isIgFetchLoading && !IgPostLoader.noMoreLeft &&
        <TouchableOpacity
          onPress={() => { loadIgPosts(); }}
          className="h-10 bg-appForeground rounded-md items-center mx-2 mb-2"
        >
          <Text className="text-appPrimary m-auto">Load More</Text>
        </TouchableOpacity>
      }
    </ScrollView>
  )
}

export default IgPostSelectorView;