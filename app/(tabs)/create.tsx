import { View, Text, useWindowDimensions, TouchableOpacity, RefreshControl } from "react-native"
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { Image } from "expo-image";
import auth from "@react-native-firebase/auth";
import { useRouter } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { Icon } from "@rneui/themed";
import { ScrollView } from "react-native-gesture-handler";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { IgGathrPostData } from "@/utils/interfaces";
import { BasicHeader } from "@/components/header";
import InstagramSignIn from "@/components/buttons/InstagramSignIn";
import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { IgPostLoader, unlinkInstagram } from "@/utils/api/instagram";
import { Spinner } from "@/components/progress";
import InstagramPost from "@/components/instagram";
import { setUserFromAuthUser } from "@/utils/user";
import { backgroundToActiveOrUnknown, showAlert, showTutorialMessage } from "@/utils/helpers";
import { InstagramMemberListCache, InstagramProfileCache } from "@/utils/cache";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;
const Create = () => {

  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]); // the 3 images' width together plus 35 padding add up to screen width
  const isFocused = useIsFocused();
  const router = useRouter();
  const { setIsCreateOptionHidden, user, setUser, appStates } = useGlobalContext(); 
  const isReadyFromIgAuth = useRef(false); // whether we should perform some actions on load from ig sign in button

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [igLogoutLoading, setIgLogoutLoading] = useState(false); // show spinner on logout
  const [isIgFetchLoading, setIsIgFetchLoading] = useState(true); // on load more button pressed
  const [isIgLoginLoading, setIsIgLoginLoading] = useState(false); // on IG auth, spinner on button
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh
  const [memberCount, setMemberCount] = useState<number | null>(null);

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
      InstagramMemberListCache.setIgId(user.igUserId); // set credentials this class is used later down the navigation stack
      const profile = await InstagramProfileCache.getProfileById(user.igUserId, true);
      setMemberCount(profile?.memberCount ?? null);
      // if Create view mounts with prior igUserId defined, then the "loadIgPosts" below
      // as well as the "loadIgPosts" in the useEffect below will be called, causing
      // an undesirable duplicate call of "loadIgPosts". Below ref prevents that.
      if (isReadyFromIgAuth.current) {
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
      IgPostLoader.setCredentials(user.igUserId, user.igToken); // redundantly set credentials from useEffect just in case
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
    <View className="bg-appBackground flex-1">
      {igLogoutLoading ?
        <>
          <BasicHeader headerName="Create Post" />
          <Spinner />
        </> : (user.igToken === null || user.igUserId === null) ?
        <>
          <BasicHeader headerName="Create Post" />
          <View className="my-auto" />
          <InstagramSignIn isLoading={isIgLoginLoading} setIsLoading={setIsIgLoginLoading} onBeforeSetUserState={() => {
            setPostData([]);
            isReadyFromIgAuth.current = true;
          }} />
          <View className="w-screen mt-4">
            <Text className="text-xs italic w-4/5 mx-auto text-appSecondary">
              Only student organizations with Instagram Business or Creator accounts can post to Gathr.
            </Text>
            <Text className="text-appSecondary text-xs w-4/5 mx-auto italic mt-1">
              Don't represent a student organization?{" "}
              <Text className="text-appForeground text-xs" onPress={() => {
                if (isIgLoginLoading) { return; }
                setIsCreateOptionHidden(true);
                AsyncStorage.setItem("pref_isCreateOptionHidden", "true");
                router.replace("home");
              }}>
                Hide this tab.{" "}
              </Text>
              You can undo this in Settings.
            </Text>
          </View>
          <View className="my-auto" />
        </> :
        <>
          <FixedSafeAreaView className="z-10 bg-appBackground2" disableBottomSafeArea>
            <View className="flex-row items-center justify-center px-3 w-screen pb-3">
              {user.igPictureUrl &&
                <Image className="rounded-full mr-4" source={{ uri: user.igPictureUrl }} style={{width: 60, height: 60}} />
              }
              <View className="flex-1 gap-1">
                <Text className="text-appPrimary font-semibold">{user.igUsername}</Text>
                {memberCount !== null &&
                  <Text
                    className="text-appForeground italic"
                    onPress={() => {
                      router.push("viewMemberList");
                    }}
                  >{`${memberCount} member${memberCount === 1 ? "" : "s"}`}</Text>
                }
              </View>
              <TouchableOpacity
                className="pl-4 pr-1"
                onPress={() => {
                  const runAsync = async () => {                    
                    const authUser = auth().currentUser;
                    if (authUser === null) { return; }
                    setIgLogoutLoading(true);
                    await unlinkInstagram(authUser); // removes auth token custom claims on server
                    await setUserFromAuthUser(authUser, setUser); // remove token from global user
                    setIgLogoutLoading(false);
                  };
                  runAsync();
                }}
              >
                <Icon
                  color={colors.appPrimary}
                  name="logout"
                  size={25}
                  type="material"
                />
              </TouchableOpacity>
            </View>
          </FixedSafeAreaView>{/* Didn't realize FlatList had columns prop lol, so columns implemented manually */}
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
        </>
      }
    </View>
  )
}

export default Create;