import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { RefreshControl, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";

import InstagramPost from "@/components/instagram";
import { Spinner } from "@/components/progress";
import { IgPostLoader } from "@/utils/api/instagram";
import { InstagramMemberListCache, InstagramProfileCache } from "@/utils/cache";
import { backgroundToActiveOrUnknown, showTutorialMessage } from "@/utils/helpers";
import { IgGathrPostData } from "@/utils/interfaces";
import { FormResponseHandler } from "@/utils/api/org";

const CreateTab: React.FC<{
  postData: IgGathrPostData[],
  setPostData: React.Dispatch<React.SetStateAction<IgGathrPostData[]>>,
  setMemberCount: React.Dispatch<React.SetStateAction<number | null>>,
  isReadyFromIgAuth: boolean,
}> = ({ postData, setPostData, setMemberCount, isReadyFromIgAuth }) => {

  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]); // the 3 images' width together plus 35 padding add up to screen width
  const isFocused = useIsFocused();
  const router = useRouter();
  const { user, appStates } = useGlobalContext();

  const [isIgFetchLoading, setIsIgFetchLoading] = useState(true); // on load more button pressed
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh

  const loadIgPosts = async (alterState: boolean = true) => { // load and set state (there is one case where we don't want to alter state though)
    alterState && setIsIgFetchLoading(true);
    await IgPostLoader.getPosts();
    setPostData(IgPostLoader.postData);
    alterState && setIsIgFetchLoading(false);
    showTutorialMessage("firstCreateLoad", "People who join your organization on Gathr will receive notifications whenever you create, update, or cancel an event. Additionally, people who RSVP to an event will receive automatic calendar reminders to attend.", "Create an Event!");
  };

  useEffect(() => {
    const runAsync = async () => {
      if (user.igUserId === null || user.igToken === null) return;
      IgPostLoader.setCredentials(user.igUserId, user.igToken);
      FormResponseHandler.setCredentials(user.igUserId);
      InstagramMemberListCache.setCredentials(user.igUserId); // set credentials this class is used later down the navigation stack
      const profile = await InstagramProfileCache.getProfileById(user.igUserId, true);
      setMemberCount(profile?.memberCount ?? null);
      // if Create view mounts with prior igUserId defined, then the "loadIgPosts" below
      // as well as the "loadIgPosts" in the useEffect below will be called, causing
      // an undesirable duplicate call of "loadIgPosts". Below ref prevents that.
      if (isReadyFromIgAuth) {
        if (!profile) return;
        if (profile.tags.length === 0) {
          router.push("orgOnboarding"); // need to onboard org if profile not set up
        }
        IgPostLoader.resetPosts();
        await loadIgPosts(); // load posts on auth success
      }
    };
    runAsync();
  }, [user.igUserId]);

  useEffect(() => { // on view focus 1 of 3 things may happen
    if (!isFocused) return;
    if (!backgroundToActiveOrUnknown(appStates)) return; // focus state does not fire when already on this view which breaks push notif flow, so use app state
    if (GlobalData.writePostFlag) { // on create post view dismiss, we need to show an alert
      setPostData(IgPostLoader.postData);
      // Below is removed and replaced with the onMessage handler in root _layout
      // let message;
      // if (GlobalData.writePostFlag === "delete") {
      //   message = "Event successfully canceled";
      // } else if (GlobalData.writePostFlag === "create") {
      //   message = "Event successfully created";
      // } else {
      //   message = "Event successfully updated";
      // }
      // showAlert(message, "success");
      GlobalData.writePostFlag = null;
      setTimeout(() => {
        showTutorialMessage("firstPostCreate", "You can click the event again to update, cancel, or view RSVP data.");
      }, 2000);
    } else if (GlobalData.notifPressCode !== null) { // else if opening from notification create post
      if (user.igUserId === null || user.igToken === null) return;
      setIsIgFetchLoading(true);
      Promise.all([
        IgPostLoader.getOnePost(GlobalData.notifPressCode),
        loadIgPosts(false), // we don't want to set loading state here as it is being set above and below
      ]).then(([postItem, _]) => {
        GlobalData.notifPressCode = null;
        setIsIgFetchLoading(false);
        if (postItem === null) return; // the post was already posted before clicking the notification
        GlobalData.postData = postItem;
        router.push("createPostFromIg");
      });
    } else if (IgPostLoader.postData.length === 0) { // else if focusing from tab navigation load initial posts
      if (user.igUserId === null || user.igToken === null) return;
      loadIgPosts();
    } else { // else reset flags
      GlobalData.writePostFlag = null;
      GlobalData.notifPressCode = null;
    }
  }, [isFocused, appStates, GlobalData.notifPressCode]);

  return (
    <ScrollView showsVerticalScrollIndicator={false} refreshControl={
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
    }>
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

export default CreateTab;