import { useGlobalContext } from "@/app/_layout";
import { GlobalData } from "@/utils/globalData";
import { useIsFocused } from "@react-navigation/native";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, Text, TouchableOpacity, useWindowDimensions, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import auth from "@react-native-firebase/auth";


import CreatorPostPreview from "@/components/creatorPost";
import { Spinner } from "@/components/progress";
import { IgPostLoader } from "@/utils/api/instagram";
import { MemberListCache, ProfileCache } from "@/utils/cache";
import { backgroundToActiveOrUnknown, showAlert, showTutorialMessage } from "@/utils/helpers";
import { IgGathrPostData } from "@/utils/interfaces";
import { CreatedPostLoader, FormResponseHandler } from "@/utils/api/org";
import FloatingButtonSet, { FloatingButtonSetRef } from "@/components/floatingActionButtons";
import { handleInstagramOauth } from "@/utils/api/oauth";
import { setUserFromAuthUser } from "@/utils/user";
import { BasicHeader } from "../header";

const CreateTab: React.FC<{ igLoginLoading: boolean, setIgLoginLoading: React.Dispatch<React.SetStateAction<boolean>> }> = ({ igLoginLoading, setIgLoginLoading }) => {

  const floatingButtonSetRef = useRef<FloatingButtonSetRef>(null);
  const { width } = useWindowDimensions();
  const imgSize = useMemo(() => Math.floor((width - 35) / 3), [width]); // the 3 images' width together plus 35 padding add up to screen width
  const isFocused = useIsFocused();
  const router = useRouter();
  const { user, setUser, appStates } = useGlobalContext();

  const [postData, setPostData] = useState<IgGathrPostData[]>([]);
  const [isFetchLoading, setIsFetchLoading] = useState(true); // on load more button pressed
  const [isPullRefreshing, setIsPullRefreshing] = useState(false); // pull to refresh

  const loadPosts = async () => { // load and set state (there is one case where we don't want to alter state though)
    setIsFetchLoading(true);
    await CreatedPostLoader.getPosts();
    setPostData(CreatedPostLoader.postData);
    setIsFetchLoading(false);
  };

  useEffect(() => {
    const runAsync = async () => {
      CreatedPostLoader.reset();
      IgPostLoader.resetPosts();
      await loadPosts(); // load posts on auth success
    };
    runAsync();
  }, [user.orgId]);

  useEffect(() => { // on view focus 1 of 3 things may happen
    if (user.orgId === null) return;
    if (!isFocused) return;
    if (!backgroundToActiveOrUnknown(appStates)) return; // focus state does not fire when already on this view which breaks push notif flow, so use app state
    if (GlobalData.writePostFlag) { // on create post view dismiss
      setPostData(CreatedPostLoader.postData);
      if (["create", "update", "delete"].includes(GlobalData.writePostFlag)) {
        setTimeout(() => {
          showTutorialMessage("firstPostCreate", "You can click on the event again to update, cancel, or view RSVP data.");
        }, 2000);
        showAlert(`Post successfully ${GlobalData.writePostFlag}d!`);
      }
      GlobalData.writePostFlag = null;
    } else if (GlobalData.notifPressCode !== null) { // else if opening from notification create post
      if (user.igUserId === null || user.igToken === null) return;
      IgPostLoader.getOnePost(GlobalData.notifPressCode).then((postItem) => {
        GlobalData.notifPressCode = null;
        if (postItem === null) return; // the post was already posted before clicking the notification
        GlobalData.postData = postItem;
        router.push("createPostWrapper");
      });
    } else { // else reset flags
      GlobalData.writePostFlag = null;
      GlobalData.notifPressCode = null;
    }
  }, [isFocused, appStates]);

  if (igLoginLoading) {
    return <Spinner className="mx-auto mt-6" />
  }

  return (
    <View onTouchEnd={() => { floatingButtonSetRef.current?.close(); }} className="flex-1 relative">
      <ScrollView
        contentContainerStyle={{paddingBottom: 160}} // quirk with pager view
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={() => {
              setIsPullRefreshing(true);
              setPostData([]);
              CreatedPostLoader.reset();
              loadPosts().then(() => {
                setIsPullRefreshing(false);
                setPostData(CreatedPostLoader.postData);
              });
            }} 
          />
        }
      >
        <View className="flex-row flex-wrap py-1 px-2 justify-between">
          {
            postData.map((post, idx) => <CreatorPostPreview key={postData.length - idx} post={post} imgSize={imgSize} isDisabled={isFetchLoading} />)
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
        {isFetchLoading && !isPullRefreshing &&
          <View className="h-10 mb-2">
            <Spinner />
          </View>
        }
        {!isFetchLoading && postData.length === 0 &&
          <View className="h-10 mt-4 items-center">
            <Text className="text-appSecondary italic">You have no events lol</Text>
          </View>
        }
        {!isFetchLoading && !CreatedPostLoader.noMoreLeft &&
          <TouchableOpacity
            onPress={() => { loadPosts(); }}
            className="h-10 bg-appForeground rounded-md items-center mx-2 mb-2"
          >
            <Text className="text-appPrimary m-auto">Load More</Text>
          </TouchableOpacity>
        }
      </ScrollView>
      <FloatingButtonSet ref={floatingButtonSetRef} className="absolute flex-col-reverse bottom-[11.25rem] right-5" buttons={[
        {iconStr: "photo", onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          GlobalData.postData = { igPostData: null, gathrPostData: null, rsvpItem: null };
          router.push("createPostWrapper");
        }},
        {iconStr: "instagram", onPress: () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          if (user.igToken) {
            router.push("igPostSelector");
            return;
          }
          const runAsync = async () => {
            await showTutorialMessage("igCreateExplanation", "Connect your organization's Instagram Business or Creator account to make posting to Gathr even more effortless!");
            setIgLoginLoading(true);
            const igAuthRes = await handleInstagramOauth();
            const authUser = auth().currentUser;
            if (authUser === null || igAuthRes === null) {
              setIgLoginLoading(false);
              return;
            }
            await authUser.getIdTokenResult(true); // force token update to get claims
            await setUserFromAuthUser(authUser, setUser);
            setTimeout(() => {
              setIgLoginLoading(false);
              router.push("igPostSelector");
            }, 100); // ensure user state propagation
          }
          runAsync();
        }},
      ]} />
    </View>
  )
}

export default CreateTab;